-- RouteReceipt Supabase PostgreSQL Schema
-- Enforces strict constraints, performance indexes, atomic counters/budgets, and strict Row Level Security.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Optimization Reports
CREATE TABLE IF NOT EXISTS public.reports (
  id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9_-]{4,64}$'),
  company_name TEXT NOT NULL CHECK (char_length(trim(company_name)) BETWEEN 1 AND 120),
  allow_cross_provider BOOLEAN NOT NULL DEFAULT TRUE,
  quality_tolerance TEXT NOT NULL CHECK (quality_tolerance IN ('strict', 'balanced', 'aggressive')),
  baseline_monthly NUMERIC(12, 2) NOT NULL CHECK (baseline_monthly >= 0),
  optimized_monthly NUMERIC(12, 2) NOT NULL CHECK (optimized_monthly >= 0),
  savings_percent NUMERIC(5, 2) NOT NULL CHECK (savings_percent >= -100 AND savings_percent <= 100),
  is_public BOOLEAN NOT NULL DEFAULT FALSE,
  share_token TEXT UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(16), 'hex'),
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reports_created_at
  ON public.reports (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_reports_public_id
  ON public.reports (id)
  WHERE is_public = TRUE;

-- 2. Lead & Report Email Delivery Inquiries
CREATE TABLE IF NOT EXISTS public.leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id TEXT REFERENCES public.reports(id) ON DELETE SET NULL,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 100),
  email TEXT CHECK (
    email IS NULL
    OR (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' AND email NOT LIKE '%..%')
  ),
  normalized_email TEXT,
  company TEXT CHECK (company IS NULL OR char_length(trim(company)) BETWEEN 1 AND 120),
  role TEXT CHECK (role IS NULL OR char_length(trim(role)) BETWEEN 1 AND 100),
  monthly_spend_usd NUMERIC(12, 2) CHECK (monthly_spend_usd IS NULL OR monthly_spend_usd >= 0),
  notes TEXT CHECK (notes IS NULL OR char_length(notes) <= 1000),
  report_url TEXT CHECK (report_url IS NULL OR char_length(report_url) <= 500),
  delivery_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (delivery_status IN ('delivered', 'failed', 'skipped_no_email', 'pending')),
  email_delivered BOOLEAN NOT NULL DEFAULT FALSE,
  resend_message_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_leads_report_id
  ON public.leads (report_id);

CREATE INDEX IF NOT EXISTS idx_leads_created_at
  ON public.leads (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_leads_dedupe_email_report
  ON public.leads (normalized_email, COALESCE(report_id, ''), created_at DESC)
  WHERE normalized_email IS NOT NULL;

-- 3. Sliding-Window Action Counters (Rate Limiting)
CREATE TABLE IF NOT EXISTS public.action_counters (
  counter_key TEXT PRIMARY KEY CHECK (char_length(counter_key) BETWEEN 3 AND 160),
  window_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  hit_count INTEGER NOT NULL DEFAULT 1 CHECK (hit_count >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_action_counters_window_start
  ON public.action_counters (window_start);

-- 4. AI Spend & Quota Budget Ledger (Application-Level Daily Safeguard)
CREATE TABLE IF NOT EXISTS public.ai_budget (
  budget_date DATE NOT NULL DEFAULT ((NOW() AT TIME ZONE 'UTC')::DATE),
  provider TEXT NOT NULL CHECK (provider IN ('openai', 'gemini')),
  requests_count INTEGER NOT NULL DEFAULT 0 CHECK (requests_count >= 0),
  tokens_used BIGINT NOT NULL DEFAULT 0 CHECK (tokens_used >= 0),
  estimated_cost_usd NUMERIC(10, 6) NOT NULL DEFAULT 0 CHECK (estimated_cost_usd >= 0),
  reserved_cost_usd NUMERIC(10, 6) NOT NULL DEFAULT 0 CHECK (reserved_cost_usd >= 0),
  daily_cap_usd NUMERIC(10, 6) NOT NULL DEFAULT 5.00 CHECK (daily_cap_usd > 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (budget_date, provider)
);

-- Updated-at trigger helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_reports_updated_at ON public.reports;
CREATE TRIGGER trg_reports_updated_at
  BEFORE UPDATE ON public.reports
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_action_counters_updated_at ON public.action_counters;
CREATE TRIGGER trg_action_counters_updated_at
  BEFORE UPDATE ON public.action_counters
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_ai_budget_updated_at ON public.ai_budget;
CREATE TRIGGER trg_ai_budget_updated_at
  BEFORE UPDATE ON public.ai_budget
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Atomic rate-limit counter increment RPC (service_role only)
CREATE OR REPLACE FUNCTION public.increment_action_counter(
  p_key TEXT,
  p_window_seconds INTEGER
)
RETURNS TABLE(hit_count INTEGER, window_start TIMESTAMPTZ)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now TIMESTAMPTZ := NOW();
  v_cutoff TIMESTAMPTZ := v_now - make_interval(secs => p_window_seconds);
BEGIN
  INSERT INTO public.action_counters (counter_key, window_start, hit_count)
  VALUES (p_key, v_now, 1)
  ON CONFLICT (counter_key) DO UPDATE
    SET hit_count = CASE
          WHEN public.action_counters.window_start < v_cutoff THEN 1
          ELSE public.action_counters.hit_count + 1
        END,
        window_start = CASE
          WHEN public.action_counters.window_start < v_cutoff THEN v_now
          ELSE public.action_counters.window_start
        END
  RETURNING public.action_counters.hit_count, public.action_counters.window_start
  INTO hit_count, window_start;

  RETURN NEXT;
END;
$$;

-- Atomic AI budget reservation RPC across all providers for today's UTC date (service_role only)
CREATE OR REPLACE FUNCTION public.reserve_ai_budget(
  p_provider TEXT,
  p_reserved_usd NUMERIC,
  p_daily_cap_usd NUMERIC
)
RETURNS TABLE(
  allowed BOOLEAN,
  spent_usd NUMERIC,
  reserved_usd NUMERIC,
  remaining_usd NUMERIC,
  cap_usd NUMERIC
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today DATE := (NOW() AT TIME ZONE 'UTC')::DATE;
  v_spent NUMERIC(10, 6);
  v_reserved NUMERIC(10, 6);
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('ai_budget:' || v_today::TEXT));

  SELECT COALESCE(SUM(b.estimated_cost_usd), 0),
         COALESCE(SUM(b.reserved_cost_usd), 0)
    INTO v_spent, v_reserved
    FROM public.ai_budget b
   WHERE b.budget_date = v_today;

  IF (v_spent + v_reserved + p_reserved_usd) > p_daily_cap_usd THEN
    allowed := FALSE;
    spent_usd := v_spent;
    reserved_usd := v_reserved;
    remaining_usd := GREATEST(0, p_daily_cap_usd - v_spent - v_reserved);
    cap_usd := p_daily_cap_usd;
    RETURN NEXT;
    RETURN;
  END IF;

  INSERT INTO public.ai_budget (
    budget_date, provider, requests_count, tokens_used, estimated_cost_usd, reserved_cost_usd, daily_cap_usd
  )
  VALUES (v_today, p_provider, 0, 0, 0, p_reserved_usd, p_daily_cap_usd)
  ON CONFLICT (budget_date, provider) DO UPDATE
    SET reserved_cost_usd = public.ai_budget.reserved_cost_usd + EXCLUDED.reserved_cost_usd,
        daily_cap_usd = EXCLUDED.daily_cap_usd;

  allowed := TRUE;
  spent_usd := v_spent;
  reserved_usd := v_reserved + p_reserved_usd;
  remaining_usd := GREATEST(0, p_daily_cap_usd - v_spent - (v_reserved + p_reserved_usd));
  cap_usd := p_daily_cap_usd;
  RETURN NEXT;
END;
$$;

-- Atomic AI budget reconciliation RPC (refunds reservation and commits actual spend)
CREATE OR REPLACE FUNCTION public.reconcile_ai_budget(
  p_provider TEXT,
  p_reserved_usd NUMERIC,
  p_actual_usd NUMERIC,
  p_tokens BIGINT,
  p_daily_cap_usd NUMERIC
)
RETURNS TABLE(spent_usd NUMERIC, reserved_usd NUMERIC, cap_usd NUMERIC, requests_count INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today DATE := (NOW() AT TIME ZONE 'UTC')::DATE;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('ai_budget:' || v_today::TEXT));

  INSERT INTO public.ai_budget (
    budget_date, provider, requests_count, tokens_used, estimated_cost_usd, reserved_cost_usd, daily_cap_usd
  )
  VALUES (v_today, p_provider, 1, GREATEST(0, p_tokens), GREATEST(0, p_actual_usd), 0, p_daily_cap_usd)
  ON CONFLICT (budget_date, provider) DO UPDATE
    SET requests_count = public.ai_budget.requests_count + 1,
        tokens_used = public.ai_budget.tokens_used + GREATEST(0, p_tokens),
        estimated_cost_usd = public.ai_budget.estimated_cost_usd + GREATEST(0, p_actual_usd),
        reserved_cost_usd = GREATEST(0, public.ai_budget.reserved_cost_usd - GREATEST(0, p_reserved_usd)),
        daily_cap_usd = p_daily_cap_usd;

  SELECT COALESCE(SUM(b.estimated_cost_usd), 0),
         COALESCE(SUM(b.reserved_cost_usd), 0),
         p_daily_cap_usd,
         COALESCE(SUM(b.requests_count), 0)::INTEGER
    INTO spent_usd, reserved_usd, cap_usd, requests_count
    FROM public.ai_budget b
   WHERE b.budget_date = v_today;

  RETURN NEXT;
END;
$$;

-- Atomic AI budget reservation rollback RPC (called on failed/timed-out AI requests)
CREATE OR REPLACE FUNCTION public.release_ai_budget(
  p_provider TEXT,
  p_reserved_usd NUMERIC
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today DATE := (NOW() AT TIME ZONE 'UTC')::DATE;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('ai_budget:' || v_today::TEXT));

  UPDATE public.ai_budget
     SET reserved_cost_usd = GREATEST(0, reserved_cost_usd - GREATEST(0, p_reserved_usd))
   WHERE budget_date = v_today
     AND provider = p_provider;
END;
$$;

-- Legacy helper preserved for backwards compatibility
CREATE OR REPLACE FUNCTION public.record_ai_usage(
  p_provider TEXT,
  p_tokens BIGINT,
  p_cost_usd NUMERIC,
  p_daily_cap_usd NUMERIC
)
RETURNS TABLE(estimated_cost_usd NUMERIC, daily_cap_usd NUMERIC, requests_count INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today DATE := (NOW() AT TIME ZONE 'UTC')::DATE;
BEGIN
  INSERT INTO public.ai_budget (
    budget_date, provider, requests_count, tokens_used, estimated_cost_usd, daily_cap_usd
  )
  VALUES (v_today, p_provider, 1, p_tokens, p_cost_usd, p_daily_cap_usd)
  ON CONFLICT (budget_date, provider) DO UPDATE
    SET requests_count = public.ai_budget.requests_count + 1,
        tokens_used = public.ai_budget.tokens_used + EXCLUDED.tokens_used,
        estimated_cost_usd = public.ai_budget.estimated_cost_usd + EXCLUDED.estimated_cost_usd,
        daily_cap_usd = EXCLUDED.daily_cap_usd
  RETURNING public.ai_budget.estimated_cost_usd,
            public.ai_budget.daily_cap_usd,
            public.ai_budget.requests_count
  INTO estimated_cost_usd, daily_cap_usd, requests_count;

  RETURN NEXT;
END;
$$;

-- Row Level Security (RLS)
-- Zero direct anon/authenticated table access: all reads/writes pass through server-side
-- service_role endpoints so private workload notes, share tokens, and lead PII never leak.
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.action_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_budget ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.reports FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.leads FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.action_counters FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.ai_budget FROM PUBLIC, anon, authenticated;

DROP POLICY IF EXISTS "Public read of shared reports only" ON public.reports;

-- Lock down all RPC functions strictly to service_role
REVOKE ALL ON FUNCTION public.increment_action_counter(TEXT, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_action_counter(TEXT, INTEGER) TO service_role;

REVOKE ALL ON FUNCTION public.reserve_ai_budget(TEXT, NUMERIC, NUMERIC) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_ai_budget(TEXT, NUMERIC, NUMERIC) TO service_role;

REVOKE ALL ON FUNCTION public.reconcile_ai_budget(TEXT, NUMERIC, NUMERIC, BIGINT, NUMERIC) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reconcile_ai_budget(TEXT, NUMERIC, NUMERIC, BIGINT, NUMERIC) TO service_role;

REVOKE ALL ON FUNCTION public.release_ai_budget(TEXT, NUMERIC) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_ai_budget(TEXT, NUMERIC) TO service_role;

REVOKE ALL ON FUNCTION public.record_ai_usage(TEXT, BIGINT, NUMERIC, NUMERIC) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_ai_usage(TEXT, BIGINT, NUMERIC, NUMERIC) TO service_role;

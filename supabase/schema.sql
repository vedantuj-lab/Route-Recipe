-- RouteReceipt Supabase PostgreSQL Schema
-- Enforces strict constraints, performance indexes, atomic counters, and Row Level Security.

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

-- 2. Lead Inquiries
CREATE TABLE IF NOT EXISTS public.leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id TEXT REFERENCES public.reports(id) ON DELETE SET NULL,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 100),
  email TEXT NOT NULL CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  company TEXT NOT NULL CHECK (char_length(trim(company)) BETWEEN 1 AND 120),
  monthly_spend_usd NUMERIC(12, 2) CHECK (monthly_spend_usd IS NULL OR monthly_spend_usd >= 0),
  notes TEXT,
  email_delivered BOOLEAN NOT NULL DEFAULT FALSE,
  resend_message_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_leads_report_id
  ON public.leads (report_id);

CREATE INDEX IF NOT EXISTS idx_leads_created_at
  ON public.leads (created_at DESC);

-- 3. Sliding-Window Action Counters (Rate Limiting)
CREATE TABLE IF NOT EXISTS public.action_counters (
  counter_key TEXT PRIMARY KEY CHECK (char_length(counter_key) BETWEEN 3 AND 160),
  window_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  hit_count INTEGER NOT NULL DEFAULT 1 CHECK (hit_count >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_action_counters_window_start
  ON public.action_counters (window_start);

-- 4. AI Spend & Quota Budget Ledger
CREATE TABLE IF NOT EXISTS public.ai_budget (
  budget_date DATE NOT NULL DEFAULT CURRENT_DATE,
  provider TEXT NOT NULL CHECK (provider IN ('openai', 'gemini')),
  requests_count INTEGER NOT NULL DEFAULT 0 CHECK (requests_count >= 0),
  tokens_used BIGINT NOT NULL DEFAULT 0 CHECK (tokens_used >= 0),
  estimated_cost_usd NUMERIC(10, 6) NOT NULL DEFAULT 0 CHECK (estimated_cost_usd >= 0),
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

-- Atomic AI budget tracking RPC (service_role only)
CREATE OR REPLACE FUNCTION public.record_ai_usage(
  p_provider TEXT,
  p_tokens BIGINT,
  p_cost_usd NUMERIC,
  p_daily_cap_usd NUMERIC
)
RETURNS TABLE(estimated_cost_usd NUMERIC, daily_cap_usd NUMERIC, requests_count INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO public.ai_budget (
    budget_date, provider, requests_count, tokens_used, estimated_cost_usd, daily_cap_usd
  )
  VALUES (CURRENT_DATE, p_provider, 1, p_tokens, p_cost_usd, p_daily_cap_usd)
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
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.action_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_budget ENABLE ROW LEVEL SECURITY;

-- Revoke broad access from anon/authenticated roles
REVOKE ALL ON public.reports FROM anon, authenticated;
REVOKE ALL ON public.leads FROM anon, authenticated;
REVOKE ALL ON public.action_counters FROM anon, authenticated;
REVOKE ALL ON public.ai_budget FROM anon, authenticated;

-- Public read-only access ONLY to reports explicitly marked is_public = TRUE
GRANT SELECT ON public.reports TO anon, authenticated;

DROP POLICY IF EXISTS "Public read of shared reports only" ON public.reports;
CREATE POLICY "Public read of shared reports only"
  ON public.reports
  FOR SELECT
  TO anon, authenticated
  USING (is_public = TRUE);

-- Lock down RPC functions to service_role only
REVOKE ALL ON FUNCTION public.increment_action_counter(TEXT, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_action_counter(TEXT, INTEGER) TO service_role;

REVOKE ALL ON FUNCTION public.record_ai_usage(TEXT, BIGINT, NUMERIC, NUMERIC) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_ai_usage(TEXT, BIGINT, NUMERIC, NUMERIC) TO service_role;

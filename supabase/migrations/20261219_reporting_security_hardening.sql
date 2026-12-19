-- Non-destructive migration: 20261219_reporting_security_hardening
-- Safely upgrades existing RouteReceipt databases (reports, leads, action_counters, ai_budget)
-- without dropping tables or destroying existing records.

-- 1. Upgrade leads table for optional email/company, role capture, delivery auditing, and dedupe lookup
ALTER TABLE public.leads
  ALTER COLUMN email DROP NOT NULL,
  ALTER COLUMN company DROP NOT NULL;

ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS normalized_email TEXT,
  ADD COLUMN IF NOT EXISTS role TEXT,
  ADD COLUMN IF NOT EXISTS report_url TEXT,
  ADD COLUMN IF NOT EXISTS delivery_status TEXT NOT NULL DEFAULT 'pending';

-- Backfill normalized_email and delivery_status safely on existing rows
UPDATE public.leads
   SET normalized_email = lower(trim(email))
 WHERE email IS NOT NULL
   AND normalized_email IS NULL;

UPDATE public.leads
   SET delivery_status = CASE
     WHEN email_delivered = TRUE THEN 'delivered'
     WHEN email IS NULL OR trim(email) = '' THEN 'skipped_no_email'
     ELSE 'failed'
   END
 WHERE delivery_status = 'pending';

-- Replace strict legacy email/company NOT NULL constraints cleanly via idempotent constraint updates
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'leads_email_check' AND conrelid = 'public.leads'::regclass
  ) THEN
    ALTER TABLE public.leads DROP CONSTRAINT leads_email_check;
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'leads_company_check' AND conrelid = 'public.leads'::regclass
  ) THEN
    ALTER TABLE public.leads DROP CONSTRAINT leads_company_check;
  END IF;
END $$;

ALTER TABLE public.leads
  ADD CONSTRAINT leads_email_check CHECK (
    email IS NULL OR (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' AND email NOT LIKE '%..%')
  ),
  ADD CONSTRAINT leads_company_check CHECK (
    company IS NULL OR char_length(trim(company)) BETWEEN 1 AND 120
  );

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'leads_role_check' AND conrelid = 'public.leads'::regclass
  ) THEN
    ALTER TABLE public.leads
      ADD CONSTRAINT leads_role_check CHECK (role IS NULL OR char_length(trim(role)) BETWEEN 1 AND 100);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'leads_delivery_status_check' AND conrelid = 'public.leads'::regclass
  ) THEN
    ALTER TABLE public.leads
      ADD CONSTRAINT leads_delivery_status_check CHECK (
        delivery_status IN ('delivered', 'failed', 'skipped_no_email', 'pending')
      );
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_leads_dedupe_email_report
  ON public.leads (normalized_email, COALESCE(report_id, ''), created_at DESC)
  WHERE normalized_email IS NOT NULL;

-- 2. Upgrade ai_budget table for atomic in-flight reservations
ALTER TABLE public.ai_budget
  ADD COLUMN IF NOT EXISTS reserved_cost_usd NUMERIC(10, 6) NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ai_budget_reserved_cost_check' AND conrelid = 'public.ai_budget'::regclass
  ) THEN
    ALTER TABLE public.ai_budget
      ADD CONSTRAINT ai_budget_reserved_cost_check CHECK (reserved_cost_usd >= 0);
  END IF;
END $$;

-- 3. Atomic AI Budget Reservation, Reconciliation, and Rollback RPCs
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

-- 4. Lock down direct anon/authenticated table access so private notes, share tokens, and lead PII stay server-mediated
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.action_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_budget ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read of shared reports only" ON public.reports;

REVOKE ALL ON public.reports FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.leads FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.action_counters FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.ai_budget FROM PUBLIC, anon, authenticated;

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

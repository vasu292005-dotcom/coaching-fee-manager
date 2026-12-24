-- ============================================================================
-- Coaching Fee Manager — Multiple Fee Billing Cycles (Monthly / Quarterly / Half-Yearly / Annual)
-- File: supabase/migrations/006_fee_patterns_billing_cycles.sql
-- Prerequisite: 005_teacher_ownership_and_otp.sql
-- Notes:
--   * Safe, additive migration (does NOT truncate or delete existing data).
--   * Adds `fee_pattern` ('monthly', 'quarterly', 'half_yearly', 'annual') to
--     `public.batches` and `public.students`.
--   * Updates `public.generate_monthly_fee_dues` to step obligations by
--     1, 3, 6, or 12 months according to each student's `fee_pattern`.
--   * Review and run manually in Supabase SQL Editor.
-- ============================================================================

ALTER TABLE public.batches
  ADD COLUMN IF NOT EXISTS fee_pattern text NOT NULL DEFAULT 'monthly';

ALTER TABLE public.batches
  DROP CONSTRAINT IF EXISTS chk_batches_fee_pattern,
  ADD CONSTRAINT chk_batches_fee_pattern CHECK (
    fee_pattern IN ('monthly', 'quarterly', 'half_yearly', 'annual')
  );

ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS fee_pattern text NOT NULL DEFAULT 'monthly';

ALTER TABLE public.students
  DROP CONSTRAINT IF EXISTS chk_students_fee_pattern,
  ADD CONSTRAINT chk_students_fee_pattern CHECK (
    fee_pattern IN ('monthly', 'quarterly', 'half_yearly', 'annual')
  );

-- Update obligation generator to respect each student's billing cycle interval (1/3/6/12 months)
CREATE OR REPLACE FUNCTION public.generate_monthly_fee_dues(
  p_student_id uuid DEFAULT NULL,
  p_up_to_month text DEFAULT to_char(CURRENT_DATE, 'YYYY-MM')
)
RETURNS integer
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_owner_id uuid := auth.uid();
  v_up_to_date date;
  v_inserted integer := 0;
BEGIN
  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: authenticated teacher session required.';
  END IF;

  IF p_up_to_month !~ '^\d{4}-(0[1-9]|1[0-2])$' THEN
    RAISE EXCEPTION 'Invalid target month format (%). Expected YYYY-MM.', p_up_to_month;
  END IF;

  IF p_student_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.students WHERE id = p_student_id AND owner_id = v_owner_id
  ) THEN
    RAISE EXCEPTION 'Forbidden or not found: student % does not belong to you.', p_student_id;
  END IF;

  v_up_to_date := to_date(p_up_to_month || '-01', 'YYYY-MM-DD');

  WITH target_months AS (
    SELECT
      s.id AS student_id,
      s.owner_id AS owner_id,
      to_char(gs.month_dt, 'YYYY-MM') AS fee_month,
      s.monthly_fee AS amount_due
    FROM public.students s
    CROSS JOIN LATERAL generate_series(
      date_trunc('month', s.joining_date)::date,
      v_up_to_date,
      make_interval(
        months => CASE s.fee_pattern
          WHEN 'quarterly' THEN 3
          WHEN 'half_yearly' THEN 6
          WHEN 'annual' THEN 12
          ELSE 1
        END
      )
    ) AS gs(month_dt)
    WHERE s.owner_id = v_owner_id
      AND s.is_active = true
      AND (p_student_id IS NULL OR s.id = p_student_id)
      AND date_trunc('month', s.joining_date)::date <= v_up_to_date
  ),
  inserted AS (
    INSERT INTO public.fee_dues (owner_id, student_id, fee_month, amount_due)
    SELECT tm.owner_id, tm.student_id, tm.fee_month, tm.amount_due
    FROM target_months tm
    ON CONFLICT (student_id, fee_month) DO NOTHING
    RETURNING id
  )
  SELECT count(*)::integer INTO v_inserted FROM inserted;

  RETURN v_inserted;
END;
$$;

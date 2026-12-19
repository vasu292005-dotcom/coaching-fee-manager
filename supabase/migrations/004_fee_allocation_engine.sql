-- ============================================================================
-- Coaching Fee Manager — Fee Allocation Engine & Audit Immutability
-- File: supabase/migrations/004_fee_allocation_engine.sql
-- Prerequisite: 001_initial_schema.sql, 002_rbac_permissions.sql, 003_storage_security.sql
-- Notes:
--   * Generates separate monthly obligations from each student's joining_date.
--   * Preserves payment history by blocking silent edits/deletions on payments
--     and payment_allocations.
--   * Locks fee_dues rows in deterministic order to handle concurrent payments.
-- ============================================================================

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS correction_reason text;

-- ----------------------------------------------------------------------------
-- 1. Generate Monthly Fee Obligations (1 row per student per month)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.generate_monthly_fee_dues(
  p_student_id uuid DEFAULT NULL,
  p_up_to_month text DEFAULT to_char(CURRENT_DATE, 'YYYY-MM')
)
RETURNS integer
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, private, pg_temp
AS $$
DECLARE
  v_up_to_date date;
  v_inserted integer := 0;
BEGIN
  IF auth.uid() IS NULL OR NOT private.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: only active administrators may generate fee obligations.';
  END IF;

  IF p_up_to_month !~ '^\d{4}-(0[1-9]|1[0-2])$' THEN
    RAISE EXCEPTION 'Invalid target month format (%). Expected YYYY-MM.', p_up_to_month;
  END IF;

  v_up_to_date := to_date(p_up_to_month || '-01', 'YYYY-MM-DD');

  WITH target_months AS (
    SELECT
      s.id AS student_id,
      to_char(gs.month_dt, 'YYYY-MM') AS fee_month,
      s.monthly_fee AS amount_due
    FROM public.students s
    CROSS JOIN LATERAL generate_series(
      date_trunc('month', s.joining_date)::date,
      v_up_to_date,
      interval '1 month'
    ) AS gs(month_dt)
    WHERE s.is_active = true
      AND (p_student_id IS NULL OR s.id = p_student_id)
      AND date_trunc('month', s.joining_date)::date <= v_up_to_date
  ),
  inserted AS (
    INSERT INTO public.fee_dues (student_id, fee_month, amount_due)
    SELECT tm.student_id, tm.fee_month, tm.amount_due
    FROM target_months tm
    ON CONFLICT (student_id, fee_month) DO NOTHING
    RETURNING id
  )
  SELECT count(*)::integer INTO v_inserted FROM inserted;

  RETURN v_inserted;
END;
$$;

REVOKE ALL ON FUNCTION public.generate_monthly_fee_dues(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.generate_monthly_fee_dues(uuid, text) TO authenticated;

-- ----------------------------------------------------------------------------
-- 2. Preserve Payment History & Enforce Auditable Corrections
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.prevent_silent_payment_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, pg_temp
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Payment history is immutable: records cannot be deleted. Reverse the payment with an audit reason instead.';
  END IF;

  IF TG_TABLE_NAME = 'payment_allocations' THEN
    RAISE EXCEPTION 'Payment allocations are immutable and cannot be modified silently.';
  END IF;

  -- On public.payments UPDATE: core financial columns must never be altered silently
  IF (
    NEW.student_id IS DISTINCT FROM OLD.student_id
    OR NEW.amount IS DISTINCT FROM OLD.amount
    OR NEW.transaction_id IS DISTINCT FROM OLD.transaction_id
    OR NEW.payment_date IS DISTINCT FROM OLD.payment_date
    OR NEW.payment_method IS DISTINCT FROM OLD.payment_method
    OR NEW.recorded_by IS DISTINCT FROM OLD.recorded_by
  ) THEN
    RAISE EXCEPTION 'Historical payment amounts and transaction details cannot be edited silently; reverse and re-record instead.';
  END IF;

  IF NEW.reconciliation_status = 'reversed' AND OLD.reconciliation_status <> 'reversed' THEN
    IF NULLIF(trim(COALESCE(NEW.correction_reason, '')), '') IS NULL THEN
      RAISE EXCEPTION 'A non-empty correction_reason is required when reversing a payment.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_payments_immutable ON public.payments;
CREATE TRIGGER trg_payments_immutable
  BEFORE UPDATE OR DELETE ON public.payments
  FOR EACH ROW
  EXECUTE FUNCTION private.prevent_silent_payment_mutation();

DROP TRIGGER IF EXISTS trg_payment_allocations_immutable ON public.payment_allocations;
CREATE TRIGGER trg_payment_allocations_immutable
  BEFORE UPDATE OR DELETE ON public.payment_allocations
  FOR EACH ROW
  EXECUTE FUNCTION private.prevent_silent_payment_mutation();

-- ----------------------------------------------------------------------------
-- 3. Deadlock-Safe Atomic Payment & Multi-Month Allocation RPC
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_payment_with_allocations(
  p_student_id uuid,
  p_amount integer,
  p_transaction_id text,
  p_payment_date date,
  p_payment_method text,
  p_screenshot_path text,
  p_reconciliation_status text,
  p_allocations jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, private, pg_temp
AS $$
DECLARE
  v_actor_id uuid := auth.uid();
  v_payment_id uuid;
  v_total_allocated integer := 0;
  v_item record;
  v_due_row public.fee_dues%ROWTYPE;
  v_existing_allocated integer;
  v_clean_txn_id text := NULLIF(trim(COALESCE(p_transaction_id, '')), '');
  v_centre_id uuid;
BEGIN
  IF v_actor_id IS NULL OR NOT private.can_record_payments() THEN
    RAISE EXCEPTION 'Forbidden: you do not have permission to record fee payments.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.students WHERE id = p_student_id) THEN
    RAISE EXCEPTION 'Student % does not exist.', p_student_id;
  END IF;

  SELECT coaching_centre_id INTO v_centre_id FROM public.profiles WHERE id = v_actor_id;

  IF p_reconciliation_status NOT IN ('recorded', 'needs_verification') THEN
    RAISE EXCEPTION 'Invalid initial reconciliation status: %.', p_reconciliation_status;
  END IF;

  IF p_payment_method <> 'Cash' AND v_clean_txn_id IS NULL THEN
    RAISE EXCEPTION 'Transaction ID is required for % payments.', p_payment_method;
  END IF;

  IF v_clean_txn_id IS NOT NULL THEN
    IF EXISTS (
      SELECT 1
      FROM public.payments
      WHERE upper(trim(transaction_id)) = upper(v_clean_txn_id)
        AND reconciliation_status <> 'reversed'
    ) THEN
      RAISE EXCEPTION 'Duplicate transaction ID: % is already recorded.', v_clean_txn_id;
    END IF;
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be greater than zero.';
  END IF;

  IF p_allocations IS NULL
     OR jsonb_typeof(p_allocations) <> 'array'
     OR jsonb_array_length(p_allocations) = 0 THEN
    RAISE EXCEPTION 'At least one fee allocation is required.';
  END IF;

  -- Lock fee_dues rows in deterministic UUID order to prevent deadlocks under concurrent submissions
  FOR v_item IN
    SELECT
      NULLIF(elem ->> 'fee_due_id', '')::uuid AS fee_due_id,
      (elem ->> 'allocated_amount')::integer AS allocated_amount
    FROM jsonb_array_elements(p_allocations) AS elem
    ORDER BY 1
  LOOP
    IF v_item.fee_due_id IS NULL OR v_item.allocated_amount IS NULL OR v_item.allocated_amount <= 0 THEN
      RAISE EXCEPTION 'Each allocation must include a valid fee_due_id and positive allocated_amount.';
    END IF;

    SELECT * INTO v_due_row FROM public.fee_dues WHERE id = v_item.fee_due_id FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Fee due % not found.', v_item.fee_due_id;
    END IF;
    IF v_due_row.student_id <> p_student_id THEN
      RAISE EXCEPTION 'Fee due % does not belong to student %.', v_item.fee_due_id, p_student_id;
    END IF;

    SELECT COALESCE(SUM(pa.allocated_amount), 0)::integer
    INTO v_existing_allocated
    FROM public.payment_allocations pa
    JOIN public.payments p ON p.id = pa.payment_id
    WHERE pa.fee_due_id = v_item.fee_due_id
      AND p.reconciliation_status <> 'reversed';

    IF (v_existing_allocated + v_item.allocated_amount) > v_due_row.amount_due THEN
      RAISE EXCEPTION
        'Allocation of % exceeds remaining due (%) for fee month %.',
        v_item.allocated_amount,
        (v_due_row.amount_due - v_existing_allocated),
        v_due_row.fee_month;
    END IF;

    v_total_allocated := v_total_allocated + v_item.allocated_amount;
  END LOOP;

  IF v_total_allocated > p_amount THEN
    RAISE EXCEPTION 'Total allocated amount (%) exceeds payment amount (%).', v_total_allocated, p_amount;
  END IF;

  IF v_total_allocated <> p_amount THEN
    RAISE EXCEPTION 'Total allocated amount (%) must equal payment amount (%).', v_total_allocated, p_amount;
  END IF;

  INSERT INTO public.payments (
    student_id,
    amount,
    transaction_id,
    payment_date,
    payment_method,
    screenshot_path,
    recorded_by,
    reconciliation_status,
    coaching_centre_id
  )
  VALUES (
    p_student_id,
    p_amount,
    v_clean_txn_id,
    p_payment_date,
    p_payment_method,
    NULLIF(trim(COALESCE(p_screenshot_path, '')), ''),
    v_actor_id,
    p_reconciliation_status,
    v_centre_id
  )
  RETURNING id INTO v_payment_id;

  INSERT INTO public.payment_allocations (payment_id, fee_due_id, allocated_amount)
  SELECT v_payment_id, (elem ->> 'fee_due_id')::uuid, (elem ->> 'allocated_amount')::integer
  FROM jsonb_array_elements(p_allocations) AS elem;

  RETURN v_payment_id;
END;
$$;

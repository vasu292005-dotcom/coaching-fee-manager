-- ============================================================================
-- Coaching Fee Manager — Role-Based Access Control (RBAC) & Teacher Invites
-- File: supabase/migrations/002_rbac_permissions.sql
-- Prerequisite: Execute 001_initial_schema.sql first.
-- Notes:
--   * Stores trusted roles & granular teacher permissions in public.profiles
--     and server-managed auth.users.raw_app_meta_data.
--   * Blocks users from escalating or modifying their own role/permissions.
--   * Do NOT execute automatically without reviewing policies.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Extend Profiles with Granular Teacher Permissions & Application Settings
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS can_record_payments boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS can_view_payments boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS invited_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS public.app_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  centre_name text NOT NULL DEFAULT 'Apex Scholars Academy',
  upi_id text NOT NULL DEFAULT '',
  academic_session text NOT NULL DEFAULT '2026-27',
  monthly_due_day integer NOT NULL DEFAULT 10 CHECK (monthly_due_day BETWEEN 1 AND 28),
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.app_settings FROM anon;

CREATE TRIGGER trg_audit_app_settings
  AFTER INSERT OR UPDATE OR DELETE ON public.app_settings
  FOR EACH ROW EXECUTE FUNCTION private.log_audit_event();

-- ----------------------------------------------------------------------------
-- 2. Private RBAC Helper Functions (Outside Exposed Public Schema)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION private.can_view_payments()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND is_active = true
      AND (
        role = 'admin'
        OR (role = 'teacher' AND (can_view_payments = true OR can_record_payments = true))
      )
  );
$$;

CREATE OR REPLACE FUNCTION private.can_record_payments()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND is_active = true
      AND (
        role = 'admin'
        OR (role = 'teacher' AND can_record_payments = true)
      )
  );
$$;

-- Tighten privilege escalation trigger so non-admins cannot alter role, is_active, or permissions
CREATE OR REPLACE FUNCTION private.prevent_profile_privilege_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, pg_temp
AS $$
BEGIN
  IF (
    NEW.role IS DISTINCT FROM OLD.role
    OR NEW.is_active IS DISTINCT FROM OLD.is_active
    OR NEW.can_record_payments IS DISTINCT FROM OLD.can_record_payments
    OR NEW.can_view_payments IS DISTINCT FROM OLD.can_view_payments
    OR NEW.invited_by IS DISTINCT FROM OLD.invited_by
  ) THEN
    IF NOT private.is_admin() THEN
      RAISE EXCEPTION 'Only an active administrator may modify role, status, or permissions.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- Never allow public registration to create an admin account:
-- Always provision new auth.users as inactive teachers with zero financial permissions,
-- unless server-side admin invite explicitly sets raw_app_meta_data.role = 'teacher'.
CREATE OR REPLACE FUNCTION private.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_invited_by uuid;
BEGIN
  v_invited_by := NULLIF(NEW.raw_app_meta_data ->> 'invited_by', '')::uuid;

  INSERT INTO public.profiles (
    id,
    email,
    full_name,
    role,
    is_active,
    can_record_payments,
    can_view_payments,
    invited_by
  )
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(
      NULLIF(trim(NEW.raw_app_meta_data ->> 'full_name'), ''),
      NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
      split_part(COALESCE(NEW.email, 'staff'), '@', 1)
    ),
    'teacher',
    COALESCE((NEW.raw_app_meta_data ->> 'is_active')::boolean, false),
    COALESCE((NEW.raw_app_meta_data ->> 'can_record_payments')::boolean, false),
    COALESCE((NEW.raw_app_meta_data ->> 'can_view_payments')::boolean, false),
    v_invited_by
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. Update Atomic Payment Function to Enforce Admin Payment Authorization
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
  v_item jsonb;
  v_fee_due_id uuid;
  v_alloc_amount integer;
  v_due_row public.fee_dues%ROWTYPE;
  v_existing_allocated integer;
  v_clean_txn_id text := NULLIF(trim(COALESCE(p_transaction_id, '')), '');
BEGIN
  IF v_actor_id IS NULL OR NOT private.can_record_payments() THEN
    RAISE EXCEPTION 'Forbidden: you do not have permission to record fee payments.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.students WHERE id = p_student_id) THEN
    RAISE EXCEPTION 'Student % does not exist.', p_student_id;
  END IF;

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

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_allocations)
  LOOP
    v_fee_due_id := NULLIF(v_item ->> 'fee_due_id', '')::uuid;
    v_alloc_amount := (v_item ->> 'allocated_amount')::integer;

    IF v_fee_due_id IS NULL OR v_alloc_amount IS NULL OR v_alloc_amount <= 0 THEN
      RAISE EXCEPTION 'Each allocation must include a valid fee_due_id and positive allocated_amount.';
    END IF;

    SELECT * INTO v_due_row FROM public.fee_dues WHERE id = v_fee_due_id FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Fee due % not found.', v_fee_due_id;
    END IF;
    IF v_due_row.student_id <> p_student_id THEN
      RAISE EXCEPTION 'Fee due % does not belong to student %.', v_fee_due_id, p_student_id;
    END IF;

    SELECT COALESCE(SUM(pa.allocated_amount), 0)::integer
    INTO v_existing_allocated
    FROM public.payment_allocations pa
    JOIN public.payments p ON p.id = pa.payment_id
    WHERE pa.fee_due_id = v_fee_due_id
      AND p.reconciliation_status <> 'reversed';

    IF (v_existing_allocated + v_alloc_amount) > v_due_row.amount_due THEN
      RAISE EXCEPTION 'Allocation exceeds remaining due for fee month %.', v_due_row.fee_month;
    END IF;

    v_total_allocated := v_total_allocated + v_alloc_amount;
  END LOOP;

  IF v_total_allocated <> p_amount THEN
    RAISE EXCEPTION 'Total allocated amount (%) must equal payment amount (%).', v_total_allocated, p_amount;
  END IF;

  INSERT INTO public.payments (
    student_id, amount, transaction_id, payment_date, payment_method,
    screenshot_path, recorded_by, reconciliation_status
  )
  VALUES (
    p_student_id, p_amount, v_clean_txn_id, p_payment_date, p_payment_method,
    NULLIF(trim(COALESCE(p_screenshot_path, '')), ''), v_actor_id, p_reconciliation_status
  )
  RETURNING id INTO v_payment_id;

  INSERT INTO public.payment_allocations (payment_id, fee_due_id, allocated_amount)
  SELECT v_payment_id, (elem ->> 'fee_due_id')::uuid, (elem ->> 'allocated_amount')::integer
  FROM jsonb_array_elements(p_allocations) AS elem;

  RETURN v_payment_id;
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. Tighten Role-Based RLS Policies (Admin vs. Teacher Permissions)
-- ----------------------------------------------------------------------------

-- Students: Teachers can view; ONLY Admins can create, update, or delete
DROP POLICY IF EXISTS students_insert_active_staff ON public.students;
DROP POLICY IF EXISTS students_update_active_staff ON public.students;

CREATE POLICY students_insert_admin_only
  ON public.students FOR INSERT TO authenticated
  WITH CHECK (private.is_admin());

CREATE POLICY students_update_admin_only
  ON public.students FOR UPDATE TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- Fee Dues: Only Admins manage obligations; Teachers view only if permitted
DROP POLICY IF EXISTS fee_dues_select_active_staff ON public.fee_dues;
DROP POLICY IF EXISTS fee_dues_insert_active_staff ON public.fee_dues;
DROP POLICY IF EXISTS fee_dues_update_active_staff ON public.fee_dues;

CREATE POLICY fee_dues_select_permitted_staff
  ON public.fee_dues FOR SELECT TO authenticated
  USING (private.can_view_payments());

CREATE POLICY fee_dues_insert_admin_only
  ON public.fee_dues FOR INSERT TO authenticated
  WITH CHECK (private.is_admin());

CREATE POLICY fee_dues_update_admin_only
  ON public.fee_dues FOR UPDATE TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- Payments: View only if permitted; Insert only if authorized to record payments
DROP POLICY IF EXISTS payments_select_active_staff ON public.payments;
DROP POLICY IF EXISTS payments_insert_active_staff ON public.payments;

CREATE POLICY payments_select_permitted_staff
  ON public.payments FOR SELECT TO authenticated
  USING (private.can_view_payments());

CREATE POLICY payments_insert_permitted_staff
  ON public.payments FOR INSERT TO authenticated
  WITH CHECK (private.can_record_payments() AND recorded_by = auth.uid());

-- Payment Allocations: Mirror payments permissions
DROP POLICY IF EXISTS payment_allocations_select_active_staff ON public.payment_allocations;
DROP POLICY IF EXISTS payment_allocations_insert_active_staff ON public.payment_allocations;

CREATE POLICY payment_allocations_select_permitted_staff
  ON public.payment_allocations FOR SELECT TO authenticated
  USING (private.can_view_payments());

CREATE POLICY payment_allocations_insert_permitted_staff
  ON public.payment_allocations FOR INSERT TO authenticated
  WITH CHECK (
    private.can_record_payments()
    AND EXISTS (
      SELECT 1 FROM public.payments p
      WHERE p.id = payment_id
        AND (p.recorded_by = auth.uid() OR private.is_admin())
    )
  );

-- Application Settings: Admin only
CREATE POLICY app_settings_admin_only
  ON public.app_settings FOR ALL TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

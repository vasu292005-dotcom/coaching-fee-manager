-- ============================================================================
-- Coaching Fee Manager — Initial Production Schema (Supabase PostgreSQL)
-- File: supabase/migrations/001_initial_schema.sql
-- Notes:
--   * Do NOT run with unrestricted policies.
--   * Review every table, trigger, atomic RPC, and RLS policy before executing
--     in the Supabase SQL Editor.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Private Security & Audit Schema (not exposed via PostgREST API)
-- ----------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;

-- ----------------------------------------------------------------------------
-- 2. Core Tables
-- ----------------------------------------------------------------------------

-- 2.1 User Profiles (linked 1:1 with Supabase auth.users)
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL CHECK (length(trim(full_name)) >= 2),
  role text NOT NULL DEFAULT 'teacher' CHECK (role IN ('admin', 'teacher')),
  is_active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2.2 Coaching Batches (Class 11th & 12th)
CREATE TABLE public.batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_name text NOT NULL CHECK (length(trim(batch_name)) >= 2),
  class text NOT NULL CHECK (class IN ('11th', '12th')),
  days text[] NOT NULL CHECK (cardinality(days) >= 1),
  start_time time NOT NULL,
  end_time time NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT batches_time_order CHECK (end_time > start_time)
);

-- 2.3 Students
CREATE TABLE public.students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_code text NOT NULL UNIQUE CHECK (length(trim(student_code)) >= 3),
  student_name text NOT NULL CHECK (length(trim(student_name)) >= 2),
  class text NOT NULL CHECK (class IN ('11th', '12th')),
  batch_id uuid NOT NULL REFERENCES public.batches(id) ON DELETE RESTRICT,
  parent_name text NOT NULL CHECK (length(trim(parent_name)) >= 2),
  parent_phone text NOT NULL CHECK (
    regexp_replace(trim(parent_phone), '[\s-]', '', 'g') ~ '^(\+91)?[6-9]\d{9}$'
  ),
  monthly_fee integer NOT NULL CHECK (monthly_fee > 0),
  joining_date date NOT NULL DEFAULT CURRENT_DATE,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2.4 Monthly Fee Obligations (1 row per student per fee_month)
CREATE TABLE public.fee_dues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  fee_month text NOT NULL CHECK (fee_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  amount_due integer NOT NULL CHECK (amount_due > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_fee_dues_student_month UNIQUE (student_id, fee_month)
);

-- 2.5 Payment Transactions
CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  amount integer NOT NULL CHECK (amount > 0),
  transaction_id text,
  payment_date date NOT NULL,
  payment_method text NOT NULL CHECK (payment_method IN ('UPI', 'Cash', 'Bank Transfer')),
  screenshot_path text,
  recorded_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  reconciliation_status text NOT NULL DEFAULT 'needs_verification' CHECK (
    reconciliation_status IN ('recorded', 'needs_verification', 'reconciled', 'reversed')
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_non_cash_requires_txn_id CHECK (
    payment_method = 'Cash' OR (transaction_id IS NOT NULL AND length(trim(transaction_id)) >= 4)
  )
);

-- 2.6 Payment Allocations (links 1 payment across 1 or more fee_dues rows)
CREATE TABLE public.payment_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL REFERENCES public.payments(id) ON DELETE CASCADE,
  fee_due_id uuid NOT NULL REFERENCES public.fee_dues(id) ON DELETE RESTRICT,
  allocated_amount integer NOT NULL CHECK (allocated_amount > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_payment_allocations_payment_due UNIQUE (payment_id, fee_due_id)
);

-- 2.7 WhatsApp Screenshot Uploads & AI Extraction Records
CREATE TABLE public.uploads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  screenshot_path text NOT NULL CHECK (length(trim(screenshot_path)) > 0),
  extracted_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  matched_student_id uuid REFERENCES public.students(id) ON DELETE SET NULL,
  processing_status text NOT NULL DEFAULT 'pending' CHECK (
    processing_status IN ('pending', 'analyzed', 'confirmed', 'rejected', 'failed')
  ),
  uploaded_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2.8 Audit Logs (immutable change trail for critical tables)
CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  table_name text NOT NULL,
  record_id uuid,
  action text NOT NULL CHECK (action IN ('INSERT', 'UPDATE', 'DELETE')),
  actor_id uuid DEFAULT auth.uid(),
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 3. Indexes & Uniqueness Constraints
-- ----------------------------------------------------------------------------

CREATE INDEX idx_batches_class ON public.batches (class);
CREATE INDEX idx_students_batch_id ON public.students (batch_id);
CREATE INDEX idx_students_class_active ON public.students (class, is_active);
CREATE INDEX idx_fee_dues_student_month ON public.fee_dues (student_id, fee_month);
CREATE INDEX idx_payments_student_date ON public.payments (student_id, payment_date DESC);
CREATE INDEX idx_payments_status ON public.payments (reconciliation_status);
CREATE INDEX idx_payment_allocations_payment_id ON public.payment_allocations (payment_id);
CREATE INDEX idx_payment_allocations_fee_due_id ON public.payment_allocations (fee_due_id);
CREATE INDEX idx_uploads_status_created ON public.uploads (processing_status, created_at DESC);
CREATE INDEX idx_audit_logs_table_created ON public.audit_logs (table_name, created_at DESC);

-- Prevent duplicate non-empty Transaction IDs on non-reversed payments
CREATE UNIQUE INDEX uq_payments_active_transaction_id
  ON public.payments (upper(trim(transaction_id)))
  WHERE transaction_id IS NOT NULL
    AND trim(transaction_id) <> ''
    AND reconciliation_status <> 'reversed';

-- ----------------------------------------------------------------------------
-- 4. Derived Outstanding Balance View (No stored editable balance columns)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.fee_dues_summary
WITH (security_invoker = true) AS
SELECT
  fd.id AS fee_due_id,
  fd.student_id,
  fd.fee_month,
  fd.amount_due,
  COALESCE(
    SUM(pa.allocated_amount) FILTER (
      WHERE p.reconciliation_status IN ('recorded', 'reconciled')
    ),
    0
  )::integer AS amount_paid_settled,
  COALESCE(
    SUM(pa.allocated_amount) FILTER (
      WHERE p.reconciliation_status = 'needs_verification'
    ),
    0
  )::integer AS amount_pending_verification,
  GREATEST(
    0,
    fd.amount_due - COALESCE(
      SUM(pa.allocated_amount) FILTER (
        WHERE p.reconciliation_status IN ('recorded', 'reconciled')
      ),
      0
    )
  )::integer AS outstanding_balance,
  fd.created_at
FROM public.fee_dues fd
LEFT JOIN public.payment_allocations pa ON pa.fee_due_id = fd.id
LEFT JOIN public.payments p ON p.id = pa.payment_id
GROUP BY fd.id, fd.student_id, fd.fee_month, fd.amount_due, fd.created_at;

-- ----------------------------------------------------------------------------
-- 5. Private Helper Functions & Triggers (Outside Exposed Schema)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION private.is_active_staff()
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
      AND role IN ('admin', 'teacher')
  );
$$;

CREATE OR REPLACE FUNCTION private.is_admin()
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
      AND role = 'admin'
  );
$$;

-- Prevent teachers (or any non-admin) from escalating their role or reactivating themselves
CREATE OR REPLACE FUNCTION private.prevent_profile_privilege_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, pg_temp
AS $$
BEGIN
  IF (NEW.role IS DISTINCT FROM OLD.role OR NEW.is_active IS DISTINCT FROM OLD.is_active) THEN
    IF NOT private.is_admin() THEN
      RAISE EXCEPTION 'Only an active admin may modify profile role or active status.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_prevent_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION private.prevent_profile_privilege_escalation();

-- Automatically create an inactive teacher profile when a new auth user signs up
CREATE OR REPLACE FUNCTION private.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, role, is_active)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''), split_part(NEW.email, '@', 1)),
    'teacher',
    false
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION private.handle_new_auth_user();

-- Generic audit trigger for critical data mutations
CREATE OR REPLACE FUNCTION private.log_audit_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_record_id uuid;
  v_old jsonb;
  v_new jsonb;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_record_id := OLD.id;
    v_old := to_jsonb(OLD);
    v_new := NULL;
  ELSIF TG_OP = 'INSERT' THEN
    v_record_id := NEW.id;
    v_old := NULL;
    v_new := to_jsonb(NEW);
  ELSE
    v_record_id := NEW.id;
    v_old := to_jsonb(OLD);
    v_new := to_jsonb(NEW);
  END IF;

  INSERT INTO public.audit_logs (table_name, record_id, action, actor_id, old_data, new_data)
  VALUES (TG_TABLE_NAME, v_record_id, TG_OP, auth.uid(), v_old, v_new);

  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trg_audit_profiles
  AFTER INSERT OR UPDATE OR DELETE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION private.log_audit_event();

CREATE TRIGGER trg_audit_batches
  AFTER INSERT OR UPDATE OR DELETE ON public.batches
  FOR EACH ROW EXECUTE FUNCTION private.log_audit_event();

CREATE TRIGGER trg_audit_students
  AFTER INSERT OR UPDATE OR DELETE ON public.students
  FOR EACH ROW EXECUTE FUNCTION private.log_audit_event();

CREATE TRIGGER trg_audit_fee_dues
  AFTER INSERT OR UPDATE OR DELETE ON public.fee_dues
  FOR EACH ROW EXECUTE FUNCTION private.log_audit_event();

CREATE TRIGGER trg_audit_payments
  AFTER INSERT OR UPDATE OR DELETE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION private.log_audit_event();

CREATE TRIGGER trg_audit_payment_allocations
  AFTER INSERT OR UPDATE OR DELETE ON public.payment_allocations
  FOR EACH ROW EXECUTE FUNCTION private.log_audit_event();

-- ----------------------------------------------------------------------------
-- 6. Atomic Payment Recording Function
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
  -- 1. Check that authenticated user has permission
  IF v_actor_id IS NULL OR NOT private.is_active_staff() THEN
    RAISE EXCEPTION 'Unauthorized: active admin or teacher account required to record payments.';
  END IF;

  -- Check that student exists
  IF NOT EXISTS (SELECT 1 FROM public.students WHERE id = p_student_id) THEN
    RAISE EXCEPTION 'Student % does not exist.', p_student_id;
  END IF;

  -- Check reconciliation status integrity (screenshot uploads cannot self-reconcile)
  IF p_reconciliation_status NOT IN ('recorded', 'needs_verification') THEN
    RAISE EXCEPTION 'Invalid initial reconciliation status: %. Must be recorded or needs_verification.', p_reconciliation_status;
  END IF;

  -- 2. Check that transaction ID is not already recorded (for non-empty transaction IDs)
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

  -- 3. Validate payment amount
  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be greater than zero.';
  END IF;

  -- 4. Validate allocations payload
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

    -- Lock target fee_due row to prevent concurrent over-allocation
    SELECT *
    INTO v_due_row
    FROM public.fee_dues
    WHERE id = v_fee_due_id
    FOR UPDATE;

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

    -- 6. Ensure allocations do not exceed outstanding dues
    IF (v_existing_allocated + v_alloc_amount) > v_due_row.amount_due THEN
      RAISE EXCEPTION
        'Allocation of % exceeds remaining due (%) for fee month %.',
        v_alloc_amount,
        (v_due_row.amount_due - v_existing_allocated),
        v_due_row.fee_month;
    END IF;

    v_total_allocated := v_total_allocated + v_alloc_amount;
  END LOOP;

  -- 5. Ensure total allocations equal the payment amount
  IF v_total_allocated <> p_amount THEN
    RAISE EXCEPTION
      'Total allocated amount (%) must equal payment amount (%).',
      v_total_allocated,
      p_amount;
  END IF;

  -- 7. Insert the payment
  INSERT INTO public.payments (
    student_id,
    amount,
    transaction_id,
    payment_date,
    payment_method,
    screenshot_path,
    recorded_by,
    reconciliation_status
  )
  VALUES (
    p_student_id,
    p_amount,
    v_clean_txn_id,
    p_payment_date,
    p_payment_method,
    NULLIF(trim(COALESCE(p_screenshot_path, '')), ''),
    v_actor_id,
    p_reconciliation_status
  )
  RETURNING id INTO v_payment_id;

  -- 8. Insert its allocations
  INSERT INTO public.payment_allocations (payment_id, fee_due_id, allocated_amount)
  SELECT
    v_payment_id,
    (elem ->> 'fee_due_id')::uuid,
    (elem ->> 'allocated_amount')::integer
  FROM jsonb_array_elements(p_allocations) AS elem;

  -- 9. Any exception raised above rolls back the entire transaction automatically
  RETURN v_payment_id;
END;
$$;

REVOKE ALL ON FUNCTION public.record_payment_with_allocations(uuid, integer, text, date, text, text, text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_payment_with_allocations(uuid, integer, text, date, text, text, text, jsonb) TO authenticated;

-- ----------------------------------------------------------------------------
-- 7. Row Level Security (RLS) & Role-Based Access Policies
-- ----------------------------------------------------------------------------

-- Revoke anonymous access across all public tables
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fee_dues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uploads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- 7.1 Profiles Policies
CREATE POLICY profiles_select_own_or_admin
  ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR private.is_admin());

CREATE POLICY profiles_insert_admin_only
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (private.is_admin());

CREATE POLICY profiles_update_self_or_admin
  ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid() OR private.is_admin())
  WITH CHECK (id = auth.uid() OR private.is_admin());

CREATE POLICY profiles_delete_admin_only
  ON public.profiles FOR DELETE TO authenticated
  USING (private.is_admin());

-- 7.2 Batches Policies
CREATE POLICY batches_select_active_staff
  ON public.batches FOR SELECT TO authenticated
  USING (private.is_active_staff());

CREATE POLICY batches_manage_admin_only
  ON public.batches FOR ALL TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- 7.3 Students Policies (Authorized teachers & admins manage student records)
CREATE POLICY students_select_active_staff
  ON public.students FOR SELECT TO authenticated
  USING (private.is_active_staff());

CREATE POLICY students_insert_active_staff
  ON public.students FOR INSERT TO authenticated
  WITH CHECK (private.is_active_staff());

CREATE POLICY students_update_active_staff
  ON public.students FOR UPDATE TO authenticated
  USING (private.is_active_staff())
  WITH CHECK (private.is_active_staff());

CREATE POLICY students_delete_admin_only
  ON public.students FOR DELETE TO authenticated
  USING (private.is_admin());

-- 7.4 Fee Dues Policies
CREATE POLICY fee_dues_select_active_staff
  ON public.fee_dues FOR SELECT TO authenticated
  USING (private.is_active_staff());

CREATE POLICY fee_dues_insert_active_staff
  ON public.fee_dues FOR INSERT TO authenticated
  WITH CHECK (private.is_active_staff());

CREATE POLICY fee_dues_update_active_staff
  ON public.fee_dues FOR UPDATE TO authenticated
  USING (private.is_active_staff())
  WITH CHECK (private.is_active_staff());

CREATE POLICY fee_dues_delete_admin_only
  ON public.fee_dues FOR DELETE TO authenticated
  USING (private.is_admin());

-- 7.5 Payments Policies
CREATE POLICY payments_select_active_staff
  ON public.payments FOR SELECT TO authenticated
  USING (private.is_active_staff());

CREATE POLICY payments_insert_active_staff
  ON public.payments FOR INSERT TO authenticated
  WITH CHECK (private.is_active_staff() AND recorded_by = auth.uid());

CREATE POLICY payments_update_admin_only
  ON public.payments FOR UPDATE TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

CREATE POLICY payments_delete_admin_only
  ON public.payments FOR DELETE TO authenticated
  USING (private.is_admin());

-- 7.6 Payment Allocations Policies
CREATE POLICY payment_allocations_select_active_staff
  ON public.payment_allocations FOR SELECT TO authenticated
  USING (private.is_active_staff());

CREATE POLICY payment_allocations_insert_active_staff
  ON public.payment_allocations FOR INSERT TO authenticated
  WITH CHECK (
    private.is_active_staff()
    AND EXISTS (
      SELECT 1
      FROM public.payments p
      WHERE p.id = payment_id
        AND (p.recorded_by = auth.uid() OR private.is_admin())
    )
  );

CREATE POLICY payment_allocations_update_delete_admin_only
  ON public.payment_allocations FOR UPDATE TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

CREATE POLICY payment_allocations_delete_admin_only
  ON public.payment_allocations FOR DELETE TO authenticated
  USING (private.is_admin());

-- 7.7 Uploads Policies
CREATE POLICY uploads_select_active_staff
  ON public.uploads FOR SELECT TO authenticated
  USING (private.is_active_staff());

CREATE POLICY uploads_insert_active_staff
  ON public.uploads FOR INSERT TO authenticated
  WITH CHECK (private.is_active_staff() AND uploaded_by = auth.uid());

CREATE POLICY uploads_update_owner_or_admin
  ON public.uploads FOR UPDATE TO authenticated
  USING (private.is_admin() OR (private.is_active_staff() AND uploaded_by = auth.uid()))
  WITH CHECK (private.is_admin() OR (private.is_active_staff() AND uploaded_by = auth.uid()));

CREATE POLICY uploads_delete_admin_only
  ON public.uploads FOR DELETE TO authenticated
  USING (private.is_admin());

-- 7.8 Audit Logs Policies (Admin read-only; writes performed by SECURITY DEFINER triggers)
CREATE POLICY audit_logs_select_admin_only
  ON public.audit_logs FOR SELECT TO authenticated
  USING (private.is_admin());

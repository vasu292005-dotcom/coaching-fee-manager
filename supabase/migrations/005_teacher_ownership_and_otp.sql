-- ============================================================================
-- Coaching Fee Manager — Multi-Teacher Ownership & Passwordless Email OTP
-- File: supabase/migrations/005_teacher_ownership_and_otp.sql
-- Prerequisite: 001_initial_schema.sql through 004_fee_allocation_engine.sql
-- Notes:
--   * Existing database contains TEST DATA ONLY; this migration cleans test rows
--     to enforce strict per-teacher NOT NULL ownership (`owner_id = auth.uid()`).
--   * Completely removes administrator/staff/invitation role distinctions.
--   * Every verified auth.users account automatically receives an active teacher profile.
--   * Enforces teacher-only isolation across PostgreSQL RLS, child FKs, RPCs,
--     and private Supabase Storage ('payment-screenshots').
--   * Review carefully and apply manually via Supabase SQL Editor.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Clean Test Data Only Before Applying Strict Teacher Ownership Constraints
-- ----------------------------------------------------------------------------
TRUNCATE TABLE
  public.payment_allocations,
  public.payments,
  public.uploads,
  public.fee_dues,
  public.students,
  public.batches,
  public.audit_logs,
  public.app_settings,
  public.profiles
CASCADE;

-- ----------------------------------------------------------------------------
-- 2. Drop Obsolete Admin / Staff / Centre Policies, Triggers & Helper Functions
-- ----------------------------------------------------------------------------

-- Storage policies (003)
DROP POLICY IF EXISTS payment_screenshots_select_centre_staff ON storage.objects;
DROP POLICY IF EXISTS payment_screenshots_insert_centre_staff ON storage.objects;
DROP POLICY IF EXISTS payment_screenshots_delete_centre_admin ON storage.objects;

-- Table policies (001, 002, 003)
DROP POLICY IF EXISTS profiles_select_own_or_admin ON public.profiles;
DROP POLICY IF EXISTS profiles_insert_admin_only ON public.profiles;
DROP POLICY IF EXISTS profiles_update_self_or_admin ON public.profiles;
DROP POLICY IF EXISTS profiles_delete_admin_only ON public.profiles;

DROP POLICY IF EXISTS app_settings_admin_only ON public.app_settings;

DROP POLICY IF EXISTS batches_select_active_staff ON public.batches;
DROP POLICY IF EXISTS batches_manage_admin_only ON public.batches;

DROP POLICY IF EXISTS students_select_active_staff ON public.students;
DROP POLICY IF EXISTS students_insert_active_staff ON public.students;
DROP POLICY IF EXISTS students_update_active_staff ON public.students;
DROP POLICY IF EXISTS students_insert_admin_only ON public.students;
DROP POLICY IF EXISTS students_update_admin_only ON public.students;
DROP POLICY IF EXISTS students_delete_admin_only ON public.students;

DROP POLICY IF EXISTS fee_dues_select_active_staff ON public.fee_dues;
DROP POLICY IF EXISTS fee_dues_insert_active_staff ON public.fee_dues;
DROP POLICY IF EXISTS fee_dues_update_active_staff ON public.fee_dues;
DROP POLICY IF EXISTS fee_dues_select_permitted_staff ON public.fee_dues;
DROP POLICY IF EXISTS fee_dues_insert_admin_only ON public.fee_dues;
DROP POLICY IF EXISTS fee_dues_update_admin_only ON public.fee_dues;
DROP POLICY IF EXISTS fee_dues_delete_admin_only ON public.fee_dues;

DROP POLICY IF EXISTS payments_select_active_staff ON public.payments;
DROP POLICY IF EXISTS payments_insert_active_staff ON public.payments;
DROP POLICY IF EXISTS payments_select_permitted_staff ON public.payments;
DROP POLICY IF EXISTS payments_insert_permitted_staff ON public.payments;
DROP POLICY IF EXISTS payments_update_admin_only ON public.payments;
DROP POLICY IF EXISTS payments_delete_admin_only ON public.payments;

DROP POLICY IF EXISTS payment_allocations_select_active_staff ON public.payment_allocations;
DROP POLICY IF EXISTS payment_allocations_insert_active_staff ON public.payment_allocations;
DROP POLICY IF EXISTS payment_allocations_select_permitted_staff ON public.payment_allocations;
DROP POLICY IF EXISTS payment_allocations_insert_permitted_staff ON public.payment_allocations;
DROP POLICY IF EXISTS payment_allocations_update_delete_admin_only ON public.payment_allocations;
DROP POLICY IF EXISTS payment_allocations_delete_admin_only ON public.payment_allocations;

DROP POLICY IF EXISTS uploads_select_active_staff ON public.uploads;
DROP POLICY IF EXISTS uploads_insert_active_staff ON public.uploads;
DROP POLICY IF EXISTS uploads_update_owner_or_admin ON public.uploads;
DROP POLICY IF EXISTS uploads_delete_admin_only ON public.uploads;
DROP POLICY IF EXISTS uploads_select_centre_staff ON public.uploads;
DROP POLICY IF EXISTS uploads_insert_centre_staff ON public.uploads;
DROP POLICY IF EXISTS uploads_update_centre_staff ON public.uploads;
DROP POLICY IF EXISTS uploads_delete_centre_admin_only ON public.uploads;

DROP POLICY IF EXISTS audit_logs_select_admin_only ON public.audit_logs;

-- Old privilege triggers & helpers
DROP TRIGGER IF EXISTS trg_profiles_prevent_escalation ON public.profiles;
DROP TRIGGER IF EXISTS trg_on_auth_user_created ON auth.users;

DROP FUNCTION IF EXISTS private.is_admin() CASCADE;
DROP FUNCTION IF EXISTS private.is_active_staff() CASCADE;
DROP FUNCTION IF EXISTS private.can_view_payments() CASCADE;
DROP FUNCTION IF EXISTS private.can_record_payments() CASCADE;
DROP FUNCTION IF EXISTS private.is_active_centre_staff(text) CASCADE;
DROP FUNCTION IF EXISTS private.is_centre_admin(text) CASCADE;
DROP FUNCTION IF EXISTS private.prevent_profile_privilege_escalation() CASCADE;

-- ----------------------------------------------------------------------------
-- 3. Refactor Profiles, App Settings & Tables for Teacher Ownership
-- ----------------------------------------------------------------------------

-- 3.1 Profiles: every verified user is an independent active teacher
ALTER TABLE public.profiles
  DROP COLUMN IF EXISTS can_record_payments,
  DROP COLUMN IF EXISTS can_view_payments,
  DROP COLUMN IF EXISTS invited_by,
  DROP COLUMN IF EXISTS coaching_centre_id;

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_role_check,
  DROP CONSTRAINT IF EXISTS profiles_role_teacher_only;

ALTER TABLE public.profiles
  ALTER COLUMN role SET DEFAULT 'teacher',
  ALTER COLUMN is_active SET DEFAULT true,
  ADD CONSTRAINT profiles_role_teacher_only CHECK (role = 'teacher');

-- 3.2 App Settings: per-teacher centre & fee configuration
ALTER TABLE public.app_settings
  DROP CONSTRAINT IF EXISTS uq_app_settings_owner,
  DROP COLUMN IF EXISTS updated_by,
  ADD COLUMN IF NOT EXISTS owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS whatsapp_reminder_template text NOT NULL DEFAULT
    'Namaste {guardianName}, gentle reminder that monthly coaching fee of {amount} for {studentName} ({batchName}) for {month} is pending. Kindly pay via UPI ({upiId}) and share the screenshot on WhatsApp. - {centreName}',
  ADD CONSTRAINT uq_app_settings_owner UNIQUE (owner_id);

-- 3.3 Batches: add owner_id + batch metadata + composite FK target (id, owner_id)
ALTER TABLE public.batches
  ADD COLUMN IF NOT EXISTS owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS batch_code text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS stream text NOT NULL DEFAULT 'Science',
  ADD COLUMN IF NOT EXISTS subjects text[] NOT NULL DEFAULT ARRAY['Physics', 'Chemistry', 'Mathematics'],
  ADD COLUMN IF NOT EXISTS monthly_fee integer NOT NULL DEFAULT 4500 CHECK (monthly_fee > 0),
  ADD COLUMN IF NOT EXISTS capacity integer NOT NULL DEFAULT 30 CHECK (capacity > 0),
  ADD COLUMN IF NOT EXISTS room text NOT NULL DEFAULT 'Classroom A',
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;

ALTER TABLE public.batches
  DROP CONSTRAINT IF EXISTS uq_batches_id_owner,
  ADD CONSTRAINT uq_batches_id_owner UNIQUE (id, owner_id);

CREATE INDEX IF NOT EXISTS idx_batches_owner_class
  ON public.batches (owner_id, class);

-- 3.4 Schedules: teacher-owned class schedule slots linked to own batch
CREATE TABLE IF NOT EXISTS public.schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  batch_id uuid NOT NULL,
  day_of_week text NOT NULL CHECK (
    day_of_week IN ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday')
  ),
  start_time time NOT NULL,
  end_time time NOT NULL,
  subject text NOT NULL DEFAULT 'Coaching Class',
  room text NOT NULL DEFAULT 'Classroom A',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_schedules_time_order CHECK (end_time > start_time),
  CONSTRAINT fk_schedules_batch_owner FOREIGN KEY (batch_id, owner_id)
    REFERENCES public.batches(id, owner_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_schedules_owner_batch
  ON public.schedules (owner_id, batch_id);

-- 3.5 Students: unique student_code PER TEACHER (not global) + matching batch owner FK
ALTER TABLE public.students
  DROP CONSTRAINT IF EXISTS students_student_code_key,
  DROP CONSTRAINT IF EXISTS students_batch_id_fkey;

ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS class_days text NOT NULL DEFAULT '';

ALTER TABLE public.students
  DROP CONSTRAINT IF EXISTS uq_students_owner_code,
  DROP CONSTRAINT IF EXISTS uq_students_id_owner,
  DROP CONSTRAINT IF EXISTS fk_students_batch_owner,
  ADD CONSTRAINT uq_students_owner_code UNIQUE (owner_id, student_code),
  ADD CONSTRAINT uq_students_id_owner UNIQUE (id, owner_id),
  ADD CONSTRAINT fk_students_batch_owner FOREIGN KEY (batch_id, owner_id)
    REFERENCES public.batches(id, owner_id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_students_owner_active
  ON public.students (owner_id, is_active, class);

-- 3.6 Fee Dues: owned by teacher, strictly tied to own student
ALTER TABLE public.fee_dues
  DROP CONSTRAINT IF EXISTS fee_dues_student_id_fkey;

ALTER TABLE public.fee_dues
  ADD COLUMN IF NOT EXISTS owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE public.fee_dues
  DROP CONSTRAINT IF EXISTS fk_fee_dues_student_owner,
  DROP CONSTRAINT IF EXISTS uq_fee_dues_id_owner,
  ADD CONSTRAINT fk_fee_dues_student_owner FOREIGN KEY (student_id, owner_id)
    REFERENCES public.students(id, owner_id) ON DELETE CASCADE,
  ADD CONSTRAINT uq_fee_dues_id_owner UNIQUE (id, owner_id);

CREATE INDEX IF NOT EXISTS idx_fee_dues_owner_month
  ON public.fee_dues (owner_id, fee_month);

-- 3.7 Payments: owned by teacher, duplicate txn check scoped per teacher, auditable reversal
ALTER TABLE public.payments
  DROP CONSTRAINT IF EXISTS payments_student_id_fkey,
  DROP COLUMN IF EXISTS coaching_centre_id;

DROP INDEX IF EXISTS uq_payments_active_transaction_id;

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS corrected_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE public.payments
  DROP CONSTRAINT IF EXISTS fk_payments_student_owner,
  DROP CONSTRAINT IF EXISTS uq_payments_id_owner,
  ADD CONSTRAINT fk_payments_student_owner FOREIGN KEY (student_id, owner_id)
    REFERENCES public.students(id, owner_id) ON DELETE RESTRICT,
  ADD CONSTRAINT uq_payments_id_owner UNIQUE (id, owner_id);

-- Duplicate transaction ID check scoped per teacher (non-reversed payments only)
CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_owner_active_transaction_id
  ON public.payments (owner_id, upper(trim(transaction_id)))
  WHERE transaction_id IS NOT NULL
    AND trim(transaction_id) <> ''
    AND reconciliation_status <> 'reversed';

CREATE INDEX IF NOT EXISTS idx_payments_owner_date
  ON public.payments (owner_id, payment_date DESC);

-- 3.8 Payment Allocations: owned by teacher, strictly linking own payment + own fee_due
ALTER TABLE public.payment_allocations
  DROP CONSTRAINT IF EXISTS payment_allocations_payment_id_fkey,
  DROP CONSTRAINT IF EXISTS payment_allocations_fee_due_id_fkey;

ALTER TABLE public.payment_allocations
  ADD COLUMN IF NOT EXISTS owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE public.payment_allocations
  DROP CONSTRAINT IF EXISTS fk_alloc_payment_owner,
  DROP CONSTRAINT IF EXISTS fk_alloc_due_owner,
  ADD CONSTRAINT fk_alloc_payment_owner FOREIGN KEY (payment_id, owner_id)
    REFERENCES public.payments(id, owner_id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_alloc_due_owner FOREIGN KEY (fee_due_id, owner_id)
    REFERENCES public.fee_dues(id, owner_id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_allocations_owner_payment
  ON public.payment_allocations (owner_id, payment_id);

-- 3.9 Uploads: owned by teacher, path prefix strictly <teacher_uuid>/<upload_uuid>/<file_uuid>.<ext>
ALTER TABLE public.uploads
  DROP CONSTRAINT IF EXISTS uploads_matched_student_id_fkey,
  DROP CONSTRAINT IF EXISTS chk_uploads_private_object_path,
  DROP COLUMN IF EXISTS coaching_centre_id;

ALTER TABLE public.uploads
  ADD COLUMN IF NOT EXISTS owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE public.uploads
  DROP CONSTRAINT IF EXISTS fk_uploads_student_owner,
  DROP CONSTRAINT IF EXISTS chk_uploads_owner_object_path,
  ADD CONSTRAINT fk_uploads_student_owner FOREIGN KEY (matched_student_id, owner_id)
    REFERENCES public.students(id, owner_id) ON DELETE SET NULL,
  ADD CONSTRAINT chk_uploads_owner_object_path CHECK (
    screenshot_path !~* '^https?://'
    AND screenshot_path ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$'
    AND split_part(screenshot_path, '/', 1) = owner_id::text
    AND split_part(screenshot_path, '/', 2) = id::text
  );

DROP INDEX IF EXISTS idx_uploads_centre_created;
CREATE INDEX IF NOT EXISTS idx_uploads_owner_created
  ON public.uploads (owner_id, created_at DESC);

-- 3.10 Audit Logs: associate every audit row with its owning teacher
ALTER TABLE public.audit_logs
  ADD COLUMN IF NOT EXISTS owner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_audit_logs_owner_created
  ON public.audit_logs (owner_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 4. Teacher OTP Provisioning, Profile Guard & Audit Trigger Functions
-- ----------------------------------------------------------------------------

-- Keep role fixed as 'teacher' and prevent profile hijacking
CREATE OR REPLACE FUNCTION private.prevent_profile_role_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'Profile ID cannot be modified.';
  END IF;
  IF NEW.role IS DISTINCT FROM OLD.role OR NEW.role <> 'teacher' THEN
    RAISE EXCEPTION 'Account role is managed automatically as teacher.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_role_guard ON public.profiles;
CREATE TRIGGER trg_profiles_role_guard
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION private.prevent_profile_role_change();

-- Automatically provision an active teacher profile & default settings on OTP registration/login
-- Never reads or trusts role/permissions from user_metadata.
CREATE OR REPLACE FUNCTION private.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_display_name text;
BEGIN
  v_display_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    split_part(COALESCE(NEW.email, 'Teacher'), '@', 1)
  );

  INSERT INTO public.profiles (id, email, full_name, role, is_active)
  VALUES (NEW.id, NEW.email, v_display_name, 'teacher', true)
  ON CONFLICT (id) DO UPDATE
    SET email = COALESCE(EXCLUDED.email, public.profiles.email);

  INSERT INTO public.app_settings (owner_id, centre_name, upi_id, academic_session, monthly_due_day)
  VALUES (NEW.id, v_display_name || '''s Classes', '', '2026-27', 10)
  ON CONFLICT (owner_id) DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_on_auth_user_created
  AFTER INSERT OR UPDATE OF email_confirmed_at, confirmed_at ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION private.handle_new_auth_user();

-- Backfill existing verified auth.users (if any) into clean teacher profiles
INSERT INTO public.profiles (id, email, full_name, role, is_active)
SELECT
  u.id,
  u.email,
  COALESCE(NULLIF(trim(u.raw_user_meta_data ->> 'full_name'), ''), split_part(COALESCE(u.email, 'Teacher'), '@', 1)),
  'teacher',
  true
FROM auth.users u
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.app_settings (owner_id, centre_name, upi_id, academic_session, monthly_due_day)
SELECT
  p.id,
  p.full_name || '''s Classes',
  '',
  '2026-27',
  10
FROM public.profiles p
ON CONFLICT (owner_id) DO NOTHING;

-- Update audit trigger to persist owner_id accurately
CREATE OR REPLACE FUNCTION private.log_audit_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_record_id uuid;
  v_owner_id uuid;
  v_old jsonb;
  v_new jsonb;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_record_id := OLD.id;
    v_old := to_jsonb(OLD);
    v_new := NULL;
    v_owner_id := COALESCE((v_old ->> 'owner_id')::uuid, CASE WHEN TG_TABLE_NAME = 'profiles' THEN OLD.id ELSE auth.uid() END);
  ELSIF TG_OP = 'INSERT' THEN
    v_record_id := NEW.id;
    v_old := NULL;
    v_new := to_jsonb(NEW);
    v_owner_id := COALESCE((v_new ->> 'owner_id')::uuid, CASE WHEN TG_TABLE_NAME = 'profiles' THEN NEW.id ELSE auth.uid() END);
  ELSE
    v_record_id := NEW.id;
    v_old := to_jsonb(OLD);
    v_new := to_jsonb(NEW);
    v_owner_id := COALESCE((v_new ->> 'owner_id')::uuid, CASE WHEN TG_TABLE_NAME = 'profiles' THEN NEW.id ELSE auth.uid() END);
  END IF;

  INSERT INTO public.audit_logs (table_name, record_id, owner_id, action, actor_id, old_data, new_data)
  VALUES (TG_TABLE_NAME, v_record_id, v_owner_id, TG_OP, auth.uid(), v_old, v_new);

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_schedules ON public.schedules;
CREATE TRIGGER trg_audit_schedules
  AFTER INSERT OR UPDATE OR DELETE ON public.schedules
  FOR EACH ROW EXECUTE FUNCTION private.log_audit_event();

-- Preserve owner_id immutability on payments updates too
CREATE OR REPLACE FUNCTION private.prevent_silent_payment_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Payment history is immutable: records cannot be deleted. Reverse the payment with an audit reason instead.';
  END IF;

  IF TG_TABLE_NAME = 'payment_allocations' THEN
    RAISE EXCEPTION 'Payment allocations are immutable and cannot be modified silently.';
  END IF;

  IF (
    NEW.owner_id IS DISTINCT FROM OLD.owner_id
    OR NEW.student_id IS DISTINCT FROM OLD.student_id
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
    NEW.corrected_by := COALESCE(NEW.corrected_by, auth.uid());
  END IF;

  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. Update Views & Owner-Scoped Transactional Functions
-- ----------------------------------------------------------------------------

DROP VIEW IF EXISTS public.fee_dues_summary CASCADE;

CREATE VIEW public.fee_dues_summary
WITH (security_invoker = true) AS
SELECT
  fd.id AS fee_due_id,
  fd.owner_id,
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
LEFT JOIN public.payment_allocations pa
  ON pa.fee_due_id = fd.id AND pa.owner_id = fd.owner_id
LEFT JOIN public.payments p
  ON p.id = pa.payment_id AND p.owner_id = fd.owner_id
GROUP BY fd.id, fd.owner_id, fd.student_id, fd.fee_month, fd.amount_due, fd.created_at;

REVOKE ALL ON public.fee_dues_summary FROM anon;
GRANT SELECT ON public.fee_dues_summary TO authenticated;

-- Generate monthly obligations independently for the authenticated teacher's students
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
      interval '1 month'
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

-- Atomic Payment & Multi-Month Allocation RPC scoped strictly to the owning teacher (`auth.uid()`)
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
SET search_path = public, pg_temp
AS $$
DECLARE
  v_owner_id uuid := auth.uid();
  v_payment_id uuid;
  v_total_allocated integer := 0;
  v_item record;
  v_due_row public.fee_dues%ROWTYPE;
  v_existing_allocated integer;
  v_clean_txn_id text := NULLIF(trim(COALESCE(p_transaction_id, '')), '');
  v_clean_screenshot text := NULLIF(trim(COALESCE(p_screenshot_path, '')), '');
BEGIN
  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: authenticated teacher account required.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = v_owner_id AND is_active = true
  ) THEN
    RAISE EXCEPTION 'Forbidden: active teacher profile required.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.students WHERE id = p_student_id AND owner_id = v_owner_id
  ) THEN
    RAISE EXCEPTION 'Forbidden or not found: student % does not belong to your account.', p_student_id;
  END IF;

  IF v_clean_screenshot IS NOT NULL THEN
    IF v_clean_screenshot ~* '^https?://' OR split_part(v_clean_screenshot, '/', 1) <> v_owner_id::text THEN
      RAISE EXCEPTION 'Forbidden: screenshot path does not belong to your account.';
    END IF;
  END IF;

  IF p_reconciliation_status NOT IN ('recorded', 'needs_verification') THEN
    RAISE EXCEPTION 'Invalid initial reconciliation status: %.', p_reconciliation_status;
  END IF;

  IF p_payment_method <> 'Cash' AND v_clean_txn_id IS NULL THEN
    RAISE EXCEPTION 'Transaction ID is required for % payments.', p_payment_method;
  END IF;

  -- Duplicate transaction check scoped per teacher
  IF v_clean_txn_id IS NOT NULL THEN
    IF EXISTS (
      SELECT 1
      FROM public.payments
      WHERE owner_id = v_owner_id
        AND upper(trim(transaction_id)) = upper(v_clean_txn_id)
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

    SELECT * INTO v_due_row
    FROM public.fee_dues
    WHERE id = v_item.fee_due_id AND owner_id = v_owner_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Fee due % not found for your account.', v_item.fee_due_id;
    END IF;
    IF v_due_row.student_id <> p_student_id THEN
      RAISE EXCEPTION 'Fee due % does not belong to student %.', v_item.fee_due_id, p_student_id;
    END IF;

    SELECT COALESCE(SUM(pa.allocated_amount), 0)::integer
    INTO v_existing_allocated
    FROM public.payment_allocations pa
    JOIN public.payments p ON p.id = pa.payment_id AND p.owner_id = v_owner_id
    WHERE pa.fee_due_id = v_item.fee_due_id
      AND pa.owner_id = v_owner_id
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

  IF v_total_allocated <> p_amount THEN
    RAISE EXCEPTION 'Total allocated amount (%) must equal payment amount (%).', v_total_allocated, p_amount;
  END IF;

  INSERT INTO public.payments (
    owner_id,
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
    v_owner_id,
    p_student_id,
    p_amount,
    v_clean_txn_id,
    p_payment_date,
    p_payment_method,
    v_clean_screenshot,
    v_owner_id,
    p_reconciliation_status
  )
  RETURNING id INTO v_payment_id;

  INSERT INTO public.payment_allocations (owner_id, payment_id, fee_due_id, allocated_amount)
  SELECT v_owner_id, v_payment_id, (elem ->> 'fee_due_id')::uuid, (elem ->> 'allocated_amount')::integer
  FROM jsonb_array_elements(p_allocations) AS elem;

  RETURN v_payment_id;
END;
$$;

-- ----------------------------------------------------------------------------
-- 6. Strict Teacher-Only Row Level Security (RLS) Policies
-- ----------------------------------------------------------------------------

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fee_dues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uploads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Profiles: strictly own row
DROP POLICY IF EXISTS profiles_select_self ON public.profiles;
CREATE POLICY profiles_select_self
  ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid());

DROP POLICY IF EXISTS profiles_update_self ON public.profiles;
CREATE POLICY profiles_update_self
  ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND role = 'teacher');

-- App Settings: strictly own settings
DROP POLICY IF EXISTS app_settings_owner_all ON public.app_settings;
CREATE POLICY app_settings_owner_all
  ON public.app_settings FOR ALL TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

-- Batches: strictly own batches
DROP POLICY IF EXISTS batches_owner_all ON public.batches;
CREATE POLICY batches_owner_all
  ON public.batches FOR ALL TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

-- Schedules: strictly own schedules
DROP POLICY IF EXISTS schedules_owner_all ON public.schedules;
CREATE POLICY schedules_owner_all
  ON public.schedules FOR ALL TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

-- Students: strictly own students (FKs enforce own batch_id too)
DROP POLICY IF EXISTS students_owner_all ON public.students;
CREATE POLICY students_owner_all
  ON public.students FOR ALL TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

-- Fee Dues: strictly own students' dues
DROP POLICY IF EXISTS fee_dues_owner_all ON public.fee_dues;
CREATE POLICY fee_dues_owner_all
  ON public.fee_dues FOR ALL TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

-- Payments: strictly own payments (immutability trigger prevents silent edits/deletes)
DROP POLICY IF EXISTS payments_owner_select ON public.payments;
CREATE POLICY payments_owner_select
  ON public.payments FOR SELECT TO authenticated
  USING (owner_id = auth.uid());

DROP POLICY IF EXISTS payments_owner_insert ON public.payments;
CREATE POLICY payments_owner_insert
  ON public.payments FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid() AND recorded_by = auth.uid());

DROP POLICY IF EXISTS payments_owner_update ON public.payments;
CREATE POLICY payments_owner_update
  ON public.payments FOR UPDATE TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

-- Payment Allocations: strictly own allocations (immutability trigger blocks edit/delete)
DROP POLICY IF EXISTS payment_allocations_owner_select ON public.payment_allocations;
CREATE POLICY payment_allocations_owner_select
  ON public.payment_allocations FOR SELECT TO authenticated
  USING (owner_id = auth.uid());

DROP POLICY IF EXISTS payment_allocations_owner_insert ON public.payment_allocations;
CREATE POLICY payment_allocations_owner_insert
  ON public.payment_allocations FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid());

-- Uploads: strictly own screenshot intake records
DROP POLICY IF EXISTS uploads_owner_all ON public.uploads;
CREATE POLICY uploads_owner_all
  ON public.uploads FOR ALL TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (
    owner_id = auth.uid()
    AND uploaded_by = auth.uid()
    AND split_part(screenshot_path, '/', 1) = auth.uid()::text
    AND split_part(screenshot_path, '/', 2) = id::text
  );

-- Audit Logs: teacher can read only their own audit records
DROP POLICY IF EXISTS audit_logs_owner_select ON public.audit_logs;
CREATE POLICY audit_logs_owner_select
  ON public.audit_logs FOR SELECT TO authenticated
  USING (owner_id = auth.uid());

-- ----------------------------------------------------------------------------
-- 7. Supabase Storage RLS Policies on Private Bucket 'payment-screenshots'
--    Path structure: <teacher_uuid>/<upload_uuid>/<file_uuid>.<extension>
-- ----------------------------------------------------------------------------
UPDATE storage.buckets
SET
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp']
WHERE id = 'payment-screenshots';

DROP POLICY IF EXISTS payment_screenshots_select_teacher_own ON storage.objects;
DROP POLICY IF EXISTS payment_screenshots_insert_teacher_own ON storage.objects;
DROP POLICY IF EXISTS payment_screenshots_delete_teacher_own ON storage.objects;

CREATE POLICY payment_screenshots_select_teacher_own
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'payment-screenshots'
    AND array_length(storage.foldername(name), 1) = 2
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY payment_screenshots_insert_teacher_own
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'payment-screenshots'
    AND array_length(storage.foldername(name), 1) = 2
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND name ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$'
    AND COALESCE(metadata ->> 'mimetype', '') IN ('image/jpeg', 'image/png', 'image/webp')
    AND COALESCE((metadata ->> 'size')::bigint, 0) > 0
    AND COALESCE((metadata ->> 'size')::bigint, 0) <= 5242880
  );

CREATE POLICY payment_screenshots_delete_teacher_own
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'payment-screenshots'
    AND array_length(storage.foldername(name), 1) = 2
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

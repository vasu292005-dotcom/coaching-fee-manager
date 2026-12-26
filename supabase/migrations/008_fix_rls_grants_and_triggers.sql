-- ============================================================================
-- Coaching Fee Manager — Fix RLS 42501 Errors, Grants & Trigger Access
-- File: supabase/migrations/008_fix_rls_grants_and_triggers.sql
-- Safe, idempotent migration (does NOT truncate or delete any existing data).
-- Run this ENTIRE script once in Supabase Dashboard -> SQL Editor.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Ensure Additive Columns & Flexible Class Constraint Exist (from 006)
-- ----------------------------------------------------------------------------
ALTER TABLE public.batches
  ADD COLUMN IF NOT EXISTS batch_code text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS stream text NOT NULL DEFAULT 'Science',
  ADD COLUMN IF NOT EXISTS subjects text[] NOT NULL DEFAULT ARRAY['Physics', 'Chemistry', 'Mathematics'],
  ADD COLUMN IF NOT EXISTS monthly_fee integer NOT NULL DEFAULT 4500,
  ADD COLUMN IF NOT EXISTS fee_pattern text NOT NULL DEFAULT 'monthly',
  ADD COLUMN IF NOT EXISTS capacity integer NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS room text NOT NULL DEFAULT 'Classroom A',
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;

ALTER TABLE public.batches
  DROP CONSTRAINT IF EXISTS batches_class_check,
  DROP CONSTRAINT IF EXISTS batches_class_nonempty_check,
  ADD CONSTRAINT batches_class_nonempty_check
    CHECK (char_length(btrim(class)) BETWEEN 1 AND 40);

ALTER TABLE public.batches
  DROP CONSTRAINT IF EXISTS chk_batches_fee_pattern,
  ADD CONSTRAINT chk_batches_fee_pattern
    CHECK (fee_pattern IN ('monthly', 'quarterly', 'half_yearly', 'annual'));

ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS class_days text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS fee_pattern text NOT NULL DEFAULT 'monthly';

ALTER TABLE public.students
  DROP CONSTRAINT IF EXISTS students_class_check,
  DROP CONSTRAINT IF EXISTS students_class_nonempty_check,
  ADD CONSTRAINT students_class_nonempty_check
    CHECK (char_length(btrim(class)) BETWEEN 1 AND 40);

ALTER TABLE public.students
  DROP CONSTRAINT IF EXISTS chk_students_fee_pattern,
  ADD CONSTRAINT chk_students_fee_pattern
    CHECK (fee_pattern IN ('monthly', 'quarterly', 'half_yearly', 'annual'));

-- Ensure owner_id defaults to auth.uid() across all teacher-owned tables
ALTER TABLE public.batches ALTER COLUMN owner_id SET DEFAULT auth.uid();
ALTER TABLE public.schedules ALTER COLUMN owner_id SET DEFAULT auth.uid();
ALTER TABLE public.students ALTER COLUMN owner_id SET DEFAULT auth.uid();
ALTER TABLE public.fee_dues ALTER COLUMN owner_id SET DEFAULT auth.uid();
ALTER TABLE public.payments ALTER COLUMN owner_id SET DEFAULT auth.uid();
ALTER TABLE public.payment_allocations ALTER COLUMN owner_id SET DEFAULT auth.uid();
ALTER TABLE public.uploads ALTER COLUMN owner_id SET DEFAULT auth.uid();

-- ----------------------------------------------------------------------------
-- 2. Keep RLS ENABLED, Remove FORCE ROW LEVEL SECURITY
--    (FORCE RLS in 007 blocked SECURITY DEFINER audit/profile triggers and
--     service-role profile provisioning with PostgreSQL error 42501.)
-- ----------------------------------------------------------------------------
ALTER TABLE IF EXISTS public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.fee_dues ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.payment_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.uploads ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.audit_logs ENABLE ROW LEVEL SECURITY;

ALTER TABLE IF EXISTS public.profiles NO FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.app_settings NO FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.batches NO FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.schedules NO FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.students NO FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.fee_dues NO FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.payments NO FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.payment_allocations NO FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.uploads NO FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.audit_logs NO FORCE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 3. Explicit Least-Privilege Grants (anon blocked, authenticated scoped by RLS)
-- ----------------------------------------------------------------------------
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon;

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

GRANT SELECT, INSERT, UPDATE ON TABLE public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.app_settings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.batches TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.schedules TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.students TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.fee_dues TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.payments TO authenticated;
GRANT SELECT, INSERT ON TABLE public.payment_allocations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.uploads TO authenticated;
GRANT SELECT ON TABLE public.audit_logs TO authenticated;

GRANT SELECT ON TABLE public.fee_dues_summary TO authenticated;

GRANT EXECUTE ON FUNCTION public.generate_monthly_fee_dues(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_payment_with_allocations(uuid, integer, text, date, text, text, text, jsonb) TO authenticated;

-- ----------------------------------------------------------------------------
-- 4. Re-assert Strict Per-Teacher RLS Policies (owner_id = auth.uid())
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS profiles_select_self ON public.profiles;
CREATE POLICY profiles_select_self
  ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid());

DROP POLICY IF EXISTS profiles_insert_self ON public.profiles;
CREATE POLICY profiles_insert_self
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (id = auth.uid() AND role = 'teacher');

DROP POLICY IF EXISTS profiles_update_self ON public.profiles;
CREATE POLICY profiles_update_self
  ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND role = 'teacher');

DROP POLICY IF EXISTS app_settings_owner_all ON public.app_settings;
CREATE POLICY app_settings_owner_all
  ON public.app_settings FOR ALL TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS batches_owner_all ON public.batches;
CREATE POLICY batches_owner_all
  ON public.batches FOR ALL TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS schedules_owner_all ON public.schedules;
CREATE POLICY schedules_owner_all
  ON public.schedules FOR ALL TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS students_owner_all ON public.students;
CREATE POLICY students_owner_all
  ON public.students FOR ALL TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS fee_dues_owner_all ON public.fee_dues;
CREATE POLICY fee_dues_owner_all
  ON public.fee_dues FOR ALL TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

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

DROP POLICY IF EXISTS payment_allocations_owner_select ON public.payment_allocations;
CREATE POLICY payment_allocations_owner_select
  ON public.payment_allocations FOR SELECT TO authenticated
  USING (owner_id = auth.uid());

DROP POLICY IF EXISTS payment_allocations_owner_insert ON public.payment_allocations;
CREATE POLICY payment_allocations_owner_insert
  ON public.payment_allocations FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid());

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

DROP POLICY IF EXISTS audit_logs_owner_select ON public.audit_logs;
CREATE POLICY audit_logs_owner_select
  ON public.audit_logs FOR SELECT TO authenticated
  USING (owner_id = auth.uid());

-- ----------------------------------------------------------------------------
-- 5. Backfill Missing Teacher Profiles & Settings for Existing Auth Users
-- ----------------------------------------------------------------------------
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

-- ----------------------------------------------------------------------------
-- 6. Reload PostgREST Schema Cache Immediately
-- ----------------------------------------------------------------------------
NOTIFY pgrst, 'reload schema';

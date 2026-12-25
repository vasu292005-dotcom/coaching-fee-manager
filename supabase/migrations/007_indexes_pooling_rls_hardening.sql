-- ============================================================================
-- Coaching Fee Manager — Production Indexes & Row Level Security Hardening
-- Migration: 007_indexes_pooling_rls_hardening.sql
-- Safe to run manually in Supabase SQL Editor. Idempotent (`IF NOT EXISTS`).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Ensure Row Level Security is Enabled Across Every Exposed Public Table
-- ----------------------------------------------------------------------------
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;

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

-- Enforce RLS for table owners/non-BYPASSRLS roles as well
ALTER TABLE IF EXISTS public.profiles FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.app_settings FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.batches FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.schedules FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.students FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.fee_dues FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.payments FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.payment_allocations FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.uploads FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.audit_logs FORCE ROW LEVEL SECURITY;

-- Private storage bucket check: ensure `payment-screenshots` remains non-public
UPDATE storage.buckets
SET public = false
WHERE id = 'payment-screenshots' AND public = true;

-- ----------------------------------------------------------------------------
-- 2. Production Database Indexes for Multi-Teacher Queries, FKs & Reports
-- ----------------------------------------------------------------------------

-- Batches: owner + class & code lookups
CREATE INDEX IF NOT EXISTS idx_batches_owner_class_active
  ON public.batches (owner_id, class);

-- Schedules: owner + batch day/time conflict lookups
CREATE INDEX IF NOT EXISTS idx_schedules_owner_batch_day
  ON public.schedules (owner_id, batch_id, day_of_week, start_time);

-- Students: owner + batch membership + status + case-insensitive name search
CREATE INDEX IF NOT EXISTS idx_students_owner_batch_active
  ON public.students (owner_id, batch_id, is_active);

CREATE INDEX IF NOT EXISTS idx_students_owner_name_lower
  ON public.students (owner_id, lower(student_name));

CREATE INDEX IF NOT EXISTS idx_students_owner_joining_date
  ON public.students (owner_id, joining_date);

-- Fee dues: owner + student + fee month lookup for allocation & pending reports
CREATE INDEX IF NOT EXISTS idx_fee_dues_owner_student_month
  ON public.fee_dues (owner_id, student_id, fee_month);

CREATE INDEX IF NOT EXISTS idx_fee_dues_owner_month
  ON public.fee_dues (owner_id, fee_month);

-- Payments: owner + student + date + status + normalized UTR duplicate lookup
CREATE INDEX IF NOT EXISTS idx_payments_owner_student_date
  ON public.payments (owner_id, student_id, payment_date DESC);

CREATE INDEX IF NOT EXISTS idx_payments_owner_status_date
  ON public.payments (owner_id, reconciliation_status, payment_date DESC);

CREATE INDEX IF NOT EXISTS idx_payments_owner_txn_upper_active
  ON public.payments (owner_id, upper(btrim(transaction_id)))
  WHERE transaction_id IS NOT NULL AND reconciliation_status <> 'reversed';

-- Payment allocations: foreign key & report joins
CREATE INDEX IF NOT EXISTS idx_payment_allocations_owner_payment
  ON public.payment_allocations (owner_id, payment_id);

CREATE INDEX IF NOT EXISTS idx_payment_allocations_owner_due
  ON public.payment_allocations (owner_id, fee_due_id);

-- Uploads: owner + status + duplicate SHA-256 fingerprint expression index
CREATE INDEX IF NOT EXISTS idx_uploads_owner_status_created
  ON public.uploads (owner_id, processing_status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_uploads_owner_sha256
  ON public.uploads (owner_id, ((extracted_data -> '_fingerprint') ->> 'sha256'))
  WHERE processing_status = 'confirmed';

-- Audit logs: owner timeline inspection
CREATE INDEX IF NOT EXISTS idx_audit_logs_owner_created
  ON public.audit_logs (owner_id, created_at DESC);

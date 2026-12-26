-- ============================================================================
-- Coaching Fee Manager — Fix Private Storage RLS Upload Policy (403 Fix)
-- File: supabase/migrations/009_fix_storage_rls_policies.sql
-- Safe, idempotent migration (does NOT disable RLS or delete any data).
-- Keeps `payment-screenshots` strictly PRIVATE and isolated per teacher.
--
-- Root cause:
--   Migration 005 checked `metadata ->> 'mimetype'` and `metadata ->> 'size'`
--   inside the storage.objects INSERT `WITH CHECK` policy. During Supabase
--   Storage's INSERT check, `metadata` is not populated yet (returns NULL),
--   causing 403 "new row violates row-level security policy" on every upload.
--   MIME types & the 5 MB limit are enforced natively by `storage.buckets`
--   and by the FastAPI backend.
-- ============================================================================

-- 1. Keep the existing bucket private and enforce MIME + 5 MB limits natively
UPDATE storage.buckets
SET
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp']
WHERE id = 'payment-screenshots';

-- 2. Drop all previous policies on `payment-screenshots`
DROP POLICY IF EXISTS payment_screenshots_select_centre_staff ON storage.objects;
DROP POLICY IF EXISTS payment_screenshots_insert_centre_staff ON storage.objects;
DROP POLICY IF EXISTS payment_screenshots_delete_centre_admin ON storage.objects;
DROP POLICY IF EXISTS payment_screenshots_select_teacher_own ON storage.objects;
DROP POLICY IF EXISTS payment_screenshots_insert_teacher_own ON storage.objects;
DROP POLICY IF EXISTS payment_screenshots_delete_teacher_own ON storage.objects;

-- 3. Strict teacher-only policies scoped to `<teacher_uuid>/<upload_uuid>/<file_uuid>.<ext>`
CREATE POLICY payment_screenshots_select_teacher_own
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'payment-screenshots'
    AND (storage.foldername(name))[1] = (auth.uid())::text
  );

CREATE POLICY payment_screenshots_insert_teacher_own
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'payment-screenshots'
    AND (storage.foldername(name))[1] = (auth.uid())::text
    AND name ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$'
  );

CREATE POLICY payment_screenshots_delete_teacher_own
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'payment-screenshots'
    AND (storage.foldername(name))[1] = (auth.uid())::text
  );

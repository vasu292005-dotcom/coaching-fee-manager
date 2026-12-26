-- ============================================================================
-- Coaching Fee Manager — Teacher Profile Pictures (Private Storage Avatars)
-- File: supabase/migrations/010_teacher_profile_avatars.sql
-- Safe, additive, idempotent migration (does NOT delete data or create a new bucket).
-- Run this script once in Supabase Dashboard -> SQL Editor.
--
-- Design:
--   * Stores only the private Storage object path in `public.profiles.avatar_path`
--     using the collision-free, PII-free pattern:
--       <teacher_uuid>/avatar/<file_uuid>.<jpg|jpeg|png|webp>
--   * Reuses the existing private `payment-screenshots` bucket (public = false).
--   * Adds strict per-teacher RLS policies scoped exclusively to the teacher's own
--     `<auth.uid()>/avatar/` folder without altering payment screenshot policies.
-- ============================================================================

-- 1. Add nullable avatar_path column to public.profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS avatar_path text;

-- 2. Enforce strict object path format & teacher ownership at DB constraint level
ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS chk_profiles_avatar_path,
  ADD CONSTRAINT chk_profiles_avatar_path CHECK (
    avatar_path IS NULL
    OR (
      avatar_path !~* '^https?://'
      AND avatar_path ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/avatar/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$'
      AND split_part(avatar_path, '/', 1) = id::text
    )
  );

-- 3. Teacher-only Storage RLS policies for `<teacher_uuid>/avatar/<file_uuid>.<ext>`
DROP POLICY IF EXISTS teacher_avatars_select_own ON storage.objects;
DROP POLICY IF EXISTS teacher_avatars_insert_own ON storage.objects;
DROP POLICY IF EXISTS teacher_avatars_delete_own ON storage.objects;

CREATE POLICY teacher_avatars_select_own
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'payment-screenshots'
    AND (storage.foldername(name))[1] = (auth.uid())::text
    AND (storage.foldername(name))[2] = 'avatar'
  );

CREATE POLICY teacher_avatars_insert_own
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'payment-screenshots'
    AND (storage.foldername(name))[1] = (auth.uid())::text
    AND (storage.foldername(name))[2] = 'avatar'
    AND name ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/avatar/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$'
  );

CREATE POLICY teacher_avatars_delete_own
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'payment-screenshots'
    AND (storage.foldername(name))[1] = (auth.uid())::text
    AND (storage.foldername(name))[2] = 'avatar'
  );

-- 4. Reload PostgREST schema cache so API picks up `profiles.avatar_path` immediately
NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- Coaching Fee Manager — Supabase Storage Security & Centre Scoping
-- File: supabase/migrations/003_storage_security.sql
-- Prerequisite: 001_initial_schema.sql and 002_rbac_permissions.sql executed.
-- Notes:
--   * Reuses the existing private bucket named 'payment-screenshots'.
--   * Does NOT create a second bucket and NEVER makes 'payment-screenshots' public.
--   * Adds coaching_centre_id to profiles, uploads, and payments so Storage RLS
--     strictly isolates screenshots to authenticated active staff of that centre.
--   * Do NOT execute automatically; review and run in Supabase SQL Editor.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Seed Default Coaching Centre Record & Add coaching_centre_id Scoping
-- ----------------------------------------------------------------------------
INSERT INTO public.app_settings (id, centre_name, upi_id, academic_session, monthly_due_day)
VALUES (
  '11111111-1111-4111-8111-111111111111',
  'Apex Scholars Academy',
  'apexscholars@okicici',
  '2026-27',
  10
)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS coaching_centre_id uuid REFERENCES public.app_settings(id) ON DELETE RESTRICT;

ALTER TABLE public.uploads
  ADD COLUMN IF NOT EXISTS coaching_centre_id uuid REFERENCES public.app_settings(id) ON DELETE RESTRICT;

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS coaching_centre_id uuid REFERENCES public.app_settings(id) ON DELETE RESTRICT;

-- Backfill existing rows to the default coaching centre if null
UPDATE public.profiles
SET coaching_centre_id = '11111111-1111-4111-8111-111111111111'
WHERE coaching_centre_id IS NULL
  AND role IN ('admin', 'teacher')
  AND is_active = true;

UPDATE public.uploads
SET coaching_centre_id = '11111111-1111-4111-8111-111111111111'
WHERE coaching_centre_id IS NULL;

UPDATE public.payments
SET coaching_centre_id = '11111111-1111-4111-8111-111111111111'
WHERE coaching_centre_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_profiles_centre_active
  ON public.profiles (coaching_centre_id, is_active);

CREATE INDEX IF NOT EXISTS idx_uploads_centre_created
  ON public.uploads (coaching_centre_id, created_at DESC);

-- Prevent non-admins from changing their coaching_centre_id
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
    OR NEW.coaching_centre_id IS DISTINCT FROM OLD.coaching_centre_id
  ) THEN
    IF NOT private.is_admin() THEN
      RAISE EXCEPTION 'Only an active administrator may modify role, centre assignment, status, or permissions.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- Propagate coaching_centre_id only from server-managed app_metadata on invited signups
CREATE OR REPLACE FUNCTION private.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_invited_by uuid;
  v_centre_id uuid;
BEGIN
  v_invited_by := NULLIF(NEW.raw_app_meta_data ->> 'invited_by', '')::uuid;
  v_centre_id := NULLIF(NEW.raw_app_meta_data ->> 'coaching_centre_id', '')::uuid;

  INSERT INTO public.profiles (
    id,
    email,
    full_name,
    role,
    is_active,
    can_record_payments,
    can_view_payments,
    invited_by,
    coaching_centre_id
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
    v_invited_by,
    v_centre_id
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. Private Storage & Centre Authorization Helpers
-- ----------------------------------------------------------------------------

-- Check whether current user is an active admin or teacher of a given coaching centre
CREATE OR REPLACE FUNCTION private.is_active_centre_staff(p_centre_id text)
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
      AND coaching_centre_id IS NOT NULL
      AND coaching_centre_id::text = p_centre_id
  );
$$;

-- Check whether current user is an active admin of a given coaching centre
CREATE OR REPLACE FUNCTION private.is_centre_admin(p_centre_id text)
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
      AND coaching_centre_id IS NOT NULL
      AND coaching_centre_id::text = p_centre_id
  );
$$;

-- Tighten uploads table constraints & RLS to enforce private object paths (not public URLs)
-- Path pattern: <coaching_centre_uuid>/<upload_uuid>/<file_uuid>.(jpg|jpeg|png|webp)
ALTER TABLE public.uploads
  DROP CONSTRAINT IF EXISTS chk_uploads_private_object_path;

ALTER TABLE public.uploads
  ADD CONSTRAINT chk_uploads_private_object_path CHECK (
    screenshot_path !~* '^https?://'
    AND screenshot_path ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$'
  );

DROP POLICY IF EXISTS uploads_select_active_staff ON public.uploads;
DROP POLICY IF EXISTS uploads_insert_active_staff ON public.uploads;
DROP POLICY IF EXISTS uploads_update_owner_or_admin ON public.uploads;
DROP POLICY IF EXISTS uploads_delete_admin_only ON public.uploads;

CREATE POLICY uploads_select_centre_staff
  ON public.uploads FOR SELECT TO authenticated
  USING (
    coaching_centre_id IS NOT NULL
    AND private.is_active_centre_staff(coaching_centre_id::text)
  );

CREATE POLICY uploads_insert_centre_staff
  ON public.uploads FOR INSERT TO authenticated
  WITH CHECK (
    uploaded_by = auth.uid()
    AND coaching_centre_id IS NOT NULL
    AND private.is_active_centre_staff(coaching_centre_id::text)
    AND split_part(screenshot_path, '/', 1) = coaching_centre_id::text
    AND split_part(screenshot_path, '/', 2) = id::text
  );

CREATE POLICY uploads_update_centre_staff
  ON public.uploads FOR UPDATE TO authenticated
  USING (
    coaching_centre_id IS NOT NULL
    AND (
      private.is_centre_admin(coaching_centre_id::text)
      OR (private.is_active_centre_staff(coaching_centre_id::text) AND uploaded_by = auth.uid())
    )
  )
  WITH CHECK (
    coaching_centre_id IS NOT NULL
    AND split_part(screenshot_path, '/', 1) = coaching_centre_id::text
    AND (
      private.is_centre_admin(coaching_centre_id::text)
      OR (private.is_active_centre_staff(coaching_centre_id::text) AND uploaded_by = auth.uid())
    )
  );

CREATE POLICY uploads_delete_centre_admin_only
  ON public.uploads FOR DELETE TO authenticated
  USING (
    coaching_centre_id IS NOT NULL
    AND private.is_centre_admin(coaching_centre_id::text)
  );

-- ----------------------------------------------------------------------------
-- 3. Configure Existing Private Bucket 'payment-screenshots'
--    (Updates existing bucket only; never creates another bucket or public access)
-- ----------------------------------------------------------------------------
UPDATE storage.buckets
SET
  public = false,
  file_size_limit = 5242880, -- 5 MB exact byte limit
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp']
WHERE id = 'payment-screenshots';

-- ----------------------------------------------------------------------------
-- 4. Storage RLS Policies on storage.objects for 'payment-screenshots'
-- ----------------------------------------------------------------------------

DROP POLICY IF EXISTS payment_screenshots_select_centre_staff ON storage.objects;
DROP POLICY IF EXISTS payment_screenshots_insert_centre_staff ON storage.objects;
DROP POLICY IF EXISTS payment_screenshots_delete_centre_admin ON storage.objects;

-- 4.1 View / Download / Create Signed URL:
--     Shared across active admin and authorized teachers of the matching coaching centre.
--     Anonymous users and users outside the coaching centre are denied.
CREATE POLICY payment_screenshots_select_centre_staff
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'payment-screenshots'
    AND array_length(storage.foldername(name), 1) = 2
    AND private.is_active_centre_staff((storage.foldername(name))[1])
  );

-- 4.2 Upload:
--     Active admin or authorized teacher of the matching coaching centre only.
--     Enforces strict UUID path structure (<centre_uuid>/<upload_uuid>/<file_uuid>.<ext>),
--     MIME types (JPEG, PNG, WEBP), and <= 5 MB file size limit.
CREATE POLICY payment_screenshots_insert_centre_staff
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'payment-screenshots'
    AND array_length(storage.foldername(name), 1) = 2
    AND private.is_active_centre_staff((storage.foldername(name))[1])
    AND name ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$'
    AND COALESCE(metadata ->> 'mimetype', '') IN ('image/jpeg', 'image/png', 'image/webp')
    AND COALESCE((metadata ->> 'size')::bigint, 0) > 0
    AND COALESCE((metadata ->> 'size')::bigint, 0) <= 5242880
  );

-- Note: No UPDATE policy is granted on storage.objects for 'payment-screenshots'
-- so uploaded files can never be overwritten.

-- 4.3 Delete:
--     Restricted strictly to active administrator of the matching coaching centre.
CREATE POLICY payment_screenshots_delete_centre_admin
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'payment-screenshots'
    AND array_length(storage.foldername(name), 1) = 2
    AND private.is_centre_admin((storage.foldername(name))[1])
  );

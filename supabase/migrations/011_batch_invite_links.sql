-- ============================================================================
-- Coaching Fee Manager — Shareable Batch Invite Links (Secure RPCs)
-- File: supabase/migrations/011_batch_invite_links.sql
-- Safe, idempotent migration (does NOT truncate or delete any existing data).
-- Run this ENTIRE script once in Supabase Dashboard -> SQL Editor.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Shareable Invite Link Columns on public.batches
-- ----------------------------------------------------------------------------
ALTER TABLE public.batches
  ADD COLUMN IF NOT EXISTS invite_token text,
  ADD COLUMN IF NOT EXISTS invite_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS invite_updated_at timestamptz NOT NULL DEFAULT now();

UPDATE public.batches
SET
  invite_token = encode(gen_random_bytes(16), 'hex'),
  invite_updated_at = now()
WHERE invite_token IS NULL OR btrim(invite_token) = '';

CREATE UNIQUE INDEX IF NOT EXISTS idx_batches_invite_token
  ON public.batches (invite_token)
  WHERE invite_token IS NOT NULL;

-- Ensure backend service_role retains full access to required tables
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL ON TABLE public.batches, public.students, public.app_settings, public.profiles TO service_role;

-- ----------------------------------------------------------------------------
-- 2. Strict SECURITY DEFINER RPC: Public Batch Preview (NO table read for anon)
--    Returns ONLY minimal batch info for an active, invite-enabled token.
--    Never exposes owner_id, teacher email, student list, or other batches.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_batch_invite_preview(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_token text := btrim(COALESCE(p_token, ''));
  v_batch record;
  v_count integer := 0;
  v_remaining integer := 0;
  v_centre text := '';
BEGIN
  IF char_length(v_token) < 8 OR char_length(v_token) > 128 THEN
    RETURN NULL;
  END IF;

  SELECT
    b.id,
    b.owner_id,
    b.batch_code,
    b.batch_name,
    b.class,
    b.stream,
    b.subjects,
    b.days,
    b.start_time,
    b.end_time,
    b.monthly_fee,
    b.fee_pattern,
    b.capacity,
    b.room
  INTO v_batch
  FROM public.batches b
  WHERE b.invite_token = v_token
    AND COALESCE(b.is_active, true) = true
    AND COALESCE(b.invite_enabled, true) = true
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT count(*)::integer INTO v_count
  FROM public.students s
  WHERE s.owner_id = v_batch.owner_id
    AND s.batch_id = v_batch.id;

  v_remaining := GREATEST(0, COALESCE(v_batch.capacity, 30) - v_count);

  SELECT NULLIF(btrim(a.centre_name), '') INTO v_centre
  FROM public.app_settings a
  WHERE a.owner_id = v_batch.owner_id
  LIMIT 1;

  IF v_centre IS NULL THEN
    SELECT CASE
      WHEN NULLIF(btrim(p.full_name), '') IS NOT NULL THEN btrim(p.full_name) || '''s Classes'
      ELSE 'Coaching Fee Manager'
    END
    INTO v_centre
    FROM public.profiles p
    WHERE p.id = v_batch.owner_id
    LIMIT 1;
  END IF;

  RETURN jsonb_build_object(
    'batch_code', upper(COALESCE(NULLIF(btrim(v_batch.batch_code), ''), v_batch.id::text)),
    'batch_name', COALESCE(v_batch.batch_name, ''),
    'class_level', COALESCE(v_batch.class, '11th'),
    'stream', COALESCE(v_batch.stream, 'Science'),
    'subjects', COALESCE(to_jsonb(v_batch.subjects), '[]'::jsonb),
    'days_of_classes', COALESCE(to_jsonb(v_batch.days), '[]'::jsonb),
    'start_time', left(COALESCE(v_batch.start_time::text, '16:00'), 5),
    'end_time', left(COALESCE(v_batch.end_time::text, '18:00'), 5),
    'monthly_fee', COALESCE(v_batch.monthly_fee, 0),
    'fee_pattern', COALESCE(v_batch.fee_pattern, 'monthly'),
    'room', COALESCE(v_batch.room, 'Classroom A'),
    'capacity', COALESCE(v_batch.capacity, 30),
    'seats_remaining', v_remaining,
    'is_full', v_remaining = 0,
    'centre_name', COALESCE(v_centre, 'Coaching Fee Manager')
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. Strict SECURITY DEFINER RPC: Public Student Self-Registration
--    Derives owner_id, batch_id, monthly_fee, fee_pattern, class_days, and
--    is_active STRICTLY from the batch row matching p_token (row-locked).
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.register_student_by_invite(text, text, text, text, text, date, boolean);
DROP FUNCTION IF EXISTS public.register_student_by_invite(text, text, text, text, text, date, boolean, text);

CREATE OR REPLACE FUNCTION public.register_student_by_invite(
  p_token text,
  p_full_name text,
  p_class_level text DEFAULT NULL,
  p_parent_name text DEFAULT '',
  p_parent_phone text DEFAULT '',
  p_joining_date date DEFAULT CURRENT_DATE,
  p_guardian_consent boolean DEFAULT false,
  p_fee_pattern text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_token text := btrim(COALESCE(p_token, ''));
  v_full_name text := btrim(COALESCE(p_full_name, ''));
  v_parent_name text := btrim(COALESCE(p_parent_name, ''));
  v_parent_phone text := btrim(COALESCE(p_parent_phone, ''));
  v_phone_digits text;
  v_batch record;
  v_class_level text;
  v_fee_pattern text;
  v_class_days text;
  v_code_token text;
  v_student_code text;
  v_count integer := 0;
  v_dup_exists boolean := false;
  v_seq integer := 1;
  v_centre text := '';
  v_joining date := COALESCE(p_joining_date, CURRENT_DATE);
BEGIN
  IF p_guardian_consent IS NOT TRUE THEN
    RAISE EXCEPTION 'Parent or guardian consent is required to register.' USING ERRCODE = '22023';
  END IF;

  IF char_length(v_token) < 8 OR char_length(v_token) > 128 THEN
    RAISE EXCEPTION 'This batch registration link is invalid or has been disabled by the teacher.' USING ERRCODE = 'P0002';
  END IF;

  IF char_length(v_full_name) < 2 OR char_length(v_parent_name) < 2 THEN
    RAISE EXCEPTION 'Student name and parent/guardian name are required.' USING ERRCODE = '22023';
  END IF;

  v_phone_digits := regexp_replace(v_parent_phone, '\D', '', 'g');
  IF char_length(v_phone_digits) = 12 AND left(v_phone_digits, 2) = '91' THEN
    v_phone_digits := right(v_phone_digits, 10);
  END IF;
  IF v_phone_digits !~ '^[6-9][0-9]{9}$' THEN
    RAISE EXCEPTION 'Enter a valid 10-digit Indian WhatsApp mobile number.' USING ERRCODE = '22023';
  END IF;

  -- Lock the batch row to enforce seat capacity safely under concurrent sign-ups
  SELECT
    b.id,
    b.owner_id,
    b.batch_code,
    b.batch_name,
    b.class,
    b.days,
    b.monthly_fee,
    b.fee_pattern,
    b.capacity
  INTO v_batch
  FROM public.batches b
  WHERE b.invite_token = v_token
    AND COALESCE(b.is_active, true) = true
    AND COALESCE(b.invite_enabled, true) = true
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'This batch registration link is invalid or has been disabled by the teacher.' USING ERRCODE = 'P0002';
  END IF;

  SELECT count(*)::integer INTO v_count
  FROM public.students s
  WHERE s.owner_id = v_batch.owner_id
    AND s.batch_id = v_batch.id;

  IF v_count >= COALESCE(v_batch.capacity, 30) THEN
    RAISE EXCEPTION 'This batch is currently full. Please contact your teacher.' USING ERRCODE = '23505';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.students s
    WHERE s.owner_id = v_batch.owner_id
      AND s.batch_id = v_batch.id
      AND lower(regexp_replace(btrim(COALESCE(s.student_name, '')), '\s+', ' ', 'g'))
          = lower(regexp_replace(v_full_name, '\s+', ' ', 'g'))
      AND right(regexp_replace(COALESCE(s.parent_phone, ''), '\D', '', 'g'), 10) = v_phone_digits
  ) INTO v_dup_exists;

  IF v_dup_exists THEN
    RAISE EXCEPTION 'You are already registered in this batch.' USING ERRCODE = '23505';
  END IF;

  v_class_level := COALESCE(NULLIF(btrim(p_class_level), ''), v_batch.class, '11th');
  v_fee_pattern := COALESCE(NULLIF(btrim(lower(COALESCE(p_fee_pattern, ''))), ''), COALESCE(v_batch.fee_pattern, 'monthly'));
  IF v_fee_pattern NOT IN ('monthly', 'quarterly', 'half_yearly', 'annual') THEN
    RAISE EXCEPTION 'Invalid fee payment plan selected.' USING ERRCODE = '22023';
  END IF;
  v_class_days := COALESCE(NULLIF(array_to_string(v_batch.days, ', '), ''), 'As scheduled');
  v_code_token := regexp_replace(upper(v_class_level), '[^0-9]', '', 'g');
  IF v_code_token = '' THEN
    v_code_token := left(regexp_replace(upper(v_class_level), '[^A-Z0-9]', '', 'g'), 4);
  ELSE
    v_code_token := left(v_code_token, 4);
  END IF;
  IF v_code_token = '' THEN
    v_code_token := 'GEN';
  END IF;

  LOOP
    v_student_code := 'JOIN-' || v_code_token || '-' || lpad(v_seq::text, 3, '0');
    EXIT WHEN NOT EXISTS (
      SELECT 1 FROM public.students s
      WHERE s.owner_id = v_batch.owner_id
        AND upper(s.student_code) = upper(v_student_code)
    );
    v_seq := v_seq + 1;
    IF v_seq > 9999 THEN
      v_student_code := 'JOIN-' || v_code_token || '-' || upper(encode(gen_random_bytes(3), 'hex'));
      EXIT;
    END IF;
  END LOOP;

  INSERT INTO public.students (
    owner_id,
    student_code,
    student_name,
    class,
    batch_id,
    class_days,
    parent_name,
    parent_phone,
    monthly_fee,
    fee_pattern,
    joining_date,
    is_active
  ) VALUES (
    v_batch.owner_id,
    v_student_code,
    v_full_name,
    v_class_level,
    v_batch.id,
    v_class_days,
    v_parent_name,
    v_parent_phone,
    COALESCE(v_batch.monthly_fee, 0),
    v_fee_pattern,
    v_joining,
    true
  );

  SELECT NULLIF(btrim(a.centre_name), '') INTO v_centre
  FROM public.app_settings a
  WHERE a.owner_id = v_batch.owner_id
  LIMIT 1;

  IF v_centre IS NULL THEN
    SELECT CASE
      WHEN NULLIF(btrim(p.full_name), '') IS NOT NULL THEN btrim(p.full_name) || '''s Classes'
      ELSE 'Coaching Fee Manager'
    END
    INTO v_centre
    FROM public.profiles p
    WHERE p.id = v_batch.owner_id
    LIMIT 1;
  END IF;

  RETURN jsonb_build_object(
    'student_code', v_student_code,
    'full_name', v_full_name,
    'class_level', v_class_level,
    'batch_code', upper(COALESCE(NULLIF(btrim(v_batch.batch_code), ''), v_batch.id::text)),
    'batch_name', COALESCE(v_batch.batch_name, ''),
    'centre_name', COALESCE(v_centre, 'Coaching Fee Manager'),
    'joining_date', v_joining::text,
    'monthly_fee', COALESCE(v_batch.monthly_fee, 0),
    'fee_pattern', v_fee_pattern,
    'message', 'You have been added to ' || COALESCE(v_batch.batch_name, 'this batch') || '. Your teacher can now manage your fee schedule.'
  );
END;
$$;

-- Keep direct table access blocked for anon; allow ONLY the two scoped RPCs
REVOKE ALL ON TABLE public.batches, public.students, public.app_settings, public.profiles FROM anon;
GRANT EXECUTE ON FUNCTION public.get_batch_invite_preview(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.register_student_by_invite(text, text, text, text, text, date, boolean, text) TO anon, authenticated, service_role;

-- Reload PostgREST schema cache immediately
NOTIFY pgrst, 'reload schema';

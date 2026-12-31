-- ============================================================================
-- Coaching Fee Manager — Shareable Batch Invite Links
-- File: supabase/migrations/011_batch_invite_links.sql
-- Safe, idempotent migration (does NOT truncate or delete any existing data).
-- Run this ENTIRE script once in Supabase Dashboard -> SQL Editor.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- Add Shareable Invite Link Columns on public.batches
--    NOTE: anon remains completely blocked. Public student invite reads and
--    registrations are handled strictly through the FastAPI backend using
--    server-side validation (never exposing student lists or other batches).
-- ----------------------------------------------------------------------------
ALTER TABLE public.batches
  ADD COLUMN IF NOT EXISTS invite_token text,
  ADD COLUMN IF NOT EXISTS invite_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS invite_updated_at timestamptz NOT NULL DEFAULT now();

-- Backfill unique invite tokens for any existing batches that don't have one
UPDATE public.batches
SET
  invite_token = encode(gen_random_bytes(16), 'hex'),
  invite_updated_at = now()
WHERE invite_token IS NULL OR btrim(invite_token) = '';

CREATE UNIQUE INDEX IF NOT EXISTS idx_batches_invite_token
  ON public.batches (invite_token)
  WHERE invite_token IS NOT NULL;

-- Reload PostgREST schema cache immediately
NOTIFY pgrst, 'reload schema';

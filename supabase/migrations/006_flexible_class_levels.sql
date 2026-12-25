-- Migration 006: Allow custom class / course labels beyond 11th & 12th
-- Safe additive schema change; run manually in Supabase SQL Editor.

ALTER TABLE public.batches
  DROP CONSTRAINT IF EXISTS batches_class_check;

ALTER TABLE public.batches
  ADD CONSTRAINT batches_class_nonempty_check
  CHECK (char_length(btrim(class)) BETWEEN 1 AND 40);

ALTER TABLE public.students
  DROP CONSTRAINT IF EXISTS students_class_check;

ALTER TABLE public.students
  ADD CONSTRAINT students_class_nonempty_check
  CHECK (char_length(btrim(class)) BETWEEN 1 AND 40);

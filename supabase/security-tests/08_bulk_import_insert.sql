-- Regresi keamanan #63: INSERT questions untuk bulk import (issue #63).
--
-- Ancaman: cabang OR is_superuser() pada policy INSERT bisa kebablasan
-- (mis. superuser bisa spoof contributor_id orang lain, atau user biasa
-- ikut lolos). Uji: superuser BOLEH insert milik sendiri; user biasa TANPA
-- aplikasi approved DITOLAK; user biasa TIDAK BISA spoof contributor_id
-- milik orang lain.
--
-- Fixture mandiri dalam transaksi yang di-rollback: memakai category +
-- user id dari seed (__CATEGORY_ID__, __USER_ID__).

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'questions'
      AND policyname = 'Approved contributors can submit questions'
      AND cmd = 'INSERT'
  ) THEN
    RAISE EXCEPTION 'REGRESI #63: policy INSERT questions hilang';
  END IF;

  IF (
    SELECT qual::text FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'questions'
      AND policyname = 'Approved contributors can submit questions'
      AND cmd = 'INSERT'
  ) NOT LIKE '%is_superuser%' THEN
    RAISE EXCEPTION 'REGRESI #63: policy INSERT questions belum memuat cabang superuser';
  END IF;
END $$;

-- Kasus 0 (superuser: BOLEH insert milik sendiri, dibatalkan via rollback).
BEGIN;
SET LOCAL role authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub', '__SUPERUSER_ID__')::text, true);

DO $$
DECLARE
  new_id uuid;
BEGIN
  INSERT INTO public.questions
    (category_id, subcategory, pertanyaan, contributor_id, status)
  VALUES
    ('__CATEGORY_ID__'::uuid, 'umum', 'SECURITY-TEST bulk import superuser', '__SUPERUSER_ID__'::uuid, 'draft')
  RETURNING id INTO new_id;

  IF new_id IS NULL THEN
    RAISE EXCEPTION 'REGRESI #63: insert superuser tidak mengembalikan id';
  END IF;
END $$;

ROLLBACK;

-- Kasus 1 (user biasa tanpa aplikasi approved: TOLAK, milik sendiri).
BEGIN;
SET LOCAL role authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub', '__USER_ID__')::text, true);

DO $$
BEGIN
  BEGIN
    INSERT INTO public.questions
      (category_id, subcategory, pertanyaan, contributor_id, status)
    VALUES
      ('__CATEGORY_ID__'::uuid, 'umum', 'SECURITY-TEST bulk import tolak', '__USER_ID__'::uuid, 'draft');
    RAISE EXCEPTION 'REGRESI #63: insert user tanpa aplikasi approved lolos';
  EXCEPTION WHEN insufficient_privilege THEN
    -- ditolak RLS: perilaku yang diharapkan
    NULL;
  END;
END $$;

ROLLBACK;

-- Kasus 2 (user biasa TIDAK BISA spoof contributor_id orang lain).
BEGIN;
SET LOCAL role authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub', '__USER_ID__')::text, true);

DO $$
DECLARE
  other_id uuid := gen_random_uuid();
BEGIN
  BEGIN
    INSERT INTO public.questions
      (category_id, subcategory, pertanyaan, contributor_id, status)
    VALUES
      ('__CATEGORY_ID__'::uuid, 'umum', 'SECURITY-TEST bulk import spoof', other_id, 'draft');
    RAISE EXCEPTION 'REGRESI #63: spoof contributor_id lolos';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END $$;

ROLLBACK;

SELECT '08_bulk_import_insert: PASS';

-- Regresi keamanan #59 Fase 2: tulis langsung attempts ditutup (issue #59).
--
-- Ancaman: grant tulis + policy kepemilikan saja memungkinkan POST skor 100
-- langsung. Keadaan benar: tanpa INSERT/UPDATE/DELETE untuk authenticated di
-- kedua tabel, tanpa policy tulis (SELECT dipertahankan), dan satu-satunya
-- penulis adalah RPC submit_attempt (diuji berkas 06).
--
-- Blok terakhir anti-vakum: dalam transaksi yang di-rollback, grant+policy
-- dibuka sementara dan INSERT milik sendiri HARUS berhasil (bukti uji ini
-- mampu menulis bila proteksi dibuka + bukti RLS saja memang meloloskan
-- skor palsu), lalu dibatalkan dan diverifikasi hilang.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.role_table_grants
    WHERE table_schema = 'public'
      AND table_name IN ('attempts', 'attempt_answers')
      AND grantee = 'authenticated'
      AND privilege_type IN ('INSERT', 'UPDATE', 'DELETE')
  ) THEN
    RAISE EXCEPTION 'REGRESI #59: authenticated masih punya hak tulis di attempts/attempt_answers';
  END IF;

  IF (
    SELECT count(*) FROM information_schema.role_table_grants
    WHERE table_schema = 'public'
      AND table_name IN ('attempts', 'attempt_answers')
      AND grantee = 'authenticated'
      AND privilege_type = 'SELECT'
  ) <> 2 THEN
    RAISE EXCEPTION 'REGRESI #59: hak baca attempts hilang (history/result/admin rusak)';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('attempts', 'attempt_answers')
      AND cmd <> 'SELECT'
  ) THEN
    RAISE EXCEPTION 'REGRESI #59: masih ada policy tulis yatim di attempts/attempt_answers';
  END IF;
END $$;

-- Perilaku: tulis langsung sebagai pemilik HARUS ditolak privilege.
BEGIN;
SET LOCAL role authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub', '__USER_ID__')::text, true);

DO $$
DECLARE
  v_aid uuid;
BEGIN
  BEGIN
    INSERT INTO public.attempts
      (user_id, category_id, total_questions, correct_answers, score, completed_at)
    VALUES
      ('__USER_ID__'::uuid, '__CATEGORY_ID__'::uuid, 10, 10, 100, now());
    RAISE EXCEPTION 'REGRESI #59: INSERT attempts skor palsu lolos';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    UPDATE public.attempts SET score = 100 WHERE id = '__ATTEMPT_ID__'::uuid;
    RAISE EXCEPTION 'REGRESI #59: UPDATE skor attempt lolos';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    DELETE FROM public.attempts WHERE id = '__ATTEMPT_ID__'::uuid;
    RAISE EXCEPTION 'REGRESI #59: DELETE attempt lolos';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  SELECT aa.id INTO v_aid
  FROM public.attempt_answers aa
  WHERE aa.attempt_id = '__ATTEMPT_ID__'::uuid
  LIMIT 1;

  BEGIN
    UPDATE public.attempt_answers SET is_correct = true WHERE id = v_aid;
    RAISE EXCEPTION 'REGRESI #59: UPDATE attempt_answers lolos';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;

ROLLBACK;

-- Anti-vakum: dengan grant+policy dibuka sementara, INSERT milik sendiri
-- HARUS berhasil (lalu rollback + verifikasi hilang).
BEGIN;
GRANT INSERT ON public.attempts TO authenticated;
CREATE POLICY tmp_sec59_proof
  ON public.attempts FOR INSERT
  WITH CHECK (true);

SET LOCAL role authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub', '__USER_ID__')::text, true);

INSERT INTO public.attempts
  (user_id, category_id, total_questions, correct_answers, score, completed_at)
VALUES
  ('__USER_ID__'::uuid, '__CATEGORY_ID__'::uuid, 10, 10, 100, now());

ROLLBACK;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.role_table_grants
    WHERE table_schema = 'public'
      AND table_name = 'attempts'
      AND grantee = 'authenticated'
      AND privilege_type = 'INSERT'
  ) OR EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'attempts'
      AND policyname = 'tmp_sec59_proof'
  ) THEN
    RAISE EXCEPTION 'REGRESI #59: ROLLBACK grant/policy sementara gagal — database berubah!';
  END IF;
END $$;

SELECT '07_revoke_attempt_writes: PASS';

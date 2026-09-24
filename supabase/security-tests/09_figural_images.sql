-- Regresi keamanan #67: gambar opsi Figural (issue #67).
--
-- Ancaman:
--   1. Kolom baru image_url ikut bocor bersama kolom sensitif bila GRANT
--      salah kubu (pelajaran #50) — image_url wajib SELECT-terbuka,
--      is_kunci_jawaban/indikator_kualitas/skor wajib tetap tertutup.
--   2. Soal Figural (stimulus + 5 opsi) lolos ke pending_review/approved
--      tanpa gambar lengkap via REST langsung.
--
-- Fixture mandiri: aplikasi contributor approved + soal figural draft milik
-- __USER_ID__ + 5 opsi tanpa gambar (dibuat sebagai postgres via psql
-- --db-url, lolos RLS; semua dibatalkan di akhir file).

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'question_options'
      AND column_name = 'image_url'
  ) THEN
    RAISE EXCEPTION 'REGRESI #67: kolom question_options.image_url hilang';
  END IF;

  IF (
    SELECT count(*) FROM information_schema.column_privileges
    WHERE table_schema = 'public'
      AND table_name = 'question_options'
      AND grantee = 'authenticated'
      AND privilege_type = 'SELECT'
      AND column_name = 'image_url'
  ) <> 1 THEN
    RAISE EXCEPTION 'REGRESI #67: image_url opsi belum di-GRANT kubu aman';
  END IF;

  IF (
    SELECT count(*) FROM information_schema.column_privileges
    WHERE table_schema = 'public'
      AND table_name = 'question_options'
      AND grantee = 'authenticated'
      AND privilege_type = 'SELECT'
      AND column_name IN ('is_kunci_jawaban', 'indikator_kualitas', 'skor')
  ) <> 0 THEN
    RAISE EXCEPTION 'REGRESI #67: kolom sensitif opsi bocor ke GRANT SELECT';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'questions_figural_images_guard'
      AND tgenabled = 'O'
  ) THEN
    RAISE EXCEPTION 'REGRESI #67: trigger guard gambar Figural hilang/tidak aktif';
  END IF;

  IF (
    SELECT count(*) FROM pg_trigger
    WHERE tgname = 'questions_figural_images_guard'
      AND pg_get_triggerdef(oid) LIKE '%= ANY%'
      AND pg_get_triggerdef(oid) LIKE '%anon%'
      AND pg_get_triggerdef(oid) LIKE '%authenticated%'
  ) <> 1 THEN
    RAISE EXCEPTION 'REGRESI #67: WHEN trigger Figural tidak terbatas ke peran anon/authenticated';
  END IF;

  IF pg_get_functiondef('public.guard_figural_images()'::regprocedure)
     NOT LIKE '%pending_review%approved%' THEN
    RAISE EXCEPTION 'REGRESI #67: fungsi guard Figural tidak memeriksa status review';
  END IF;
END $$;

-- Fixture sebagai postgres (bypass RLS).
INSERT INTO public.contributor_applications
  (user_id, nama_lengkap, kategori_diminati, sumber_tahu_app, alasan, status)
VALUES
  ('__USER_ID__'::uuid, 'SECURITY-TEST Figural', array['TIU'], 'lainnya', 'SECURITY-TEST', 'approved');

INSERT INTO public.questions
  (category_id, subcategory, pertanyaan, contributor_id, status)
VALUES
  ('__CATEGORY_ID__'::uuid, 'Figural', 'SECURITY-TEST fixture figural', '__USER_ID__'::uuid, 'draft'),
  ('__CATEGORY_ID__'::uuid, 'Verbal', 'SECURITY-TEST fixture non-figural', '__USER_ID__'::uuid, 'draft');

INSERT INTO public.question_options (question_id, label, urutan, teks, is_kunci_jawaban)
SELECT q.id, v.label::public.question_option_label, v.urutan, v.teks, v.is_kunci
FROM public.questions q,
  (VALUES ('A', 1, 'SECURITY-TEST A', true), ('B', 2, 'SECURITY-TEST B', false),
          ('C', 3, 'SECURITY-TEST C', false), ('D', 4, 'SECURITY-TEST D', false),
          ('E', 5, 'SECURITY-TEST E', false))
  AS v(label, urutan, teks, is_kunci)
WHERE q.pertanyaan LIKE 'SECURITY-TEST fixture%';

-- Kasus 1 (figural tanpa gambar -> pending_review: TOLAK).
BEGIN;
SET LOCAL role authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub', '__USER_ID__')::text, true);

DO $$
BEGIN
  BEGIN
    UPDATE public.questions SET status = 'pending_review'
    WHERE pertanyaan = 'SECURITY-TEST fixture figural';
    RAISE EXCEPTION 'REGRESI #67: figural tanpa gambar lolos ke pending_review';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%gambar%' THEN RAISE; END IF;
  END;
END $$;

ROLLBACK;

-- Kasus 2 (figural lengkap 6 gambar -> pending_review: BOLEH).
BEGIN;
SET LOCAL role authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub', '__USER_ID__')::text, true);

DO $$
DECLARE
  qid uuid;
BEGIN
  SELECT id INTO qid FROM public.questions WHERE pertanyaan = 'SECURITY-TEST fixture figural';

  UPDATE public.questions SET image_url = 'https://example.supabase.co/stimulus.jpg'
  WHERE id = qid;

  UPDATE public.question_options
  SET image_url = 'https://example.supabase.co/opsi-' || label || '.jpg'
  WHERE question_id = qid;

  UPDATE public.questions SET status = 'pending_review' WHERE id = qid;
END $$;

ROLLBACK;

-- Kasus 3 (non-figural tanpa gambar -> pending_review: BOLEH, guard tak ikut).
BEGIN;
SET LOCAL role authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub', '__USER_ID__')::text, true);

DO $$
BEGIN
  UPDATE public.questions SET status = 'pending_review'
  WHERE pertanyaan = 'SECURITY-TEST fixture non-figural';
END $$;

ROLLBACK;

-- Bersihkan fixture (di luar txn uji agar pasti hilang).
DELETE FROM public.question_options
WHERE question_id IN (SELECT id FROM public.questions WHERE pertanyaan LIKE 'SECURITY-TEST fixture%');
DELETE FROM public.questions WHERE pertanyaan LIKE 'SECURITY-TEST fixture%';
DELETE FROM public.contributor_applications
WHERE user_id = '__USER_ID__'::uuid AND nama_lengkap = 'SECURITY-TEST Figural';

SELECT '09_figural_images: PASS';

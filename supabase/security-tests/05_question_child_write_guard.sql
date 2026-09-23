-- Regresi keamanan #55: guard tulis tabel anak soal (issue #55).
--
-- Ancaman: policy FOR ALL question_options/question_images tanpa syarat
-- status memungkinkan owner PATCH teks/kunci soal approved via REST tanpa
-- review. Guard guard_question_child_write() harus menahan tulis saat induk
-- pending_review/approved, dan mengizinkan saat draft/rejected.
--
-- Fixture mandiri dalam transaksi yang di-rollback: buat soal draft milik
-- __USER_ID__ + 2 opsi, uji tulis-boleh, flip status, uji tulis-tolak
-- (UPDATE/INSERT/DELETE), lalu batalkan semuanya.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname IN ('question_options_write_guard', 'question_images_write_guard')
      AND tgenabled = 'O'
  ) THEN
    RAISE EXCEPTION 'REGRESI #55: trigger guard tabel anak hilang/tidak aktif';
  END IF;

  -- pg_get_triggerdef menormalkan IN (...) menjadi = ANY (ARRAY[...]),
  -- jadi asersi mencocokkan bentuk ternormalisasi tersebut.
  IF (
    SELECT count(*) FROM pg_trigger
    WHERE tgname IN ('question_options_write_guard', 'question_images_write_guard')
      AND pg_get_triggerdef(oid) LIKE '%= ANY%'
      AND pg_get_triggerdef(oid) LIKE '%anon%'
      AND pg_get_triggerdef(oid) LIKE '%authenticated%'
  ) <> 2 THEN
    RAISE EXCEPTION 'REGRESI #55: WHEN trigger anak tidak terbatas ke peran anon/authenticated';
  END IF;

  IF pg_get_functiondef('public.guard_question_child_write()'::regprocedure)
     NOT LIKE '%draft%rejected%' THEN
    RAISE EXCEPTION 'REGRESI #55: fungsi guard anak tidak memeriksa status draft/rejected';
  END IF;
END $$;

-- Fixture: soal draft milik user-tester + 2 opsi (dibuat sebagai postgres
-- via psql --db-url, lolos RLS; semua dibatalkan di akhir file).
INSERT INTO public.questions
  (category_id, subcategory, pertanyaan, contributor_id, status)
VALUES
  ('__CATEGORY_ID__'::uuid, 'umum', 'SECURITY-TEST fixture guard anak', '__USER_ID__'::uuid, 'draft');

INSERT INTO public.question_options (question_id, label, urutan, teks, is_kunci_jawaban)
SELECT q.id, v.label::public.question_option_label, v.urutan, v.teks, v.is_kunci
FROM public.questions q,
  (VALUES ('A', 1, 'SECURITY-TEST A', true), ('B', 2, 'SECURITY-TEST B', false))
  AS v(label, urutan, teks, is_kunci)
WHERE q.pertanyaan = 'SECURITY-TEST fixture guard anak';

-- Kasus 1 (draft: BOLEH): UPDATE + INSERT opsi sebagai pemilik.
BEGIN;
SET LOCAL role authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub', '__USER_ID__')::text, true);

DO $$
DECLARE
  qid uuid;
  oid_a uuid;
BEGIN
  SELECT id INTO qid FROM public.questions WHERE pertanyaan = 'SECURITY-TEST fixture guard anak';
  SELECT qo.id INTO oid_a FROM public.question_options qo WHERE qo.question_id = qid AND qo.label = 'A';

  UPDATE public.question_options SET teks = 'SECURITY-TEST A2' WHERE id = oid_a;

  INSERT INTO public.question_options (question_id, label, urutan, teks, is_kunci_jawaban)
  VALUES (qid, 'C', 3, 'SECURITY-TEST C', false);
END $$;

ROLLBACK;

-- Kasus 2 (approved: TOLAK update/insert/delete).
UPDATE public.questions SET status = 'approved' WHERE pertanyaan = 'SECURITY-TEST fixture guard anak';

BEGIN;
SET LOCAL role authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub', '__USER_ID__')::text, true);

DO $$
DECLARE
  qid uuid;
  oid_a uuid;
BEGIN
  SELECT id INTO qid FROM public.questions WHERE pertanyaan = 'SECURITY-TEST fixture guard anak';
  SELECT qo.id INTO oid_a FROM public.question_options qo WHERE qo.question_id = qid AND qo.label = 'A';

  BEGIN
    UPDATE public.question_options SET teks = 'SECURITY-TEST licik' WHERE id = oid_a;
    RAISE EXCEPTION 'REGRESI #55: UPDATE opsi soal approved lolos guard';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%draft atau rejected%' THEN RAISE; END IF;
  END;

  BEGIN
    UPDATE public.question_options SET is_kunci_jawaban = false WHERE id = oid_a;
    RAISE EXCEPTION 'REGRESI #55: ubah kunci soal approved lolos guard';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%draft atau rejected%' THEN RAISE; END IF;
  END;

  BEGIN
    INSERT INTO public.question_options (question_id, label, urutan, teks, is_kunci_jawaban)
    VALUES (qid, 'D', 4, 'SECURITY-TEST D', false);
    RAISE EXCEPTION 'REGRESI #55: INSERT opsi soal approved lolos guard';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%draft atau rejected%' THEN RAISE; END IF;
  END;

  BEGIN
    DELETE FROM public.question_options WHERE id = oid_a;
    RAISE EXCEPTION 'REGRESI #55: DELETE opsi soal approved lolos guard';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%draft atau rejected%' THEN RAISE; END IF;
  END;
END $$;

ROLLBACK;

-- Kasus 3 (pending_review: TOLAK juga).
UPDATE public.questions SET status = 'pending_review' WHERE pertanyaan = 'SECURITY-TEST fixture guard anak';

BEGIN;
SET LOCAL role authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub', '__USER_ID__')::text, true);

DO $$
DECLARE
  oid_a uuid;
BEGIN
  SELECT qo.id INTO oid_a
  FROM public.question_options qo
  JOIN public.questions q ON q.id = qo.question_id
  WHERE q.pertanyaan = 'SECURITY-TEST fixture guard anak' AND qo.label = 'A';

  BEGIN
    UPDATE public.question_options SET teks = 'SECURITY-TEST licik' WHERE id = oid_a;
    RAISE EXCEPTION 'REGRESI #55: UPDATE opsi soal pending_review lolos guard';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%draft atau rejected%' THEN RAISE; END IF;
  END;
END $$;

ROLLBACK;

-- Bersihkan fixture (di luar txn uji agar pasti hilang).
DELETE FROM public.questions WHERE pertanyaan = 'SECURITY-TEST fixture guard anak';

SELECT '05_question_child_write_guard: PASS';

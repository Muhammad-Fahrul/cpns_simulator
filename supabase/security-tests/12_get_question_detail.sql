-- Regresi keamanan #85: RPC get_question_detail (issue #85).
--
-- Ancaman: pembahasan soal bocor ke selain pemilik (atau RPC tanpa gate
-- menjadi endpoint terbuka), dan sebaliknya pemilik sah ditolak.
--
-- Fixture: 1 soal draft milik __USER_ID__ berpembahasan + 2 opsi
-- (dibuat sebagai postgres via psql --db-url, lolos RLS).

DO $$
BEGIN
  IF pg_get_functiondef('public.get_question_detail(uuid)'::regprocedure)
     NOT LIKE '%SECURITY DEFINER%' THEN
    RAISE EXCEPTION 'REGRESI #85: get_question_detail bukan security definer';
  END IF;

  -- Gate diperiksa per-token tanpa asumsi urutan teks (fungsi menyimpan
  -- auth.uid() ke variabel lalu membandingkan contributor_id).
  IF pg_get_functiondef('public.get_question_detail(uuid)'::regprocedure)
     NOT LIKE '%contributor_id%' THEN
    RAISE EXCEPTION 'REGRESI #85: get_question_detail tanpa cek pemilik';
  END IF;

  IF pg_get_functiondef('public.get_question_detail(uuid)'::regprocedure)
     NOT LIKE '%auth.uid%' THEN
    RAISE EXCEPTION 'REGRESI #85: get_question_detail tanpa cek pemanggil';
  END IF;

  IF pg_get_functiondef('public.get_question_detail(uuid)'::regprocedure)
     NOT LIKE '%is_superuser%' THEN
    RAISE EXCEPTION 'REGRESI #85: get_question_detail tanpa cabang superuser';
  END IF;
END $$;

INSERT INTO public.questions
  (category_id, subcategory, pertanyaan, pembahasan, contributor_id, status)
VALUES
  ('__CATEGORY_ID__'::uuid, 'umum', 'SECURITY-TEST fixture detail', 'SECURITY-TEST bahas',
   '__USER_ID__'::uuid, 'draft');

-- Simpan id fixture untuk blok impersonasi (temp table milik postgres).
CREATE TEMP TABLE sec_detail_ctx AS
SELECT id AS qid FROM public.questions WHERE pertanyaan = 'SECURITY-TEST fixture detail';

GRANT SELECT ON sec_detail_ctx TO authenticated;
GRANT SELECT ON sec_detail_ctx TO anon;

INSERT INTO public.question_options (question_id, label, urutan, teks, is_kunci_jawaban)
SELECT qid, v.label::public.question_option_label, v.urutan, v.teks, v.is_kunci
FROM sec_detail_ctx,
  (VALUES ('A', 1, 'SECURITY-TEST A', true), ('B', 2, 'SECURITY-TEST B', false))
  AS v(label, urutan, teks, is_kunci);

-- Kasus 1 (positif): pemilik menerima full detail termasuk pembahasan.
BEGIN;
SET LOCAL role authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub', '__USER_ID__')::text, true);

DO $$
DECLARE
  qid uuid;
  detail jsonb;
BEGIN
  SELECT q.qid INTO qid FROM sec_detail_ctx q;

  detail := public.get_question_detail(qid);

  IF detail ->> 'pembahasan' <> 'SECURITY-TEST bahas' THEN
    RAISE EXCEPTION 'REGRESI #85: pemilik tidak menerima pembahasan';
  END IF;

  IF jsonb_array_length(detail -> 'options') <> 2 THEN
    RAISE EXCEPTION 'REGRESI #85: opsi detail tidak lengkap';
  END IF;
END $$;

ROLLBACK;

-- Kasus 2 (negatif): user asing ditolak.
BEGIN;
SET LOCAL role authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub', '__OWNER_ID__')::text, true);

DO $$
DECLARE
  qid uuid;
BEGIN
  SELECT q.qid INTO qid FROM sec_detail_ctx q;

  BEGIN
    PERFORM public.get_question_detail(qid);
    RAISE EXCEPTION 'REGRESI #85: user asing bisa membaca detail soal';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%Tidak berwenang%' THEN RAISE; END IF;
  END;
END $$;

ROLLBACK;

-- Kasus 3 (negatif): anon tanpa login ditolak.
BEGIN;
SET LOCAL role anon;

DO $$
DECLARE
  qid uuid;
BEGIN
  SELECT q.qid INTO qid FROM sec_detail_ctx q;

  BEGIN
    PERFORM public.get_question_detail(qid);
    RAISE EXCEPTION 'REGRESI #85: anon bisa membaca detail soal';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%Harus login%' THEN RAISE; END IF;
  END;
END $$;

ROLLBACK;

-- Bersihkan fixture.
DELETE FROM public.question_options
WHERE question_id IN (SELECT id FROM public.questions WHERE pertanyaan = 'SECURITY-TEST fixture detail');
DELETE FROM public.questions WHERE pertanyaan = 'SECURITY-TEST fixture detail';

SELECT '12_get_question_detail: PASS';

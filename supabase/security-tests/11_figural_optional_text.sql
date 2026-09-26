-- Regresi keamanan #81: teks opsi nullable khusus Figural (issue #81).
--
-- Ancaman: pelonggaran NOT NULL disalahgunakan untuk mengosongkan teks
-- opsi soal non-Figural (mengaburkan kunci/pembahasan di quiz) via REST
-- langsung. Trigger guard_option_text_required harus menolak teks kosong
-- bila induk bukan Figural, dan mengizinkan bila Figural.
--
-- Fixture: 2 soal draft milik __USER_ID__ (figural + verbal) + 5 opsi
-- ber-teks tiap soal (dibuat sebagai postgres, lolos RLS).

DO $$
BEGIN
  IF (
    SELECT is_nullable FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'question_options'
      AND column_name = 'teks'
  ) <> 'YES' THEN
    RAISE EXCEPTION 'REGRESI #81: kolom question_options.teks belum nullable';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'question_options_text_guard'
      AND tgenabled = 'O'
  ) THEN
    RAISE EXCEPTION 'REGRESI #81: trigger guard teks opsi hilang/tidak aktif';
  END IF;

  IF (
    SELECT count(*) FROM pg_trigger
    WHERE tgname = 'question_options_text_guard'
      AND pg_get_triggerdef(oid) LIKE '%= ANY%'
      AND pg_get_triggerdef(oid) LIKE '%anon%'
      AND pg_get_triggerdef(oid) LIKE '%authenticated%'
  ) <> 1 THEN
    RAISE EXCEPTION 'REGRESI #81: WHEN trigger teks opsi tidak terbatas ke peran anon/authenticated';
  END IF;
END $$;

INSERT INTO public.questions
  (category_id, subcategory, pertanyaan, contributor_id, status)
VALUES
  ('__CATEGORY_ID__'::uuid, 'Figural', 'SECURITY-TEST fixture teks figural', '__USER_ID__'::uuid, 'draft'),
  ('__CATEGORY_ID__'::uuid, 'Verbal', 'SECURITY-TEST fixture teks verbal', '__USER_ID__'::uuid, 'draft');

INSERT INTO public.question_options (question_id, label, urutan, teks, is_kunci_jawaban)
SELECT q.id, v.label::public.question_option_label, v.urutan, v.teks, v.is_kunci
FROM public.questions q,
  (VALUES ('A', 1, 'SECURITY-TEST A', true), ('B', 2, 'SECURITY-TEST B', false),
          ('C', 3, 'SECURITY-TEST C', false), ('D', 4, 'SECURITY-TEST D', false),
          ('E', 5, 'SECURITY-TEST E', false))
  AS v(label, urutan, teks, is_kunci)
WHERE q.pertanyaan LIKE 'SECURITY-TEST fixture teks%';

-- Kasus 1 (figural: BOLEH kosongkan teks).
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
  WHERE q.pertanyaan = 'SECURITY-TEST fixture teks figural' AND qo.label = 'A';

  UPDATE public.question_options SET teks = null WHERE id = oid_a;
END $$;

ROLLBACK;

-- Kasus 2 (verbal: TOLAK kosongkan teks).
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
  WHERE q.pertanyaan = 'SECURITY-TEST fixture teks verbal' AND qo.label = 'A';

  BEGIN
    UPDATE public.question_options SET teks = null WHERE id = oid_a;
    RAISE EXCEPTION 'REGRESI #81: teks kosong soal non-Figural lolos guard';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%non-Figural%' THEN RAISE; END IF;
  END;
END $$;

ROLLBACK;

-- Kasus 3 (anti-vakum: guard dimatikan sementara — update yang tadinya
-- ditolak HARUS lolos, bukti uji mampu melihat pelanggaran; ROLLBACK
-- mengembalikan keadaan trigger).
BEGIN;
ALTER TABLE public.question_options DISABLE TRIGGER question_options_text_guard;
SET LOCAL role authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub', '__USER_ID__')::text, true);

DO $$
DECLARE
  oid_a uuid;
BEGIN
  SELECT qo.id INTO oid_a
  FROM public.question_options qo
  JOIN public.questions q ON q.id = qo.question_id
  WHERE q.pertanyaan = 'SECURITY-TEST fixture teks verbal' AND qo.label = 'A';

  UPDATE public.question_options SET teks = null WHERE id = oid_a;

  IF NOT EXISTS (
    SELECT 1 FROM public.question_options WHERE id = oid_a AND teks IS NULL
  ) THEN
    RAISE EXCEPTION 'ANTI-VAKUM #81: uji buta — teks null tak tersimpan saat guard mati';
  END IF;
END $$;

ROLLBACK;

-- Bersihkan fixture.
DELETE FROM public.question_options
WHERE question_id IN (SELECT id FROM public.questions WHERE pertanyaan LIKE 'SECURITY-TEST fixture teks%');
DELETE FROM public.questions WHERE pertanyaan LIKE 'SECURITY-TEST fixture teks%';

SELECT '11_figural_optional_text: PASS';

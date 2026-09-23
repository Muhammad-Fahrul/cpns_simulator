-- Regresi keamanan #57 Fase 1: RPC submit_attempt (issue #57).
--
-- Ancaman: skor dihitung di action tapi jalur tulis langsung via REST
-- terbuka — PoC tulis langsung diuji di Fase 2 (setelah revoke). Di sini:
-- RPC harus menilai dengan benar dari kunci di DB dan menolak payload
-- cacat/tak berhak. Token __...__ diganti runner dari e2e/security-seed.json.
--
-- Semua dalam transaksi yang di-rollback (attempt uji tidak mencemari data).

-- Konteks dibaca sebagai peran sesi postgres (lolos grant/RLS) lalu dipakai
-- ulang di blok impersonasi — query kunci sebagai authenticated akan ditolak
-- (itulah yang diuji berkas 03), jadi tidak boleh dilakukan di sana.
CREATE TEMP TABLE sec_ctx AS
SELECT
  (SELECT c.code FROM public.categories c WHERE c.id = '__CATEGORY_ID__'::uuid) AS code,
  (SELECT qo.id FROM public.question_options qo
    WHERE qo.question_id = '__PUBLIC_QID__'::uuid
      AND qo.is_kunci_jawaban IS TRUE) AS oid;

-- Tabel temp milik peran sesi postgres; berikan baca agar peran
-- impersonasi (authenticated) bisa memakainya di bawah.
GRANT SELECT ON sec_ctx TO authenticated;

-- Kasus 1 (positif): jawaban benar soal publik -> attempt skor 100.
BEGIN;
SET LOCAL role authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub', '__USER_ID__')::text, true);

DO $$
DECLARE
  v_code text;
  v_oid uuid;
  v_payload jsonb;
  v_attempt uuid;
  v_row public.attempts%rowtype;
BEGIN
  SELECT code, oid INTO v_code, v_oid FROM sec_ctx;

  v_payload := jsonb_build_array(
    jsonb_build_object('questionId', '__PUBLIC_QID__', 'selectedOptionId', v_oid::text)
  );

  v_attempt := public.submit_attempt(v_code, null, v_payload);

  SELECT * INTO v_row FROM public.attempts WHERE id = v_attempt;

  IF v_row.user_id <> '__USER_ID__'::uuid
     OR v_row.total_questions <> 1
     OR v_row.correct_answers <> 1
     OR v_row.score <> 100 THEN
    RAISE EXCEPTION 'REGRESI #57: attempt hasil RPC tidak sesuai (%, %, %, %)',
      v_row.user_id, v_row.total_questions, v_row.correct_answers, v_row.score;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.attempt_answers aa
    WHERE aa.attempt_id = v_attempt
      AND aa.question_id = '__PUBLIC_QID__'::uuid
      AND aa.selected_option_id = v_oid
      AND aa.is_correct IS TRUE
  ) THEN
    RAISE EXCEPTION 'REGRESI #57: baris attempt_answers hasil RPC tidak sesuai';
  END IF;
END $$;

ROLLBACK;

-- Kasus 2 (negatif): klaster tak berhak, duplikat, kategori asing,
-- array kosong, UUID cacat — semuanya HARUS ditolak.
BEGIN;
SET LOCAL role authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub', '__USER_ID__')::text, true);

DO $$
DECLARE
  v_code text;
BEGIN
  SELECT c.code INTO v_code FROM public.categories c WHERE c.id = '__CATEGORY_ID__'::uuid;

  BEGIN
    PERFORM public.submit_attempt(
      v_code, '__OWNER_ID__'::uuid,
      jsonb_build_array(jsonb_build_object('questionId', '__PRIVATE_QID__', 'selectedOptionId', null))
    );
    RAISE EXCEPTION 'REGRESI #57: RPC menerima soal klaster tak berhak';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%tidak termasuk cluster%' THEN RAISE; END IF;
  END;

  BEGIN
    PERFORM public.submit_attempt(
      v_code, null,
      jsonb_build_array(
        jsonb_build_object('questionId', '__PUBLIC_QID__', 'selectedOptionId', null),
        jsonb_build_object('questionId', '__PUBLIC_QID__', 'selectedOptionId', null)
      )
    );
    RAISE EXCEPTION 'REGRESI #57: RPC menerima duplikasi soal';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%duplikasi%' THEN RAISE; END IF;
  END;

  BEGIN
    PERFORM public.submit_attempt(
      'XX', null,
      jsonb_build_array(jsonb_build_object('questionId', '__PUBLIC_QID__', 'selectedOptionId', null))
    );
    RAISE EXCEPTION 'REGRESI #57: RPC menerima kategori asing';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%Kategori%' THEN RAISE; END IF;
  END;

  BEGIN
    PERFORM public.submit_attempt(v_code, null, '[]'::jsonb);
    RAISE EXCEPTION 'REGRESI #57: RPC menerima array kosong';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%Jumlah jawaban%' THEN RAISE; END IF;
  END;

  BEGIN
    PERFORM public.submit_attempt(
      v_code, null,
      jsonb_build_array(jsonb_build_object('questionId', 'bukan-uuid', 'selectedOptionId', null))
    );
    RAISE EXCEPTION 'REGRESI #57: RPC menerima ID soal cacat';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%ID soal%' THEN RAISE; END IF;
  END;
END $$;

ROLLBACK;

SELECT '06_submit_attempt_rpc: PASS';

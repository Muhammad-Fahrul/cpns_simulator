-- Regresi keamanan #79: RPC submit_attempt_filtered (issue #79).
--
-- Ancaman: set ad-hoc lintas pemilik menggoda untuk melonggarkan otorisasi
-- (lolos soal tak berhak / beda subkategori / beda kategori) atau salah
-- hitung skor. RPC harus menilai dari kunci di DB dan menolak set campuran.
--
-- Semua dalam transaksi yang di-rollback (attempt uji tidak mencemari data).

CREATE TEMP TABLE sec_ctx_filtered AS
SELECT
  (SELECT c.code FROM public.categories c WHERE c.id = '__CATEGORY_ID__'::uuid) AS code,
  (SELECT q.subcategory FROM public.questions q WHERE q.id = '__PUBLIC_QID__'::uuid) AS sub_pub,
  (SELECT q.subcategory FROM public.questions q WHERE q.id = '__PRIVATE_QID__'::uuid) AS sub_priv,
  (SELECT qo.id FROM public.question_options qo
    WHERE qo.question_id = '__PUBLIC_QID__'::uuid
      AND qo.is_kunci_jawaban IS TRUE) AS oid;

GRANT SELECT ON sec_ctx_filtered TO authenticated;

-- Kasus 1 (positif): jawaban benar soal publik dalam subkategorinya.
BEGIN;
SET LOCAL role authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub', '__USER_ID__')::text, true);

DO $$
DECLARE
  v_code text;
  v_sub text;
  v_oid uuid;
  v_attempt uuid;
  v_row public.attempts%rowtype;
BEGIN
  SELECT code, sub_pub, oid INTO v_code, v_sub, v_oid FROM sec_ctx_filtered;

  v_attempt := public.submit_attempt_filtered(
    v_code, v_sub,
    jsonb_build_array(jsonb_build_object('questionId', '__PUBLIC_QID__', 'selectedOptionId', v_oid::text))
  );

  SELECT * INTO v_row FROM public.attempts WHERE id = v_attempt;

  IF v_row.user_id <> '__USER_ID__'::uuid
     OR v_row.total_questions <> 1
     OR v_row.correct_answers <> 1
     OR v_row.score <> 100 THEN
    RAISE EXCEPTION 'REGRESI #79: attempt filtered hasil RPC tidak sesuai';
  END IF;
END $$;

ROLLBACK;

-- Kasus 2 (negatif): subkategori salah, soal tak berhak, kosong, duplikat.
BEGIN;
SET LOCAL role authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub', '__USER_ID__')::text, true);

DO $$
DECLARE
  v_code text;
  v_sub text;
  v_priv_sub text;
BEGIN
  SELECT code, sub_pub INTO v_code, v_sub FROM sec_ctx_filtered;
  SELECT sub_priv INTO v_priv_sub FROM sec_ctx_filtered;

  BEGIN
    PERFORM public.submit_attempt_filtered(
      v_code, 'subkategori-yang-tidak-ada',
      jsonb_build_array(jsonb_build_object('questionId', '__PUBLIC_QID__', 'selectedOptionId', null))
    );
    RAISE EXCEPTION 'REGRESI #79: RPC menerima subkategori yang salah';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%tidak termasuk filter%' THEN RAISE; END IF;
  END;

  BEGIN
    PERFORM public.submit_attempt_filtered(
      v_code, v_priv_sub,
      jsonb_build_array(jsonb_build_object('questionId', '__PRIVATE_QID__', 'selectedOptionId', null))
    );
    RAISE EXCEPTION 'REGRESI #79: RPC menerima soal tak berhak dalam set campuran';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%tidak termasuk filter%' THEN RAISE; END IF;
  END;

  BEGIN
    PERFORM public.submit_attempt_filtered(v_code, '', '[]'::jsonb);
    RAISE EXCEPTION 'REGRESI #79: RPC menerima subkategori kosong';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%Subkategori%' THEN RAISE; END IF;
  END;

  BEGIN
    PERFORM public.submit_attempt_filtered(
      v_code, v_sub,
      jsonb_build_array(
        jsonb_build_object('questionId', '__PUBLIC_QID__', 'selectedOptionId', null),
        jsonb_build_object('questionId', '__PUBLIC_QID__', 'selectedOptionId', null)
      )
    );
    RAISE EXCEPTION 'REGRESI #79: RPC menerima duplikasi soal';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%duplikasi%' THEN RAISE; END IF;
  END;
END $$;

ROLLBACK;

SELECT '10_submit_attempt_filtered: PASS';

-- Regresi keamanan #50, bagian 2: gate otorisasi RPC kunci (issue #53).
--
-- Ancaman: RPC security definer yang lupa gate = kunci terbuka untuk semua.
-- Setiap RPC diuji dari dua sisi: pihak berhak (positif) dan pihak asing
-- (negatif). Token __...__ diganti runner dari e2e/security-seed.json.
--
-- Impersonasi: SET ROLE authenticated + klaim JWT sub. Semua di dalam
-- transaksi yang di-rollback (hanya SELECT, tanpa tulisan).

-- get_review_queue: user biasa HARUS ditolak.
BEGIN;
SET LOCAL role authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub', '__USER_ID__')::text, true);

DO $$
BEGIN
  BEGIN
    PERFORM public.get_review_queue();
    RAISE EXCEPTION 'REGRESI #50: get_review_queue bisa dipanggil user biasa';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%superuser only%' THEN
      RAISE;
    END IF;
  END;
END $$;

ROLLBACK;

-- get_answer_keys: owner dapat 1 baris berisi kunci; orang asing dapat [].
BEGIN;
SET LOCAL role authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub', '__OWNER_ID__')::text, true);

DO $$
DECLARE
  hasil jsonb;
BEGIN
  hasil := public.get_answer_keys(
    '__CATEGORY_ID__'::uuid, '__OWNER_ID__'::uuid, ARRAY['__PRIVATE_QID__'::uuid]
  );

  IF jsonb_array_length(hasil) <> 1 THEN
    RAISE EXCEPTION 'REGRESI #50: get_answer_keys owner mengembalikan % baris, harusnya 1', jsonb_array_length(hasil);
  END IF;

  IF hasil::text NOT LIKE '%is_kunci_jawaban%' THEN
    RAISE EXCEPTION 'REGRESI #50: get_answer_keys owner tidak memuat kunci';
  END IF;
END $$;

ROLLBACK;

BEGIN;
SET LOCAL role authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub', '__USER_ID__')::text, true);

DO $$
DECLARE
  hasil jsonb;
BEGIN
  hasil := public.get_answer_keys(
    '__CATEGORY_ID__'::uuid, '__OWNER_ID__'::uuid, ARRAY['__PRIVATE_QID__'::uuid]
  );

  IF hasil <> '[]'::jsonb THEN
    RAISE EXCEPTION 'REGRESI #50: get_answer_keys membocorkan kunci ke user asing';
  END IF;
END $$;

ROLLBACK;

-- get_attempt_review: pemilik attempt boleh (ada kunci+pembahasan);
-- orang asing HARUS ditolak.
BEGIN;
SET LOCAL role authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub', '__USER_ID__')::text, true);

DO $$
DECLARE
  hasil jsonb;
BEGIN
  hasil := public.get_attempt_review('__ATTEMPT_ID__'::uuid);

  IF hasil::text NOT LIKE '%is_kunci_jawaban%' OR hasil::text NOT LIKE '%pembahasan%' THEN
    RAISE EXCEPTION 'REGRESI #50: get_attempt_review pemilik tidak memuat kunci/pembahasan';
  END IF;
END $$;

ROLLBACK;

BEGIN;
SET LOCAL role authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub', '__OWNER_ID__')::text, true);

DO $$
BEGIN
  BEGIN
    PERFORM public.get_attempt_review('__ATTEMPT_ID__'::uuid);
    RAISE EXCEPTION 'REGRESI #50: get_attempt_review bisa dibuka orang asing';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%berwenang%' THEN
      RAISE;
    END IF;
  END;
END $$;

ROLLBACK;

SELECT '04_rpc_gates: PASS';

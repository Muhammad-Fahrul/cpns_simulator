-- Regresi keamanan #50: hak SELECT kolom kunci jawaban (issue #53).
--
-- Ancaman: GRANT SELECT selebar tabel + policy row-level saja membuat
-- is_kunci_jawaban/indikator_kualitas/skor/panduan_skor dan pembahasan bisa
-- di-dump via REST oleh user login mana pun.
-- Keadaan benar: tanpa SELECT table-level di question_options; SELECT kolom
-- question_options hanya (id, question_id, label, urutan, teks) ditambah
-- image_url sejak issue #67 (gambar opsi Figural — non-sensitif, sejajar
-- questions.image_url yang sudah terbuka sejak 021); kolom
-- questions.pembahasan tanpa grant SELECT ke anon/authenticated.
--
-- Blok terakhir adalah anti-vakum: dalam transaksi yang di-rollback, grant
-- sensitif dilonggarkan sementara dan kunci HARUS terbaca (bukti uji ini
-- mampu melihat kunci bila proteksi dibuka), lalu dibatalkan.

DO $$
DECLARE
  option_cols text[];
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.role_table_grants
    WHERE table_schema = 'public'
      AND table_name = 'question_options'
      AND grantee = 'authenticated'
      AND privilege_type = 'SELECT'
  ) THEN
    RAISE EXCEPTION 'REGRESI #50: authenticated masih punya SELECT table-level di question_options';
  END IF;

  SELECT coalesce(array_agg(DISTINCT column_name ORDER BY column_name), '{}')
    INTO option_cols
  FROM information_schema.column_privileges
  WHERE table_schema = 'public'
    AND table_name = 'question_options'
    AND grantee = 'authenticated'
    AND privilege_type = 'SELECT';

  -- Daftar eksplisit (bukan NOT IN daftar-hitam) agar kolom sensitif baru
  -- di masa depan langsung menggagalkan uji ini; image_url masuk daftar
  -- karena sengaja dibuka sejak #67 (lihat komentar header).
  IF option_cols <> ARRAY['id', 'image_url', 'label', 'question_id', 'teks', 'urutan'] THEN
    RAISE EXCEPTION 'REGRESI #50: kolom SELECT question_options = %, harusnya {id,image_url,label,question_id,teks,urutan}', option_cols;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.column_privileges
    WHERE table_schema = 'public'
      AND table_name = 'questions'
      AND column_name = 'pembahasan'
      AND grantee IN ('anon', 'authenticated')
      AND privilege_type = 'SELECT'
  ) THEN
    RAISE EXCEPTION 'REGRESI #50: kolom pembahasan masih bisa di-SELECT via REST';
  END IF;
END $$;

-- Anti-vakum: buktikan kunci TERBACA saat grant dibuka (lalu rollback).
BEGIN;
GRANT SELECT (is_kunci_jawaban) ON public.question_options TO authenticated;
SET LOCAL role authenticated;

DO $$
DECLARE
  kunci_count integer;
BEGIN
  SELECT count(*) INTO kunci_count
  FROM public.question_options
  WHERE is_kunci_jawaban IS NOT NULL;

  IF kunci_count = 0 THEN
    RAISE EXCEPTION 'ANTI-VAKUM #50: uji buta — bahkan dengan grant terbuka tidak ada kunci terbaca, periksa seed';
  END IF;
END $$;

ROLLBACK;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.column_privileges
    WHERE table_schema = 'public'
      AND table_name = 'question_options'
      AND column_name = 'is_kunci_jawaban'
      AND grantee = 'authenticated'
      AND privilege_type = 'SELECT'
  ) THEN
    RAISE EXCEPTION 'REGRESI #50: ROLLBACK grant sementara gagal — database berubah!';
  END IF;
END $$;

SELECT '03_answer_key_column_grants: PASS';

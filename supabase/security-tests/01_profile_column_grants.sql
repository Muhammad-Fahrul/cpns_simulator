-- Regresi keamanan #49, bagian 1: hak UPDATE kolom profiles (issue #53).
--
-- Ancaman: GRANT UPDATE selebar tabel + policy row-level saja memungkinkan
-- user PATCH {"role": "superuser"} dan mengambil alih /admin.
-- Keadaan benar: tanpa UPDATE table-level; UPDATE kolom hanya (nama, avatar_url).

DO $$
DECLARE
  update_cols text[];
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.role_table_grants
    WHERE table_schema = 'public'
      AND table_name = 'profiles'
      AND grantee = 'authenticated'
      AND privilege_type = 'UPDATE'
  ) THEN
    RAISE EXCEPTION 'REGRESI #49: authenticated masih punya UPDATE table-level di profiles';
  END IF;

  SELECT coalesce(array_agg(DISTINCT column_name ORDER BY column_name), '{}')
    INTO update_cols
  FROM information_schema.role_column_grants
  WHERE table_schema = 'public'
    AND table_name = 'profiles'
    AND grantee = 'authenticated'
    AND privilege_type = 'UPDATE';

  IF update_cols <> ARRAY['avatar_url', 'nama'] THEN
    RAISE EXCEPTION 'REGRESI #49: kolom UPDATE profiles = %, harusnya {avatar_url, nama}', update_cols;
  END IF;
END $$;

SELECT '01_profile_column_grants: PASS';

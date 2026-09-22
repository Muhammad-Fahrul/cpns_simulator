-- Regresi keamanan #49, bagian 2: trigger guard_profile_self_update (issue #53).
--
-- Ancaman: kalau GRANT bagian 1 dilonggarkan lagi di masa depan, tidak ada
-- lagi yang menahan PATCH role/id/email/created_at oleh pemilik profil.
-- Trigger adalah lapis defense-in-depth-nya.
--
-- Bagian A (statis): trigger ada, aktif, mengecualikan service_role+postgres,
-- dan fungsi menjaga kolom role.
-- Bagian B (perilaku + anti-vakum): dalam transaksi yang di-rollback, GRANT
-- UPDATE dilonggarkan sementara — UPDATE role milik sendiri HARUS tetap gagal
-- oleh trigger (bukti trigger hidup), lalu semuanya dibatalkan dan grant
-- diverifikasi kembali seperti semula.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'profiles_self_update_guard' AND tgenabled = 'O'
  ) THEN
    RAISE EXCEPTION 'REGRESI #49: trigger profiles_self_update_guard hilang/tidak aktif';
  END IF;

  IF (
    SELECT pg_get_triggerdef(oid) FROM pg_trigger
    WHERE tgname = 'profiles_self_update_guard'
  ) NOT LIKE '%service_role%postgres%' THEN
    RAISE EXCEPTION 'REGRESI #49: WHEN trigger tidak mengecualikan service_role+postgres';
  END IF;

  IF pg_get_functiondef('public.guard_profile_self_update()'::regprocedure)
     NOT LIKE '%new.role%is distinct from%old.role%' THEN
    RAISE EXCEPTION 'REGRESI #49: fungsi guard tidak lagi menjaga kolom role';
  END IF;
END $$;

BEGIN;
GRANT UPDATE ON public.profiles TO authenticated;
SET LOCAL role authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub', '__USER_ID__')::text, true);

DO $$
BEGIN
  BEGIN
    UPDATE public.profiles SET role = 'superuser' WHERE id = '__USER_ID__'::uuid;
    RAISE EXCEPTION 'REGRESI #49: trigger tidak menahan perubahan role oleh pemilik profil';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%tidak dapat diubah%' THEN
      RAISE;
    END IF;
  END;
END $$;

ROLLBACK;

-- Pastikan grant sementara ikut batal (anti-vakum Bagian B).
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.role_table_grants
    WHERE table_schema = 'public'
      AND table_name = 'profiles'
      AND grantee = 'authenticated'
      AND privilege_type = 'UPDATE'
  ) THEN
    RAISE EXCEPTION 'REGRESI #49: ROLLBACK grant sementara gagal — database berubah!';
  END IF;
END $$;

SELECT '02_profile_trigger_guard: PASS';

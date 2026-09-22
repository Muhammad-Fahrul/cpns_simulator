-- Perbaikan privilege escalation via profiles.role (issue #49).
--
-- Masalah: GRANT update ON profiles TO authenticated + policy
-- "Users can update their own profile" (USING/WITH CHECK auth.uid() = id)
-- hanya membatasi BARIS, bukan KOLOM. User mana pun bisa
-- PATCH {"role": "superuser"} lewat PostgREST dan langsung jadi superuser.
--
-- Perbaikan dua lapis:
--   Lapis 1: batasi hak UPDATE kolom ke (nama, avatar_url) saja.
--   Lapis 2: trigger guard sebagai defense-in-depth kalau grant berubah lagi.
-- Promosi superuser tetap manual via dashboard SQL editor (role postgres)
-- atau script service_role — keduanya dikecualikan dari trigger di bawah.
-- (PostgREST tidak bisa SET ROLE ke keduanya, jadi pengecualian ini aman.)

-- Lapis 1: cabut hak update kolom sensitif di level privilege.
revoke update on public.profiles from authenticated;
grant update (nama, avatar_url) on public.profiles to authenticated;

-- Lapis 2: trigger guard, supaya tetap aman kalau grant berubah lagi nanti.
create or replace function public.guard_profile_self_update()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if new.role is distinct from old.role
     or new.id is distinct from old.id
     or new.email is distinct from old.email
     or new.created_at is distinct from old.created_at then
    raise exception 'Kolom ini tidak dapat diubah oleh pemilik profil';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_self_update_guard on public.profiles;
create trigger profiles_self_update_guard
  before update on public.profiles
  for each row
  when (pg_catalog.current_setting('role', true) not in ('service_role', 'postgres'))
  execute function public.guard_profile_self_update();

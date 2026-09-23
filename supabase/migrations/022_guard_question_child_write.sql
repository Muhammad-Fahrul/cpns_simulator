-- Guard moderasi untuk tabel anak soal (issue #55).
--
-- Masalah: guard_question_owner_update() hanya terpasang di tabel questions,
-- sedangkan isi pilihan/kunci (question_options) dan gambar (question_images)
-- punya policy FOR ALL tanpa syarat status. Owner bisa PATCH teks/kunci soal
-- approved langsung via REST tanpa review, tanpa notifikasi.
--
-- Perbaikan: trigger BEFORE INSERT OR UPDATE OR DELETE di kedua tabel anak
-- yang mengacu ke status soal induk (boleh hanya saat draft/rejected),
-- mengikuti pola codebase (policy longgar + trigger penyempit, seperti
-- 005 + 011/019).
--
-- Pengecualian dua lapis (Opsi A, disengaja):
--   1. WHEN hanya menyalakan guard untuk peran aplikasi PostgREST
--      (anon, authenticated). Daftar-putih terbalik ini disengaja: nama peran
--      admin bervariasi (postgres, service_role, peran pooler/admin lain)
--      dan semuanya memang di luar jangkauan guard — guard mengikat jalur
--      aplikasi, bukan administrator. Pendekatan daftar-hitam nama admin
--      terbukti rapuh (nama peran pooler tidak selalu 'postgres').
--   2. is_superuser() di badan fungsi (superuser app via JWT).
-- Tanpa lapis ini, seed otomasi #53 (insert via service key, auth.uid() NULL)
-- akan ditolak guard ini.

create or replace function public.guard_question_child_write()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  parent_status text;
  parent_owner uuid;
  qid uuid := coalesce(new.question_id, old.question_id);
begin
  if public.is_superuser() then
    return coalesce(new, old);
  end if;

  select q.status, q.contributor_id
    into parent_status, parent_owner
  from public.questions q
  where q.id = qid;

  if not found then
    -- Induk tidak ada (mis. cascade delete): jangan halangi.
    return coalesce(new, old);
  end if;

  if parent_owner is distinct from auth.uid() then
    raise exception 'Bukan pemilik soal';
  end if;

  if parent_status not in ('draft', 'rejected') then
    raise exception 'Pilihan jawaban hanya dapat diubah saat soal berstatus draft atau rejected';
  end if;

  return coalesce(new, old);
end;
$$;

drop trigger if exists question_options_write_guard on public.question_options;
create trigger question_options_write_guard
  before insert or update or delete on public.question_options
  for each row
  when (pg_catalog.current_setting('role', true) in ('anon', 'authenticated'))
  execute function public.guard_question_child_write();

drop trigger if exists question_images_write_guard on public.question_images;
create trigger question_images_write_guard
  before insert or update or delete on public.question_images
  for each row
  when (pg_catalog.current_setting('role', true) in ('anon', 'authenticated'))
  execute function public.guard_question_child_write();

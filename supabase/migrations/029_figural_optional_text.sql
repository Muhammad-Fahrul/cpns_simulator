-- Teks opsi opsional khusus soal Figural (issue #81).
--
-- Konteks: form Figural tidak mewajibkan input teks opsi A-E (gambar yang
-- utama; alt text sudah opsional dan tidak berubah di sini).
-- Keputusan: question_options.teks menjadi nullable, dengan trigger yang
-- menolak teks kosong HANYA bila soal induk bukan Figural — deteksi
-- subcategory, konsisten dengan guard 027. TIU-Verbal/Numerik, TWK, dan
-- TKP tetap wajib teks di level DB; validasi pesan Indonesia tetap di
-- aplikasi (Zod + form required kondisional).

alter table public.question_options
  alter column teks drop not null;

create or replace function public.guard_option_text_required()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  parent_subcategory text;
begin
  if new.teks is not null and new.teks <> '' then
    return new;
  end if;

  if public.is_superuser() then
    return new;
  end if;

  select q.subcategory into parent_subcategory
  from public.questions q
  where q.id = new.question_id;

  if not found then
    return new;
  end if;

  if parent_subcategory is null or parent_subcategory not ilike 'figural' then
    raise exception 'Teks opsi wajib diisi untuk soal non-Figural';
  end if;

  return new;
end;
$$;

drop trigger if exists question_options_text_guard on public.question_options;
create trigger question_options_text_guard
  before insert or update on public.question_options
  for each row
  when (pg_catalog.current_setting('role', true) in ('anon', 'authenticated'))
  execute function public.guard_option_text_required();

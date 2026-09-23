-- Koreksi WHEN trigger guard tabel anak (lanjutan 022, issue #55).
--
-- 022 memakai daftar-hitam peran admin (NOT IN service_role/postgres), yang
-- ternyata rapuh: peran sesi pooler/admin lain tidak bernama demikian,
-- sehingga guard ikut menyala untuk skrip admin dan (lebih penting) pola
-- yang salah untuk masa depan. Diam-diam, 022 versi lama sudah ter-apply
-- di staging — karena migrasi yang ter-apply tidak ditulis ulang, koreksi
-- dilakukan maju via file ini (bukan edit ulang 022).
--
-- Bentuk benar: guard HANYA menyala untuk peran aplikasi PostgREST
-- (anon, authenticated). Setiap peran lain adalah administratif dan memang
-- di luar jangkauan guard, konsisten dengan semantik bypass RLS miliknya.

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

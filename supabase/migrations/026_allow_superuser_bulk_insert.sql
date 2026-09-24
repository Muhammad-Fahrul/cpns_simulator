-- Bulk import soal PR-1 (issue #63): superuser boleh INSERT questions.
--
-- Masalah: policy INSERT questions hanya untuk approved contributor
-- (contributor_id = auth.uid() + aplikasi approved). Superuser yang memakai
-- /admin/import tidak lolos policy itu — hanya punya policy UPDATE review.
-- Perbaikan: tambah cabang OR public.is_superuser() pada policy INSERT,
-- tanpa mengubah syarat contributor yang sudah ada.
-- Tulis bulk tetap status 'draft' milik sendiri (contributor_id = auth.uid());
-- penyelesaian review tetap lewat guard + update policy yang sudah ada.

drop policy if exists "Approved contributors can submit questions"
  on public.questions;

create policy "Approved contributors can submit questions"
  on public.questions for insert
  with check (
    (
      contributor_id = auth.uid()
      and exists (
        select 1
        from public.contributor_applications
        where contributor_applications.user_id = auth.uid()
          and contributor_applications.status = 'approved'
      )
    )
    or public.is_superuser()
  );

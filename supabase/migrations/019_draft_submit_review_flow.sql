-- Nomor 018 sudah dipakai remote oleh 018_admin_user_stats_variable_conflict.sql
-- (branch feature/issue-21, sudah ter-apply di prod), jadi alur ini memakai 019.
-- Alur review baru: tambah (draft) -> pilih & ajukan (pending_review) -> review (approved/rejected).
-- 1. Default status menjadi draft agar soal baru tersimpan dulu sebelum diajukan.
-- 2. Perbaiki guard_question_owner_update: izinkan edit saat draft/rejected tanpa
--    memaksa langsung pending_review, dan perbaiki nama kolom pasca-013
--    (pertanyaan/pembahasan, bukan question/explanation/option_* yang sudah di-drop).

alter table public.questions
  alter column status set default 'draft';

create or replace function public.guard_question_owner_update()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  -- Superuser hanya menyelesaikan review: pending_review -> approved/rejected
  -- tanpa mengubah isi soal.
  if public.is_superuser() then
    if old.status <> 'pending_review'
       or new.contributor_id is distinct from old.contributor_id
       or new.category_id is distinct from old.category_id
       or new.subcategory is distinct from old.subcategory
       or new.pertanyaan is distinct from old.pertanyaan
       or new.konteks is distinct from old.konteks
       or new.tingkat_kesulitan is distinct from old.tingkat_kesulitan
       or new.referensi is distinct from old.referensi
       or new.pembahasan is distinct from old.pembahasan
       or new.konteks_kompetensi is distinct from old.konteks_kompetensi
       or new.image_url is distinct from old.image_url
       or new.image_alt_text is distinct from old.image_alt_text
       or new.waktu_disarankan_detik is distinct from old.waktu_disarankan_detik
       or new.status not in ('approved', 'rejected')
       or new.reviewed_by is distinct from auth.uid()
       or new.reviewed_at is null then
      raise exception 'Superuser hanya dapat menyelesaikan review soal pending';
    end if;
    return new;
  end if;

  if old.contributor_id is distinct from auth.uid() then
    return new;
  end if;

  if new.contributor_id is distinct from old.contributor_id then
    raise exception 'Pemilik soal tidak dapat diubah';
  end if;

  -- Soal yang sedang direview tidak dapat diubah sampai ada keputusan.
  if old.status = 'pending_review' then
    raise exception 'Soal yang sedang direview tidak dapat diubah';
  end if;

  -- Draft / rejected: boleh edit isi sambil tetap draft/rejected,
  -- atau diajukan (pending_review). Ini tahap "pilih untuk diajukan".
  if old.status in ('draft', 'rejected') then
    if new.status not in ('draft', 'pending_review') then
      raise exception 'Soal draft hanya dapat disimpan sebagai draft atau diajukan untuk review';
    end if;
  elsif old.status = 'approved' then
    -- Soal approved tidak boleh diedit langsung; hanya boleh dikembalikan
    -- ke pending_review tanpa perubahan isi (re-approval).
    if new.status <> 'pending_review'
       or new.category_id is distinct from old.category_id
       or new.subcategory is distinct from old.subcategory
       or new.pertanyaan is distinct from old.pertanyaan
       or new.konteks is distinct from old.konteks
       or new.tingkat_kesulitan is distinct from old.tingkat_kesulitan
       or new.referensi is distinct from old.referensi
       or new.pembahasan is distinct from old.pembahasan
       or new.konteks_kompetensi is distinct from old.konteks_kompetensi
       or new.image_url is distinct from old.image_url
       or new.image_alt_text is distinct from old.image_alt_text
       or new.waktu_disarankan_detik is distinct from old.waktu_disarankan_detik then
      raise exception 'Soal approved harus dikirim ulang untuk review tanpa perubahan langsung';
    end if;
  else
    raise exception 'Status soal tidak dapat diubah oleh pemilik';
  end if;

  if new.reviewed_by is not null or new.reviewed_at is not null then
    raise exception 'Pemilik soal tidak dapat mengubah metadata review';
  end if;

  -- Saat diajukan, bersihkan metadata review sebelumnya dan cap waktu ajuan.
  if new.status = 'pending_review' then
    new.reviewed_by := null;
    new.reviewed_at := null;
    new.rejection_reason := null;
    if new.submitted_at is null then
      new.submitted_at := now();
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists question_owner_update_guard on public.questions;
create trigger question_owner_update_guard
  before update on public.questions
  for each row execute function public.guard_question_owner_update();

-- Trigger updated_at dari 013 dipertahankan; pastikan tetap ada.
drop trigger if exists questions_updated_at on public.questions;
create trigger questions_updated_at
  before update on public.questions
  for each row execute function public.set_question_updated_at();

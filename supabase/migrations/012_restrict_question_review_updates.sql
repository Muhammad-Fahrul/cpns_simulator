create or replace function public.guard_question_owner_update()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if public.is_superuser() then
    if old.status <> 'pending_review'
       or new.contributor_id is distinct from old.contributor_id
       or new.category_id is distinct from old.category_id
       or new.question is distinct from old.question
       or new.option_a is distinct from old.option_a
       or new.option_b is distinct from old.option_b
       or new.option_c is distinct from old.option_c
       or new.option_d is distinct from old.option_d
       or new.option_e is distinct from old.option_e
       or new.kunci_jawaban is distinct from old.kunci_jawaban
       or new.explanation is distinct from old.explanation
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

  if old.status = 'pending_review' then
    raise exception 'Soal yang sedang direview tidak dapat diubah';
  end if;

  if old.status = 'approved' then
    if new.status <> 'pending_review'
       or new.category_id is distinct from old.category_id
       or new.question is distinct from old.question
       or new.option_a is distinct from old.option_a
       or new.option_b is distinct from old.option_b
       or new.option_c is distinct from old.option_c
       or new.option_d is distinct from old.option_d
       or new.option_e is distinct from old.option_e
       or new.kunci_jawaban is distinct from old.kunci_jawaban
       or new.explanation is distinct from old.explanation then
      raise exception 'Soal approved harus dikirim ulang untuk review tanpa perubahan langsung';
    end if;
  elsif old.status in ('draft', 'rejected') then
    if new.status <> 'pending_review' then
      raise exception 'Perubahan soal harus dikirim untuk review';
    end if;
  else
    raise exception 'Status soal tidak dapat diubah oleh pemilik';
  end if;

  if new.reviewed_by is not null or new.reviewed_at is not null then
    raise exception 'Pemilik soal tidak dapat mengubah metadata review';
  end if;

  new.reviewed_by := null;
  new.reviewed_at := null;
  new.rejection_reason := null;
  return new;
end;
$$;

drop policy if exists "Superusers can review questions" on public.questions;
create policy "Superusers can review questions"
  on public.questions for update
  using (
    public.is_superuser()
    and status = 'pending_review'
  )
  with check (public.is_superuser());

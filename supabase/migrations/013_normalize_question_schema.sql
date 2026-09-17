do $$
begin
  create type public.question_difficulty as enum ('mudah', 'sedang', 'sulit');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type public.question_option_label as enum ('A', 'B', 'C', 'D', 'E');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type public.quality_indicator as enum ('terburuk', 'buruk', 'netral', 'baik', 'terbaik');
exception
  when duplicate_object then null;
end $$;

alter table public.questions
  rename column question to pertanyaan;

alter table public.questions
  rename column explanation to pembahasan;

alter table public.questions
  add column if not exists subcategory text,
  add column if not exists konteks text,
  add column if not exists tingkat_kesulitan public.question_difficulty,
  add column if not exists referensi text,
  add column if not exists waktu_disarankan_detik integer check (waktu_disarankan_detik is null or waktu_disarankan_detik > 0),
  add column if not exists image_url text,
  add column if not exists image_alt_text text,
  add column if not exists konteks_kompetensi text,
  add column if not exists updated_at timestamptz not null default now();

create table public.question_options (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions (id) on delete cascade,
  label public.question_option_label not null,
  urutan integer not null check (urutan between 1 and 5),
  teks text not null,
  is_kunci_jawaban boolean,
  indikator_kualitas public.quality_indicator,
  skor integer check (skor is null or skor between 1 and 5),
  panduan_skor text,
  unique (question_id, label),
  unique (question_id, urutan)
);

create index question_options_question_id_idx on public.question_options (question_id);

insert into public.question_options (question_id, label, urutan, teks, is_kunci_jawaban)
select id, 'A'::public.question_option_label, 1, option_a, kunci_jawaban = 'A' from public.questions
on conflict (question_id, label) do nothing;
insert into public.question_options (question_id, label, urutan, teks, is_kunci_jawaban)
select id, 'B'::public.question_option_label, 2, option_b, kunci_jawaban = 'B' from public.questions
on conflict (question_id, label) do nothing;
insert into public.question_options (question_id, label, urutan, teks, is_kunci_jawaban)
select id, 'C'::public.question_option_label, 3, option_c, kunci_jawaban = 'C' from public.questions
on conflict (question_id, label) do nothing;
insert into public.question_options (question_id, label, urutan, teks, is_kunci_jawaban)
select id, 'D'::public.question_option_label, 4, option_d, kunci_jawaban = 'D' from public.questions
on conflict (question_id, label) do nothing;
insert into public.question_options (question_id, label, urutan, teks, is_kunci_jawaban)
select id, 'E'::public.question_option_label, 5, option_e, kunci_jawaban = 'E' from public.questions
on conflict (question_id, label) do nothing;

create table public.question_images (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions (id) on delete cascade,
  image_url text not null,
  urutan integer not null check (urutan > 0),
  label text,
  created_at timestamptz not null default now(),
  unique (question_id, urutan)
);

create index question_images_question_id_idx on public.question_images (question_id);

alter table public.attempt_answers
  add column selected_option_id uuid references public.question_options (id) on delete set null,
  add column skor_diperoleh integer check (skor_diperoleh is null or skor_diperoleh between 0 and 5);

update public.attempt_answers answers
set selected_option_id = options.id
from public.question_options options
where options.question_id = answers.question_id
  and options.label::text = answers.selected_answer;

alter table public.attempt_answers
  drop column selected_answer;

alter table public.questions
  drop column option_a,
  drop column option_b,
  drop column option_c,
  drop column option_d,
  drop column option_e,
  drop column kunci_jawaban;

create or replace function public.set_question_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists questions_updated_at on public.questions;
create trigger questions_updated_at
  before update on public.questions
  for each row execute function public.set_question_updated_at();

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
       or new.pertanyaan is distinct from old.pertanyaan
       or new.pembahasan is distinct from old.pembahasan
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

  if new.status <> 'pending_review' then
    raise exception 'Perubahan soal harus dikirim untuk review';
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

alter table public.question_options enable row level security;
alter table public.question_images enable row level security;

create policy "Users can read authorized question options"
  on public.question_options for select
  using (
    exists (
      select 1 from public.questions
      where questions.id = question_options.question_id
    )
  );

create policy "Question owners can manage options"
  on public.question_options for all
  using (
    exists (
      select 1 from public.questions
      where questions.id = question_options.question_id
        and questions.contributor_id = auth.uid()
    )
    or public.is_superuser()
  )
  with check (
    exists (
      select 1 from public.questions
      where questions.id = question_options.question_id
        and questions.contributor_id = auth.uid()
    )
    or public.is_superuser()
  );

create policy "Users can read authorized question images"
  on public.question_images for select
  using (
    exists (
      select 1 from public.questions
      where questions.id = question_images.question_id
    )
  );

create policy "Question owners can manage images"
  on public.question_images for all
  using (
    exists (
      select 1 from public.questions
      where questions.id = question_images.question_id
        and questions.contributor_id = auth.uid()
    )
    or public.is_superuser()
  )
  with check (
    exists (
      select 1 from public.questions
      where questions.id = question_images.question_id
        and questions.contributor_id = auth.uid()
    )
    or public.is_superuser()
  );

grant select, insert, update, delete on public.question_options, public.question_images to authenticated;

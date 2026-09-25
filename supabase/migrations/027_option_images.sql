-- Gambar opsi untuk soal TIU Figural (issue #67, Fase 2 PR-2).
--
-- Konteks: soal Figural selalu 1 gambar stimulus (questions.image_url) +
-- 5 gambar opsi + teks wajib. Kolom question_options.teks tetap NOT NULL
-- (berfungsi sebagai label aksesibel), jadi TIDAK ada image_alt_text per
-- opsi — cukup satu kolom image_url.
--
-- Perubahan:
--   A. Kolom baru question_options.image_url (nullable; wajib hanya untuk
--      Figural yang diajukan/disetujui — lihat guard bagian C).
--   B. GRANT kubu aman: image_url ikut SELECT untuk authenticated, sejajar
--      questions.image_url di 021. Kolom sensitif (is_kunci_jawaban,
--      indikator_kualitas, skor) TIDAK disentuh.
--   C. Guard kelengkapan Figural di tabel questions: status pending_review /
--      approved dengan subcategory 'figural' wajib punya image_url induk +
--      kelima opsi ber-image_url. Draft/rejected bebas (bisa disimpan
--      bertahap). Deteksi berbasis subcategory, konsisten dengan deteksi
--      aplikasi (form + bulk import).
--   D. RPC review/hasil ikut mengembalikan qo.image_url agar reviewer dan
--      peserta melihat gambar opsi. get_answer_keys TIDAK diubah (scoring
--      tak butuh gambar).

-- ---------------------------------------------------------------------------
-- Bagian A: kolom baru.
-- ---------------------------------------------------------------------------

alter table public.question_options
  add column if not exists image_url text;

-- ---------------------------------------------------------------------------
-- Bagian B: grant ulang kolom aman (pola sama seperti 021 Bagian A).
-- ---------------------------------------------------------------------------

revoke select on public.question_options from authenticated;
grant select (id, question_id, label, urutan, teks, image_url)
on public.question_options to authenticated;

-- ---------------------------------------------------------------------------
-- Bagian C: guard kelengkapan gambar Figural.
-- ---------------------------------------------------------------------------

create or replace function public.guard_figural_images()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  complete_options integer;
begin
  if public.is_superuser() then
    return new;
  end if;

  if new.status not in ('pending_review', 'approved') then
    return new;
  end if;

  if new.subcategory is null or new.subcategory not ilike 'figural' then
    return new;
  end if;

  if new.image_url is null then
    raise exception 'Soal Figural wajib memiliki gambar stimulus';
  end if;

  select count(*) into complete_options
  from public.question_options
  where question_id = new.id
    and image_url is not null;

  if complete_options <> 5 then
    raise exception 'Soal Figural wajib memiliki gambar pada kelima opsi jawaban';
  end if;

  return new;
end;
$$;

drop trigger if exists questions_figural_images_guard on public.questions;
create trigger questions_figural_images_guard
  before insert or update on public.questions
  for each row
  when (pg_catalog.current_setting('role', true) in ('anon', 'authenticated'))
  execute function public.guard_figural_images();

-- ---------------------------------------------------------------------------
-- Bagian D: RPC ikut mengembalikan image_url opsi.
-- ---------------------------------------------------------------------------

create or replace function public.get_review_queue()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_superuser() then
    raise exception 'forbidden: superuser only';
  end if;

  return (
    select coalesce(jsonb_agg(row_to_json(question) order by question.submitted_at), '[]'::jsonb)
    from (
      select
        q.id,
        q.pertanyaan,
        q.subcategory,
        q.konteks,
        q.pembahasan,
        q.image_url,
        q.image_alt_text,
        q.contributor_id,
        q.submitted_at,
        q.status,
        jsonb_build_object('code', c.code, 'name', c.name) as categories,
        (
          select coalesce(jsonb_agg(row_to_json(o) order by o.urutan), '[]'::jsonb)
          from (
            select
              qo.id, qo.label, qo.teks, qo.image_url,
              qo.is_kunci_jawaban, qo.indikator_kualitas, qo.skor, qo.urutan
            from public.question_options qo
            where qo.question_id = q.id
            order by qo.urutan
          ) o
        ) as question_options,
        (
          select coalesce(jsonb_agg(row_to_json(i) order by i.urutan), '[]'::jsonb)
          from (
            select qi.id, qi.image_url, qi.label, qi.urutan
            from public.question_images qi
            where qi.question_id = q.id
            order by qi.urutan
          ) i
        ) as question_images
      from public.questions q
      join public.categories c on c.id = q.category_id
      where q.status = 'pending_review'
      order by q.submitted_at asc
      limit 100
    ) question
  );
end;
$$;

create or replace function public.get_contributor_review(p_contributor_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_superuser() then
    raise exception 'forbidden: superuser only';
  end if;

  return (
    select coalesce(jsonb_agg(row_to_json(question) order by question.submitted_at), '[]'::jsonb)
    from (
      select
        q.id,
        q.pertanyaan,
        q.subcategory,
        q.konteks,
        q.pembahasan,
        q.image_url,
        q.image_alt_text,
        q.contributor_id,
        q.submitted_at,
        q.status,
        jsonb_build_object('code', c.code, 'name', c.name) as categories,
        (
          select coalesce(jsonb_agg(row_to_json(o) order by o.urutan), '[]'::jsonb)
          from (
            select
              qo.id, qo.label, qo.teks, qo.image_url,
              qo.is_kunci_jawaban, qo.indikator_kualitas, qo.skor, qo.urutan
            from public.question_options qo
            where qo.question_id = q.id
            order by qo.urutan
          ) o
        ) as question_options,
        (
          select coalesce(jsonb_agg(row_to_json(i) order by i.urutan), '[]'::jsonb)
          from (
            select qi.id, qi.image_url, qi.label, qi.urutan
            from public.question_images qi
            where qi.question_id = q.id
            order by qi.urutan
          ) i
        ) as question_images
      from public.questions q
      join public.categories c on c.id = q.category_id
      where q.status = 'pending_review'
        and q.contributor_id = p_contributor_id
      order by q.submitted_at asc
      limit 100
    ) question
  );
end;
$$;

create or replace function public.get_attempt_review(p_attempt_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_attempt public.attempts%rowtype;
  v_category_code text;
  v_category_name text;
begin
  select * into v_attempt
  from public.attempts
  where id = p_attempt_id;

  if not found then
    raise exception 'Attempt tidak ditemukan';
  end if;

  if v_attempt.user_id <> auth.uid() and not public.is_superuser() then
    raise exception 'Tidak berwenang melihat hasil ini';
  end if;

  select c.code, c.name into v_category_code, v_category_name
  from public.categories c
  where c.id = v_attempt.category_id;

  return jsonb_build_object(
    'attempt', jsonb_build_object(
      'id', v_attempt.id,
      'total_questions', v_attempt.total_questions,
      'correct_answers', v_attempt.correct_answers,
      'score', v_attempt.score,
      'completed_at', v_attempt.completed_at,
      'categories', jsonb_build_object(
        'code', v_category_code,
        'name', v_category_name
      )
    ),
    'answers', (
      select coalesce(jsonb_agg(row_to_json(a) order by a.answered_at), '[]'::jsonb)
      from (
        select
          aa.question_id,
          aa.selected_option_id,
          aa.is_correct,
          aa.skor_diperoleh,
          aa.answered_at
        from public.attempt_answers aa
        where aa.attempt_id = v_attempt.id
        order by aa.answered_at
      ) a
    ),
    'questions', (
      select coalesce(jsonb_agg(row_to_json(question) ), '[]'::jsonb)
      from (
        select
          q.id,
          q.pertanyaan,
          q.pembahasan,
          q.image_url,
          q.image_alt_text,
          (
            select coalesce(jsonb_agg(row_to_json(o) order by o.urutan), '[]'::jsonb)
            from (
              select qo.id, qo.label, qo.teks, qo.image_url, qo.is_kunci_jawaban, qo.urutan
              from public.question_options qo
              where qo.question_id = q.id
              order by qo.urutan
            ) o
          ) as question_options
        from public.questions q
        where q.id in (
          select aa2.question_id
          from public.attempt_answers aa2
          where aa2.attempt_id = v_attempt.id
        )
      ) question
    )
  );
end;
$$;

-- Batasi eksposur kunci jawaban lewat PostgREST (issue #50).
--
-- Masalah: GRANT SELECT penuh + policy yang hanya row-level membuat kolom
-- sensitif bisa dibaca langsung via REST oleh user login mana pun:
--   question_options(is_kunci_jawaban, indikator_kualitas, skor, panduan_skor)
--   questions(pembahasan)
-- Halaman quiz memang hanya select kolom aman, tapi itu tidak menutup jalur REST.
--
-- Perbaikan: column-level GRANT (hanya kolom aman yang bisa di-SELECT) +
-- RPC security definer untuk alur yang memang butuh kunci (scoring, review
-- hasil milik sendiri, antrean review superuser). RLS policy tidak diubah,
-- tetap menjadi lapis proteksi baris.
--
-- CATATAN untuk perubahan schema berikutnya: kalau menambah kolom baru ke
-- salah satu tabel ini, tentukan kubunya — kolom sensitif (kunci/pembahasan/
-- bobot) JANGAN ditambahkan ke daftar GRANT di bawah, dan pastikan tidak ada
-- query PostgREST langsung yang menyentuhnya (tambahkan RPC bila perlu).

-- ---------------------------------------------------------------------------
-- Bagian A: cabut SELECT penuh, grant ulang hanya kolom aman.
-- (INSERT/UPDATE/DELETE tidak disentuh — alur tulis owner & admin tetap jalan.)
-- ---------------------------------------------------------------------------

revoke select on public.questions from anon, authenticated;
grant select (
  id,
  category_id,
  subcategory,
  pertanyaan,
  konteks,
  tingkat_kesulitan,
  referensi,
  waktu_disarankan_detik,
  image_url,
  image_alt_text,
  konteks_kompetensi,
  contributor_id,
  status,
  rejection_reason,
  submitted_at,
  reviewed_at,
  reviewed_by,
  created_at,
  updated_at
)
on public.questions to anon, authenticated;

revoke select on public.question_options from authenticated;
grant select (id, question_id, label, urutan, teks)
on public.question_options to authenticated;

-- ---------------------------------------------------------------------------
-- Bagian B1: kunci + skor untuk penilaian attempt (dipakai submitAttempt).
-- Mengembalikan subset yang lolos otorisasi sebagai JSONB; pemanggil
-- membandingkan jumlahnya dengan yang diminta (baris tak berhak = hilang).
-- ---------------------------------------------------------------------------

create or replace function public.get_answer_keys(
  p_category_id uuid,
  p_owner_id uuid,
  p_question_ids uuid[]
)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(row_to_json(keys) order by keys.id), '[]'::jsonb)
  from (
    select
      q.id,
      q.contributor_id,
      q.category_id,
      (
        select coalesce(jsonb_agg(row_to_json(o) order by o.urutan), '[]'::jsonb)
        from (
          select qo.id, qo.is_kunci_jawaban, qo.skor, qo.urutan
          from public.question_options qo
          where qo.question_id = q.id
          order by qo.urutan
        ) o
      ) as question_options
    from public.questions q
    where q.id = any (select distinct unnest(p_question_ids))
      and q.category_id = p_category_id
      and q.status = 'approved'
      and (
        (p_owner_id is null and q.contributor_id is null)
        or q.contributor_id = p_owner_id
      )
      and (
        q.contributor_id is null
        or q.contributor_id = auth.uid()
        or public.is_superuser()
        or exists (
          select 1
          from public.question_access_requests r
          where r.owner_id = q.contributor_id
            and r.requester_id = auth.uid()
            and r.category_id = q.category_id
            and r.status = 'approved'
        )
      )
  ) keys;
$$;

grant execute on function public.get_answer_keys(uuid, uuid, uuid[])
to authenticated;

-- ---------------------------------------------------------------------------
-- Bagian B2: review hasil attempt milik sendiri (dipakai /result/[attemptId]).
-- Kunci + pembahasan hanya dibuka untuk soal di attempt tersebut, dan hanya
-- bila pemanggil adalah pemilik attempt (atau superuser).
-- ---------------------------------------------------------------------------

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
          (
            select coalesce(jsonb_agg(row_to_json(o) order by o.urutan), '[]'::jsonb)
            from (
              select qo.id, qo.label, qo.teks, qo.is_kunci_jawaban, qo.urutan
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

grant execute on function public.get_attempt_review(uuid)
to authenticated;

-- ---------------------------------------------------------------------------
-- Bagian B3: antrean review untuk superuser (dipakai /admin/review).
-- Bentuk JSONB disamakan dengan select PostgREST sebelumnya supaya
-- QuestionReviewCard tidak perlu diubah.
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
              qo.id, qo.label, qo.teks,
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

grant execute on function public.get_review_queue()
to authenticated;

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
              qo.id, qo.label, qo.teks,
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

grant execute on function public.get_contributor_review(uuid)
to authenticated;

-- Penilaian attempt eksklusif milik server, Fase 1 (issue #57).
--
-- Masalah: attempts/attempt_answers punya grant tulis + policy kepemilikan
-- saja, sehingga user bisa POST skor 100 langsung via REST dan melewati
-- perhitungan server-side di submitAttempt. Bonus bug: insert attempts lalu
-- attempt_answers terpisah — gagal di langkah kedua meninggalkan attempt yatim.
--
-- Fase 1 (file ini, aditif): satu RPC security definer yang memvalidasi
-- payload, menghitung skor dari kunci di DB, dan menulis kedua tabel dalam
-- SATU transaksi. Tanpa revoke — kode lama tetap jalan sampai Fase 2.
-- Fase 2 (terpisah): revoke tulis langsung + drop policy tulis.
--
-- Kontrak p_answers: array JSON [{questionId: uuid-string,
--                                selectedOptionId: uuid-string | null}].
-- cermin bentuk SubmittedAnswer di app/actions.ts agar action bisa teruskan
-- apa adanya. Skor direplikasi persis dari logika app (termasuk kuirk TKP:
-- correct_answers 0 + bobot skor per opsi, pembulatan 2 desimal).

create or replace function public.submit_attempt(
  p_category_code text,
  p_owner_id uuid,
  p_answers jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_code text := upper(trim(coalesce(p_category_code, '')));
  v_category_id uuid;
  v_count integer;
  v_item jsonb;
  v_qid uuid;
  v_otext text;
  v_oid uuid;
  v_qids uuid[] := '{}';
  v_oids uuid[] := '{}';
  v_authorized integer;
  v_correct integer;
  v_total integer;
  v_score numeric;
  v_attempt_id uuid;
  i integer;
begin
  if v_caller is null then
    raise exception 'Harus login untuk menyimpan attempt';
  end if;

  if jsonb_typeof(p_answers) <> 'array' then
    raise exception 'Daftar jawaban tidak valid';
  end if;

  v_count := jsonb_array_length(p_answers);
  if v_count < 1 or v_count > 200 then
    raise exception 'Jumlah jawaban tidak valid';
  end if;

  select c.id into v_category_id
  from public.categories c
  where c.code = v_code;

  if not found then
    raise exception 'Kategori latihan tidak ditemukan';
  end if;

  for i in 0 .. v_count - 1 loop
    v_item := p_answers -> i;

    if jsonb_typeof(v_item) <> 'object' then
      raise exception 'Jawaban tidak valid';
    end if;

    begin
      v_qid := (v_item ->> 'questionId')::uuid;
    exception when invalid_text_representation then
      raise exception 'ID soal tidak valid';
    end;

    if v_qid = any (v_qids) then
      raise exception 'Terdapat duplikasi soal dalam payload jawaban';
    end if;
    v_qids := v_qids || v_qid;

    v_otext := v_item ->> 'selectedOptionId';
    if v_otext is null then
      v_oids := v_oids || null::uuid;
    else
      begin
        v_oid := v_otext::uuid;
      exception when invalid_text_representation then
        raise exception 'Jawaban tidak valid';
      end;
      v_oids := v_oids || v_oid;
    end if;
  end loop;

  -- Soal harus approved, se-kategori, se-cluster, DAN boleh diakses pemanggil
  -- (publik/milik/cluster-approved/superuser) — sama seperti get_answer_keys.
  select count(*) into v_authorized
  from public.questions q
  where q.id = any (v_qids)
    and q.category_id = v_category_id
    and q.status = 'approved'
    and (
      (p_owner_id is null and q.contributor_id is null)
      or q.contributor_id = p_owner_id
    )
    and (
      q.contributor_id is null
      or q.contributor_id = v_caller
      or public.is_superuser()
      or exists (
        select 1
        from public.question_access_requests r
        where r.owner_id = q.contributor_id
          and r.requester_id = v_caller
          and r.category_id = q.category_id
          and r.status = 'approved'
      )
    );

  if v_authorized <> v_count then
    raise exception 'Soal tidak termasuk cluster yang Anda akses';
  end if;

  -- Penilaian: opsi terpilih harus milik soal itu (di luar itu = 0, sama
  -- seperti logika app); kunci = opsi is_kunci_jawaban; skor = bobot opsi
  -- atau 5 bila benar tanpa bobot (non-TKP).
  with req(qid, oid) as (
    select t.qid, t.oid from unnest(v_qids, v_oids) as t(qid, oid)
  ),
  graded as (
    select
      (sel.id is not null
       and cor.id is not null
       and sel.id = cor.id) as benar,
      coalesce(
        sel.skor,
        case when sel.id is not null
                  and cor.id is not null
                  and sel.id = cor.id
             then 5 else 0 end
      ) as nilai
    from req
    left join public.question_options sel
      on sel.id = req.oid and sel.question_id = req.qid
    left join public.question_options cor
      on cor.question_id = req.qid and cor.is_kunci_jawaban is true
  )
  select
    count(*) filter (where benar),
    coalesce(sum(nilai), 0)
  into v_correct, v_total
  from graded;

  v_score := round(v_total::numeric / (v_count * 5) * 100, 2);

  insert into public.attempts
    (user_id, category_id, total_questions, correct_answers, score, completed_at)
  values
    (v_caller, v_category_id, v_count, v_correct, v_score, now())
  returning id into v_attempt_id;

  with req(qid, oid) as (
    select t.qid, t.oid from unnest(v_qids, v_oids) as t(qid, oid)
  )
  insert into public.attempt_answers
    (attempt_id, question_id, selected_option_id, is_correct, skor_diperoleh)
  select
    v_attempt_id,
    req.qid,
    req.oid,
    (sel.id is not null and cor.id is not null and sel.id = cor.id),
    coalesce(
      sel.skor,
      case when sel.id is not null
                and cor.id is not null
                and sel.id = cor.id
           then 5 else 0 end
    )
  from req
  left join public.question_options sel
    on sel.id = req.oid and sel.question_id = req.qid
  left join public.question_options cor
    on cor.question_id = req.qid and cor.is_kunci_jawaban is true;

  return v_attempt_id;
end;
$$;

grant execute on function public.submit_attempt(text, uuid, jsonb)
to authenticated;

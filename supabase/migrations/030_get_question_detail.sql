-- Detail satu soal untuk pemilik via RPC definer (issue #85).
--
-- Masalah: action getQuestionDetail me-SELECT kolom pembahasan langsung via
-- REST, padahal kolom itu dicabut dari GRANT sejak #50 (021) — selalu error
-- permission denied yang tertelan menjadi pesan keliru 'bukan milik Anda'.
-- Seluruh pembaca kunci/pembahasan lain (review queue, attempt review)
-- memakai RPC; action ini satu-satunya yang melanggar pola itu.
--
-- Perbaikan: RPC security definer yang membuka SATU soal lengkap (termasuk
-- pembahasan) hanya untuk pemiliknya (contributor_id = auth.uid()) atau
-- superuser. Tanpa GRANT/policy baru selain execute fungsi ini — tidak ada
-- permukaan existing yang berubah.

create or replace function public.get_question_detail(p_question_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_question public.questions%rowtype;
  v_category_code text;
begin
  if v_caller is null then
    raise exception 'Harus login untuk melihat detail soal';
  end if;

  select * into v_question
  from public.questions
  where id = p_question_id;

  if not found then
    raise exception 'Soal tidak ditemukan';
  end if;

  if v_question.contributor_id is distinct from v_caller
     and not public.is_superuser() then
    raise exception 'Tidak berwenang melihat detail soal ini';
  end if;

  select c.code into v_category_code
  from public.categories c
  where c.id = v_question.category_id;

  return jsonb_build_object(
    'id', v_question.id,
    'pertanyaan', v_question.pertanyaan,
    'subcategory', v_question.subcategory,
    'categoryCode', v_category_code,
    'status', v_question.status,
    'pembahasan', v_question.pembahasan,
    'image_url', v_question.image_url,
    'image_alt_text', v_question.image_alt_text,
    'options', (
      select coalesce(jsonb_agg(row_to_json(o) order by o.urutan), '[]'::jsonb)
      from (
        select qo.id, qo.label, qo.teks, qo.image_url, qo.urutan
        from public.question_options qo
        where qo.question_id = v_question.id
        order by qo.urutan
      ) o
    )
  );
end;
$$;

grant execute on function public.get_question_detail(uuid)
to authenticated;

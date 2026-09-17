-- Private contributor question clusters and owner-managed access.

create table public.question_access_requests (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  requester_id uuid not null references public.profiles (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete restrict,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'revoked')),
  requested_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references public.profiles (id) on delete set null,
  unique (owner_id, requester_id, category_id),
  check (owner_id <> requester_id)
);

create index question_access_requests_owner_idx
  on public.question_access_requests (owner_id, category_id, status);
create index question_access_requests_requester_idx
  on public.question_access_requests (requester_id, category_id, status);

alter table public.question_access_requests enable row level security;

create or replace function public.prevent_question_access_identity_change()
returns trigger
language plpgsql
as $$
begin
  if new.owner_id <> old.owner_id
     or new.requester_id <> old.requester_id
     or new.category_id <> old.category_id then
    raise exception 'Identitas permintaan akses tidak dapat diubah';
  end if;
  return new;
end;
$$;

create trigger question_access_requests_identity_guard
  before update on public.question_access_requests
  for each row execute function public.prevent_question_access_identity_change();

create or replace function public.has_approved_question_cluster(
  p_owner_id uuid,
  p_category_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.questions
    where contributor_id = p_owner_id
      and category_id = p_category_id
      and status = 'approved'
  );
$$;

grant execute on function public.has_approved_question_cluster(uuid, uuid)
  to authenticated;
revoke execute on function public.has_approved_question_cluster(uuid, uuid)
  from public;

create or replace function public.has_question_cluster(
  p_owner_id uuid,
  p_category_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.questions
    where contributor_id = p_owner_id
      and category_id = p_category_id
  );
$$;

grant execute on function public.has_question_cluster(uuid, uuid)
  to authenticated;
revoke execute on function public.has_question_cluster(uuid, uuid)
  from public;

create policy "Users can read their question access requests"
  on public.question_access_requests for select
  using (
    auth.uid() = requester_id
    or auth.uid() = owner_id
    or public.is_superuser()
  );

create policy "Users can request access to question clusters"
  on public.question_access_requests for insert
  with check (
    auth.uid() = requester_id
    and requester_id <> owner_id
    and public.has_approved_question_cluster(owner_id, category_id)
  );

create policy "Requesters can renew rejected or revoked access"
  on public.question_access_requests for update
  using (auth.uid() = requester_id)
  with check (
    auth.uid() = requester_id
    and status = 'pending'
    and owner_id <> requester_id
  );

create policy "Question owners can decide access requests"
  on public.question_access_requests for update
  using (
    auth.uid() = owner_id
    and public.has_question_cluster(owner_id, category_id)
  )
  with check (
    auth.uid() = owner_id
    and status in ('approved', 'rejected', 'revoked')
  );

create or replace view public.question_clusters as
select
  q.contributor_id as owner_id,
  q.category_id,
  c.code as category_code,
  c.name as category_name,
  coalesce(nullif(p.nama, ''), 'Kontributor ' || left(q.contributor_id::text, 8)) as owner_name,
  count(*)::integer as question_count
from public.questions q
join public.categories c on c.id = q.category_id
left join public.profiles p on p.id = q.contributor_id
where q.status = 'approved'
group by q.contributor_id, q.category_id, c.code, c.name, p.nama
union all
select
  null::uuid as owner_id,
  q.category_id,
  c.code as category_code,
  c.name as category_name,
  'Soal umum'::text as owner_name,
  count(*)::integer as question_count
from public.questions q
join public.categories c on c.id = q.category_id
where q.status = 'approved' and q.contributor_id is null
group by q.category_id, c.code, c.name;

grant select on public.question_clusters to authenticated;
revoke all on public.question_clusters from anon;

drop policy "Anyone can read questions" on public.questions;

create policy "Users can read authorized questions"
  on public.questions for select
  using (
    contributor_id is null
    or contributor_id = auth.uid()
    or public.is_superuser()
    or exists (
      select 1
      from public.question_access_requests
      where question_access_requests.owner_id = questions.contributor_id
        and question_access_requests.requester_id = auth.uid()
        and question_access_requests.category_id = questions.category_id
        and question_access_requests.status = 'approved'
    )
  );

alter table public.notifications
  drop constraint if exists notifications_type_check;

alter table public.notifications
  add constraint notifications_type_check check (
    type in (
      'contributor_approved',
      'contributor_rejected',
      'question_approved',
      'question_rejected',
      'question_needs_reapproval',
      'question_access_requested',
      'question_access_approved',
      'question_access_rejected',
      'question_access_revoked'
    )
  );

create or replace function public.notify_question_access(
  p_request_id uuid,
  p_recipient_id uuid,
  p_type text,
  p_message text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  access_request public.question_access_requests;
begin
  select * into access_request
  from public.question_access_requests
  where id = p_request_id;

  if not found then
    raise exception 'Permintaan akses tidak ditemukan';
  end if;

  if p_type = 'question_access_requested' then
    if auth.uid() <> access_request.requester_id
       or p_recipient_id <> access_request.owner_id then
      raise exception 'Tidak berwenang mengirim notifikasi permintaan akses';
    end if;
  elsif p_type in (
    'question_access_approved',
    'question_access_rejected',
    'question_access_revoked'
  ) then
    if auth.uid() <> access_request.owner_id
       or p_recipient_id <> access_request.requester_id then
      raise exception 'Tidak berwenang mengirim notifikasi akses';
    end if;
  else
    raise exception 'Tipe notifikasi tidak valid';
  end if;

  insert into public.notifications (user_id, type, message, related_id)
  values (p_recipient_id, p_type, p_message, p_request_id);
end;
$$;

grant execute on function public.notify_question_access(uuid, uuid, text, text)
  to authenticated;
revoke execute on function public.notify_question_access(uuid, uuid, text, text)
  from public;

-- Admin user monitoring stats for the /admin/users table.
--
-- Aggregates attempt data per profile so the dashboard can paginate,
-- search, and sort server-side without fetching entire tables.
-- Security: SECURITY DEFINER bypasses RLS, therefore the function
-- refuses to run unless the caller is a superuser (checked via
-- public.is_superuser(), which itself is SECURITY DEFINER).

create or replace function public.admin_user_stats(
  p_search text default '',
  p_sort text default 'created_at',
  p_limit integer default 25,
  p_offset integer default 0
)
returns table (
  id uuid,
  nama text,
  email text,
  avatar_url text,
  created_at timestamptz,
  attempts bigint,
  avg_score numeric,
  top_category text,
  latest_activity timestamptz,
  total bigint
)
language plpgsql
security definer
set search_path = public
as $$
declare
  -- Escape LIKE wildcards so a literal "%" or "_" in the search box
  -- does not match everything.
  escaped_search text := replace(
    replace(replace(coalesce(nullif(trim(p_search), ''), ''), '\', '\\'),
    '%',
    '\%'),
    '_',
    '\_'
  );
  search_pattern text := '%' || escaped_search || '%';
  safe_limit integer := greatest(1, least(coalesce(p_limit, 25), 100));
  safe_offset integer := greatest(0, coalesce(p_offset, 0));
begin
  if not public.is_superuser() then
    raise exception 'forbidden: superuser only';
  end if;

  return query
  with filtered as (
    select p.id, p.nama, p.email, p.avatar_url, p.created_at
    from public.profiles p
    where coalesce(nullif(trim(p_search), ''), '') = ''
      or p.nama ilike search_pattern escape '\'
      or p.email ilike search_pattern escape '\'
  ),
  per_user as (
    select
      f.id,
      f.nama,
      f.email,
      f.avatar_url,
      f.created_at,
      count(a.id)::bigint as attempts,
      round(coalesce(avg(a.score), 0), 2) as avg_score,
      max(a.created_at) as latest_activity
    from filtered f
    left join public.attempts a on a.user_id = f.id
    group by f.id, f.nama, f.email, f.avatar_url, f.created_at
  ),
  top_categories as (
    select distinct on (u.user_id)
      u.user_id,
      c.code as code
    from public.attempts u
    join public.categories c on c.id = u.category_id
    where coalesce(nullif(trim(p_search), ''), '') = ''
      or exists (
        select 1
        from public.profiles p2
        where p2.id = u.user_id
          and (p2.nama ilike search_pattern escape '\'
            or p2.email ilike search_pattern escape '\' )
      )
    group by u.user_id, c.code
    order by u.user_id, count(*) desc
  ),
  select
    u.id,
    u.nama,
    u.email,
    u.avatar_url,
    u.created_at,
    u.attempts,
    u.avg_score,
    coalesce(t.code, '-') as top_category,
    u.latest_activity,
    -- count(*) over () is already bigint; no cast needed (avoids a
    -- window-function cast parsing gotcha).
    count(*) over () as total
  from per_user u
  left join top_categories t on t.user_id = u.id
  order by
    case when p_sort = 'attempts' then attempts end desc,
    case when p_sort = 'avg_score' then avg_score end desc,
    case when p_sort = 'latest_activity' then latest_activity end desc nulls last,
    created_at desc,
    id
  limit safe_limit
  offset safe_offset;
end;
$$;

grant execute on function public.admin_user_stats(text, text, integer, integer) to authenticated;

-- Force PostgREST to reload its schema cache so the new RPC is visible
-- immediately after `supabase db push`. Merging a PR does NOT apply
-- migrations; without this (or a manual reload) the frontend gets
-- "Could not find the function ... in the schema cache".
select pg_notify('pgrst', 'reload schema');

-- Fix "column reference attempts is ambiguous" in admin_user_stats.
--
-- Root cause: the RETURNS TABLE out-parameters (id, nama, ..., attempts,
-- ...) are also plpgsql variables. The unqualified column names in the
-- final ORDER BY collided with them, and plpgsql's default
-- #variable_conflict=error behavior raised 42702 on the first one
-- ("attempts"). The directive below tells plpgsql to prefer the column
-- interpretation on conflict. This is safe here: none of the variables
-- the body actually reads (p_search, p_sort, p_limit, p_offset,
-- escaped_search, search_pattern, safe_limit, safe_offset) collide with
-- any column name, and the out-parameters are never read as variables.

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
#variable_conflict use_column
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
  )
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

-- Reload PostgREST schema cache so the replaced function is picked up
-- (signature unchanged, but the cached plan must be invalidated).
select pg_notify('pgrst', 'reload schema');

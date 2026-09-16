alter table public.attempts
  add column created_at timestamptz not null default now();

create index attempts_created_at_idx on public.attempts (created_at desc);

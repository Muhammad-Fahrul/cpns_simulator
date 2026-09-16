alter table public.questions
  add column contributor_id uuid references public.profiles (id) on delete set null,
  add column status text not null default 'approved'
    check (status in ('draft', 'pending_review', 'approved', 'rejected')),
  add column rejection_reason text,
  add column submitted_at timestamptz,
  add column reviewed_at timestamptz,
  add column reviewed_by uuid references public.profiles (id) on delete set null;

create index questions_contributor_id_idx on public.questions (contributor_id);
create index questions_status_idx on public.questions (status);

create table public.contributor_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  nama_lengkap text not null,
  kategori_diminati text[] not null
    check (
      cardinality(kategori_diminati) > 0
      and kategori_diminati <@ array['TWK', 'TIU', 'TKP']::text[]
    ),
  sumber_tahu_app text not null
    check (sumber_tahu_app in ('teman', 'media_sosial', 'komunitas', 'lainnya')),
  alasan text not null,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  rejection_reason text,
  applied_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles (id) on delete set null
);

create index contributor_applications_user_id_idx
  on public.contributor_applications (user_id);
create index contributor_applications_status_idx
  on public.contributor_applications (status);
create index contributor_applications_applied_at_idx
  on public.contributor_applications (applied_at desc);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (
    type in (
      'contributor_approved',
      'contributor_rejected',
      'question_approved',
      'question_rejected',
      'question_needs_reapproval'
    )
  ),
  message text not null,
  related_id uuid,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index notifications_user_id_created_at_idx
  on public.notifications (user_id, created_at desc);

alter table public.contributor_applications enable row level security;
alter table public.notifications enable row level security;

create policy "Users can read their own contributor applications"
  on public.contributor_applications for select
  using (auth.uid() = user_id);

create policy "Users can submit their own contributor applications"
  on public.contributor_applications for insert
  with check (auth.uid() = user_id);

create policy "Superusers can read all contributor applications"
  on public.contributor_applications for select
  using (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and profiles.role = 'superuser'
    )
  );

create policy "Superusers can review contributor applications"
  on public.contributor_applications for update
  using (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and profiles.role = 'superuser'
    )
  )
  with check (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and profiles.role = 'superuser'
    )
  );

create policy "Approved contributors can submit questions"
  on public.questions for insert
  with check (
    contributor_id = auth.uid()
    and exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and profiles.role = 'user'
    )
    and exists (
      select 1
      from public.contributor_applications
      where contributor_applications.user_id = auth.uid()
        and contributor_applications.status = 'approved'
    )
  );

create policy "Question owners can update their own questions"
  on public.questions for update
  using (
    contributor_id = auth.uid()
    and exists (
      select 1
      from public.contributor_applications
      where contributor_applications.user_id = auth.uid()
        and contributor_applications.status = 'approved'
    )
  )
  with check (contributor_id = auth.uid());

create policy "Superusers can review questions"
  on public.questions for update
  using (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and profiles.role = 'superuser'
    )
  )
  with check (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and profiles.role = 'superuser'
    )
  );

create policy "Users can read their own notifications"
  on public.notifications for select
  using (auth.uid() = user_id);

create policy "Users can update their own notifications"
  on public.notifications for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Superusers can create notifications"
  on public.notifications for insert
  with check (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and profiles.role = 'superuser'
    )
  );

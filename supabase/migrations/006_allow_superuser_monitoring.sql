create or replace function public.is_superuser()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'superuser'
  );
$$;

create policy "Superusers can read all profiles"
  on public.profiles for select
  using (
    auth.uid() = id
    or public.is_superuser()
  );

create policy "Superusers can read all attempts"
  on public.attempts for select
  using (
    auth.uid() = user_id
    or public.is_superuser()
  );

create policy "Superusers can read all attempt answers"
  on public.attempt_answers for select
  using (
    exists (
      select 1 from public.attempts
      where attempts.id = attempt_answers.attempt_id
        and (
          attempts.user_id = auth.uid()
          or public.is_superuser()
        )
    )
  );

drop policy "Superusers can read all contributor applications"
  on public.contributor_applications;
create policy "Superusers can read all contributor applications"
  on public.contributor_applications for select
  using (public.is_superuser());

drop policy "Superusers can review contributor applications"
  on public.contributor_applications;
create policy "Superusers can review contributor applications"
  on public.contributor_applications for update
  using (public.is_superuser())
  with check (public.is_superuser());

drop policy "Approved contributors can submit questions"
  on public.questions;
create policy "Approved contributors can submit questions"
  on public.questions for insert
  with check (
    contributor_id = auth.uid()
    and exists (
      select 1
      from public.contributor_applications
      where contributor_applications.user_id = auth.uid()
        and contributor_applications.status = 'approved'
    )
  );

drop policy "Superusers can review questions"
  on public.questions;
create policy "Superusers can review questions"
  on public.questions for update
  using (public.is_superuser())
  with check (public.is_superuser());

drop policy "Superusers can create notifications"
  on public.notifications;
create policy "Superusers can create notifications"
  on public.notifications for insert
  with check (public.is_superuser());

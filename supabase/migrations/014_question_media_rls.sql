drop policy if exists "Users can read authorized question options"
  on public.question_options;
drop policy if exists "Question owners can manage options"
  on public.question_options;

create policy "Users can read authorized question options"
  on public.question_options for select
  using (
    exists (
      select 1
      from public.questions
      where questions.id = question_options.question_id
        and (
          questions.contributor_id is null
          or questions.contributor_id = auth.uid()
          or public.is_superuser()
          or exists (
            select 1
            from public.question_access_requests
            where question_access_requests.owner_id = questions.contributor_id
              and question_access_requests.requester_id = auth.uid()
              and question_access_requests.category_id = questions.category_id
              and question_access_requests.status = 'approved'
          )
        )
    )
  );

create policy "Question owners can manage options"
  on public.question_options for all
  using (
    exists (
      select 1
      from public.questions
      where questions.id = question_options.question_id
        and questions.contributor_id = auth.uid()
    )
    or public.is_superuser()
  )
  with check (
    exists (
      select 1
      from public.questions
      where questions.id = question_options.question_id
        and questions.contributor_id = auth.uid()
    )
    or public.is_superuser()
  );

drop policy if exists "Users can read authorized question images"
  on public.question_images;
drop policy if exists "Question owners can manage images"
  on public.question_images;

create policy "Users can read authorized question images"
  on public.question_images for select
  using (
    exists (
      select 1
      from public.questions
      where questions.id = question_images.question_id
        and (
          questions.contributor_id is null
          or questions.contributor_id = auth.uid()
          or public.is_superuser()
          or exists (
            select 1
            from public.question_access_requests
            where question_access_requests.owner_id = questions.contributor_id
              and question_access_requests.requester_id = auth.uid()
              and question_access_requests.category_id = questions.category_id
              and question_access_requests.status = 'approved'
          )
        )
    )
  );

create policy "Question owners can manage images"
  on public.question_images for all
  using (
    exists (
      select 1
      from public.questions
      where questions.id = question_images.question_id
        and questions.contributor_id = auth.uid()
    )
    or public.is_superuser()
  )
  with check (
    exists (
      select 1
      from public.questions
      where questions.id = question_images.question_id
        and questions.contributor_id = auth.uid()
    )
    or public.is_superuser()
  );

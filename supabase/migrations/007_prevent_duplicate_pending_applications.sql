create unique index contributor_applications_one_pending_per_user_idx
  on public.contributor_applications (user_id)
  where status = 'pending';

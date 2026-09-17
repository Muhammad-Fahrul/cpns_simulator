-- PostgREST table privileges for the roles used by Supabase Auth sessions.

grant usage on schema public to anon, authenticated;

grant select on public.categories, public.questions to anon, authenticated;

grant select, insert, update, delete on public.attempts to authenticated;
grant select, insert, update, delete on public.attempt_answers to authenticated;

grant select, update on public.profiles to authenticated;
grant select, insert, update on public.contributor_applications to authenticated;
grant select, insert, update on public.notifications to authenticated;
grant select, insert, update on public.question_access_requests to authenticated;

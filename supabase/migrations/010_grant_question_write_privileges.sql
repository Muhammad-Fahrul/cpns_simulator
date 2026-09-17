-- Allow authenticated contributors and superusers to reach the questions RLS
-- policies for inserts and updates.

grant insert, update on public.questions to authenticated;

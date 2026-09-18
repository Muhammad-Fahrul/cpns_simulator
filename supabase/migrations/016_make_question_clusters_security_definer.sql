-- Make question_clusters readable by all authenticated users.
--
-- The view is a cluster catalog (owner_id, category, question_count) that must be
-- visible to every authenticated user so the request-access flow works. With
-- security_invoker enabled, the strict RLS policy on public.questions
-- ("Users can read authorized questions") filters out every cluster that is not
-- yet approved for the calling user, which hides all clusters. Keeping the view
-- security definer bypasses the base-table RLS for this metadata view while the
-- question content remains protected by the questions RLS policies.

alter view public.question_clusters set (security_invoker = false);

grant select on public.question_clusters to authenticated;
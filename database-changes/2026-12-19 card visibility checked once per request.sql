-- Dec 19 2026 -- Bill's blank VISION board on his Mac.
-- Cause: the "ideas - select" rule ran the membership check (is_storyboard_member) on every card (~24,000) for anyone
-- who does not own them. For Bill that was ~9 seconds for a full read when idle, 30-74 seconds per page when several pages
-- loaded at once, and the database cancelled queries at its 8-second limit.
-- Now: the scopes a person may see are worked out ONCE per request (about 53 checks, ~80 ms) by visible_topic_scopes().
-- Checked before applying (rolled-back dry run): identical cards for three accounts; full read for a non-owner 8.9 s -> 0.05 s;
-- the owner 0.15 s -> 0.05 s. Live check afterwards: one 1,000-card page for Bill 1,076 ms -> 76 ms.
-- Known edge: a non-owner adding the very FIRST card into a scope that has no cards yet could not read it straight back.
-- All 53 scopes in use today already hold cards.

create or replace function public.visible_topic_scopes()
returns setof uuid
language sql stable security definer set search_path to 'public'
as $f$
  with scopes as materialized (
    select distinct topic_scope_id as scope_id from public.ideas where topic_scope_id is not null
  )
  select scope_id from scopes where public.is_storyboard_member(scope_id);
$f$;

drop policy "ideas - select" on public.ideas;
create policy "ideas - select" on public.ideas for select to public using (
  ((select auth.uid()) = user_id)
  or ((select auth.uid()) = topic_owner_user_id)
  or (topic_scope_id is not null and topic_scope_id in (select public.visible_topic_scopes()))
);

-- TO UNDO (the rule exactly as it was before):
-- drop policy "ideas - select" on public.ideas;
-- create policy "ideas - select" on public.ideas for select to public using (
--   ((select auth.uid()) = user_id) or ((select auth.uid()) = topic_owner_user_id)
--   or ((topic_scope_id is not null) and is_storyboard_member(topic_scope_id))
-- );

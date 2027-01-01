-- Jan 1 2027: homes with links, for ALL CAPS on the TOPIC list and on cards. Applied as migration linked_homes_view.
create or replace view public.linked_homes with (security_invoker=true) as
with recursive up(link_id, home_id, node, depth) as (
  select l.id, l.home_id, l.id, 0 from public.ideas l where l.content_type='header' and l.home_id is not null
  union all
  select u.link_id, u.home_id, i.cluster_id, u.depth+1 from up u join public.ideas i on i.id=u.node
  where i.cluster_id is not null and i.cluster_id<>i.id and u.depth<60
), dead as (
  select distinct u.link_id from up u join public.ideas i on i.id=u.node left join public.task_fields f on f.idea_id=i.id
  where f.trashed_at is not null or coalesce(nullif(trim(i.subject),''), trim(i.text_content)) ~* '^(trash|archive|archives|archived)$'
)
select distinct home_id as id from up where link_id not in (select link_id from dead);
revoke all on public.linked_homes from anon;
grant select on public.linked_homes to authenticated;

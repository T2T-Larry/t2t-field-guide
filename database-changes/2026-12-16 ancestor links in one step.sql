-- Dec 16 2026 (Larry: speed up the task board): the parent and owner of every card above the given cards, in one request.
-- Runs with the caller's own permissions (security invoker), so it returns nothing the person could not already read.
create or replace function public.ancestor_links(p_ids uuid[])
returns table(id uuid, cluster_id uuid, user_id uuid)
language sql stable security invoker set search_path = public
as $$
  with recursive up as (
    select i.id, i.cluster_id, i.user_id, 1 as depth from ideas i where i.id = any(p_ids)
    union
    select p.id, p.cluster_id, p.user_id, up.depth + 1 from ideas p join up on p.id = up.cluster_id where up.depth < 25
  )
  select distinct up.id, up.cluster_id, up.user_id from up
$$;
revoke execute on function public.ancestor_links(uuid[]) from public, anon;
grant execute on function public.ancestor_links(uuid[]) to authenticated;

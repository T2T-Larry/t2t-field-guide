-- Dec 15 2026 (Larry: shorten the wait on the clock): the chain of topics above a card, nearest first, in ONE request.
-- The browser used to walk up the tree one request at a time (about 8 in a row at every page load, each waiting for the one before).
-- SECURITY INVOKER: the member's own read rules apply; only the member's own cards are followed, as before.

create or replace function public.ancestor_chain(p_id uuid)
returns table(id uuid, text_content text, subject text, cluster_id uuid, depth int)
language sql stable security invoker set search_path = public as $$
  with recursive up(id, text_content, subject, cluster_id, depth, seen) as (
    select i.id, i.text_content, i.subject, i.cluster_id, 0, array[i.id]
      from public.ideas i where i.id = p_id and i.user_id = auth.uid()
    union all
    select p.id, p.text_content, p.subject, p.cluster_id, u.depth + 1, u.seen || p.id
      from public.ideas p join up u on p.id = u.cluster_id
     where p.user_id = auth.uid() and not (p.id = any(u.seen)) and u.depth < 49
  )
  select id, text_content, subject, cluster_id, depth from up order by depth;
$$;

grant execute on function public.ancestor_chain(uuid) to authenticated;

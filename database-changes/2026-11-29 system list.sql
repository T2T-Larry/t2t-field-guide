-- THE SYSTEMS LIST ON THE BOARD IS THE SYSTEMS TAB IN SETTINGS (Nov 29 2026, Larry: "two lists: FEATURES and SYSTEMS that cover all SETTINGS",
-- "add all SYSTEMS headers that have potential for visibility or other options to SYSTEMS LIST and make it the contents of the SYSTEMS tab").
-- The same rules as feature_list() (2026-11-29 feature list.sql): the SUBJECT of each card directly under the SYSTEMS LIST header, in board order,
-- and nothing else about it. The header is MASTER > WEBSITE > SYSTEMS > SYSTEMS LIST.
create or replace function public.system_list() returns table(id uuid, name text, ord integer)
language sql stable security definer set search_path = public as $$
  select i.id, btrim(i.subject), (row_number() over (order by i.sort_order nulls last, i.created_at, i.id))::int
    from ideas i
   where i.cluster_id = '5f0f2cbd-1c71-4ae1-99ff-589e96af14eb'
     and public.is_active_member()
     and coalesce(i.content_type, '') <> 'task'
     and not coalesce(i.is_note, false)
     and btrim(coalesce(i.subject, '')) <> ''
     and lower(btrim(i.subject)) not in ('new', 'new additions', 'parking lot', 'purpose', 'trash', 'archived')
   order by 3
$$;
revoke all on function public.system_list() from public, anon;
grant execute on function public.system_list() to authenticated;

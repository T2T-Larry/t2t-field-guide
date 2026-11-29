-- THE FEATURES LIST ON THE BOARD IS THE FEATURES CHECKLIST (Nov 29 2026, Larry: "The currently 17 items in the FEATURES LIST plus the ALL should
-- automatically become the FEATURES checklist in SETTINGS", "List = SUBJECTS only").
-- Returns the SUBJECT of each card directly under the FEATURES LIST header, in board order, and nothing else about it. Tasks, notes, unnamed rows and
-- the boards' own reserved headers (Trash, Parking Lot ...) are not features. A card moved to Trash has left the header, so it leaves the list.
-- It runs with the owner's rights so every active member gets the same list, whether or not they can open the board it lives on.
create or replace function public.feature_list() returns table(id uuid, name text, ord integer)
language sql stable security definer set search_path = public as $$
  select i.id, btrim(i.subject), (row_number() over (order by i.sort_order nulls last, i.created_at, i.id))::int
    from ideas i
   where i.cluster_id = 'c08999c2-9cc0-410e-824f-db1db877638e'   -- MASTER > WEBSITE > FEATURES > FEATURES LIST
     and public.is_active_member()
     and coalesce(i.content_type, '') <> 'task'
     and not coalesce(i.is_note, false)
     and btrim(coalesce(i.subject, '')) <> ''
     and lower(btrim(i.subject)) not in ('new', 'new additions', 'parking lot', 'purpose', 'trash', 'archived')
   order by 3
$$;
revoke all on function public.feature_list() from public, anon;
grant execute on function public.feature_list() to authenticated;

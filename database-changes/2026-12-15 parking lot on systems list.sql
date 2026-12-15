-- PARKING LOT ON THE SYSTEMS LIST (Dec 15 2026, Larry: "Parking Lot is on the SYSTEMS list").
-- The PARKING LOT card is already under MASTER > WEBSITE > SYSTEMS > SYSTEMS LIST, but board_list() hid every card named Parking Lot
-- (that name is the empty column header each board has). Now a Parking Lot card that carries its own description is a real card and shows;
-- the empty column headers stay hidden. To undo: run 2026-12-05 settings lists follow board order.sql again.
create or replace function public.board_list(header uuid) returns table(id uuid, name text, ord integer)
language sql stable security definer set search_path = public as $$
  with recursive up as (
    select i.id, i.cluster_id, i.user_id as owner, ',' || coalesce(i.features, '') || ',' as words, 0 as depth from ideas i where i.id = header
    union all
    select p.id, p.cluster_id, up.owner, ',' || coalesce(p.features, '') || ',', up.depth + 1 from ideas p join up on p.id = up.cluster_id
     where up.depth < 60
  ), choice as (
    select (u.words not like '%,off-order,%' and coalesce(c.headers_on, false)) as az
      from up u left join card_order_prefs c on c.card_id::text = u.id::text and c.user_id = u.owner
     where u.words like '%,off-order,%'
        or c.headers_on is false
        or (c.headers_on and u.words like '%,on-order,%')
     order by u.depth limit 1
  ), cards as (
    select i.id, btrim(i.subject) as name, i.sort_order, i.created_at,
           regexp_replace(regexp_replace(lower(btrim(i.subject)), '^[^a-z0-9]+', ''), '^(the|a|an)\s+', '') as az_key
      from ideas i
     where i.cluster_id = header
       and public.is_active_member()
       and coalesce(i.content_type, '') <> 'task'
       and not coalesce(i.is_note, false)
       and btrim(coalesce(i.subject, '')) <> ''
       and lower(btrim(i.subject)) not in ('new', 'new additions', 'purpose', 'trash', 'archived')
       and (lower(btrim(i.subject)) <> 'parking lot' or btrim(coalesce(i.text_content, i.idea_text, '')) <> '')
  )
  select cards.id, cards.name,
         (row_number() over (order by
            case when coalesce((select az from choice), false) then cards.az_key end collate "C",
            cards.sort_order nulls last, cards.created_at, cards.id))::int
    from cards
   order by 3
$$;
revoke all on function public.board_list(uuid) from public, anon, authenticated;

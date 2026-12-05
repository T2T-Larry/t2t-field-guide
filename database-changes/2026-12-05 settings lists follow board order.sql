-- SETTINGS LISTS SHOW THE BOARD'S ORDER, A-Z INCLUDED (Dec 5 2026, Larry: "FEATURES LIST in SETTINGS should make the contents and order of headers
-- in FEATURES LIST VISION"). The board was showing its headers A-Z (an ORDER style, which never rewrites sort_order) while Settings followed the
-- saved order, so a renamed card (Lock, now Read Only) sat in two different places.
-- Now feature_list() and system_list() both ask one question: does the board's owner see this header's cards A-Z? The rule is the one in
-- controls/card-order.js: the card's own choice, else the nearest one above it, else off; a card with Order switched off stops the search.
-- Every member gets the same list. To undo: run 2026-11-29 feature list.sql and system list.sql again.
create or replace function public.board_list(header uuid) returns table(id uuid, name text, ord integer)
language sql stable security definer set search_path = public as $$
  with recursive up as (
    select i.id, i.cluster_id, i.user_id as owner, ',' || coalesce(i.features, '') || ',' as words, 0 as depth from ideas i where i.id = header
    union all
    select p.id, p.cluster_id, up.owner, ',' || coalesce(p.features, '') || ',', up.depth + 1 from ideas p join up on p.id = up.cluster_id
     where up.depth < 60
  ), choice as (
    -- the first card going up that settles it: Order switched off there, or the owner made a choice that counts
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
       and lower(btrim(i.subject)) not in ('new', 'new additions', 'parking lot', 'purpose', 'trash', 'archived')
  )
  select cards.id, cards.name,
         (row_number() over (order by
            case when coalesce((select az from choice), false) then cards.az_key end collate "C",
            cards.sort_order nulls last, cards.created_at, cards.id))::int
    from cards
   order by 3
$$;
revoke all on function public.board_list(uuid) from public, anon, authenticated;

create or replace function public.feature_list() returns table(id uuid, name text, ord integer)
language sql stable security definer set search_path = public as $$
  select * from public.board_list('c08999c2-9cc0-410e-824f-db1db877638e')   -- MASTER > WEBSITE > FEATURES > FEATURES LIST
$$;

create or replace function public.system_list() returns table(id uuid, name text, ord integer)
language sql stable security definer set search_path = public as $$
  select * from public.board_list('5f0f2cbd-1c71-4ae1-99ff-589e96af14eb')   -- MASTER > WEBSITE > SYSTEMS > SYSTEMS LIST
$$;

-- A-Z IS ITS OWN FEATURE (Dec 8 2026): the Settings lists follow a board shown A-Z by A-Z's own words (on-/off-/idle-az), the same rule as
-- controls/card-order.js. A card saved while A-Z lived inside Order (on-order, no A-Z word) still counts.
-- To undo: run 2026-12-05 settings lists follow board order.sql again.
create or replace function public.board_list(header uuid) returns table(id uuid, name text, ord integer)
language sql stable security definer set search_path = public as $$
  with recursive up as (
    select i.id, i.cluster_id, i.user_id as owner, ',' || coalesce(i.features, '') || ',' as words, 0 as depth from ideas i where i.id = header
    union all
    select p.id, p.cluster_id, up.owner, ',' || coalesce(p.features, '') || ',', up.depth + 1 from ideas p join up on p.id = up.cluster_id
     where up.depth < 60
  ), choice as (
    -- the first card going up that settles it: A-Z switched off there, or the owner made a choice that counts
    select (not u.az_off and coalesce(c.headers_on, false)) as az
      from (select up.*, (words like '%,off-az,%' or words like '%,idle-az,%' or (words not like '%,on-az,%' and words like '%,off-order,%')) as az_off from up) u
      left join card_order_prefs c on c.card_id::text = u.id::text and c.user_id = u.owner
     where u.az_off
        or c.headers_on is false
        or (c.headers_on and (u.words like '%,on-az,%' or u.words like '%,on-order,%'))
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

-- The owner's boards already shown A-Z get A-Z's own word, so Settings > Features shows them checked.
with recursive me as (select user_id from ideas where id = 'e9b67c20-3aef-4fc3-94b6-a1349373b982'),
t as (
  select i.id from ideas i, me where i.user_id = me.user_id and i.id in (
    select c.card_id::text::uuid from card_order_prefs c where c.user_id = me.user_id and (c.headers_on or c.subbers_on))
  union
  select k.id from ideas k join t on k.cluster_id = t.id, me where k.user_id = me.user_id
)
update ideas set features = concat_ws(',', nullif(features, ''), 'on-az')
 where id in (select id from t) and ',' || coalesce(features, '') || ',' not like '%,on-az,%' and ',' || coalesce(features, '') || ',' not like '%,off-az,%';

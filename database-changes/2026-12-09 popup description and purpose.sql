-- FEATURE PANEL LINE = DESCRIPTION, THEN PURPOSE (Dec 9 2026, Larry: "If I want to change what this panel says, I should be able to change the DESCRIPTION and/or PURPOSE subbers").
-- The line is the cards under the DESCRIPTION header, then the cards under the PURPOSE header, each read top to bottom as one sentence.
-- To undo: run database-changes/2026-12-08 popup descriptions.sql again.
--
-- (earlier note) FEATURE AND FUNCTION DESCRIPTIONS (Dec 8 2026, Larry: "The cards under a header should make a clear statement when read from top to bottom").
-- popup_abouts() takes a feature's or system's line from the cards under its DESCRIPTION header, top to bottom; that header's CONTENTS where it has no
-- cards; the card's own CONTENTS where it has neither. The checklist hover, the ⓘ and the popup all read it. Settings is unchanged.

create or replace function public.popup_abouts()
returns table(id uuid, kind text, name text, line text, hub uuid, title text)
language sql
stable
security definer
set search_path = public
as $$
  with places(parent, kind) as (values
    ('c08999c2-9cc0-410e-824f-db1db877638e'::uuid, 'feature'),
    ('5f0f2cbd-1c71-4ae1-99ff-589e96af14eb'::uuid, 'system')
  ),
  listed as (
    select i.id, p.kind, btrim(i.subject) as name, i.home_id, i.text_content, l.user_id as owner
    from places p
    join ideas l on l.id = p.parent
    join ideas i on i.cluster_id = p.parent
    where i.user_id = l.user_id
      and coalesce(i.topic_owner_user_id, l.user_id) = l.user_id
      and coalesce(i.content_type, '') <> 'task'
      and not coalesce(i.is_note, false)
      and btrim(coalesce(i.subject, '')) <> ''
      and lower(btrim(i.subject)) not in ('new', 'new additions', 'parking lot', 'purpose', 'trash', 'archived')
    union all
    select s.id, 'settings', 'Settings', s.home_id, s.text_content, s.user_id
    from ideas s
    where s.id = 'f6558e61-5f36-4223-8dd0-b6ff4e2af1cf'
  ),
  -- PARKING LOT is itself a system, so it is let back in.
  every as (
    select * from listed
    union all
    select i.id, 'system', btrim(i.subject), i.home_id, i.text_content, i.user_id
    from ideas i
    where i.id = '2b380278-839f-472c-9c0b-8eeca0d1d5e5'
      and not exists (select 1 from listed x where x.id = i.id)
  )
  select l.id, l.kind, l.name,
         btrim(coalesce(
           case when l.kind in ('feature', 'system') then
             (select string_agg(upper(left(w.s, 1)) || substr(w.s, 2) || case when w.s ~ '[.!?]$' then '' else '.' end, ' '
                                order by (case when lower(btrim(d.subject)) ~ 'description$' then 0 else 1 end), d.sort_order, d.created_at)
              from ideas d
              cross join lateral (
                select coalesce(
                  (select string_agg(x.words, ' ' order by x.sort_order, x.created_at)
                   from (select coalesce(nullif(btrim(c.text_content), ''), nullif(btrim(c.idea_text), ''), nullif(btrim(c.subject), '')) as words,
                                c.sort_order, c.created_at
                         from ideas c
                         where c.cluster_id = d.id and c.user_id = l.owner
                           and coalesce(c.content_type, 'text') in ('text', 'header')
                           and not coalesce(c.is_note, false)) x
                   where x.words is not null),
                  nullif(btrim(d.text_content), ''),
                  nullif(nullif(btrim(d.idea_text), ''), btrim(d.subject))) as s
              ) w
              where d.cluster_id = coalesce(h.id, l.id)
                and d.user_id = l.owner
                and d.content_type = 'header'
                and lower(btrim(d.subject)) ~ '(description|purpose)$'
                and w.s is not null)
           end,
           case when h.id is null then l.text_content else h.text_content end, '')),
         coalesce(h.id, l.id),
         (select btrim(p.subject)
          from ideas p
          where p.cluster_id = coalesce(h.id, l.id)
            and p.user_id = l.owner
            and p.content_type = 'header'
            and lower(btrim(coalesce(nullif(btrim(p.text_content), ''), p.idea_text, ''))) = 'popup'
            and btrim(coalesce(p.subject, '')) <> ''
          order by p.sort_order, p.created_at
          limit 1)
  from every l
  left join ideas h on h.id = l.home_id and h.user_id = l.owner
  where public.is_active_member()
$$;

revoke all on function public.popup_abouts() from public, anon;
grant execute on function public.popup_abouts() to authenticated;

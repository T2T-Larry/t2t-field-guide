-- POPUP TITLES (Dec 1 2026, Larry: "make every popup's ID BAND read TYPE, TITLE, X, with the TITLE taken from the popup card's SUBJECT.")
-- popup_abouts() also hands back `title`: the SUBJECT of the popup card, which is the header directly under a feature's or system's card whose CONTENTS
-- is the word popup. Null where there is none; the website then uses `name`, the card's own SUBJECT. Only the list owner's own cards answer, as before.
-- To undo: run this drop line, then database-changes/2026-11-30 popup abouts.sql.

drop function if exists public.popup_abouts();

create function public.popup_abouts()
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
  )
  select l.id, l.kind, l.name,
         btrim(coalesce(case when h.id is null then l.text_content else h.text_content end, '')),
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
  from listed l
  left join ideas h on h.id = l.home_id and h.user_id = l.owner
  where public.is_active_member()
$$;

revoke all on function public.popup_abouts() from public, anon;
grant execute on function public.popup_abouts() to authenticated;

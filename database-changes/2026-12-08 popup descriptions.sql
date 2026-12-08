-- FEATURE DESCRIPTIONS (Dec 8 2026, Larry: "Hover over a FEATURE should display the DESCRIPTION"). popup_abouts() now takes a feature's line from the
-- CONTENTS of its DESCRIPTION header, so the checklist hover, the ⓘ and the popup read words written once. Where that is empty, the feature card's own
-- CONTENTS answers as before. Systems and Settings are unchanged. To undo: run database-changes/2026-12-01 popup titles.sql again.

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
  )
  select l.id, l.kind, l.name,
         btrim(coalesce(
           case when l.kind = 'feature' then
             (select coalesce(nullif(btrim(d.text_content), ''), btrim(d.idea_text))
              from ideas d
              where d.cluster_id = coalesce(h.id, l.id)
                and d.user_id = l.owner
                and d.content_type = 'header'
                and lower(btrim(d.subject)) ~ 'description$'
                and coalesce(nullif(btrim(d.text_content), ''), btrim(d.idea_text), '') not in ('', btrim(d.subject))
              order by d.sort_order, d.created_at
              limit 1)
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
  from listed l
  left join ideas h on h.id = l.home_id and h.user_id = l.owner
  where public.is_active_member()
$$;

revoke all on function public.popup_abouts() from public, anon;
grant execute on function public.popup_abouts() to authenticated;

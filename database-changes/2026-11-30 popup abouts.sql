-- POPUP ABOUTS (Nov 30 2026, Larry: "Every popup needs an eyebrow(?) elevator description before the panel options.")
-- Hands every active member ONE line for each popup: the CONTENTS of each card under FEATURES LIST and SYSTEMS LIST, and of the SETTINGS card.
-- A card that is a link answers with its home's line. `hub` is the card whose headers the popup lists; those are read under the member's own permissions.
-- Only the list owner's own cards answer, so a card someone else places there (or points a link at) is passed over.
-- Used by controls/popup-about.js. To undo: drop function public.popup_abouts();

create or replace function public.popup_abouts()
returns table(id uuid, kind text, name text, line text, hub uuid)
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
         coalesce(h.id, l.id)
  from listed l
  left join ideas h on h.id = l.home_id and h.user_id = l.owner
  where public.is_active_member()
$$;

revoke all on function public.popup_abouts() from public, anon;
grant execute on function public.popup_abouts() to authenticated;

-- THE WORDING BEFORE THIS CHANGE (CONTENTS of the cards whose lines were trimmed). The other lines were blank. To put one back, paste it into the
-- card's CONTENTS on the board.
--   Link ............ Jump from a card to another topic or web page with a colored arrow, and come back.
--   POPUP ........... The shared panel that opens over the display area and closes with an X or a click outside.
--   Tags ............ Label words or a whole card with a date, person, place or source, so they can be searched and filtered.
--   Text ............ Choose how the words on a card look, and how large text reads on the screen.
--   Tips & Trivia ... 🌸 Short tips and bits of trivia that open from the flower when you want them.

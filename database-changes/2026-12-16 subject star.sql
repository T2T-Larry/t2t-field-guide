-- SUBJECT STAR, Dec 16 2026 (Larry): a star after the SUBJECT eyebrow on a task card. One click makes the SUBJECT a header and the card's TOPIC;
-- a second click undoes it. One function does both, so each click is all or nothing. Runs as the signed-in member (their own permissions apply).
--   p_action 'look' | 'on' | 'off'.  On 'off', a header that holds things answers 'ask' until p_fate is given: 'leave' | 'park' | 'trash'.
--   p_dest = the Parking Lot header (park).  p_trash = the Trash header.
-- One home: 'look' also finds a header of the same name anywhere in the tree ('elsewhere', 'where'). Only a header the star itself made
-- (ideas.star_made) can be removed by it; task_fields.star_from remembers where the card was, so undo can put it back.
alter table public.ideas add column if not exists star_made boolean;
alter table public.task_fields add column if not exists star_from uuid;
-- The one home for a name, anywhere in the member's own tree. It starts from the few headers with that name and climbs up from each
-- (walking the whole tree downward took over five seconds). Definer rights for speed, so it is held to the caller's own headers.
create or replace function public.subject_star_home(p_name text, p_topic uuid)
returns table(header uuid, path text) language sql stable security definer set search_path to 'public' as $h$
  with recursive up as (
    select id, cluster_id, 0 as d from ideas where id = p_topic and user_id = auth.uid()
    union all
    select i.id, i.cluster_id, u.d + 1 from ideas i join up u on i.id = u.cluster_id where u.cluster_id <> u.id and u.d < 40),
  root as (select id from up order by d desc limit 1),
  cand as (
    select id, cluster_id from ideas
     where user_id = auth.uid() and content_type = 'header' and home_id is null and not coalesce(subject_italic,false) and id <> p_topic
       and lower(btrim(coalesce(nullif(btrim(subject),''), text_content, ''))) = lower(btrim(p_name))
       and not coalesce(storyboard_kind in ('PLAN','SHARE','SEA') and source_project_id = cluster_id, false)),
  climb as (
    select c.id as cand, c.cluster_id as at, 1 as d, array[]::text[] as path, false as plan, false as lib, false as x, false as hidden, false as top
      from cand c
    union all
    select k.cand, i.cluster_id, k.d + 1,
           case when i.cluster_id is null or i.cluster_id = i.id then k.path
                else (case when coalesce(i.storyboard_kind = 'PLAN' and i.source_project_id = i.cluster_id, false) then 'PLAN' else n.label end) || k.path end,
           k.plan or coalesce(i.storyboard_kind = 'PLAN' and i.source_project_id = i.cluster_id, false),
           k.lib or lower(n.label) = 'library', k.x or lower(n.label) like 'x %',
           k.hidden or coalesce(i.storyboard_kind in ('SHARE','SEA') and i.source_project_id = i.cluster_id, false)
             or lower(n.label) in ('new','new additions','parking lot','collaborator','stakeholder','purpose','trash','archive','archives','archived'),
           i.id = (select id from root)
      from climb k join ideas i on i.id = k.at
      cross join lateral (select btrim(coalesce(nullif(btrim(i.subject),''), i.text_content, '')) as label) n
     where not k.top and k.d < 40)
  select k.cand, array_to_string(k.path, ' > ') from climb k
   where k.top and not k.hidden
   order by k.lib, k.x, k.plan, k.d, (select count(*) from ideas z where z.cluster_id = k.cand) desc
   limit 1
$h$;
revoke all on function public.subject_star_home(text,uuid) from public, anon;
grant execute on function public.subject_star_home(text,uuid) to authenticated;
create or replace function public.subject_star(p_card uuid, p_name text, p_action text default 'look',
  p_fate text default null, p_dest uuid default null, p_trash uuid default null)
returns jsonb language plpgsql set search_path to 'public' as $fn$
declare
  v_name text := btrim(coalesce(p_name,'')); v_topic uuid; v_uid uuid;
  t record; v_parent uuid; v_hdr uuid; v_state text := 'none'; v_kids uuid[]; v_can_leave boolean := false; r record;
  v_where text; v_elsewhere boolean := false; v_from uuid; v_made boolean := false;
begin
  select coalesce(tf.project_header_id, i.cluster_id), i.user_id into v_topic, v_uid
    from ideas i join task_fields tf on tf.idea_id = i.id where i.id = p_card;
  if v_uid is null or v_topic is null or v_name = '' then return jsonb_build_object('state','off-limits'); end if;
  select id, cluster_id, topic_scope_id, lower(btrim(coalesce(nullif(btrim(subject),''), text_content))) as nm into t from ideas where id = v_topic;

  if t.nm = lower(v_name) and t.cluster_id is not null and t.cluster_id <> t.id then
    v_state := 'own'; v_hdr := t.id; v_parent := t.cluster_id;
  else
    select i.id into v_hdr from ideas i
     where i.cluster_id = v_topic and i.id <> v_topic and i.content_type = 'header'
       and lower(btrim(coalesce(nullif(btrim(i.subject),''), i.text_content))) = lower(v_name)
     limit 1;
    if v_hdr is not null then v_state := 'exists'; v_parent := v_topic; end if;
  end if;

  -- One home: not under this TOPIC, so look through the whole tree for a header with this name (never a link, a board container, Trash or an archive).
  if v_state = 'none' then
    select h.header, h.path into v_hdr, v_where from subject_star_home(v_name, v_topic) h;
    if v_hdr is not null then
      v_state := 'exists'; v_elsewhere := true;
      select cluster_id into v_parent from ideas where id = v_hdr;
    end if;
  end if;

  select star_from into v_from from task_fields where idea_id = p_card;
  if v_state = 'own' then select coalesce(star_made,false) into v_made from ideas where id = v_hdr; end if;

  if p_action = 'on' and v_state <> 'own' then
    if v_hdr is null then
      insert into ideas (user_id, content_type, subject, text_content, cluster_id, topic_scope_id, star_made)
      values (v_uid, 'header', v_name, '', v_topic, coalesce(t.topic_scope_id, t.id), true) returning id into v_hdr;
      v_made := true;
    end if;
    update ideas set subject = v_name where id = p_card and subject is distinct from v_name;
    perform move_card_to_topic(p_card, v_hdr);
    update task_fields set star_from = v_topic where idea_id = p_card;
    select coalesce(star_made,false) into v_made from ideas where id = v_hdr;
    return jsonb_build_object('state','own','header',v_hdr,'topic',v_hdr,'can_undo',true);
  end if;

  -- A header that was already there is never removed by the star: the card just goes back where it came from.
  if p_action = 'off' and v_state = 'own' and not v_made then
    if v_from is null then return jsonb_build_object('state','own','header',v_hdr,'can_undo',false); end if;
    perform move_card_to_topic(p_card, v_from);
    update task_fields set star_from = null where idea_id = p_card;
    return jsonb_build_object('state','none','header',v_hdr,'topic',v_from);
  end if;

  if p_action = 'off' and v_state = 'own' then
    -- what the header holds besides this card (an empty Parking Lot does not count)
    select coalesce(array_agg(i.id), '{}') into v_kids from ideas i left join task_fields tf on tf.idea_id = i.id
     where i.cluster_id = v_hdr and i.id not in (v_hdr, p_card) and tf.trashed_at is null
       and not (i.content_type = 'header' and lower(btrim(coalesce(nullif(i.subject,''), i.text_content))) = 'parking lot'
                and not exists (select 1 from ideas g where g.cluster_id = i.id));
    select (cluster_id is not null and cluster_id <> id) into v_can_leave from ideas where id = v_parent;
    if cardinality(v_kids) > 0 and (p_fate is null or p_fate not in ('leave','park','trash')) then
      return jsonb_build_object('state','ask','header',v_hdr,'parent',v_parent,'items',cardinality(v_kids),'can_leave',v_can_leave);
    end if;
    if p_trash is null then raise exception 'Trash is not ready yet'; end if;
    if p_fate = 'park' and p_dest is null then raise exception 'Parking Lot is not ready yet'; end if;
    for r in select i.id, (tf.idea_id is not null) as is_task from ideas i left join task_fields tf on tf.idea_id = i.id
              where i.cluster_id = v_hdr and i.id not in (v_hdr, p_card) and (i.id = any(v_kids) or tf.idea_id is not null) loop
      if r.is_task then
        perform move_card_to_topic(r.id, case when p_fate = 'park' and r.id = any(v_kids) then p_dest else v_parent end);
        if p_fate = 'trash' and r.id = any(v_kids) then update task_fields set trashed_at = now() where idea_id = r.id; end if;
      else
        update ideas set cluster_id = case p_fate when 'park' then p_dest when 'trash' then p_trash else v_parent end where id = r.id;
      end if;
    end loop;
    perform move_card_to_topic(p_card, v_parent);
    update ideas set cluster_id = p_trash where id = v_hdr;
    if not found then raise exception 'The header was not removed (no permission)'; end if;
    return jsonb_build_object('state','none','header',v_hdr,'topic',v_parent);
  end if;

  return jsonb_build_object('state',v_state,'header',v_hdr,'parent',v_parent,'elsewhere',v_elsewhere,'where',v_where,
    'can_undo', v_state <> 'own' or v_made or v_from is not null);
end $fn$;
revoke all on function public.subject_star(uuid,text,text,text,uuid,uuid) from public, anon;
grant execute on function public.subject_star(uuid,text,text,text,uuid,uuid) to authenticated;

-- SUBJECT STAR, Dec 16 2026 (Larry): a star after the SUBJECT eyebrow on a task card. One click makes the SUBJECT a header and the card's TOPIC;
-- a second click undoes it. One function does both, so each click is all or nothing. Runs as the signed-in member (their own permissions apply).
--   p_action 'look' | 'on' | 'off'.  On 'off', a header that holds things answers 'ask' until p_fate is given: 'leave' | 'park' | 'trash'.
--   p_dest = the Parking Lot header (park).  p_trash = the Trash header.
create or replace function public.subject_star(p_card uuid, p_name text, p_action text default 'look',
  p_fate text default null, p_dest uuid default null, p_trash uuid default null)
returns jsonb language plpgsql set search_path to 'public' as $fn$
declare
  v_name text := btrim(coalesce(p_name,'')); v_topic uuid; v_uid uuid;
  t record; v_parent uuid; v_hdr uuid; v_state text := 'none'; v_kids uuid[]; v_can_leave boolean := false; r record;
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

  if p_action = 'on' and v_state <> 'own' then
    if v_hdr is null then
      insert into ideas (user_id, content_type, subject, text_content, cluster_id, topic_scope_id)
      values (v_uid, 'header', v_name, '', v_topic, coalesce(t.topic_scope_id, t.id)) returning id into v_hdr;
    end if;
    update ideas set subject = v_name where id = p_card and subject is distinct from v_name;
    perform move_card_to_topic(p_card, v_hdr);
    return jsonb_build_object('state','own','header',v_hdr,'topic',v_hdr);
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

  return jsonb_build_object('state',v_state,'header',v_hdr,'parent',v_parent);
end $fn$;
revoke all on function public.subject_star(uuid,text,text,text,uuid,uuid) from public, anon;
grant execute on function public.subject_star(uuid,text,text,text,uuid,uuid) to authenticated;

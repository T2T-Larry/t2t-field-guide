-- Undo for "2026-12-01 permissions.sql": puts back the exact earlier actions and rules.
-- (The new team_member column is left in place; nothing reads it after this.)
drop trigger if exists members_protect on public.members;
drop trigger if exists mark_team_member on public.board_members;
drop trigger if exists mark_team_member on public.storyboard_members;
drop trigger if exists mark_team_member on public.card_roles;
drop policy if exists "members - select self or team" on public.members;
create policy "members - select all signed-in" on public.members for select to authenticated using (true);
drop policy if exists cast_people_select on public.cast_people;
create policy cast_people_select on public.cast_people for select to authenticated using (true);
drop policy if exists cast_people_update on public.cast_people;
create policy cast_people_update on public.cast_people for update to authenticated using (true) with check (true);
create policy "service role full access" on public.journal_entries for all to public using (true) with check (true);
create policy "service role full access" on public.nav_status for all to public using (true) with check (true);
drop policy if exists card_links_read on public.card_links;
drop policy if exists card_links_add on public.card_links;
drop policy if exists card_links_change on public.card_links;
drop policy if exists card_links_remove on public.card_links;
create policy card_links_all on public.card_links for all to authenticated using (true) with check (true);
grant execute on function public._hangup_header_for(uuid), public.hangup_missed_due() to authenticated;
alter function public.ideas_cleanup_links_of_deleted_home() reset search_path;
alter function public.ideas_color_follows_kind() reset search_path;

CREATE OR REPLACE FUNCTION public.ensure_vision_header(p_idea uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_topic uuid; v_name text; v_uid uuid; v_root uuid; v_hdr uuid; v_kids int;
begin
  if not (public.lock_can_edit(p_idea) or exists (
      select 1 from task_fields s where s.idea_id = p_idea and s.shared_to_board_id is not null
        and (public.can_edit_board(s.shared_to_board_id)
             or exists (select 1 from briefing_boards b where b.id = s.shared_to_board_id and b.user_id = auth.uid())))) then
    return 'skipped';
  end if;

  select coalesce(tf.project_header_id, i.cluster_id),
         coalesce(nullif(btrim(i.subject),''), nullif(btrim(i.text_content),'')),
         i.user_id, i.project_id
    into v_topic, v_name, v_uid, v_root
    from ideas i left join task_fields tf on tf.idea_id = i.id
   where i.id = p_idea;
  if v_name is null or v_topic is null then return 'skipped'; end if;

  with recursive t as (
    select id, 1 d from ideas where cluster_id = v_topic and content_type = 'header'
    union all
    select i.id, t.d + 1 from ideas i join t on i.cluster_id = t.id where i.content_type = 'header' and t.d < 3)
  select i.id into v_hdr
    from ideas i join t on t.id = i.id
   where lower(coalesce(nullif(btrim(i.subject),''), btrim(i.text_content))) = lower(v_name)
      or lower(btrim(i.text_content)) = lower(v_name)
   order by (select count(*) from ideas c where c.cluster_id = i.id) desc
   limit 1;

  if v_hdr is null then
    insert into ideas (user_id, content_type, text_content, cluster_id, project_id, topic_scope_id)
    values (v_uid, 'header', v_name, v_topic, v_root, v_root);
    update task_fields set needs_vision = true where idea_id = p_idea;
    return 'added';
  end if;

  select count(*) into v_kids from ideas c
   where c.cluster_id = v_hdr
     and not (c.content_type = 'header'
              and lower(btrim(coalesce(nullif(c.subject,''), c.text_content))) = 'parking lot'
              and not exists (select 1 from ideas g where g.cluster_id = c.id));
  if v_kids = 0 then
    update task_fields set needs_vision = true where idea_id = p_idea;
    return 'needs';
  end if;
  return 'developed';
end $function$;;

CREATE OR REPLACE FUNCTION public.find_member_boards_by_email(p_email text)
 RETURNS TABLE(board_id uuid, board_name text, board_type text, member_name text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select bb.id, bb.name, bb.board_type, m.name
  from public.members m
  join public.briefing_boards bb on bb.user_id = m.user_id
  where m.email = p_email and m.membership_status = 'active' and m.user_id is not null
    and (public.is_team_member() or m.user_id = auth.uid())
  order by bb.name;
$function$;;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.members (email, name, initials, password_hash, user_id)
  VALUES (
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'name', ''),
    COALESCE(NEW.raw_user_meta_data->>'initials', ''),
    'managed_by_supabase_auth',
    NEW.id
  )
  ON CONFLICT (email) DO UPDATE
    SET user_id = NEW.id
    WHERE members.user_id IS NULL
       OR NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = members.user_id);
  RETURN NEW;
END;
$function$;;

CREATE OR REPLACE FUNCTION public.link_cast_person_on_join()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare cp record;
begin
  if new.user_id is null or new.email is null then return new; end if;
  -- only hand over a Cast person's cards when this is really that login's own email
  if not exists (select 1 from auth.users u where u.id = new.user_id and lower(u.email) = lower(new.email)) then return new; end if;
  for cp in select id from public.cast_people
    where linked_user_id is null and email is not null and lower(email) = lower(new.email)
  loop
    -- a login may already hold a role on the same card: drop the duplicate
    delete from public.card_roles a using public.card_roles b
      where a.user_id = cp.id and b.user_id = new.user_id
        and a.card_type = b.card_type and a.card_id = b.card_id;
    update public.card_roles set user_id = new.user_id where user_id = cp.id;
    update public.cast_people set linked_user_id = new.user_id where id = cp.id;
  end loop;
  return new;
end $function$;;

CREATE OR REPLACE FUNCTION public.list_board_members(p_board_id uuid)
 RETURNS TABLE(user_id uuid, name text, email text, initials text, phone text, role text, can_facilitate boolean, is_facilitator boolean, notes text, added_at timestamp with time zone, access_level text, added_by uuid, sponsor_name text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select bm.user_id, m.name, case when public.can_see_contact(m.user_id) then m.email end, m.initials, case when public.can_see_contact(m.user_id) then m.phone end, bm.role, bm.can_facilitate, bm.is_facilitator, bm.notes, bm.created_at, bm.access_level, bm.added_by, sp.name as sponsor_name
  from public.board_members bm
  join public.members m on m.user_id = bm.user_id
  left join public.members sp on sp.user_id = bm.added_by
  where bm.board_id = p_board_id
    and (
      exists(select 1 from public.briefing_boards b where b.id = p_board_id and b.user_id = auth.uid())
      or exists(select 1 from public.board_members bm2 where bm2.board_id = p_board_id and bm2.user_id = auth.uid())
    )
  order by bm.created_at asc;
$function$;;

CREATE OR REPLACE FUNCTION public.list_members_for_picker()
 RETURNS TABLE(email text, name text, initials text, user_id uuid, phone text, is_member boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select * from (
    select m.email, m.name, m.initials, m.user_id, m.phone, true as is_member from public.members m
    where m.membership_status = 'active' and m.user_id is not null
      and (public.is_team_member() or m.user_id = auth.uid())
    union all
    select p.email, p.name,
      upper(case when position(' ' in trim(p.name))>0
        then left(trim(p.name),1)||left(regexp_replace(trim(p.name),'^.*\s',''),1)
        else left(trim(p.name),2) end) as initials,
      p.id, p.phone, false from public.cast_people p
    where p.linked_user_id is null
      and (public.is_team_member() or p.created_by = auth.uid())
  ) x order by x.name;
$function$;;

CREATE OR REPLACE FUNCTION public.list_pending_invitations(p_target_type text, p_target_id uuid)
 RETURNS TABLE(id uuid, invitee_user_id uuid, invitee_name text, invitee_email text, access_level text, created_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select v.id, v.invitee_user_id, m.name, case when public.can_see_contact(v.invitee_user_id) then m.email end, v.access_level, v.created_at
  from public.membership_invitations v
  left join public.members m on m.user_id = v.invitee_user_id
  where v.target_type = p_target_type and v.target_id = p_target_id and v.status = 'pending'
    and v.invited_by = auth.uid()
  order by v.created_at desc;
$function$;;

CREATE OR REPLACE FUNCTION public.list_storyboard_members(p_project_id uuid)
 RETURNS TABLE(user_id uuid, name text, email text, initials text, phone text, role text, can_facilitate boolean, is_facilitator boolean, notes text, added_at timestamp with time zone, access_level text, added_by uuid, sponsor_name text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_board_id uuid;
begin
  select briefing_board_id into v_board_id from public.ideas where id = p_project_id;

  if v_board_id is not null then
    return query
      select bm.user_id, m.name, case when public.can_see_contact(m.user_id) then m.email end, m.initials, case when public.can_see_contact(m.user_id) then m.phone end, bm.role, bm.can_facilitate, bm.is_facilitator, bm.notes, bm.created_at, bm.access_level, bm.added_by, sp.name as sponsor_name
      from public.board_members bm
      join public.members m on m.user_id = bm.user_id
      left join public.members sp on sp.user_id = bm.added_by
      where bm.board_id = v_board_id
        and (
          exists(select 1 from public.briefing_boards b where b.id = v_board_id and b.user_id = auth.uid())
          or exists(select 1 from public.board_members bm2 where bm2.board_id = v_board_id and bm2.user_id = auth.uid())
        )
      order by bm.created_at asc;
    return;
  end if;

  return query
    select sm.user_id, m.name, case when public.can_see_contact(m.user_id) then m.email end, m.initials, case when public.can_see_contact(m.user_id) then m.phone end, sm.role, sm.can_facilitate, sm.is_facilitator, sm.notes, sm.created_at, sm.access_level, sm.added_by, sp.name as sponsor_name
    from public.storyboard_members sm
    join public.members m on m.user_id = sm.user_id
    left join public.members sp on sp.user_id = sm.added_by
    where sm.project_id = p_project_id
      and (
        exists(select 1 from public.ideas p where p.id = p_project_id and p.user_id = auth.uid())
        or exists(select 1 from public.storyboard_members sm2 where sm2.project_id = p_project_id and sm2.user_id = auth.uid())
      )
    order by sm.created_at asc;
end;
$function$;;

CREATE OR REPLACE FUNCTION public.people_by_ids(p_ids uuid[])
 RETURNS TABLE(user_id uuid, name text, initials text, email text, phone text, is_member boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select m.user_id, m.name, m.initials,
    case when public.can_see_contact(m.user_id) then m.email end,
    case when public.can_see_contact(m.user_id) then m.phone end,
    true from public.members m where m.user_id = any(p_ids)
  union all
  select p.id, p.name,
    upper(case when position(' ' in trim(p.name))>0
      then left(trim(p.name),1)||left(regexp_replace(trim(p.name),'^.*\s',''),1)
      else left(trim(p.name),2) end),
    case when public.can_see_contact(p.id) then p.email end,
    case when public.can_see_contact(p.id) then p.phone end,
    false from public.cast_people p where p.id = any(p_ids);
$function$;;

CREATE OR REPLACE FUNCTION public.primary_load()
 RETURNS TABLE(user_id uuid, n integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select cr.user_id, count(distinct cr.card_id)::int
  from card_roles cr join ideas i on i.id = cr.card_id
  where cr.card_type = 'idea' and cr.role = 'primary' and i.content_type = 'header'
    and cr.user_id is not null
    and (public.is_team_member() or cr.user_id = auth.uid())
    and coalesce(i.text_content,'') not in ('Trash','Archived')
  group by cr.user_id;
$function$;;

CREATE OR REPLACE FUNCTION public.project_cast_roster(p_root_id uuid)
 RETURNS TABLE(user_id uuid, name text, email text, phone text, roles text[])
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not exists(
    select 1 from ideas i2 where i2.id = p_root_id
      and (i2.user_id = auth.uid() or i2.topic_owner_user_id = auth.uid())
  ) and not public.is_storyboard_member(p_root_id) then
    raise exception 'Not authorized to view this project''s Cast Roster';
  end if;

  return query
  with recursive descendants as (
    select i.id, 0 as depth from ideas i where i.id = p_root_id
    union all
    select i.id, d.depth+1 from ideas i
      join descendants d on i.cluster_id = d.id
      where d.depth < 40
  ),
  relevant_briefing_cards as (
    select bc.id from briefing_cards bc
    join briefing_boards bb on bb.id = bc.board_id
    where bb.storyboard_project_id in (select id from descendants)
       or bc.project_header_id in (select id from descendants)
       or bc.source_header_id in (select id from descendants)
  ),
  people as (
    select m.user_id as pid, m.name as pname, m.email as pemail, m.phone as pphone from members m
    union all
    select p.id, p.name, p.email, p.phone from cast_people p
  )
  select pp.pid, pp.pname,
    case when public.can_see_contact(pp.pid) then pp.pemail end,
    case when public.can_see_contact(pp.pid) then pp.pphone end,
    array_agg(distinct cr.role order by cr.role) as roles
  from card_roles cr
  join people pp on pp.pid = cr.user_id
  where (cr.card_type = 'idea' and cr.card_id in (select id from descendants))
     or (cr.card_type = 'briefing_card' and cr.card_id in (select id from relevant_briefing_cards))
  group by pp.pid, pp.pname, pp.pemail, pp.pphone
  order by pp.pname;
end;
$function$;;

CREATE OR REPLACE FUNCTION public.update_member_contact(p_user_id uuid, p_phone text, p_email text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null then
    raise exception 'Must be signed in.';
  end if;
  if p_user_id is distinct from auth.uid() and not public.is_team_member() then
    raise exception 'Only a team member can change another person''s contact details.';
  end if;
  if p_email is not null then
    if btrim(p_email) = '' then
      raise exception 'Email can''t be blank.';
    end if;
    if exists(select 1 from public.members where email = p_email and user_id <> p_user_id) then
      raise exception 'Someone else already uses that email.';
    end if;
  end if;
  update public.members
    set phone = coalesce(p_phone, phone),
        email = coalesce(p_email, email)
    where user_id = p_user_id;
end;
$function$;;

drop function if exists public.members_protect();
drop function if exists public.mark_team_member();
drop function if exists public.can_see_contact(uuid);
drop function if exists public.owner_seated_me(uuid);
drop function if exists public.can_edit_link_card(uuid);
drop function if exists public.is_team_member();

grant execute on function public.ideas_lock_guard(), public.task_fields_lock_guard() to public;

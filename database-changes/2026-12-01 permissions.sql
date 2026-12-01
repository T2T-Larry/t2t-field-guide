-- Dec 1 2026: tighter database permissions (Larry: "yes" to "Tighten database permissions").
-- Rule: people on the T2T team see and do what they did before. A brand-new sign-up sees only its own
-- details until a team member invites it to a board or topic (and it accepts), or adds it to a card.
-- Undo: "2026-12-01 permissions UNDO.sql".

alter table public.members add column if not exists team_member boolean not null default false;
comment on column public.members.team_member is 'True once this login is part of the T2T team. Only the admin or the seat triggers can set it.';
update public.members set team_member = true;

create or replace function public.is_team_member() returns boolean
 language sql stable security definer set search_path to 'public' as
$$ select exists (select 1 from public.members m where m.user_id = auth.uid() and m.team_member) $$;

-- A newcomer may still see the person who invited them, or whose board they sit on.
create or replace function public.owner_seated_me(p_user uuid) returns boolean
 language sql stable security definer set search_path to 'public' as
$$ select exists (select 1 from public.membership_invitations v
                   where v.invitee_user_id = auth.uid() and v.invited_by = p_user and v.status in ('pending','accepted'))
       or exists (select 1 from public.board_members bm join public.briefing_boards b on b.id = bm.board_id
                   where bm.user_id = auth.uid() and b.user_id = p_user) $$;

create or replace function public.can_see_contact(p_person uuid) returns boolean
 language sql stable security definer set search_path to 'public' as
$$ select auth.uid() is not null and (
     p_person = auth.uid() or public.is_team_member() or public.owner_seated_me(p_person)
     or exists (select 1 from public.cast_people c where c.id = p_person and c.created_by = auth.uid())) $$;

revoke all on function public.is_team_member(), public.owner_seated_me(uuid), public.can_see_contact(uuid) from public, anon;
grant execute on function public.is_team_member(), public.owner_seated_me(uuid), public.can_see_contact(uuid) to authenticated, service_role;

-- Nobody can make themselves team, no-login, or take another email by writing to the table directly.
create or replace function public.members_protect() returns trigger
 language plpgsql set search_path to 'public' as
$$
begin
  if current_user in ('authenticated','anon') and coalesce(auth.jwt() ->> 'email','') <> 'larry@thoughts2things.net' then
    if tg_op = 'INSERT' then
      if lower(new.email) is distinct from lower(auth.jwt() ->> 'email') then
        raise exception 'A member record must use your own sign-in email.' using errcode = '42501';
      end if;
      new.team_member := false; new.no_login := false; new.membership_status := 'active';
    elsif new.team_member is distinct from old.team_member or new.no_login is distinct from old.no_login
       or new.membership_status is distinct from old.membership_status or new.email is distinct from old.email then
      raise exception 'That member setting cannot be changed here.' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists members_protect on public.members;
create trigger members_protect before insert or update on public.members for each row execute function public.members_protect();

-- A person joins the team when a team member seats them, assigns them a card, or invited them.
create or replace function public.mark_team_member() returns trigger
 language plpgsql security definer set search_path to 'public' as
$$
declare v_target text := coalesce(to_jsonb(new) ->> 'board_id', to_jsonb(new) ->> 'project_id');
begin
  if public.is_team_member() or (v_target is not null and exists (
       select 1 from public.membership_invitations v join public.members m on m.user_id = v.invited_by and m.team_member
        where v.invitee_user_id = new.user_id and v.target_id::text = v_target and v.status = 'pending')) then
    update public.members set team_member = true where user_id = new.user_id and not team_member;
  end if;
  return null;
end $$;
revoke all on function public.mark_team_member() from public, anon, authenticated;
drop trigger if exists mark_team_member on public.board_members;
create trigger mark_team_member after insert on public.board_members for each row execute function public.mark_team_member();
drop trigger if exists mark_team_member on public.storyboard_members;
create trigger mark_team_member after insert on public.storyboard_members for each row execute function public.mark_team_member();
drop trigger if exists mark_team_member on public.card_roles;
create trigger mark_team_member after insert on public.card_roles for each row execute function public.mark_team_member();

-- Actions that now check who is asking. Each edit is applied to the existing action and
-- stops the whole file if the text it expects is not there.
create or replace function pg_temp.patch(fn text, old text, new text, times int default 1) returns void language plpgsql as $p$
declare d text; n int;
begin
  select replace(pg_get_functiondef(oid), chr(13), '') into strict d from pg_proc where pronamespace='public'::regnamespace and proname=fn;
  n := (length(d) - length(replace(d, old, ''))) / length(old);
  if n <> times then raise exception 'patch %: expected % found %', fn, times, n; end if;
  execute replace(d, old, new);
end $p$;

select pg_temp.patch('update_member_contact', 'if p_email is not null then',
 'if p_user_id is distinct from auth.uid() and not public.is_team_member() then raise exception ''Only a team member can change another person''''s contact details.''; end if;
  if p_email is not null then');
select pg_temp.patch('list_members_for_picker', 'and m.user_id is not null', 'and m.user_id is not null and (public.is_team_member() or m.user_id = auth.uid())');
select pg_temp.patch('list_members_for_picker', 'where p.linked_user_id is null', 'where p.linked_user_id is null and (public.is_team_member() or p.created_by = auth.uid())');
select pg_temp.patch('people_by_ids', 'm.email, m.phone, true', 'case when public.can_see_contact(m.user_id) then m.email end, case when public.can_see_contact(m.user_id) then m.phone end, true');
select pg_temp.patch('people_by_ids', 'p.email, p.phone, false', 'case when public.can_see_contact(p.id) then p.email end, case when public.can_see_contact(p.id) then p.phone end, false');
select pg_temp.patch(f, 'm.name, m.email, m.initials, m.phone,', 'm.name, case when public.can_see_contact(m.user_id) then m.email end, m.initials, case when public.can_see_contact(m.user_id) then m.phone end,', n)
  from (values ('list_board_members',1), ('list_storyboard_members',2)) v(f,n);
select pg_temp.patch('list_pending_invitations', 'm.name, m.email,', 'm.name, case when public.can_see_contact(v.invitee_user_id) then m.email end,');
select pg_temp.patch('project_cast_roster', 'select pp.pid, pp.pname, pp.pemail, pp.pphone,', 'select pp.pid, pp.pname, case when public.can_see_contact(pp.pid) then pp.pemail end, case when public.can_see_contact(pp.pid) then pp.pphone end,');
select pg_temp.patch('find_member_boards_by_email', 'and m.user_id is not null', 'and m.user_id is not null and (public.is_team_member() or m.user_id = auth.uid())');
select pg_temp.patch('primary_load', 'and cr.user_id is not null', 'and cr.user_id is not null and (public.is_team_member() or cr.user_id = auth.uid())');
-- Adding a VISION header: only someone who may edit that card.
select pg_temp.patch('ensure_vision_header', 'begin
  select coalesce(tf.project_header_id', 'begin
  if not (public.lock_can_edit(p_idea) or exists (select 1 from task_fields s where s.idea_id = p_idea and s.shared_to_board_id is not null
      and (public.can_edit_board(s.shared_to_board_id) or exists (select 1 from briefing_boards b where b.id = s.shared_to_board_id and b.user_id = auth.uid())))) then
    return ''skipped'';
  end if;
  select coalesce(tf.project_header_id');
-- A new sign-up can no longer take over an existing person's record or Cast cards.
select pg_temp.patch('handle_new_user', 'SET user_id = NEW.id;', 'SET user_id = NEW.id
    WHERE members.user_id IS NULL OR NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = members.user_id);');
select pg_temp.patch('link_cast_person_on_join', 'if new.user_id is null or new.email is null then return new; end if;',
 'if new.user_id is null or new.email is null then return new; end if;
  if not exists (select 1 from auth.users u where u.id = new.user_id and lower(u.email) = lower(new.email)) then return new; end if;');

-- Background-only actions: no sign-in may call these directly.
revoke execute on function public._hangup_header_for(uuid), public.hangup_missed_due() from public, anon, authenticated;

-- Who can read and change the tables themselves.
drop policy if exists "members - select all signed-in" on public.members;
create policy "members - select self or team" on public.members for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_team_member()) or public.owner_seated_me(user_id));

drop policy if exists cast_people_select on public.cast_people;
create policy cast_people_select on public.cast_people for select to authenticated
  using (created_by = (select auth.uid()) or (select public.is_team_member()));
drop policy if exists cast_people_update on public.cast_people;
create policy cast_people_update on public.cast_people for update to authenticated
  using (created_by = (select auth.uid()) or (select public.is_team_member()))
  with check (created_by = (select auth.uid()) or (select public.is_team_member()));

drop policy if exists "service role full access" on public.journal_entries;
drop policy if exists "service role full access" on public.nav_status;

create or replace function public.can_edit_link_card(p_idea uuid) returns boolean
 language sql stable set search_path to 'public' as
$$ select public.is_team_member() or exists (select 1 from public.ideas i where i.id = p_idea
     and (i.user_id = auth.uid() or i.topic_owner_user_id = auth.uid()
          or (i.topic_scope_id is not null and public.can_edit_storyboard(i.topic_scope_id)))) $$;
revoke all on function public.can_edit_link_card(uuid) from public, anon;
grant execute on function public.can_edit_link_card(uuid) to authenticated, service_role;
drop policy if exists card_links_all on public.card_links;
create policy card_links_read on public.card_links for select to authenticated
  using ((select public.is_team_member()) or exists (select 1 from public.ideas i where i.id = card_links.idea_id));
create policy card_links_add on public.card_links for insert to authenticated with check (public.can_edit_link_card(idea_id));
create policy card_links_change on public.card_links for update to authenticated using (public.can_edit_link_card(idea_id)) with check (public.can_edit_link_card(idea_id));
create policy card_links_remove on public.card_links for delete to authenticated using (public.can_edit_link_card(idea_id));

alter function public.ideas_cleanup_links_of_deleted_home() set search_path to 'public';
alter function public.ideas_color_follows_kind() set search_path to 'public';

-- Internal guard actions: they run on their own and are never called by a person.
revoke execute on function public.ideas_lock_guard(), public.task_fields_lock_guard() from public, anon, authenticated;

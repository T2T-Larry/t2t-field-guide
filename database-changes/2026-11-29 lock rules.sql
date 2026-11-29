-- LOCK RULES (Nov 29 2026). A lock covers a card and all its children and holds up to three things:
--   words    = what the card says (subject, text, notes, picture, link, files, a task card's task)
--   settings = features and settings (color, text look, dates, budget ...)
--   moves    = moving or trashing
-- Only the person who applied a lock can change it or release one of its children. The database keeps the lock even if a screen misses it:
-- a direct move, trash, delete or re-wording is refused with the reason; settings, whole-board saves (through the task card view) and
-- automatic follow-ups quietly keep what was there, so one locked card never fails a bigger save.
-- Work flow stays free: columns, Done, priority from a column move, card order, checks and flags.
-- Changes with no signed-in person (maintenance) are trusted.

alter table public.ideas add column if not exists lock_rules jsonb;
alter table public.ideas add column if not exists locked_by uuid;
create index if not exists ideas_locked_idx on public.ideas (id) where locked;

-- The old one-header, one-task-card lock mirror is retired: a lock now covers a card's own children.
drop trigger if exists ideas_sync_header_lock on public.ideas;
drop function if exists public.sync_lock_header_to_card();

-- What is locked on one card, from its own lock and every lock above it (a release stops a lock at that child).
create or replace function public.lock_effective(p_id uuid, out words boolean, out settings boolean, out moves boolean, out source_id uuid)
language plpgsql stable security definer set search_path = public as $$
declare
  cur uuid := p_id; r record; path text[] := '{}';
  w boolean; s boolean; m boolean;
begin
  words := false; settings := false; moves := false; source_id := null;
  while cur is not null and coalesce(array_length(path,1),0) < 60 loop
    select i.id, i.cluster_id, i.locked, i.lock_rules into r from public.ideas i where i.id = cur;
    exit when not found;
    if r.locked and not coalesce((r.lock_rules->'released') ?| path, false) then
      w := coalesce((r.lock_rules->>'words')::boolean, true);
      s := coalesce((r.lock_rules->>'settings')::boolean, true);
      m := coalesce((r.lock_rules->>'moves')::boolean, true);
      words := words or w; settings := settings or s; moves := moves or m;
      if source_id is null and (w or s or m) then source_id := r.id; end if;
    end if;
    path := path || r.id::text;
    exit when r.cluster_id is null or r.cluster_id::text = any(path);
    cur := r.cluster_id;
  end loop;
end $$;

-- Is p_ancestor the card p_id or anywhere above it?
create or replace function public.lock_is_under(p_id uuid, p_ancestor uuid) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare cur uuid := p_id; seen uuid[] := '{}';
begin
  while cur is not null and not (cur = any(seen)) and coalesce(array_length(seen,1),0) < 60 loop
    if cur = p_ancestor then return true; end if;
    seen := seen || cur;
    select i.cluster_id into cur from public.ideas i where i.id = cur;
  end loop;
  return false;
end $$;

-- Does this card or anything under it hold its own lock against moving or trashing?
create or replace function public.lock_branch_holds(p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.ideas l
                  where l.locked and coalesce((l.lock_rules->>'moves')::boolean, true)
                    and public.lock_is_under(l.id, p_id));
$$;

-- Is this place the Trash (or inside it)?
create or replace function public.lock_is_trash(p_id uuid) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare cur uuid := p_id; seen uuid[] := '{}'; r record;
begin
  while cur is not null and not (cur = any(seen)) and coalesce(array_length(seen,1),0) < 60 loop
    select i.cluster_id, i.content_type, lower(btrim(coalesce(i.text_content, i.idea_text, ''))) as name into r from public.ideas i where i.id = cur;
    exit when not found;
    if r.content_type = 'header' and r.name = 'trash' then return true; end if;
    seen := seen || cur; cur := r.cluster_id;
  end loop;
  return false;
end $$;

-- Cards: see the rules at the top.
create or replace function public.ideas_lock_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  c_words constant text[] := array['subject','idea_text','text_content','notes','image_url','link_url','link_title','link_thumb','attachments'];
  c_settings constant text[] := array['color','features','board_type','content_type','subject_bold','subject_caps','subject_italic','subject_colon',
    'checklist_look','front_hidden','hide_contents_front','show_order_front','show_time_front','hide_priority_front','hide_primary_badge',
    'hide_all_initials','show_primary_badge','board_bg_color','child_colors','card_fields','step_time','adds_notes','adds_links','adds_related',
    'adds_flags','adds_org','adds_library','logo_url','logo_w','logo_h','logo_dx','logo_dy','org_name','org_eyebrow','org_id','tall_face',
    'library_access','key_slot_1','key_slot_2','key_slot_3','assigned_user_id','tile_w','opens_as_sea','priority'];
  o jsonb; n jsonb; back jsonb := '{}'::jsonb; k text; e record; who text;
  w_changed boolean := false; s_changed boolean := false; m_changed boolean;
  direct boolean := pg_trigger_depth() = 1;
begin
  if auth.uid() is null then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- A new card never arrives locked; a lock is applied through set_card_lock.
    new.locked := false; new.lock_rules := null; new.locked_by := null;
    return new;
  end if;

  if tg_op = 'DELETE' then
    if exists (select 1 from public.ideas where locked) then
      select * into e from public.lock_effective(old.id);
      if e.moves or public.lock_branch_holds(old.id) then
        raise exception 'Locked: this card cannot be moved or trashed.' using errcode = '42501';
      end if;
    end if;
    return old;
  end if;

  if coalesce(current_setting('t2t.lock', true), '') <> '1' then
    new.locked := old.locked; new.lock_rules := old.lock_rules; new.locked_by := old.locked_by;
  end if;

  if not exists (select 1 from public.ideas where locked) then return new; end if;

  o := to_jsonb(old); n := to_jsonb(new);
  foreach k in array c_words loop
    if (n->k) is distinct from (o->k) then w_changed := true; end if;
  end loop;
  foreach k in array c_settings loop
    -- A task card's priority follows its column, so it stays free.
    if k = 'priority' and old.content_type = 'task' then continue; end if;
    if (n->k) is distinct from (o->k) then s_changed := true; end if;
  end loop;
  m_changed := new.cluster_id is distinct from old.cluster_id;
  if not (w_changed or s_changed or m_changed) then return new; end if;

  select * into e from public.lock_effective(old.id);
  if e.source_id is not null then
    select coalesce(l.lock_rules->>'by_name', 'someone') into who from public.ideas l where l.id = e.source_id;
  end if;
  if w_changed and e.words then
    if direct then raise exception 'Locked by %: the words on this card cannot be changed.', who using errcode = '42501'; end if;
    foreach k in array c_words loop back := back || jsonb_build_object(k, o->k); end loop;
  end if;
  if s_changed and e.settings then
    foreach k in array c_settings loop
      if k = 'priority' and old.content_type = 'task' then continue; end if;
      back := back || jsonb_build_object(k, o->k);
    end loop;
  end if;
  if m_changed then
    if e.moves or (public.lock_is_trash(new.cluster_id) and public.lock_branch_holds(old.id)) then
      if direct then raise exception 'Locked: this card cannot be moved or trashed.' using errcode = '42501'; end if;
      back := back || jsonb_build_object('cluster_id', o->'cluster_id', 'project_id', o->'project_id', 'topic_scope_id', o->'topic_scope_id');
    -- Nothing is moved into a locked card. The Trash is the exception, so a released card can still be trashed.
    elsif new.cluster_id is not null and not public.lock_is_trash(new.cluster_id) and (select t.moves from public.lock_effective(new.cluster_id) t) then
      if direct then raise exception 'Locked: nothing can be moved into that card.' using errcode = '42501'; end if;
      back := back || jsonb_build_object('cluster_id', o->'cluster_id', 'project_id', o->'project_id', 'topic_scope_id', o->'topic_scope_id');
    end if;
  end if;
  if back <> '{}'::jsonb then new := jsonb_populate_record(new, back); end if;
  return new;
end $$;

create or replace function public.task_fields_lock_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  c_settings constant text[] := array['due_date','due_time','start_date','start_time','budget','is_routine','routine_freq','routine_custom','routine_day',
    'adds_checklist','adds_due','adds_routine','adds_budget','adds_org','org_name','org_eyebrow','logo_url','logo_w','logo_h','logo_dx','logo_dy','hide_primary_badge'];
  o jsonb; n jsonb; back jsonb := '{}'::jsonb; k text; e record;
  skip text[] := '{}'; s_changed boolean := false; w_changed boolean; m_changed boolean;
begin
  if auth.uid() is null then return new; end if;
  if not exists (select 1 from public.ideas where locked) then return new; end if;
  o := to_jsonb(old); n := to_jsonb(new);
  -- Work flow stays free: Doing stamps an empty Start date, and a finished routine card rolls its Due date forward as it changes column.
  if old.start_date is null then skip := skip || array['start_date']; end if;
  if old.is_routine and new.col is distinct from old.col then skip := skip || array['due_date']; end if;
  foreach k in array c_settings loop
    if not (k = any(skip)) and (n->k) is distinct from (o->k) then s_changed := true; end if;
  end loop;
  w_changed := new.task is distinct from old.task;
  m_changed := new.board_id is distinct from old.board_id or new.project_header_id is distinct from old.project_header_id
               or (new.trashed_at is not null and old.trashed_at is null);
  if not (w_changed or s_changed or m_changed) then return new; end if;

  select * into e from public.lock_effective(old.idea_id);
  if w_changed and e.words then back := back || jsonb_build_object('task', o->'task'); end if;
  if s_changed and e.settings then
    foreach k in array c_settings loop
      if not (k = any(skip)) then back := back || jsonb_build_object(k, o->k); end if;
    end loop;
  end if;
  if m_changed and (e.moves or (new.trashed_at is not null and old.trashed_at is null and public.lock_branch_holds(old.idea_id))) then
    back := back || jsonb_build_object('board_id', o->'board_id', 'project_header_id', o->'project_header_id', 'trashed_at', o->'trashed_at');
  end if;
  if back <> '{}'::jsonb then new := jsonb_populate_record(new, back); end if;
  return new;
end $$;

drop trigger if exists aaa_ideas_lock_guard on public.ideas;
create trigger aaa_ideas_lock_guard before insert or update or delete on public.ideas
  for each row execute function public.ideas_lock_guard();
drop trigger if exists aaa_task_fields_lock_guard on public.task_fields;
create trigger aaa_task_fields_lock_guard before update on public.task_fields
  for each row execute function public.task_fields_lock_guard();

-- May the signed-in person change this card at all? (Same people who may save to it today.)
create or replace function public.lock_can_edit(p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (
    select 1 from public.ideas i where i.id = p_id and (
         i.user_id = auth.uid() or i.topic_owner_user_id = auth.uid()
      or (i.topic_scope_id is not null and i.id <> i.topic_scope_id and public.can_edit_storyboard(i.topic_scope_id))
      or exists (select 1 from public.task_fields t where t.idea_id = i.id
                  and (public.can_edit_board(t.board_id) or exists (select 1 from public.briefing_boards b where b.id = t.board_id and b.user_id = auth.uid())))
    ));
$$;

-- Apply, change or remove a card's lock. Unchecking all three removes it.
create or replace function public.set_card_lock(p_id uuid, p_locked boolean, p_words boolean default true, p_settings boolean default true, p_moves boolean default true)
returns void language plpgsql security definer set search_path = public as $$
declare c record; me uuid := auth.uid(); on_ boolean; who text; rules jsonb;
begin
  if me is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  select i.locked, i.locked_by, i.lock_rules into c from public.ideas i where i.id = p_id for update;
  if not found or not public.lock_can_edit(p_id) then raise exception 'You cannot change the lock on this card.' using errcode = '42501'; end if;
  if c.locked and c.locked_by is not null and c.locked_by <> me then
    raise exception 'Only % can change this lock.', coalesce(c.lock_rules->>'by_name', 'the person who applied it') using errcode = '42501';
  end if;
  on_ := p_locked and (p_words or p_settings or p_moves);
  if on_ then
    select nullif(btrim(p.display_name), '') into who from public.profiles p where p.user_id = me;
    rules := jsonb_build_object('words', p_words, 'settings', p_settings, 'moves', p_moves,
      'released', case when c.locked then coalesce(c.lock_rules->'released', '[]'::jsonb) else '[]'::jsonb end,
      'by_name', coalesce(who, 'the person who applied it'));
  end if;
  perform set_config('t2t.lock', '1', true);
  update public.ideas set locked = on_, lock_rules = rules, locked_by = case when on_ then me end where id = p_id;
  perform set_config('t2t.lock', '0', true);
end $$;

-- Release one child (and what is under it) from a lock, or lock it again.
create or replace function public.release_card_lock(p_source uuid, p_child uuid, p_release boolean)
returns void language plpgsql security definer set search_path = public as $$
declare c record; me uuid := auth.uid(); list jsonb;
begin
  if me is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  select i.locked, i.locked_by, i.lock_rules into c from public.ideas i where i.id = p_source for update;
  if not found or not c.locked then raise exception 'That lock is no longer there.'; end if;
  if not public.lock_can_edit(p_source) or (c.locked_by is not null and c.locked_by <> me) then
    raise exception 'Only % can release this card.', coalesce(c.lock_rules->>'by_name', 'the person who applied the lock') using errcode = '42501';
  end if;
  if p_child = p_source or not public.lock_is_under(p_child, p_source) then raise exception 'That card is not under this lock.'; end if;
  list := coalesce(c.lock_rules->'released', '[]'::jsonb) - p_child::text;
  if p_release then list := list || to_jsonb(p_child::text); end if;
  perform set_config('t2t.lock', '1', true);
  update public.ideas set lock_rules = jsonb_set(coalesce(lock_rules, '{}'::jsonb), '{released}', list) where id = p_source;
  perform set_config('t2t.lock', '0', true);
end $$;

-- Every card above this one, nearest first (the screens use it to see a locked card inside a branch about to be trashed).
create or replace function public.lock_ancestors(p_id uuid) returns uuid[]
language plpgsql stable security definer set search_path = public as $$
declare cur uuid; seen uuid[] := '{}';
begin
  select i.cluster_id into cur from public.ideas i where i.id = p_id;
  while cur is not null and cur <> p_id and not (cur = any(seen)) and coalesce(array_length(seen,1),0) < 60 loop
    seen := seen || cur;
    select i.cluster_id into cur from public.ideas i where i.id = cur;
  end loop;
  return seen;
end $$;

-- Everything the screens need: each lock this person works under, and every card it covers.
create or replace function public.card_locks() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare out_sources jsonb; out_cards jsonb;
begin
  if auth.uid() is null then return jsonb_build_object('sources', '{}'::jsonb, 'cards', '{}'::jsonb); end if;
  with recursive src as (
    select l.id, l.lock_rules, l.locked_by, public.lock_can_edit(l.id) as editor,
           coalesce(nullif(btrim(l.subject), ''), nullif(btrim(l.text_content), ''), l.idea_text, '(untitled)') as name
      from public.ideas l where l.locked
  ), tree(source_id, id, depth) as (
    select s.id, s.id, 0 from src s
    union all
    select t.source_id, k.id, t.depth + 1
      from tree t join src s on s.id = t.source_id
      join public.ideas k on k.cluster_id = t.id and k.id <> t.id
     where t.depth < 60 and k.id <> t.source_id
       and not coalesce((s.lock_rules->'released') ? k.id::text, false)
  ), seen as (
    select t.source_id, t.id, t.depth from tree t join src s on s.id = t.source_id
     where s.editor or public.lock_can_edit(t.id)
  ), cards as (
    select v.id,
           bool_or(coalesce((s.lock_rules->>'words')::boolean, true)) as w,
           bool_or(coalesce((s.lock_rules->>'settings')::boolean, true)) as s,
           bool_or(coalesce((s.lock_rules->>'moves')::boolean, true)) as m,
           (array_agg(v.source_id order by v.depth))[1] as src,
           array_agg(v.source_id order by v.depth) as chain
      from seen v join src s on s.id = v.source_id group by v.id
  )
  select
    coalesce((select jsonb_object_agg(s.id, jsonb_build_object(
        'name', s.name, 'by', coalesce(s.lock_rules->>'by_name', 'the person who applied it'),
        'mine', (s.locked_by is null and s.editor) or s.locked_by = auth.uid(),
        'words', coalesce((s.lock_rules->>'words')::boolean, true),
        'settings', coalesce((s.lock_rules->>'settings')::boolean, true),
        'moves', coalesce((s.lock_rules->>'moves')::boolean, true),
        'up', to_jsonb(public.lock_ancestors(s.id)),
        'released', coalesce((select jsonb_agg(jsonb_build_object('id', r.id,
              'name', coalesce(nullif(btrim(r.subject), ''), nullif(btrim(r.text_content), ''), r.idea_text, '(untitled)')))
            from public.ideas r where (s.lock_rules->'released') ? r.id::text), '[]'::jsonb)))
      from src s where s.editor or exists (select 1 from seen v where v.source_id = s.id)), '{}'::jsonb),
    coalesce((select jsonb_object_agg(c.id, jsonb_build_object('w', c.w, 's', c.s, 'm', c.m, 'src', c.src, 'chain', to_jsonb(c.chain))) from cards c), '{}'::jsonb)
  into out_sources, out_cards;
  return jsonb_build_object('sources', out_sources, 'cards', out_cards);
end $$;

revoke all on function public.set_card_lock(uuid, boolean, boolean, boolean, boolean) from public, anon;
revoke all on function public.release_card_lock(uuid, uuid, boolean) from public, anon;
revoke all on function public.card_locks() from public, anon;
revoke all on function public.lock_effective(uuid) from public, anon, authenticated;
revoke all on function public.lock_is_under(uuid, uuid) from public, anon, authenticated;
revoke all on function public.lock_branch_holds(uuid) from public, anon, authenticated;
revoke all on function public.lock_is_trash(uuid) from public, anon, authenticated;
revoke all on function public.lock_can_edit(uuid) from public, anon, authenticated;
revoke all on function public.lock_ancestors(uuid) from public, anon, authenticated;
grant execute on function public.set_card_lock(uuid, boolean, boolean, boolean, boolean) to authenticated;
grant execute on function public.release_card_lock(uuid, uuid, boolean) to authenticated;
grant execute on function public.card_locks() to authenticated;

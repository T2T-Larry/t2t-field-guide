-- READ ONLY (Dec 5 2026): a lock can be shown under a chosen name (a person or a group). The real person who set it is still kept in by_name.

drop function if exists public.set_card_lock(uuid, boolean, boolean, boolean, boolean);

create or replace function public.set_card_lock(p_id uuid, p_locked boolean, p_words boolean default true, p_settings boolean default true, p_moves boolean default true, p_label text default null)
returns void language plpgsql security definer set search_path = public as $$
declare c record; me uuid := auth.uid(); on_ boolean; who text; rules jsonb; shown text;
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
    -- No name given keeps the one already chosen; a blank one goes back to the person's own name.
    shown := case when p_label is null then case when c.locked then c.lock_rules->>'label' end else nullif(left(btrim(p_label), 40), '') end;
    rules := jsonb_build_object('label', shown,'words', p_words, 'settings', p_settings, 'moves', p_moves,
      'released', case when c.locked then coalesce(c.lock_rules->'released', '[]'::jsonb) else '[]'::jsonb end,
      'by_name', coalesce(who, 'the person who applied it'));
  end if;
  perform set_config('t2t.lock', '1', true);
  update public.ideas set locked = on_, lock_rules = rules, locked_by = case when on_ then me end where id = p_id;
  perform set_config('t2t.lock', '0', true);
end $$;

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
        'label', s.lock_rules->>'label',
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
  return jsonb_build_object('sources', out_sources, 'cards', out_cards,
    'me', (select nullif(btrim(p.display_name), '') from public.profiles p where p.user_id = auth.uid()));
end $$;

revoke all on function public.set_card_lock(uuid, boolean, boolean, boolean, boolean, text) from public, anon;
grant execute on function public.set_card_lock(uuid, boolean, boolean, boolean, boolean, text) to authenticated;

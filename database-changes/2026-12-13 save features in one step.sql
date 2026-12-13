-- Dec 13 2026: a feature switched for a card and everything beneath it is saved in one step.
-- It used to take about two minutes for the whole tree (many small reads and writes from the browser).
-- SECURITY INVOKER: the member's own read and change rules apply, and the lock guard still runs on every card.

create or replace function public.fg_apply_words(features text, changes jsonb)
returns text language plpgsql immutable set search_path = public as $$
declare out_words text[]; c jsonb;
begin
  select coalesce(array_agg(btrim(w) order by n) filter (where btrim(w) <> ''), '{}')
    into out_words from unnest(string_to_array(coalesce(features,''), ',')) with ordinality as u(w, n);
  for c in select value from jsonb_array_elements(changes) loop
    if (c->>'on')::boolean then
      if not (c->>'key') = any(out_words) then out_words := array_append(out_words, c->>'key'); end if;
    else
      out_words := array_remove(out_words, c->>'key');
    end if;
  end loop;
  return array_to_string(out_words, ',');
end $$;

create or replace function public.fg_write_features(root uuid, changes jsonb)
returns jsonb language plpgsql security invoker set search_path = public set statement_timeout = '150s' as $$
declare ids uuid[]; res jsonb;
begin
  with recursive t(id) as (
    select root
    union
    select i.id from public.ideas i join t on i.cluster_id = t.id
  )
  select array_agg(id) into ids from t;

  with s as materialized (
    select i.id, public.fg_apply_words(i.features, changes) as v, public.fg_apply_words(i.features, '[]'::jsonb) as was
      from public.ideas i where i.id = any(ids)
  ), u as (
    update public.ideas i set features = nullif(s.v,'')
      from s where i.id = s.id and s.v is distinct from s.was
    returning i.id, coalesce(i.features,'') as words
  )
  select jsonb_build_object('changed', count(*), 'words', coalesce(jsonb_object_agg(u.id, u.words), '{}'::jsonb)) into res from u;

  return res;
end $$;

revoke execute on function public.fg_write_features(uuid, jsonb) from public, anon;
grant execute on function public.fg_write_features(uuid, jsonb) to authenticated;

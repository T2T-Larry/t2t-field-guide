-- Dec 13 2026: the card being changed is saved by itself first; this saves only the cards beneath it, while the member carries on.
-- It leaves the card itself alone, so it can never undo a newer click. Uses fg_apply_words from the "one step" file.
-- The older fg_write_features stays for pages that have not been reloaded.

create or replace function public.fg_write_features_beneath(root uuid, changes jsonb)
returns jsonb language plpgsql security invoker set search_path = public set statement_timeout = '150s' as $$
declare ids uuid[]; res jsonb;
begin
  with recursive t(id) as (
    select root
    union
    select i.id from public.ideas i join t on i.cluster_id = t.id
  )
  select array_agg(id) into ids from t where id <> root;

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

revoke execute on function public.fg_write_features_beneath(uuid, jsonb) from public, anon;
grant execute on function public.fg_write_features_beneath(uuid, jsonb) to authenticated;

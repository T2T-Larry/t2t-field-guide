-- Dec 1 2026: new cards follow their parent's feature choices (Larry: "The TOPIC card does not have IMAGE or LINK. The HEADER does not have
-- IMAGE or LINK. Why does a new card have both?" then "yes").
-- A feature choice is copied to the cards under a card at the moment it is made (controls/feature-breakers.js). A card made afterwards started
-- with nothing saved. Now every new card, however it is made, starts with the words saved on the card it is made under (ideas.features).
--   * A word the new card already has about a feature (a copy, for example) wins over the parent's.
--   * 'use-' words (a card using something, such as Order) stay with the parent.
--   * A new Briefing Board task keeps its own starting set: a parent's switched-off ('off-') words are not passed to it.
--   * Only new cards. Existing and moved cards are not changed.
-- Undo: "2026-12-01 new cards follow parent UNDO.sql".

create or replace function public.ideas_features_follow_parent() returns trigger
language plpgsql security definer set search_path to 'public' as $fn$
declare p text; own text[]; more text[];
begin
  if new.cluster_id is null or new.cluster_id = new.id then return new; end if;
  select features into p from public.ideas where id = new.cluster_id;
  if coalesce(p,'') = '' then return new; end if;
  own := array_remove(string_to_array(coalesce(new.features,''), ','), '');
  select array_agg(t.w order by t.n) into more
    from unnest(string_to_array(p, ',')) with ordinality as t(w, n)
   where t.w <> '' and t.w !~ '^use-'
     and not (coalesce(new.content_type,'') = 'task' and t.w ~ '^off-')
     and not exists (select 1 from unnest(own) as o(w)
                      where regexp_replace(o.w, '^(on|off|util|opt|use)-', '') = regexp_replace(t.w, '^(on|off|util|opt|use)-', ''));
  if more is not null then new.features := array_to_string(own || more, ','); end if;
  return new;
end $fn$;

revoke execute on function public.ideas_features_follow_parent() from public, anon, authenticated;

drop trigger if exists ideas_features_follow_parent on public.ideas;
create trigger ideas_features_follow_parent before insert on public.ideas
  for each row execute function public.ideas_features_follow_parent();

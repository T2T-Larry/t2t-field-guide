-- SAVE A NEW CARD ORDER IN ONE STEP (Nov 29 2026, Larry: "Move card to 2nd place in order but it did not move").
-- p_ids is one group of cards in its new order: the first becomes number 0, the next 1, and so on. All or nothing, and only rows whose number differs
-- are written. It runs as the signed-in person, so the same permissions and lock rules apply as for any other change.
create or replace function public.set_card_order(p_ids uuid[]) returns integer
language plpgsql security invoker set search_path = public as $$
declare changed integer; bad integer;
begin
  if p_ids is null or cardinality(p_ids) = 0 then return 0; end if;
  update ideas i set sort_order = (w.ord - 1)::int
    from unnest(p_ids) with ordinality as w(id, ord)
   where i.id = w.id and i.sort_order is distinct from (w.ord - 1)::int;
  get diagnostics changed = row_count;
  select count(*) into bad
    from unnest(p_ids) with ordinality as w(id, ord)
    left join ideas i on i.id = w.id
   where i.sort_order is distinct from (w.ord - 1)::int;
  if bad > 0 then raise exception 'Save was blocked for % of the cards -- order not changed.', bad; end if;
  return changed;
end $$;
revoke all on function public.set_card_order(uuid[]) from public, anon;
grant execute on function public.set_card_order(uuid[]) to authenticated;

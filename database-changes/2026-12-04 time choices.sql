-- TIME CHOICES (Dec 4 2026, Larry: "Any change made is for this card and default for all children", with a standard RESET).
-- One row per person per card, holding only what that person chose on that card: {"order","style","day","sep","year","clock","times","icon","week"}.
-- Each person reads and writes their own rows only, so a choice never changes what anyone else sees.
-- time_chain() hands back, for each card asked about, the card and the cards above it, as far as the person signed in may already see them.
-- To undo: drop function public.time_chain(uuid[]); drop table public.time_choices;
create table if not exists public.time_choices (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  card_id uuid not null references public.ideas(id) on delete cascade,
  choices jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, card_id)
);
create index if not exists time_choices_card on public.time_choices (card_id);
alter table public.time_choices enable row level security;
drop policy if exists "Own time choices only" on public.time_choices;
create policy "Own time choices only" on public.time_choices for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.time_choices from anon;
grant select, insert, update, delete on public.time_choices to authenticated;

create or replace function public.time_chain(cards uuid[])
returns table(card_id uuid, depth int, id uuid, name text)
language sql stable security invoker set search_path = public as $$
  with recursive up(card_id, depth, id, parent, name, seen) as (
    select i.id, 0, i.id, i.cluster_id, btrim(coalesce(nullif(btrim(i.subject), ''), left(i.idea_text, 40), '')), array[i.id]
      from ideas i where i.id = any(cards[1:400])
    union all
    select u.card_id, u.depth + 1, p.id, p.cluster_id, btrim(coalesce(nullif(btrim(p.subject), ''), left(p.idea_text, 40), '')), u.seen || p.id
      from up u join ideas p on p.id = u.parent
     where u.depth < 40 and not p.id = any(u.seen)
  )
  select up.card_id, up.depth, up.id, up.name from up
$$;
revoke all on function public.time_chain(uuid[]) from public, anon;
grant execute on function public.time_chain(uuid[]) to authenticated;

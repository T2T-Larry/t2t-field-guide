-- TRASH SYSTEM (Dec 22 2026, Larry: "build it!")
-- TRASH holds cards for 30 days; ARCHIVE holds them until you decide. This keeps the clock and the way back.
create table if not exists public.trash_bin(
  idea_id uuid primary key references public.ideas(id) on delete cascade,
  user_id uuid not null,
  bin text not null check (bin in ('trash','archive')),
  from_parent uuid,
  since timestamptz not null default now(),
  hid_cards uuid[] not null default '{}'
);
alter table public.trash_bin enable row level security;
drop policy if exists "trash_bin - own" on public.trash_bin;
create policy "trash_bin - own" on public.trash_bin for select to authenticated using (user_id = (select auth.uid()));
create index if not exists trash_bin_user on public.trash_bin(user_id, bin, since desc);

-- Accounts whose Trash empties itself after 30 days.
create table if not exists public.trash_purge_accounts(user_id uuid primary key);
alter table public.trash_purge_accounts enable row level security;
drop policy if exists "trash_purge_accounts - own" on public.trash_purge_accounts;
create policy "trash_purge_accounts - own" on public.trash_purge_accounts for select to authenticated using (user_id = (select auth.uid()));

-- Every road into or out of Trash / Archived passes here, whichever screen did it.
create or replace function public.trash_bin_track() returns trigger language plpgsql security definer set search_path=public as $$
declare v_bin text; v_owner uuid; v_old public.trash_bin; v_hid uuid[];
begin
  if tg_op = 'UPDATE' and new.cluster_id is not distinct from old.cluster_id then return null; end if;
  select case coalesce(nullif(btrim(h.subject),''), nullif(btrim(h.text_content),''), btrim(h.idea_text))
           when 'Trash' then 'trash' when 'Archived' then 'archive' end, h.user_id
    into v_bin, v_owner
    from ideas h join ideas r on r.id = h.cluster_id
   where h.id = new.cluster_id and h.content_type = 'header' and (r.cluster_id is null or r.cluster_id = r.id);
  if tg_op = 'UPDATE' then
    select * into v_old from trash_bin where idea_id = new.id;
    if found then
      -- coming out (or changing bins): put its task cards back on the board first
      update task_fields set trashed_at = null, archived = false where idea_id = any(v_old.hid_cards);
      delete from trash_bin where idea_id = new.id;
    end if;
  end if;
  if v_bin is null then return null; end if;
  -- task cards inside what is being binned leave the board with it
  with recursive s as (
    select new.id as id union select i.id from ideas i join s on i.cluster_id = s.id
  ), t as (
    select tf.idea_id from task_fields tf
     where (tf.idea_id in (select id from s) or tf.source_header_id in (select id from s))
       and tf.trashed_at is null and not coalesce(tf.archived,false)
  )
  select coalesce(array_agg(idea_id),'{}') into v_hid from t;
  if v_bin = 'trash' then update task_fields set trashed_at = now() where idea_id = any(v_hid);
  else update task_fields set archived = true where idea_id = any(v_hid); end if;
  insert into trash_bin(idea_id,user_id,bin,from_parent,hid_cards)
  values (new.id, v_owner, v_bin,
          case when tg_op = 'UPDATE' then coalesce(v_old.from_parent, old.cluster_id) end, v_hid)
  on conflict (idea_id) do update set bin=excluded.bin, user_id=excluded.user_id, from_parent=excluded.from_parent, since=now(), hid_cards=excluded.hid_cards;
  return null;
end $$;
drop trigger if exists trash_bin_track on public.ideas;
create trigger trash_bin_track after insert or update of cluster_id on public.ideas for each row execute function public.trash_bin_track();

-- The nightly emptying. A task card that is still live is never destroyed: it goes back to MASTER instead.
create or replace function public.trash_purge() returns integer language plpgsql security definer set search_path=public as $$
declare b record; ids uuid[]; root uuid; n integer := 0;
begin
  for b in select tb.* from trash_bin tb join trash_purge_accounts a on a.user_id = tb.user_id
            where tb.bin = 'trash' and tb.since < now() - interval '30 days' loop
    begin
      with recursive s as (select b.idea_id as id union select i.id from ideas i join s on i.cluster_id = s.id)
      select array_agg(id) into ids from s;
      if exists (select 1 from ideas where id = any(ids) and user_id <> b.user_id) then continue; end if;
      select r.id into root from ideas i join ideas h on h.id = i.cluster_id join ideas r on r.id = h.cluster_id where i.id = b.idea_id;
      if root is null then continue; end if;
      update ideas set cluster_id = root
       where id in (select tf.idea_id from task_fields tf where tf.idea_id = any(ids) and tf.trashed_at is null
                      and not coalesce(tf.archived,false) and tf.col <> 'done');
      if exists (select 1 from ideas where id = b.idea_id and cluster_id = root) then continue; end if;
      with recursive s as (select b.idea_id as id union select i.id from ideas i join s on i.cluster_id = s.id)
      select array_agg(id) into ids from s;
      update briefing_boards set storyboard_project_id = null where storyboard_project_id = any(ids);
      delete from ideas where id = b.idea_id;
      n := n + 1;
    exception when others then
      raise warning 'trash_purge kept %: %', b.idea_id, sqlerrm;
    end;
  end loop;
  return n;
end $$;
revoke all on function public.trash_purge() from public, anon, authenticated;
revoke all on function public.trash_bin_track() from public, anon, authenticated;
select cron.schedule('trash-purge-daily', '17 8 * * *', 'select public.trash_purge()');

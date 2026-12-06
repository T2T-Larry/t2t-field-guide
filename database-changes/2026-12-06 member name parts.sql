-- PERSONAL INFORMATION (Dec 6 2026): a member's name is kept in parts (prefix, first, middle, last, suffix, also known as),
-- and one DISPLAY NAME that shows in the upper left and in every team list. Only the member changes their own name.
-- Cards point to the member's id, so a change shows everywhere without touching a card. Nothing existing is removed.

alter table public.members
  add column if not exists name_prefix text,
  add column if not exists name_first  text,
  add column if not exists name_middle text,
  add column if not exists name_last   text,
  add column if not exists name_suffix text,
  add column if not exists name_aka    text;

create or replace function public.update_member_name(
  p_prefix text, p_first text, p_middle text, p_last text, p_suffix text, p_display text, p_aka text)
returns text language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); built text; shown text;
begin
  if me is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  p_prefix := nullif(left(btrim(coalesce(p_prefix,'')), 20), '');
  p_first  := nullif(left(btrim(coalesce(p_first,'')),  60), '');
  p_middle := nullif(left(btrim(coalesce(p_middle,'')), 60), '');
  p_last   := nullif(left(btrim(coalesce(p_last,'')),   60), '');
  p_suffix := nullif(left(btrim(coalesce(p_suffix,'')), 20), '');
  p_aka    := nullif(left(btrim(coalesce(p_aka,'')),   120), '');
  built := nullif(btrim(concat_ws(' ', p_prefix, p_first, p_middle,
             case when p_suffix is not null and p_last is not null then p_last || ',' else p_last end,
             p_suffix)), '');
  shown := coalesce(nullif(left(btrim(coalesce(p_display,'')), 80), ''), built);
  if shown is null then raise exception 'A name can''t be blank.'; end if;
  update public.members set name = shown, name_prefix = p_prefix, name_first = p_first, name_middle = p_middle,
         name_last = p_last, name_suffix = p_suffix, name_aka = p_aka where user_id = me;
  update public.profiles set display_name = shown where user_id = me;
  return shown;
end $$;

revoke all on function public.update_member_name(text,text,text,text,text,text,text) from public;
grant execute on function public.update_member_name(text,text,text,text,text,text,text) to authenticated;

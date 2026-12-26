-- The boards read subject, then text_content. Words saved only in idea_text showed as an untitled card.
create or replace function public.ideas_words_show_on_card() returns trigger language plpgsql set search_path = public as $$
begin
  if coalesce(trim(new.subject),'')='' and coalesce(trim(new.text_content),'')='' and coalesce(trim(new.idea_text),'')<>''
     and coalesce(new.content_type,'text') <> 'image' then
    new.text_content := new.idea_text;
  end if;
  return new;
end $$;
drop trigger if exists ideas_words_show_on_card on public.ideas;
create trigger ideas_words_show_on_card before insert or update of idea_text on public.ideas
  for each row execute function public.ideas_words_show_on_card();

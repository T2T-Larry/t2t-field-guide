-- A card holds a LINK to its organization: a header under CASTING > ORGANIZATIONS. The name, tagline and logo are read from that header.
alter table public.ideas add column if not exists org_header_id uuid references public.ideas(id) on delete set null;
-- A locked card keeps its organization, like its other settings.
do $$
declare d text;
begin
  d := pg_get_functiondef('public.ideas_lock_guard()'::regprocedure);
  if position('org_header_id' in d) = 0 then
    execute replace(d, '''org_id'',', '''org_id'',''org_header_id'',');
  end if;
end $$;

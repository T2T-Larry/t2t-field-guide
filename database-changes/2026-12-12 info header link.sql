-- Dec 12 2026: a card remembers which INFO header (kept in the Library) its info button opens.
alter table public.ideas add column if not exists info_id uuid references public.ideas(id) on delete set null;

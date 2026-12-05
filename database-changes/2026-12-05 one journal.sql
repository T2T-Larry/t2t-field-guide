-- One JOURNAL (Dec 5 2026). Every note is a card (ideas.is_note). journal_off = pruned from the Journal (the note itself stays).
-- Old Notebook entries are copied into cards by maps-and-library/journal-data.js the first time each person opens the Journal;
-- the originals stay in journal_notes, marked moved_at so they are copied only once.
alter table public.ideas add column if not exists journal_off boolean not null default false;
alter table public.journal_notes add column if not exists moved_at timestamptz;

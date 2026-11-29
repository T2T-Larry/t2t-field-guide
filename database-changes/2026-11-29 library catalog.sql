-- LIBRARY CARD CATALOG (Nov 29 2026): what a catalog card records beyond the item itself.
alter table public.ideas
  add column if not exists library_author   text,
  add column if not exists library_topic_id uuid,   -- the SUBJECT chosen on the catalog card (null = the header the item lives under)
  add column if not exists library_where    text;   -- where to find it, as typed

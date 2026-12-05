-- CUSTOM DATES (Dec 5 2026, Larry: "Add (+) below due date in case user has custom date to add").
-- A card's own named dates, for task cards and every other card alike: [{"id","name","date":"YYYY-MM-DD","time":"HH:MM"}]. Empty = none.
-- Who may read or change them is the card's own rule (the ideas table).
-- To undo: alter table public.ideas drop column custom_dates;
alter table public.ideas add column if not exists custom_dates jsonb;

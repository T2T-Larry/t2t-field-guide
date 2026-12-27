-- TOPIC on/off (Dec 27 2026): a header can be left off the A-Z TOPIC list and still be found by typing its name.
alter table public.ideas add column if not exists topic_hidden boolean not null default false;

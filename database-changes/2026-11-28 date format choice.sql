-- Nov 28 2026: each person's date format (controls/date-format.js). {"order":"md"|"dm","year":"none"|"4"|"2"}; empty = follow the device.
alter table public.profiles add column if not exists date_style jsonb;

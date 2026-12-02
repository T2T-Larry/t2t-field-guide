-- THE ORDER FEATURE (Dec 2 2026): what a card has chosen for the numbers on and below it (controls/order-numbers.js).
alter table public.ideas add column if not exists order_style jsonb;
-- A-Z became a STYLE inside ORDER: a card that had A-Z switched on now has Order switched on, and the old A-Z words go.
update public.ideas set features = nullif(array_to_string(array(
    select w from unnest(string_to_array(features, ',')) with ordinality t(w, n)
     where w not in ('on-az','off-az','opt-az','util-az','off-order','on-order') order by n) || array['on-order'], ','), '')
 where ',' || features || ',' like '%,on-az,%';

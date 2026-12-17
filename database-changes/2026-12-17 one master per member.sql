-- Dec 17 2026: one MASTER per member.
create unique index if not exists ideas_one_account_root_uidx on public.ideas (user_id) where is_account_root;

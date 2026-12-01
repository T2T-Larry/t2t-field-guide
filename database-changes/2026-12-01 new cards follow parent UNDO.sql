-- Undo "2026-12-01 new cards follow parent.sql": new cards start with no feature choices again.
drop trigger if exists ideas_features_follow_parent on public.ideas;
drop function if exists public.ideas_features_follow_parent();

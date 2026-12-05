-- Priority on all cards (Larry, Dec 5 2026). Priority now starts on in the code; this clears the saved "off" word.
-- Backup of the old words: backup_private.features_off_priority_20261205
create schema if not exists backup_private;
create table backup_private.features_off_priority_20261205 as
  select id, features from public.ideas
  where user_id='819d8af0-3105-47c6-8208-a75a9d4dfd05' and ','||coalesce(features,'')||',' like '%,off-priority,%';
update public.ideas i set features = array_to_string(array_remove(string_to_array(i.features, ','), 'off-priority'), ',')
  from backup_private.features_off_priority_20261205 b where i.id = b.id;

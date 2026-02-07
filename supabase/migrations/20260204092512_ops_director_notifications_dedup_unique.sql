alter table public.ops_director_notifications
add constraint ops_director_notifications_dedup_unique
unique (restaurant_id, channel, dedup_key);

begin;

create index if not exists ops_director_notifications_restaurant_dedup_created_idx
  on public.ops_director_notifications (restaurant_id, dedup_key, created_at desc);

commit;

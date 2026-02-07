begin;

alter table public.ops_director_notifications
  add column if not exists card_ids uuid[] null,
  add column if not exists cards_count int null;

commit;

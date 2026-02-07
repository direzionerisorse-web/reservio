begin;

alter table public.ops_director_notifications
  add column if not exists error text null;

commit;

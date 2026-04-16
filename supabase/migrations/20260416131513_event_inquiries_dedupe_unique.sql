-- public.event_inquiries: unique dedupe key per restaurant
-- Safe, partial unique index: applies only when dedupe_key is not null

create unique index if not exists event_inquiries_restaurant_dedupe_key_uidx
on public.event_inquiries (restaurant_id, dedupe_key)
where dedupe_key is not null;
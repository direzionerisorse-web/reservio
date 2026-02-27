-- Enterprise 2030: audit + idempotenza (request_id) per Eventi e Service Orders
-- Safe / idempotent migration

-- 1) OPS_SERVICE_ORDERS
alter table public.ops_service_orders
  add column if not exists request_id text;

alter table public.ops_service_orders
  add column if not exists actor_user_id uuid;

create unique index if not exists ops_service_orders_restaurant_request_id_uniq
  on public.ops_service_orders (restaurant_id, request_id)
  where request_id is not null and btrim(request_id) <> '';

create index if not exists ops_service_orders_actor_user_idx
  on public.ops_service_orders (actor_user_id)
  where actor_user_id is not null;

-- 2) OPS_SERVICE_ORDER_DELIVERIES
alter table public.ops_service_order_deliveries
  add column if not exists request_id text;

alter table public.ops_service_order_deliveries
  add column if not exists actor_user_id uuid;

create unique index if not exists ops_service_order_deliveries_restaurant_request_id_uniq
  on public.ops_service_order_deliveries (restaurant_id, request_id)
  where request_id is not null and btrim(request_id) <> '';

create index if not exists ops_service_order_deliveries_actor_user_idx
  on public.ops_service_order_deliveries (actor_user_id)
  where actor_user_id is not null;

-- 3) EVENT_INQUIRIES (audit per azioni admin; public usa dedupe_key)
alter table public.event_inquiries
  add column if not exists request_id text;

alter table public.event_inquiries
  add column if not exists actor_user_id uuid;

create index if not exists event_inquiries_actor_user_idx
  on public.event_inquiries (actor_user_id)
  where actor_user_id is not null;

create index if not exists event_inquiries_restaurant_request_id_idx
  on public.event_inquiries (restaurant_id, request_id)
  where request_id is not null and btrim(request_id) <> '';
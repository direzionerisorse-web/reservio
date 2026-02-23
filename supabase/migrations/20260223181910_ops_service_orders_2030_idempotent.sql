-- 20260223181910_ops_service_orders_2030_idempotent.sql
-- Enterprise 2030: Stabilizza ops_service_orders + ops_service_order_deliveries
-- Obiettivo: uscire dalla dipendenza implicita da remote_schema.sql, mantenendo compat.
-- Nota: idempotente (CREATE IF NOT EXISTS / ADD COLUMN IF NOT EXISTS / DROP POLICY IF EXISTS).

begin;

-- ------------------------------------------------------------
-- ops_service_orders
-- ------------------------------------------------------------
create table if not exists public.ops_service_orders (
  id uuid not null default gen_random_uuid(),
  restaurant_id uuid not null,
  service_date date not null,
  title text not null default 'Ordine di servizio'::text,
  message text not null,
  attachment_path text,
  attachment_name text,
  attachment_mime text,
  targets jsonb not null default '{}'::jsonb,
  created_by_auth_user_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ops_service_orders_pkey primary key (id)
);

-- FK restaurant (idempotente)
alter table public.ops_service_orders
  drop constraint if exists ops_service_orders_restaurant_id_fkey;
alter table public.ops_service_orders
  add constraint ops_service_orders_restaurant_id_fkey
  foreign key (restaurant_id) references public.restaurants(id)
  on delete cascade;

-- Indici (idempotenti)
create index if not exists idx_ops_service_orders_restaurant_created
  on public.ops_service_orders (restaurant_id, created_at desc);

create index if not exists idx_ops_service_orders_restaurant_date
  on public.ops_service_orders (restaurant_id, service_date);

-- Trigger updated_at (assume esista public.touch_updated_at())
drop trigger if exists trg_ops_service_orders_updated_at on public.ops_service_orders;
create trigger trg_ops_service_orders_updated_at
before update on public.ops_service_orders
for each row execute function public.touch_updated_at();

-- RLS + policies
alter table public.ops_service_orders enable row level security;

drop policy if exists ops_service_orders_select on public.ops_service_orders;
create policy ops_service_orders_select
on public.ops_service_orders
as permissive
for select
to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()));

drop policy if exists ops_service_orders_write on public.ops_service_orders;
create policy ops_service_orders_write
on public.ops_service_orders
as permissive
for all
to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()))
with check (public.is_restaurant_member(restaurant_id, auth.uid()));

-- Minimizza superficie: anon fuori (RLS già blocca, ma 2030 preferisce revoke)
revoke all on table public.ops_service_orders from anon;

-- ------------------------------------------------------------
-- ops_service_order_deliveries
-- ------------------------------------------------------------
create table if not exists public.ops_service_order_deliveries (
  id uuid not null default gen_random_uuid(),
  order_id uuid not null,
  restaurant_id uuid not null,
  staff_id uuid,
  phone text,
  status text not null default 'draft'::text,
  opened_at timestamptz,
  sent_at timestamptz,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint ops_service_order_deliveries_pkey primary key (id)
);

-- Audit (non rompe: aggiunge solo se manca)
alter table public.ops_service_order_deliveries
  add column if not exists updated_at timestamptz not null default now();

-- FK order_id -> ops_service_orders
alter table public.ops_service_order_deliveries
  drop constraint if exists ops_service_order_deliveries_order_id_fkey;
alter table public.ops_service_order_deliveries
  add constraint ops_service_order_deliveries_order_id_fkey
  foreign key (order_id) references public.ops_service_orders(id)
  on delete cascade;

-- FK restaurant
alter table public.ops_service_order_deliveries
  drop constraint if exists ops_service_order_deliveries_restaurant_id_fkey;
alter table public.ops_service_order_deliveries
  add constraint ops_service_order_deliveries_restaurant_id_fkey
  foreign key (restaurant_id) references public.restaurants(id)
  on delete cascade;

-- FK staff (compat con dump)
alter table public.ops_service_order_deliveries
  drop constraint if exists ops_service_order_deliveries_staff_id_fkey;
alter table public.ops_service_order_deliveries
  add constraint ops_service_order_deliveries_staff_id_fkey
  foreign key (staff_id) references public.staff_people(id)
  on delete set null;

-- Check status (compat)
alter table public.ops_service_order_deliveries
  drop constraint if exists ops_service_order_deliveries_status_check;
alter table public.ops_service_order_deliveries
  add constraint ops_service_order_deliveries_status_check
  check (status = any (array['draft','opened','sent_manual','failed']));

-- Indici (idempotenti)
create index if not exists idx_ops_service_order_deliveries_order
  on public.ops_service_order_deliveries (order_id);

create index if not exists idx_ops_service_order_deliveries_restaurant
  on public.ops_service_order_deliveries (restaurant_id, created_at desc);

-- Trigger updated_at (solo se la colonna c'è, e ora c'è)
drop trigger if exists trg_ops_service_order_deliveries_updated_at on public.ops_service_order_deliveries;
create trigger trg_ops_service_order_deliveries_updated_at
before update on public.ops_service_order_deliveries
for each row execute function public.touch_updated_at();

-- RLS + policies
alter table public.ops_service_order_deliveries enable row level security;

drop policy if exists ops_service_order_deliveries_select on public.ops_service_order_deliveries;
create policy ops_service_order_deliveries_select
on public.ops_service_order_deliveries
as permissive
for select
to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()));

drop policy if exists ops_service_order_deliveries_write on public.ops_service_order_deliveries;
create policy ops_service_order_deliveries_write
on public.ops_service_order_deliveries
as permissive
for all
to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()))
with check (public.is_restaurant_member(restaurant_id, auth.uid()));

revoke all on table public.ops_service_order_deliveries from anon;

commit;
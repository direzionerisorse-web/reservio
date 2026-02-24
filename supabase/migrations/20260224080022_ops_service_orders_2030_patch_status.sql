-- ops_service_orders: patch idempotente (status + indici + check)
-- Enterprise 2030: non rompe schema esistente, allinea UI/API

begin;

-- 1) status column (manca nello schema attuale)
alter table public.ops_service_orders
  add column if not exists status text;

-- Backfill (solo se null)
update public.ops_service_orders
set status = coalesce(status, 'open')
where status is null;

-- Default
alter table public.ops_service_orders
  alter column status set default 'open';

-- 2) Check constraint idempotente (stati adattabili)
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'ops_service_orders_status_check'
  ) then
    alter table public.ops_service_orders
      add constraint ops_service_orders_status_check
      check (status in ('open','in_progress','done','cancelled','draft'));
  end if;
end $$;

-- 3) Indici utili (idempotenti)
create index if not exists ops_service_orders_restaurant_id_idx
  on public.ops_service_orders (restaurant_id);

create index if not exists ops_service_orders_restaurant_service_date_idx
  on public.ops_service_orders (restaurant_id, service_date);

create index if not exists ops_service_orders_restaurant_created_at_idx
  on public.ops_service_orders (restaurant_id, created_at desc);

create index if not exists ops_service_orders_targets_gin_idx
  on public.ops_service_orders using gin (targets);

commit;
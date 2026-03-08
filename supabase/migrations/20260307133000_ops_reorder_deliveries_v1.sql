-- 20260307133000_ops_reorder_deliveries_v1.sql
-- WePAX Enterprise 2030
-- Riordino reparti separato dai service orders
-- Tabella tokenizzata per invio modulo pubblico ai reparti

create table if not exists public.ops_reorder_deliveries (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  department_id uuid not null references public.ops_departments(id) on delete cascade,
  staff_id uuid null references public.staff_people(id) on delete set null,
  phone text null,
  status text not null default 'draft',
  dispatch_token text null,
  dispatch_token_expires_at timestamptz null,
  opened_at timestamptz null,
  sent_at timestamptz null,
  submitted_at timestamptz null,
  request_id text null,
  actor_user_id uuid null,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.ops_reorder_deliveries
  drop constraint if exists ops_reorder_deliveries_status_check;

alter table public.ops_reorder_deliveries
  add constraint ops_reorder_deliveries_status_check
  check (
    status = any (
      array[
        'draft'::text,
        'opened'::text,
        'sent_manual'::text,
        'submitted'::text,
        'failed'::text
      ]
    )
  );

create index if not exists idx_ops_reorder_deliveries_restaurant_created
  on public.ops_reorder_deliveries (restaurant_id, created_at desc);

create index if not exists idx_ops_reorder_deliveries_restaurant_department
  on public.ops_reorder_deliveries (restaurant_id, department_id, created_at desc);

create index if not exists idx_ops_reorder_deliveries_staff
  on public.ops_reorder_deliveries (staff_id);

create unique index if not exists ops_reorder_deliveries_dispatch_token_uniq
  on public.ops_reorder_deliveries (dispatch_token)
  where dispatch_token is not null and btrim(dispatch_token) <> '';

create index if not exists ops_reorder_deliveries_dispatch_token_expires_idx
  on public.ops_reorder_deliveries (dispatch_token_expires_at)
  where dispatch_token_expires_at is not null;

create unique index if not exists ops_reorder_deliveries_restaurant_request_id_uniq
  on public.ops_reorder_deliveries (restaurant_id, request_id)
  where request_id is not null and btrim(request_id) <> '';

drop trigger if exists trg_ops_reorder_deliveries_updated_at on public.ops_reorder_deliveries;

create trigger trg_ops_reorder_deliveries_updated_at
before update on public.ops_reorder_deliveries
for each row
execute function public.touch_updated_at();

alter table public.ops_reorder_deliveries enable row level security;
alter table public.ops_reorder_deliveries force row level security;

drop policy if exists ops_reorder_deliveries_select on public.ops_reorder_deliveries;
create policy ops_reorder_deliveries_select
on public.ops_reorder_deliveries
for select
to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = ops_reorder_deliveries.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

drop policy if exists ops_reorder_deliveries_write on public.ops_reorder_deliveries;
create policy ops_reorder_deliveries_write
on public.ops_reorder_deliveries
for all
to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = ops_reorder_deliveries.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = ops_reorder_deliveries.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

revoke all on table public.ops_reorder_deliveries from anon;
grant select, insert, update, delete on table public.ops_reorder_deliveries to authenticated;
grant all on table public.ops_reorder_deliveries to service_role;

comment on table public.ops_reorder_deliveries is
'Invio tokenizzato dei moduli riordino ai reparti. Separato da ops_service_order_deliveries.';

comment on column public.ops_reorder_deliveries.meta is
'JSON operativo estensibile. reply con submitted_at, sender_name, notes, items, summary, source=reorder_public_dispatch.';
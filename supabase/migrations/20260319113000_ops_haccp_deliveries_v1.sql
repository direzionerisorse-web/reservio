-- 20260319113000_ops_haccp_deliveries_v1.sql
-- WePAX Enterprise 2030
-- HACCP reparto-first separato da service orders e reorders
-- Tabella tokenizzata per invio modulo HACCP pubblico ai reparti

create table if not exists public.ops_haccp_deliveries (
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

alter table public.ops_haccp_deliveries
  drop constraint if exists ops_haccp_deliveries_status_check;

alter table public.ops_haccp_deliveries
  add constraint ops_haccp_deliveries_status_check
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

create index if not exists idx_ops_haccp_deliveries_restaurant_created
  on public.ops_haccp_deliveries (restaurant_id, created_at desc);

create index if not exists idx_ops_haccp_deliveries_restaurant_department
  on public.ops_haccp_deliveries (restaurant_id, department_id, created_at desc);

create index if not exists idx_ops_haccp_deliveries_staff
  on public.ops_haccp_deliveries (staff_id);

create unique index if not exists ops_haccp_deliveries_dispatch_token_uniq
  on public.ops_haccp_deliveries (dispatch_token)
  where dispatch_token is not null and btrim(dispatch_token) <> '';

create index if not exists ops_haccp_deliveries_dispatch_token_expires_idx
  on public.ops_haccp_deliveries (dispatch_token_expires_at)
  where dispatch_token_expires_at is not null;

create unique index if not exists ops_haccp_deliveries_restaurant_request_id_uniq
  on public.ops_haccp_deliveries (restaurant_id, request_id)
  where request_id is not null and btrim(request_id) <> '';

drop trigger if exists trg_ops_haccp_deliveries_updated_at on public.ops_haccp_deliveries;

create trigger trg_ops_haccp_deliveries_updated_at
before update on public.ops_haccp_deliveries
for each row
execute function public.touch_updated_at();

alter table public.ops_haccp_deliveries enable row level security;
alter table public.ops_haccp_deliveries force row level security;

drop policy if exists ops_haccp_deliveries_select on public.ops_haccp_deliveries;
create policy ops_haccp_deliveries_select
on public.ops_haccp_deliveries
for select
to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = ops_haccp_deliveries.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

drop policy if exists ops_haccp_deliveries_write on public.ops_haccp_deliveries;
create policy ops_haccp_deliveries_write
on public.ops_haccp_deliveries
for all
to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = ops_haccp_deliveries.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = ops_haccp_deliveries.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

revoke all on table public.ops_haccp_deliveries from anon;
grant select, insert, update, delete on table public.ops_haccp_deliveries to authenticated;
grant all on table public.ops_haccp_deliveries to service_role;

comment on table public.ops_haccp_deliveries is
'Invio tokenizzato dei moduli HACCP ai reparti. Separato da ops_service_order_deliveries e ops_reorder_deliveries.';

comment on column public.ops_haccp_deliveries.meta is
'JSON operativo estensibile. dispatch per contesto invio HACCP e reply per risposta reparto con submitted_at, sender_name, notes, summary, outcome, followup_requested, override_requested, source=haccp_public_dispatch.';
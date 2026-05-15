-- 20260515114500_ops_reorder_purchase_sheets.sql
-- Foglio acquisti digitale tokenizzato, separato dai link reparto e dallo storico.

create table if not exists public.ops_reorder_purchase_sheets (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  service_date date not null default current_date,
  status text not null default 'active',
  public_token text null,
  public_token_expires_at timestamptz null,
  created_by uuid null,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.ops_reorder_purchase_sheets
  drop constraint if exists ops_reorder_purchase_sheets_status_check;

alter table public.ops_reorder_purchase_sheets
  add constraint ops_reorder_purchase_sheets_status_check
  check (status = any (array['active'::text, 'closed'::text, 'cancelled'::text]));

create unique index if not exists ops_reorder_purchase_sheets_public_token_uniq
  on public.ops_reorder_purchase_sheets (public_token)
  where public_token is not null and btrim(public_token) <> '';

create index if not exists idx_ops_reorder_purchase_sheets_restaurant_date
  on public.ops_reorder_purchase_sheets (restaurant_id, service_date desc, created_at desc);

drop trigger if exists trg_ops_reorder_purchase_sheets_updated_at
  on public.ops_reorder_purchase_sheets;

create trigger trg_ops_reorder_purchase_sheets_updated_at
before update on public.ops_reorder_purchase_sheets
for each row
execute function public.touch_updated_at();

alter table public.ops_reorder_purchase_sheets enable row level security;
alter table public.ops_reorder_purchase_sheets force row level security;

drop policy if exists ops_reorder_purchase_sheets_select
  on public.ops_reorder_purchase_sheets;
create policy ops_reorder_purchase_sheets_select
on public.ops_reorder_purchase_sheets
for select
to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = ops_reorder_purchase_sheets.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

drop policy if exists ops_reorder_purchase_sheets_write
  on public.ops_reorder_purchase_sheets;
create policy ops_reorder_purchase_sheets_write
on public.ops_reorder_purchase_sheets
for all
to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = ops_reorder_purchase_sheets.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = ops_reorder_purchase_sheets.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

revoke all on table public.ops_reorder_purchase_sheets from anon;
grant select, insert, update, delete on table public.ops_reorder_purchase_sheets to authenticated;
grant all on table public.ops_reorder_purchase_sheets to service_role;

comment on table public.ops_reorder_purchase_sheets is
'Foglio acquisti digitale tokenizzato. Contiene solo il riordino operativo del giorno, non lo storico.';

comment on column public.ops_reorder_purchase_sheets.meta is
'JSON operativo: items aggregati, category_order, checklist con spunte/note, source=reorder_purchase_sheet.';

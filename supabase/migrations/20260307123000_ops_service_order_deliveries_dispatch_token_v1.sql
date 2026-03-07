-- 20260307123000_ops_service_order_deliveries_dispatch_token_v1.sql
-- Enterprise 2030: Dispatch Link Reparto v1
-- Patch minima su ops_service_order_deliveries:
-- - dispatch_token pubblico tokenizzato
-- - dispatch_token_expires_at
-- - indici idempotenti
-- Nessun refactor distruttivo.

begin;

alter table public.ops_service_order_deliveries
  add column if not exists dispatch_token text;

alter table public.ops_service_order_deliveries
  add column if not exists dispatch_token_expires_at timestamptz null;

create unique index if not exists ops_service_order_deliveries_dispatch_token_uniq
  on public.ops_service_order_deliveries (dispatch_token)
  where dispatch_token is not null and btrim(dispatch_token) <> '';

create index if not exists ops_service_order_deliveries_dispatch_token_expires_idx
  on public.ops_service_order_deliveries (dispatch_token_expires_at)
  where dispatch_token_expires_at is not null;

commit;
-- 20260307115651_ops_service_order_deliveries_submitted_reply_v1.sql
-- F8 Dispatch Link Reparto - step minimo backend
-- Obiettivo:
-- 1) consentire stato finale "submitted"
-- 2) mantenere la compilazione reparto dentro meta.reply
-- 3) patch idempotente / replay-safe

begin;

-- ------------------------------------------------------------
-- 1) Estende lo status check con "submitted"
-- ------------------------------------------------------------
alter table public.ops_service_order_deliveries
  drop constraint if exists ops_service_order_deliveries_status_check;

alter table public.ops_service_order_deliveries
  add constraint ops_service_order_deliveries_status_check
  check (
    status = any (
      array[
        'draft',
        'opened',
        'sent_manual',
        'submitted',
        'failed'
      ]
    )
  );

-- ------------------------------------------------------------
-- 2) Backfill soft / opzionale:
--    se in meta.reply esiste già qualcosa, ma lo stato è ancora
--    draft/opened/sent_manual, portiamo a submitted
-- ------------------------------------------------------------
update public.ops_service_order_deliveries
set
  status = 'submitted',
  updated_at = now()
where
  coalesce(status, 'draft') in ('draft', 'opened', 'sent_manual')
  and jsonb_typeof(coalesce(meta, '{}'::jsonb) -> 'reply') = 'object';

-- ------------------------------------------------------------
-- 3) Commento documentativo (non obbligatorio ma utile)
-- ------------------------------------------------------------
comment on column public.ops_service_order_deliveries.meta is
'JSON operativo estensibile. Per F8 usa meta.reply con submitted_at, sender_name, notes, items, summary, source=public_dispatch.';

commit;
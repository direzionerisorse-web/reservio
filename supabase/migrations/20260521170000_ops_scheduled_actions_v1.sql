-- 20260521170000_ops_scheduled_actions_v1.sql
-- Generic tenant-safe queue for delayed operational actions.
-- No pg_net, no DB cron: execution is done by a protected app route / external scheduler.

create table if not exists public.ops_scheduled_actions (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  action_type text not null,
  status text not null default 'queued',
  run_at timestamptz not null,
  locked_at timestamptz,
  locked_by text,
  attempts integer not null default 0,
  max_attempts integer not null default 3,
  source_module text not null default 'nora',
  source_entity_type text,
  source_entity_id text,
  idempotency_key text,
  payload jsonb not null default '{}'::jsonb,
  result jsonb not null default '{}'::jsonb,
  error_message text,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.ops_scheduled_actions
  drop constraint if exists ops_scheduled_actions_status_check;

alter table public.ops_scheduled_actions
  add constraint ops_scheduled_actions_status_check
  check (status in ('queued','running','done','failed','cancelled'));

alter table public.ops_scheduled_actions
  drop constraint if exists ops_scheduled_actions_action_type_check;

alter table public.ops_scheduled_actions
  add constraint ops_scheduled_actions_action_type_check
  check (char_length(trim(action_type)) between 3 and 120);

alter table public.ops_scheduled_actions
  drop constraint if exists ops_scheduled_actions_payload_check;

alter table public.ops_scheduled_actions
  add constraint ops_scheduled_actions_payload_check
  check (jsonb_typeof(payload) = 'object');

alter table public.ops_scheduled_actions
  drop constraint if exists ops_scheduled_actions_result_check;

alter table public.ops_scheduled_actions
  add constraint ops_scheduled_actions_result_check
  check (jsonb_typeof(result) = 'object');

create index if not exists ops_scheduled_actions_due_idx
  on public.ops_scheduled_actions (status, run_at, restaurant_id)
  where status in ('queued','failed');

create index if not exists ops_scheduled_actions_restaurant_idx
  on public.ops_scheduled_actions (restaurant_id, created_at desc);

create unique index if not exists ops_scheduled_actions_idempotency_uniq
  on public.ops_scheduled_actions (restaurant_id, idempotency_key)
  where idempotency_key is not null and idempotency_key <> '';

drop trigger if exists trg_ops_scheduled_actions_updated_at on public.ops_scheduled_actions;
create trigger trg_ops_scheduled_actions_updated_at
before update on public.ops_scheduled_actions
for each row execute function public.touch_updated_at();

alter table public.ops_scheduled_actions enable row level security;
alter table public.ops_scheduled_actions force row level security;

drop policy if exists ops_scheduled_actions_select on public.ops_scheduled_actions;
create policy ops_scheduled_actions_select
on public.ops_scheduled_actions
as permissive
for select
to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = ops_scheduled_actions.restaurant_id
      and rm.user_id = auth.uid()
  )
);

drop policy if exists ops_scheduled_actions_write on public.ops_scheduled_actions;
create policy ops_scheduled_actions_write
on public.ops_scheduled_actions
as permissive
for all
to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = ops_scheduled_actions.restaurant_id
      and rm.user_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = ops_scheduled_actions.restaurant_id
      and rm.user_id = auth.uid()
  )
);

revoke all on table public.ops_scheduled_actions from anon;
grant select, insert, update, delete on table public.ops_scheduled_actions to authenticated;
grant all on table public.ops_scheduled_actions to service_role;

comment on table public.ops_scheduled_actions is
'Generic tenant-safe queue for delayed operational actions. Executed by protected app jobs, not by pg_net DB cron.';

comment on column public.ops_scheduled_actions.action_type is
'Examples: menu.restore_item_fields.v1, reminder.create.v1, staff.followup.v1.';

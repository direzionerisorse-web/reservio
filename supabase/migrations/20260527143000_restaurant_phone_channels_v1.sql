create extension if not exists pgcrypto;

alter table public.phone_call_audits
  drop constraint if exists phone_call_audits_provider_check;

alter table public.phone_call_audits
  add constraint phone_call_audits_provider_check
  check (provider in ('android_test', 'asterisk', 'twilio', 'sip', 'manual', 'unknown'));

create table if not exists public.restaurant_phone_channels (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  provider text not null default 'manual'
    check (provider in ('android_test', 'asterisk', 'twilio', 'sip', 'manual', 'unknown')),
  label text not null default 'Telefono',
  external_number text null,
  external_channel_id text null,
  device_id text null,
  webhook_secret_sha256 text not null,
  status text not null default 'test'
    check (status in ('test', 'active', 'paused', 'disabled')),
  consent_required boolean not null default true,
  recording_enabled boolean not null default false,
  transcription_enabled boolean not null default false,
  fallback_phone_number text null,
  notes text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (restaurant_id, provider, external_channel_id),
  unique (restaurant_id, provider, device_id)
);

create unique index if not exists restaurant_phone_channels_secret_uidx
  on public.restaurant_phone_channels (webhook_secret_sha256);

create index if not exists restaurant_phone_channels_restaurant_idx
  on public.restaurant_phone_channels (restaurant_id, status);

drop trigger if exists trg_restaurant_phone_channels_updated_at
  on public.restaurant_phone_channels;
create trigger trg_restaurant_phone_channels_updated_at
before update on public.restaurant_phone_channels
for each row execute function public.set_updated_at();

alter table public.restaurant_phone_channels enable row level security;

drop policy if exists restaurant_phone_channels_select_member
  on public.restaurant_phone_channels;
create policy restaurant_phone_channels_select_member
on public.restaurant_phone_channels
for select
to authenticated
using (public.is_restaurant_member(restaurant_id));

drop policy if exists restaurant_phone_channels_insert_manager
  on public.restaurant_phone_channels;
create policy restaurant_phone_channels_insert_manager
on public.restaurant_phone_channels
for insert
to authenticated
with check (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = restaurant_phone_channels.restaurant_id
      and (rm.auth_user_id = auth.uid() or rm.user_id = auth.uid())
      and lower(coalesce(rm.role, '')) in ('owner', 'admin', 'manager')
  )
);

drop policy if exists restaurant_phone_channels_update_manager
  on public.restaurant_phone_channels;
create policy restaurant_phone_channels_update_manager
on public.restaurant_phone_channels
for update
to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = restaurant_phone_channels.restaurant_id
      and (rm.auth_user_id = auth.uid() or rm.user_id = auth.uid())
      and lower(coalesce(rm.role, '')) in ('owner', 'admin', 'manager')
  )
)
with check (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = restaurant_phone_channels.restaurant_id
      and (rm.auth_user_id = auth.uid() or rm.user_id = auth.uid())
      and lower(coalesce(rm.role, '')) in ('owner', 'admin', 'manager')
  )
);

drop policy if exists restaurant_phone_channels_delete_manager
  on public.restaurant_phone_channels;
create policy restaurant_phone_channels_delete_manager
on public.restaurant_phone_channels
for delete
to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = restaurant_phone_channels.restaurant_id
      and (rm.auth_user_id = auth.uid() or rm.user_id = auth.uid())
      and lower(coalesce(rm.role, '')) in ('owner', 'admin', 'manager')
  )
);

drop policy if exists restaurant_phone_channels_service_role
  on public.restaurant_phone_channels;
create policy restaurant_phone_channels_service_role
on public.restaurant_phone_channels
for all
to service_role
using (true)
with check (true);

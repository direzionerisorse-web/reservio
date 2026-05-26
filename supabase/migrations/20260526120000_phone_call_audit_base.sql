create extension if not exists pgcrypto;

create table if not exists public.phone_call_audits (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  direction text not null default 'inbound'
    check (direction in ('inbound', 'outbound')),
  provider text not null default 'unknown'
    check (provider in ('asterisk', 'twilio', 'sip', 'manual', 'unknown')),
  provider_call_id text null,
  from_number text null,
  from_number_normalized text null,
  to_number text null,
  caller_name text null,
  started_at timestamptz null,
  ended_at timestamptz null,
  duration_seconds integer null check (duration_seconds is null or duration_seconds >= 0),
  recording_storage_path text null,
  recording_external_url text null,
  recording_status text not null default 'pending'
    check (recording_status in ('pending', 'recording', 'completed', 'failed', 'deleted')),
  consent_notice_played boolean not null default false,
  consent_notice_text text null,
  transcription_status text not null default 'pending'
    check (transcription_status in ('pending', 'processing', 'completed', 'failed')),
  transcript_text text null,
  transcript_language text null,
  transcript_summary text null,
  detected_intent text not null default 'unknown'
    check (detected_intent in (
      'unknown',
      'reservation_create',
      'reservation_update',
      'reservation_cancel',
      'event_quote',
      'customer_info',
      'complaint',
      'missed_call',
      'other'
    )),
  extracted_data jsonb not null default '{}'::jsonb,
  confidence_score numeric null check (
    confidence_score is null or (confidence_score >= 0 and confidence_score <= 1)
  ),
  customer_id uuid null references public.customers(id) on delete set null,
  reservation_id uuid null references public.reservations(id) on delete set null,
  event_inquiry_id uuid null references public.event_inquiries(id) on delete set null,
  review_status text not null default 'to_review'
    check (review_status in ('to_review', 'linked', 'resolved', 'ignored')),
  reviewed_by uuid null,
  reviewed_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists phone_call_audits_provider_unique_idx
  on public.phone_call_audits (restaurant_id, provider, provider_call_id)
  where provider_call_id is not null;

create index if not exists phone_call_audits_restaurant_created_idx
  on public.phone_call_audits (restaurant_id, created_at desc);

create index if not exists phone_call_audits_restaurant_review_idx
  on public.phone_call_audits (restaurant_id, review_status, created_at desc);

create index if not exists phone_call_audits_restaurant_intent_idx
  on public.phone_call_audits (restaurant_id, detected_intent, created_at desc);

drop trigger if exists trg_phone_call_audits_updated_at on public.phone_call_audits;
create trigger trg_phone_call_audits_updated_at
before update on public.phone_call_audits
for each row execute function public.set_updated_at();

create table if not exists public.phone_call_audit_events (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  phone_call_audit_id uuid not null references public.phone_call_audits(id) on delete cascade,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_by uuid null,
  created_at timestamptz not null default now()
);

create index if not exists phone_call_audit_events_call_idx
  on public.phone_call_audit_events (phone_call_audit_id, created_at desc);

create index if not exists phone_call_audit_events_restaurant_idx
  on public.phone_call_audit_events (restaurant_id, created_at desc);

alter table public.phone_call_audits enable row level security;
alter table public.phone_call_audit_events enable row level security;

drop policy if exists phone_call_audits_select_member on public.phone_call_audits;
create policy phone_call_audits_select_member
on public.phone_call_audits
for select
to authenticated
using (public.is_restaurant_member(restaurant_id));

drop policy if exists phone_call_audits_write_member on public.phone_call_audits;
create policy phone_call_audits_write_member
on public.phone_call_audits
for all
to authenticated
using (public.is_restaurant_member(restaurant_id))
with check (public.is_restaurant_member(restaurant_id));

drop policy if exists phone_call_audits_service_role on public.phone_call_audits;
create policy phone_call_audits_service_role
on public.phone_call_audits
for all
to service_role
using (true)
with check (true);

drop policy if exists phone_call_audit_events_select_member on public.phone_call_audit_events;
create policy phone_call_audit_events_select_member
on public.phone_call_audit_events
for select
to authenticated
using (public.is_restaurant_member(restaurant_id));

drop policy if exists phone_call_audit_events_insert_member on public.phone_call_audit_events;
create policy phone_call_audit_events_insert_member
on public.phone_call_audit_events
for insert
to authenticated
with check (public.is_restaurant_member(restaurant_id));

drop policy if exists phone_call_audit_events_service_role on public.phone_call_audit_events;
create policy phone_call_audit_events_service_role
on public.phone_call_audit_events
for all
to service_role
using (true)
with check (true);


-- =========================================
-- STEP A / Director 2030 - Schema
-- Compatible with existing jobs/items/rollups
-- =========================================

begin;

-- 0) Extensions (if not already)
create extension if not exists pgcrypto;

-- 1) Director State (long-term memory, incremental)
create table if not exists public.ops_director_state (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  -- "scope" lets you keep multiple state lenses if needed (global/area/pos/etc)
  scope text not null default 'global',
  version bigint not null default 1,
  last_event_at timestamptz,
  last_job_id uuid,
  state_json jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (restaurant_id, scope)
);

create index if not exists ops_director_state_restaurant_scope_idx
  on public.ops_director_state (restaurant_id, scope);

-- 2) Decision Cards (persistent operational outputs)
-- GOLDEN RULE enforced: evidence + cta required
create table if not exists public.ops_director_cards (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,

  -- Classification
  status text not null default 'open' check (status in ('open','ack','done','dismissed')),
  priority int not null default 50 check (priority between 0 and 100),
  category text not null default 'ops',
  area_id uuid,
  related_date date,

  -- De-dup and lifecycle
  dedup_key text not null,
  valid_from timestamptz not null default now(),
  valid_to timestamptz,
  created_by text not null default 'director', -- 'director' | 'system' (avoid user write)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Content (no PII)
  title text not null,
  summary text not null,
  reason text, -- optional but recommended

  -- GOLDEN RULE: evidence + cta are mandatory
  evidence_json jsonb not null,
  cta_json jsonb not null,

  -- Optional structured metadata
  tags text[] not null default '{}'::text[],
  payload_json jsonb not null default '{}'::jsonb,

  -- Uniqueness for dedup windows
  unique (restaurant_id, dedup_key)
);

create index if not exists ops_director_cards_restaurant_status_idx
  on public.ops_director_cards (restaurant_id, status, priority desc, created_at desc);

create index if not exists ops_director_cards_restaurant_date_idx
  on public.ops_director_cards (restaurant_id, related_date);

-- 2a) Enforce "golden rule" at DB-level
-- evidence_json must contain at least one evidence item, and cta_json must include type/label (minimum)
alter table public.ops_director_cards
  add constraint ops_director_cards_evidence_nonempty
  check (
    jsonb_typeof(evidence_json) = 'array'
    and jsonb_array_length(evidence_json) > 0
  );

alter table public.ops_director_cards
  add constraint ops_director_cards_cta_minimum
  check (
    jsonb_typeof(cta_json) = 'object'
    and (cta_json ? 'type')
    and (cta_json ? 'label')
  );

-- 3) Optional: source watermark for incremental ingestion per source
-- Helps to not rescan huge sources every run
create table if not exists public.ops_director_source_watermarks (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  source text not null, -- e.g. 'reservations_effective', 'table_events', 'pos_table_state', 'shift_briefings'
  watermark_json jsonb not null default '{}'::jsonb, -- e.g. { "last_ts": "...", "last_id": "..." }
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (restaurant_id, source)
);

create index if not exists ops_director_source_wm_restaurant_idx
  on public.ops_director_source_watermarks (restaurant_id, source);

-- 4) Strengthen ops_memory_items with columns needed for robust dedup/incremental (safe alters)
-- If columns already exist, these statements may fail; run selectively if needed.
alter table public.ops_memory_items
  add column if not exists source text,
  add column if not exists event_time timestamptz,
  add column if not exists dedup_key text,
  add column if not exists visibility text not null default 'ops' check (visibility in ('ops','admin','system')),
  add column if not exists redaction_level int not null default 2 check (redaction_level between 0 and 3);

create index if not exists ops_memory_items_restaurant_event_time_idx
  on public.ops_memory_items (restaurant_id, event_time desc nulls last);

create index if not exists ops_memory_items_restaurant_dedup_idx
  on public.ops_memory_items (restaurant_id, dedup_key);

-- 4a) If you want hard dedup in ops_memory_items too (recommended),
-- add a partial unique index on (restaurant_id, dedup_key) where dedup_key is not null.
-- NOTE: only do this if you're sure old data won't violate it.
-- create unique index concurrently if not exists ops_memory_items_restaurant_dedup_uniq
--   on public.ops_memory_items (restaurant_id, dedup_key)
--   where dedup_key is not null;

-- 5) Retention policy helpers (optional tables not needed). We'll enforce via scheduled job / worker logic.

-- =========================================
-- RLS / Permissions (idempotent, no IF NOT EXISTS for policies)
-- =========================================

alter table public.ops_director_state enable row level security;
alter table public.ops_director_cards enable row level security;
alter table public.ops_director_source_watermarks enable row level security;

-- Drop policies if they exist (safe re-run)
drop policy if exists ops_director_state_read on public.ops_director_state;
drop policy if exists ops_director_cards_read on public.ops_director_cards;
drop policy if exists ops_director_source_wm_read on public.ops_director_source_watermarks;
drop policy if exists ops_director_cards_update_status on public.ops_director_cards;

-- Assumption: restaurant_members has (restaurant_id, auth_user_id)
-- Adjust column names if different.

create policy ops_director_state_read
on public.ops_director_state
for select
to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = ops_director_state.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

create policy ops_director_cards_read
on public.ops_director_cards
for select
to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = ops_director_cards.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

create policy ops_director_source_wm_read
on public.ops_director_source_watermarks
for select
to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = ops_director_source_watermarks.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

-- OPTIONAL (temporary): allow authenticated to update rows they can see
-- NOTE: Postgres RLS cannot restrict columns. In STEP C we’ll replace this with an RPC.
create policy ops_director_cards_update_status
on public.ops_director_cards
for update
to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = ops_director_cards.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
)
with check (true);

commit;

begin;

create extension if not exists pgcrypto;

-- =========================================
-- Playbook Rules (distilled from briefings/debriefs)
-- =========================================
create table if not exists public.ops_playbook_rules (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,

  -- provenance (where this rule came from)
  source text not null default 'shift_briefing', -- shift_briefing | shift_debrief | director | system
  shift_id uuid,
  source_ref uuid, -- e.g. shift_briefings.id / shift_debriefs.id (if you want to store it)

  -- dedup + lifecycle
  rule_key text not null, -- deterministic dedup key
  status text not null default 'active' check (status in ('active','deprecated','disabled')),
  strength int not null default 50 check (strength between 0 and 100),
  language text not null default 'it',

  -- rule payload (NO PII)
  -- suggested structure:
  -- { "title": "...", "rule": "...", "category": "service|kitchen|floor|pos|safety", "evidence":[...], "cta":{...} }
  rule_json jsonb not null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  unique (restaurant_id, rule_key)
);

create index if not exists ops_playbook_rules_restaurant_status_idx
  on public.ops_playbook_rules (restaurant_id, status, strength desc, created_at desc);

create index if not exists ops_playbook_rules_restaurant_shift_idx
  on public.ops_playbook_rules (restaurant_id, shift_id);

-- minimal validity (keeps it enterprise-clean)
alter table public.ops_playbook_rules
  add constraint ops_playbook_rules_minimum
  check (
    jsonb_typeof(rule_json) = 'object'
    and (rule_json ? 'rule')
    and (rule_json ? 'category')
  );

-- =========================================
-- RLS
-- =========================================
alter table public.ops_playbook_rules enable row level security;

drop policy if exists ops_playbook_rules_read on public.ops_playbook_rules;

create policy ops_playbook_rules_read
on public.ops_playbook_rules
for select
to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = ops_playbook_rules.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

-- NOTE: no insert/update/delete for authenticated.
-- Writes only via service_role (Edge Function).

commit;

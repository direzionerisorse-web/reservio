-- 2026xxxxxx_ops_director_patterns_feedback.sql
-- WePAX Director 2030: learn layer (patterns + feedback)
-- SaaS-ready: RLS enabled with tenant guard (jwt claim restaurant_id)

begin;

-- Helper: tenant from JWT (common SaaS pattern).
-- If claim missing, returns null -> policies will deny (safe by default).
create or replace function public.jwt_restaurant_id()
returns uuid
language sql
stable
as $$
  select nullif((current_setting('request.jwt.claims', true)::jsonb ->> 'restaurant_id')::text, '')::uuid
$$;

-- PATTERNS: lightweight operational memory
create table if not exists public.ops_director_patterns (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  pattern_key text not null,
  summary text not null default '',
  last_seen_at timestamptz not null default now(),
  count_seen integer not null default 1,
  last_recommendations jsonb not null default '[]'::jsonb,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint ops_director_patterns_key_unique unique (restaurant_id, pattern_key)
);

create index if not exists ops_director_patterns_restaurant_idx
  on public.ops_director_patterns (restaurant_id, last_seen_at desc);

-- FEEDBACK: used to learn what is useful
create table if not exists public.ops_ai_feedback (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  channel text not null default 'director', -- 'director' | 'assistant'
  context_key text not null, -- hash of signals/context
  message text not null default '',
  rating smallint not null default 0, -- -1, 0, +1
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists ops_ai_feedback_restaurant_idx
  on public.ops_ai_feedback (restaurant_id, created_at desc);

create index if not exists ops_ai_feedback_context_idx
  on public.ops_ai_feedback (restaurant_id, context_key);

-- updated_at auto for patterns
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_ops_director_patterns_updated_at on public.ops_director_patterns;
create trigger trg_ops_director_patterns_updated_at
before update on public.ops_director_patterns
for each row execute function public.set_updated_at();

-- RLS
alter table public.ops_director_patterns enable row level security;
alter table public.ops_ai_feedback enable row level security;

-- Patterns policies
drop policy if exists "patterns_select_own_tenant" on public.ops_director_patterns;
create policy "patterns_select_own_tenant"
on public.ops_director_patterns
for select
to authenticated
using (restaurant_id = public.jwt_restaurant_id());

drop policy if exists "patterns_insert_own_tenant" on public.ops_director_patterns;
create policy "patterns_insert_own_tenant"
on public.ops_director_patterns
for insert
to authenticated
with check (restaurant_id = public.jwt_restaurant_id());

drop policy if exists "patterns_update_own_tenant" on public.ops_director_patterns;
create policy "patterns_update_own_tenant"
on public.ops_director_patterns
for update
to authenticated
using (restaurant_id = public.jwt_restaurant_id())
with check (restaurant_id = public.jwt_restaurant_id());

-- Feedback policies
drop policy if exists "feedback_select_own_tenant" on public.ops_ai_feedback;
create policy "feedback_select_own_tenant"
on public.ops_ai_feedback
for select
to authenticated
using (restaurant_id = public.jwt_restaurant_id());

drop policy if exists "feedback_insert_own_tenant" on public.ops_ai_feedback;
create policy "feedback_insert_own_tenant"
on public.ops_ai_feedback
for insert
to authenticated
with check (restaurant_id = public.jwt_restaurant_id());

commit;

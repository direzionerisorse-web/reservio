-- ============================================================
-- OPS MEMORY V2 (items + jobs + rollups) + claim RPC
-- Safe / idempotent-ish: adds missing columns, creates tables if missing.
-- ============================================================

-- 0) Extensions (gen_random_uuid)
create extension if not exists pgcrypto;

-- ============================================================
-- 1) ops_memory_items (upgrade legacy -> add V2 columns)
-- ============================================================
do $$
begin
  -- Ensure table exists (you already have it, but safe)
  if not exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'ops_memory_items'
  ) then
    create table public.ops_memory_items (
      id uuid primary key default gen_random_uuid(),
      restaurant_id uuid not null,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now(),

      -- legacy-ish (optional)
      shift_id uuid null,
      kind text null,               -- legacy kind or v2 kind (we will keep it as TEXT)
      service_date date null,
      category text null,
      title text null,
      details jsonb null,
      source_job_id uuid null
    );
  end if;
end $$;

-- Make sure "kind" is TEXT (if it was enum, convert to text)
do $$
begin
  begin
    alter table public.ops_memory_items
      alter column kind type text using kind::text;
  exception when others then
    -- ignore if already ok
    null;
  end;
end $$;

-- Add V2 columns if missing
do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='ops_memory_items' and column_name='scope') then
    alter table public.ops_memory_items add column scope text null;
  end if;

  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='ops_memory_items' and column_name='summary') then
    alter table public.ops_memory_items add column summary text null;
  end if;

  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='ops_memory_items' and column_name='entity_type') then
    alter table public.ops_memory_items add column entity_type text null;
  end if;

  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='ops_memory_items' and column_name='entity_id') then
    alter table public.ops_memory_items add column entity_id uuid null;
  end if;

  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='ops_memory_items' and column_name='entity_label') then
    alter table public.ops_memory_items add column entity_label text null;
  end if;

  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='ops_memory_items' and column_name='time_start') then
    alter table public.ops_memory_items add column time_start timestamptz null;
  end if;

  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='ops_memory_items' and column_name='time_end') then
    alter table public.ops_memory_items add column time_end timestamptz null;
  end if;

  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='ops_memory_items' and column_name='importance') then
    alter table public.ops_memory_items add column importance int null;
  end if;

  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='ops_memory_items' and column_name='confidence') then
    alter table public.ops_memory_items add column confidence numeric null;
  end if;

  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='ops_memory_items' and column_name='evidence') then
    alter table public.ops_memory_items add column evidence jsonb null;
  end if;

  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='ops_memory_items' and column_name='source') then
    alter table public.ops_memory_items add column source text null;
  end if;

  -- created_at / updated_at safety
  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='ops_memory_items' and column_name='created_at') then
    alter table public.ops_memory_items add column created_at timestamptz not null default now();
  end if;

  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='ops_memory_items' and column_name='updated_at') then
    alter table public.ops_memory_items add column updated_at timestamptz not null default now();
  end if;
end $$;

-- Indexes (safe)
create index if not exists ops_memory_items_restaurant_created_idx
  on public.ops_memory_items (restaurant_id, created_at desc);

create index if not exists ops_memory_items_scope_kind_idx
  on public.ops_memory_items (restaurant_id, scope, kind);

create index if not exists ops_memory_items_time_start_idx
  on public.ops_memory_items (restaurant_id, time_start desc);

-- ============================================================
-- 2) ops_memory_jobs (queue for consolidation)
-- ============================================================
create table if not exists public.ops_memory_jobs (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,

  source_type text not null default 'audio_job_done',
  source_ref uuid null, -- usually ops_audio_jobs.id

  status text not null default 'queued', -- queued|processing|done|error
  attempts int not null default 0,

  locked_at timestamptz null,
  started_at timestamptz null,
  finished_at timestamptz null,
  error_message text null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ops_memory_jobs_status_created_idx
  on public.ops_memory_jobs (status, created_at asc);

create index if not exists ops_memory_jobs_restaurant_status_idx
  on public.ops_memory_jobs (restaurant_id, status, created_at asc);

-- ============================================================
-- 3) ops_memory_rollups (daily/weekly consolidated summaries)
-- ============================================================
create table if not exists public.ops_memory_rollups (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,

  period text not null,          -- daily | weekly
  period_start date not null,    -- day start or week start (Mon)

  summary text not null,
  stats jsonb null,

  source_job_id uuid null,       -- ops_memory_jobs.id
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  unique (restaurant_id, period, period_start)
);

create index if not exists ops_memory_rollups_restaurant_period_idx
  on public.ops_memory_rollups (restaurant_id, period, period_start desc);

-- ============================================================
-- 4) RPC: ops_claim_memory_job (clone style of ops_claim_audio_job)
-- ============================================================
create or replace function public.ops_claim_memory_job(p_restaurant_id uuid default null::uuid)
returns table(
  id uuid,
  restaurant_id uuid,
  source_type text,
  source_ref uuid,
  status text
)
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  return query
  with next_job as (
    select j.id
    from public.ops_memory_jobs j
    where j.status = 'queued'
      and (p_restaurant_id is null or j.restaurant_id = p_restaurant_id)
    order by j.created_at asc
    for update skip locked
    limit 1
  ),
  claimed as (
    update public.ops_memory_jobs j
    set status    = 'processing',
        locked_at  = now(),
        started_at = coalesce(j.started_at, now()),
        attempts  = coalesce(j.attempts, 0) + 1,
        updated_at = now()
    from next_job
    where j.id = next_job.id
    returning
      j.id,
      j.restaurant_id,
      j.source_type,
      j.source_ref,
      j.status
  )
  select * from claimed;
end;
$function$;

-- ============================================================
-- 5) Optional: updated_at trigger (lightweight)
-- ============================================================
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'trg_ops_memory_items_updated_at') then
    create trigger trg_ops_memory_items_updated_at
    before update on public.ops_memory_items
    for each row execute function public.set_updated_at();
  end if;

  if not exists (select 1 from pg_trigger where tgname = 'trg_ops_memory_jobs_updated_at') then
    create trigger trg_ops_memory_jobs_updated_at
    before update on public.ops_memory_jobs
    for each row execute function public.set_updated_at();
  end if;

  if not exists (select 1 from pg_trigger where tgname = 'trg_ops_memory_rollups_updated_at') then
    create trigger trg_ops_memory_rollups_updated_at
    before update on public.ops_memory_rollups
    for each row execute function public.set_updated_at();
  end if;
end $$;

begin;

-- =========================================================
-- 0) Estensioni
-- =========================================================
create extension if not exists pgcrypto;

-- =========================================================
-- 1) Helper: membership check (SaaS tenant-aware)
--    Nota: se restaurant_members non esiste, questa migrazione fallirà.
-- =========================================================
create or replace function public.is_restaurant_member(p_restaurant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = p_restaurant_id
      and (
        rm.auth_user_id = auth.uid()
        or rm.user_id = auth.uid()
      )
  );
$$;

revoke all on function public.is_restaurant_member(uuid) from public;
grant execute on function public.is_restaurant_member(uuid) to anon, authenticated, service_role;

-- =========================================================
-- 2) Tables (idempotenti)
-- =========================================================

-- 2.1 ops_memory_jobs
create table if not exists public.ops_memory_jobs (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,

  source_type text not null default 'manual',
  source_ref uuid,

  status text not null default 'queued' check (status in ('queued','processing','done','error')),
  attempts int not null default 0,
  locked_at timestamptz,
  started_at timestamptz,
  finished_at timestamptz,
  error_message text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ops_memory_jobs_restaurant_idx
  on public.ops_memory_jobs (restaurant_id);

create index if not exists ops_memory_jobs_status_created_idx
  on public.ops_memory_jobs (status, created_at);

-- 2.2 ops_memory_items
create table if not exists public.ops_memory_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,

  shift_id uuid references public.service_shifts(id) on delete set null,
  kind text,
  service_date date,

  category text not null,
  title text not null,
  details text,

  source_job_id uuid not null references public.ops_memory_jobs(id) on delete cascade,

  scope text,
  summary text,

  entity_type text,
  entity_id uuid,
  entity_label text,

  time_start timestamptz,
  time_end timestamptz,

  importance numeric,
  confidence numeric,

  evidence jsonb,
  source text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ops_memory_items_restaurant_idx
  on public.ops_memory_items (restaurant_id);

create index if not exists ops_memory_items_service_date_idx
  on public.ops_memory_items (restaurant_id, service_date);

create index if not exists ops_memory_items_source_job_idx
  on public.ops_memory_items (source_job_id);

-- 2.3 ops_memory_rollups
create table if not exists public.ops_memory_rollups (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  period text not null check (period in ('daily','weekly')),
  period_start date not null,
  summary text not null,
  stats jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (restaurant_id, period, period_start)
);

create index if not exists ops_memory_rollups_restaurant_idx
  on public.ops_memory_rollups (restaurant_id);

create index if not exists ops_memory_rollups_period_idx
  on public.ops_memory_rollups (restaurant_id, period, period_start desc);

-- =========================================================
-- 3) Trigger updated_at + hardening NOT NULL (category/title)
--    IMPORTANTISSIMO: default NON salva se inserisci NULL esplicito.
--    Quindi: trigger BEFORE INSERT/UPDATE che coalesce.
-- =========================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_ops_memory_jobs_updated_at on public.ops_memory_jobs;
create trigger trg_ops_memory_jobs_updated_at
before update on public.ops_memory_jobs
for each row execute function public.set_updated_at();

drop trigger if exists trg_ops_memory_items_updated_at on public.ops_memory_items;
create trigger trg_ops_memory_items_updated_at
before update on public.ops_memory_items
for each row execute function public.set_updated_at();

drop trigger if exists trg_ops_memory_rollups_updated_at on public.ops_memory_rollups;
create trigger trg_ops_memory_rollups_updated_at
before update on public.ops_memory_rollups
for each row execute function public.set_updated_at();

-- Hardening: category/title mai null o vuoti
create or replace function public.ops_memory_items_hardening()
returns trigger
language plpgsql
as $$
begin
  -- category
  if new.category is null or btrim(new.category) = '' then
    new.category := coalesce(nullif(btrim(new.kind), ''), 'note');
  end if;

  -- title (prende summary, poi details, poi placeholder)
  if new.title is null or btrim(new.title) = '' then
    new.title := coalesce(
      nullif(btrim(new.summary), ''),
      nullif(btrim(new.details), ''),
      'Untitled'
    );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_ops_memory_items_hardening on public.ops_memory_items;
create trigger trg_ops_memory_items_hardening
before insert or update on public.ops_memory_items
for each row execute function public.ops_memory_items_hardening();

-- (opzionale ma utile) backfill eventuali righe vecchie
update public.ops_memory_items
set category = coalesce(nullif(btrim(category), ''), coalesce(nullif(btrim(kind), ''), 'note'))
where category is null or btrim(category) = '';

update public.ops_memory_items
set title = coalesce(nullif(btrim(title), ''), coalesce(nullif(btrim(summary), ''), nullif(btrim(details), ''), 'Untitled'))
where title is null or btrim(title) = '';

-- =========================================================
-- 4) RLS (SaaS)
-- =========================================================
alter table public.ops_memory_jobs enable row level security;
alter table public.ops_memory_items enable row level security;
alter table public.ops_memory_rollups enable row level security;

-- ops_memory_jobs
drop policy if exists ops_memory_jobs_select on public.ops_memory_jobs;
create policy ops_memory_jobs_select
on public.ops_memory_jobs for select
to authenticated
using (public.is_restaurant_member(restaurant_id));

drop policy if exists ops_memory_jobs_insert on public.ops_memory_jobs;
create policy ops_memory_jobs_insert
on public.ops_memory_jobs for insert
to authenticated
with check (public.is_restaurant_member(restaurant_id));

drop policy if exists ops_memory_jobs_update on public.ops_memory_jobs;
create policy ops_memory_jobs_update
on public.ops_memory_jobs for update
to authenticated
using (public.is_restaurant_member(restaurant_id))
with check (public.is_restaurant_member(restaurant_id));

-- ops_memory_items
drop policy if exists ops_memory_items_select on public.ops_memory_items;
create policy ops_memory_items_select
on public.ops_memory_items for select
to authenticated
using (public.is_restaurant_member(restaurant_id));

drop policy if exists ops_memory_items_insert on public.ops_memory_items;
create policy ops_memory_items_insert
on public.ops_memory_items for insert
to authenticated
with check (public.is_restaurant_member(restaurant_id));

drop policy if exists ops_memory_items_update on public.ops_memory_items;
create policy ops_memory_items_update
on public.ops_memory_items for update
to authenticated
using (public.is_restaurant_member(restaurant_id))
with check (public.is_restaurant_member(restaurant_id));

-- ops_memory_rollups
drop policy if exists ops_memory_rollups_select on public.ops_memory_rollups;
create policy ops_memory_rollups_select
on public.ops_memory_rollups for select
to authenticated
using (public.is_restaurant_member(restaurant_id));

drop policy if exists ops_memory_rollups_write on public.ops_memory_rollups;
create policy ops_memory_rollups_write
on public.ops_memory_rollups for insert
to authenticated
with check (public.is_restaurant_member(restaurant_id));

-- =========================================================
-- 5) RPC: enqueue / claim / finish
--    - enqueue: crea job queued (source_ref uuid)
--    - claim: prende 1 job queued, lo locka, status processing
--    - finish: set done/error
-- =========================================================

-- 5.1 enqueue (core: uuid)
drop function if exists public.ops_enqueue_memory_job(uuid, text, text);

create or replace function public.ops_enqueue_memory_job(
  p_restaurant_id uuid,
  p_source_type text default 'manual',
  p_source_ref uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_id uuid;
begin
  if not public.is_restaurant_member(p_restaurant_id) then
    raise exception 'not a member of restaurant %', p_restaurant_id using errcode='42501';
  end if;

  insert into public.ops_memory_jobs (
    restaurant_id, source_type, source_ref, status, created_at, updated_at
  )
  values (
    p_restaurant_id,
    coalesce(nullif(btrim(p_source_type), ''), 'manual'),
    p_source_ref,
    'queued',
    now(),
    now()
  )
  returning id into v_id;

  return v_id;
end;
$$;

-- 5.2 claim (worker: service_role o edge function con service key)
create or replace function public.ops_claim_memory_job(
  p_restaurant_id uuid default null
)
returns table (
  id uuid,
  restaurant_id uuid,
  source_type text,
  source_ref uuid,
  status text
)
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  return query
  with c as (
    select j.id
    from public.ops_memory_jobs j
    where j.status = 'queued'
      and (p_restaurant_id is null or j.restaurant_id = p_restaurant_id)
    order by j.created_at asc
    for update skip locked
    limit 1
  )
  update public.ops_memory_jobs j
  set
    status = 'processing',
    locked_at = now(),
    started_at = coalesce(j.started_at, now()),
    attempts = coalesce(j.attempts, 0) + 1,
    updated_at = now()
  from c
  where j.id = c.id
  returning j.id, j.restaurant_id, j.source_type, j.source_ref, j.status;
end;
$$;

-- 5.3 finish job
create or replace function public.ops_finish_memory_job(
  p_job_id uuid,
  p_status text,
  p_error text default null
)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if p_status not in ('done','error') then
    raise exception 'invalid status %', p_status using errcode='22000';
  end if;

  update public.ops_memory_jobs
  set
    status = p_status,
    finished_at = now(),
    error_message = case when p_status='error' then p_error else null end,
    updated_at = now()
  where id = p_job_id;
end;
$$;

-- 5.4 Grants
revoke all on function public.ops_enqueue_memory_job(uuid, text, uuid) from public;
revoke all on function public.ops_claim_memory_job(uuid) from public;
revoke all on function public.ops_finish_memory_job(uuid, text, text) from public;

grant execute on function public.ops_enqueue_memory_job(uuid, text, uuid) to authenticated, service_role;
grant execute on function public.ops_claim_memory_job(uuid) to service_role;
grant execute on function public.ops_finish_memory_job(uuid, text, text) to service_role;

commit;

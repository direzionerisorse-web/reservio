-- WePax OPS Audio Enterprise (B) - Queue + Private Storage
-- Safe migration: does NOT redefine public.is_restaurant_member(uuid)

create extension if not exists pgcrypto;

-- =========================================================
-- Storage helpers
-- =========================================================
create or replace function public.try_uuid(p_text text)
returns uuid
language plpgsql
immutable
as $$
begin
  return p_text::uuid;
exception when others then
  return null;
end;
$$;

create or replace function public.storage_restaurant_id(p_object_name text)
returns uuid
language sql
immutable
as $$
  select public.try_uuid(split_part(p_object_name, '/', 1));
$$;

-- =========================================================
-- Bucket: ops-audio (private)
-- =========================================================
do $$
begin
  if not exists (select 1 from storage.buckets where id = 'ops-audio') then
    insert into storage.buckets (id, name, public)
    values ('ops-audio', 'ops-audio', false);
  end if;
end $$;

-- RLS policies on storage.objects (bucket private)
-- Allow members of the restaurant to read/write files under <restaurant_id>/...

drop policy if exists "ops_audio_read" on storage.objects;
create policy "ops_audio_read" on storage.objects
for select to authenticated
using (
  bucket_id = 'ops-audio'
  and public.is_restaurant_member(public.storage_restaurant_id(name))
);

drop policy if exists "ops_audio_write" on storage.objects;
create policy "ops_audio_write" on storage.objects
for all to authenticated
using (
  bucket_id = 'ops-audio'
  and public.is_restaurant_member(public.storage_restaurant_id(name))
)
with check (
  bucket_id = 'ops-audio'
  and public.is_restaurant_member(public.storage_restaurant_id(name))
);

-- =========================================================
-- Queue table: ops_audio_jobs
-- =========================================================
create table if not exists public.ops_audio_jobs (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  shift_id uuid references public.service_shifts(id) on delete set null,
  kind text not null check (kind in ('briefing','debrief')),
  lang text, -- null = auto-detect
  audio_object_path text not null, -- <restaurant_id>/<date>/<kind>/<id>.webm
  status text not null default 'pending' check (status in ('pending','processing','done','error')),
  attempts int not null default 0,
  locked_at timestamptz,
  started_at timestamptz,
  finished_at timestamptz,
  error text,
  transcript text,
  extracted_json jsonb not null default '{}'::jsonb,
  created_by_auth_user_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ops_audio_jobs_restaurant_status
  on public.ops_audio_jobs(restaurant_id, status, created_at);

create index if not exists idx_ops_audio_jobs_shift
  on public.ops_audio_jobs(shift_id);

-- updated_at trigger
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_ops_audio_jobs_updated_at on public.ops_audio_jobs;
create trigger trg_ops_audio_jobs_updated_at
before update on public.ops_audio_jobs
for each row execute function public.touch_updated_at();

alter table public.ops_audio_jobs enable row level security;

drop policy if exists ops_audio_jobs_select on public.ops_audio_jobs;
create policy ops_audio_jobs_select on public.ops_audio_jobs
for select to authenticated
using (public.is_restaurant_member(restaurant_id));

drop policy if exists ops_audio_jobs_write on public.ops_audio_jobs;
create policy ops_audio_jobs_write on public.ops_audio_jobs
for all to authenticated
using (public.is_restaurant_member(restaurant_id))
with check (public.is_restaurant_member(restaurant_id));

-- =========================================================
-- Optional: lightweight claim RPC (for server worker if you want to avoid races)
-- =========================================================
create or replace function public.ops_claim_audio_job(p_restaurant_id uuid)
returns public.ops_audio_jobs
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job public.ops_audio_jobs;
begin
  update public.ops_audio_jobs j
  set status = 'processing',
      attempts = attempts + 1,
      locked_at = now(),
      started_at = coalesce(started_at, now())
  where j.id = (
    select id
    from public.ops_audio_jobs
    where restaurant_id = p_restaurant_id
      and status = 'pending'
    order by created_at asc
    for update skip locked
    limit 1
  )
  returning * into v_job;

  return v_job;
end;
$$;

revoke all on function public.ops_claim_audio_job(uuid) from public;
grant execute on function public.ops_claim_audio_job(uuid) to service_role;

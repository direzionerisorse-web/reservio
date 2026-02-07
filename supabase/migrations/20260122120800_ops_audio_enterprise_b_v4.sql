-- WePax OPS AUDIO (Enterprise B) - v4
-- Safe patch migration: adds linkage to shift_briefings/shift_debriefs + private bucket policies.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------
-- 1) Storage bucket: ops-audio (PRIVATE) + RLS policies
-- ---------------------------------------------------------
-- Bucket row
insert into storage.buckets (id, name, public)
values ('ops-audio', 'ops-audio', false)
on conflict (id) do nothing;

-- Policies: allow members of the restaurant to CRUD files under: {restaurant_id}/...
-- Requires public.is_restaurant_member(uuid) to exist in your project.

drop policy if exists "ops-audio read" on storage.objects;
create policy "ops-audio read"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'ops-audio'
  and public.is_restaurant_member((split_part(name, '/', 1))::uuid)
);

drop policy if exists "ops-audio write" on storage.objects;
create policy "ops-audio write"
on storage.objects
for all
to authenticated
using (
  bucket_id = 'ops-audio'
  and public.is_restaurant_member((split_part(name, '/', 1))::uuid)
)
with check (
  bucket_id = 'ops-audio'
  and public.is_restaurant_member((split_part(name, '/', 1))::uuid)
);

-- ---------------------------------------------------------
-- 2) ops_audio_jobs: link job -> target row
-- ---------------------------------------------------------
alter table public.ops_audio_jobs
  add column if not exists target_id uuid;

create index if not exists idx_ops_audio_jobs_target_id
  on public.ops_audio_jobs(target_id);

-- ---------------------------------------------------------
-- 3) Claim function: allow NULL restaurant_id (global queue)
-- ---------------------------------------------------------
create or replace function public.ops_claim_audio_job(p_restaurant_id uuid)
returns public.ops_audio_jobs
language plpgsql
security definer
as $$
declare
  j public.ops_audio_jobs;
begin
  -- pick 1 pending job and lock it
  select *
  into j
  from public.ops_audio_jobs
  where status = 'pending'
    and (p_restaurant_id is null or restaurant_id = p_restaurant_id)
  order by created_at asc
  for update skip locked
  limit 1;

  if j.id is null then
    return null;
  end if;

  update public.ops_audio_jobs
    set status = 'processing',
        started_at = now(),
        attempts = attempts + 1
  where id = j.id
  returning * into j;

  return j;
end;
$$;

revoke all on function public.ops_claim_audio_job(uuid) from public;
grant execute on function public.ops_claim_audio_job(uuid) to authenticated;

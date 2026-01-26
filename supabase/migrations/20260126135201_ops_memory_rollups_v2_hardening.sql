-- ops_memory_rollups_v2_hardening.sql
-- Hardening: constraints + indexes + RLS (rollups) + requeue stuck memory jobs

begin;

-- ============================================================
-- 1) OPS MEMORY ROLLUPS: add unique constraint for upsert safety
-- ============================================================

-- Ensure period values are predictable (optional but recommended)
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'ops_memory_rollups_period_check'
  ) then
    alter table public.ops_memory_rollups
      add constraint ops_memory_rollups_period_check
      check (period in ('daily','weekly'));
  end if;
end $$;

-- Unique key used for upsert (restaurant_id + period + period_start)
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'ops_memory_rollups_uniq_rest_period_start'
  ) then
    alter table public.ops_memory_rollups
      add constraint ops_memory_rollups_uniq_rest_period_start
      unique (restaurant_id, period, period_start);
  end if;
end $$;

-- Helpful indexes
create index if not exists ops_memory_rollups_restaurant_period_start_idx
  on public.ops_memory_rollups (restaurant_id, period, period_start desc);

-- ============================================================
-- 2) OPS MEMORY JOBS: indexes for claim/requeue
-- ============================================================

create index if not exists ops_memory_jobs_status_created_idx
  on public.ops_memory_jobs (status, created_at asc);

create index if not exists ops_memory_jobs_restaurant_status_created_idx
  on public.ops_memory_jobs (restaurant_id, status, created_at asc);

-- ============================================================
-- 3) RLS for ops_memory_rollups (members can read)
--    Note: your worker uses service role, so it bypasses RLS,
--    but having explicit select policy helps UI reads safely.
-- ============================================================

alter table public.ops_memory_rollups enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname='public'
      and tablename='ops_memory_rollups'
      and policyname='ops_memory_rollups_select_members'
  ) then
    create policy ops_memory_rollups_select_members
      on public.ops_memory_rollups
      for select
      to public
      using (
        exists (
          select 1
          from public.restaurant_members rm
          where rm.restaurant_id = ops_memory_rollups.restaurant_id
            and rm.auth_user_id = auth.uid()
        )
      );
  end if;
end $$;

-- ============================================================
-- 4) Requeue stuck memory jobs (optional helper)
-- ============================================================

create or replace function public.ops_requeue_stuck_memory_jobs(
  p_stuck_minutes integer default 20,
  p_max integer default 50
)
returns table(id uuid, restaurant_id uuid, status text, attempts integer, locked_at timestamptz)
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  return query
  with stuck as (
    select j.id
    from public.ops_memory_jobs j
    where j.status = 'processing'
      and j.locked_at is not null
      and j.locked_at < now() - make_interval(mins => p_stuck_minutes)
    order by j.locked_at asc
    limit p_max
    for update skip locked
  ),
  upd as (
    update public.ops_memory_jobs j
    set status = 'queued',
        locked_at = null,
        updated_at = now(),
        error_message = coalesce(j.error_message, '') || case when coalesce(j.error_message,'') = '' then '' else ' | ' end ||
                        'requeued_stuck:' || p_stuck_minutes::text || 'm'
    from stuck
    where j.id = stuck.id
    returning j.id, j.restaurant_id, j.status::text, j.attempts, j.locked_at
  )
  select * from upd;
end;
$function$;

commit;

-- H2: ops_memory_* enterprise hardening
-- Ensure RLS + FORCE RLS on ops_memory_items/jobs/rollups (idempotent)

do $$
begin
  if exists (
    select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname='ops_memory_items'
  ) then
    execute 'alter table public.ops_memory_items enable row level security';
    execute 'alter table public.ops_memory_items force row level security';
  end if;

  if exists (
    select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname='ops_memory_jobs'
  ) then
    execute 'alter table public.ops_memory_jobs enable row level security';
    execute 'alter table public.ops_memory_jobs force row level security';
  end if;

  if exists (
    select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname='ops_memory_rollups'
  ) then
    execute 'alter table public.ops_memory_rollups enable row level security';
    execute 'alter table public.ops_memory_rollups force row level security';
  end if;
end $$;
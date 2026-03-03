-- G3: interaction_logs enterprise hardening
-- Ensure RLS + FORCE RLS on interaction_logs (idempotent)

do $$
begin
  if exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'interaction_logs'
  ) then
    execute 'alter table public.interaction_logs enable row level security';
    execute 'alter table public.interaction_logs force row level security';
  end if;
end $$;
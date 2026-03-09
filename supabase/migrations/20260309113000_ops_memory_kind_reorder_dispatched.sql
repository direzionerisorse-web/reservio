-- F12.1
-- Abilita un solo nuovo kind memory utile e pulito:
-- reorder_dispatched
-- Idempotente / fail-closed / senza toccare altro

do $$
begin
  if exists (
    select 1
    from pg_constraint
    where conname = 'ops_memory_items_kind_check'
      and conrelid = 'public.ops_memory_items'::regclass
  ) then
    execute 'alter table public.ops_memory_items drop constraint ops_memory_items_kind_check';
  end if;

  execute $sql$
    alter table public.ops_memory_items
    add constraint ops_memory_items_kind_check
    check (
      kind = any (
        array[
          'briefing'::text,
          'debrief'::text,
          'shift_opened'::text,
          'reorder_dispatched'::text
        ]
      )
    )
  $sql$;
end
$$;
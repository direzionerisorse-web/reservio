-- 20260319100000_ops_memory_extend_service_and_haccp_kinds.sql
-- Estende ops_memory_items per i nuovi kind runtime usati da
-- service/start, service/end, HACCP e riordini.
-- Patch minima, idempotente, fail-closed.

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
          'shift_closed'::text,
          'handover_note'::text,
          'reorder_dispatched'::text,
          'haccp_alert'::text,
          'haccp_followup'::text,
          'haccp_override'::text
        ]
      )
    )
  $sql$;
end
$$;

do $$
begin
  if exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'ops_memory_items'
  ) then
    execute 'drop policy if exists ops_memory_items_insert on public.ops_memory_items';

    execute $p$
      create policy ops_memory_items_insert
      on public.ops_memory_items
      for insert
      to authenticated
      with check (
        (auth.role() = 'service_role')
        or
        (
          is_restaurant_member(restaurant_id, auth.uid())
          and kind in (
            'briefing',
            'debrief',
            'shift_opened',
            'shift_closed',
            'handover_note',
            'haccp_alert',
            'haccp_followup',
            'haccp_override'
          )
        )
      )
    $p$;
  end if;
end $$;
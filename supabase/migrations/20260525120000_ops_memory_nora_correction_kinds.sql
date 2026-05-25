-- 20260525120000_ops_memory_nora_correction_kinds.sql
-- Abilita i kind memoria usati da N.memory.C1 per correzioni e preferenze Nora.
-- La scrittura runtime resta lato server/service_role, tenant-safe e deduplicata.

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
          'haccp_override'::text,
          'nora_persistent_operational_decision'::text,
          'nora_operational_reminder'::text,
          'staff_service_order_v2'::text,
          'event_inquiry_confirmed'::text,
          'nora_style_preference'::text,
          'nora_local_preference'::text,
          'nora_procedure_preference'::text,
          'nora_forbidden_phrase'::text
        ]
      )
    )
  $sql$;
end
$$;

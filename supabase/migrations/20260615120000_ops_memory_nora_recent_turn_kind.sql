-- Abilita la memoria breve persistente dei turni Nora.
-- Il runtime la usa solo per continuita operativa tenant-safe: nessuna azione esterna, nessun invio, nessun salvataggio operativo dichiarato al ristoratore.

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
          'nora_recent_conversation_turn'::text,
          'nora_operational_reminder'::text,
          'staff_service_order_v2'::text,
          'event_inquiry_confirmed'::text,
          'nora_style_preference'::text,
          'nora_local_preference'::text,
          'nora_procedure_preference'::text,
          'nora_forbidden_phrase'::text,
          'event_menu_imported'::text,
          'event_menu_saved'::text,
          'event_menu_used_for_quote'::text,
          'event_menu_missing_fields'::text,
          'event_menu_rewrite_preference'::text,
          'event_menu_excel_imported'::text,
          'event_file_attached'::text,
          'event_file_cleanup_done'::text,
          'restaurant_menu_imported'::text,
          'restaurant_menu_saved'::text
        ]
      )
    )
  $sql$;
end
$$;

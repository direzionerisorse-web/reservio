begin;

-- =========================================================
-- ops_memory_items.details: jsonb -> text (SaaS consistency)
-- - idempotente: agisce solo se la colonna esiste ed è jsonb
-- - conversione:
--     * se JSON string -> diventa testo senza virgolette
--     * altrimenti -> JSON serializzato in testo
-- =========================================================
do $do$
declare
  v_udt text;
begin
  select c.udt_name into v_udt
  from information_schema.columns c
  where c.table_schema = 'public'
    and c.table_name = 'ops_memory_items'
    and c.column_name = 'details';

  if v_udt is null then
    -- tabella/colonna non presente: niente da fare
    return;
  end if;

  if v_udt = 'jsonb' then
    alter table public.ops_memory_items
      alter column details
      type text
      using (
        case
          when details is null then null
          when jsonb_typeof(details) = 'string' then trim(both '"' from details::text)
          else details::text
        end
      );
  end if;
end
$do$;

commit;

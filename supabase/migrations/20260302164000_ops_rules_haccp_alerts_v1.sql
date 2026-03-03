-- 20260302164000_ops_rules_haccp_alerts_v1.sql
-- D2.10 HACCP: seed checklists + rules (SAFE)
-- IMPORTANT: In some deployments public.ops_rules is a VIEW (legacy) and is not writable.
-- This migration is now fail-safe:
-- - Seeds HACCP checklists/items only if HACCP tables exist
-- - Inserts rules ONLY if public.ops_rules_v1 exists
-- - NEVER writes into public.ops_rules (legacy view)
-- Idempotent by design.

begin;

-- Enterprise hardening: avoid hanging deployments
set local lock_timeout = '5s';
set local statement_timeout = '60s';
set local search_path = public;

create extension if not exists pgcrypto;

do $$
declare
  rid uuid := '64291b96-82e5-4c7f-a5d2-4b2a10e06eaf';
  has_checklists boolean := (to_regclass('public.haccp_checklists') is not null);
  has_items boolean := (to_regclass('public.haccp_checklist_items') is not null);
  has_ops_v1 boolean := (to_regclass('public.ops_rules_v1') is not null);
begin
  begin
    -- -------------------------------------------------------
    -- 1) Seed HACCP checklists/items ONLY if tables exist
    -- -------------------------------------------------------
    if has_checklists then
      insert into public.haccp_checklists (restaurant_id, code, title, is_active)
      select rid, x.code, x.title, true
      from (
        values
          ('opening',        'HACCP - Checklist Apertura'),
          ('closing',        'HACCP - Checklist Chiusura'),
          ('temps_daily',    'HACCP - Temperature Giornaliere'),
          ('storage',        'HACCP - Conservazione & Scadenze'),
          ('cleaning_daily', 'HACCP - Pulizie & Sanificazioni (Giornaliera)')
      ) as x(code, title)
      where not exists (
        select 1
        from public.haccp_checklists c
        where c.restaurant_id = rid
          and c.code = x.code
      );
    end if;

    if has_checklists and has_items then
      -- OPENING items
      insert into public.haccp_checklist_items (checklist_id, item_order, label, requires_note, is_critical)
      select c.id, x.item_order, x.label, x.requires_note, x.is_critical
      from public.haccp_checklists c
      join (
        values
          (1, 'Igiene personale: mani lavate, divisa pulita, DPI dove previsto', false, true),
          (2, 'Controllo rapido area lavoro: superfici pulite, nessun residuo', false, true),
          (3, 'Avvio registro Temperature: compila la sezione "Temperature Giornaliere"', false, true),
          (4, 'Verifica frigo/freezer: porte chiudono bene, guarnizioni ok (segnala anomalie)', true, false),
          (5, 'Allergeni: contenitori chiusi, etichette leggibili, separazione corretta', false, true),
          (6, 'Ricevimento merce (se presente): integrità, temperatura, scadenze, lotto', true, false)
      ) as x(item_order, label, requires_note, is_critical)
        on true
      where c.restaurant_id = rid
        and c.code = 'opening'
        and not exists (
          select 1 from public.haccp_checklist_items i
          where i.checklist_id = c.id and i.item_order = x.item_order and i.label = x.label
        );

      -- TEMPS_DAILY items
      insert into public.haccp_checklist_items (checklist_id, item_order, label, requires_note, is_critical)
      select c.id, x.item_order, x.label, x.requires_note, x.is_critical
      from public.haccp_checklists c
      join (
        values
          (1, 'Frigo 1: registra temperatura (°C) + nota se fuori range', true, true),
          (2, 'Frigo 2: registra temperatura (°C) + nota se fuori range', true, true),
          (3, 'Freezer 1: registra temperatura (°C) + nota se fuori range', true, true),
          (4, 'Banco frigo / ingredienti: registra temperatura (°C)', true, false),
          (5, 'Se fuori range: indica azione correttiva (spostato prodotto, assistenza, ecc.)', true, true)
      ) as x(item_order, label, requires_note, is_critical)
        on true
      where c.restaurant_id = rid
        and c.code = 'temps_daily'
        and not exists (
          select 1 from public.haccp_checklist_items i
          where i.checklist_id = c.id and i.item_order = x.item_order and i.label = x.label
        );

      -- STORAGE items
      insert into public.haccp_checklist_items (checklist_id, item_order, label, requires_note, is_critical)
      select c.id, x.item_order, x.label, x.requires_note, x.is_critical
      from public.haccp_checklists c
      join (
        values
          (1, 'Etichette: data apertura/preparazione su prodotti aperti o preparati', false, true),
          (2, 'Scadenze: controlla prodotti in scadenza (oggi/entro pochi giorni)', true, true),
          (3, 'FIFO: davanti i più vecchi, dietro i più nuovi', false, true),
          (4, 'Separazione: crudo/cotto e allergeni separati correttamente', false, true),
          (5, 'Contenitori chiusi e puliti: nessun alimento scoperto', false, true)
      ) as x(item_order, label, requires_note, is_critical)
        on true
      where c.restaurant_id = rid
        and c.code = 'storage'
        and not exists (
          select 1 from public.haccp_checklist_items i
          where i.checklist_id = c.id and i.item_order = x.item_order and i.label = x.label
        );

      -- CLEANING_DAILY items
      insert into public.haccp_checklist_items (checklist_id, item_order, label, requires_note, is_critical)
      select c.id, x.item_order, x.label, x.requires_note, x.is_critical
      from public.haccp_checklists c
      join (
        values
          (1, 'Sanifica superfici e taglieri (prodotto corretto + tempo di contatto)', true, true),
          (2, 'Sanifica punti di contatto (maniglie, cassa, ecc.)', false, false),
          (3, 'Pavimenti e scarichi: pulizia eseguita (segnala criticità)', true, false),
          (4, 'Bagni: pulizia e rifornimento (sapone/carta)', false, false),
          (5, 'Rifiuti: bidoni chiusi, zona pulita, smaltimento ok', false, true)
      ) as x(item_order, label, requires_note, is_critical)
        on true
      where c.restaurant_id = rid
        and c.code = 'cleaning_daily'
        and not exists (
          select 1 from public.haccp_checklist_items i
          where i.checklist_id = c.id and i.item_order = x.item_order and i.label = x.label
        );

      -- CLOSING items
      insert into public.haccp_checklist_items (checklist_id, item_order, label, requires_note, is_critical)
      select c.id, x.item_order, x.label, x.requires_note, x.is_critical
      from public.haccp_checklists c
      join (
        values
          (1, 'Pulizia finale cucina: superfici e attrezzature (dove presenti)', true, true),
          (2, 'Conservazione: prodotti chiusi/etichettati, alimenti in sicurezza', true, true),
          (3, 'Temperature: se prevista 2ª rilevazione, registra (o segnala non effettuata)', true, false),
          (4, 'Rifiuti: smaltiti e area rifiuti lasciata pulita', false, true),
          (5, 'Chiusura area: frigo/freezer chiusi, segnalazioni annotate', true, true)
      ) as x(item_order, label, requires_note, is_critical)
        on true
      where c.restaurant_id = rid
        and c.code = 'closing'
        and not exists (
          select 1 from public.haccp_checklist_items i
          where i.checklist_id = c.id and i.item_order = x.item_order and i.label = x.label
        );
    end if;

    -- -------------------------------------------------------
    -- 2) Seed rules ONLY if ops_rules_v1 exists
    --    (Never write into legacy view public.ops_rules)
    -- -------------------------------------------------------
    if has_ops_v1 then
      -- Opening
      insert into public.ops_rules_v1 (
        restaurant_id, section, rule_type, title, description,
        version, is_active, priority, execution_mode,
        conditions, actions, source
      )
      select
        rid,
        'haccp.checklist.opening',
        'checklist',
        'HACCP: Checklist Apertura (inizio servizio)',
        'Quando inizia il servizio, la checklist di apertura deve risultare completata. Se manca: avviso + card.',
        1, true, 95, 'suggest_only',
        jsonb_build_object(
          'kind','checklist_required',
          'checklist_code','opening',
          'trigger', jsonb_build_object('signal','service_started','strategy','auto','manual_override_allowed',true),
          'window', jsonb_build_object('scope','today_local'),
          'severity','warn',
          'dedupe', jsonb_build_object('key_template','haccp:opening:missing:{rid}:{local_date}','ttl_minutes',360)
        ),
        jsonb_build_array(
          jsonb_build_object('type','create_decision_card','level','warn','title','Checklist Apertura HACCP non completata','message','Completa la checklist di apertura prima di partire.','tags',jsonb_build_array('haccp','apertura','checklist')),
          jsonb_build_object('type','notify','channel','telegram','level','warn','message','HACCP: manca Checklist Apertura (inizio servizio).')
        ),
        'manual'
      where not exists (
        select 1 from public.ops_rules_v1
        where restaurant_id = rid
          and section = 'haccp.checklist.opening'
          and title = 'HACCP: Checklist Apertura (inizio servizio)'
      );

      -- Temps (critical)
      insert into public.ops_rules_v1 (
        restaurant_id, section, rule_type, title, description,
        version, is_active, priority, execution_mode,
        conditions, actions, source
      )
      select
        rid,
        'haccp.checklist.temps_daily',
        'checklist',
        'HACCP: Temperature Giornaliere (da registrare)',
        'Quando parte il servizio, le temperature devono risultare registrate. Se mancano: alert critico + card.',
        1, true, 98, 'suggest_only',
        jsonb_build_object(
          'kind','checklist_required',
          'checklist_code','temps_daily',
          'trigger', jsonb_build_object('signal','service_started','strategy','auto','manual_override_allowed',true),
          'window', jsonb_build_object('scope','today_local'),
          'severity','critical',
          'dedupe', jsonb_build_object('key_template','haccp:temps:missing:{rid}:{local_date}','ttl_minutes',240)
        ),
        jsonb_build_array(
          jsonb_build_object('type','create_decision_card','level','critical','title','Temperature HACCP non registrate','message','Registra le temperature e indica azioni correttive se fuori range.','tags',jsonb_build_array('haccp','temperature','critico')),
          jsonb_build_object('type','notify','channel','telegram','level','critical','message','HACCP: Temperature non registrate oggi. Compila la checklist Temperature Giornaliere.')
        ),
        'manual'
      where not exists (
        select 1 from public.ops_rules_v1
        where restaurant_id = rid
          and section = 'haccp.checklist.temps_daily'
          and title = 'HACCP: Temperature Giornaliere (da registrare)'
      );

      -- Closing
      insert into public.ops_rules_v1 (
        restaurant_id, section, rule_type, title, description,
        version, is_active, priority, execution_mode,
        conditions, actions, source
      )
      select
        rid,
        'haccp.checklist.closing',
        'checklist',
        'HACCP: Checklist Chiusura (fine servizio)',
        'Quando finisce il servizio, la checklist di chiusura deve risultare completata. Se manca: avviso + card.',
        1, true, 92, 'suggest_only',
        jsonb_build_object(
          'kind','checklist_required',
          'checklist_code','closing',
          'trigger', jsonb_build_object('signal','service_ended','strategy','auto','manual_override_allowed',true),
          'window', jsonb_build_object('scope','today_local'),
          'severity','warn',
          'dedupe', jsonb_build_object('key_template','haccp:closing:missing:{rid}:{local_date}','ttl_minutes',720)
        ),
        jsonb_build_array(
          jsonb_build_object('type','create_decision_card','level','warn','title','Checklist Chiusura HACCP non completata','message','Chiudi il servizio in sicurezza: pulizie, conservazione, rifiuti.','tags',jsonb_build_array('haccp','chiusura','checklist')),
          jsonb_build_object('type','notify','channel','telegram','level','warn','message','HACCP: manca Checklist Chiusura (fine servizio).')
        ),
        'manual'
      where not exists (
        select 1 from public.ops_rules_v1
        where restaurant_id = rid
          and section = 'haccp.checklist.closing'
          and title = 'HACCP: Checklist Chiusura (fine servizio)'
      );
    end if;

  exception when others then
    -- Fail-safe: never break deploy because HACCP tables differ across environments
    raise notice '1640 HACCP seed skipped due to error: %', sqlerrm;
  end;
end $$;

commit;
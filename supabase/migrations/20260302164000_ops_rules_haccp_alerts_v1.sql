-- 20260302164000_ops_rules_haccp_alerts_v1.sql
-- D2.10 HACCP Alerts (Enterprise 2030 -> Director 2050)
-- Seeds HACCP checklists (tenant) + adds ops_rules that trigger by "service signals" (no hard hours)

begin;

-- =========================================================
-- 0) CONSTANTS
-- =========================================================
-- Tenant (restaurant) ID
-- WePAX tenant: 64291b96-82e5-4c7f-a5d2-4b2a10e06eaf
do $$
declare
  rid uuid := '64291b96-82e5-4c7f-a5d2-4b2a10e06eaf';
begin
  -- no-op block, used only to validate uuid literal early
end $$;

-- =========================================================
-- 1) SEED: HACCP CHECKLISTS (tenant)
--    Codes are stable keys used by Director + UI + printing.
-- =========================================================
do $$
declare
  rid uuid := '64291b96-82e5-4c7f-a5d2-4b2a10e06eaf';

  opening_id uuid;
  closing_id uuid;
  temps_id uuid;
  storage_id uuid;
  cleaning_id uuid;

  function ensure_checklist(p_code text, p_title text) returns uuid
  language plpgsql
  as $f$
  declare
    cid uuid;
  begin
    select id into cid
    from public.haccp_checklists
    where restaurant_id = rid and code = p_code
    limit 1;

    if cid is not null then
      return cid;
    end if;

    insert into public.haccp_checklists (restaurant_id, code, title, is_active)
    values (rid, p_code, p_title, true)
    returning id into cid;

    return cid;
  end
  $f$;

  procedure ensure_item(p_checklist_id uuid, p_order int, p_label text, p_requires_note boolean, p_is_critical boolean)
  language plpgsql
  as $p$
  begin
    if not exists (
      select 1
      from public.haccp_checklist_items i
      where i.checklist_id = p_checklist_id
        and i.item_order = p_order
        and i.label = p_label
    ) then
      insert into public.haccp_checklist_items (
        checklist_id, item_order, label, requires_note, is_critical
      ) values (
        p_checklist_id, p_order, p_label, p_requires_note, p_is_critical
      );
    end if;
  end
  $p$;

begin
  opening_id := ensure_checklist('opening', 'HACCP - Checklist Apertura');
  closing_id := ensure_checklist('closing', 'HACCP - Checklist Chiusura');
  temps_id   := ensure_checklist('temps_daily', 'HACCP - Temperature Giornaliere');
  storage_id := ensure_checklist('storage', 'HACCP - Conservazione & Scadenze');
  cleaning_id:= ensure_checklist('cleaning_daily', 'HACCP - Pulizie & Sanificazioni (Giornaliera)');

  -- ---------------------------
  -- OPENING (Apertura) - serio
  -- ---------------------------
  perform ensure_item(opening_id,  1, 'Igiene personale: mani lavate, divisa pulita, DPI dove previsto', false, true);
  perform ensure_item(opening_id,  2, 'Controllo rapido area lavoro: superfici pulite, nessun residuo', false, true);
  perform ensure_item(opening_id,  3, 'Avvio registro Temperature: compila la sezione "Temperature Giornaliere"', false, true);
  perform ensure_item(opening_id,  4, 'Verifica attrezzature frigo/freezer: porte chiudono bene, guarnizioni ok (segnala anomalie)', true, false);
  perform ensure_item(opening_id,  5, 'Controllo allergeni: contenitori chiusi, etichette leggibili, separazione corretta', false, true);
  perform ensure_item(opening_id,  6, 'Ricevimento merce (se presente): integrità, temperatura, scadenze, lotto', true, false);

  -- ---------------------------
  -- TEMPS_DAILY (Temperature)
  -- ---------------------------
  perform ensure_item(temps_id,  1, 'Frigo 1: rileva e registra temperatura (°C) + note se fuori range', true, true);
  perform ensure_item(temps_id,  2, 'Frigo 2: rileva e registra temperatura (°C) + note se fuori range', true, true);
  perform ensure_item(temps_id,  3, 'Freezer 1: rileva e registra temperatura (°C) + note se fuori range', true, true);
  perform ensure_item(temps_id,  4, 'Banco frigo / ingredienti: rileva e registra temperatura (°C)', true, false);
  perform ensure_item(temps_id,  5, 'Se temperatura fuori range: indica azione correttiva (es. spostato prodotto, chiamata assistenza)', true, true);

  -- ---------------------------
  -- STORAGE (Conservazione)
  -- ---------------------------
  perform ensure_item(storage_id,  1, 'Etichette: data apertura/preparazione su prodotti aperti o preparati', false, true);
  perform ensure_item(storage_id,  2, 'Scadenze: controlla prodotti in scadenza (oggi/entro pochi giorni)', true, true);
  perform ensure_item(storage_id,  3, 'FIFO: davanti i prodotti più vecchi, dietro i più nuovi', false, true);
  perform ensure_item(storage_id,  4, 'Separazione: crudo/cotto e allergeni separati correttamente', false, true);
  perform ensure_item(storage_id,  5, 'Contenitori chiusi e puliti: nessun alimento scoperto', false, true);

  -- ---------------------------
  -- CLEANING_DAILY (Pulizie)
  -- ---------------------------
  perform ensure_item(cleaning_id,  1, 'Sanifica superfici di lavoro e taglieri (prodotto corretto + tempo di contatto)', true, true);
  perform ensure_item(cleaning_id,  2, 'Sanifica maniglie, pulsanti, punti di contatto (porta frigo, cassa, ecc.)', false, false);
  perform ensure_item(cleaning_id,  3, 'Pavimenti e scarichi: pulizia eseguita (segnala criticità)', true, false);
  perform ensure_item(cleaning_id,  4, 'Bagni: pulizia e rifornimento (sapone/carta)', false, false);
  perform ensure_item(cleaning_id,  5, 'Gestione rifiuti: bidoni chiusi, zona pulita, smaltimento ok', false, true);

  -- ---------------------------
  -- CLOSING (Chiusura)
  -- ---------------------------
  perform ensure_item(closing_id,  1, 'Pulizia finale cucina: superfici, attrezzature, affettatrice/impastatrice dove presenti', true, true);
  perform ensure_item(closing_id,  2, 'Conservazione: prodotti chiusi/etichettati, alimenti fuori frigo rimessi in sicurezza', true, true);
  perform ensure_item(closing_id,  3, 'Temperature: se prevista 2ª rilevazione, registra (o segnala non effettuata)', true, false);
  perform ensure_item(closing_id,  4, 'Rifiuti: smaltiti e area rifiuti lasciata pulita', false, true);
  perform ensure_item(closing_id,  5, 'Chiusura area: frigo/freezer chiusi, porte ok, segnalazioni annotate', true, true);

end $$;

-- =========================================================
-- 2) OPS_RULES: HACCP “signal-driven” (no hard hours)
--    The runner decides when service starts/ends using signals:
--      - first tables occupied / first reservation checked-in / POS activity / manual "start service"
--    Conditions are machine-readable; actions are cards+notify.
-- =========================================================
do $$
declare
  rid uuid := '64291b96-82e5-4c7f-a5d2-4b2a10e06eaf';
begin

  -- Rule A: Service START -> Opening checklist required
  if not exists (
    select 1 from public.ops_rules
    where restaurant_id = rid
      and section = 'haccp.checklist.opening'
      and title = 'HACCP: Checklist Apertura (obbligatoria a inizio servizio)'
  ) then
    insert into public.ops_rules (
      restaurant_id, section, rule_type, title, description,
      version, is_active, priority, execution_mode,
      conditions, actions, source, learning_status, confidence
    ) values (
      rid,
      'haccp.checklist.opening',
      'checklist',
      'HACCP: Checklist Apertura (obbligatoria a inizio servizio)',
      'Quando inizia il servizio, la checklist di apertura deve risultare completata. Se manca, il Direttore avvisa e propone i passi.',
      1, true,
      95,
      'suggest_only',
      jsonb_build_object(
        'kind', 'checklist_required',
        'checklist_code', 'opening',
        'trigger', jsonb_build_object(
          'signal', 'service_started',
          'strategy', 'auto',              -- 2050: usa segnali operativi (tavoli/arrivi/POS) oppure pulsante manuale
          'manual_override_allowed', true  -- se vuoi un pulsante "Inizio Servizio" in futuro
        ),
        'window', jsonb_build_object(
          'scope', 'today_local'           -- oggi (Europe/Rome lato app/runner)
        ),
        'severity', 'warn',
        'dedupe', jsonb_build_object(
          'key_template', 'haccp:opening:missing:{rid}:{local_date}',
          'ttl_minutes', 360              -- non martellare
        )
      ),
      jsonb_build_array(
        jsonb_build_object(
          'type', 'create_decision_card',
          'level', 'warn',
          'title', 'Checklist Apertura HACCP non completata',
          'message', 'Prima di partire col servizio completa la checklist di apertura: igiene, controllo base, e avvio temperature.',
          'tags', jsonb_build_array('haccp','apertura','checklist')
        ),
        jsonb_build_object(
          'type', 'notify',
          'channel', 'telegram',
          'level', 'warn',
          'message', 'HACCP: manca la Checklist Apertura (inizio servizio). Completa la checklist per andare tranquilli.'
        )
      ),
      'manual',
      null,
      null
    );
  end if;

  -- Rule B: Service START -> Daily temperatures checklist required
  if not exists (
    select 1 from public.ops_rules
    where restaurant_id = rid
      and section = 'haccp.checklist.temps_daily'
      and title = 'HACCP: Temperature Giornaliere (da registrare)'
  ) then
    insert into public.ops_rules (
      restaurant_id, section, rule_type, title, description,
      version, is_active, priority, execution_mode,
      conditions, actions, source, learning_status, confidence
    ) values (
      rid,
      'haccp.checklist.temps_daily',
      'checklist',
      'HACCP: Temperature Giornaliere (da registrare)',
      'Quando parte il servizio, le temperature devono risultare registrate (checklist temperature). Se mancano, avviso + proposta azione.',
      1, true,
      98,
      'suggest_only',
      jsonb_build_object(
        'kind', 'checklist_required',
        'checklist_code', 'temps_daily',
        'trigger', jsonb_build_object(
          'signal', 'service_started',
          'strategy', 'auto',
          'manual_override_allowed', true
        ),
        'window', jsonb_build_object(
          'scope', 'today_local'
        ),
        'severity', 'critical',
        'dedupe', jsonb_build_object(
          'key_template', 'haccp:temps:missing:{rid}:{local_date}',
          'ttl_minutes', 240
        )
      ),
      jsonb_build_array(
        jsonb_build_object(
          'type', 'create_decision_card',
          'level', 'critical',
          'title', 'Temperature HACCP non registrate',
          'message', 'Registra le temperature (frigo/freezer/banco) e indica azioni correttive se qualcosa è fuori range.',
          'tags', jsonb_build_array('haccp','temperature','critico')
        ),
        jsonb_build_object(
          'type', 'notify',
          'channel', 'telegram',
          'level', 'critical',
          'message', 'HACCP: Temperature non registrate oggi. Compila subito la checklist Temperature Giornaliere.'
        )
      ),
      'manual',
      null,
      null
    );
  end if;

  -- Rule C: Service END -> Closing checklist required
  if not exists (
    select 1 from public.ops_rules
    where restaurant_id = rid
      and section = 'haccp.checklist.closing'
      and title = 'HACCP: Checklist Chiusura (obbligatoria a fine servizio)'
  ) then
    insert into public.ops_rules (
      restaurant_id, section, rule_type, title, description,
      version, is_active, priority, execution_mode,
      conditions, actions, source, learning_status, confidence
    ) values (
      rid,
      'haccp.checklist.closing',
      'checklist',
      'HACCP: Checklist Chiusura (obbligatoria a fine servizio)',
      'Quando finisce il servizio, la checklist di chiusura deve risultare completata (pulizie finali, conservazione, rifiuti).',
      1, true,
      92,
      'suggest_only',
      jsonb_build_object(
        'kind', 'checklist_required',
        'checklist_code', 'closing',
        'trigger', jsonb_build_object(
          'signal', 'service_ended',
          'strategy', 'auto',
          'manual_override_allowed', true
        ),
        'window', jsonb_build_object(
          'scope', 'today_local'
        ),
        'severity', 'warn',
        'dedupe', jsonb_build_object(
          'key_template', 'haccp:closing:missing:{rid}:{local_date}',
          'ttl_minutes', 720
        )
      ),
      jsonb_build_array(
        jsonb_build_object(
          'type', 'create_decision_card',
          'level', 'warn',
          'title', 'Checklist Chiusura HACCP non completata',
          'message', 'Chiudi il servizio in sicurezza: pulizie finali, conservazione corretta, rifiuti e note.',
          'tags', jsonb_build_array('haccp','chiusura','checklist')
        ),
        jsonb_build_object(
          'type', 'notify',
          'channel', 'telegram',
          'level', 'warn',
          'message', 'HACCP: manca la Checklist Chiusura (fine servizio). Completa prima di chiudere.'
        )
      ),
      'manual',
      null,
      null
    );
  end if;

end $$;

commit;
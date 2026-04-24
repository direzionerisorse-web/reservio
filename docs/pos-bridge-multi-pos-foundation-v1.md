# POS Bridge / Multi-POS Foundation V1

## Stato
- Fase futura, da aprire dopo la sistemazione Nora ora in corso.
- Non applicare implementazione adesso.
- Obiettivo: preparare le tubature canoniche WePAX per collegare piu POS/casse senza creare una integrazione Syrve-only.

## Perche Serve
- WePAX deve vedere il servizio reale, non solo prenotazioni e tavoli interni.
- Il POS vede quando il tavolo si muove davvero: tavolo aperto, ordine inviato, reparti coinvolti, conto, pagamento e chiusura.
- WePAX + POS devono permettere al Centro di Controllo, Director e Nora di capire attese, ritardi, reparti sotto pressione e tavoli lenti.

## Regola Architetturale
- Non costruire `WePAX <-> Syrve`.
- Costruire `WePAX POS Bridge <-> POS Connector <-> Vendor POS`.
- Il core WePAX deve dipendere da un modello canonico comune, non dal nome della cassa.
- Syrve e il primo vendor reale, ma deve stare sopra una foundation multi-vendor.

## Base Esistente
- Esiste gia `app/api/pos/table-state/route.ts`.
- Va letta come `POS Table State Ingress V0/V1`.
- Pregi:
- POST con `x-pos-secret`
- GET protetto da sessione/membership
- `pos_table_state` gia letto da Cockpit live, realtime, analytics e memory worker
- payload minimale gia utile: ordine, conto, pagamento, note, portate
- Limiti:
- troppo centrata su stato tavolo semplice
- `pos_table_state.table_id` oggi e un uuid collegato a `table_occupancy`
- non copre bene multi-vendor, ordini live ricchi, timeline, reparti, pax effettivi e matching forte prenotazione/tavolo/check-in/ordine
- Decisione:
- non buttarla
- mantenerla come compat layer e generic webhook light
- affiancare nuove tabelle e route canoniche

## Modello V1
- POS Bridge Core neutro
- Vendor connectors separati: Syrve, One Touch, generic webhook, altri futuri
- Canonical POS Model per tavoli, ordini, conti, timeline e reparti
- Matching Engine per collegare prenotazione WePAX, tavolo assegnato, QR check-in, tavolo POS, ordine POS, pax previsti ed effettivi
- Service Intelligence per attese, ritardi, pressione reparti, segnali Director e contesto Nora

## Tabelle Canoniche Candidate
- `public.pos_integrations`: registry integrazioni POS per ristorante.
- `public.pos_table_mappings`: mapping tavoli POS verso tavoli/aree WePAX.
- `public.pos_table_live_state`: stato tavolo POS canonical, multi-vendor.
- `public.pos_order_live_state`: ordini live canonical.
- `public.pos_service_timeline`: eventi servizio granulari.
- `public.pos_department_pressure_snapshots`: pressione cucina, pizzeria, bar e altri reparti.
- `public.pos_reservation_matches`: output del matching engine.

## Route Future
- Tenere `app/api/pos/table-state/route.ts` come ingresso light compatibile.
- Aggiungere `POST /api/pos/events` per eventi granulari canonical.
- Aggiungere `GET /api/pos/live-overview` per Centro di Controllo/Cockpit.
- Aggiungere route admin solo server-side per test connessione e sync iniziale.

## Setup UX Futuro
- Pagina: `/admin/integrations/pos`.
- Step 1: scelta vendor: Syrve, One Touch, altro, generic webhook.
- Step 2: credenziali, reference partner, secret, test connessione.
- Step 3: selezione sede/outlet.
- Step 4: mapping tavoli e aree.
- Step 5: attivazione sync/feed eventi.
- Step 6: verifica live nel Cockpit.
- Linguaggio UI: da ristoratore, non da sviluppatore.

## Primo Step Implementativo Consigliato
- `POS.bridge.schema.1`
- Creare migration additive con tabelle canoniche, indici e RLS tenant-safe.
- Creare `lib/pos-bridge/canonical.ts` con tipi canonici e interfaccia connector.
- Non toccare ancora Cockpit, Nora, Director o route esistente.

## Piano V1
1. `POS.bridge.schema.1`: tabelle canonical + RLS + indici.
2. `POS.bridge.types.1`: model TS canonico e connector interface.
3. `POS.bridge.core.1`: helper server-side per upsert table/order live state e timeline.
4. `POS.bridge.generic.1`: ingresso eventi generic webhook compatibile con POS semplici.
5. `POS.bridge.matching.1`: matching minimo tavolo mappato + finestra check-in/prenotazione + pax coerenti.
6. `POS.bridge.overview.1`: route live overview per Centro di Controllo.
7. `POS.bridge.syrve.1`: primo connettore reale Syrve sopra la foundation.
8. `POS.bridge.director.1`: segnali per Director/Nora su attese, reparti e tavoli lenti.

## Syrve V1
- Syrve deve essere il primo vendor reale, non la forma dell'architettura.
- Il connector Syrve V1 deve:
- testare connessione
- leggere outlet/sede
- leggere tavoli aperti
- leggere ordini/check aperti
- leggere conto/pagamento se disponibile
- normalizzare reparti: cucina, pizzeria, bar, altro
- produrre solo canonical table/order/timeline

## Vincoli Vivi
- Patch minima.
- Niente refactor distruttivo.
- `restaurant_id` ovunque.
- Tenant-safe e fail-closed.
- Nessun cross-tenant leak.
- Non rompere `pos_table_state` e flussi Cockpit gia vivi.
- Multi-vendor reale, niente scorciatoia Syrve-only.

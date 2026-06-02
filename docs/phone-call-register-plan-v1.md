# Registro Telefonate / Nora Receptionist Telefonica V1

## Contesto
- Modulo futuro: Nora Receptionist Telefonica / Registro Telefonate.
- Step corrente: `N.phone.channel-config.v1`.
- Stato: canali telefonici SaaS chiusi localmente; base Step 2, hardening RLS/audio, UI Registro Telefonate e bridge Android test sono gia applicati/pushati. Il nuovo layer mappa provider/canali a `restaurant_id` lato server e non introduce runtime Nora telefonico.
- Obiettivo V1: creare una base prudente per registrare chiamate, metadati, consenso, audio, trascrizione, intento rilevato, dati estratti, collegamenti prudenti e audit trail.

Questo documento e canonico per il modulo telefonate. Non e un prompt runtime e non deve essere importato nel codice.

## Regole stabili
- tenant-safe;
- fail-closed;
- `restaurant_id` sempre obbligatorio lato DB e query;
- nessun `restaurant_id` accettato dal client nelle API admin;
- nessun cross-tenant leak;
- deterministic-first;
- nessuna creazione o modifica automatica di prenotazioni, clienti o eventi;
- nessuna risposta telefonica Nora in questa fase;
- nessun provider telefonico specifico in questa fase;
- nessun URL audio esterno esposto alla UI;
- audio accessibile solo tramite URL firmato server-side;
- il path audio nel bucket deve essere sotto prefisso del ristorante, nel formato `<restaurant_id>/...`;
- se un webhook passa un path audio fuori tenant, assoluto o con traversal, la chiamata viene rifiutata;
- linguaggio UI/API da ristoratore, non da sviluppatore;
- patch minima;
- controllare sempre il repo reale prima di creare sistemi paralleli.

## Pacchetti letti
- `wepax-phone-step2.zip`: pacchetto principale con migration, tipi, helper server, webhook e API admin.
- `wepax-phone-step2-real-repo-apply-v2.zip`: script prudente `scripts/apply-phone-to-real-repo.mjs`, usato solo come guida.
- `wepax-phone-step2-real-repo-apply.zip`: storico, letto come riferimento ma non da usare.
- File singoli nella cartella Kimi: usati solo per confronto, perche alcune versioni non coincidono con il pacchetto principale.

## Esito audit repo reale

### Supabase client
Nel repo reale non esiste `createClient` in `@/lib/supabase/server`.

Pattern reale:
- `lib/supabase/server.ts` espone `supabaseServer()`;
- `lib/supabaseAdmin.ts` espone `supabaseAdmin()`;
- molte API admin usano client cookie-based per sessione utente e service role per query operative filtrate da `restaurant_id`.

Decisione:
- i file Kimi non vanno copiati senza adattare gli import;
- gli helper DB del modulo telefono devono usare `supabaseAdmin()` per query operative server-side;
- il contesto auth admin deve usare il pattern reale del progetto.

### Membership tenant
Il pacchetto Kimi assume `restaurant_staff(user_id, restaurant_id)`.

Nel repo reale:
- la tabella operativa e `restaurant_members`;
- contiene `restaurant_id`, `auth_user_id`, `user_id`, `role`;
- esiste anche funzione DB `public.is_restaurant_member(...)`, con patch che supportano `user_id` e `auth_user_id`.

Decisione:
- `restaurant_staff` non e il pattern corretto per il modulo telefono;
- `getCurrentRestaurantId()` del pacchetto non e applicabile cosi com'e;
- serve helper phone dedicato o riuso di un helper admin esistente, ma adattato a `restaurant_members`;
- per scritture admin usare ruoli `owner`, `admin`, `manager`, coerente con Menu.

### Tabelle referenziate
Le tabelle richieste esistono nel repo:
- `restaurants`;
- `customers`;
- `reservations`;
- `event_inquiries`;
- `restaurant_members`.

Nota:
- `restaurant_staff` non risulta tabella reale nelle migration;
- le policy RLS del pacchetto devono essere riscritte.

### set_updated_at
`public.set_updated_at()` esiste gia in piu migration del repo.

Decisione:
- la migration condizionale `20260519180000_set_updated_at_conditional.sql` e tecnicamente prudente, ma non necessaria;
- si puo evitare di aggiungerla se la migration telefonate usa la funzione gia esistente.

### Signed URL storage
Il repo usa gia URL firmati server-side per file privati in:
- `app/api/admin/restaurant-files/download/route.ts`.

Decisione:
- `getSignedAudioUrl()` e valido come concetto;
- va implementato con `supabaseAdmin()` e bucket privato configurabile;
- `recording_external_url` non deve mai uscire dalle API admin.

## Valutazione file pacchetto Step 2

### Validi come base, ma da adattare
- `types/phone-call.ts`: modello utile, ma contiene payload webhook con `restaurant_id`; ok per webhook, non per API admin.
- `lib/phone/phone-call-intelligence.server.ts`: valido come deterministic-first; non chiama LLM e non crea dati automaticamente.
- `lib/phone/phone-call-utils.ts`: valido come copy/label prudente.
- `lib/phone/phone-call-db.server.ts`: valido come intenzione, ma import client e query vanno adattati.
- `app/api/phone/webhook/call-ended/route.ts`: valido come flusso, ma va adattato al client reale e al service role.
- `app/api/phone/webhook/transcription/route.ts`: valido come regola 404 se chiamata inesistente, ma va adattato al client reale.
- `app/api/admin/phone-calls/route.ts`: valida come forma API, ma deve usare helper tenant reale.
- `app/api/admin/phone-calls/[id]/route.ts`: valida come forma API, ma contiene placeholder `reviewed_by: null` e `created_by: null`.

### Da modificare prima di applicare
- `lib/phone/phone-call-context.server.ts`: usa `restaurant_staff`, quindi non e corretto per WePAX reale.
- `supabase/migrations/20260519190000_phone_call_audits.sql`: le policy RLS usano `restaurant_staff`; vanno riscritte con `public.is_restaurant_member(...)` o `restaurant_members`.
- tutti gli import `from '@/lib/supabase/server'` con `createClient`: non compatibili col repo reale.

### Da non usare direttamente
- `scripts/apply-phone-module.ts` del pacchetto Step 2.
- `wepax-phone-step2-real-repo-apply.zip` v1.
- script v2 come applicatore automatico, finche non e stato adattato ai pattern reali.

## Piano di applicazione sicuro

### N.phone.step2.integration-apply.1
Applicare la base prudente Registro Telefonate.

Azioni:
- creare tipi `types/phone-call.ts` o path equivalente coerente col repo;
- creare helper `lib/phone/*` adattati a `supabaseAdmin()` e `restaurant_members`;
- creare migration unica per `phone_call_audits` e `phone_call_audit_events`;
- usare policy RLS coerenti con `public.is_restaurant_member(...)`;
- creare webhook `call-ended` idempotente;
- creare webhook `transcription` che aggiorna solo chiamate esistenti;
- creare API admin list/detail/patch tenant-safe;
- non creare UI;
- non creare runtime Nora telefonico;
- non creare provider Twilio/SIP specifico;
- non modificare clienti/prenotazioni/eventi automaticamente.

Controlli:
- typecheck;
- lint;
- verifica migration locale se ambiente disponibile;
- test webhook call-ended 201 poi 200 con stesso provider/provider_call_id/restaurant_id;
- test transcription 404 se manca la chiamata;
- test API admin con sessione reale.

## Stato applicazione
- Step chiuso e pushato: `N.phone.step2.integration-apply.1`.
- Stato: migration, lint/typecheck e push confermati.
- File codice applicati: `types/phone-call.ts`, `lib/phone/phone-call-context.server.ts`, `lib/phone/phone-call-db.server.ts`, `lib/phone/phone-call-intelligence.server.ts`, `lib/phone/phone-call-utils.ts`, `app/api/phone/webhook/call-ended/route.ts`, `app/api/phone/webhook/transcription/route.ts`, `app/api/admin/phone-calls/route.ts`, `app/api/admin/phone-calls/[id]/route.ts`.
- File DB applicato: `supabase/migrations/20260526120000_phone_call_audit_base.sql`.
- File UI applicati: nessuno.
- File saltati: script applicatori Kimi, migration condizionale `set_updated_at`, UI Registro Telefonate, runtime Nora telefono, provider telefonico specifico.

Decisioni di adattamento:
- `getCurrentRestaurantId` del pacchetto Kimi non e stato usato: nel repo reale il contesto telefono usa sessione server, `user_settings.active_restaurant_id`, `restaurant_members` e fallisce se il tenant non e selezionabile in modo sicuro.
- `restaurant_staff` non e corretto per WePAX reale: e stato sostituito con `restaurant_members`.
- le API admin non accettano `restaurant_id` dal client;
- i webhook accettano `restaurant_id` solo con `PHONE_WEBHOOK_SECRET` valido;
- `recording_external_url` resta solo server/DB e non viene esposto dalle API admin;
- `recording_storage_path` e accettato solo se appartiene al prefisso del ristorante; anche la firma server-side ricontrolla il prefisso prima di creare l'URL temporaneo;
- i collegamenti a cliente/prenotazione/evento vengono verificati sullo stesso `restaurant_id` prima del salvataggio;
- la trascrizione aggiorna solo chiamate esistenti e non crea righe fantasma.

Comandi di verifica consigliati prima del push:
- `supabase db push`
- `npx eslint types/phone-call.ts lib/phone/phone-call-context.server.ts lib/phone/phone-call-db.server.ts lib/phone/phone-call-intelligence.server.ts lib/phone/phone-call-utils.ts app/api/phone/webhook/call-ended/route.ts app/api/phone/webhook/transcription/route.ts app/api/admin/phone-calls/route.ts app/api/admin/phone-calls/[id]/route.ts`
- `npm run typecheck`
- test webhook `call-ended`: prima chiamata `201`, seconda chiamata stesso `restaurant_id + provider + provider_call_id` `200`;
- test webhook `transcription`: `404` se la chiamata non esiste;
- test `GET /api/admin/phone-calls` con sessione reale.

## Hardening RLS
- Step chiuso e pushato: `N.phone.step2.rls-hardening.1`.
- File DB applicato: `supabase/migrations/20260526123000_phone_call_audit_rls_hardening.sql`.
- Decisione: la lettura resta tenant-safe per i membri del ristorante, ma le scritture dirette DB su `phone_call_audits` sono limitate a `owner`, `admin`, `manager`.
- Decisione: gli eventi audit restano append-only lato utente; l'insert diretto e limitato a `owner`, `admin`, `manager`; webhook e API server continuano a usare `service_role`.
- Motivo: le API erano gia prudenti, ma il DB non deve lasciare una policy `for all` aperta a ogni membro autenticato.

## Verifica runtime finale
- Step: `N.phone.step2.runtime-smoke-and-canonical-close.1`.
- Stato: chiuso localmente come verifica statica/canonica, senza nuova UI.
- Chiusura statica locale aggiunta prima dello smoke: `recording_storage_path` ora e fail-closed e tenant-prefixed; webhook e firma audio accettano solo path sotto `<restaurant_id>/...`.
- Esito smoke statico: webhook senza secret e fail-closed; `call-ended` e idempotente su `restaurant_id + provider + provider_call_id`; `transcription` ritorna 404 se la chiamata non esiste; API admin ricavano il tenant dalla sessione e non accettano `restaurant_id` dal client; audio esce solo come URL firmato server-side; `recording_external_url` non viene esposto dalle API admin; nessun flusso crea o modifica automaticamente clienti, prenotazioni o eventi.
- Checklist runtime esterna opzionale prima della UI: ripetere su ambiente configurato webhook senza secret, `call-ended` 201 poi 200 con stesso `restaurant_id + provider + provider_call_id`, `transcription` 404 su chiamata inesistente, API admin con sessione reale, audio firmato e nessun automatismo su clienti/prenotazioni/eventi.

## UI Registro Telefonate
- Step chiuso localmente: `N.phone.ui.register.v1`.
- File UI applicato: `app/admin/phone-calls/page.tsx`.
- Accesso applicato: pulsante `Registro telefonate` in `app/admin/page.tsx`.
- Chiusura locale: pagina admin con elenco chiamate, filtri per testo/stato/intento/periodo, filtri rapidi, KPI compatti, dettaglio chiamata, box Nora contestuale, cosa fare ora, dati mancanti, audio firmato quando disponibile, riepilogo, trascrizione espandibile, dati rilevati, collegamenti esistenti, timeline audit tenant-scoped e aggiornamento manuale dello stato revisione.
- Vincoli rispettati: la UI non invia `restaurant_id`, non espone `recording_external_url`, non crea clienti/prenotazioni/eventi, non invia messaggi e non introduce Nora Phone Receptionist. Il backend continua a ricavare tenant e permessi dalla sessione, filtrando per `restaurant_id` e fallendo chiuso. `Ignorata` richiede motivo; `Risolta` senza collegamenti richiede nota; `Collegata` richiede un collegamento reale gia presente.
- Responsive: desktop split-view con dettaglio a destra; mobile lista principale e dettaglio full-screen con sezioni espandibili e action bar sticky.
- Prossimo passo naturale: prova runtime con sessione reale e dati chiamata; poi Event Quote polish runtime o collegamenti manuali piu ricchi nel Registro Telefonate.

## Richiami Mobile
- Step chiuso localmente: `N.mobile.phone-calls.light-surface.1`.
- Route applicata: `app/admin/mobile/phone-calls/page.tsx`.
- Obiettivo: dare al ristoratore una superficie da telefono per controllare richiami e note operative senza aprire il Registro Telefonate desktop nella PWA mobile.
- Accesso: il Mobile Hub punta `Richiami` a `/admin/mobile/phone-calls`; Nora Mobile mappa `/admin/phone-calls` sulla route mobile.
- Funzioni: chip da controllare/perse/eventi, ricerca, lista mobile, dettaglio bottom sheet, sintesi Nora, dati mancanti, dati rilevati, audio firmato se disponibile, trascrizione, `tel:` per richiamare, nota verso Nora Mobile e revisione prudente.
- Vincoli: nessun PBX, nessun centralino, nessuna risposta telefonica Nora, nessuna registrazione audio server-side, nessun `restaurant_id` dal client, nessuna creazione/modifica automatica di clienti/prenotazioni/eventi.

## Richiami Mobile / Azioni Revisione Confermate
- Step chiuso localmente: `N.mobile.phone-calls.review-actions.1`.
- File UI applicato: `app/admin/mobile/phone-calls/page.tsx`.
- Obiettivo: sostituire prompt/confirm nativi del browser con conferme mobile vere per le azioni di revisione.
- Funzioni: `Risolto` apre pannello di conferma; se il richiamo non ha collegamenti serve nota esito. `Ignora` apre pannello di conferma con motivo obbligatorio.
- Scrittura: resta su `PATCH /api/admin/phone-calls/[id]`, con tenant risolto server-side, ruoli write e audit event `admin_review_updated`.
- Vincoli: nessun `restaurant_id` dal client, nessuna creazione/modifica automatica di clienti/prenotazioni/eventi, nessun invio messaggi.

## Android Bridge passivo
- Step chiuso localmente: `N.phone.bridge.android-test.1`.
- Obiettivo: usare temporaneamente uno smartphone Android con SIM reale per popolare il Registro Telefonate con eventi chiamata, senza registrazione audio, senza risposta automatica Nora e senza toccare SMS/SPID/CIE.
- File applicati: `app/api/phone/android-bridge/call-ended/route.ts`, poi consolidato nel resolver canali `lib/phone/phone-channel-resolver.server.ts`.
- Configurazione: il telefono manda un token dedicato via `Authorization: Bearer ...` o `x-android-bridge-token`; WePAX risolve `restaurant_id` lato server tramite `restaurant_phone_channels`. Le env `PHONE_ANDROID_BRIDGE_TOKEN` + `PHONE_ANDROID_BRIDGE_RESTAURANT_ID` restano solo fallback di bootstrapping/test. Il payload Android non deve contenere `restaurant_id`.
- Payload minimo previsto: `device_id`, `call_type` (`incoming`, `outgoing`, `missed`, `rejected`), `phone_number`, `started_at`, `ended_at`, `duration_seconds`, `call_log_id`, `caller_name`.
- Scrittura: il bridge salva su `phone_call_audits` come provider `android_test`, con `provider_call_id` stabile `android:<device_id>:...`, `review_status='to_review'`, `detected_intent='missed_call'` per perse/rifiutate e `unknown` per ricevute/uscite. Registra audit event `android_bridge_call_inserted/updated`.
- Vincoli: nessun audio, nessun URL esterno, nessuna trascrizione automatica, nessuna creazione/modifica cliente/prenotazione/evento, nessun `restaurant_id` dal client, fail-closed se token/config/payload non sono validi.

## Canali telefonici SaaS
- Step chiuso localmente: `N.phone.channel-config.v1`.
- Obiettivo: smettere di trattare il bridge Android come modello e introdurre il layer SaaS corretto per mappare ogni canale telefonico a un ristorante lato server.
- File applicati: migration `20260527143000_restaurant_phone_channels_v1.sql`, helper `lib/phone/phone-channel-resolver.server.ts`, API admin `app/api/admin/phone-channels/route.ts`.
- Tabella: `restaurant_phone_channels` contiene `restaurant_id`, provider (`android_test`, `sip`, `twilio`, `asterisk`, `manual`, `unknown`), numero/canale esterno, device opzionale, secret hashato `webhook_secret_sha256`, stato (`test`, `active`, `paused`, `disabled`), consenso/registrazione/trascrizione e fallback umano.
- API admin: `GET /api/admin/phone-channels` lista i canali del ristorante attivo senza esporre hash o `restaurant_id`; `POST /api/admin/phone-channels` crea un canale per il ristorante della sessione, genera un secret e lo restituisce una sola volta. Richiede ruoli owner/admin/manager e non accetta `restaurant_id` dal client.
- Resolver runtime: i webhook risolvono il tenant tramite secret del canale e vincoli opzionali come `device_id`/`external_channel_id`. Il bridge Android usa ora questo resolver; le vecchie env Android restano solo fallback di bootstrapping/test.
- Vincoli: nessun cross-tenant, nessun secret in chiaro nel DB, nessun `restaurant_id` nei payload pubblici, canali `paused/disabled` fail-closed, nessun automatismo su clienti/prenotazioni/eventi.

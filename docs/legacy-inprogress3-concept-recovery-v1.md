# Legacy INPROGRESS3 Concept Recovery V1

## Scopo

Questo documento registra cosa recuperare come idea dal vecchio archivio locale:

`C:\Users\Pc2\Desktop\NUOVA APP\INPROGRESS3-GPT - Copia.zip`

Il contenuto legacy non va importato nel repository WePAX.

Regola:
- nessun codice copiato;
- nessun file legacy copiato;
- nessuna chiave, token, URL Supabase, API meteo o dominio storico recuperato;
- nessuna logica tenant-less;
- nessun PIN o localStorage come sicurezza;
- nessun restore/import client-side;
- solo traduzione concettuale dentro architettura WePAX tenant-safe, server-first, fail-closed e auditabile.

## File letti

Lettura diretta dallo zip, senza import nel repo:
- `assets/js/form-eventi-UPGRADED.js`;
- `assets/js/plantina-permanenza-layout.js`;
- `assets/js/backup-system.js`;
- `assets/solstitium-qrcode-vercel/preview/[file].js`;
- `assets/js/weather-module-FIXED.js`;
- `manifest.json`.

## Stato del legacy

Il progetto storico era utile come intuizione prodotto, ma non come base tecnica.

Problemi non recuperabili:
- valori hardcoded per aree, menu evento, prezzi, pax e acconti;
- chiavi/API e URL lato client;
- dominio e storage esposti direttamente;
- logica senza `restaurant_id`;
- restore dati dal browser;
- file JS all-in-one e non typed;
- timer continui nel client;
- sicurezza affidata a frontend/localStorage/PIN;
- nessun RLS, audit o separazione tenant.

## Idee da recuperare

### 1. Event Quote Engine V1

Fonte concettuale:
- `form-eventi-UPGRADED.js`.

Idea utile:
- tipi evento;
- aree con pax min/max;
- menu evento;
- prezzo adulto/bambino;
- acconto;
- warning capacita area;
- riepilogo preventivo.

Traduzione WePAX:
- leggere aree reali da `restaurant_areas`, mai hardcoded;
- leggere richieste da `event_inquiries`;
- usare menu evento/archivio piatti WePAX quando disponibili;
- trattare prezzo, acconto, allergeni, disponibilita e invio cliente come azioni da confermare;
- Nora prepara bozza e ordine di servizio interno, ma non invia e non pubblica senza conferma;
- Director segnala capacita, dati mancanti e criticita.

Step futuro consigliato:
- `N.events.quote.engine.v1`.

Perimetro minimo:
- normalizzatore preventivo evento tenant-safe;
- calcolo bozza adulti/bambini;
- warning area/capienza;
- riepilogo interno;
- output per builder preventivo e ordine di servizio.

Da non fare nel primo step:
- nuova tabella se i dati esistenti bastano;
- invio WhatsApp/email automatico;
- prezzi definitivi senza conferma;
- menu evento hardcoded.

### 2. Cockpit Table Stay Timer V1

Fonte concettuale:
- `plantina-permanenza-layout.js`.

Idea utile:
- permanenza tavolo dopo check-in;
- ora arrivo;
- durata occupazione;
- warning operativo per sala, Nora e Director.

Stato WePAX reale:
- esistono `table_occupancy.check_in_time`, `fully_seated`, `fully_seated_at`;
- esistono helper in `lib/supabase-tables.ts` per durata e permanenza estesa;
- Nora legge gia tavoli/check-in in alcuni flussi front office.

Traduzione WePAX:
- calcolare durata server/client da `check_in_time`;
- soglie configurabili per tenant o fallback prudente;
- segnale visibile in mappa/cockpit senza timer costoso server-side;
- Nora/Director usano il segnale come rischio operativo, non come ordine automatico al cliente.

Step futuro consigliato:
- `N.cockpit.table-stay-signals.v1`.

Perimetro minimo:
- derivare `stay_minutes`;
- etichetta sala: normale, da controllare, lunga permanenza;
- blocco Nora/Director: tavoli fermi da troppo, turnover a rischio;
- nessun push esterno automatico.

### 3. Staff Export / Print Center V1

Fonte concettuale:
- `backup-system.js`.

Idea utile:
- export/stampa liste servizio;
- stampa check-in;
- riepiloghi operativi.

Da scartare:
- backup/restore client-side;
- import dati dal browser;
- localStorage come archivio operativo;
- ripristino record senza audit.

Traduzione WePAX:
- centro stampe/export governato;
- server route tenant-safe;
- output PDF/CSV/DOCX solo da dati normalizzati;
- log/audit quando il documento contiene dati operativi o cliente;
- lingua da ristoratore, non dump tecnico.

Step futuro consigliato:
- `W.ops.print-center.v1`.

Prime superfici candidate:
- lista servizio giornaliera;
- check-in/arrivi;
- ordini di servizio;
- briefing/debrief;
- riepilogo eventi/preventivi.

### 4. QR Preview Safe Page V1

Fonte concettuale:
- `solstitium-qrcode-vercel/preview/[file].js`.

Idea utile:
- pagina pulita di preview QR per WhatsApp/link;
- anteprima mobile-friendly.

Da scartare:
- URL storage pubblico grezzo;
- dominio tecnico;
- UUID o filename esposti;
- redirect a progetto separato.

Stato WePAX reale:
- Menu del Locale ha gia link stabile `/r/[restaurantSlug]/menu`;
- QR Menu e lato admin e punta al link stabile;
- QR check-in esiste nei flussi prenotazione/notifica.

Traduzione WePAX:
- preview QR solo tramite rotta WePAX;
- token o slug sicuro, mai storage URL grezzo;
- nessun riferimento admin nella pagina cliente;
- pagine distinte per menu pubblico, check-in e futuri link staff/riordini.

Step futuro consigliato:
- `W.public-links.safe-preview.v1`.

### 5. Weather Operational Signals V1

Fonte concettuale:
- `weather-module-FIXED.js`.

Idea utile:
- meteo come segnale operativo;
- pioggia, vento, piano B, aree esterne;
- avvisi Nora/Director su eventi e servizio.

Da scartare:
- API key meteo nel frontend;
- coordinate hardcoded;
- chiamate dirette client-side al provider;
- meteo come dato assoluto senza data/area/evento.

Stato WePAX reale:
- lo schema contiene `weather_integration`;
- Nora/Director hanno gia concetto di segnali operativi e goal/check.

Traduzione WePAX:
- provider meteo solo server-side;
- configurazione per tenant/locale;
- cache e soglie;
- segnale collegato a aree esterne, eventi e servizio;
- Nora propone piano B, staffing e preparazione sala, non cambia prenotazioni o messaggi cliente senza conferma.

Step futuro consigliato:
- `N.weather.operational-signals.v1`.

### 6. PWA Staff Mode V1

Fonte concettuale:
- `manifest.json`.

Idea utile:
- modalita installabile per staff/tablet sala.

Traduzione WePAX:
- futura surface staff separata dall'esperienza owner;
- permessi stretti per ruolo;
- accesso a comunicazioni operative, ordini di servizio, riordini e HACCP;
- Nora staff non uguale a Nora proprietario.

Step futuro consigliato:
- `W.staff.pwa-mode.v1`.

## Priorita consigliata

Ordine pragmatico:
1. `N.events.quote.engine.v1`: alto impatto su preventivi/eventi e gia collegato al lavoro corrente su ordini di servizio.
2. `N.cockpit.table-stay-signals.v1`: usa dati gia presenti e migliora sala/Director senza nuove integrazioni.
3. `W.ops.print-center.v1`: utile ma da tenere server-side e governato.
4. `N.weather.operational-signals.v1`: utile per eventi/esterni, ma richiede provider, env e policy costi.
5. `W.public-links.safe-preview.v1`: in parte gia coperto da QR/menu stabile; va aperto solo se emerge un caso check-in/WhatsApp specifico.
6. `W.staff.pwa-mode.v1`: strategico, ma dopo comunicazioni/staff surface.

## Decisione

L'archivio INPROGRESS3-GPT diventa fonte storica di idee, non dipendenza.

WePAX resta:
- tenant-first;
- server-first;
- deterministic-first;
- fail-closed;
- con `restaurant_id` ovunque;
- con Nora e Director come lettori/registi dei segnali, non come scorciatoia sopra codice legacy.

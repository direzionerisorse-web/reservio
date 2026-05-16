# Menu del Locale / Piano Pubblicazione V1

## Stato
- Step base: `N.menu.local.public.plan.1`
- Stato piano: chiuso.
- Stato schema: `N.menu.local.public.schema.1` chiuso.
- Stato API admin: `N.menu.local.public.actions.1` chiuso verde.
- Stato UI admin: `N.menu.local.public.admin_ui.1` chiuso verde.
- Data ultimo aggiornamento: 2026-05-16
- Repo: `MasterPro-73/reservio`, branch `main`
- Regola madre: un menu non e mai pubblico solo perche esiste. Diventa pubblico solo dopo azione esplicita di pubblicazione e solo se la scrittura DB passa davvero.

## Stato Reale Del Repo
- Tabella attuale: `public.restaurant_menus`.
- Modello V1: `restaurant_menus.sections` JSONB.
- `publication_status` e il campo autorevole per il pubblico.
- `status` resta campo editoriale/archivio.
- Esistono a schema: `publication_status`, `public_token`, `public_slug`, `published_at`, `unpublished_at`, `last_publication_check_at`, `publication_warnings`, `publication_blockers`, `public_version`.
- Esistono API admin per controllo, preparazione, pubblicazione, sospensione e rigenerazione link.
- Esiste UI admin in `/admin/menu` per usare le azioni di pubblicazione.
- Non esistono ancora route pubbliche menu, pagina `/m/[publicToken]`, QR runtime o API pubblica menu.
- Gli allegati originali in `restaurant_files` sono privati e non devono diventare pubblici automaticamente.

## Commit Rilevanti
- `d6189a1` docs(menu): define public menu publication plan
- `b3f7c32` feat(menu): add public publication schema
- `7fdf68d` feat(menu): add publication helper
- `50ef393` feat(menu): expose publication patch type
- `ca5ca9a` feat(menu): add admin menu access helper
- `4adb705` fix(menu): keep publication db errors operational
- `84fb019` feat(menu): add publication check action
- `35f6eea` feat(menu): add publication ready action
- `f0de256` feat(menu): add publication publish action
- `7695ea1` feat(menu): add publication pause action
- `12b0ebb` feat(menu): add publication token regeneration action
- `15adac4` feat(menu): add admin publication controls

## Stati Di Pubblicazione
- `draft`: bozza interna. Visibile al cliente: no.
- `ready`: pronta e controllata, ma non pubblicata. Visibile al cliente: no.
- `published`: carta pubblica attiva. Visibile al cliente: si, solo quando il runtime pubblico esistera.
- `paused`: temporaneamente sospesa. Visibile al cliente: no.
- `archived`: storica/non usata. Visibile al cliente: no.
- Regola: solo `publication_status = 'published'` abilita il pubblico. Nessun altro stato apre contenuti cliente.

## Campi Schema V1
- `publication_status text not null default 'draft'`
- `public_slug text null`
- `public_token text null`
- `published_at timestamptz null`
- `unpublished_at timestamptz null`
- `last_publication_check_at timestamptz null`
- `publication_warnings jsonb not null default '[]'::jsonb`
- `publication_blockers jsonb not null default '[]'::jsonb`
- `public_version integer not null default 1`

Vincoli applicati:
- check su `publication_status in ('draft','ready','published','paused','archived')`.
- unique parziale su `public_token` quando non nullo/vuoto.
- unique parziale su `(restaurant_id, public_slug)` quando `public_slug` non nullo/vuoto.
- index su `(publication_status, public_token)`.
- index su `(restaurant_id, publication_status, updated_at desc)`.
- se `status='archived'`, allora `publication_status='archived'`.
- se `publication_status='published'`, allora `status <> 'archived'`.

## Admin Publication Actions V1
Step chiuso verde: `N.menu.local.public.actions.1`.

File consolidati:
- `lib/restaurant-menu/restaurant-menu-publication.ts`
- `lib/restaurant-menu/restaurant-menu-admin-access.ts`
- `app/api/admin/menu/[id]/publication/check/route.ts`
- `app/api/admin/menu/[id]/publication/ready/route.ts`
- `app/api/admin/menu/[id]/publication/publish/route.ts`
- `app/api/admin/menu/[id]/publication/pause/route.ts`
- `app/api/admin/menu/[id]/publication/regenerate-token/route.ts`

Regole implementate:
- sessione e membership obbligatorie;
- scrittura solo `owner/admin/manager`;
- `restaurant_id` obbligatorio;
- errori DB non esposti grezzi;
- gestione interna `duplicate_public_reference`;
- `check` salva avvisi/bloccanti ma non cambia `publication_status`;
- `ready` blocca carte archiviate;
- `publish` blocca carte archiviate, usa checklist fail-closed, genera token/slug e ritenta su duplicati;
- `pause` blocca carte archiviate e non cancella token;
- `regenerate-token` cambia solo token/versione e non pubblica.

## Admin UI Pubblicazione V1
Step chiuso verde: `N.menu.local.public.admin_ui.1`.

File consolidato:
- `app/admin/menu/page.tsx`

Aggiunto nella UI admin `/admin/menu`:
- stati visibili: `Bozza`, `Pronta`, `Pubblicata`, `Sospesa`, `Archiviata`;
- azioni: `Controlla carta`, `Segna pronta`, `Pubblica`, `Sospendi`, `Rigenera link`;
- messaggi operativi: `Da sistemare`, `Da controllare`;
- blocco carta non salvata: `Salva la carta prima di prepararla per i clienti.`;
- blocco carta archiviata: `Carta archiviata: non può essere preparata per i clienti.`;
- nessun pulsante `Copia link` finche `/m/[token]` non esiste;
- nessun termine tecnico visibile tipo warning/blocker/payload/token/runtime/status;
- aggiornamento UI solo dopo risposta API riuscita con menu aggiornato.

## Checklist Pubblicazione
Una carta puo diventare pubblica solo se supera una checklist minima.

Bloccanti attuali:
- ristorante valido;
- carta selezionata;
- nome menu presente;
- carta non archiviata;
- almeno una sezione leggibile;
- almeno una voce leggibile;
- nessuna sezione pubblicabile vuota;
- nessuna voce pubblicabile con nome vuoto;
- nessun riferimento a file privati nel contenuto pubblico;
- azione esplicita di pubblicazione da ruolo autorizzato;
- token e slug pubblici generati o confermati.

Avvisi attuali non bloccanti:
- allergeni mancanti;
- foto mancanti;
- descrizioni mancanti;
- prezzi mancanti o da controllare.

Nota futura: valutare in blocco separato se prezzi mancanti e allergeni mancanti debbano diventare bloccanti invece di semplici avvisi.

## Link Pubblici
Link bello candidato:
- `/r/[restaurantSlug]/menu`
- `/r/[restaurantSlug]/menu/[menuSlug]`

Link tokenizzato candidato:
- `/m/[publicToken]`

Regole:
- la rotta admin non deve mai essere link pubblico;
- la rotta eventi/preventivi non deve mai diventare link Menu del Locale;
- il QR dovra puntare solo a una rotta pubblica menu;
- `public_token` deve essere revocabile e rigenerabile;
- `public_slug` e leggibile ma non autorizza da solo la pubblicazione.

## API Pubblica Fail-Closed Da Fare
Step futuro: `N.menu.local.public.runtime.1`.

La lettura pubblica dovra riuscire solo se:
- `publication_status = 'published'`;
- `status <> 'archived'`;
- `public_token` valido;
- ristorante attivo;
- menu valido per data corrente se in futuro esistono `valid_from` / `valid_to`.

La risposta pubblica non dovra includere:
- `source_file_id`;
- `source_file_name`;
- allegati originali;
- storage path privati;
- signed URL admin;
- meta interne;
- campi audit;
- dati di altri tenant.

Se manca anche una sola condizione, rispondere fail-closed.

## Pagine Pubbliche E Messaggi Cliente Da Fare
Percorsi candidati:
- `/m/[publicToken]`
- `/r/[restaurantSlug]/menu`
- `/r/[restaurantSlug]/menu/[menuSlug]`

Messaggi cliente suggeriti:
- Token inesistente o non valido:
  - Titolo: `Menu non disponibile`
  - Testo: `Il link non e valido o non e piu attivo.`
- Menu sospeso o non pubblicato:
  - Titolo: `Menu momentaneamente non disponibile`
  - Testo: `Il locale sta aggiornando la carta. Chiedi al personale la versione aggiornata.`
- Menu pubblicato ma senza voci pubblicabili:
  - Titolo: `Menu in aggiornamento`
  - Testo: `La carta sara disponibile a breve.`

## QR Da Fare
- `Prepara QR` resta separato da `Pubblica`.
- Il QR puo essere preparato solo dopo runtime pubblico.
- Se il menu non e pubblicato, il QR deve aprire una pagina gentile non disponibile.
- Rigenerare token deve invalidare il QR precedente.
- Copia link e QR devono chiarire se il menu e pubblicato o no.

## Allegati Pubblici
File sorgenti privati:
- DOCX importato;
- Excel listino;
- PDF menu originale;
- file allegato da Nora.

Regola: sempre privati, mai pubblici automaticamente.

Immagini pubblicabili future:
- foto piatto;
- foto cocktail;
- foto bottiglia.

Devono essere marcate esplicitamente per uso pubblico menu.

## Relazione Con `status`
- `status` resta campo editoriale/archivio V1.
- `publication_status` e il campo autorevole per il pubblico.
- Se `status='archived'`, `publication_status` deve essere `archived` o comunque non pubblico.
- Se `publication_status='published'`, `status` non deve essere `archived`.
- Non usare solo `status='published'` per decidere visibilita cliente.

## Prossimi Step Implementativi
1. `N.menu.local.public.runtime.1`
   - API pubblica menu + pagina `/m/[token]`, fail-closed.
   - Nessun allegato privato.
   - Nessun QR ancora.
2. `N.menu.local.public.qr.1`
   - QR/link pubblico dalla UI admin, solo dopo runtime pubblico.
3. `N.menu.local.public.checklist.2`
   - Valutare prezzi/allergeni come bloccanti.
4. `N.menu.local.public.admin_ui.2`
   - Rifinitura UI e copia link solo quando `/m/[token]` esiste.
5. `N.menu.local.public.assets.1`
   - Strategia immagini pubbliche piatti/cocktail/vini.

## Regole Da Non Violare
- Nessun menu pubblico solo perche esiste.
- Nessuna bozza pubblica.
- Nessun allegato privato pubblico.
- Nessuna rotta admin condivisa come link cliente.
- Nessuna rotta eventi/preventivi usata per Menu del Locale.
- Nessun claim UI tipo pubblicato se la scrittura DB o la checklist fallisce.
- Fail-closed sempre.
- Nessun `Copia link` finche `/m/[token]` non esiste.
- Nessun QR runtime prima del runtime pubblico.

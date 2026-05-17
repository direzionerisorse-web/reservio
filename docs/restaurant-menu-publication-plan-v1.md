# Menu del Locale / Piano Pubblicazione V1

## Stato
- Step base: `N.menu.local.public.plan.1`
- Stato piano: chiuso.
- Stato schema: `N.menu.local.public.schema.1` chiuso.
- Stato API admin: `N.menu.local.public.actions.1` chiuso verde.
- Stato UI admin: `N.menu.local.public.admin_ui.1` chiuso verde.
- Stato runtime pubblico: esistente e funzionante.
- Stato UI pubblica finale V1: `N.menu.local.public.ui.2-final` chiuso verde.
- Stato azione WhatsApp pubblica: `N.menu.local.public.ui.whatsapp.1` chiuso verde.
- Stato strumenti admin link pubblico: `N.menu.local.public.admin_ui.2` chiuso verde.
- Stato link stabile pubblico: `N.menu.local.public.stable_url.1` chiuso verde.
- Stato QR menu lato admin: `N.menu.local.public.qr.1` chiuso verde.
- Data ultimo aggiornamento: 2026-05-17
- Repo: `MasterPro-73/reservio`, branch `main`
- Regola madre: un menu non e mai pubblico solo perche esiste. Diventa pubblico solo dopo azione esplicita di pubblicazione e solo se la scrittura DB passa davvero.

Il modulo Menu del Locale non e dichiarato definitivamente chiuso: restano step futuri separati per rifiniture admin, asset pubblici, Nora Menu, Menu Intelligence Layer / Menu del Locale V2 ed evoluzioni successive.

## Stato Reale Del Repo
- Tabella attuale: `public.restaurant_menus`.
- Modello V1: `restaurant_menus.sections` JSONB.
- `publication_status` e il campo autorevole per il pubblico.
- `status` resta campo editoriale/archivio.
- Esistono a schema: `publication_status`, `public_token`, `public_slug`, `published_at`, `unpublished_at`, `last_publication_check_at`, `publication_warnings`, `publication_blockers`, `public_version`.
- Esistono API admin per controllo, preparazione, pubblicazione, sospensione e rigenerazione link.
- Esiste UI admin in `/admin/menu` per usare le azioni di pubblicazione.
- Esistono runtime pubblico e pagina pubblica tokenizzata per menu pubblicati.
- Esiste azione WhatsApp nella pagina pubblica quando il telefono del locale e utilizzabile.
- Esistono strumenti admin per aprire e copiare il link della carta pubblicata.
- Esiste il link stabile pubblico `/r/[restaurantSlug]/menu` per QR fisici e materiali stampati.
- Esiste QR SVG lato admin, scaricabile e puntato al link stabile `/r/[restaurantSlug]/menu`.
- Gli allegati originali in `restaurant_files` sono privati e non devono diventare pubblici automaticamente.

## Runtime pubblico esistente
File consolidati:
- `app/api/public/menu/[token]/route.ts`
- `app/m/[token]/page.tsx`
- `app/m/[token]/PublicMenuClient.tsx`
- `app/api/public/restaurants/[slug]/menu/route.ts`
- `app/r/[slug]/menu/page.tsx`

Regole confermate:
- pagina pubblica tokenizzata su `/m/[token]`;
- pagina pubblica stabile su `/r/[restaurantSlug]/menu`;
- lettura pubblica solo se la carta e pubblicata;
- token non valido, slug non valido o carta non disponibile con pagina gentile `Carta non disponibile`;
- nessun allegato originale pubblico;
- nessun token o dato tecnico visibile al cliente;
- bottone `Prenota un tavolo` verso `/r/[slug]`;
- pulsante `WhatsApp` mostrato solo se il numero pubblico del locale e utilizzabile;
- nessun QR nella pagina cliente: il QR e solo lato admin.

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
- `4819265e` fix(menu): align public menu header with horizontal logo
- `6184a194` feat(menu): add admin public link tools
- `0dbb6a76` feat(menu): add whatsapp action to public menu
- `175c050` fix(menu): allow stable public menu slug source
- `a056415` feat(menu): add stable qr svg helper
- `8c1ad96` fix(menu): keep qr function patterns intact
- `0b916f2` feat(menu): show stable qr svg in admin menu

## Stati Di Pubblicazione
- `draft`: bozza interna. Visibile al cliente: no.
- `ready`: pronta e controllata, ma non pubblicata. Visibile al cliente: no.
- `published`: carta pubblica attiva. Visibile al cliente: si, tramite runtime pubblico.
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
- nessun termine tecnico visibile tipo warning/blocker/payload/token/runtime/status;
- aggiornamento UI solo dopo risposta API riuscita con menu aggiornato.

## Strumenti admin carta pubblicata
Step chiuso verde: `N.menu.local.public.admin_ui.2`.

Nome blocco:
- Strumenti admin per usare la carta pubblicata.

Commit noto:
- `6184a194` feat(menu): add admin public link tools

File modificato:
- `app/admin/menu/page.tsx`

Risultato:
- quando la carta e pubblicata e ha link pronto, l'admin vede `Carta pubblica pronta`;
- l'admin vede il percorso pubblico `/m/[token]`;
- pulsante `Apri carta pubblica` solo lato admin;
- pulsante `Copia link` solo lato admin;
- se la carta e pubblicata ma manca il link, compare `Link pubblico non pronto: rigenera il link.`;
- nessun QR in questo step;
- nessuna modifica alla pagina cliente;
- nessuna nuova API.

## UI pubblica finale V1
Step chiuso verde: `N.menu.local.public.ui.2-final`.

Nome blocco:
- Public menu final visual polish.

Commit noto:
- `4819265e` fix(menu): align public menu header with horizontal logo

File modificato:
- `app/m/[token]/PublicMenuClient.tsx`

Risultato:
- UI pubblica menu approvata;
- header compatto;
- logo orizzontale in alto e nome locale proporzionato;
- barra categorie cliccabile e sticky;
- categorie posizionate subito prima del menu testuale;
- corpo menu leggibile;
- menu visibile subito;
- stile ristorante contemporaneo;
- layout mobile leggibile.

Conferme funzionali:
- niente QR nella pagina cliente;
- niente token o dati tecnici visibili al cliente;
- bottone `Prenota un tavolo` verso `/r/[slug]`;
- token non valido con `Carta non disponibile`;
- categorie cliccabili funzionanti.

## Azione WhatsApp pagina pubblica
Step chiuso verde: `N.menu.local.public.ui.whatsapp.1`.

Nome blocco:
- Azione WhatsApp nella pagina pubblica Menu del Locale.

Commit noto:
- `0dbb6a76` feat(menu): add whatsapp action to public menu

File modificato:
- `app/m/[token]/PublicMenuClient.tsx`

Risultato:
- nella pagina pubblica `/m/[token]` e stato aggiunto il pulsante `WhatsApp` accanto a `Chiama`, `Scrivici` e `Prenota un tavolo`;
- il numero usato e `restaurant.phone`, gia presente nel payload pubblico;
- il link WhatsApp viene costruito con numero pulito per `wa.me`;
- se il numero non e utilizzabile, il pulsante non viene mostrato;
- messaggio precompilato: `Buongiorno, vi scrivo dal menu online.`;
- nessuna modifica API;
- nessuna modifica alla pagina admin;
- nessun QR nella pagina cliente;
- nessuna `Copia link` nella pagina cliente;
- nessun dato tecnico visibile al cliente;
- UI pubblica rimane compatta e coerente.

## Link stabile pubblico
Step chiuso verde: `N.menu.local.public.stable_url.1`.

Nome blocco:
- Link stabile pubblico del Menu del Locale.

Commit noto:
- `175c050` fix(menu): allow stable public menu slug source

File consolidati:
- `app/api/public/restaurants/[slug]/menu/route.ts`
- `app/r/[slug]/menu/page.tsx`
- `app/m/[token]/PublicMenuClient.tsx`

Risultato:
- `/r/[restaurantSlug]/menu` apre la carta pubblicata valida del ristorante;
- se non esiste carta pubblicata valida, mostra `Carta non disponibile`;
- il token non viene esposto nel testo visibile al cliente;
- se il ristorante non esiste o non e pubblico, fail-closed;
- se ci sono piu carte pubblicate, la V1 sceglie la piu recente ordinando per `published_at desc`, `updated_at desc`;
- il QR fisico punta al link stabile `/r/[restaurantSlug]/menu`, non direttamente a `/m/[publicToken]`.

## QR menu lato admin
Step chiuso verde: `N.menu.local.public.qr.1`.

Nome blocco:
- QR fisico del Menu del Locale lato admin.

Commit noti:
- `a056415` feat(menu): add stable qr svg helper
- `8c1ad96` fix(menu): keep qr function patterns intact
- `0b916f2` feat(menu): show stable qr svg in admin menu

File consolidati:
- `lib/restaurant-menu/public-menu-qr.ts`
- `app/admin/menu/page.tsx`

Risultato:
- QR SVG generato solo lato admin;
- QR visibile nella scheda della carta pubblicata;
- QR scaricabile come SVG;
- QR puntato sempre al link stabile `/r/[restaurantSlug]/menu`;
- nessun uso del link tecnico/revocabile `/m/[publicToken]` come destinazione del QR fisico;
- nessuna modifica alla pagina cliente;
- nessuna nuova API;
- nessuna migration;
- nessuna dipendenza esterna;
- deploy verificato su `app.wepax.it/admin/menu`;
- test runtime: QR visibile, scaricabile e correttamente apribile sul Menu del Locale.

## Sviluppo futuro stabile: Menu Intelligence Layer / Menu del Locale V2
ChefLogic e prodotti simili possono ispirare solo la logica di prodotto: non copiare layout, testi, naming, flussi, struttura visiva o codice. La traiettoria WePAX deve restare propria: il menu non e un gestionale QR isolato, ma un organo vivo del sistema operativo del ristorante.

Obiettivo futuro:
- evolvere il Menu del Locale da semplice carta pubblica/QR a archivio operativo intelligente dei piatti;
- collegarlo a Nora, Director, eventi, preventivi, allergeni, traduzioni, food cost, foto e pubblicazione pubblica fail-closed;
- mantenere la formula: `WePAX decide. Nora capisce. Il modello esterno rifinisce.`

Ogni piatto dovra poter diventare una scheda viva con:
- nome piatto;
- categoria;
- descrizione cliente;
- descrizione interna cucina;
- ingredienti;
- allergeni suggeriti;
- allergeni confermati dal ristorante;
- prezzo vendita;
- food cost stimato;
- margine stimato;
- foto reale, foto migliorata, foto illustrativa o nessuna foto;
- traduzioni assistite;
- stato bozza, pronto, pubblicato o nascosto;
- uso in carta ristorante, menu eventi, preventivi e QR pubblico.

Regole future per Nora:
- Nora potra aiutare con richieste come `aggiungimi aragosta a 120 euro`, `cambiami il prezzo del tagliere`, `nascondi questo piatto`, `aggiungi allergeni`, `aggiorna la descrizione del piatto`, `prepara un menu festa da 35 euro`;
- ogni modifica sensibile a prezzo, pubblicazione, allergeni o visibilita cliente deve richiedere conferma operativa;
- se la carta e pubblicata, Nora non deve aggiornare cio che vede il cliente senza conferma esplicita;
- niente scorciatoie verso Menu Eventi quando il contenuto appartiene al Menu del Locale.

Regole future per allergeni, traduzioni e foto:
- allergeni fail-closed: Nora puo suggerire, ma il ristorante deve confermare; niente allergeni definitivi senza revisione;
- traduzioni assistite con stato `Da controllare` o `Approvata`;
- foto distinte tra reale, migliorata e illustrativa, evitando promesse visive ingannevoli verso il cliente.

Regole future per QR e pubblicazione:
- il QR fisico usa il link stabile `/r/[restaurantSlug]/menu`;
- in futuro, per carte multiple, si potra valutare `/r/[restaurantSlug]/menu/[menuSlug]`;
- link tokenizzati rigenerabili come `/m/[publicToken]` restano utili per link revocabili, ma non sono il riferimento ideale per materiali stampati;
- bozze non visibili, allegati privati non pubblici, menu non pubblicato con pagina cliente chiara e sicura;
- separazione netta tra admin, eventi/preventivi e pagina cliente.

Regole future per Director:
- Director potra usare food cost, margine e popolarita piatti per suggerire piatti da evidenziare, piatti da tenere solo per eventi, piatti con margine basso e menu consigliati per eventi/preventivi;
- questi suggerimenti devono restare spiegabili, tenant-safe e basati su dati reali del locale.

Nota continuita Codex:
- quando Codex torna operativo deve leggere questo blocco prima di proporre nuove patch sul Menu;
- non deve limitarsi alla pubblicazione QR V1;
- deve tenere presente la traiettoria `Menu Intelligence Layer / Menu del Locale V2` come evoluzione futura, senza implementarla prematuramente.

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
Link tokenizzato attivo e revocabile:
- `/m/[publicToken]`

Link stabile per QR fisico:
- `/r/[restaurantSlug]/menu`

Link bello candidato futuro per carte multiple:
- `/r/[restaurantSlug]/menu/[menuSlug]`

Regole:
- la rotta admin non deve mai essere link pubblico;
- la rotta eventi/preventivi non deve mai diventare link Menu del Locale;
- il QR punta al link stabile del menu, non al token rigenerabile;
- `public_token` deve essere revocabile e rigenerabile;
- `public_slug` e leggibile ma non autorizza da solo la pubblicazione.

## QR lato admin
- `Scarica QR SVG` resta separato da `Pubblica`.
- Il QR compare solo su carta pubblicata e link stabile pronto.
- Il QR fisico punta a `/r/[restaurantSlug]/menu`.
- Se il menu non e pubblicato, non viene presentato come QR utilizzabile.
- Rigenerare token non rompe il QR fisico stabile.
- Il QR non viene mostrato nella pagina cliente.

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
1. `N.menu.local.public.checklist.2`
   - valutare prezzi/allergeni come bloccanti.
2. `N.menu.local.public.assets.1`
   - strategia immagini pubbliche piatti/cocktail/vini.
3. `N.menu.local.nora.1`
   - Nora classifica, propone, chiede conferma e salva nel Menu del Locale senza scorciatoie Eventi.
4. `N.menu.local.admin.usability.1`
   - alleggerire visivamente `/admin/menu` e rendere piu chiari i blocchi operativi.
5. `N.menu.local.intelligence_layer.1`
   - progettazione Menu Intelligence Layer / Menu del Locale V2, senza implementazione prematura.

## Regole Da Non Violare
- Nessun menu pubblico solo perche esiste.
- Nessuna bozza pubblica.
- Nessun allegato privato pubblico.
- Nessuna rotta admin condivisa come link cliente.
- Nessuna rotta eventi/preventivi usata per Menu del Locale.
- Nessun claim UI tipo pubblicato se la scrittura DB o la checklist fallisce.
- Fail-closed sempre.
- Nessun QR nella pagina cliente.
- Non dichiarare chiuso tutto il modulo Menu finche restano aperti asset, Nora Menu, Menu Intelligence Layer e successive evoluzioni.

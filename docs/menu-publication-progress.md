# Menu Pubblico V1 / Foglio Aggiornamenti Codex

## Scopo
Questo foglio serve ad allineare Codex sul lavoro fatto da GPT e Silvan mentre Codex era fuori uso.

Non e un prompt runtime e non deve essere importato nel codice.

## Repo
- Repository: `MasterPro-73/reservio`
- Branch: `main`
- Progetto locale: `C:\Users\Pc2\Desktop\WEPAX\reservio-restored`

## Regole stabili
- patch minima;
- niente refactor distruttivi;
- tenant-first;
- fail-closed;
- DBRaw -> normalize -> UI safe;
- no fake casts;
- nessun cross-tenant leak;
- linguaggio da ristoratore, non da sviluppatore;
- niente termini tecnici visibili in UI;
- niente runtime MCP dentro Nora senza analisi separata;
- niente dipendenze nuove se non richieste esplicitamente;
- controlli mirati prima, build finale quando il blocco e stabile;
- non toccare `assistant_v7`, `package.json`, migration o runtime non richiesti.

## Stato MCP
Blocco MCP canonico gia chiuso.

Commit canonico MCP:
- `f86d9e7` docs: add WePAX MCP strategy canon

File canonici MCP gia aggiornati:
- `docs/wepax-mcp-strategy-v1.md`
- `docs/nora-operational-master.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-brain-ai-continuity.md`

Nota:
- MCP resta solo documentale/canonico.
- Nessun runtime MCP dentro `app/`, `lib/`, `components/`, `package.json` o config.

## Regola canonica Menu Pubblico V1
- `publication_status` comanda il pubblico.
- `status` resta editoriale/archivio.
- Si pubblica solo se checklist e scrittura DB passano davvero.
- Nessuna bozza pubblica.
- Nessun allegato privato pubblico.
- Fail-closed sempre.

## Commit base Menu Pubblico V1
- `d6189a1` docs(menu): define public menu publication plan
- `b3f7c32` feat(menu): add public publication schema
- `7fdf68d` feat(menu): add publication helper

## Step chiuso verde: N.menu.local.public.actions.1
Admin publication actions V1.

### Commit
- `50ef393` feat(menu): expose publication patch type
- `ca5ca9a` feat(menu): add admin menu access helper
- `4adb705` fix(menu): keep publication db errors operational
- `84fb019` feat(menu): add publication check action
- `35f6eea` feat(menu): add publication ready action
- `f0de256` feat(menu): add publication publish action
- `7695ea1` feat(menu): add publication pause action
- `12b0ebb` feat(menu): add publication token regeneration action

### File consolidati
- `lib/restaurant-menu/restaurant-menu-publication.ts`
- `lib/restaurant-menu/restaurant-menu-admin-access.ts`
- `app/api/admin/menu/[id]/publication/check/route.ts`
- `app/api/admin/menu/[id]/publication/ready/route.ts`
- `app/api/admin/menu/[id]/publication/publish/route.ts`
- `app/api/admin/menu/[id]/publication/pause/route.ts`
- `app/api/admin/menu/[id]/publication/regenerate-token/route.ts`

### Implementato
- helper checklist pubblicazione;
- generazione `public_slug`;
- generazione `public_token`;
- patch per check, ready, publish, pause, regenerate-token;
- guardia admin tenant-safe;
- sessione e membership obbligatorie;
- scrittura solo `owner/admin/manager`;
- `restaurant_id` obbligatorio;
- errori DB non esposti grezzi;
- gestione interna `duplicate_public_reference`;
- route `check` salva avvisi/bloccanti ma non cambia `publication_status`;
- route `ready` blocca carte archiviate;
- route `publish` blocca carte archiviate, fa checklist fail-closed, genera token/slug, retry su duplicati;
- route `pause` blocca carte archiviate e non cancella token;
- route `regenerate-token` cambia solo token/versione, non pubblica.

### Controlli passati
- lint mirati;
- typecheck;
- build.

## Step chiuso verde: N.menu.local.public.admin_ui.1
Admin UI pubblicazione Menu del Locale.

### Commit
- `15adac4` feat(menu): add admin publication controls

### File modificato
- `app/admin/menu/page.tsx`

Conferma:
- e stato toccato solo `app/admin/menu/page.tsx`.

### Implementato nella UI admin `/admin/menu`
- stato visibile carta: `Bozza`, `Pronta`, `Pubblicata`, `Sospesa`, `Archiviata`;
- azioni: `Controlla carta`, `Segna pronta`, `Pubblica`, `Sospendi`, `Rigenera link`;
- messaggi operativi: `Da sistemare`, `Da controllare`;
- blocco carta non salvata: `Salva la carta prima di prepararla per i clienti.`;
- blocco carta archiviata: `Carta archiviata: non può essere preparata per i clienti.`;
- nessun termine tecnico visibile tipo warning, blocker, payload, token, runtime, status;
- aggiornamento UI solo dopo risposta API riuscita con menu aggiornato.

### Test manuale verificato
- Bozza mostra `Controlla carta` / `Segna pronta`;
- `Controlla carta` mostra `Da controllare` senza pubblicare;
- `Segna pronta` porta a `Pronta`;
- `Pubblica` porta a `Pubblicata`;
- `Pubblicata` mostra `Sospendi` / `Rigenera link`;
- non compaiono termini tecnici visibili;
- l'editor import-review si apre ancora.

### Controlli locali passati
- `npx eslint app/admin/menu/page.tsx --max-warnings=0`
- `npm run typecheck`
- `npm run build`

Build locale passato.

Nel build risultano presenti anche:
- `/api/admin/menu/[id]/publication/check`
- `/api/admin/menu/[id]/publication/ready`
- `/api/admin/menu/[id]/publication/publish`
- `/api/admin/menu/[id]/publication/pause`
- `/api/admin/menu/[id]/publication/regenerate-token`

## Step chiuso verde: N.menu.local.public.ui.2-final
Public menu final visual polish.

### Commit noto
- `4819265e` fix(menu): align public menu header with horizontal logo

### File modificato
- `app/m/[token]/PublicMenuClient.tsx`

Conferma:
- e stato toccato solo `app/m/[token]/PublicMenuClient.tsx`.

### Risultato approvato
- UI pubblica menu approvata;
- header compatto;
- logo orizzontale in alto e nome locale proporzionato;
- barra categorie cliccabile e sticky, posizionata subito prima della carta;
- corpo menu leggibile;
- menu consultabile subito;
- stile da carta digitale contemporanea per ristorante;
- layout mobile leggibile.

### Conferme funzionali
- nessun QR;
- nessun dato tecnico visibile al cliente;
- bottone `Prenota un tavolo` verso `/r/[slug]`;
- token non valido gestito con `Carta non disponibile`;
- categorie cliccabili funzionanti.

## Step chiuso verde: N.menu.local.public.ui.whatsapp.1
Azione WhatsApp nella pagina pubblica Menu del Locale.

### Commit noto
- `0dbb6a76` feat(menu): add whatsapp action to public menu

### File modificato
- `app/m/[token]/PublicMenuClient.tsx`

Conferma:
- e stato toccato solo `app/m/[token]/PublicMenuClient.tsx`.

### Risultato approvato
- nella pagina pubblica `/m/[token]` e stato aggiunto il pulsante `WhatsApp` accanto a `Chiama`, `Scrivici` e `Prenota un tavolo`;
- il numero usato e `restaurant.phone`, gia presente nel payload pubblico;
- il link WhatsApp viene costruito con numero pulito per `wa.me`;
- se il numero non e utilizzabile, il pulsante non viene mostrato;
- messaggio precompilato: `Buongiorno, vi scrivo dal menu online.`;
- nessuna modifica API;
- nessuna modifica alla pagina admin;
- nessun QR;
- nessuna `Copia link` nella pagina cliente;
- nessun dato tecnico visibile al cliente;
- UI pubblica ancora compatta e coerente.

## Step chiuso verde: N.menu.local.public.admin_ui.2
Strumenti admin per usare la carta pubblicata.

### Commit noto
- `6184a194` feat(menu): add admin public link tools

### File modificato
- `app/admin/menu/page.tsx`

Conferma:
- e stato toccato solo `app/admin/menu/page.tsx`.

### Risultato approvato
- se la carta e pubblicata e ha link pronto, l'admin vede `Carta pubblica pronta`;
- l'admin vede il percorso pubblico `/m/[token]`;
- pulsante `Apri carta pubblica` disponibile solo lato admin;
- pulsante `Copia link` disponibile solo lato admin;
- se la carta e pubblicata ma il link non e pronto, compare `Link pubblico non pronto: rigenera il link.`;
- nessun QR;
- nessuna modifica alla pagina cliente;
- nessuna nuova API;
- nessun termine tecnico visibile al cliente.

## Step chiuso verde: N.menu.local.public.stable_url.1
Link stabile pubblico del Menu del Locale per QR fisici e materiali stampati.

### Stato
- chiuso verde.

### Commit noto
- `175c050` fix(menu): allow stable public menu slug source

### File consolidati
- `app/api/public/restaurants/[slug]/menu/route.ts`
- `app/r/[slug]/menu/page.tsx`
- `app/m/[token]/PublicMenuClient.tsx`

### Route stabile
- `/r/[restaurantSlug]/menu`

Esempio:
- `/r/solstitium/menu`

### Motivazione
- Il QR fisico non deve puntare a `/m/[publicToken]`, perche il token puo essere rigenerato e rendere inutilizzabili QR gia stampati su carta, segnatavolo, vetrofanie, flyer o supporti sala.
- `/m/[publicToken]` resta link tecnico e revocabile.
- `/r/[restaurantSlug]/menu` diventa il link stabile da stampare e da usare per i futuri QR fisici.

### Comportamento
- se esiste una carta pubblicata valida del locale, la mostra;
- se non esiste una carta pubblicata valida, mostra `Carta non disponibile`;
- se il ristorante non esiste o non e pubblico, fail-closed;
- pubblicazione sempre fail-closed;
- nessun token, dato interno o dettaglio tecnico visibile al cliente;
- nessun QR creato in questo step;
- nessuna modifica a Nora/Director.

### Regola QR futura
- `N.menu.local.public.qr.1` dovra preparare il QR del link stabile `/r/[restaurantSlug]/menu`.
- Il QR fisico non deve usare `/m/[publicToken]` come destinazione principale.

## Runtime pubblico gia esistente e funzionante
- `app/api/public/menu/[token]/route.ts`
- `app/m/[token]/page.tsx`
- `app/m/[token]/PublicMenuClient.tsx`
- `app/api/public/restaurants/[slug]/menu/route.ts`
- `app/r/[slug]/menu/page.tsx`

Regole confermate:
- lettura pubblica solo per carta pubblicata;
- pagina gentile se la carta non e disponibile;
- niente allegati originali pubblici;
- niente dati interni o tecnici mostrati al cliente;
- link stabile per QR fisico: `/r/[restaurantSlug]/menu`.

## Admin pubblicazione gia esistente
Azioni presenti:
- `Controlla carta`
- `Segna pronta`
- `Pubblica`
- `Sospendi`
- `Rigenera link`
- `Apri carta pubblica`
- `Copia link`

Nota:
- il modulo Menu del Locale non va dichiarato chiuso definitivamente.
- E chiusa verde la UI pubblica finale V1.
- E chiusa verde anche l'azione WhatsApp nella pagina pubblica.
- E chiuso verde anche lo strumento admin per aprire e copiare il link pubblico.
- E chiuso verde anche il link stabile pubblico per QR fisici.
- QR, rifiniture ulteriori, asset e successive evoluzioni restano blocchi separati.

## Stato consolidato attuale
Il Menu del Locale ora ha:
- schema pubblicazione;
- helper pubblicazione;
- API admin fail-closed;
- UI admin per controllare, preparare, pubblicare, sospendere, rigenerare link, aprire carta pubblica e copiare link;
- runtime pubblico `/m/[token]`;
- runtime pubblico stabile `/r/[restaurantSlug]/menu`;
- API pubblica menu;
- UI pubblica menu approvata;
- pulsante WhatsApp pubblico quando il numero del locale e utilizzabile;
- nessun QR runtime.

La UI pubblica finale V1, l'azione WhatsApp pubblica, gli strumenti admin per il link pubblico e il link stabile pubblico sono chiusi verdi, ma il modulo Menu resta aperto per i blocchi successivi.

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
- il QR fisico deve puntare a un link stabile, preferibilmente `/r/[restaurantSlug]/menu` o, quando servira, `/r/[restaurantSlug]/menu/[menuSlug]`;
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

## Nota futura importante
Valutare se in checklist pubblicazione prezzi mancanti e allergeni mancanti debbano diventare `Da sistemare` invece di semplici `Da controllare`.

Per ora non modificare questo punto senza nuovo blocco separato.

## Cosa resta da fare
Prossimi blocchi possibili, ma da non iniziare senza conferma:

1. `N.menu.local.public.qr.1`
   - QR/link pubblico dalla UI admin, solo dopo runtime pubblico e puntando al link stabile del menu.
2. `N.menu.local.public.checklist.2`
   - rafforzare checklist, prezzi/allergeni come bloccanti se deciso.
3. `N.menu.local.public.assets.1`
   - strategia immagini pubbliche piatti/cocktail/vini.
4. `N.menu.local.nora.1`
   - Nora classifica, propone, chiede conferma e salva nel Menu del Locale senza scorciatoie Eventi.
5. `N.menu.local.intelligence_layer.1`
   - progettazione Menu Intelligence Layer / Menu del Locale V2, solo come fase futura dopo consolidamento V1.

## Prossimo blocco consigliato
`N.menu.local.public.qr.1`, solo se si vuole preparare il QR della carta pubblicata.

Obiettivo possibile:
- preparare QR solo partendo dal runtime pubblico gia esistente e dal link stabile del menu;
- mantenere separata la pubblicazione dalla preparazione del QR;
- non mostrare dati tecnici al cliente.

## Regole da non rompere
- Non pubblicare bozze.
- Non esporre allegati privati.
- Non usare `status` come sorgente del pubblico.
- Non cambiare `publication_status` se la chiamata API fallisce.
- Non mostrare termini tecnici in UI.
- Non toccare `assistant_v7`.
- Non toccare `package.json`.
- Non aprire migration senza blocco schema dedicato.
- Non inserire runtime MCP nel progetto.
- Non dichiarare chiuso tutto il modulo Menu finche QR, asset e successive evoluzioni restano aperti.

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
- nessun pulsante `Copia link`;
- nessun termine tecnico visibile tipo warning, blocker, payload, token, runtime, status;
- aggiornamento UI solo dopo risposta API riuscita con menu aggiornato.

### Test manuale verificato
- Bozza mostra `Controlla carta` / `Segna pronta`;
- `Controlla carta` mostra `Da controllare` senza pubblicare;
- `Segna pronta` porta a `Pronta`;
- `Pubblica` porta a `Pubblicata`;
- `Pubblicata` mostra `Sospendi` / `Rigenera link`;
- non compare `Copia link`;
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

## Stato consolidato attuale
Il Menu del Locale ora ha:
- schema pubblicazione;
- helper pubblicazione;
- API admin fail-closed;
- UI admin per controllare, preparare, pubblicare, sospendere e rigenerare link;
- nessuna pagina cliente ancora aperta;
- nessun QR runtime;
- nessuna API pubblica menu;
- nessun `Copia link` visibile.

Il pubblico resta chiuso fino a blocco dedicato.

## Nota futura importante
Valutare se in checklist pubblicazione prezzi mancanti e allergeni mancanti debbano diventare `Da sistemare` invece di semplici `Da controllare`.

Per ora non modificare questo punto senza nuovo blocco separato.

## Cosa resta da fare
Prossimi blocchi possibili, ma da non iniziare senza conferma:

1. `N.menu.local.public.runtime.1`
   - API pubblica menu + pagina `/m/[token]`, fail-closed.
2. `N.menu.local.public.qr.1`
   - QR/link pubblico dalla UI admin, solo dopo runtime pubblico.
3. `N.menu.local.public.checklist.2`
   - rafforzare checklist, prezzi/allergeni come bloccanti se deciso.
4. `N.menu.local.public.admin_ui.2`
   - rifinitura UI e copia link solo quando `/m/[token]` esiste.
5. `N.menu.local.public.assets.1`
   - strategia immagini pubbliche piatti/cocktail/vini.

## Prossimo blocco consigliato
`N.menu.local.public.runtime.1`

Obiettivo:
- creare lettura pubblica fail-closed;
- creare pagina `/m/[publicToken]`;
- mostrare solo menu con `publication_status='published'`;
- non mostrare bozze, sospesi o archiviati;
- non esporre `source_file_id`, `source_file_name`, allegati originali, meta admin o audit;
- pagina gentile se non disponibile;
- niente QR ancora;
- niente copia link ancora, se non in blocco successivo.

## Regole da non rompere
- Non creare pagina pubblica `/m/[token]` nello stesso blocco della documentazione.
- Non mostrare `Copia link` finche `/m/[token]` non esiste.
- Non pubblicare bozze.
- Non esporre allegati privati.
- Non usare `status` come sorgente del pubblico.
- Non cambiare `publication_status` se la chiamata API fallisce.
- Non mostrare termini tecnici in UI.
- Non toccare `assistant_v7`.
- Non toccare `package.json`.
- Non aprire migration senza blocco schema dedicato.
- Non inserire runtime MCP nel progetto.

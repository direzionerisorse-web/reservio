# Menu Pubblico V1 / Foglio Aggiornamenti

## Contesto
- Repository: `MasterPro-73/reservio`
- Branch: `main`
- Progetto locale: `C:\Users\Pc2\Desktop\WEPAX\reservio-restored`
- Produzione: `app.wepax.it`

Questo file allinea il lavoro reale fatto sul Menu del Locale. Non e un prompt runtime e non deve essere importato nel codice.

## Regole stabili
- patch minima;
- tenant-first;
- fail-closed;
- `restaurant_id` sempre dove serve;
- nessun cross-tenant leak;
- linguaggio da ristoratore, non da sviluppatore;
- niente termini tecnici visibili in UI;
- niente dipendenze nuove se non richieste;
- non toccare `assistant_v7`, `package.json`, migration o runtime non richiesti.

## Stato consolidato Menu Pubblico V1
Il Menu del Locale ora ha:
- schema pubblicazione;
- helper pubblicazione;
- API admin fail-closed;
- UI admin per controllare, preparare, pubblicare, sospendere e rigenerare link;
- runtime pubblico tokenizzato `/m/[publicToken]`;
- runtime pubblico stabile `/r/[restaurantSlug]/menu`;
- UI pubblica menu approvata;
- pulsante WhatsApp pubblico se il numero del locale e utilizzabile;
- strumenti admin per aprire e copiare il link stabile;
- QR SVG lato admin, scaricabile e puntato al link stabile.

Il modulo Menu del Locale non e chiuso definitivamente: restano asset pubblici, Nora Menu, Menu Intelligence Layer e successive evoluzioni.

## Step chiusi principali

### N.menu.local.public.actions.1
API admin pubblicazione chiuse verdi.

Commit principali:
- `50ef393` feat(menu): expose publication patch type
- `ca5ca9a` feat(menu): add admin menu access helper
- `4adb705` fix(menu): keep publication db errors operational
- `84fb019` feat(menu): add publication check action
- `35f6eea` feat(menu): add publication ready action
- `f0de256` feat(menu): add publication publish action
- `7695ea1` feat(menu): add publication pause action
- `12b0ebb` feat(menu): add publication token regeneration action

### N.menu.local.public.admin_ui.1
UI admin pubblicazione chiusa verde.

Commit:
- `15adac4` feat(menu): add admin publication controls

File:
- `app/admin/menu/page.tsx`

### N.menu.local.public.ui.2-final
UI pubblica menu finale chiusa verde.

Commit:
- `4819265e` fix(menu): align public menu header with horizontal logo

File:
- `app/m/[token]/PublicMenuClient.tsx`

### N.menu.local.public.ui.whatsapp.1
Azione WhatsApp nella pagina pubblica chiusa verde.

Commit:
- `0dbb6a76` feat(menu): add whatsapp action to public menu

File:
- `app/m/[token]/PublicMenuClient.tsx`

### N.menu.local.public.admin_ui.2
Strumenti admin per aprire e copiare il link pubblico chiusi verdi.

Commit:
- `6184a194` feat(menu): add admin public link tools

File:
- `app/admin/menu/page.tsx`

### N.menu.local.public.stable_url.1
Link stabile pubblico del Menu del Locale chiuso verde.

Commit:
- `175c050` fix(menu): allow stable public menu slug source

File:
- `app/api/public/restaurants/[slug]/menu/route.ts`
- `app/r/[slug]/menu/page.tsx`
- `app/m/[token]/PublicMenuClient.tsx`

Risultato:
- `/r/[restaurantSlug]/menu` apre la carta pubblicata valida del locale;
- se non esiste carta pubblicata valida, mostra `Carta non disponibile`;
- `/m/[publicToken]` resta link tecnico e revocabile;
- il QR fisico deve usare il link stabile.

### N.menu.local.public.qr.slug_payload.1
Slug ristorante disponibile nel payload admin menu e link stabile visibile in admin.

Commit:
- `15dc24a` feat(menu): expose restaurant slug for stable admin link
- `1f7f508` feat(menu): show stable public menu link in admin

File:
- `app/api/admin/menu/route.ts`
- `app/admin/menu/page.tsx`

### N.menu.local.public.qr.1
QR fisico del Menu del Locale lato admin chiuso verde.

Commit:
- `a056415` feat(menu): add stable qr svg helper
- `8c1ad96` fix(menu): keep qr function patterns intact
- `0b916f2` feat(menu): show stable qr svg in admin menu

File:
- `lib/restaurant-menu/public-menu-qr.ts`
- `app/admin/menu/page.tsx`

Risultato:
- QR SVG generato solo lato admin;
- QR visibile sulla carta pubblicata;
- QR scaricabile come SVG;
- QR puntato sempre a `/r/[restaurantSlug]/menu`;
- il QR apre correttamente il Menu del Locale;
- nessun uso di `/m/[publicToken]` come destinazione del QR fisico;
- nessuna modifica alla pagina cliente;
- nessuna nuova API;
- nessuna migration;
- nessuna dipendenza esterna.

Controlli:
- `npm run lint -- "lib/restaurant-menu/public-menu-qr.ts" "app/admin/menu/page.tsx"` verde;
- `npm run typecheck` verde;
- deploy produzione verificato su `app.wepax.it/admin/menu`.

## Runtime pubblico esistente
- `app/api/public/menu/[token]/route.ts`
- `app/m/[token]/page.tsx`
- `app/m/[token]/PublicMenuClient.tsx`
- `app/api/public/restaurants/[slug]/menu/route.ts`
- `app/r/[slug]/menu/page.tsx`

Regole:
- lettura pubblica solo per carta pubblicata;
- pagina gentile se carta non disponibile;
- niente allegati originali pubblici;
- niente dati interni visibili al cliente;
- link stabile per QR fisico: `/r/[restaurantSlug]/menu`.

## Azioni admin disponibili
- `Controlla carta`
- `Segna pronta`
- `Pubblica`
- `Sospendi`
- `Rigenera link`
- `Apri menu pubblico`
- `Copia link stabile`
- `Scarica QR SVG`

## Sviluppo futuro stabile: Menu Intelligence Layer / Menu del Locale V2
Il menu dovra evolvere da semplice carta pubblica a archivio operativo intelligente dei piatti, collegato a Nora, Director, eventi, preventivi, allergeni, traduzioni, food cost, foto e pubblicazione fail-closed.

Regole future:
- Nora potra aiutare con richieste come `aggiungimi aragosta a 120 euro`, `cambiami il prezzo del tagliere`, `nascondi questo piatto`, `aggiungi allergeni`, ma con conferma per prezzo, pubblicazione, allergeni e visibilita cliente;
- allergeni fail-closed: Nora puo suggerire, il ristorante conferma;
- traduzioni con stato da controllare o approvata;
- foto distinte tra reale, migliorata e illustrativa;
- Director potra usare food cost, margine e popolarita per suggerimenti spiegabili e tenant-safe.

## Prossimi blocchi possibili
1. `N.menu.local.public.checklist.2` - valutare prezzi/allergeni come bloccanti.
2. `N.menu.local.public.assets.1` - strategia immagini pubbliche piatti/cocktail/vini.
3. `N.menu.local.nora.1` - Nora salva/modifica il Menu del Locale con conferma.
4. `N.menu.local.intelligence_layer.1` - progettazione V2 futura.
5. `N.menu.local.admin.usability.1` - alleggerire visivamente `/admin/menu`.

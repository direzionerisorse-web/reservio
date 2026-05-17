# Menu del Locale / Admin Menu V1

## Stato Reale 2026-05-17
- Roadmap `N.menu.local.roadmap.1` aggiornata sul runtime reale del repo, non su una bozza teorica.
- Step `N.menu.local.types.1` chiuso: tipi e normalizzatori condivisi per Menu del Locale creati e collegati a API, lista admin e review.
- Step `N.menu.local.api.hardening.1` chiuso: route dettaglio `/api/admin/menu/[id]`, modifica parziale, archiviazione soft e guard pubblicazione tenant-safe.
- Step `N.menu.local.import.1` chiuso: API dedicata `POST /api/admin/menu/import` per import Menu del Locale, con storage privato, destinazione `/admin/menu/import-review` e uploader admin collegato.
- Step `N.menu.local.review.polish.1` chiuso: review Menu del Locale piu coerente, localStorage dedicato con fallback legacy, salvataggio update via `PATCH /api/admin/menu/[id]` e testi visibili meno ibridi.
- Step collegato `N.events.menus.import_review_context_polish.1` chiuso: la review Menu Eventi non salva carte/listini nei menu eventi, usa localStorage dedicato quando la destinazione e Menu del Locale e mantiene separati file singolo, Excel multi-menu, listini e proposte evento.
- Step `N.menu.local.public.plan.1` chiuso: piano pubblicazione/QR fail-closed definito in `docs/restaurant-menu-publication-plan-v1.md`.
- Step `N.menu.local.public.schema.1` chiuso: migration `20260515170000_restaurant_menu_publication_v1.sql`, tipi/normalizzatori e select API admin aggiornati per campi pubblicazione.
- Step `N.menu.local.public.actions.1` chiuso verde: API admin check/ready/publish/pause/regenerate-token, helper pubblicazione e helper admin tenant-safe.
- Step `N.menu.local.public.admin_ui.1` chiuso verde: UI admin `/admin/menu` con stati e azioni pubblicazione.
- Step `N.menu.local.public.ui.2-final` chiuso verde: UI pubblica menu approvata, compatta, leggibile e coerente con una carta digitale da ristorante.
- Step `N.menu.local.public.ui.whatsapp.1` chiuso verde: pulsante WhatsApp nella pagina pubblica quando il telefono del locale e utilizzabile.
- Step `N.menu.local.public.admin_ui.2` chiuso verde: strumenti admin per aprire e copiare il link della carta pubblicata.
- Il Menu del Locale e separato dai Menu Eventi, ma non va ancora dichiarato modulo definitivamente chiuso: QR, asset pubblici, Nora Menu e ulteriori evoluzioni restano step separati.

## Runtime reale esistente
Esistono gia:
- pagina admin `/admin/menu`;
- pagina review `/admin/menu/import-review`;
- API tenant-safe `GET /api/admin/menu` e `POST /api/admin/menu`;
- API dettaglio `GET/PATCH/DELETE /api/admin/menu/[id]`;
- API admin pubblicazione `check`, `ready`, `publish`, `pause`, `regenerate-token`;
- strumenti admin per aprire e copiare il link pubblico della carta pubblicata;
- runtime pubblico `/m/[token]`;
- API pubblica menu `app/api/public/menu/[token]/route.ts`;
- pagina pubblica `app/m/[token]/page.tsx`;
- client pubblico `app/m/[token]/PublicMenuClient.tsx`;
- azione WhatsApp nella pagina pubblica se `restaurant.phone` e utilizzabile;
- migration `public.restaurant_menus` con `sections` JSONB e campi pubblicazione;
- `restaurant_files.linked_type` gia esteso a `restaurant_menu`;
- attach del file originale al menu salvato;
- primo bridge verso i riordini tramite `restaurant_reorder_item_candidates`;
- normalizzatore condiviso `lib/restaurant-menu/restaurant-menu-normalize.ts` per kind, status, publication_status, sezioni, voci, allergeni, tag, note, immagini e righe DB;
- helper pubblicazione `lib/restaurant-menu/restaurant-menu-publication.ts`;
- helper admin access `lib/restaurant-menu/restaurant-menu-admin-access.ts`.

UI admin `/admin/menu` mostra stati `Bozza`, `Pronta`, `Pubblicata`, `Sospesa`, `Archiviata` e azioni:
- `Controlla carta`;
- `Segna pronta`;
- `Pubblica`;
- `Sospendi`;
- `Rigenera link`;
- `Apri carta pubblica` quando la carta pubblicata ha link pronto;
- `Copia link` quando la carta pubblicata ha link pronto.

Non esistono ancora:
- QR runtime;
- modello normalizzato `restaurant_menu_items`;
- workflow Nora completo che salva nel Menu del Locale dopo conferma.

## Step chiuso verde: N.menu.local.public.ui.2-final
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
- corpo menu leggibile;
- menu visibile subito;
- stile ristorante contemporaneo;
- layout mobile leggibile;
- categorie cliccabili funzionanti.

Conferme funzionali:
- niente QR;
- niente token o dati tecnici visibili al cliente;
- bottone `Prenota un tavolo` verso `/r/[slug]`;
- token non valido con `Carta non disponibile`.

## Step chiuso verde: N.menu.local.public.ui.whatsapp.1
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
- nessun QR;
- nessuna `Copia link` nella pagina cliente;
- nessun dato tecnico visibile al cliente;
- UI pubblica rimane compatta e coerente.

## Step chiuso verde: N.menu.local.public.admin_ui.2
Nome blocco:
- Strumenti admin per usare la carta pubblicata.

Commit noto:
- `6184a194` feat(menu): add admin public link tools

File modificato:
- `app/admin/menu/page.tsx`

Risultato:
- se la carta e pubblicata e ha link pronto, l'admin vede `Carta pubblica pronta`;
- l'admin vede il percorso pubblico `/m/[token]`;
- pulsante `Apri carta pubblica` disponibile solo lato admin;
- pulsante `Copia link` disponibile solo lato admin;
- se la carta e pubblicata ma il link non e pronto, compare `Link pubblico non pronto: rigenera il link.`;
- nessun QR;
- nessuna modifica alla pagina cliente;
- nessuna nuova API.

## Decisione Architetturale V1
- La V1 reale non deve essere rifatta subito con nuove tabelle.
- Per ora si mantiene `restaurant_menus.sections` JSONB come modello editoriale V1.
- `publication_status` e il campo autorevole per il pubblico.
- `status` resta campo editoriale/archivio.
- Prima di nuove migration serve consolidare:
- eventuale QR dopo runtime pubblico;
- gestione immagini pubbliche esplicite;
- eventuale rafforzamento checklist prezzi/allergeni;
- bridge Nora solo con conferma utente.
- Il modello completo a tabelle separate resta V2, da aprire quando servono pubblicazione avanzata, traduzioni, QR, varianti, disponibilita live, allergeni normalizzati e food cost serio.

## Perche Serve
- Un ristorante SaaS multi-tenant non ha solo menu eventi.
- Il locale puo avere carta a la carte, carta vini, cocktail, aperitivi, buffet, tapas, taglieri, stuzzichini, finger food, caffetteria, dessert, gelateria, pizzeria, sushi, burger/street food, fine dining, degustazioni, menu bambini, listini stagionali, menu pranzo, menu cena, delivery e asporto.
- Nora deve leggere un file e proporre la destinazione giusta: Menu del Locale, Menu Eventi, preventivo, listino o allegato operativo.

## Regola Canonica
- Non tutto cio che contiene menu deve finire nei menu eventi.
- Un menu del locale non va salvato in `restaurant_event_menus` solo perche contiene portate e prezzi.
- Formula File Intelligence: non upload passivo. Lettura, comprensione, proposta, conferma, azione, allegato tracciato.
- Ogni azione che pubblica, invia o cambia dati importanti richiede conferma dell'utente.
- Nessuna pagina pubblica deve esporre dati se il menu non e pubblicato esplicitamente.
- Un menu non e mai pubblico solo perche esiste: serve `publication_status='published'` dopo azione esplicita.
- La UI non deve mostrare una carta come pubblicata se la chiamata API fallisce.
- Nessun QR deve essere esposto prima del blocco dedicato.

## Confini Modulo
- Menu del Locale: carta reale del ristorante, aggiornata e riusabile nel servizio ordinario.
- Menu Eventi: pacchetti, proposte evento, banchetti, cerimonie, formule gruppo e offerte per richieste cliente.
- Menu personalizzati: varianti create per un cliente, una data o una richiesta specifica.
- Preventivi: proposta commerciale con prezzi, condizioni, caparra, validita e testo cliente.
- Listini: materiali prezzi non ancora trasformati in menu operativo.
- Allegati: file originali tracciati in `restaurant_files`, privati e tenant-safe.

## Runtime Admin Esistente
- `/admin/menu`: libreria carte/menu del locale, import file, creazione manuale, stampa/PDF, bozze salvate, stati e azioni pubblicazione.
- `/admin/menu/import-review`: revisione grande, sezioni e voci modificabili, prezzi, allergeni, note, immagini, salvataggio in `restaurant_menus`.
- `GET /api/admin/menu`: lista menu del locale per tenant.
- `POST /api/admin/menu`: crea o aggiorna menu, collega eventuale file origine, sincronizza candidati riordino.
- `GET/PATCH/DELETE /api/admin/menu/[id]`: dettaglio, modifica parziale, archiviazione soft.
- `POST /api/admin/menu/[id]/publication/check`: controlla carta, salva avvisi/bloccanti, non cambia `publication_status`.
- `POST /api/admin/menu/[id]/publication/ready`: segna pronta se la checklist passa, blocca carte archiviate.
- `POST /api/admin/menu/[id]/publication/publish`: pubblica solo se checklist e scrittura DB passano, blocca carte archiviate, genera token/slug e ritenta su duplicati.
- `POST /api/admin/menu/[id]/publication/pause`: sospende senza cancellare token, blocca carte archiviate.
- `POST /api/admin/menu/[id]/publication/regenerate-token`: rigenera token/versione, non pubblica, blocca carte archiviate.
- Tabella reale: `restaurant_menus` con `name`, `kind`, `logo_text`, `logo_image`, `season`, `note`, `sections`, `source_file_*`, `status`, `publication_status`, `public_slug`, `public_token`, audit pubblicazione, `source`.
- Kind reali: `food`, `tasting`, `daily`, `wine`, `cocktail`, `beverage`, `dessert`, `price_list`, `custom`.

## Runtime Pubblico Esistente
- `/m/[token]`: pagina pubblica menu tokenizzata.
- `app/api/public/menu/[token]/route.ts`: lettura pubblica fail-closed.
- `app/m/[token]/page.tsx`: wrapper pagina pubblica.
- `app/m/[token]/PublicMenuClient.tsx`: UI pubblica approvata con azioni `Chiama`, `WhatsApp`, `Scrivici`, `Prenota un tavolo`.

Regole vive:
- il cliente vede solo menu pubblicati;
- token non valido o menu non disponibile porta a pagina gentile;
- niente QR in questa fase;
- nessun token o dato tecnico visibile al cliente;
- il bottone `Prenota un tavolo` porta a `/r/[slug]`;
- il pulsante WhatsApp usa solo `restaurant.phone` se utilizzabile.

## Debiti V1 Da Chiudere Prima Di Crescere
- `sections` ora passa da normalizzatore condiviso; gli errori per casi limite possono essere rifiniti ancora, ma la route dettaglio e presente.
- La pagina review contiene ancora molta logica client: dopo i tipi condivisi, estrarre solo se serve per ridurre complessita reale.
- Il salvataggio dalla review usa `POST /api/admin/menu` per nuove carte e `PATCH /api/admin/menu/[id]` quando aggiorna una carta esistente.
- Il localStorage della review ha ora chiave dedicata e fallback legacy: lo step futuro potra rimuovere il fallback solo dopo una finestra di stabilizzazione.
- La pagina `/admin/menu` riusa ancora il componente uploader eventi con `context="restaurant"`, ma chiama la route dedicata Menu del Locale.
- Valutare in step separato se prezzi mancanti e allergeni mancanti devono diventare bloccanti invece di avvisi.
- Preparare QR solo come blocco separato, senza mescolarlo alla UI pubblica o agli strumenti admin link gia chiusi verdi.

## RLS e Tenant Safety
- `restaurant_id` obbligatorio su ogni tabella.
- `select` solo membri del ristorante.
- `insert/update/delete` solo `owner/admin/manager`.
- Nessuna query globale non filtrata.
- `service_role` solo server-side e solo dopo guard sessione + membership.
- Fail-closed se mancano tenant, sessione, membership, ruolo o contesto.
- Allegati leggibili solo con membership e signed download.
- Public menu: leggibile solo se `publication_status='published'`, `status <> 'archived'`, token valido e ristorante attivo.

## Relazione con `restaurant_files`
- Il file originale resta in bucket privato `restaurant-files`.
- Durante import iniziale: `status=temporary`.
- Dopo salvataggio menu locale: `status=attached`, `linked_type=restaurant_menu`, `linked_id=restaurant_menus.id`.
- Nessun link pubblico permanente al file originale.
- Nora non deve dire "salvato" se il salvataggio o l'attach falliscono.
- Il runtime pubblico non deve esporre `source_file_id`, `source_file_name`, signed URL admin o path storage privati.

## Modello V2 Candidato
- `restaurant_menu_collections`: collezione/carta del locale.
- `restaurant_menu_sections`: sezioni ordinate della carta.
- `restaurant_menu_items`: voci menu.
- `restaurant_menu_item_prices`: prezzi multipli per voce, formato, taglia, calice/bottiglia, pranzo/cena.
- `restaurant_menu_item_allergens`: allergeni e note alimentari normalizzate.
- `restaurant_menu_imports`: tracciamento import, review, fonte file e stato conferma.
- `restaurant_menu_publications`: slug, QR, stato pubblicazione, lingue e visibilita.
- La V2 non deve essere aperta finche la V1 non ha runtime pubblico, QR/link e strategia asset stabili.

## Pubblico Futuro
- Guida canonica: `docs/restaurant-menu-publication-plan-v1.md`.
- Link breve attivo da QR futuro: `/m/[publicToken]`.
- Link bello candidato da comunicare: `/r/[restaurantSlug]/menu` e `/r/[restaurantSlug]/menu/[menuSlug]`.
- Il pubblico deve vedere solo menu con `publication_status='published'`, niente admin, niente allegati privati, niente bozze.
- QR e link condivisibile richiedono token/slug controllati, ma `Prepara QR` non pubblica automaticamente.
- Se token inesistente, menu sospeso, non pubblicato o senza voci pubblicabili: fail-closed con pagina gentile e nessun errore tecnico.
- La rotta admin non deve mai essere link pubblico.
- La rotta eventi/preventivi non deve mai diventare link Menu del Locale.
- File sorgenti privati, DOCX, Excel, PDF importati e allegati Nora non diventano mai pubblici automaticamente.

## UI Admin
- Linguaggio visibile da ristoratore, senza parole tecniche come runtime, payload, parser, debug, canonici, builder, warning, blocker, token o status.
- Azioni principali consolidate:
- importa file;
- controlla carta;
- salva nella carta del locale;
- segna pronta;
- pubblica;
- sospendi;
- rigenera link interno;
- apri carta pubblica;
- copia link pubblico;
- prepara stampa;
- usa come base per preventivo;
- proponi articoli per riordini.
- Non mettere funzioni pubbliche finte: distinguere bozza salvata, pronta, pubblicata e sospesa.
- Stati pubblicazione visibili: Bozza, Pronta, Pubblicata, Sospesa, Archiviata.
- Non mostrare QR finche non esiste il blocco dedicato.

## Flusso Nora
```txt
Nora legge file
↓
classifica come menu del locale / carta vini / cocktail / eventi / preventivo
↓
se menu del locale:
  propone la revisione in /admin/menu/import-review
  chiede conferma prima di salvare
  salva in restaurant_menus
  collega restaurant_files
  prepara eventuali candidati riordino
↓
se menu eventi:
  apre /admin/events/menus/import-review
  salva in restaurant_event_menus
↓
se preventivo:
  apre builder preventivo/event inquiry
```

Frase Nora ammessa:

```txt
Questo non sembra un menu eventi: sembra la carta del locale.
Ti propongo di salvarla nel Menu del Locale.
```

Card consentite:
- Apri Menu del Locale
- Controlla carta
- Salva nella carta del locale
- Tieni come listino
- Usa per preventivo evento
- Annulla

## Interazione Con Eventi E Preventivi
- Un menu del locale puo essere usato come base per un preventivo evento, ma non diventa automaticamente menu eventi.
- Un menu eventi puo derivare da una carta del locale, ma deve avere target, condizioni e prezzi coerenti con evento o gruppo.
- Preventivo cliente e menu operativo restano oggetti diversi.
- Il bridge quote deve copiare una proposta controllabile, non collegare in modo opaco dati vivi della carta.

## Interazione Con Riordini E Acquisti
- Il bridge V1 con `restaurant_reorder_item_candidates` e avviato.
- Le voci riconosciute dalla carta possono diventare candidati per riordino reparto solo dopo conferma/ignora.
- Non inventare FK verso riordini finche il modello reale dei riordini non viene letto nello step dedicato.
- Futuro `N.reorders.department_referents.bulk_dispatch.1`: invio/preparazione link a tutti i reparti con referente configurabile. Resta fuori da questo step; utile, ma da fare dopo i blocchi Menu/Nora piu seri.

## Benchmark Prodotto Futuro
- `N.menu.local.product_benchmark.1`: benchmark Menu Digitale moderno per WePAX.
- Menumal e prodotti simili possono ispirare solo pattern di prodotto: non copiare UI, testi, brand, codice, naming o struttura visiva.
- Pattern da considerare: menu aggiornabile, QR menu pubblico, link condivisibile, foto piatti, allergeni strutturati, lingue/traduzioni, sezioni multiple, disponibilita piatti, nascondi/mostra voce, prezzi multipli, varianti, menu stampabile, stagionalita, pranzo/cena/asporto, carta vini, carta cocktail, caffetteria, dessert, menu bambini.
- Nora deve poter aiutare con modifiche rapide in linguaggio naturale: cambiare prezzo, nascondere una voce, aggiungere allergeni, proporre traduzione, preparare stampa, aggiornare pubblicazione o QR.

## Piano V1 Aggiornato
1. `N.menu.local.roadmap.1`: chiuso con questa roadmap aggiornata sul runtime reale.
2. `N.menu.local.types.1`: chiuso con tipi e normalizzatori condivisi per `restaurant_menus.sections`.
3. `N.menu.local.api.hardening.1`: chiuso con route dettaglio, archiviazione soft e publish guard.
4. `N.menu.local.import.1`: chiuso con API import dedicata Menu del Locale.
5. `N.menu.local.review.polish.1`: chiuso con review piu coerente, localStorage dedicato e update via route dettaglio.
6. `N.menu.local.public.plan.1`: chiuso con piano pubblicazione/QR fail-closed.
7. `N.menu.local.public.schema.1`: chiuso con migration campi pubblicazione, token, slug e checklist audit.
8. `N.menu.local.public.actions.1`: chiuso verde con API admin check/ready/publish/pause/regenerate-token.
9. `N.menu.local.public.admin_ui.1`: chiuso verde con comandi pubblicazione in `/admin/menu`.
10. `N.menu.local.public.runtime.1`: runtime pubblico `/m/[token]` esistente e funzionante.
11. `N.menu.local.public.ui.2-final`: chiuso verde con UI pubblica finale V1 approvata.
12. `N.menu.local.public.ui.whatsapp.1`: chiuso verde con azione WhatsApp nella pagina pubblica Menu del Locale.
13. `N.menu.local.public.admin_ui.2`: chiuso verde con strumenti admin per aprire e copiare il link pubblico della carta pubblicata.
14. `N.menu.local.public.qr.1`: QR/link pubblico dalla UI admin, solo dopo runtime pubblico.
15. `N.menu.local.public.checklist.2`: eventuale rafforzamento checklist prezzi/allergeni.
16. `N.menu.local.nora.1`: Nora classifica, propone, chiede conferma e salva nel Menu del Locale senza scorciatoie Eventi.
17. `N.menu.local.quote_bridge.1`: usa carta/menu come base controllata per preventivo evento.
18. `N.menu.local.reorder_bridge.2`: completa conferma candidati ingredienti/listino verso riordini.

## Prossimo Step Consigliato
- Scegliere se aprire `N.menu.local.public.qr.1`.
- Non dichiarare chiuso tutto il modulo Menu.
- Non aprire ancora invio a tutti i reparti.
- Non toccare Nora o assistant_v7 in questo blocco.

## Vincoli Vivi
- Patch minima.
- Nessun refactor distruttivo.
- Nessuna migration finche non viene aperto uno step schema esplicito.
- `restaurant_id` ovunque.
- Tenant-safe e fail-closed.
- DBRaw -> normalize -> UI safe.
- Nessun salvataggio dichiarato senza verifica DB reale.
- Nessun testo tecnico nella UI.
- Nessun QR runtime prima del blocco dedicato.
- Non dichiarare chiuso tutto il modulo Menu finche restano aperti QR, asset, Nora Menu e successive evoluzioni.

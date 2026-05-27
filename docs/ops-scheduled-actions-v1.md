# WePAX Scheduled Actions V1

## Scopo

`ops_scheduled_actions` e la coda generica per azioni operative programmate.

Serve a dare a Nora e Director una base comune per:
- ripristinare disponibilita o prezzi Menu dopo un tempo definito;
- creare promemoria operativi;
- preparare follow-up staff, eventi, riordini o telefono;
- eseguire azioni differite solo quando sono arrivate alla scadenza.

## Regole

- Tenant-safe: ogni riga ha `restaurant_id`.
- Fail-closed: se manca DB, secret, payload o target, l'azione non viene eseguita.
- No Supabase DB cron con `pg_net`.
- Esecuzione tramite route applicativa protetta:
  - `/api/jobs/scheduled-actions/run-one` per promemoria agganciati a QStash;
  - `/api/jobs/scheduled-actions/run` come runner manuale/dry-run di recupero.
- Secret: `SCHEDULED_ACTIONS_SECRET`, fallback `CRON_SECRET`.
- Ogni action type deve essere esplicito e gestito da codice.
- Le azioni non supportate falliscono senza inventare comportamenti.

## Action type attivi

`menu.restore_item_fields.v1`

Ripristina campi di `restaurant_menu_items`:
- `price_label`;
- `price_amount`;
- `status`;
- `availability_status`.

Uso iniziale:
- "Nora, metti la bistecca terminata per 12 ore";
- "Nora, porta il calice a 6 euro oggi";
- "Nora, nascondi il tiramisu per stasera".

Dopo conferma, Nora:
1. applica subito la modifica;
2. salva nella coda il ripristino con i valori precedenti;
3. il job protetto esegue il ripristino alla scadenza;
4. il ripristino scrive audit come `system`.

`reminder.create.v1`

Crea un promemoria operativo interno alla scadenza.

Uso iniziale:
- "Nora, ricordami domani di richiamare Mario";
- "Nora, ricordami alle 18 di controllare i riordini";
- "Nora, tra 2 ore ricordami di rimettere la bistecca disponibile";
- "Nora, che promemoria ho programmato?";
- "Nora, Telegram e partito per i promemoria?";
- "Nora, annulla il promemoria per richiamare Mario";
- "Nora, cancella l'ultimo promemoria";
- "Nora, domani controlla se il cliente ha confermato il preventivo";
- "Nora, alle 17 verifica i riordini";
- "Nora, domani mattina controlla le presenze staff";
- "Nora, cosa resta aperto sui follow-up?";
- "Nora, fammi il quadro dei punti da controllare";
- "Nora, mostrami solo i riordini";
- "Nora, da cosa parto adesso?".

Dopo conferma, Nora:
1. salva una scheduled action;
2. se `QSTASH_TOKEN` e il secret runner sono configurati, programma una singola chiamata futura a `/api/jobs/scheduled-actions/run-one` e salva sul job l'esito dell'aggancio QStash;
3. alla scadenza `run-one` crea una riga in `ops_memory_items` con `kind=nora_operational_reminder`;
4. crea anche una riga in `ops_director_notifications` con `channel=in_app`;
5. apre una card nel Centro Direzione, cosi il promemoria scaduto e visibile anche dalla pagina Director;
6. se Telegram e collegato per quel ristorante, prova anche l'invio Telegram reale e registra esito o errore.

Se il ristoratore corregge l'orario prima della conferma, per esempio "ho detto 2 minuti", Nora deve restare nel promemoria pendente, aggiornare `run_at`/etichetta e chiedere di nuovo conferma. Il gestore promemoria deve avere priorita sui goal generici quando c'e un `scheduledReminderAction` attivo.

La conferma non deve dipendere solo da testo scritto: quando `scheduledReminder.pendingConfirmation=true`, il widget mostra un pulsante rapido `Conferma promemoria` che invia `confermo`. La conferma a voce resta valida perche passa dallo stesso testo.

Nota runtime verificata: `ops_memory_items.visibility` deve usare valori ammessi dalla tabella reale, per i promemoria `ops`. Se il runner fallisce internamente, `/run-one` deve rispondere con errore HTTP, non 200, cosi QStash puo ritentare invece di segnare il messaggio come consegnato.

Nota runtime recovery: quando il ristoratore chiede lo stato dei promemoria, Nora legge solo il tenant attivo e puo recuperare fino a tre promemoria gia scaduti rimasti `queued`/`failed`, eseguendoli tramite lo stesso runner server-side. Questo non sostituisce QStash e non e polling: serve solo a rendere recuperabili i promemoria confermati se l'aggancio o la consegna delayed non sono partiti.

Nora riconosce anche follow-up operativi con scadenza:
- preventivi/eventi: `event_quote_followup`, `event_followup`;
- riordini: `reorder_followup`;
- staff: `staff_followup`;
- HACCP: `haccp_followup`;
- notifiche/comunicazioni: `notification_followup`.

Questi follow-up usano lo stesso action type `reminder.create.v1`, ma salvano nel payload `category`, `entityLabel` e `sourceEntityType` per farli leggere meglio da Nora/Director e per future viste operative.

Il testo visibile non deve sembrare grezzo: Nora salva anche una forma leggibile per ristoratore (`displayTitle`/`displayBody`) quando possibile. Esempio: invece di `Follow-up preventivo / che devo mandare un preventivo a william`, l'output deve diventare `Preventivo da mandare a William` con descrizione operativa breve.

Alla scadenza, il follow-up elaborato entra anche nella memoria operativa come `nora_operational_reminder`.
La memoria e inclusa nel carryover operativo di Nora/Director e puo diventare priorita persistente viva:
- eventi/preventivi;
- riordini;
- staff;
- HACCP;
- comunicazioni/notifiche.

Quando il ristoratore chiede lo stato, Nora legge `ops_scheduled_actions` del ristorante attivo e mostra:
- cosa doveva ricordare;
- scadenza;
- stato leggibile: in attesa, in lavorazione, eseguito, non riuscito, annullato;
- tentativi ed errore eventuale;
- esito Telegram se presente.

Quando il ristoratore chiede cosa resta aperto, Nora prepara una sintesi:
- follow-up ancora in attesa, raggruppati per area;
- follow-up gia arrivati a Nora/Director negli ultimi giorni;
- job falliti da recuperare;
- invii Telegram falliti o Telegram non collegato.

La sintesi puo essere filtrata per area:
- riordini;
- preventivi/eventi;
- staff;
- HACCP;
- Telegram/notifiche.

Se il ristoratore chiede la prossima mossa, Nora propone un punto da cui partire usando priorita semplice:
1. job falliti;
2. Telegram falliti;
3. follow-up in attesa per area;
4. follow-up gia emersi in memoria.

Questa sintesi non dichiara chiuso un punto se manca una chiusura reale: lo presenta come presidio operativo da verificare.

`nora.goal.check.v1`

Crea un controllo Nora programmato, visibile e tenant-safe.

Uso iniziale:
- "Nora, ogni giorno alle 16 controlla il servizio serale e avvisami se manca qualcosa";
- "Nora, ogni mattina controlla se ci sono tavoli critici o prenotazioni senza note";
- "Nora, ogni lunedi fammi il punto sui riordini";
- "Nora, domani alle 9 controlla lo staff";
- "Nora, che controlli automatici stai seguendo?".

Dopo conferma, Nora:
1. salva una scheduled action con `action_type=nora.goal.check.v1`;
2. mantiene nel payload obiettivo, area, tipo controllo, ricorrenza, autonomia e visibilita owner-facing;
3. alla scadenza il job crea una memoria operativa `nora_operational_reminder`;
4. crea una notifica interna in `ops_director_notifications`;
5. se il goal e ricorrente, programma la prossima esecuzione con idempotenza e limite massimo.

In V1 il goal non invia messaggi esterni e non applica azioni sensibili.
Nora controlla, prepara o segnala: prezzi, allergeni, disponibilita cliente, pubblicazioni, invii esterni, cancellazioni e azioni irreversibili restano da confermare.

Primo goal verticale attivo:
- `triggerKind=service_readiness_check`;
- legge prenotazioni del giorno, coperti previsti, check-in, tavoli occupati/fuori uso e ordini di servizio aperti;
- segnala prenotazioni senza tavolo, note cliente da passare allo staff, tavoli fuori uso/uniti e assenza di ordini di servizio;
- lascia memoria e notifica interna con prossima mossa operativa;
- non manda messaggi, non assegna tavoli e non crea ordini senza conferma.

Secondo goal verticale attivo:
- `triggerKind=event_followup_check`;
- legge le richieste evento/preventivo aperte in `event_inquiries`;
- segnala richieste ferme da almeno 24 ore, richieste nuove e preventivi da seguire;
- lascia memoria e notifica interna con le prime richieste da riguardare e prossima mossa;
- non invia WhatsApp/email, non cambia status e non crea preventivi senza conferma.

Stati leggibili:
- `queued`: controllo programmato;
- `running`: job in lavorazione;
- `done`: controllo eseguito e riportato a Nora/Director;
- `failed`: controllo non riuscito;
- `cancelled`: controllo annullato.

Quando il ristoratore chiede di annullare un promemoria:
- Nora lavora solo sui promemoria `queued` del ristorante attivo;
- se la richiesta individua un solo promemoria, imposta `status=cancelled`;
- se la richiesta e generica o trova piu risultati simili, chiede quale annullare;
- un promemoria annullato non viene eseguito e non prova Telegram.

## Canali di comunicazione

Lo scheduler decide cosa deve accadere e quando. Il canale decide come il ristoratore viene avvisato.

Canali attivi in V1:
- `in_app`: promemoria interno WePAX/Nora e card visibile nel Centro Direzione alla scadenza.
- `telegram`: promemoria Telegram reale quando il ristorante ha un chat id configurato e il server ha il bot token.
- `nora.goal.check.v1` usa solo `in_app` in questa fase.

Canali futuri:
- `web_push`: notifica browser/app;
- `email`: riepiloghi o promemoria meno urgenti;
- `whatsapp_business`: solo quando esiste integrazione Business API reale.

Regola:
- Nora puo dire "promemoria salvato" solo dopo insert riuscito;
- Nora puo dire "follow-up salvato" solo se la scheduled action e stata inserita;
- Nora puo dire "notifica inviata" solo quando il provider esterno risponde davvero;
- Nora puo dire "Telegram non collegato" o "Telegram fallito" leggendo stato/result/errori reali, non per deduzione generica;
- Nora puo dire "annullato" solo se l'update a `cancelled` e riuscito davvero;
- se Telegram non e collegato, il promemoria resta interno e non viene finto nessun invio;
- se il sistema e chiuso, Telegram e il primo canale esterno operativo, mentre Web Push/email/WhatsApp restano step dedicati.

## Telegram reminder delivery

Il job cerca il destinatario Telegram in modo tenant-safe:
1. `restaurant_ai_config.notify_channels.telegram.chat_id`, se presente e abilitato;
2. eventuali campi compatibili `restaurant_ai_config.telegram_chat_id` / `director_telegram_chat_id`, se presenti nello schema reale;
3. `restaurant_members.telegram_chat_id` per ruoli `owner`, `admin`, `manager`, `director`.

Non usa un chat id globale di ambiente come destinatario automatico per tutti i tenant: in SaaS il chat id deve essere collegato al ristorante o a un membro del ristorante. Il token bot resta server-side.

Il token bot arriva solo da env server:
- `TELEGRAM_BOT_TOKEN`;
- fallback `BOTFATHER_TOKEN`.

L'API admin o Nora non accettano `restaurant_id` o chat id dal client per questo invio.

Ogni tentativo Telegram crea una riga in `ops_director_notifications`:
- `channel=telegram`;
- `status=sent` se Telegram risponde con successo;
- `status=failed` con `error`/`error_message` se token, rete o provider falliscono.

## Attivazione cron

Non usare un cron frequente per i promemoria.

Decisione V1:
- promemoria entro 7 giorni: QStash delayed delivery chiama `run-one` una volta sola alla scadenza;
- la conferma registra nel `result` del job l'esito della programmazione QStash (`qstash`, `delivery_plan`, `delivery_scheduled_at`), cosi Nora puo spiegare se l'aggancio era programmato, non attivo o fallito;
- quando il runner chiude un job, deve fondere il nuovo esito con il `result` precedente, non sovrascriverlo, cosi l'audit dell'aggancio QStash resta leggibile anche dopo `done`/`failed`;
- promemoria oltre 7 giorni: restano interni WePAX e non promettono avviso telefono;
- runner `/run` resta per dry-run, recupero manuale o backfill controllato, non per polling continuo.

Regole operative:
- configurare `QSTASH_TOKEN` o `UPSTASH_QSTASH_TOKEN` in produzione se si vuole l'avviso telefono;
- configurare `SCHEDULED_ACTIONS_SECRET` o `CRON_SECRET` in produzione per proteggere `run-one`;
- `run-one` fallisce chiusa senza secret valido;
- QStash Free supporta delay fino a 7 giorni: e il confine prodotto scelto per i promemoria WePAX;
- controllare che non ci siano job DB legacy con `pg_net`;
- nessun polling ogni 5 minuti e nessun timer serverless residente.

## Configurazione produzione

Variabili server richieste per l'avviso telefono:
- `APP_BASE_URL=https://app.wepax.it`;
- `SCHEDULED_ACTIONS_SECRET`, consigliato dedicato al runner;
- fallback ammesso: `CRON_SECRET`;
- `QSTASH_TOKEN` oppure `UPSTASH_QSTASH_TOKEN`;
- `QSTASH_URL` quando arriva da Vercel Marketplace/Upstash, per rispettare la regione/base URL generata;
- `TELEGRAM_BOT_TOKEN` oppure `BOTFATHER_TOKEN`.

Chat id Telegram:
- priorita al chat id salvato sul tenant in `restaurant_ai_config.notify_channels.telegram.chat_id`;
- fallback su `restaurant_members.telegram_chat_id`;
- niente fallback globale da `TELEGRAM_CHAT_ID` o `BOTFATHER_CHAT_ID` per i promemoria SaaS, per evitare invii cross-tenant.

Controllo locale senza stampare segreti:

```powershell
node scripts/check-reminder-delivery-env.mjs
```

Nota Vercel: quando `QSTASH_TOKEN` arriva da integrazione Marketplace come variabile sensibile, `vercel env pull` puo scriverlo in `.env.local` come valore vuoto. In quel caso il controllo locale lo considera valido solo se vede anche le chiavi QStash correlate e `npx vercel env ls production` mostra `QSTASH_TOKEN` presente come `Encrypted`.

Il runtime deve usare `QSTASH_URL` se presente e pubblicare verso `/v2/publish/<destination-url>` passando come destinazione l'URL pubblico reale di WePAX, non un endpoint locale e non un URL storage.

Se il progetto Vercel non e linkato in locale:

```powershell
npx vercel link
```

Poi verificare le env remote:

```powershell
npx vercel env ls production
```

Aggiungere le variabili mancanti in produzione:

```powershell
npx vercel env add APP_BASE_URL production
npx vercel env add SCHEDULED_ACTIONS_SECRET production
npx vercel env add QSTASH_TOKEN production
npx vercel env add TELEGRAM_BOT_TOKEN production
```

Se si usano gli alias gia presenti:

```powershell
npx vercel env add UPSTASH_QSTASH_TOKEN production
npx vercel env add BOTFATHER_TOKEN production
```

Il chat id del destinatario non va aggiunto come fallback globale per i promemoria SaaS: va salvato sul ristorante (`restaurant_ai_config.notify_channels.telegram.chat_id`) o sul membro (`restaurant_members.telegram_chat_id`).

Dopo una modifica env su Vercel serve un nuovo deploy per far leggere le variabili alle funzioni server.

## Controlli manuali

Dry run:

```powershell
Invoke-RestMethod "https://app.wepax.it/api/jobs/scheduled-actions/run?dry=1&limit=10" -Headers @{ Authorization = "Bearer <secret>" }
```

Esecuzione:

```powershell
Invoke-RestMethod "https://app.wepax.it/api/jobs/scheduled-actions/run?limit=10" -Headers @{ Authorization = "Bearer <secret>" }
```

Eseguire un singolo promemoria:

```powershell
Invoke-RestMethod "https://app.wepax.it/api/jobs/scheduled-actions/run-one" -Method POST -Headers @{ Authorization = "Bearer <secret>" } -ContentType "application/json" -Body '{"id":"<scheduled_action_id>"}'
```

## Estensioni future

Action type futuri possibili:
- `staff.followup.v1`;
- `reorder.check_return.v1`;
- `event.followup.v1`;
- `phone.call_review_due.v1`;
- `menu.republish_check.v1`.

Ogni nuovo type deve dichiarare:
- tabella target;
- campi modificabili;
- idempotenza;
- audit;
- cosa vede il ristoratore;
- cosa Nora puo dire solo dopo conferma reale.

# WePAX Super Admin / Billing Control V1

Stato: piano canonico prodotto, non implementazione.
Ultimo aggiornamento: 2026-07-06.

## Perche Esiste

WePAX e un SaaS multi-tenant. Il ristoratore lavora nel proprio locale; WePAX deve avere invece una console interna separata per controllare ristoranti, piani acquistati, rinnovi, pagamenti, consumi AI, salute tecnica e rischio operativo.

Questa console non e Nora e non e una pagina del ristorante. E una superficie piattaforma riservata a operatori WePAX autorizzati.

## Stato Reale Oggi

Esiste:

- modello tenant via `restaurant_members`, `user_settings.active_restaurant_id` e ruoli operativi del ristorante;
- confine documentato: manager/admin ristorante non devono gestire billing profondo;
- log tecnici in `interaction_logs.context`;
- router provider chat Groq/Gemini con attempt, timeout e failover;
- telemetria AI appena agganciata: provider, modello, token, costo stimato e sorgente prezzo.

Non esiste ancora:

- ruolo piattaforma/super admin separato dai ruoli del ristorante;
- schema billing SaaS;
- integrazione Stripe o altro provider pagamenti;
- pagina `/super-admin` o equivalente;
- dashboard cross-tenant;
- limiti piano/consumo applicati per tenant;
- alert rinnovi, sospensioni, trial o credito;
- viste aggregate su costo AI per ristorante;
- audit piattaforma separato dall'audit operativo del singolo tenant.

## Principio Di Sicurezza

Il super admin lavora sopra i tenant, non dentro un tenant.

Regole:

- accesso separato dai ruoli `owner/admin/manager/staff` del ristorante;
- nessun `restaurant_id` client-side come fonte di autorizzazione;
- ogni API super admin verifica ruolo piattaforma server-side;
- letture cross-tenant solo da endpoint dedicati e auditati;
- scritture ad alto impatto sempre confermate e registrate;
- nessun dato cliente sensibile mostrato in dashboard aggregate se non serve al controllo piattaforma;
- nessuna scorciatoia con service role esposta al client.

## Aree Della Console

### 1. Tenant Registry

Obiettivo: sapere quali ristoranti esistono e in che stato sono.

Dati minimi:

- ristorante;
- proprietario/account principale;
- stato: trial, active, past_due, suspended, cancelled, internal_test;
- piano attivo;
- data attivazione;
- prossimo rinnovo;
- ultimo accesso utile;
- moduli abilitati;
- ambiente: produzione, test, demo.

### 2. Billing E Rinnovi

Obiettivo: verificare chi paga, chi scade, chi e bloccato e chi va seguito.

Dati minimi futuri:

- piano acquistato;
- prezzo mensile/annuale;
- rinnovo prossimo;
- stato pagamento;
- invoice id/provider;
- metodo pagamento presente o assente;
- solleciti inviati;
- grace period;
- note commerciali interne.

Azioni sensibili:

- sospendere tenant;
- riattivare tenant;
- cambiare piano;
- prorogare trial;
- correggere rinnovo;
- segnare pagamento manuale.

Tutte richiedono conferma e audit.

### 3. Consumi AI E Provider

Obiettivo: capire quanto costa Nora/Director per tenant e prevenire sprechi.

Fonti gia disponibili dopo `N.nora.ai-usage-cost-telemetry.v1`:

- `interaction_logs.context.selected_provider`;
- `interaction_logs.context.selected_model`;
- `interaction_logs.context.ai_prompt_tokens`;
- `interaction_logs.context.ai_completion_tokens`;
- `interaction_logs.context.ai_total_tokens`;
- `interaction_logs.context.ai_input_usd_per_million`;
- `interaction_logs.context.ai_output_usd_per_million`;
- `interaction_logs.context.ai_input_cost_usd`;
- `interaction_logs.context.ai_output_cost_usd`;
- `interaction_logs.context.ai_estimated_cost_usd`;
- `interaction_logs.context.ai_cost_source`;
- `interaction_logs.context.chatProviderAttempts`.

Vista futura:

- costo AI per ristorante per giorno/mese;
- numero conversazioni AI;
- token medi per risposta;
- provider piu usato;
- fallback/errori provider;
- costo per modulo: Nora, Director, Docs, Web Research quando distinguibile;
- tenant oltre soglia;
- suggerimento operativo: cache, piano superiore, ottimizzazione prompt, provider alternativo.

### 4. Moduli E Feature Entitlements

Obiettivo: collegare piano commerciale e funzioni abilitate.

Esempi:

- prenotazioni base;
- eventi/preventivi;
- menu pubblico;
- staff planning;
- HACCP;
- registro telefonate;
- Nora advanced;
- Director;
- web research governata;
- esportazioni avanzate;
- canali esterni.

Regola: il frontend puo nascondere o mostrare, ma il backend deve sempre controllare entitlement server-side.

### 5. Health Operativo Piattaforma

Obiettivo: vedere se un tenant e sano o si sta rompendo.

Segnali:

- errori API recenti;
- provider AI falliti;
- job cron falliti;
- dimensione tabelle/log anomala;
- migrazioni mancanti;
- storage vicino al limite;
- uso telefono/web/provider sopra soglia;
- ristorante senza owner valido;
- inviti team pendenti o scaduti.

### 6. Audit Piattaforma

Obiettivo: sapere chi ha fatto cosa sopra i tenant.

Eventi:

- accesso super admin;
- vista dettaglio tenant;
- cambio piano;
- sospensione/riattivazione;
- modifica limiti;
- nota commerciale;
- forzatura manuale pagamento;
- esportazione dati;
- consultazione log sensibili.

## Schema Futuro Candidato

Da implementare solo in uno step DB dedicato, dopo review del repo reale.

Tabelle candidate:

- `platform_admin_users`: utenti autorizzati a console piattaforma;
- `tenant_accounts`: stato SaaS del tenant/ristorante;
- `tenant_plans`: catalogo piani;
- `tenant_subscriptions`: piano attivo, rinnovo, stato;
- `tenant_billing_events`: eventi provider pagamento e interventi manuali;
- `tenant_entitlements`: funzioni abilitate per tenant;
- `platform_audit_logs`: audit super admin;
- `tenant_ai_usage_daily`: aggregato giornaliero derivato dai log, opzionale per performance, con costo gia storicizzato e non ricalcolato dai prezzi correnti.

Nota: non duplicare dati gia presenti in `restaurants` o `restaurant_members`; collegare tramite `restaurant_id` e usare tabelle piattaforma solo per stato SaaS e controllo cross-tenant.

Nota costo AI storico: salvare sempre prezzo input/output per milione e costo calcolato al momento della chiamata o dell'aggregazione del log. Il costo storico non va ricalcolato usando il listino corrente, perche i prezzi provider possono cambiare nel tempo.

## Sequenza Operativa Consigliata

1. Mappare schema attuale `restaurants`, `restaurant_members`, `user_settings`, `interaction_logs` e ruoli reali.
2. Definire ruolo piattaforma fail-closed, separato da membership ristorante, con RLS/API dedicate prima di qualsiasi vista cross-tenant.
3. Creare schema base super admin: account tenant, piano, subscription, entitlement, audit.
4. API read-only super admin: lista tenant, dettaglio tenant, billing snapshot, AI usage snapshot.
5. UI `/super-admin`: lista ristoranti, filtri stato, dettaglio tenant, tab Billing, tab Consumi AI, tab Health, tab Audit.
6. Aggregatore AI usage daily: da `interaction_logs.context` a tabella giornaliera, senza dati conversazione grezzi.
7. Integrazione provider pagamento: Stripe o alternativa, con webhook verificato e idempotente.
8. Azioni confermate: cambio piano, trial extension, sospensione/riattivazione, note commerciali.
9. Entitlement enforcement server-side nei moduli pagati.
10. Alert interni: rinnovi, past due, consumo AI anomalo, provider failure, tenant senza owner.

## Cosa Non Fare

- Non inserire billing nella pagina admin ristorante come controllo completo.
- Non usare i ruoli `owner/admin/manager` come super admin.
- Non esporre token provider, raw prompt, raw response o segreti.
- Non mostrare dati cliente cross-tenant nelle viste aggregate.
- Non fare sospensioni automatiche senza grace policy scritta.
- Non collegare Nora a pagamenti reali senza conferma e tool dedicato.
- Non trattare il costo stimato AI come fattura: e metrica operativa, non documento contabile.

## Relazione Con Nora E Director

Nora resta dentro il tenant e non vede la console super admin.

Director piattaforma futuro puo usare dati aggregati per suggerire a WePAX:

- tenant a rischio rinnovo;
- tenant con alto consumo AI;
- provider instabile;
- modulo poco usato rispetto al piano;
- potenziale upgrade o supporto commerciale.

Questi suggerimenti non autorizzano modifiche automatiche su pagamenti, piani o sospensioni.

## Primo Step Tecnico Sensato

`N.platform.super-admin-foundation.1`

Perimetro consigliato:

- nessuna integrazione pagamento ancora;
- schema piattaforma minimo e audit;
- ruolo `super_admin`/piattaforma separato dai ruoli ristorante, verificato server-side e fail-closed;
- RLS/API dedicate: nessun utente loggato normale puo interrogare aggregati cross-tenant passando un `restaurant_id` arbitrario;
- API read-only lista/dettaglio tenant;
- consumo AI letto dai meta gia presenti in `interaction_logs.context`, usando prezzo e costo storicizzati nel log;
- UI super admin read-only con filtri e KPI;
- nessuna sospensione, nessun cambio piano, nessun writer sensibile;
- requisito di chiusura: dimostrare con controllo statico/API che i ruoli tenant owner/admin/manager/staff non accedono alla console piattaforma e non leggono dati cross-tenant.

Obiettivo: vedere il SaaS prima di comandarlo.
# WePAX MCP Strategy V1

## Stato
- Documento canonico strategico.
- Questo step non introduce runtime MCP dentro Nora.
- Questo step non introduce dipendenze MCP nel progetto applicativo.
- Priorita reale: Developer MCP V1, poi read-only operativo, poi eventuali azioni controllate.

## Principio Fondamentale
MCP non e il cervello di WePAX.

WePAX resta:
- deterministic-first;
- tenant-first;
- fail-closed;
- governato dalle API e dalle regole applicative gia presenti.

Nora resta l'assistente operativa nativa.
Director resta il livello decisionale e spiegabile.
Groq o altri modelli esterni restano turbo linguistico, non motore decisionale principale.

## Visione MCP In WePAX
MCP in WePAX e il protocollo controllato con cui Nora, Director e gli strumenti di sviluppo possono accedere a dati, tool e workflow reali, senza creare integrazioni disordinate o accessi generici al sistema.

MCP deve servire a:
- dare contesto reale agli strumenti AI;
- ridurre copia-incolla e perdita di contesto nello sviluppo;
- collegare GitHub, Vercel, documentazione, canonici e log;
- preparare in futuro tool operativi read-only per Nora;
- preparare solo successivamente azioni operative confermate e tracciate.

## Confine Nora / Studio
Guida canonica dedicata: `docs/wepax-ai-assistants-boundary-v1.md`.

Un futuro assistente `Studio` / `Assistente Ufficio` non deve usare MCP o tool equivalenti per aggirare il confine di Nora.

Regole:
- Nora usa tool WePAX solo nel perimetro ristorante e tenant-safe;
- Studio usa eventuali tool ufficio con permessi separati;
- nessun tool Studio puo leggere o scrivere liberamente il DB operativo WePAX;
- nessun tool Nora puo leggere liberamente email, cartelle, calendario o file personali;
- il passaggio tra i due assistenti avviene solo tramite ponte controllato con payload minimo, fonte dichiarata, `restaurant_id`, permessi e audit.

Esempio corretto:
- Studio legge una email autorizzata;
- Studio estrae nome, telefono, data, persone, richiesta e note operative;
- Nora riceve quel payload minimo e prepara una bozza evento o prenotazione;
- WePAX salva solo dopo conferma se l'azione tocca dati reali o cliente.

MCP non autorizza di per se il ponte. Il ponte va progettato e approvato come capability separata.

## Livello A - Developer MCP V1
Uso primario e prioritario.

Serve per aiutare Codex, Claude o altri strumenti di sviluppo a lavorare meglio sul progetto.

Puo includere:
- GitHub MCP per repository, commit, pull request, issue e file;
- Vercel MCP per deploy, build log, errori produzione e stato ambiente;
- Canonici WePAX MCP o risorse equivalenti per pipeline, mappa operativa, regole stabili e prompt di continuita;
- documentazione interna e manuali tecnici/operativi.

Obiettivo:
- ridurre errori;
- ridurre copia-incolla;
- ridurre perdita di contesto;
- ridurre patch incoerenti.

## Livello B - WePAX Read-Only MCP V1
Da introdurre dopo Developer MCP.

Serve per permettere a Nora e Director di leggere stato operativo reale senza modificare dati.

Tool candidati read-only:
- `wepax.getTodayServiceStatus`
- `wepax.getReservationsByDate`
- `wepax.getTableSituation`
- `wepax.getOpenServiceOrders`
- `wepax.getHaccpStatus`
- `wepax.getEventsToday`
- `wepax.searchOperationalMemory`
- `wepax.getDirectorSignals`
- `wepax.prepareServiceBriefingPreview`

Regole:
- solo lettura;
- `restaurant_id` obbligatorio;
- nessun accesso cross-tenant;
- output normalizzato e UI-safe;
- nessuna esposizione di UUID o dati tecnici inutili all'utente finale;
- fail-closed se mancano permessi, contesto o tenant.

## Livello C - WePAX Action MCP V1
Da introdurre solo dopo consolidamento del read-only.

Serve per azioni operative reali, ma sempre controllate.

Tool candidati:
- `wepax.prepareReservationChange`
- `wepax.createServiceOrder`
- `wepax.closeHaccpFollowup`
- `wepax.prepareCustomerMessage`
- `wepax.createEventInquiryNote`
- `wepax.prepareServiceBriefing`
- `wepax.prepareDepartmentOrder`

Regole:
- write action mai automatica se rischiosa;
- conferma utente obbligatoria dove l'azione modifica dati reali;
- audit log obbligatorio;
- permessi minimi;
- `restaurant_id` obbligatorio;
- nessun comando shell libero;
- nessun accesso generico al database;
- nessun secret in prompt, log o descrizioni tool;
- fail-closed in caso di dubbio.

## Cose Vietate
MCP in WePAX non deve:
- esporre shell generica;
- permettere query SQL libere da modello;
- esporre service role key, token, segreti o variabili sensibili;
- permettere modifiche senza conferma;
- aggirare RLS o logica tenant;
- far vedere al cliente dati admin o bozze interne;
- diventare un secondo backend parallelo;
- duplicare logica gia presente nelle API WePAX;
- sporcare UI e copy utente con termini tecnici.

## Architettura Desiderata
```text
Nora / Director / Codex
  -> MCP client
  -> MCP server controllati
  -> API WePAX / GitHub / Vercel / documentazione / log
  -> risposta normalizzata, tenant-safe, auditabile
```

## Principio Tecnico
Ogni tool MCP WePAX deve seguire il pattern stabile del progetto:

```text
DBRaw -> normalize -> UI safe
```

Ogni tool deve rispettare:
- patch minima;
- niente refactor distruttivo;
- tenant-first;
- fail-closed;
- no fake casts;
- no output tecnico all'utente finale;
- linguaggio da ristoratore quando il contenuto e visibile in UI.

## Primo Step Reale Consigliato
Non implementare subito MCP runtime in Nora.

Prima consolidare i canonici con:
- sezione `WePAX MCP Strategy V1`;
- roadmap MCP A/B/C;
- regole di sicurezza;
- lista dei tool candidati;
- esclusione esplicita di shell, SQL libero e secrets;
- priorita a Developer MCP V1.

Poi, in uno step successivo, valutare:
- GitHub MCP;
- Vercel MCP;
- eventuale MCP interno per canonici/documentazione;
- solo dopo, WePAX Read-Only MCP.

# WePAX AI Assistants Boundary V1

## Stato
- Documento canonico strategico.
- Questo step non introduce runtime Studio.
- Questo step non introduce accessi email, file personali, calendario, cartelle locali o strumenti amministrativi.
- Questo step non introduce UI visibile, tabelle, migration o nuove dipendenze.
- Scopo: fissare il confine tra Nora Ristorante e un futuro assistente ufficio, prima di qualunque integrazione tecnica.

## Perche Esiste Questo Confine
WePAX e il sistema operativo del ristorante. Nora deve restare la direttrice operativa digitale del locale, dentro i dati e le azioni del ristorante.

Un futuro assistente personale o amministrativo puo essere utile, ma non deve trasformare Nora in un assistente generico da ufficio e non deve aprire accessi personali dentro il database operativo del ristorante.

Principio stabile:

```txt
Nora governa il ristorante.
Studio governa l'ufficio.
Il ponte passa solo il necessario.
```

## Stato Reale Attuale Di Assistant V7
La pipeline attuale e centrata su Nora e sul ristorante:
- `app/api/assistant_v7/4_operations.ts` coordina flussi operativi, prenotazioni, WhatsApp bridge, menu, riordini, briefing, front office, goal Nora e operazioni sala.
- `app/api/assistant_v7/3_groq_and_rag.ts` costruisce contesto, memoria, prompt, grounding operativo, cattura correzioni, governance memoria e final shaping.
- `app/api/assistant_v7/assistant_operational_router.ts` intercetta richieste operative e indirizza verso flussi reali quando esistono.
- `app/api/assistant_v7/assistant_task_state.ts` mantiene il lavoro aperto tra moduli come staff, setup, prenotazioni e operations.
- `app/api/assistant_v7/assistant_memory_context.ts` legge memoria tenant-safe da `ops_memory_items`, inclusi blocchi piccoli separati per stile, preferenze locali e correzioni recenti.
- `app/api/assistant_v7/assistant_nora_operations_command_suite.ts` normalizza la risposta operativa in fatto davvero, preparato, da confermare, bloccato, criticita e prossima mossa.
- `app/api/assistant_v7/assistant_nora_agentic_goals.ts` prepara goal e controlli programmati per il ristorante, salvandoli solo dopo conferma.
- `lib/ops-scheduled-actions.server.ts` esegue azioni programmate governate e tenant-safe.

Questa architettura non contiene oggi un assistente ufficio separato. Non va forzata aggiungendo email, calendario o file personali dentro Nora.

## Nome E Ruolo Degli Assistenti

### Nora Ristorante
Nome canonico consigliato: `Nora Ristorante`.

Ruolo:
- direttrice operativa digitale del locale;
- vive dentro WePAX;
- lavora su dati, moduli, memoria e azioni del ristorante;
- risponde alla domanda: cosa sta succedendo nel locale e qual e la prossima azione migliore.

Ambiti Nora:
- prenotazioni;
- tavoli, sale e aree;
- eventi, feste e preventivi del ristorante;
- menu del locale, menu eventi e archivio piatti;
- clienti del ristorante;
- staff collegato al servizio;
- briefing, debrief e ordini di servizio;
- riordini;
- HACCP e controlli operativi;
- inizio e fine servizio;
- criticita operative;
- memoria ristorante;
- storico operativo tenant-safe.

Nora puo leggere e agire solo nel perimetro WePAX autorizzato dal tenant e dal ruolo utente.

### Studio / Assistente Ufficio
Nome canonico provvisorio: `Studio`.
Nome descrittivo alternativo: `Assistente Ufficio`.

Decisione consigliata:
- usare `Studio` come nome breve interno/prodotto;
- usare `Assistente Ufficio` quando serve spiegare il ruolo senza ambiguita.

Ruolo:
- assistente digitale personale e amministrativo;
- non e Nora;
- puo vivere accanto a WePAX o fuori da WePAX;
- lavora su fonti e permessi separati;
- risponde alla domanda: cosa devo preparare, ordinare, controllare o ricordare per Silvan.

Ambiti Studio:
- email;
- documenti;
- PDF;
- Excel;
- preventivi;
- contratti;
- scadenze;
- fornitori;
- pagamenti;
- calcoli;
- file personali;
- cartelle;
- pratiche consulente;
- promemoria;
- riepiloghi;
- calendario.

Studio non deve avere mani libere sul database operativo del ristorante.


## Confine Super Admin / Piattaforma

Il futuro Super Admin WePAX e una console piattaforma separata da Nora Ristorante e da Studio Ufficio.

Ruolo:
- controllare tenant, piani, rinnovi, pagamenti, entitlements, consumi AI, health tecnica e audit piattaforma;
- lavorare sopra i ristoranti, non dentro il flusso operativo di un singolo ristorante;
- usare permessi piattaforma server-side, distinti dai ruoli `owner/admin/manager/staff` del locale.

Non deve:
- diventare un ruolo del ristorante;
- esporre dati cliente cross-tenant quando bastano aggregati;
- permettere a Nora di modificare pagamenti, piani o sospensioni senza tool dedicato, conferma e audit;
- usare il costo AI stimato come fattura contabile.

Guida canonica: `docs/wepax-super-admin-billing-control-v1.md`.
## Separazione Dati E Permessi

### Confine Nora
Nora puo usare:
- dati WePAX filtrati per `restaurant_id`;
- memoria operativa del ristorante;
- procedure tenant;
- fonti governate collegate al ristorante;
- strumenti interni sicuri;
- azioni applicative esistenti e auditabili.

Nora non puo usare liberamente:
- email personali;
- cartelle personali;
- documenti privati non collegati al tenant;
- calendario personale;
- contratti o pratiche amministrative non importate in un flusso WePAX governato;
- accessi generici a file system, posta o account esterni.

### Confine Studio
Studio puo usare solo fonti amministrative/personali esplicitamente collegate e autorizzate.

Studio non puo:
- scrivere direttamente nel DB operativo WePAX;
- leggere liberamente prenotazioni, clienti, tavoli o memoria del ristorante;
- creare eventi, preventivi, prenotazioni o ordini in WePAX senza passare da un ponte governato;
- usare `restaurant_id` o dati tenant come scorciatoia non autorizzata;
- inviare messaggi ufficiali, effettuare pagamenti o modificare contratti senza conferma.

## Ponte Controllato Nora Studio
Il ponte e l'unico modo in cui i due assistenti possono collaborare.

Esempio corretto:

```txt
Email completa del cliente
-> Studio estrae un payload minimo
-> Nora riceve solo i dati operativi necessari
-> Nora prepara una richiesta evento o una prenotazione in WePAX
-> il ristoratore conferma l'azione delicata
-> WePAX salva e registra audit
```

Payload operativo minimo consigliato per richiesta evento:
- nome cliente;
- telefono o email se serve ricontatto;
- data richiesta;
- fascia oraria;
- numero persone;
- tipo evento;
- richiesta sintetica;
- note operative utili;
- fonte `studio_bridge`;
- consenso o permesso disponibile quando rilevante.

Il ponte non deve passare l'intero contenuto originale se non serve. Se il documento originale e necessario come allegato, deve essere trattato come allegato governato, non come testo libero da infilare nel prompt.

## Livelli Di Autonomia Condivisi

### Livello 1 - Prepara
Azioni consentite senza conferma forte quando restano interne:
- preparare riepilogo;
- preparare bozza;
- generare PDF interno;
- precompilare form;
- segnalare anomalia;
- creare promemoria interno;
- aggiungere nota interna non pubblica.

### Livello 2 - Propone E Chiede Conferma
Richiede conferma breve:
- creare evento da dati estratti;
- spostare prenotazione;
- preparare invio cliente o fornitore;
- archiviare documento;
- aggiornare dati sensibili;
- collegare documento amministrativo a pratica ristorante.

### Livello 3 - Esegue Solo Cose Sicure
Esecuzione ammessa quando l'azione e reversibile, interna, auditabile e nel perimetro permessi:
- aprire pagina;
- precompilare form;
- salvare bozza interna;
- generare file interno;
- leggere dati autorizzati;
- creare nota interna;
- programmare controllo interno confermato.

## Azioni Sempre Con Conferma
Serve sempre conferma esplicita per:
- cancellazioni;
- modifiche prezzi;
- modifiche allergeni;
- pubblicazioni;
- disponibilita visibile al cliente;
- invii ufficiali a clienti, staff o fornitori;
- dati contrattuali o lavoro;
- pagamenti;
- dati sensibili;
- azioni irreversibili;
- azioni cross-system.

## Rischi Principali
- Confusione identitaria: Nora risponde da assistente generica e perde il mestiere del ristorante.
- Leakage dati: dati personali o amministrativi entrano nel contesto ristorante senza bisogno.
- Cross-tenant: un payload esterno finisce nel tenant sbagliato o senza `restaurant_id` verificato.
- Scritture non governate: Studio prova a creare o modificare record WePAX senza ponte e conferma.
- Prompt stuffing documentale: email o PDF lunghi portano istruzioni non fidate dentro Nora.
- Falsi successi: il sistema dice salvato, inviato o archiviato senza verifica reale.
- Dati regolati liberi: contratti, privacy, HACCP legale, pagamenti o lavoro diventano regole libere non governate.
- Esperienza utente confusa: il ristoratore non capisce se sta parlando con Nora o con Studio.

## Mitigazioni Obbligatorie
- `restaurant_id` obbligatorio per ogni passaggio verso WePAX.
- Nessun cross-tenant.
- Fail-closed se manca tenant, permesso, fonte o conferma.
- Payload minimo tra Studio e Nora.
- Nessun accesso Studio diretto alle API operative di scrittura.
- Nessun allegato personale nel prompt Nora senza normalizzazione e motivo operativo.
- Audit per ogni handoff e azione applicata.
- Verifica reale prima di dichiarare salvataggio, invio, archiviazione o promemoria.
- Linguaggio visibile da ristoratore, non da sviluppatore.

## Dove Registrare La Separazione
File canonici da mantenere allineati:
- `docs/wepax-ai-assistants-boundary-v1.md`: fonte principale del confine Nora/Studio.
- `docs/nora-operational-master.md`: sintesi strategica e regole vive.
- `docs/nora-prompt-unico-continuazione.md`: promemoria per riprese future.
- `docs/wepax-mcp-strategy-v1.md`: confini futuri per tool e accessi controllati.
- `docs/nora-director-operational-autonomy-foundation.md`: autonomia Nora/Director e azioni cross-system.

Non aggiornare `docs/cosa-fa-il-sistema.md` finche non esiste una funzione visibile o usabile dal ristoratore.

## Roadmap Consigliata

### Blocco 1 - Canonico Boundary
Obiettivo:
- fissare Nora Ristorante, Studio e ponte controllato;
- dichiarare cosa non si implementa ora;
- evitare che future patch mischino dati ristorante e ufficio.

Output:
- questo documento;
- riferimenti nei canonici principali.

### Blocco 2 - Design Tecnico Del Ponte
Obiettivo:
- definire DTO minimi per handoff Studio -> Nora;
- definire categorie sorgente, consenso, confidenza e dati richiesti;
- definire errori fail-closed.

Output possibile:
- doc tecnico del bridge;
- nessun runtime;
- nessun DB, salvo proposta esplicita.

### Blocco 3 - Router Di Regia Concettuale
Obiettivo:
- disegnare come una futura cabina di regia decide se una richiesta appartiene a Nora, Studio o ponte;
- impedire che Nora assorba richieste da ufficio personale;
- impedire che Studio tocchi operazioni ristorante.

Output possibile:
- matrice intent;
- regole di fallback;
- nessun accesso esterno.

### Blocco 4 - Runtime Minimo Solo Su Payload Esplicito
Obiettivo:
- accettare solo un payload operativo gia normalizzato, non email o file liberi;
- far preparare a Nora bozza evento/prenotazione/nota interna;
- chiedere conferma prima di salvare.

Prerequisiti:
- decisione esplicita;
- schema payload approvato;
- audit definito;
- test tenant-safe.

### Blocco 5 - Studio Separato
Obiettivo:
- progettare Studio come assistente separato con accessi propri;
- nessun collegamento diretto al DB operativo WePAX;
- ponte verso Nora solo con payload minimo e permessi.

Prerequisiti:
- scelta prodotto;
- scelta canali;
- policy dati;
- conferme per email, file, calendario e pagamenti.

## Primo Step Consigliato
Primo step corretto: docs-only canonico.

Non introdurre ora:
- email;
- calendario;
- file personali;
- nuove tabelle;
- migrazioni;
- UI;
- runtime bridge;
- nuove capability in Nora.

Quando questo confine e registrato, il prossimo lavoro pratico puo tornare alla memoria e qualita risposta di Nora senza rischiare di mescolarla con Studio.

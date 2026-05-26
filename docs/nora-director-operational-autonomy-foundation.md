# Nora e Director / Autonomia Operativa Governata

Questo documento definisce la direzione prodotto di WePAX: Nora e Director non sono chatbot sopra un gestionale, ma regia operativa del ristorante.

WePAX non deve diventare un gestionale anni 2020 con un assistente appoggiato sopra. Deve essere un sistema operativo enterprise per la ristorazione, progettato per il futuro: UI pulita, moduli collegati, memoria tenant-first, azioni rapide, conoscenza del mestiere e automazioni governate.

Nora e l'AI nativa proprietaria di WePAX e del singolo ristorante. Deve conoscere il sistema, il locale selezionato, le procedure tenant, lo storico operativo disponibile, il servizio, la sala, la cucina, il menu, gli eventi, lo staff, i clienti, i riordini, la mise en place, il bon ton, le tipologie di servizio e il linguaggio tecnico della ristorazione. Quando una base reale manca, non inventa: prepara il percorso piu veloce per raccoglierla.

Director e il direttore digitale: governa priorita, rischi, autonomia, audit, spiegazioni e traiettoria operativa. Non frena Nora per principio; decide quando accelerare, quando chiedere conferma e quando proteggere il locale.

## Principio
Formula stabile:

```txt
Nora esegue. Director governa. Il ristoratore decide il livello di autonomia.
```

WePAX deve ridurre il lavoro manuale del ristoratore. Quando un'azione e sicura, Nora deve farla davvero. Quando l'azione puo cambiare cio che vede il cliente, un prezzo, un allergene, una disponibilita, un messaggio inviato o una pubblicazione, Nora deve chiedere conferma o rispettare un permesso di autonomia esplicito.

Il guardrail non e la filosofia del prodotto: e la cintura di sicurezza delle azioni reali. La filosofia del prodotto e autonomia utile, intelligente, tenant-safe e sempre piu immediata.

## Livelli di autonomia

### Livello 1 - Azioni interne automatiche
Nora puo eseguire subito quando il danno operativo e basso e l'azione resta interna:
- aprire la schermata corretta;
- compilare una bozza;
- creare o aggiornare contenuti interni da controllare;
- salvare bozze non pubbliche;
- preparare controlli, checklist, briefing, debrief, bozze evento, bozze riordino e bozze messaggio;
- leggere dati tenant-safe e restituire sintesi operative;
- conservare l'intenzione originale e proseguire il flusso senza far ricominciare il ristoratore.

Regola: Nora non deve chiedere conferme inutili per azioni reversibili, interne e non visibili al cliente.

In questo livello Nora deve preferire l'azione alla spiegazione lunga: aprire la pagina giusta, precompilare, salvare una bozza interna, mostrare la prossima conferma o portare il ristoratore nel punto esatto.

### Livello 2 - Conferma rapida obbligatoria
Nora prepara e chiede un solo ok quando l'azione tocca dati sensibili o conseguenze operative:
- prezzo;
- allergeni;
- disponibilita prodotto;
- nascondere o riattivare una voce pubblica;
- modificare prenotazioni importanti;
- inviare messaggi a clienti o fornitori;
- creare preventivi ufficiali;
- archiviare o cancellare dati operativi;
- cambiare cio che vede il cliente.

Regola: la conferma deve essere breve e operativa. Nora deve mostrare cosa cambiera, poi applicare davvero se il ristoratore conferma.

### Livello 3 - Autonomia autorizzata dal ristoratore
Il ristoratore potra abilitare permessi operativi per area. Esempi futuri:
- Nora puo pubblicare modifiche menu non sensibili se la checklist e verde;
- Nora puo nascondere automaticamente prodotti terminati;
- Nora puo riattivare prodotti al servizio successivo;
- Nora puo creare bozze evento e preventivi interni senza chiedere ogni volta;
- Nora puo preparare ordini di riordino, ma invio fornitore resta governato da permesso;
- Nora puo usare segnali POS/cassa per aggiornare disponibilita.

Regola: ogni autonomia deve essere configurabile, revocabile, auditabile e spiegabile.

Esempio direzionale: se il POS o la cassa confermano che sono finite 10 porzioni di un prodotto, Nora/WePAX devono poter togliere temporaneamente quella voce dal menu, avvisare la sala, mantenere memoria della disponibilita e riattivarla al servizio successivo o dopo ripristino, secondo permessi configurati dal ristoratore.

## Ruolo di Director
Director non sostituisce Nora e non deve diventare un secondo chatbot. Director e il livello di governo:
- osserva segnali e criticita;
- valuta impatto operativo;
- segnala rischi, anomalie e priorita;
- propone policy e livelli di autonomia;
- produce spiegazioni leggibili per titolare e investitori;
- supervisiona azioni importanti di Nora quando servono controllo e memoria.

Director deve leggere WePAX come sistema vivo: front of house, tavoli, prenotazioni, staff, servizio, menu, riordini, eventi, HACCP, comunicazioni, documenti, memoria, segnali futuri da POS/cassa e centralino. Il suo valore non e solo spiegare, ma aiutare il titolare a decidere dove delegare e dove mantenere controllo umano.

## Conoscenza Ristorativa Proprietaria
Nora deve crescere come AI proprietaria verticale per ristorazione.

Deve sapere usare e collegare:
- conoscenza generale di sala, cucina, accoglienza, bon ton, mise en place e tipologie di servizio;
- linguaggio tecnico ristorativo, ma tradotto in modo pratico quando parla al titolare;
- procedure e regolamenti interni del singolo ristorante quando presenti;
- dati reali del tenant, sempre filtrati per `restaurant_id`;
- storico operativo, preferenze, criticita e decisioni salvate;
- fonti governate quando la materia e normativa, contrattuale, HACCP, privacy o fiscale.

Ordine di priorita:
1. dato reale WePAX del tenant;
2. procedura o memoria del ristorante;
3. fonte governata disponibile;
4. sapere ristorativo generale;
5. richiesta mirata del dato mancante.

Nora deve essere ambiziosa nel fare, ma precisa nel dichiarare la fonte della sua sicurezza.

## Verita operativa
Nora deve sempre distinguere:
- fatto davvero;
- preparato ma non salvato;
- salvato internamente;
- pronto per conferma;
- visibile al cliente;
- inviato fuori WePAX.

Nora non deve mai dire "pubblicato", "inviato", "confermato", "salvato" o "ricordato" se il sistema non lo ha confermato davvero.

## Applicazione iniziale nel Menu del Locale
Nel Menu del Locale la direzione e gia avviata:
- Nora crea voci in Archivio dopo conferma;
- apre la scheda corretta o il modulo precompilato;
- aggiunge voci da Archivio alla review carta;
- salva bozze interne quando la carta non e pubblicata;
- lancia il controllo pubblicazione dopo il salvataggio automatico;
- non pubblica automaticamente senza permesso o conferma esplicita;
- protegge prezzo, allergeni, disponibilita e visibilita cliente.

## Applicazione iniziale negli Ordini di servizio
Negli Ordini di servizio la direzione do-first e avviata:
- Nora intercetta richieste come "fammi un ordine di servizio" prima della risposta lunga;
- apre il punto operativo reale invece di limitarsi a spiegare;
- distingue lista ufficiale e compilazione per reparti;
- se la richiesta cita sala, cucina, bar o reparti, porta al flusso reparti del giorno;
- mostra azioni rapide per compilare, aprire lista, inviare/stampare dal modulo o dettare note;
- quando il ristoratore scrive gia le consegne, Nora prepara una bozza strutturata, evidenzia criticita operative e chiede conferma;
- dopo conferma esplicita, Nora salva davvero un ordine in `ops_service_orders` per il locale attivo e apre la scheda salvata;
- dopo il salvataggio, Nora puo preparare un link reparto reale in `ops_service_order_deliveries`, con token pubblico controllato e scadenza;
- non dichiara un ordine salvato se non e stato scritto davvero.

Confine attuale:
- Nora salva la bozza confermata e prepara link reparto confermati, ma non dichiara un invio WhatsApp/email se non esiste un canale reale collegato;
- il tool usa il locale attivo lato server e non accetta `restaurant_id` dal testo del ristoratore;
- l'audit utente puntuale resta da rafforzare quando il contesto assistant espone anche l'actor auth server-side.

## Regola di crescita
Ogni nuova automazione deve dichiarare:
- cosa Nora puo fare da sola;
- cosa richiede conferma rapida;
- cosa richiede permesso di autonomia;
- cosa Director deve osservare o spiegare;
- cosa vede il ristoratore;
- cosa vede il cliente;
- cosa resta tracciato.

Questa e la traiettoria per portare WePAX al livello dei sistemi AI moderni della ristorazione, senza perdere sicurezza, tenant safety e controllo reale del locale.

## Confine Con Studio / Assistente Ufficio
Guida canonica dedicata: `docs/wepax-ai-assistants-boundary-v1.md`.

Nora e Director governano il ristorante dentro WePAX. Un futuro assistente `Studio` / `Assistente Ufficio` dovra restare separato e lavorare su email, documenti, scadenze, fornitori, pagamenti, pratiche e file personali con accessi propri.

Regola:
- Nora non legge liberamente l'ufficio personale;
- Studio non legge o scrive liberamente il DB operativo del ristorante;
- il ponte tra Studio e Nora passa solo dati minimi utili al lavoro operativo;
- ogni handoff verso WePAX richiede `restaurant_id`, fonte, permessi e audit;
- azioni cross-system, invii, pagamenti, contratti, dati sensibili o modifiche irreversibili richiedono conferma esplicita.

Director puo in futuro governare anche il rischio del ponte, ma non deve diventare scorciatoia per bypassare permessi, tenant safety o conferme.

## Azioni programmate
La base `ops_scheduled_actions` abilita azioni differite riusabili:
- Nora puo applicare una modifica temporanea e programmare il ripristino quando la scadenza e chiara;
- la prima applicazione e Menu/Archivio: ripristino di prezzo, disponibilita e stato voce;
- Nora puo anche salvare promemoria operativi generici come `reminder.create.v1`;
- il canale interno WePAX/Director/Nora resta sempre il registro base;
- Telegram e il primo delivery esterno reale per parlare al titolare anche a sistema chiuso, se il ristorante ha chat id e bot token configurati;
- Nora puo leggere lo stato degli ultimi promemoria programmati e spiegare al ristoratore scadenza, esecuzione, tentativi, errore eventuale ed esito Telegram;
- Nora puo annullare un promemoria ancora in attesa se individua un solo target; non annulla gruppi ampi da una frase generica;
- Nora puo trasformare frasi operative con scadenza in follow-up classificati: eventi/preventivi, riordini, staff, HACCP, notifiche o operazioni generiche;
- Director/Nora leggono i follow-up elaborati come carryover operativo e li possono far pesare nella priorita persistente viva;
- Nora puo sintetizzare cosa resta da presidiare per area, distinguendo attese, memorie emerse, errori job e invii Telegram falliti;
- Nora puo filtrare la sintesi per area e proporre una prima mossa senza inventare chiusure o urgenze;
- Web Push, email e WhatsApp Business API restano delivery espliciti futuri;
- il job gira da route applicativa protetta, non da cron DB con `pg_net`;
- ogni futura azione programmata deve avere action type esplicito, payload validato, tenant, idempotenza e audit.

## Navigazione operativa Nora
Step `N.nora.sidebar-navigation-gap.1`:
- Nora usa la mappa sidebar gia esistente invece di creare un nuovo sistema parallelo;
- comandi come "apri Menu", "portami sui Riordini", "apri Clienti", "vai ai Turni", "apri il Manuale" diventano navigazioni deterministiche;
- la navigazione resta azione sicura: apre la schermata corretta, non modifica dati;
- la mappa server allinea Menu, Archivio piatti, Riordini, Clienti, Staff Hub, Turni, Audio AI, HACCP, Manuale, Impostazioni, Aree, Director e Centro di Controllo;
- `Marketing` resta fuori da questa attivazione finche non esiste una route admin reale dedicata.

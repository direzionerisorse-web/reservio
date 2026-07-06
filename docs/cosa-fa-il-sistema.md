# Cosa fa il sistema

Questo file e il vademecum prodotto di WePAX/Reservio.

Serve a spiegare, con linguaggio da ristoratore, che cosa puo fare il sistema, pagina per pagina, e che cosa si puo chiedere a Nora. Non contiene note di sviluppo, nomi tecnici interni o dettagli di codice.

Regola viva:
- a ogni nuova implementazione chiusa e verificata, aggiornare questo file;
- descrivere solo funzioni realmente disponibili o visibili al ristoratore;
- distinguere sempre tra cosa il sistema fa da solo, cosa Nora puo preparare e cosa richiede conferma;
- non promettere automazioni future finche non sono operative.

## Memoria di Nora
Nora distingue tre tipi di memoria: filo del turno, candidato da verificare e memoria del locale gia confermata. Prima di far pesare una memoria, Nora usa una valutazione unica della traccia: che cosa e, quanto e fresca, se puo diventare memoria stabile e se puo essere usata nella risposta corrente. Il filo del turno aiuta a continuare una conversazione, ma non diventa regola del locale. Una preferenza o correzione diventa memoria stabile solo quando il sistema la salva e la verifica. Le memorie gia confermate possono aiutare la risposta, ma non superano dati live, sicurezza, privacy, allergeni, prezzi o una richiesta corrente chiara del ristoratore.

Nora puo tenere conto delle correzioni e preferenze del locale quando risponde.

Cosa puo fare:
- ricordare che il titolare preferisce un certo modo di parlare ai clienti;
- evitare frasi o aperture che il titolare ha corretto;
- restare sul tema operativo chiesto, senza scivolare su spiegazioni generiche;
- dare piu peso alle memorie piu vicine alla richiesta del momento;
- aprire una pagina `Conoscenza del locale` dove il ristoratore vede memorie operative Nora e Manuale interno disponibili per il locale;
- portare il ristoratore a `Conoscenza del locale` anche da richieste naturali come "apri Conoscenza", "apri memoria Nora" o "fammi vedere cosa sa Nora";
- riconoscere una correzione sulla risposta appena data, scusarsi in modo breve e ripartire dal lavoro giusto;
- da Nora Mobile, mantenere il filo della conversazione corrente usando sessione e stato thread del telefono, cosi risposte brevi come "ok", "fallo", "piu semplice" o "versione cliente" restano collegate al lavoro appena aperto;
- continuare il lavoro appena aperto quando il ristoratore scrive frasi brevi come "continua" o "ok continua", se il tema e ancora chiaro;
- mantenere anche lato sistema una traccia breve dei turni recenti utili, cosi Nora puo ritrovare meglio il filo dopo un refresh o quando la conversazione riparte poco dopo;
- usare uno stato di lavoro unico del turno, con obiettivo aperto, area operativa, dati mancanti e ultimo snapshot, cosi Nora continua meglio il lavoro quando il messaggio e coerente;
- recuperare piu rapidamente, nei turni ravvicinati, lo stesso contesto memoria del locale senza ricalcolarlo inutilmente a ogni messaggio;
- mantenere questa traccia breve anche quando Nora risponde con una risposta diretta del sistema, per esempio chiarimenti, stato del giorno, controlli prenotazione, aree o fallback operativi;
- evitare risposte da chatbot quando una memoria o correzione e attiva: meno formule generiche, piu prossima mossa pratica;
- restare piu reattiva quando un motore AI esterno e lento: il sistema prova a non lasciare la conversazione appesa e, se non riesce, torna a una risposta prudente senza inventare azioni fatte;
- usare una memoria come regola solo quando e chiara e affidabile; se e vecchia, ambigua o in conflitto, Nora deve chiedere conferma;
- usare le preferenze del locale come guida, senza trasformarle in regole assolute quando servono dati o conferme.
- aggiungere un solo suggerimento proattivo quando il sistema ha gia un segnale reale utile, per esempio una priorita aperta, un avviso del Centro Direzione o un contesto del locale collegato alla richiesta.

Regole importanti:
- Nora non deve dire che ha salvato una regola se il sistema non l'ha salvata davvero;
- Nora non deve aprire un secondo tema se il ristoratore sta gia confermando, correggendo, navigando o completando un'azione;
- Nora non crea, collega, invia o notifica solo perche ha dato un suggerimento proattivo;
- prezzi, allergeni, disponibilita, invii esterni, norme, pagamenti e dati sensibili restano da confermare o da trattare con fonti governate;
- una correzione ambigua vale per la conversazione, non come regola definitiva del locale.
- la pagina `Conoscenza del locale` e solo lettura: non salva, non cancella e non cambia regole del locale.
- cancellare o resettare la conversazione mobile azzera anche il filo operativo corrente.
- la traccia breve dei turni recenti non e una regola stabile del locale: aiuta Nora a continuare il lavoro aperto, ma non deve bloccare una nuova richiesta chiara su un altro tema.
- se il ristoratore chiede chiaramente un'altra pagina o un altro lavoro, per esempio "apri tavoli", Nora deve seguire la nuova richiesta invece di restare agganciata al tema precedente.
- Nora legge prima il tipo di richiesta corrente: comando operativo, navigazione, correzione, nuovo tema o continuazione. Per questo richieste come "segna no show Rossi", "apri clienti" o "mi segni presente oggi William" non devono essere confuse con il discorso precedente.

## Pagina pubblica del locale

La pagina pubblica e il punto di ingresso del cliente.

Cosa vede il cliente:
- informazioni del locale;
- disponibilita per prenotare;
- scelta di giorno, orario e persone;
- eventuali aree disponibili;
- conferma della richiesta o della prenotazione;
- link a privacy e termini;
- accesso alla carta pubblica se attiva.

Cosa serve al ristoratore:
- ricevere prenotazioni ordinate;
- evitare richieste fuori disponibilita;
- dare al cliente un percorso chiaro da telefono;
- mantenere separata la pagina cliente dalle pagine admin.

Cosa puo chiedere a Nora:
- "Nora, spiegami cosa vede il cliente quando prenota";
- "Nora, aiutami a migliorare il messaggio pubblico del locale";
- "Nora, controlla se il menu pubblico e coerente con la pagina del locale".

## Prenotazioni

La gestione prenotazioni serve a controllare richieste, tavoli, clienti, orari e note operative.

Cosa puo fare il ristoratore:
- da telefono, aprire `Giornata` per vedere nella stessa vista prenotazioni ed eventi/feste di una data;
- vedere prenotazioni del giorno;
- da telefono, aprire la vista `Oggi` mobile con prenotazioni, coperti, conferme mancanti, tavoli da assegnare e lista attesa;
- da telefono, scegliere oggi, domani o una data specifica;
- da telefono, leggere riepilogo per aree e orari con totale coperti;
- passare dalle prenotazioni agli eventi/feste dello stesso giorno;
- cercare da telefono per nome, telefono, area o note senza usare tabelle larghe;
- aprire il dettaglio mobile di una prenotazione e leggere dati servizio, note, cosa manca e suggerimento Nora;
- vedere un box `Prossimo passo` che segnala conferme, lista d'attesa o note da passare alla sala;
- da telefono, segnare una prenotazione di oggi come arrivata dopo conferma esplicita;
- aprire subito check-in e assegnazione tavoli dalla pagina di oggi;
- consultare lo storico;
- aprire il dettaglio di una prenotazione;
- creare o modificare prenotazioni;
- gestire nome, telefono, persone, data, orario e note;
- leggere note speciali, richieste cliente e informazioni utili per la sala;
- seguire lo stato operativo della prenotazione;
- usare link cliente per gestione o aggiornamenti quando disponibili.

Cosa puo chiedere a Nora:
- "Nora, apri Giornata da telefono";
- "Nora, organizziamo domani tra prenotazioni e feste";
- "Nora, che prenotazioni ho stasera?";
- "Nora, riassumimi le note importanti di oggi";
- "Nora, portami sulle prenotazioni di oggi";
- "Nora, apri Oggi da telefono";
- "Nora, controlliamo questa prenotazione da telefono";
- "Nora, apri check-in per gli arrivi";
- "Nora, andiamo ad assegnare i tavoli";
- "Nora, prepara la sala per stasera";
- "Nora, applica la proposta sala";
- "Nora, aiutami a modificare questa prenotazione";
- "Nora, prepara un messaggio per confermare al cliente";
- "Nora, quali tavoli possono creare problemi stasera?";

Regole importanti:
- Nora non deve confermare al cliente se il sistema non ha salvato davvero;
- la vista mobile `Giornata` legge insieme prenotazioni ed eventi per data, ma non salva modifiche;
- la vista mobile `Oggi` puo registrare l'arrivo solo con conferma del ristoratore e scrive solo l'orario di check-in;
- la vista mobile `Oggi` non crea clienti, non assegna tavoli, non cambia stato e non invia messaggi da sola;
- le modifiche importanti richiedono controllo;
- il ristoratore deve poter capire sempre cosa e stato registrato e cosa e solo proposto.

## Calendario e disponibilita

Il calendario aiuta a leggere giorni, carico, fasce orarie e andamento delle prenotazioni.

Cosa puo fare:
- vedere prenotazioni distribuite nel tempo;
- controllare giorni pieni o scarichi;
- individuare fasce orarie delicate;
- passare dal quadro calendario al dettaglio operativo;
- aiutare il ristoratore a decidere se accettare, spostare o distribuire meglio le prenotazioni.

Cosa puo chiedere a Nora:
- "Nora, com'e messa la settimana?";
- "Nora, quali giorni sono piu carichi?";
- "Nora, dove posso spostare una prenotazione?";
- "Nora, ci sono fasce orarie da proteggere?".

## Tavoli, aree e piantina

La gestione tavoli serve a trasformare le prenotazioni in sala reale.

Cosa puo fare il ristoratore:
- configurare aree del locale;
- gestire tavoli, posti e disposizione;
- leggere la piantina o la mappa operativa;
- da telefono, aprire la vista `Tavoli` mobile per controllare sala rapida, tavoli liberi, occupati, da controllare e prenotazioni senza tavolo;
- filtrare da telefono per area, tavoli liberi, occupati o da controllare;
- aprire il dettaglio mobile di un tavolo e leggere stato, capienza, cliente collegato, note e suggerimento Nora;
- vedere un riepilogo operativo con tavoli occupati, prenotati, indisponibili e prenotazioni ancora senza tavolo;
- da telefono, segnare o togliere il segnale `Tutti seduti` su un tavolo dopo conferma esplicita;
- assegnare prenotazioni ai tavoli;
- capire tavoli liberi, occupati o da controllare;
- ragionare su unione tavoli, capienza e area giusta;
- aprire pagine avanzate per gestione sala.

Cosa puo chiedere a Nora:
- "Nora, dove metto questa prenotazione?";
- "Nora, controlla i tavoli liberi per le 20:30";
- "Nora, portami nella mappa tavoli";
- "Nora, apri i tavoli da telefono";
- "Nora, controlliamo questo tavolo";
- "Nora, sistemiamo la sala per stasera";
- "Nora, assegna i tavoli che mancano";
- "Nora, libera tavolo 12";
- "Nora, fai checkout tavolo 8";
- "Nora, tavolo 8 tutti seduti";
- "Nora, togli tutti seduti dal tavolo 8";
- "Nora, metti Rossi al tavolo 12";
- "Nora, sposta tavolo 8 al tavolo 14";
- "Nora, tavolo 6 fuori uso";
- "Nora, riapri tavolo 6";
- "Nora, tavolo 8 siamo in 5";
- "Nora, aiutami a sistemare un tavolo da 8";
- "Nora, ho il tavolo 8 nervoso: cosa faccio adesso?";

Regole importanti:
- Nora legge prenotazioni e tavoli reali del locale;
- la vista mobile `Tavoli` puo aggiornare il segnale `Tutti seduti` solo con conferma del ristoratore;
- la vista mobile `Tavoli` non sposta, assegna o libera tavoli da sola: serve a leggere la sala e passare a Nora o alle pagine governate per azioni da confermare;
- puo preparare una proposta di assegnazione tavoli per le prenotazioni di oggi senza tavolo;
- se il ristoratore conferma la proposta, Nora aggiorna davvero prenotazione e tavolo quando i dati non sono cambiati nel frattempo;
- se il ristoratore chiede di liberare un tavolo in servizio, Nora puo chiudere il tavolo, renderlo libero e chiudere la prenotazione collegata;
- se il tavolo e solo prenotato ma non ancora in servizio, Nora apre la mappa tavoli per sganciarlo o spostarlo senza chiudere una prenotazione per errore;
- se il ristoratore dice che un tavolo e tutto seduto, Nora aggiorna il segnale operativo della sala;
- se il tavolo risulta libero, Nora non lo segna tutto seduto e apre la mappa per controllarlo;
- Nora puo assegnare una prenotazione riconosciuta a un tavolo libero;
- Nora puo spostare una prenotazione da un tavolo a un altro tavolo libero;
- Nora puo mettere fuori uso o riaprire un tavolo quando non c'e un cliente collegato;
- Nora puo aggiornare il numero di coperti reali su un tavolo in servizio;
- se un tavolo o una prenotazione sono stati modificati da qualcuno, Nora si ferma su quella riga e manda al controllo in mappa tavoli.

## Check-in e accoglienza

Il check-in serve a gestire l'arrivo del cliente e il passaggio tra prenotazione e servizio.

Cosa puo fare:
- cercare o aprire una prenotazione;
- segnare l'arrivo;
- aiutare a riconoscere il cliente;
- ridurre confusione all'ingresso;
- collegare presenza reale e gestione sala.
- mostrare il prossimo controllo utile: QR letto, tavolo assegnato e note cliente viste.

Cosa puo chiedere a Nora:
- "Nora, e arrivato il cliente delle 20:00";
- "Nora, segna arrivato Rossi";
- "Nora, fai check-in al tavolo 12";
- "Nora, aiutami a trovare questa prenotazione";
- "Nora, apri check-in";
- "Nora, controlliamo gli arrivi";
- "Nora, cosa devo controllare al check-in?".

Regole importanti:
- Nora puo segnare arrivato un cliente quando riconosce una sola prenotazione di oggi;
- se la prenotazione ha gia un tavolo assegnato, Nora prova anche a mettere quel tavolo come occupato;
- se trova piu clienti possibili o il tavolo risulta cambiato, si ferma e porta al controllo check-in o mappa tavoli.

## Centro di controllo e live cockpit

Il centro live serve a capire cosa richiede attenzione durante il servizio.

Cosa puo fare il ristoratore:
- da telefono, aprire `Sala live` mobile per vedere solo le priorita operative del momento;
- vedere tavoli occupati troppo a lungo, tavoli da controllare, prenotazioni senza tavolo, conferme mancanti, note cliente e lista attesa;
- filtrare le priorita tra urgente, da seguire e promemoria;
- aprire il dettaglio mobile di una priorita e passare alla vista corretta, per esempio `Tavoli` o `Oggi`;
- quando la priorita riguarda un tavolo o una prenotazione precisa, arrivare direttamente al dettaglio mobile corrispondente;
- chiedere a Nora una prossima mossa prudente senza applicare modifiche automatiche.

Cosa puo chiedere a Nora:
- "Nora, apri Sala live da telefono";
- "Nora, quali priorita ho adesso?";
- "Nora, controlliamo questa priorita";
- "Nora, cosa devo guardare prima durante il servizio?";

Regole importanti:
- la vista mobile `Sala live` non sostituisce il cockpit desktop completo;
- non modifica tavoli, prenotazioni o clienti da sola;
- apre il dettaglio preciso solo se quel tavolo o quella prenotazione esiste nei dati del ristorante attivo;
- le azioni sensibili restano da confermare nelle superfici governate o tramite tool reali di Nora.

Il centro di controllo e la vista per capire cosa sta succedendo nel locale.

Cosa puo fare:
- dare una lettura rapida del servizio;
- mostrare segnali operativi importanti;
- aiutare a decidere priorita;
- collegare prenotazioni, sala, servizio, criticita e prossime mosse;
- offrire una vista live quando il locale e in movimento.

Cosa puo chiedere a Nora:
- "Nora, dammi il quadro del servizio";
- "Nora, qual e la priorita adesso?";
- "Nora, cosa rischio stasera?";
- "Nora, fammi un briefing veloce prima del turno";
- "Nora, fammi un debrief a fine servizio".

## Briefing servizio e briefing a voce

Il briefing serve a trasformare quello che il titolare o il responsabile dice prima del servizio in un piano operativo.

Cosa puo fare:
- leggere prenotazioni, coperti, tavoli, check-in e note cliente del giorno;
- leggere anche gli ordini di servizio gia aperti per quel giorno;
- individuare tavoli senza assegnazione, picchi di arrivo, tavoli fuori uso, note da passare allo staff e capienze al limite;
- usare anche un briefing dettato a voce, quando Nora riceve il messaggio come input vocale;
- separare i punti per Sala, Accoglienza, Cucina, Bar, Pass e Pizzeria;
- preparare una bozza di ordine di servizio dal briefing;
- aprire Ordini di servizio per salvare, stampare o inviare ai reparti.

Cosa puo chiedere a Nora:
- "Nora, preparami il servizio di stasera";
- "Nora, questo e il briefing: tavolo 8 nervoso, cucina attenta sui secondi, Rossi arriva alle 20:30";
- "Nora, dal briefing crea gli ordini per sala e cucina";
- "Nora, fammi la lista da dare ai ragazzi";
- "Nora, cosa rischiamo stasera prima di aprire?".

Regole importanti:
- Nora non si limita a riassumere: trasforma il briefing in rischi, consegne e prossime azioni;
- Nora distingue cosa ha letto davvero, cosa ha preparato, cosa resta da confermare e quale prossima mossa conviene fare;
- gli ordini di servizio vengono salvati solo dopo conferma del ristoratore;
- se un punto riguarda prezzi, allergeni, messaggi esterni o disponibilita cliente, Nora lo segnala e richiede controllo.

## Clienti

L'area clienti serve a riconoscere persone, contatti e storico utile.

Cosa puo fare:
- cercare clienti;
- aprire da telefono una vista Clienti mobile essenziale;
- consultare dati di contatto;
- leggere contatti, note e storico essenziale senza usare una pagina desktop compressa;
- collegare prenotazioni e storico;
- aiutare a capire preferenze o note operative quando presenti;
- contattare manualmente il cliente via telefono, WhatsApp o email;
- aprire la scheda desktop completa quando serve lavorare sui dati;
- supportare messaggi e relazione con il cliente.

Cosa puo chiedere a Nora:
- "Nora, apri Clienti da telefono";
- "Nora, cercami questo cliente";
- "Nora, prepara un messaggio gentile per questo cliente";
- "Nora, riassumimi cosa devo ricordare prima di chiamarlo".

Regole importanti:
- la vista Clienti mobile V1 legge dati e apre canali di contatto manuali, non crea e non modifica clienti;
- WhatsApp ed email restano aperture manuali del canale: WePAX non dichiara messaggi inviati se non esiste un invio reale;
- i prompt verso Nora da Clienti mobile devono restare minimali e non portare note, email o telefono completi in URL;
- dalle superfici mobile, i prompt operativi verso Nora passano con handoff temporaneo del browser e non devono restare copiabili nella barra indirizzi;
- Nora non deve inventare ricordi cliente;
- se una memoria non esiste o non e pertinente, deve restare prudente.

## Registro Telefonate

Il Registro Telefonate serve a controllare chiamate, trascrizioni e richieste arrivate al locale.

Cosa puo fare il ristoratore:
- aprire il Registro Telefonate dalla dashboard admin;
- aprire da telefono la vista leggera `Richiami` dal Mobile Hub;
- vedere elenco chiamate con nome o numero, orario, durata, intento rilevato e stato di revisione;
- ricevere chiamate di prova da un telefono Android collegato come ponte passivo;
- filtrare per testo, stato, tipo richiesta e periodo;
- aprire il dettaglio della chiamata;
- leggere il suggerimento contestuale di Nora e la prossima mossa consigliata;
- ascoltare l'audio solo tramite link firmato temporaneo quando disponibile;
- leggere riepilogo, trascrizione e dati operativi rilevati;
- consultare la timeline degli aggiornamenti della chiamata;
- vedere se la chiamata e collegata a cliente, prenotazione o richiesta evento;
- segnare da telefono un richiamo come risolto con conferma;
- ignorare da telefono un richiamo indicando un motivo obbligatorio;
- usare Nora Mobile per dettare una nota operativa o farsi guidare, senza trasformare il microfono in telefonia.

Cosa puo chiedere a Nora:
- "Nora, portami al Registro Telefonate";
- "Nora, aiutami a capire quali chiamate devo controllare";
- "Nora, riassumimi questa telefonata";
- "Nora, questa chiamata sembra una richiesta evento?".

Regole importanti:
- il Registro Telefonate non crea automaticamente clienti, prenotazioni o eventi;
- la vista mobile Richiami non e un centralino e non fa rispondere Nora al telefono;
- i canali telefonici sono collegati al ristorante lato server: il telefono o provider non deve scegliere liberamente il ristorante;
- il ponte Android registra solo gli eventi chiamata di test: non risponde al telefono, non legge SMS e non gestisce SPID/CIE;
- i collegamenti e gli stati sono controlli interni del ristoratore;
- ignorare una telefonata richiede un motivo;
- chiudere come risolta una telefonata senza collegamenti richiede una nota;
- da mobile queste conferme avvengono in un pannello dedicato, non con finestre tecniche del browser;
- l'audio esterno del provider non viene mostrato direttamente;
- se manca audio, trascrizione o consenso, il sistema lo mostra come dato da verificare;
- ogni lettura resta legata al ristorante attivo.

## Menu del Locale

### Le mie carte

La pagina raccoglie le carte del locale e permette al ristoratore di gestire il menu pubblico.

Cosa puo fare il ristoratore:
- vedere le carte salvate;
- distinguere carte in bozza, pronte, pubblicate, sospese o archiviate;
- aprire una carta per modificarla;
- importare nuove voci da file;
- aggiungere blocchi o voci dall'Archivio piatti;
- preparare la pubblicazione;
- pubblicare o sospendere una carta;
- aprire il link pubblico della carta pubblicata;
- usare un link stabile pensato per QR fisici;
- generare il QR della carta dal lato admin;
- archiviare una carta senza cancellarla definitivamente.

Cosa vede il cliente:
- solo carte pubblicate;
- nessuna bozza;
- nessun file privato originale;
- nessuna rotta admin;
- nessun QR dentro la pagina cliente.

### Import e revisione carta

La review serve a trasformare un file caricato in una carta controllabile.

Cosa puo fare il ristoratore:
- caricare un file menu;
- leggere una preview comprensibile delle sezioni e delle voci trovate;
- controllare nome, prezzo, descrizione, allergeni e foto;
- correggere le righe importate;
- aggiungere una voce manuale;
- aggiungere una sezione nuova;
- aggiungere una voce singola dall'Archivio piatti;
- aggiungere un blocco intero dall'Archivio piatti;
- salvare una nuova bozza;
- ricevere da Nora una voce gia inserita nella review e, quando la carta non e pubblicata, trovarla gia salvata come bozza interna;
- aggiungere voci importate a una carta esistente;
- preparare la carta per la pubblicazione.

Regole importanti:
- la lettura PDF e una bozza da controllare, non una verita definitiva;
- pizze e vini sono letti meglio rispetto all'inizio, ma il ristoratore deve comunque revisionare;
- le righe dubbie restano chiuse in un'area separata;
- allergeni e prezzi non diventano definitivi senza controllo;
- una voce aggiunta dall'Archivio entra in carta come copia da controllare, non come legame live di modifica testo.
- il salvataggio automatico guidato da Nora resta interno: non pubblica la carta e non rende visibile una nuova voce al cliente.

### Archivio piatti e disponibilita

L'Archivio piatti contiene le schede riutilizzabili di piatti, bevande, vini e voci del locale.

Cosa puo fare il ristoratore:
- cercare una voce;
- aprire e modificare la scheda;
- controllare prezzo, descrizione, allergeni, stato e disponibilita;
- creare una nuova voce;
- usare una voce o un blocco nella carta come copia da controllare.

Cosa puo chiedere a Nora:
- "Nora, segna la bistecca terminata";
- "Nora, rimetti disponibile la margherita";
- "Nora, nascondi il tiramisu dalla carta";
- "Nora, metti il vino X non disponibile per stasera";
- "Nora, porta la margherita a 8 euro";
- "Nora, il calice di vermentino oggi costa 6 euro";
- "Nora, aumenta il tiramisu a 7,50".

Cosa fa Nora adesso:
- capisce anche frasi operative senza dire per forza "menu" o "archivio";
- cerca la voce nell'Archivio del locale attivo;
- prepara la modifica di prezzo, disponibilita o visibilita;
- chiede conferma breve;
- dopo conferma, aggiorna davvero la scheda archivio e registra audit;
- se la richiesta ha una scadenza chiara, prepara anche il ripristino automatico con i valori precedenti;
- non pubblica automaticamente una nuova carta.

Regole importanti:
- se trova piu voci possibili, Nora chiede quale usare;
- se non trova la voce, chiede il nome preciso o apre la creazione voce;
- una richiesta temporanea come "per stasera", "oggi" o "per 12 ore" cambia lo stato o il prezzo adesso e crea un ripristino programmato quando la scadenza e chiara;
- il ripristino automatico viene eseguito dal job programmato protetto del sistema, non da un cron dentro il database.

## Azioni Programmate

Le azioni programmate servono a fare qualcosa piu tardi senza obbligare il ristoratore a ricordarselo.

Cosa puo fare:
- ripristinare prezzi o disponibilita del Menu dopo una scadenza;
- preparare una base riutilizzabile per promemoria, follow-up, riordini, staff, eventi e telefonate;
- eseguire solo azioni esplicitamente previste dal sistema;
- mantenere stato, tentativi, errori e risultato.

Cosa puo chiedere a Nora:
- "Nora, rimetti disponibile la bistecca tra 12 ore";
- "Nora, il calice oggi costa 6 euro, poi torna al prezzo normale";
- "Nora, nascondi il tiramisu per stasera";
- "Nora, ricordami domani di richiamare Mario";
- "Nora, mi ricordi tra 10 minuti di preparare un preventivo?";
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

Cosa fa Nora adesso con i promemoria:
- capisce richieste con orario semplice: domani, dopodomani, alle 18, tra 2 ore, tra 30 minuti;
- prepara il promemoria e chiede conferma;
- mostra un pulsante rapido per confermare il promemoria, oltre alla conferma scritta o dettata a voce;
- se Nora capisce male l'orario e il ristoratore la corregge prima della conferma, aggiorna quel promemoria invece di cambiare argomento;
- capisce follow-up operativi anche senza la parola "ricordami", se ci sono scadenza, azione e area chiara;
- classifica il follow-up come preventivo/evento, riordini, staff, HACCP, notifiche o operazioni generiche;
- ripulisce il testo visibile del promemoria, cosi in Nora, Telegram e Centro Direzione appare come azione operativa leggibile, non come frase grezza dettata al volo;
- dopo conferma, salva una azione programmata `reminder.create.v1`;
- registra sul promemoria anche l'esito dell'aggancio QStash, cosi Nora puo distinguere tra aggancio programmato, non attivo o fallito;
- quando arriva la scadenza, QStash richiama WePAX una sola volta e crea il promemoria interno per Nora/Director;
- alla scadenza apre anche una segnalazione nel Centro Direzione, cosi il promemoria non resta nascosto solo nella memoria interna;
- se Telegram e collegato al ristorante o al titolare, prova anche a inviare il promemoria su Telegram;
- legge gli ultimi promemoria programmati e distingue: in attesa, in lavorazione, eseguito, non riuscito, annullato;
- quando il ristoratore chiede lo stato, recupera fino a tre promemoria gia scaduti rimasti in coda e li esegue con lo stesso runner protetto, invece di limitarsi a mostrarli come bloccati;
- prepara un quadro sintetico dei follow-up: in attesa, gia arrivati a Nora/Director, errori job e Telegram falliti;
- filtra il quadro per area quando il ristoratore chiede solo riordini, preventivi, staff, HACCP o Telegram;
- suggerisce da dove partire quando il ristoratore chiede la prossima mossa;
- spiega se Telegram e stato inviato, se non era collegato o se il provider ha dato errore;
- annulla un promemoria ancora in attesa quando la richiesta e chiara;
- se trova piu promemoria simili, chiede quale annullare invece di togliere quello sbagliato;
- non promette notifiche telefono, WhatsApp o Telegram se il canale non e configurato davvero.

Se il sistema e chiuso:
- il promemoria interno resta in WePAX; per gli avvisi telefono WePAX usa QStash solo sui promemoria entro 7 giorni;
- se Telegram e collegato, il ristoratore puo ricevere il messaggio anche senza avere WePAX aperto;
- se Telegram non e collegato, il sistema non finge l'invio e conserva il promemoria interno;
- canali futuri naturali: notifica browser/app, email, WhatsApp Business API.

Dove si vede:
- il ristoratore chiede il promemoria direttamente a Nora;
- Nora mostra il riepilogo e chiede conferma;
- il ristoratore puo premere il pulsante di conferma nel widget o dire/scrivere "confermo";
- dopo la scadenza, Director/Nora trovano il promemoria interno e il Centro Direzione mostra una segnalazione aperta;
- se il Centro Direzione e gia aperto, la pagina si aggiorna periodicamente per mostrare nuove segnalazioni senza ricarica manuale;
- se Telegram e collegato, arriva anche il messaggio Telegram reale;
- chiedendo a Nora lo stato dei promemoria, il ristoratore vede scadenza, stato, tentativi, errore eventuale, aggancio QStash ed esito Telegram;
- chiedendo cosa resta aperto, il ristoratore vede il riepilogo per area: preventivi/eventi, riordini, staff, HACCP, comunicazioni e operazioni;
- chiedendo una sola area, il ristoratore vede solo quel pezzo e Nora propone la prima mossa utile;
- quando Nora annulla un promemoria, lo stato diventa `cancelled` e il job non lo esegue piu.

Regole importanti:
- ogni azione programmata appartiene a un solo ristorante;
- Nora deve dire se ha solo applicato la modifica o se ha anche programmato il ripristino;
- se il job non riesce a programmare il ripristino, la risposta deve dirlo;
- non si usano cron DB con `pg_net`;
- non si usa polling ogni pochi minuti per i promemoria;
- per l'avviso telefono entro 7 giorni, QStash chiama una route protetta WePAX alla scadenza;
- per scadenze piu lunghe, WePAX conserva il promemoria interno ma non promette avviso telefono.

### Carta pubblica cliente

La carta pubblica e la pagina che puo essere aperta dal cliente con link o QR.

Cosa fa:
- mostra nome carta, note, sezioni e voci pubblicate;
- mostra prezzi, descrizioni, allergeni, tag e immagini se presenti e sicure;
- nasconde riferimenti a file privati o immagini non pubbliche;
- offre una pagina pulita per lettura da telefono;
- puo aprirsi da link stabile del locale.

Regole importanti:
- una bozza non e visibile al cliente;
- una carta sospesa o archiviata non viene mostrata;
- se tutte le voci utili spariscono, la carta non viene esposta come vuota.

## Archivio piatti

L'Archivio piatti e il catalogo operativo interno delle voci del locale.

Cosa puo fare il ristoratore:
- ricostruire l'Archivio dalle carte salvate;
- aggiornare l'Archivio con nuove voci dalle carte;
- cercare piatti, vini, bevande e altre voci;
- filtrare per categoria e stato;
- vedere voci da controllare;
- vedere prezzi mancanti;
- vedere allergeni da confermare;
- vedere possibili doppioni senza unirli automaticamente;
- creare una nuova voce direttamente in Archivio;
- modificare nome, categoria, descrizione, prezzo, stato, disponibilita e allergeni;
- indicare lo stato foto della scheda: nessuna foto, foto reale, foto migliorata o immagine illustrativa;
- usare una voce o un blocco dell'Archivio per comporre una carta.

Stati utili:
- Da controllare: voce presente ma da rivedere;
- Pronta: voce sistemata per uso operativo;
- Pubblicata: voce considerata pubblicabile;
- Nascosta: voce da non mostrare;
- Archiviata: voce non piu operativa.

Disponibilita utili:
- Disponibile;
- Non disponibile;
- Terminata;
- Stagionale.

Regole importanti:
- modificare l'Archivio non riscrive automaticamente il testo di una carta gia salvata;
- prezzo e disponibilita delle voci collegate possono pero influire sulla carta pubblica;
- se una voce collegata e terminata o non disponibile, la carta pubblica la nasconde;
- se una voce collegata cambia prezzo in Archivio, la carta pubblica usa il prezzo aggiornato;
- ogni modifica sensibile resta tracciabile.

Come arrivarci e dove cliccare:
- da admin aprire `Menu`;
- cliccare `Archivio piatti`;
- usare `Nuova voce archivio` per creare una scheda a mano;
- usare `Modifica scheda` su una voce esistente per correggere prezzo, allergeni, stato o disponibilita;
- usare `Usa in carta` per tornare alla review e inserire voci o blocchi nella carta.

## Nora nel Menu

Nora puo aiutare il ristoratore a leggere, controllare e modificare il Menu del Locale.

Cosa si puo chiedere a Nora:
- "Nora, controlla quali voci non hanno prezzo";
- "Nora, quali piatti hanno allergeni da confermare?";
- "Nora, cercami le pizze in Archivio";
- "Nora, crea in Archivio una Coca Cola a 3 euro";
- "Nora, aggiungi un dolce chiamato Seadas a 7 euro in Archivio";
- "Nora, aggiungi la Coca Cola alla carta";
- "Nora, aggiungi le Seadas alla carta pubblica";
- "Nora, cambia il prezzo del tagliere a 18 euro";
- "Nora, segna la bistecca di cavallo come terminata";
- "Nora, rimetti disponibile la Margherita";
- "Nora, nascondi questo piatto";
- "Nora, aggiungi glutine e latte agli allergeni confermati";
- "Nora, prepara una base per menu evento partendo dall'Archivio";
- "Nora, prepara il controllo riordino partendo da menu e listini".

Cosa Nora puo applicare dopo conferma:
- creazione di una nuova voce in Archivio come `Da controllare`;
- cambio prezzo in Archivio;
- allergeni confermati;
- voce nascosta o non disponibile;
- disponibilita della voce: disponibile, terminata, non disponibile, stagionale.

Cosa succede nella pratica:
- quando Nora prepara una modifica, apre la schermata dell'Archivio piatti sulla scheda corretta;
- quando Nora prepara una nuova voce, apre il modulo con nome, categoria e prezzo gia compilati se li ha capiti;
- quando il ristoratore chiede di aggiungere una voce alla carta, Nora cerca prima in Archivio e apre la review con quella voce gia inserita come copia da controllare;
- se la voce non esiste in Archivio, Nora apre prima la nuova scheda precompilata e, dopo conferma, puo portarla nella carta come copia da salvare;
- se la carta e una bozza interna, Nora puo far salvare automaticamente la bozza dopo aver inserito la voce nella review;
- dopo il salvataggio automatico, Nora puo lanciare il controllo pubblicazione e dire subito cosa manca prima del cliente;
- se la carta e gia pubblicata, Nora non autosalva modifiche che potrebbero cambiare cio che vede il cliente: lascia il controllo al ristoratore;
- il ristoratore controlla la scheda nella pagina reale e poi puo confermare a Nora o salvare manualmente;
- dopo una creazione confermata, Nora riapre la scheda appena creata per il controllo finale.

Cosa Nora non fa automaticamente:
- non pubblica una carta senza conferma;
- non inserisce una nuova voce direttamente nella carta pubblica;
- non crea preventivi definitivi da sola;
- non invia messaggi al cliente dal Menu;
- non manda ordini ai fornitori;
- non certifica allergeni;
- non modifica una voce ambigua;
- non inventa voci che non trova.

Regola pratica:
Nora puo leggere, proporre e preparare. Quando l'azione cambia prezzo, allergeni, visibilita o disponibilita, chiede conferma prima di applicare.
Quando crea una voce nuova, la mette in Archivio come scheda da controllare: il ristoratore decide poi se usarla in una carta.
Quando l'azione e sicura, Nora deve ridurre i passaggi: apre la schermata giusta, conserva l'intenzione originale e indica un solo prossimo click utile, per esempio `Salva bozza`.

## Menu e disponibilita prodotto

Il sistema inizia a trattare il menu come uno strumento operativo, non solo come una pagina da leggere.

Esempi pratici:
- se un piatto e terminato, puo essere nascosto dalla carta pubblica;
- se il piatto torna disponibile, puo riapparire;
- se un prezzo cambia in Archivio, la carta pubblica collegata puo usare il nuovo prezzo;
- se Nora riceve conferma, puo aggiornare la disponibilita in Archivio.

Questo prepara il futuro collegamento con la cassa:
- impostare quantita disponibili a inizio servizio;
- scalare le vendite dal POS;
- nascondere automaticamente una voce quando arriva a zero;
- riattivare una voce al servizio successivo o dopo riacquisto.

Nota: il contatore automatico da cassa non e ancora operativo. Oggi e operativo il ponte disponibilita/prezzo tra Archivio, Nora e carta pubblica collegata.

## Riordini

La pagina Riordini aiuta il ristoratore a trasformare menu e listini in controlli operativi.

Cosa puo fare:
- leggere articoli proposti da menu e listini;
- raggrupparli per reparto;
- confermare articoli candidati;
- indicare quantita;
- assegnare un reparto;
- aggiungere articoli a una lista di riordino;
- ignorare candidati non utili.

Cosa puo chiedere a Nora:
- "Nora, prepara il controllo riordino dalla carta";
- "Nora, mostrami gli articoli da menu e listini";
- "Nora, cosa posso portare in riordino dalle pizze?";

Regole importanti:
- Nora non crea ordini automatici;
- Nora non invia nulla ai fornitori;
- il ristoratore conferma articolo, quantita e reparto.

## Menu Eventi e preventivi

Il sistema mantiene separati Menu del Locale, Menu Eventi e preventivi.

Cosa puo fare:
- usare l'Archivio piatti come base per preparare una bozza evento;
- portare voci selezionate nel builder Eventi;
- usare un menu evento importato o salvato come base per una bozza preventivo;
- preparare versioni cliente, email, WhatsApp, interne o stampabili partendo da un menu evento salvato;
- mantenere note di controllo su prezzo, servizio, allergeni e condizioni;
- mantenere una traccia operativa interna di import, salvataggi, allegati, uso per preventivo e riscritture, utile a Nora per non perdere il contesto del lavoro;
- controllare e pulire dalla libreria allegati i file temporanei scaduti, senza toccare quelli gia collegati o archiviati;
- evitare che una carta pubblica del locale diventi automaticamente un menu evento.

Cosa puo chiedere a Nora:
- "Nora, prepara una base per un menu evento partendo dall'Archivio piatti";
- "Nora, usa le pizze come base per una proposta evento";
- "Nora, cerca i dessert in Archivio per un preventivo".
- "Nora, usa il menu Battesimo per un preventivo da 40 persone";
- "Nora, che menu eventi posso usare per questo preventivo?";
- "Nora, riscrivi il menu Battesimo per il cliente";
- "Nora, prepara la versione WhatsApp di questo menu evento";
- "Nora, fammelo in versione interna per sala e cucina";

Regole importanti:
- Nora prepara una base, non crea un preventivo definitivo;
- il ristoratore controlla prezzi, quantita, servizio e condizioni;
- se piu menu eventi possono essere quello giusto, Nora chiede quale usare invece di sceglierne uno a caso;
- quando usa un menu importato per un preventivo, apre una bozza nel builder e non invia nulla al cliente;
- quando prepara una versione WhatsApp o email, il testo e solo pronto da copiare o rifinire: non viene inviato automaticamente;
- la traccia operativa e interna al locale e non sostituisce conferme su prezzi, allergeni, disponibilita o invii;
- la pulizia allegati riguarda solo file temporanei scaduti; allegati collegati e archiviati restano protetti;
- nessuna bozza evento diventa visibile al cliente senza conferma.

## Eventi

L'area Eventi serve a gestire richieste, menu, file, proposte e organizzazione di banchetti o servizi speciali.

Cosa puo fare il ristoratore:
- vedere richieste evento;
- da telefono, aprire Eventi mobile per controllare richieste da richiamare, in lavorazione, confermate e passate da chiudere;
- da telefono, scegliere oggi, domani o una data specifica;
- da telefono, leggere feste/eventi per area, orario e persone;
- passare dagli eventi alle prenotazioni dello stesso giorno;
- cercare da telefono per cliente, contatto, tipo evento o messaggio;
- aprire il dettaglio mobile di una richiesta e leggere data, ora, persone, area, budget, messaggio e dati mancanti;
- contattare rapidamente il cliente con chiamata, WhatsApp o email;
- registrare una nuova richiesta/preventivo evento da cliente o da ristoratore;
- completare i dati mancanti e salvarli nella scheda della richiesta;
- confermare il preventivo e lavorare dalla scheda evento operativa;
- aprire l'ordine di servizio preparato e collegato alla scheda quando la conferma va a buon fine;
- lavorare su menu evento;
- importare file e listini evento;
- preparare basi menu nel builder;
- nel nuovo preventivo, scegliere una base dai menu evento realmente salvati nella libreria del ristorante;
- nel nuovo preventivo, scegliere l'orario da slot o fasce reali configurate nel ristorante, con indicazione di disponibilita;
- salvare il menu scelto nel preventivo come dato strutturato della richiesta e come menu collegato alla scheda evento quando disponibile;
- vedere in agenda, scheda evento e mobile il menu/preventivo indicativo collegato alla richiesta;
- salvare una richiesta evento con persone totali senza errore sul totale ospiti: il sistema registra adulti e bambini e calcola il totale automaticamente;
- usare un menu evento importato o salvato come partenza per un preventivo;
- trasformare un menu evento salvato in testo cliente, email, WhatsApp, traccia interna o versione stampabile;
- stampare o consultare menu evento;
- tenere separati eventi, preventivi e carta pubblica del locale.

Cosa puo chiedere a Nora:
- "Nora, prepara una base menu per questo evento";
- "Nora, leggi questo listino e dimmi come lo useresti";
- "Nora, aiutami a costruire un menu da 35 euro";
- "Nora, quali voci dell'Archivio posso usare per questo evento?";
- "Nora, mi dai una mano a mandare un preventivo?";
- "Nora, che preventivi evento ho aperti?";
- "Nora, apri le richieste evento da telefono";
- "Nora, controlliamo questa richiesta evento";
- "Nora, cosa manca per preparare il preventivo?";
- "Nora, preparami il preventivo per William";
- "Nora, usa questo menu evento per il preventivo";
- "Nora, riscrivi questo menu evento in versione email";
- "Nora, prepara una versione stampabile del menu evento";
- "Nora, da cosa parto sui preventivi?";

Regole importanti:
- un menu evento non e automaticamente una carta pubblica;
- un preventivo non e automaticamente un menu definitivo;
- il nuovo preventivo usa i menu evento salvati nel ristorante, non basi finte scollegate;
- il menu scelto nel nuovo preventivo non resta solo in una nota: segue la richiesta evento e diventa visibile nella scheda, nell'agenda e in Eventi mobile;
- il percorso corretto e uno solo: richiesta/preventivo registrato, dati completati, conferma, scheda evento, ordine di servizio;
- se la conferma non riesce a collegare l'ordine di servizio, il sistema deve mostrarlo come errore operativo e non fingere che tutto sia pronto;
- l'ora del nuovo preventivo non e libera a minuti casuali: segue gli orari configurati del ristorante;
- il totale ospiti della richiesta evento e calcolato dal sistema da adulti e bambini;
- se il ristoratore continua a parlare di un preventivo, Nora resta su evento, cliente e proposta senza cambiare discorso;
- Nora deve preparare e spiegare, non inviare o pubblicare senza conferma.
- la vista mobile Eventi non crea eventi e non invia messaggi da sola: aiuta a leggere, contattare manualmente e passare a Nora per la prossima mossa;
- Nora puo leggere le richieste evento aperte del ristorante e preparare un pacchetto preventivo con dati cliente, data, orario, persone, richiesta, campi mancanti e bozza messaggio cliente;
- se piu richieste evento somigliano alla frase del ristoratore, Nora non sceglie a caso: mostra le candidate e chiede quale usare;
- quando Nora mostra piu candidate, il ristoratore puo rispondere anche con "la prima" o "la seconda": Nora rilegge le richieste del locale e lavora solo sulla candidata scelta;
- se piu menu evento combaciano con la richiesta, Nora chiede quale usare prima di aprire la bozza preventivo;
- Nora puo preparare testi cliente, email, WhatsApp, interni e stampabili da un menu evento salvato, ma non li invia fuori WePAX;
- nel pacchetto preventivo Nora indica anche priorita operativa, richiesta ferma o aggiornata di recente, campi da verificare e prossime mosse consigliate;
- nel pacchetto preventivo Nora puo includere poche memorie operative gia salvate sul tenant, per esempio follow-up, preparazione evento, ordine interno o attenzioni menu/prezzo, ma solo come promemoria morbidi;
- prepara anche una bozza interna di ordine di servizio collegata al preventivo, usando reparti reali del tenant e l'area richiesta quando disponibile;
- la bozza messaggio cliente non viene inviata automaticamente;
- prezzo finale, disponibilita, menu visibile al cliente, allergeni, invio e salvataggio dell'ordine di servizio restano da confermare.

## Staff

L'area Staff serve a organizzare persone, presenze, turni, reparti e ordini di servizio.

Cosa puo fare il ristoratore:
- vedere il quadro staff;
- configurare persone, ruoli e reparti;
- gestire disponibilita e preset;
- preparare pianificazione turni;
- consultare il giorno staff;
- stampare o condividere prospetti quando disponibili;
- leggere presenze mensili;
- gestire ordini di servizio per lo staff;
- distinguere reparti, mansioni e coperture.

Cosa puo chiedere a Nora:
- "Nora, aiutami a coprire il turno di sabato";
- "Nora, chi mi manca per il servizio di stasera?";
- "Nora, prepara un ordine di servizio per la sala";
- "Nora, dammi un quadro staff per domani";
- "Nora, segnala i reparti scoperti".

Regole importanti:
- Nora puo aiutare a costruire bozze e letture operative;
- decisioni su persone, contratti, paghe o regole delicate devono restare controllate;
- Nora non deve inventare disponibilita o competenze non presenti.

## Servizio: apertura, briefing e chiusura

Le pagine di servizio aiutano a preparare, seguire e chiudere il turno.

Cosa puo fare:
- preparare un briefing pre-servizio;
- raccogliere priorita prima dell'apertura;
- da telefono, aprire `Servizio` mobile per vedere prenotazioni, coperti, tavoli, HACCP e cose da controllare prima dell'apertura o della chiusura;
- aprire da telefono Oggi, Tavoli, Sala live, HACCP e Nora dal quadro servizio;
- aprire direttamente la superficie corretta da una cosa da controllare, per esempio Oggi per prenotazioni, Tavoli per sala o HACCP con data e filtro per controlli mancanti o critici;
- aprire le pagine complete di apertura o chiusura quando deve salvare davvero il turno;
- leggere elementi importanti per sala, cucina e gestione;
- supportare il debrief di fine servizio;
- raccogliere cose da sistemare dopo il turno;
- aiutare a trasformare problemi ripetuti in azioni.

Cosa puo chiedere a Nora:
- "Nora, fammi il briefing di oggi";
- "Nora, apri Servizio da telefono";
- "Nora, cosa manca prima di aprire?";
- "Nora, cosa resta prima di chiudere?";
- "Nora, cosa devo dire alla squadra prima del servizio?";
- "Nora, fammi il debrief di fine serata";
- "Nora, quali problemi devo segnare per domani?".

Regole importanti:
- la vista mobile `Servizio` non crea turni, non salva apertura o chiusura e non scrive memoria: legge il quadro e porta ai flussi completi quando serve registrare davvero;
- le cose da controllare sono calcolate lato server sul ristorante attivo e non richiedono `restaurant_id` dal telefono;
- Nora puo guidare la prossima mossa, ma non deve dire che il servizio e aperto o chiuso senza salvataggio reale.

## HACCP e controlli operativi

L'area HACCP supporta controlli, temperature, checklist e invii ai reparti.

Cosa puo fare il ristoratore:
- leggere stato giornaliero;
- da telefono, aprire HACCP mobile per vedere subito cosa manca e cosa e critico;
- controllare temperature e asset;
- controllare da telefono temperature mancanti o fuori range;
- usare checklist per reparti;
- leggere da telefono lo stato checklist apertura e chiusura;
- controllare da telefono pulizie del giorno, mancanti o anomalie;
- inviare richieste o controlli tramite link operativo quando disponibili;
- leggere risposte strutturate;
- vedere controlli recenti;
- individuare criticita prima che diventino problemi.

Cosa puo chiedere a Nora:
- "Nora, che controlli HACCP mancano oggi?";
- "Nora, apri HACCP da telefono";
- "Nora, controlliamo le criticita HACCP";
- "Nora, c'e un asset fuori range?";
- "Nora, cosa faccio se un frigo e fuori temperatura?";
- "Nora, preparami una consegna chiara al reparto".

Regole importanti:
- sui temi regolati Nora deve restare prudente;
- Nora puo indicare presidio immediato e cosa registrare;
- la vista mobile HACCP non salva temperature, checklist, pulizie o invii reparto: mostra il quadro, apre Nora o rimanda alla pagina completa;
- non sostituisce consulente, responsabile HACCP o verifica ufficiale.

## Riordini e acquisti

La pagina Riordini aiuta il ristoratore a trasformare menu, listini e bisogni di reparto in liste operative.

Cosa puo fare:
- gestire aggiunte manuali;
- leggere candidati da menu e listini;
- confermare articoli proposti;
- indicare quantita;
- assegnare reparti;
- stampare liste quando serve;
- usare link operativi per raccolta o acquisto quando disponibili;
- mantenere separati suggerimento e ordine reale.

Cosa puo chiedere a Nora:
- "Nora, prepara il controllo riordino dalla carta";
- "Nora, mostrami cosa manca per la pizzeria";
- "Nora, aiutami a trasformare questi articoli in lista";
- "Nora, quali prodotti sono collegati al menu?".

Regole importanti:
- Nora non invia ordini ai fornitori;
- il ristoratore conferma articolo, quantita e reparto;
- il futuro ponte con cassa/POS potra scalare vendite e disponibilita, ma solo quando integrato davvero.

## Ordini di servizio

Gli ordini di servizio servono a dare istruzioni operative ai reparti o allo staff.

Cosa puo fare:
- creare consegne operative;
- consultare ordini esistenti;
- aprire dettaglio ordine;
- inviare o stampare quando previsto;
- collegare consegne a servizio, staff o reparti.

Cosa puo chiedere a Nora:
- "Nora, prepara un ordine di servizio per la sala";
- "Nora, trasforma queste note in consegna operativa";
- "Nora, rendilo chiaro per lo staff".

Cosa fa Nora adesso:
- quando il ristoratore chiede un ordine di servizio, Nora apre il punto operativo reale invece di rispondere con una spiegazione lunga;
- nel quadro servizio vede anche gli ordini di servizio gia aperti per il giorno;
- se la richiesta riguarda un reparto, una sala o una zona del locale, Nora usa reparti e aree configurati per quel ristorante e apre gli ordini di servizio sul giorno corretto;
- mostra azioni rapide per compilare reparti, aprire la lista ufficiale o dettare note;
- se il contenuto non e ancora chiaro, chiede le note operative da trasformare;
- se il ristoratore scrive gia le note, Nora prepara la bozza dell'ordine, indica eventuali criticita e chiede una conferma breve;
- dopo conferma esplicita, Nora salva davvero l'ordine di servizio e apre la scheda salvata;
- nella risposta distingue fatto davvero, preparato, da confermare, criticita e prossima mossa;
- dopo il salvataggio, Nora puo preparare un link reparto tracciato per consegnare l'ordine allo staff;
- se il ristoratore indica un telefono, Nora lo conserva nella consegna, ma non dichiara WhatsApp inviato finche non esiste un invio reale collegato.

Come arrivarci e dove cliccare:
- dal menu laterale: Staff > Ordini di servizio, oppure Gestione > Staff quando previsto dal layout;
- dalla chat Nora: scrivere "Nora, prepara un ordine di servizio per il reparto: ..." con le consegne operative;
- dopo il salvataggio: scrivere "Nora, prepara il link per il reparto" oppure "Nora, prepara il link WhatsApp per il reparto al 333...";
- se Nora apre la scheda salvata, da li si puo rifinire il testo, stampare o inviare secondo le funzioni presenti nella pagina.

Regole importanti:
- Nora non invia link o messaggi allo staff senza controllo;
- Nora non dichiara un ordine salvato se non e stato salvato davvero;
- la scrittura dalla chat richiede conferma del ristoratore;
- la generazione del link reparto richiede conferma del ristoratore;
- l'invio effettivo allo staff resta separato dal salvataggio dell'ordine e dalla generazione del link.

## Documenti e file

L'area documenti/file serve a raccogliere allegati operativi.

Cosa puo fare:
- caricare file utili al locale;
- collegare file a menu, eventi o altri flussi;
- leggere contenuti quando il sistema li importa;
- evitare che file privati diventino pubblici per errore.

Cosa puo chiedere a Nora:
- "Nora, leggi questo file e dimmi dove va usato";
- "Nora, questo e un menu del locale o un menu evento?";
- "Nora, estrai le cose utili da questo documento".

## Analytics, storico e Director

Le aree Analytics e Director servono a leggere andamento, storico e decisioni operative.

Cosa puo fare:
- consultare dati e storico;
- leggere segnali utili sul locale;
- usare Director come supporto di regia;
- distinguere tra dato reale, suggerimento e decisione da prendere.

Cosa puo chiedere a Nora:
- "Nora, che cosa sta andando meglio?";
- "Nora, quali segnali devo guardare oggi?";
- "Nora, aiutami a leggere questo andamento";
- "Nora, dammi una prossima mossa da titolare".

## Configurazione

La configurazione serve a impostare il locale.

Cosa puo fare il ristoratore:
- selezionare il ristorante;
- gestire impostazioni generali;
- configurare aree;
- configurare tavoli e sale;
- impostare fasce orarie;
- configurare staff e ruoli;
- preparare le basi su cui prenotazioni, sala, staff e pubblico lavorano.

Cosa puo chiedere a Nora:
- "Nora, cosa devo configurare prima di aprire le prenotazioni?";
- "Nora, aiutami a controllare aree e tavoli";
- "Nora, quali impostazioni possono bloccare le prenotazioni?".

Regole importanti:
- se la configurazione e incompleta, il sistema deve evitare promesse al cliente;
- Nora deve spiegare cosa manca in modo pratico.

## Login, selezione locale e permessi

Le aree di accesso proteggono il lavoro del ristorante.

Cosa fanno:
- permettono accesso admin;
- consentono di selezionare il locale corretto;
- separano dati tra ristoranti;
- impediscono che un utente lavori su dati di un altro locale.

Regola importante:
ogni funzione operativa deve essere collegata al ristorante giusto.

## Navigazione mobile

La navigazione mobile aiuta il ristoratore a muoversi tra le superfici da telefono senza usare una sidebar desktop compressa.

Cosa puo fare:
- aprire `Giornata`, che mette insieme prenotazioni e feste della data scelta con aree, orari e persone;
- passare da Nora a Oggi, Tavoli, Sala live, Eventi, HACCP, Servizio e Richiami;
- usare azioni Nora in Nora Mobile per nuova prenotazione, nuovo evento, arrivo cliente, priorita servizio, segnale tavolo, briefing, messaggio cliente e nota servizio;
- compilare da Nora Mobile una bozza guidata di nuova prenotazione con nome, telefono, data, coperti, area reale del ristorante, orario disponibile, preferenze e note;
- scegliere l'area da quelle configurate nel ristorante;
- scegliere l'orario da slot reali con disponibilita e prenotati/capienza;
- vedere subito quali dati essenziali mancano nella bozza prenotazione;
- passare la bozza a Nora per preparare la prossima mossa, senza salvarla;
- compilare da Nora Mobile una bozza guidata di nuova richiesta evento con cliente, contatto, data, area reale, orario disponibile, menu evento salvato, persone, tipo evento, budget e note;
- scegliere area, orario e menu evento da dati reali del ristorante, senza scrivere `restaurant_id` nel client;
- vedere subito quali dati essenziali mancano nella bozza evento;
- passare la bozza evento a Nora per preparare la prossima mossa, senza creare preventivi o invii;
- aprire il menu mobile completo per vedere tutte le superfici operative pronte da telefono;
- vedere quale area mobile e aperta;
- aprire da Nora Mobile una superficie mobile con un focus sicuro, per esempio una data HACCP/Servizio, un filtro HACCP, una prenotazione in Oggi, un tavolo in Tavoli, una richiesta in Eventi o un cliente in Clienti;
- tornare al Mobile Hub quando serve;
- restare dentro pagine mobile-ready gia governate.

Regole importanti:
- la navigazione mobile non salva nulla e non modifica dati;
- `Giornata` e una vista operativa di lettura: organizza e collega, ma non crea ne modifica prenotazioni, eventi o messaggi;
- Mobile Hub, menu mobile e Nora Mobile non devono ripetere la stessa lista nello stesso modo: Hub serve a entrare, il menu serve a spostarsi, Nora serve a lavorare;
- nuova prenotazione da Nora Mobile usa aree e orari reali, ma resta una bozza: non crea prenotazioni, clienti o messaggi;
- nuovo evento da Nora Mobile usa aree, orari e menu evento reali, ma resta una bozza locale: non crea richieste evento, preventivi, clienti o messaggi;
- le azioni Nora preparano o avviano flussi operativi, ma salvataggi, invii e modifiche restano vincolati a strumenti reali e conferme;
- accoglienza/check-in apre Oggi, dove il salvataggio resta nel flusso confermato;
- non mostra identificativi tecnici del locale;
- non apre scorciatoie verso funzioni non ancora pronte da telefono;
- conserva solo query operative previste e validate, non URL liberi o parametri arbitrari;
- le azioni sensibili restano nelle pagine governate o nei tool reali di Nora.

## Nora trasversale

Nora e il sistema lavorano su tutto il contesto operativo del locale, non solo sul Menu.

Che cos'e Nora in WePAX:
- e l'AI nativa proprietaria del sistema;
- non e una chat separata dal gestionale;
- usa pagine, dati, memoria, procedure e moduli reali del ristorante;
- conosce progressivamente il locale selezionato, sempre in modo tenant-first;
- usa sapere ristorativo su sala, cucina, accoglienza, servizio, mise en place, bon ton, menu, staff, eventi, clienti e riordini;
- quando manca un dato reale, lo chiede o porta il ristoratore nel punto giusto per inserirlo.

Cosa puo aiutare a fare:
- gestire prenotazioni;
- ragionare su tavoli e sala;
- preparare messaggi cliente;
- aiutare il titolare a decidere una prossima mossa operativa;
- leggere il contesto del locale quando disponibile;
- preparare briefing e debrief;
- aiutare su eventi, riordini, HACCP, staff e documenti;
- rispondere con linguaggio pratico, non tecnico;
- ripulire le risposte visibili prima di mostrarle, evitando aperture da chatbot, parole interne e chiusure generiche quando puo dare una prossima mossa concreta;
- recepire correzioni del titolare sul modo di parlare o lavorare, per esempio "non usare termini tecnici", "da noi si fa cosi" o "per le feste prima chiedi questi dati";
- ritrovare queste preferenze del locale anche quando non appartengono a una singola data di servizio;
- far pesare queste preferenze nella risposta, senza citarle come dati tecnici;
- programmare controlli Nora interni, per esempio servizio serale, tavoli critici, riordini, staff, eventi o HACCP;
- mostrare in `Conoscenza del locale` le memorie operative e il Manuale interno che Nora puo considerare nelle risposte.

Cosa Nora puo fare in autonomia quando e sicuro:
- aprire la pagina giusta;
- aprire o preparare subito un flusso interno sicuro quando lo riconosce, invece di limitarsi a spiegare;
- compilare una bozza;
- salvare bozze interne non pubbliche;
- preparare controlli, briefing, debrief, bozze evento, bozze riordino e messaggi non inviati;
- lanciare checklist interne e indicare il prossimo passo utile.
- portare il ristoratore nella schermata corretta;
- precompilare campi quando ha capito dati chiari;
- riprendere un flusso dopo una conferma, senza far ricominciare tutto.
- eseguire controlli programmati interni e lasciare una traccia per Nora/Director.

Cosa richiede conferma o permesso:
- pubblicare contenuti al cliente;
- cambiare prezzi;
- confermare allergeni;
- nascondere o riattivare prodotti visibili;
- inviare messaggi fuori WePAX;
- creare preventivi ufficiali;
- modificare prenotazioni delicate;
- cancellare o archiviare dati importanti.
- trasformare una preferenza ambigua in regola stabile del locale.
- salvare un nuovo controllo Nora programmato o ricorrente.

Regola importante:
Nora non deve dire che ha salvato, inviato o ricordato qualcosa se il sistema non lo ha confermato davvero.
Nora non deve dire che un controllo automatico e programmato se la riga non e stata salvata davvero.
La risposta finale di Nora viene controllata anche prima di essere mostrata: se contiene un salvataggio, invio, pubblicazione, conferma o azione completata senza prova del sistema, Nora la trasforma in una frase prudente.
Quando il titolare corregge Nora, la correzione puo valere solo per la conversazione corrente oppure diventare una preferenza del locale solo se e chiara, permessa e salvata davvero.
Se Nora si accorge, dalla correzione del titolare, di essere stata troppo tecnica, fredda, generica o fuori tema, deve riconoscerlo e tornare subito al compito operativo.
Norme, privacy, HACCP legale, contratti, allergeni, prezzi e food cost non diventano regole libere dalla chat.

Controlli Nora programmati:
- il ristoratore puo chiedere controlli come "ogni giorno alle 16 controlla il servizio serale";
- Nora prepara il controllo e chiede conferma prima di salvarlo;
- il controllo resta interno: Nora segnala o prepara, non invia fuori WePAX;
- per il servizio, Nora legge prenotazioni, coperti, check-in, tavoli e ordini di servizio aperti e lascia una prossima mossa;
- per eventi e preventivi, Nora puo controllare richieste ferme, nuove richieste e preventivi da seguire senza inviare messaggi automatici;
- il ristoratore puo chiedere quali controlli automatici sono programmati;
- se un controllo fallisce, non viene dichiarato completato.

Come deve lavorare Nora:
- Nora usa una gerarchia stabile degli intenti: comando operativo chiaro del messaggio corrente, poi azioni sensibili, correzioni, continuazioni brevi, flow attivo, contesto pagina e memoria. Se il ristoratore chiede un nuovo lavoro chiaro, Nora non deve restare agganciata al tema precedente.
- meno spiegazioni lunghe quando esiste un'azione concreta;
- piu schermate aperte, dati preparati e conferme semplici;
- conferma solo dove serve davvero;
- azione immediata quando e interna, reversibile e non visibile al cliente.
- se il ristoratore chiede una cosa chiara ma si trova in un'altra pagina, Nora segue la richiesta e usa la pagina solo come contesto.
- se il ristoratore chiede un promemoria, una nuova pagina o una nuova operazione chiara, Nora non deve restare agganciata al tema precedente.
- se il ristoratore dice "voglio fare un ordine di servizio", Nora apre/prepara il flusso ordini di servizio e chiede solo cosa deve sapere lo staff.
- mentre lavora su un preventivo o evento, Nora puo preparare anche una bozza interna di ordine di servizio usando reparti e aree configurati del locale;
- quella bozza non viene inviata allo staff e non viene dichiarata salvata finche il sistema non conferma il salvataggio;
- se il preventivo cambia, Nora deve aggiornare la bozza operativa prima di salvarla.
- se la bozza ordine di servizio e gia pronta e il preventivo cambia, Nora aggiorna quella bozza invece di crearne una seconda.

Navigazione operativa:
- il ristoratore puo chiedere a Nora di aprire le principali aree della sidebar;
- esempi: "Nora, apri Menu", "Nora, portami sui Riordini", "Nora, apri Clienti", "Nora, vai ai Turni", "Nora, apri il Manuale", "Nora, apri Conoscenza del locale";
- Nora porta alla schermata corretta quando e un'azione sicura;
- nessun dato viene modificato solo perche Nora apre una pagina.
- aprire `Conoscenza del locale` non modifica memorie, documenti o standard.
- se una voce sidebar non ha ancora una pagina reale, Nora non deve fingere che sia operativa.

Come arrivarci e dove cliccare:
- dalla sidebar admin cliccare l'area desiderata;
- oppure scrivere a Nora `apri` o `portami su` seguito dal nome dell'area.

## Director

Director e il direttore digitale del sistema.

Cosa serve al ristoratore:
- leggere priorita e rischi;
- capire cosa sta succedendo nel locale;
- ricevere spiegazioni sulle azioni importanti;
- distinguere cosa Nora ha fatto da cosa resta da confermare;
- governare nel tempo i livelli di autonomia.

Cosa puo fare:
- osservare segnali di servizio, menu, staff, eventi, clienti e riordini;
- proporre prossime mosse;
- evidenziare rischi o anomalie;
- leggere i follow-up generati da Nora come priorita vive: preventivi/eventi, riordini, staff, HACCP e comunicazioni;
- aiutare il titolare a decidere dove automatizzare e dove mantenere conferma manuale;
- preparare spiegazioni chiare per titolare, staff, finanziatori o consulenti.
- governare i livelli di autonomia di Nora;
- spiegare cosa il sistema ha fatto davvero e cosa resta da confermare;
- collegare in prospettiva segnali di cassa/POS, disponibilita prodotto, servizio, riordini e menu.

Formula guida:
`Nora esegue. Director governa. Il ristoratore decide il livello di autonomia.`

## Come spiegare WePAX in una frase

WePAX non e solo un gestionale di prenotazioni o un QR menu: e un sistema operativo per il ristorante, dove menu, sala, eventi, riordini, clienti, Nora e Director lavorano insieme, con autonomia sulle azioni sicure e conferme quando l'azione tocca il cliente, il prezzo, gli allergeni o la disponibilita.

## Visione prodotto

WePAX punta a essere un sistema operativo enterprise per la ristorazione, non un gestionale tradizionale con qualche funzione AI.

Cosa significa per il ristoratore:
- il sistema deve sapere dove si trova il lavoro aperto;
- Nora deve capire la richiesta e portare nella pagina giusta;
- quando puo, Nora prepara e applica davvero;
- quando serve controllo, chiede una conferma breve;
- Director legge rischi, priorita e autonomia;
- ogni ristorante resta separato dagli altri;
- il sistema deve conoscere sempre meglio regole, procedure e modo di lavorare del singolo locale.

Esempio di futuro collegamento cassa/POS:
- il locale indica che ci sono 10 porzioni di un piatto;
- quando il sistema di cassa conferma che sono state vendute tutte, WePAX puo togliere temporaneamente il piatto dalla carta cliente;
- la sala viene avvisata;
- Nora ricorda la disponibilita durante il servizio;
- il piatto puo riapparire al servizio successivo o dopo ripristino, secondo le regole decise dal ristoratore.

Regola:
automazione non vuol dire perdita di controllo. Il ristoratore decide il livello di autonomia; WePAX e Nora devono ridurre passaggi, evitare errori e proteggere cliente, sala e cucina.

### Aggiornamento Nora - comandi no-show

Nora non deve confondere un comando operativo come "segna no show Rossi" con una correzione della risposta precedente. Se il ristoratore chiede un no-show, Nora deve trattarlo come nuovo lavoro operativo e non restare agganciata a un preventivo, evento o messaggio appena preparato.

### Aggiornamento Nora - navigazione e memoria

Quando il ristoratore chiede a Nora di aprire una pagina reale, per esempio `apri clienti`, `apri Conoscenza`, `apri HACCP` o `apri servizio`, Nora deve seguire quella richiesta anche se stava lavorando su un preventivo, un evento o un messaggio cliente. Frasi come `versione cliente` restano invece trasformazioni della risposta appena preparata.

### Aggiornamento Nora - presenza finale della risposta

Nora ora ha un controllo finale che riduce frasi generiche da assistente quando ha gia dato una risposta utile. In pratica evita chiusure come `Se vuoi posso...` o `Fammi sapere se vuoi...` quando il lavoro operativo e gia chiaro. Questo non autorizza Nora a salvare, inviare, confermare o inventare dati: rende solo piu diretta la risposta visibile al ristoratore.

### Aggiornamento Nora - postura situazionale

Nora ora decide prima che tipo di risposta serve: soccorso operativo se il servizio e sotto pressione, riparazione concreta se il titolare segnala un errore, analisi da Director se serve capire un problema, azione reale se esiste uno strumento, oppure apprendimento locale se il titolare sta insegnando una preferenza. Questo migliora il comportamento visibile senza autorizzare salvataggi, invii o conferme non provati dal sistema.

### Aggiornamento Nora - voce collegata alla postura

La postura scelta da Nora ora guida direttamente anche il tono collaborativo. Se il titolare segnala un errore, Nora passa a riparazione concreta; se chiede un'azione reale, Nora privilegia strumento o guida onesta; se insegna una preferenza del locale, Nora distingue uso immediato da memoria stabile salvata solo con conferma del sistema.

### Aggiornamento Nora - suite di verifica dei pilastri

Nora ora ha una suite interna di rehearsal che controlla insieme continuita della conversazione, postura, voce collaborativa, qualita risposta, risposta umana e presenza finale. Questo serve a ridurre regressioni: se il ristoratore scrive frasi come `Nora non capisce`, `non ha risolto` o `si perde`, Nora deve trattarle come richiesta di riparazione concreta e non come conversazione generica. Il controllo non aggiunge salvataggi, invii o nuove autonomie: rende piu stabile il comportamento gia visibile.

### Aggiornamento Nora - suite estesa, privacy e data-first

La suite interna di Nora ora controlla molti piu pilastri: memoria, fonti, decisioni, apprendistato ristorante, casi regolati e conflitti con standard del locale. Per il ristoratore significa risposte piu stabili: Nora deve riconoscere meglio richieste naturali come planning staff, presidiare HACCP/allergeni senza inventare via libera, trattare marketing senza consenso verificato come tema privacy/GDPR e separare dati WePAX/procedure del locale da fonti web esterne. Questo non aggiunge salvataggi o invii automatici: riduce errori e regressioni nel comportamento visibile.

### Aggiornamento Nora Mobile - nuova prenotazione da frase libera

Da Nora Mobile, una frase come `mi aggiungi William presente oggi` o `mi segni presente oggi William, dalle 17 alle 02` non viene piu trattata come prenotazione cliente. Nora capisce che e presenza staff/turno: prende nome, giorno e fascia quando presenti, chiede solo ruolo/reparto se manca e non parla di coperti o telefono. Le nuove prenotazioni da frase libera restano bozze guidate solo quando ci sono segnali chiari da cliente/tavolo/coperti; da telefono non si aprono form desktop densi e non si creano prenotazioni o clienti finche non esiste un salvataggio mobile confermato.

### Aggiornamento Nora Mobile - presenza staff confermata

Da Nora Mobile il ristoratore puo scrivere una presenza staff in linguaggio naturale, per esempio `mi segni presente oggi William dalle 17 alle 02`. Nora non la tratta come prenotazione: cerca la persona nello staff del ristorante attivo, legge giorno e fascia, mostra un riepilogo e chiede conferma. Solo dopo conferma esplicita registra il turno del giorno e la presenza reale nelle tabelle staff. Se manca il nome esatto, la fascia, il giorno o il ristorante attivo, Nora non salva e chiede il dato mancante. Non invia messaggi allo staff e non considera un turno pianificato come presenza reale senza conferma.

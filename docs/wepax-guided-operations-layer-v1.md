# WePAX Guided Operations Layer V1

## Scopo
WePAX deve aiutare il ristoratore a muoversi dentro ogni modulo senza perdersi tra funzioni, bottoni e stati.

Il Guided Operations Layer e il livello canonico che collega:
- guida visibile nella pagina;
- mappa operativa del modulo;
- prossima azione consigliata;
- checklist di completamento;
- azioni sicure e azioni sensibili;
- sapere operativo che Nora deve usare quando risponde dentro o su quel modulo.

Non e un chatbot e non e una guida tecnica.
E una mappa operativa condivisa tra UI, Nora, Director e futuri tool controllati.

La mappa non serve a rallentare Nora. Serve a farla agire meglio: meno spiegazioni generiche, meno passaggi inutili, piu schermate aperte al momento giusto, dati gia preparati, conferme solo dove servono e applicazione reale quando il sistema puo farlo in sicurezza.

WePAX deve mantenere una UI enterprise, non una somma di pannelli vecchi: ogni pagina deve essere chiara per il ristoratore e allo stesso tempo leggibile da Nora e Director come superficie operativa intelligente.

## Principio madre
Ogni pagina importante di WePAX deve rispondere in modo semplice a queste domande:
- dove sono;
- cosa posso fare qui;
- qual e il prossimo passo piu utile;
- cosa manca per completare;
- cosa succede se premo il pulsante principale;
- quali azioni sono reversibili;
- quali azioni modificano dati reali o visibili al cliente;
- quando serve conferma;
- quando il sistema deve bloccarsi fail-closed.

## Pattern Pagina Guidata
Ogni modulo o pagina operativa dovrebbe avere, dove utile:
- titolo operativo chiaro;
- box `Prossimo passo`;
- mini checklist;
- azione principale consigliata;
- azioni secondarie non dominanti;
- stato leggibile: bozza, da controllare, pronta, pubblicata, archiviata, incompleta;
- blocchi chiari quando mancano dati;
- copy da ristoratore;
- nessun termine tecnico visibile.

Il box guida deve essere breve e azionabile.
Non deve diventare un manuale lungo nella UI.

Esempio:

```txt
Prossimo passo
Controlla le voci lette e aggiungi eventuali sezioni dall'archivio.

Manca ancora:
- 3 prezzi da controllare;
- allergeni da confermare;
- salvataggio bozza.
```

## Mappa Operativa Per Nora
Nora deve conoscere la stessa mappa della pagina.

Per ogni modulo, Nora dovrebbe poter sapere:
- obiettivo della pagina;
- stato corrente;
- prossima azione consigliata;
- dati mancanti;
- azioni sicure;
- azioni sensibili;
- copy corretto da usare;
- cosa non deve promettere;
- quando chiedere conferma;
- quando rimandare a revisione manuale.

Nora puo:
- spiegare dove si trova l'utente;
- proporre il prossimo passo;
- preparare una bozza;
- guidare tra sezioni e azioni;
- ricordare cosa resta da chiudere se esiste memoria reale;
- aprire o indicare il flusso corretto quando esiste;
- portare il ristoratore nella schermata giusta;
- precompilare campi quando i dati sono chiari;
- applicare azioni interne sicure gia supportate dal sistema;
- riprendere l'intenzione originale dopo una creazione o conferma, senza far ricominciare tutto da capo.

Nora non puo:
- inventare dati;
- dichiarare salvataggi non avvenuti;
- pubblicare contenuti senza conferma;
- confermare allergeni, prezzi, norme o dati sensibili senza base reale;
- aggirare tenant, permessi o guard API;
- usare memoria non salvata come se fosse memoria reale.

## Azioni Sicure E Sensibili
Azioni sicure:
- aprire una pagina;
- mostrare una guida;
- preparare una bozza;
- filtrare dati gia visibili al tenant;
- suggerire un controllo;
- aggiungere contenuti a una bozza non pubblica, se il flusso lo rende chiaro.

Azioni sensibili:
- pubblicare o sospendere contenuti cliente;
- cambiare prezzi;
- confermare allergeni;
- modificare disponibilita reali;
- inviare messaggi a clienti, staff o fornitori;
- creare ordini, follow-up o record operativi reali;
- archiviare elementi;
- modificare standard, procedure o memoria persistente.

Regola:
le azioni sensibili richiedono conferma, audit dove previsto e fail-closed in caso di dubbio.

Regola complementare:
le azioni sicure non devono essere trattate come sensibili. Se Nora puo aprire, preparare, filtrare, precompilare o salvare una bozza interna senza esporre il cliente o alterare dati delicati, deve farlo con il minor numero possibile di passaggi.

## Relazione Con Director
Director resta il livello di lettura decisionale e spiegabile.

Il Guided Operations Layer aiuta Director a:
- capire lo stato operativo della pagina;
- distinguere blocchi veri da rumore UI;
- proporre priorita;
- spiegare perche una carta, un evento, un turno o una procedura non sono ancora pronti.

Director non deve diventare un secondo backend e non deve scavalcare API, permessi o conferme.

Director deve pero spingere il sistema verso automazioni sensate: segnalare dove il ristoratore perde tempo, dove Nora puo agire subito, dove serve una policy di autonomia e dove un rischio richiede ancora conferma umana.

## Relazione Con MCP
Quando in futuro esisteranno tool MCP WePAX, il Guided Operations Layer dovra descrivere cosa Nora o Director possono leggere o preparare.

MCP resta:
- controllato;
- read-only prima delle azioni;
- tenant-first;
- fail-closed;
- senza shell, SQL libero o secrets.

Il layer guida non autorizza automaticamente tool runtime.

## Moduli Prioritari
Prima copertura consigliata:
- Menu del Locale;
- Archivio piatti;
- Eventi e preventivi;
- Prenotazioni / sala;
- Gestione tavoli e piantina;
- Calendario e check-in;
- Riordini;
- HACCP;
- Ordini di servizio;
- Staff e turni;
- Centro di controllo / Director;
- Impostazioni locale;
- Clienti;
- Documenti e AI Docs;
- Analytics;
- futuro Registro Telefonate / Centralino Nora;
- Comunicazioni operative future.

## Menu Del Locale Come Primo Pilota
Il Menu del Locale e il primo caso concreto.

La pagina deve guidare il ristoratore tra:
- carica file;
- controlla voci lette;
- aggiungi sezione da archivio;
- crea sezione vuota;
- controlla prezzi;
- conferma allergeni;
- salva bozza;
- prepara pubblicazione;
- pubblica con QR stabile.

Nora deve poter dire cose come:

```txt
Qui stai preparando una carta, non pubblicandola.
Il prossimo passo e controllare prezzi e allergeni.
Se vuoi fare veloce, puoi aggiungere una sezione intera dall'archivio.
```

E non deve dire:

```txt
La carta e pubblicata.
Gli allergeni sono confermati.
Ho aggiornato il menu pubblico.
```

se non e successo davvero nel sistema.

## Regole UI
- Linguaggio da ristoratore.
- Frasi brevi.
- Nessun termine tecnico.
- Niente `payload`, `runtime`, `parser`, `debug`, UUID, token o parole da sviluppo.
- La guida deve ridurre rumore, non aggiungerlo.
- Le azioni principali devono essere evidenti.
- Le azioni distruttive o sensibili devono restare separate e confermate.

## Regole Nora
- Nora usa la guida pagina come mappa operativa, non come testo da recitare.
- Nora deve essere concreta: una prossima mossa, non dieci alternative.
- Se serve una domanda, una sola domanda mirata.
- Se l'azione esiste, Nora porta al flusso o prepara la card.
- Se manca un dato, Nora lo dice in modo utile.
- Se il sistema non ha salvato, pubblicato, inviato o ricordato, Nora non lo afferma.

## Primo Step Reale
Non implementare subito un framework trasversale in tutta l'app.

Ordine consigliato:
1. fissare canonici Guided Operations Layer V1;
2. applicare il pattern al Menu del Locale;
3. misurare se riduce confusione;
4. estendere ad Archivio piatti;
5. poi Eventi/Preventivi, Prenotazioni/Sala, HACCP e Riordini;
6. solo dopo collegare Nora runtime a una mappa pagina strutturata.

## Step Chiusi Su Sala E Front Office

### N.guided-ops.tables-room-readiness.1

La pagina `Gestione tavoli` applica il pattern guida al lavoro di sala:
- titolo e descrizione visibili in lingua da ristoratore;
- box `Prossimo passo` con priorita immediata su prenotazioni senza tavolo, arrivi, tavoli indisponibili o sala leggibile;
- riepilogo `Da controllare` con occupati, prenotati/in arrivo e indisponibili;
- Nora puo portare il ristoratore nella mappa tavoli come azione sicura;
- le modifiche reali restano nei controlli pagina gia esistenti.

Non sono stati aggiunti DB, migration o automazioni tavolo fuori dai flussi gia presenti.

### N.guided-ops.reservations-checkin.1

Le pagine `Prenotazioni oggi` e `Check-in & Reception` applicano il pattern guida al front office:
- prenotazioni mostra un prossimo passo su conferme, lista d'attesa, note sala o giornata vuota;
- prenotazioni espone accessi rapidi a check-in e assegnazione tavoli;
- check-in mostra il prossimo controllo utile per arrivo cliente, QR, tavolo e note;
- Nora, quando la richiesta riguarda oggi, check-in o tavoli, deve portare alla schermata operativa piu vicina invece di restare su una gestione generica.

Non sono stati aggiunti invii cliente, modifiche automatiche prenotazione, nuove API o nuovi schemi.

### N.nora.frontoffice.autonomy-engine.1

Nora ora usa il layer guida come base per agire, non solo per spiegare:
- legge prenotazioni e tavoli reali del ristorante per oggi;
- prepara briefing operativo sala/check-in;
- propone assegnazioni tavoli per prenotazioni senza tavolo;
- su conferma esplicita applica la proposta aggiornando prenotazione e tavolo;
- verifica collisioni base: se prenotazione o tavolo non sono piu nello stato atteso, non forza.

Questo step sposta il front office da navigazione guidata a autonomia governata.
Resta fuori: invio cliente, cancellazioni, modifiche cliente, schema nuovo, telefonia, POS e pubblicazione dati.

### N.nora.frontoffice.arrival-action.1

Nora puo registrare arrivi reali da frase naturale:
- capisce richieste come `segna arrivato Rossi`, `fai check-in al tavolo 12`, `e arrivato il cliente delle 20:00`;
- cerca solo nelle prenotazioni di oggi del ristorante attivo;
- se trova una sola prenotazione compatibile, registra `checked_in_at`;
- se il tavolo e assegnato e libero/coerente, lo mette come occupato;
- se trova piu candidati o un tavolo gia cambiato, non forza e apre check-in/mappa tavoli.

Questa e un'azione operativa reale, non una guida. La conferma e implicita quando il ristoratore chiede esplicitamente di segnare l'arrivo.

### N.nora.frontoffice.table-release-action.1

Nora puo liberare tavoli reali da frase naturale:
- capisce richieste come `libera tavolo 12`, `fai checkout tavolo 8`, `chiudi il tavolo 5`;
- cerca il tavolo solo nel ristorante attivo;
- se il tavolo e in servizio, lo rimette libero e chiude la prenotazione collegata;
- registra l'evento tavolo come checkout da Nora;
- se il tavolo e solo prenotato ma non ancora in servizio, non chiude la prenotazione e manda alla mappa tavoli per sgancio/spostamento.

La conferma e implicita quando il ristoratore chiede esplicitamente di liberare o fare checkout di un tavolo numerato.

### N.nora.frontoffice.fully-seated-action.1

Nora puo aggiornare il segnale `tutto seduto` da frase naturale:
- capisce richieste come `tavolo 8 tutti seduti`, `segna tutti seduti tavolo 12`, `togli seduti dal tavolo 4`;
- aggiorna `fully_seated` e `fully_seated_at` sul tavolo del tenant attivo;
- registra evento tavolo da Nora;
- se il tavolo risulta libero e senza prenotazione, non lo segna seduto e apre la mappa tavoli.

Questa azione serve a rendere Nora utile durante il servizio: meno click sulla mappa, piu stato sala aggiornato in tempo reale.

### N.nora.frontoffice.floor-command-suite.1

Nora ora ha una suite piu corposa di comandi sala:
- `metti Rossi al tavolo 12`: assegna una prenotazione di oggi riconosciuta a un tavolo libero;
- `sposta tavolo 8 al tavolo 14`: sposta la prenotazione collegata dal tavolo sorgente al tavolo destinazione libero;
- `tavolo 6 fuori uso`: mette il tavolo indisponibile se non ha cliente collegato;
- `riapri tavolo 6`: rimette disponibile un tavolo bloccato/libero;
- `tavolo 8 siamo in 5`: aggiorna i coperti reali del tavolo in servizio.

Regole:
- Nora agisce quando il comando e chiaro e numerato;
- non sovrascrive un tavolo gia collegato ad altra prenotazione;
- non blocca un tavolo con cliente/prenotazione collegata;
- non aggiorna coperti su tavolo libero senza servizio;
- se il match prenotazione e ambiguo, apre la mappa tavoli invece di scegliere a caso.

Questo step sostituisce la logica dei micro-comandi singoli con un pacchetto operativo coerente per sala e accoglienza.

### N.nora.frontoffice.service-briefing-command-center.1

Nora ora ha un primo centro comando briefing servizio:
- legge prenotazioni, coperti, tavoli, check-in e note cliente del giorno;
- accetta briefing scritto o dettato a voce tramite `inputMode=voice`;
- estrae rischi di servizio: prenotazioni senza tavolo, note cliente, tavoli fuori uso, tavoli occupati, picchi orari, capienze strette;
- trasforma il briefing in consegne per Sala, Accoglienza, Cucina, Bar, Pass e Pizzeria;
- se richiesto, prepara una bozza di ordine di servizio dal briefing usando il flusso esistente `ops_service_orders`;
- il salvataggio dell'ordine resta su conferma esplicita del ristoratore.

Esempi:
- `Nora, preparami il servizio di stasera`;
- `Nora, questo e il briefing: tavolo 8 nervoso, cucina attenta sui secondi`;
- `Nora, dal briefing crea gli ordini per sala e cucina`;
- `Nora, fammi la lista da dare ai ragazzi`.

Regola prodotto: il briefing non e un riassunto passivo. Deve diventare piano operativo, rischi, consegne reparto e azioni immediate.

### N.nora.operations.command-suite.1

Nora ora consolida i comandi sala e servizio in una command suite operativa piu leggibile:
- usa un formato risposta comune per separare cosa e stato fatto davvero, cosa e solo preparato, cosa richiede conferma, cosa e bloccato e qual e la prossima mossa;
- mantiene i comandi sala gia vivi: check-in, checkout tavolo, tutto seduto, assegnazione prenotazione a tavolo, spostamento tavolo, fuori uso/riapertura e aggiornamento coperti;
- nel briefing legge anche gli ordini di servizio aperti del giorno, filtrati per locale e data servizio;
- se ci sono ordini aperti, li porta nel quadro operativo prima di preparare nuove consegne;
- non salva ordini di servizio senza conferma esplicita;
- dopo un salvataggio reale, dichiara l'ordine come fatto davvero e apre la scheda salvata.

Regole:
- nessuna azione cliente/pubblica senza conferma;
- nessun invio esterno dichiarato se non esiste invio reale;
- niente prezzo, allergeni o disponibilita cliente senza conferma;
- nessun cross-tenant: ogni lettura o scrittura resta legata al locale attivo.

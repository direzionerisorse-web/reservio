\# Nora Voice Lab — Test A/B voce Paola



Questa guida serve per confrontare frasi grezze e frasi ottimizzate per la voce `it\_IT-paola-medium`.



Non abilita la voce in produzione.

Non collega Nora a clienti, WhatsApp, telefonate, widget pubblico o assistant\_v7.

Non modifica runtime, database o Supabase.

Non genera audio da committare nel repository.



L'obiettivo è capire quanto migliora Paola quando il testo viene scritto per essere parlato.



\## Regola del test



Per ogni coppia:



\- frase A = testo grezzo, più simile a chat, schermata o log operativo;

\- frase B = testo normalizzato, più adatto alla voce.



La frase B dovrebbe essere:



\- più breve;

\- più naturale;

\- meno tecnica;

\- con numeri scritti in lettere;

\- con orari scritti come parlato;

\- con pause più chiare;

\- con parole di appoggio quando servono.



\## Come generare un campione



Con Piper locale già configurato nella sessione PowerShell:



npm run nora:tts:speak -- "Frase da testare."



L'audio deve essere generato solo fuori dal repository, nella cartella locale configurata.



Dopo i test:



git status



Il repository deve restare pulito.



\---



\## Test 1 — Orario tecnico vs orario parlato



A:



Alle 20:15 la sala è già molto carica.



B:



Alle venti e quindici, la sala è già molto carica.



Cosa ascoltare:



\- pronuncia dell'orario;

\- naturalezza della pausa;

\- ritmo della frase.



\---



\## Test 2 — Pax vs coperti



A:



Il limite operativo è di 240 pax.



B:



Il limite operativo è di duecentoquaranta coperti.



Cosa ascoltare:



\- pronuncia di pax;

\- naturalezza di coperti;

\- chiarezza del numero.



\---



\## Test 3 — Area secca vs area con appoggio



A:



Controlla fronte bar.



B:



Controlla anche la zona fronte bar.



Cosa ascoltare:



\- se fronte bar viene pronunciato in modo comprensibile;

\- se la parola zona rende la frase più naturale;

\- se il ritmo migliora.



\---



\## Test 4 — Frase lunga vs frase spezzata



A:



La zona ristorante è quasi piena, ti consiglio di controllare anche fronte bar perché tra le venti e le ventuno la sala è già molto carica.



B:



La zona ristorante è quasi piena.

Ti consiglio di controllare anche la zona fronte bar.

Tra le venti e le ventuno, la sala è già molto carica.



Cosa ascoltare:



\- pause;

\- affanno della voce;

\- chiarezza;

\- naturalezza del consiglio.



\---



\## Test 5 — Messaggio tecnico vs messaggio operativo



A:



Anomalia rilevata nel modulo HACCP.



B:



Vedo una criticità HACCP da controllare.



Cosa ascoltare:



\- tono meno robotico;

\- comprensione;

\- naturalezza della parola HACCP.



\---



\## Test 6 — Conferma secca vs conferma parlata



A:



Prenotazione confermata per 4 pax ore 20:15.



B:



La prenotazione è confermata per quattro persone, alle venti e quindici.



Cosa ascoltare:



\- numero persone;

\- orario;

\- tono complessivo;

\- chiarezza per uso interno.



\---



\## Test 7 — Errore tecnico vs chiarimento umano



A:



Errore: dato mancante.



B:



Mi manca un dato per rispondere bene.



Cosa ascoltare:



\- tono più naturale;

\- minore rigidità;

\- chiarezza della richiesta.



\---



\## Test 8 — Domanda corta vs domanda guidata



A:



Pranzo o cena?



B:



Vuoi controllare il pranzo o la cena?



Cosa ascoltare:



\- naturalezza della domanda;

\- intonazione;

\- chiarezza.



\---



\## Test 9 — Frase da schermata vs frase da direttore



A:



Disponibilità rilevata in area ristorante.



B:



Ho controllato. In sala ristorante c'è ancora disponibilità.



Cosa ascoltare:



\- tono operativo;

\- pause;

\- naturalezza di sala ristorante.



\---



\## Test 10 — Criticità compressa vs criticità spiegata



A:



Criticità fascia 20:00-21:00.



B:



Vedo una criticità tra le venti e le ventuno.



Cosa ascoltare:



\- orari;

\- chiarezza;

\- naturalezza.



\---



\## Test 11 — Area bimbi



A:



Area bimbi piena.



B:



L'area bimbi è quasi piena.



Cosa ascoltare:



\- ritmo;

\- chiarezza;

\- tono meno secco.



\---



\## Test 12 — Tavoli



A:



Tavolo 38 disponibile.



B:



Il tavolo trentotto risulta disponibile.



Cosa ascoltare:



\- pronuncia del numero;

\- naturalezza;

\- utilità per uso operativo.



\---



\## Test 13 — Consiglio operativo



A:



Spostare prenotazione ore 21.



B:



Ti consiglio di proporre le ventuno.



Cosa ascoltare:



\- tono da suggerimento;

\- chiarezza;

\- naturalezza.



\---



\## Test 14 — Cliente infastidito



A:



Cliente lamenta attesa lunga.



B:



Il cliente ha aspettato troppo. Conviene scusarsi e dare subito una soluzione concreta.



Cosa ascoltare:



\- tono empatico;

\- ritmo;

\- pause.



\---



\## Test 15 — Incertezza



A:



Dato non sufficiente.



B:



Su questo punto non sono sicura. Mi confermi a quale giorno ti riferisci?



Cosa ascoltare:



\- naturalezza dell'incertezza;

\- pausa dopo la prima frase;

\- tono non robotico.



\---



\## Frasi migliori candidate



Se Paola migliora con la versione B, queste regole diventano candidate per il futuro preprocessor:



\- scrivere gli orari in lettere;

\- trasformare pax in persone o coperti;

\- evitare frasi tecniche;

\- spezzare frasi lunghe;

\- aggiungere parole di appoggio per le aree;

\- trasformare errori in chiarimenti naturali;

\- preferire frasi da direttore operativo, non da schermata.



\## Comandi rapidi di esempio



Esempio A:



npm run nora:tts:speak -- "Alle 20:15 la sala è già molto carica."



Esempio B:



npm run nora:tts:speak -- "Alle venti e quindici, la sala è già molto carica."



Esempio A:



npm run nora:tts:speak -- "Il limite operativo è di 240 pax."



Esempio B:



npm run nora:tts:speak -- "Il limite operativo è di duecentoquaranta coperti."



\## Valutazione finale



Dopo l'ascolto, segnare:



\- quali versioni B migliorano davvero;

\- quali parole restano brutte;

\- quali numeri vengono letti male;

\- quali pause mancano;

\- quali frasi sembrano ancora troppo robotiche;

\- se Paola può bastare per uso interno;

\- se serve cercare un motore voce migliore.



Questa guida non rende Nora vocale in produzione.

Serve solo a testare meglio la voce Paola nel laboratorio locale.


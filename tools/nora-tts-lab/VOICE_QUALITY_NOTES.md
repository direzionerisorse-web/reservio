\# Nora Voice Lab — Qualità voce e pronuncia italiana



Questa guida serve per valutare la qualità della voce locale di Nora nel laboratorio TTS.



Non abilita la voce in produzione.

Non collega Nora a clienti, WhatsApp, telefonate, widget pubblico o assistant\_v7.

Non modifica database, Supabase o runtime.



L'obiettivo è capire se la voce locale è adatta a un contesto ristorante: chiara, calma, naturale e comprensibile.



\## Perimetro



Questa guida riguarda solo:



\- test locali;

\- frasi operative di esempio;

\- pronuncia italiana;

\- pause;

\- numeri;

\- orari;

\- nomi area;

\- messaggi brevi da sala o reception.



Non riguarda:



\- telefonate reali;

\- conferme cliente reali;

\- messaggi automatici;

\- runtime di Nora;

\- clonazione vocale;

\- imitazione di persone reali.



\## Regola principale



La voce deve aiutare Nora a essere più comprensibile, non più scenografica.



Meglio una voce semplice, chiara e affidabile rispetto a una voce troppo espressiva ma poco leggibile.



\## Frasi minime da testare



Usare frasi brevi, realistiche e operative.



Esempi:



Buonasera, sono Nora. Questo è un test locale della mia voce italiana.



Per questa sera vedo molte prenotazioni tra le venti e le ventuno.



La zona ristorante è quasi piena. Ti consiglio di controllare anche fronte bar.



Il tavolo trentotto risulta libero, ma va verificato prima dell'assegnazione.



Ho trovato una possibile criticità: troppe prenotazioni nella stessa fascia oraria.



Per questa richiesta non sono sicura. Mi confermi se parliamo di oggi o di domani?



\## Test numeri e orari



Verificare che la voce pronunci bene:



\- 18:30;

\- 19:00;

\- 20:15;

\- 21:45;

\- tavolo 1;

\- tavolo 12;

\- tavolo 38;

\- 2 persone;

\- 14 persone;

\- 120 coperti;

\- 240 pax.



Frasi consigliate:



La prenotazione è per le diciannove e trenta.



Il tavolo trentotto è in area bimbi.



Alle venti e quindici abbiamo già molte prenotazioni.



Stasera il limite operativo è di duecentoquaranta pax.



\## Test aree del locale



Verificare che la voce legga bene i nomi delle aree.



Frasi consigliate:



Controllo la disponibilità in piazzetta.



Il ristorante ha ancora alcuni tavoli disponibili.



Fronte bar è più adatto per una prenotazione veloce.



Area bimbi va gestita con attenzione perché può saturarsi prima.



Il chiosco è disponibile solo se il servizio è aperto.



La bouvette richiede conferma operativa prima dell'assegnazione.



\## Test tono operativo



Nora non deve sembrare una voce pubblicitaria.



Preferire frasi sobrie:



Vedo una criticità sulla fascia delle venti.



Ti consiglio di spostare questa prenotazione alle ventuno.



Prima di confermare, controllerei il carico della sala.



Questa scelta è possibile, ma rischia di creare pressione sul servizio.



\## Test frasi di incertezza



La voce deve restare naturale anche quando Nora non è sicura.



Frasi consigliate:



Su questo punto non sono sicura. Mi confermi a quale giorno ti riferisci?



Mi manca un dato per rispondere bene: vuoi controllare pranzo o cena?



Posso aiutarti, ma prima devo capire se parliamo di prenotazioni o eventi.



\## Test frasi da ristorante



Provare frasi realistiche, non frasi da demo tecnica.



Esempi:



Il cliente ha chiesto un tavolo tranquillo.



Questa prenotazione sembra compatibile con la sala, ma va verificata l'area.



Per una festa con molti bambini, eviterei una zona troppo vicina al passaggio.



Qui conviene richiamare il cliente prima di confermare.



Stasera il problema non è il numero totale, ma la concentrazione degli arrivi.



\## Cose da ascoltare



Durante il test, valutare:



\- chiarezza;

\- velocità;

\- pause;

\- pronuncia degli orari;

\- pronuncia dei numeri;

\- naturalezza delle frasi operative;

\- comprensione in ambiente rumoroso;

\- assenza di tono finto o teatrale.



\## Cose da evitare



Non usare frasi troppo lunghe.



Non usare testi promozionali.



Non cercare una voce identica a una persona reale.



Non usare voice cloning.



Non usare registrazioni di persone reali come riferimento da imitare.



Non collegare il test a telefonate o clienti.



\## Output corretto



Ogni file audio generato deve stare fuori dal repository.



Esempio:



C:\\Users\\Pc2\\Desktop\\WEPAX-local-assets\\nora-voice\\output\\



Dopo ogni test controllare:



git status



Il repository deve restare pulito.



\## Comando di esempio



Con Piper locale già configurato nella sessione PowerShell:



npm run nora:tts:speak -- "La zona ristorante è quasi piena. Ti consiglio di controllare anche fronte bar."



Il risultato corretto è:



\- file .wav generato fuori dal repository;

\- nessuna modifica al repository;

\- nessuna chiamata esterna;

\- nessun collegamento al runtime.



\## Valutazione finale



Una voce è adatta al laboratorio se:



\- si capisce bene;

\- non corre troppo;

\- pronuncia bene orari e numeri;

\- non sembra finta;

\- resta calma nelle frasi operative;

\- non richiede scorciatoie rischiose;

\- funziona solo in locale;

\- lascia il repository pulito.



Questa guida non serve a scegliere una voce definitiva di produzione.

Serve solo a capire se la qualità locale è abbastanza buona per continuare i test.


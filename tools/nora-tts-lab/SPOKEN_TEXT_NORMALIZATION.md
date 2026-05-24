\# Nora Voice Lab — Normalizzazione testo parlato



Questa guida raccoglie le regole pratiche per rendere più naturale la voce locale di Nora con Piper.



Non abilita la voce in produzione.

Non collega Nora a clienti, WhatsApp, telefonate, widget pubblico o assistant\_v7.

Non modifica runtime, database o Supabase.



\## Diagnosi attuale



La voce italiana `it\_IT-paola-medium` è comprensibile, ma può risultare leggermente robotica.



Il problema principale non è solo la voce, ma il modo in cui il testo viene letto:



\- pause poco naturali;

\- intonazione piatta;

\- frasi lunghe lette tutte insieme;

\- numeri e orari non sempre morbidi;

\- testo scritto come schermata invece che come parlato.



\## Regola principale



Per il laboratorio voce, Nora deve ricevere testo già scritto per essere parlato.



Non basta passare a Piper lo stesso testo pensato per chat, schermate o notifiche.



\## Regole di scrittura parlata



Preferire frasi brevi.



Evitare frasi troppo cariche.



Separare i concetti.



Usare parole naturali.



Evitare sigle quando possibile.



Evitare testo tecnico.



Evitare elenchi lunghi.



\## Orari



Evitare:



Alle 20:15 la sala è già molto carica.



Preferire:



Alle venti e quindici, la sala è già molto carica.



Evitare:



Prenotazione ore 19:30.



Preferire:



La prenotazione è per le diciannove e trenta.



\## Numeri



Evitare:



Il limite operativo è di 240 pax.



Preferire:



Il limite operativo è di duecentoquaranta coperti.



Evitare:



Tavolo 38.



Preferire:



Tavolo trentotto.



\## Pax, coperti e persone



Per voce parlata, evitare `pax` se suona rigido.



Usare:



\- persone, quando si parla con tono cliente;

\- coperti, quando si parla con tono operativo interno;

\- ospiti, quando il tono deve essere più elegante.



Esempi:



Questa prenotazione è per quattordici persone.



Stasera abbiamo centoventi coperti previsti.



Gli ospiti arriveranno intorno alle venti.



\## Aree del locale



Se un nome area suona secco, aggiungere una parola di appoggio.



Evitare:



Controlla fronte bar.



Preferire:



Controlla la zona fronte bar.



Evitare:



Area bimbi piena.



Preferire:



L'area bimbi è quasi piena.



\## Pause



Piper non garantisce pause naturali solo con punteggiatura.



Per migliorare il ritmo:



\- spezzare frasi lunghe;

\- usare punti invece di virgole quando serve una pausa più chiara;

\- evitare frasi con troppe subordinate;

\- generare, in futuro, segmenti audio separati se serviranno pause vere.



Esempio meno buono:



La zona ristorante è quasi piena, ti consiglio di controllare anche fronte bar perché tra le venti e le ventuno la sala è già molto carica.



Esempio migliore:



La zona ristorante è quasi piena.

Ti consiglio di controllare anche la zona fronte bar.

Tra le venti e le ventuno, la sala è già molto carica.



\## Tono operativo



Evitare formule troppo robotiche.



Evitare:



Operazione completata. Disponibilità rilevata.



Preferire:



Ho controllato. C'è ancora disponibilità, ma la fascia è già carica.



Evitare:



Anomalia rilevata.



Preferire:



Vedo una criticità da controllare.



\## Frasi da preferire



Ho controllato. La zona ristorante è quasi piena.



Ti consiglio di proporre le ventuno.



Prima di confermare, controllerei il carico della sala.



Questa prenotazione è possibile, ma va gestita con attenzione.



Mi manca un dato per rispondere bene.



Non inventerei una conferma. Meglio verificare prima.



\## Frasi da evitare



Prenotazione confermata per 4 pax ore 20:15.



Errore: dato mancante.



Operazione non disponibile.



Anomalia HACCP rilevata nel modulo.



Aprire dashboard prenotazioni.



\## Test consigliato



Con Piper locale configurato:



npm run nora:tts:speak -- "Ho controllato. La zona ristorante è quasi piena. Ti consiglio di proporre le ventuno."



npm run nora:tts:speak -- "Mi manca un dato per rispondere bene. Vuoi controllare pranzo o cena?"



npm run nora:tts:speak -- "Prima di confermare, controllerei il carico della sala."



npm run nora:tts:speak -- "Questa prenotazione è per quattordici persone, alle venti e quindici."



\## Valutazione



Durante l'ascolto, segnare se migliora:



\- chiarezza;

\- ritmo;

\- pause;

\- intonazione;

\- naturalezza;

\- comprensione in ambiente rumoroso.



\## Stato corretto



Queste regole servono solo al laboratorio.



Prima di qualsiasi uso reale servirà una valutazione separata su:



\- qualità voce;

\- licenza;

\- sicurezza;

\- privacy;

\- perimetro runtime;

\- controllo umano;

\- log e audit.



Questa guida non rende Nora vocale in produzione.

Serve solo a scrivere testi più adatti alla sintesi vocale locale.


\# Nora Voice Lab — Alternative voce femminile



Questa nota registra lo stato della ricerca su possibili voci femminili alternative per Nora.



Non abilita la voce in produzione.

Non collega Nora a clienti, WhatsApp, telefonate, widget pubblico o assistant\_v7.

Non modifica runtime, database o Supabase.



\## Diagnosi attuale



La voce `it\_IT-paola-medium` funziona correttamente nel laboratorio locale con Piper.



È comprensibile e utilizzabile per test interni, ma può risultare ancora leggermente robotica, con pause e intonazione non sempre naturali.



Il test locale ha generato correttamente file `.wav` fuori dal repository e il repository è rimasto pulito.



\## Voci italiane Piper attuali



Per il laboratorio Piper italiano, le voci di riferimento trovate sono:



\- `it\_IT-paola-medium`

\- `it\_IT-riccardo-x\_low`



Per Nora, `it\_IT-riccardo-x\_low` non è una scelta coerente perché è una voce maschile.



La voce femminile italiana utile per il laboratorio resta quindi `it\_IT-paola-medium`.



\## Stato di Paola



`it\_IT-paola-medium` è adatta come voce di laboratorio perché:



\- è femminile;

\- è italiana;

\- funziona con Piper locale;

\- usa file `.onnx` e `.onnx.json`;

\- può generare audio senza servizi esterni;

\- può restare fuori dal repository;

\- non richiede runtime o produzione.



Limiti osservati:



\- intonazione un po' piatta;

\- pause non sempre naturali;

\- effetto leggermente robotico;

\- qualità utile per test interni, non ancora ideale per clienti o telefonate.



\## Stato di Riccardo



`it\_IT-riccardo-x\_low` è escluso per Nora perché:



\- è maschile;

\- non rappresenta l'identità vocale desiderata di Nora;

\- ha qualità `x\_low`, quindi non è una direzione migliorativa rispetto a Paola.



Può essere considerato solo per confronto tecnico, non come voce Nora.



\## Regole per cercare nuove voci



Prima di scaricare o testare una voce alternativa, verificare sempre:



\- licenza chiara;

\- uso locale consentito;

\- compatibilità con Piper;

\- presenza del file `.onnx`;

\- presenza del file `.onnx.json`;

\- lingua italiana o qualità accettabile in italiano;

\- assenza di voice cloning;

\- assenza di imitazione di persone reali;

\- assenza di riferimenti a voci famose, doppiatori, cantanti o personaggi pubblici;

\- nessun obbligo di caricare dati su servizi esterni;

\- nessun asset pesante dentro il repository.



\## Cosa evitare



Non usare modelli casuali trovati online senza licenza chiara.



Non usare voci create per imitare persone reali.



Non usare voice cloning.



Non usare voci di celebrità, doppiatori o personaggi riconoscibili.



Non collegare una voce sperimentale al runtime.



Non usare una voce alternativa in messaggi cliente, WhatsApp, telefonate o widget pubblico.



\## Possibili strade future



\### Strada 1 — Migliorare Paola



Continuare con `it\_IT-paola-medium`, migliorando:



\- testo parlato;

\- frasi brevi;

\- pause simulate;

\- numeri scritti in lettere;

\- orari scritti come parlato;

\- segmenti audio separati, solo in laboratorio;

\- eventuale post-processing leggero, solo se governato.



Questa è la strada più sicura nel breve periodo.



\### Strada 2 — Cercare voci Piper compatibili



Cercare una voce femminile compatibile Piper, ma solo se:



\- è chiaramente licenziata;

\- non deriva da voice cloning non autorizzato;

\- include `.onnx` e `.onnx.json`;

\- funziona offline;

\- può essere tenuta fuori dal repository;

\- migliora davvero Paola.



\### Strada 3 — Valutare motori vocali migliori



Per una futura Nora telefonica o cliente, valutare più avanti un motore vocale migliore.



Questa strada richiederà una valutazione separata su:



\- qualità voce;

\- privacy;

\- licenza;

\- costi;

\- sicurezza;

\- audit;

\- consenso;

\- log;

\- controllo umano;

\- perimetro runtime.



Non è parte del laboratorio attuale.



\## Decisione attuale



Per ora `it\_IT-paola-medium` resta la voce di riferimento del laboratorio locale.



Non viene considerata voce definitiva di produzione.



Nora Voice resta:



\- locale;

\- sperimentale;

\- disattivata di default;

\- non collegata ai clienti;

\- non collegata a WhatsApp;

\- non collegata a telefonate;

\- non collegata al widget pubblico;

\- non collegata ad assistant\_v7.



\## Nota operativa



La priorità non è trovare subito una voce perfetta.



La priorità è costruire un perimetro sicuro e capire quanto miglioramento si può ottenere con:



\- normalizzazione testo;

\- frasi più naturali;

\- pause;

\- segmentazione;

\- scelta consapevole della voce;

\- licenze chiare.



Solo dopo questi test si potrà decidere se Paola basta per uso interno o se serve una soluzione vocale più evoluta.


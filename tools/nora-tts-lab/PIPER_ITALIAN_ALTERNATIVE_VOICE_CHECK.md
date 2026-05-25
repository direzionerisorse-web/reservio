\# Piper Italian Alternative Voice Documentation Check



Stato: solo laboratorio  

Area: Nora Voice / Local TTS Lab  

Step: N.voice.local.lab.32  

Runtime: non approvato  

Produzione: non approvata  

Default: disabilitato  

Ultimo aggiornamento: 2026-05-25



\## Scopo



Questo documento registra il controllo documentale sulle eventuali voci italiane alternative per Piper.



Lo scopo non è scegliere una voce finale per Nora.



Lo scopo è capire se, oltre alla baseline `it\_IT-paola-medium`, esistono voci italiane Piper stock utilizzabili come candidate locali, gratuite e senza account, carta o billing.



Questo documento non autorizza:



\- download di modelli;

\- installazioni;

\- generazione audio;

\- integrazione runtime;

\- uso in produzione;

\- uso su clienti reali;

\- uso in telefonia, WhatsApp, widget pubblico o assistant\_v7.



\## Perimetro dello step



Consentito:



\- leggere documentazione pubblica;

\- registrare nomi voce;

\- registrare qualità dichiarata;

\- registrare stato licenza documentale;

\- registrare dubbi o blocchi;

\- aggiornare note solo laboratorio.



Non consentito:



\- scaricare file `.onnx`;

\- scaricare file `.onnx.json`;

\- installare pacchetti;

\- creare script;

\- generare audio;

\- usare API key;

\- usare provider cloud;

\- attivare billing;

\- inserire asset voce nel repository;

\- fare voice cloning;

\- imitare voci reali.



\## Fonti controllate



Fonti principali verificate a livello documentale:



\- repository `rhasspy/piper`;

\- file/lista ufficiale voci Piper;

\- repository Hugging Face `rhasspy/piper-voices`;

\- model card `it\_IT-paola-medium`;

\- metadata `voices.json` di `rhasspy/piper-voices`;

\- pagina pubblica dei sample Piper;

\- riferimenti terzi solo come confronto prudente.



\## Stato documentale Piper



Piper resta una soluzione locale interessante per laboratorio.



Punti positivi:



\- funziona localmente;

\- può essere eseguito senza cloud;

\- può restare fuori dal runtime;

\- permette test controllati;

\- il repository principale dichiara licenza MIT;

\- il repository `piper-voices` dichiara licenza MIT.



Punti da non dare per scontati:



\- la licenza del motore non basta per approvare ogni singola voce;

\- la singola voce può dipendere da dataset con licenza specifica;

\- la qualità dichiarata non garantisce naturalezza operativa;

\- una voce tecnicamente funzionante può essere inadatta a Nora.



\## Voci italiane Piper trovate



\### `it\_IT-paola-medium`



Stato nel laboratorio Nora:



\- baseline tecnica;

\- non voce finale;

\- non runtime;

\- non produzione.



Dati documentali:



\- lingua: `it\_IT`;

\- nome voce: `paola`;

\- qualità dichiarata: `medium`;

\- speaker: `1`;

\- sample rate: `22.050 Hz`;

\- dataset indicato: `Voice-Dataset-Italian`;

\- licenza dataset: da verificare sulla fonte dataset.



Valutazione operativa già emersa dagli ascolti reali:



\- comprensibile: sì;

\- naturalezza: insufficiente per Nora finale;

\- tono: freddo / robotico;

\- affaticamento ascolto: presente;

\- uso operativo attuale: solo baseline tecnica lab.



Decisione:



\- mantenere come baseline tecnica;

\- non promuovere a voce finale;

\- non portare in runtime;

\- non portare in produzione.



\### `it\_IT-riccardo-x\_low`



Stato nel laboratorio Nora:



\- candidato documentale molto debole;

\- non testato;

\- non scaricato;

\- non runtime;

\- non produzione.



Dati documentali:



\- lingua: `it\_IT`;

\- nome voce: `riccardo`;

\- qualità dichiarata: `x\_low`;

\- speaker: `1`;

\- tipo: voce Piper italiana storica / stock documentale.



Valutazione prudente:



\- `x\_low` indica qualità molto leggera;

\- è improbabile che sia adatta a una voce premium e operativa per Nora;

\- può essere registrata come riferimento storico, non come candidato forte.



Decisione:



\- non scaricare ora;

\- non generare audio ora;

\- non promuovere come terza voce;

\- tenere solo come riferimento documentale.



\## Altre voci italiane Piper stock



Durante il controllo documentale non è emersa una terza voce italiana Piper stock chiaramente pronta, ufficiale, locale, gratuita, con licenza semplice e qualità promettente per Nora.



Stato:



\- nessuna terza voce italiana Piper stock promettente trovata.



Questo non significa che non possano esistere fork, mirror o modelli derivati.



Significa che, per il perimetro prudente di WePAX, non c'è ancora una candidata da trattare come voce Nora.



\## Fork, mirror e modelli terzi



Sono da trattare con prudenza:



\- mirror non ufficiali;

\- repository personali;

\- modelli derivati da Piper;

\- modelli indicati come non commerciali;

\- modelli senza licenza chiara;

\- modelli senza model card completa;

\- modelli orientati a voice cloning;

\- modelli che imitano persone reali.



Regola:



\- se la licenza non è chiara, la voce resta esclusa;

\- se è non commerciale, resta esclusa;

\- se serve clonare o imitare una voce reale, resta esclusa;

\- se serve account, carta o billing, resta sospesa.



\## Nota su qualità `x\_low`



La qualità `x\_low` è utile per dispositivi leggeri o test minimi.



Per Nora, il requisito è diverso:



\- voce chiara;

\- voce non stancante;

\- ritmo naturale;

\- pause credibili;

\- tono operativo;

\- presenza calda ma professionale;

\- buona comprensione su numeri, orari, pax, tavoli, aree e frasi di servizio.



Per questo motivo una voce `x\_low` non va considerata candidata forte salvo ascolto futuro molto sorprendente.



\## Decisione dello step



Decisione corrente:



\- Piper/Paola resta baseline tecnica;

\- Piper/Riccardo resta riferimento documentale debole;

\- non è stata trovata una terza voce italiana Piper stock promettente;

\- non si scarica nulla;

\- non si installa nulla;

\- non si genera audio;

\- non si cambia runtime.



\## Impatto sulla roadmap voce



Questo step chiude una porta piccola ma importante.



Piper resta valido come laboratorio locale, ma non sembra offrire oggi una vera alternativa italiana premium già pronta per Nora.



La ricerca futura deve continuare fuori da Piper oppure su candidati locali/gratuiti con licenza chiara, senza billing e senza voice cloning.



\## Prossima azione consigliata



Prossimo step consigliato:



`N.voice.local.lab.33 — Local Free Non-Piper Voice Candidate Documentation Check`



Obiettivo:



\- verificare, solo a livello documentale, candidati locali o gratuiti non Piper;

\- nessun download;

\- nessuna installazione;

\- nessun audio;

\- nessuna API key;

\- nessun cloud a pagamento;

\- nessun billing;

\- nessuna carta.



Possibili rami da controllare con prudenza:



\- MaryTTS italiano;

\- eSpeak NG come baseline robotica/test tecnico;

\- modelli locali italiani non commerciali solo per esclusione documentale;

\- eventuali TTS locali italiani con licenza commerciale chiara.



\## Regole stabili confermate



\- solo laboratorio;

\- solo documentazione;

\- default disabled;

\- fail-closed;

\- nessun runtime;

\- nessuna produzione;

\- nessun provider cloud;

\- nessun billing;

\- nessuna carta;

\- nessuna API key;

\- nessun audio nel repository;

\- nessun modello nel repository;

\- nessun binario nel repository;

\- asset sempre fuori repo;

\- nessun voice cloning;

\- nessuna imitazione di voce reale;

\- nessun collegamento ad assistant\_v7;

\- nessun collegamento al widget pubblico;

\- nessun collegamento a WhatsApp;

\- nessun collegamento alla telefonia.



\## Stato finale



\- step documentale chiuso;

\- nessuna voce Piper italiana alternativa promossa;

\- nessun asset aggiunto;

\- nessun runtime toccato;

\- nessuna produzione toccata.


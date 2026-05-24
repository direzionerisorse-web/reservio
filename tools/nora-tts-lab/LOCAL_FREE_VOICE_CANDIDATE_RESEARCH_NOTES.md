\# Note ricerca candidati voce locali e gratuiti Nora Voice



Stato: solo laboratorio

Area: Nora Voice / Local TTS Lab

Runtime: non approvato

Produzione: non approvata

Default: disabilitato

Ultimo aggiornamento: 2026-05-24



\## Scopo



Questo documento registra una prima ricerca prudente su candidati voce locali o gratuiti da valutare per Nora Voice dopo la sospensione dei provider cloud a pagamento.



Il documento non abilita nessuna voce.



Il documento non approva nessuna voce per runtime o produzione.



Il documento non autorizza installazioni, download, API key, audio, modelli o integrazioni.



Serve solo per fissare una direzione di ricerca documentale e per evitare di tornare su candidati non compatibili con le regole del laboratorio.



\## Regola principale



In questa fase si possono valutare solo candidati che rispettano il perimetro Nora Voice:



\- solo laboratorio;

\- docs-only;

\- lab-only;

\- nessun runtime;

\- nessuna produzione;

\- nessun collegamento a clienti;

\- nessun collegamento a WhatsApp;

\- nessun collegamento a telefonate;

\- nessun collegamento al widget pubblico;

\- nessun collegamento ad assistant\_v7;

\- nessun database;

\- nessuna Supabase;

\- nessun billing;

\- nessuna carta;

\- nessun costo;

\- nessuna API key cloud;

\- nessun voice cloning;

\- nessuna imitazione di persone reali;

\- nessun audio nel repository;

\- nessun modello nel repository;

\- nessun binario nel repository;

\- nessuna credenziale nel repository;

\- asset sempre fuori repository.



\## Criterio di ricerca



Un candidato può entrare come nota di ricerca solo se almeno una di queste condizioni è vera:



\- funziona localmente;

\- è gratuito per test locale;

\- non richiede billing;

\- non richiede carta;

\- ha licenza leggibile;

\- può essere testato con frasi finte;

\- può tenere asset e output fuori repository;

\- non richiede campioni vocali di persone reali;

\- non è orientato principalmente al voice cloning.



\## Stato candidati già consolidati



\### Piper / Paola



\- candidate\_id: voice-001

\- stato: baseline\_tecnica

\- tipo: TTS locale

\- voce già provata: it\_IT-paola-medium

\- decisione: mantenere come baseline tecnica, non voce finale

\- motivo: comprensibile, ma robotica, fredda, stancante e non abbastanza naturale per Nora

\- prossima azione: usare solo come riferimento di confronto



\### Kokoro / if\_sara



\- candidate\_id: voice-002

\- stato: riferimento\_confronto

\- tipo: TTS locale/sandbox esterna

\- voce già provata: if\_sara

\- decisione: non promuovere a candidata forte

\- motivo: comprensibile in alcuni passaggi, ma percepita come anziana, impostata, stanca e poco adatta a Nora

\- prossima azione: non investire oltre salvo confronto marginale



\### Provider cloud a pagamento



\- candidate\_id: voice-003 / voice-004 / voice-005 / voice-006

\- stato: sospesi

\- provider: Azure Speech, Google Cloud Text-to-Speech / Chirp 3 HD, ElevenLabs, OpenAI Audio / Realtime

\- decisione: non testare ora

\- motivo: billing, carta, costi, API key, retention e confini dati non desiderati in questa fase



\## Candidati o direzioni da valutare



\### voice-007 — Piper alternative italiane / catalogo voci Piper compatibili



\- candidate\_id: voice-007

\- provider: Piper / ecosistema Piper compatibile

\- voice\_name: da\_verificare

\- language: italiano

\- type: TTS locale

\- local\_or\_cloud: locale

\- license\_status: da verificare per ogni voce specifica

\- commercial\_use\_possible: da verificare per ogni voce specifica

\- data\_boundary: locale, se installato solo in sandbox esterna

\- requires\_account: no, se voce e modello sono scaricabili liberamente

\- requires\_payment: no, se voce e modello sono gratuiti

\- model\_or\_audio\_in\_repo: no

\- runtime\_integration: no

\- status: da\_valutare

\- reason: Piper resta il perimetro tecnico locale più semplice già conosciuto dal laboratorio. La voce Paola non è finale, ma il canale Piper può restare utile se esistono alternative italiane più naturali e con licenza compatibile.

\- next\_action: cercare solo voci italiane Piper alternative con licenza chiara; non scaricare nulla nel repository; eventuale test solo in cartella esterna.



Decisione:



\- Candidato tecnico prudente.

\- Nessuna voce alternativa scelta ora.

\- Nessun download autorizzato.

\- Nessun test audio autorizzato in questo step.

\- Non approvato per runtime.

\- Non approvato per produzione.



Rischi:



\- cataloghi voci non sempre chiari;

\- qualità potenzialmente simile a Paola;

\- licenza da verificare voce per voce;

\- rischio di perdere tempo se non esistono voci italiane migliori.



Valutazione provvisoria:



\- utile come primo ramo da verificare;

\- priorità media;

\- candidato solo documentale.



\### voice-008 — MaryTTS / eventuale voce italiana



\- candidate\_id: voice-008

\- provider: MaryTTS

\- voice\_name: da\_verificare

\- language: italiano da verificare

\- type: TTS locale Java / client-server locale

\- local\_or\_cloud: locale

\- license\_status: LGPL v3 per il codice MaryTTS; voci da verificare separatamente

\- commercial\_use\_possible: da verificare, soprattutto per eventuali voci italiane

\- data\_boundary: locale, se usato solo in sandbox esterna

\- requires\_account: no

\- requires\_payment: no

\- model\_or\_audio\_in\_repo: no

\- runtime\_integration: no

\- status: da\_valutare

\- reason: MaryTTS è un sistema TTS open-source multilingua in Java. Può essere utile come candidato storico/locale, ma va verificata la disponibilità reale di una voce italiana adatta e la qualità può essere datata.

\- next\_action: verificare se esiste una voce italiana installabile, la licenza della voce e la qualità su frasi Nora brevi.



Decisione:



\- Candidato locale documentale.

\- Nessuna installazione ora.

\- Nessun test audio ora.

\- Non approvato per runtime.

\- Non approvato per produzione.



Rischi:



\- progetto storico;

\- qualità forse vecchia;

\- setup Java/server locale più pesante rispetto a Piper;

\- licenza delle singole voci da verificare separatamente;

\- possibile scarsa naturalezza.



Valutazione provvisoria:



\- interessante solo se emergono voci italiane verificabili;

\- priorità bassa/media;

\- candidato da tenere in nota, non da testare subito.



\### voice-009 — eSpeak NG / italiano formant synthesis



\- candidate\_id: voice-009

\- provider: eSpeak NG

\- voice\_name: italiano da configurazione eSpeak NG

\- language: italiano

\- type: TTS locale formant synthesis

\- local\_or\_cloud: locale

\- license\_status: GPL-3.0 e licenze collegate nel repository

\- commercial\_use\_possible: da verificare con attenzione per compatibilità GPL e contesto futuro WePAX

\- data\_boundary: locale

\- requires\_account: no

\- requires\_payment: no

\- model\_or\_audio\_in\_repo: no

\- runtime\_integration: no

\- status: riferimento\_tecnico\_possibile

\- reason: eSpeak NG è leggero, locale, supporta molte lingue e può essere utile come riferimento tecnico minimo, ma la voce è dichiaratamente meno naturale di sintetizzatori basati su registrazioni umane.

\- next\_action: non cercare voce finale qui; usare eventualmente solo come riferimento tecnico o fallback lab molto grezzo.



Decisione:



\- Non candidato forte per voce Nora.

\- Possibile riferimento tecnico minimo.

\- Nessun test audio ora.

\- Non approvato per runtime.

\- Non approvato per produzione.



Rischi:



\- qualità troppo robotica;

\- poco adatta a Nora come direttrice operativa;

\- possibile incompatibilità o complessità GPL per uso futuro;

\- poco valore se l'obiettivo è naturalezza.



Valutazione provvisoria:



\- priorità bassa;

\- utile solo come confronto tecnico;

\- non voce finale.



\### voice-010 — MMS TTS italiano / Meta MMS



\- candidate\_id: voice-010

\- provider: Meta MMS / fairseq MMS TTS

\- voice\_name: mms-tts-ita o checkpoint italiano equivalente

\- language: italiano

\- type: TTS locale possibile con modello scaricato

\- local\_or\_cloud: locale dopo download modello

\- license\_status: CC-BY-NC 4.0 indicata per codice e pesi MMS

\- commercial\_use\_possible: no per traiettoria commerciale, salvo licenza diversa ufficiale e verificata

\- data\_boundary: locale, se modello usato solo in sandbox esterna

\- requires\_account: no, se scaricabile pubblicamente

\- requires\_payment: no

\- model\_or\_audio\_in\_repo: no

\- runtime\_integration: no

\- status: sospeso\_non\_commerciale

\- reason: tecnicamente interessante perché copre molte lingue e include TTS, ma la licenza non commerciale lo rende non adatto alla direzione WePAX se il progetto può avere uso commerciale.

\- next\_action: non usare per Nora salvo cambio licenza ufficiale compatibile e verificato.



Decisione:



\- Non candidato operativo.

\- Solo riferimento documentale.

\- Nessun download.

\- Nessun test audio.

\- Non approvato per runtime.

\- Non approvato per produzione.



Rischi:



\- licenza non commerciale;

\- possibile setup tecnico pesante;

\- qualità da verificare;

\- non coerente con governance WePAX commerciale.



Valutazione provvisoria:



\- scartato/sospeso per licenza;

\- non proseguire.



\## Classifica prudente provvisoria



Ordine consigliato, senza installare nulla:



1\. voice-007 — cercare alternative italiane Piper compatibili.

2\. voice-008 — verificare MaryTTS solo se emerge una voce italiana con licenza chiara.

3\. voice-009 — eSpeak NG solo come riferimento tecnico, non voce Nora.

4\. voice-010 — MMS TTS italiano sospeso per licenza non commerciale.



\## Prossima azione consigliata



La prossima azione non deve essere installare.



La prossima azione corretta è una ricerca documentale mirata su voice-007:



\- verificare se esistono voci italiane Piper alternative a Paola;

\- verificare licenza della singola voce;

\- verificare se sono voci stock e non clonate;

\- verificare se il modello è scaricabile senza account, carta o billing;

\- verificare se il test può stare fuori repository;

\- registrare la voce nel Voice Candidate Register solo se ha licenza chiara.



\## Cartella esterna per eventuali test futuri



Se in futuro viene autorizzato un test locale, usare solo cartelle esterne al repository.



Cartella consigliata:



```txt

C:\\Users\\Pc2\\Desktop\\WEPAX-local-assets\\nora-voice-local-candidates\\

```



Esempi:



```txt

C:\\Users\\Pc2\\Desktop\\WEPAX-local-assets\\nora-voice-local-candidates\\piper-alt-it\\

C:\\Users\\Pc2\\Desktop\\WEPAX-local-assets\\nora-voice-local-candidates\\marytts-it\\

C:\\Users\\Pc2\\Desktop\\WEPAX-local-assets\\nora-voice-local-candidates\\espeak-ng-it\\

```



Nel repository non deve entrare nulla oltre alla documentazione.



\## Dati ammessi per test futuri



Solo frasi finte e non sensibili.



Ammesso:



\- frasi generiche di sala;

\- frasi generiche di servizio;

\- frasi generiche su tavoli;

\- frasi generiche su orari;

\- frasi operative senza dati reali;

\- nomi area fittizi;

\- numeri fittizi.



Non ammesso:



\- nomi clienti reali;

\- telefoni reali;

\- email reali;

\- prenotazioni reali;

\- conversazioni WhatsApp reali;

\- trascrizioni telefonate reali;

\- dati staff reali;

\- dati economici sensibili;

\- informazioni interne non necessarie.



\## Linea finale



La ricerca voce resta prudente.



Non si attiva nessun provider.



Non si scarica nessun modello.



Non si genera nessun audio.



Non si apre nessun costo.



Non si usa voice cloning.



Non si imitano persone reali.



Nessuna voce è approvata per runtime o produzione.



Il prossimo passo utile è verificare meglio il ramo Piper alternative italiane, solo a livello documentale.


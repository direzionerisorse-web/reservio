\# Local Voice Candidate Decision Matrix



Stato: solo laboratorio  

Area: Nora Voice / Local TTS Lab  

Step: N.voice.local.lab.34  

Runtime: non approvato  

Produzione: non approvata  

Default: disabilitato  

Ultimo aggiornamento: 2026-05-25



\## Scopo



Questo documento raccoglie in una matrice unica lo stato decisionale dei candidati voce Nora studiati nel laboratorio locale.



Lo scopo non è scegliere la voce finale di Nora.



Lo scopo è evitare dispersione tra documenti separati e dare una lettura chiara di:



\- cosa resta baseline tecnica;

\- cosa resta candidato debole;

\- cosa resta sospeso;

\- cosa resta escluso;

\- cosa può essere valutato in futuro;

\- cosa non deve entrare nel runtime;

\- cosa non deve entrare in produzione.



Questo documento non autorizza:



\- download di modelli;

\- installazioni;

\- generazione audio;

\- integrazione runtime;

\- uso in produzione;

\- uso su clienti reali;

\- uso in telefonia, WhatsApp, widget pubblico o assistant\_v7;

\- uso di API key;

\- uso di provider cloud;

\- attivazione di billing;

\- uso di carte o crediti;

\- voice cloning;

\- imitazione di voci reali.



\## Perimetro dello step



Consentito:



\- consolidare decisioni già documentate;

\- classificare i candidati;

\- registrare stato e prossima azione;

\- distinguere tra laboratorio e runtime;

\- mantenere una matrice prudente.



Non consentito:



\- scaricare pacchetti;

\- scaricare modelli;

\- installare dipendenze;

\- avviare tool audio;

\- creare script;

\- generare file WAV;

\- committare audio;

\- committare modelli;

\- committare binari;

\- attivare provider esterni;

\- usare account cloud;

\- inserire segreti nel repository.



\## Legenda stati



\### Baseline tecnica



Voce o provider utile per test tecnici, ma non approvato come voce finale.



Può servire per:



\- verificare pipeline locale;

\- confrontare qualità;

\- misurare problemi di ritmo;

\- capire limiti del testo parlato.



Non significa:



\- pronto per Nora;

\- pronto per clienti;

\- pronto per produzione.



\### Candidato debole



Voce o provider documentato ma poco promettente.



Può restare tracciato, ma non merita priorità immediata.



\### Candidato sospeso



Voce o provider non escluso per sempre, ma bloccato per motivi di:



\- licenza;

\- costi;

\- billing;

\- carta;

\- dati;

\- complessità;

\- governance;

\- qualità non dimostrata.



\### Escluso



Voce o provider non coerente con la direzione WePAX/Nora.



Motivi tipici:



\- licenza non commerciale;

\- voice cloning;

\- imitazione voce reale;

\- rischio legale;

\- costo non governato;

\- qualità inadatta;

\- dipendenza cloud non accettata.



\### Futuro da verificare



Ramo che può essere studiato più avanti, solo con step documentale o sandbox esterna.



\## Matrice decisionale sintetica



| Candidato | Tipo | Stato | Motivo principale | Prossima azione |

| --- | --- | --- | --- | --- |

| Piper / Paola | Locale | Baseline tecnica | Funziona localmente ma voce robotica, fredda e stancante | Mantenere come riferimento tecnico |

| Piper / Riccardo | Locale | Candidato debole | Qualità `x\_low`, poco promettente per Nora | Solo riferimento documentale |

| Kokoro / if\_sara | Locale/sandbox | Candidato debole | Comprensibile ma percepita anziana, impostata e stanca | Non investire oltre salvo confronti marginali |

| MaryTTS | Locale | Futuro da verificare | Motore storico, licenza leggibile, qualità italiana da verificare | Tenere come ramo documentale secondario |

| eSpeak NG | Locale | Baseline robotica | Utile per minimo tecnico, ma voce non premium | Solo confronto tecnico |

| CML-TTS / YourTTS | Ricerca/sandbox | Candidato sospeso | Interessante ma complesso, non pronto e non operativo | Solo riferimento di ricerca |

| MMS / Meta multilingual | Ricerca | Candidato sospeso | Non pronto per Nora, licenza/uso da non semplificare | Mantenere sospeso |

| Modelli non commerciali | Vari | Escluso | Incompatibili con SaaS operativo WePAX | Non usare |

| Cloud a pagamento | Cloud | Sospeso | Billing, carta, costi e governance dati | Non usare finché policy sospesa |

| Voice cloning | Vari | Escluso | Non coerente con sicurezza, identità e governance Nora | Non usare |



\## Dettaglio candidati



\### Piper / Paola



Stato:



\- baseline tecnica;

\- non voce finale;

\- non runtime;

\- non produzione.



Punti a favore:



\- già testata localmente fuori dal repository;

\- funziona con Piper locale;

\- comprensibile;

\- utile per validare pipeline tecnica;

\- coerente con asset fuori repo.



Limiti:



\- voce robotica;

\- tono freddo;

\- ascolto stancante;

\- naturalezza insufficiente;

\- non adatta a Nora finale senza miglioramenti importanti.



Decisione:



\- mantenere come baseline tecnica;

\- non promuovere a voce finale;

\- non portare in runtime;

\- non portare in produzione.



Prossima azione:



\- usarla solo come riferimento tecnico quando serve confrontare altri candidati.



\### Piper / Riccardo



Stato:



\- candidato documentale debole;

\- non testato;

\- non scaricato;

\- non runtime;

\- non produzione.



Punti a favore:



\- voce italiana Piper documentata;

\- locale;

\- potenzialmente gratuita come ramo documentale.



Limiti:



\- qualità dichiarata `x\_low`;

\- poco promettente per una voce operativa premium;

\- non coerente con l'obiettivo di una Nora naturale e poco stancante.



Decisione:



\- non scaricare ora;

\- non generare audio ora;

\- non promuovere come terza voce;

\- tenere solo come riferimento documentale.



Prossima azione:



\- nessuna azione pratica.



\### Kokoro / if\_sara



Stato:



\- candidato debole;

\- testato in sandbox esterna;

\- non runtime;

\- non produzione.



Punti a favore:



\- italiano comprensibile;

\- test locale riuscito fuori dal repository;

\- utile come confronto rispetto a Piper/Paola.



Limiti emersi da ascolto reale:



\- voce percepita anziana;

\- impostata;

\- stanca;

\- poco naturale;

\- non adatta all'uso operativo Nora;

\- non superiore in modo utile alla baseline Piper/Paola.



Decisione:



\- non promuovere a sostituto di Piper/Paola;

\- non investire oltre come candidato forte;

\- mantenere come confronto lab.



Prossima azione:



\- nessuna, salvo confronti marginali se serve.



\### MaryTTS



Stato:



\- futuro da verificare;

\- candidato documentale secondario;

\- non scaricato;

\- non installato;

\- non runtime;

\- non produzione.



Punti a favore:



\- motore TTS storico;

\- locale;

\- documentazione/licenza leggibile;

\- potenziale ramo gratuito da conoscere.



Limiti:



\- tecnologia storica;

\- possibile qualità non adeguata;

\- voci italiane da verificare separatamente;

\- rischio di investire tempo senza risultato operativo.



Decisione:



\- tenere come ramo documentale secondario;

\- non scaricare ora;

\- non installare ora;

\- non generare audio ora.



Prossima azione:



\- valutare solo se serve ampliare la ricerca locale senza cloud.



\### eSpeak NG



Stato:



\- baseline robotica;

\- non candidato premium;

\- non scaricato;

\- non installato;

\- non runtime;

\- non produzione.



Punti a favore:



\- locale;

\- compatto;

\- supporto lingua italiana documentato;

\- utile per confronto tecnico minimo.



Limiti:



\- voce tipicamente robotica;

\- non adeguata a un assistente operativo premium;

\- licenza da valutare con attenzione prima di qualunque uso reale;

\- rischio esperienza troppo fredda e meccanica.



Decisione:



\- tenere come baseline robotica documentale;

\- non promuovere come voce Nora;

\- non portare in runtime;

\- non portare in produzione.



Prossima azione:



\- nessuna azione pratica.



\### CML-TTS / YourTTS



Stato:



\- riferimento ricerca;

\- candidato sospeso;

\- non scaricato;

\- non installato;

\- non runtime;

\- non produzione.



Punti a favore:



\- interessante come studio multilingue;

\- collegato a ricerca su sintesi vocale;

\- può aiutare a capire il panorama.



Limiti:



\- non è una voce pronta;

\- richiede gestione modelli;

\- possibile complessità tecnica elevata;

\- non coerente con micro-step pratici;

\- non deve portare dataset o modelli nel repository.



Decisione:



\- mantenere come riferimento ricerca;

\- non scaricare;

\- non addestrare;

\- non generare audio;

\- non integrare.



Prossima azione:



\- nessuna nel breve.



\### MMS / Meta multilingual



Stato:



\- sospeso;

\- riferimento documentale;

\- non runtime;

\- non produzione.



Punti a favore:



\- interessante come riferimento multilingue;

\- utile da conoscere nel panorama TTS.



Limiti:



\- non è una voce pronta per Nora;

\- licenza e uso non vanno semplificati;

\- rischio di aprire complessità non utile;

\- non coerente con uso operativo immediato.



Decisione:



\- mantenere sospeso;

\- non scaricare;

\- non installare;

\- non generare audio;

\- non integrare.



Prossima azione:



\- nessuna nel breve.



\### Modelli non commerciali



Stato:



\- esclusi;

\- non runtime;

\- non produzione.



Motivo:



\- WePAX è un sistema SaaS operativo;

\- Nora può avere uso commerciale;

\- licenze non commerciali non sono compatibili con la direzione del prodotto;

\- non devono diventare base voce Nora.



Decisione:



\- non usare;

\- non scaricare;

\- non installare;

\- non testare come candidati Nora.



Prossima azione:



\- solo eventuale citazione documentale come esclusione.



\### Cloud a pagamento



Stato:



\- sospeso;

\- non runtime;

\- non produzione.



Motivo:



\- policy attuale sospende provider che richiedono billing, carta, crediti o rischio addebito;

\- serve governance su costi, dati, retention e account;

\- non è coerente con la direzione locale/gratuita corrente.



Decisione:



\- non usare;

\- non aprire account;

\- non inserire API key;

\- non attivare billing;

\- non generare audio.



Prossima azione:



\- riaprire solo se cambierà la policy e con checklist governance completa.



\### Voice cloning



Stato:



\- escluso;

\- non runtime;

\- non produzione.



Motivo:



\- Nora deve avere identità propria;

\- non deve imitare persone reali;

\- non deve dipendere da clonazione vocale;

\- rischio legale, etico e reputazionale non coerente con WePAX.



Decisione:



\- non usare;

\- non testare;

\- non proporre come strada.



Prossima azione:



\- nessuna.



\## Decisione generale



Nessun candidato è approvato per runtime o produzione.



La situazione attuale è:



\- Piper/Paola resta baseline tecnica;

\- Piper/Riccardo resta candidato debole;

\- Kokoro/if\_sara resta confronto debole;

\- MaryTTS resta ramo futuro da verificare;

\- eSpeak NG resta baseline robotica;

\- CML-TTS/YourTTS resta riferimento ricerca sospeso;

\- MMS resta sospeso;

\- modelli non commerciali sono esclusi;

\- cloud a pagamento resta sospeso;

\- voice cloning resta escluso.



\## Direzione consigliata



La direzione più solida per Nora è:



\- non forzare una voce finale ora;

\- mantenere Piper/Paola come baseline tecnica;

\- continuare con documentazione ordinata;

\- cercare candidati locali/gratuiti solo se licenza e qualità sono chiare;

\- non generare audio finché non esiste un candidato davvero sensato;

\- non confondere test di laboratorio con approvazione prodotto.



\## Prossima azione consigliata



Prossimo step consigliato:



`N.voice.local.lab.35 — Voice Lab Canonical Status Snapshot`



Obiettivo:



\- creare uno snapshot canonico aggiornato dopo gli step 32, 33 e 34;

\- registrare ultimo commit noto;

\- registrare stato dei candidati;

\- registrare prossima direzione;

\- preparare continuità per chat successive o Codex;

\- nessun download;

\- nessuna installazione;

\- nessun audio;

\- nessun runtime;

\- nessuna produzione.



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

\- matrice decisionale creata;

\- nessuna voce promossa;

\- nessun asset aggiunto;

\- nessun runtime toccato;

\- nessuna produzione toccata.


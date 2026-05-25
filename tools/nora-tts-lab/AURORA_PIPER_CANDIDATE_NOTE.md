\# Aurora Piper Candidate Note



Stato: solo laboratorio  

Area: Nora Voice / Local TTS Lab  

Step: N.voice.search.1A  

Runtime: non approvato  

Produzione: non approvata  

Default: disabilitato  

Ultimo aggiornamento: 2026-05-25  

Ultimo commit noto prima dello step: `70b171a docs(nora): add voice lab candidate watchlist`



\## Scopo



Questo documento registra la scoperta della voce Aurora nel progetto `kirys79/piper\_italiano`.



Aurora diventa la prima candidata pratica da verificare dopo la chiusura del blocco documentale Nora Voice Lab.



Questo documento non approva Aurora per runtime o produzione.



Questo documento non autorizza:



\- download immediato;

\- installazione;

\- generazione audio;

\- uso in produzione;

\- uso su clienti reali;

\- integrazione runtime;

\- collegamento ad assistant\_v7;

\- collegamento al widget pubblico;

\- collegamento a WhatsApp;

\- collegamento alla telefonia;

\- committare modelli, audio o binari nel repository.



\## Fonte verificata



Fonte:



\- Hugging Face;

\- repository modello: `kirys79/piper\_italiano`;

\- task: Text-to-Speech;

\- formato indicato: ONNX;

\- lingua: italiano;

\- licenza indicata: `cc-by-4.0`.



La model card dichiara che il progetto nasce per creare nuove voci e checkpoint italiani per PiperTTS.



La fonte training indicata è Multilingual LibriSpeech, rilasciato sotto licenza Creative Commons.



\## Voci elencate



Il progetto elenca tre voci principali:



| Voce | Tipo | Speaker | Stato Nora |

| --- | --- | --- | --- |

| Aurora | From Scratch | 6807 | candidata prioritaria da verificare |

| Leonardo | From Scratch | 1595 | confronto maschile secondario |

| Giorgio | Fine Tune | 8181 | confronto maschile secondario |



\## Perché Aurora è importante



Aurora è la prima pista trovata che rispetta molte condizioni utili per Nora:



\- voce italiana;

\- voce femminile;

\- compatibile con Piper;

\- formato ONNX;

\- licenza dichiarata `cc-by-4.0`;

\- fonte training più governabile rispetto a esperimenti basati su YouTube;

\- più vicina al laboratorio attuale rispetto a Kokoro, VITS, Chatterbox o modelli zero-shot;

\- potenzialmente testabile con la stessa pipeline usata per Piper/Paola.



\## Stato decisionale



Aurora diventa:



\- candidata prioritaria da verificare;

\- non approvata;

\- non runtime;

\- non produzione;

\- non ancora ascoltata nel nostro laboratorio;

\- non ancora confrontata con Paola;

\- non ancora confrontata con Kokoro;

\- non ancora scaricata nel perimetro operativo WePAX.



\## Rischi da controllare prima del test



Prima di qualunque test pratico bisogna verificare:



\- file effettivi disponibili per Aurora;

\- presenza di modello `.onnx`;

\- presenza di config `.json`;

\- compatibilità reale con `piper.exe`;

\- eventuali note di licenza dentro la cartella;

\- obbligo di attribuzione CC-BY 4.0;

\- qualità audio reale;

\- accento marcato dichiarato nella model card;

\- pause enfatiche dichiarate nella model card;

\- dimensione dei file;

\- percorso esterno fuori repository;

\- nessun asset nel repository.



\## Cosa non fare



Non fare ora:



\- non scaricare dentro il repository;

\- non committare modelli;

\- non committare config voce;

\- non committare audio;

\- non installare pacchetti;

\- non toccare runtime;

\- non toccare assistant\_v7;

\- non toccare widget;

\- non toccare WhatsApp;

\- non toccare telefonia;

\- non promuovere Aurora a voce Nora;

\- non dichiarare Aurora migliore di Paola prima dell’ascolto reale.



\## Confronto con candidati precedenti



\### Piper/Paola



Stato:



\- baseline tecnica;

\- non voce finale.



Aurora può essere confrontata con Paola perché resta nello stesso perimetro Piper.



\### Piper/Riccardo



Stato:



\- candidato debole;

\- voce maschile;

\- qualità `x\_low`.



Aurora è più interessante perché femminile e più coerente con l’identità Nora.



\### Kokoro/if\_sara



Stato:



\- candidato debole dopo primo ascolto;

\- non Piper;

\- setup diverso.



Aurora ha priorità perché è più vicina alla pipeline locale già funzionante.



\### Chatterbox / OpenVoice / XTTS



Stato:



\- sospesi o esclusi per vicinanza a voice cloning, licenza o governance.



Aurora è preferibile perché non richiede voice cloning.



\## Prossimo step consigliato



Prossimo step consigliato:



`N.voice.local.lab.38 — Aurora Local Asset Setup Plan`



Obiettivo:



\- preparare solo il piano operativo per scaricare Aurora fuori repo;

\- definire cartella asset esterna;

\- definire nomi file attesi;

\- definire comandi PowerShell prudenti;

\- non scaricare ancora se prima non viene approvato il piano;

\- non toccare runtime;

\- non toccare produzione;

\- non committare asset.



Cartella esterna proposta:



`C:\\Users\\Pc2\\Desktop\\WEPAX-local-assets\\nora-voice-aurora`



\## Test futuro previsto



Solo dopo setup esterno corretto:



\- generare gli stessi testi già usati per Paola;

\- salvare output fuori repo;

\- ascolto umano;

\- confronto con Paola;

\- eventuale registrazione risultati in documento lab;

\- nessuna promozione automatica.



\## Regole stabili confermate



\- solo laboratorio;

\- solo documentazione in questo step;

\- default disabled;

\- fail-closed;

\- nessun runtime;

\- nessuna produzione;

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



\- Aurora registrata come candidata prioritaria da verificare;

\- nessun download effettuato;

\- nessuna installazione effettuata;

\- nessun audio generato;

\- nessun asset aggiunto;

\- nessun runtime toccato;

\- nessuna produzione toccata.


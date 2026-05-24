\# Policy candidati voce cloud a pagamento Nora Voice



Stato: solo laboratorio

Area: Nora Voice / Local TTS Lab

Runtime: non approvato

Produzione: non approvata

Default: disabilitato

Ultimo aggiornamento: 2026-05-24



\## Scopo



Questa policy registra una regola prudente per i provider voce cloud candidati nel laboratorio Nora Voice.



Se un provider richiede billing attivo, carta di pagamento, piano a consumo, credito cloud o rischio di addebito automatico, il candidato viene sospeso.



Il documento non abilita nessun provider.



Il documento non approva nessuna voce per runtime o produzione.



Il documento serve solo a evitare test cloud non governati, costi nascosti o attivazioni premature.



\## Regola principale



Finché il progetto Nora Voice resta in fase locale, docs-only e lab-only, nessun provider cloud a pagamento deve essere attivato.



Un candidato cloud viene sospeso se richiede almeno una di queste condizioni:



\- carta di pagamento;

\- account billing attivo;

\- piano a consumo;

\- credito cloud da gestire;

\- rischio di addebito dopo soglia gratuita;

\- rinnovo automatico;

\- API key collegata a billing;

\- condizioni economiche non chiare;

\- soglie gratuite difficili da controllare;

\- vincoli di licenza non ancora verificati;

\- confini dati non ancora governati.



\## Decisione operativa



La regola attuale è:



```txt

Se si paga, si sospende.

```



La sospensione non significa bocciatura tecnica.



Significa solo che il candidato non deve essere testato ora, perché il laboratorio non deve generare costi, attivare billing o aprire confini dati esterni senza una decisione esplicita.



\## Provider impattati



\### Google Cloud Text-to-Speech / Chirp 3 HD



\- candidate\_id: voice-004

\- stato precedente: candidato\_interessante

\- stato operativo attuale: sospeso\_per\_billing

\- motivo: richiede valutazione Google Cloud, billing, costi, soglie gratuite e confini dati prima di qualsiasi test.

\- decisione: nessun test audio ora.

\- prossima azione: rivalutare solo se viene accettata esplicitamente una fase cloud con costi e governance.



\### Azure Speech



\- candidate\_id: voice-003

\- stato precedente: candidato\_interessante

\- stato operativo attuale: sospeso\_per\_billing

\- motivo: richiede valutazione account, piano, costi, regione dati, retention e condizioni di utilizzo.

\- decisione: nessun test audio ora.

\- prossima azione: rivalutare solo se viene accettata esplicitamente una fase cloud con costi e governance.



\### ElevenLabs



\- candidate\_id: voice-005

\- stato precedente: candidato\_interessante

\- stato operativo attuale: sospeso\_per\_billing

\- motivo: probabile piano a pagamento per test seri, verifica privacy/licenza necessaria e divieto stabile di voice cloning.

\- decisione: nessun test audio ora.

\- prossima azione: rivalutare solo se viene accettata esplicitamente una fase cloud con costi e governance, usando solo voci stock.



\### OpenAI Audio / Realtime



\- candidate\_id: voice-006

\- stato precedente: sospeso

\- stato operativo attuale: sospeso\_non\_prioritario

\- motivo: scenario cloud/realtime più ampio del semplice TTS lab, con costi e confini dati da governare separatamente.

\- decisione: nessun test audio ora.

\- prossima azione: non prioritario; rivalutare solo più avanti.



\## Cosa resta ammesso ora



Restano ammessi solo:



\- documentazione;

\- confronto scritto;

\- ricerca prudente;

\- note di ascolto già fatte;

\- test locali già governati;

\- asset fuori repository;

\- provider disattivato di default;

\- nessun collegamento runtime.



\## Cosa non è ammesso ora



Non è ammesso:



\- attivare billing cloud;

\- inserire carta di pagamento;

\- creare API key cloud;

\- generare audio cloud;

\- caricare testi reali su provider esterni;

\- usare dati clienti;

\- usare telefonate reali;

\- usare conversazioni WhatsApp reali;

\- collegare Nora Voice ad assistant\_v7;

\- collegare Nora Voice al widget pubblico;

\- collegare Nora Voice a WhatsApp;

\- collegare Nora Voice a telefonate;

\- collegare Nora Voice a database;

\- collegare Nora Voice a Supabase;

\- committare audio;

\- committare modelli;

\- committare binari;

\- committare credenziali;

\- usare voice cloning;

\- imitare voci di persone reali.



\## Impatto sul registro candidati



Questa policy non cancella i candidati già registrati.



I candidati restano documentati nel registro, ma la loro valutazione operativa è sospesa finché non esiste una decisione esplicita per una fase cloud governata.



Stato pratico attuale:



\- voice-003 — Azure Speech: sospeso per billing/governance;

\- voice-004 — Google Cloud Text-to-Speech / Chirp 3 HD: sospeso per billing/governance;

\- voice-005 — ElevenLabs: sospeso per billing/governance;

\- voice-006 — OpenAI Audio / Realtime: sospeso e non prioritario.



\## Eccezione possibile



Un provider cloud può essere rivalutato solo se viene scritto prima un nuovo step esplicito con:



\- provider scelto;

\- motivo della rivalutazione;

\- costo massimo accettato;

\- rischio privacy;

\- rischio licenza;

\- regione dati;

\- retention;

\- training opt-out o data usage;

\- testi ammessi;

\- cartella output esterna;

\- conferma nessun asset nel repository;

\- conferma nessuna integrazione runtime;

\- conferma che il costo è accettato consapevolmente.



Senza questa decisione scritta, il provider resta sospeso.



\## Linea finale



Per ora Nora Voice resta laboratorio locale e documentale.



Nessuna voce cloud viene testata.



Nessun provider cloud viene attivato.



Nessun costo viene generato.



Nessuna voce è approvata per runtime o produzione.


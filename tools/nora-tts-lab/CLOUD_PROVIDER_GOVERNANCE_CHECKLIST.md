\# Checklist governance provider cloud Nora Voice



Stato: solo laboratorio

Area: Nora Voice / Local TTS Lab

Runtime: non approvato

Produzione: non approvata

Default: disabilitato

Ultimo aggiornamento: 2026-05-24



\## Scopo



Questa checklist serve a valutare in modo prudente un provider cloud TTS prima di qualsiasi generazione audio nel laboratorio Nora Voice.



Il documento non abilita nessun provider.



Il documento non approva nessuna voce per runtime o produzione.



Serve solo per evitare test confusi con provider esterni, costi non chiari, licenze non verificate o confini dati non governati.



\## Regola principale



Prima di generare qualsiasi audio con un provider cloud, questa checklist deve essere compilata almeno nelle parti minime.



Finché la checklist non è compilata, il provider resta:



\- solo laboratorio;

\- non runtime;

\- non produzione;

\- non collegato a clienti;

\- non collegato a WhatsApp;

\- non collegato a telefonate;

\- non collegato al widget pubblico;

\- non collegato ad assistant\_v7;

\- non collegato a database;

\- non collegato a Supabase;

\- default disabilitato;

\- fail-closed.



\## Provider candidati collegati



Questa checklist può essere usata per candidati come:



\- voice-003 — Azure Speech;

\- voice-004 — Google Cloud Text-to-Speech / Chirp 3 HD;

\- voice-005 — ElevenLabs;

\- voice-006 — OpenAI Audio / Realtime, solo se rivalutato più avanti.



\## Checklist minima prima del test



\### 1. Identità provider



\- provider:

\- candidate\_id:

\- voice\_name:

\- lingua:

\- tipo servizio:

\- locale\_o\_cloud:

\- stato nel registro candidati:



\### 2. Account e piano



\- account necessario:

\- account creato:

\- piano gratuito o pagamento:

\- carta richiesta:

\- limite gratuito:

\- costo stimato per test:

\- rischio rinnovo automatico:

\- note fatturazione:



\### 3. Licenza e uso commerciale



\- termini provider verificati:

\- uso commerciale possibile:

\- limitazioni note:

\- divieto di redistribuzione audio:

\- divieto di rivendita voce:

\- uso consentito per prototipo interno:

\- note licenza:



\### 4. Confini dati



\- i testi escono dal computer locale:

\- regione dati configurabile:

\- regione dati scelta:

\- retention dichiarata:

\- log provider:

\- training sui dati:

\- opt-out training disponibile:

\- opt-out training attivato:

\- dati personali ammessi nel test:

\- testi sensibili ammessi nel test:



Decisione prudente predefinita:



\- usare solo frasi non sensibili;

\- non usare nomi clienti reali;

\- non usare numeri di telefono;

\- non usare dati di prenotazioni reali;

\- non usare dati di pagamento;

\- non usare informazioni personali dello staff.



\### 5. Sicurezza repository



Confermare prima del test:



\- nessuna API key nel repository;

\- nessuna credenziale nel repository;

\- nessun file audio nel repository;

\- nessun modello voce nel repository;

\- nessun binario nel repository;

\- nessuna cache provider nel repository;

\- nessun log sensibile nel repository;

\- nessuna cartella sandbox nel repository.



\## Cartella esterna output



Gli output audio devono restare fuori dal repository.



Cartella consigliata:



```txt

C:\\Users\\Pc2\\Desktop\\WEPAX-local-assets\\nora-voice-third-candidates\\

```



Esempio sottocartelle:



```txt

C:\\Users\\Pc2\\Desktop\\WEPAX-local-assets\\nora-voice-third-candidates\\google-chirp\\

C:\\Users\\Pc2\\Desktop\\WEPAX-local-assets\\nora-voice-third-candidates\\azure-speech\\

C:\\Users\\Pc2\\Desktop\\WEPAX-local-assets\\nora-voice-third-candidates\\elevenlabs\\

```



\## Testi ammessi per il primo test



Usare solo frasi finte, operative e non sensibili.



Esempi ammessi:



\- Buonasera, ho controllato la sala. Al momento non vedo criticità urgenti.

\- Per le venti e trenta hai ancora alcuni tavoli disponibili.

\- Ti consiglio di controllare prima l'area bimbi, perché il carico sembra più delicato.

\- Non sono sicura di questo dato. Prima di confermare, controllerei con il responsabile.

\- La prenotazione sembra completa, ma manca una conferma sull'orario.



Esempi non ammessi:



\- nomi clienti reali;

\- telefoni reali;

\- email reali;

\- importi reali sensibili;

\- conversazioni WhatsApp reali;

\- trascrizioni di telefonate reali;

\- dati personali dello staff;

\- dati interni del ristorante non necessari al test.



\## Decisione prima del test



Compilare una decisione breve:



\- provider scelto:

\- voce scelta:

\- motivo del test:

\- costo massimo accettato:

\- testi usati:

\- cartella output esterna:

\- rischio privacy:

\- rischio licenza:

\- rischio costo:

\- decisione finale pre-test:



Valori ammessi per decisione finale pre-test:



\- non\_testare;

\- test\_documentale\_solo;

\- test\_audio\_non\_sensibile\_autorizzato;

\- sospeso.



\## Risultato dopo il test



Dopo eventuale ascolto reale, compilare:



\- data test:

\- provider:

\- voce:

\- frase pack usato:

\- naturalezza voto 1-5:

\- chiarezza italiano voto 1-5:

\- pause voto 1-5:

\- intonazione voto 1-5:

\- fatica ascolto voto 1-5:

\- adatta a Nora:

\- problemi principali:

\- migliore di Piper / Paola:

\- migliore di Kokoro / if\_sara:

\- prossima azione:



Valori ammessi per prossima azione:



\- scartare;

\- sospendere;

\- rifare test con altra voce;

\- rifare test con testo segmentato;

\- mantenere come candidato interessante;

\- promuovere solo a nuovo test lab.



\## Linea rossa



Questa checklist non autorizza:



\- runtime;

\- produzione;

\- clienti;

\- WhatsApp;

\- telefonate;

\- widget pubblico;

\- assistant\_v7;

\- database;

\- Supabase;

\- voice cloning;

\- imitazione di persone reali;

\- committare audio, modelli, binari o credenziali.



Ogni decisione successiva deve essere scritta in modo esplicito e verificata prima di cambiare perimetro.



\## Stato finale



Finché questa checklist non viene compilata per un provider specifico, nessun test cloud è autorizzato.



Finché non esiste una decisione successiva, nessuna voce cloud è approvata per Nora runtime o produzione.


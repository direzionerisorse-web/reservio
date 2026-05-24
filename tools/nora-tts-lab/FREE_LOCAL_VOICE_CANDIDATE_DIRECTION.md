\# Direzione candidati voce gratuiti e locali Nora Voice



Stato: solo laboratorio

Area: Nora Voice / Local TTS Lab

Runtime: non approvato

Produzione: non approvata

Default: disabilitato

Ultimo aggiornamento: 2026-05-24



\## Scopo



Questo documento registra la direzione prudente per la ricerca di nuove voci candidate per Nora dopo la sospensione dei provider cloud a pagamento.



Il documento non abilita nessuna voce.



Il documento non approva nessuna voce per runtime o produzione.



Serve solo per orientare la ricerca verso candidati sostenibili, governabili e compatibili con il laboratorio locale Nora Voice.



\## Decisione di partenza



Dopo i test e le valutazioni già registrate:



\- Piper / Paola resta baseline tecnica locale;

\- Kokoro / if\_sara resta riferimento di confronto, non candidata forte;

\- Google Cloud Text-to-Speech / Chirp 3 HD è sospeso per billing/governance;

\- Azure Speech è sospeso per billing/governance;

\- ElevenLabs è sospeso per billing/governance;

\- OpenAI Audio / Realtime è sospeso e non prioritario;

\- Coqui XTTS-v2 resta escluso per licenza non commerciale;

\- modelli orientati al voice cloning restano esclusi.



La direzione attuale è cercare solo candidati che possano essere valutati senza billing, senza carta e senza costi.



\## Regola operativa



La ricerca di nuove voci Nora deve rispettare questa regola:



```txt

Locale o gratuito prima.

A pagamento solo se deciso esplicitamente più avanti.

```



Un candidato può essere considerato solo se, almeno in fase di prima valutazione, rispetta queste condizioni:



\- nessun billing attivo;

\- nessuna carta di pagamento;

\- nessun piano a consumo;

\- nessun credito cloud da gestire;

\- nessun rischio di addebito automatico;

\- nessuna API key cloud collegata a billing;

\- nessun audio nel repository;

\- nessun modello nel repository;

\- nessun binario nel repository;

\- nessuna credenziale nel repository;

\- nessun dato reale inviato fuori dal computer locale;

\- nessun collegamento a runtime;

\- nessun collegamento a produzione.



\## Candidati ammessi alla ricerca



Sono ammessi alla ricerca solo candidati con almeno una di queste caratteristiche:



\- TTS locale;

\- modello open-source con licenza chiara;

\- voce stock, non clonata;

\- provider gratuito senza billing e senza carta;

\- sandbox esterna al repository;

\- testabile con frasi finte e non sensibili;

\- asset tenuti fuori dal repository;

\- documentazione verificabile.



\## Candidati non ammessi



Non sono ammessi candidati che richiedono:



\- voice cloning;

\- imitazione di voce reale;

\- caricamento di campioni vocali di persone reali;

\- licenza non commerciale, se il progetto può avere traiettoria commerciale;

\- billing attivo;

\- carta di pagamento;

\- API key collegata a costi;

\- account cloud non governato;

\- invio di testi reali a provider esterni;

\- uso di dati clienti;

\- uso di dati staff;

\- uso di telefonate reali;

\- uso di conversazioni WhatsApp reali;

\- integrazione con assistant\_v7;

\- integrazione con widget pubblico;

\- integrazione con WhatsApp;

\- integrazione con telefonate;

\- integrazione con database;

\- integrazione con Supabase;

\- integrazione con produzione.



\## Criteri minimi per una nuova voce locale



Prima di inserire una nuova voce nel registro candidati, verificare almeno:



\- provider o progetto;

\- nome voce;

\- lingua italiana supportata;

\- qualità attesa;

\- licenza;

\- uso commerciale possibile;

\- tipo di modello;

\- presenza o assenza di voice cloning;

\- necessità di GPU;

\- requisiti hardware;

\- installazione fuori repository;

\- cartella asset esterna;

\- dimensione modello;

\- formato output audio;

\- possibilità di usare testo segmentato;

\- stato manutenzione del progetto;

\- rischi tecnici;

\- rischi legali;

\- prossima azione.



\## Requisiti licenza



La licenza deve essere controllata prima di qualsiasi test serio.



Valori ammessi in fase iniziale:



\- licenza chiara e permissiva;

\- licenza da verificare;

\- licenza commerciale disponibile senza costi immediati;

\- licenza compatibile da confermare.



Valori non ammessi per proseguire:



\- licenza non commerciale;

\- licenza incerta e non verificabile;

\- licenza incompatibile con uso futuro commerciale;

\- licenza che impone voice cloning o uso di campioni reali;

\- licenza che vieta l'uso del modello nel contesto previsto.



\## Requisiti dati



In questa fase si possono usare solo frasi finte, operative e non sensibili.



Ammesso:



\- frasi generiche su sala;

\- frasi generiche su prenotazioni;

\- frasi generiche su servizio;

\- frasi generiche su criticità operative;

\- numeri fittizi;

\- orari fittizi;

\- nomi area fittizi o generici.



Non ammesso:



\- nomi clienti reali;

\- numeri di telefono reali;

\- email reali;

\- dati di prenotazioni reali;

\- conversazioni WhatsApp reali;

\- trascrizioni di telefonate reali;

\- dati personali dello staff;

\- dati economici reali sensibili;

\- informazioni interne non necessarie al test.



\## Cartella esterna consigliata



Ogni test deve restare fuori dal repository.



Cartella base consigliata:



```txt

C:\\Users\\Pc2\\Desktop\\WEPAX-local-assets\\nora-voice-local-candidates\\

```



Esempi di sottocartelle:



```txt

C:\\Users\\Pc2\\Desktop\\WEPAX-local-assets\\nora-voice-local-candidates\\candidate-voice-007\\

C:\\Users\\Pc2\\Desktop\\WEPAX-local-assets\\nora-voice-local-candidates\\candidate-voice-008\\

C:\\Users\\Pc2\\Desktop\\WEPAX-local-assets\\nora-voice-local-candidates\\candidate-voice-009\\

```



Nel repository può entrare solo documentazione.



Nel repository non devono entrare:



\- audio;

\- modelli;

\- pesi;

\- binari;

\- cache;

\- ambienti virtuali;

\- dataset;

\- campioni voce;

\- credenziali;

\- output generati.



\## Metodo consigliato di valutazione



Per ogni candidato locale, procedere così:



1\. valutazione documentale;

2\. verifica licenza;

3\. verifica requisiti hardware;

4\. verifica assenza voice cloning obbligatorio;

5\. setup eventuale in sandbox esterna;

6\. generazione solo con frasi finte;

7\. output audio solo fuori repository;

8\. ascolto reale;

9\. registrazione risultato nel template di ascolto;

10\. aggiornamento registro candidati;

11\. decisione prudente.



\## Stato dei candidati attuali



\### Piper / Paola



Stato: baseline tecnica.



Decisione: mantenere come riferimento locale, non voce finale.



Motivo: comprensibile, ma robotica, fredda e stancante.



\### Kokoro / if\_sara



Stato: riferimento di confronto.



Decisione: non promuovere a candidata forte.



Motivo: comprensibile in alcuni passaggi, ma percepita come voce anziana, impostata e stanca.



\### Cloud a pagamento



Stato: sospeso.



Decisione: non testare ora.



Motivo: billing, carta, costi, governance dati o confini economici non desiderati in questa fase.



\## Prossima azione consigliata



La prossima ricerca dovrebbe cercare uno o più candidati locali/gratuiti con queste caratteristiche:



\- voce italiana femminile o neutra;

\- tono più naturale di Paola;

\- non orientata al voice cloning;

\- licenza verificabile;

\- installazione possibile fuori repository;

\- nessun costo immediato;

\- nessuna carta;

\- nessun billing;

\- output audio locale;

\- compatibilità con test su frasi brevi e segmentate.



\## Decisione finale



Nora Voice resta locale, documentale e governata.



La ricerca continua solo su candidati gratuiti o locali.



Nessuna voce è approvata per runtime.



Nessuna voce è approvata per produzione.



Nessun provider a pagamento viene attivato.



Nessun asset audio, modello, binario o credenziale entra nel repository.


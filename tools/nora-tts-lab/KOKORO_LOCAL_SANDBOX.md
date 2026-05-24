\# Nora Voice Lab — Sandbox locale Kokoro



Questa guida prepara un perimetro sicuro per valutare Kokoro come possibile upgrade vocale locale per Nora.



Non installa Kokoro nel repository.

Non abilita la voce in produzione.

Non collega Nora a clienti, WhatsApp, telefonate, widget pubblico o assistant\_v7.

Non modifica runtime, database o Supabase.



L'obiettivo è definire come testare Kokoro in una sandbox separata, fuori dal repository WePAX.



\## Stato attuale



Il laboratorio voce stabile resta:



\- Piper locale;

\- voce `it\_IT-paola-medium`;

\- output audio fuori repo;

\- provider disattivato di default;

\- fail-closed.



Kokoro è solo un candidato da valutare.



Non sostituisce Piper.

Non entra ancora nel codice WePAX.

Non entra ancora nel runtime.



\## Perché una sandbox separata



Kokoro richiede un ambiente diverso da Piper.



Piper usa:



\- eseguibile locale;

\- modello `.onnx`;

\- file `.onnx.json`.



Kokoro richiede invece:



\- Python;

\- ambiente virtuale separato;

\- pacchetti Python;

\- modelli e voice pack scaricati;

\- test qualità separati.



Per evitare confusione, tutto deve stare fuori dal repository.



\## Cartella consigliata fuori repo



Creare una cartella separata, per esempio:



C:\\Users\\Pc2\\Desktop\\WEPAX-local-assets\\nora-voice-kokoro\\



Struttura consigliata:



C:\\Users\\Pc2\\Desktop\\WEPAX-local-assets\\nora-voice-kokoro\\

&#x20; venv\\

&#x20; models\\

&#x20; voices\\

&#x20; output\\

&#x20; scripts\\

&#x20; notes\\



Questa cartella non deve essere committata.



\## Regole principali



Non installare pacchetti Python dentro il repository WePAX.



Non creare virtual environment dentro il repository WePAX.



Non salvare modelli Kokoro dentro il repository WePAX.



Non salvare audio generati dentro il repository WePAX.



Non modificare `package.json`.



Non modificare `package-lock.json`.



Non collegare Kokoro a `assistant\_v7`.



Non collegare Kokoro al widget pubblico.



Non collegare Kokoro a clienti, WhatsApp o telefonate.



\## Controllo prima di iniziare



Prima di qualsiasi prova Kokoro:



git status



Il repository deve essere pulito.



Se compaiono modifiche non previste, fermarsi.



\## Setup sandbox consigliato



Questa sezione è solo una traccia.



Non eseguire questi comandi dentro il repository se non si è sicuri della cartella corrente.



Cartella esterna:



C:\\Users\\Pc2\\Desktop\\WEPAX-local-assets\\nora-voice-kokoro\\



Entrare nella cartella esterna:



cd C:\\Users\\Pc2\\Desktop\\WEPAX-local-assets\\nora-voice-kokoro\\



Creare ambiente virtuale Python:



python -m venv venv



Attivare ambiente virtuale:



.\\venv\\Scripts\\Activate.ps1



Da questo momento, i comandi Python devono restare nella sandbox esterna.



\## Installazione Kokoro



L'installazione Kokoro va fatta solo nella sandbox esterna.



Prima di installare, verificare:



\- fonte ufficiale;

\- licenza;

\- pacchetti richiesti;

\- dimensione download;

\- eventuali dipendenze audio;

\- assenza di upload dati a servizi esterni;

\- compatibilità Windows.



Non installare nulla se la fonte non è chiara.



\## Output audio



Gli audio di test devono stare solo qui:



C:\\Users\\Pc2\\Desktop\\WEPAX-local-assets\\nora-voice-kokoro\\output\\



Non copiare audio dentro:



tools\\nora-tts-lab\\



Non committare audio.



\## Cosa testare



Se Kokoro viene installato correttamente in sandbox, testare frasi simili a quelle usate per Paola.



Esempi:



Buonasera, sono Nora. Questo è un test locale della mia voce italiana.



Alle venti e quindici, la sala è già molto carica.



La zona ristorante è quasi piena. Ti consiglio di controllare anche la zona fronte bar.



Su questo punto non sono sicura. Mi confermi a quale giorno ti riferisci?



Il cliente ha aspettato troppo. Conviene scusarsi e dare subito una soluzione concreta.



\## Criteri di valutazione



Confrontare Kokoro con Paola su:



\- naturalezza;

\- voce femminile italiana;

\- chiarezza;

\- pause;

\- intonazione;

\- velocità;

\- pronuncia di orari;

\- pronuncia di numeri;

\- tono operativo da ristorante;

\- comprensione in ambiente rumoroso;

\- tempi di generazione;

\- stabilità locale;

\- semplicità setup;

\- peso dipendenze;

\- licenza.



\## Decisione possibile dopo il test



Se Kokoro è chiaramente migliore di Paola:



\- tenerlo come candidato upgrade locale;

\- documentare esito test;

\- non integrarlo ancora nel runtime;

\- valutare eventuale bridge separato solo dopo decisione architetturale.



Se Kokoro è solo leggermente migliore:



\- mantenere Piper + Paola come laboratorio stabile;

\- continuare con normalizzazione testo e segmentazione.



Se Kokoro è instabile o troppo complesso:



\- non proseguire;

\- mantenere Piper come opzione laboratorio;

\- registrare i limiti.



\## Cosa non fare



Non sostituire Piper senza una decisione esplicita.



Non toccare il runtime.



Non toccare assistant\_v7.



Non toccare widget.



Non toccare Supabase.



Non creare route API.



Non creare automazioni.



Non usare Kokoro per clienti reali.



Non usare Kokoro per telefonate.



Non usare Kokoro per WhatsApp.



Non committare modelli.



Non committare audio.



Non committare virtual environment.



\## Controllo dopo i test



Dopo qualsiasi prova Kokoro, tornare nel repository WePAX e verificare:



git status



Il repository deve restare pulito.



Controllare anche che non siano comparsi file pesanti nel repo.



\## Stato corretto



La sandbox Kokoro è corretta quando:



\- vive fuori dal repository;

\- usa Python fuori dal repository;

\- salva modelli fuori dal repository;

\- salva audio fuori dal repository;

\- non modifica package.json;

\- non modifica package-lock.json;

\- non tocca runtime;

\- non tocca assistant\_v7;

\- non tocca widget;

\- non tocca produzione;

\- lascia git status pulito.



Questa guida non integra Kokoro in Nora.

Serve solo a preparare un test locale sicuro e reversibile.


\# Nora Voice Lab — Smoke test Piper locale



Questa guida serve per fare il primo controllo pratico di Piper locale nel laboratorio voce di Nora.



Non abilita la voce in produzione.

Non collega Nora a clienti, WhatsApp, telefonate, widget pubblico o assistant\_v7.

Non modifica database, Supabase o runtime.



Il test serve solo a verificare che:



\- Piper sia raggiungibile in locale;

\- il modello voce sia presente;

\- la configurazione voce sia presente;

\- la cartella di output sia esterna al repository;

\- gli script del laboratorio falliscano in modo sicuro se manca qualcosa.



\## Prima regola



Se Piper non è configurato esplicitamente, Nora Voice deve restare spenta.



Il provider predefinito resta disabled.



\## Percorsi consigliati



Gli asset locali devono stare fuori dal repository.



Esempio:



C:\\Users\\Pc2\\Desktop\\WEPAX-local-assets\\nora-voice\\



Dentro puoi usare questa struttura:



\- piper\\piper.exe

\- voices\\it\_IT-voice.onnx

\- voices\\it\_IT-voice.onnx.json

\- output\\



Non committare mai:



\- piper.exe;

\- modelli .onnx;

\- configurazioni voce .json;

\- file .wav generati;

\- cartelle output audio;

\- segreti o token.



\## Controllo 1 — repository pulito



Prima di testare la voce locale:



git status



Il repository deve essere pulito oppure deve mostrare solo file documentali del laboratorio voce.



Se compaiono modifiche a runtime, assistant\_v7, widget, Supabase o package.json, fermarsi.



\## Controllo 2 — provider disattivato



Senza variabili ambiente, eseguire:



npm run nora:tts:health



Risultato corretto:



\- il laboratorio non deve provare chiamate esterne;

\- non deve generare audio reale;

\- non deve modificare file di produzione;

\- deve restare in modalità sicura se Piper non è configurato.



\## Controllo 3 — configurazione locale temporanea



Le variabili vanno impostate solo nella sessione PowerShell corrente.



Esempio:



$env:NORA\_TTS\_PROVIDER="piper\_local"

$env:NORA\_TTS\_PIPER\_BIN="C:\\Users\\Pc2\\Desktop\\WEPAX-local-assets\\nora-voice\\piper\\piper.exe"

$env:NORA\_TTS\_PIPER\_MODEL="C:\\Users\\Pc2\\Desktop\\WEPAX-local-assets\\nora-voice\\voices\\it\_IT-voice.onnx"

$env:NORA\_TTS\_PIPER\_CONFIG="C:\\Users\\Pc2\\Desktop\\WEPAX-local-assets\\nora-voice\\voices\\it\_IT-voice.onnx.json"

$env:NORA\_TTS\_OUTPUT\_DIR="C:\\Users\\Pc2\\Desktop\\WEPAX-local-assets\\nora-voice\\output"



Non salvare queste variabili in file versionati.



\## Controllo 4 — health check Piper



Dopo aver impostato le variabili locali:



npm run nora:tts:health



Risultato corretto:



\- Piper viene trovato;

\- il modello .onnx viene trovato;

\- il file .json della voce viene trovato;

\- la cartella output è valida;

\- se qualcosa manca, il test fallisce in modo sicuro.



\## Controllo 5 — generazione audio di prova



Solo se l'health check è verde:



npm run nora:tts:speak -- "Buonasera, sono Nora. Questo è un test locale di voce."



Risultato corretto:



\- viene creato un file audio nella cartella output esterna;

\- il file audio non entra nel repository;

\- il test non contatta servizi esterni;

\- il test non abilita la voce in produzione.



\## Controllo 6 — pulizia dopo il test



Dopo la prova:



git status



Il repository non deve mostrare:



\- file audio;

\- modelli voce;

\- binari Piper;

\- file di configurazione locale;

\- modifiche a runtime;

\- modifiche a package.json o package-lock.json.



Se compare un file audio o un asset pesante dentro il repository, non committare.



\## Controlli automatici del laboratorio



Dopo ogni modifica documentale o tecnica nel laboratorio voce:



npm run nora:tts:test

npm run nora:tts:lint



Poi controlli generali:



npm run typecheck

npm run lint



\## Cosa resta vietato



Non collegare Piper locale a:



\- clienti reali;

\- prenotazioni;

\- conferme WhatsApp;

\- telefonate;

\- widget pubblico;

\- assistant\_v7;

\- notifiche staff;

\- runtime di produzione.



Non usare:



npm audit fix

npm audit fix --force



Non usare npm install generico se non serve.



\## Stato finale corretto



Lo smoke test è sano quando:



\- Nora resta disabled senza configurazione esplicita;

\- Piper funziona solo con percorsi locali validi;

\- gli asset restano fuori dal repository;

\- nessun segreto viene versionato;

\- nessuna parte produttiva viene toccata;

\- i test del laboratorio passano;

\- typecheck e lint restano verdi.



Questa guida non rende Nora vocale in produzione.

Serve solo a verificare, in laboratorio locale, che Piper possa essere usato in modo controllato.



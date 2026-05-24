# Nora Voice Lab — Piper locale

Questa guida serve solo per usare Piper in locale dentro il laboratorio voce di Nora.

Non è una funzione di produzione.

Non è collegata ai clienti.

Non è collegata a WhatsApp, telefonate, widget pubblico o assistant_v7.

L'obiettivo è permettere test controllati di sintesi vocale italiana, mantenendo Nora in modalità sicura e disattivata di default.

## Regola principale

Nora Voice Lab deve restare disabled finché Piper non è configurato esplicitamente.

Se manca anche solo uno di questi elementi:

- provider abilitato;

- percorso eseguibile Piper;

- percorso modello .onnx;

- percorso configurazione voce .json;

la voce deve restare spenta.

Il comportamento corretto è fallire in modo sicuro, senza tentare fallback pericolosi.

## Perimetro consentito

Questo laboratorio può usare:

- un eseguibile Piper installato localmente;

- un modello voce compatibile con Piper;

- file audio generati solo per test interni;

- gli script già presenti in tools/nora-tts-lab.

Questo laboratorio non deve usare:

- servizi vocali esterni non governati;

- voice cloning;

- imitazione di voci reali di persone;

- modelli audio pesanti committati nel repository;

- file .wav, .onnx, .json voce o binari Piper committati nel repository;

- chiavi, token o segreti nel codice;

- collegamenti al runtime di Nora.

## Struttura consigliata fuori dal repository

Non salvare modelli, binari o audio generati dentro il repository.

Usa una cartella locale esterna, per esempio:

C:\Users\Pc2\Desktop\WEPAX-local-assets\nora-voice\

Dentro quella cartella puoi tenere:

- piper\piper.exe

- voices\it_IT-voice.onnx

- voices\it_IT-voice.onnx.json

- output\test.wav

La cartella WEPAX-local-assets è solo un esempio.

Può essere cambiata, purché resti fuori dal repository.

## Variabili locali consigliate

Usa solo variabili locali non committate.

Esempio PowerShell:

$env:NORA_TTS_PROVIDER="piper_local"

$env:NORA_TTS_PIPER_BINARY="C:\Users\Pc2\Desktop\WEPAX-local-assets\nora-voice\piper\piper.exe"

$env:NORA_TTS_PIPER_MODEL="C:\Users\Pc2\Desktop\WEPAX-local-assets\nora-voice\voices\it_IT-voice.onnx"

$env:NORA_TTS_PIPER_CONFIG="C:\Users\Pc2\Desktop\WEPAX-local-assets\nora-voice\voices\it_IT-voice.onnx.json"

$env:NORA_TTS_OUTPUT_DIR="C:\Users\Pc2\Desktop\WEPAX-local-assets\nora-voice\output"

Queste variabili valgono solo per la sessione PowerShell corrente.

Non aggiungerle a file versionati.

## Voce italiana compatibile

Usare solo voci compatibili con Piper e scaricate da fonti lecite.

Prima di usare una voce, verificare:

- lingua italiana;

- licenza compatibile con test locali;

- presenza del file modello .onnx;

- presenza del file configurazione .json;

- assenza di riferimenti a voice cloning o imitazione di persone reali.

Non usare voci create per imitare persone specifiche.

## Verifica salute Piper

Dopo aver impostato le variabili locali, eseguire:

npm run nora:tts:health

Risultato atteso:

- se Piper è configurato bene, lo script conferma che il provider locale è pronto;

- se manca qualcosa, lo script deve chiudere in modo sicuro;

- non devono partire chiamate esterne;

- non deve essere modificato nessun file di produzione.

## Test voce locale

Per generare un audio di prova:

npm run nora:tts:speak -- "Buonasera, sono Nora. Questo è un test locale di voce."

L'audio generato deve restare nella cartella locale esterna configurata.

Non committare l'audio generato.

## Test automatici del laboratorio

Prima di considerare il laboratorio stabile, eseguire:

npm run nora:tts:test

npm run nora:tts:lint

Poi eseguire anche i controlli generali del progetto:

npm run typecheck

npm run lint

## Cosa non fare

Non collegare questa guida a:

- prenotazioni reali;

- conferme cliente;

- messaggi WhatsApp;

- telefonate;

- widget pubblico;

- assistant_v7;

- notifiche staff;

- runtime di produzione.

Non usare:

npm audit fix

npm audit fix --force

Non usare npm install generico se non serve.

Se serve ripristinare dipendenze, preferire:

npm ci --no-audit --no-fund

Se si corrompe un singolo pacchetto:

Remove-Item -Recurse -Force node_modules\nome-pacchetto

npm install --no-save nome-pacchetto@versione --no-audit --no-fund

## Stato corretto del laboratorio

Il laboratorio è considerato sano quando:

- il provider resta disabled senza configurazione esplicita;

- Piper locale funziona solo con percorsi locali validi;

- nessun asset pesante entra nel repository;

- nessun segreto entra nel repository;

- nessuna parte del runtime viene toccata;

- i test del laboratorio passano;

- typecheck e lint del progetto restano verdi.

Questa guida non abilita Nora Voice in produzione.

Prepara solo un perimetro sicuro per prove locali controllate.




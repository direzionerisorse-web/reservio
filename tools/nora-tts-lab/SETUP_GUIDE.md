# Nora TTS Lab Setup Guide

Questa guida serve solo per il laboratorio locale Nora TTS.

Il laboratorio non è collegato al runtime reale di Nora, non parla con il cliente finale e non definisce la voce ufficiale di Nora.

## Stato prodotto

La voce locale con Piper è ammessa solo per:

- prove tecniche locali;
- alert interni;
- briefing staff;
- verifica del canale audio;
- test del bridge TTS.

Non è ammessa per:

- telefonate;
- cliente finale;
- messaggi WhatsApp;
- produzione;
- voce ufficiale di Nora.

## Provider disponibili

### disabled

Provider predefinito.

Nora resta testuale e nessun file audio viene generato.

Comandi utili:

- impostare NORA_TTS_PROVIDER su disabled;
- eseguire health check del laboratorio;
- verificare che nessun file audio venga generato.

### mock

Provider di test che genera un WAV silenzioso valido.

Serve solo per verificare il bridge senza dipendere da modelli vocali reali.

Non rappresenta la voce di Nora.

### piper_local

Provider locale per testare Piper solo in laboratorio.

Richiede:

- binario Piper esterno al repository;
- modello .onnx esterno al repository;
- file .json della voce esterno al repository;
- cartella output esterna al repository.

## Variabili ambiente

Variabili principali:

- NORA_TTS_PROVIDER = disabled | mock | piper_local
- NORA_TTS_OUTPUT_DIR = opzionale
- NORA_TTS_PIPER_BINARY = percorso binario piper
- NORA_TTS_PIPER_MODEL = percorso modello .onnx
- NORA_TTS_PIPER_CONFIG = percorso config .json

## Percorso asset consigliato

Gli asset locali devono stare fuori dal repository.

Esempio:

C:\Users\Pc2\Desktop\WEPAX-local-assets\nora-voice\

Non committare mai:

- audio;
- modelli;
- binari;
- cache;
- ambienti virtuali;
- credenziali.

## Controlli minimi

Prima di ogni test:

- git status deve essere pulito;
- la cartella output deve essere esterna al repository;
- il provider deve essere scelto consapevolmente;
- nessun testo sensibile deve essere usato;
- nessun file audio deve essere aggiunto a Git.

## Script utili

Comandi di laboratorio:

- npm run nora:tts:lint
- npm run nora:tts:health
- npm run nora:tts:speak

Usarli solo nel perimetro locale previsto.

## Regola finale

Il laboratorio TTS resta disabilitato di default e fail-closed.

Qualsiasi uso runtime o produzione richiede una decisione futura separata, documentata e verificata.

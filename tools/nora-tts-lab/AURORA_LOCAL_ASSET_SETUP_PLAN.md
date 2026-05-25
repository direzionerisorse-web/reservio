# Aurora Local Asset Setup Plan

Stato: solo laboratorio
Area: Nora Voice / Local TTS Lab
Voce candidata: Aurora
Provider candidato: kirys79/piper_italiano
Runtime: non approvato
Produzione: non approvata
Default: disabilitato
Ultimo aggiornamento: 2026-05-25

## Scopo

Questo documento prepara il piano prudente per usare Aurora solo in laboratorio, con asset fuori dal repository WePAX.

Aurora è una voce italiana femminile Piper-compatible, distribuita come ONNX, con licenza indicata cc-by-4.0.

Aurora non è approvata per runtime.

Aurora non è approvata per produzione.

## Regola principale

Aurora resta:

SOLO LABORATORIO
NON RUNTIME
NON PRODUZIONE
DEFAULT DISABILITATO
FAIL-CLOSED

## Cartella esterna prevista

Gli asset Aurora devono stare solo qui:

C:\Users\Pc2\Desktop\WEPAX-local-assets\nora-voice-aurora

Struttura prevista:

- models
- output
- notes
- scripts

## Regola asset

Nel repository WePAX non devono entrare:

- audio
- file wav
- file mp3
- file onnx
- file json della voce
- modelli
- binari
- asset scaricati
- output generati

Tutto deve restare fuori repo.

## Fonte candidata

Fonte candidata:

kirys79/piper_italiano

Voce candidata:

Aurora

Tipo:

Piper-compatible local voice

Licenza indicata:

cc-by-4.0

La licenza dovrà essere ricontrollata prima di qualsiasi uso oltre il laboratorio.

## Cosa questo piano permette

Questo piano permette solo:

- creare una cartella esterna per Aurora
- scaricare eventuali asset solo fuori dal repository
- controllare se esistono file onnx e json
- preparare un test audio locale
- generare eventuali audio solo fuori repository
- ascoltare localmente il risultato

## Cosa questo piano non permette

Questo piano non permette:

- collegare Aurora a Nora runtime
- collegare Aurora ad assistant_v7
- collegare Aurora al widget pubblico
- collegare Aurora a WhatsApp
- collegare Aurora alla telefonia
- usare Aurora con clienti reali
- usare Aurora in produzione
- aggiungere audio al repository
- aggiungere modelli al repository
- usare API key
- usare billing
- usare carte di pagamento
- fare voice cloning
- imitare voci reali

## Primo test previsto

Il primo test Aurora deve essere solo locale e manuale.

Testo breve previsto:

Ciao, sono Nora. Ho controllato la sala: per ora la situazione è tranquilla.

Il test deve valutare:

- comprensibilità
- naturalezza
- pause
- ritmo
- tono
- stanchezza all'ascolto
- aderenza a una voce operativa da ristorante

## Decisioni possibili dopo ascolto

Dopo il primo ascolto reale, Aurora può ricevere solo una di queste decisioni:

- mantieni candidata
- mantieni solo come confronto
- sospendi
- scarta

Decisioni non consentite:

- approvata runtime
- approvata produzione
- voce ufficiale Nora
- collegare al widget
- collegare a telefonia
- collegare a clienti

## Stato finale

Questo step prepara solo il piano di setup esterno Aurora.

Non scarica asset.

Non genera audio.

Non modifica runtime.

Non modifica produzione.

Non approva nessuna voce.

Non aggiunge modelli, binari o audio al repository.

## Prossimo step naturale

N.voice.local.lab.39 — Aurora External Folder Creation and Asset Check

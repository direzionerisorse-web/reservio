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

```powershell
$env:NORA_TTS_PROVIDER="disabled"
npx tsx tools/nora-tts-lab/nora.tts.lab.ts health
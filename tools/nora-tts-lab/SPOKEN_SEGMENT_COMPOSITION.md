# Spoken Segment Composition

Status: lab notes only
Scope: local TTS laboratory
Runtime: not enabled
Production: not enabled
Assistant integration: not enabled
Widget integration: not enabled
Phone/WhatsApp integration: not enabled

## Purpose

These notes define how Nora's written operational answer should be prepared before local text-to-speech tests.

The goal is not to change Nora runtime behavior.

The goal is to make lab audio more natural by turning a long written answer into short spoken segments with controlled rhythm, pauses, and clearer restaurant language.

## Current problem

The first local voice tests showed that the main weakness is not only the selected voice.

Both Piper / Paola and Kokoro / if_sara can produce understandable Italian, but they still sound too flat when the input text is written like a normal assistant message.

The weak points are:

- long sentences;
- too many commas;
- written-style structure;
- no real breathing points;
- weak intonation;
- operational phrases that are clear on screen but heavy when spoken;
- numbers, times, and abbreviations that need spoken normalization.

## Core principle

Nora's spoken text should not be the same as Nora's written text.

Written answers can use lists, compact information and structured details.

Spoken answers should use short phrases, one operational idea per segment, less nesting and clearer rhythm.

## Segment definition

A spoken segment is a short phrase or sentence that can be synthesized as one audio unit.

Good segment:

Stasera non darei tutta la sala a quel gruppo.

Weak segment:

Considerando che la fascia è quasi piena e che abbiamo anche alcune prenotazioni da confermare, potrebbe essere opportuno valutare uno spostamento o una distribuzione diversa.

## Pause strategy

Use three pause levels in the lab notes:

- pausa breve: between connected ideas;
- pausa media: before a decision or warning;
- pausa lunga: before a new topic or final recommendation.

These pause markers are lab notes only.

They are not runtime syntax.

## Restaurant wording

Prefer spoken restaurant language:

- coperti instead of pax when speaking to a human operator;
- nove e mezza instead of 21:30 when testing audio;
- sala instead of dining room;
- area bimbi with a small support phrase if pronunciation sounds dry;
- controllo HACCP instead of just HACCP when clarity matters.

## Example transformation

Written:

La fascia delle 20:30 è quasi piena, quindi sarebbe meglio proporre una fascia alternativa o distribuire meglio le prenotazioni tra le aree disponibili.

Spoken:

Alle otto e mezza siamo quasi pieni.
Io proporrei un orario alternativo.
Oppure distribuirei meglio le prenotazioni tra le aree.

## Safety boundary

This document does not modify:

- assistant_v7;
- widget pubblico;
- WhatsApp;
- telefonate;
- Supabase;
- database;
- production routes.

## Final rule

Spoken composition is a laboratory technique.

It does not approve any voice provider, audio output, runtime integration or production use.

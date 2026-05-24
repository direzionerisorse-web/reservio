# Spoken A/B Segment Tests

Status: lab notes only
Scope: local TTS laboratory
Runtime: not enabled
Production: not enabled
Assistant integration: not enabled
Widget integration: not enabled
Phone/WhatsApp integration: not enabled

## Purpose

This document defines a small A/B test pack for local Nora voice experiments.

The goal is to compare the same operational message in three forms:

1. raw assistant text;
2. spoken-optimized text;
3. segmented spoken text with pause markers.

This makes listening tests more reliable across Piper / Paola, Kokoro / if_sara, and any future candidate.

## Test rules

These tests are only for the local laboratory.

No generated audio belongs in the repository.

No model, binary, voice asset, or output file belongs in the repository.

All audio tests must stay in external local folders.

The voice laboratory remains disabled by default and fail-closed.

## Evaluation focus

When comparing generated audio, listen for:

- clarity;
- natural pauses;
- breath points;
- rhythm;
- practical tone;
- restaurant-language quality;
- whether the sentence sounds spoken, not read from a screen;
- whether the message remains calm under pressure.

The best voice is not only the cleanest voice.

The best result is the one that sounds useful during real restaurant service.

## Test 1 — Reservation pressure

Raw assistant text:

Per quella fascia siamo molto vicini alla capienza massima. Ti suggerisco di proporre le 21:30 oppure di spostarli in un'area meno caricata, così evitiamo attese e non stressiamo la sala.

Spoken-optimized text:

Per quella fascia siamo quasi pieni.
Io proporrei le nove e mezza.
Oppure li sposterei in un'area meno caricata.
Così evitiamo attese e teniamo la sala più fluida.

Segmented version:

Per quella fascia siamo quasi pieni.
Pausa breve.
Io proporrei le nove e mezza.
Pausa media.
Oppure li sposterei in un'area meno caricata.
Pausa breve.
Così evitiamo attese.

## Test 2 — Table warning

Raw assistant text:

Quel tavolo è libero, ma non lo userei per una prenotazione lunga perché rischia di bloccare il giro successivo.

Spoken-optimized text:

Quel tavolo è libero.
Però non lo userei per una prenotazione lunga.
Rischia di bloccare il giro successivo.

## Test 3 — HACCP warning

Raw assistant text:

Manca ancora una temperatura per chiudere il controllo HACCP del giorno. Ti conviene completarla prima della fine servizio.

Spoken-optimized text:

Manca ancora una temperatura.
Prima di chiudere il servizio, io la completerei.
Così il controllo HACCP resta pulito.

## Test 4 — Gentle clarification

Raw assistant text:

Su questo punto non sono sicura. Tu a cosa pensavi: una conferma al cliente o una nota interna per lo staff?

Spoken-optimized text:

Su questo punto non sono sicura.
Tu a cosa pensavi?
Una conferma al cliente.
Oppure una nota interna per lo staff.

## Test 5 — Customer-facing confirmation

Raw assistant text:

Perfetto, la prenotazione è confermata. Ti aspettiamo con piacere.

Spoken-optimized text:

Perfetto.
La prenotazione è confermata.
Vi aspettiamo con piacere.

## Listening score

Use a score from 1 to 5:

- 1 unusable;
- 2 weak;
- 3 acceptable for lab comparison;
- 4 promising;
- 5 strong candidate for further governed evaluation.

## Final rule

These tests do not approve any voice for runtime or production.

Every result remains lab-only.

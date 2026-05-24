\# Spoken A/B Segment Tests



Status: lab notes only  

Scope: local TTS laboratory  

Runtime: not enabled  

Production: not enabled  

Assistant integration: not enabled  

Widget integration: not enabled  

Phone/WhatsApp integration: not enabled



\## Purpose



This document defines a small A/B test pack for local Nora voice experiments.



The goal is to compare the same operational message in three forms:



1\. raw assistant text;

2\. spoken-optimized text;

3\. segmented spoken text with pause markers.



This makes listening tests more reliable across Piper / Paola, Kokoro / if\_sara, and any future local candidate.



\## Test rules



These tests are only for the local laboratory.



No generated audio belongs in the repository.



No model, binary, voice asset, or output file belongs in the repository.



All audio tests must stay in external local folders.



The voice laboratory remains disabled by default and fail-closed.



\## Evaluation focus



When comparing generated audio, listen for:



\- clarity;

\- natural pauses;

\- breath points;

\- rhythm;

\- practical tone;

\- restaurant-language quality;

\- whether the sentence sounds spoken, not read from a screen;

\- whether the message remains calm under pressure.



The best voice is not only the cleanest voice.



The best result is the one that sounds useful during real restaurant service.



\---



\# Test 1 — Reservation pressure



\## Raw assistant text



```txt

Per quella fascia siamo molto vicini alla capienza massima. Ti suggerisco di proporre le 21:30 oppure di spostarli in un'area meno caricata, così evitiamo attese e non stressiamo la sala.


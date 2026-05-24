\# Spoken Segment Composition



Status: lab notes only  

Scope: local TTS laboratory  

Runtime: not enabled  

Production: not enabled  

Assistant integration: not enabled  

Widget integration: not enabled  

Phone/WhatsApp integration: not enabled



\## Purpose



These notes define how Nora's written operational answer should be prepared before local text-to-speech tests.



The goal is not to change Nora runtime behavior.



The goal is to make lab audio more natural by turning a long written answer into short spoken segments with controlled rhythm, pauses, and clearer restaurant language.



\## Current problem



The first local voice tests showed that the main weakness is not only the selected voice.



Both Piper / Paola and Kokoro / if\_sara can produce understandable Italian, but they still sound too flat when the input text is written like a normal assistant message.



The weak points are:



\- long sentences;

\- too many commas;

\- written-style structure;

\- no real breathing points;

\- weak intonation;

\- operational phrases that are clear on screen but heavy when spoken;

\- numbers, times, and abbreviations that need spoken normalization.



\## Core principle



Nora's spoken text should not be the same as Nora's written text.



Written answer:



\- can use lists;

\- can include compact information;

\- can show structured details;

\- can be read slowly by the user.



Spoken answer:



\- should use short phrases;

\- should have one operational idea per segment;

\- should avoid heavy nesting;

\- should sound like a calm restaurant director speaking beside the operator;

\- should leave small pauses between decisions, warnings, and next actions.



\## Segment definition



A spoken segment is a short phrase or sentence that can be synthesized as one audio unit.



Good segment:



```txt

Stasera non darei tutta la sala a quel gruppo.


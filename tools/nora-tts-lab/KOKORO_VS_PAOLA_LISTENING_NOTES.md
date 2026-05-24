\# Kokoro vs Paola — First Listening Notes



Status: lab notes only  

Scope: local TTS laboratory  

Runtime: not enabled  

Production: not enabled  

Assistant integration: not enabled  

Widget integration: not enabled  

Phone/WhatsApp integration: not enabled



\## Purpose



These notes record the first real listening comparison between the local Piper voice currently used in the lab and the Kokoro Italian sandbox candidate.



The goal is not to promote a new provider, but to document what was actually tested and what still needs work before any future runtime discussion.



\## Tested voices



\### Piper / Paola



Local lab voice:



\- provider: Piper local

\- voice: `it\_IT-paola-medium`

\- role: current stable laboratory voice

\- location: external local assets folder, outside the repository



Operational notes:



\- Works locally.

\- Produces understandable Italian.

\- Female voice.

\- Stable and simple to govern.

\- Still sounds slightly robotic.

\- Does not yet solve natural pauses, breath, rhythm, or expressive intonation.



\### Kokoro / if\_sara



External sandbox candidate:



\- provider: Kokoro

\- package verified externally: `kokoro 0.9.4`

\- audio helper verified externally: `soundfile 0.13.1`

\- pipeline: `KPipeline(lang\_code="i")`

\- voice: `if\_sara`

\- role: candidate voice for local laboratory assessment

\- location: external sandbox folder, outside the repository



Operational notes:



\- Installed and tested outside the WePAX repository.

\- Generated Italian audio successfully.

\- Pronunciation is usable.

\- The voice sounds slightly more modern and cleaner than Paola.

\- It does not clearly solve the main issue: natural pauses, breath, rhythm, and intonation.



\## Compared files



The first practical comparison was made between two external `.wav` files:



\- `kokoro-test-it-1.wav`

\- `nora-tts-1779606924935-4ef1258c-8904-4173-97bf-cf2a2f1b1c40.wav`



No audio file is committed to the repository.



Indicative technical observations from the compared files:



| Item | Kokoro / if\_sara | Piper / Paola |

| --- | --- | --- |

| Approximate duration | about 7.25 seconds | about 4.57 seconds |

| Sample rate | 24,000 Hz | 22,050 Hz |

| Voice character | slightly cleaner and more modern | slightly more robotic but stable |

| Tonal movement | slightly more movement | flatter overall |

| Pauses in compared file | not clearly better | slightly more pause spacing in the compared file |

| Breath / natural delivery | not solved | not solved |



\## Listening verdict



Kokoro with `if\_sara` is a valid local candidate to keep under observation, but it is not enough better than Piper / Paola to replace the current stable laboratory baseline.



The main limitation is not only the raw voice model.



The real improvement area is the spoken delivery layer:



\- text segmentation;

\- artificial pause strategy;

\- shorter spoken chunks;

\- better punctuation for speech;

\- number and time normalization;

\- operational wording designed for audio;

\- possible offline audio composition in the lab.



\## Current decision



Piper / Paola remains the stable local laboratory baseline.



Kokoro / if\_sara remains a tested candidate, but it is not promoted to runtime, production, public widget, phone flow, WhatsApp flow, or assistant integration.



No provider is enabled by default.



No audio, model, binary, generated output, or local voice asset belongs in the repository.



\## Next useful direction



The next useful work is not a provider switch.



The next useful work is to improve the speech layer around the voice:



1\. Segment long assistant messages into short spoken units.

2\. Add controlled pauses between units.

3\. Normalize operational language before synthesis.

4\. Compare the same phrase in raw form and spoken-optimized form.

5\. Keep all generated audio outside the repository.

6\. Keep the laboratory fail-closed and disabled by default.



Possible future lab notes:



\- local segment composition strategy;

\- pause markers and punctuation strategy;

\- spoken normalization examples for restaurant operations;

\- same-text A/B comparison between Paola and Kokoro;

\- provider governance notes if Kokoro remains promising.


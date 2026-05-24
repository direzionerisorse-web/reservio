# Local A/B Listening Results

Status: lab notes only  
Scope: local TTS laboratory  
Runtime: not enabled  
Production: not enabled  
Assistant integration: not enabled  
Widget integration: not enabled  
Phone/WhatsApp integration: not enabled

## Purpose

This document records human listening notes for Nora local voice A/B tests.

It is a results log, not a runtime approval document.

No generated audio belongs in the repository.

No model, binary, voice asset, or output file belongs in the repository.

All generated samples must stay in external local folders.

## Current status

The first reduced A/B listening batch has been generated and listened to.

The results below refer only to local external audio files generated outside the repository.

Do not add future scores or verdicts unless the corresponding audio samples were actually generated and listened to.

---

## First real mini batch - Paola and Kokoro

Batch id: `local-ab-mini-2026-05-24`  
Listening date: 2026-05-24  
Listener: internal operator  
Repository status during generation: clean  
Audio location: external folders only  
Runtime status: not enabled  
Production status: not enabled  

### External files generated

Piper / Paola files were generated outside the repository in:

```txt
C:\Users\Pc2\Desktop\WEPAX-local-assets\nora-voice\output\ab-tests\
```

Kokoro / if_sara files were generated outside the repository in:

```txt
C:\Users\Pc2\Desktop\WEPAX-local-assets\nora-voice-kokoro\output\ab-tests\
```

No generated audio was committed to the repository.

### Tests included

```txt
test-01: Reservation pressure
test-04: Customer complaint
test-09: Numbers and times
```

### Providers compared

```txt
piper_local / it_IT-paola-medium
kokoro_local_sandbox / if_sara
```

---

## Test 01 - Reservation pressure

### Piper / Paola

| Version | Listening note |
| --- | --- |
| raw | Best Paola version for this test |
| spoken_optimized | Understandable, but not clearly better than raw |
| segmented | Pauses are almost acceptable, but the voice remains slightly robotic |

Overall score: `3/5`

Main problem:

```txt
Slightly robotic voice. Pauses are close to acceptable, but the delivery still feels like a chatbot.
```

### Kokoro / if_sara

Overall qualitative note:

```txt
Possibly more understandable than Paola, but the voice sounds too old, too staged, tired, and not natural enough for Nora.
```

Decision:

```txt
Do not promote Kokoro / if_sara.
```

---

## Test 04 - Customer complaint

### Piper / Paola

| Version | Listening note |
| --- | --- |
| raw | Understandable, but not the best version |
| spoken_optimized | Best Paola version for this test |
| segmented | Does not solve the delivery problem |

Overall score: `3/5`

Main problem:

```txt
Acceleration peaks. The voice becomes uneven and feels less controlled.
```

### Kokoro / if_sara

Overall qualitative note:

```txt
The voice remains too staged and tired. It does not fit the empathy needed for a customer complaint.
```

Decision:

```txt
Do not promote Kokoro / if_sara.
```

---

## Test 09 - Numbers and times

### Piper / Paola

| Version | Listening note |
| --- | --- |
| raw | Least bad version |
| spoken_optimized | Not convincing enough |
| segmented | Not convincing enough |

Overall score: `2/5`

Main problem:

```txt
Too robotic and less understandable. This is the weakest Paola test in the mini batch.
```

### Kokoro / if_sara

Overall qualitative note:

```txt
May be more understandable in places, but the voice character is not suitable for Nora.
```

Decision:

```txt
Do not promote Kokoro / if_sara.
```

---

## Global Paola verdict

Piper / Paola remains useful as a stable technical laboratory baseline.

It is not a strong final voice candidate for Nora without major improvement in:

- rhythm;
- naturalness;
- pronunciation;
- warmth;
- fatigue reduction;
- acceleration control.

Operator summary:

```txt
Robotica, comprensibile, tono freddo, pronuncia accettabile ma migliorabile, stancante da ascoltare, troppo chatbot.
```

Decision:

```txt
Keep Piper / Paola as the stable local laboratory baseline only.
Do not treat Paola as Nora's final operational voice.
```

---

## Global Kokoro / if_sara verdict

Kokoro / if_sara is not promoted.

Operator summary:

```txt
Sembra una voce anziana, impostata, per nulla naturale, stanca e poco adatta all'uso operativo. Forse è più comprensibile, ma vocalmente non va bene per Nora.
```

Decision:

```txt
Keep Kokoro / if_sara only as a laboratory comparison reference.
Do not promote it as a replacement for Piper / Paola.
Do not invest further in Kokoro / if_sara unless future tests have a narrow reason.
```

---

## Batch decision

No tested voice is approved for runtime.

No tested voice is approved for production.

No tested voice is approved for assistant, widget, phone, WhatsApp, Supabase, database, or customer-facing flows.

Current state:

```txt
Piper / Paola: stable lab baseline, not final voice
Kokoro / if_sara: comparison reference only, not a strong candidate
```

Next useful direction:

```txt
Look for a third voice alternative or provider candidate.
Keep the current lab process and A/B method.
Do not integrate voice into runtime.
Do not build phone or WhatsApp voice flows yet.
```

---

## Source references

The listening results refer to these lab documents:

```txt
tools/nora-tts-lab/SPOKEN_AB_SEGMENT_TESTS.md
tools/nora-tts-lab/SPOKEN_SEGMENT_COMPOSITION.md
tools/nora-tts-lab/LOCAL_AUDIO_TEST_MATRIX.md
tools/nora-tts-lab/EXTERNAL_AB_GENERATION_CHECKLIST.md
tools/nora-tts-lab/KOKORO_VS_PAOLA_LISTENING_NOTES.md
```

## External audio locations

Generated audio must remain outside the repository.

### Piper / Paola

```txt
C:\Users\Pc2\Desktop\WEPAX-local-assets\nora-voice\output\ab-tests\
```

### Kokoro / if_sara

```txt
C:\Users\Pc2\Desktop\WEPAX-local-assets\nora-voice-kokoro\output\ab-tests\
```

## Score scale

| Score | Meaning |
| --- | --- |
| 1 | unusable |
| 2 | understandable but too robotic |
| 3 | acceptable for lab testing |
| 4 | promising |
| 5 | close to operational quality |

## Listening fields

Use this template for every future sample.

```txt
test_id:
test_name:
provider:
voice:
text_version:
external_output_file:
duration_seconds:
sample_rate_hz:
clarity_score:
pause_score:
rhythm_score:
intonation_score:
restaurant_tone_score:
operator_usefulness_score:
overall_score:
notes:
decision:
```

## Decision labels

Use one of these labels.

| Label | Meaning |
| --- | --- |
| `reject` | not useful even for lab comparison |
| `keep_for_reference` | useful as comparison only |
| `lab_candidate` | worth testing again |
| `baseline_candidate` | strong enough to challenge the current baseline |
| `runtime_candidate_later` | only a future possibility, not approved now |

Important:

`runtime_candidate_later` does not mean runtime approval.

It only means the voice or method deserves future architectural review.

## Batch summary template

Use this after each future listening batch.

```txt
batch_id:
listening_date:
listener:
tests_included:
providers_compared:
best_text_version:
best_voice_result:
main_strength:
main_weakness:
delivery_problem:
pause_problem:
restaurant_tone:
operator_usefulness:
decision:
next_action:
```

## Current decision

This file records lab-only listening results.

It does not approve runtime use of local voice.

It does not connect local TTS to Nora live, assistant flows, widget, phone, WhatsApp, Supabase, database, or production.

The voice laboratory remains local, disabled by default, and fail-closed.
# Local Audio Test Matrix

Status: lab notes only
Scope: local TTS laboratory
Runtime: not enabled
Production: not enabled
Assistant integration: not enabled
Widget integration: not enabled
Phone/WhatsApp integration: not enabled

## Purpose

This document defines a simple matrix for generating and comparing Nora local voice test audio outside the repository.

The goal is to keep tests organized across provider, voice, phrase pack, text version, generated output, listening notes, and score.

This is a laboratory process only. It does not enable voice in runtime, production, assistant flows, public widget, phone calls, WhatsApp, database, or Supabase.

## Repository rule

No generated audio belongs in the repository.

No model belongs in the repository.

No binary belongs in the repository.

No voice asset belongs in the repository.

All generated files must stay in external local folders, for example:

- `C:\Users\Pc2\Desktop\WEPAX-local-assets\nora-voice\`
- `C:\Users\Pc2\Desktop\WEPAX-local-assets\nora-voice-kokoro\`
- `C:\Users\Pc2\Desktop\WEPAX-local-assets\nora-voice-third-candidates\`

## Matrix fields

Use these fields for every generated sample:

- batch_id;
- test_id;
- provider;
- voice;
- text_version;
- source_phrase_file;
- output_file_external;
- repository_status;
- generated_at;
- listened_at;
- clarity_score;
- rhythm_score;
- naturalness_score;
- fatigue_score;
- pronunciation_notes;
- decision;
- next_action.

## Suggested score scale

Use a simple 1 to 5 score:

- 1: unusable;
- 2: weak;
- 3: acceptable for lab comparison;
- 4: promising;
- 5: strong candidate for further governed evaluation.

A score does not approve runtime use.

## Current baseline references

Piper / Paola is the current technical baseline. It is understandable but robotic, cold, and tiring.

Kokoro / if_sara is a comparison reference. It may be clearer in places, but is perceived as too old, formal, or tired for Nora.

No tested voice is approved for runtime or production.

## Minimum listening batch

A small comparison batch should include:

- reservation pressure;
- table/service warning;
- HACCP warning;
- gentle clarification;
- customer-facing confirmation.

## Final decision labels

Use one of these labels:

- keep_as_baseline;
- keep_as_reference;
- retest_with_better_text;
- candidate_for_next_ab;
- reject_for_nora;
- suspend_until_license_clear.

## Final rule

The matrix is a lab log, not an approval system.

Runtime and production remain disabled unless a later, explicit, reviewed decision says otherwise.

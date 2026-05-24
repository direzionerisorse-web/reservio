# External A/B Generation Checklist

Status: lab notes only
Scope: local TTS laboratory
Runtime: not enabled
Production: not enabled
Assistant integration: not enabled
Widget integration: not enabled
Phone/WhatsApp integration: not enabled

## Purpose

This checklist defines how to generate Nora local voice A/B audio samples outside the WePAX repository.

The goal is to make local listening tests repeatable without committing generated audio, models, binaries, or local voice assets.

This document is only a laboratory procedure. It does not enable voice in runtime, production, assistant flows, public widget, phone calls, WhatsApp, database, or Supabase.

## Hard rules

Before generating any audio, confirm these rules:

- do not generate audio inside the WePAX repository;
- do not copy generated audio into the repository;
- do not commit `.wav`, `.mp3`, `.ogg`, or `.flac` files;
- do not commit model files;
- do not commit voice assets;
- do not commit binaries;
- do not connect the lab to `assistant_v7`;
- do not connect the lab to the public widget;
- do not connect the lab to phone or WhatsApp flows;
- do not connect the lab to Supabase or database logic;
- keep the local TTS laboratory disabled by default;
- keep every future runtime decision fail-closed.

## Repository location

Repository: `C:\Users\Pc2\Desktop\WEPAX\reservio-restored`

External assets root examples:

- `C:\Users\Pc2\Desktop\WEPAX-local-assets\nora-voice\`
- `C:\Users\Pc2\Desktop\WEPAX-local-assets\nora-voice-kokoro\`
- `C:\Users\Pc2\Desktop\WEPAX-local-assets\nora-voice-third-candidates\`

## Before generating samples

Check:

- repository is clean with `git status`;
- output directory is outside the repository;
- selected provider is lab-only;
- selected voice is not a cloned or imitated real person;
- texts do not contain customer data;
- no phone numbers, names, reservation tokens, QR links, emails, or private notes are used;
- generated files have clear names;
- listening notes will be recorded separately.

## Suggested sample naming

Use names that make comparison easy:

- `test-01-provider-voice-raw.wav`
- `test-01-provider-voice-spoken.wav`
- `test-01-provider-voice-segmented.wav`

Keep all generated files outside the repository.

## Suggested A/B batch

For a small batch, start with:

- test-01 reservation pressure;
- test-04 HACCP warning;
- test-09 gentle clarification.

Use the same phrase pack for each provider so listening comparisons stay fair.

## Listening notes

After generation, record:

- provider;
- voice;
- text version;
- output path outside repository;
- clarity score;
- rhythm score;
- naturalness score;
- fatigue score;
- pronunciation issues;
- final decision.

## Final rule

Generating samples does not approve a voice.

Every generated sample remains lab-only, not runtime, not production, default disabled, and fail-closed.

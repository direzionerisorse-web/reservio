\# External A/B Generation Checklist



Status: lab notes only  

Scope: local TTS laboratory  

Runtime: not enabled  

Production: not enabled  

Assistant integration: not enabled  

Widget integration: not enabled  

Phone/WhatsApp integration: not enabled



\## Purpose



This checklist defines how to generate Nora local voice A/B audio samples outside the WePAX repository.



The goal is to make local listening tests repeatable without committing generated audio, models, binaries, or local voice assets.



This document is only a laboratory procedure.



It does not enable voice in runtime, production, assistant flows, public widget, phone calls, WhatsApp, database, or Supabase.



\## Hard rules



Before generating any audio, confirm these rules:



\- do not generate audio inside the WePAX repository;

\- do not copy generated audio into the repository;

\- do not commit `.wav`, `.mp3`, `.ogg`, or `.flac` files;

\- do not commit model files;

\- do not commit voice assets;

\- do not commit binaries;

\- do not connect the lab to `assistant\_v7`;

\- do not connect the lab to the public widget;

\- do not connect the lab to phone or WhatsApp flows;

\- do not connect the lab to Supabase or database logic;

\- keep the local TTS laboratory disabled by default;

\- keep every future runtime decision fail-closed.



\## Repository location



Repository:



```txt

C:\\Users\\Pc2\\Desktop\\WEPAX\\reservio-restored


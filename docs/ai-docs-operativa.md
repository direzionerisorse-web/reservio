# AI Docs — Costituzione Operativa (Enterprise 2030)

## Scopo
AI Docs è la base conoscenza operativa (tenant-first + global) usata da /api/ai/ask-docs.

## Principi non negoziabili
- Tenant-first
- Fail-closed
- RLS-first (endpoint user-facing: NO service role)
- Versioning + is_active (no delete)
- Anti-duplicati via content_hash

## Checklist di chiusura F3
- Procedura operativa scritta (questo documento)
- Smoke test ask-docs
- Evidenza anti-contaminazione (tenant A non vede tenant B)


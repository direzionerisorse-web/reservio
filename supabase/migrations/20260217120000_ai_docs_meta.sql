-- 20260217120000_ai_docs_meta.sql
-- Add meta jsonb to ai_docs for internal fields (status, chapter_id, source_files, generator info)

alter table public.ai_docs
  add column if not exists meta jsonb not null default '{}'::jsonb;

-- backfill (safety)
update public.ai_docs
set meta = '{}'::jsonb
where meta is null;

-- Optional: helpful index if you filter by chapter_id often
create index if not exists ai_docs_meta_chapter_id_idx
  on public.ai_docs ((meta->>'chapter_id'));

-- Optional: helpful index for status
create index if not exists ai_docs_meta_status_idx
  on public.ai_docs ((meta->>'status'));

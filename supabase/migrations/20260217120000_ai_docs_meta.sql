-- 20260217120000_ai_docs_meta.sql
-- Add meta jsonb to ai_docs for internal fields (status, chapter_id, source_files, generator info)
-- 2030 hardening: do not fail if table does not exist in this migration chain.

do $$
begin
  if to_regclass('public.ai_docs') is null then
    raise notice 'Skipping: public.ai_docs does not exist (yet).';
    return;
  end if;

  -- Add column
  execute $sql$
    alter table public.ai_docs
      add column if not exists meta jsonb not null default '{}'::jsonb
  $sql$;

  -- Backfill (safety)
  execute $sql$
    update public.ai_docs
       set meta = '{}'::jsonb
     where meta is null
  $sql$;

  -- Optional: helpful index if you filter by chapter_id often
  execute $sql$
    create index if not exists ai_docs_meta_chapter_id_idx
      on public.ai_docs ((meta->>'chapter_id'))
  $sql$;

  -- Optional: helpful index for status
  execute $sql$
    create index if not exists ai_docs_meta_status_idx
      on public.ai_docs ((meta->>'status'))
  $sql$;
end $$;

-- 20260218190000_ai_docs_versioning.sql
-- AI DOCS Enterprise: versioning + active flag + content hash + unique active per section
-- 2030 hardening: do not fail if table does not exist in this migration chain.

begin;

do $$
begin
  if to_regclass('public.ai_docs') is null then
    raise notice 'Skipping: public.ai_docs does not exist (yet).';
    return;
  end if;

  -- 1) colonne nuove (idempotente)
  execute $sql$
    alter table public.ai_docs
      add column if not exists version integer not null default 1,
      add column if not exists is_active boolean not null default true,
      add column if not exists content_hash text
  $sql$;

  -- 2) Backfill hash per righe esistenti (best-effort)
  -- (qui volutamente NON calcoliamo hash in SQL)

  -- 3) Indici utili
  execute $sql$
    create index if not exists ai_docs_restaurant_section_idx
      on public.ai_docs (restaurant_id, section)
  $sql$;

  execute $sql$
    create index if not exists ai_docs_active_idx
      on public.ai_docs (restaurant_id, is_active)
  $sql$;

  execute $sql$
    create index if not exists ai_docs_section_active_idx
      on public.ai_docs (section, is_active)
  $sql$;

  -- 4) Vincoli logici: una sola versione attiva per (restaurant_id, section)
  -- Tenant (restaurant_id non null)
  execute $sql$
    create unique index if not exists ai_docs_one_active_per_tenant_section
      on public.ai_docs (restaurant_id, section)
      where (is_active = true and restaurant_id is not null)
  $sql$;

  -- Global (restaurant_id null): una sola attiva per section
  execute $sql$
    create unique index if not exists ai_docs_one_active_per_global_section
      on public.ai_docs (section)
      where (is_active = true and restaurant_id is null)
  $sql$;

end $$;

commit;
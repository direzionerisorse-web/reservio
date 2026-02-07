-- ops_memory_items_defaults (idempotente)
begin;

-- 1) DEFAULTS per campi NOT NULL che ti hanno rotto
alter table public.ops_memory_items
  alter column category set default 'note';

alter table public.ops_memory_items
  alter column title set default 'Untitled';

-- source_job_id: sentinella (no FK, quindi safe)
alter table public.ops_memory_items
  alter column source_job_id set default '00000000-0000-0000-0000-000000000000'::uuid;

-- 2) BACKFILL per righe già presenti (se mai ce ne fossero)
update public.ops_memory_items
set category = 'note'
where category is null;

update public.ops_memory_items
set title = 'Untitled'
where title is null or btrim(title) = '';

update public.ops_memory_items
set source_job_id = '00000000-0000-0000-0000-000000000000'::uuid
where source_job_id is null;

commit;

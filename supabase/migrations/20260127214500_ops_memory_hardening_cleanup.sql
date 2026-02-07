begin;

-- =========================================================
-- Cleanup: ops_memory_items_hardening()
-- Ora che ops_memory_items.details è TEXT, semplifichiamo:
-- - niente ::text
-- - niente trim(both '"' ...)
-- =========================================================

create or replace function public.ops_memory_items_hardening()
returns trigger
language plpgsql
as $ops_memory_items_hardening$
begin
  -- category
  if new.category is null or btrim(new.category) = '' then
    new.category := coalesce(nullif(btrim(new.kind), ''), 'note');
  end if;

  -- title (summary -> details -> placeholder)
  if new.title is null or btrim(new.title) = '' then
    new.title := coalesce(
      nullif(btrim(new.summary), ''),
      nullif(btrim(new.details), ''),
      'Untitled'
    );
  end if;

  return new;
end;
$ops_memory_items_hardening$;

commit;

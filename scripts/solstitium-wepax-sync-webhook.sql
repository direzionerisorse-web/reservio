-- Solstitium -> WEPAX sync webhook
-- Da eseguire sul database Supabase di SOLSTITIUM, non su WEPAX.
--
-- Sostituire:
--   __WEPAX_SYNC_URL__    con https://<dominio-wepax>/api/integrations/solstitium/sync
--   __WEPAX_SYNC_SECRET__ con lo stesso valore configurato in WEPAX SOLSTITIUM_SYNC_SECRET
--
-- Il secret resta nel database Solstitium / dashboard Supabase, non nel frontend.

create extension if not exists pg_net with schema extensions;

create or replace function public.solstitium_notify_wepax_sync()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  payload jsonb;
  source_table text := tg_table_name;
  source_type text := tg_op;
begin
  if source_table not in ('prenotazioni', 'eventos') then
    return coalesce(new, old);
  end if;

  payload := jsonb_build_object(
    'type', source_type,
    'table', source_table,
    'record', case when tg_op = 'DELETE' then null else to_jsonb(new) end,
    'old_record', case when tg_op = 'INSERT' then null else to_jsonb(old) end
  );

  perform extensions.net.http_post(
    url := '__WEPAX_SYNC_URL__',
    headers := jsonb_build_object(
      'content-type', 'application/json',
      'x-solstitium-sync-secret', '__WEPAX_SYNC_SECRET__'
    ),
    body := payload,
    timeout_milliseconds := 5000
  );

  return coalesce(new, old);
end;
$$;

do $$
begin
  if not exists (
    select 1
    from pg_trigger
    where tgname = 'solstitium_wepax_sync_prenotazioni'
      and tgrelid = 'public.prenotazioni'::regclass
  ) then
    create trigger solstitium_wepax_sync_prenotazioni
    after insert or update or delete on public.prenotazioni
    for each row execute function public.solstitium_notify_wepax_sync();
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1
    from pg_trigger
    where tgname = 'solstitium_wepax_sync_eventos'
      and tgrelid = 'public.eventos'::regclass
  ) then
    create trigger solstitium_wepax_sync_eventos
    after insert or update or delete on public.eventos
    for each row execute function public.solstitium_notify_wepax_sync();
  end if;
end;
$$;


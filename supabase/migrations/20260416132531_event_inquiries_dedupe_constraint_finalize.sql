-- 1) riempi eventuali dedupe_key mancanti
update public.event_inquiries
set dedupe_key = 'legacy:' || id::text
where dedupe_key is null;

-- 2) dedupe_key obbligatoria
alter table public.event_inquiries
alter column dedupe_key set not null;

-- 3) pulizia vecchi indici unici parziali duplicati
drop index if exists public.event_inquiries_restaurant_dedupe_key_uidx;
drop index if exists public.event_inquiries_dedupe_unique;

-- 4) unico indice compatibile con ON CONFLICT (restaurant_id, dedupe_key)
create unique index if not exists event_inquiries_restaurant_dedupe_key_key
on public.event_inquiries (restaurant_id, dedupe_key);
-- 20260201120000_ops_director_cards_b1.sql
-- B1: Decision Cards intelligenti (status, score dinamico, dedup semantico + cooldown, actions/context)
-- SaaS-ready: tutto per restaurant_id

begin;

-- 1) Enum per status/severity (idempotente)
do $$
begin
  if not exists (select 1 from pg_type where typname = 'ops_card_status') then
    create type public.ops_card_status as enum ('open', 'acknowledged', 'done', 'dismissed');
  end if;

  if not exists (select 1 from pg_type where typname = 'ops_card_severity') then
    create type public.ops_card_severity as enum ('info', 'warn', 'critical');
  end if;
end $$;

-- 2) Estendi ops_director_cards
alter table public.ops_director_cards
  add column if not exists status public.ops_card_status not null default 'open',
  add column if not exists severity public.ops_card_severity not null default 'info',
  add column if not exists category text not null default 'service',
  add column if not exists priority_score integer not null default 0,
  add column if not exists dedup_key text,
  add column if not exists fingerprint text,
  add column if not exists cooldown_until timestamptz,
  add column if not exists expires_at timestamptz,
  add column if not exists title text,
  add column if not exists summary text,
  add column if not exists actions jsonb not null default '[]'::jsonb,
  add column if not exists context jsonb not null default '{}'::jsonb,
  add column if not exists source_refs jsonb not null default '{}'::jsonb,
  add column if not exists last_snapshot_at timestamptz;

-- 3) Indici per performance
create index if not exists ops_director_cards_restaurant_status_idx
  on public.ops_director_cards (restaurant_id, status);

create index if not exists ops_director_cards_restaurant_score_idx
  on public.ops_director_cards (restaurant_id, priority_score desc);

create index if not exists ops_director_cards_restaurant_fingerprint_idx
  on public.ops_director_cards (restaurant_id, fingerprint);

create index if not exists ops_director_cards_restaurant_dedup_key_idx
  on public.ops_director_cards (restaurant_id, dedup_key);

-- 4) Vincoli soft (evitiamo rotture se hai già dati)
-- fingerprint non obbligatorio, ma consigliato: lo useremo dall’algoritmo.
-- status già default open.

-- 5) Ops director state: aggiunte minime per B1 (anti-spam + apprendimento base)
alter table public.ops_director_state
  add column if not exists key text,
  add column if not exists last_seen_at timestamptz,
  add column if not exists last_notified_at timestamptz,
  add column if not exists snoozed_until timestamptz,
  add column if not exists times_raised_24h integer not null default 0,
  add column if not exists last_card_id uuid,
  add column if not exists last_priority_score integer not null default 0,
  add column if not exists ack_notes text,
  add column if not exists resolution_notes text;

create index if not exists ops_director_state_restaurant_key_idx
  on public.ops_director_state (restaurant_id, key);

commit;

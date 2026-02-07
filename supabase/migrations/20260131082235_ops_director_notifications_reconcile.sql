begin;

-- 1) Create table if missing (full schema)
create table if not exists public.ops_director_notifications (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,

  channel text not null default 'telegram',     -- telegram | whatsapp (future)
  status text not null default 'attempted',     -- attempted | sent | error | skipped

  message text null,                            -- testo inviato (o da inviare)
  error text null,                              -- errore in caso di failure
  provider_response jsonb null,                 -- risposta raw provider (telegram json)

  card_ids uuid[] null,                         -- cards incluse
  cards_count int null,

  dedup_key text null,                          -- per future dedup/spam protection
  sent_at timestamptz null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2) Reconcile columns if table existed with older schema
alter table public.ops_director_notifications
  add column if not exists channel text,
  add column if not exists status text,
  add column if not exists message text,
  add column if not exists error text,
  add column if not exists provider_response jsonb,
  add column if not exists card_ids uuid[],
  add column if not exists cards_count int,
  add column if not exists dedup_key text,
  add column if not exists sent_at timestamptz,
  add column if not exists created_at timestamptz,
  add column if not exists updated_at timestamptz;

-- Ensure defaults on existing columns (safe no-op if already present)
alter table public.ops_director_notifications
  alter column channel set default 'telegram',
  alter column status set default 'attempted',
  alter column created_at set default now(),
  alter column updated_at set default now();

-- Backfill nulls just in case old rows exist
update public.ops_director_notifications
set
  channel = coalesce(channel, 'telegram'),
  status = coalesce(status, 'attempted'),
  created_at = coalesce(created_at, now()),
  updated_at = coalesce(updated_at, now());

-- 3) Index
create index if not exists ops_director_notifications_restaurant_created_idx
  on public.ops_director_notifications (restaurant_id, created_at desc);

-- 4) RLS
alter table public.ops_director_notifications enable row level security;

-- 5) Policies (idempotent)
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname='public'
      and tablename='ops_director_notifications'
      and policyname='ops_director_notifications_read'
  ) then
    create policy ops_director_notifications_read
    on public.ops_director_notifications
    for select
    using (public.is_restaurant_member(restaurant_id));
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname='public'
      and tablename='ops_director_notifications'
      and policyname='ops_director_notifications_write'
  ) then
    create policy ops_director_notifications_write
    on public.ops_director_notifications
    for insert
    with check (auth.role() = 'service_role');
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname='public'
      and tablename='ops_director_notifications'
      and policyname='ops_director_notifications_update'
  ) then
    create policy ops_director_notifications_update
    on public.ops_director_notifications
    for update
    using (auth.role() = 'service_role')
    with check (auth.role() = 'service_role');
  end if;
end $$;

commit;

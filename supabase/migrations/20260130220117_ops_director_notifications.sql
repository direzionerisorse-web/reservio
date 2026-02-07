begin;

-- 1) Table
create table if not exists public.ops_director_notifications (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,

  channel text not null default 'telegram',              -- telegram | whatsapp (future)
  status text not null default 'attempted',              -- attempted | sent | error | skipped

  message text null,                                    -- testo inviato (o da inviare)
  error text null,                                      -- errore (se fallito)
  provider_response jsonb null,                          -- risposta raw del provider

  card_ids uuid[] null,                                 -- cards incluse (se vuoi)
  cards_count int null,

  dedup_key text null,                                  -- per evitare spam (future)
  sent_at timestamptz null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ops_director_notifications_restaurant_id_created_at_idx
  on public.ops_director_notifications (restaurant_id, created_at desc);

-- 2) RLS
alter table public.ops_director_notifications enable row level security;

-- Lettura: membri possono leggere le notifiche del loro ristorante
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
end $$;

-- Scrittura: solo service_role (Edge Functions) in modo semplice e SaaS-ready
do $$
begin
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
end $$;

do $$
begin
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

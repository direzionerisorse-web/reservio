begin;

create extension if not exists "pgcrypto";

-- ============================================================
-- 0) updated_at helper (se già esiste, resta uguale)
-- ============================================================
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================
-- 1) Membership detector (non dipende dal nome tabella)
--    Prova più tabelle tipiche; se nessuna esiste => false (fail-closed)
-- ============================================================
create or replace function public.is_restaurant_member(rid uuid, uid uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  t regclass;
  ok boolean;
begin
  if rid is null or uid is null then
    return false;
  end if;

  -- 1) restaurant_members(restaurant_id, user_id)
  t := to_regclass('public.restaurant_members');
  if t is not null then
    execute format(
      'select exists(select 1 from %s where restaurant_id = $1 and user_id = $2)',
      t
    ) into ok using rid, uid;
    return coalesce(ok, false);
  end if;

  -- 2) restaurant_users(restaurant_id, user_id)
  t := to_regclass('public.restaurant_users');
  if t is not null then
    execute format(
      'select exists(select 1 from %s where restaurant_id = $1 and user_id = $2)',
      t
    ) into ok using rid, uid;
    return coalesce(ok, false);
  end if;

  -- 3) restaurant_staff(restaurant_id, user_id)
  t := to_regclass('public.restaurant_staff');
  if t is not null then
    execute format(
      'select exists(select 1 from %s where restaurant_id = $1 and user_id = $2)',
      t
    ) into ok using rid, uid;
    return coalesce(ok, false);
  end if;

  -- 4) restaurant_memberships(restaurant_id, user_id)
  t := to_regclass('public.restaurant_memberships');
  if t is not null then
    execute format(
      'select exists(select 1 from %s where restaurant_id = $1 and user_id = $2)',
      t
    ) into ok using rid, uid;
    return coalesce(ok, false);
  end if;

  return false;
end;
$$;

-- ============================================================
-- 2) EVENTS
-- ============================================================
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,

  title text not null,
  description text null,

  date date not null,
  time time without time zone null,

  -- opzionale: collegamento a event_types (se vuoi)
  event_type_code text null,

  max_guests integer null check (max_guests is null or max_guests >= 0),

  is_active boolean not null default true,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists events_restaurant_date_idx
  on public.events (restaurant_id, date);

create index if not exists events_active_date_idx
  on public.events (is_active, date);

drop trigger if exists trg_events_updated_at on public.events;
create trigger trg_events_updated_at
before update on public.events
for each row execute function public.set_updated_at();

-- ============================================================
-- 3) EVENT_BOOKINGS (solo utenti loggati)
--    adulti+bambini, total generato
-- ============================================================
create table if not exists public.event_bookings (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,

  user_id uuid not null references auth.users(id) on delete cascade,

  adults integer not null default 1 check (adults >= 0),
  children integer not null default 0 check (children >= 0),

  guests_total integer generated always as ((adults + children)) stored,

  status text not null default 'booked' check (status in ('booked','cancelled')),

  note text null,

  booked_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists event_bookings_event_idx
  on public.event_bookings (event_id);

create index if not exists event_bookings_restaurant_user_idx
  on public.event_bookings (restaurant_id, user_id);

-- Evita doppia booking attiva sullo stesso evento per lo stesso user
create unique index if not exists event_bookings_unique_user_event
  on public.event_bookings (event_id, user_id)
  where status = 'booked';

drop trigger if exists trg_event_bookings_updated_at on public.event_bookings;
create trigger trg_event_bookings_updated_at
before update on public.event_bookings
for each row execute function public.set_updated_at();

-- ============================================================
-- 4) EVENT_INQUIRIES (preventivo / richiesta info, anche anon)
--    utile per pagina pubblica /r/[slug] senza auth
-- ============================================================
create table if not exists public.event_inquiries (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,

  -- opzionale: collegata a un evento specifico
  event_id uuid null references public.events(id) on delete set null,

  full_name text null,
  phone text null,
  email text null,

  adults integer not null default 1 check (adults >= 0),
  children integer not null default 0 check (children >= 0),
  guests_total integer generated always as ((adults + children)) stored,

  preferred_date date null,
  preferred_time time without time zone null,

  message text null,

  status text not null default 'new'
    check (status in ('new','in_review','quoted','closed')),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists event_inquiries_restaurant_created_idx
  on public.event_inquiries (restaurant_id, created_at desc);

create index if not exists event_inquiries_event_idx
  on public.event_inquiries (event_id);

drop trigger if exists trg_event_inquiries_updated_at on public.event_inquiries;
create trigger trg_event_inquiries_updated_at
before update on public.event_inquiries
for each row execute function public.set_updated_at();

-- ============================================================
-- 5) RLS
-- ============================================================
alter table public.events enable row level security;
alter table public.event_bookings enable row level security;
alter table public.event_inquiries enable row level security;

-- ---- EVENTS: pubblico (solo attivi)
drop policy if exists "events_public_select_active" on public.events;
create policy "events_public_select_active"
on public.events
for select
to anon, authenticated
using (is_active = true);

-- ---- EVENTS: staff può gestire (member)
drop policy if exists "events_member_all" on public.events;
create policy "events_member_all"
on public.events
for all
to authenticated
using (public.is_restaurant_member(events.restaurant_id, auth.uid()))
with check (public.is_restaurant_member(events.restaurant_id, auth.uid()));

-- ---- EVENT_BOOKINGS: user vede le sue
drop policy if exists "event_bookings_user_select_own" on public.event_bookings;
create policy "event_bookings_user_select_own"
on public.event_bookings
for select
to authenticated
using (user_id = auth.uid());

-- ---- EVENT_BOOKINGS: user inserisce per sé, evento attivo e coerente col tenant
drop policy if exists "event_bookings_user_insert" on public.event_bookings;
create policy "event_bookings_user_insert"
on public.event_bookings
for insert
to authenticated
with check (
  user_id = auth.uid()
  and guests_total > 0
  and exists (
    select 1
    from public.events e
    where e.id = event_bookings.event_id
      and e.restaurant_id = event_bookings.restaurant_id
      and e.is_active = true
  )
);

-- ---- EVENT_BOOKINGS: user può aggiornare/cancellare solo le sue
drop policy if exists "event_bookings_user_update_own" on public.event_bookings;
create policy "event_bookings_user_update_own"
on public.event_bookings
for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

-- ---- EVENT_BOOKINGS: staff può vedere tutto del ristorante
drop policy if exists "event_bookings_member_select_restaurant" on public.event_bookings;
create policy "event_bookings_member_select_restaurant"
on public.event_bookings
for select
to authenticated
using (public.is_restaurant_member(event_bookings.restaurant_id, auth.uid()));

-- ---- EVENT_BOOKINGS: staff può gestire tutto (opzionale, utile admin)
drop policy if exists "event_bookings_member_all" on public.event_bookings;
create policy "event_bookings_member_all"
on public.event_bookings
for all
to authenticated
using (public.is_restaurant_member(event_bookings.restaurant_id, auth.uid()))
with check (public.is_restaurant_member(event_bookings.restaurant_id, auth.uid()));

-- ---- EVENT_INQUIRIES: anon può inserire richiesta preventivo (public slug)
drop policy if exists "event_inquiries_public_insert" on public.event_inquiries;
create policy "event_inquiries_public_insert"
on public.event_inquiries
for insert
to anon, authenticated
with check (
  guests_total > 0
  and restaurant_id is not null
);

-- ---- EVENT_INQUIRIES: staff vede e gestisce (member)
drop policy if exists "event_inquiries_member_all" on public.event_inquiries;
create policy "event_inquiries_member_all"
on public.event_inquiries
for all
to authenticated
using (public.is_restaurant_member(event_inquiries.restaurant_id, auth.uid()))
with check (public.is_restaurant_member(event_inquiries.restaurant_id, auth.uid()));

commit;
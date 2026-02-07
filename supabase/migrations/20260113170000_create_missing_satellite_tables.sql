-- 20260113170000_create_missing_satellite_tables.sql
create extension if not exists pgcrypto;

-- =========================================================
-- PROFILES (non tenant, legato ad auth.users)
-- =========================================================
create table if not exists public.profiles (
  id uuid primary key,
  email text null,
  full_name text null,
  avatar_url text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='profiles' and policyname='profiles_select_own') then
    execute 'create policy profiles_select_own on public.profiles for select to authenticated using (id = auth.uid())';
  end if;

  if not exists (select 1 from pg_policies where schemaname='public' and tablename='profiles' and policyname='profiles_upsert_own') then
    execute 'create policy profiles_upsert_own on public.profiles for insert to authenticated with check (id = auth.uid())';
  end if;

  if not exists (select 1 from pg_policies where schemaname='public' and tablename='profiles' and policyname='profiles_update_own') then
    execute 'create policy profiles_update_own on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid())';
  end if;
end $$;

-- =========================================================
-- RESTAURANT SETTINGS
-- =========================================================
create table if not exists public.restaurant_settings (
  restaurant_id uuid primary key references public.restaurants(id) on delete cascade,
  timezone text null,
  currency text null,
  max_pax int null,
  prefs jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.restaurant_settings enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='restaurant_settings' and policyname='rs_select_member') then
    execute 'create policy rs_select_member on public.restaurant_settings for select to authenticated using (public.is_restaurant_member(restaurant_id))';
  end if;

  if not exists (select 1 from pg_policies where schemaname='public' and tablename='restaurant_settings' and policyname='rs_write_member') then
    execute 'create policy rs_write_member on public.restaurant_settings for all to authenticated using (public.is_restaurant_member(restaurant_id)) with check (public.is_restaurant_member(restaurant_id))';
  end if;
end $$;

-- =========================================================
-- RESTAURANT CLOSURES (chiusure/ferie)
-- =========================================================
create table if not exists public.restaurant_closures (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  closure_date date not null,
  reason text null,
  created_at timestamptz not null default now()
);

create index if not exists restaurant_closures_restaurant_id_idx
  on public.restaurant_closures (restaurant_id, closure_date);

alter table public.restaurant_closures enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='restaurant_closures' and policyname='rc_select_member') then
    execute 'create policy rc_select_member on public.restaurant_closures for select to authenticated using (public.is_restaurant_member(restaurant_id))';
  end if;

  if not exists (select 1 from pg_policies where schemaname='public' and tablename='restaurant_closures' and policyname='rc_write_member') then
    execute 'create policy rc_write_member on public.restaurant_closures for all to authenticated using (public.is_restaurant_member(restaurant_id)) with check (public.is_restaurant_member(restaurant_id))';
  end if;
end $$;

-- =========================================================
-- RESTAURANT MEMBER INVITES
-- =========================================================
create table if not exists public.restaurant_member_invites (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  email text not null,
  role text not null default 'staff',
  token text not null,
  created_by uuid null,
  accepted_at timestamptz null,
  created_at timestamptz not null default now()
);

create unique index if not exists restaurant_member_invites_token_idx
  on public.restaurant_member_invites (token);

create index if not exists restaurant_member_invites_restaurant_id_idx
  on public.restaurant_member_invites (restaurant_id, created_at desc);

alter table public.restaurant_member_invites enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='restaurant_member_invites' and policyname='rmi_select_member') then
    execute 'create policy rmi_select_member on public.restaurant_member_invites for select to authenticated using (public.is_restaurant_member(restaurant_id))';
  end if;

  if not exists (select 1 from pg_policies where schemaname='public' and tablename='restaurant_member_invites' and policyname='rmi_write_member') then
    execute 'create policy rmi_write_member on public.restaurant_member_invites for all to authenticated using (public.is_restaurant_member(restaurant_id)) with check (public.is_restaurant_member(restaurant_id))';
  end if;
end $$;

-- =========================================================
-- TABLE LAYOUTS (piantina)
-- =========================================================
create table if not exists public.table_layouts (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  area_id uuid null references public.restaurant_areas(id) on delete set null,
  name text not null default 'default',
  layout jsonb not null default '{}'::jsonb,
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists table_layouts_restaurant_id_idx
  on public.table_layouts (restaurant_id, area_id);

alter table public.table_layouts enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='table_layouts' and policyname='tl_select_member') then
    execute 'create policy tl_select_member on public.table_layouts for select to authenticated using (public.is_restaurant_member(restaurant_id))';
  end if;

  if not exists (select 1 from pg_policies where schemaname='public' and tablename='table_layouts' and policyname='tl_write_member') then
    execute 'create policy tl_write_member on public.table_layouts for all to authenticated using (public.is_restaurant_member(restaurant_id)) with check (public.is_restaurant_member(restaurant_id))';
  end if;
end $$;

-- =========================================================
-- TIME SLOTS (slot orari)
-- =========================================================
create table if not exists public.time_slots (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  day_of_week int null,               -- 1..7 (oppure null = globale)
  start_time text not null,           -- "18:30"
  end_time text not null,             -- "22:00"
  slot_step_minutes int not null default 15,
  capacity int null,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists time_slots_restaurant_id_idx
  on public.time_slots (restaurant_id, day_of_week);

alter table public.time_slots enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='time_slots' and policyname='ts_select_member') then
    execute 'create policy ts_select_member on public.time_slots for select to authenticated using (public.is_restaurant_member(restaurant_id))';
  end if;

  if not exists (select 1 from pg_policies where schemaname='public' and tablename='time_slots' and policyname='ts_write_member') then
    execute 'create policy ts_write_member on public.time_slots for all to authenticated using (public.is_restaurant_member(restaurant_id)) with check (public.is_restaurant_member(restaurant_id))';
  end if;
end $$;

-- =========================================================
-- ADMIN NOTIFICATIONS (alert/avvisi UI)
-- =========================================================
create table if not exists public.admin_notifications (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  level text not null default 'info' check (level in ('info','warn','danger','critical')),
  title text not null,
  message text not null,
  meta jsonb not null default '{}'::jsonb,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists admin_notifications_restaurant_id_idx
  on public.admin_notifications (restaurant_id, created_at desc);

alter table public.admin_notifications enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='admin_notifications' and policyname='an_select_member') then
    execute 'create policy an_select_member on public.admin_notifications for select to authenticated using (public.is_restaurant_member(restaurant_id))';
  end if;

  if not exists (select 1 from pg_policies where schemaname='public' and tablename='admin_notifications' and policyname='an_write_member') then
    execute 'create policy an_write_member on public.admin_notifications for all to authenticated using (public.is_restaurant_member(restaurant_id)) with check (public.is_restaurant_member(restaurant_id))';
  end if;
end $$;

-- =========================================================
-- WHATSAPP MESSAGES LOG
-- =========================================================
create table if not exists public.messages_whatsapp (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  phone text not null,
  message text not null,
  status text not null default 'queued' check (status in ('queued','sent','failed','skipped')),
  provider_id text null,
  error text null,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists messages_whatsapp_restaurant_id_idx
  on public.messages_whatsapp (restaurant_id, created_at desc);

alter table public.messages_whatsapp enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='messages_whatsapp' and policyname='mw_select_member') then
    execute 'create policy mw_select_member on public.messages_whatsapp for select to authenticated using (public.is_restaurant_member(restaurant_id))';
  end if;

  if not exists (select 1 from pg_policies where schemaname='public' and tablename='messages_whatsapp' and policyname='mw_write_member') then
    execute 'create policy mw_write_member on public.messages_whatsapp for all to authenticated using (public.is_restaurant_member(restaurant_id)) with check (public.is_restaurant_member(restaurant_id))';
  end if;
end $$;

-- =========================================================
-- TELEGRAM CONFIG + LOGS (minimo)
-- =========================================================
create table if not exists public.telegram_bots (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  bot_token text null,
  chat_id text null,
  is_active boolean not null default true,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists telegram_bots_restaurant_id_idx
  on public.telegram_bots (restaurant_id);

alter table public.telegram_bots enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='telegram_bots' and policyname='tb_select_member') then
    execute 'create policy tb_select_member on public.telegram_bots for select to authenticated using (public.is_restaurant_member(restaurant_id))';
  end if;

  if not exists (select 1 from pg_policies where schemaname='public' and tablename='telegram_bots' and policyname='tb_write_member') then
    execute 'create policy tb_write_member on public.telegram_bots for all to authenticated using (public.is_restaurant_member(restaurant_id)) with check (public.is_restaurant_member(restaurant_id))';
  end if;
end $$;

create table if not exists public.telegram_webhook_logs (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid null references public.restaurants(id) on delete set null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists telegram_webhook_logs_restaurant_id_idx
  on public.telegram_webhook_logs (restaurant_id, created_at desc);

alter table public.telegram_webhook_logs enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='telegram_webhook_logs' and policyname='twl_select_member') then
    execute 'create policy twl_select_member on public.telegram_webhook_logs for select to authenticated using (restaurant_id is null or public.is_restaurant_member(restaurant_id))';
  end if;
end $$;

-- =========================================================
-- INTERACTION LOGS (AI retrain/audit)
-- =========================================================
create table if not exists public.interaction_logs (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid null references public.restaurants(id) on delete set null,
  user_id uuid null,
  user_message text not null,
  ai_response text null,
  context jsonb not null default '{}'::jsonb,
  user_feedback text null,
  created_at timestamptz not null default now()
);

create index if not exists interaction_logs_restaurant_id_idx
  on public.interaction_logs (restaurant_id, created_at desc);

alter table public.interaction_logs enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='interaction_logs' and policyname='il_select_member') then
    execute 'create policy il_select_member on public.interaction_logs for select to authenticated using (restaurant_id is null or public.is_restaurant_member(restaurant_id))';
  end if;

  if not exists (select 1 from pg_policies where schemaname='public' and tablename='interaction_logs' and policyname='il_write_member') then
    execute 'create policy il_write_member on public.interaction_logs for insert to authenticated with check (restaurant_id is null or public.is_restaurant_member(restaurant_id))';
  end if;
end $$;

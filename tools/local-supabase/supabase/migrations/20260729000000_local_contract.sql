-- Local-only contract for deterministic browser and tenant-isolation checks.
-- This migration is intentionally separate from the linked canonical project.

create extension if not exists pgcrypto with schema extensions;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  default_language text not null default 'it',
  timezone text not null default 'Europe/Rome',
  public_enabled boolean not null default true,
  capacity_per_slot integer not null default 40 check (capacity_per_slot > 0),
  telegram_user_id text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.restaurant_members (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  auth_user_id uuid not null references auth.users(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'manager', 'staff')),
  created_at timestamptz not null default timezone('utc', now()),
  unique (restaurant_id, auth_user_id),
  unique (restaurant_id, user_id),
  check (auth_user_id = user_id)
);

create index restaurant_members_auth_user_idx
  on public.restaurant_members(auth_user_id, restaurant_id);
create index restaurant_members_user_idx
  on public.restaurant_members(user_id, restaurant_id);

create table public.user_settings (
  auth_user_id uuid primary key references auth.users(id) on delete cascade,
  active_restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.restaurant_areas (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null,
  max_tables integer not null default 10 check (max_tables >= 0),
  max_capacity integer not null default 40 check (max_capacity >= 0),
  public_visible boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create unique index restaurant_areas_tenant_name_uidx
  on public.restaurant_areas(restaurant_id, lower(name));

create table public.restaurant_settings (
  restaurant_id uuid primary key references public.restaurants(id) on delete cascade,
  global_capacity integer not null default 120 check (global_capacity > 0),
  lunch_start_time time not null default '11:00',
  lunch_end_time time not null default '15:00',
  evening_start_time time not null default '19:00',
  evening_end_time time not null default '23:00',
  enable_time_slots boolean not null default true,
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.time_slots (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  day_of_week integer not null check (day_of_week between 0 and 6),
  start_time time not null,
  end_time time not null,
  max_capacity integer not null default 40 check (max_capacity > 0),
  created_at timestamptz not null default timezone('utc', now()),
  check (end_time > start_time)
);

create index time_slots_tenant_day_idx
  on public.time_slots(restaurant_id, day_of_week, start_time);

create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null,
  phone text not null,
  email text,
  date date not null,
  time time not null,
  pax integer not null check (pax > 0),
  status text not null default 'confirmed',
  area text,
  area_id uuid references public.restaurant_areas(id) on delete set null,
  table_number integer,
  customer_id uuid,
  booking_mode text not null default 'manual',
  reservation_kind text not null default 'standard',
  event_type_code text,
  service_period text,
  adults integer,
  children integer,
  guests_adults integer,
  guests_children integer,
  check_in_at timestamptz,
  check_out_at timestamptz,
  checked_in_at timestamptz,
  checked_in_by_telegram_user_id text,
  special_requests text,
  notes text,
  source text default 'admin',
  meta jsonb not null default '{}'::jsonb,
  overbooking_status text,
  qr_url text,
  qr_image_url text,
  notification_method text,
  notification_sent_at timestamptz,
  notification_error text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index reservations_tenant_date_idx
  on public.reservations(restaurant_id, date, time);

create table public.waiting_list (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  area_id uuid references public.restaurant_areas(id) on delete set null,
  name text not null,
  phone text,
  pax integer not null check (pax > 0),
  reservation_date date not null,
  reservation_time text,
  status text not null default 'pending'
    check (status in ('pending','confirmed','seated','cancelled','no_show')),
  notes text,
  created_by uuid,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index waiting_list_tenant_date_idx
  on public.waiting_list(restaurant_id, reservation_date);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  phone text,
  email text,
  name text,
  surname text,
  first_name text,
  last_name text,
  full_name text,
  status text not null default 'active',
  privacy_consent boolean not null default false,
  privacy_consent_at timestamptz,
  marketing_consent boolean not null default false,
  loyalty_points integer not null default 0,
  registered_at timestamptz not null default timezone('utc', now()),
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index customers_tenant_phone_idx on public.customers(restaurant_id, phone);
create index customers_tenant_email_idx on public.customers(restaurant_id, lower(email));

create table public.events (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  title text not null,
  date date,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.event_inquiries (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  event_id uuid references public.events(id) on delete set null,
  actor_user_id uuid,
  full_name text,
  phone text,
  email text,
  adults integer not null default 0 check (adults >= 0),
  children integer not null default 0 check (children >= 0),
  guests_total integer generated always as (adults + children) stored,
  preferred_date date,
  preferred_time time,
  message text,
  status text not null default 'new',
  source text default 'public',
  honeypot text,
  ip_hash text,
  ua_hash text,
  dedupe_key text not null,
  request_id text,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (restaurant_id, dedupe_key)
);

create index event_inquiries_sidebar_idx
  on public.event_inquiries(restaurant_id, status, created_at desc);

create table public.analytics_daily_summary (
  id bigint generated by default as identity primary key,
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  date date not null,
  total_reservations integer default 0,
  total_guests integer default 0,
  total_adults integer default 0,
  total_children integer default 0,
  areas jsonb default '{}'::jsonb,
  peak_hour text,
  peak_guests integer default 0,
  avg_duration_minutes numeric,
  rotation_index numeric,
  area_bimbi integer default 0,
  area_bouvette integer default 0,
  area_chiosco integer default 0,
  area_fronte_bar integer default 0,
  area_piazzetta integer default 0,
  area_ristorante integer default 0,
  created_at timestamptz not null default timezone('utc', now()),
  unique (restaurant_id, date)
);

create table public.table_occupancy (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  area_id uuid references public.restaurant_areas(id) on delete set null,
  table_number integer,
  status text not null default 'available',
  current_reservation_id uuid references public.reservations(id) on delete set null,
  guests integer not null default 0,
  occupied_since timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.pos_table_state (
  table_id uuid primary key references public.table_occupancy(id) on delete cascade,
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  has_order boolean not null default false,
  paid boolean not null default false,
  amount numeric,
  courses jsonb,
  courses_updated_at timestamptz,
  last_order_at timestamptz,
  paid_at timestamptz,
  ticket_id text,
  source text,
  note text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.service_queue (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  table_id uuid references public.table_occupancy(id) on delete cascade,
  status text not null default 'open',
  priority text not null default 'normal',
  kind text not null default 'service',
  note text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create or replace function public.is_restaurant_member(
  p_restaurant_id uuid,
  p_user_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = p_restaurant_id
      and (rm.auth_user_id = p_user_id or rm.user_id = p_user_id)
  );
$$;

create or replace function public.is_restaurant_member(p_restaurant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_restaurant_member(p_restaurant_id, auth.uid());
$$;

create or replace function public.has_restaurant_role(
  p_restaurant_id uuid,
  p_roles text[]
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = p_restaurant_id
      and (rm.auth_user_id = auth.uid() or rm.user_id = auth.uid())
      and rm.role = any(p_roles)
  );
$$;

create or replace function public.is_restaurant_admin(
  p_restaurant_id uuid,
  p_user_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = p_restaurant_id
      and (rm.auth_user_id = p_user_id or rm.user_id = p_user_id)
      and rm.role in ('owner', 'admin')
  );
$$;

create or replace function public.set_active_restaurant(p_restaurant_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.is_restaurant_member(p_restaurant_id, auth.uid()) then
    raise exception 'restaurant membership required' using errcode = '42501';
  end if;

  insert into public.user_settings(auth_user_id, active_restaurant_id, updated_at)
  values (auth.uid(), p_restaurant_id, timezone('utc', now()))
  on conflict (auth_user_id) do update
  set active_restaurant_id = excluded.active_restaurant_id,
      updated_at = excluded.updated_at;
end;
$$;

revoke all on function public.is_restaurant_member(uuid, uuid) from public;
revoke all on function public.is_restaurant_member(uuid) from public;
revoke all on function public.has_restaurant_role(uuid, text[]) from public;
revoke all on function public.is_restaurant_admin(uuid, uuid) from public;
revoke all on function public.set_active_restaurant(uuid) from public;

grant execute on function public.is_restaurant_member(uuid, uuid) to authenticated, service_role;
grant execute on function public.is_restaurant_member(uuid) to authenticated, service_role;
grant execute on function public.has_restaurant_role(uuid, text[]) to authenticated, service_role;
grant execute on function public.is_restaurant_admin(uuid, uuid) to authenticated, service_role;
grant execute on function public.set_active_restaurant(uuid) to authenticated, service_role;

alter table public.restaurants enable row level security;
alter table public.restaurant_members enable row level security;
alter table public.user_settings enable row level security;
alter table public.restaurant_areas enable row level security;
alter table public.restaurant_settings enable row level security;
alter table public.time_slots enable row level security;
alter table public.reservations enable row level security;
alter table public.waiting_list enable row level security;
alter table public.customers enable row level security;
alter table public.events enable row level security;
alter table public.event_inquiries enable row level security;
alter table public.analytics_daily_summary enable row level security;
alter table public.table_occupancy enable row level security;
alter table public.pos_table_state enable row level security;
alter table public.service_queue enable row level security;

create policy restaurants_member_select on public.restaurants
  for select to authenticated
  using (public.is_restaurant_member(id));

create policy restaurant_members_own_select on public.restaurant_members
  for select to authenticated
  using (auth_user_id = auth.uid() or user_id = auth.uid());

create policy user_settings_own_all on public.user_settings
  for all to authenticated
  using (auth_user_id = auth.uid())
  with check (
    auth_user_id = auth.uid()
    and public.is_restaurant_member(active_restaurant_id)
  );

create policy restaurant_areas_member_select on public.restaurant_areas
  for select to authenticated
  using (public.is_restaurant_member(restaurant_id));
create policy restaurant_areas_admin_write on public.restaurant_areas
  for all to authenticated
  using (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']))
  with check (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']));

create policy restaurant_settings_member_select on public.restaurant_settings
  for select to authenticated
  using (public.is_restaurant_member(restaurant_id));
create policy restaurant_settings_admin_write on public.restaurant_settings
  for all to authenticated
  using (public.has_restaurant_role(restaurant_id, array['owner','admin']))
  with check (public.has_restaurant_role(restaurant_id, array['owner','admin']));

create policy time_slots_member_select on public.time_slots
  for select to authenticated
  using (public.is_restaurant_member(restaurant_id));
create policy time_slots_admin_write on public.time_slots
  for all to authenticated
  using (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']))
  with check (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']));

create policy reservations_member_select on public.reservations
  for select to authenticated
  using (public.is_restaurant_member(restaurant_id));
create policy reservations_operator_insert on public.reservations
  for insert to authenticated
  with check (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']));
create policy reservations_operator_update on public.reservations
  for update to authenticated
  using (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']))
  with check (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']));
create policy reservations_admin_delete on public.reservations
  for delete to authenticated
  using (public.has_restaurant_role(restaurant_id, array['owner','admin']));

create policy waiting_list_member_select on public.waiting_list
  for select to authenticated
  using (public.is_restaurant_member(restaurant_id));
create policy waiting_list_operator_insert on public.waiting_list
  for insert to authenticated
  with check (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']));
create policy waiting_list_operator_update on public.waiting_list
  for update to authenticated
  using (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']))
  with check (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']));
create policy waiting_list_operator_delete on public.waiting_list
  for delete to authenticated
  using (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']));

create policy customers_member_select on public.customers
  for select to authenticated
  using (public.is_restaurant_member(restaurant_id));
create policy customers_operator_insert on public.customers
  for insert to authenticated
  with check (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']));
create policy customers_operator_update on public.customers
  for update to authenticated
  using (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']))
  with check (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']));
create policy customers_operator_delete on public.customers
  for delete to authenticated
  using (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']));

create policy events_member_select on public.events
  for select to authenticated
  using (public.is_restaurant_member(restaurant_id));
create policy events_operator_insert on public.events
  for insert to authenticated
  with check (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']));
create policy events_operator_update on public.events
  for update to authenticated
  using (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']))
  with check (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']));
create policy events_operator_delete on public.events
  for delete to authenticated
  using (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']));
create policy events_public_select on public.events
  for select to anon
  using (
    is_active
    and exists (
      select 1 from public.restaurants r
      where r.id = restaurant_id and r.public_enabled
    )
  );

create policy event_inquiries_member_select on public.event_inquiries
  for select to authenticated
  using (public.is_restaurant_member(restaurant_id));
create policy event_inquiries_operator_insert on public.event_inquiries
  for insert to authenticated
  with check (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']));
create policy event_inquiries_operator_update on public.event_inquiries
  for update to authenticated
  using (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']))
  with check (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']));
create policy event_inquiries_operator_delete on public.event_inquiries
  for delete to authenticated
  using (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']));
create policy analytics_member_select on public.analytics_daily_summary
  for select to authenticated
  using (public.is_restaurant_member(restaurant_id));
create policy analytics_admin_write on public.analytics_daily_summary
  for all to authenticated
  using (public.has_restaurant_role(restaurant_id, array['owner','admin']))
  with check (public.has_restaurant_role(restaurant_id, array['owner','admin']));

create policy table_occupancy_member_select on public.table_occupancy
  for select to authenticated
  using (public.is_restaurant_member(restaurant_id));
create policy table_occupancy_operator_insert on public.table_occupancy
  for insert to authenticated
  with check (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']));
create policy table_occupancy_operator_update on public.table_occupancy
  for update to authenticated
  using (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']))
  with check (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']));
create policy table_occupancy_operator_delete on public.table_occupancy
  for delete to authenticated
  using (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']));

create policy pos_table_state_member_select on public.pos_table_state
  for select to authenticated
  using (public.is_restaurant_member(restaurant_id));
create policy pos_table_state_operator_insert on public.pos_table_state
  for insert to authenticated
  with check (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']));
create policy pos_table_state_operator_update on public.pos_table_state
  for update to authenticated
  using (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']))
  with check (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']));
create policy pos_table_state_operator_delete on public.pos_table_state
  for delete to authenticated
  using (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']));

create policy service_queue_member_select on public.service_queue
  for select to authenticated
  using (public.is_restaurant_member(restaurant_id));
create policy service_queue_operator_insert on public.service_queue
  for insert to authenticated
  with check (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']));
create policy service_queue_operator_update on public.service_queue
  for update to authenticated
  using (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']))
  with check (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']));
create policy service_queue_operator_delete on public.service_queue
  for delete to authenticated
  using (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']));

grant usage on schema public to anon, authenticated, service_role;
grant select on public.restaurants, public.events to anon;

grant select on public.restaurants, public.restaurant_members, public.restaurant_areas,
  public.restaurant_settings, public.time_slots to authenticated;
grant select, insert, update on public.user_settings to authenticated;
grant select, insert, update, delete on public.reservations, public.waiting_list,
  public.customers, public.events, public.event_inquiries, public.restaurant_areas, public.restaurant_settings,
  public.time_slots, public.analytics_daily_summary, public.table_occupancy,
  public.pos_table_state, public.service_queue to authenticated;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant all on all tables in schema public to service_role;

create trigger restaurants_updated_at
before update on public.restaurants
for each row execute function public.set_updated_at();
create trigger restaurant_areas_updated_at
before update on public.restaurant_areas
for each row execute function public.set_updated_at();
create trigger restaurant_settings_updated_at
before update on public.restaurant_settings
for each row execute function public.set_updated_at();
create trigger reservations_updated_at
before update on public.reservations
for each row execute function public.set_updated_at();
create trigger waiting_list_updated_at
before update on public.waiting_list
for each row execute function public.set_updated_at();
create trigger customers_updated_at
before update on public.customers
for each row execute function public.set_updated_at();
create trigger events_updated_at
before update on public.events
for each row execute function public.set_updated_at();
create trigger event_inquiries_updated_at
before update on public.event_inquiries
for each row execute function public.set_updated_at();
create trigger table_occupancy_updated_at
before update on public.table_occupancy
for each row execute function public.set_updated_at();
create trigger pos_table_state_updated_at
before update on public.pos_table_state
for each row execute function public.set_updated_at();
create trigger service_queue_updated_at
before update on public.service_queue
for each row execute function public.set_updated_at();

alter publication supabase_realtime add table public.reservations;
alter publication supabase_realtime add table public.table_occupancy;

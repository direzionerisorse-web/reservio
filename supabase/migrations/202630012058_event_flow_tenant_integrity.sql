begin;

-- Explicit tenant-aware links used by the guided admin event flow.
alter table public.event_inquiries
  add column if not exists customer_id uuid null,
  add column if not exists menu_template_id uuid null;

create unique index if not exists customers_id_restaurant_uidx
  on public.customers (id, restaurant_id);
create unique index if not exists restaurant_event_menus_id_restaurant_uidx
  on public.restaurant_event_menus (id, restaurant_id);
create unique index if not exists event_inquiries_id_restaurant_uidx
  on public.event_inquiries (id, restaurant_id);
create unique index if not exists restaurant_areas_id_restaurant_uidx
  on public.restaurant_areas (id, restaurant_id);
create unique index if not exists events_id_restaurant_uidx
  on public.events (id, restaurant_id);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'event_inquiries_customer_tenant_fkey'
      and conrelid = 'public.event_inquiries'::regclass
  ) then
    alter table public.event_inquiries
      add constraint event_inquiries_customer_tenant_fkey
      foreign key (customer_id, restaurant_id)
      references public.customers (id, restaurant_id)
      on delete restrict
      not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'event_inquiries_menu_template_tenant_fkey'
      and conrelid = 'public.event_inquiries'::regclass
  ) then
    alter table public.event_inquiries
      add constraint event_inquiries_menu_template_tenant_fkey
      foreign key (menu_template_id, restaurant_id)
      references public.restaurant_event_menus (id, restaurant_id)
      on delete restrict
      not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'event_menus_inquiry_tenant_fkey'
      and conrelid = 'public.event_menus'::regclass
  ) then
    alter table public.event_menus
      add constraint event_menus_inquiry_tenant_fkey
      foreign key (inquiry_id, restaurant_id)
      references public.event_inquiries (id, restaurant_id)
      on delete cascade
      not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'event_bookings_event_tenant_fkey'
      and conrelid = 'public.event_bookings'::regclass
  ) then
    alter table public.event_bookings
      add constraint event_bookings_event_tenant_fkey
      foreign key (event_id, restaurant_id)
      references public.events (id, restaurant_id)
      on delete cascade
      not valid;
  end if;
end;
$$;

create table if not exists public.event_inquiry_areas (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  inquiry_id uuid not null,
  area_id uuid not null,
  created_at timestamptz not null default now(),
  constraint event_inquiry_areas_inquiry_tenant_fkey
    foreign key (inquiry_id, restaurant_id)
    references public.event_inquiries (id, restaurant_id)
    on delete cascade,
  constraint event_inquiry_areas_area_tenant_fkey
    foreign key (area_id, restaurant_id)
    references public.restaurant_areas (id, restaurant_id)
    on delete restrict,
  constraint event_inquiry_areas_inquiry_area_key unique (inquiry_id, area_id)
);

create index if not exists event_inquiry_areas_restaurant_idx
  on public.event_inquiry_areas (restaurant_id, inquiry_id);

alter table public.event_inquiry_areas enable row level security;

drop policy if exists event_inquiry_areas_member_select
  on public.event_inquiry_areas;
create policy event_inquiry_areas_member_select
  on public.event_inquiry_areas
  for select to authenticated
  using (public.is_restaurant_member(restaurant_id, auth.uid()));

drop policy if exists event_inquiry_areas_operator_insert
  on public.event_inquiry_areas;
create policy event_inquiry_areas_operator_insert
  on public.event_inquiry_areas
  for insert to authenticated
  with check (
    public.has_restaurant_role(
      restaurant_id,
      array['owner','admin','manager']
    )
  );

drop policy if exists event_inquiry_areas_operator_update
  on public.event_inquiry_areas;
create policy event_inquiry_areas_operator_update
  on public.event_inquiry_areas
  for update to authenticated
  using (
    public.has_restaurant_role(
      restaurant_id,
      array['owner','admin','manager']
    )
  )
  with check (
    public.has_restaurant_role(
      restaurant_id,
      array['owner','admin','manager']
    )
  );

drop policy if exists event_inquiry_areas_operator_delete
  on public.event_inquiry_areas;
create policy event_inquiry_areas_operator_delete
  on public.event_inquiry_areas
  for delete to authenticated
  using (
    public.has_restaurant_role(
      restaurant_id,
      array['owner','admin','manager']
    )
  );

revoke all on table public.event_inquiry_areas from anon;
grant select, insert, update, delete on table public.event_inquiry_areas
  to authenticated;

-- Public submissions must pass through the rate-limited server route, which
-- already uses the service role. Direct PostgREST inserts are no longer open.
drop policy if exists "event_inquiries_public_insert"
  on public.event_inquiries;
revoke insert on table public.event_inquiries from anon;

-- A booking cannot be moved to an event owned by another restaurant.
drop policy if exists "event_bookings_user_update_own"
  on public.event_bookings;
create policy "event_bookings_user_update_own"
  on public.event_bookings
  for update to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (
      select 1
      from public.events e
      where e.id = event_bookings.event_id
        and e.restaurant_id = event_bookings.restaurant_id
    )
  );

drop policy if exists "event_bookings_operator_insert"
  on public.event_bookings;
create policy "event_bookings_operator_insert"
  on public.event_bookings
  for insert to authenticated
  with check (
    public.has_restaurant_role(
      restaurant_id,
      array['owner','admin','manager','staff']
    )
    and exists (
      select 1
      from public.events e
      where e.id = event_bookings.event_id
        and e.restaurant_id = event_bookings.restaurant_id
    )
  );

drop policy if exists "event_bookings_operator_update"
  on public.event_bookings;
create policy "event_bookings_operator_update"
  on public.event_bookings
  for update to authenticated
  using (
    public.has_restaurant_role(
      restaurant_id,
      array['owner','admin','manager','staff']
    )
  )
  with check (
    public.has_restaurant_role(
      restaurant_id,
      array['owner','admin','manager','staff']
    )
    and exists (
      select 1
      from public.events e
      where e.id = event_bookings.event_id
        and e.restaurant_id = event_bookings.restaurant_id
    )
  );

-- One transaction creates the inquiry and all of its links. Only trusted
-- server code can invoke this function; tenant references are rechecked here.
create or replace function public.create_admin_event_inquiry_v1(
  p_restaurant_id uuid,
  p_dedupe_key text,
  p_full_name text,
  p_preferred_date date,
  p_preferred_time time without time zone,
  p_adults integer,
  p_children integer,
  p_phone text default null,
  p_email text default null,
  p_message text default null,
  p_meta jsonb default '{}'::jsonb,
  p_customer_id uuid default null,
  p_menu_template_id uuid default null,
  p_preferred_area_ids uuid[] default '{}'::uuid[],
  p_menu_name text default null,
  p_menu_notes text default null,
  p_menu_items jsonb default '[]'::jsonb
)
returns table (inquiry_id uuid, created boolean)
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_inquiry_id uuid;
  v_area_ids uuid[];
begin
  if p_restaurant_id is null then
    raise exception 'restaurant_required' using errcode = '22023';
  end if;

  if btrim(coalesce(p_dedupe_key, '')) = '' then
    raise exception 'dedupe_key_required' using errcode = '22023';
  end if;

  if p_customer_id is not null and not exists (
    select 1 from public.customers c
    where c.id = p_customer_id
      and c.restaurant_id = p_restaurant_id
  ) then
    raise exception 'invalid_customer_reference' using errcode = '23503';
  end if;

  if p_menu_template_id is not null and not exists (
    select 1 from public.restaurant_event_menus m
    where m.id = p_menu_template_id
      and m.restaurant_id = p_restaurant_id
      and m.status = 'active'
  ) then
    raise exception 'invalid_menu_template_reference' using errcode = '23503';
  end if;

  select coalesce(array_agg(distinct requested.area_id), '{}'::uuid[])
  into v_area_ids
  from unnest(coalesce(p_preferred_area_ids, '{}'::uuid[]))
    as requested(area_id)
  where requested.area_id is not null;

  if exists (
    select 1
    from unnest(v_area_ids) as requested(area_id)
    left join public.restaurant_areas a
      on a.id = requested.area_id
     and a.restaurant_id = p_restaurant_id
     and a.event_visible = true
    where a.id is null
  ) then
    raise exception 'invalid_area_reference' using errcode = '23503';
  end if;

  select i.id
  into v_inquiry_id
  from public.event_inquiries i
  where i.restaurant_id = p_restaurant_id
    and i.dedupe_key = p_dedupe_key;

  if v_inquiry_id is not null then
    return query select v_inquiry_id, false;
    return;
  end if;

  insert into public.event_inquiries (
    restaurant_id,
    dedupe_key,
    source,
    full_name,
    phone,
    email,
    adults,
    children,
    preferred_date,
    preferred_time,
    status,
    message,
    meta,
    customer_id,
    menu_template_id
  ) values (
    p_restaurant_id,
    p_dedupe_key,
    'admin',
    p_full_name,
    p_phone,
    p_email,
    greatest(coalesce(p_adults, 0), 0),
    greatest(coalesce(p_children, 0), 0),
    p_preferred_date,
    p_preferred_time,
    'new',
    p_message,
    coalesce(p_meta, '{}'::jsonb),
    p_customer_id,
    p_menu_template_id
  )
  on conflict (restaurant_id, dedupe_key) do nothing
  returning id into v_inquiry_id;

  if v_inquiry_id is null then
    select i.id
    into strict v_inquiry_id
    from public.event_inquiries i
    where i.restaurant_id = p_restaurant_id
      and i.dedupe_key = p_dedupe_key;

    return query select v_inquiry_id, false;
    return;
  end if;

  insert into public.event_inquiry_areas (
    restaurant_id,
    inquiry_id,
    area_id
  )
  select p_restaurant_id, v_inquiry_id, requested.area_id
  from unnest(v_area_ids) as requested(area_id);

  if btrim(coalesce(p_menu_name, '')) <> '' then
    insert into public.event_menus (
      restaurant_id,
      inquiry_id,
      name,
      notes,
      items,
      template_id
    ) values (
      p_restaurant_id,
      v_inquiry_id,
      btrim(p_menu_name),
      nullif(btrim(coalesce(p_menu_notes, '')), ''),
      coalesce(p_menu_items, '[]'::jsonb),
      p_menu_template_id::text
    );
  end if;

  return query select v_inquiry_id, true;
end;
$$;

revoke all on function public.create_admin_event_inquiry_v1(
  uuid,
  text,
  text,
  date,
  time without time zone,
  integer,
  integer,
  text,
  text,
  text,
  jsonb,
  uuid,
  uuid,
  uuid[],
  text,
  text,
  jsonb
) from public, anon, authenticated;
grant execute on function public.create_admin_event_inquiry_v1(
  uuid,
  text,
  text,
  date,
  time without time zone,
  integer,
  integer,
  text,
  text,
  text,
  jsonb,
  uuid,
  uuid,
  uuid[],
  text,
  text,
  jsonb
) to service_role;

commit;

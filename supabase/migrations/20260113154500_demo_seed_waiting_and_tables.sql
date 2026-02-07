-- 20260113154500_demo_seed_waiting_and_tables.sql
-- Demo seed: areas + tables + table_occupancy + waiting_list (idempotent-ish)

create extension if not exists pgcrypto;

begin;

-- 1) Pick a restaurant_id (first membership, else first restaurant)
with rid as (
  select
    coalesce(
      (select rm.restaurant_id from public.restaurant_members rm order by rm.created_at asc nulls last limit 1),
      (select r.id from public.restaurants r order by r.created_at asc nulls last limit 1)
    ) as restaurant_id
)

-- 2) Seed some areas if missing
, ins_areas as (
  insert into public.restaurant_areas (restaurant_id, name, sort_order, theme)
  select rid.restaurant_id, v.name, v.sort_order, v.theme
  from rid
  cross join (
    values
      ('Ristorante', 10, 'neon-cyan'),
      ('Fronte Bar', 20, 'neon-purple'),
      ('Area Bimbi', 30, 'neon-green')
  ) as v(name, sort_order, theme)
  where rid.restaurant_id is not null
    and not exists (
      select 1 from public.restaurant_areas ra
      where ra.restaurant_id = rid.restaurant_id and ra.name = v.name
    )
  returning id, restaurant_id, name
)

-- 3) Collect area ids
, areas as (
  select ra.id, ra.restaurant_id, ra.name
  from public.restaurant_areas ra
  join rid on ra.restaurant_id = rid.restaurant_id
)

-- 4) Define tables to seed
, tables_seed as (
  select
    a.restaurant_id,
    a.id as area_id,
    t.table_number,
    t.table_label,
    t.capacity
  from areas a
  join (
    values
      ('Ristorante',  1, 'T1',  2),
      ('Ristorante',  2, 'T2',  4),
      ('Ristorante',  3, 'T3',  4),
      ('Ristorante',  4, 'T4',  6),
      ('Fronte Bar', 11, 'FB11', 2),
      ('Fronte Bar', 12, 'FB12', 2),
      ('Area Bimbi', 21, 'AB21', 4),
      ('Area Bimbi', 22, 'AB22', 6)
  ) as t(area_name, table_number, table_label, capacity)
    on t.area_name = a.name
)

-- 5) Insert tables if missing
, ins_tables as (
  insert into public.restaurant_tables (restaurant_id, area_id, table_number, table_label, capacity, is_active, is_unavailable)
  select
    s.restaurant_id,
    s.area_id,
    s.table_number,
    s.table_label,
    s.capacity,
    true,
    false
  from tables_seed s
  where not exists (
    select 1
    from public.restaurant_tables rt
    where rt.restaurant_id = s.restaurant_id
      and rt.table_number = s.table_number
  )
  returning id, restaurant_id, area_id, table_number, table_label
)

-- 6) Collect tables
, tables as (
  select rt.id, rt.restaurant_id, rt.area_id, rt.table_number, rt.table_label
  from public.restaurant_tables rt
  join rid on rt.restaurant_id = rid.restaurant_id
)

-- 7) Upsert occupancy for a few tables (so the UI shows movement)
insert into public.table_occupancy (restaurant_id, table_id, status, pax_seated, guest_name, reserved_time, checked_in_at)
select t.restaurant_id, t.id, x.status, x.pax_seated, x.guest_name, x.reserved_time, x.checked_in_at
from tables t
join (
  values
    (1,  'occupied', 4, 'Rossi',   null,    now() - interval '22 minutes'),
    (2,  'arriving', 2, 'Bianchi', '20:30', null),
    (11, 'reserved', 0, 'Conti',   '21:00', null)
) as x(table_number, status, pax_seated, guest_name, reserved_time, checked_in_at)
  on x.table_number = t.table_number
on conflict (table_id) do update set
  status        = excluded.status,
  pax_seated    = excluded.pax_seated,
  guest_name    = excluded.guest_name,
  reserved_time = excluded.reserved_time,
  checked_in_at = excluded.checked_in_at;

-- 8) Seed waiting list for the demo date (your dashboard uses 2026-01-13)
with rid2 as (
  select
    coalesce(
      (select rm.restaurant_id from public.restaurant_members rm order by rm.created_at asc nulls last limit 1),
      (select r.id from public.restaurants r order by r.created_at asc nulls last limit 1)
    ) as restaurant_id
),
ins_wait as (
  insert into public.waiting_list (
    restaurant_id, area_id, reservation_date, reservation_time,
    name, phone, pax, status, notes
  )
  select
    rid2.restaurant_id,
    null,
    date '2026-01-13',
    v.reservation_time,
    v.name,
    v.phone,
    v.pax,
    v.status,
    v.notes
  from rid2
  cross join (
    values
      ('20:10', 'Laura Conti',  '3331112222', 2, 'pending',   'Preferisce interno'),
      ('20:35', 'Marco Piras',  '3332223333', 5, 'pending',   'Compleanno (torta)'),
      ('21:05', 'Sara Melis',   '3334445555', 3, 'confirmed', 'Arriva tra 10 min')
  ) as v(reservation_time, name, phone, pax, status, notes)
  where rid2.restaurant_id is not null
    and not exists (
      select 1
      from public.waiting_list wl
      where wl.restaurant_id = rid2.restaurant_id
        and wl.reservation_date = date '2026-01-13'
        and wl.phone = v.phone
    )
  returning id
)
select 1;

commit;

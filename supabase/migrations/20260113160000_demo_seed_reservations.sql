-- 20260113160000_demo_seed_reservations.sql
-- Demo seed for reservations on 2026-01-13 + link to table_occupancy
-- Additive, no drops. Idempotent-ish via NOT EXISTS.

begin;

-- pick a restaurant_id (membership first, else first restaurant)
with rid as (
  select
    coalesce(
      (select rm.restaurant_id from public.restaurant_members rm order by rm.created_at asc nulls last limit 1),
      (select r.id from public.restaurants r order by r.created_at asc nulls last limit 1)
    ) as restaurant_id
),

seed as (
  select
    rid.restaurant_id,
    v.name,
    v.phone,
    v.email,
    v.rdate,
    v.rtime,
    v.pax,
    v.status,
    v.area,
    v.table_number
  from rid
  cross join (
    values
      ('Mario Rossi',   '3331002001', 'mario.rossi@example.com',  '2026-01-13', '19:45', 4, 'confirmed', 'Ristorante',  1),
      ('Giulia Bianchi','3331002002', 'giulia.bianchi@example.com','2026-01-13','20:30', 2, 'confirmed', 'Ristorante',  2),
      ('Laura Conti',   '3331002003', 'laura.conti@example.com',  '2026-01-13', '21:00', 2, 'confirmed', 'Fronte Bar', 11),
      ('Sara Melis',    '3331002004', 'sara.melis@example.com',   '2026-01-13', '20:15', 3, 'pending',   'Ristorante',  null)
  ) as v(name, phone, email, rdate, rtime, pax, status, area, table_number)
  where rid.restaurant_id is not null
),

ins as (
  insert into public.reservations
    (restaurant_id, name, phone, email, date, time, pax, status, area, table_number)
  select
    s.restaurant_id, s.name, s.phone, s.email, s.rdate, s.rtime, s.pax, s.status, s.area, s.table_number
  from seed s
  where not exists (
    select 1
    from public.reservations r
    where r.restaurant_id = s.restaurant_id
      and r.date = s.rdate
      and r.time = s.rtime
      and r.phone = s.phone
  )
  returning id, restaurant_id, phone, date, time, table_number, name
),

-- collect the target reservations we want to link to occupancy (whether inserted now or already existed)
targets as (
  select r.id, r.restaurant_id, r.table_number, r.name
  from public.reservations r
  join rid on r.restaurant_id = rid.restaurant_id
  where r.date = '2026-01-13'
    and r.table_number is not null
    and r.phone in ('3331002001','3331002002','3331002003')
),

tables as (
  select rt.id as table_id, rt.restaurant_id, rt.table_number
  from public.restaurant_tables rt
  join rid on rt.restaurant_id = rid.restaurant_id
)

-- link occupancy -> reservation_id + guest_name for the 3 tables
update public.table_occupancy tocc
set
  reservation_id = t.id,
  guest_name = t.name
from targets t
join tables tb on tb.restaurant_id = t.restaurant_id and tb.table_number = t.table_number
where tocc.restaurant_id = t.restaurant_id
  and tocc.table_id = tb.table_id;

commit;

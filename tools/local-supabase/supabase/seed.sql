-- Deterministic, fake, local-only tenant fixtures. Auth users are provisioned
-- after reset by Initialize-LocalFixtures.ps1; no password or key is stored here.

insert into public.restaurants (
  id, name, slug, default_language, timezone, public_enabled, capacity_per_slot
) values
  ('10000000-0000-4000-8000-000000000001', 'WePAX Locale A', 'wepax-locale-a', 'it', 'Europe/Rome', true, 40),
  ('20000000-0000-4000-8000-000000000002', 'WePAX Locale B', 'wepax-locale-b', 'it', 'Europe/Rome', true, 30);

insert into public.restaurant_areas (
  id, restaurant_id, name, max_tables, max_capacity, public_visible
) values
  ('11000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Sala Locale A', 10, 60, true),
  ('22000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', 'Sala Locale B', 8, 40, true);

insert into public.restaurant_settings (
  restaurant_id, global_capacity, lunch_start_time, lunch_end_time,
  evening_start_time, evening_end_time, enable_time_slots
) values
  ('10000000-0000-4000-8000-000000000001', 120, '11:00', '15:00', '19:00', '23:00', true),
  ('20000000-0000-4000-8000-000000000002', 80, '11:30', '14:30', '19:30', '22:30', true);

insert into public.time_slots (restaurant_id, day_of_week, start_time, end_time, max_capacity)
select restaurant_id, day_number, start_time, end_time, max_capacity
from (
  select '10000000-0000-4000-8000-000000000001'::uuid as restaurant_id,
         generate_series(0, 6) as day_number, '19:00'::time as start_time,
         '22:30'::time as end_time, 40 as max_capacity
  union all
  select '20000000-0000-4000-8000-000000000002'::uuid,
         generate_series(0, 6), '19:30'::time, '22:00'::time, 30
) fixtures;

insert into public.reservations (
  id, restaurant_id, name, phone, email, date, time, pax, status,
  area, area_id, guests_adults, guests_children, source, meta
) values
  ('13000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001',
   'Cliente Locale A', '+390000000001', 'cliente-a@example.invalid', current_date, '20:00', 2,
   'confirmed', '11000000-0000-4000-8000-000000000001', '11000000-0000-4000-8000-000000000001',
   2, 0, 'local-fixture', '{"fixture":true}'::jsonb),
  ('13000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001',
   'Cliente Storico A', '+390000000002', null, current_date - 1, '20:30', 4,
   'archived', '11000000-0000-4000-8000-000000000001', '11000000-0000-4000-8000-000000000001',
   3, 1, 'local-fixture', '{"fixture":true}'::jsonb),
  ('23000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002',
   'Cliente Locale B', '+390000000003', 'cliente-b@example.invalid', current_date, '20:15', 3,
   'confirmed', '22000000-0000-4000-8000-000000000002', '22000000-0000-4000-8000-000000000002',
   2, 1, 'local-fixture', '{"fixture":true}'::jsonb);

insert into public.events (id, restaurant_id, title, date, is_active) values
  ('14000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Evento Locale A', current_date + 14, true),
  ('24000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', 'Evento Locale B', current_date + 14, true);

insert into public.event_inquiries (
  id, restaurant_id, event_id, full_name, phone, email, adults, children,
  preferred_date, preferred_time, message, status, source, dedupe_key, meta
) values
  ('15000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001',
   '14000000-0000-4000-8000-000000000001', 'Richiesta Locale A', '+390000000011',
   'evento-a@example.invalid', 8, 2, current_date + 14, '20:00', 'Fixture isolata tenant A',
   'new', 'local-fixture', 'shared-cross-tenant-key', '{"fixture":true}'::jsonb),
  ('25000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002',
   '24000000-0000-4000-8000-000000000002', 'Richiesta Locale B', '+390000000022',
   'evento-b@example.invalid', 6, 1, current_date + 14, '20:30', 'Fixture isolata tenant B',
   'contacted', 'local-fixture', 'shared-cross-tenant-key', '{"fixture":true}'::jsonb);

insert into public.analytics_daily_summary (
  restaurant_id, date, total_reservations, total_guests, total_adults,
  total_children, areas, peak_hour, peak_guests
) values
  ('10000000-0000-4000-8000-000000000001', current_date - 1, 1, 4, 3, 1,
   '{"Sala Locale A":4}'::jsonb, '20:00', 4),
  ('20000000-0000-4000-8000-000000000002', current_date - 1, 1, 3, 2, 1,
   '{"Sala Locale B":3}'::jsonb, '20:00', 3);

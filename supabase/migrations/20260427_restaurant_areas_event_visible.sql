alter table public.restaurant_areas
add column if not exists event_visible boolean not null default false;

comment on column public.restaurant_areas.event_visible
is 'Se true, l’area può essere usata nella gestione eventi e preventivi.';
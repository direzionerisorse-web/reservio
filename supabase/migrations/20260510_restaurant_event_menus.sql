create table if not exists public.restaurant_event_menus (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,

  name text not null,
  kind text not null default 'custom',
  target text not null default '',
  adult_price numeric(10,2) not null default 0,
  child_price numeric(10,2) not null default 0,
  sample_adults integer not null default 0,
  sample_children integer not null default 0,
  notes text not null default '',
  items jsonb not null default '[]'::jsonb,

  status text not null default 'active',
  source text not null default 'admin',
  sort_order integer not null default 100,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint restaurant_event_menus_kind_check
    check (kind in ('standard', 'custom')),

  constraint restaurant_event_menus_status_check
    check (status in ('active', 'archived')),

  constraint restaurant_event_menus_prices_check
    check (adult_price >= 0 and child_price >= 0),

  constraint restaurant_event_menus_guest_counts_check
    check (sample_adults >= 0 and sample_children >= 0)
);

create index if not exists restaurant_event_menus_restaurant_status_idx
  on public.restaurant_event_menus (restaurant_id, status, sort_order, created_at);

create index if not exists restaurant_event_menus_restaurant_name_idx
  on public.restaurant_event_menus (restaurant_id, lower(name));

create unique index if not exists restaurant_event_menus_restaurant_name_active_unique
  on public.restaurant_event_menus (restaurant_id, lower(name))
  where status = 'active';

alter table public.restaurant_event_menus enable row level security;

drop policy if exists restaurant_event_menus_select_authenticated
  on public.restaurant_event_menus;

create policy restaurant_event_menus_select_authenticated
  on public.restaurant_event_menus
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.restaurant_members rm
      where rm.restaurant_id = restaurant_event_menus.restaurant_id
        and rm.user_id = auth.uid()
    )
  );

drop policy if exists restaurant_event_menus_insert_authenticated
  on public.restaurant_event_menus;

create policy restaurant_event_menus_insert_authenticated
  on public.restaurant_event_menus
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.restaurant_members rm
      where rm.restaurant_id = restaurant_event_menus.restaurant_id
        and rm.user_id = auth.uid()
        and rm.role in ('owner', 'admin', 'manager')
    )
  );

drop policy if exists restaurant_event_menus_update_authenticated
  on public.restaurant_event_menus;

create policy restaurant_event_menus_update_authenticated
  on public.restaurant_event_menus
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.restaurant_members rm
      where rm.restaurant_id = restaurant_event_menus.restaurant_id
        and rm.user_id = auth.uid()
        and rm.role in ('owner', 'admin', 'manager')
    )
  )
  with check (
    exists (
      select 1
      from public.restaurant_members rm
      where rm.restaurant_id = restaurant_event_menus.restaurant_id
        and rm.user_id = auth.uid()
        and rm.role in ('owner', 'admin', 'manager')
    )
  );

drop policy if exists restaurant_event_menus_delete_authenticated
  on public.restaurant_event_menus;

create policy restaurant_event_menus_delete_authenticated
  on public.restaurant_event_menus
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.restaurant_members rm
      where rm.restaurant_id = restaurant_event_menus.restaurant_id
        and rm.user_id = auth.uid()
        and rm.role in ('owner', 'admin', 'manager')
    )
  );

create or replace function public.set_restaurant_event_menus_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_restaurant_event_menus_updated_at
  on public.restaurant_event_menus;

create trigger trg_restaurant_event_menus_updated_at
before update on public.restaurant_event_menus
for each row
execute function public.set_restaurant_event_menus_updated_at();
-- WePAX / Reservio
-- Menu del Locale: carte, listini e bozze separate dai menu eventi.

create extension if not exists pgcrypto;

create table if not exists public.restaurant_menus (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,

  name text not null,
  kind text not null default 'food',
  logo_text text not null default '',
  logo_image text not null default '',
  season text not null default '',
  note text not null default '',
  sections jsonb not null default '[]'::jsonb,

  source_file_name text not null default '',
  source_file_id uuid references public.restaurant_files(id) on delete set null,

  status text not null default 'draft',
  source text not null default 'admin',

  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint restaurant_menus_kind_check
    check (
      kind in (
        'food',
        'tasting',
        'daily',
        'wine',
        'cocktail',
        'beverage',
        'dessert',
        'price_list',
        'custom'
      )
    ),

  constraint restaurant_menus_status_check
    check (status in ('draft', 'published', 'archived')),

  constraint restaurant_menus_sections_array_check
    check (jsonb_typeof(sections) = 'array')
);

create index if not exists restaurant_menus_restaurant_status_idx
  on public.restaurant_menus (restaurant_id, status, updated_at desc);

create index if not exists restaurant_menus_restaurant_kind_idx
  on public.restaurant_menus (restaurant_id, kind, updated_at desc);

create index if not exists restaurant_menus_source_file_idx
  on public.restaurant_menus (restaurant_id, source_file_id)
  where source_file_id is not null;

alter table public.restaurant_menus enable row level security;

drop policy if exists restaurant_menus_select_authenticated
  on public.restaurant_menus;

create policy restaurant_menus_select_authenticated
  on public.restaurant_menus
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.restaurant_members rm
      where rm.restaurant_id = restaurant_menus.restaurant_id
        and (rm.user_id = auth.uid() or rm.auth_user_id = auth.uid())
    )
  );

drop policy if exists restaurant_menus_insert_authenticated
  on public.restaurant_menus;

create policy restaurant_menus_insert_authenticated
  on public.restaurant_menus
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.restaurant_members rm
      where rm.restaurant_id = restaurant_menus.restaurant_id
        and (rm.user_id = auth.uid() or rm.auth_user_id = auth.uid())
        and rm.role in ('owner', 'admin', 'manager')
    )
  );

drop policy if exists restaurant_menus_update_authenticated
  on public.restaurant_menus;

create policy restaurant_menus_update_authenticated
  on public.restaurant_menus
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.restaurant_members rm
      where rm.restaurant_id = restaurant_menus.restaurant_id
        and (rm.user_id = auth.uid() or rm.auth_user_id = auth.uid())
        and rm.role in ('owner', 'admin', 'manager')
    )
  )
  with check (
    exists (
      select 1
      from public.restaurant_members rm
      where rm.restaurant_id = restaurant_menus.restaurant_id
        and (rm.user_id = auth.uid() or rm.auth_user_id = auth.uid())
        and rm.role in ('owner', 'admin', 'manager')
    )
  );

drop policy if exists restaurant_menus_delete_authenticated
  on public.restaurant_menus;

create policy restaurant_menus_delete_authenticated
  on public.restaurant_menus
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.restaurant_members rm
      where rm.restaurant_id = restaurant_menus.restaurant_id
        and (rm.user_id = auth.uid() or rm.auth_user_id = auth.uid())
        and rm.role in ('owner', 'admin', 'manager')
    )
  );

create or replace function public.set_restaurant_menus_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_restaurant_menus_updated_at
  on public.restaurant_menus;

create trigger trg_restaurant_menus_updated_at
before update on public.restaurant_menus
for each row
execute function public.set_restaurant_menus_updated_at();

alter table public.restaurant_files
  drop constraint if exists restaurant_files_linked_type_check;

alter table public.restaurant_files
  add constraint restaurant_files_linked_type_check
    check (
      linked_type is null or linked_type in (
        'event_menu',
        'event_inquiry',
        'event_quote',
        'restaurant_menu',
        'reservation',
        'customer',
        'operational_doc'
      )
    );

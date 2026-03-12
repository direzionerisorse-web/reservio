-- 20260312103000_event_menus.sql
-- WePAX Events: event menus persistence
-- Step E4.5c

-- ============================================================
-- 1) TABLE: event_menus
-- ============================================================

create table if not exists public.event_menus (
  id uuid primary key default gen_random_uuid(),

  restaurant_id uuid not null
    references public.restaurants(id) on delete cascade,

  inquiry_id uuid not null
    references public.event_inquiries(id) on delete cascade,

  name text not null,
  notes text null,

  -- struttura menu (sezioni + piatti)
  items jsonb not null default '[]'::jsonb,

  -- se derivato da template UI
  template_id text null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================
-- 2) INDEXES
-- ============================================================

create index if not exists event_menus_restaurant_idx
  on public.event_menus (restaurant_id);

create index if not exists event_menus_inquiry_idx
  on public.event_menus (inquiry_id);

create index if not exists event_menus_created_idx
  on public.event_menus (restaurant_id, created_at desc);

-- ============================================================
-- 3) TRIGGER updated_at
-- ============================================================

create or replace function public.set_event_menus_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_event_menus_updated_at on public.event_menus;

create trigger trg_event_menus_updated_at
before update on public.event_menus
for each row
execute function public.set_event_menus_updated_at();

-- ============================================================
-- 4) RLS
-- ============================================================

alter table public.event_menus enable row level security;

-- membri del ristorante possono leggere/scrivere
drop policy if exists "event_menus_member_all" on public.event_menus;

create policy "event_menus_member_all"
on public.event_menus
using (
  public.is_restaurant_member(event_menus.restaurant_id, auth.uid())
)
with check (
  public.is_restaurant_member(event_menus.restaurant_id, auth.uid())
);
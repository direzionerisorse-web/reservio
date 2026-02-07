-- Create per-tenant event_types table (required by clone_event_types_defaults)
-- Safe, additive migration.

create table if not exists public.event_types (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  code text not null,
  label_it text not null,
  label_en text null,
  label_fr text null,
  label_es text null,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists event_types_restaurant_code_uq
  on public.event_types (restaurant_id, code);

create index if not exists event_types_restaurant_active_idx
  on public.event_types (restaurant_id, is_active, sort_order);

-- updated_at trigger (best-effort: only if helper exists)
do $$
begin
  if not exists (
    select 1 from pg_trigger where tgname = 'trg_event_types_updated_at'
  ) then
    create trigger trg_event_types_updated_at
    before update on public.event_types
    for each row
    execute function public.set_updated_at();
  end if;
exception
  when undefined_function then
    null;
end $$;

-- RLS
alter table public.event_types enable row level security;

-- Public read: only active rows (restaurant scoping happens in API with restaurant_id filter)
do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname='public' and tablename='event_types' and policyname='event_types_public_read_active'
  ) then
    create policy event_types_public_read_active
      on public.event_types
      for select
      using (is_active = true);
  end if;
end $$;

-- Member full access (if helper exists)
do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname='public' and tablename='event_types' and policyname='event_types_member_all'
  ) then
    create policy event_types_member_all
      on public.event_types
      for all
      using (public.is_restaurant_member(restaurant_id))
      with check (public.is_restaurant_member(restaurant_id));
  end if;
exception
  when undefined_function then
    null;
end $$;

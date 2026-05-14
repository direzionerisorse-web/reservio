create table if not exists public.restaurant_reorder_item_candidates (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  restaurant_menu_id uuid null references public.restaurant_menus(id) on delete cascade,
  source_file_id uuid null references public.restaurant_files(id) on delete set null,
  source_file_name text null,
  department_key text not null,
  department_label text not null,
  item_label text not null,
  item_source text null,
  confidence text not null default 'medium',
  reason text null,
  status text not null default 'candidate',
  meta jsonb not null default '{}'::jsonb,
  created_by uuid null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.restaurant_reorder_item_candidates
  drop constraint if exists restaurant_reorder_item_candidates_department_check;

alter table public.restaurant_reorder_item_candidates
  add constraint restaurant_reorder_item_candidates_department_check
  check (department_key = any (array['kitchen','pizzeria','bar','dining','shared']));

alter table public.restaurant_reorder_item_candidates
  drop constraint if exists restaurant_reorder_item_candidates_confidence_check;

alter table public.restaurant_reorder_item_candidates
  add constraint restaurant_reorder_item_candidates_confidence_check
  check (confidence = any (array['high','medium']));

alter table public.restaurant_reorder_item_candidates
  drop constraint if exists restaurant_reorder_item_candidates_status_check;

alter table public.restaurant_reorder_item_candidates
  add constraint restaurant_reorder_item_candidates_status_check
  check (status = any (array['candidate','confirmed','ignored']));

create index if not exists restaurant_reorder_item_candidates_restaurant_idx
  on public.restaurant_reorder_item_candidates (restaurant_id, status, department_key, created_at desc);

create index if not exists restaurant_reorder_item_candidates_menu_idx
  on public.restaurant_reorder_item_candidates (restaurant_id, restaurant_menu_id);

drop trigger if exists trg_restaurant_reorder_item_candidates_updated_at
  on public.restaurant_reorder_item_candidates;

create trigger trg_restaurant_reorder_item_candidates_updated_at
before update on public.restaurant_reorder_item_candidates
for each row
execute function public.touch_updated_at();

alter table public.restaurant_reorder_item_candidates enable row level security;
alter table public.restaurant_reorder_item_candidates force row level security;

drop policy if exists restaurant_reorder_item_candidates_select
  on public.restaurant_reorder_item_candidates;

create policy restaurant_reorder_item_candidates_select
on public.restaurant_reorder_item_candidates
for select
to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = restaurant_reorder_item_candidates.restaurant_id
      and (rm.auth_user_id = auth.uid() or rm.user_id = auth.uid())
  )
);

drop policy if exists restaurant_reorder_item_candidates_write
  on public.restaurant_reorder_item_candidates;

create policy restaurant_reorder_item_candidates_write
on public.restaurant_reorder_item_candidates
for all
to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = restaurant_reorder_item_candidates.restaurant_id
      and (rm.auth_user_id = auth.uid() or rm.user_id = auth.uid())
      and rm.role = any (array['owner','admin','manager'])
  )
)
with check (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = restaurant_reorder_item_candidates.restaurant_id
      and (rm.auth_user_id = auth.uid() or rm.user_id = auth.uid())
      and rm.role = any (array['owner','admin','manager'])
  )
);

revoke all on table public.restaurant_reorder_item_candidates from anon;
grant select, insert, update, delete on table public.restaurant_reorder_item_candidates to authenticated;
grant all on table public.restaurant_reorder_item_candidates to service_role;

comment on table public.restaurant_reorder_item_candidates is
'Candidati articoli riordinabili derivati da listini o carte confermate. Non sono riordini attivi finché non vengono confermati.';

-- WePAX / Reservio
-- Menu del Locale: Archivio voci multi-tenant V1.
-- Questo step crea lo schema base per schede piatto/voci riutilizzabili.
-- Non cambia il runtime pubblico e non modifica restaurant_menus.sections.

create extension if not exists pgcrypto;

create table if not exists public.restaurant_menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,

  name text not null,
  category text not null default '',
  kind text not null default 'dish',
  description_customer text not null default '',
  description_internal text not null default '',
  ingredients jsonb not null default '[]'::jsonb,

  allergens_suggested jsonb not null default '[]'::jsonb,
  allergens_confirmed jsonb not null default '[]'::jsonb,
  allergens_reviewed_at timestamptz null,
  allergens_reviewed_by uuid null,

  price_label text not null default '',
  price_amount numeric(12,2) null,
  currency text not null default 'EUR',
  food_cost_amount numeric(12,2) null,
  margin_amount numeric(12,2) null,
  margin_percent numeric(7,2) null,

  photo_mode text not null default 'none',
  image_file_id uuid null references public.restaurant_files(id) on delete set null,

  status text not null default 'to_review',
  source_file_id uuid null references public.restaurant_files(id) on delete set null,
  source_menu_id uuid null references public.restaurant_menus(id) on delete set null,
  source_section_title text not null default '',
  source_item_id text not null default '',

  translations jsonb not null default '{}'::jsonb,
  meta jsonb not null default '{}'::jsonb,

  created_by uuid null,
  updated_by uuid null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz null
);

alter table public.restaurant_menu_items
  drop constraint if exists restaurant_menu_items_name_check;

alter table public.restaurant_menu_items
  add constraint restaurant_menu_items_name_check
    check (btrim(name) <> '');

alter table public.restaurant_menu_items
  drop constraint if exists restaurant_menu_items_kind_check;

alter table public.restaurant_menu_items
  add constraint restaurant_menu_items_kind_check
    check (
      kind in (
        'dish',
        'drink',
        'wine',
        'cocktail',
        'dessert',
        'service',
        'supplement',
        'info',
        'ingredient',
        'other'
      )
    );

alter table public.restaurant_menu_items
  drop constraint if exists restaurant_menu_items_status_check;

alter table public.restaurant_menu_items
  add constraint restaurant_menu_items_status_check
    check (status in ('to_review','ready','published','hidden','archived'));

alter table public.restaurant_menu_items
  drop constraint if exists restaurant_menu_items_json_check;

alter table public.restaurant_menu_items
  add constraint restaurant_menu_items_json_check
    check (
      jsonb_typeof(ingredients) = 'array'
      and jsonb_typeof(allergens_suggested) = 'array'
      and jsonb_typeof(allergens_confirmed) = 'array'
      and jsonb_typeof(translations) = 'object'
      and jsonb_typeof(meta) = 'object'
    );

alter table public.restaurant_menu_items
  drop constraint if exists restaurant_menu_items_amounts_check;

alter table public.restaurant_menu_items
  add constraint restaurant_menu_items_amounts_check
    check (
      (price_amount is null or price_amount >= 0)
      and (food_cost_amount is null or food_cost_amount >= 0)
      and (margin_percent is null or margin_percent >= -999.99)
    );

alter table public.restaurant_menu_items
  drop constraint if exists restaurant_menu_items_currency_check;

alter table public.restaurant_menu_items
  add constraint restaurant_menu_items_currency_check
    check (btrim(currency) <> '' and length(currency) <= 8);

alter table public.restaurant_menu_items
  drop constraint if exists restaurant_menu_items_photo_mode_check;

alter table public.restaurant_menu_items
  add constraint restaurant_menu_items_photo_mode_check
    check (photo_mode in ('none','real','enhanced','illustrative'));

alter table public.restaurant_menu_items
  drop constraint if exists restaurant_menu_items_archived_check;

alter table public.restaurant_menu_items
  add constraint restaurant_menu_items_archived_check
    check ((status = 'archived') = (archived_at is not null) or status <> 'archived');

create index if not exists restaurant_menu_items_restaurant_status_idx
  on public.restaurant_menu_items (restaurant_id, status, updated_at desc);

create unique index if not exists restaurant_menu_items_id_restaurant_uniq
  on public.restaurant_menu_items (id, restaurant_id);

create index if not exists restaurant_menu_items_restaurant_category_idx
  on public.restaurant_menu_items (restaurant_id, category, name);

create index if not exists restaurant_menu_items_source_file_idx
  on public.restaurant_menu_items (restaurant_id, source_file_id)
  where source_file_id is not null;

create index if not exists restaurant_menu_items_source_menu_idx
  on public.restaurant_menu_items (restaurant_id, source_menu_id)
  where source_menu_id is not null;

create table if not exists public.restaurant_menu_item_usages (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  item_id uuid not null,

  target_type text not null,
  target_id uuid null,
  restaurant_menu_id uuid null references public.restaurant_menus(id) on delete cascade,
  section_id text not null default '',
  section_title text not null default '',
  position integer null,
  visibility text not null default 'draft',
  snapshot jsonb not null default '{}'::jsonb,
  meta jsonb not null default '{}'::jsonb,

  created_by uuid null,
  updated_by uuid null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz null
);

alter table public.restaurant_menu_item_usages
  drop constraint if exists restaurant_menu_item_usages_target_check;

alter table public.restaurant_menu_item_usages
  add constraint restaurant_menu_item_usages_target_check
    check (
      target_type in (
        'restaurant_menu',
        'event_menu',
        'event_quote',
        'daily_menu',
        'tasting_menu',
        'public_qr',
        'other'
      )
    );

alter table public.restaurant_menu_item_usages
  drop constraint if exists restaurant_menu_item_usages_visibility_check;

alter table public.restaurant_menu_item_usages
  add constraint restaurant_menu_item_usages_visibility_check
    check (visibility in ('draft','visible','hidden','archived'));

alter table public.restaurant_menu_item_usages
  drop constraint if exists restaurant_menu_item_usages_json_check;

alter table public.restaurant_menu_item_usages
  add constraint restaurant_menu_item_usages_json_check
    check (jsonb_typeof(snapshot) = 'object' and jsonb_typeof(meta) = 'object');

alter table public.restaurant_menu_item_usages
  drop constraint if exists restaurant_menu_item_usages_position_check;

alter table public.restaurant_menu_item_usages
  add constraint restaurant_menu_item_usages_position_check
    check (position is null or position >= 0);

create index if not exists restaurant_menu_item_usages_restaurant_idx
  on public.restaurant_menu_item_usages (restaurant_id, target_type, visibility, updated_at desc);

create unique index if not exists restaurant_menu_item_usages_id_restaurant_uniq
  on public.restaurant_menu_item_usages (id, restaurant_id);

create index if not exists restaurant_menu_item_usages_item_idx
  on public.restaurant_menu_item_usages (restaurant_id, item_id, updated_at desc);

create index if not exists restaurant_menu_item_usages_menu_idx
  on public.restaurant_menu_item_usages (restaurant_id, restaurant_menu_id, section_title)
  where restaurant_menu_id is not null;

create table if not exists public.restaurant_menu_item_audit_logs (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  item_id uuid null,
  usage_id uuid null,

  action text not null,
  field_name text not null default '',
  before_value jsonb null,
  after_value jsonb null,
  reason text not null default '',
  source text not null default 'admin',
  meta jsonb not null default '{}'::jsonb,

  created_by uuid null,
  created_at timestamptz not null default now()
);

alter table public.restaurant_menu_item_audit_logs
  drop constraint if exists restaurant_menu_item_audit_logs_action_check;

alter table public.restaurant_menu_item_audit_logs
  add constraint restaurant_menu_item_audit_logs_action_check
    check (
      action in (
        'create',
        'update',
        'archive',
        'restore',
        'price_change',
        'allergens_change',
        'visibility_change',
        'publication_change',
        'usage_create',
        'usage_update',
        'usage_archive'
      )
    );

alter table public.restaurant_menu_item_audit_logs
  drop constraint if exists restaurant_menu_item_audit_logs_source_check;

alter table public.restaurant_menu_item_audit_logs
  add constraint restaurant_menu_item_audit_logs_source_check
    check (source in ('admin','import','nora','director','system'));

alter table public.restaurant_menu_item_audit_logs
  drop constraint if exists restaurant_menu_item_audit_logs_meta_check;

alter table public.restaurant_menu_item_audit_logs
  add constraint restaurant_menu_item_audit_logs_meta_check
    check (jsonb_typeof(meta) = 'object');

create index if not exists restaurant_menu_item_audit_logs_restaurant_idx
  on public.restaurant_menu_item_audit_logs (restaurant_id, created_at desc);

create index if not exists restaurant_menu_item_audit_logs_item_idx
  on public.restaurant_menu_item_audit_logs (restaurant_id, item_id, created_at desc)
  where item_id is not null;

alter table public.restaurant_menu_item_usages
  drop constraint if exists restaurant_menu_item_usages_item_tenant_fk;

alter table public.restaurant_menu_item_usages
  add constraint restaurant_menu_item_usages_item_tenant_fk
    foreign key (item_id, restaurant_id)
    references public.restaurant_menu_items(id, restaurant_id)
    on delete cascade;

alter table public.restaurant_menu_item_audit_logs
  drop constraint if exists restaurant_menu_item_audit_logs_item_tenant_fk;

alter table public.restaurant_menu_item_audit_logs
  add constraint restaurant_menu_item_audit_logs_item_tenant_fk
    foreign key (item_id, restaurant_id)
    references public.restaurant_menu_items(id, restaurant_id)
    on delete no action;

alter table public.restaurant_menu_item_audit_logs
  drop constraint if exists restaurant_menu_item_audit_logs_usage_tenant_fk;

alter table public.restaurant_menu_item_audit_logs
  add constraint restaurant_menu_item_audit_logs_usage_tenant_fk
    foreign key (usage_id, restaurant_id)
    references public.restaurant_menu_item_usages(id, restaurant_id)
    on delete no action;

drop trigger if exists trg_restaurant_menu_items_updated_at
  on public.restaurant_menu_items;

create trigger trg_restaurant_menu_items_updated_at
before update on public.restaurant_menu_items
for each row
execute function public.touch_updated_at();

drop trigger if exists trg_restaurant_menu_item_usages_updated_at
  on public.restaurant_menu_item_usages;

create trigger trg_restaurant_menu_item_usages_updated_at
before update on public.restaurant_menu_item_usages
for each row
execute function public.touch_updated_at();

alter table public.restaurant_menu_items enable row level security;
alter table public.restaurant_menu_items force row level security;

alter table public.restaurant_menu_item_usages enable row level security;
alter table public.restaurant_menu_item_usages force row level security;

alter table public.restaurant_menu_item_audit_logs enable row level security;
alter table public.restaurant_menu_item_audit_logs force row level security;

drop policy if exists restaurant_menu_items_select
  on public.restaurant_menu_items;

create policy restaurant_menu_items_select
on public.restaurant_menu_items
for select
to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = restaurant_menu_items.restaurant_id
      and (rm.auth_user_id = auth.uid() or rm.user_id = auth.uid())
  )
);

drop policy if exists restaurant_menu_items_write
  on public.restaurant_menu_items;

create policy restaurant_menu_items_write
on public.restaurant_menu_items
for all
to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = restaurant_menu_items.restaurant_id
      and (rm.auth_user_id = auth.uid() or rm.user_id = auth.uid())
      and rm.role = any (array['owner','admin','manager'])
  )
)
with check (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = restaurant_menu_items.restaurant_id
      and (rm.auth_user_id = auth.uid() or rm.user_id = auth.uid())
      and rm.role = any (array['owner','admin','manager'])
  )
);

drop policy if exists restaurant_menu_item_usages_select
  on public.restaurant_menu_item_usages;

create policy restaurant_menu_item_usages_select
on public.restaurant_menu_item_usages
for select
to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = restaurant_menu_item_usages.restaurant_id
      and (rm.auth_user_id = auth.uid() or rm.user_id = auth.uid())
  )
);

drop policy if exists restaurant_menu_item_usages_write
  on public.restaurant_menu_item_usages;

create policy restaurant_menu_item_usages_write
on public.restaurant_menu_item_usages
for all
to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = restaurant_menu_item_usages.restaurant_id
      and (rm.auth_user_id = auth.uid() or rm.user_id = auth.uid())
      and rm.role = any (array['owner','admin','manager'])
  )
)
with check (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = restaurant_menu_item_usages.restaurant_id
      and (rm.auth_user_id = auth.uid() or rm.user_id = auth.uid())
      and rm.role = any (array['owner','admin','manager'])
  )
);

drop policy if exists restaurant_menu_item_audit_logs_select
  on public.restaurant_menu_item_audit_logs;

create policy restaurant_menu_item_audit_logs_select
on public.restaurant_menu_item_audit_logs
for select
to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = restaurant_menu_item_audit_logs.restaurant_id
      and (rm.auth_user_id = auth.uid() or rm.user_id = auth.uid())
  )
);

drop policy if exists restaurant_menu_item_audit_logs_insert
  on public.restaurant_menu_item_audit_logs;

create policy restaurant_menu_item_audit_logs_insert
on public.restaurant_menu_item_audit_logs
for insert
to authenticated
with check (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = restaurant_menu_item_audit_logs.restaurant_id
      and (rm.auth_user_id = auth.uid() or rm.user_id = auth.uid())
      and rm.role = any (array['owner','admin','manager'])
  )
);

revoke all on table public.restaurant_menu_items from anon;
revoke all on table public.restaurant_menu_item_usages from anon;
revoke all on table public.restaurant_menu_item_audit_logs from anon;

grant select, insert, update, delete on table public.restaurant_menu_items to authenticated;
grant select, insert, update, delete on table public.restaurant_menu_item_usages to authenticated;
grant select, insert on table public.restaurant_menu_item_audit_logs to authenticated;

grant all on table public.restaurant_menu_items to service_role;
grant all on table public.restaurant_menu_item_usages to service_role;
grant all on table public.restaurant_menu_item_audit_logs to service_role;

comment on table public.restaurant_menu_items is
'Archivio multi-tenant delle schede vive del Menu del Locale. Una voce qui non e automaticamente pubblica.';

comment on table public.restaurant_menu_item_usages is
'Collega una voce archivio al suo uso in carte, eventi, preventivi o QR. Conserva snapshot del contenuto usato.';

comment on table public.restaurant_menu_item_audit_logs is
'Audit append-only per modifiche sensibili su voci menu: prezzo, allergeni, visibilita, pubblicazione e azioni Nora future.';

comment on column public.restaurant_menu_items.allergens_suggested is
'Allergeni suggeriti da import/Nora. Non sono confermati per uso pubblico.';

comment on column public.restaurant_menu_items.allergens_confirmed is
'Allergeni confermati dal ristorante. Solo questi possono essere trattati come dato operativo.';

comment on column public.restaurant_menu_item_usages.snapshot is
'Snapshot UI-safe della voce nel momento in cui viene usata o pubblicata.';

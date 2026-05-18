-- WePAX / Reservio
-- Menu del Locale: allineamento Pipeline V1 su allergeni EU e disponibilita.
-- Follow-up additivo rispetto a 202630012055_restaurant_menu_items_v1.sql.

alter table public.restaurant_menu_items
  add column if not exists availability_status text not null default 'available';

alter table public.restaurant_menu_items
  drop constraint if exists restaurant_menu_items_availability_status_check;

alter table public.restaurant_menu_items
  add constraint restaurant_menu_items_availability_status_check
    check (availability_status in ('available','unavailable','sold_out','seasonal'));

alter table public.restaurant_menu_items
  alter column allergens_suggested set default '{}'::jsonb,
  alter column allergens_confirmed set default '{}'::jsonb;

update public.restaurant_menu_items
set allergens_suggested = case
    when jsonb_typeof(allergens_suggested) = 'array' then (
      select coalesce(jsonb_object_agg(value, true), '{}'::jsonb)
      from jsonb_array_elements_text(allergens_suggested) as value
    )
    when jsonb_typeof(allergens_suggested) = 'object' then allergens_suggested
    else '{}'::jsonb
  end,
  allergens_confirmed = case
    when jsonb_typeof(allergens_confirmed) = 'array' then (
      select coalesce(jsonb_object_agg(value, true), '{}'::jsonb)
      from jsonb_array_elements_text(allergens_confirmed) as value
    )
    when jsonb_typeof(allergens_confirmed) = 'object' then allergens_confirmed
    else '{}'::jsonb
  end;

create or replace function public.restaurant_menu_allergen_keys_valid(value jsonb)
returns boolean
language sql
immutable
as $$
  select value is not null
    and jsonb_typeof(value) = 'object'
    and not exists (
      select 1
      from jsonb_object_keys(value) as key
      where key not in (
        'gluten',
        'crustaceans',
        'eggs',
        'fish',
        'peanuts',
        'soybeans',
        'milk',
        'nuts',
        'celery',
        'mustard',
        'sesame',
        'sulphites',
        'lupin',
        'molluscs'
      )
    );
$$;

alter table public.restaurant_menu_items
  drop constraint if exists restaurant_menu_items_json_check;

alter table public.restaurant_menu_items
  add constraint restaurant_menu_items_json_check
    check (
      jsonb_typeof(ingredients) = 'array'
      and jsonb_typeof(allergens_suggested) = 'object'
      and jsonb_typeof(allergens_confirmed) = 'object'
      and jsonb_typeof(translations) = 'object'
      and jsonb_typeof(meta) = 'object'
    );

alter table public.restaurant_menu_items
  drop constraint if exists restaurant_menu_items_allergens_suggested_codes_check;

alter table public.restaurant_menu_items
  add constraint restaurant_menu_items_allergens_suggested_codes_check
    check (public.restaurant_menu_allergen_keys_valid(allergens_suggested));

alter table public.restaurant_menu_items
  drop constraint if exists restaurant_menu_items_allergens_confirmed_codes_check;

alter table public.restaurant_menu_items
  add constraint restaurant_menu_items_allergens_confirmed_codes_check
    check (public.restaurant_menu_allergen_keys_valid(allergens_confirmed));

create index if not exists restaurant_menu_items_restaurant_availability_idx
  on public.restaurant_menu_items (restaurant_id, availability_status, status, updated_at desc);

comment on column public.restaurant_menu_items.availability_status is
'Disponibilita operativa della voce: available/unavailable/sold_out/seasonal. Separata dallo stato editoriale.';

comment on column public.restaurant_menu_items.allergens_suggested is
'Oggetto jsonb con codici EU suggeriti da import/Nora. Esempio: {"gluten": true, "milk": true}. Non certificato.';

comment on column public.restaurant_menu_items.allergens_confirmed is
'Oggetto jsonb con codici EU confermati dal ristorante. Solo questi possono essere usati come dato operativo.';

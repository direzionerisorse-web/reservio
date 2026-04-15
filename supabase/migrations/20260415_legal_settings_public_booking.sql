create table if not exists public.restaurant_legal_settings (
  id bigserial primary key,
  restaurant_id uuid not null unique references public.restaurants(id) on delete cascade,

  legal_business_name text,
  legal_address text,
  legal_city text,
  legal_postal_code text,
  legal_country text,
  legal_email text,
  legal_phone text,

  privacy_contact_email text,
  privacy_retention_reservations text,
  privacy_retention_inquiries text,
  privacy_extra_text text,

  terms_cancellation_policy text,
  terms_no_show_policy text,
  terms_event_policy text,
  terms_support_text text,

  marketing_consent_enabled boolean not null default false,
  marketing_consent_text text,

  created_at timestamp without time zone not null default now(),
  updated_at timestamp without time zone not null default now()
);

create index if not exists idx_restaurant_legal_settings_restaurant_id
  on public.restaurant_legal_settings (restaurant_id);

create or replace function public.set_restaurant_legal_settings_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_restaurant_legal_settings_updated_at
  on public.restaurant_legal_settings;

create trigger trg_restaurant_legal_settings_updated_at
before update on public.restaurant_legal_settings
for each row
execute function public.set_restaurant_legal_settings_updated_at();
-- WePAX / Reservio
-- Menu del Locale: base pubblicazione fail-closed.
-- Questo step aggiunge solo schema e audit pubblicazione: nessuna pagina pubblica.

alter table public.restaurant_menus
  add column if not exists publication_status text not null default 'draft',
  add column if not exists public_slug text null,
  add column if not exists public_token text null,
  add column if not exists published_at timestamptz null,
  add column if not exists unpublished_at timestamptz null,
  add column if not exists last_publication_check_at timestamptz null,
  add column if not exists publication_warnings jsonb not null default '[]'::jsonb,
  add column if not exists publication_blockers jsonb not null default '[]'::jsonb,
  add column if not exists public_version integer not null default 1;

update public.restaurant_menus
set publication_status = 'archived'
where status = 'archived'
  and publication_status <> 'archived';

update public.restaurant_menus
set publication_status = 'draft'
where status <> 'archived'
  and publication_status = 'published';

alter table public.restaurant_menus
  drop constraint if exists restaurant_menus_publication_status_check;

alter table public.restaurant_menus
  add constraint restaurant_menus_publication_status_check
    check (
      publication_status in (
        'draft',
        'ready',
        'published',
        'paused',
        'archived'
      )
    );

alter table public.restaurant_menus
  drop constraint if exists restaurant_menus_public_slug_check;

alter table public.restaurant_menus
  add constraint restaurant_menus_public_slug_check
    check (public_slug is null or btrim(public_slug) <> '');

alter table public.restaurant_menus
  drop constraint if exists restaurant_menus_public_token_check;

alter table public.restaurant_menus
  add constraint restaurant_menus_public_token_check
    check (public_token is null or btrim(public_token) <> '');

alter table public.restaurant_menus
  drop constraint if exists restaurant_menus_public_version_check;

alter table public.restaurant_menus
  add constraint restaurant_menus_public_version_check
    check (public_version >= 1);

alter table public.restaurant_menus
  drop constraint if exists restaurant_menus_publication_json_check;

alter table public.restaurant_menus
  add constraint restaurant_menus_publication_json_check
    check (
      jsonb_typeof(publication_warnings) = 'array'
      and jsonb_typeof(publication_blockers) = 'array'
    );

alter table public.restaurant_menus
  drop constraint if exists restaurant_menus_publication_archived_check;

alter table public.restaurant_menus
  add constraint restaurant_menus_publication_archived_check
    check (status <> 'archived' or publication_status = 'archived');

alter table public.restaurant_menus
  drop constraint if exists restaurant_menus_publication_published_check;

alter table public.restaurant_menus
  add constraint restaurant_menus_publication_published_check
    check (publication_status <> 'published' or status <> 'archived');

create unique index if not exists restaurant_menus_public_token_uniq
  on public.restaurant_menus (public_token)
  where public_token is not null and btrim(public_token) <> '';

create unique index if not exists restaurant_menus_restaurant_public_slug_uniq
  on public.restaurant_menus (restaurant_id, public_slug)
  where public_slug is not null and btrim(public_slug) <> '';

create index if not exists restaurant_menus_public_token_status_idx
  on public.restaurant_menus (publication_status, public_token)
  where public_token is not null and btrim(public_token) <> '';

create index if not exists restaurant_menus_restaurant_publication_idx
  on public.restaurant_menus (restaurant_id, publication_status, updated_at desc);

comment on column public.restaurant_menus.publication_status is
  'draft/ready/published/paused/archived. Solo published dopo azione esplicita abilita il pubblico.';

comment on column public.restaurant_menus.public_token is
  'Token breve per link QR pubblico /m/[publicToken]. Revocabile e rigenerabile.';

comment on column public.restaurant_menus.public_slug is
  'Slug leggibile per link belli del Menu del Locale. Non autorizza da solo la pubblicazione.';

comment on column public.restaurant_menus.publication_warnings is
  'Avvisi non bloccanti dell''ultima checklist di pubblicazione.';

comment on column public.restaurant_menus.publication_blockers is
  'Bloccanti dell''ultima checklist di pubblicazione. Se presenti, publish deve fallire.';

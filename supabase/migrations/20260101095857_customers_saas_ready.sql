-- customers_saas_ready (SaaS, tenant-aware, idempotente)
-- Fix: gestisce colonne NOT NULL + colonne "troppo strette" (varchar(10)) allargando a text
--      seed robusto (mai NULL per campi critici)

create extension if not exists pgcrypto;

-- ============================================================
-- 1) customers (se non esiste)
-- ============================================================
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid,

  name text not null default 'Cliente',
  surname text,
  full_name text,
  first_name text,
  last_name text,

  phone text,
  email text,
  notes text,

  birth_date date,
  gender text,

  status text default 'active',
  meta jsonb default '{}'::jsonb,

  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ============================================================
-- 2) Allinea colonne minime (se customers esiste già)
-- ============================================================
alter table public.customers add column if not exists restaurant_id uuid;

alter table public.customers add column if not exists phone text;
alter table public.customers add column if not exists email text;
alter table public.customers add column if not exists notes text;

alter table public.customers add column if not exists full_name text;
alter table public.customers add column if not exists surname text;
alter table public.customers add column if not exists first_name text;
alter table public.customers add column if not exists last_name text;

alter table public.customers add column if not exists birth_date date;
alter table public.customers add column if not exists gender text;

alter table public.customers add column if not exists status text;
alter table public.customers add column if not exists meta jsonb;

alter table public.customers add column if not exists created_at timestamptz;
alter table public.customers add column if not exists updated_at timestamptz;

-- ============================================================
-- 2.1) ALLARGA COLONNE varchar "troppo strette" (es. varchar(10)) → text
--      (questa è la fix per il tuo errore)
-- ============================================================
do $$
begin
  -- email
  if exists (
    select 1
    from information_schema.columns
    where table_schema='public' and table_name='customers' and column_name='email'
      and data_type in ('character varying','character')
      and character_maximum_length is not null
      and character_maximum_length < 64
  ) then
    begin
      execute 'alter table public.customers alter column email type text';
    exception when others then null;
    end;
  end if;

  -- phone
  if exists (
    select 1
    from information_schema.columns
    where table_schema='public' and table_name='customers' and column_name='phone'
      and data_type in ('character varying','character')
      and character_maximum_length is not null
      and character_maximum_length < 32
  ) then
    begin
      execute 'alter table public.customers alter column phone type text';
    exception when others then null;
    end;
  end if;

  -- gender
  if exists (
    select 1
    from information_schema.columns
    where table_schema='public' and table_name='customers' and column_name='gender'
      and data_type in ('character varying','character')
      and character_maximum_length is not null
      and character_maximum_length < 16
  ) then
    begin
      execute 'alter table public.customers alter column gender type text';
    exception when others then null;
    end;
  end if;

  -- status
  if exists (
    select 1
    from information_schema.columns
    where table_schema='public' and table_name='customers' and column_name='status'
      and data_type in ('character varying','character')
      and character_maximum_length is not null
      and character_maximum_length < 16
  ) then
    begin
      execute 'alter table public.customers alter column status type text';
    exception when others then null;
    end;
  end if;

  -- name/surname/first_name/last_name/full_name (se qualcuno li ha creati varchar stretti)
  if exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='customers' and column_name='name'
      and data_type in ('character varying','character')
      and character_maximum_length is not null
      and character_maximum_length < 64
  ) then
    begin execute 'alter table public.customers alter column name type text'; exception when others then null; end;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='customers' and column_name='surname'
      and data_type in ('character varying','character')
      and character_maximum_length is not null
      and character_maximum_length < 64
  ) then
    begin execute 'alter table public.customers alter column surname type text'; exception when others then null; end;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='customers' and column_name='first_name'
      and data_type in ('character varying','character')
      and character_maximum_length is not null
      and character_maximum_length < 64
  ) then
    begin execute 'alter table public.customers alter column first_name type text'; exception when others then null; end;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='customers' and column_name='last_name'
      and data_type in ('character varying','character')
      and character_maximum_length is not null
      and character_maximum_length < 64
  ) then
    begin execute 'alter table public.customers alter column last_name type text'; exception when others then null; end;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='customers' and column_name='full_name'
      and data_type in ('character varying','character')
      and character_maximum_length is not null
      and character_maximum_length < 128
  ) then
    begin execute 'alter table public.customers alter column full_name type text'; exception when others then null; end;
  end if;
end $$;

-- ============================================================
-- 2.2) Metti in sicurezza NOT NULL / default (name, surname, last_name, birth_date, gender, email)
-- ============================================================

-- name mai vuoto
do $$
begin
  begin
    execute 'alter table public.customers alter column name set default ''Cliente''';
  exception when others then null;
  end;

  execute $q$
    update public.customers
    set name = coalesce(nullif(btrim(name), ''), 'Cliente')
    where name is null or btrim(name) = ''
  $q$;
end $$;

-- surname default + backfill (utile se NOT NULL)
do $$
begin
  begin
    execute 'alter table public.customers alter column surname set default ''—''';
  exception when others then null;
  end;

  execute $q$
    update public.customers
    set surname = coalesce(nullif(btrim(surname), ''), '—')
    where surname is null or btrim(surname) = ''
  $q$;
end $$;

-- last_name default + backfill (utile se NOT NULL)
do $$
begin
  begin
    execute 'alter table public.customers alter column last_name set default ''—''';
  exception when others then null;
  end;

  execute $q$
    update public.customers
    set last_name = coalesce(nullif(btrim(last_name), ''), '—')
    where last_name is null or btrim(last_name) = ''
  $q$;
end $$;

-- birth_date: prova drop not null, altrimenti default/backfill
do $$
declare nn boolean;
begin
  select (is_nullable='NO') into nn
  from information_schema.columns
  where table_schema='public' and table_name='customers' and column_name='birth_date';

  if nn then
    begin
      execute 'alter table public.customers alter column birth_date drop not null';
    exception when others then null;
    end;
  end if;

  select (is_nullable='NO') into nn
  from information_schema.columns
  where table_schema='public' and table_name='customers' and column_name='birth_date';

  if nn then
    begin
      execute 'alter table public.customers alter column birth_date set default date ''1900-01-01''';
    exception when others then null;
    end;

    execute $q$
      update public.customers
      set birth_date = date '1900-01-01'
      where birth_date is null
    $q$;
  end if;
end $$;

-- gender: usa "unknown" (corto e safe) + prova drop not null
do $$
declare nn boolean;
begin
  select (is_nullable='NO') into nn
  from information_schema.columns
  where table_schema='public' and table_name='customers' and column_name='gender';

  if nn then
    begin
      execute 'alter table public.customers alter column gender drop not null';
    exception when others then null;
    end;
  end if;

  begin
    execute 'alter table public.customers alter column gender set default ''unknown''';
  exception when others then null;
  end;

  execute $q$
    update public.customers
    set gender = coalesce(nullif(btrim(gender), ''), 'unknown')
    where gender is null or btrim(gender) = ''
  $q$;
end $$;

-- email: se NOT NULL → backfill placeholder uniche
do $$
declare nn boolean;
begin
  select (is_nullable='NO') into nn
  from information_schema.columns
  where table_schema='public' and table_name='customers' and column_name='email';

  if nn then
    begin
      execute 'alter table public.customers alter column email drop not null';
    exception when others then null;
    end;
  end if;

  begin
    execute 'alter table public.customers alter column email set default ''noemail+000000000000@example.com''';
  exception when others then null;
  end;

  select (is_nullable='NO') into nn
  from information_schema.columns
  where table_schema='public' and table_name='customers' and column_name='email';

  if nn then
    execute $q$
      update public.customers
      set email = 'noemail+' || substr(md5(id::text), 1, 12) || '@example.com'
      where email is null or btrim(email) = ''
    $q$;
  else
    execute $q$
      update public.customers
      set email = null
      where email is not null and btrim(email) = ''
    $q$;
  end if;
end $$;

-- ============================================================
-- 3) Indici tenant-aware
-- ============================================================
create index if not exists customers_restaurant_id_idx
  on public.customers (restaurant_id);

create unique index if not exists customers_restaurant_phone_uidx
  on public.customers (restaurant_id, phone)
  where restaurant_id is not null
    and length(btrim(coalesce(phone::text,''))) > 0
    and btrim(coalesce(phone::text,'')) <> '-';

create unique index if not exists customers_restaurant_email_uidx
  on public.customers (restaurant_id, lower(email))
  where restaurant_id is not null
    and email is not null
    and length(btrim(email)) > 0
    and lower(email) not like 'noemail+%@example.com';

-- ============================================================
-- 4) Reservations: customer_id + FK
-- ============================================================
alter table public.reservations
  add column if not exists customer_id uuid;

create index if not exists reservations_customer_id_idx
  on public.reservations (customer_id);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'reservations_customer_id_fkey'
      and conrelid = 'public.reservations'::regclass
  ) then
    alter table public.reservations
      add constraint reservations_customer_id_fkey
      foreign key (customer_id) references public.customers(id)
      on delete set null;
  end if;
end $$;

-- ============================================================
-- FIX: aggiorna customers_gender_check per accettare valori SaaS-safe
-- (il tuo DB oggi rifiuta 'unknown')
-- ============================================================
do $$
declare
  def text;
begin
  select pg_get_constraintdef(c.oid)
  into def
  from pg_constraint c
  join pg_class t on t.oid = c.conrelid
  join pg_namespace n on n.oid = t.relnamespace
  where n.nspname = 'public'
    and t.relname = 'customers'
    and c.conname = 'customers_gender_check';

  -- Se esiste e NON contiene già 'unknown', lo rimpiazzo con una versione SaaS-ready
  if def is not null and position('unknown' in lower(def)) = 0 then
    begin
      execute 'alter table public.customers drop constraint customers_gender_check';
    exception when others then
      null;
    end;

    execute $q$
      alter table public.customers
      add constraint customers_gender_check
      check (
        gender is null
        or lower(gender) in (
          'm','f','u',
          'male','female',
          'other','unknown','unspecified',
          'non_binary','prefer_not_to_say'
        )
      )
    $q$;
  end if;
end $$;


-- ============================================================
-- 5) Seed customers da reservations (ROBUSTO: mai NULL per campi critici)
-- ============================================================
insert into public.customers (
  restaurant_id,
  name, surname,
  full_name, first_name, last_name,
  phone,
  email,
  birth_date,
  gender,
  meta
)
select
  r.restaurant_id,

  split_part(coalesce(nullif(btrim(r.name), ''), 'Cliente'), ' ', 1) as name,
  coalesce(
    nullif(
      btrim(
        case
          when position(' ' in coalesce(nullif(btrim(r.name), ''), 'Cliente')) > 0
          then substring(coalesce(nullif(btrim(r.name), ''), 'Cliente')
                from position(' ' in coalesce(nullif(btrim(r.name), ''), 'Cliente')) + 1)
          else ''
        end
      ),
      ''
    ),
    '—'
  ) as surname,

  coalesce(nullif(btrim(r.name), ''), 'Cliente') as full_name,
  split_part(coalesce(nullif(btrim(r.name), ''), 'Cliente'), ' ', 1) as first_name,
  coalesce(
    nullif(
      btrim(
        case
          when position(' ' in coalesce(nullif(btrim(r.name), ''), 'Cliente')) > 0
          then substring(coalesce(nullif(btrim(r.name), ''), 'Cliente')
                from position(' ' in coalesce(nullif(btrim(r.name), ''), 'Cliente')) + 1)
          else ''
        end
      ),
      ''
    ),
    '—'
  ) as last_name,

  nullif(btrim(r.phone), '') as phone,

  coalesce(
    nullif(lower(btrim(r.email)), ''),
    'noemail+' || substr(
      md5(
        r.restaurant_id::text || '|' ||
        coalesce(nullif(btrim(r.phone), ''), '-') || '|' ||
        coalesce(nullif(btrim(r.name), ''), 'Cliente')
      ),
      1, 12
    ) || '@example.com'
  ) as email,

  date '1900-01-01' as birth_date,
  'unknown' as gender,

  jsonb_build_object('seed', 'reservations') as meta

from (
  select distinct on (
    rr.restaurant_id,
    coalesce(nullif(btrim(rr.phone), ''), nullif(lower(btrim(rr.email)), ''))
  ) rr.*
  from public.reservations rr
  where rr.restaurant_id is not null
    and (
      nullif(btrim(rr.phone), '') is not null
      or nullif(btrim(rr.email), '') is not null
    )
  order by
    rr.restaurant_id,
    coalesce(nullif(btrim(rr.phone), ''), nullif(lower(btrim(rr.email)), '')),
    rr.created_at desc nulls last
) r
where not exists (
  select 1
  from public.customers c
  where c.restaurant_id = r.restaurant_id
    and (
      (c.phone is not null and btrim(c.phone::text) = nullif(btrim(r.phone), ''))
      or
      (c.email is not null and lower(btrim(c.email::text)) = nullif(lower(btrim(r.email)), ''))
    )
);

-- ============================================================
-- 6) Backfill reservations.customer_id
-- ============================================================
update public.reservations r
set customer_id = c.id
from public.customers c
where r.customer_id is null
  and r.restaurant_id is not null
  and c.restaurant_id = r.restaurant_id
  and (
    (c.phone is not null and btrim(c.phone::text) = nullif(btrim(r.phone), ''))
    or
    (c.email is not null and lower(btrim(c.email::text)) = nullif(lower(btrim(r.email)), ''))
  );

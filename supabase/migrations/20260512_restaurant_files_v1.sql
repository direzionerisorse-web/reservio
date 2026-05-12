-- WePAX / Reservio
-- Restaurant files V1
-- Archivio allegati tenant-safe per menu eventi, preventivi, eventi e documenti operativi.
-- Il file fisico vive in Supabase Storage.
-- Il DB conserva solo metadati, collegamenti e stato di conservazione.

create extension if not exists pgcrypto;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'restaurant-files',
  'restaurant-files',
  false,
  10485760,
  array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-excel',
    'text/csv',
    'text/plain',
    'text/markdown',
    'image/jpeg',
    'image/png',
    'image/webp'
  ]
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create table if not exists public.restaurant_files (
  id uuid primary key default gen_random_uuid(),

  restaurant_id uuid not null references public.restaurants(id) on delete cascade,

  storage_bucket text not null default 'restaurant-files',
  storage_path text not null,

  original_file_name text not null,
  mime_type text,
  size_bytes bigint not null default 0,

  purpose text not null default 'operational_document',
  status text not null default 'temporary',

  linked_type text,
  linked_id uuid,

  source text not null default 'admin_upload',

  notes text,
  meta jsonb not null default '{}'::jsonb,

  uploaded_by uuid,
  created_at timestamp without time zone not null default now(),
  updated_at timestamp without time zone not null default now(),
  expires_at timestamp without time zone,
  deleted_at timestamp without time zone,

  constraint restaurant_files_storage_bucket_check
    check (storage_bucket = 'restaurant-files'),

  constraint restaurant_files_status_check
    check (status in ('temporary', 'attached', 'archived', 'deleted')),

  constraint restaurant_files_purpose_check
    check (
      purpose in (
        'event_menu_import',
        'event_menu_source',
        'event_quote_source',
        'event_attachment',
        'customer_attachment',
        'operational_document',
        'price_list',
        'wine_list',
        'beverage_list',
        'other'
      )
    ),

  constraint restaurant_files_linked_type_check
    check (
      linked_type is null or linked_type in (
        'event_menu',
        'event_inquiry',
        'event_quote',
        'reservation',
        'customer',
        'operational_doc'
      )
    ),

  constraint restaurant_files_size_bytes_check
    check (size_bytes >= 0),

  constraint restaurant_files_attached_link_check
    check (
      status <> 'attached'
      or (linked_type is not null and linked_id is not null)
    ),

  constraint restaurant_files_deleted_at_check
    check (
      status <> 'deleted'
      or deleted_at is not null
    )
);

create unique index if not exists idx_restaurant_files_storage_unique
  on public.restaurant_files (storage_bucket, storage_path);

create index if not exists idx_restaurant_files_restaurant_id
  on public.restaurant_files (restaurant_id);

create index if not exists idx_restaurant_files_status
  on public.restaurant_files (status);

create index if not exists idx_restaurant_files_purpose
  on public.restaurant_files (purpose);

create index if not exists idx_restaurant_files_linked
  on public.restaurant_files (restaurant_id, linked_type, linked_id)
  where linked_type is not null and linked_id is not null;

create index if not exists idx_restaurant_files_cleanup
  on public.restaurant_files (status, expires_at)
  where status = 'temporary' and deleted_at is null;

create or replace function public.set_restaurant_files_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_restaurant_files_updated_at
  on public.restaurant_files;

create trigger trg_restaurant_files_updated_at
before update on public.restaurant_files
for each row
execute function public.set_restaurant_files_updated_at();

create or replace function public.restaurant_file_default_expires_at()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'temporary' and new.expires_at is null then
    new.expires_at = now() + interval '14 days';
  end if;

  if new.status <> 'temporary' then
    new.expires_at = null;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_restaurant_file_default_expires_at
  on public.restaurant_files;

create trigger trg_restaurant_file_default_expires_at
before insert or update of status, expires_at
on public.restaurant_files
for each row
execute function public.restaurant_file_default_expires_at();

create or replace function public.restaurant_file_mark_attached(
  p_file_id uuid,
  p_restaurant_id uuid,
  p_linked_type text,
  p_linked_id uuid
)
returns public.restaurant_files
language plpgsql
security definer
set search_path = public
as $$
declare
  v_file public.restaurant_files;
begin
  update public.restaurant_files
  set
    status = 'attached',
    linked_type = p_linked_type,
    linked_id = p_linked_id,
    expires_at = null,
    deleted_at = null
  where id = p_file_id
    and restaurant_id = p_restaurant_id
    and deleted_at is null
  returning * into v_file;

  if v_file.id is null then
    raise exception 'File non trovato o non disponibile.';
  end if;

  return v_file;
end;
$$;

create or replace function public.restaurant_files_cleanup_candidates(
  p_limit integer default 100
)
returns table (
  id uuid,
  restaurant_id uuid,
  storage_bucket text,
  storage_path text,
  original_file_name text,
  expires_at timestamp without time zone
)
language sql
security definer
set search_path = public
as $$
  select
    rf.id,
    rf.restaurant_id,
    rf.storage_bucket,
    rf.storage_path,
    rf.original_file_name,
    rf.expires_at
  from public.restaurant_files rf
  where rf.status = 'temporary'
    and rf.deleted_at is null
    and rf.expires_at is not null
    and rf.expires_at < now()
  order by rf.expires_at asc
  limit greatest(1, least(coalesce(p_limit, 100), 500));
$$;

create or replace function public.restaurant_file_mark_deleted(
  p_file_id uuid,
  p_restaurant_id uuid
)
returns public.restaurant_files
language plpgsql
security definer
set search_path = public
as $$
declare
  v_file public.restaurant_files;
begin
  update public.restaurant_files
  set
    status = 'deleted',
    deleted_at = now()
  where id = p_file_id
    and restaurant_id = p_restaurant_id
    and deleted_at is null
  returning * into v_file;

  if v_file.id is null then
    raise exception 'File non trovato o già eliminato.';
  end if;

  return v_file;
end;
$$;

alter table public.restaurant_files enable row level security;

drop policy if exists restaurant_files_select_members
  on public.restaurant_files;

create policy restaurant_files_select_members
on public.restaurant_files
for select
to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = restaurant_files.restaurant_id
      and (
        rm.auth_user_id = auth.uid()
        or rm.user_id = auth.uid()
      )
  )
);

drop policy if exists restaurant_files_insert_managers
  on public.restaurant_files;

create policy restaurant_files_insert_managers
on public.restaurant_files
for insert
to authenticated
with check (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = restaurant_files.restaurant_id
      and rm.role in ('owner', 'admin', 'manager')
      and (
        rm.auth_user_id = auth.uid()
        or rm.user_id = auth.uid()
      )
  )
);

drop policy if exists restaurant_files_update_managers
  on public.restaurant_files;

create policy restaurant_files_update_managers
on public.restaurant_files
for update
to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = restaurant_files.restaurant_id
      and rm.role in ('owner', 'admin', 'manager')
      and (
        rm.auth_user_id = auth.uid()
        or rm.user_id = auth.uid()
      )
  )
)
with check (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = restaurant_files.restaurant_id
      and rm.role in ('owner', 'admin', 'manager')
      and (
        rm.auth_user_id = auth.uid()
        or rm.user_id = auth.uid()
      )
  )
);

drop policy if exists restaurant_files_delete_managers
  on public.restaurant_files;

create policy restaurant_files_delete_managers
on public.restaurant_files
for delete
to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = restaurant_files.restaurant_id
      and rm.role in ('owner', 'admin', 'manager')
      and (
        rm.auth_user_id = auth.uid()
        or rm.user_id = auth.uid()
      )
  )
);

drop policy if exists restaurant_files_storage_select_members
  on storage.objects;

create policy restaurant_files_storage_select_members
on storage.objects
for select
to authenticated
using (
  bucket_id = 'restaurant-files'
  and exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id::text = (storage.foldername(name))[1]
      and (
        rm.auth_user_id = auth.uid()
        or rm.user_id = auth.uid()
      )
  )
);

drop policy if exists restaurant_files_storage_insert_managers
  on storage.objects;

create policy restaurant_files_storage_insert_managers
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'restaurant-files'
  and exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id::text = (storage.foldername(name))[1]
      and rm.role in ('owner', 'admin', 'manager')
      and (
        rm.auth_user_id = auth.uid()
        or rm.user_id = auth.uid()
      )
  )
);

drop policy if exists restaurant_files_storage_update_managers
  on storage.objects;

create policy restaurant_files_storage_update_managers
on storage.objects
for update
to authenticated
using (
  bucket_id = 'restaurant-files'
  and exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id::text = (storage.foldername(name))[1]
      and rm.role in ('owner', 'admin', 'manager')
      and (
        rm.auth_user_id = auth.uid()
        or rm.user_id = auth.uid()
      )
  )
)
with check (
  bucket_id = 'restaurant-files'
  and exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id::text = (storage.foldername(name))[1]
      and rm.role in ('owner', 'admin', 'manager')
      and (
        rm.auth_user_id = auth.uid()
        or rm.user_id = auth.uid()
      )
  )
);

drop policy if exists restaurant_files_storage_delete_managers
  on storage.objects;

create policy restaurant_files_storage_delete_managers
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'restaurant-files'
  and exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id::text = (storage.foldername(name))[1]
      and rm.role in ('owner', 'admin', 'manager')
      and (
        rm.auth_user_id = auth.uid()
        or rm.user_id = auth.uid()
      )
  )
);

comment on table public.restaurant_files is
  'Metadati allegati ristorante. Il file fisico vive in Supabase Storage nel bucket restaurant-files.';

comment on column public.restaurant_files.status is
  'temporary = file caricato ma non collegato; attached = collegato a menu/evento/preventivo; archived = storico; deleted = rimosso logicamente.';

comment on column public.restaurant_files.expires_at is
  'Scadenza automatica dei file temporanei non collegati. La pulizia fisica avviene tramite job/API che rimuove anche l’oggetto Storage.';
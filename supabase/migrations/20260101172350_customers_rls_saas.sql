-- customers_rls_saas.sql
-- SaaS multi-tenant RLS via membership table (no custom claims)

begin;

-- Needed for gen_random_uuid() in some setups (usually already enabled in Supabase)
create extension if not exists pgcrypto;

-- =========================================================
-- Helper functions (SECURITY DEFINER) to avoid RLS recursion
-- =========================================================

create or replace function public.is_restaurant_member(rid uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = rid
      and rm.user_id = auth.uid()
  );
$$;

create or replace function public.has_restaurant_role(rid uuid, roles text[])
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = rid
      and rm.user_id = auth.uid()
      and rm.role = any(roles)
  );
$$;

create or replace function public.customer_belongs_to_restaurant(customer_id uuid, rid uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from public.customers c
    where c.id = customer_id
      and c.restaurant_id = rid
  );
$$;

grant execute on function public.is_restaurant_member(uuid) to authenticated;
grant execute on function public.has_restaurant_role(uuid, text[]) to authenticated;
grant execute on function public.customer_belongs_to_restaurant(uuid, uuid) to authenticated;


-- =========================================================
-- restaurant_members RLS
-- =========================================================

alter table public.restaurant_members enable row level security;

drop policy if exists rm_select_tenant on public.restaurant_members;
create policy rm_select_tenant
on public.restaurant_members
for select
to authenticated
using (public.is_restaurant_member(restaurant_id));

drop policy if exists rm_insert_admin on public.restaurant_members;
create policy rm_insert_admin
on public.restaurant_members
for insert
to authenticated
with check (public.has_restaurant_role(restaurant_id, array['owner','admin']));

drop policy if exists rm_update_admin on public.restaurant_members;
create policy rm_update_admin
on public.restaurant_members
for update
to authenticated
using (public.has_restaurant_role(restaurant_id, array['owner','admin']))
with check (public.has_restaurant_role(restaurant_id, array['owner','admin']));

drop policy if exists rm_delete_admin on public.restaurant_members;
create policy rm_delete_admin
on public.restaurant_members
for delete
to authenticated
using (public.has_restaurant_role(restaurant_id, array['owner','admin']));

-- =========================================================
-- customers RLS
-- =========================================================

alter table public.customers enable row level security;

drop policy if exists customers_select_tenant on public.customers;
create policy customers_select_tenant
on public.customers
for select
to authenticated
using (public.is_restaurant_member(restaurant_id));

drop policy if exists customers_insert_roles on public.customers;
create policy customers_insert_roles
on public.customers
for insert
to authenticated
with check (
  public.has_restaurant_role(restaurant_id, array['owner','admin','manager','marketing'])
);

drop policy if exists customers_update_roles on public.customers;
create policy customers_update_roles
on public.customers
for update
to authenticated
using (
  public.has_restaurant_role(restaurant_id, array['owner','admin','manager','marketing'])
)
with check (
  public.has_restaurant_role(restaurant_id, array['owner','admin','manager','marketing'])
);

drop policy if exists customers_delete_admin on public.customers;
create policy customers_delete_admin
on public.customers
for delete
to authenticated
using (
  public.has_restaurant_role(restaurant_id, array['owner','admin'])
);

-- =========================================================
-- reservations RLS (coerente con customer_id tenant-aware)
-- =========================================================

alter table public.reservations enable row level security;

drop policy if exists reservations_select_tenant on public.reservations;
create policy reservations_select_tenant
on public.reservations
for select
to authenticated
using (public.is_restaurant_member(restaurant_id));

drop policy if exists reservations_insert_roles on public.reservations;
create policy reservations_insert_roles
on public.reservations
for insert
to authenticated
with check (
  public.has_restaurant_role(restaurant_id, array['owner','admin','manager'])
  and (customer_id is null or public.customer_belongs_to_restaurant(customer_id, restaurant_id))
);

drop policy if exists reservations_update_roles on public.reservations;
create policy reservations_update_roles
on public.reservations
for update
to authenticated
using (
  public.has_restaurant_role(restaurant_id, array['owner','admin','manager'])
)
with check (
  public.has_restaurant_role(restaurant_id, array['owner','admin','manager'])
  and (customer_id is null or public.customer_belongs_to_restaurant(customer_id, restaurant_id))
);

drop policy if exists reservations_delete_admin on public.reservations;
create policy reservations_delete_admin
on public.reservations
for delete
to authenticated
using (
  public.has_restaurant_role(restaurant_id, array['owner','admin'])
);

commit;

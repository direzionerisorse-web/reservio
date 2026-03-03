-- H0: ops_director_state RLS hardening (tenant-first, fail-closed)
-- NOTE: Questa migrazione è di TRACKING (patch applicata in produzione via SQL Editor).
-- Idempotente.

begin;

alter table public.ops_director_state enable row level security;
alter table public.ops_director_state force row level security;

drop policy if exists "ods_insert_member" on public.ops_director_state;
drop policy if exists "ods_update_member" on public.ops_director_state;
drop policy if exists "ods_delete_member" on public.ops_director_state;

create policy "ods_insert_member"
on public.ops_director_state
for insert
with check (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = ops_director_state.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

create policy "ods_update_member"
on public.ops_director_state
for update
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = ops_director_state.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = ops_director_state.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

create policy "ods_delete_member"
on public.ops_director_state
for delete
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = ops_director_state.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

commit;
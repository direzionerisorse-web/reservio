begin;

-- Replace permissive FOR ALL policies so DELETE has an explicit role gate.

drop policy if exists "customers_modify_own_tenant" on public.customers;
drop policy if exists "reservations_by_restaurant" on public.reservations;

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
      and (rm.auth_user_id = auth.uid() or rm.user_id = auth.uid())
      and rm.role = any(roles)
  );
$$;

revoke all on function public.has_restaurant_role(uuid, text[]) from public;
grant execute on function public.has_restaurant_role(uuid, text[])
  to authenticated, service_role;

drop policy if exists "waiting_list_by_restaurant" on public.waiting_list;
drop policy if exists "waiting_list_member_select" on public.waiting_list;
drop policy if exists "waiting_list_operator_insert" on public.waiting_list;
drop policy if exists "waiting_list_operator_update" on public.waiting_list;
drop policy if exists "waiting_list_operator_delete" on public.waiting_list;

create policy "waiting_list_member_select"
on public.waiting_list for select to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()));

create policy "waiting_list_operator_insert"
on public.waiting_list for insert to authenticated
with check (
  public.has_restaurant_role(restaurant_id, array['owner','admin','manager','staff'])
);

create policy "waiting_list_operator_update"
on public.waiting_list for update to authenticated
using (
  public.has_restaurant_role(restaurant_id, array['owner','admin','manager','staff'])
)
with check (
  public.has_restaurant_role(restaurant_id, array['owner','admin','manager','staff'])
);

create policy "waiting_list_operator_delete"
on public.waiting_list for delete to authenticated
using (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']));

drop policy if exists "events_member_all" on public.events;
drop policy if exists "events_member_select" on public.events;
drop policy if exists "events_operator_insert" on public.events;
drop policy if exists "events_operator_update" on public.events;
drop policy if exists "events_operator_delete" on public.events;

create policy "events_member_select"
on public.events for select to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()));

create policy "events_operator_insert"
on public.events for insert to authenticated
with check (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']));

create policy "events_operator_update"
on public.events for update to authenticated
using (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']))
with check (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']));

create policy "events_operator_delete"
on public.events for delete to authenticated
using (public.has_restaurant_role(restaurant_id, array['owner','admin']));

drop policy if exists "event_bookings_member_all" on public.event_bookings;
drop policy if exists "event_bookings_operator_insert" on public.event_bookings;
drop policy if exists "event_bookings_operator_update" on public.event_bookings;
drop policy if exists "event_bookings_operator_delete" on public.event_bookings;

create policy "event_bookings_operator_insert"
on public.event_bookings for insert to authenticated
with check (
  public.has_restaurant_role(restaurant_id, array['owner','admin','manager','staff'])
);

create policy "event_bookings_operator_update"
on public.event_bookings for update to authenticated
using (
  public.has_restaurant_role(restaurant_id, array['owner','admin','manager','staff'])
)
with check (
  public.has_restaurant_role(restaurant_id, array['owner','admin','manager','staff'])
);

create policy "event_bookings_operator_delete"
on public.event_bookings for delete to authenticated
using (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']));

drop policy if exists "event_inquiries_member_all" on public.event_inquiries;
drop policy if exists "event_inquiries_member_select" on public.event_inquiries;
drop policy if exists "event_inquiries_operator_update" on public.event_inquiries;
drop policy if exists "event_inquiries_operator_delete" on public.event_inquiries;

create policy "event_inquiries_member_select"
on public.event_inquiries for select to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()));

create policy "event_inquiries_operator_update"
on public.event_inquiries for update to authenticated
using (
  public.has_restaurant_role(restaurant_id, array['owner','admin','manager','staff'])
)
with check (
  public.has_restaurant_role(restaurant_id, array['owner','admin','manager','staff'])
);

create policy "event_inquiries_operator_delete"
on public.event_inquiries for delete to authenticated
using (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']));

drop policy if exists "table_occupancy_by_restaurant" on public.table_occupancy;
drop policy if exists "to_select_member" on public.table_occupancy;
drop policy if exists "to_write_member" on public.table_occupancy;
drop policy if exists "table_occupancy_member_select" on public.table_occupancy;
drop policy if exists "table_occupancy_operator_insert" on public.table_occupancy;
drop policy if exists "table_occupancy_operator_update" on public.table_occupancy;
drop policy if exists "table_occupancy_operator_delete" on public.table_occupancy;

create policy "table_occupancy_member_select"
on public.table_occupancy for select to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()));

create policy "table_occupancy_operator_insert"
on public.table_occupancy for insert to authenticated
with check (
  public.has_restaurant_role(restaurant_id, array['owner','admin','manager','staff'])
);

create policy "table_occupancy_operator_update"
on public.table_occupancy for update to authenticated
using (
  public.has_restaurant_role(restaurant_id, array['owner','admin','manager','staff'])
)
with check (
  public.has_restaurant_role(restaurant_id, array['owner','admin','manager','staff'])
);

create policy "table_occupancy_operator_delete"
on public.table_occupancy for delete to authenticated
using (public.has_restaurant_role(restaurant_id, array['owner','admin','manager']));

commit;

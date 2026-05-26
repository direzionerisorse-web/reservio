drop policy if exists phone_call_audits_write_member on public.phone_call_audits;
drop policy if exists phone_call_audits_insert_manager on public.phone_call_audits;
drop policy if exists phone_call_audits_update_manager on public.phone_call_audits;
drop policy if exists phone_call_audits_delete_manager on public.phone_call_audits;

create policy phone_call_audits_insert_manager
on public.phone_call_audits
for insert
to authenticated
with check (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = phone_call_audits.restaurant_id
      and (rm.auth_user_id = auth.uid() or rm.user_id = auth.uid())
      and lower(coalesce(rm.role, '')) in ('owner', 'admin', 'manager')
  )
);

create policy phone_call_audits_update_manager
on public.phone_call_audits
for update
to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = phone_call_audits.restaurant_id
      and (rm.auth_user_id = auth.uid() or rm.user_id = auth.uid())
      and lower(coalesce(rm.role, '')) in ('owner', 'admin', 'manager')
  )
)
with check (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = phone_call_audits.restaurant_id
      and (rm.auth_user_id = auth.uid() or rm.user_id = auth.uid())
      and lower(coalesce(rm.role, '')) in ('owner', 'admin', 'manager')
  )
);

create policy phone_call_audits_delete_manager
on public.phone_call_audits
for delete
to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = phone_call_audits.restaurant_id
      and (rm.auth_user_id = auth.uid() or rm.user_id = auth.uid())
      and lower(coalesce(rm.role, '')) in ('owner', 'admin', 'manager')
  )
);

drop policy if exists phone_call_audit_events_insert_member on public.phone_call_audit_events;
drop policy if exists phone_call_audit_events_insert_manager on public.phone_call_audit_events;

create policy phone_call_audit_events_insert_manager
on public.phone_call_audit_events
for insert
to authenticated
with check (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = phone_call_audit_events.restaurant_id
      and (rm.auth_user_id = auth.uid() or rm.user_id = auth.uid())
      and lower(coalesce(rm.role, '')) in ('owner', 'admin', 'manager')
  )
);


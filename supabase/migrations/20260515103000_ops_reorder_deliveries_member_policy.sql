-- 20260515103000_ops_reorder_deliveries_member_policy.sql
-- Align reorder center visibility with restaurant membership variants.

alter table public.ops_reorder_deliveries enable row level security;

grant select, insert, update, delete on table public.ops_reorder_deliveries to authenticated;

drop policy if exists ops_reorder_deliveries_select on public.ops_reorder_deliveries;
create policy ops_reorder_deliveries_select
on public.ops_reorder_deliveries
for select
to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = ops_reorder_deliveries.restaurant_id
      and (
        rm.auth_user_id = auth.uid()
        or rm.user_id = auth.uid()
      )
  )
);

drop policy if exists ops_reorder_deliveries_write on public.ops_reorder_deliveries;
create policy ops_reorder_deliveries_write
on public.ops_reorder_deliveries
for all
to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = ops_reorder_deliveries.restaurant_id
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
    where rm.restaurant_id = ops_reorder_deliveries.restaurant_id
      and (
        rm.auth_user_id = auth.uid()
        or rm.user_id = auth.uid()
      )
  )
);

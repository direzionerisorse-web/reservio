-- Service orders: allow authenticated users to read delivery summaries through RLS.
-- The page /admin/service-orders reads only non-token summary fields from the browser.
-- RLS policy keeps rows tenant-scoped via restaurant membership.

alter table public.ops_service_order_deliveries enable row level security;

grant select on table public.ops_service_order_deliveries to authenticated;

drop policy if exists ops_service_order_deliveries_select
  on public.ops_service_order_deliveries;

create policy ops_service_order_deliveries_select
on public.ops_service_order_deliveries
for select
to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = ops_service_order_deliveries.restaurant_id
      and (
        rm.auth_user_id = auth.uid()
        or rm.user_id = auth.uid()
      )
  )
);

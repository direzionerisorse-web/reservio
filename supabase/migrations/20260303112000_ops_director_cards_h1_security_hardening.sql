-- H1.2: ops_director_cards security hardening (tenant-first, fail-closed)
-- NOTE: Applied in PROD via SQL Editor. This migration is TRACKING + idempotent.

begin;

-- RLS strict
alter table public.ops_director_cards enable row level security;
alter table public.ops_director_cards force row level security;

-- Grants: lock down anon
revoke all privileges on table public.ops_director_cards from anon;

-- Grants: authenticated minimal (read + update only status fields)
revoke all privileges on table public.ops_director_cards from authenticated;
grant select on table public.ops_director_cards to authenticated;
grant update (status, updated_at) on table public.ops_director_cards to authenticated;

-- Policy: membership-first update (status updates only via grants)
drop policy if exists ops_director_cards_update_status on public.ops_director_cards;

create policy ops_director_cards_update_status
on public.ops_director_cards
for update
to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = ops_director_cards.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = ops_director_cards.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

commit;
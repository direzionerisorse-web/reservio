-- 20260101171500_patch_restaurant_members_user_id.sql
-- Compatibility patch: some migrations expect restaurant_members.user_id

alter table public.restaurant_members
  add column if not exists user_id uuid;

-- Backfill from auth_user_id if present
update public.restaurant_members
set user_id = auth_user_id
where user_id is null;

-- If you ever insert with user_id only, keep auth_user_id aligned too
update public.restaurant_members
set auth_user_id = user_id
where auth_user_id is null and user_id is not null;

create index if not exists restaurant_members_user_id_idx
  on public.restaurant_members (user_id);

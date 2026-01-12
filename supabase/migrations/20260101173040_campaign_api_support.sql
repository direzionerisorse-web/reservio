begin;

-- 1) Ensure customer marketing fields exist (safe, idempotent)
alter table public.customers
  add column if not exists marketing_consent boolean not null default false;

alter table public.customers
  add column if not exists tags text[] null;

-- 2) Campaign tables
create table if not exists public.email_campaigns (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  created_by uuid null references auth.users(id) on delete set null,
  subject text not null,
  message text not null,
  only_consented boolean not null default true,
  tags text[] null,
  sent_count int not null default 0,
  failed_count int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.email_campaign_recipients (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.email_campaigns(id) on delete cascade,
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  customer_id uuid null references public.customers(id) on delete set null,
  email text not null,
  status text not null default 'sent' check (status in ('sent','failed','skipped')),
  error text null,
  sent_at timestamptz not null default now()
);

create index if not exists email_campaigns_restaurant_id_idx
  on public.email_campaigns(restaurant_id, created_at desc);

create index if not exists email_campaign_recipients_campaign_id_idx
  on public.email_campaign_recipients(campaign_id);

create index if not exists email_campaign_recipients_restaurant_id_idx
  on public.email_campaign_recipients(restaurant_id, sent_at desc);

-- 3) RLS for campaign tables
alter table public.email_campaigns enable row level security;
alter table public.email_campaign_recipients enable row level security;

drop policy if exists email_campaigns_select_tenant on public.email_campaigns;
create policy email_campaigns_select_tenant
on public.email_campaigns
for select
to authenticated
using (public.is_restaurant_member(restaurant_id));

drop policy if exists email_campaigns_write_roles on public.email_campaigns;
create policy email_campaigns_write_roles
on public.email_campaigns
for all
to authenticated
using (public.has_restaurant_role(restaurant_id, array['owner','admin','manager','marketing']))
with check (public.has_restaurant_role(restaurant_id, array['owner','admin','manager','marketing']));

drop policy if exists email_campaign_recipients_select_tenant on public.email_campaign_recipients;
create policy email_campaign_recipients_select_tenant
on public.email_campaign_recipients
for select
to authenticated
using (public.is_restaurant_member(restaurant_id));

drop policy if exists email_campaign_recipients_write_roles on public.email_campaign_recipients;
create policy email_campaign_recipients_write_roles
on public.email_campaign_recipients
for all
to authenticated
using (public.has_restaurant_role(restaurant_id, array['owner','admin','manager','marketing']))
with check (public.has_restaurant_role(restaurant_id, array['owner','admin','manager','marketing']));

commit;

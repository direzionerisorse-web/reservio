-- N.web.provider_quota.1
-- Monthly provider usage ledger for Nora web search.
-- Counts real provider attempts so Brave/Tavily/etc. can be capped by env quota.

begin;

create extension if not exists pgcrypto;

create table if not exists public.nora_web_provider_usage (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  month_key text not null,
  policy_lane text not null,
  policy_domain text not null,
  risk_level text not null,
  query_hash text not null,
  attempted boolean not null default true,
  success boolean not null default false,
  result_count integer not null default 0,
  latency_ms integer not null default 0,
  error_code text,
  created_at timestamptz not null default now()
);

create index if not exists nora_web_provider_usage_month_provider_idx
  on public.nora_web_provider_usage (month_key, provider, created_at desc);

create index if not exists nora_web_provider_usage_month_idx
  on public.nora_web_provider_usage (month_key, created_at desc);

create index if not exists nora_web_provider_usage_domain_idx
  on public.nora_web_provider_usage (policy_domain, month_key, created_at desc);

alter table public.nora_web_provider_usage enable row level security;

comment on table public.nora_web_provider_usage is
  'Global server-side usage ledger for Nora web providers. It records provider attempts for quota control and must not contain tenant-private content or raw user questions.';

comment on column public.nora_web_provider_usage.query_hash is
  'Stable hash of the normalized provider query; raw query text is intentionally not stored.';

commit;

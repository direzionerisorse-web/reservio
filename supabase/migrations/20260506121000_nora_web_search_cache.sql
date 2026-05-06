-- N.web.cache.db.1
-- Persistent cache for Nora public web-source lookups.
-- Stores only safe global public search sources, never tenant data or final answers.

begin;

create extension if not exists pgcrypto;

create table if not exists public.nora_web_search_cache (
  id uuid primary key default gen_random_uuid(),
  cache_key text not null unique,
  scope text not null default 'global_public'
    check (scope in ('global_public')),
  normalized_query text not null,
  provider text,
  policy_lane text not null,
  policy_domain text not null,
  risk_level text not null,
  preferred_source_type text,
  source_count integer not null default 0,
  sources jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null,
  hit_count integer not null default 0,
  last_hit_at timestamptz,
  last_provider_at timestamptz,
  last_provider_latency_ms integer,
  review_status text not null default 'cache'
    check (review_status in ('cache', 'candidate', 'reviewed', 'rejected')),
  promoted_source_id uuid
);

create index if not exists nora_web_search_cache_lookup_idx
  on public.nora_web_search_cache (cache_key, expires_at);

create index if not exists nora_web_search_cache_domain_idx
  on public.nora_web_search_cache (policy_domain, expires_at);

create index if not exists nora_web_search_cache_review_idx
  on public.nora_web_search_cache (review_status, policy_domain, updated_at desc);

alter table public.nora_web_search_cache enable row level security;

comment on table public.nora_web_search_cache is
  'Global public cache for Nora external web source lookups. It must not contain tenant data, private customer data, final assistant answers, governed labor truth or promoted restaurant procedures.';

comment on column public.nora_web_search_cache.sources is
  'Normalized public source cards: title, url, snippet, provider and source type. No tenant-private content.';

commit;

-- N.web.knowledge_candidate.1
-- Review queue for reusable public web-source bundles.
-- These are candidates only: not tenant procedures, not final Nora answers,
-- not governed labor truth, and not automatically citable as internal rules.

begin;

create extension if not exists pgcrypto;

create table if not exists public.nora_web_knowledge_candidates (
  id uuid primary key default gen_random_uuid(),
  candidate_key text not null unique,
  cache_key text not null,
  topic text not null,
  policy_domain text not null,
  policy_lane text not null,
  risk_level text not null,
  candidate_kind text not null,
  title text not null,
  summary text,
  source_count integer not null default 0,
  source_urls jsonb not null default '[]'::jsonb,
  source_titles jsonb not null default '[]'::jsonb,
  source_payload jsonb not null default '[]'::jsonb,
  review_status text not null default 'candidate'
    check (review_status in ('candidate', 'reviewed', 'rejected', 'superseded')),
  reviewer_note text,
  promoted_source_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_seen_at timestamptz,
  seen_count integer not null default 1
);

create index if not exists nora_web_knowledge_candidates_cache_idx
  on public.nora_web_knowledge_candidates (cache_key);

create index if not exists nora_web_knowledge_candidates_review_idx
  on public.nora_web_knowledge_candidates (review_status, policy_domain, updated_at desc);

create index if not exists nora_web_knowledge_candidates_topic_idx
  on public.nora_web_knowledge_candidates (policy_domain, candidate_kind, last_seen_at desc);

alter table public.nora_web_knowledge_candidates enable row level security;

comment on table public.nora_web_knowledge_candidates is
  'Global public review queue for Nora web-source bundles. Rows are candidates only and must not be treated as tenant procedures, final answers, governed labor truth or promoted internal rules.';

comment on column public.nora_web_knowledge_candidates.source_payload is
  'Normalized public source cards connected to a reusable web lookup. No tenant-private content.';

commit;

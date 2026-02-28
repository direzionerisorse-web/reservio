-- Enterprise 2030: tenant-first + fallback global + only active
-- Patch mirata: match_ai_docs (RPC used by /api/ai/query)

create or replace function public.match_ai_docs(
  query_embedding public.vector,
  match_threshold double precision,
  match_count integer
)
returns table(id bigint, title text, content text, similarity double precision)
language sql
stable
as $$
  select
    d.id,
    d.title,
    d.content,
    1 - (e.embedding <=> query_embedding) as similarity
  from public.ai_embeddings e
  join public.ai_docs d on d.id = e.doc_id
  where
    d.is_active = true
    and (
      d.restaurant_id = public.current_restaurant_id()
      or d.restaurant_id is null
    )
    and (
      e.restaurant_id = public.current_restaurant_id()
      or e.restaurant_id is null
    )
    -- Hardening anti-contaminazione: embedding e doc devono essere nello stesso scope
    and e.restaurant_id is not distinct from d.restaurant_id
    and (1 - (e.embedding <=> query_embedding)) > match_threshold
  order by
    (d.restaurant_id is null) asc,   -- tenant-first, poi global
    similarity desc
  limit match_count;
$$;
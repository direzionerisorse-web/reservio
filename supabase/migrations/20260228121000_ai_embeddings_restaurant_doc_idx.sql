-- Enterprise 2030: performance index for tenant-first embeddings lookups
create index if not exists ai_embeddings_restaurant_doc_idx
on public.ai_embeddings (restaurant_id, doc_id);
with j as (
  insert into public.ops_memory_jobs (restaurant_id, source_type, source_ref, status)
  values ('64291b96-82e5-4c7f-a5d2-4b2a10e06eaf', 'manual_test', null, 'queued')
  returning id
)
insert into public.ops_memory_items
  (restaurant_id, source_job_id, scope, kind, category, title, summary, service_date, time_start, importance, confidence)
select
  '64291b96-82e5-4c7f-a5d2-4b2a10e06eaf',
  j.id,
  x.scope,
  x.kind,
  x.category,
  x.title,
  x.summary,
  x.service_date,
  x.time_start,
  x.importance,
  x.confidence
from j
cross join (values
  ('service','issue','issue','Coda lunga 20:30','Coda lunga alle 20:30, servono 1 runner in più','2026-01-26'::date,'2026-01-26T20:30:00Z'::timestamptz,8,0.8),
  ('staff','action_item','action_item','Briefing dolci','Ricordare upsell dolci e controllo allergeni','2026-01-26'::date,'2026-01-26T18:00:00Z'::timestamptz,6,0.7),
  ('restaurant','note','note','Picco Fronte Bar','Picco prenotazioni in Fronte Bar, migliorare assegnazione','2026-01-25'::date,'2026-01-25T19:45:00Z'::timestamptz,5,0.6)
) as x(scope, kind, category, title, summary, service_date, time_start, importance, confidence);

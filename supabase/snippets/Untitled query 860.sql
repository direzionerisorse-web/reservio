select period, period_start, summary, stats, updated_at
from public.ops_memory_rollups
where restaurant_id='64291b96-82e5-4c7f-a5d2-4b2a10e06eaf'
order by period_start desc, period asc
limit 20;

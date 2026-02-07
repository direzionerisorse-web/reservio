select column_name, data_type, is_nullable
from information_schema.columns
where table_schema='public' and table_name='ops_memory_jobs'
order by ordinal_position;

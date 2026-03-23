alter table public.ops_departments
add column if not exists haccp_enabled boolean;

update public.ops_departments
set haccp_enabled = true
where haccp_enabled is null;

alter table public.ops_departments
alter column haccp_enabled set default true;

alter table public.ops_departments
alter column haccp_enabled set not null;
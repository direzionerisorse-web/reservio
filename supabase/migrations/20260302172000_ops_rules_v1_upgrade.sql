-- 20260302172000_ops_rules_v1_upgrade.sql
-- Enterprise 2030 → Director 2050
-- Upgrade: introduce ops_rules_v1 + ops_rule_executions_v1 (tables) WITHOUT touching legacy view public.ops_rules
-- Also seeds HACCP signal-driven rules into ops_rules_v1 (tenant-specific).
-- Idempotent: safe creates + constraints checks + policy drops.

begin;

-- ---------------------------------------------------------
-- 0) Extensions (safe)
-- ---------------------------------------------------------
create extension if not exists pgcrypto;

-- ---------------------------------------------------------
-- 1) Tables: ops_rules_v1
-- ---------------------------------------------------------
create table if not exists public.ops_rules_v1 (
  id bigserial primary key,
  restaurant_id uuid null, -- null = GLOBAL (shared)
  section text not null,   -- es: 'haccp.checklist.opening', 'operativo.tavoli'
  rule_type text not null, -- threshold | checklist | material | time_step | escalation | learning | forecast_adjustment | automation_trigger
  title text not null,
  description text null,

  -- Versioning / activation
  version int not null default 1,
  is_active boolean not null default true,

  -- Ordering & behavior
  priority int not null default 0, -- higher = more important
  execution_mode text not null default 'suggest_only', -- suggest_only | auto_with_confirmation | auto_execute

  -- Machine-friendly contracts
  conditions jsonb not null default '{}'::jsonb,
  actions jsonb not null default '[]'::jsonb,

  -- Governance / learning metadata
  source text null,                 -- manual | learned | suggested
  learning_status text null,        -- in_test | active | paused (optional)
  confidence numeric null,          -- 0..1 (optional)

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Constraints (safe add)
do $$
begin
  -- rule_type check
  if not exists (
    select 1 from pg_constraint
    where conname = 'ops_rules_v1_rule_type_check'
      and conrelid = 'public.ops_rules_v1'::regclass
  ) then
    alter table public.ops_rules_v1
      add constraint ops_rules_v1_rule_type_check
      check (
        rule_type = any (array[
          'threshold',
          'checklist',
          'material',
          'time_step',
          'escalation',
          'learning',
          'forecast_adjustment',
          'automation_trigger'
        ])
      );
  end if;

  -- execution_mode check
  if not exists (
    select 1 from pg_constraint
    where conname = 'ops_rules_v1_execution_mode_check'
      and conrelid = 'public.ops_rules_v1'::regclass
  ) then
    alter table public.ops_rules_v1
      add constraint ops_rules_v1_execution_mode_check
      check (execution_mode = any (array['suggest_only','auto_with_confirmation','auto_execute']));
  end if;

  -- confidence check (optional)
  if not exists (
    select 1 from pg_constraint
    where conname = 'ops_rules_v1_confidence_check'
      and conrelid = 'public.ops_rules_v1'::regclass
  ) then
    alter table public.ops_rules_v1
      add constraint ops_rules_v1_confidence_check
      check (confidence is null or (confidence >= 0 and confidence <= 1));
  end if;
end $$;

-- Indices
create index if not exists ops_rules_v1_restaurant_active_idx
  on public.ops_rules_v1 (restaurant_id, is_active, priority desc, created_at desc);

create index if not exists ops_rules_v1_restaurant_section_idx
  on public.ops_rules_v1 (restaurant_id, section);

create index if not exists ops_rules_v1_restaurant_type_idx
  on public.ops_rules_v1 (restaurant_id, rule_type);

create index if not exists ops_rules_v1_global_active_idx
  on public.ops_rules_v1 (is_active, priority desc, created_at desc)
  where restaurant_id is null;

-- Optional hard dedupe per tenant + section + title
create unique index if not exists ops_rules_v1_tenant_section_title_uniq
  on public.ops_rules_v1 (restaurant_id, section, title)
  where restaurant_id is not null;

create unique index if not exists ops_rules_v1_global_section_title_uniq
  on public.ops_rules_v1 (section, title)
  where restaurant_id is null;

-- ---------------------------------------------------------
-- 2) Tables: ops_rule_executions_v1
-- ---------------------------------------------------------
create table if not exists public.ops_rule_executions_v1 (
  id bigserial primary key,
  restaurant_id uuid not null, -- ALWAYS tenant-specific for executions
  rule_id bigint not null references public.ops_rules_v1(id) on delete restrict,

  status text not null default 'planned', -- planned | executed | skipped | failed
  mode_used text not null default 'suggest_only', -- suggest_only | auto_with_confirmation | auto_execute
  action_type text null, -- convenience: top-level action name
  dedupe_key text null,  -- optional: prevent repeats for same scenario

  context jsonb not null default '{}'::jsonb,
  result jsonb not null default '{}'::jsonb,
  error_text text null,

  executed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'ops_rule_exec_v1_status_check'
      and conrelid = 'public.ops_rule_executions_v1'::regclass
  ) then
    alter table public.ops_rule_executions_v1
      add constraint ops_rule_exec_v1_status_check
      check (status = any (array['planned','executed','skipped','failed']));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'ops_rule_exec_v1_mode_used_check'
      and conrelid = 'public.ops_rule_executions_v1'::regclass
  ) then
    alter table public.ops_rule_executions_v1
      add constraint ops_rule_exec_v1_mode_used_check
      check (mode_used = any (array['suggest_only','auto_with_confirmation','auto_execute']));
  end if;
end $$;

create index if not exists ops_rule_exec_v1_restaurant_time_idx
  on public.ops_rule_executions_v1 (restaurant_id, executed_at desc);

create index if not exists ops_rule_exec_v1_rule_time_idx
  on public.ops_rule_executions_v1 (rule_id, executed_at desc);

create unique index if not exists ops_rule_exec_v1_restaurant_dedupe_uniq
  on public.ops_rule_executions_v1 (restaurant_id, dedupe_key)
  where dedupe_key is not null;

-- ---------------------------------------------------------
-- 3) updated_at triggers (safe)
-- ---------------------------------------------------------
create or replace function public.ops_rules_v1_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end $$;

create or replace function public.ops_rule_exec_v1_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end $$;

do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'trg_ops_rules_v1_touch_updated_at') then
    create trigger trg_ops_rules_v1_touch_updated_at
    before update on public.ops_rules_v1
    for each row execute function public.ops_rules_v1_touch_updated_at();
  end if;

  if not exists (select 1 from pg_trigger where tgname = 'trg_ops_rule_exec_v1_touch_updated_at') then
    create trigger trg_ops_rule_exec_v1_touch_updated_at
    before update on public.ops_rule_executions_v1
    for each row execute function public.ops_rule_exec_v1_touch_updated_at();
  end if;
end $$;

-- ---------------------------------------------------------
-- 4) RLS (membership-first, fail-closed)
-- ---------------------------------------------------------
alter table public.ops_rules_v1 enable row level security;
alter table public.ops_rule_executions_v1 enable row level security;

drop policy if exists ops_rules_v1_select_members on public.ops_rules_v1;
drop policy if exists ops_rules_v1_insert_members on public.ops_rules_v1;
drop policy if exists ops_rules_v1_update_members on public.ops_rules_v1;

drop policy if exists ops_rule_exec_v1_select_members on public.ops_rule_executions_v1;
drop policy if exists ops_rule_exec_v1_insert_members on public.ops_rule_executions_v1;

-- SELECT: tenant rules visible to members; GLOBAL visible to any authenticated member (of any restaurant)
create policy ops_rules_v1_select_members
on public.ops_rules_v1
for select
to authenticated
using (
  (
    restaurant_id is not null and
    exists (
      select 1 from public.restaurant_members rm
      where rm.restaurant_id = ops_rules_v1.restaurant_id
        and rm.auth_user_id = auth.uid()
    )
  )
  or
  (
    restaurant_id is null and
    exists (
      select 1 from public.restaurant_members rm
      where rm.auth_user_id = auth.uid()
    )
  )
);

-- INSERT/UPDATE: only privileged roles on tenant rules
create policy ops_rules_v1_insert_members
on public.ops_rules_v1
for insert
to authenticated
with check (
  restaurant_id is not null and
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = ops_rules_v1.restaurant_id
      and rm.auth_user_id = auth.uid()
      and rm.role in ('owner','admin','manager','director','super_admin')
  )
);

create policy ops_rules_v1_update_members
on public.ops_rules_v1
for update
to authenticated
using (
  restaurant_id is not null and
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = ops_rules_v1.restaurant_id
      and rm.auth_user_id = auth.uid()
      and rm.role in ('owner','admin','manager','director','super_admin')
  )
)
with check (
  restaurant_id is not null and
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = ops_rules_v1.restaurant_id
      and rm.auth_user_id = auth.uid()
      and rm.role in ('owner','admin','manager','director','super_admin')
  )
);

-- EXECUTIONS SELECT: members can read their tenant executions
create policy ops_rule_exec_v1_select_members
on public.ops_rule_executions_v1
for select
to authenticated
using (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = ops_rule_executions_v1.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

-- EXECUTIONS INSERT: privileged members (service role always allowed anyway)
create policy ops_rule_exec_v1_insert_members
on public.ops_rule_executions_v1
for insert
to authenticated
with check (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = ops_rule_executions_v1.restaurant_id
      and rm.auth_user_id = auth.uid()
      and rm.role in ('owner','admin','manager','director','super_admin')
  )
);

-- ---------------------------------------------------------
-- 5) Seed HACCP rules into ops_rules_v1 (tenant-specific)
-- ---------------------------------------------------------
do $$
declare
  rid uuid := '64291b96-82e5-4c7f-a5d2-4b2a10e06eaf';
begin
  -- Opening checklist at service start
  insert into public.ops_rules_v1 (
    restaurant_id, section, rule_type, title, description,
    version, is_active, priority, execution_mode,
    conditions, actions, source
  )
  select
    rid,
    'haccp.checklist.opening',
    'checklist',
    'HACCP: Checklist Apertura (inizio servizio)',
    'Quando inizia il servizio, la checklist di apertura deve risultare completata. Se manca: avviso + card.',
    1, true, 95, 'suggest_only',
    jsonb_build_object(
      'kind','checklist_required',
      'checklist_code','opening',
      'trigger', jsonb_build_object('signal','service_started','strategy','auto','manual_override_allowed',true),
      'window', jsonb_build_object('scope','today_local'),
      'severity','warn',
      'dedupe', jsonb_build_object('key_template','haccp:opening:missing:{rid}:{local_date}','ttl_minutes',360)
    ),
    jsonb_build_array(
      jsonb_build_object('type','create_decision_card','level','warn','title','Checklist Apertura HACCP non completata','message','Completa la checklist di apertura prima di partire.','tags',jsonb_build_array('haccp','apertura','checklist')),
      jsonb_build_object('type','notify','channel','telegram','level','warn','message','HACCP: manca Checklist Apertura (inizio servizio).')
    ),
    'manual'
  where not exists (
    select 1 from public.ops_rules_v1
    where restaurant_id = rid
      and section = 'haccp.checklist.opening'
      and title = 'HACCP: Checklist Apertura (inizio servizio)'
  );

  -- Temps checklist at service start (critical)
  insert into public.ops_rules_v1 (
    restaurant_id, section, rule_type, title, description,
    version, is_active, priority, execution_mode,
    conditions, actions, source
  )
  select
    rid,
    'haccp.checklist.temps_daily',
    'checklist',
    'HACCP: Temperature Giornaliere (da registrare)',
    'Quando parte il servizio, le temperature devono risultare registrate. Se mancano: alert critico + card.',
    1, true, 98, 'suggest_only',
    jsonb_build_object(
      'kind','checklist_required',
      'checklist_code','temps_daily',
      'trigger', jsonb_build_object('signal','service_started','strategy','auto','manual_override_allowed',true),
      'window', jsonb_build_object('scope','today_local'),
      'severity','critical',
      'dedupe', jsonb_build_object('key_template','haccp:temps:missing:{rid}:{local_date}','ttl_minutes',240)
    ),
    jsonb_build_array(
      jsonb_build_object('type','create_decision_card','level','critical','title','Temperature HACCP non registrate','message','Registra le temperature e indica azioni correttive se fuori range.','tags',jsonb_build_array('haccp','temperature','critico')),
      jsonb_build_object('type','notify','channel','telegram','level','critical','message','HACCP: Temperature non registrate oggi. Compila la checklist Temperature Giornaliere.')
    ),
    'manual'
  where not exists (
    select 1 from public.ops_rules_v1
    where restaurant_id = rid
      and section = 'haccp.checklist.temps_daily'
      and title = 'HACCP: Temperature Giornaliere (da registrare)'
  );

  -- Closing checklist at service end
  insert into public.ops_rules_v1 (
    restaurant_id, section, rule_type, title, description,
    version, is_active, priority, execution_mode,
    conditions, actions, source
  )
  select
    rid,
    'haccp.checklist.closing',
    'checklist',
    'HACCP: Checklist Chiusura (fine servizio)',
    'Quando finisce il servizio, la checklist di chiusura deve risultare completata. Se manca: avviso + card.',
    1, true, 92, 'suggest_only',
    jsonb_build_object(
      'kind','checklist_required',
      'checklist_code','closing',
      'trigger', jsonb_build_object('signal','service_ended','strategy','auto','manual_override_allowed',true),
      'window', jsonb_build_object('scope','today_local'),
      'severity','warn',
      'dedupe', jsonb_build_object('key_template','haccp:closing:missing:{rid}:{local_date}','ttl_minutes',720)
    ),
    jsonb_build_array(
      jsonb_build_object('type','create_decision_card','level','warn','title','Checklist Chiusura HACCP non completata','message','Chiudi il servizio in sicurezza: pulizie, conservazione, rifiuti.','tags',jsonb_build_array('haccp','chiusura','checklist')),
      jsonb_build_object('type','notify','channel','telegram','level','warn','message','HACCP: manca Checklist Chiusura (fine servizio).')
    ),
    'manual'
  where not exists (
    select 1 from public.ops_rules_v1
    where restaurant_id = rid
      and section = 'haccp.checklist.closing'
      and title = 'HACCP: Checklist Chiusura (fine servizio)'
  );

end $$;

commit;
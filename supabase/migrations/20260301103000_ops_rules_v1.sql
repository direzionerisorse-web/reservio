-- 20260301103000_ops_rules_v1.sql
-- Enterprise 2030 → Director 2050
-- D2.4: ops_rules + ops_rule_executions (tenant-first + fallback global) + guard-rails auto-exec
-- Idempotent by design (safe creates + if not exists + trigger checks)

-- ─────────────────────────────────────────────────────────────
-- PRECHECK: ops_rules may be a VIEW (legacy). In that case, skip all TABLE-only ops_rules ops.
-- relkind: 'r' = table, 'v' = view, etc.
-- ─────────────────────────────────────────────────────────────
do $$
declare
  rk text;
begin
  select c.relkind::text
    into rk
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname = 'ops_rules';

  if rk is null then
    raise notice 'ops_rules does not exist yet (will create table).';
  elsif rk <> 'r' then
    raise notice 'ops_rules exists but is not a table (relkind=%). This migration will skip legacy ops_rules table operations.', rk;
  else
    raise notice 'ops_rules is a table. Applying legacy ops_rules operations.';
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────
-- 0) Tables: ops_rules
-- ─────────────────────────────────────────────────────────────
do $$
declare
  rk text;
begin
  select c.relkind::text
    into rk
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname = 'ops_rules';

  -- Create ops_rules only if missing (or already a table). If it's a view, do nothing.
  if rk is null then
    execute $sql$
      create table if not exists public.ops_rules (
        id bigserial primary key,
        restaurant_id uuid null, -- null = GLOBAL (shared)
        section text not null,   -- es: 'haccp.check_inizio_servizio', 'operativo.tavoli'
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
        learning_status text null,        -- in_test | active | paused (optional; only meaningful for learning)
        confidence numeric null,          -- 0..1 (optional)

        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
    $sql$;
  elsif rk = 'r' then
    -- Table already exists: nothing to do here.
    null;
  else
    -- View or other: skip
    null;
  end if;
end $$;

-- Constraints (SAFE + VIEW-PROOF)
do $$
declare
  rk text;
begin
  select c.relkind::text
    into rk
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname = 'ops_rules';

  if rk = 'r' then
    -- rule_type check
    if not exists (
      select 1 from pg_constraint
      where conname = 'ops_rules_rule_type_check'
        and conrelid = 'public.ops_rules'::regclass
    ) then
      execute $sql$
        alter table public.ops_rules
          add constraint ops_rules_rule_type_check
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
      $sql$;
    end if;

    -- execution_mode check
    if not exists (
      select 1 from pg_constraint
      where conname = 'ops_rules_execution_mode_check'
        and conrelid = 'public.ops_rules'::regclass
    ) then
      execute $sql$
        alter table public.ops_rules
          add constraint ops_rules_execution_mode_check
          check (execution_mode = any (array['suggest_only','auto_with_confirmation','auto_execute']));
      $sql$;
    end if;

    -- confidence check (optional)
    if not exists (
      select 1 from pg_constraint
      where conname = 'ops_rules_confidence_check'
        and conrelid = 'public.ops_rules'::regclass
    ) then
      execute $sql$
        alter table public.ops_rules
          add constraint ops_rules_confidence_check
          check (confidence is null or (confidence >= 0 and confidence <= 1));
      $sql$;
    end if;
  else
    raise notice 'Skipping ops_rules constraints: ops_rules is not a table (relkind=%)', coalesce(rk,'NULL');
  end if;
end $$;

-- Indices (SAFE + VIEW-PROOF)
do $$
declare
  rk text;
begin
  select c.relkind::text
    into rk
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname = 'ops_rules';

  if rk = 'r' then
    execute $sql$
      create index if not exists ops_rules_restaurant_active_idx
        on public.ops_rules (restaurant_id, is_active, priority desc, created_at desc);
    $sql$;

    execute $sql$
      create index if not exists ops_rules_restaurant_section_idx
        on public.ops_rules (restaurant_id, section);
    $sql$;

    execute $sql$
      create index if not exists ops_rules_restaurant_type_idx
        on public.ops_rules (restaurant_id, rule_type);
    $sql$;

    execute $sql$
      create index if not exists ops_rules_global_active_idx
        on public.ops_rules (is_active, priority desc, created_at desc)
        where restaurant_id is null;
    $sql$;

    -- Optional hard dedupe per tenant + section + title (prevents accidental duplicates)
    execute $sql$
      create unique index if not exists ops_rules_tenant_section_title_uniq
        on public.ops_rules (restaurant_id, section, title)
        where restaurant_id is not null;
    $sql$;

    execute $sql$
      create unique index if not exists ops_rules_global_section_title_uniq
        on public.ops_rules (section, title)
        where restaurant_id is null;
    $sql$;
  else
    raise notice 'Skipping ops_rules indices: ops_rules is not a table (relkind=%)', coalesce(rk,'NULL');
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────
-- 1) Tables: ops_rule_executions (tracking + learning loop)
--    NOTE: Depends on ops_rules TABLE (FK). If ops_rules is a VIEW, skip.
-- ─────────────────────────────────────────────────────────────
do $$
declare
  rk text;
begin
  select c.relkind::text
    into rk
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname = 'ops_rules';

  if rk = 'r' then
    execute $sql$
      create table if not exists public.ops_rule_executions (
        id bigserial primary key,
        restaurant_id uuid not null, -- ALWAYS tenant-specific for executions
        rule_id bigint not null references public.ops_rules(id) on delete restrict,

        status text not null default 'planned', -- planned | executed | skipped | failed
        mode_used text not null default 'suggest_only', -- suggest_only | auto_with_confirmation | auto_execute
        action_type text null, -- convenience: top-level action name
        dedupe_key text null,  -- optional: prevent repeats for same scenario

        -- payloads (machine-friendly, safe to keep minimal)
        context jsonb not null default '{}'::jsonb, -- snapshot summary, conditions matched, etc.
        result jsonb not null default '{}'::jsonb,  -- what happened, ids created, errors, etc.
        error_text text null,

        executed_at timestamptz not null default now(),
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
    $sql$;

    -- Constraints on executions
    if not exists (
      select 1 from pg_constraint
      where conname = 'ops_rule_executions_status_check'
        and conrelid = 'public.ops_rule_executions'::regclass
    ) then
      execute $sql$
        alter table public.ops_rule_executions
          add constraint ops_rule_executions_status_check
          check (status = any (array['planned','executed','skipped','failed']));
      $sql$;
    end if;

    if not exists (
      select 1 from pg_constraint
      where conname = 'ops_rule_executions_mode_used_check'
        and conrelid = 'public.ops_rule_executions'::regclass
    ) then
      execute $sql$
        alter table public.ops_rule_executions
          add constraint ops_rule_executions_mode_used_check
          check (mode_used = any (array['suggest_only','auto_with_confirmation','auto_execute']));
      $sql$;
    end if;

    -- Indices on executions
    execute $sql$
      create index if not exists ops_rule_exec_restaurant_time_idx
        on public.ops_rule_executions (restaurant_id, executed_at desc);
    $sql$;

    execute $sql$
      create index if not exists ops_rule_exec_rule_time_idx
        on public.ops_rule_executions (rule_id, executed_at desc);
    $sql$;

    -- Optional dedupe (per tenant): prevents repeated auto-execs on same scenario
    execute $sql$
      create unique index if not exists ops_rule_exec_restaurant_dedupe_uniq
        on public.ops_rule_executions (restaurant_id, dedupe_key)
        where dedupe_key is not null;
    $sql$;
  else
    raise notice 'Skipping ops_rule_executions: ops_rules is not a table (relkind=%)', coalesce(rk,'NULL');
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────
-- 2) updated_at triggers (safe)
-- ─────────────────────────────────────────────────────────────
create or replace function public.ops_rules_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end $$;

create or replace function public.ops_rule_executions_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end $$;

do $$
declare
  rk text;
begin
  select c.relkind::text
    into rk
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname = 'ops_rules';

  if rk = 'r' then
    if not exists (select 1 from pg_trigger where tgname = 'trg_ops_rules_touch_updated_at') then
      execute $sql$
        create trigger trg_ops_rules_touch_updated_at
        before update on public.ops_rules
        for each row execute function public.ops_rules_touch_updated_at();
      $sql$;
    end if;
  else
    raise notice 'Skipping ops_rules updated_at trigger: ops_rules is not a table (relkind=%)', coalesce(rk,'NULL');
  end if;

  -- executions trigger only if table exists
  if to_regclass('public.ops_rule_executions') is not null then
    if not exists (select 1 from pg_trigger where tgname = 'trg_ops_rule_executions_touch_updated_at') then
      execute $sql$
        create trigger trg_ops_rule_executions_touch_updated_at
        before update on public.ops_rule_executions
        for each row execute function public.ops_rule_executions_touch_updated_at();
      $sql$;
    end if;
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────
-- 3) RLS (tenant-first + fallback global)
--    NOTE: global rules are readable to authenticated users who are members of at least one restaurant.
--    Writes to global rules are intentionally NOT allowed via RLS (service role only).
-- ─────────────────────────────────────────────────────────────
do $$
declare
  rk text;
begin
  select c.relkind::text
    into rk
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname = 'ops_rules';

  if rk = 'r' then
    execute 'alter table public.ops_rules enable row level security;';
  else
    raise notice 'Skipping ops_rules RLS: ops_rules is not a table (relkind=%)', coalesce(rk,'NULL');
  end if;

  if to_regclass('public.ops_rule_executions') is not null then
    execute 'alter table public.ops_rule_executions enable row level security;';
  end if;
end $$;

-- Drop policies if exist (idempotent) + Create policies (ONLY if underlying tables exist)
do $$
declare
  rk text;
begin
  select c.relkind::text
    into rk
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname = 'ops_rules';

  if rk = 'r' then
    -- Drop policies if exist
    execute 'drop policy if exists ops_rules_select_members on public.ops_rules;';
    execute 'drop policy if exists ops_rules_insert_members on public.ops_rules;';
    execute 'drop policy if exists ops_rules_update_members on public.ops_rules;';

    -- SELECT: members can read tenant rules; members (of any restaurant) can read GLOBAL rules
    execute $sql$
      create policy ops_rules_select_members
      on public.ops_rules
      for select
      to authenticated
      using (
        (
          restaurant_id is not null and
          exists (
            select 1 from public.restaurant_members rm
            where rm.restaurant_id = ops_rules.restaurant_id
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
    $sql$;

    -- INSERT/UPDATE: only for tenant rules (restaurant_id NOT NULL) and for privileged member roles.
    execute $sql$
      create policy ops_rules_insert_members
      on public.ops_rules
      for insert
      to authenticated
      with check (
        restaurant_id is not null and
        exists (
          select 1 from public.restaurant_members rm
          where rm.restaurant_id = ops_rules.restaurant_id
            and rm.auth_user_id = auth.uid()
            and rm.role in ('owner','admin','manager','director','super_admin')
        )
      );
    $sql$;

    execute $sql$
      create policy ops_rules_update_members
      on public.ops_rules
      for update
      to authenticated
      using (
        restaurant_id is not null and
        exists (
          select 1 from public.restaurant_members rm
          where rm.restaurant_id = ops_rules.restaurant_id
            and rm.auth_user_id = auth.uid()
            and rm.role in ('owner','admin','manager','director','super_admin')
        )
      )
      with check (
        restaurant_id is not null and
        exists (
          select 1 from public.restaurant_members rm
          where rm.restaurant_id = ops_rules.restaurant_id
            and rm.auth_user_id = auth.uid()
            and rm.role in ('owner','admin','manager','director','super_admin')
        )
      );
    $sql$;
  else
    raise notice 'Skipping ops_rules policies: ops_rules is not a table (relkind=%)', coalesce(rk,'NULL');
  end if;

  if to_regclass('public.ops_rule_executions') is not null then
    -- Drop policies if exist
    execute 'drop policy if exists ops_rule_executions_select_members on public.ops_rule_executions;';
    execute 'drop policy if exists ops_rule_executions_insert_members on public.ops_rule_executions;';

    -- EXECUTIONS: members can read their tenant executions
    execute $sql$
      create policy ops_rule_executions_select_members
      on public.ops_rule_executions
      for select
      to authenticated
      using (
        exists (
          select 1 from public.restaurant_members rm
          where rm.restaurant_id = ops_rule_executions.restaurant_id
            and rm.auth_user_id = auth.uid()
        )
      );
    $sql$;

    -- EXECUTIONS INSERT:
    execute $sql$
      create policy ops_rule_executions_insert_members
      on public.ops_rule_executions
      for insert
      to authenticated
      with check (
        exists (
          select 1 from public.restaurant_members rm
          where rm.restaurant_id = ops_rule_executions.restaurant_id
            and rm.auth_user_id = auth.uid()
            and rm.role in ('owner','admin','manager','director','super_admin')
        )
      );
    $sql$;
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────
-- 4) Guard-rails note (DB-level)
--    Auto-exec safety is enforced by allowlisting action_type in application logic.
--    DB stores mode, but runtime MUST fail-closed on unknown action types.
-- ─────────────────────────────────────────────────────────────
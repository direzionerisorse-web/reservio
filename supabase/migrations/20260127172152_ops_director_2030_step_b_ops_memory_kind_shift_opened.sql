do $$
declare
  v_def text;
  v_expr text;
begin
  -- prende la definizione attuale della constraint
  select pg_get_constraintdef(c.oid)
  into v_def
  from pg_constraint c
  where c.conname = 'ops_memory_items_kind_check'
    and c.conrelid = 'public.ops_memory_items'::regclass;

  if v_def is null then
    raise notice 'Constraint ops_memory_items_kind_check not found, skipping.';
    return;
  end if;

  -- se già include shift_opened, non fare nulla
  if position('shift_opened' in v_def) > 0 then
    raise notice 'Constraint already includes shift_opened, skipping.';
    return;
  end if;

  -- estrai l’espressione dentro CHECK (...)
  select (regexp_match(v_def, '^CHECK \((.*)\)$'))[1]
  into v_expr;

  if v_expr is null then
    raise exception 'Cannot parse constraint definition: %', v_def;
  end if;

  -- rimpiazza la constraint: (vecchia_regola) OR kind='shift_opened'
  execute 'alter table public.ops_memory_items drop constraint ops_memory_items_kind_check';

  execute format(
    'alter table public.ops_memory_items add constraint ops_memory_items_kind_check check ((%s) OR (kind = %L))',
    v_expr,
    'shift_opened'
  );

end $$;

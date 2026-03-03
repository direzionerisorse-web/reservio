-- H2: ops_memory_items write guardrails (enterprise)
-- - service_role can write anything
-- - members can insert only manual kinds: briefing/debrief/shift_opened
-- - updates restricted to service_role (append-only for users)

do $$
begin
  if exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'ops_memory_items'
  ) then
    -- INSERT policy
    execute 'drop policy if exists ops_memory_items_insert on public.ops_memory_items';
    execute $p$
      create policy ops_memory_items_insert
      on public.ops_memory_items
      for insert
      to authenticated
      with check (
        (auth.role() = 'service_role')
        or
        (is_restaurant_member(restaurant_id, auth.uid()) and kind in ('briefing','debrief','shift_opened'))
      )
    $p$;

    -- UPDATE policy
    execute 'drop policy if exists ops_memory_items_update on public.ops_memory_items';
    execute $p$
      create policy ops_memory_items_update
      on public.ops_memory_items
      for update
      to authenticated
      using (auth.role() = 'service_role')
      with check (auth.role() = 'service_role')
    $p$;
  end if;
end $$;
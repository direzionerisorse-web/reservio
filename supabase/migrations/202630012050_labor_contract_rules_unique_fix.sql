-- N.labor.rules.1 import readiness
-- The first natural unique index was too narrow for multiple clauses in the
-- same rule family, for example several paid-leave or disciplinary rows with
-- the same validity window. The stable uniqueness boundary is rule_key.

begin;

drop index if exists public.labor_contract_rules_natural_uidx;

create index if not exists labor_contract_rules_natural_lookup_idx
  on public.labor_contract_rules(
    contract_family,
    rule_type,
    coalesce(level_code, ''),
    coalesce(employment_shape, ''),
    coalesce(valid_from, date '1900-01-01')
  );

commit;

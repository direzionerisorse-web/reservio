-- Add event support to reservations (SaaS enterprise-ready)
-- Safe, additive migration.

alter table public.reservations
  add column if not exists booking_mode text not null default 'service';

alter table public.reservations
  add column if not exists event_type_code text null;

-- Optional: index for analytics & filtering
create index if not exists reservations_booking_mode_idx
  on public.reservations (booking_mode);

create index if not exists reservations_event_type_code_idx
  on public.reservations (event_type_code);

-- Optional: simple check constraint (soft, non-breaking)
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'reservations_booking_mode_chk'
  ) then
    alter table public.reservations
      add constraint reservations_booking_mode_chk
      check (booking_mode in ('service','event'));
  end if;
end $$;

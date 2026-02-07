-- add_extended_status_values (robust / idempotent)
BEGIN;

-- 1) Drop the old constraint if it exists (safe on empty/new DB)
ALTER TABLE public.table_occupancy
  DROP CONSTRAINT IF EXISTS table_occupancy_status_check;

-- 2) Also drop any leftover v2 constraint if it exists (safe if rerun)
ALTER TABLE public.table_occupancy
  DROP CONSTRAINT IF EXISTS table_occupancy_status_check_v2;

-- 3) Create the new canonical constraint name
ALTER TABLE public.table_occupancy
  ADD CONSTRAINT table_occupancy_status_check
  CHECK (
    status IN (
      'available',
      'occupied',
      'arriving',
      'reserved',
      'unavailable',
      'merged',
      'extended_stay'
    )
  );

COMMIT;

-- add_extended_status_values
BEGIN;

ALTER TABLE public.table_occupancy
  ADD CONSTRAINT table_occupancy_status_check_v2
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

ALTER TABLE public.table_occupancy
  DROP CONSTRAINT table_occupancy_status_check;

ALTER TABLE public.table_occupancy
  RENAME CONSTRAINT table_occupancy_status_check_v2
  TO table_occupancy_status_check;

COMMIT;
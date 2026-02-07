alter table public.reservations
  add column if not exists reservation_kind text not null default 'service';

alter table public.reservations
  add column if not exists service_period text null;

-- opzionale ma consigliato: vincoli soft (non bloccare subito se hai dati storici strani)
-- (puoi aggiungerli dopo quando hai pulito i dati)

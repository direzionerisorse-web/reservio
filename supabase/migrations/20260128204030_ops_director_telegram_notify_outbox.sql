-- =========================================================
-- Director 2030 - Telegram notify outbox (SaaS-ready)
-- =========================================================

create table if not exists public.ops_director_notifications (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  channel text not null default 'telegram',
  status text not null default 'queued', -- queued|sent|error
  priority integer not null default 50,

  -- link + dedup
  card_id uuid null,
  dedup_key text null,

  -- payload minimal (NO dati sensibili)
  title text not null default 'Director alert',
  body text not null default '',
  payload jsonb not null default '{}'::jsonb,

  error_message text null,
  sent_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- dedup: evita spam (stessa card stessa notifica)
create unique index if not exists ops_director_notifications_dedup
on public.ops_director_notifications(restaurant_id, channel, dedup_key)
where dedup_key is not null;

-- lookup rapido
create index if not exists ops_director_notifications_queue
on public.ops_director_notifications(status, created_at);

-- RLS: lettura solo membri ristorante (scrittura solo service-role/worker)
alter table public.ops_director_notifications enable row level security;

drop policy if exists ops_director_notifications_read on public.ops_director_notifications;
create policy ops_director_notifications_read
on public.ops_director_notifications
for select
to authenticated
using (is_restaurant_member(restaurant_id));

-- niente insert/update/delete da client
drop policy if exists ops_director_notifications_write on public.ops_director_notifications;

-- Trigger: quando nasce una Director Card "importante", enqueue notifica
create or replace function public.ops_enqueue_telegram_notify_from_card()
returns trigger
language plpgsql
security definer
as $$
declare
  v_dedup text;
  v_title text;
  v_body  text;
begin
  -- solo card "open"
  if (new.status is distinct from 'open') then
    return new;
  end if;

  -- soglia: manda solo se priority >= 80 (regolabile)
  if coalesce(new.priority, 0) < 80 then
    return new;
  end if;

  v_dedup := 'tg:card:' || new.id::text;

  v_title := coalesce(new.title, 'Director alert');
  -- body minimale: niente dati sensibili, solo summary breve
  v_body := coalesce(new.summary, '');

  insert into public.ops_director_notifications (
    restaurant_id, channel, status, priority,
    card_id, dedup_key, title, body, payload
  )
  values (
    new.restaurant_id, 'telegram', 'queued', coalesce(new.priority, 50),
    new.id, v_dedup, v_title, left(v_body, 800),
    jsonb_build_object(
      'card_id', new.id,
      'dedup_key', v_dedup,
      'priority', new.priority
    )
  )
  on conflict (restaurant_id, channel, dedup_key) do nothing;

  return new;
end;
$$;

drop trigger if exists trg_ops_director_cards_notify on public.ops_director_cards;
create trigger trg_ops_director_cards_notify
after insert or update of status, priority on public.ops_director_cards
for each row
execute function public.ops_enqueue_telegram_notify_from_card();

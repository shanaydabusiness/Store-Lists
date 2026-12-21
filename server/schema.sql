-- Store Lists schema. Safe to run on every start (everything is "if not exists").
-- Money is stored in cents; dates as YYYY-MM-DD text so they never shift with time zones.

create table if not exists people (
  name     text primary key,
  bg       text not null,
  fg       text not null,
  position int  not null default 0
);

-- Profile colours: gradients for the dark theme, replacing the original pastels (only where they're unchanged).
update people set bg = 'linear-gradient(135deg, #7d5cff, #bf5af2)', fg = '#ffffff' where name = 'Abram' and bg = '#E8D5F7';
update people set bg = 'linear-gradient(135deg, #12a150, #2fc79a)', fg = '#ffffff' where name = 'Alex' and bg = '#CFE6F8';
update people set bg = 'linear-gradient(135deg, #e6335a, #ff6b8b)', fg = '#ffffff' where name = 'Jaxon' and bg = '#F9D3DD';
update people set bg = 'linear-gradient(135deg, #0a84ff, #40c8e0)', fg = '#ffffff' where name = 'Preston' and bg = '#D9DDFF';
update people set bg = 'linear-gradient(135deg, #e8740c, #ffad33)', fg = '#ffffff' where name = 'Isaac' and bg = '#FCDCC6';

create table if not exists categories (
  id       serial primary key,
  name     text not null unique,
  position int  not null default 0
);

create table if not exists stores (
  id          serial primary key,
  name        text not null,
  category_id int  not null references categories(id) on delete restrict,
  domain      text
);
create unique index if not exists stores_name_lower on stores (lower(name));
-- When a store was added (for the "new" ring). Stores from before this existed stay null = not new.
alter table stores add column if not exists created_at timestamptz;
alter table stores alter column created_at set default now();

create table if not exists photos (
  id         serial primary key,
  mime       text  not null,
  data       bytea not null,
  created_at timestamptz not null default now()
);

create table if not exists orders (
  id           serial primary key,
  store        text not null,
  amount_cents int  not null check (amount_cents > 0),
  ordered_on   text not null check (ordered_on ~ '^\d{4}-\d{2}-\d{2}$'),
  status       text not null,
  person       text not null,
  resolved_on  text check (resolved_on is null or resolved_on ~ '^\d{4}-\d{2}-\d{2}$'),
  rating       int  check (rating between 1 and 5),
  created_at   timestamptz not null default now()
);

-- Statuses: ordered -> shipped -> delivered, or exchange / credited / failed.
-- "returned" was renamed to "credited"; the check is re-made on every start so old databases pick up the new list.
alter table orders drop constraint if exists orders_status_check;
update orders set status = 'credited' where status = 'returned';
alter table orders add constraint orders_status_check
  check (status in ('ordered', 'shipped', 'delivered', 'exchange', 'credited', 'failed'));

create table if not exists plans (
  id         serial primary key,
  store      text not null,
  created_at timestamptz not null default now()
);

create table if not exists plan_items (
  id          serial primary key,
  plan_id     int  not null references plans(id) on delete cascade,
  name        text not null,
  details     text not null default '',
  price_cents int  not null default 0 check (price_cents >= 0),
  link        text not null default '',
  person      text not null,
  photo_id    int  references photos(id) on delete set null,
  liked_by    text[] not null default '{}',
  created_at  timestamptz not null default now()
);

-- Up Next lists belong to a person: one list per person per store, items optional.
-- Lists from before that change had no person; they were cleared (as agreed) rather than guessed.
alter table plans add column if not exists person text;
delete from plans where person is null;
alter table plans alter column person set not null;
create unique index if not exists plans_person_store on plans (person, lower(store));

-- Cached store logos (fetched from Google's favicon service). ok = false means "no usable logo".
create table if not exists logos (
  domain     text primary key,
  mime       text,
  data       bytea,
  ok         boolean not null,
  fetched_at timestamptz not null default now()
);

-- Spending budget per store, keyed by lower-case store name so it carries over to every list for that store.
create table if not exists budgets (
  store_key text primary key,
  cents     int  not null check (cents > 0)
);

create table if not exists meta (
  key   text primary key,
  value text
);

-- Push notifications: one row per phone / browser that turned them on.
-- person = whose device this is (their own changes don't notify it); events = what it wants to hear about.
create table if not exists push_subs (
  id         serial primary key,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  person     text,
  events     text[] not null default '{}',
  origin     text,
  created_at timestamptz not null default now()
);

-- tz: the device's time zone, so stuck-order notifications wait for the morning there.
alter table push_subs add column if not exists tz text;
-- Stuck orders (see server/stale.js) are on by default, including for devices that turned notifications on before
-- they existed: added to every device once.
update push_subs set events = array_append(events, 'stale')
  where not ('stale' = any(events)) and not exists (select 1 from meta where key = 'stale_on');
insert into meta (key, value) values ('stale_on', now()::text) on conflict (key) do nothing;

-- Stuck-order notifications sent: event_id is the step the order was on (a new step starts over),
-- sent_at when the last one went out (another goes out every 7 days while it's still stuck).
create table if not exists stale_alerts (
  order_id int primary key references orders(id) on delete cascade,
  event_id int not null,
  sent_at  timestamptz not null
);

-- Follow-ups: "remind me to reach out about this order". One per order; gone when it's marked done or the order is
-- removed for good (a deleted order's follow-up waits, paused, in case it's restored).
-- due_on is the reminder day; it goes out at each of times ("HH:MM", 1 to 4, 9am unless changed) in tz (the time zone
-- of the phone that set it), only to person's devices. daily: keep reminding every business day until it's done;
-- otherwise one nudge the next business day. reminded: 0 = not yet, 1 = reminding (first on reminded_on),
-- 2 = finished (the nudge went out). last_slot: the last reminder time handled, "YYYY-MM-DD HH:MM" in tz.
create table if not exists follow_ups (
  id          serial primary key,
  order_id    int  not null unique references orders(id) on delete cascade,
  person      text not null,
  note        text not null default '',
  due_on      text not null check (due_on ~ '^\d{4}-\d{2}-\d{2}$'),
  tz          text not null default 'UTC',
  reminded    int  not null default 0,
  reminded_on text,
  created_at  timestamptz not null default now()
);
alter table follow_ups add column if not exists times text not null default '09:00';
alter table follow_ups add column if not exists daily boolean not null default false;
alter table follow_ups add column if not exists last_slot text;
-- Reminders sent before times existed went out at 9am: mark that slot handled so it isn't sent again
update follow_ups set last_slot = reminded_on || ' 09:00' where reminded >= 1 and last_slot is null and reminded_on is not null;

-- Order history: one row per status an order reached, with the date it happened (the tracker).
-- The first step is always Ordered, on the order date. on_date is null only for steps from before history was kept
-- whose date wasn't recorded. rating: how the store handled that step (Exchange, Fulfilled, Failed).
create table if not exists order_events (
  id         serial primary key,
  order_id   int  not null references orders(id) on delete cascade,
  status     text not null,
  on_date    text check (on_date is null or on_date ~ '^\d{4}-\d{2}-\d{2}$'),
  rating     int  check (rating between 1 and 5),
  created_at timestamptz not null default now()
);
create index if not exists order_events_order on order_events (order_id, id);

-- Updates: what people did, shown to everyone else since they last looked. actor = who did it (the person picked on
-- their device). Each row points at what it's about; when that goes (an order deleted, a status change undone,
-- a store removed), the update goes with it. person = who a follow-up is for.
create table if not exists activity (
  id         serial primary key,
  kind       text not null check (kind in ('order', 'status', 'store', 'next', 'follow')),
  actor      text,
  order_id   int references orders(id) on delete cascade,
  event_id   int references order_events(id) on delete cascade,
  store_id   int references stores(id) on delete cascade,
  plan_id    int references plans(id) on delete cascade,
  person     text,
  created_at timestamptz not null default now()
);
create index if not exists activity_created on activity (created_at);

-- Deleted orders: hidden everywhere at once, kept 30 days in Recently Deleted (with their steps, follow-up and
-- updates untouched), then removed for good by the daily cleanup. deleted_by = who deleted it (the person picked on
-- that device), shown in Recently Deleted.
alter table orders add column if not exists deleted_at timestamptz;
alter table orders add column if not exists deleted_by text;
create index if not exists orders_deleted on orders (deleted_at) where deleted_at is not null;

-- One-off notifications (seasonal, follow-up reminders): one row per message per device, written before sending,
-- so no device gets the same message twice and a temporary failure is retried. See server/delivery.js for the states.
create table if not exists push_deliveries (
  key        text not null,
  sub_id     int  not null,
  state      text not null check (state in ('pending', 'sending', 'accepted', 'retry', 'failed', 'gone', 'unknown')),
  attempts   int  not null default 0,
  payload    text not null,
  until_at   timestamptz not null,
  next_at    timestamptz,
  ctx        text,
  detail     text,
  updated_at timestamptz not null default now(),
  primary key (key, sub_id)
);
create index if not exists push_deliveries_open on push_deliveries (state, next_at) where state in ('pending', 'sending', 'retry');

-- Four more members (December 2026): Caleb, Kadyn, Simon and Logan, added once to the store's own list (the one with
-- Preston on it; the made-up demo list is left alone), each with their own colour and no orders. The meta key keeps
-- it from ever running again (even if one of them is later removed by hand), and the name (the primary key) keeps a
-- duplicate out either way. A new database gets them from seed-data.js instead.
insert into people (name, bg, fg, position)
select v.name, v.bg, v.fg, v.pos
from (values
  ('Caleb', 'linear-gradient(135deg, #c99a06, #f2cc4f)', '#1c1c1e', 5),
  ('Kadyn', 'linear-gradient(135deg, #b8139f, #ee5fd0)', '#ffffff', 6),
  ('Simon', 'linear-gradient(135deg, #55606e, #a3adba)', '#ffffff', 7),
  ('Logan', 'linear-gradient(135deg, #4f8a10, #a6d94a)', '#1c1c1e', 8)
) as v(name, bg, fg, pos)
where exists (select 1 from people where name = 'Preston')
  and not exists (select 1 from meta where key = 'people_2027_01')
  and not exists (select 1 from people p where lower(p.name) = lower(v.name))
on conflict do nothing;
insert into meta (key, value) select 'people_2027_01', now()::text
where exists (select 1 from people where name = 'Preston') on conflict (key) do nothing;

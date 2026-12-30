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
-- whose date wasn't recorded. rating: how the store handled that step (Exchange, Kept, Failed).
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
-- A note about the order (what to remember about the store), for everyone to read. Null: none.
alter table orders add column if not exists note text;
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

-- ---------------- Private access (Phase 1B): see server/auth.js and ACCESS.md ----------------
-- Every person gets a permanent number (id): invitations, devices and later profile features point at it. Orders,
-- lists and follow-ups keep pointing at the name, as they always have, so a person's name is never changed; a
-- display name or nickname (Profiles 2.0) will be a separate column. role: one owner, everyone else a member.
-- suspended_at: paused by the owner (their devices stop working until they're reactivated; nothing is deleted).
alter table people add column if not exists id serial;
create unique index if not exists people_id on people (id);
create unique index if not exists people_name_lower on people (lower(name));
alter table people add column if not exists role text not null default 'member';
alter table people drop constraint if exists people_role_check;
alter table people add constraint people_role_check check (role in ('owner', 'member'));
create unique index if not exists people_one_owner on people (role) where role = 'owner';
alter table people add column if not exists suspended_at timestamptz;
alter table people add column if not exists created_at timestamptz;
update people set role = 'owner' where name = 'Preston' and not exists (select 1 from people where role = 'owner');

-- Caleb, Kadyn, Simon and Logan were added on 21 December 2026, before this (the block above). They get their
-- ids here like everyone else; created_at stays empty for everyone who was on the list before it existed.

-- Invitations: single use, for one person, expire after 7 days. Only a hash of the link's secret is kept.
create table if not exists invites (
  id         serial primary key,
  person_id  int  not null references people(id),
  token_hash text not null unique,
  created_by int  references people(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at    timestamptz,
  device_id  int,
  revoked_at timestamptz
);

-- Signed-in devices: any number per person. Only a hash of the device's secret (its cookie) is kept. label is a short
-- description like "iPhone · Safari"; via: invite, code (6-digit code from another device) or recovery (owner).
create table if not exists devices (
  id           serial primary key,
  person_id    int  not null references people(id),
  token_hash   text not null unique,
  label        text not null default '',
  via          text not null,
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  revoked_at   timestamptz
);
create index if not exists devices_person on devices (person_id);

-- 6-digit codes to sign in another device of the same person (10 minutes, single use).
create table if not exists pair_codes (
  id         serial primary key,
  person_id  int  not null references people(id),
  device_id  int  not null references devices(id),
  code_hash  text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at    timestamptz
);

-- Manage Store › Activity: invitations, devices, members, orders, access. actor_id null = not signed in.
-- Kept a year. order_id isn't linked, so the history stays when an order is removed for good.
create table if not exists admin_log (
  id        serial primary key,
  at        timestamptz not null default now(),
  actor_id  int references people(id),
  device_id int references devices(id) on delete set null,
  action    text not null,
  person_id int references people(id),
  order_id  int,
  detail    text
);
create index if not exists admin_log_at on admin_log (at);

-- Which signed-in device a notification subscription belongs to (null: turned on before sign-in, or never signed in).
alter table push_subs add column if not exists device_id int references devices(id) on delete set null;
-- Who added an order and who deleted it, when they were signed in (null for everything before, never guessed).
alter table orders add column if not exists created_by_id int references people(id);
alter table orders add column if not exists deleted_by_id int references people(id);

-- ---------------- Profiles 2.0 (Squad Phase 2): see PROFILES.md ----------------
-- One row per person who has changed their profile; no row = the default look (their colours and initials).
-- A person's account name (people.name) never changes: orders, filters and history keep using it. display_name is
-- only for Squad and profiles. display_key is its comparison form (public/cosmetics.js nameKey), unique, so two
-- people can't use the same name. theme, accent and frame are ids from public/cosmetics.js. version goes up by one
-- with each save, so a save made from an out-of-date copy (another device saved first) is noticed.
create table if not exists profiles (
  person_id    int primary key references people(id),
  display_name text,
  display_key  text,
  pronouns     text,
  bio          text,
  theme        text,
  accent       text,
  frame        text,
  picture_id   int,
  banner_id    int,
  version      int not null default 1,
  updated_at   timestamptz not null default now(),
  updated_by   int references people(id)
);
create unique index if not exists profiles_display_key on profiles (display_key) where display_key is not null;

-- Profile pictures and banners: their own table rather than photos, so photos' clean-up of unused list photos
-- (including in an older version of the app, if it's ever deployed again) can't remove them. Each is kept only
-- while a profile points at it: a replaced or removed image is deleted in the same transaction as the change.
create table if not exists profile_photos (
  id         serial primary key,
  person_id  int not null references people(id),
  slot       text not null check (slot in ('picture', 'banner')),
  mime       text not null,
  data       bytea not null,
  bytes      int not null,
  created_at timestamptz not null default now()
);

-- ---------------- Where's my money? (server/money.js) ----------------
-- loans: one person's running balance to the owner. person is a member's name, or anyone's (a friend who isn't on the
-- list). cleared: paid off. A person has at most one that isn't. loan_entries: what they owe and what they've paid.
create table if not exists loans (
  id         serial primary key,
  person     text not null,
  cleared    boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index if not exists loans_open on loans (lower(person)) where not cleared;
create table if not exists loan_entries (
  id         serial primary key,
  loan_id    int  not null references loans(id) on delete cascade,
  kind       text not null check (kind in ('owed', 'paid')),
  cents      int  not null check (cents > 0),
  note       text not null default '',
  on_date    text not null check (on_date ~ '^\d{4}-\d{2}-\d{2}$'),
  created_at timestamptz not null default now()
);
create index if not exists loan_entries_loan on loan_entries (loan_id);

-- ---------------- Fits (in Up Next): see server/fits.js ----------------
-- A saved outfit: its photo, who added it (null: one that came with the site, starter = which), and where it's from.
create table if not exists fits (
  id         serial primary key,
  name       text not null,
  person     text,
  photo_id   int  not null references photos(id),
  link       text not null default '',
  starter    text unique,
  created_at timestamptz not null default now()
);
-- One piece of it. options: every place to buy it that was found, best first (server/fit-finder.js). pick: the chosen
-- option's id, pick_cents its price. x, y: where it is on the photo, in percent. state: finding, done or failed.
create table if not exists fit_pieces (
  id         serial primary key,
  fit_id     int  not null references fits(id) on delete cascade,
  label      text not null,
  details    text not null default '',
  seen       jsonb not null default '{}',
  x          real,
  y          real,
  options    jsonb not null default '[]',
  pick       text,
  pick_cents int,
  state      text not null default 'done' check (state in ('finding', 'done', 'failed')),
  checked_at timestamptz
);
-- someone swapped to this pick themselves: looking the piece up again keeps it
alter table fit_pieces add column if not exists chosen boolean not null default false;
create index if not exists fit_pieces_fit on fit_pieces (fit_id, id);
-- Each paid lookup (reading a photo, searching again), for the daily limits.
create table if not exists fit_uses (
  id         serial primary key,
  person     text not null,
  created_at timestamptz not null default now()
);

-- ---------------- Extras (Settings > Extras): see EXTRAS.md ----------------
-- Which extras each person switched on. No row: none, and nothing about them is sent to their devices.
create table if not exists extras (
  person   text primary key,
  packages boolean not null default false,
  tags     boolean not null default false
);
-- Tags on orders. The five that come with it are built in; anyone using Tags can add (and remove) others.
create table if not exists tags (
  id         serial primary key,
  name       text not null,
  color      text not null,
  builtin    boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index if not exists tags_name on tags (lower(name));
insert into tags (name, color, builtin) values ('Contacted', '#409cff', true), ('Following up', '#ff6fa0', true),
  ('Awaiting reply', '#ffb340', true), ('In limbo', '#b48cff', true), ('Refund pending', '#30d158', true)
  on conflict (lower(name)) do nothing;
create table if not exists order_tags (
  order_id   int  not null references orders(id) on delete cascade,
  tag_id     int  not null references tags(id) on delete cascade,
  person     text,
  created_at timestamptz not null default now(),
  primary key (order_id, tag_id)
);
-- A package being tracked (server/packages.js). person: who added it, and who its alerts go to. order_id: null when it
-- stands on its own (then only that person sees it). events: its scans, newest first. Dates and times from the carrier
-- are kept as written (local to where it was scanned).
create table if not exists packages (
  id           serial primary key,
  person       text not null,
  order_id     int references orders(id) on delete cascade,
  number       text not null,
  carrier      text not null default '',
  direction    text not null default 'in' check (direction in ('in', 'out')),
  note         text not null default '',
  alert_out    boolean not null default false,
  alert_done   boolean not null default true,
  alert_late   boolean not null default true,
  remind_days  int,
  tz           text not null default 'UTC',
  tracker_id   text,
  state        text not null default 'pending',
  eta_on       text,
  eta_by       text,
  events       jsonb not null default '[]',
  delivered_on text,
  delivered_at text,
  manual       boolean not null default false,
  problem      text,
  checked_at   timestamptz,
  next_at      timestamptz,
  created_at   timestamptz not null default now()
);
create index if not exists packages_order on packages (order_id);
create index if not exists packages_next on packages (next_at) where next_at is not null;
-- Each alert or reminder already handled, so none is ever sent twice.
create table if not exists package_alerts (
  package_id int  not null references packages(id) on delete cascade,
  key        text not null,
  created_at timestamptz not null default now(),
  primary key (package_id, key)
);
-- Return deadlines (server/returns.js). days: the store's window it was counted from, null when the last day was picked
-- itself. person: who gets the reminders. sent_on: marked as sent back, so the countdown is over.
alter table extras add column if not exists returns boolean not null default false;
create table if not exists return_deadlines (
  order_id   int  primary key references orders(id) on delete cascade,
  person     text not null,
  last_day   text not null check (last_day ~ '^\d{4}-\d{2}-\d{2}$'),
  days       int,
  sent_on    text,
  tz         text not null default 'UTC',
  created_at timestamptz not null default now()
);
create table if not exists return_alerts (
  order_id   int  not null references return_deadlines(order_id) on delete cascade,
  key        text not null,
  created_at timestamptz not null default now(),
  primary key (order_id, key)
);
-- The window last picked for a store: its next order starts with the same one.
create table if not exists store_returns (
  store_key text primary key,
  days      int  not null,
  tz        text not null default 'UTC'
);
-- A return window picked before the order arrived: its countdown starts when it's marked Delivered (server/returns.js).
create table if not exists return_windows (
  order_id int  primary key references orders(id) on delete cascade,
  person   text not null,
  days     int  not null,
  tz       text not null default 'UTC'
);
-- Extras are on for everyone unless a person switches one off (December 26, 2026; they started out off). Once, the first
-- time this runs, everyone who already had a row gets all of them too; after that each person's own choice stays.
alter table extras alter column packages set default true;
alter table extras alter column tags set default true;
alter table extras alter column returns set default true;
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = current_schema() and table_name = 'extras' and column_name = 'started_on') then
    alter table extras add column started_on boolean not null default true;
    update extras set packages = true, tags = true, returns = true;
  end if;
end $$;
-- Each person's own list of tags (server/tags.js). No row: the starting tags are on it, and so are ones made before lists
-- were personal (tags.person is null); a tag someone made since is only on its maker's.
alter table tags add column if not exists person text;
create table if not exists tag_lists (
  person text not null,
  tag_id int not null references tags(id) on delete cascade,
  has    boolean not null,
  primary key (person, tag_id)
);
-- Notes about a store itself (server/store-notes.js). store_key: its name in lower case, like budgets.
-- person_id: who wrote it, when they were signed in.
create table if not exists store_notes (
  id         serial primary key,
  store_key  text not null,
  person     text not null,
  person_id  int,
  note       text not null,
  created_at timestamptz not null default now()
);
create index if not exists store_notes_store on store_notes (store_key);

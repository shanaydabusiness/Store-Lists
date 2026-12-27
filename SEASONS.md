# Seasonal themes

**New Year's is switched on and Christmas is off** (`enabled` in `server/season-config.js`, December 26, 2026). What
follows is how both work when on; the tests, `check:seasons` and `preview:season` switch them on for themselves.

The site has two seasonal themes and one seasonal event. All three switch on and off by themselves, at midnight in
Indianapolis by the **server's** clock, with no deploy and no reload for anyone.

| | On | Off | Details |
|---|---|---|---|
| Christmas: North Pole After Dark | Dec 1, 2026, 12:00 AM | **Dec 26, 2026, 12:00 AM** (all of Dec 25 included) | `CHRISTMAS.md` |
| Store Wrapped 2026 | already on | Dec 26, 2026, 12:00 AM | `WRAPPED.md` |
| New Year's: Grand Midnight (2027 edition) | Dec 26, 2026, 12:00 AM | **Jan 5, 2027, 12:00 AM** | below |

All times are America/Indiana/Indianapolis (UTC−5 for the whole of December and January). New Year's always wins
over Christmas, so the two never run together. Nothing turns on again by itself next year: a new edition needs new
dates, reviewed and deployed on purpose.

## New Year's: what people see

| When | Date line under the logo | Also |
|---|---|---|
| Dec 26–30 | "Saturday, December 26 · 6 days till 2027" (calendar days in Indianapolis) | |
| Dec 31 | "New Year's Eve · 2:14:09 till 2027", every second | |
| Last 10 seconds | | A large gold number each second over a page that slowly dims, with **Skip**. Someone in a sheet, menu, panel or field gets a small "0:07 till 2027" pill instead. |
| Midnight | "Happy New Year!" | The 7-second celebration (below) |
| Jan 1 | "Happy New Year!" | A small greeting card above the stats, with Replay and ✕ |
| Jan 2–4 | "Welcome to 2027" | |
| Jan 5 | The app's own date line | Every decoration, file, setting and countdown is gone. Christmas doesn't come back. |

The look (approved as A3, "Grand Midnight"): black and gold, faint art deco rays, a gold skyline with lit windows,
small still fireworks, a large serif 2027 behind the heading on computers, sparse metallic confetti, two ribbons and a
constellation. The Orders and Up Next headings are gold with an engraved 2027 badge and a light that crosses them
every 14 seconds. The navigation, New Order button, stat cards, store logos, menus, sheets, panels and profiles get
gold accents. Order status colours and the layout don't change.

**The celebration:** gold and champagne fireworks, metallic confetti, "2027" and "Happy New Year!", about 7 seconds,
then the page comes back. **Skip** (or Escape) ends it. Never any sound.
- Once on each device: at midnight if the site is open, otherwise the first time it's opened on January 1. It's saved
  in the device's storage as `ny-2027-celebrated`, so reloading, reopening, navigating and later visits don't repeat it.
- Never over a form: while a sheet, menu, store panel, profile or dialog is open, a field has focus, Up Next has
  unsent text or something is saving, it waits, then plays about half a second after they finish. It is dropped if
  January 1 ends first.
- Skipping the last ten seconds skips the celebration too.
- **Replay:** the greeting card's Replay, or the logo's settings → New Year's theme → Replay (from midnight on).
- **Reduce Motion:** no big numbers (the small pill), no fireworks or confetti; the words fade in and out over 4 s.
- A page asleep since before midnight and woken after January 1 moves straight to "Welcome to 2027" without it.

**Icons:** while it's on, the browser tab (`public/icon-gold.svg`) and notifications on Android and computers
(`public/icon-gold-192.png`, added by `server/push.js` as each is sent) are gold. The installed app's icon stays the
regular one: iPhones only change it by removing and adding the app again, and Chrome asks each person.

**Per device** (logo → settings): New Year's theme **Automatic / Off**. Off shows the regular app on that device
until it ends. While New Year's is on, the Christmas settings aren't shown.

## How it works

- **`server/season-config.js`** is the one place for dates, the edition year, on/off switches and notification
  wording. The server puts every window that hasn't ended, and its own time, into each page
  (`<script id="seasonConfig">`). The page is served `no-cache` and the service worker caches nothing, so every load
  and every reopened home-screen app gets the current windows.
- **`public/season.js`** (always loaded, small) decides which theme is on from that config, using the server's time
  (corrected on every 20-second `/api/state` refresh). A phone with a wrong clock, in another time zone, or asleep
  for days switches at the same moment as everyone else. It loads the theme's files only while it is on.
- **Open pages switch by themselves** at each boundary: a timer set for the exact moment (plus one second), and a
  check whenever the page is seen again (`visibilitychange`, `pageshow`, `focus`) or the server's time is refreshed.
  - New Year's comes and goes in place, without a reload.
  - Christmas can't be taken apart in place, so at midnight on Dec 26 a page still showing it **reloads once,
    quietly, when nobody is in the middle of anything**: no sheet, menu, panel or dialog open, no focused or
    half-filled field, nothing being saved. At most once a minute, so it can't loop.
  - Store Wrapped removes itself in place at the same moment (its own code, `WRAPPED.md`).
- **Changed settings reach open pages:** every `/api/state` refresh carries a short fingerprint of the seasonal
  settings (`x-seasons`). It never changes with the time, only when a deploy changes a switch, a date or the
  edition. A page whose copy differs reloads once, quietly, when idle (once per new fingerprint, so two servers of
  different versions overlapping during a deploy can't keep reloading it). Notification wording doesn't count.
- **Old Christmas choices:** a Christmas On/Off choice saved before Christmas ended is forgotten once it has
  (`xmas-theme` is cleared when its `xmas-theme-at` stamp is older than the end). So "On" from December can't bring
  Christmas back in January. A choice made afterwards still works (the Christmas settings show again only when the
  device has one, or in the next Christmas window).
- **`public/newyear/newyear.js`** draws the scenery once as a still SVG and redraws it only when the width or the
  view changes. While idle the only motion is a few CSS twinkles and the heading's light every 14 seconds. The date
  line ticks once a minute (once a second on Dec 31). Nothing runs while the page is hidden; it catches up when seen
  again. The celebration uses one canvas that is emptied and removed when it ends.
- **No backend work:** no new service, table or job. The two notifications are a clock comparison once a minute on
  the existing server, with database work only on their two days (below).

## Notifications

Two, to every device with notifications on (whatever kinds it chose), set in `server/season-config.js`:

| Key | Window (Indianapolis) | Title | Body | Tapping it |
|---|---|---|---|---|
| `newyear_2027_countdown` | Dec 27, 10:00 AM – midnight | 🥂 The countdown begins! | Christmas is over, but the celebrations aren't. Check out our new look as we count down to 2027. | opens the site |
| `newyear_2027_happy` | Jan 1, 10:00 AM – midnight | 🎉 Happy New Year, Squiggas! | New year, same questionable financial decisions. Here's to 2027. | opens the site; the celebration plays if this device hasn't seen it |

- **Never early, never stale:** only between `at` and `until`. A server that's down all day sends nothing late.
- **Once per device:** before sending to a device, the server records it in the `push_deliveries` table (one row per
  notification and device, added in one statement), so restarts, redeploys and two servers overlapping during a
  deploy can't send it twice. A device that turns notifications on later that day still gets it (passes every 10
  minutes).
- **Retries, within the day:** if the push service says "busy, try later" (429 or 5xx) or the network couldn't reach it,
  that device is tried again after 1, 5 and 15 minutes (or when the push service asks), never after the day ends.
  "Accepted" means Apple, Google or Mozilla took it; whether the phone then shows it is up to them, so nothing here can
  promise delivery. If the answer was lost (a timeout, or the server stopped mid-send), the device is marked
  `unknown` and not sent it again: it may already have it, and never twice beats late. A device the push service
  says is gone (404/410) is removed. A server that stops between recording a device and sending to it sends it on
  its next start (that same day).
- **Only from the live site:** Railway's `production` environment. Never from a computer, a test, a preview or a
  Railway preview environment.
- The theme doesn't wait for them: it switches at midnight; the notification follows at 10 AM.
- `SEASON_PUSH=off` on Railway stops them (takes effect on the next deploy or restart). `SEASON_PUSH=on` forces them
  on anywhere, for a deliberate test against real devices; never set it on a computer by accident.
- **Check they're armed, without sending anything:** each deploy's log (Railway → the deployment → Deploy Logs)
  starts with one line: `Seasonal notifications: on. newyear_2027_countdown Dec 27, 2026, 10:00 AM to Dec 28, 2026,
  12:00 AM; newyear_2027_happy …`. If it says `off on this server`, the server isn't Railway's production
  environment or `SEASON_PUSH=off` is set. After Jan 1 ends there's no line.
- Each pass that reaches new devices logs `Seasonal notification <key>: accepted for N of M new devices` (and how
  many wait for a retry).
- To see what was sent: `select sub_id, state, attempts, detail, updated_at from push_deliveries where key =
  'season:newyear_2027_happy'` (one row per device: `accepted`, `retry`, `failed`, `gone` or `unknown`). Devices
  claimed by the earlier version, before this table existed, are rows in `meta` (`push_<key>_<device id>`) and count
  as done.

## How to…

### Activate or deactivate a theme
- **Everyone, now:** set `enabled: false` on the season in `server/season-config.js`, deploy. Open pages pick it up
  from their next refresh (within about 20 seconds while open, or as soon as they're opened again): the settings'
  fingerprint has changed, so each reloads once, quietly, when nobody is in the middle of anything.
- **One device:** logo → settings → New Year's theme → Off (or Christmas → Off).
- **Just the notifications:** `SEASON_PUSH=off` on Railway, or `enabled: false` on one notification in the config.

### Change dates
Edit the ISO times in `server/season-config.js`, always with their offset (`-05:00` for Indianapolis in winter).
- `christmas.expires` and `newyear.activates` should stay equal (and equal to `expires` in `wrapped-config.js` while
  Wrapped runs that year); `test/seasons.test.mjs` checks that and that the two never overlap.
- `eve`, `midnight` and `welcome` mark the three steps of the countdown; `expires` is the first moment it's gone.
- Run `npm test`.

### Prepare next year's edition
1. Copy the dates forward a year in `server/season-config.js`: Christmas `activates`/`expires`, New Year's
   `year: 2028` and its five times, and each notification's `at`/`until` (and wording, which mentions the year).
2. Bump the year in Christmas if needed (`CHRISTMAS.md`), and Wrapped's own config (`WRAPPED.md`).
3. The device flags are per edition (`ny-2028-celebrated`), so everyone sees the next celebration once.
4. The notification keys include the year, so last year's sends don't block this year's.
5. `npm test`, `npm run check:seasons`, then deploy on purpose. Until the new dates are deployed nothing appears.

### Replace artwork
- Styles: edit `seasons/newyear/newyear.src.css`, then `npm run build:newyear` (writes `public/newyear/newyear.css`
  with the small SVG decorations, from `seasons/newyear/build.mjs`, inlined). Commit both.
- The scenery, heading and celebration are drawn in `public/newyear/newyear.js` (`sky()`, `heading()`,
  `fireworks()`); the year comes from the config, never hard-coded.
- The server gives each file a new version when it changes, so phones fetch it once and cache it for a year.

### Test the boundaries
- `npm test`: `test/seasons.test.mjs` (every date as a wall-clock time in Indianapolis; Dec 25 11:59:59 PM →
  Christmas and Wrapped; Dec 26 12:00 AM → New Year's only; Jan 4 11:59:59 PM → New Year's; Jan 5 → nothing; minute
  by minute no overlap; the page config; the notifications' schedule, wording, links, once per device across
  restarts and two servers, late subscribers, failures, never outside their day) and `test/season-server.test.mjs`
  (the real server on a pretend clock either side of the boundaries).
- `npm run check:seasons`: browser checks on throwaway local servers whose clock is set just before each boundary,
  waiting for the real midnight: Dec 25 → 26 on an open page (and in the middle of a new order), Dec 31, the last ten
  seconds, Skip, midnight while adding an order, Jan 1 first visit and notification, replays and reloads, Reduce
  Motion, a hidden tab, Jan 2, Jan 5 (with an old "Christmas: On"), the app's features, and every width from 320 px
  to 1440 px. About 6 minutes. `npm run check:seasons -- jan1 widths` runs only some.
- `npm run bench:newyear`: performance against the regular app and Christmas.

### Preview each state
- **Whole site at a moment:** `npm run preview:season -- 2026-12-31T23:59:30-05:00` starts a throwaway copy
  (starting data, temporary folder, no real database, no notifications) whose server believes it is that moment, with
  the clock running. Open http://localhost:3301 and leave it open across a boundary to watch it switch.
  Useful moments: `2026-12-25T23:59:40-05:00`, `2026-12-28T12:00:00-05:00`, `2026-12-31T23:59:30-05:00`,
  `2027-01-01T09:00:00-05:00`, `2027-01-01T23:59:40-05:00`, `2027-01-04T23:59:40-05:00`.
- **One tab, any server:** add `?season-at=2026-12-31T23:59:50-05:00` to the address. Only that tab's seasonal clock
  moves (the app's data and Wrapped don't); `?season-at=` clears it. `?xmas=on|off` and `?xmas-date=` still work.
- To see the celebration again on a device: logo → settings → Replay, or remove `ny-2027-celebrated` from its storage.

### Roll back
- **The New Year's theme only:** `enabled: false` on `newyear` (notifications stop too) and deploy. To take its code
  out as well, also revert the theme's commit (`public/newyear/`, `seasons/newyear/`): `git revert f04c50d`. Do both
  together: without its files the theme can't load, but with `enabled` still true the notifications would go out and
  the server test that expects the theme's files fails. Christmas stays ended.
- **The notifications only:** `SEASON_PUSH=off` on Railway and restart, or `enabled: false` on one notification.
- **The shared seasonal clock** (back to Christmas on each phone's own date, on through Dec 26): revert the
  settings-fingerprint commit, the theme's and the seasonal clock's, newest first, and deploy:
  `git revert 9a2a982 f04c50d 534cdac` (the notifications go with it). The code is then exactly as before this work. Christmas would then show again on Dec 26 until midnight, by each phone's clock. The docs
  and checks commit (`88bfc0d`) can stay or go.
- **Fastest, no code:** in Railway, Deployments → the deployment before the merge → Redeploy; follow up with a
  revert on `main`, or the next push deploys `main` again.
- No order data is touched by any of this, so there's nothing to restore. Sent-notification rows (`push_deliveries`, and
  `meta` for the earlier version) stay, so re-releasing won't send them twice (delete the rows to allow it). Code from
  before `push_deliveries` only reads `meta`: rolling back to it during a notification's day would send that day's
  notification again to devices recorded only in `push_deliveries`. If a rollback during a notification's day is
  unavoidable, first copy those records into the old format, so the old code treats them as done:

  ```sql
  insert into meta (key, value)
  select 'push_' || substr(key, 8) || '_' || sub_id, json_build_object('at', updated_at)::text
  from push_deliveries where key like 'season:%'
  on conflict (key) do nothing;
  ```

## Files

- `server/season-config.js`: dates, year, switches, notification wording
- `server/seasons.js`: the seasonal notifications
- `public/season.js`: picks the theme from the server's clock, loads it, switches open pages, the settings
- `public/newyear/newyear.js`, `newyear.css`: Grand Midnight (built from `seasons/newyear/`)
- `public/xmas/`: Christmas (`CHRISTMAS.md`)
- `test/seasons.test.mjs`, `test/season-server.test.mjs`, `bench/seasons-check.cjs`, `bench/newyear.cjs`
- `scripts/season-preview.mjs`, `test/helpers/fake-clock.mjs` (preview and tests only: a pretend server clock)

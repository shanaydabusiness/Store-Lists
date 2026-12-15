# Performance, hosting cost and architecture: North Pole After Dark

An assessment only. Nothing in the app, the server or Railway was changed. Every browser and server measurement
below was taken on an isolated local copy of the app (its own copy of the database, port 3123), never on Railway.
"Measured" means a number from the benchmark in `bench/`. "Estimate" means arithmetic on measured inputs and Railway's
published prices.

## The short version

- **Hosting cost: the Christmas update adds about $0.00 to the bill.** About 96% of what you pay Railway today is memory
  held by the two always-on services (the app and Postgres). The theme is static files, and all of its animation runs
  in the browser. It adds no server memory, no background work, no database reads or writes, and no requests for
  animations. The only server cost is sending the files once per phone: about **118 KB compressed**, under
  a tenth of a cent a month for five people. On Hobby, usage up to $5 is included, and you are at roughly $1.5–3 a month.
- **The real cost is on your phones, not on Railway.** As built, the Christmas dashboard keeps the browser's main
  thread **25% busy on desktop and about 80% busy on a phone-class CPU** while nobody touches anything (the original app:
  0.5% and 2%). That means battery drain, warm phones and choppy scrolling. It is fixable without changing the look:
  measured on a stand-in, the fix takes the header from **63% to 11%** on the slowed phone and from **11% to 0%** on desktop.
- **The cause is not the snow.** The snowflakes cost about 1–3% on their own, and moving them to a canvas saved
  nothing. The cost comes from animating small parts *inside* the large scene drawings, which forces the browser to
  redraw the whole drawing every frame. I recommended canvas snow in the V4 notes. The measurements say that was wrong.
- **Two small server fixes help the app with or without Christmas.** Turn on gzip, which cuts what the app already sends
  by about 80%, and let unchanged data answer "nothing new". Both reuse what exists, and neither adds a service.

## 1. The app as it is today (audit)

| Part | What it is |
|---|---|
| Frontend | One page, plain JavaScript (`public/app.js`, 136 KB), one stylesheet (75 KB), no framework or build step. A service worker handles push only and caches nothing. |
| Backend | Node 20 + Express 5, one process (`server/index.js`). |
| Database | Postgres on Railway through `pg` (pool of 5). Locally, an embedded PGlite. |
| Railway config | `railway.json`: `npm start`, health check `/healthz` (runs `select 1`, used at deploy time), restart on failure. No Dockerfile. |
| Background work on the server | Follow-up reminders: a database check **every 60 seconds, around the clock** (`server/followups.js`). Old Updates pruned once a day. |
| Static files | `express.static` with `max-age=5m`. Script and styles carry a `?v=` version tag, so they could be cached for a year. Photos are cached for a year; store logos for 7 days. |
| Compression | **None.** Measured: `app.js` arrives as 135,672 bytes even when the browser asks for gzip (38 KB gzipped). |

**The 20-second refresh** (`public/app.js`, line 2212), measured and read from the code:

| Question | Answer |
|---|---|
| Runs in background tabs? | **No.** It checks `document.visibilityState` and skips hidden tabs, and it refreshes once when you come back. Measured: 0 requests in 45 s hidden. It also waits while a sheet is open or you're typing. |
| Re-fetches unchanged records? | **Yes, all of them, every time.** `GET /api/state` returns everything: 48 orders with every status step, all 95 stores, plans, budgets, follow-ups and 30 days of Updates. That's 20.5 KB uncompressed (3.7 KB gzipped). |
| Full order history? | Yes. It grows with every order, forever. |
| Database work | 10 queries per refresh (all orders, all order events, a three-way join for Updates). Measured locally: 7–11 ms of server CPU each. |
| Could it say "nothing changed"? | Not today. The reply carries `now: Date.now()` and `cache-control: no-store`, so it is never the same twice and can't be cached. |
| DOM rebuilt? | **Yes, all of it.** `renderAll()` redraws the stats, filters, the whole order list, every store chip, plans and updates, even when nothing changed. Logo images are recreated, and the browser cache supplies them. |
| Resets decorations? | It used to strip the Christmas decorations, which then flickered back. **Fixed in the mockup:** decorations now go back on before the browser paints, and unwraps resume mid-animation instead of replaying. |

## 2. The Christmas prototype, measured

Headless Chromium on a Linux container with no graphics card. Main-thread time, DOM size, timers, requests and bytes are
direct measurements. Frame rates are only comparable between rows, not with a real phone. "Phone" is 390×844 with the
CPU slowed 4×, roughly a mid-range phone.

| | Original | Christmas (Full) |
|---|---|---|
| Extra download, first visit (compressed) | — | **118 KB** theme code (37 KB of it is the village explorer) + **76 KB** of the Fredoka font from Google Fonts |
| Same, as the server sends it today (no compression) | 235 KB app | + **449 KB** |
| Requests on first load | 101 | 120 (+10 theme files, +9 font files) |
| DOM elements, desktop | 1,692 | 7,225 (5,040 inside SVG drawings) |
| DOM elements, phone | 1,692 | 5,112 |
| CSS animations | 0 | 745 desktop / 388 phone (314 / 140 of them are snow) |
| JS timers alive | 1 interval (refresh) | 2 intervals (refresh, workshop clock every 20 s) + rare-event timeouts |
| JS heap | 2–4 MB | 3–7 MB (15 MB with a 600-order list) |
| **Main thread busy while idle, desktop** | **0.5%** | **25%** (Balanced 22%, Low 10%) |
| **Main thread busy while idle, phone** | **2%** | **80%** |
| Style/layout passes per minute, idle | 0 | 400–700 |
| 600-order list, desktop | 0.5% busy, 10,883 elements | 42.5% busy, 24,739 elements |
| Village explorer open | — | opens in ~2 s, 16,569 elements, 1,872 animations, 71% busy; everything is removed again on close |
| Hidden tab, 45 s | 0 requests, 0% | **0 requests, 0 running animations, 0.8%** |
| Idle session | no growth | no growth in elements or memory (no leak) |
| Tab switching ×30 | heap 2.3 → 3.3 MB, elements stable | (the prototype reloads on tab change, so it can't be compared; production would not) |

**Where the idle main-thread time goes** (`bench/attribution.cjs`, % of the main thread):

| Only this group moving | Desktop | Phone (4×) |
|---|---|---|
| Nothing (static Christmas) | 0% | 0.1% |
| Snow only (314 flakes) | 2.8% | 1.1% |
| Garland lights only | 0% | 5.5% |
| Cards, ribbons, headings only | 3.9% | 33% |
| Margins and snowbank only | 8.8% | 87% |
| Header scene only | 10.8% | 70% |
| Everything | 25–28% | 80% |
| Everything, snow drawn on one canvas | 15–17% | 76–78% (no real gain) |

Pausing one group at a time barely helps. Any animation inside a big drawing keeps the browser re-recording that drawing
every frame. Simple CSS containment and removing the blur filters saved only 4–9% (`bench/mitigations.cjs`).

**The fix, measured on a stand-in** (`bench/composite.cjs`): draw the header's still parts once as a single picture, and
put each moving thing (elves, train, smoke, twinkles) on its own small layer that moves only by position and opacity.

| Header scene moving | Desktop | Phone (4×) |
|---|---|---|
| As built | 11.1% | 63.3% |
| Still picture + 60 moving sprites | **0%** | **10.8%** |

Snow already works this way, which is why it's cheap.

## 3. Railway cost

**Prices** (Railway docs, checked 15 Dec 2026): memory $10 per GB-month, CPU $20 per vCPU-month, egress $0.05/GB, volumes
$0.15 per GB-month. Hobby is $5/month and includes $5 of usage. Pro is $20 and includes $20.

**What your numbers say.** Of $0.7181 so far, memory is $0.69 (96%). CPU ($0.005) and egress ($0.009) are tiny. The period
length isn't confirmed, so here is the arithmetic both ways:

| If this many days have passed | Average memory held | Full month of usage |
|---|---|---|
| 7 | 303 MB | ~$3.08 |
| 10 | 212 MB | ~$2.15 |
| 14 | 151 MB | ~$1.54 |
| 21 | 101 MB | ~$1.03 |

A small Node app plus a Postgres service typically holds 150–300 MB together, which points to 7–14 days and **about
$1.50–3 a month**. On Hobby that's inside the included $5, so the bill is $5 either way.

**Projection.** Memory is a fixed cost: it doesn't grow with people or with Christmas. What grows with people is the
refresh traffic. Model (`bench/costs.py`):
- Light, ordinary and heavy use mean 10, 30 and 90 minutes a day with the app open.
- Every open minute makes 3 refreshes.
- The data grows with the number of people.
- Server CPU is 8 ms per refresh, as measured.

| People | Use | Existing app: refresh egress + CPU | Christmas, as files are sent today | Christmas with gzip + long caching |
|---|---|---|---|---|
| 5 | light / ordinary / heavy | $0.004 / $0.014 / $0.043 | $0.001 / $0.003 / $0.010 | < $0.001 |
| 10 | light / ordinary / heavy | $0.02 / $0.06 / $0.16 | $0.002 / $0.006 / $0.019 | < $0.001 |
| 25 | light / ordinary / heavy | $0.11 / $0.33 / $1.00 | $0.005 / $0.016 / $0.048 | < $0.001 |
| 50 | light / ordinary / heavy | $0.44 / $1.33 / $3.98 | $0.010 / $0.032 / $0.096 | $0.001 |

Plus the fixed memory, about $1.5–3 a month. **The Christmas update's extra cost stays under $0.10 a month even at 50
heavy users, and is effectively $0 for the five of you.** Christmas doesn't change how much memory the app or database
needs, and it adds no background jobs or database writes. The thing that would cost real money at 25–50 people is
the existing full-data refresh, and gzip plus "nothing changed" answers take most of that away.

**Several users at once** (local copy, embedded database, so latency is pessimistic):

| Users fetching together | 1 | 5 | 10 | 25 | 50 |
|---|---|---|---|---|---|
| Median / 95th percentile | 10 / 21 ms | 25 / 46 ms | 37 / 77 ms | 77 / 149 ms | 176 / 353 ms |

Server memory stayed within 328–362 MB locally. That figure includes the embedded database running inside the same
process, so it says nothing about Railway's split app and Postgres. It is also why moving to the embedded database to
drop the Postgres service is **not** a saving.

**To firm up the estimate, I need from your Railway dashboard:**
1. The billing period's start date, to turn $0.7181 into a monthly rate.
2. The plan (Hobby or Pro).
3. Each service's memory graph (app and Postgres separately) for the last 7 days.
4. The Postgres volume size.
5. Whether pages arrive compressed: in the browser's network panel, see if `app.js` shows `content-encoding: gzip`.

## 4. Bottlenecks, in order

1. **Animations inside large SVG drawings** (header scene, margins, cards, headings): 25% desktop / 80% phone idle main
   thread. The battery cost.
2. **The order list grows with Christmas:** a 600-order history goes from 10,883 to 24,739 elements and 42% busy,
   because every row and month gets decorations and the margins are drawn to the page's full height.
3. **Full rebuild every 20 seconds:** the whole list and every chip are redrawn even when nothing changed. That's cheap
   today, but it grows with history and it fights decorations.
4. **Full-data refresh:** 20.5 KB, 10 queries, every 20 s per open screen, growing with every order forever.
5. **No compression,** and 5-minute caching on files that carry version tags.
6. **A third-party font** (76 KB from Google Fonts on every first visit). It adds a privacy footprint, and offline it fails.

## 5. Recommended changes, in priority order

| # | Change | Why (evidence) | Effort |
|---|---|---|---|
| 1 | **Build the scene as still pictures + moving sprites.** Pre-render the static layers (sky, mountains, forests, buildings, snow) to one image per layer. Each moving thing is its own small element moved with `transform`/`opacity` only. | Header 63% → 11% on phone, 11% → 0% on desktop. Same look. | Medium: the art already exists. It needs splitting into "still" and "moves". |
| 2 | **Apply the same rule to margins, cards and headings.** Margins as a tiled image with a few sprites; ribbon sheen and heading glints as small overlays. | Margins alone 87% on phone; cards and headings 33%. | Small–medium |
| 3 | **Pause what you can't see** (in the mockup now): hidden tab stops everything, and the scene pauses when scrolled away. | Hidden tab: 0 requests, 0 running animations. | Done |
| 4 | **Quality levels** (in the mockup now: Auto, Full, Balanced, Low, Off). | See section 6. | Done |
| 5 | **Turn on gzip** with Express's `compression` middleware (one small dependency, no new service). | 449 KB → 118 KB theme, 235 KB → 60 KB app, 20.5 → 3.7 KB per refresh. | 10 minutes |
| 6 | **Cache versioned files for a year** (`immutable`), and give the theme files the same `?v=` tags. | One download per phone per deploy. | 10 minutes |
| 7 | **Answer "nothing changed"** on `/api/state`: drop `now` from the body (send it as a header), allow the ETag and keep `no-cache`. An unchanged refresh becomes an empty 304. | Most refreshes change nothing. | Small |
| 8 | **Skip the redraw when the data is identical** (compare the response before `renderAll()`). | Stops the 20-second rebuild, and decorations never have to re-attach. | Small |
| 9 | **Load the village only on first tap** (37 KB, ~9,000 elements, built on demand), and remove it on close (already the case). | Saves a third of the theme for anyone who doesn't explore. | Small |
| 10 | **Self-host one subset of the font,** or use the app's own font for village labels. | −76 KB and no Google request. | Small |
| 11 | **Long lists:** decorate only the months on screen, and draw margins for the visible window, not the whole page. | 600 orders: 42% busy and 2.3× the elements. | Small |
| — | *Not recommended:* canvas snow | Measured: no gain over the current snow. | — |
| — | *Not recommended:* moving off the Postgres service | Embedded database used more memory in-process (328 MB). | — |

## 6. Quality levels (prototyped)

| Level | What changes | Measured desktop idle (as built) |
|---|---|---|
| **Auto** (default) | Starts from what the device reports: data saver or reduced motion → Low; ≤4 cores or ≤4 GB → Balanced; else Full. Then it watches the frame rate for 4 seconds once and steps down if frames run over ~28 ms. It measures once per visit and then stops. | — |
| **Full** | Everything | 25% |
| **Balanced** | About two-thirds of the snow, no soft-focus flakes, no blurred smoke | 22% |
| **Low** | Light snow; the village holds still until tapped, then wakes for 8 seconds | 10% |
| **Off** | The original app. The theme isn't loaded at all. | 0.5% (same as today) |

The choice is saved on the device (`localStorage`, `xk-quality`). With the sprite build (change 1), Full should land
near today's Low cost, and Low near Off. I'll re-measure after the rebuild. Reduced motion is respected at every level, and
taps still give visible feedback without motion.

## 7. Targets

| Target | Status |
|---|---|
| < 1 MB extra compressed initial payload | **Met:** 118 KB, or 194 KB with the font (81 KB without the village) |
| < 3 MB extra for the expanded village | **Met:** 37 KB code; nothing to download besides that |
| 60 fps on modern devices, stable 30 fps fallback | **Not met as built** (the main thread is the bottleneck). Realistic after change 1: the moving parts run on the compositor, which is what holds 60 fps. **Needs testing on your phones.** |
| Zero server requests for decorative animation | **Met** |
| No decoration-induced layout shift | **Met:** decorations are overlays; tiles, rows and cards keep their size |
| No animation in hidden tabs | **Met:** 0 running animations, 0 requests |
| Near-zero overhead when Off | **Met if** the theme loader checks the setting before downloading anything (design: one tiny inline check, then load) |
| < $2/month extra on Railway for five people | **Met:** effectively $0.00 |

## 8. Production architecture

- **Server: nothing new.** The theme is static files in `public/`, served by the existing Express static handler, with
  gzip and year-long caching. No new services, workers, queues or timers.
- **Loader:** a few lines in `app.js` check the date (Dec 1–26) and the saved quality level. Off loads nothing. Otherwise
  they add the dashboard theme. The village code loads on the first tap of Explore.
- **One scheduler:** rare events (shooting star, sleigh, elf slip and so on) come from one `setTimeout` chain with random gaps.
  It skips while the tab is hidden, and it fires only events whose part of the page is on screen.
- **Rendering rule:** still art is pictures, moving art is small layers animated with `transform`/`opacity`, and nothing
  animates inside a large SVG. Filters (blur and glow) are baked into the pictures.
- **Cleanup:** every observer, listener and timer hangs off one controller that `stop()` removes when the theme is
  switched off or the village closes. The explorer is already fully removed on close (measured).

## 9. Future social features: data model and sync

Keep the current pattern (one Express app, one Postgres, refresh-on-focus), and make the refresh incremental instead of
adding real-time infrastructure.

- **One events table drives everything:**
  `season_events(id bigserial, season int, kind text, actor text, target text, data jsonb, created_at timestamptz)`.
  - Kinds: gift sent, ornament hung, advent opened, snowball thrown, achievement earned, house decorated.
  - Houses, the shared tree, the leaderboard, achievements and Wrapped are all *computed* from events and orders, so
    there is nothing extra to keep in step.
- **Small per-person state:** `season_profile(person, season, house jsonb, unlocked text[], updated_at)` for cosmetics
  and decoration choices. It is written only when someone changes something.
- **Sync:**
  - `/api/state?since=<last event id>` returns only new events and changed orders, with an ETag/304 when nothing changed.
  - Poll only while visible (as today), and stretch the interval to 60 s when the tab has been idle for a while.
  - Push notifications, which already exist, cover "someone sent you a gift".
  - No WebSockets and no always-on service.
- **Snowball fights:** turn-based, not live. A throw is one event; the other person sees it on their next refresh or
  through a push. That costs one write per throw.
- **Writes:** only on a deliberate action, never for animation, views or opening a page. The advent calendar is computed
  from the date, and only "opened" is stored, once per door.
- **Storage:** at five people, a season is a few thousand rows, kilobytes in a 0.15 $/GB volume.

## 10. Testing

**Run locally** (never against Railway; the scripts refuse a Railway address):

```bash
cp -r .data/pglite /tmp/benchdb && PGLITE_DIR=/tmp/benchdb PORT=3123 node server/index.js
```

```bash
APP_URL=http://localhost:3123 node mockups/christmas-v4/bench/bench.cjs
```

The benchmark scripts:

| Script | What it measures |
|---|---|
| `bench.cjs` | Original vs Christmas at each level, desktop, slowed phone, village, 600-order list, hidden tab, idle session |
| `attribution.cjs` | Which animation groups cost what |
| `mitigations.cjs` | Cheap CSS fixes |
| `composite.cjs` | The proposed sprite build |
| `users.cjs` | Several users at once, and server CPU and memory |
| `costs.py` | The Railway cost model |

Results are in `bench/*.json` and `bench/users.log`.

**Still needs a real phone** (this container has no graphics card):
1. **Each person's phone, Orders page, Full, 5 minutes idle.** Battery percentage before and after, and how warm the phone gets. Repeat on Off for comparison.
2. **Scroll smoothness** on the order list and the village. iPhone: Safari's Web Inspector timeline. Android: Chrome remote debugging, Performance panel.
3. **Auto's choice on each phone:** the Developer panel shows the level it picked.
4. **The oldest phone in the group, on Low.**
5. **iOS Low Power Mode:** see which level Auto picks. Low Power Mode lowers frame rates, and I couldn't simulate it here.

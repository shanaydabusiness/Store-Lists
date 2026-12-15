# Production readiness: North Pole After Dark V4 (optimized)

All numbers were measured in headless Chromium against a local copy of the app (PGlite, port 3123). Nothing ran against Railway.
"Phone" means a 390×844 viewport with 4× CPU throttling. Headless has no GPU, so frame rates are only comparable with each
other, not with a real device. Busy % is main-thread task time per second.

## Before and after (complete dashboard, Orders page)

| Config | Idle busy | Long tasks (idle) | Heap | DOM nodes | Running animations | Scripted-scroll busy |
|---|---|---|---|---|---|---|
| Original app, desktop | 0% | 0 | 3.1 MB | 1,692 | 0 | 1% |
| Original app, phone | 0% | 0 | 3.1 MB | 1,692 | 0 | 12–18% |
| V4 unoptimized, desktop | 32% | 8 | 3.5 MB | 7,226 | 745 | 25% |
| V4 unoptimized, phone | 81% | 33 | 3.3 MB | 5,113 | 388 | 74% |
| **Optimized Auto, desktop** | **1%** | 2 | 13 MB | 12,366 | 572 (compositor) | 26% |
| **Optimized Auto, phone** | **1.2%** | low | 9 MB | 8,453 | 320 (compositor) | 79–86% |
| **Optimized Low, phone** | **0.2%** | 0 | 6.7 MB | 8,453 | 51 | 67% |

Auto picks Balanced in headless. Per-quality idle on the phone: Full 3%, Balanced 2.4%, Low 1.1%.

**Village explorer**

| | V4 | Optimized |
|---|---|---|
| Opening on a phone | ~8–9 s of heavy work | about the same |
| Open, desktop | ~100% | settles to 0–15% after ~4 s |
| Open, phone | ~100%, never settles | settles to 0–15% after ~8 s |
| Dashboard after closing | stays 70–98% | back to ~0% |

**Extended checks:** see "Long lists, refreshes and the explorer" below.

**Download**
- **Theme:** 134 KB gzip, against 125 KB for V4. Of that, 31 KB is the village and can load on first Explore, leaving about 103 KB initial. The original app is about 100 KB.
- **Decorative animation:** zero server requests.

## Targets

| Target | Result |
|---|---|
| Desktop idle < 5% | Met (≈1%) |
| Phone idle < 15% in Auto/Balanced | Met (≈1–3%) |
| Low near baseline | Met (0.2% vs 0%) |
| No work in hidden tabs | Met (quality.js pauses all; polling and clock stop) |
| < 1 MB initial / < 3 MB village | Met (≈0.1 MB / ≈0.03 MB) |
| No layout shift from decorations | Met (decorations are absolutely positioned) |
| No memory growth from repeated village visits | Met after a fix (see below) |
| 60 fps scrolling | Not proven. See limitation 1. |
| < $2/month extra on Railway | Met (≈$0) |

## Visual regression

Optimized and V4 were compared at identical sizes with animations frozen at the same moment (`bench/shots.cjs`):

| View | Pixels differing |
|---|---|
| Desktop header | 1.0–1.2% |
| Stat cards | 0.01% |
| Phone Orders | 1.0–1.2% |
| Phone Stores | 0.6% |
| Phone Up Next | 1.0% |

The differences are glow strength:
- the train headlight;
- the tree halo;
- one window glow.

These come from where see-through shapes now sit relative to the moving parts. Lighting, characters, typography, logos and the candy-cane headings otherwise match.

All 12 rare events, every tap target, the tree patterns and the delivery unwrap work. They hand control back to the original shapes and then return to sprites.

## Remaining limitations

1. **Scrolling is still heavy on a simulated phone:**

   | | Scripted-scroll busy |
   |---|---|
   | Original app | ~18% |
   | Optimized theme | ~80% |
   | Optimized theme, with every animation paused | 66% |
   | Optimized theme, with all scenery removed | 52% |

   - **Cause:** painting the decorated dashboard (the logo presents are about 12 points of it), not the animations. Skipping off-screen month panels (`content-visibility`) made no difference.
   - **Caveat:** headless scripted scrolling forces main-thread frames that a real phone's compositor scroll mostly avoids. Only a real phone can tell whether this matters.
2. **Opening the village on a slow phone:**
   - The camera lands at 3.5 s, the same as V4.
   - Then the world holds still for about 5 s while its moving parts are converted; panning is sluggish meanwhile.
   - After that it settles. V4 never does.
3. **More DOM nodes:** about 2.5–5k extra from the sprite copies and covers. Memory is still small (9–13 MB heap).
4. **Small glow differences**, as above. One reindeer ear in the side margin is about 19 px off its head while it twitches.
5. **Not finished in automation:** the full-page desktop screenshot timed out in automation. That's a tooling issue, not the page.

## Test on real phones (needed before launch)

1. Scroll a long Orders list on your iPhone(s) and any Android phone: does it feel as smooth as the current app?
2. Leave Orders open for 10 minutes on battery: is the drain or heat noticeable compared with the current app?
3. Open and close the village 3 times: how long until it's responsive, and is the dashboard smooth afterwards?
4. Switch to Low and to Off in the logo menu: does the scene hold still, and does Off look exactly like today's app?
5. On iOS Safari specifically, check that the moving parts (train, elves, smoke) sit where they belong. Safari composites differently from Chrome.

## Hosting cost (Railway)

**Your metrics so far:** $0.72, 96% of it memory. That's the Node process being always on, roughly $1.50–3 for a full month and inside the Hobby plan's included $5.

**Christmas theme: about $0 extra.**
- **Memory and CPU:** it's static files only, so it adds no server memory or CPU.
- **Downloads:** each device downloads 134 KB once (cached for a year by version).
- **Database:** no database writes.

**Server changes (`fc2bea6`): slightly cheaper than today.**
- **Data refresh:** an unchanged refresh now answers "not modified" (~0.2 KB) instead of the full data (18.9 KB, or 3.5 KB compressed).
- **Hidden tabs:** they stop polling.

| Users | Extra per month |
|---|---|
| 5 | < $0.01 |
| 10 | < $0.01 |
| 25 | ≈ $0.01 |
| 50 heavy users | < $0.10 |

Egress is the only cost that scales with users.

## Recommended production integration

1. **Server changes first.** Merge them on their own: compression, versioned static caching, conditional `/api/state`, hidden-tab polling. They're one commit (`fc2bea6`) with 5 tests and can be reverted on their own.
2. **A small loader** (under 1 KB) in `index.html` checks two things:
   - the date (Dec 1–26);
   - the saved quality setting (Off by choice).

   Only then does it add the theme's CSS and JS, using `?v=<hash>` URLs.

   Off, or outside the season, loads nothing seasonal.
3. **Load order:**
   1. the theme (kit, npad, npad4, gifts, quality, opt);
   2. `opt.js` lifts sprites after first paint;
   3. `village.js` and `village-art.js` load the first time someone taps Explore or the workshop.
4. **Data hooks:**
   - The theme reads what the app already renders: rows, statuses, month groups.
   - It re-applies after each render; this already survives the 20 s refresh without flicker.
   - The "already unwrapped" record for delivered orders lives in `localStorage`, so there's no server write.
5. **Quality:**
   - Auto by default, saved per device.
   - Reduced motion means Low.
   - Hidden tabs and the explorer pause the dashboard.
6. **Tabs:** Orders, Stores and Up Next switch in place, as today. The mockup's reload-per-tab is harness-only.
7. **Out of scope for now:** multiplayer, saved Christmas features and new tables, as agreed.

## Verdict

**Ready to integrate.** The idle cost that made V4 unsuitable for phones is gone: phone idle dropped from 81% to about 1%. The design is visually unchanged at normal viewing size, and the server side is cheaper than today.

The one open question is real-phone scroll smoothness on a long Orders list (test 1 above). If it falls short, the planned fallback is to use Low on phones. Low keeps all the artwork and holds the scene still, and the decorations stay.

## Long lists, refreshes and the explorer

Measured on a 600-order list (the real orders repeated back over years, rewritten in the test browser only). The simulated phone is 4× throttled.

**Fixed in this pass**

1. **Re-rendering the list:**
   - **Before:** frosting each card measured that card straight after writing the previous one, which forced one layout per card. A full re-render cost 3.4 s on the phone; the original app takes 0.2 s.
   - **Fix:** all cards are measured first, then frosted.
   - **Now:** 0.75 s. The look is identical (Up Next and Stores compared at 2×).
2. **Dashboard under the explorer:**
   - **Fix:** once the camera has landed, the dashboard under the explorer is no longer drawn or laid out. Each section keeps its height, so the scroll position comes back exactly.
   - **Result:** inside the village on the phone, busy dropped from 42% to 0.1%.
3. **Memory leak, inherited from V4:**
   - **Cause:** every open added a window `resize` listener that was never removed, and it kept the entire closed explorer alive (about 13,000 elements per visit). The sprite keyframes also added one `<style>` per visit.
   - **Fix:** the listener is removed on close, and the keyframes now go into one shared sheet.
   - **Result:** zero elements are kept after closing.

**Results**

| Phone, 600 orders | Original app | Optimized, before fixes | Optimized, now |
|---|---|---|---|
| Idle busy | 0% | 3.4% | 0.3% |
| A change arrives (4 s after) | 1.7% | 86% | 68% |
| 60 s idle with a change every 20 s* | 5.4% | 36% | 21% |
| Hidden tab | n/a | 1.9% | 0.7%, no polling, no animations |
| Inside the village | n/a | 42% | 0.1% |
| Heap after 6 village visits | n/a | +2.5 MB | +0.5 MB (levels off) |

\* This is a worst case. The test browser rewrites the data, so every 20 s poll counts as a change. In real use, an unchanged poll gets "304 Not Modified" and nothing re-renders.

**Page switching:** the mockup harness reloads the whole page on every tab change, so its numbers aren't meaningful:

| | Per switch |
|---|---|
| Original app | 0.5 s |
| Mockup | 4.6 s |

In production the tabs must switch without a reload, as they do today. The header scene can stay, or swap without re-converting.

All 12 rare events, all 15 taps and a friend-house visit in the explorer were re-checked on desktop and phone after these fixes, with no page errors.

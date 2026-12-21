# Christmas theme: North Pole After Dark

## How it works

- `public/season.js` is the only seasonal file every visitor loads (about 2 KB). It decides whether the theme is on:
  - **Automatic:** on from December 1 until 12:00 AM on December 26 in Indianapolis (all of Dec 25), by the server's clock, not the phone's. The dates are in `server/season-config.js`; see `SEASONS.md`. Open pages switch off by themselves at that moment (one quiet reload once nobody is in the middle of something), and New Year's takes over.
  - **On** no longer means all year: New Year's wins over it from Dec 26 to Jan 4, and a choice saved before Christmas ended is forgotten once it has, so it can't bring Christmas back in January.
  - **Per device:** logo menu → Christmas: Automatic / On / Off (stored as `xmas-theme`). Animation: Auto / Full / Balanced / Low / Off (stored as `xk-quality`). Off restores the regular app.
  - **Preview in one tab:** `?xmas=on`, `?xmas=off`, `?xmas-date=2026-12-24`.
- When the theme is off, nothing from `public/xmas/` is downloaded (0 requests).
- When it is on, `public/xmas/` loads once (17 files, about 140 KB compressed). The server versions those files, so browsers cache them for a year and fetch them again only when a file changes.
- Everything decorative runs in the browser: no server requests, database writes or background jobs.
- The village shows real data from `/api/state`, read only. The Post Office, Gift Shop, Tree and Pond say "Coming soon".

## Measured (local copy; headless Chromium, no GPU; "phone" = 390×844 at 4× CPU slowdown)

| | Plain app | V4 before optimizing | Integrated, Auto | Integrated, Low |
|---|---|---|---|---|
| Phone idle, main thread busy | 0% | 81% | 0.2% | 0.7% |
| Desktop idle, main thread busy | 0% | 32% | 0.4% | – |
| Delivery unwrap (4 s around it, phone) | 1.3% | – | 40% | 30% |
| 30 tab switches | flat | – | grows once per tab, then flat | same |
| Village: first open on phone | – | ~9 s, then frozen | ready in 3.6 s | – |
| Village: busy once open | – | ~100% | ~6% | – |
| Memory over 12 village open/close cycles | – | – | levels off at about 5–6 MB | – |
| Theme download (compressed) | 0 | – | 140 KB, once | same |

**Functional checks:** 52 of 53 pass for desktop, phone, theme off and Reduce Motion. The one failure was a mistake in the test (with Reduce Motion nothing animates, so there is nothing to resume).
- Order operations: create, edit, mark Delivered, search, tab switching without a reload, and delete.
- The unwrap plays once and doesn't replay after a refresh or a reload.
- A hidden tab runs no animations, and they resume when you come back.
- No page errors.
- Season dates (at the time, by each phone's date): November 30 and December 27 off, December 1–26 on. Since the New Year's update Christmas ends at 12:00 AM on December 26 on the server's clock; `test/seasons.test.mjs` covers the new dates.
- No sideways scrolling from 360 to 1440 px wide.

## Known limits

- **Scrolling a very long list on a slow phone.** On a 600-order list at 4× slowdown, scrolling runs at about 10 fps, against about 43 for the plain app. It was the same in the approved prototype.
  - The cost is spread across the theme's styling (frosted panels, shadows, decorations). There is no single cause, and Low doesn't change it.
  - Without a GPU this can't be measured reliably here. Check it on a real iPhone.
- **Village panning on a slow phone:** about 12 fps at 4× slowdown (it was about 6 before the last pass). Desktop is smooth.
- **First village open on a slow phone:** about 3.6 s, with one pause of up to about 2 s. Reopening takes about 2 s.
- **Unmeasured here:** real frame rates and battery use. Those need a real phone.

## Try it on your iPhone (no deploy, nothing public)

1. On your computer, on the same Wi-Fi as the phone, run this from the repo:
   ```bash
   npm run preview:phone
   ```
   It starts the app with throwaway starting data in a temporary folder. Your real database and Railway aren't used.
2. Open the address it prints (`http://<computer-ip>:3300/?xmas=on`) in Safari on the iPhone. If the computer asks whether to allow incoming connections for node, allow them.
3. Check:
   - scroll Orders up and down
   - open and close the village a few times
   - mark an order Delivered and watch it unwrap
   - leave it open for about 10 minutes and watch battery and heat
   - try Low and Off in the logo menu
   - switch on Reduce Motion (Settings → Accessibility → Motion)
4. Press Ctrl+C to stop it. The throwaway data is deleted. Notifications don't work over this plain http address.

## Hosting cost

There's no new service, worker or database table. Each device downloads the 140 KB once per version. The incremental Railway cost rounds to $0, well under $0.10 a month even at 50 users. Your existing bill is almost all the app's memory, which the theme doesn't change.

## Animation accuracy (last pass)

- Wheels and waving arms turn about their own axle or shoulder: measured drift is 0 px for wheels and under 1 px for arms (it was up to 18 px and 41 px).
- Wheels follow the train's own clock, so they stop when it stops, also after scrolling, tab switches, a hidden tab, resizing and village panning (within about 0.1 s of a 44 s run).

## Rollback

- **One device:** logo menu → Christmas → Off.
- **Everyone:** revert the theme commits (newest first), then redeploy:
  ```bash
  git revert 6402bc4 8770abf 6052a4e a7e9a15 62265f4 6e448a2 ba7c89a
  ```
  Server efficiency (`fc2bea6`) and asset versioning (`4652b29`) are separate and can stay, or be reverted on their own.

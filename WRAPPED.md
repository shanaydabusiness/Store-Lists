# Store Wrapped

Store Wrapped is the group's yearly recap: a full-screen, story-style run of slides about each person's year on the tracker, and the group's. It's a **limited-time event**. It switches itself on and off from dates in one config file. Outside those dates the site looks and works as if Wrapped never existed.

- 2026 edition: on from deploy until **Dec 26, 2026, 12:00 AM (America/Indiana/Indianapolis)**. All of Dec 25 is included.
- Nothing turns it on again by itself. A new edition needs new dates in the config, reviewed and deployed on purpose.

## How the seasonal system works

Everything about dates, the year and wording lives in **`server/wrapped-config.js`**:

| Setting | What it does |
|---|---|
| `enabled` | `false` turns it off now, whatever the dates. |
| `year` | Which year's orders it describes: order dates Jan 1 – Dec 31 of that year. |
| `activates`, `expires` | ISO times with their UTC offset. On while `activates <= now < expires`. |
| `timeZone` | Where the group lives. Used for the notification's hours, and the tests check the dates against it. |
| `notification` | The one release notification: on/off, title, body, and the hours it may go out. |
| `artVersion` | Bump when artwork, fonts or the grain change, so phones fetch the new files. |
| `slides` | The running order. Remove an id to drop a slide for everyone. |
| `off` | Badge, personality and award ids to leave out this edition. |

**While it's on:**
- The server puts a small JSON block (`#wrappedConfig`) into the page. It holds the year, dates, slide list and the versioned file list. That block is the only thing that switches Wrapped on in the browser.
- `public/app.js` (the "Store Wrapped" section) reads it and shows:
  - A banner on Orders until this device first opens Wrapped (from the banner, a notification or a profile). After that, a small icon in the header, left of the Christmas present. There is no popup.
  - A row in every profile.
- The bundle in `public/wrapped/` (stats, drawing, player, fonts, art) is downloaded only when someone opens Wrapped. The banner itself uses two small fonts.
- `server/wrapped.js` sends the release notification once (see below).

**When it isn't on:**
- The server leaves the block out. Nothing in `public/wrapped/` is listed, downloaded or run, and no stats are calculated.
- `?wrapped=` links (from notifications) just open the site.
- Profiles have no row. There's no banner or icon.
- No database queries and no timers: `wrapped.start()` returns straight away.

**At the moment it ends:**
- Pages already open remove every trace on the server's clock, so a wrong phone clock can't keep it alive. This includes:
  - an open Wrapped (it closes)
  - the banner, icon and profile rows
  - its styles, scripts and fonts
  - its saved device flags
- A timer fires at the exact moment. Returning to the page (`visibilitychange`, `pageshow`) and every 20-second refresh check again, so a phone that slept through midnight or an installed app opened days later is cleaned up too.
- The service worker caches nothing, and `index.html` is served `no-cache`. A reload after the end therefore always gets the page without Wrapped.

**Device flags** (localStorage, per edition, so next year starts fresh):
- `wrapped-viewed-YEAR`: this device has opened Wrapped, so it shows the icon, not the banner.
- `wrapped-preview-viewed-YEAR`: the same, for the developer preview only, so previewing never changes what that phone shows for real.

They're removed when the edition ends.

**Order history is never touched.** Wrapped only reads orders. Ending it changes nothing in the database.

## The numbers

`public/wrapped/stats.js` is pure functions, with no page or database access, so it runs in the browser and in tests. Rules:

- **Every recorded order counts, whatever its status, Failed included.** This matches the site's Total value. There are no refund adjustments.
- Value is the sum of the amounts, added in cents.
- A year is the orders whose **order date** falls in it. A Jan 2027 order never touches 2026.
- **It's live**, with no snapshot or lock. A new or corrected order changes Wrapped the next time it's opened.
- **Ties are kept** (co-winners, shared ranks).
- Every claim needs minimum data. For example, a favorite store needs 2+ orders there, and a busiest month needs 3+ orders. Slides without enough data are skipped, never padded.
- Someone with no orders that year gets a short "nothing on the tracker yet" deck, then the group slides.
- Wording never assumes anything about orders that weren't recorded.
- While the year isn't over, slides say "the year so far". The intro shows "as of" the date.

It's built to be reused, for example for profile achievements or monthly recaps: give `WrappedStats.compute({ people, orders, categories, upNext }, year, { today })` any list of orders.

## Release notification

- Sent **once per edition** to every device with notifications on, whatever they chose in the logo menu.
- Title "Your 2026 Wrapped is here 🎉", with the body from the config.
- Tapping it opens that person's Wrapped (`/?wrapped=YEAR&person=NAME`). After the end, the same link opens the normal site.
- **Only on the live site:** Railway's `production` environment (`RAILWAY_ENVIRONMENT_NAME`). It never goes out from a computer, the tests or a Railway preview.
- `WRAPPED_PUSH=off` stops it. `WRAPPED_PUSH=on` forces it (don't).
- Only between `fromHour` and `untilHour` in `timeZone` (10 AM – 9 PM Indianapolis). The server checks when it starts and then every 5 minutes: a deploy inside those hours sends it right away, and one outside them sends it within 5 minutes of the next 10 AM, as long as Wrapped is still on. `sendNow: true` skips the hours and sends it as soon as the server starts (2026 used this to send it at launch); set it back to `false` for the next edition.
- **Never twice.** Before sending, the server claims the row `wrapped_push_YEAR` in the `meta` table in one statement, so restarts, redeploys or two servers running during a deploy can't repeat it. To send it again on purpose, raise `notification.round` (round 2 claims `wrapped_push_YEAR_2`, and so on) and deploy; each round still goes out only once. 2026 used round 2 for a second notification on Dec 19. Put it back to 1 for next year. If the server dies halfway through, the devices it hadn't reached don't get it (never twice beats late).

## Developer preview

Open **`/?wrapped-dev`** and type the key when asked:
- On the live site, set `WRAPPED_PREVIEW_KEY` on Railway first (a long random value). Without it the preview is refused there, for everyone.
- On your computer it works with any key.
- The key never goes in a URL, so it isn't in browser history or any server's request logs. It's sent once in a POST, checked on the server with a constant-time compare, and kept in that tab only (sessionStorage). Ten wrong keys from one address in 10 minutes (or 50 in all) are refused with "Too many tries".
- Nothing secret is in the page or its files: `dev.js` is only the panel, and it loads only after the server accepted the key.
- The site has no analytics, and the server doesn't log requests.

A panel then lets you:

- Open anyone's Wrapped, or jump straight to a slide. Replay with **Open**.
- Switch data:
  - live tracker
  - **SAMPLE** busy year
  - **SAMPLE** edge cases (no orders, 1–2 orders, ties)
  - live plus a pretend Dec 20 order
  - live plus a pretend Jan 2 next-year order (it must change nothing)
- Share or save the current slide (JPEG/PNG, hide amounts).
- Test reduced motion.
- Pretend dates: 1 hour before start, start day, Dec 25 11:59 PM, the moment it ends. Also **End it now (pretend)**, which removes everything in that tab exactly as the real end does. Reload to get it back.
- Show the banner again (the preview's own flag) and see the notification text.
- **Check the numbers:** for the chosen data, each person's order count and value next to the site's own sums for the year, the Failed and December orders counted, the group total, whether the people add up to the group, and each person's personality, badges and awards. Use it on the live site before and after a release.

Nothing in the preview sends notifications or writes anything: sample data, pretend orders and pretend dates exist only on that page, and nobody else sees them. Sample data is labeled **SAMPLE**.

## How to…

### Reactivate it next year
1. Copy last year's settings and set:
   - `year: 2027`
   - `activates: "2027-12-01T00:00:00-05:00"`, or whenever it should start
   - `expires: "2027-12-26T00:00:00-05:00"`
   - `enabled: true`
2. Bump `artVersion` (e.g. `"2027.1"`) if any art or fonts changed.
3. Review the copy in `public/wrapped/scenes.js`. Season-specific lines are "Happy holidays." and "See you in 2028". Search for `SOFAR`.
4. Preview everything with `/?wrapped-dev` and pretend dates (see "Test activation and expiry"), and run **Check the numbers**.
5. Run `npm test`. The season tests read the dates from the config.
6. Deploy (merge to `main`).

The device flags are per year, so everyone sees the banner again. The notification claims a new `wrapped_push_2027` row, so it goes out once more.

### Change the statistical year
Change `year`. Only orders dated in that year count. Dates and year are independent, so you could, say, run a 2026 recap in January 2027. Watch the "year so far" wording: it switches off automatically once the year is over.

### Update artwork and slides
- **Photos:** drop `NAME.webp` into `public/wrapped/art/` and deploy. The slides use any file there in place of the drawn sticker of the same name (`hero`, `card`, `crown`, `stamp`, `calendar`, `compass`, `heart`, `medal`, `cart`, `shades`, `megaphone`, `mirror`, `rocket`, `target`, `gift`, `dice`, `cash`, `cone`, `piggy`, `stopwatch`, `popper`). Keep each under about 120 KB (WebP, about 800 px). Bump `artVersion`. Prompts for every one are at the end of this file.
- **Slides:** each slide is one function in `public/wrapped/scenes.js`. Each draws an SVG in a 1080×1920 frame using the helpers in `kit.js` (text that shrinks to fit, torn paper, tape, stamps, logos, avatars).
  - Animations are CSS classes on groups (`A("pop", delay, …)`), defined in `wrapped.css`.
  - To add a slide: write the function, add it to the `make` map in `deck()`, and add its id to `slides` in the config.
  - Anything inside `class="noexport"` (buttons, confetti) is left out of shared images.
- **Fonts:** the static, Latin-only cut-downs are in `public/wrapped/fonts/`. If you add characters (accents, emoji), rebuild them from the originals.

### Modify achievements and personalities
All in `public/wrapped/stats.js`:

- **`BADGES`:** `[id, title, tier, kind, priority, rule(P, G), detail(P)]`.
  - Up to 6 are shown per person: one per family (the highest tier), ranked by tier, priority and rarity.
- **`PERSONALITIES`:** `{ id, title, line, color, ink, ok(P, G), s(P, G), why(P, G) }`.
  - Each person gets the one that fits best (`s`, the strength of the fit). Where possible nobody shares one. The Wildcard catches anyone nothing else fits.
  - Each needs art in `P_ART` in `scenes.js`.
- **`AWARDS`:** group awards with their rules and co-winners.
  - Each person sees **at most two** of their own: the most exclusive first, then a different kind. Nobody gets an award they didn't earn.
  - The ceremony slide lists them all.

Every rule must stay deterministic, use only tracker data and have a minimum, so a person with 2 orders can't "win" by default. Add a test in `test/wrapped.test.mjs` for anything new. To switch something off for one edition without deleting it, put its id in `off` in the config.

### Test activation and expiry
- `npm test` runs `test/wrapped.test.mjs`. It covers:
  - on through Dec 25 11:59:59 PM in Indianapolis, off at midnight
  - off before the start, off when `enabled: false`, and off next December until the config changes
  - the page block only while on
  - the preview key
  - the notification: never off the live site, waits for its hours, sent once, never twice, survives a failing device
  - the numbers: Failed counted, cent-exact totals, a December order added, a January order ignored, ties, zero or limited orders, at most two awards, `off` lists
- In the browser: use the preview's pretend dates. To see the real end on a running copy, start a local server with its clock moved past `expires`. Fresh loads, `?wrapped=` links and profiles must show nothing, and nothing from `/wrapped/` may be downloaded.

### Deploy a new annual edition safely
1. Branch, then update the config and copy. Preview every person and the SAMPLE edge cases.
2. `npm test`.
3. Check the dates in the PR: `activates` and `expires` with the right offset (`-05:00` in December for Indianapolis).
4. Set `WRAPPED_PREVIEW_KEY` on Railway if you want to preview on the live site.
5. Merge to `main`.
   - If `activates` has passed, it's on straight away, and the notification goes out once at or after `fromHour`.
   - If `activates` is in the future, nothing shows until then, and the notification waits too.

### Turn it off early
- **Quickest, needs a deploy:** set `enabled: false` (or `expires` to now) in `server/wrapped-config.js` and deploy. Open pages remove everything on their next check: when they're reopened, poll, or reload.
- **Stop only the notification:** set `WRAPPED_PUSH=off` on Railway and redeploy.

### Roll back a release
If something is badly wrong, put the site back exactly as it was before Wrapped:
1. **Fastest (no code):** in Railway, open the service's Deployments, pick the last deployment before the Wrapped merge and choose **Redeploy**. It's live again in a minute or two. The next push to `main` deploys `main` again, so follow with step 2.
2. **In git:** revert the Wrapped merge on `main` (`git revert -m 1 <merge commit>`) and push; Railway deploys it. The 2026 rollback point is `main` at `b3e7e6a` (the changelog merge just before Wrapped).
3. Order data is never touched by Wrapped, so there's nothing to restore. If the release notification already went out, the meta row `wrapped_push_2026` stays, so re-releasing later won't send it again (delete the row to allow one more).
4. Open pages: after a rollback the server stops sending the Wrapped block, so a reload or reopen shows the normal site. A page left open keeps Wrapped until it reloads.

## Files

- `server/wrapped-config.js`: the dates and settings
- `server/wrapped.js`: the page block, the notification, the preview key
- `public/app.js`: the "Store Wrapped" section (banner, icon, profile rows, links, expiry, preview key, number check)
- `public/styles.css`: the "Store Wrapped" section (banner, header icon, profile row, and the narrow-phone header rules, which apply all year)
- `public/wrapped/`, loaded only on open:
  - `stats.js`, `kit.js`, `art.js`, `scenes.js`, `player.js`, `wrapped.css`
  - `dev.js` (preview only)
  - `fonts/`, `art/`
- `test/wrapped.test.mjs`

---

## Appendix: photo prompts

The slides ship with drawn die-cut stickers for every object, so nothing is missing or marked unfinished. These photos are an optional upgrade: each one, once dropped in as `public/wrapped/art/NAME.webp`, replaces the drawn sticker of the same name.

Generate each one as a transparent PNG in ChatGPT, one object per image. If it adds text or a logo, regenerate it. Then trim it and convert it to WebP at about 800 px wide. The four cutouts from the original prototype (`boxes`, `bags`, `trophy`, `star`) are already in.

### Hero pile (`hero`)

- **Slides:** Intro
- **Generate:** 1024×1536, transparent PNG. Ships as 800 px wide WebP.
- **Placement:** Intro. Bottom-right, bleeding off the right edge, behind the big name type and in front of the torn strip. Rotated about −4°. About 70% of the slide's height.

**Prompt:**

> A tall, slightly precarious tower of mixed parcels and shopping bags: brown corrugated shipping boxes of different sizes, a bright pink paper shopping bag, a cobalt-blue shopping bag with rope handles, a glossy black gift box with a red ribbon, white tissue paper spilling out of the top bag. Shot from a low three-quarter angle so the tower feels heroic. Portrait orientation. Photorealistic studio product photograph, cut out and turned into a sticker: a thick, slightly irregular white die-cut border (about 3% of the image width) follows the object's silhouette, with a soft, short drop shadow. Fully transparent background outside the border. Vivid, saturated colour, crisp detail, soft key light from the upper left. No text, no letters, no numbers, no logos or brand names, no people or hands. The object is centred and fills about 85% of the canvas.

### Black metal card (`card`)

- **Slides:** Total order value, The Big Spender
- **Generate:** 1024×1024, transparent PNG. Ships as 640 px WebP.
- **Placement:** Total order value: tucked behind the receipt's top-left corner, rotated about −18°, two thirds visible. Big Spender: centre, large, tilted 12°.

**Prompt:**

> A matte black metal credit card with a gold EMV chip and a subtle brushed texture, lying at a slight angle, a thin gold edge catching the light. Completely blank: no numbers, no name, no network logo. Photorealistic studio product photograph, cut out and turned into a sticker: a thick, slightly irregular white die-cut border (about 3% of the image width) follows the object's silhouette, with a soft, short drop shadow. Fully transparent background outside the border. Vivid, saturated colour, crisp detail, soft key light from the upper left. No text, no letters, no numbers, no logos or brand names, no people or hands. The object is centred and fills about 85% of the canvas.

### Gold crown (`crown`)

- **Slides:** Favorite store, Store awards
- **Generate:** 1024×1024, transparent PNG. Ships as 480 px WebP.
- **Placement:** Favorite store: perched on top of the #1 logo sticker, tilted 14°, overlapping the sticker's top edge by about a quarter.

**Prompt:**

> A small, shiny gold paper-party crown with five points, each tipped with a tiny pearl, slightly crumpled like it has been worn at a party. Front three-quarter view. Photorealistic studio product photograph, cut out and turned into a sticker: a thick, slightly irregular white die-cut border (about 3% of the image width) follows the object's silhouette, with a soft, short drop shadow. Fully transparent background outside the border. Vivid, saturated colour, crisp detail, soft key light from the upper left. No text, no letters, no numbers, no logos or brand names, no people or hands. The object is centred and fills about 85% of the canvas.

### Rubber stamp (`stamp`)

- **Slides:** Busiest month
- **Generate:** 1024×1024, transparent PNG. Ships as 480 px WebP.
- **Placement:** Busiest month: hovering above the punch card, just over the busiest month's slot, as if it just stamped it. Tilted 20°.

**Prompt:**

> A classic wooden-handled rubber stamp with a red rubber base, slightly tilted, as if about to stamp. A few faint red ink specks on the base edge. Photorealistic studio product photograph, cut out and turned into a sticker: a thick, slightly irregular white die-cut border (about 3% of the image width) follows the object's silhouette, with a soft, short drop shadow. Fully transparent background outside the border. Vivid, saturated colour, crisp detail, soft key light from the upper left. No text, no letters, no numbers, no logos or brand names, no people or hands. The object is centred and fills about 85% of the canvas.

### Tear-off calendar page (`calendar`)

- **Slides:** Shopping habits, The Ghost & weekday awards, The Consistent One
- **Generate:** 1024×1024, transparent PNG. Ships as 640 px WebP.
- **Placement:** Shopping habits: top right, rotated 6°, partly behind the giant weekday word. Its blank face gets the day printed on it in the page.

**Prompt:**

> A single tear-off desk calendar page, bright white paper with a red header band at the top and two black binder rings, the bottom edge freshly torn and ragged. The page face and header are completely blank. Photorealistic studio product photograph, cut out and turned into a sticker: a thick, slightly irregular white die-cut border (about 3% of the image width) follows the object's silhouette, with a soft, short drop shadow. Fully transparent background outside the border. Vivid, saturated colour, crisp detail, soft key light from the upper left. No text, no letters, no numbers, no logos or brand names, no people or hands. The object is centred and fills about 85% of the canvas.

### Brass compass (`compass`)

- **Slides:** Store exploration, The Explorer, Store Explorer award
- **Generate:** 1024×1024, transparent PNG. Ships as 560 px WebP.
- **Placement:** Store exploration: bottom left, half off the edge, rotated −12°, the needle pointing roughly at the store count.

**Prompt:**

> A vintage open brass pocket compass with an aged cream dial and a red-and-black needle, lid open, seen from a three-quarter top view. The dial has only tick marks, no letters. Photorealistic studio product photograph, cut out and turned into a sticker: a thick, slightly irregular white die-cut border (about 3% of the image width) follows the object's silhouette, with a soft, short drop shadow. Fully transparent background outside the border. Vivid, saturated colour, crisp detail, soft key light from the upper left. No text, no letters, no numbers, no logos or brand names, no people or hands. The object is centred and fills about 85% of the canvas.

### Heart balloon (`heart`)

- **Slides:** Store soulmate, The Loyalist
- **Generate:** 1024×1024, transparent PNG. Ships as 560 px WebP.
- **Placement:** Store soulmate: between the two avatars, slightly above, tilted −6°, like it's tied to both. Loyalist: centre, large.

**Prompt:**

> A glossy red foil heart-shaped party balloon, slightly wrinkled at the seams, with a short curled ribbon at the bottom, matching the style of a silver foil star balloon. Photorealistic studio product photograph, cut out and turned into a sticker: a thick, slightly irregular white die-cut border (about 3% of the image width) follows the object's silhouette, with a soft, short drop shadow. Fully transparent background outside the border. Vivid, saturated colour, crisp detail, soft key light from the upper left. No text, no letters, no numbers, no logos or brand names, no people or hands. The object is centred and fills about 85% of the canvas.

### Gold medal (`medal`)

- **Slides:** Achievements
- **Generate:** 1024×1536, transparent PNG. Ships as 480 px wide WebP.
- **Placement:** Achievements: top right corner, ribbon running off the top edge, rotated 10°, overlapping the sticker sheet's corner.

**Prompt:**

> A gold sports medal hanging from a wide striped ribbon in cobalt blue and hot pink, the medal face plain and polished with a raised rim. Portrait orientation, ribbon at the top. Photorealistic studio product photograph, cut out and turned into a sticker: a thick, slightly irregular white die-cut border (about 3% of the image width) follows the object's silhouette, with a soft, short drop shadow. Fully transparent background outside the border. Vivid, saturated colour, crisp detail, soft key light from the upper left. No text, no letters, no numbers, no logos or brand names, no people or hands. The object is centred and fills about 85% of the canvas.

### Overflowing cart (`cart`)

- **Slides:** The Binger
- **Generate:** 1024×1024, transparent PNG. Ships as 640 px WebP.
- **Placement:** The Binger: centre-right, rotated −6°, wheels just above the personality name.

**Prompt:**

> A small chrome shopping cart heaped far too high with parcels, shopping bags and tissue paper, one box about to fall off the top. Three-quarter view. Photorealistic studio product photograph, cut out and turned into a sticker: a thick, slightly irregular white die-cut border (about 3% of the image width) follows the object's silhouette, with a soft, short drop shadow. Fully transparent background outside the border. Vivid, saturated colour, crisp detail, soft key light from the upper left. No text, no letters, no numbers, no logos or brand names, no people or hands. The object is centred and fills about 85% of the canvas.

### Sunglasses (`shades`)

- **Slides:** The Weekend Warrior
- **Generate:** 1536×1024, transparent PNG. Ships as 640 px WebP.
- **Placement:** Weekend Warrior: across the middle, rotated 8°, as if resting on the personality name.

**Prompt:**

> A pair of bold retro sunglasses with a glossy cherry-red frame and dark green lenses reflecting a bright sky, folded open, front view slightly from above. Landscape orientation. Photorealistic studio product photograph, cut out and turned into a sticker: a thick, slightly irregular white die-cut border (about 3% of the image width) follows the object's silhouette, with a soft, short drop shadow. Fully transparent background outside the border. Vivid, saturated colour, crisp detail, soft key light from the upper left. No text, no letters, no numbers, no logos or brand names, no people or hands. The object is centred and fills about 85% of the canvas.

### Megaphone (`megaphone`)

- **Slides:** The Trendsetter, Trendsetter & Opening Act awards
- **Generate:** 1024×1024, transparent PNG. Ships as 560 px WebP.
- **Placement:** Trendsetter: bottom left, pointing up and right at the title, rotated −20°, with drawn sound lines coming out of it.

**Prompt:**

> A bright red and white handheld megaphone with a black grip, angled to the right as if someone is about to shout through it. Three-quarter view. Photorealistic studio product photograph, cut out and turned into a sticker: a thick, slightly irregular white die-cut border (about 3% of the image width) follows the object's silhouette, with a soft, short drop shadow. Fully transparent background outside the border. Vivid, saturated colour, crisp detail, soft key light from the upper left. No text, no letters, no numbers, no logos or brand names, no people or hands. The object is centred and fills about 85% of the canvas.

### Hand mirror (`mirror`)

- **Slides:** The Copycat, Copycat award
- **Generate:** 1024×1536, transparent PNG. Ships as 480 px wide WebP.
- **Placement:** Copycat: right side, rotated 15°, its glass reflecting a second copy of the logo sticker drawn behind it.

**Prompt:**

> A vintage pink plastic hand mirror with an oval glass and a long handle, the glass showing only a soft, out-of-focus pale reflection. Portrait orientation, handle at the bottom. Photorealistic studio product photograph, cut out and turned into a sticker: a thick, slightly irregular white die-cut border (about 3% of the image width) follows the object's silhouette, with a soft, short drop shadow. Fully transparent background outside the border. Vivid, saturated colour, crisp detail, soft key light from the upper left. No text, no letters, no numbers, no logos or brand names, no people or hands. The object is centred and fills about 85% of the canvas.

### Toy rocket (`rocket`)

- **Slides:** The Comeback Kid
- **Generate:** 1024×1536, transparent PNG. Ships as 480 px wide WebP.
- **Placement:** Comeback Kid: launching from bottom right toward top left at 35°, with a drawn exhaust trail.

**Prompt:**

> A glossy retro tin toy rocket in red and cream with three fins and a round porthole, a small puff of white smoke at the base. Portrait orientation, nose up. Photorealistic studio product photograph, cut out and turned into a sticker: a thick, slightly irregular white die-cut border (about 3% of the image width) follows the object's silhouette, with a soft, short drop shadow. Fully transparent background outside the border. Vivid, saturated colour, crisp detail, soft key light from the upper left. No text, no letters, no numbers, no logos or brand names, no people or hands. The object is centred and fills about 85% of the canvas.

### Archery target (`target`)

- **Slides:** The Sniper
- **Generate:** 1024×1024, transparent PNG. Ships as 560 px WebP.
- **Placement:** The Sniper: centre, slightly behind the title, with an arrow dead in the bullseye.

**Prompt:**

> A round straw archery target with red, blue, black and white rings, one arrow with neon-yellow fletching stuck exactly in the bullseye. Front view, very slightly angled. Photorealistic studio product photograph, cut out and turned into a sticker: a thick, slightly irregular white die-cut border (about 3% of the image width) follows the object's silhouette, with a soft, short drop shadow. Fully transparent background outside the border. Vivid, saturated colour, crisp detail, soft key light from the upper left. No text, no letters, no numbers, no logos or brand names, no people or hands. The object is centred and fills about 85% of the canvas.

### Single gift box (`gift`)

- **Slides:** The Minimalist
- **Generate:** 1024×1024, transparent PNG. Ships as 480 px WebP.
- **Placement:** The Minimalist: small and alone in a lot of empty space, centre-low, perfectly straight. The emptiness is the joke.

**Prompt:**

> One small, perfectly wrapped cream gift box tied with a thin black satin ribbon and a neat bow. Minimal, elegant, centred, front three-quarter view. Photorealistic studio product photograph, cut out and turned into a sticker: a thick, slightly irregular white die-cut border (about 3% of the image width) follows the object's silhouette, with a soft, short drop shadow. Fully transparent background outside the border. Vivid, saturated colour, crisp detail, soft key light from the upper left. No text, no letters, no numbers, no logos or brand names, no people or hands. The object is centred and fills about 85% of the canvas.

### Pair of dice (`dice`)

- **Slides:** The Wildcard
- **Generate:** 1024×1024, transparent PNG. Ships as 480 px WebP.
- **Placement:** The Wildcard: two dice mid-tumble, top right, rotated at different angles.

**Prompt:**

> Two oversized glossy dice mid-tumble, one hot pink with white pips and one acid yellow with black pips, at different angles to each other. Photorealistic studio product photograph, cut out and turned into a sticker: a thick, slightly irregular white die-cut border (about 3% of the image width) follows the object's silhouette, with a soft, short drop shadow. Fully transparent background outside the border. Vivid, saturated colour, crisp detail, soft key light from the upper left. No text, no letters, no numbers, no logos or brand names, no people or hands. The object is centred and fills about 85% of the canvas.

### Cash stack (`cash`)

- **Slides:** Money awards (Still in Business, Financial Menace, Heavy Hitter)
- **Generate:** 1024×1024, transparent PNG. Ships as 560 px WebP.
- **Placement:** Money awards: bottom right, rotated −10°, overlapping the winner's avatar.

**Prompt:**

> A thick stack of crisp green paper banknotes held by a paper band, a few loose notes fanned out on top. The notes are generic, with no portraits, numbers or text. Three-quarter view. Photorealistic studio product photograph, cut out and turned into a sticker: a thick, slightly irregular white die-cut border (about 3% of the image width) follows the object's silhouette, with a soft, short drop shadow. Fully transparent background outside the border. Vivid, saturated colour, crisp detail, soft key light from the upper left. No text, no letters, no numbers, no logos or brand names, no people or hands. The object is centred and fills about 85% of the canvas.

### Traffic cone (`cone`)

- **Slides:** Chaos awards (The Universe Said No, Double Trouble)
- **Generate:** 1024×1536, transparent PNG. Ships as 480 px wide WebP.
- **Placement:** Chaos awards: bottom left, tipped over at 25°, under a band of hazard tape.

**Prompt:**

> A bright orange traffic cone with two reflective white bands, slightly scuffed. Portrait orientation. Photorealistic studio product photograph, cut out and turned into a sticker: a thick, slightly irregular white die-cut border (about 3% of the image width) follows the object's silhouette, with a soft, short drop shadow. Fully transparent background outside the border. Vivid, saturated colour, crisp detail, soft key light from the upper left. No text, no letters, no numbers, no logos or brand names, no people or hands. The object is centred and fills about 85% of the canvas.

### Piggy bank (`piggy`)

- **Slides:** The Responsible One award
- **Generate:** 1024×1024, transparent PNG. Ships as 480 px WebP.
- **Placement:** The Responsible One: centre, smug, rotated 6°.

**Prompt:**

> A glossy ceramic piggy bank in pastel pink with a coin slot on top, side three-quarter view. Photorealistic studio product photograph, cut out and turned into a sticker: a thick, slightly irregular white die-cut border (about 3% of the image width) follows the object's silhouette, with a soft, short drop shadow. Fully transparent background outside the border. Vivid, saturated colour, crisp detail, soft key light from the upper left. No text, no letters, no numbers, no logos or brand names, no people or hands. The object is centred and fills about 85% of the canvas.

### Stopwatch (`stopwatch`)

- **Slides:** Speedrunner & The Patient One awards
- **Generate:** 1024×1024, transparent PNG. Ships as 480 px WebP.
- **Placement:** Speed awards: top right, rotated 12°.

**Prompt:**

> A chrome mechanical stopwatch with a white face and a single red hand, crown button on top. The face has only tick marks, no numbers. Photorealistic studio product photograph, cut out and turned into a sticker: a thick, slightly irregular white die-cut border (about 3% of the image width) follows the object's silhouette, with a soft, short drop shadow. Fully transparent background outside the border. Vivid, saturated colour, crisp detail, soft key light from the upper left. No text, no letters, no numbers, no logos or brand names, no people or hands. The object is centred and fills about 85% of the canvas.

### Party popper (`popper`)

- **Slides:** Closing
- **Generate:** 1024×1024, transparent PNG. Ships as 560 px WebP.
- **Placement:** Closing: bottom left, pointing up and right, rotated −30°, with the page's confetti bursting out of it.

**Prompt:**

> A gold foil party popper cone mid-burst, with a spray of metallic streamers in pink, cobalt, and acid yellow coming out of the open end. Three-quarter view. Photorealistic studio product photograph, cut out and turned into a sticker: a thick, slightly irregular white die-cut border (about 3% of the image width) follows the object's silhouette, with a soft, short drop shadow. Fully transparent background outside the border. Vivid, saturated colour, crisp detail, soft key light from the upper left. No text, no letters, no numbers, no logos or brand names, no people or hands. The object is centred and fills about 85% of the canvas.

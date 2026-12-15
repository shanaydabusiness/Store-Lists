# Christmas update: North Pole After Dark V4 (approved foundation)

The refined Balanced (V3B) direction, plus a village you can walk into. This is still a prototype: nothing under `public/` or `server/` changes, and the V3 mockups in `mockups/christmas-v3/` are untouched for comparison.

## Approved decisions (locked)

- North Pole After Dark V4 is the visual foundation.
- Headings: Classic candy cane (`candy=classic`).
- Store logos: Status presents (`logos=status`), with the one-time delivery unwrap.
- Month panels: the recommended mix (`panels=mix`): ornament beside each month, thin gold accent, holly on the first panel only, rare peeking elf.
- Quality: Auto by default. Silent by default (there is no sound).

## What changed from V3B

- **Village:** buildings sit at different heights along curved, trodden paths. Fences, stone walls, benches, lamps and decorated trees fill the gaps without crowding.
- **Mountains:** irregular ridgelines that overlap, snow in the gullies, fog between the layers and a moonlit edge. The forest steps back in three tones.
- **Margins:** one continuous snowy slope down each side, with clusters of pines (some cut off by the edge), lanterns, a reindeer in the branches, footprints and hidden presents. It works on short pages and long lists.
- **Tunnels:** stone arches with keystones, snow on top, icicles, a signal and a maintenance lamp. The tunnel mouth brightens before the train comes out.
- **Characters:** each elf has their own habit (an oversized parcel, a slip on the ice, hot chocolate). Santa checks his watch, the reindeer shakes off snow and the snowman loses his hat.
- **Dashboard:** snow varies from card to card, and the ribbons and bows are richer. Secondary text has more contrast, and the filters are consistent. The scenery fades into the page, and snowfall thins over the numbers. The status colors are unchanged.
- **Lighting:** window light spills onto the snow, and things touching the ground have contact shadows. The train's headlight casts a cone, and the tree glows. Nothing blooms.

## The village explorer

Tap **Explore the village** in a page header, or the workshop itself. The header zooms into a full-screen version of the same village. Drag or swipe to look around. Tap a building or a friend's house for its panel. **Back to the dashboard** (or Esc) returns you to the spot you scrolled to.

| Place | Prototype panel |
| --- | --- |
| Santa's Workshop | The Christmas event hub |
| Friend houses (one each) | That friend's open parcels, delivered presents, top stores and status mix |
| Christmas tree | A shared group purchase |
| Train station | Incoming orders and deliveries, read from today's data |
| Post office | Virtual gifts and messages |
| Town hall | The Naughty and Nice leaderboard |
| Gift shop | The advent calendar and keepsakes |
| Frozen pond | Snowball fights |
| Library | Store Lists Wrapped |
| Santa's stable | Reindeer and Easter eggs |

The friend houses use the real names and order counts, read-only:

| Friend | House | Details |
| --- | --- | --- |
| Abram | A-frame | Glass gable and a deck, cranberry trim |
| Alex | Saltbox | Green clapboard, shutters, a porch roof |
| Jaxon | Log cabin | Stone chimney and a deep porch |
| Preston | Victorian | A turret, a bay window and Santa upstairs |
| Isaac | Cottage | A rounded roof, a round window, a flower box |

Doors open and windows switch on when tapped.

## Headings

`XK.candy(root, name)` draws the page title as an SVG on top of the real heading, which stays in the page for screen readers. The names are:

- `control`: the original white heading.
- `classic`: Classic candy cane.
- `glossy`: Glossy peppermint.
- `snow`: Snow-capped peppermint. Tap it and the snow falls off.
- `frost`: Frosted candy cane.

On Orders and Up Next the whole title gets the treatment. On Stores it's only "shop.". **Locked: `classic`** (the default since round 5).

## Logo presents and month panels (round 5)

`themes/gifts.js` and `gifts.css` decorate the store tiles in the Orders list and the monthly panels. Decorations are an overlay inside each tile, so the logo image, row height and tap targets don't change. A synchronous observer re-dresses rows the moment the app redraws them (every 20 seconds), before the browser paints, so nothing flickers or replays.

Logo treatments (`?logos=`): `control`, `bow`, `wrap`, `hat`, `snow`, `mix` (one piece per store, chosen by a hash of its name) and `status` (the pick).

| Status | Status presents |
|---|---|
| Ordered | gold ribbon and bow |
| Shipped | wrap + sleigh tag, occasional gold glint |
| Exchange | cranberry wrap + swap tag |
| Delivered, Fulfilled | unwrapped, a small curl of ribbon |
| Failed | plain logo |

The unwrap plays once, about a second, when an order this phone has seen open becomes delivered. Seen orders are remembered in `localStorage` (`xk-presents`); on a phone's first visit everything is recorded silently. A redraw mid-unwrap resumes it instead of restarting it.

Month panels (`?panels=`): `control`, `holly`, `ornament`, `gold`, `frost`, `elf` and `mix` (the pick: ornament, gold hairline, holly on the first panel, rare elf).

`lab/gifts-lab.html` shows every treatment on real logos and has the delivery demo.

## Quality levels

`?quality=` (saved per device in `localStorage` as `xk-quality`): `auto` (default), `full`, `balanced`, `low`, `off`. See `PERFORMANCE.md`.

## See it live, at full size

```bash
npm start
```

```bash
node mockups/christmas-v4/preview.mjs
```

Then open `http://localhost:3400/`. Options:
- `?candy=glossy` (or `control`, `classic`, `snow`, `frost`).
- `?logos=bow` and `?panels=holly` (see above); `?quality=low`.
- `?explore=1` opens the village.
- `?go=station` or `?go=friend:f3` jumps to a place.

Narrow the window below 640px for the phone layout. Set `APP_URL` if the app isn't on port 3000 and `PREVIEW_PORT` to move the preview off 3400.

## Rare events

These normally come on their own random timers. To fire one from the browser console:

```js
XK.event(document.body, "sleigh")
```

The events are: `gust`, `hat`, `sleigh`, `star`, `santa`, `window`, `wake`, `deer`, `peek`, `slip`, `cocoa`, `train`. The published prototype page has a developer panel with a button for each.

## Files

- `themes/`: all the theme code.
  - `kit.*`: shared snow, lights and helpers.
  - `npad*`: the dashboard and header scene; `npad4*` holds the V4 changes.
  - `candy.js`: the headings.
  - `village*`: the explorer.
  - `gifts.*`: logo presents, the unwrap and month panels.
  - `quality.*`: quality levels, pausing hidden tabs and off-screen scenes.
  - `snowcanvas.js`: canvas snow, measured and not recommended (kept for the benchmark).
  - `boot.js`: starts it all up.
- `preview.mjs`: a pass-through server that adds the theme to the running app.
- `tools/build-app.py <out> [app-url]`: builds a self-contained, read-only copy of the app with the theme, for sharing as a prototype. Saving is switched off in that copy.
- `tools/render4.cjs`: screenshots of any page, device, heading or village place.
- `stills/`: renders of every view, the before and after against V3B, the headings, the explorer and the houses.
- `lab/gifts-lab.html`: logo treatments on real logos and the delivery demo.
- `bench/`: the local benchmark (`node bench/bench.cjs`; it refuses Railway URLs), attribution and cost model, with results.
- `PERFORMANCE.md`: the performance, hosting cost and architecture report.
- `ASSESSMENT.md`: what it would take to build (its performance notes are superseded by `PERFORMANCE.md`).

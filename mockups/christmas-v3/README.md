# Christmas update: round 3, North Pole After Dark

The living North Pole village at midnight, relit for the After Dark palette. These mockups are kept separate from the app: nothing under `public/` or `server/` changes.

## Variations

| Theme id | Variation | Mix |
| --- | --- | --- |
| `npad-a` | **Cinematic**: a small, far-off village on a moonlit hill, with the train running behind it. Restrained; the dashboard leads. | 70% After Dark, 30% North Pole |
| `npad-b` | **Balanced**: the village fills the header, with the workshop, the station, elves at work and the train between two tunnels. | 50 / 50 |
| `npad-c` | **Immersive**: two rows of village, with a pond, a skater, a sled and lamps in front. Deep pine margins. | 30% After Dark, 70% North Pole |

All three share the same illustration set, lighting and dashboard. They differ in composition, density and how much room the world takes.

## See them live, at full size

```bash
npm start
```

```bash
node mockups/christmas-v3/preview.mjs
```

Then open `http://localhost:3300/?theme=npad-b` (or `npad-a`, `npad-c`). The preview passes everything through to the app and adds the theme on top. Tabs, sheets, hovers and every tap in the scene work. Narrow the window below 640px for the phone layout. Set `APP_URL` if the app isn't on port 3000, and `PREVIEW_PORT` to move the preview off 3300.

## Things to tap

- **Train:** whistles and lets off steam.
- **Tree:** cycles its lights through chase, warm white and breathe.
- **Dark cabin:** switches on, and its windows light the snow.
- **Snowman:** tips his hat and waves.
- **Reindeer:** shakes the snow off his back.
- **Mailbox:** the flag goes up and a letter pops out.
- **Moon:** sends a shooting star.
- **Snow on a stat card:** falls off.
- **Hidden presents:** in the snow, by the tunnels, in the margins and in the bottom snowbank. Each one you open counts up on the gift icon in the top bar.

Hovering gives a small preview of most of these.

Some things happen on their own, on independent timers:
- Santa at the workshop door or in a window
- elves peeking out
- a dark window waking up
- the train stopping at the station for presents
- an elf dropping a package
- the sleigh crossing the moon
- shooting stars

Reduce Motion holds everything still.

## Files

- `themes/kit.js`, `themes/kit.css`: the shared kit from round 2 (snowfall, snow caps, light strands, smoke, countdown).
- `themes/npad-art.js`: the illustration set, drawn as SVG and lit for night:
  - cabins, the workshop with a working clock, and the tree
  - the stable, the chapel and the station
  - tunnels, lamps and the snowman
  - elves, reindeer, Santa, the train and the sleigh
  - roof-line lights, window light pools and cast shadows
- `themes/npad.js`: the three compositions, the dashboard dressing (ribbons, bows, frost, snow caps, nav, gift hub) and the tap wiring.
- `themes/npad.css`: tokens, animations, tap reactions, hover states and the phone rules. Everything is scoped under `.xk-npad`.
- `stills/`: every view of each variation, on desktop (1280) and phone (390).
- `tools/`: Playwright scripts that drive the running app.
  - `render.cjs` takes screenshots at several sizes.
  - `clicktest.cjs` taps every target.
  - `snapshot.cjs` and `build-canvas.py` build the design canvas.

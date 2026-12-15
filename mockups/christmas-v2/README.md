# Christmas update: round 2 mockups

These mockups are kept separate from the app: nothing under `public/` or `server/` changes.

## Directions

| Theme id | Direction |
| --- | --- |
| `after-dark` | **Christmas After Dark**: a moonlit village, frosted cards, cranberry and champagne |
| `old-money` | **Old Money Christmas**: evergreen, oxblood, brass, tartan, a garland and wrapped stat cards |
| `north-pole` | **North Pole Village**: a living storybook village with elves, a train, Santa's workshop and reindeer |
| `northern-lights` | **Northern Lights**: a limited-time season event with an aurora, an advent gift track and loot-card stats |

## See them live, at full size

```bash
npm start
```

```bash
node mockups/christmas-v2/preview.mjs
```

Then open `http://localhost:3200/?theme=after-dark` (or `old-money`, `north-pole`, `northern-lights`). The preview passes everything through to the app and adds the theme on top. Tabs work, and so do the sheets and hovers. Narrow the window below 640px for the phone layout. Set `APP_URL` if the app isn't on port 3000.

`index.html` shows stills of every view on desktop and phone.

## Files

- `themes/kit.js`, `themes/kit.css`: shared parts:
  - snowfall in depth layers
  - snow caps with irregular accumulated drifts, shading and glints
  - light strands
  - chimney smoke
  - bows
  - the countdown
- `themes/<id>.js`, `themes/<id>.css`: each direction. Everything is scoped under `.xk-<id>` and honors Reduce Motion.
- `tools/`: the scripts that render the stills and build the design canvas.
  - `render.cjs` and `snapshot.cjs` drive the running app with Playwright.
  - `build-canvas.py` assembles the canvas boards from the snapshots.

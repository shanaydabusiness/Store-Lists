# North Pole After Dark V4: optimized build (mockup)

The approved V4 design (`../christmas-v4/`, unchanged) with the rendering optimization applied. Same artwork, same
interactions; far less work for the browser. Not wired into the production app.

## What changed

| File | Change |
|---|---|
| `themes/opt.js` (new) | Converts every moving shape inside the scene pictures into a small page-level "sprite" animated with transform/opacity, so the compositor runs it instead of the main thread. Details below. |
| `themes/quality.js`, `quality.css`, `boot.js` | Auto / Full / Balanced / Low / Off, persisted per device; paused in hidden tabs; dashboard paused under the explorer; reduced motion = Low without wake. |
| `themes/npad.css` | Ribbon sheen animates `transform` instead of `background-position`; the scarf drops a second 1 px nudge. |
| `themes/npad.js` | The workshop clock doesn't update in hidden tabs. |
| `themes/gifts.js` | The logo glint and the panel elf don't start while the explorer is open or motion is held (Low, paused). |
| `themes/npad.js`, `kit.js` | Frost and snow caps measure every card first, then draw: a long list re-renders 4–5× faster. |
| `themes/village.js` | The explorer's resize listener is removed on close (it kept every closed explorer in memory). |
| `themes/opt.js` (explorer) | The dashboard underneath isn't drawn while the explorer covers it; conversion starts once the camera lands. |
| `preview.mjs`, `tools/build-app.py`, `bench/lib.cjs` | `snowcanvas.js` is not used (measured: no gain over the DOM snow); `opt.js` is loaded instead. |

### How `opt.js` works

1. **Why:** a CSS animation on a shape inside an SVG restyles and repaints that SVG on the main thread every frame. V4 had about 400 of these, which kept a phone 80–95% busy while idle.
2. **Sprites:** each moving shape is copied, with its parent groups, into a small SVG of its own that is frozen in its resting pose. Its motion is then replayed on that box as `transform`/`opacity` keyframes. Those keyframes are sampled from the real animation: the shape is moved to each moment of its cycle and measured where it actually is. Fast spins get extra samples; train wheels turn 8,640°.
3. **Sampling in one batch:** every shape is moved to a given moment, then every shape is measured. That costs about 40 layout passes instead of one per sample.
4. **Stacking order:** whatever the picture draws on top of a moving shape is copied over its sprite as a static cover. Only opaque shapes are copied, because a see-through one would get brighter if drawn twice.
5. **Taps and rare events:** the original shapes stay in place, hidden and paused. When a tap or event changes how a shape, or a group around it, animates, the original takes over for as long as the change lasts. The sprite then resumes in the same phase.
6. **Off-screen:** sprite layers pause while their picture is off-screen. In the explorer, each part pauses on its own. Chrome otherwise keeps ticking off-screen composited animations on the main thread; the snowbank at the bottom of the page alone cost 30%.
7. **Explorer:** its world holds still while the camera flies in, is converted when the camera arrives, and is released when the explorer closes.
8. **Shared keyframes:** identical motions share one keyframes rule, so the app's redraws don't grow the style sheet.

## Run it

```bash
npm start
```

```bash
node mockups/christmas-v4-opt/preview.mjs
```

Benchmarks (local copy of the app only; they refuse any other URL):

```bash
node mockups/christmas-v4-opt/bench/run.cjs original-desktop opt-auto-desktop opt-auto-phone opt-low-phone
```

```bash
node mockups/christmas-v4-opt/bench/shots.cjs
```

See `READINESS.md` for the results and the production plan.

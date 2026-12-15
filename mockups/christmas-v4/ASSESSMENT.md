# Building North Pole After Dark for real

The dashboard theme is a contained piece of work. The village explorer is a bigger one, and most of its places need data the app doesn't keep yet.

## Measured on this prototype

| | |
| --- | --- |
| Theme code, gzipped | 112 KB in all. 37 KB of it is the village explorer, which only needs to load when someone opens it. |
| CSS animations on Orders | About 750. 314 of them are snowflakes. |
| Elements on the page | About 6,900 on the Orders dashboard. The header scene is 2,600 of them on a computer and 1,600 on a phone. The explorer adds about 9,400. |
| Building the explorer | 56 ms, or 96 ms with the CPU slowed 4× |
| Memory | About 10 MB with the explorer open. It held steady over 45 seconds, so there's no leak. |

This container has no graphics card, so frame rates measured here mean nothing. Test on your real phones before shipping.

Gzipped size of each theme file:

| File | Gzipped | What it is |
| --- | --- | --- |
| `npad.js` | 21.1 KB | Dashboard, header scene, interactions |
| `npad-art.js` | 18.6 KB | Village header artwork |
| `village.js` | 16.9 KB | Explorer camera, world, panels |
| `village-art.js` | 14.8 KB | Explorer buildings and houses |
| `npad4-art.js` | 9.5 KB | V4 mountains, tunnels, characters |
| `npad.css` | 9.0 KB | Dashboard styling |
| `village.css` | 5.7 KB | Explorer styling |
| `kit.js` | 5.4 KB | Snow, lights, shared helpers |
| `candy.js` | 4.6 KB | Peppermint headings |
| `npad4.css` | 4.3 KB | V4 styling |
| `boot.js` | 1.5 KB | Start-up |
| `kit.css` | 1.4 KB | Shared styling |

## Effort by feature

Each feature is rated out of 100. The last three need new data.

| Feature | What it involves | Effort |
| --- | --- | --- |
| Dashboard theme | Header village, cards, headings, margins | 35 |
| Candy headings | An SVG overlay on three titles | 15 |
| Village explorer, read-only | Camera, world, places, friend houses | 60 |
| Station, library, friend cards | Read from today's orders, so no new data | 20 |
| Advent, keepsakes, Nice List | New data: unlocks and points, per person | 75 |
| Messages and gifts | New data and notifications | 80 |
| Snowball fights, group tree | Live state shared between friends | 95 |

## Before it ships

> Superseded by **PERFORMANCE.md** (round 5), which measured this. The canvas snow idea below turned out to save nothing:
> the snow is already cheap. The real cost is animation inside the large SVG drawings.

1. **Still pictures + moving sprites** (see PERFORMANCE.md, change 1): measured 63% → 11% idle main thread on a slowed phone.
2. **Pause what you can't see.** Stop the header's animations once it scrolls off screen, and stop everything while the tab is hidden. (Done in the mockup.)
3. **Load the village on first tap.** Its 37 KB and roughly 9,000 elements only cost anything if someone goes in.
4. **Flatten the far layers.** This is part of change 1.
5. **Turn it on by date.** Show it from December 1 to 26, with an off switch in the logo menu (now the Off quality level).
   - Reduced motion is already respected.
   - Every tap still gives feedback without motion: a glow, a count or a panel.
6. **Test on real phones,** iPhone Safari especially, and from the Home Screen.

## Fixed during this pass

- **Lost card decorations.** The app redraws its lists every 20 seconds, and that used to strip the ribbons, bows and snow off the cards. The decorations are now added idempotently, and a watcher puts them back after every redraw.
- **Tunnels and explorer.**
  - A dark box appeared beside the right tunnel when zoomed in.
  - A hill ended in a hard straight edge.
- **Panels.**
  - The Town Hall avatars were stretched.
  - Panels stayed full height for short content.
  - On phones, the friend-house sheet hid the house itself.
- **Explore button.** On Stores and Up Next it sat on the moon or the workshop.

# Store Lists

Live site: thesquiggas.store. Railway deploys `main` automatically.

## Mockups first

For any change to how the site looks or works that isn't very simple, show the owner mockups and get approval before
building it. Draw them into the real screens with made-up data, and keep them in `mockups/<feature>/`.

## Changelogs

There is one changelog page for friends, and every new changelog goes into it.
Don't make a new artifact for each one.

- Artifact: https://claude.ai/artifact/9mLZkTaL1DJCMs4NrJztEJ
  (slug `46f9e46d-bba8-4c91-9475-efaf2a38e687`). It's public, so a republish
  needs `shared_live: "public"` and the artifact's current title.
- Source: `mockups/changelog/` (`index.html` plus its `s-*.png` screenshots).
  Edit it there, then publish those files to the artifact with
  `publish_files` (mode `replace`).
- Layout: the newest update is the main feature at the top, with its date in
  the eyebrow line, a one-line lede and one card per feature (one sentence of
  text and one phone screenshot each). Every earlier update sits inside the
  collapsed "Earlier updates" section, newest first, each as its own
  `section.release` with its date and a heading.
- Every update gets a new link preview picture (see Link previews).
- Keep it short; people skim it. Screenshots are phone size (390 wide at 2x)
  from a local demo server with made-up data, never real orders.

## Link previews

Anything the owner shares with friends as a link gets its own preview picture, made to be clicked on. Never leave it to
the automatic screenshot.

- The look the owner picked: a big, short hook that names a feeling or a question ("Where's my package?") with one word
  in color, one line under it, the logo, and the real screen tilted on the right with made-up data. Match the theme
  that's on (gold for New Year's), otherwise the site's blue, purple and pink.
- 1200x630 PNG under 1 MB. Chat apps show it about 500 wide, so check it reads at that size.
- Make it with `mockups/link-preview/make.cjs` (words and colors in `CARDS`). For a new look, show the owner options
  first.
- Changelog: save it as `mockups/changelog/preview.png` and publish it with the page. `index.html` names it right after
  its title, in `<link rel="artifact-thumbnail" href="preview.png">`. That works for any artifact published from files.
- The site itself: `public/og.jpg`, named in `public/index.html`.
- On a Claude link the picture sits in a light frame and its bottom sixth is cut off, so keep words out of there.
- Discord keeps the old picture for a link it has seen. Give the owner the link with a new ending each update (`?v=2`,
  `?v=3`...), which opens the same page but gets a fresh preview. `?v=2` was used on December 26, 2026.
- The line "Try out Artifacts created by Claude users" can't be changed on a Claude link.

## Store Wrapped

Switched off (`enabled: false`). A yearly, limited-time recap. Dates and settings are in `server/wrapped-config.js`,
everything else is explained in `WRAPPED.md`. It never turns itself on for a new
year: that needs new dates, reviewed and deployed on purpose.

## Seasonal themes

Christmas is switched off (`enabled: false`); New Year's is on for December 26, 2026 to January 5, 2027. When on, Christmas and New Year's come and go by themselves from the dates in `server/season-config.js`, on the server's
clock; everything else is explained in `SEASONS.md`. Like Wrapped, a new edition never turns itself on: it needs new
dates, reviewed and deployed on purpose. `npm test` and `npm run check:seasons` cover the boundaries.

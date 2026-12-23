# Guide screenshot tools

These retake every screenshot in the onboarding guide from a **local demo server with made-up data**, never the live
site. They aren't part of the app.

1. Start a demo of the build you want, with the nine real names and made-up orders:
   `SCRATCH=/some/dir FRESH=1 ./prod-up.sh` (port 3330), or with `ROOT=<checkout> PORT=3331` for another branch.
   (`prod-up.sh` uses `nine.mjs`; `h.cjs` signs people in on the demo.)
2. `BUILD=1b|2 BASE=http://localhost:3330 OUT=shots-out node gguide.cjs` writes one PNG per screenshot and
   `shots.json` with the highlight boxes. `ONLY=name,name` retakes just those.
3. `python3 sheet.py shots-out sheet.png` makes a contact sheet with the boxes drawn on, to check them.
4. `python3 build_guide.py shots-out drafts/guide-x "" ""` converts them to WebP and writes `shots.js`.
5. `node chkrefs.cjs drafts/guide-x/content.js shots-out/shots.json` checks that every step points at a real box.

They were written for the session's scratch folder, so expect to adjust paths.

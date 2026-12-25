# Releasing private access and Store Lists 2.0

Two separate deployments, in this order:

1. **Private access (Phase 1B)**: invitations, remembered devices and Manage Store › Members. **Approved and
   scheduled for 27 December 2026, 12:00 PM** (Indianapolis), from the branch `claude/phase-1b-release`.
2. **Store Lists 2.0, the Squad Update**: the floating dock, the Squad page and profiles people can personalize
   (Squad Phase 1 and 2 together), from `claude/squad-2-integration`. Target **30 December 2026**, but it needs its
   **own approval** first. Nothing deploys it automatically.

Apart from the approved Dec 27 deploy, nothing here happens by itself. Every other step is done on purpose, by a
person. Nobody but Preston creates or sends invitations, claims the owner account or turns on Require sign-in.

## The calendar

All times are Indianapolis time, the server's season clock.

| When | What | Deploy? |
|---|---|---|
| Dec 26, 00:00 | Christmas and Wrapped end; Grand Midnight starts (`season-config.js`) | no |
| Dec 26, 10:00 | Grand Midnight's "countdown" notification (until midnight) | no |
| Dec 26, 10:00 | The scheduled task updates the changelog with Grand Midnight (it's a page, not the site) | no |
| Dec 27, 09:00 | Scheduled pre-flight: tests, Grand Midnight, changelog, rollback point; asks for the recovery phrase | no |
| **Dec 27, 12:00** | **Private access** goes live (scheduled), with Require sign-in **off**. Then owner setup and invitations, by Preston | yes |
| Dec 27–29 | Everyone joins; check phones, Home Screen apps and notifications | no |
| **Dec 30** | **Store Lists 2.0**, only once approved; changelog and guide; then the 2.0 notification at 6 PM, only once 2.0 is live and checked | yes, if approved |
| Dec 31–Jan 2 | New Year's Eve, midnight, the "happy" notification (Jan 1, 10:00 to midnight) | **no deploys**, unless approved for a critical issue |
| Jan 5, 00:00 | Grand Midnight ends by itself; Squad stays | no |
| Around Jan 5 | Preston reviews who has joined, then turns on Require sign-in himself if he wants it. Never automatic | no (a switch) |

### What could get in the way

- **Notifications.** Neither deploy is inside a seasonal notification window (Dec 26 and Jan 1). Even a restart in
  the middle of one can't send twice: each device's copy is claimed in `push_deliveries` before it's sent.
- **Require sign-in must stay off until after January 1.** While it's on, a phone whose notification subscription
  isn't yet linked to a signed-in device gets nothing, including New Year's "happy" one. Subscriptions link
  themselves the next time that phone (or Home Screen app) opens the site signed in.
- **Railway variables redeploy.** Adding `OWNER_RECOVERY_KEY` redeploys the site, so do it on Dec 27, not Dec 26. If
  Railway shows it as a staged change, deploy it together with the Phase 1B merge.
- **The changelog source.** The Grand Midnight version that the Dec 26 task publishes lives on
  `claude/loving-gates-y04vhh` (commit `f788fe5`). The release branch carries that same `mockups/changelog`, so
  `main` has it from Dec 27, and the 2.0 changelog is built on it. The Dec 26 task itself is untouched.
- **The short address.** Invitation links always use `https://www.thesquiggas.store`, so they work whether or not
  the short address (the Namecheap reminder) is fixed yet.
- **Grand Midnight and the Squad page.** 2.0 launches during the New Year's theme. The dock, the Squad page's
  heading and its cards get the theme's gold. People's own banners, pictures, frames and colours are never
  changed. It all goes away by itself at 00:00 on January 5, even on a page that's left open (checked).
- **ACCESS.md** used to plan private access for after January 5. It now follows this calendar.

## December 27: private access

### Before

`claude/phase-1b-release` is `claude/phase-1b-access` with `main` merged in (the Ordered by fixes and the
short-address redirect), plus three release additions: the recovery check below, a clearer Members tab, and the
Grand Midnight changelog source. `claude/phase-1b-access` itself is unchanged.

The scheduled pre-flight (09:00) does these and reports back:

- [ ] `main` hasn't moved since the release branch was made (`226fd22`). If it has, `main` is merged into the release
      branch again first.
- [ ] `npm test` and `npm run check:seasons` pass on the release branch.
- [ ] The live site shows Grand Midnight (its page settings have the New Year's window and no Christmas).
- [ ] The public changelog shows the Grand Midnight update (the Dec 26 task ran).
- [ ] The rollback point is written down: `main`'s commit before the merge, and Railway's deployment before it.
- [ ] A backup was taken today (see `BACKUPS.md`), by Preston.

### 1. The owner's recovery phrase

1. Make a phrase only you know, at least 20 characters. On a Mac, Terminal: `openssl rand -base64 30`. Keep a copy
   somewhere safe, such as your password manager.
2. Railway › the Store Lists project › the app service › **Variables** › **New Variable**.
3. Name: `OWNER_RECOVERY_KEY`. Value: the phrase. Add it.
4. Railway redeploys (or shows **Deploy** for the staged change). Wait for the deploy to finish.
5. Reply **key set** in the Claude chat. The phrase is never needed there.

Do this on the morning of Dec 27, before 12:00. **Without that reply, the 12:00 deploy waits** and Claude lets you
know. After the deploy it's checked without seeing the phrase:
`https://www.thesquiggas.store/api/auth/status` says `"recovery": "ready"` (or `"missing"` if it isn't set, or
`"used"` once you've signed in with it).

### 2. Deploy

At 12:00 the scheduled task merges `claude/phase-1b-release` into `main` (a merge commit, so it can be reverted in one
step) and pushes. Railway deploys it. On start, the database gets its new tables and columns by itself (all
additive; see ACCESS.md). Then it checks:

- [ ] The site opens and works exactly as before for someone who isn't signed in.
- [ ] `/api/auth/status` says `"private": false` and `"recovery": "ready"`.
- [ ] Grand Midnight is still showing.

Then it updates the public guide to the invitation version (`drafts/guide-1b/`): today's guide with the "Your
invitation and sign-in" section, new screenshots, and no Squad topics. Preview: https://claude.ai/artifact/88ScrzdHz4sHz3sYfMZXnH

It does nothing else: no invitations, no owner sign-in, no notifications, and Require sign-in stays off.

### 3. Your own devices

1. On your **iPhone, in Safari**: open `https://www.thesquiggas.store/join#recover`, enter the phrase, tap
   **Sign in**. This is now the owner's device. The phrase works once.
2. **Your Home Screen app** signs in separately from Safari. In Safari, tap the logo › **Add a device**. That shows a
   6-digit code (10 minutes, once). Open the Home Screen app, tap the logo › **Have a code?**, and enter it.
3. **Your computer**: the same, with a new code from the phone (logo › Add a device), entered at the site's
   **Have a code?**.
4. Keep at least two devices signed in. If you ever lose every one, set a **new** `OWNER_RECOVERY_KEY` and use
   `/join#recover` again.

### 4. Invitations for the other eight

Abram, Alex, Isaac, Jaxon, Caleb, Kadyn, Simon and Logan:

1. Manage Store › **Invitations** › the person › **Invite** › **Copy** (or **Share**).
2. Send it to them yourself (Messages, Discord…). The site doesn't send anything. Each link is for one person,
   works once, and lasts 7 days.
3. They open it, check it says their name, and tap **Join as (name)**.
4. On iPhone, the welcome page then shows a code for the Home Screen app: they open the app and enter it.
5. Manage Store › **Members** groups everyone under **Joined**, **Not joined yet** and **Paused**, with a summary
   line ("3 of 9 members joined · 4 invitations waiting · 1 expired"). An expired invitation says so in red.
   **Invitations** lists the waiting and expired ones; **Devices** lists every signed-in device.

### Notifications and devices

- A phone's notification subscription isn't tied to a sign-in until that phone (or its Home Screen app) opens the
  site signed in; then it's linked automatically. Nobody needs to turn notifications on again.
- While Require sign-in is **off**, every subscription keeps getting notifications, linked or not, exactly as today.
- Once it's **on**: unlinked subscriptions get nothing, and neither do signed-out devices or paused people.
- A device that's signed out (by its owner or by you) stops getting notifications straight away.

### People who haven't joined yet

With Require sign-in off, nothing changes for them: they can open the site, see every order, every store, Up Next,
the Squad page and everyone's profiles, and add orders. What they can't do, from 2.0 on, is edit their own profile.
That needs a signed-in device, and the page tells them so.

### Dec 27–29: checks

- [ ] Everyone has joined (Manage Store › Members), on their phone and their Home Screen app.
- [ ] A test notification arrives on a signed-in iPhone's Home Screen app (logo › Send a test).
- [ ] An order added from a signed-in device says who added it.
- [ ] On a physical iPhone, in Safari and the Home Screen app: the join page, the code page and the logo menu fit and
      work with the keyboard.

**Rollback:** Railway › Deployments › the previous deployment › **Redeploy**. The old code ignores the new tables,
so nothing in the database needs undoing; deploying private access again later picks up where it left off
(devices stay signed in). In an emergency, `PRIVATE_ACCESS=off` in Railway opens the site whatever the switch says.

## December 30: Store Lists 2.0

### Before

- [ ] **Preston approves the 2.0 deploy** (separately from Dec 27).
- [ ] Private access has been live since Dec 27 without problems.
- [ ] Merge the new `main` into `claude/squad-2-integration`. Run `npm test`, `npm run check:seasons` and the profile
      tests against Postgres (`PROFILES_TEST_PG`; see `PROFILES.md`).
- [ ] The physical iPhone checklist below passes on the preview (or is accepted as a known risk).
- [ ] Members, account names and order history are unchanged after the migration (main → private access → 2.0).
- [ ] Notification subscriptions are all still there (`push_subs` count unchanged).
- [ ] Grand Midnight's styling around Squad ends at 00:00 on January 5 (checked with the season clock).
- [ ] The changelog still has the Grand Midnight update as its latest, until 2.0's goes up.
- [ ] A backup was taken today.

Already checked on Dec 23, on this branch with the release branch merged in (to be repeated after Dec 27's `main`):

- `npm test` 154/154, `npm run check:seasons` 99/99, browser sweep 154/154 (320 px to desktop, Safari and Home
  Screen layouts, keyboard, back, scroll, uploads, reduced motion).
- One database taken through today's site, then private access, then 2.0, then 2.0 again: the nine people, their
  colours, all 42 orders (same amounts, statuses and dates) and the notification subscriptions are identical at
  every step. Each person keeps the same permanent id. `profiles` is created empty.
- The Squad page's gold styling is gone at 00:00 on January 5, including on a page left open across midnight.

### Deploy

1. Merge `claude/squad-2-integration` into `main` and push. Railway deploys it. On start, the `profiles` and
   `profile_photos` tables are created (empty). Everyone starts with their usual colours and initials, and no
   made-up bios or pictures.
2. Check on a phone: the dock, the Squad page with all nine, a profile, and **Edit** on your own (save something,
   then reset it).
3. Check on a computer: Squad is in the top bar, and order rows have no profile pictures.

### The changelog

The friends' changelog is one page (`mockups/changelog/`, published to the existing changelog artifact; see
`CLAUDE.md`).

1. Start from the Grand Midnight version: `git checkout f788fe5 -- mockups/changelog`.
2. Copy `drafts/changelog-2.0/index.html` and its five new screenshots (`s-dock`, `s-squad`, `s-profile2`, `s-themes`,
   `s-crop`) into `mockups/changelog/`. 2.0 becomes the main feature; Grand Midnight moves into Earlier updates.
3. Publish those files to the changelog artifact (`publish_files`, mode `replace`, `shared_live: "public"`, title
   "What's new in Store Lists"), and commit `mockups/changelog/` to `main`.

There's a private copy to review first: https://claude.ai/artifact/We7ovgCRmwwxG2FeyjbJRZ

### The guide

There are two complete versions, each with every screenshot retaken: the nine real names, made-up orders and
amounts, and the current interface.

| | Sources | Private draft | Goes up |
|---|---|---|---|
| Invitations | `drafts/guide-1b/` | https://claude.ai/artifact/88ScrzdHz4sHz3sYfMZXnH | Dec 27, after the deploy is checked |
| Store Lists 2.0 | `drafts/guide-2.0/` | https://claude.ai/artifact/NiT8eRXxgsnwAJmu9dcqPi | Dec 30, only once 2.0 is live |

- The Dec 27 version shows the top bar, as the site will then. The 2.0 version shows the dock throughout and adds a
  **Squad and profiles** section (12 topics).
- Both have `PREVIEW: false` and `LIVE_MODE: "invite"`, so friends see one guide with no switch.
- `index.html` has two fixes: the "Preview only" banner and the preview switch only show while `PREVIEW` is on.
- To put one up: `publish_files` to the public guide (slug `39c9c4ff-967c-4d9b-8cd7-24cf52c38644`, title "Welcome to
  The Squiggas", `shared_live: "public"`), mode `replace`, with every file in that folder.
- The screenshots come from a local demo with made-up data (`gguide.cjs`), never the live site.

### The 2.0 notification

`server/announce-config.js` has it, switched **off**:

- Title: **Store Lists 2.0 is here 🎉**
- Body: **The biggest update yet. Meet the Squad, customize your profile, choose your banner and make it yours.**
- Tapping it opens the Squad page (`/?view=squad`).
- Window: Dec 30, 6 PM to midnight (Indianapolis time).

It has its own key (`announce:store_lists_2_0`) and its own switch, and never mixes with the seasonal ones:
`ANNOUNCE_PUSH=off` stops it without touching New Year's. Each device gets it once, even across restarts. Only the
live site sends it.

It goes out only in this order: 2.0 is approved, deployed and checked; then a separate one-line commit sets
`enabled: true` and is deployed before 6 PM. If 2.0 isn't live by then, that commit isn't made and the window passes
at midnight with nothing sent. It is never switched on in the same deploy as 2.0.

### Rollback

Railway › Deployments › the private-access deployment › **Redeploy**. Private access keeps working. The older code
ignores the profile tables, so profiles come back as they were if 2.0 is deployed again. To also delete the profile
data, and only after a backup: `drop table profile_photos; drop table profiles;`. Then publish the previous changelog
and guide files again if they were already updated.

## Physical iPhone checklist

1. **Dock:** the gap above the Home indicator in Safari (toolbar shown and hidden) and in the Home Screen app.
   The last order can be scrolled above the dock.
2. **Keyboard:** typing a search, a new order, your display name and bio. The dock hides while the keyboard is up and
   the field stays visible.
3. **Photos:** from the library and the camera, including a HEIC photo. The cropper opens; pinch-zoom and drag feel
   right.
4. **Back:** swiping back out of a profile, the editor (with unsaved changes it asks first) and the cropper.
5. **Weak signal:** saving a profile on a slow connection. It finishes or says it couldn't, and keeps your changes.
6. **Grand Midnight:** the gold dock and the Squad page title look right next to people's own colours.
7. **Another device:** a profile changed on one phone shows on another after reopening the app.

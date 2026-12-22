# Releasing private access and Store Lists 2.0

Two separate deployments, in this order:

1. **Private access (Phase 1B)**: invitations, remembered devices and Manage Store › Members. Planned for **27 December 2026**.
2. **Store Lists 2.0, the Squad Update**: the floating dock, the Squad page and profiles people can personalize
   (Squad Phase 1 and 2 together). Planned for **30 December 2026**.

Nothing here happens by itself. Every step is done on purpose, by a person.

## The calendar

All times are Indianapolis time, the server's season clock.

| When | What | Deploy? |
|---|---|---|
| Dec 26, 00:00 | Christmas and Wrapped end; Grand Midnight starts (`season-config.js`) | no |
| Dec 26, 10:00 | Grand Midnight's "countdown" notification (until midnight) | no |
| Dec 26, 10:00 | The scheduled task updates the changelog with Grand Midnight (it's a page, not the site) | no |
| **Dec 27** | **Private access** goes live, with Require sign-in **off**. Owner setup, then invitations | yes |
| Dec 27–29 | Everyone joins; check phones, Home Screen apps and notifications | no |
| **Dec 30** | **Store Lists 2.0** goes live; changelog and guide; the 2.0 notification at 6 PM if you switch it on | yes |
| Dec 31–Jan 2 | New Year's Eve, midnight, the "happy" notification (Jan 1, 10:00 to midnight) | **no deploys** |
| Jan 5, 00:00 | Grand Midnight ends by itself; Squad stays | no |
| Jan 5 or later | Turn on Require sign-in, if you want it, once everyone's in | no (a switch) |

### What could get in the way

- **Notifications.** Neither deploy is inside a seasonal notification window (Dec 26 and Jan 1). Even a restart in
  the middle of one can't send twice: each device's copy is claimed in `push_deliveries` before it's sent.
- **Require sign-in must stay off until after January 1.** While it's on, a phone whose notification subscription
  isn't yet linked to a signed-in device gets nothing, including New Year's "happy" one. Subscriptions link
  themselves the next time that phone (or Home Screen app) opens the site signed in.
- **Railway variables redeploy.** Adding `OWNER_RECOVERY_KEY` redeploys the site, so do it on Dec 27, not Dec 26. If
  Railway shows it as a staged change, deploy it together with the Phase 1B merge.
- **The changelog source isn't on `main`.** The Grand Midnight version that the Dec 26 task publishes lives on
  `claude/loving-gates-y04vhh` (commit `f788fe5`). The 2.0 changelog is built on that version (see below), not on
  `main`'s older copy.
- **The short address.** Invitation links always use `https://www.thesquiggas.store`, so they work whether or not
  the short address (the Namecheap reminder) is fixed yet.
- **Grand Midnight and the Squad page.** 2.0 launches during the New Year's theme. The dock, the Squad page's
  heading and its cards get the theme's gold. People's own banners, pictures, frames and colours are never
  changed. It all goes away by itself at 00:00 on January 5, even on a page that's left open (checked).
- **ACCESS.md** used to plan private access for after January 5. It now follows this calendar.

## December 27: private access

### Before

- [ ] `main` is what's live, and Grand Midnight is showing.
- [ ] Merge `claude/phase-1b-access` into a copy of `main` and run `npm test` and `npm run check:seasons` on the
      result. (The Phase 1B branch doesn't have `main`'s last five commits, the Ordered by fixes and the short-address
      redirect. It merges cleanly, and those stay.)
- [ ] A backup was taken today (see `BACKUPS.md`).

### 1. The owner's recovery phrase

1. Make a phrase only you know, at least 20 characters. On a Mac, Terminal: `openssl rand -base64 30`. Keep a copy
   somewhere safe, such as your password manager.
2. Railway › the Store Lists project › the app service › **Variables** › **New Variable**.
3. Name: `OWNER_RECOVERY_KEY`. Value: the phrase. Add it.
4. Railway redeploys (or shows **Deploy** for the staged change). Wait for the deploy to finish.

### 2. Deploy

Merge the Phase 1B branch into `main` and push. Railway deploys it. On start, the database gets its new tables and
columns by itself (all additive; see ACCESS.md). Then check:

- [ ] The site opens and works exactly as before for someone who isn't signed in.
- [ ] Manage Store › Access shows **Require sign-in: off**.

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
5. Manage Store › **Members** shows who has joined; **Devices** shows their devices.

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

- [ ] Private access has been live since Dec 27 without problems.
- [ ] Merge the new `main` into `claude/squad-2-integration`. Run `npm test`, `npm run check:seasons` and the profile
      tests against Postgres (`PROFILES_TEST_PG`; see `PROFILES.md`).
- [ ] The physical iPhone checklist below passes on the preview (or is accepted as a known risk).
- [ ] A backup was taken today.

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

The private draft (https://claude.ai/artifact/NiT8eRXxgsnwAJmu9dcqPi) has everything from today's guide plus a new **Squad and profiles** section (12 topics: the Squad
page, profiles, editing, pictures, banners, themes, frames, colours, unsaved changes and signing in). It also
updates the topics that described the top bar, and the two-minute tour. Its sources are in `drafts/guide-2.0/`.

- The guide's text is in `content.js`; `shots.js` and `shots/*.webp` are its pictures.
- To publish: copy `drafts/guide-2.0/{content.js, shots.js, index.html}` and `drafts/guide-2.0/shots/*` over the
  public guide's files, keeping the rest. Set `PREVIEW: false` first. `LIVE_MODE` is already `"invite"`.
- `index.html` has one fix: the "Preview only" banner now shows only while the preview switch is on.
- Suggested: on **Dec 27**, make just the two-line change in the public guide (`PREVIEW: false`,
  `LIVE_MODE: "invite"`, plus that banner fix), so the invitation topics are there the day invitations go out. Add
  the Squad section on Dec 30.

### The 2.0 notification

`server/announce-config.js` has it, switched **off**:

- Title: **Store Lists 2.0 is here 🎉**
- Body: **Meet the Squad. Customize your profile, choose a banner, equip a frame and explore everyone's new
  profiles.**
- Tapping it opens the Squad page (`/?view=squad`).
- Window: Dec 30, 6 PM to midnight (Indianapolis time).

It has its own key (`announce:store_lists_2_0`) and its own switch, and never mixes with the seasonal ones:
`ANNOUNCE_PUSH=off` stops it without touching New Year's. To send it, set `enabled: true` in the 2.0 merge (or in a
follow-up deploy before 6 PM). Each device gets it once, even across restarts. Only the live site sends it.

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

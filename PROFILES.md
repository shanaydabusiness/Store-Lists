# Profiles (Squad 2.0, Phase 2)

Everyone has a profile on the Squad page. Each person can personalize their own with a picture, a banner or one of 12
themes, a frame, an accent colour, a display name, pronouns and a short bio. Everything is free for everyone.
Nothing is locked.

- **Code:**
  - `public/cosmetics.js`: the catalog of themes, frames, colours and limits, plus the name rules. The server and the
    page use the same file.
  - `public/themes.js`: the artwork for the 12 theme banners (SVG, drawn in the page).
  - `public/profiles.js`: each person's look, as the page draws it, and saving.
  - `public/profile-edit.js`: the editor and the cropper.
  - `public/profiles.css`, plus `public/squad.js` (Squad page and profiles, from Phase 1).
  - `server/profiles.js`: the API. `server/images.js`: checks and cleans uploaded pictures.
- **Tests:** `test/profiles.test.mjs`. `PROFILES_TEST_PG=postgres://…` runs them on a real, throwaway Postgres
  database instead of the embedded one.

## Names

- **Account name** (`people.name`): permanent, and the only name used on orders, filters, Person menus, Updates,
  Manage Store, history and notifications. Profiles never change it.
- **Display name:** only on the Squad page and on profiles, with the account name shown under it.
  - At most 24 characters, on one line. Invisible and control characters are removed.
  - It can't look like anyone else's account name or display name. The comparison (`nameKey`) ignores case, spaces,
    punctuation, accents and lookalike letters (Cyrillic а, 0 for o, 1 for l). So nobody can be "Pres ton" or
    "Рreston". A unique index on `profiles.display_key` stops two people from saving the same name at once.
  - Your own account name is always allowed, and so is leaving it empty.
- **Pronouns** (16 characters) and **bio** (120 characters): optional and empty by default.

## Who can change what

- **Your own profile only.** The server works out who you are from your device's sign-in (Phase 1B), never from a name
  the page sends. That applies even while Require sign-in is off: a guest can look at Squad, but can't edit anything.
- **Paused members** keep their profile as it was, but can't change it (403).
- **The owner** can remove someone's picture, banner, display name, pronouns or bio, or reset the whole profile. Each
  needs a confirmation, can't be used on the owner's own profile, and is recorded in Manage Store › Activity as
  "Profile reset" with what was removed. It's under ••• on that person's profile, and only shows when there's
  something to remove.
- **No noise:** profile changes make no Updates and send no notifications.
- **Rate limit:** 60 saves an hour per person.

## Pictures and banners

- **Made on the device:** the cropper lets you move, pinch or slide to zoom, and previews the circle or the banner on a
  phone and on a computer. It then makes a 512 × 512 picture or a 1500 × 500 banner, in WebP (JPEG on browsers that
  can't make WebP). It lowers the quality until the result is at most 300 KB (picture) or 600 KB (banner). Photos up to
  25 MB are accepted, and very large ones (over 16 megapixels) are shrunk first so older phones don't run out of memory.
- **HEIC:** iPhones usually convert to JPEG when a photo is picked. If a browser can't open the file, the editor says
  so and suggests a screenshot or Most Compatible.
- **Checked on the server** (`server/images.js`): the format is read from the file's own bytes, not from what the page
  says. The size must be exactly 512 × 512 or 1500 × 500, at most 300 or 600 KB. No animation. Then the metadata,
  including any GPS location, is removed before saving: EXIF and XMP (and in a JPEG, comments and every other APP
  section).
- **Stored** in their own table, `profile_photos`, not in `photos`, so the order-photo clean-up can never touch them.
  Saving puts the new image in, points the profile at it, and only then deletes the old one, all in one transaction.
  If anything fails, the old image stays and the editor keeps every unsaved change.
- **Served** at `/api/profile-photos/:id`, cached for a year (an ID never changes its picture). With Require sign-in
  on, only signed-in devices can load them, like everything else under `/api`.
- **Size:** about 5–20 KB for drawn artwork. Real photos are usually 30–150 KB as a picture and 80–350 KB as a banner.
  The limits cap all nine people at about 8 MB.

## Themes, frames and colours

- **12 themes:** Midnight, Carbon, Aurora, Sunset, Ocean, Emerald, Royal, Crimson, Glacier, Monochrome, Champagne
  and Cyber. Each has its own artwork and accent colour. An uploaded banner replaces the theme.
- **9 frames:** No frame, Default, Minimal silver, Metallic gold, Neon, Chrome, Carbon, Aurora and Holographic.
- **12 accent colours,** or Match my theme (the default).
- **Defaults:** someone who never customized keeps their usual colours and initials, a banner made from their own
  colours, and the Default frame. There's no row in `profiles` for them.
- **IDs are permanent.** Saved profiles store the IDs (`midnight`, `gold`, `teal`…), so never rename or reuse one.
- **Adding more later** (achievement frames, limited banners, titles): add the item to `public/cosmetics.js` with a
  `from` other than `"everyone"`, and decide who may use it in `mayUse()`. Today everything says `from: "everyone"`,
  and nothing locked is ever shown.

## API

- `GET /api/state` also returns:
  - `profiles`: one entry per customized person, `{person, display, pronouns, bio, theme, accent, frame, picture,
    banner, v}`.
  - `me.id`.
  - `access.paused`.
- `PUT /api/profile` saves your own. Send only what changed, plus `version` (the `v` you started from; 0 if you never
  saved).
  - A field you leave out stays as it is. `""` or `null` clears it.
  - `picture` and `banner` take a `data:image/webp|jpeg;base64,…` to replace, or `null` to remove.
  - If the profile changed since `version` (another device), the answer is 409 and nothing is saved.
- `POST /api/admin/profiles/:id/reset` (owner only) takes `{confirm: id, fields: ["picture"|"banner"|"display"|
  "pronouns"|"bio"] | ["all"]}`.
- `GET /api/profile-photos/:id` returns a picture or banner.

## Database

Two new tables in `server/schema.sql`. They're created at start-up if missing, and nothing existing changes:

- `profiles`, keyed on `person_id` (→ `people.id`): `display_name`, `display_key`, `pronouns`, `bio`, `theme`,
  `accent`, `frame`, `picture_id`, `banner_id`, `version`, `updated_at`, `updated_by`.
- `profile_photos`: `id`, `person_id`, `slot` (picture or banner), `mime`, `data`, `bytes`, `created_at`.

## Releasing Store Lists 2.0

Squad Phase 1 and 2 are on `claude/squad-2-integration`. That branch is Phase 1B (private access), plus Squad
Phase 1, plus Phase 2. The release plan, with dates, checklists, the changelog, the guide, the 2.0 notification and
rollback for each step, is in `RELEASE-2.0.md`. In short:

1. **Private access first, on its own** (Dec 27). Invite everyone. Require sign-in stays off until after January 1.
2. **Bring this branch up to date.** Merge the new `main` into `claude/squad-2-integration`, then run `npm test`,
   `npm run check:seasons` and the profile tests on Postgres.
3. **Store Lists 2.0** (Dec 30). Merge into `main` (Railway deploys it), then publish the changelog and the guide.

## Rolling back

- **Squad 2.0 only:** redeploy the previous `main` commit in Railway (or revert the merge). Older code ignores the
  `profiles` and `profile_photos` tables (this was checked by running Phase 1B against a Phase 2 database), so
  nothing needs to be undone in the database, and redeploying 2.0 later brings everyone's profiles back as they were.
- **To also remove the data,** only if you're sure: `drop table profile_photos; drop table profiles;`. Take a backup
  first (see `BACKUPS.md`).
- **One person's profile:** use the owner's ••• › Reset everything on their profile.

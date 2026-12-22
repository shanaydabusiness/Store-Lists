# Private access

Everyone gets their own sign-in, and the owner can make the site private. There are no passwords, no email and no
accounts to register. Each person's phone or computer stays signed in.

- **Code:**
  - `server/auth.js`: how devices sign in, and the rules
  - `server/access.js`: who may do what
  - `server/access-routes.js`: the API
  - `public/join.js`: the invitation, private and recovery pages
  - `public/manage.js`: Manage Store
- **Tests:**
  - `test/auth.test.mjs`
  - `test/access.test.mjs`

## How it works

- **People.** Everyone on the list has a permanent number (`people.id`). Invitations, devices and later profile
  features point at that number. Orders, lists and follow-ups still point at the name, as they always have, so
  nobody's history moves. Nobody is ever deleted: the owner pauses (suspends) people instead.
- **One owner.** Preston is the owner, and the database allows only one. The owner can't be paused, can't lose their
  last signed-in device by accident, and has no co-owner.
- **Invitations.** The owner makes a link for one person in Manage Store › Invitations (`/join#i=…`).
  - It lasts 7 days and works once.
  - Opening it only shows "You're invited, Name." It's used only when the person taps **Join as Name**. A link
    preview in Messages, Discord or similar can't use it up.
  - The secret is after the `#`, so it never reaches the server's logs or a preview's server.
  - Make another invitation for each extra device. "Replace" cancels the ones still waiting.
- **Devices.**
  - **The cookie.** A joined browser keeps a random secret in a cookie its scripts can't read. The cookie lasts 400
    days and renews itself as the device is used. The database keeps only a SHA-256 of it.
  - **Labels.** Each device is listed with a plain label ("iPhone · Safari", "Mac · Chrome", "iPhone · Home Screen
    app") and when it was last used. The browser's full self-description isn't kept.
  - **Signing out.** Each person can sign out any of their own devices, "everywhere else" or "everywhere". The owner
    can sign out anyone's.
  - **What signing out does.** A signed-out device stops working on its next request. That includes open tabs,
    because each page checks again while a sheet is open on a private site. Its notifications stop too: its
    subscription is removed.
- **6-digit codes** (Settings › Add a device).
  - For the iPhone Home Screen app, which doesn't share Safari's sign-in, and for a new phone.
  - A code lasts 10 minutes, works once, and works only while the device that showed it is still signed in.
  - Each person can have at most 3 codes waiting at once.
  - Wrong codes are limited to 8 per address and 30 in all per 10 minutes.
- **Require sign-in** (Manage Store › Access). It's **off** until the owner turns it on, and nothing turns it on by
  itself.
  - **Off:** the site works exactly as before for anyone with the link. People who have joined are simply signed in,
    and their orders show who added them.
  - **On:** anyone not signed in gets only the "This store is private." page, plus what signing in needs: the
    invitation page, icons, the install manifest, the notification worker and `/healthz`. Every API answers 401 and
    every app file is refused.
  - Turning it on or off asks for confirmation and needs the owner's signed-in device.
- **Who added it.**
  - Whose order it is (`orders.person`, which counts for their statistics) and who added it (`orders.created_by_id`)
    are kept apart. For example, Preston adds Jaxon's order: it's Jaxon's order, "added by Preston".
  - Deleting keeps `deleted_by_id`. Editing, deleting, restoring and deleting for good are in Manage Store ›
    Activity.
  - Orders from before sign-in show no "added by". Nothing is made up for them.
- **Activity.**
  - Kept 365 days.
  - Holds: invitations made, used, replaced and cancelled; devices added and signed out; pausing and reactivating;
    order changes; and the Require sign-in switch.
  - Never holds: addresses, the browser's full description, or anything secret.
- **Notifications.**
  - A subscription turned on while signed in belongs to that device, and its "whose device" is the signed-in person.
  - Subscriptions from before sign-in keep working while the site is open. They're linked to the device
    automatically the next time it opens the site signed in.
  - While Require sign-in is on, an unlinked subscription gets nothing.
  - A signed-out device or a paused person gets nothing.
  - The Grand Midnight notifications are unchanged. They go to every subscription that's allowed at the moment they
    go out.

## Who can do what

| | Owner | Member (signed in) | Not signed in, site open | Not signed in, site private |
| --- | :-: | :-: | :-: | :-: |
| See orders, stores, Up Next, profiles, statistics | ✓ | ✓ | ✓ | – |
| Add orders for anyone, edit, update status, follow-ups, ratings | ✓ | ✓ | ✓ | – |
| Up Next lists, stores, budgets, notifications | ✓ | ✓ | ✓ | – |
| Delete an order (to Recently Deleted) | ✓ | ✓ | ✓ | – |
| Restore an order | any | ones they deleted | ones deleted by someone not signed in | – |
| Delete for good (from Recently Deleted, after naming it) | ✓ | – | – | – |
| Their own devices: list, add with a code, sign out | ✓ | ✓ | – | – |
| Manage Store: members, invitations, everyone's devices, activity, Require sign-in | ✓ | – | – | – |
| Open an invitation, enter a code, owner recovery | ✓ | ✓ | ✓ | ✓ |

The server enforces all of this. The app only hides what someone can't use. Requests that change something must come
from the site's own pages: another site's requests are refused.

## First-time owner setup

1. In Railway, open the app service › **Variables**. Add `OWNER_RECOVERY_KEY` as a long phrase only you know, at
   least 20 characters. For example, on a Mac: `openssl rand -base64 30`. Railway redeploys.
2. On your phone, open `https://www.thesquiggas.store/join#recover`, enter the phrase and tap Sign in. This device is
   now the owner's. Each phrase works once.
3. Settings › **Add a device** shows a code. Enter it on your other devices, including the Home Screen app (on its
   private page, under "Have a code?"). Keep at least two devices signed in.

Nobody else can do this: it needs the phrase, which only exists in Railway's variables. Five wrong tries lock it for
15 minutes.

## Inviting friends

1. Manage Store › **Invitations** › the person › **Invite**. Then **Copy** (or **Share**), and send it to them
   yourself. Nothing is sent by the site.
2. They open it, check it says their name, and tap **Join as Name**. They're signed in on that browser.
3. If they use the Home Screen app on iPhone: after joining in Safari, the welcome page shows a 6-digit code. They
   open the app and enter it on its "This store is private." page (or in Settings › Add a device later).
4. Manage Store › **Members** shows who has joined, and **Devices** shows their devices.

A link that has expired, was used, or was cancelled says so, and tells them to ask you for a new one. People who
haven't joined stay on the list: anyone can still add orders for them.

## Lost or replaced phone

- **Someone lost a phone:** Manage Store › Devices › that device › **Sign out**, or they do it themselves from another
  of their devices. Then send them a new invitation, or they add the new phone with a code.
- **Safari dropped the sign-in** (cleared website data, or Private Browsing): a new invitation or a code from another
  of their devices.
- **The owner lost every device:** set `OWNER_RECOVERY_KEY` in Railway to a **new** phrase. The old one won't work
  again. Then open `/join#recover`. If you still have one device, use Add a device instead.

## Emergency: open the site again

Set `PRIVATE_ACCESS=off` in Railway's variables. The site is then open whatever the Require sign-in switch says, and
Manage Store says so. Remove the variable to go back.

## Rollout

The plan (dates and checklists in `RELEASE-2.0.md`): deploy on **27 December 2026**, during Grand Midnight but outside
both of its notification windows, and a few days before Store Lists 2.0.

1. **Deploy** with Require sign-in off: the site keeps working for everyone exactly as before. Then set up the owner
   (above).
   - Until step 4, **anyone with the link can still use the site, as today**. Signing in adds attribution and device
     management but doesn't keep anyone out.
2. **Invite** each friend, and check they've joined (Manage Store › Members).
3. **Check:** everyone who needs it has their phone and Home Screen app signed in, and notifications still arrive.
4. **The owner turns on Require sign-in** in Manage Store › Access. Nothing turns it on automatically.
   Not before 2 January 2027: while it's on, a phone whose notifications aren't yet linked to a signed-in device
   would miss New Year's notification.

### What the database change does

The change runs by itself on start. It is additive and safe to run again:

- **`people`** gains:
  - `id` (a permanent number for each person, assigned on the first start)
  - `role` (Preston becomes the owner; everyone else is a member)
  - `suspended_at`
  - `created_at`
  - unique indexes on the id, on the name ignoring case, and on the single owner
- **Caleb, Kadyn, Simon and Logan** are already on the list. They were added in their own release on
  21 December 2026 (meta `people_2027_01`, which keeps them from ever being added again). Here they simply get ids
  and the member role, like everyone else.
- **New tables:** `invites`, `devices`, `pair_codes`, `admin_log`.
- **New columns:**
  - `orders.created_by_id` and `orders.deleted_by_id`
  - `push_subs.device_id`
- **Settings in `meta`:** `require_signin` (missing means off), `code_key`, `recovery_used`.

Nothing existing is changed or removed. Take a manual backup first (`BACKUPS.md`).

## Rollback

Redeploy the previous commit in Railway (Deployments › the previous one › Redeploy). The old code ignores the new
tables and columns, so it runs normally on the upgraded database. Two things to know:

- **The old code doesn't know about sign-in.** Even with Require sign-in on, the site is open to anyone while the
  old code runs.
- **Rolling forward again picks up where it was.** Devices stay signed in, invitations and the switch are kept, and
  orders added in between simply have no "added by".

Nothing needs undoing in the database. This was tested on Postgres 16:

- main → this branch → main → this branch, with every existing row identical after the upgrade
- six people tapping Join on one invitation at the same moment: one wins

## Limits

- **Rate limits and the 30-second sign-in cache are per server instance**, and a restart resets the limits. That's
  fine for one Railway instance. Signing out or pausing clears the cache at once on the instance that did it.
- **Pausing someone while the site is open** stops their devices being signed in (until they're reactivated), but
  they can still use the site like anyone else who isn't signed in. It only keeps them out once Require sign-in is on.
- **Browsers can drop the 400-day cookie early.** Safari after clearing website data, Private Browsing, or a new
  phone. Then a new invitation or a code is the way back in.
- **Device labels are only a guess** from what the browser says about itself.
- **Names can't be changed** in Manage Store. Display names come with Profiles 2.0, as a separate column.

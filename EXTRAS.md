# Extras: packages and tags

Optional tools in Settings (tap the logo). Both are off for everyone until they switch them on, each person for
themselves. The server sends their data only to people who have them on, so nobody else's pages change.

## Live tracking (needs a key)

1. Make an account at ship24.com and pick the Tracking API plan. The free one covers 10 new packages a month.
2. Copy the API key from its dashboard.
3. In Railway, open the service, then **Variables**, and add `SHIP24_API_KEY`.

Each number counts once, when it's added; checking it again is free. Only the tracking number is sent to Ship24.
Without a key, or once the month's packages are used up, packages still work: mark one delivered by hand and its
reminder goes out as usual.

## How it behaves

- **Who sees a package:** one on an order, everyone with Packages on. One on its own, only the person who added it.
- **Who gets its alerts:** only the person who added it, each one once, and only while they have Packages on.
- **Late or stuck:** past its date, no scans for 5 days, or the carrier reports a problem. Sent between 9 AM and 9 PM.
- **Reminders** go out at 9 AM, 3 to 30 days after delivery.
- **Checks:** every 2 to 3 hours on the way, every 30 minutes once it's out for delivery. Never after delivery.
- **Finished:** two days after delivery (or after its reminder) a package moves to Finished and leaves the order's row.
- **Tags** are shared by everyone with Tags on. People can add their own and remove those; the first five stay.
- A deleted order's packages and tags hide with it, and come back if it's restored.

## Files

`server/extras.js` (who has what on), `server/packages.js` (alerts, routes), `server/tracking.js` (Ship24),
`server/tags.js`, `public/extras.js`, `public/extras.css`, `public/carriers.js` (which carrier a number belongs to).
Tests: `test/packages.test.mjs`, `test/extras.test.mjs`. `TRACKING_URL` points at a stand-in for Ship24 when testing.

# Extras: packages, tags and return deadlines

Optional tools in Settings (tap the logo). All are on for everyone, and each person can switch any of them off
for themselves. The server sends their data only to people who have them on, so someone with one off doesn't see it at
all. A device where nobody has picked a name yet shows none of them.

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
- **Just added:** Ship24 often has nothing for a new number at first, even when the carrier does. It's asked again every 2
  minutes, then every 10, then every 30 for the first day.
- **Checks:** every 2 to 3 hours on the way, every 30 minutes once it's out for delivery. Never after delivery.
- **Finished:** two days after delivery (or after its reminder) a package moves to Finished and leaves the order's row.
- **Tags** on an order are seen by everyone with Tags on. The list to pick from is each person's own ("Edit tags"): a tag
  someone makes is only on their list, and others can add it to theirs. Taking one off a list leaves it on orders. A tag
  that's on nobody's list and no order is deleted, except the five starting ones.
- **Return deadlines** count from the day an order was delivered, or to a day picked by hand. Reminders go out at 9 AM, 7
  and 2 days before, to who set it. The label turns amber for the last 3 days. Sent back, Kept and Returned end it.
- **Before it arrives** (Ordered or Shipped) the order sheet has two small buttons, "+ Add tag" and "+ Return window".
  A window picked then starts its countdown on delivery, with the reminders for who picked it.
- **A store's window is remembered:** its next order starts the same countdown when it's marked Delivered, with the
  reminders for whoever's order it is. Removing a countdown forgets the store's window too.
- A deleted order's packages, tags and countdown hide with it, and come back if it's restored.

## Files

`server/extras.js` (who has what on), `server/packages.js` (alerts, routes), `server/tracking.js` (Ship24),
`server/tags.js`, `server/returns.js` (return deadlines), `public/extras.js`, `public/extras.css`, `public/carriers.js` (which carrier a number belongs to).
Tests: `test/packages.test.mjs`, `test/returns.test.mjs`, `test/extras.test.mjs`. `TRACKING_URL` points at a stand-in for Ship24 when testing.

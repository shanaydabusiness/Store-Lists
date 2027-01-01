# Store Lists

Track orders, browse your favorite stores, and plan shared orders with friends.

- **Orders**: every order with status, dates, who ordered it, and a 1–5 star rating.
  Filter by status, person, store category and date, and sort by date or amount. Leaving Orders resets them.
  Tap a card at the top for its breakdown in a pop-up: **Top shopper** ranks everyone (#1, #2, …) for a month (step through months, or All time); #1's orders show, and opening anyone else's closes the one that was open. **Total value** shows each month's total (tap one for its ranking); **On the way** lists open orders, waiting longest first; **Avg time to keep** shows each store's average, slowest first. Tap an order to open it, then close it to get back.
- **Stores**: the store list by category, with logos; tap a store for its totals, history and notes. Anyone can add a note about a store (only its writer can change or delete it); it also shows on a new order for that store, and stores with notes have a small mark.
- **Up Next**: everyone's card, with the stores they plan to order from. Type store names and press return (commas add several); items are optional: tap a store to add some with a photo (paste a screenshot) or a product link that fills itself in, set a budget for the store, or mark it as ordered.
- **Follow Up**: on any order, set a reminder to reach out to the store about an issue or a delay, a number of business days after it was delivered. On the day, only the person picked gets a notification (and one more the next business day if it isn't marked done).
- **Tracker**: an order that has moved through more than one step shows a bubble per step with the days since the step before (`3d 4d 2d`: 3 days to ship, 4 more to arrive, 2 more until the exchange). Open the order for its full tracker, with each step's date and the total. Orders that were exchanged keep a small ⇄ mark whatever they say now, and the Status filter has **Ever exchanged**.
- **Profiles**: tap someone's avatar (on an order, in a store's history, on their Up Next card, or **View profile** at the bottom of Top shopper) for everything about them: total spent, average days to deliver and to keep compared with everyone, exchanges and returned orders, where their orders stand, month by month (tap a month for its orders) and their top stores.
- **Updates**: a button next to the title lists what everyone else changed since this device last looked: new orders, status changes, new stores, Up Next additions and follow-ups set for you (not small edits or deletions). It only shows while something is new; closing it marks it all seen. The first time, it shows the last 3 days.
- **Notifications**: get a phone notification for new orders, status changes (Exchange, Kept, Returned, and optionally Shipped and Delivered) and new stores. Each person picks what they want on their own device.
- **Recently Deleted**: deleting an order hides it everywhere at once (lists, totals, profiles, store stats, Wrapped, Updates, reminders) but keeps it for 30 days. **Undo** shows for 10 seconds; after that, **Recently Deleted** at the bottom of Orders brings it back with its steps, rating and follow-up. Nobody is notified of a restore. After 30 days it's removed for good by the daily cleanup.
- **Stuck orders**: an order still Ordered, Shipped or Exchange with no status change for 7 days notifies the person it belongs to (again each week it stays stuck). If they don't get these, it goes to Preston instead, so Preston can check with them.

There's no sign-in: people pick their initials when they add something. Each device also remembers who's using it (asked once, the first time it saves a change; change it by tapping the logo), so Updates can say who did what and leaves out your own changes.

Step history (and so the tracker, the exchange mark and the speeds) started when this went live: older orders have two steps, Ordered and their status at the time. Moving a step back along Ordered → Shipped → Delivered, or changing back within 10 minutes, counts as fixing a mistake rather than a new step.

## Run it on your computer

Needs [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. The first run creates a local database in `.data/` with the starting orders and stores. Delete `.data/` to start over. `SEED=demo npm run dev` starts it with made-up people and orders instead (`server/seed-demo.js`), for screenshots and previews.

Backups and restoring: see [BACKUPS.md](BACKUPS.md).

Fits (outfits in Up Next, and where to buy each piece): see [FITS.md](FITS.md).

Extras (packages, tags and return deadlines, on for everyone, and each person can switch them off in Settings): see [EXTRAS.md](EXTRAS.md).
Sign-in, invitations, Manage Store and making the site private: see [ACCESS.md](ACCESS.md).

## Deploy on Railway

1. In Railway, create a project and add a **PostgreSQL** database.
2. Add a service from this GitHub repo.
3. In the service's **Variables**, add `DATABASE_URL` and set it to `${{Postgres.DATABASE_URL}}`.
4. Under **Settings → Networking**, generate a domain.
5. Optional: add `FIRECRAWL_API_KEY` (from firecrawl.dev) to the service's **Variables**. Link auto-fill then falls back to Firecrawl for stores that block normal page reads. Each fallback read uses a few Firecrawl credits.

On first start the app creates its tables and loads the starting data. Each push to the deployed branch redeploys.

## Notifications

Each person turns them on once, on their own phone:

1. **iPhone:** open the site in Safari, tap **Share** → **Add to Home Screen**, then open Store Lists from the new icon. (iPhones only allow notifications from Home Screen apps, on iOS 16.4 or newer.) **Android / computer:** just open the site.
2. Tap **Turn on** on the card at the top of Orders (or tap the **logo** in the top-left any time), pick who you are, choose what you want to hear about, and tap **Turn on notifications**.
3. Tap **Send a test** to check it works.

On by default: new orders, Exchange, Kept, Returned, new stores and stuck orders. Shipped and Delivered can be switched on. Your own changes never notify you. A change waits about a minute before it's sent, so fixing a mistake straight away (or deleting an order you just added) sends nothing.

### Stuck orders

Once a minute the server looks for orders still **Ordered**, **Shipped** or **Exchange** whose status hasn't changed in 7 days (Delivered, Kept and Returned never count). Each one goes to the person whose order it is, only to their devices with **Stuck orders** switched on. If none of their devices get these (notifications off, or the switch off), it goes to Preston's devices instead, saying whose it is, so Preston can let them know. If nobody gets it, it waits until someone turns them on.

- It goes out between 9:00 AM and 9:00 PM in the phone's time zone; overnight ones wait for the morning. Several at once are one notification.
- While the order stays stuck, one more every 7 days. A new status starts the count over.
- Optional: `STALE_DAYS` changes the 7 days; `STALE_FALLBACK` changes who gets them for people who don't (Preston).

### Follow Up

Open an order, tap **Follow up**, choose how many business days to wait (counted from the delivery date, or from today if it hasn't arrived), add a note, and pick who to remind. Business days skip weekends and the main US holidays (New Year's Day, Memorial Day, Independence Day, Labor Day, Thanksgiving, Christmas).

- The reminder goes out at 9:00 AM on that day, in the time zone of the phone that set it, only to the devices of the person picked (whatever their other notification choices). If it isn't marked done, one more goes out the next business day.
- Any saved order can have one, whatever its status. Moving an order to Exchange, Kept or Returned clears the reminder it had before (set a new one from the order if you still need it).
- On Orders, a **Follow up** button next to the title lists the open ones; while one is overdue it turns into a red strip. Tap ✓ once you've reached out.
- If that person hasn't turned notifications on anywhere yet, the reminder waits and goes out once they do.
- Optional: `FOLLOW_UP_HOUR` (0–23) changes the 9:00 AM send time.

Nothing to set up on Railway: the app makes its notification keys on first start and saves them in the database. To use your own instead, set `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`. Changing the keys means everyone has to turn notifications on again.

## How it's built

- `server/`: Node + Express API, Postgres (`pg` on Railway, embedded PGlite locally); `push.js` sends the notifications (Web Push)
- `public/`: the web app (plain HTML, CSS, JavaScript)
- Seasonal themes (Christmas, New Year's) and Store Wrapped switch themselves on and off on the server's clock: `SEASONS.md`, `CHRISTMAS.md`, `WRAPPED.md`
- `mockups/`: design mockups (the original, and `history/` for the tracker, profiles and Updates)

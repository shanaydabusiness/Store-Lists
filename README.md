# Store Lists

Track orders, browse your favorite stores, and plan shared orders with friends.

- **Orders**: every order with status, dates, who ordered it, and a 1–5 star rating.
- **Stores**: the store list by category, with logos; tap a store for its totals and history.
- **Up Next**: shared lists for upcoming orders: add items with a photo (paste a screenshot) or a product link that fills itself in, open the product from the list, and set a spending budget per store.
- **Notifications**: get a phone notification for new orders, status changes (Exchange, Credited, Failed, and optionally Shipped and Delivered) and new stores. Each person picks what they want on their own device.

There's no sign-in: people pick their initials when they add something.

## Run it on your computer

Needs [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. The first run creates a local database in `.data/` with the starting orders and stores. Delete `.data/` to start over.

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

On by default: new orders, Exchange, Credited, Failed and new stores. Shipped and Delivered can be switched on. Your own changes never notify you. A change waits about a minute before it's sent, so fixing a mistake straight away (or deleting an order you just added) sends nothing.

Nothing to set up on Railway: the app makes its notification keys on first start and saves them in the database. To use your own instead, set `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`. Changing the keys means everyone has to turn notifications on again.

## How it's built

- `server/`: Node + Express API, Postgres (`pg` on Railway, embedded PGlite locally); `push.js` sends the notifications (Web Push)
- `public/`: the web app (plain HTML, CSS, JavaScript)
- `mockups/`: the original design mockup

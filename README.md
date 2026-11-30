# Store Lists

Track orders, browse your favorite stores, and plan shared orders with friends.

- **Orders**: every order with status, dates, who ordered it, and a 1–5 star rating.
- **Stores**: the store list by category, with logos; tap a store for its totals and history.
- **Up Next**: shared lists for upcoming orders: add items with a photo (paste a screenshot) or a product link that fills itself in, open the product from the list, and set a spending budget per store.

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

## How it's built

- `server/`: Node + Express API, Postgres (`pg` on Railway, embedded PGlite locally)
- `public/`: the web app (plain HTML, CSS, JavaScript)
- `mockups/`: the original design mockup

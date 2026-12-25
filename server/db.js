// Database access.
// - With DATABASE_URL set (Railway), connects to that Postgres.
// - Without it (your laptop), runs an embedded Postgres (PGlite) stored in ./.data, so no setup is needed.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

let query, tx, exec, close, kind;

// On Railway the app's own disk is wiped on every deploy, so the embedded database would lose data.
// Refuse to start there without a real database instead of quietly using a temporary one.
const onRailway = Object.keys(process.env).some((k) => k.startsWith("RAILWAY_"));
if (onRailway && !process.env.DATABASE_URL) {
  console.error(
    "\nDATABASE_URL is not set, so there's no lasting database to save to.\n" +
    "In Railway: open this service > Variables > add DATABASE_URL = ${{Postgres.DATABASE_URL}}\n"
  );
  process.exit(1);
}

if (process.env.DATABASE_URL) {
  const { default: pg } = await import("pg");
  // Idle connections are kept for 30 s (pg's default is 10 s). Every open page asks for /api/state every 20 s, so with
  // 10 s the pool closed its connections between polls and opened new ones for each (about 5 a poll, measured: each
  // costs a Postgres sign-in and a new Postgres process). With 30 s they stay open while anyone has the site open,
  // and still close when nobody does (60 s would keep 3-4 open all the time: the once-a-minute jobs would keep them
  // alive). PG_IDLE_MS changes it, for measuring.
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5, idleTimeoutMillis: Number(process.env.PG_IDLE_MS) || 30_000 });
  kind = "postgres";
  query = (text, params) => pool.query(text, params);
  exec = (sql) => pool.query(sql);
  tx = async (fn) => {
    const client = await pool.connect();
    try {
      await client.query("begin");
      const result = await fn((t, p) => client.query(t, p));
      await client.query("commit");
      return result;
    } catch (err) {
      await client.query("rollback");
      throw err;
    } finally {
      client.release();
    }
  };
  close = () => pool.end();
} else {
  const { PGlite } = await import("@electric-sql/pglite");
  const dir = process.env.PGLITE_DIR || path.join(here, "..", ".data", "pglite");
  fs.mkdirSync(dir, { recursive: true });
  const lite = new PGlite(dir);
  kind = `embedded (${path.relative(process.cwd(), dir) || dir})`;
  // PGlite reports changed rows as affectedRows; give it the same shape as pg (rowCount).
  const shape = (r) => ({ rows: r.rows, rowCount: r.affectedRows ?? r.rows.length });
  query = async (text, params) => shape(await lite.query(text, params));
  exec = (sql) => lite.exec(sql);
  tx = (fn) => lite.transaction((t) => fn(async (s, p) => shape(await t.query(s, p))));
  close = () => lite.close();
}

export { query, tx, exec, close, kind };

// bytea comes back as a Buffer from pg and a Uint8Array from PGlite.
export const toBuffer = (v) => (v == null ? null : Buffer.from(v));

// Orders from before history was kept get two steps: Ordered on the order date, then their current status
// (with its date if they had one). Runs on every start; only touches orders with no history yet.
const BACKFILL = `
  insert into order_events (order_id, status, on_date, rating, created_at)
  select o.id, s.status, s.on_date, s.rating, o.created_at
  from orders o cross join lateral (values (0, 'ordered', o.ordered_on, null::int), (1, o.status, o.resolved_on, o.rating)) as s(n, status, on_date, rating)
  where not exists (select 1 from order_events e where e.order_id = o.id) and (s.n = 0 or o.status <> 'ordered')
  order by o.id, s.n`;

export async function migrate() {
  await exec(fs.readFileSync(path.join(here, "schema.sql"), "utf8"));
  const { rows } = await query("select value from meta where key = 'seeded'");
  const seeding = !rows.length;
  if (seeding) await seed();
  await query(BACKFILL);
  return seeding;
}

// The starting data for an empty database: server/seed-data.js, or with SEED=demo the made-up server/seed-demo.js
// (previews, screenshots, tests). Loaded only when seeding, so a running server doesn't hold it.
async function seed() {
  const { PEOPLE, CATEGORIES, ORDERS } = await import(process.env.SEED === "demo" ? "./seed-demo.js" : "./seed-data.js");
  await tx(async (q) => {
    for (const [i, p] of PEOPLE.entries()) {
      await q("insert into people (name, bg, fg, position, role) values ($1, $2, $3, $4, $5) on conflict do nothing", [p.name, p.bg, p.fg, i, p.role || "member"]);
    }
    for (const [i, c] of CATEGORIES.entries()) {
      const { rows: [cat] } = await q("insert into categories (name, position) values ($1, $2) returning id", [c.name, i]);
      for (const [name, domain] of c.stores) {
        await q("insert into stores (name, category_id, domain, created_at) values ($1, $2, $3, null)", [name, cat.id, domain]);
      }
    }
    for (const [store, amount, orderedOn, status, person, resolvedOn] of ORDERS) {
      await q(
        "insert into orders (store, amount_cents, ordered_on, status, person, resolved_on) values ($1, $2, $3, $4, $5, $6)",
        [store, Math.round(amount * 100), orderedOn, status, person, resolvedOn]
      );
    }
    await q("insert into meta (key, value) values ('seeded', $1)", [new Date().toISOString()]);
  });
}

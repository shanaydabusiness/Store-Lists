// Recently Deleted's clock: an order stays restorable for 30 days, then the daily cleanup removes it and everything
// that belongs to it, and nothing else. Also: what the schema change does to a database from before it.
// Throwaway database, made-up data, pretend clock.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-purge-"));
process.env.PGLITE_DIR = dir;
process.env.SEED = "demo";
delete process.env.DATABASE_URL;
const { query, migrate, close } = await import("../server/db.js");
const trash = await import("../server/trash.js");
after(async () => { await close?.(); fs.rmSync(dir, { recursive: true, force: true }); });
before(async () => { await migrate(); });

const DAY = 864e5;
const T0 = new Date("2026-12-01T12:00:00Z");
const count = async (table, id) => Number((await query(`select count(*)::int n from ${table} where order_id = $1`, [id])).rows[0].n);

// An order with everything an order can have: steps, a follow-up, an update and a stuck-order alert
async function fullOrder(store) {
  const { rows: [{ id }] } = await query(`insert into orders (store, amount_cents, ordered_on, status, person, rating)
    values ($1, 9900, '2026-11-20', 'delivered', 'Maya', 4) returning id`, [store]);
  const { rows: steps } = await query(`insert into order_events (order_id, status, on_date)
    values ($1, 'ordered', '2026-11-20'), ($1, 'delivered', '2026-11-25') returning id`, [id]);
  await query(`insert into follow_ups (order_id, person, note, due_on, tz) values ($1, 'Maya', 'n', '2026-12-30', 'America/New_York')`, [id]);
  await query(`insert into activity (kind, actor, order_id) values ('order', 'Maya', $1)`, [id]);
  await query(`insert into stale_alerts (order_id, event_id, sent_at) values ($1, $2, now())`, [id, steps[1].id]);
  return id;
}
const everything = async (id) => [await count("order_events", id), await count("follow_ups", id), await count("activity", id), await count("stale_alerts", id)];

test("kept for 30 days, then removed for good with its steps, follow-up, updates and alerts", async () => {
  const keep = await fullOrder("Kept Shop"), old = await fullOrder("Old Shop"), live = await fullOrder("Live Shop");
  assert.deepEqual(await everything(old), [2, 1, 1, 1]);
  assert.deepEqual(await trash.remove(old, "Maya", T0), { deleted: true });
  assert.deepEqual(await trash.remove(keep, "Theo", new Date(+T0 + 10 * DAY)), { deleted: true });

  // 29 days on: both still in Recently Deleted, nothing removed
  assert.equal(await trash.purge(new Date(+T0 + 29 * DAY)), 0);
  assert.equal(await trash.count(new Date(+T0 + 29 * DAY)), 2);

  // just past 30 days: the old one is no longer restorable or listed, even before the cleanup runs
  const day30 = new Date(+T0 + 30 * DAY + 1000);
  assert.deepEqual((await trash.list(day30)).map((o) => o.store), ["Kept Shop"]);
  assert.equal(await trash.restore(old, day30), null);
  assert.equal(await trash.count(day30), 1);

  // the cleanup removes it and everything that belongs to it, and nothing else
  assert.equal(await trash.purge(day30), 1);
  assert.deepEqual(await everything(old), [0, 0, 0, 0]);
  assert.equal((await query("select 1 from orders where id = $1", [old])).rows.length, 0);
  assert.deepEqual(await everything(keep), [2, 1, 1, 1], "the newer deleted order keeps everything");
  assert.deepEqual(await everything(live), [2, 1, 1, 1], "an order that wasn't deleted is untouched");
  assert.equal(await trash.purge(day30), 0, "running it again does nothing");

  // and the newer one can still come back whole
  assert.deepEqual(await trash.restore(keep, day30), { restored: true, store: "Kept Shop" });
  assert.equal((await query("select rating from orders where id = $1", [keep])).rows[0].rating, 4);
});

test("the schema change is additive: running it again (every start) keeps every order and deleted mark", async () => {
  const before = (await query("select id, deleted_at from orders order by id")).rows;
  const id = await fullOrder("Second Start");
  await trash.remove(id, "Nina");
  await migrate(); await migrate();
  const afterRows = (await query("select id, deleted_at from orders order by id")).rows;
  assert.equal(afterRows.length, before.length + 1);
  assert.ok(afterRows.find((o) => o.id === id).deleted_at, "still deleted");
  const cols = (await query(`select column_name from information_schema.columns where table_name = 'orders' and column_name like 'deleted%' order by 1`)).rows;
  assert.deepEqual(cols.map((c) => c.column_name), ["deleted_at", "deleted_by", "deleted_by_id"]);
});

test("an order from before soft delete (no deleted_at) counts as not deleted", async () => {
  const { rows: [{ id }] } = await query(`insert into orders (store, amount_cents, ordered_on, status, person) values ('Legacy', 100, '2025-05-05', 'credited', 'Rory') returning id`);
  assert.equal(await trash.isDeleted(id), false);
  assert.equal(await trash.isDeleted(987654), null);
});

// Stuck-order notifications, run against a throwaway embedded database with a pretend clock and no real sending.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-stale-"));
process.env.PGLITE_DIR = dir;
delete process.env.DATABASE_URL;
delete process.env.FOLLOW_UP_HOUR;
const { query, migrate, close } = await import("../server/db.js");
const stale = await import("../server/stale.js");

const DAY = 864e5;
const T0 = Date.parse("2026-12-01T15:00:00Z"); // 3pm UTC: inside the 9am-9pm window
let sent = [];
const send = async (sub, msg) => { sent.push({ to: sub.person, ...msg }); return true; };
const run = async (at) => { sent = []; await stale.check(at, send); return sent; };

async function order(store, person, status, changedAt) {
  const { rows: [o] } = await query(`insert into orders (store, amount_cents, ordered_on, status, person) values ($1, 2500, '2026-11-01', $2, $3) returning id`,
    [store, status, person]);
  await query(`insert into order_events (order_id, status, on_date, created_at) values ($1, $2, '2026-11-01', $3)`, [o.id, status, new Date(changedAt)]);
  return o.id;
}
const device = (person, events = ["new", "stale"], tz = "UTC") => query(
  `insert into push_subs (endpoint, p256dh, auth, person, events, tz) values ($1, 'k', 'a', $2, $3, $4)`,
  [`https://fcm.googleapis.com/fcm/send/${person}-${Math.random()}`, person, events, tz]);

before(async () => {
  await migrate();
  await query("delete from orders");
  await query("delete from push_subs");
});
after(async () => { await close(); fs.rmSync(dir, { recursive: true, force: true }); });

test("an order with no change for 7 days goes to its person once", async () => {
  await device("Abram");
  await device("Preston");
  const id = await order("Nike", "Abram", "shipped", T0 - 6 * DAY);
  assert.equal((await run(T0)).length, 0, "6 days isn't stuck yet");
  const out = await run(T0 + DAY);
  assert.equal(out.length, 1);
  assert.equal(out[0].to, "Abram");
  assert.equal(out[0].url, `/?order=${id}`);
  assert.match(out[0].title, /Nike: no change in 7 days/);
  assert.equal((await run(T0 + DAY + 60e3)).length, 0, "not sent twice");
  // still stuck a week later: once more
  const again = await run(T0 + 8 * DAY);
  assert.equal(again.length, 1);
  assert.match(again[0].title, /14 days/);
  await query("delete from orders");
});

test("a new status starts the count over", async () => {
  const id = await order("Gap", "Abram", "ordered", T0 - 8 * DAY);
  assert.equal((await run(T0)).length, 1);
  await query("update orders set status = 'shipped' where id = $1", [id]);
  await query(`insert into order_events (order_id, status, on_date, created_at) values ($1, 'shipped', '2026-12-01', $2)`, [id, new Date(T0)]);
  assert.equal((await run(T0 + 6 * DAY)).length, 0);
  assert.equal((await run(T0 + 7 * DAY)).length, 1);
  await query("delete from orders");
});

test("someone who doesn't get these has theirs sent to Preston", async () => {
  await order("Zara", "Jaxon", "exchange", T0 - 9 * DAY);
  const out = await run(T0);
  assert.equal(out.length, 1);
  assert.equal(out[0].to, "Preston");
  assert.match(out[0].title, /Jaxon's Zara order/);
  assert.match(out[0].body, /Jaxon doesn't get these/);
  await query("delete from orders");
});

test("turning the switch off sends yours to Preston instead", async () => {
  await query("update push_subs set events = array['new'] where person = 'Abram'");
  await order("Uniqlo", "Abram", "ordered", T0 - 10 * DAY);
  const out = await run(T0);
  assert.deepEqual(out.map((m) => m.to), ["Preston"]);
  await query("update push_subs set events = array['new', 'stale'] where person = 'Abram'");
  await query("delete from orders");
});

test("finished orders are never stuck, and several at once are one notification", async () => {
  for (const s of ["delivered", "credited", "failed"]) await order("Old " + s, "Abram", s, T0 - 40 * DAY);
  assert.equal((await run(T0)).length, 0);
  await order("A", "Abram", "ordered", T0 - 8 * DAY);
  await order("B", "Abram", "shipped", T0 - 12 * DAY);
  await order("C", "Isaac", "exchange", T0 - 9 * DAY);
  const out = await run(T0);
  const abram = out.find((m) => m.to === "Abram"), preston = out.find((m) => m.to === "Preston");
  assert.equal(out.length, 2);
  assert.match(abram.title, /2 orders haven't moved/);
  assert.match(abram.body, /^B \(not delivered, 12d\) and A/);
  assert.match(preston.title, /Isaac's C order/);
  await query("delete from orders");
});

test("waits for the morning in the device's time zone", async () => {
  await query("update push_subs set tz = 'America/New_York' where person = 'Abram'");
  await order("Late", "Abram", "shipped", T0 - 8 * DAY);
  const night = Date.parse("2026-12-02T04:00:00Z"); // 11pm in New York
  assert.equal((await run(night)).length, 0);
  assert.equal((await run(night + 9 * 3600e3)).length, 0, "8am: still too early");
  assert.equal((await run(night + 10 * 3600e3)).length, 1, "9am");
  await query("delete from orders");
});

test("nobody listening: it waits, and goes out once someone turns them on", async () => {
  await query("delete from push_subs");
  await order("Quiet", "Alex", "ordered", T0 - 8 * DAY);
  assert.equal((await run(T0)).length, 0);
  await device("Alex");
  assert.deepEqual((await run(T0 + 60e3)).map((m) => m.to), ["Alex"]);
  await query("delete from orders");
});

test("devices that turned notifications on before this existed get it switched on once", async () => {
  await query("delete from push_subs");
  await device("Isaac", ["new"]);
  await query("delete from meta where key = 'stale_on'");
  await migrate();
  const { rows } = await query("select events from push_subs where person = 'Isaac'");
  assert.ok(rows[0].events.includes("stale"));
  await query("update push_subs set events = array['new'] where person = 'Isaac'");
  await migrate();
  const { rows: [r] } = await query("select events from push_subs where person = 'Isaac'");
  assert.deepEqual(r.events, ["new"], "turning it off sticks");
});

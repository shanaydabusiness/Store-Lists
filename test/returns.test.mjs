// Return deadline reminders: 7 and 2 days before at 9 AM, each once, to who set it, and none once it's sent back, kept,
// deleted or switched off. Throwaway database, pretend senders and clock: nothing is really sent.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-returns-"));
process.env.PGLITE_DIR = dir;
delete process.env.DATABASE_URL;
const { query, migrate, close } = await import("../server/db.js");
const returns = await import("../server/returns.js");
const delivery = await import("../server/delivery.js");
after(async () => { await close?.(); fs.rmSync(dir, { recursive: true, force: true }); });

const AT = (d, hm) => new Date(`${d}T${hm}:00-05:00`);
let order, sent;
const send = async (s, msg) => { sent.push(`${s.endpoint.split("/").at(-1)}: ${msg.title} | ${msg.body}`); return { outcome: "accepted" }; };
const run = (d, hm) => returns.check(AT(d, hm), send);
const sub = (who) => query("insert into push_subs (endpoint, p256dh, auth, person, events) values ($1, 'k', 'a', $2, '{}')", [`https://example.invalid/${who}`, who]);

before(async () => { await migrate(); });
beforeEach(async () => {
  delivery._reset(); sent = [];
  for (const t of ["push_deliveries", "orders", "push_subs", "extras", "store_returns"]) await query(`delete from ${t}`);
  ({ rows: [{ id: order }] } = await query(`insert into orders (store, amount_cents, ordered_on, status, person, resolved_on) values ('Example Outfitters', 4200, '2026-12-01', 'delivered', 'Avery', '2026-12-06') returning id`));
  await query("insert into extras (person, returns) values ('Avery', true), ('Blake', true)");
  await query("insert into return_deadlines (order_id, person, last_day, days, tz) values ($1, 'Avery', '2027-01-05', 30, 'America/New_York')", [order]);
  await sub("Avery"); await sub("Blake");
});

test("7 and 2 days before, at 9 AM, once each, only to who set it", async () => {
  await run("2026-12-28", "12:00"); await run("2026-12-29", "08:59"); assert.equal(sent.length, 0);
  await run("2026-12-29", "09:00"); await run("2026-12-29", "09:01"); await run("2027-01-02", "12:00");
  assert.deepEqual(sent, ["Avery: ↩️ 7 days left to return Example Outfitters | The last day is Tuesday, Jan 5."]);
  await run("2027-01-03", "08:59"); assert.equal(sent.length, 1);
  await run("2027-01-03", "09:00"); await run("2027-01-05", "09:00"); await run("2027-01-06", "09:00");
  assert.equal(sent.length, 2); assert.match(sent[1], /2 days left/);
});

test("down for days: one late reminder, not two; after the last day, none", async () => {
  await run("2027-01-04", "12:00"); await run("2027-01-04", "12:01");
  assert.equal(sent.length, 1); assert.match(sent[0], /1 day left/);
  await query("delete from return_alerts"); await query("delete from push_deliveries");
  await run("2027-01-06", "00:05"); assert.equal(sent.length, 1);
});

test("no reminder once it's sent back, kept, deleted or switched off", async () => {
  const none = async (off, on) => { await query(off); await run("2026-12-29", "10:00"); assert.equal(sent.length, 0, off); await query(on); };
  await none("update return_deadlines set sent_on = '2026-12-20'", "update return_deadlines set sent_on = null");
  await none("update orders set status = 'credited'", "update orders set status = 'delivered'");
  await none("update orders set deleted_at = now()", "update orders set deleted_at = null");
  await none("update extras set returns = false where person = 'Avery'", "update extras set returns = true");
  await run("2026-12-29", "10:01"); assert.equal(sent.length, 1);
});

test("nobody's phone took it: it goes out once one can", async () => {
  await query("delete from push_subs where person = 'Avery'"); await run("2026-12-29", "09:00"); assert.equal(sent.length, 0);
  await sub("Avery"); await run("2026-12-29", "11:00"); await run("2026-12-29", "11:01"); assert.equal(sent.length, 1);
});

test("marked delivered late: the reminder whose day already passed isn't sent, the next one is", async () => {
  await query("delete from return_deadlines"); await query("insert into store_returns values ('example outfitters', 30, 'America/New_York')");
  await returns.orderSaved(order, "shipped", AT("2027-01-01", "12:00"));
  await run("2027-01-01", "12:01"); assert.equal(sent.length, 0);
  await run("2027-01-03", "09:00"); assert.equal(sent.length, 1);
});

test("someone who never touched Extras gets reminders: they're on until switched off", async () => {
  await query("delete from extras"); await run("2026-12-29", "10:00"); assert.equal(sent.length, 1);
});

test("the change to on for everyone happens once: a choice made after it stays", async () => {
  await query("alter table extras drop column started_on"); await query("update extras set returns = false, tags = false");
  await migrate(); assert.deepEqual((await query("select distinct packages, tags, returns from extras")).rows, [{ packages: true, tags: true, returns: true }]);
  await query("update extras set tags = false"); await migrate();
  assert.deepEqual((await query("select distinct packages, tags, returns from extras")).rows, [{ packages: true, tags: false, returns: true }]);
});

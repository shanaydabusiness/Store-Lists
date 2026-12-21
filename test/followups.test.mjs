// Follow-up reminders and push results: a reminder isn't counted as sent unless a push service took it, devices that
// got it aren't sent it again, and a deleted order's reminders pause. Also how push.js reads each push service answer.
// Throwaway database, pretend senders and clock: nothing is really sent.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import webpush from "web-push";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-followups-"));
process.env.PGLITE_DIR = dir;
delete process.env.DATABASE_URL;
const { query, migrate, close } = await import("../server/db.js");
const followups = await import("../server/followups.js");
const delivery = await import("../server/delivery.js");
const push = await import("../server/push.js");
const trash = await import("../server/trash.js");
after(async () => { await close?.(); fs.rmSync(dir, { recursive: true, force: true }); });

// Due Monday Dec 21, 2026 at 9:00 in New York
const AT = (hm, d = "2026-12-21") => new Date(`${d}T${hm}:00-05:00`);
let order, devices, answers, sent;
const send = async (s, msg) => {
  sent.push({ sub: s.id, title: msg.title });
  const list = answers[s.id] || ["accepted"];
  return { outcome: list[Math.min(list.length - 1, sent.filter((x) => x.sub === s.id).length - 1)] };
};
const fu = async () => (await query("select reminded, reminded_on, last_slot from follow_ups where order_id = $1", [order])).rows[0];

before(async () => { await migrate(); });
beforeEach(async () => {
  delivery._reset();
  sent = []; answers = {};
  for (const t of ["push_deliveries", "follow_ups", "orders", "push_subs"]) await query(`delete from ${t}`);
  ({ rows: [{ id: order }] } = await query(`insert into orders (store, amount_cents, ordered_on, status, person)
    values ('Example Outfitters', 4200, '2026-12-14', 'shipped', 'Avery') returning id`));
  await query(`insert into follow_ups (order_id, person, note, due_on, tz) values ($1, 'Avery', '', '2026-12-21', 'America/New_York')`, [order]);
  devices = [];
  for (const who of ["Avery", "Avery", "Blake"]) {
    const { rows: [r] } = await query("insert into push_subs (endpoint, p256dh, auth, person, events) values ($1, 'k', 'a', $2, '{}') returning id",
      [`https://example.invalid/push/${Math.random()}`, who]);
    devices.push(r.id);
  }
});

test("a reminder goes to the person's devices only, once, at its time", async () => {
  await followups.check(AT("08:59"), send);
  assert.equal(sent.length, 0);
  await followups.check(AT("09:00"), send);
  assert.deepEqual(sent.map((s) => s.sub).sort(), devices.slice(0, 2).sort());
  await followups.check(AT("09:05"), send);
  assert.equal(sent.length, 2);
  assert.equal((await fu()).last_slot, "2026-12-21 09:00");
});

test("every device failed for good: the reminder isn't counted as sent, and goes out once a device can take it", async () => {
  answers = { [devices[0]]: ["failed"], [devices[1]]: ["gone"] };
  await followups.check(AT("09:00"), send);
  assert.deepEqual(await fu(), { reminded: 0, reminded_on: null, last_slot: null }, "still due");
  // a new phone turns notifications on later that morning
  const { rows: [n] } = await query("insert into push_subs (endpoint, p256dh, auth, person, events) values ('https://example.invalid/new', 'k', 'a', 'Avery', '{}') returning id");
  await followups.check(AT("10:30"), send);
  assert.equal(sent.filter((s) => s.sub === n.id).length, 1);
  assert.equal(sent.filter((s) => s.sub === devices[0]).length, 1, "the device that failed for good isn't retried for the same reminder");
  assert.equal((await fu()).last_slot, "2026-12-21 09:00");
});

test("one device busy, one fine: only the busy one is retried, and the reminder counts as sent", async () => {
  answers = { [devices[0]]: ["retry", "accepted"] };
  await followups.check(AT("09:00"), send);
  assert.equal((await fu()).reminded, 1);
  await delivery.retryDue(new Date(+AT("09:00") + 61_000), send); // the first retry is a minute later
  await followups.check(AT("09:10"), send);
  assert.equal(sent.filter((s) => s.sub === devices[0]).length, 2);
  assert.equal(sent.filter((s) => s.sub === devices[1]).length, 1, "the device that had it isn't sent it twice");
});

test("retries that all fail: the reminder goes back to due (not counted as sent)", async () => {
  answers = { [devices[0]]: ["retry"], [devices[1]]: ["retry", "failed"] };
  await followups.check(AT("09:00"), send);
  assert.equal((await fu()).reminded, 1, "still being tried");
  for (const m of [1.1, 6.2, 21.3, 50]) await delivery.retryDue(new Date(+AT("09:00") + m * 60_000), send);
  assert.deepEqual(await fu(), { reminded: 0, reminded_on: null, last_slot: null });
});

test("an outcome that may have arrived counts: the reminder isn't put back and sent again", async () => {
  answers = { [devices[0]]: ["unknown"], [devices[1]]: ["failed"] };
  await followups.check(AT("09:00"), send);
  await followups.check(AT("09:30"), send);
  assert.equal(sent.length, 2);
  assert.equal((await fu()).reminded, 1);
});

test("a deleted order's reminders pause; restored, the missed one goes out once", async () => {
  await trash.remove(order, "Avery", AT("08:00"));
  await followups.check(AT("09:00"), send);
  await followups.check(AT("12:00"), send);
  assert.equal(sent.length, 0);
  await trash.restore(order);
  await followups.check(AT("12:01"), send);
  await followups.check(AT("12:02"), send);
  assert.equal(sent.length, 2, "one catch-up to each of Avery's devices, not one per missed check");
});

test("sendToPerson counts devices that took it, not devices tried", async () => {
  webpush.sendNotification = async (sub) => {
    if (sub.endpoint.endsWith("new")) return { statusCode: 201 };
    throw Object.assign(new Error("Received unexpected response code"), { statusCode: 503, headers: {}, body: "busy" });
  };
  await query("insert into push_subs (endpoint, p256dh, auth, person, events) values ('https://fcm.googleapis.com/x/new', 'k', 'a', 'Blake', '{}')");
  assert.equal(await push.sendToPerson("Avery", { title: "x" }), 0);
  assert.equal(await push.sendToPerson("Blake", { title: "x" }), 1);
});

test("how each push service answer is read", async () => {
  const s = { id: devices[2], endpoint: "https://fcm.googleapis.com/x", p256dh: "k", auth: "a" };
  const answer = async (fn) => { webpush.sendNotification = fn; return push.attempt(s, { title: "x" }); };
  const fail = (statusCode, headers = {}) => async () => { throw Object.assign(new Error("Received unexpected response code"), { statusCode, headers, body: "" }); };
  const net = (code, message = "") => async () => { throw Object.assign(new Error(message || code), code ? { code } : {}); };
  assert.equal((await answer(async () => ({ statusCode: 201 }))).outcome, "accepted");
  assert.deepEqual(await answer(fail(429, { "retry-after": "120" })), { outcome: "retry", status: 429, detail: "429 Received unexpected response code", retryAfter: 120_000 });
  for (const code of [500, 502, 503, 504]) assert.equal((await answer(fail(code))).outcome, "retry", String(code));
  for (const code of [400, 401, 403, 413]) assert.equal((await answer(fail(code))).outcome, "failed", String(code));
  for (const code of ["ENOTFOUND", "ECONNREFUSED", "EAI_AGAIN"]) assert.equal((await answer(net(code))).outcome, "retry", code);
  assert.equal((await answer(net(null, "Socket timeout"))).outcome, "unknown", "a timeout may have arrived");
  assert.equal((await answer(net("ECONNRESET"))).outcome, "unknown");
  assert.equal((await answer(fail(410))).outcome, "gone");
  const { rows } = await query("select 1 from push_subs where id = $1", [devices[2]]);
  assert.equal(rows.length, 0, "a 410 forgets the device");
});

// Packages (an extra): reading what the tracking service says, when each alert and reminder goes out (once, to the
// person who added it), and that nothing breaks without live tracking. Throwaway database, pretend carrier, senders
// and clock: nothing is really looked up or sent.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-packages-"));
process.env.PGLITE_DIR = dir;
delete process.env.DATABASE_URL; delete process.env.SHIP24_API_KEY;
const { query, migrate, close } = await import("../server/db.js");
const packages = await import("../server/packages.js");
const tracking = await import("../server/tracking.js");
const delivery = await import("../server/delivery.js");
const { Carriers } = globalThis;
after(async () => { await close?.(); fs.rmSync(dir, { recursive: true, force: true }); });

const AT = (d, hm) => new Date(`${d}T${hm}:00-05:00`); // New York
const EV = (s, at, t = "Scan", p = "Memphis, TN") => ({ s, at, t, p });
let order, sent, says, looks, answer;
const send = async (s, msg) => { sent.push(`${s.id === mine ? "Avery" : "Blake"}: ${msg.title} | ${msg.body}`); return { outcome: answer }; };
const look = async (p) => { looks.push(p.id); if (says instanceof Error) throw says; return { trackerId: "t1", carrier: "UPS", etaOn: null, etaBy: null, deliveredOn: null, deliveredAt: null, events: [], ...says }; };
const run = (now, enabled = true) => packages.check(now, { send, look, enabled });
let mine;
const add = async (o = {}) => {
  const p = { person: "Avery", order_id: order, number: "1Z999AA10123456784", direction: "in", alert_out: true, alert_done: true, alert_late: true, remind_days: null,
    tz: "America/New_York", next_at: AT("2026-12-20", "10:00"), created_at: AT("2026-12-20", "10:00"), ...o };
  const k = Object.keys(p);
  return (await query(`insert into packages (${k}) values (${k.map((_, i) => `$${i + 1}`)}) returning id`, Object.values(p))).rows[0].id;
};
const get = async (id) => (await query("select * from packages where id = $1", [id])).rows[0];

before(async () => { await migrate(); });
beforeEach(async () => {
  delivery._reset(); sent = []; looks = []; says = {}; answer = "accepted";
  for (const t of ["push_deliveries", "packages", "orders", "push_subs", "extras"]) await query(`delete from ${t}`);
  ({ rows: [{ id: order }] } = await query(`insert into orders (store, amount_cents, ordered_on, status, person) values ('Example Outfitters', 4200, '2026-12-14', 'shipped', 'Avery') returning id`));
  await query("insert into extras (person, packages) values ('Avery', true), ('Blake', true)");
  for (const who of ["Avery", "Blake"]) {
    const { rows: [r] } = await query("insert into push_subs (endpoint, p256dh, auth, person, events) values ($1, 'k', 'a', $2, '{}') returning id", [`https://example.invalid/${who}`, who]);
    if (who === "Avery") mine = r.id;
  }
});

test("the number is found in what's pasted, and its carrier guessed", () => {
  assert.equal(Carriers.find("1z 999 aa1 01 9876 5432"), "1Z999AA10198765432");
  assert.equal(Carriers.find("https://www.ups.com/track?tracknum=1Z999AA10198765432&loc=en"), "1Z999AA10198765432");
  assert.equal(Carriers.find("Your USPS package 9400115901047177598206 is on its way"), "9400115901047177598206");
  assert.equal(Carriers.find("hello there"), ""); assert.equal(Carriers.find("https://example.com/orders/12345678"), "");
  assert.deepEqual(["1Z999AA10198765432", "9400115901047177598206", "771234567890", "TBA123456789012", "XX99887766"].map(Carriers.carrier), ["UPS", "USPS", "FedEx", "Amazon", ""]);
  assert.match(Carriers.link("UPS", "1Z1"), /^https:\/\/www\.ups\.com\/.*1Z1$/);
});

test("the tracking service's answer is read: newest scan first, local times as written, the delivery day", () => {
  const r = tracking.read({ tracker: { trackerId: "abc" }, shipment: { statusMilestone: "delivered", delivery: { estimatedDeliveryDate: "2026-12-22T00:00:00", courierEstimatedDeliveryDate: { to: "2026-12-22T20:00:00" } } },
    events: [{ status: "Picked up", occurrenceDatetime: "2026-12-18T08:00:00", statusMilestone: "in_transit", courierCode: "us-post" },
      { status: "Delivered,  front door", occurrenceDatetime: "2026-12-22T23:30:00-08:00", location: "Carson, CA", statusMilestone: "delivered", courierCode: "us-post" }] });
  assert.deepEqual([r.state, r.carrier, r.etaOn, r.etaBy, r.deliveredOn, r.deliveredAt], ["delivered", "USPS", "2026-12-22", "20:00", "2026-12-22", "23:30"]);
  assert.deepEqual(r.events[0], { at: "2026-12-22T23:30", t: "Delivered, front door", p: "Carson, CA", s: "delivered" });
  assert.equal(tracking.read({ shipment: { statusMilestone: "pending" } }).state, "pending");
});

test("out for delivery, then delivered, then the reminder: each once, only to who added it", async () => {
  const id = await add({ remind_days: 7, direction: "out" });
  says = { state: "moving", events: [EV("moving", "2026-12-20T09:00")] };
  await run(AT("2026-12-20", "10:30")); assert.deepEqual(sent, []);
  says = { state: "out", events: [EV("out", "2026-12-21T07:00")] };
  await run(AT("2026-12-21", "08:00")); await run(AT("2026-12-21", "12:00"));
  assert.equal(sent.length, 1); assert.match(sent[0], /^Avery: 🚚 Example Outfitters return is out for delivery/);
  says = { state: "delivered", deliveredOn: "2026-12-21", deliveredAt: "13:05", events: [EV("delivered", "2026-12-21T13:05")] };
  await run(AT("2026-12-21", "14:00")); await run(AT("2026-12-22", "14:00"));
  assert.equal(sent.length, 2); assert.equal(sent[1], "Avery: 📦 Example Outfitters return was delivered | Memphis, TN · 1:05 PM");
  const n = looks.length;
  await run(AT("2026-12-28", "08:59")); assert.equal(sent.length, 2);
  await run(AT("2026-12-28", "09:00")); await run(AT("2026-12-29", "09:00"));
  assert.equal(sent.length, 3); assert.equal(sent[2], "Avery: ⏰ Example Outfitters return was delivered 7 days ago | Check that the refund came.");
  assert.equal(looks.length, n, "a delivered package isn't looked up again");
  assert.equal((await get(id)).next_at, null);
});

test("stuck and late: once each, in the daytime, and never while live tracking is failing", async () => {
  const id = await add();
  says = { state: "moving", events: [EV("moving", "2026-12-20T09:00")] };
  await run(AT("2026-12-20", "11:00")); await run(AT("2026-12-24", "12:00")); assert.equal(sent.length, 0);
  await run(AT("2026-12-25", "03:00")); assert.equal(sent.length, 0, "not at night");
  await run(AT("2026-12-25", "09:00")); await run(AT("2026-12-26", "12:00"));
  assert.deepEqual(sent, ["Avery: ⚠️ Example Outfitters package looks stuck | No scans for 5 days."]);
  says = { state: "moving", etaOn: "2026-12-27", events: [EV("moving", "2026-12-26T19:00")] };
  await run(AT("2026-12-27", "15:00")); assert.equal(sent.length, 1);
  await run(AT("2026-12-28", "10:00")); assert.equal(sent.length, 2); assert.match(sent[1], /looks late \| It was due Dec 27/);
  says = new tracking.TrackingError("quota"); await query("update packages set next_at = $1", [AT("2027-01-03", "10:00")]);
  await run(AT("2027-01-03", "10:00"));
  assert.equal(sent.length, 2); assert.equal((await get(id)).problem, "quota");
});

test("what a package already says when it's added isn't sent as news, and old deliveries never are", async () => {
  await add(); says = { state: "out", events: [EV("out", "2026-12-20T08:00")] };
  await run(AT("2026-12-20", "10:01")); assert.equal(sent.length, 0);
  says = { state: "delivered", deliveredOn: "2026-12-20", events: [EV("delivered", "2026-12-20T12:00")] };
  await run(AT("2026-12-20", "13:00")); assert.equal(sent.length, 1, "but what happens next is");
  await add({ number: "X12345678", created_at: AT("2026-12-01", "10:00") });
  says = { state: "delivered", deliveredOn: "2026-12-05", events: [EV("delivered", "2026-12-05T12:00")] };
  await run(AT("2026-12-20", "13:05")); assert.equal(sent.length, 1);
});

test("no live tracking: marked by hand, the reminder still goes out; nothing is looked up", async () => {
  await add({ manual: true, state: "delivered", delivered_on: "2026-12-20", remind_days: 3, note: "Drop off the box" });
  await run(AT("2026-12-20", "12:00"), false); await run(AT("2026-12-23", "09:30"), false);
  assert.deepEqual(sent, ["Avery: ⏰ Example Outfitters package was delivered 3 days ago | Drop off the box"]);
  assert.equal(looks.length, 0);
});

test("a deleted order's package pauses, and so do alerts while Packages is off", async () => {
  await add({ manual: true, state: "delivered", delivered_on: "2026-12-20", remind_days: 3 });
  await query("update orders set deleted_at = now()"); await run(AT("2026-12-23", "10:00")); assert.equal(sent.length, 0);
  assert.equal((await packages.list("Avery")).pkgs.length, 0);
  await query("update orders set deleted_at = null"); await query("update extras set packages = false where person = 'Avery'");
  await run(AT("2026-12-23", "10:01")); assert.equal(sent.length, 0);
  await query("update extras set packages = true"); await run(AT("2026-12-23", "10:02")); assert.equal(sent.length, 1);
});

test("nobody took it: it goes out at the next check that finds a device", async () => {
  await add({ manual: true, state: "delivered", delivered_on: "2026-12-20", remind_days: 3 });
  await query("delete from push_subs where person = 'Avery'"); await run(AT("2026-12-23", "10:00")); assert.equal(sent.length, 0);
  mine = (await query("insert into push_subs (endpoint, p256dh, auth, person, events) values ('https://example.invalid/new', 'k', 'a', 'Avery', '{}') returning id")).rows[0].id;
  await run(AT("2026-12-23", "10:05")); await run(AT("2026-12-23", "10:06")); assert.equal(sent.length, 1);
});

test("a failed look is tried again later and keeps what was known; a tracker that's gone is made again", async () => {
  const id = await add(); says = { state: "moving", events: [EV("moving", "2026-12-20T09:00")] };
  await run(AT("2026-12-20", "10:30"));
  says = new tracking.TrackingError("busy"); await run(AT("2026-12-20", "13:00")); await run(AT("2026-12-20", "13:05"));
  assert.equal(looks.length, 2); let p = await get(id); assert.equal(p.state, "moving"); assert.equal(p.problem, null); assert.equal(p.tracker_id, "t1");
  says = new tracking.TrackingError("gone"); await run(AT("2026-12-20", "13:11")); assert.equal((await get(id)).tracker_id, null);
});

test("just added and the service has nothing yet: asked again in minutes, easing off; once there's a scan, the usual pace", async () => {
  const id = await add(), wait = async (d, hm) => { await query("update packages set next_at = $1", [AT(d, hm)]); await run(AT(d, hm)); return (+(await get(id)).next_at - +AT(d, hm)) / 60000; };
  says = { state: "pending" };
  assert.deepEqual([await wait("2026-12-20", "10:00"), await wait("2026-12-20", "10:09"), await wait("2026-12-20", "10:30"), await wait("2026-12-20", "15:00"), await wait("2026-12-21", "11:00")], [2, 2, 10, 30, 180]);
  says = { state: "attempt", events: [EV("attempt", "2026-12-20T13:32")] };
  assert.equal(await wait("2026-12-20", "10:05"), 60); assert.equal((await get(id)).state, "attempt");
});

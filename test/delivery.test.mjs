// One-off notification delivery (server/delivery.js): at most once per device, bounded retries for temporary
// failures, nothing after the window, and what happens when a server stops halfway. Throwaway database, a pretend
// sender and a pretend clock: nothing is really sent.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-delivery-"));
process.env.PGLITE_DIR = dir;
delete process.env.DATABASE_URL;
const { query, migrate, close } = await import("../server/db.js");
const delivery = await import("../server/delivery.js");
after(async () => { await close?.(); fs.rmSync(dir, { recursive: true, force: true }); });

const T0 = new Date("2026-12-26T10:00:00-05:00"), END = new Date("2026-12-27T00:00:00-05:00");
const min = (n) => new Date(+T0 + n * 60_000);
let subs = [];
const sent = [];
// A pretend push service: answers[subId] is a list of outcomes, one per attempt (the last one repeats)
let answers = {};
const send = async (s, msg) => {
  sent.push({ sub: s.id, title: msg.title });
  const list = answers[s.id] || ["accepted"];
  const a = list[Math.min(list.length - 1, sent.filter((x) => x.sub === s.id).length - 1)];
  if (a === "throw") throw new Error("socket hang up");
  return typeof a === "string" ? { outcome: a } : a;
};
const MSG = { event: "season", title: "Test", body: "b", tag: "t", url: "/" };
const states = async (key) => Object.fromEntries((await query("select sub_id, state from push_deliveries where key = $1 order by sub_id", [key])).rows.map((r) => [r.sub_id, r.state]));

before(async () => { await migrate(); });
beforeEach(async () => {
  delivery._reset();
  sent.length = 0; answers = {};
  await query("delete from push_deliveries"); await query("delete from push_subs");
  subs = [];
  for (let i = 1; i <= 3; i++) {
    const { rows: [r] } = await query("insert into push_subs (endpoint, p256dh, auth, person, events) values ($1, 'k', 'a', 'Avery', '{}') returning id, endpoint, p256dh, auth, origin",
      [`https://example.invalid/push/d-${i}-${Math.random()}`]);
    subs.push(r);
  }
});

test("each device once: a second pass, or a second server, sends nothing more", async () => {
  const a = await delivery.deliver("k1", subs, MSG, { until: END, now: T0, send });
  assert.deepEqual(a, { devices: 3, claimed: 3, accepted: 3, retry: 0, failed: 0, gone: 0, unknown: 0 });
  const [b, c] = await Promise.all([
    delivery.deliver("k1", subs, MSG, { until: END, now: min(10), send }),
    delivery.deliver("k1", subs, MSG, { until: END, now: min(10), send }),
  ]);
  assert.equal(b.claimed + c.claimed, 0);
  assert.equal(sent.length, 3);
});

test("a temporary failure is retried after 1, 5 and 15 minutes, then given up (4 attempts at most)", async () => {
  answers[subs[0].id] = ["retry"];
  const r = await delivery.deliver("k2", subs, MSG, { until: END, now: T0, send });
  assert.equal(r.retry, 1); assert.equal(r.accepted, 2);
  const tries = () => sent.filter((x) => x.sub === subs[0].id).length;
  await delivery.retryDue(min(0.5), send); assert.equal(tries(), 1, "not before its minute");
  await delivery.retryDue(min(1.1), send); assert.equal(tries(), 2);
  await delivery.retryDue(min(3), send); assert.equal(tries(), 2, "next wait is 5 minutes");
  await delivery.retryDue(min(6.2), send); assert.equal(tries(), 3);
  await delivery.retryDue(min(21.3), send); assert.equal(tries(), 4);
  await delivery.retryDue(min(120), send); assert.equal(tries(), 4, "4 attempts, no more");
  assert.equal((await states("k2"))[subs[0].id], "failed");
  assert.equal(sent.filter((x) => x.sub !== subs[0].id).length, 2, "the devices that had it never get it again");
});

test("a retry that succeeds is accepted, and isn't sent again", async () => {
  answers[subs[1].id] = ["retry", "accepted"];
  await delivery.deliver("k3", subs, MSG, { until: END, now: T0, send });
  await delivery.retryDue(min(2), send);
  await delivery.retryDue(min(30), send);
  assert.equal(sent.filter((x) => x.sub === subs[1].id).length, 2);
  assert.deepEqual(Object.values(await states("k3")), ["accepted", "accepted", "accepted"]);
});

test("the push service's Retry-After is respected (capped at 30 minutes)", async () => {
  answers[subs[0].id] = [{ outcome: "retry", retryAfter: 10 * 60_000 }, "accepted"];
  await delivery.deliver("k4", subs, MSG, { until: END, now: T0, send });
  await delivery.retryDue(min(2), send);
  assert.equal(sent.filter((x) => x.sub === subs[0].id).length, 1, "asked to wait 10 minutes");
  await delivery.retryDue(min(10.5), send);
  assert.equal(sent.filter((x) => x.sub === subs[0].id).length, 2);
});

test("permanent failures, removed devices and unknown outcomes are never sent again", async () => {
  answers[subs[0].id] = ["failed"]; answers[subs[1].id] = ["gone"]; answers[subs[2].id] = ["throw"];
  const r = await delivery.deliver("k5", subs, MSG, { until: END, now: T0, send });
  assert.deepEqual([r.failed, r.gone, r.unknown], [1, 1, 1]);
  for (const m of [2, 10, 30, 120]) await delivery.retryDue(min(m), send);
  assert.equal(sent.length, 3);
  assert.deepEqual(Object.values(await states("k5")), ["failed", "gone", "unknown"]);
});

test("nothing is sent at or after the window's end, and a retry that would land after it isn't scheduled", async () => {
  const late = new Date(+END - 30_000);
  answers[subs[0].id] = ["retry"];
  const r = await delivery.deliver("k6", subs.slice(0, 1), MSG, { until: END, now: late, send });
  assert.equal(r.failed, 1, "a minute's wait would pass midnight: given up, not sent tomorrow");
  const after = await delivery.deliver("k7", subs, MSG, { until: END, now: END, send });
  assert.equal(after.claimed, 0);
  assert.equal(sent.length, 1);
});

test("a server that stopped after claiming but before sending: the device still gets it (once)", async () => {
  // what a crash between the claim and the send leaves behind
  await query(`insert into push_deliveries (key, sub_id, state, attempts, payload, until_at, updated_at)
    values ('k8', $1, 'pending', 0, $2, $3, $4)`, [subs[0].id, JSON.stringify(MSG), END, T0]);
  await delivery.retryDue(min(1), send);
  assert.equal(sent.length, 0, "the claim might still be in use for 2 minutes");
  await delivery.retryDue(min(2.5), send); // recovered to retry, due now
  await delivery.retryDue(min(2.6), send);
  assert.equal(sent.length, 1);
  assert.equal((await states("k8"))[subs[0].id], "accepted");
});

test("a server that stopped in the middle of a send: unknown, never sent a second time", async () => {
  await query(`insert into push_deliveries (key, sub_id, state, attempts, payload, until_at, updated_at)
    values ('k9', $1, 'sending', 1, $2, $3, $4)`, [subs[0].id, JSON.stringify(MSG), END, T0]);
  await delivery.retryDue(min(5), send);
  await delivery.retryDue(min(30), send);
  assert.equal(sent.length, 0);
  assert.equal((await states("k9"))[subs[0].id], "unknown");
});

test("two servers running retries at once: each retry is sent by one of them", async () => {
  answers = Object.fromEntries(subs.map((s) => [s.id, ["retry", "accepted"]]));
  await delivery.deliver("k10", subs, MSG, { until: END, now: T0, send });
  const again = await import("../server/delivery.js?second");
  await Promise.all([delivery.retryDue(min(2), send), again.retryDue(min(2), send)]);
  assert.equal(sent.length, 6, "3 first tries + 3 retries, none twice");
});

test("a device removed while waiting for its retry is dropped", async () => {
  answers[subs[0].id] = ["retry"];
  await delivery.deliver("k11", subs.slice(0, 1), MSG, { until: END, now: T0, send });
  await query("delete from push_subs where id = $1", [subs[0].id]);
  await delivery.retryDue(min(2), send);
  assert.equal(sent.length, 1);
  assert.equal((await states("k11"))[subs[0].id], "gone");
});

test("when every device has its final answer, the message's settled handler hears the totals", async () => {
  const seen = [];
  delivery.onSettled("note:", async (sum, ctx) => seen.push({ ...sum, ctx }));
  answers[subs[0].id] = ["retry", "failed"]; answers[subs[1].id] = ["accepted"]; answers[subs[2].id] = ["gone"];
  await delivery.deliver("note:1", subs, MSG, { until: END, now: T0, send, ctx: { id: 7 } });
  await delivery.retryDue(min(2), send);
  assert.equal(seen.length, 1);
  assert.deepEqual([seen[0].accepted, seen[0].failed, seen[0].gone, seen[0].ctx.id], [1, 1, 1, 7]);
});

test("a redeploy: once draining, no new sends start", async () => {
  await delivery.drain(100);
  const r = await delivery.deliver("k12", subs, MSG, { until: END, now: T0, send });
  assert.equal(r.claimed, 0);
  assert.equal(sent.length, 0);
});

test("with nothing open, the minute check is a single cheap look", async () => {
  assert.deepEqual(await delivery.retryDue(min(1), send), { skipped: "nothing open" });
});

test("old records are removed after 60 days", async () => {
  await delivery.deliver("k13", subs, MSG, { until: END, now: T0, send });
  await delivery.prune(new Date(+T0 + 59 * 864e5));
  assert.equal(Object.keys(await states("k13")).length, 3);
  await delivery.prune(new Date(+T0 + 61 * 864e5));
  assert.equal(Object.keys(await states("k13")).length, 0);
});

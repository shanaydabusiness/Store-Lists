// Store Wrapped: the numbers (on the starting orders plus made-up ones), the season dates, what the page is told,
// the developer preview key, and the one release notification (throwaway database, pretend clock, nothing really sent).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-wrapped-"));
process.env.PGLITE_DIR = dir;
delete process.env.DATABASE_URL;
const { query, migrate, close } = await import("../server/db.js");
const wrapped = await import("../server/wrapped.js");
const { WRAPPED, active, forPage } = await import("../server/wrapped-config.js");
const { PEOPLE, ORDERS } = await import("../server/seed-data.js");
await import("../public/wrapped/stats.js");
const { compute } = globalThis.WrappedStats;

const SHIPPED = WRAPPED.enabled;
WRAPPED.enabled = true; // it's switched off on the site: the rest of these tests keep its code working for a later edition

const YEAR = WRAPPED.year;
const people = PEOPLE.map((p) => ({ name: p.name }));
const seed = ORDERS.map(([store, amount, date, status, by], i) => ({ id: i + 1, store, amount, date, status, by }));
const data = (orders = seed) => ({ people, orders, categories: {}, upNext: {} });
const cents = (l) => l.reduce((a, o) => a + Math.round(o.amount * 100), 0) / 100;
const run = (orders, today = `${YEAR}-12-18`) => compute(data(orders), YEAR, { today });

/* ---------------- the numbers ---------------- */

test("every recorded order counts, whatever its status, exactly like Total value", () => {
  const R = run(seed);
  const year = seed.filter((o) => o.date.startsWith(YEAR + "-"));
  assert.equal(R.group.n, year.length);
  assert.equal(R.group.value, cents(year));
  for (const p of people) {
    const mine = year.filter((o) => o.by === p.name);
    assert.equal(R.byName[p.name].n, mine.length, p.name);
    assert.equal(R.byName[p.name].value, cents(mine), p.name);
  }
  // a Failed order is in, not taken off
  const failed = { id: 999, store: "Nike", amount: 100, date: `${YEAR}-06-01`, status: "failed", by: "Abram" };
  const R2 = run([...seed, failed]);
  assert.equal(R2.byName.Abram.n, R.byName.Abram.n + 1);
  assert.equal(R2.byName.Abram.value, Math.round((R.byName.Abram.value + 100) * 100) / 100);
});

test("totals are exact to the cent (no floating-point drift)", () => {
  const orders = Array.from({ length: 30 }, (_, i) => ({ id: i + 1, store: "Zara", amount: 0.1, date: `${YEAR}-03-0${(i % 9) + 1}`, status: "delivered", by: "Isaac" }));
  const R = run(orders);
  assert.equal(R.byName.Isaac.value, 3);
  assert.equal(R.group.value, 3);
});

test("a new December order shows up straight away; a January order of next year never touches this year", () => {
  const before = run(seed);
  const dec = { id: 1001, store: "Uniqlo", amount: 42.5, date: `${YEAR}-12-20`, status: "ordered", by: "Jaxon" };
  const R = run([...seed, dec], `${YEAR}-12-20`);
  assert.equal(R.group.n, before.group.n + 1);
  assert.equal(R.byName.Jaxon.n, before.byName.Jaxon.n + 1);
  assert.equal(R.byName.Jaxon.value, Math.round((before.byName.Jaxon.value + 42.5) * 100) / 100);
  assert.equal(R.byName.Jaxon.months[11].n, before.byName.Jaxon.months[11].n + 1);

  const jan = { id: 1002, store: "Uniqlo", amount: 5000, date: `${YEAR + 1}-01-02`, status: "ordered", by: "Jaxon" };
  const R2 = run([...seed, jan]);
  assert.deepEqual([R2.group.n, R2.group.value], [before.group.n, before.group.value]);
  assert.equal(R2.byName.Jaxon.biggest[0].amount, before.byName.Jaxon.biggest[0].amount);
  // and the last order of the old year still counts
  const nye = { id: 1003, store: "Nike", amount: 1, date: `${YEAR}-12-31`, status: "ordered", by: "Isaac" };
  const ny = { id: 1004, store: "Nike", amount: 1, date: `${YEAR + 1}-01-01`, status: "ordered", by: "Isaac" };
  assert.equal(run([...seed, nye, ny]).group.n, before.group.n + 1);
});

test("someone with no orders gets no made-up numbers", () => {
  const R = run(seed.filter((o) => o.by !== "Abram"));
  const A = R.byName.Abram;
  assert.equal(A.n, 0);
  assert.equal(A.value, 0);
  assert.equal(A.favorite, undefined);
  assert.equal(A.biggest, undefined);
  assert.equal(A.personality, undefined);
  assert.deepEqual(A.awards, []);
});

test("one or two orders: no favorite store, busiest month or weekday claims", () => {
  const two = [
    { id: 1, store: "Nike", amount: 50, date: `${YEAR}-02-03`, status: "delivered", by: "Isaac" },
    { id: 2, store: "Zara", amount: 60, date: `${YEAR}-05-03`, status: "delivered", by: "Isaac" },
    ...seed.filter((o) => o.by !== "Isaac"),
  ];
  const I = run(two).byName.Isaac;
  assert.equal(I.n, 2);
  assert.equal(I.favorite, null, "two different stores once each isn't a favorite");
  assert.equal(I.busiest, null);
  assert.equal(I.favWeekday, null);
});

test("ties are kept, not broken by order of entry", () => {
  const orders = [
    { id: 1, store: "Nike", amount: 100, date: `${YEAR}-01-05`, status: "delivered", by: "Alex" },
    { id: 2, store: "Zara", amount: 100, date: `${YEAR}-02-05`, status: "delivered", by: "Alex" },
    { id: 3, store: "Nike", amount: 20, date: `${YEAR}-03-05`, status: "delivered", by: "Alex" },
    { id: 4, store: "Zara", amount: 20, date: `${YEAR}-04-05`, status: "delivered", by: "Alex" },
  ];
  const A = run(orders).byName.Alex;
  assert.equal(A.biggest.length, 2, "two biggest orders of the same amount");
  assert.equal(A.favorite.stores.length, 2, "two favorite stores, same orders and same spend");
  // shared ranks
  const R = run([...orders, { id: 5, store: "Nike", amount: 240, date: `${YEAR}-01-09`, status: "delivered", by: "Isaac" }]);
  const ranks = R.group.ranks.value;
  assert.equal(ranks.find((r) => r.name === "Alex").rank, ranks.find((r) => r.name === "Isaac").rank);
});

test("store names are matched like the site (case doesn't split a store)", () => {
  const orders = [
    { id: 1, store: "Uniqlo", amount: 10, date: `${YEAR}-01-05`, status: "delivered", by: "Alex" },
    { id: 2, store: "UNIQLO", amount: 10, date: `${YEAR}-02-05`, status: "delivered", by: "Alex" },
    { id: 3, store: "uniqlo ", amount: 10, date: `${YEAR}-03-05`, status: "delivered", by: "Alex" },
  ];
  const A = run(orders).byName.Alex;
  assert.equal(A.stores.length, 1);
  assert.equal(A.favorite.n, 3);
});

test("at most two personal awards each, and never one that wasn't earned", () => {
  for (const orders of [seed, seed.slice(0, 10), seed.filter((o) => o.by === "Preston")]) {
    const R = run(orders);
    for (const p of people) {
      const own = R.byName[p.name].awards;
      assert.ok(own.length <= 2, `${p.name} has ${own.length}`);
      for (const a of own) assert.ok(a.winners.includes(p.name), `${p.name} shown ${a.title} without winning it`);
      assert.equal(new Set(own).size, own.length);
    }
  }
  assert.deepEqual(run(seed.filter((o) => o.by === "Preston")).byName.Abram.awards, []);
});

test("badges, personalities and awards turned off in the config never appear", () => {
  const R0 = run(seed);
  const someBadge = Object.values(R0.byName).flatMap((P) => P.badges?.all || P.badges?.shown || []).map((b) => b.id)[0];
  const someAward = R0.awards[0]?.id;
  const somePers = Object.values(R0.byName).map((P) => P.personality?.id).find(Boolean);
  const R = compute(data(seed), YEAR, { today: `${YEAR}-12-18`, off: { badges: [someBadge], awards: [someAward], personalities: [somePers] } });
  assert.ok(!R.awards.some((a) => a.id === someAward));
  for (const P of Object.values(R.byName)) {
    assert.ok(!(P.badges?.all || P.badges?.shown || []).some((b) => b.id === someBadge));
    assert.notEqual(P.personality?.id, somePers);
  }
});

test("the year counts as so far until it's over", () => {
  assert.equal(run(seed, `${YEAR}-12-25`).final, false);
  assert.equal(run(seed, `${YEAR + 1}-01-01`).final, true);
});

/* ---------------- the season ---------------- */

const at = (local) => new Date(local).getTime();
test("on through the end of Dec 25 in Indianapolis, gone at midnight", () => {
  const hours = (ms) => new Intl.DateTimeFormat("en-US", { timeZone: WRAPPED.timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23", month: "2-digit", day: "2-digit" }).format(ms);
  assert.equal(hours(Date.parse(WRAPPED.expires)), "12/26, 00:00", "expires at midnight Dec 26 where the group lives");
  assert.ok(active(at(`${YEAR}-12-18T12:00:00Z`)), "on now");
  assert.ok(active(Date.parse(WRAPPED.expires) - 1000), "on at 11:59:59 PM Dec 25");
  assert.ok(!active(Date.parse(WRAPPED.expires)), "off at midnight");
  assert.ok(!active(at(`${YEAR + 1}-01-05T12:00:00Z`)), "off in January");
  assert.ok(!active(Date.parse(WRAPPED.activates) - 1000), "off before it starts");
  assert.ok(!active(at(`${YEAR}-12-18T12:00:00Z`), { ...WRAPPED, enabled: false }), "the off switch wins");
  // next year it stays off until someone changes the config
  assert.ok(!active(at(`${YEAR + 1}-12-10T12:00:00Z`)));
});

test("as shipped it's switched off: nothing in the page, whatever the date", () => {
  assert.equal(SHIPPED, false);
  assert.equal(wrapped.pageTag(at(`${YEAR}-12-18T12:00:00Z`), {}, { ...WRAPPED, enabled: SHIPPED }), "");
});

test("the page is told about Wrapped only while it's on", () => {
  const assets = { "player.js": "abc" };
  const on = wrapped.pageTag(at(`${YEAR}-12-18T12:00:00Z`), assets);
  assert.match(on, /id="wrappedConfig"/);
  const cfg = JSON.parse(on.replace(/^<script[^>]*>|<\/script>$/g, ""));
  assert.equal(cfg.year, YEAR);
  assert.equal(cfg.expires, Date.parse(WRAPPED.expires));
  assert.deepEqual(cfg.assets, assets);
  assert.equal(wrapped.pageTag(Date.parse(WRAPPED.expires), assets), "");
  assert.equal(wrapped.pageTag(at(`${YEAR + 1}-03-01T12:00:00Z`), assets), "");
  assert.ok(!on.slice(1).includes("<script"), "no way to close the tag early");
  assert.deepEqual(Object.keys(forPage()).sort(), ["activates", "art", "expires", "off", "slides", "year"]);
});

test("the file list has the bundle and the photos, versioned", () => {
  const list = wrapped.assetList(path.join(import.meta.dirname, "..", "public", "wrapped"), (f) => "v-" + f.length);
  for (const f of ["stats.js", "kit.js", "art.js", "scenes.js", "player.js", "wrapped.css"]) assert.ok(list[f], f);
  assert.ok(Object.keys(list).some((f) => f.startsWith("art/") && f.endsWith(".webp")));
  assert.ok(!Object.keys(list).some((f) => f.endsWith(".png") || f.includes("..")));
});

test("the developer preview needs the key on Railway, not on a computer", () => {
  assert.equal(wrapped.previewAllowed("", {}), true);
  assert.equal(wrapped.previewAllowed("", { RAILWAY_ENVIRONMENT_NAME: "production" }), false);
  assert.equal(wrapped.previewAllowed("x", { RAILWAY_ENVIRONMENT_NAME: "pr-12" }), false);
  const env = { RAILWAY_ENVIRONMENT_NAME: "production", WRAPPED_PREVIEW_KEY: "sesame-123" };
  assert.equal(wrapped.previewAllowed("sesame-123", env), true);
  assert.equal(wrapped.previewAllowed("sesame-12", env), false);
  assert.equal(wrapped.previewAllowed(undefined, env), false);
  assert.equal(wrapped.previewAllowed("", { WRAPPED_PREVIEW_KEY: "k" }), false, "a set key is needed everywhere");
});

test("wrong preview keys are limited per address", () => {
  const ip = "203.0.113." + Math.floor(Math.random() * 200), t = Date.now();
  for (let i = 0; i < 10; i++) { assert.equal(wrapped.tooManyTries(ip, t), false); wrapped.wrongKey(ip, t); }
  assert.equal(wrapped.tooManyTries(ip, t), true, "11th try refused");
  assert.equal(wrapped.tooManyTries("198.51.100.1", t), false, "other addresses still fine");
  assert.equal(wrapped.tooManyTries(ip, t + 11 * 60e3), false, "allowed again after 10 minutes");
});

/* ---------------- the release notification ---------------- */

const LIVE = { RAILWAY_ENVIRONMENT_NAME: "production" };
const MORNING = at(`${YEAR}-12-18T15:30:00Z`); // 10:30 AM in Indianapolis
let sent = [];
const send = async (sub, msg) => { sent.push({ to: sub.person, ...msg }); return true; };
const device = (person) => query(`insert into push_subs (endpoint, p256dh, auth, person, events, tz) values ($1, 'k', 'a', $2, $3, 'UTC')`,
  [`https://fcm.googleapis.com/fcm/send/${person}-${Math.random()}`, person, []]);

before(async () => { await migrate(); await query("delete from push_subs"); await query("delete from meta where key like 'wrapped_push_%'"); });
after(async () => { await close(); fs.rmSync(dir, { recursive: true, force: true }); });

test("never sent from a computer, a test run or a Railway preview", async () => {
  await device("Preston");
  sent = [];
  assert.deepEqual(await wrapped.check(MORNING, send, {}), { skipped: "not the live site" });
  assert.deepEqual(await wrapped.check(MORNING, send, { RAILWAY_ENVIRONMENT_NAME: "pr-4" }), { skipped: "not the live site" });
  assert.deepEqual(await wrapped.check(MORNING, send, { ...LIVE, WRAPPED_PUSH: "off" }), { skipped: "not the live site" });
  assert.deepEqual(await wrapped.check(MORNING, send, LIVE, { ...WRAPPED, notification: { ...WRAPPED.notification, enabled: false } }), { skipped: "not the live site" });
  assert.equal(sent.length, 0);
});

test("waits for the morning, and never goes out once Wrapped is over", async () => {
  sent = [];
  const HOURS = { ...WRAPPED, notification: { ...WRAPPED.notification, sendNow: false } };
  assert.equal((await wrapped.check(at(`${YEAR}-12-18T08:00:00Z`), send, LIVE, HOURS)).skipped, "outside the release window"); // 3 AM
  assert.equal((await wrapped.check(at(`${YEAR}-12-19T03:00:00Z`), send, LIVE, HOURS)).skipped, "outside the release window"); // 10 PM
  assert.equal((await wrapped.check(Date.parse(WRAPPED.expires) + 11 * 36e5, send, LIVE, HOURS)).skipped, "outside the release window");
  assert.equal(sent.length, 0);
});

test("sendNow ignores the hours, but still not before or after Wrapped", () => {
  const NOW = { ...WRAPPED, notification: { ...WRAPPED.notification, sendNow: true } };
  assert.equal(wrapped.sendable(at(`${YEAR}-12-19T04:37:00Z`), NOW), true); // 11:37 PM
  assert.equal(wrapped.sendable(Date.parse(WRAPPED.expires) + 36e5, NOW), false);
  assert.equal(wrapped.sendable(Date.parse(WRAPPED.activates) - 36e5, NOW), false);
});

test("sent once to every device with notifications on, never again after a restart or redeploy", async () => {
  await device("Abram");
  await device("Isaac");
  sent = [];
  const r = await wrapped.check(MORNING, send, LIVE);
  assert.deepEqual(r, { year: YEAR, sent: 3, devices: 3 });
  assert.deepEqual(sent.map((s) => s.to).sort(), ["Abram", "Isaac", "Preston"]);
  assert.equal(sent[0].title, `Your ${YEAR} Wrapped is here 🎉`);
  assert.equal(sent[0].body, "Your orders, biggest moments and shopping personality are ready. See how you stack up against the group.");
  assert.equal(sent.find((s) => s.to === "Isaac").url, `/?wrapped=${YEAR}&person=Isaac`);
  assert.equal(sent[0].tag, `wrapped-${YEAR}`);

  sent = [];
  assert.deepEqual(await wrapped.check(MORNING + 6e5, send, LIVE), { skipped: "already sent" });
  assert.deepEqual(await wrapped.check(MORNING + 864e5, send, LIVE), { skipped: "already sent" });
  assert.equal(sent.length, 0);
  const { rows: [m] } = await query("select value from meta where key like $1", [`wrapped_push_${YEAR}%`]);
  assert.equal(JSON.parse(m.value).sent, 3);
});

test("two checks at once still send it only once", async () => {
  await query("delete from meta where key like 'wrapped_push_%'");
  const cfg = { ...WRAPPED, year: YEAR }; // fresh claim
  sent = [];
  const slowSend = async (s, m) => { await new Promise((r) => setTimeout(r, 20)); return send(s, m); };
  const [a, b] = await Promise.all([wrapped.check(MORNING, slowSend, LIVE, cfg), wrapped.check(MORNING, slowSend, LIVE, cfg)]);
  assert.equal([a, b].filter((r) => r.sent).length, 1);
  assert.equal(sent.length, 3);
});

test("a device that fails doesn't stop the others", async () => {
  await query("delete from meta where key like 'wrapped_push_%'");
  sent = [];
  const flaky = async (s, m) => { if (s.person === "Abram") throw new Error("gone"); return send(s, m); };
  const r = await wrapped.check(MORNING, flaky, LIVE);
  assert.deepEqual(r, { year: YEAR, sent: 2, devices: 3 });
});

test("raising the round sends it once more, and only once", async () => {
  await device("Preston");
  const R1 = { ...WRAPPED, notification: { ...WRAPPED.notification, round: 1 } };
  const R2 = { ...WRAPPED, notification: { ...WRAPPED.notification, round: 2 } };
  await query("delete from meta where key like 'wrapped_push_%'");
  sent = [];
  assert.ok((await wrapped.check(MORNING, send, LIVE, R1)).sent > 0);
  assert.equal((await wrapped.check(MORNING, send, LIVE, R1)).skipped, "already sent");
  const n = sent.length;
  assert.ok((await wrapped.check(MORNING, send, LIVE, R2)).sent > 0);
  assert.ok(sent.length > n);
  assert.equal((await wrapped.check(MORNING, send, LIVE, R2)).skipped, "already sent");
  await query("delete from meta where key like 'wrapped_push_%'");
});

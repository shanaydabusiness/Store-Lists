// Seasonal schedule: the dates (in Indianapolis time), which theme is on when, what the page is told, and the two
// New Year's notifications (throwaway database, pretend clock, a pretend sender: nothing is really sent).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-seasons-"));
process.env.PGLITE_DIR = dir;
delete process.env.DATABASE_URL;
const { query, migrate, close } = await import("../server/db.js");
const seasons = await import("../server/seasons.js");
const delivery = await import("../server/delivery.js");
const { SEASONS, current, inWindow, forPage, pageTag, fingerprint } = await import("../server/season-config.js");
const wrappedCfg = await import("../server/wrapped-config.js");
// What the site ships with. Everything below tests the themes with their switches on, whether or not they are today.
const SHIPPED = structuredClone(SEASONS);
SEASONS.christmas.enabled = SEASONS.newyear.enabled = true;
// The checks below follow the first notification on the theme's first day; this edition's really goes out a day later (checked below)
Object.assign(SEASONS.newyear.notifications[0], { at: "2026-12-26T10:00:00-05:00", until: "2026-12-27T00:00:00-05:00" });
wrappedCfg.WRAPPED.enabled = true;
after(async () => { await close?.(); fs.rmSync(dir, { recursive: true, force: true }); });

const T = (s) => Date.parse(s);
const local = (ms, tz = SEASONS.timeZone) => new Intl.DateTimeFormat("en-CA", {
  timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
}).format(ms).replace(",", "");
const NY = SEASONS.newyear, XM = SEASONS.christmas;

/* ---------------- as shipped: New Year's on, Christmas off ---------------- */

test("as shipped: New Year's from Dec 26 to Jan 5 and nothing else, its notifications at 10 AM on Dec 27 and Jan 1", () => {
  assert.equal(SHIPPED.christmas.enabled, false);
  assert.equal(SHIPPED.newyear.enabled, true);
  assert.deepEqual([SHIPPED.newyear.notifications[0].at, SHIPPED.newyear.notifications[0].until], ["2026-12-27T10:00:00-05:00", "2026-12-28T00:00:00-05:00"]);
  for (let t = T("2026-12-20T00:00:00-05:00"); t < T("2027-01-10T00:00:00-05:00"); t += 600e3) {
    assert.equal(current(t, SHIPPED), t >= T("2026-12-26T00:00:00-05:00") && t < T("2027-01-05T00:00:00-05:00") ? "newyear" : null);
    const day = local(t).slice(0, 10), ten = local(t).slice(11) >= "10:00:00";
    assert.deepEqual(seasons.due(t, SHIPPED).map((n) => n.id), ten && day === "2026-12-27" ? ["countdown"] : ten && day === "2027-01-01" ? ["happy"] : []);
  }
  const page = forPage(T("2026-12-31T12:00:00-05:00"), {}, SHIPPED);
  assert.equal(page.christmas, undefined);
  assert.equal(page.newyear.year, 2027);
  const off = structuredClone(SHIPPED); off.newyear.enabled = false;
  assert.notEqual(fingerprint(SHIPPED), fingerprint(off), "open pages hear of the switch");
});

/* ---------------- the dates ---------------- */

test("every seasonal date is the intended wall-clock time in Indianapolis", () => {
  assert.equal(SEASONS.timeZone, "America/Indiana/Indianapolis");
  assert.equal(local(T(XM.expires)), "2026-12-26 00:00:00");
  assert.equal(local(T(NY.activates)), "2026-12-26 00:00:00");
  assert.equal(local(T(NY.eve)), "2026-12-31 00:00:00");
  assert.equal(local(T(NY.midnight)), "2027-01-01 00:00:00");
  assert.equal(local(T(NY.welcome)), "2027-01-02 00:00:00");
  assert.equal(local(T(NY.expires)), "2027-01-05 00:00:00");
  assert.equal(NY.year, 2027);
  const [a, b] = NY.notifications;
  assert.equal(local(T(a.at)), "2026-12-26 10:00:00");
  assert.equal(local(T(a.until)), "2026-12-27 00:00:00");
  assert.equal(local(T(b.at)), "2027-01-01 10:00:00");
  assert.equal(local(T(b.until)), "2027-01-02 00:00:00");
});

test("Christmas, Store Wrapped and New Year's hand over at the same moment", () => {
  assert.equal(T(XM.expires), T(NY.activates));
  assert.equal(T(wrappedCfg.WRAPPED.expires), T(NY.activates));
});

test("December 25 at 11:59:59 PM: Christmas and Wrapped; one second later: New Year's only", () => {
  const before = T("2026-12-25T23:59:59-05:00"), at = T("2026-12-26T00:00:00-05:00");
  assert.equal(current(before), "christmas");
  assert.equal(wrappedCfg.active(before), true);
  assert.equal(current(at), "newyear");
  assert.equal(wrappedCfg.active(at), false);
  assert.equal(inWindow("christmas", at), false);
  // all of December 25 is Christmas
  assert.equal(current(T("2026-12-25T00:00:00-05:00")), "christmas");
  assert.equal(current(T("2026-12-25T12:00:00-05:00")), "christmas");
});

test("January 4 at 11:59:59 PM is still New Year's; January 5 is the regular site, with no Christmas", () => {
  assert.equal(current(T("2027-01-04T23:59:59-05:00")), "newyear");
  assert.equal(current(T("2027-01-05T00:00:00-05:00")), null);
  assert.equal(current(T("2027-02-01T00:00:00-05:00")), null);
  assert.equal(current(T("2027-12-15T00:00:00-05:00")), null, "nothing turns on again by itself next year");
});

test("never two themes at once: every minute from December 20 to January 10", () => {
  let n = 0;
  for (let t = T("2026-12-20T00:00:00-05:00"); t < T("2027-01-10T00:00:00-05:00"); t += 60e3) {
    const both = inWindow("christmas", t) && inWindow("newyear", t);
    assert.equal(both, false, new Date(t).toISOString());
    if (current(t) === "newyear") n++;
  }
  assert.equal(n, 10 * 24 * 60, "New Year's is on for exactly ten days");
});

test("a season switched off in the config is off at once, whatever the dates", () => {
  const cfg = structuredClone(SEASONS); cfg.newyear.enabled = false;
  assert.equal(current(T("2026-12-28T12:00:00-05:00"), cfg), null);
  assert.equal(forPage(T("2026-12-28T12:00:00-05:00"), {}, cfg).newyear, undefined);
});

/* ---------------- what the page is told ---------------- */

test("the page gets the server's time and every window that hasn't ended", () => {
  const now = T("2026-12-25T23:59:59-05:00");
  const p = forPage(now, { newyear: { "newyear.js": "abc" } });
  assert.equal(p.now, now);
  assert.equal(p.tz, "America/Indiana/Indianapolis");
  assert.deepEqual(p.christmas, { from: T(XM.activates), until: T(XM.expires) });
  assert.equal(p.newyear.from, T(NY.activates));
  assert.equal(p.newyear.midnight, T(NY.midnight));
  assert.equal(p.newyear.until, T(NY.expires));
  assert.equal(p.newyear.year, 2027);
  assert.deepEqual(p.newyear.assets, { "newyear.js": "abc" });
  assert.equal(p.christmasEnded, T(XM.expires));
});

test("after a season ends the page hears nothing more about it", () => {
  const p = forPage(T("2026-12-26T00:00:01-05:00"));
  assert.equal(p.christmas, undefined);
  assert.ok(p.newyear);
  const q = forPage(T("2027-01-05T00:00:00-05:00"));
  assert.equal(q.christmas, undefined);
  assert.equal(q.newyear, undefined);
  // and the tag can't break out of its script element
  const cfg = structuredClone(SEASONS); cfg.timeZone = "</script><b>";
  assert.doesNotMatch(pageTag(Date.now(), {}, cfg), /<\/script><b>/);
});

test("the settings' fingerprint: the same at every moment, different when a switch, a date or the edition changes", () => {
  const v = fingerprint();
  assert.match(v, /^[0-9a-z]+$/);
  assert.equal(forPage(T("2026-12-20T00:00:00-05:00")).v, v);
  assert.equal(forPage(T("2027-01-03T00:00:00-05:00")).v, v, "a season ending doesn't change it (no reload at the boundaries)");
  const off = structuredClone(SEASONS); off.newyear.enabled = false;
  const later = structuredClone(SEASONS); later.newyear.expires = "2027-01-06T00:00:00-05:00";
  const next = structuredClone(SEASONS); next.newyear.year = 2028;
  const xmas = structuredClone(SEASONS); xmas.christmas.enabled = false;
  const words = structuredClone(SEASONS); words.newyear.notifications[0].title = "Something else";
  for (const c of [off, later, next, xmas]) assert.notEqual(fingerprint(c), v);
  assert.equal(fingerprint(words), v, "a notification's wording doesn't concern open pages");
});

/* ---------------- the notifications ---------------- */

const sends = [];
const fakeSend = async (sub, msg) => { sends.push({ sub: sub.id, ...msg }); return true; };
const LIVE = { RAILWAY_ENVIRONMENT_NAME: "production" };
const addDevice = async (n) => query("insert into push_subs (endpoint, p256dh, auth, person, events) values ($1, 'k', 'a', 'Preston', '{}') returning id",
  [`https://example.invalid/push/test-${n}`]);
before(async () => { await migrate(); await query("delete from push_subs"); await query("alter sequence push_subs_id_seq restart with 1"); await addDevice(1); await addDevice(2); await addDevice(3); });

test("notifications go out only on the live site (or when forced on), never from a computer or a test", async () => {
  const at = new Date("2026-12-26T10:00:00-05:00");
  assert.equal(seasons.armed({}), false);
  assert.equal(seasons.armed({ RAILWAY_ENVIRONMENT_NAME: "staging" }), false);
  assert.equal(seasons.armed(LIVE), true);
  assert.equal(seasons.armed({ ...LIVE, SEASON_PUSH: "off" }), false);
  assert.equal(seasons.armed({ SEASON_PUSH: "on" }), true);
  assert.deepEqual(await seasons.check(at, fakeSend, {}), { skipped: "not the live site" });
  assert.equal(sends.length, 0);
});

test("at startup the server's log says whether notifications are on, and when each one is due, without sending", () => {
  const cfg = { timeZone: SEASONS.timeZone, demo: { enabled: true, year: 2099, notifications: [
    { id: "a", at: "2099-01-01T10:00:00-05:00", until: "2099-01-02T00:00:00-05:00" }] } };
  const logs = [], log = console.log, flag = process.env.SEASON_PUSH;
  console.log = (...a) => logs.push(a.join(" "));
  try {
    process.env.SEASON_PUSH = "off"; seasons.start(cfg);
    process.env.SEASON_PUSH = "on"; seasons.start(cfg); // nothing is due in 2099, so nothing is checked or sent
    process.env.SEASON_PUSH = "on"; seasons.start({ timeZone: SEASONS.timeZone }); // nothing scheduled: silent
  } finally { console.log = log; if (flag === undefined) delete process.env.SEASON_PUSH; else process.env.SEASON_PUSH = flag; }
  assert.equal(logs.length, 2, logs.join("\n"));
  assert.match(logs[0], /^Seasonal notifications: off on this server/);
  assert.equal(logs[1], "Seasonal notifications: on. demo_2099_a Jan 1, 2099, 10:00 AM to Jan 2, 2099, 12:00 AM (America/Indiana/Indianapolis).");
  assert.equal(sends.length, 0);
});

test("the schedule: nothing before 10 AM, each one all of its own day, nothing after", () => {
  const due = (s) => seasons.due(T(s)).map((n) => n.id);
  assert.deepEqual(due("2026-12-25T23:59:59-05:00"), []);
  assert.deepEqual(due("2026-12-26T00:00:00-05:00"), [], "the theme starts at midnight; the notification waits for 10 AM");
  assert.deepEqual(due("2026-12-26T09:59:59-05:00"), []);
  assert.deepEqual(due("2026-12-26T10:00:00-05:00"), ["countdown"]);
  assert.deepEqual(due("2026-12-26T23:59:59-05:00"), ["countdown"]);
  assert.deepEqual(due("2026-12-27T00:00:00-05:00"), [], "outdated after its day");
  assert.deepEqual(due("2026-12-31T23:59:59-05:00"), []);
  assert.deepEqual(due("2027-01-01T00:00:00-05:00"), [], "not at midnight: at 10 AM");
  assert.deepEqual(due("2027-01-01T09:59:59-05:00"), []);
  assert.deepEqual(due("2027-01-01T10:00:00-05:00"), ["happy"]);
  assert.deepEqual(due("2027-01-01T23:59:59-05:00"), ["happy"]);
  assert.deepEqual(due("2027-01-02T00:00:00-05:00"), []);
  // a device in another time zone changes nothing: the times are absolute
  assert.equal(local(T("2026-12-26T10:00:00-05:00"), "America/Los_Angeles"), "2026-12-26 07:00:00");
});

test("the wording, and where tapping them goes", () => {
  const [a, b] = seasons.schedule();
  assert.deepEqual(seasons.message(a), { event: "season", title: "🥂 The countdown begins!",
    body: "Christmas is over, but the celebrations aren't. Check out our new look as we count down to 2027.", tag: "newyear_2027_countdown", url: "/" });
  assert.deepEqual(seasons.message(b), { event: "season", title: "🎉 Happy New Year, Squiggas!",
    body: "New year, same questionable financial decisions. Here's to 2027.", tag: "newyear_2027_happy", url: "/?newyear=2027" });
});

test("too early or too late: nothing is sent and the database isn't touched", async () => {
  sends.length = 0;
  assert.deepEqual(await seasons.check(new Date("2026-12-26T09:59:00-05:00"), fakeSend, LIVE), { skipped: "nothing due" });
  assert.deepEqual(await seasons.check(new Date("2026-12-27T00:00:00-05:00"), fakeSend, LIVE), { skipped: "nothing due" });
  assert.deepEqual(await seasons.check(new Date("2027-01-02T08:00:00-05:00"), fakeSend, LIVE), { skipped: "nothing due" });
  assert.equal(sends.length, 0);
  const { rows } = await query("select count(*)::int as n from meta where key like 'push_newyear_%'");
  assert.equal(rows[0].n, 0);
  const { rows: d } = await query("select count(*)::int as n from push_deliveries where key like 'season:%'");
  assert.equal(d[0].n, 0);
});

test("December 26: every device once, whatever kinds of notification it chose", async () => {
  sends.length = 0;
  const r = await seasons.check(new Date("2026-12-26T10:00:30-05:00"), fakeSend, LIVE);
  assert.deepEqual(r, [{ key: "newyear_2027_countdown", sent: 3, claimed: 3, devices: 3, retry: 0 }]);
  assert.deepEqual(sends.map((s) => s.sub).sort(), [1, 2, 3]);
  assert.ok(sends.every((s) => s.title === "🥂 The countdown begins!" && s.url === "/"));
});

test("a restart, a redeploy or a second server: no device gets it twice", async () => {
  sends.length = 0;
  // the same server checking again, and a "second instance" (the claim lives in the database, not in memory)
  const again = await Promise.all([
    seasons.check(new Date("2026-12-26T10:10:00-05:00"), fakeSend, LIVE),
    (async () => { const m = await import("../server/seasons.js?second"); return m.check(new Date("2026-12-26T10:10:00-05:00"), fakeSend, LIVE); })(),
  ]);
  assert.equal(sends.length, 0, JSON.stringify(again));
});

test("a device that turns notifications on later that day still gets it, once; after the day, no one does", async () => {
  sends.length = 0;
  await addDevice(4);
  await seasons.check(new Date("2026-12-26T18:00:00-05:00"), fakeSend, LIVE);
  assert.deepEqual(sends.map((s) => s.sub), [4]);
  await seasons.check(new Date("2026-12-26T18:10:00-05:00"), fakeSend, LIVE);
  assert.equal(sends.length, 1);
  await addDevice(5);
  assert.deepEqual(await seasons.check(new Date("2026-12-27T00:00:01-05:00"), fakeSend, LIVE), { skipped: "nothing due" });
  assert.equal(sends.length, 1);
});

test("two servers racing for the same device: exactly one sends", async () => {
  sends.length = 0;
  const a = await import("../server/seasons.js?a"), b = await import("../server/seasons.js?b");
  const at = new Date("2027-01-01T10:00:05-05:00");
  await Promise.all([a.check(at, fakeSend, LIVE), b.check(at, fakeSend, LIVE)]);
  const per = sends.reduce((m, s) => ((m[s.sub] = (m[s.sub] || 0) + 1), m), {});
  assert.deepEqual(per, { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 });
  assert.ok(sends.every((s) => s.title === "🎉 Happy New Year, Squiggas!" && s.url === "/?newyear=2027"));
});

test("a send that may or may not have arrived is not repeated (never twice beats late); January 1 is over at midnight", async () => {
  sends.length = 0;
  await addDevice(6);
  const unsure = async (sub, msg) => { sends.push({ sub: sub.id, ...msg }); return { outcome: "unknown" }; };
  await seasons.check(new Date("2027-01-01T12:00:00-05:00"), unsure, LIVE);
  assert.deepEqual(sends.map((s) => s.sub), [6]);
  await seasons.check(new Date("2027-01-01T12:10:00-05:00"), fakeSend, LIVE);
  await delivery.retryDue(new Date("2027-01-01T12:20:00-05:00"), fakeSend);
  assert.equal(sends.length, 1);
  assert.deepEqual(await seasons.check(new Date("2027-01-02T00:00:00-05:00"), fakeSend, LIVE), { skipped: "nothing due" });
});

test("a temporary failure (push service busy or down) is retried the same day, and only that device", async () => {
  sends.length = 0;
  const { rows: [{ id }] } = await addDevice(7);
  const busy = async (sub, msg) => { sends.push({ sub: sub.id, ...msg }); return sub.id === id ? { outcome: "retry", status: 503 } : true; };
  const [r] = await seasons.check(new Date("2027-01-01T13:00:00-05:00"), busy, LIVE);
  assert.equal(r.retry, 1);
  assert.deepEqual(sends.map((s) => s.sub), [id]);
  await seasons.check(new Date("2027-01-01T13:00:30-05:00"), fakeSend, LIVE); // the next pass doesn't resend it
  assert.equal(sends.length, 1);
  await delivery.retryDue(new Date("2027-01-01T13:01:30-05:00"), fakeSend);
  assert.deepEqual(sends.map((s) => s.sub), [id, id]);
  assert.equal(sends[1].title, "🎉 Happy New Year, Squiggas!");
  await delivery.retryDue(new Date("2027-01-01T14:00:00-05:00"), fakeSend);
  assert.equal(sends.length, 2, "accepted: never again");
});

test("retries stop at the end of the notification's day: no outdated message the next morning", async () => {
  sends.length = 0;
  const { rows: [{ id }] } = await addDevice(8);
  const down = async (sub, msg) => { sends.push({ sub: sub.id, ...msg }); return { outcome: "retry", status: 502 }; };
  await seasons.check(new Date("2027-01-01T23:50:00-05:00"), down, LIVE);
  await delivery.retryDue(new Date("2027-01-01T23:51:30-05:00"), down);
  await delivery.retryDue(new Date("2027-01-02T00:05:00-05:00"), fakeSend);
  await delivery.retryDue(new Date("2027-01-02T09:00:00-05:00"), fakeSend);
  assert.deepEqual(sends.map((s) => s.sub), [id, id], "tried at 11:50 and 11:51 PM, never after midnight");
  const { rows: [d] } = await query("select state from push_deliveries where key = 'season:newyear_2027_happy' and sub_id = $1", [id]);
  assert.equal(d.state, "failed");
});

test("a device claimed the older way (before push_deliveries) is treated as done", async () => {
  sends.length = 0;
  const { rows: [{ id }] } = await addDevice(9);
  await query("insert into meta (key, value) values ($1, '{}')", [`push_newyear_2027_countdown_${id}`]);
  await seasons.check(new Date("2026-12-26T20:00:00-05:00"), fakeSend, LIVE);
  assert.ok(!sends.some((s) => s.sub === id));
});

test("a notification switched off in the config never goes out", async () => {
  sends.length = 0;
  const cfg = structuredClone(SEASONS); cfg.newyear.enabled = false;
  assert.deepEqual(await seasons.check(new Date("2026-12-26T12:00:00-05:00"), fakeSend, LIVE, cfg), { skipped: "nothing due" });
  assert.equal(sends.length, 0);
});

test("notifications carry the gold icon only while New Year's is on", async () => {
  const { dressed } = await import("../server/push.js"), msg = { title: "Hi", tag: "t" };
  const icon = (t, cfg) => dressed(msg, Date.parse(t), cfg).icon;
  assert.equal(icon("2026-12-25T23:59:59-05:00"), undefined);
  assert.equal(icon("2026-12-26T00:00:00-05:00"), "/icon-gold-192.png"); assert.equal(icon("2027-01-04T23:59:59-05:00"), "/icon-gold-192.png");
  assert.equal(icon("2027-01-05T00:00:00-05:00"), undefined);
  assert.equal(icon("2026-12-28T12:00:00-05:00", { ...SEASONS, newyear: { ...SEASONS.newyear, enabled: false } }), undefined);
  assert.deepEqual(msg, { title: "Hi", tag: "t" });
  assert.ok(fs.existsSync("public/icon-gold-192.png") && fs.existsSync("public/icon-gold.svg"));
  assert.match(fs.readFileSync("public/sw.js", "utf8"), /icon: d\.icon \|\| "\/icon-192\.png"/);
});

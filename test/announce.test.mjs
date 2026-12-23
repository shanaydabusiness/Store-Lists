// One-time announcements (server/announce.js): the Store Lists 2.0 one is prepared but switched off; when switched
// on, each device gets it once, only in its window, only from the live site, under its own key (never a seasonal
// one). Throwaway database and a pretend sender: nothing is really sent.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-announce-"));
process.env.PGLITE_DIR = dir;
delete process.env.DATABASE_URL;
const { query, migrate, close } = await import("../server/db.js");
const announce = await import("../server/announce.js");
const { ANNOUNCEMENTS } = await import("../server/announce-config.js");
const seasons = await import("../server/seasons.js");
after(async () => { await close?.(); fs.rmSync(dir, { recursive: true, force: true }); });

const LIVE = { RAILWAY_ENVIRONMENT_NAME: "production" };
const sent = [];
const send = async (s, msg) => { sent.push({ sub: s.id, msg }); return { outcome: "accepted" }; };
const on = { ...ANNOUNCEMENTS, list: ANNOUNCEMENTS.list.map((n) => ({ ...n, enabled: true })) };
const AT = new Date("2026-12-30T18:00:00-05:00");

before(async () => { await migrate(); });
beforeEach(async () => {
  sent.length = 0;
  await query("delete from push_deliveries"); await query("delete from push_subs");
  for (let i = 1; i <= 3; i++) {
    await query("insert into push_subs (endpoint, p256dh, auth, person, events) values ($1, 'k', 'a', 'Avery', '{}')", [`https://example.invalid/push/a-${i}-${Math.random()}`]);
  }
});

test("the Store Lists 2.0 announcement is prepared but not scheduled", () => {
  const n = ANNOUNCEMENTS.list.find((x) => x.id === "store_lists_2_0");
  assert.ok(n, "it's in the config");
  assert.equal(n.enabled, false, "switched off until it's turned on on purpose");
  assert.equal(n.title, "Store Lists 2.0 is here 🎉");
  assert.match(n.body, /^The biggest update yet\. Meet the Squad, customize your profile, choose your banner and make it yours\.$/);
  assert.equal(n.url, "/?view=squad");
  // with the real config nothing is ever due, at any moment
  for (const t of ["2026-12-30T17:59:00-05:00", "2026-12-30T18:00:00-05:00", "2026-12-30T23:59:00-05:00", "2027-01-01T10:00:00-05:00"]) {
    assert.deepEqual(announce.due(Date.parse(t)), [], t);
  }
});

test("nothing is sent while it's switched off, even on the live site in its window", async () => {
  assert.deepEqual(await announce.check(AT, send, LIVE), { skipped: "nothing due" });
  assert.equal(sent.length, 0);
});

test("only the live site sends; ANNOUNCE_PUSH=off stops it; SEASON_PUSH doesn't touch it", () => {
  assert.equal(announce.armed({}), false);
  assert.equal(announce.armed({ RAILWAY_ENVIRONMENT_NAME: "staging" }), false);
  assert.equal(announce.armed(LIVE), true);
  assert.equal(announce.armed({ ...LIVE, ANNOUNCE_PUSH: "off" }), false);
  assert.equal(announce.armed({ ...LIVE, SEASON_PUSH: "off" }), true);
  assert.equal(seasons.armed({ ...LIVE, ANNOUNCE_PUSH: "off" }), true, "and the seasonal ones don't listen to ANNOUNCE_PUSH");
});

test("switched on: every device once, only in its window, under its own key", async () => {
  assert.deepEqual(await announce.check(new Date(+AT - 60_000), send, LIVE, on), { skipped: "nothing due" });
  const [r] = await announce.check(AT, send, LIVE, on);
  assert.equal(r.key, "announce:store_lists_2_0");
  assert.equal(r.sent, 3);
  const again = await announce.check(new Date(+AT + 20 * 60_000), send, LIVE, on);
  assert.equal(again[0].claimed, 0, "a second pass sends nothing more");
  assert.equal(sent.length, 3);
  assert.deepEqual(sent[0].msg, { event: "announce", title: "Store Lists 2.0 is here 🎉", body: on.list[0].body, tag: "announce:store_lists_2_0", url: "/?view=squad" });
  assert.deepEqual(await announce.check(new Date("2026-12-31T00:00:00-05:00"), send, LIVE, on), { skipped: "nothing due" });
  // never under a seasonal key, and the seasonal schedule doesn't know about it
  const keys = (await query("select distinct key from push_deliveries")).rows.map((x) => x.key);
  assert.deepEqual(keys, ["announce:store_lists_2_0"]);
  assert.ok(!seasons.schedule().some((n) => /store_lists/.test(n.key)));
});

// Private access (server/auth.js): invitations, devices, 6-digit codes, owner recovery, notifications for signed-out
// devices, and the four new members. Throwaway database with made-up people; nothing is sent.
import { test, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-auth-"));
process.env.PGLITE_DIR = dir;
process.env.SEED = "demo";
delete process.env.DATABASE_URL;
delete process.env.PRIVATE_ACCESS;
const { query, migrate, close } = await import("../server/db.js");
const auth = await import("../server/auth.js");
await migrate();
after(async () => { await close?.(); fs.rmSync(dir, { recursive: true, force: true }); });

const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1";
const req = (me = null, ip = "10.0.0.1") => ({ me, ip, get: (h) => (h.toLowerCase() === "user-agent" ? UA : undefined) });
const idOf = async (name) => (await query("select id from people where name = $1", [name])).rows[0].id;
const meOf = async (raw) => (await auth.lookup(raw)).me;
const tokenOf = (link) => link.split("#i=")[1];
const OWNER = await idOf("Maya");
beforeEach(() => { auth.resetLimits(); auth.forget(); });

test("an invitation: looking at it uses nothing, Join uses it once, then it never works again", async () => {
  const theo = await idOf("Theo");
  const inv = await auth.createInvite(theo, OWNER, "https://example.test");
  assert.match(inv.link, /^https:\/\/example\.test\/join#i=[\w-]{40,}$/);
  const t = tokenOf(inv.link);
  // a link preview or a second look: still unused
  for (let i = 0; i < 3; i++) assert.equal((await auth.peekInvite(t, req())).name, "Theo");
  const { rows: [row] } = await query("select token_hash, used_at from invites where id = $1", [inv.id]);
  assert.equal(row.used_at, null);
  assert.notEqual(row.token_hash, t, "only a hash of the secret is kept");
  const out = await auth.acceptInvite(t, req(), false);
  assert.equal(out.name, "Theo");
  const me = await meOf(out.raw);
  assert.equal(me.name, "Theo"); assert.equal(me.role, "member"); assert.equal(me.label, "iPhone · Safari");
  await assert.rejects(auth.acceptInvite(t, req(), false), (e) => e.status === 410 && e.reason === "used");
  await assert.rejects(auth.peekInvite(t, req()), (e) => e.reason === "used");
  // no duplicate person: Theo is still one person, now with one device
  assert.equal((await query("select count(*)::int as n from people where lower(name) = 'theo'")).rows[0].n, 1);
  assert.equal((await query("select count(*)::int as n from devices where person_id = $1", [theo])).rows[0].n, 1);
});

test("expired, revoked, made-up and paused-person invitations don't work", async () => {
  const jules = await idOf("Jules");
  const old = await auth.createInvite(jules, OWNER, "x", new Date(Date.now() - 8 * 864e5));
  await assert.rejects(auth.acceptInvite(tokenOf(old.link), req(), false), (e) => e.reason === "expired");
  const rev = await auth.createInvite(jules, OWNER, "x");
  await query("update invites set revoked_at = now() where id = $1", [rev.id]);
  await assert.rejects(auth.acceptInvite(tokenOf(rev.link), req(), false), (e) => e.reason === "revoked");
  await assert.rejects(auth.peekInvite("x".repeat(43), req()), (e) => e.reason === "unknown");
  await assert.rejects(auth.peekInvite("short", req()), (e) => e.reason === "unknown");
  const ok = await auth.createInvite(jules, OWNER, "x");
  await query("update people set suspended_at = now() where id = $1", [jules]);
  await assert.rejects(auth.acceptInvite(tokenOf(ok.link), req(), false), (e) => e.reason === "paused");
  await assert.rejects(auth.createInvite(jules, OWNER, "x"), (e) => e.status === 409);
  await query("update people set suspended_at = null where id = $1", [jules]);
  assert.equal((await auth.acceptInvite(tokenOf(ok.link), req(), false)).name, "Jules", "works again once reactivated (still within 7 days)");
});

test("two taps on Join at the same moment: one device, not two", async () => {
  const rory = await idOf("Rory");
  const t = tokenOf((await auth.createInvite(rory, OWNER, "x")).link);
  const results = await Promise.allSettled([auth.acceptInvite(t, req(), false), auth.acceptInvite(t, req(), true)]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(results.find((r) => r.status === "rejected").reason.reason, "used");
  assert.equal((await query("select count(*)::int as n from devices where person_id = $1", [rory])).rows[0].n, 1);
});

test("an already-signed-in device opening its own person's invitation leaves it unused", async () => {
  const nina = await idOf("Nina");
  const first = await auth.acceptInvite(tokenOf((await auth.createInvite(nina, OWNER, "x")).link), req(), false);
  const me = await meOf(first.raw);
  const second = await auth.createInvite(nina, OWNER, "x");
  assert.equal((await auth.peekInvite(tokenOf(second.link), req(me))).already, true);
  assert.equal((await query("select used_at from invites where id = $1", [second.id])).rows[0].used_at, null);
});

test("6-digit codes: sign in the Home Screen app as the same person, once, within 10 minutes", async () => {
  const theo = await idOf("Theo");
  const phone = await auth.acceptInvite(tokenOf((await auth.createInvite(theo, OWNER, "x")).link), req(), false);
  const me = await meOf(phone.raw);
  const { code, expiresAt } = await auth.createCode(me);
  assert.match(code, /^\d{6}$/);
  assert.ok(expiresAt - Date.now() <= 10 * 60e3 + 1000);
  assert.equal((await query("select count(*)::int as n from pair_codes where code_hash = $1", [code])).rows[0].n, 0, "the code itself isn't stored");
  const app = await auth.redeemCode(code.slice(0, 3) + " " + code.slice(3), req(null, "10.0.0.2"), true);
  assert.equal(app.name, "Theo");
  assert.equal((await meOf(app.raw)).label, "iPhone · Home Screen app");
  await assert.rejects(auth.redeemCode(code, req(null, "10.0.0.2"), true), (e) => e.status === 400, "single use");
  // expired
  const late = await auth.createCode(me, new Date(Date.now() - 11 * 60e3));
  await assert.rejects(auth.redeemCode(late.code, req(null, "10.0.0.3"), true), (e) => e.status === 400);
  // the device that showed it was signed out before it was used: refused
  const c3 = await auth.createCode(me);
  await auth.revokeDevices("id = $1", [me.deviceId]);
  await assert.rejects(auth.redeemCode(c3.code, req(null, "10.0.0.4"), true), (e) => e.status === 400);
});

test("6-digit codes: wrong guesses are limited per device and in all", async () => {
  const ip = "10.9.9.9";
  for (let i = 0; i < 8; i++) await assert.rejects(auth.redeemCode("000000", req(null, ip), false), (e) => e.status === 400 || e.status === 429);
  await assert.rejects(auth.redeemCode("000000", req(null, ip), false), (e) => e.status === 429);
  auth.resetLimits();
  for (let i = 0; i < 30; i++) await assert.rejects(auth.redeemCode("000001", req(null, "10.8.0." + i), false), (e) => e.status === 400 || e.status === 429);
  await assert.rejects(auth.redeemCode("000001", req(null, "10.7.7.7"), false), (e) => e.status === 429, "30 wrong in all stops everyone for a while");
});

test("owner recovery: needs the Railway key, signs in the owner, works once per key", async () => {
  delete process.env.OWNER_RECOVERY_KEY;
  assert.equal(await auth.recoveryState(), "missing");
  await assert.rejects(auth.recover("anything", req(), false), (e) => e.status === 403);
  process.env.OWNER_RECOVERY_KEY = "short";
  assert.equal(await auth.recoveryState(), "missing", "a short key doesn't count as set");
  await assert.rejects(auth.recover("short", req(), false), (e) => e.status === 403, "a short key doesn't count as set");
  auth.resetLimits();
  process.env.OWNER_RECOVERY_KEY = "a-long-enough-recovery-key-123";
  assert.equal(await auth.recoveryState(), "ready");
  await assert.rejects(auth.recover("wrong-key-wrong-key-wrong", req(), false), (e) => e.status === 403);
  const out = await auth.recover(" a-long-enough-recovery-key-123 ", req(), false);
  const me = await meOf(out.raw);
  assert.equal(me.name, "Maya"); assert.equal(me.role, "owner");
  await assert.rejects(auth.recover("a-long-enough-recovery-key-123", req(), false), (e) => /already used/.test(e.message));
  assert.equal(await auth.recoveryState(), "used");
  process.env.OWNER_RECOVERY_KEY = "a-different-recovery-key-456";
  assert.equal((await auth.recover("a-different-recovery-key-456", req(), false)).name, "Maya", "a new key works");
  auth.resetLimits();
  for (let i = 0; i < 5; i++) await assert.rejects(auth.recover("nope-nope-nope-nope-nope", req(), false));
  await assert.rejects(auth.recover("a-different-recovery-key-456", req(), false), (e) => e.status === 429, "5 wrong tries lock it for 15 minutes");
  delete process.env.OWNER_RECOVERY_KEY;
});

test("signing a device out: its cookie stops working at once and its notifications stop", async () => {
  const jules = await idOf("Jules");
  const d = await auth.acceptInvite(tokenOf((await auth.createInvite(jules, OWNER, "x")).link), req(), false);
  const me = await meOf(d.raw);
  const { rows: [sub] } = await query(`insert into push_subs (endpoint, p256dh, auth, person, events, device_id)
    values ('https://fcm.googleapis.com/x/jules', 'k', 'a', 'Jules', '{new}', $1) returning id`, [me.deviceId]);
  assert.equal(await auth.mayNotify(sub.id), true);
  await auth.revokeDevices("id = $1", [me.deviceId]);
  assert.equal((await auth.lookup(d.raw)).state, "revoked");
  assert.equal(await auth.mayNotify(sub.id), false);
  assert.equal((await query("select count(*)::int as n from push_subs where id = $1", [sub.id])).rows[0].n, 0, "its subscription is removed");
});

test("pausing a person: their devices stop working and get nothing, and work again when reactivated", async () => {
  const rory = await idOf("Rory");
  const d = await auth.acceptInvite(tokenOf((await auth.createInvite(rory, OWNER, "x")).link), req(), false);
  const me = await meOf(d.raw);
  const { rows: [sub] } = await query(`insert into push_subs (endpoint, p256dh, auth, person, events, device_id)
    values ('https://fcm.googleapis.com/x/rory', 'k', 'a', 'Rory', '{new}', $1) returning id`, [me.deviceId]);
  await query("update people set suspended_at = now() where id = $1", [rory]); auth.forget();
  assert.equal((await auth.lookup(d.raw)).state, "suspended");
  assert.equal(await auth.mayNotify(sub.id), false);
  await query("update people set suspended_at = null where id = $1", [rory]); auth.forget();
  assert.equal((await auth.lookup(d.raw)).state, "ok");
  assert.equal(await auth.mayNotify(sub.id), true);
});

test("notifications turned on before sign-in keep working until sign-in is required, then stop", async () => {
  const { rows: [sub] } = await query(`insert into push_subs (endpoint, p256dh, auth, person, events)
    values ('https://fcm.googleapis.com/x/old', 'k', 'a', 'Theo', '{new}') returning id`);
  assert.equal(await auth.mayNotify(sub.id), true);
  await auth.setPrivate(true, null);
  assert.equal(await auth.mayNotify(sub.id), false);
  process.env.PRIVATE_ACCESS = "off";
  assert.equal(await auth.privateOn({ fresh: true }), false, "PRIVATE_ACCESS=off in Railway opens the site whatever the switch says");
  assert.equal(await auth.mayNotify(sub.id), true);
  delete process.env.PRIVATE_ACCESS;
  await auth.setPrivate(false, null);
  assert.equal(await auth.privateOn({ fresh: true }), false);
});

test("device labels say what it is and nothing more", () => {
  assert.equal(auth.describe(UA, false), "iPhone · Safari");
  assert.equal(auth.describe(UA, true), "iPhone · Home Screen app");
  assert.equal(auth.describe("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"), "Mac · Chrome");
  assert.equal(auth.describe("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0"), "Windows · Edge");
  assert.equal(auth.describe(""), "Device · Browser");
});

test("only one owner can exist", async () => {
  await assert.rejects(query("update people set role = 'owner' where name = 'Theo'"));
  await assert.rejects(query("update people set role = 'admin' where name = 'Theo'"));
});

test("the four new members join the store's own list once, with no orders, whatever restarts happen", async () => {
  // a second, separate database shaped like the live one: the original five, Preston the owner-to-be
  const d2 = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-members-"));
  const { PGlite } = await import("@electric-sql/pglite");
  const lite = new PGlite(d2);
  const schema = fs.readFileSync(new URL("../server/schema.sql", import.meta.url), "utf8");
  // as it was before this change: people with names only
  await lite.exec(`create table people (name text primary key, bg text not null, fg text not null, position int not null default 0);
    create table meta (key text primary key, value text);
    insert into people values ('Abram','#E8D5F7','#000',0),('Alex','#CFE6F8','#000',1),('Jaxon','#F9D3DD','#000',2),('Preston','#D9DDFF','#000',3),('Isaac','#FCDCC6','#000',4);`);
  for (let i = 0; i < 3; i++) await lite.exec(schema); // three restarts
  const { rows } = await lite.query("select id, name, role, position, bg from people order by position");
  assert.deepEqual(rows.map((r) => r.name), ["Abram", "Alex", "Jaxon", "Preston", "Isaac", "Caleb", "Kadyn", "Simon", "Logan"]);
  assert.deepEqual(rows.filter((r) => r.role === "owner").map((r) => r.name), ["Preston"]);
  assert.equal(new Set(rows.map((r) => r.id)).size, 9, "everyone has their own permanent number");
  assert.equal(new Set(rows.map((r) => r.bg)).size, 9, "nine different colours");
  // a new member someone removed by hand isn't brought back by a later restart
  await lite.exec("delete from people where name = 'Logan'");
  await lite.exec(schema);
  assert.equal((await lite.query("select count(*)::int as n from people")).rows[0].n, 8);
  await lite.close(); fs.rmSync(d2, { recursive: true, force: true });
  // the made-up demo list (no Preston) gets nobody added
  assert.equal((await query("select count(*)::int as n from people where name in ('Caleb','Kadyn','Simon','Logan')")).rows[0].n, 0);
});

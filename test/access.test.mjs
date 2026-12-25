// Private access through the real server: who can do what, invitations, codes, devices, attribution, and the
// Require sign-in switch. Throwaway database with made-up people (SEED=demo); nothing can be sent: the notification
// address below is made up, SEASON_PUSH and WRAPPED_PUSH are off, and Railway's variables are removed.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-access-"));
const KEY = "test-recovery-key-0123456789";
let p, port;

// One browser: keeps its own cookies.
function browser(ua = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1") {
  const jar = new Map();
  const call = (method, url, body, headers = {}) => new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const cookie = [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
    const req = http.request({ host: "127.0.0.1", port, path: url, method, headers: {
      "user-agent": ua, ...(cookie ? { cookie } : {}),
      ...(data ? { "content-type": "application/json", "content-length": Buffer.byteLength(data) } : {}), ...headers } }, (res) => {
      for (const c of res.headers["set-cookie"] || []) {
        const [kv] = c.split(";"), i = kv.indexOf("="), k = kv.slice(0, i), v = kv.slice(i + 1);
        if (!v || /expires=Thu, 01 Jan 1970/i.test(c)) jar.delete(k); else jar.set(k, v);
      }
      let text = ""; res.setEncoding("utf8");
      res.on("data", (c) => (text += c)).on("end", () => { let json; try { json = JSON.parse(text); } catch (e) {} resolve({ status: res.statusCode, json, text, headers: res.headers }); });
    });
    req.on("error", reject); if (data) req.write(data); req.end();
  });
  return { call, jar };
}
const guest = browser();
const owner = browser("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15");
const theo = browser(), jules = browser();
let ids = {};

const tokenOf = (link) => link.split("#i=")[1];
async function invite(name) {
  const r = await owner.call("POST", `/api/admin/members/${ids[name]}/invites`, {});
  assert.equal(r.status, 201, r.text);
  return r.json;
}
async function newOrder(b, by, extra = {}) {
  const r = await b.call("POST", "/api/orders", { store: "Test Store", amount: 42, date: "2026-12-01", status: "ordered", by }, extra);
  assert.equal(r.status, 201, r.text);
  return r.json.id;
}
const stateOf = async (b) => (await b.call("GET", "/api/state")).json;

before(async () => {
  port = await new Promise((resolve, reject) => {
    const s = net.createServer().once("error", reject).listen(0, "127.0.0.1", () => { const n = s.address().port; s.close(() => resolve(n)); });
  });
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== "DATABASE_URL" && k !== "PRIVATE_ACCESS" && !k.startsWith("RAILWAY_")));
  p = spawn(process.execPath, ["server/index.js"], {
    cwd: root, env: { ...env, PGLITE_DIR: dir, PORT: String(port), SEED: "demo", SEASON_PUSH: "off", WRAPPED_PUSH: "off", OWNER_RECOVERY_KEY: KEY },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("server didn't start:\n" + log)), 60000);
    const on = (d) => { log += d; if (log.includes("running on")) { clearTimeout(t); resolve(); } };
    p.stdout.on("data", on); p.stderr.on("data", on);
    p.once("exit", (c) => { clearTimeout(t); reject(new Error(`server exited (${c}):\n` + log)); });
  });
  ids = Object.fromEntries((await stateOf(guest)).people.map((x) => [x.name, x.id]));
});
after(async () => {
  if (p && p.exitCode === null) {
    const gone = new Promise((r) => p.once("exit", r));
    p.kill("SIGTERM");
    await Promise.race([gone, new Promise((r) => setTimeout(r, 7000))]);
    if (p.exitCode === null) p.kill("SIGKILL");
  }
  fs.rmSync(dir, { recursive: true, force: true });
});

test("until sign-in is required, the site works as it always has for someone not signed in", async () => {
  const st = await stateOf(guest);
  assert.equal(st.access.private, false);
  assert.equal(st.me, null);
  assert.ok(st.people.every((x) => Number.isInteger(x.id)), "everyone has a permanent number");
  const id = await newOrder(guest, "Rory", { "x-person": "Nina" });
  assert.equal((await guest.call("DELETE", `/api/orders/${id}`, null, { "x-person": "Nina" })).json.deleted, true);
  assert.equal((await guest.call("POST", `/api/orders/${id}/restore`, {}, { "x-person": "Nina" })).json.restored, true);
  assert.equal((await guest.call("GET", "/api/admin/overview")).status, 401);
  assert.equal((await guest.call("PUT", "/api/admin/access", { private: true, confirm: "require" })).status, 401);
  assert.equal((await guest.call("POST", "/api/auth/code", {})).status, 401);
  assert.equal((await guest.call("GET", "/api/auth/status")).json.signedIn, false);
});

test("first-time owner setup: the recovery key signs this device in as the owner (and only the right key)", async () => {
  const st = (await browser().call("GET", "/api/auth/status")).json;
  assert.equal(st.recovery, "ready", "anyone can see recovery is set up, never the key");
  assert.ok(!JSON.stringify(st).includes(KEY));
  assert.equal((await owner.call("POST", "/api/auth/recover", { key: "not-the-key-not-the-key" })).status, 403);
  const r = await owner.call("POST", "/api/auth/recover", { key: KEY });
  assert.equal(r.status, 200, r.text);
  const c = r.headers["set-cookie"].join(";");
  assert.match(c, /sl_device=/); assert.match(c, /HttpOnly/i); assert.match(c, /SameSite=Lax/i); assert.match(c, /Max-Age=34560000/);
  const s = (await owner.call("GET", "/api/auth/status")).json;
  assert.equal(s.me.name, "Maya"); assert.equal(s.me.role, "owner"); assert.equal(s.me.device, "Mac · Safari");
  assert.equal((await browser().call("POST", "/api/auth/recover", { key: KEY })).status, 403, "the same key doesn't work twice");
  assert.equal((await browser().call("GET", "/api/auth/status")).json.recovery, "used");
  const ov = (await owner.call("GET", "/api/admin/overview")).json;
  assert.equal(ov.members.length, 5);
  assert.equal(ov.access.recovery, true);
});

test("an invitation: opening it uses nothing, Join signs in that person once", async () => {
  const inv = await invite("Theo");
  const t = tokenOf(inv.link);
  // what a link preview gets: the page, with nobody's name in it
  const page = await browser().call("GET", "/join");
  assert.equal(page.status, 200); assert.doesNotMatch(page.text, /Theo|Maya/);
  for (let i = 0; i < 2; i++) assert.equal((await browser().call("POST", "/api/auth/invite", { token: t })).json.name, "Theo");
  assert.equal((await owner.call("GET", "/api/admin/overview")).json.invites.find((i) => i.id === inv.id).state, "pending");
  const j = await theo.call("POST", "/api/auth/invite/accept", { token: t });
  assert.equal(j.status, 200, j.text); assert.equal(j.json.name, "Theo");
  assert.equal((await theo.call("GET", "/api/auth/status")).json.me.role, "member");
  assert.equal((await browser().call("POST", "/api/auth/invite/accept", { token: t })).status, 410);
  assert.equal((await owner.call("GET", "/api/admin/overview")).json.invites.find((i) => i.id === inv.id).state, "used");
  // revoked
  const inv2 = await invite("Jules");
  assert.equal((await owner.call("DELETE", `/api/admin/invites/${inv2.id}`)).json.revoked, true);
  assert.equal((await browser().call("POST", "/api/auth/invite/accept", { token: tokenOf(inv2.link) })).json.reason, "revoked");
  // a replacement cancels the ones still waiting
  const a = await invite("Jules");
  const b = await owner.call("POST", `/api/admin/members/${ids.Jules}/invites`, { replace: true });
  assert.equal((await browser().call("POST", "/api/auth/invite", { token: tokenOf(a.link) })).json.reason, "revoked");
  assert.equal((await jules.call("POST", "/api/auth/invite/accept", { token: tokenOf(b.json.link) })).json.name, "Jules");
});

test("a member can't do the owner's things", async () => {
  assert.equal((await theo.call("GET", "/api/admin/overview")).status, 403);
  assert.equal((await theo.call("POST", `/api/admin/members/${ids.Theo}/invites`, {})).status, 403);
  assert.equal((await theo.call("POST", "/api/admin/members", { name: "Zed", bg: "x" })).status, 403);
  assert.equal((await theo.call("POST", `/api/admin/members/${ids.Jules}/suspend`, {})).status, 403);
  assert.equal((await theo.call("PUT", "/api/admin/access", { private: true, confirm: "require" })).status, 403);
  assert.equal((await theo.call("GET", "/api/admin/activity")).status, 403);
  const jd = (await owner.call("GET", "/api/admin/overview")).json.devices.find((d) => d.person === ids.Jules);
  assert.equal((await theo.call("POST", `/api/admin/devices/${jd.id}/revoke`, {})).status, 403);
  assert.equal((await theo.call("POST", `/api/auth/devices/${jd.id}/revoke`, {})).status, 404, "someone else's device isn't theirs to sign out");
});

test("whose order it is and who added it are kept apart; a signed-in device can't claim to be someone else", async () => {
  const id = await newOrder(theo, "Jules", { "x-person": "Maya" });
  const o = (await stateOf(owner)).orders.find((x) => x.id === id);
  assert.equal(o.by, "Jules"); assert.equal(o.addedBy, "Theo");
  const old = await newOrder(guest, "Rory");
  assert.equal((await stateOf(owner)).orders.find((x) => x.id === old).addedBy, undefined, "nothing is made up for orders added without signing in");
  const log = (await owner.call("GET", "/api/admin/activity")).json;
  const entry = log.entries.find((e) => e.action === "order.create" && e.order === id);
  assert.ok(entry, "the owner's Activity shows it");
});

test("Recently Deleted: a member restores what they deleted; the owner restores anything and deletes for good", async () => {
  const id = await newOrder(theo, "Theo");
  assert.equal((await theo.call("DELETE", `/api/orders/${id}`)).json.deleted, true);
  const asJules = (await jules.call("GET", "/api/orders/deleted")).json.orders.find((o) => o.id === id);
  assert.equal(asJules.canRestore, false);
  assert.equal((await jules.call("POST", `/api/orders/${id}/restore`, {})).status, 403);
  assert.equal((await theo.call("GET", "/api/orders/deleted")).json.orders.find((o) => o.id === id).canRestore, true);
  assert.equal((await theo.call("POST", `/api/orders/${id}/restore`, {})).json.restored, true);
  await theo.call("DELETE", `/api/orders/${id}`);
  assert.equal((await owner.call("POST", `/api/orders/${id}/restore`, {})).json.restored, true, "the owner restores anyone's");
  // delete for good: owner only, only from Recently Deleted, and only with the order named
  assert.equal((await theo.call("DELETE", `/api/admin/orders/${id}`, { confirm: id })).status, 403);
  assert.equal((await owner.call("DELETE", `/api/admin/orders/${id}`, { confirm: id })).status, 409, "not in Recently Deleted");
  await jules.call("DELETE", `/api/orders/${id}`);
  assert.equal((await owner.call("DELETE", `/api/admin/orders/${id}`, {})).status, 400);
  assert.equal((await owner.call("DELETE", `/api/admin/orders/${id}`, { confirm: id })).json.ok, true);
  assert.equal((await stateOf(owner)).orders.find((x) => x.id === id), undefined);
  assert.equal((await owner.call("POST", `/api/orders/${id}/restore`, {})).status, 404);
});

test("a 6-digit code signs in the Home Screen app as the same person", async () => {
  const { json: { code } } = await theo.call("POST", "/api/auth/code", {});
  const app = browser();
  const r = await app.call("POST", "/api/auth/code/redeem", { code, app: true });
  assert.equal(r.json.name, "Theo");
  assert.equal((await app.call("GET", "/api/auth/status")).json.me.device, "iPhone · Home Screen app");
  assert.equal((await browser().call("POST", "/api/auth/code/redeem", { code })).status, 400, "once");
  assert.equal((await theo.call("GET", "/api/auth/devices")).json.devices.length, 2);
  // Theo signs the app out from Safari
  const appId = (await app.call("GET", "/api/auth/status")).json.me.deviceId;
  assert.equal((await theo.call("POST", `/api/auth/devices/${appId}/revoke`, {})).json.ok, true);
  assert.equal((await app.call("GET", "/api/auth/status")).json.signedIn, false);
});

test("the owner can't sign out their last device", async () => {
  const me = (await owner.call("GET", "/api/auth/status")).json.me;
  const r0 = await owner.call("POST", `/api/auth/devices/${me.deviceId}/revoke`, {});
  assert.equal(r0.status, 409);
  assert.equal((await owner.call("POST", "/api/auth/signout", { scope: "all" })).status, 409);
  assert.equal((await owner.call("POST", `/api/admin/members/${ids.Maya}/signout`, {})).status, 409);
  assert.equal((await owner.call("POST", `/api/admin/members/${ids.Maya}/suspend`, {})).status, 409, "or be paused");
  assert.equal((await owner.call("GET", "/api/auth/status")).json.signedIn, true);
});

test("notifications: a signed-in device's are its own, and signing it out removes them", async () => {
  const sub = { endpoint: "https://fcm.googleapis.com/fcm/send/made-up-test-device", keys: { p256dh: "BTestKeyTestKeyTestKey", auth: "TestAuthTestAuth" } };
  const r = await theo.call("PUT", "/api/push/subscription", { subscription: sub, person: "Jules", events: ["new"] });
  assert.equal(r.json.person, "Theo", "the person is whoever is signed in, whatever was picked");
  assert.equal((await theo.call("POST", "/api/push/subscription/find", { endpoint: sub.endpoint })).json.linked, true);
  assert.equal((await owner.call("GET", "/api/admin/overview")).json.members.find((m) => m.name === "Theo").notifications, 1);
  const td = (await theo.call("GET", "/api/auth/status")).json.me.deviceId;
  assert.equal((await owner.call("POST", `/api/admin/devices/${td}/revoke`, {})).json.revoked, true);
  assert.equal((await guest.call("POST", "/api/push/subscription/find", { endpoint: sub.endpoint })).json.on, false);
  assert.equal((await theo.call("GET", "/api/auth/status")).json.signedIn, false);
  // Theo back in, with a new invitation
  assert.equal((await theo.call("POST", "/api/auth/invite/accept", { token: tokenOf((await invite("Theo")).link) })).json.name, "Theo");
});

test("a member signs out their other devices, or all of them", async () => {
  const phone = browser(), laptop = browser("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36");
  assert.equal((await phone.call("POST", "/api/auth/invite/accept", { token: tokenOf((await invite("Rory")).link) })).json.name, "Rory");
  assert.equal((await laptop.call("POST", "/api/auth/invite/accept", { token: tokenOf((await invite("Rory")).link) })).json.name, "Rory");
  assert.equal((await laptop.call("GET", "/api/auth/status")).json.me.device, "Windows · Chrome");
  assert.equal((await phone.call("POST", "/api/auth/signout", { scope: "others" })).json.signedOut, 1);
  assert.equal((await laptop.call("GET", "/api/auth/status")).json.signedIn, false);
  assert.equal((await phone.call("GET", "/api/auth/status")).json.signedIn, true);
  assert.equal((await phone.call("POST", "/api/auth/signout", { scope: "all" })).json.signedOut, 1);
  assert.equal((await phone.call("GET", "/api/auth/status")).json.signedIn, false);
  assert.equal((await phone.call("POST", "/api/auth/signout", { scope: "nope" })).status, 401);
});

test("pausing a member stops their devices until they're reactivated", async () => {
  assert.equal((await owner.call("POST", `/api/admin/members/${ids.Jules}/suspend`, {})).json.ok, true);
  const s = (await jules.call("GET", "/api/auth/status")).json;
  assert.equal(s.signedIn, false); assert.equal(s.state, "suspended");
  assert.equal((await owner.call("POST", `/api/admin/members/${ids.Jules}/invites`, {})).status, 409);
  assert.equal((await owner.call("POST", `/api/admin/members/${ids.Jules}/reactivate`, {})).json.ok, true);
  assert.equal((await jules.call("GET", "/api/auth/status")).json.signedIn, true);
});

test("changes from another site are refused", async () => {
  assert.equal((await owner.call("PUT", "/api/admin/access", { private: true, confirm: "require" }, { origin: "https://evil.example" })).status, 403);
  assert.equal((await guest.call("POST", "/api/orders", { store: "X", amount: 1, date: "2026-12-01", status: "ordered", by: "Rory" }, { origin: "https://evil.example" })).status, 403);
  assert.equal((await owner.call("GET", "/api/admin/overview")).json.access.private, false);
});

test("Require sign-in: only the owner, only on purpose; then visitors get the private page and nothing else", async () => {
  assert.equal((await owner.call("PUT", "/api/admin/access", { private: true })).status, 400, "needs the confirmation");
  assert.equal((await owner.call("PUT", "/api/admin/access", { private: true, confirm: "open" })).status, 400);
  assert.equal((await owner.call("PUT", "/api/admin/access", { private: true, confirm: "require" })).status, 200);
  const v = browser();
  const home = await v.call("GET", "/");
  assert.equal(home.status, 200); assert.match(home.text, /join\.js/);
  for (const name of ["Maya", "Theo", "Jules", "Rory", "Nina", "Test Store"]) assert.ok(!home.text.includes(name), name);
  for (const url of ["/api/state", "/api/orders/deleted", "/api/photos/1", "/api/logo?d=nike.com"]) {
    const r = await v.call("GET", url);
    assert.equal(r.status, 401, url); assert.equal(r.json.signin, true);
  }
  for (const url of ["/app.js", "/styles.css", "/manage.js", "/xmas/kit.js"]) assert.equal((await v.call("GET", url)).status, 401, url);
  assert.match((await v.call("GET", "/index.html")).text, /join\.js/, "the app page is the private page too");
  for (const url of ["/join.js", "/manifest.webmanifest", "/sw.js", "/icon-192.png", "/api/auth/status"]) assert.equal((await v.call("GET", url)).status, 200, url);
  assert.equal((await v.call("POST", "/api/orders", { store: "X", amount: 1, date: "2026-12-01", status: "ordered", by: "Rory" })).status, 401);
  // signed-in people carry on
  assert.equal((await theo.call("GET", "/api/state")).status, 200);
  assert.equal((await theo.call("GET", "/app.js")).status, 200);
  // a paused member is now kept out too
  await owner.call("POST", `/api/admin/members/${ids.Jules}/suspend`, {});
  assert.equal((await jules.call("GET", "/api/state")).status, 401);
  await owner.call("POST", `/api/admin/members/${ids.Jules}/reactivate`, {});
  assert.equal((await jules.call("GET", "/api/state")).status, 200);
  // an invitation still works from the private page
  const nina = browser();
  assert.equal((await nina.call("POST", "/api/auth/invite/accept", { token: tokenOf((await invite("Nina")).link) })).json.name, "Nina");
  assert.equal((await nina.call("GET", "/api/state")).json.me.name, "Nina");
  // a signed-out device stops at once, even mid-visit
  await nina.call("POST", "/api/auth/signout", { scope: "this" });
  assert.equal((await nina.call("GET", "/api/state")).status, 401);
  // back to open, on purpose
  assert.equal((await owner.call("PUT", "/api/admin/access", { private: false })).status, 400);
  assert.equal((await owner.call("PUT", "/api/admin/access", { private: false, confirm: "open" })).status, 200);
  assert.equal((await v.call("GET", "/api/state")).status, 200);
});

// Profiles 2.0 (Squad Phase 2) through the real server: who may edit what, display names, the catalog, images
// (checks, metadata, replace-then-delete), owner resets, paused members, Require sign-in, and that orders and their
// history don't change. Throwaway database with made-up people (SEED=demo: Maya the owner, Theo, Jules, Rory, Nina);
// nothing can be sent: SEASON_PUSH and WRAPPED_PUSH are off and Railway's variables are removed.
// PROFILES_TEST_PG=postgres://… runs the same tests on a real, empty, throwaway Postgres instead of the embedded one
// (for two saves at once: Postgres runs them truly at the same time). It must be a database made for this.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import "../public/cosmetics.js";

const C = globalThis.Cosmetics;
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-profiles-"));
const KEY = "test-recovery-key-0123456789";
let p, port;
const PG = process.env.PROFILES_TEST_PG || "";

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
      const chunks = [];
      res.on("data", (c) => chunks.push(c)).on("end", () => {
        const buf = Buffer.concat(chunks), text = buf.toString("utf8"); let json; try { json = JSON.parse(text); } catch (e) {}
        resolve({ status: res.statusCode, json, text, buf, headers: res.headers });
      });
    });
    req.on("error", reject); if (data) req.write(data); req.end();
  });
  return { call, jar };
}
const guest = browser(), owner = browser(), theo = browser(), theo2 = browser(), jules = browser(), nina = browser();
let ids = {};
const stateOf = async (b = guest) => (await b.call("GET", "/api/state")).json;
const profileOf = async (name, b = guest) => (await stateOf(b)).profiles.find((x) => x.person === name) || null;
const save = (b, body) => b.call("PUT", "/api/profile", body);
const versionOf = async (name) => (await profileOf(name))?.v ?? 0;

/* ---------- made-up images with the right structure (the server reads headers; browsers decode) ---------- */
const seg = (marker, body) => { const h = Buffer.alloc(4); h[0] = 0xff; h[1] = marker; h.writeUInt16BE(body.length + 2, 2); return Buffer.concat([h, body]); };
function jpeg(w, h, { exif = false, pad = 0 } = {}) {
  const sof = Buffer.from([8, h >> 8, h & 255, w >> 8, w & 255, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]);
  const parts = [Buffer.from([0xff, 0xd8]), seg(0xe0, Buffer.from("JFIF\0\x01\x01\0\0\x01\0\x01\0\0", "latin1"))];
  if (exif) parts.push(seg(0xe1, Buffer.from("Exif\0\0GPSLatitude 40.7128N GPSLongitude 74.0060W iPhone 16 Pro", "latin1")));
  parts.push(seg(0xfe, Buffer.from("a comment")), seg(0xc0, sof), seg(0xda, Buffer.from([3, 1, 0, 2, 0x11, 3, 0x11, 0, 63, 0])));
  parts.push(Buffer.alloc(200 + pad, 0x55), Buffer.from([0xff, 0xd9]));
  return Buffer.concat(parts);
}
function webp(w, h, { exif = false } = {}) {
  const chunk = (type, body) => { const hd = Buffer.alloc(8); hd.write(type, 0, "ascii"); hd.writeUInt32LE(body.length, 4); return Buffer.concat([hd, body, body.length & 1 ? Buffer.alloc(1) : Buffer.alloc(0)]); };
  const vp8x = Buffer.alloc(10); vp8x[0] = exif ? 0x08 : 0; vp8x.writeUIntLE(w - 1, 4, 3); vp8x.writeUIntLE(h - 1, 7, 3);
  const frame = Buffer.alloc(300, 0x33); frame[3] = 0x9d; frame[4] = 0x01; frame[5] = 0x2a; frame.writeUInt16LE(w, 6); frame.writeUInt16LE(h, 8);
  const body = Buffer.concat([Buffer.from("WEBP"), chunk("VP8X", vp8x), chunk("VP8 ", frame), ...(exif ? [chunk("EXIF", Buffer.from("GPSLatitude 51.5074N"))] : [])]);
  const head = Buffer.alloc(8); head.write("RIFF", 0, "ascii"); head.writeUInt32LE(body.length, 4);
  return Buffer.concat([head, body]);
}
const url = (mime, buf) => `data:${mime};base64,${buf.toString("base64")}`;
const PIC = () => url("image/jpeg", jpeg(512, 512, { exif: true }));
const BANNER = () => url("image/webp", webp(1500, 500, { exif: true }));
async function fetchImage(path, b = guest) { return b.call("GET", path); }

async function start() {
  port = await new Promise((resolve, reject) => {
    const s = net.createServer().once("error", reject).listen(0, "127.0.0.1", () => { const n = s.address().port; s.close(() => resolve(n)); });
  });
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== "DATABASE_URL" && k !== "PRIVATE_ACCESS" && !k.startsWith("RAILWAY_")));
  if (PG) env.DATABASE_URL = PG;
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
}
async function stop() {
  if (!p || p.exitCode !== null) return;
  const gone = new Promise((r) => p.once("exit", r));
  p.kill("SIGTERM");
  await Promise.race([gone, new Promise((r) => setTimeout(r, 7000))]);
  if (p.exitCode === null) p.kill("SIGKILL");
}
async function join(b, name) {
  const r = await owner.call("POST", `/api/admin/members/${ids[name]}/invites`, {});
  assert.equal(r.status, 201, r.text);
  const j = await b.call("POST", "/api/auth/invite/accept", { token: r.json.link.split("#i=")[1] });
  assert.equal(j.status, 200, j.text);
}

let ordersBefore;
before(async () => {
  await start();
  ids = Object.fromEntries((await stateOf()).people.map((x) => [x.name, x.id]));
  assert.equal((await owner.call("POST", "/api/auth/recover", { key: KEY })).status, 200);
  await join(theo, "Theo"); await join(theo2, "Theo"); await join(jules, "Jules"); await join(nina, "Nina");
  ordersBefore = (await stateOf()).orders;
});
after(async () => { await stop(); fs.rmSync(dir, { recursive: true, force: true }); });

test("everyone starts with the default profile: no rows, nothing made up", async () => {
  const st = await stateOf();
  assert.deepEqual(st.profiles, []);
  assert.equal(st.people.length, 5);
});

test("only someone signed in can edit, and only their own profile (even while sign-in isn't required)", async () => {
  assert.equal((await stateOf()).access.private, false);
  const r = await save(guest, { version: 0, display: "Hacker" });
  assert.equal(r.status, 401);
  // A name sent with the request is ignored: the profile is always the signed-in person's
  const t = await save(theo, { version: 0, display: "Teddy", person: "Maya", personId: ids.Maya, name: "Maya" });
  assert.equal(t.status, 200, t.text);
  assert.equal(t.json.profile.person, "Theo");
  assert.equal(await profileOf("Maya"), null);
  assert.equal((await profileOf("Theo")).display, "Teddy");
  // a cross-site page can't save for them
  assert.equal((await theo.call("PUT", "/api/profile", { version: 1, display: "X" }, { origin: "https://evil.example" })).status, 403);
});

test("saves keep, trim and limit the text", async () => {
  const v = await versionOf("Theo");
  const r = await save(theo, { version: v, display: "  Teddy\u200b  Bear\n ", pronouns: "he/him\u0000", bio: "x".repeat(400) + "\nline two" });
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.profile.display, "Teddy Bear");
  assert.equal(r.json.profile.pronouns, "he/him");
  assert.equal([...r.json.profile.bio].length, C.LIMITS.bio);
  assert.equal(r.json.profile.v, v + 1);
  // blank pronouns stay blank by default
  assert.equal((await save(jules, { version: 0 })).json.profile.pronouns, null);
});

test("an out-of-date save is refused, and two saves at once can't both win", async () => {
  const v = await versionOf("Theo");
  const [a, b] = await Promise.all([save(theo, { version: v, bio: "from the phone" }), save(theo2, { version: v, bio: "from the laptop" })]);
  assert.deepEqual([a.status, b.status].sort(), [200, 409]);
  const lost = a.status === 409 ? a : b;
  assert.ok(lost.json.error.includes("another device"));
  const now = await profileOf("Theo");
  assert.equal(now.v, v + 1);
  assert.ok(["from the phone", "from the laptop"].includes(now.bio));
  assert.equal((await save(theo, { version: v, bio: "stale" })).status, 409);
});

test("display names: nobody else's account or display name, whatever the case, spacing, accents or lookalike letters", async () => {
  for (const name of ["Maya", "MAYA", "M a y a", "Mаya" /* Cyrillic а */, "maya.", "Jules", "jüles", "Mayá", "Ⓜaya"]) {
    const r = await save(nina, { version: await versionOf("Nina"), display: name });
    assert.equal(r.status, 400, `${name} should be refused`);
  }
  // a name that merely contains someone's name is fine
  assert.equal((await save(nina, { version: await versionOf("Nina"), display: "Mayan" })).status, 200);
  const theirs = await save(nina, { version: await versionOf("Nina"), display: "teddy bear" });
  assert.equal(theirs.status, 400);
  assert.match(theirs.json.error, /Theo already goes by/);
  // your own account name is fine, and so is going back to none
  assert.equal((await save(nina, { version: await versionOf("Nina"), display: "NINA" })).status, 200);
  assert.equal((await save(nina, { version: await versionOf("Nina"), display: "" })).json.profile.display, null);
  assert.equal((await save(nina, { version: await versionOf("Nina"), display: "!!!" })).status, 400);
  // orders and everything else keep the account name
  assert.deepEqual((await stateOf()).orders, ordersBefore);
});

test("every theme, frame and colour in the catalog can be saved, and nothing else", async () => {
  for (let i = 0; i < 12; i++) {
    const r = await save(jules, { version: await versionOf("Jules"), theme: C.THEMES[i].id, accent: C.ACCENTS[i].id, frame: C.FRAMES[i % C.FRAMES.length].id });
    assert.equal(r.status, 200, r.text);
    assert.equal(r.json.profile.theme, C.THEMES[i].id);
    assert.equal(r.json.profile.accent, C.ACCENTS[i].id);
    assert.equal(r.json.profile.frame, C.FRAMES[i % C.FRAMES.length].id);
  }
  for (const f of C.FRAMES) assert.equal((await save(jules, { version: await versionOf("Jules"), frame: f.id })).json.profile.frame, f.id);
  assert.equal(C.THEMES.length, 12); assert.equal(C.FRAMES.length, 9); assert.equal(C.ACCENTS.length, 12);
  assert.ok([...C.THEMES, ...C.FRAMES, ...C.ACCENTS].every((x) => x.from === "everyone"), "nothing locked or reserved");
  for (const bad of [{ theme: "vaporwave" }, { frame: "diamond" }, { accent: "#ff0000" }, { accent: "javascript:alert(1)" }]) {
    const r = await save(jules, { version: await versionOf("Jules"), ...bad });
    assert.equal(r.status, 400, JSON.stringify(bad));
  }
  // left out: unchanged; null: no theme (their own colours), the default frame, no colour (Match my theme)
  assert.equal((await save(jules, { version: await versionOf("Jules"), bio: "only this" })).json.profile.frame, "holo");
  const d = await save(jules, { version: await versionOf("Jules"), theme: null, frame: null, accent: null });
  assert.equal(d.json.profile.theme, null); assert.equal(d.json.profile.frame, "default"); assert.equal(d.json.profile.accent, null);
});

test("pictures and banners: checked from their bytes, metadata removed, cached privately", async () => {
  const r = await save(theo, { version: await versionOf("Theo"), picture: PIC(), banner: BANNER(), theme: "aurora" });
  assert.equal(r.status, 200, r.text);
  const prof = r.json.profile;
  assert.match(prof.picture, /^\/api\/profile-photos\/\d+$/);
  assert.match(prof.banner, /^\/api\/profile-photos\/\d+$/);
  assert.equal(prof.theme, null, "a banner photo replaces the theme");
  const pic = await fetchImage(prof.picture), ban = await fetchImage(prof.banner);
  assert.equal(pic.status, 200); assert.equal(pic.headers["content-type"], "image/jpeg");
  assert.equal(ban.headers["content-type"], "image/webp");
  assert.match(pic.headers["cache-control"], /private/); assert.equal(pic.headers["x-content-type-options"], "nosniff");
  for (const img of [pic, ban]) {
    const s = img.buf.toString("latin1");
    assert.ok(!s.includes("GPS") && !s.includes("iPhone") && !s.includes("Exif") && !s.includes("a comment"), "no metadata left");
  }
  assert.equal(pic.buf.subarray(0, 2).toString("hex"), "ffd8"); assert.equal(ban.buf.toString("ascii", 0, 4), "RIFF");
  assert.equal(ban.buf.readUInt32LE(4) + 8, ban.buf.length, "the WebP's size is right after removing EXIF");
  assert.equal(ban.buf[20] & 0x08, 0, "and its EXIF flag is off");
});

test("bad images are refused and the old ones stay", async () => {
  const before = await profileOf("Theo");
  const cases = [
    ["picture", url("image/jpeg", jpeg(500, 512)), /512 × 512/],
    ["picture", url("image/jpeg", jpeg(512, 512, { pad: 320 * 1024 })), /too large/],
    ["banner", url("image/webp", webp(1500, 501)), /1500 × 500/],
    ["banner", url("image/jpeg", jpeg(512, 512)), /1500 × 500/],
    ["picture", "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", /couldn't be read/],
    ["picture", "data:image/svg+xml;base64," + Buffer.from("<svg onload=alert(1)>").toString("base64"), /couldn't be read/],
    ["picture", url("image/jpeg", Buffer.from("<html><script>alert(1)</script></html>")), /isn't a JPEG or WebP/],
    ["picture", url("image/jpeg", jpeg(512, 512).subarray(0, 40)), /damaged|no image/],
    ["picture", "https://example.com/me.jpg", /couldn't be read/],
  ];
  for (const [slot, value, msg] of cases) {
    const r = await save(theo, { version: before.v, [slot]: value, bio: "should not be saved" });
    assert.equal(r.status, 400, `${slot}: ${r.text}`);
    assert.match(r.json.error, msg);
  }
  // a good picture with a bad banner: neither is saved
  assert.equal((await save(theo, { version: before.v, picture: PIC(), banner: url("image/webp", webp(10, 10)) })).status, 400);
  // a good picture with a name that's taken: the transaction is undone, and the new picture isn't kept
  assert.equal((await save(theo, { version: before.v, picture: PIC(), display: "Maya" })).status, 400);
  const after = await profileOf("Theo");
  assert.deepEqual(after, before);
  assert.equal((await fetchImage(before.picture)).status, 200);
  assert.equal((await fetchImage(before.banner)).status, 200);
});

test("replacing or removing an image deletes the old one, only after the new one is in place", async () => {
  const a = await profileOf("Theo");
  const r = await save(theo, { version: a.v, picture: PIC() });
  assert.equal(r.status, 200, r.text);
  assert.notEqual(r.json.profile.picture, a.picture);
  assert.equal(r.json.profile.banner, a.banner, "keep is the default");
  assert.equal((await fetchImage(a.picture)).status, 404, "the replaced picture is gone");
  assert.equal((await fetchImage(r.json.profile.picture)).status, 200);
  const rm = await save(theo, { version: r.json.profile.v, picture: null, banner: "keep" });
  assert.equal(rm.json.profile.picture, null);
  assert.equal((await fetchImage(r.json.profile.picture)).status, 404);
  assert.equal(rm.json.profile.banner, a.banner);
  const back = await save(theo, { version: rm.json.profile.v, picture: PIC() });
  assert.equal(back.status, 200);
});

test("the owner can remove what someone set, with confirmation, and it's in Manage Store › Activity", async () => {
  const t = await profileOf("Theo");
  assert.equal((await theo.call("POST", `/api/admin/profiles/${ids.Jules}/reset`, { confirm: ids.Jules, fields: ["all"] })).status, 403);
  assert.equal((await guest.call("POST", `/api/admin/profiles/${ids.Theo}/reset`, { confirm: ids.Theo, fields: ["all"] })).status, 401);
  assert.equal((await owner.call("POST", `/api/admin/profiles/${ids.Theo}/reset`, { fields: ["picture"] })).status, 400, "needs confirm");
  assert.equal((await owner.call("POST", `/api/admin/profiles/${ids.Theo}/reset`, { confirm: ids.Theo, fields: ["nope"] })).status, 400);
  const r = await owner.call("POST", `/api/admin/profiles/${ids.Theo}/reset`, { confirm: ids.Theo, fields: ["picture", "bio", "pronouns"] });
  assert.equal(r.status, 200, r.text);
  const now = await profileOf("Theo");
  assert.equal(now.picture, null); assert.equal(now.bio, null); assert.equal(now.pronouns, null);
  assert.equal(now.display, t.display, "the rest stays"); assert.equal(now.banner, t.banner);
  assert.equal((await fetchImage(t.picture)).status, 404);
  // Theo's next save from his old copy is noticed
  assert.equal((await save(theo, { version: t.v, bio: "back" })).status, 409);
  const name = await owner.call("POST", `/api/admin/profiles/${ids.Theo}/reset`, { confirm: ids.Theo, fields: ["display"] });
  assert.deepEqual(name.json.changed, ["display"]);
  assert.equal((await profileOf("Theo")).display, null);
  const all = await owner.call("POST", `/api/admin/profiles/${ids.Theo}/reset`, { confirm: ids.Theo, fields: ["all"] });
  assert.equal(all.status, 200);
  assert.equal(await profileOf("Theo"), null, "back to the default look");
  assert.equal((await fetchImage(t.banner)).status, 404);
  const log = (await owner.call("GET", "/api/admin/activity")).json.entries.filter((e) => e.action === "profile.reset");
  assert.equal(log.length, 3);
  assert.equal(log[0].person, "Theo"); assert.equal(log[0].actor, "Maya"); assert.equal(log[0].detail, "everything");
  assert.equal(log[2].detail, "picture, bio, pronouns");
  // nothing to reset: no record
  await owner.call("POST", `/api/admin/profiles/${ids.Rory}/reset`, { confirm: ids.Rory, fields: ["all"] });
  assert.equal((await owner.call("GET", "/api/admin/activity")).json.entries.filter((e) => e.action === "profile.reset").length, 3);
  assert.equal((await owner.call("POST", `/api/admin/profiles/${ids.Maya}/reset`, { confirm: ids.Maya, fields: ["all"] })).status, 400);
});

test("a paused member keeps their profile but can't change it", async () => {
  assert.equal((await save(nina, { version: await versionOf("Nina"), bio: "hi", theme: "ocean" })).status, 200);
  assert.equal((await owner.call("POST", `/api/admin/members/${ids.Nina}/suspend`, {})).status, 200);
  const r = await save(nina, { version: await versionOf("Nina"), bio: "changed while paused" });
  assert.equal(r.status, 403);
  assert.match(r.json.error, /paused/);
  assert.equal((await stateOf(nina)).access.paused, true);
  const kept = await profileOf("Nina");
  assert.equal(kept.bio, "hi"); assert.equal(kept.theme, "ocean");
  await owner.call("POST", `/api/admin/members/${ids.Nina}/reactivate`, {});
  assert.equal((await save(nina, { version: kept.v, bio: "back" })).status, 200);
});

test("profile changes make no Updates, and orders and their history never change", async () => {
  const a = await stateOf();
  await save(jules, { version: await versionOf("Jules"), display: "J", bio: "new bio", picture: PIC() });
  const b = await stateOf();
  assert.deepEqual(b.activity, a.activity);
  assert.deepEqual(b.orders, ordersBefore, "orders, steps and who they're by are untouched");
  assert.deepEqual(b.people, a.people, "account names are untouched");
});

test("with Require sign-in on, pictures and banners are only for signed-in devices", async () => {
  const j = await profileOf("Jules");
  assert.equal((await owner.call("PUT", "/api/admin/access", { private: true, confirm: "require" })).status, 200);
  try {
    assert.equal((await fetchImage(j.picture, browser())).status, 401);
    assert.equal((await fetchImage(j.picture, theo)).status, 200);
    assert.equal((await save(browser(), { version: j.v, bio: "x" })).status, 401);
    assert.equal((await stateOf(theo)).profiles.find((x) => x.person === "Jules").bio, "new bio");
  } finally {
    assert.equal((await owner.call("PUT", "/api/admin/access", { private: false, confirm: "open" })).status, 200);
  }
});

test("saved profiles survive a restart, and no unused image is left behind", async () => {
  const st = await stateOf();
  await stop();
  // Look in the database directly while the server is stopped
  let db;
  if (PG) { const { default: pg } = await import("pg"); db = new pg.Client({ connectionString: PG }); await db.connect(); db.close = () => db.end(); }
  else { const { PGlite } = await import("@electric-sql/pglite"); db = new PGlite(dir); }
  const { rows: photos } = await db.query("select id, slot, bytes from profile_photos order by id");
  const { rows: used } = await db.query("select picture_id, banner_id from profiles");
  const inUse = new Set(used.flatMap((r) => [r.picture_id, r.banner_id]).filter(Boolean));
  assert.deepEqual(photos.map((r) => r.id).sort(), [...inUse].sort(), "every stored image is in use");
  assert.ok(photos.every((r) => r.bytes <= C.IMAGES[r.slot].maxBytes));
  await db.close();
  await start(); // the schema runs again on start (it must be safe to run twice)
  assert.deepEqual((await stateOf()).profiles, st.profiles);
});

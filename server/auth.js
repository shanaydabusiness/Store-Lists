// Private access (Phase 1B): each person's devices stay signed in, with no passwords or email.
//
// How a device signs in, once:
//   - an invitation link the owner made for one person (/join#i=…): single use, 7 days. Opening it does nothing;
//     only tapping Join (a POST from the page) uses it, so link previews in Messages, Discord etc. can't use it up.
//     The secret is after "#", so it never reaches the server's logs or a link preview's server at all.
//   - a 6-digit code shown on one of that person's signed-in devices (for the iPhone Home Screen app, which keeps its
//     own storage apart from Safari, and for a new phone): 10 minutes, single use, few tries.
//   - owner recovery: the OWNER_RECOVERY_KEY variable set in Railway (first-time owner setup, or every device lost).
// Then the device holds a random secret in a cookie the page's scripts can't read (HttpOnly), kept 400 days and
// renewed as it's used. The database only has its SHA-256, so a copy of the database can't be used to sign in.
//
// "Require sign-in" (meta require_signin = on, switched in Manage Store by the owner) decides whether anyone else
// sees the site. Off (the default) the site works as it always has for everyone, signed in or not.
// PRIVATE_ACCESS=off in Railway forces it off whatever the switch says (an emergency way back to the open site).
import crypto from "node:crypto";
import { query, tx } from "./db.js";

export const COOKIE = "sl_device";
export const SESSION_DAYS = 400;  // the longest browsers keep a cookie; renewed as the device is used
export const INVITE_DAYS = 7;
export const CODE_MINUTES = 10;
export const LOG_DAYS = 365;      // Manage Store › Activity
const RENEW_MS = 12 * 3600e3;     // a used device's cookie and last-seen time are refreshed at most twice a day
const CACHE_MS = 30_000;          // a device's sign-in is looked up at most every 30 s (revoking clears this at once)

export const sha = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");
const secret = () => crypto.randomBytes(32).toString("base64url");
export class AuthError extends Error { constructor(status, message, extra) { super(message); this.status = status; Object.assign(this, extra); } }

/* ---------------- Require sign-in ---------------- */
let flag = { at: 0, on: false };
export async function privateOn({ fresh = false } = {}) {
  if (process.env.PRIVATE_ACCESS === "off") return false;
  if (fresh || Date.now() - flag.at > 5000) {
    const { rows } = await query("select value from meta where key = 'require_signin'");
    flag = { at: Date.now(), on: rows[0]?.value === "on" };
  }
  return flag.on;
}
export async function setPrivate(on, actor) {
  await query(`insert into meta (key, value) values ('require_signin', $1) on conflict (key) do update set value = excluded.value`, [on ? "on" : "off"]);
  flag = { at: 0, on };
  await log(actor, on ? "access.require" : "access.open");
  return privateOn({ fresh: true });
}

/* ---------------- devices (sessions) ---------------- */
const cache = new Map(); // sha(cookie) -> { v, at }
export const forget = () => cache.clear();

export function readCookie(req, name = COOKIE) {
  const raw = req.headers.cookie || "";
  for (const part of raw.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}
const cookieOpts = (req) => ({ httpOnly: true, secure: req.secure, sameSite: "lax", path: "/", maxAge: SESSION_DAYS * 864e5 });
export const setCookie = (req, res, value) => res.cookie(COOKIE, value, cookieOpts(req));
export const clearCookie = (req, res) => res.clearCookie(COOKIE, { ...cookieOpts(req), maxAge: undefined });

// { state: "ok", me } | { state: "revoked" | "suspended" | "unknown" }
export async function lookup(raw) {
  if (!raw || raw.length > 100) return { state: "unknown" };
  const h = sha(raw);
  const c = cache.get(h);
  if (c && Date.now() - c.at < CACHE_MS) return c.v;
  const { rows: [d] } = await query(`select d.id, d.person_id, d.label, d.last_seen_at, d.revoked_at, p.name, p.role, p.suspended_at
    from devices d join people p on p.id = d.person_id where d.token_hash = $1`, [h]);
  const v = !d ? { state: "unknown" } : d.revoked_at ? { state: "revoked" } : d.suspended_at ? { state: "suspended" }
    : { state: "ok", seen: +new Date(d.last_seen_at), me: { deviceId: d.id, personId: d.person_id, name: d.name, role: d.role, label: d.label } };
  cache.set(h, { v, at: Date.now() });
  return v;
}

// Every request: who's signed in on this device (req.me), and whether the site is private (req.private).
export async function middleware(req, res, next) {
  req.me = null; req.auth = "none";
  const raw = readCookie(req);
  if (raw) {
    const s = await lookup(raw);
    req.auth = s.state;
    if (s.state === "ok") {
      req.me = s.me;
      if (Date.now() - s.seen > RENEW_MS) {
        s.seen = Date.now();
        await query("update devices set last_seen_at = now() where id = $1", [s.me.deviceId]);
        setCookie(req, res, raw);
      }
    } else if (s.state !== "suspended") clearCookie(req, res); // signed out or unknown: stop sending it
  }
  req.private = await privateOn();
  next();
}

// "iPhone · Safari", "Mac · Chrome", "iPhone · Home Screen app". Only this label is kept, never the browser's full
// description of itself.
export function describe(ua = "", app = false) {
  const os = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android"
    : /Macintosh/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /CrOS/.test(ua) ? "Chromebook" : /Linux/.test(ua) ? "Linux" : "Device";
  const br = app ? "Home Screen app" : /Edg[A-Z]?\//.test(ua) ? "Edge" : /Firefox\/|FxiOS/.test(ua) ? "Firefox"
    : /CriOS|Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Browser";
  return `${os} · ${br}`;
}

// A new signed-in device for personId. Returns the cookie value (shown to nobody: it goes straight into the cookie).
async function addDevice(q, personId, label, via) {
  const raw = secret();
  const { rows: [d] } = await q("insert into devices (person_id, token_hash, label, via) values ($1, $2, $3, $4) returning id",
    [personId, sha(raw), label.slice(0, 60), via]);
  return { raw, id: d.id };
}

// The browser was signed in as someone (or something) else: that sign-in ends here.
async function replacing(q, req) {
  if (req.me) await q("update devices set revoked_at = now() where id = $1 and revoked_at is null", [req.me.deviceId]);
}

// Sign devices out. where: "id = $1" etc. Their notifications stop at once (their subscriptions are removed).
export async function revokeDevices(where, params) {
  const { rows } = await query(`update devices set revoked_at = now() where revoked_at is null and ${where} returning id, person_id`, params);
  if (rows.length) await query("delete from push_subs where device_id = any($1::int[])", [rows.map((r) => r.id)]);
  forget();
  return rows;
}

/* ---------------- rate limits (per server; a restart starts them over) ---------------- */
const hits = new Map();
export function tooMany(key, max, windowMs) {
  const now = Date.now(), list = (hits.get(key) || []).filter((t) => now - t < windowMs);
  hits.set(key, list);
  return list.length >= max;
}
export const hit = (key) => { const l = hits.get(key) || []; l.push(Date.now()); hits.set(key, l); };
export const resetLimits = () => hits.clear();

/* ---------------- invitations ---------------- */
export async function createInvite(personId, byId, origin, now = new Date()) {
  const { rows: [p] } = await query("select id, name, suspended_at from people where id = $1", [personId]);
  if (!p) throw new AuthError(404, "That person isn't on the list.");
  if (p.suspended_at) throw new AuthError(409, `${p.name} is paused. Reactivate them first.`);
  const raw = secret(), expires = new Date(+now + INVITE_DAYS * 864e5);
  const { rows: [inv] } = await query(`insert into invites (person_id, token_hash, created_by, created_at, expires_at)
    values ($1, $2, $3, $4, $5) returning id`, [p.id, sha(raw), byId, now, expires]);
  return { id: inv.id, person: p.name, link: `${origin}/join#i=${raw}`, expiresAt: +expires };
}

const INVITE_GONE = {
  used: "This invitation was already used. Ask the store owner for a new one.",
  expired: "This invitation has expired. Ask the store owner for a new one.",
  revoked: "This invitation was cancelled. Ask the store owner for a new one.",
  paused: "This invitation can't be used right now. Ask the store owner.",
  unknown: "This invitation link isn't right. Check you copied all of it, or ask the store owner for a new one.",
};
async function inviteByToken(q, raw, lock = false) {
  if (typeof raw !== "string" || raw.length < 20 || raw.length > 100) return null;
  const { rows: [i] } = await q(`select i.id, i.person_id, i.expires_at, i.used_at, i.revoked_at, p.name, p.bg, p.fg, p.suspended_at
    from invites i join people p on p.id = i.person_id where i.token_hash = $1${lock ? " for update of i" : ""}`, [sha(raw)]);
  return i || null;
}
const inviteProblem = (i, now) => !i ? "unknown" : i.revoked_at ? "revoked" : i.used_at ? "used"
  : +new Date(i.expires_at) <= +now ? "expired" : i.suspended_at ? "paused" : null;

// Who an invitation is for. Uses nothing up.
export async function peekInvite(raw, req, now = new Date()) {
  const i = await inviteByToken(query, raw);
  const why = inviteProblem(i, now);
  if (why) throw new AuthError(410, INVITE_GONE[why], { reason: why });
  return { name: i.name, bg: i.bg, fg: i.fg, expiresAt: +new Date(i.expires_at), already: req.me?.personId === i.person_id };
}

// Join: the invitation is used (once: two taps at the same moment, on two phones or one, can't both use it).
export async function acceptInvite(raw, req, app, now = new Date()) {
  return tx(async (q) => {
    const i = await inviteByToken(q, raw, true);
    const why = inviteProblem(i, now);
    if (why) throw new AuthError(410, INVITE_GONE[why], { reason: why });
    const { rowCount } = await q("update invites set used_at = $2 where id = $1 and used_at is null", [i.id, now]);
    if (!rowCount) throw new AuthError(410, INVITE_GONE.used, { reason: "used" });
    await replacing(q, req);
    const dev = await addDevice(q, i.person_id, describe(req.get("user-agent"), app), "invite");
    await q("update invites set device_id = $2 where id = $1", [i.id, dev.id]);
    await log({ personId: i.person_id, deviceId: dev.id }, "invite.accept", { person: i.person_id, detail: describe(req.get("user-agent"), app) }, q);
    forget();
    return { raw: dev.raw, name: i.name };
  });
}

/* ---------------- 6-digit codes ---------------- */
// Stored as an HMAC with a key kept in the database, so the code itself isn't (six digits would be quick to undo
// from a plain hash, but not without the key).
let codeKey;
async function codeHash(code) {
  if (!codeKey) {
    await query("insert into meta (key, value) values ('code_key', $1) on conflict (key) do nothing", [secret()]);
    codeKey = (await query("select value from meta where key = 'code_key'")).rows[0].value;
  }
  return crypto.createHmac("sha256", codeKey).update(code).digest("hex");
}
export async function createCode(me, now = new Date()) {
  const { rows: [{ n }] } = await query("select count(*)::int as n from pair_codes where person_id = $1 and used_at is null and expires_at > $2", [me.personId, now]);
  if (n >= 3) throw new AuthError(429, "You already have codes waiting. Use one, or wait 10 minutes.");
  for (let tries = 0; tries < 5; tries++) {
    const code = String(crypto.randomInt(0, 1e6)).padStart(6, "0"), h = await codeHash(code);
    const { rows } = await query("select 1 from pair_codes where code_hash = $1 and used_at is null and expires_at > $2", [h, now]);
    if (rows.length) continue; // that code is already waiting for someone: pick another
    const expires = new Date(+now + CODE_MINUTES * 60e3);
    await query("insert into pair_codes (person_id, device_id, code_hash, created_at, expires_at) values ($1, $2, $3, $4, $5)",
      [me.personId, me.deviceId, h, now, expires]);
    return { code, expiresAt: +expires };
  }
  throw new AuthError(503, "Couldn't make a code. Try again.");
}
const CODE_WRONG = "That code isn't right, or it has expired. Codes last 10 minutes and work once.";
export async function redeemCode(code, req, app, now = new Date()) {
  const ip = req.ip || "?";
  // Wrong codes: 8 per device's address and 30 in all per 10 minutes. Six digits and a handful of codes waiting
  // at any moment make a lucky guess within those limits about 1 in 30,000.
  if (tooMany("code:" + ip, 8, 600e3) || tooMany("code:*", 30, 600e3)) throw new AuthError(429, "Too many tries. Wait 10 minutes and try again.");
  const c = typeof code === "string" ? code.replace(/\D/g, "") : "";
  const fail = () => { hit("code:" + ip); hit("code:*"); return new AuthError(400, CODE_WRONG); };
  if (c.length !== 6) throw fail();
  const h = await codeHash(c);
  const out = await tx(async (q) => {
    const { rows: [r] } = await q(`update pair_codes set used_at = $2 where code_hash = $1 and used_at is null and expires_at > $2
      returning person_id, device_id`, [h, now]);
    if (!r) return null;
    // Only while the device that showed it is still signed in, and its person isn't paused
    const { rows: [ok] } = await q(`select p.name from devices d join people p on p.id = d.person_id
      where d.id = $1 and d.revoked_at is null and p.suspended_at is null`, [r.device_id]);
    if (!ok) return null;
    await replacing(q, req);
    const label = describe(req.get("user-agent"), app);
    const dev = await addDevice(q, r.person_id, label, "code");
    await log({ personId: r.person_id, deviceId: dev.id }, "device.add", { person: r.person_id, detail: label }, q);
    return { raw: dev.raw, name: ok.name };
  });
  if (!out) throw fail();
  forget();
  return out;
}

/* ---------------- owner recovery ---------------- */
// OWNER_RECOVERY_KEY (Railway › Variables, at least 20 characters) signs a device in as the owner, once per key.
export async function recover(key, req, app) {
  if (tooMany("recover", 5, 900e3)) throw new AuthError(429, "Too many tries. Wait 15 minutes and try again.");
  const set = process.env.OWNER_RECOVERY_KEY || "";
  const wrong = () => { hit("recover"); return new AuthError(403, "That recovery key isn't right."); };
  if (set.length < 20) { hit("recover"); throw new AuthError(403, "Owner recovery isn't set up. Add OWNER_RECOVERY_KEY in Railway (see ACCESS.md)."); }
  if (typeof key !== "string" || !crypto.timingSafeEqual(Buffer.from(sha(key.trim()), "hex"), Buffer.from(sha(set.trim()), "hex"))) throw wrong();
  return tx(async (q) => {
    const { rows: used } = await q("select 1 from meta where key = 'recovery_used' and value = $1", [sha(set.trim())]);
    if (used.length) throw new AuthError(403, "That recovery key was already used. Set a new one in Railway to use recovery again.");
    const { rows: [owner] } = await q("select id, name from people where role = 'owner'");
    if (!owner) throw new AuthError(409, "Nobody is set as the owner.");
    await replacing(q, req);
    const label = describe(req.get("user-agent"), app);
    const dev = await addDevice(q, owner.id, label, "recovery");
    await q(`insert into meta (key, value) values ('recovery_used', $1) on conflict (key) do update set value = excluded.value`, [sha(set.trim())]);
    await log({ personId: owner.id, deviceId: dev.id }, "owner.recover", { person: owner.id, detail: label }, q);
    forget();
    return { raw: dev.raw, name: owner.name };
  });
}

// Whether recovery can be used, without saying anything about the key itself: "missing" (not set, or under 20
// characters), "used" (this key already signed a device in) or "ready". Lets the release check confirm the
// variable is there without anyone reading it, and lets the recovery page say so before a try is spent.
export async function recoveryState() {
  const set = (process.env.OWNER_RECOVERY_KEY || "").trim();
  if (set.length < 20) return "missing";
  const { rows } = await query("select 1 from meta where key = 'recovery_used' and value = $1", [sha(set)]);
  return rows.length ? "used" : "ready";
}

/* ---------------- Manage Store › Activity ---------------- */
// actor: req.me (or { personId, deviceId }), or null for someone not signed in. refs: { person (id), order, detail }
export function log(actor, action, refs = {}, q = query) {
  return q(`insert into admin_log (actor_id, device_id, action, person_id, order_id, detail) values ($1, $2, $3, $4, $5, $6)`,
    [actor?.personId ?? null, actor?.deviceId ?? null, action, refs.person ?? null, refs.order ?? null,
      refs.detail == null ? null : String(refs.detail).slice(0, 200)]);
}
export const prune = (now = new Date()) => Promise.all([
  query("delete from admin_log where at < $1", [new Date(+now - LOG_DAYS * 864e5)]),
  query("delete from pair_codes where expires_at < $1", [new Date(+now - 864e5)]),
]);

// Notifications: a device that signed in must still be signed in (and its person not paused) to get anything.
// While sign-in is required, a notification subscription that no signed-in device has claimed gets nothing either.
export async function mayNotify(subId) {
  const { rows: [s] } = await query(`select s.device_id, d.revoked_at, p.suspended_at from push_subs s
    left join devices d on d.id = s.device_id left join people p on p.id = d.person_id where s.id = $1`, [subId]);
  if (!s) return false;
  if (s.device_id == null) return !(await privateOn());
  return !s.revoked_at && !s.suspended_at;
}

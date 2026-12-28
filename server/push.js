// Phone / browser push notifications.
// Each device that turns notifications on stores a subscription here, with the events it wants.
// Changes are held for a minute before sending, so a mistake fixed straight away never buzzes anyone.
import webpush from "web-push";
import { query } from "./db.js";
import { mayNotify } from "./auth.js";
import { current } from "./season-config.js";

// Stuck orders: how many days with no status change, and who gets them for anyone who doesn't (see stale.js)
export const STALE_DAYS = Math.max(1, Math.round(Number(process.env.STALE_DAYS) || 7));
export const STALE_FALLBACK = (process.env.STALE_FALLBACK || "Preston").trim();

// What people can be notified about. `on` = on by default for a new device.
export const EVENTS = {
  new:       { label: "New orders",  on: true },
  shipped:   { label: "Shipped",     on: false },
  delivered: { label: "Delivered",   on: false },
  exchange:  { label: "Exchange",    on: true },
  credited:  { label: "Kept",   on: true },
  failed:    { label: "Failed",      on: true },
  store:     { label: "New stores",  on: true },
  // Sent by stale.js, to the order's person (or Preston if they don't get these), not to everyone
  stale:     { label: "Stuck orders", on: true,
               hint: `Your orders still Ordered, Shipped or Exchange after ${STALE_DAYS} days with no change. If you don't get these, they go to ${STALE_FALLBACK}.` },
};
export const DEFAULT_EVENTS = Object.keys(EVENTS).filter((k) => EVENTS[k].on);

const HOLD_MS = Math.max(0, Number(process.env.PUSH_HOLD_SECONDS ?? 60)) * 1000;

// Only the browsers' own push services are allowed as destinations (Chrome/Android, Apple, Firefox, Edge),
// so a made-up subscription can't make the server send requests anywhere else.
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^android\.googleapis\.com$/, /(^|\.)push\.apple\.com$/,
  /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/];
export function validEndpoint(v) {
  if (typeof v !== "string" || v.length > 1000) return false;
  let u; try { u = new URL(v); } catch { return false; }
  return u.protocol === "https:" && PUSH_HOSTS.some((re) => re.test(u.hostname));
}

/* ---------------- signing keys ---------------- */
// Made once and saved in the database, so there's nothing to configure. VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY override.
let keys;
export async function vapidKeys() {
  if (keys) return keys;
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    return (keys = { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY });
  }
  const fresh = webpush.generateVAPIDKeys();
  await query("insert into meta (key, value) values ('vapid', $1) on conflict (key) do nothing", [JSON.stringify(fresh)]);
  const { rows } = await query("select value from meta where key = 'vapid'");
  return (keys = JSON.parse(rows[0].value));
}

/* ---------------- sending ---------------- */
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const LABEL = { ordered: "Ordered", shipped: "Shipped", delivered: "Delivered", exchange: "Exchange", credited: "Kept", failed: "Failed" };
const EMOJI = { ordered: "🛍️", shipped: "🚚", delivered: "📦", exchange: "🔄", credited: "✅", failed: "❌" };
const stars = (n) => (n ? " · " + "★".repeat(n) + "☆".repeat(5 - n) : "");

function message(ev) {
  if (ev.type === "stores") {
    const names = ev.stores.map((s) => s.name);
    return { event: "store", title: `✨ ${names.length} new stores`, tag: "stores-batch", url: "/?view=stores",
      body: names.length > 4 ? `${names.slice(0, 4).join(", ")} and ${names.length - 4} more` : names.join(", ").replace(/, ([^,]*)$/, " and $1") };
  }
  if (ev.type === "store") {
    const s = ev.store;
    return { event: "store", title: `✨ New store: ${s.name}`, body: `Added to ${s.category}`, tag: `store-${s.id}`,
      url: `/?store=${encodeURIComponent(s.name)}` };
  }
  const o = ev.order;
  const base = { tag: `order-${o.id}`, url: `/?order=${o.id}` };
  if (ev.type === "new") {
    const st = o.status === "ordered" ? "" : ` · ${LABEL[o.status]}`;
    return { ...base, event: "new", title: `🛍️ New order: ${o.store}`, body: `${o.person} · ${money.format(o.amount)}${st}${stars(o.rating)}` };
  }
  return { ...base, event: o.status, title: `${EMOJI[o.status]} ${o.store}: ${LABEL[o.status]}`,
    body: `${o.person}'s order · ${money.format(o.amount)}${stars(o.rating)}` };
}

// A one-time line on one notification: the owner's North Face order being marked Failed. It goes out once ever
// (claimed in meta), before `until`, and to everyone with notifications on, whatever events they picked.
// Safe to delete once it has been sent.
const ONE_TIME = { key: "one-time:north-face-failed", store: "the north face", until: Date.parse("2027-01-05T00:00:00-05:00"),
  line: "shouldn't be over $400" };
export async function oneTimeLine(ev, now = Date.now()) {
  const o = ev.order;
  if (ev.type !== "status" || o.status !== "failed" || now >= ONE_TIME.until || o.store.trim().toLowerCase() !== ONE_TIME.store) return null;
  const { rows: [owner] } = await query("select name from people where role = 'owner'");
  if (o.person !== owner?.name) return null;
  const { rowCount } = await query("insert into meta (key, value) values ($1, $2) on conflict (key) do nothing", [ONE_TIME.key, String(o.id)]);
  return rowCount ? ONE_TIME.line : null;
}

// Send to every device that wants this event, except the person who made the change.
async function deliver(ev) {
  const msg = message(ev), line = await oneTimeLine(ev);
  if (line) msg.body += `\n${line}`;
  const { rows } = await query(
    "select id, endpoint, p256dh, auth, origin from push_subs where ($3 or $1 = any(events)) and (person is null or $2::text is null or person <> $2)",
    [msg.event, ev.actor || null, !!line]);
  await Promise.all(rows.map((s) => sendTo(s, msg)));
}

// Every device that belongs to a person (follow-up reminders go only to them, whatever else those devices chose).
export async function devicesOf(person) {
  const { rows } = await query("select id, endpoint, p256dh, auth, origin from push_subs where person = $1 order by id", [person]);
  return rows;
}

// How many of a person's devices the push services accepted the message for (0 = none: no devices, or all failed).
export async function sendToPerson(person, msg) {
  const sent = await Promise.all((await devicesOf(person)).map((s) => sendTo(s, msg)));
  return sent.filter(Boolean).length;
}

// Network errors that happen before anything reaches the push service: safe to try again.
const NOT_SENT = new Set(["ENOTFOUND", "EAI_AGAIN", "ECONNREFUSED", "ENETUNREACH", "EHOSTUNREACH"]);

// While New Year's is on, notifications carry the gold icon (iPhones always show the home screen's own).
export const dressed = (msg, now = Date.now(), cfg) => (current(now, cfg) === "newyear" ? { ...msg, icon: "/icon-gold-192.png" } : msg);

// One attempt to hand a message to a device's push service (Apple, Google, Mozilla, Microsoft). The outcome:
//   accepted  the push service took it. That is not proof the phone showed it: the service delivers it when the
//             phone is reachable (within TTL, 24 hours), and nothing tells us when or whether it did.
//   gone      404 / 410: the subscription no longer exists (the app was removed or notifications turned off).
//             The device is forgotten.
//   retry     429 or 5xx from the push service, or no connection at all: it didn't take the message.
//             retryAfter (ms) when the service said how long to wait.
//   failed    any other answer (400, 401, 403, 413…): sending the same thing again would fail the same way.
//   unknown   the request may have arrived (a timeout or a connection dropped mid-request). Never retried blindly.
//   blocked   not sent: the device was signed out, its person is paused, or sign-in is required and no signed-in
//             device has claimed this subscription (server/auth.js). Recorded like "failed": never retried.
export async function attempt(s, msg) {
  if (!(await mayNotify(s.id))) return { outcome: "failed", detail: "blocked: not a signed-in device" };
  const { publicKey, privateKey } = await vapidKeys();
  // Apple wants a real contact address or website here; the site's own address is used when we have it.
  const subject = /^https:\/\//.test(s.origin || "") ? s.origin : "mailto:notifications@store-lists.invalid";
  try {
    const res = await webpush.sendNotification(
      { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
      JSON.stringify(dressed(msg)),
      { vapidDetails: { subject, publicKey, privateKey }, TTL: 24 * 3600, urgency: "normal", timeout: 10_000 });
    return { outcome: "accepted", status: res?.statusCode || 201 };
  } catch (err) {
    const status = err.statusCode;
    if (status === 404 || status === 410) {
      await query("delete from push_subs where id = $1", [s.id]);
      return { outcome: "gone", status };
    }
    let host = "?"; try { host = new URL(s.endpoint).hostname; } catch {}
    const detail = `${status || err.code || ""} ${err.body || err.message || ""}`.trim().slice(0, 200);
    console.error(`Push to ${host} failed: ${detail}`);
    if (status === 429 || (status >= 500 && status <= 599)) {
      const after = Number(err.headers?.["retry-after"]);
      return { outcome: "retry", status, detail, retryAfter: Number.isFinite(after) && after > 0 ? after * 1000 : undefined };
    }
    if (status) return { outcome: "failed", status, detail };
    if (NOT_SENT.has(err.code)) return { outcome: "retry", detail };
    return { outcome: "unknown", detail };
  }
}

// true when the push service accepted it (order updates, stuck orders and Wrapped keep their own rules on top).
export async function sendTo(s, msg) {
  return (await attempt(s, msg)).outcome === "accepted";
}

/* ---------------- the one-minute hold ---------------- */
const pending = new Map(); // "order:12" -> { timer, ev }

function hold(key, ev) {
  const p = pending.get(key);
  if (p) clearTimeout(p.timer);
  const timer = setTimeout(() => { pending.delete(key); deliver(ev).catch((e) => console.error("Push failed:", e)); }, HOLD_MS);
  timer.unref?.();
  pending.set(key, { timer, ev });
}
function drop(key) {
  const p = pending.get(key);
  if (p) { clearTimeout(p.timer); pending.delete(key); }
}

// order: { id, store, amount (dollars), status, person, rating }
export function orderCreated(order, actor) {
  hold(`order:${order.id}`, { type: "new", order, actor });
}

export function orderChanged(before, order, actor) {
  const key = `order:${order.id}`, p = pending.get(key);
  if (p?.ev.type === "new") return hold(key, { ...p.ev, order, actor });   // still a new order: send its latest details
  if (p?.ev.type === "status") {
    if (order.status === p.ev.from) return drop(key);                      // changed straight back: nothing happened
    return hold(key, { ...p.ev, order, actor });
  }
  if (before.status !== order.status) hold(key, { type: "status", from: before.status, order, actor });
}

export function orderDeleted(id) { drop(`order:${id}`); }

// store: { id, name, category }
export function storeAdded(store, actor) { hold(`store:${store.id}`, { type: "store", store, actor }); }
// Several stores added at once (not from the app): one notification for all of them
export function storesAdded(stores, actor) {
  if (stores.length === 1) return storeAdded(stores[0], actor);
  if (stores.length) hold(`stores:${stores.map((s) => s.id).join(",")}`, { type: "stores", stores, actor });
}
export function storeChanged(store) {
  const p = pending.get(`store:${store.id}`);
  if (p) hold(`store:${store.id}`, { ...p.ev, store });
}
export function storeDeleted(id) { drop(`store:${id}`); }

// On shutdown (e.g. a redeploy), send whatever is waiting instead of losing it.
export async function flush() {
  const evs = [...pending.values()].map((p) => (clearTimeout(p.timer), p.ev));
  pending.clear();
  await Promise.allSettled(evs.map(deliver));
}

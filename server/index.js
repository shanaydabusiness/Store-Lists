import express from "express";
import compression from "compression";
import fs from "node:fs";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { query, tx, migrate, kind, toBuffer } from "./db.js";
import { logoForName, cleanDomain } from "./logos.js";
import { unfurl } from "./unfurl.js";
import * as push from "./push.js";
import * as followups from "./followups.js";
import * as stale from "./stale.js";
import * as wrapped from "./wrapped.js";
import * as seasons from "./seasons.js";
import * as announce from "./announce.js";
import * as seasonConfig from "./season-config.js";
import * as delivery from "./delivery.js";
import * as trash from "./trash.js";
import { can, mayRestore } from "./access.js";
import * as auth from "./auth.js";
import * as money from "./money.js";
import * as storeNotes from "./store-notes.js";
import * as fits from "./fits.js";
import * as extras from "./extras.js";
import * as packages from "./packages.js";
import * as returns from "./returns.js";
import { routes as accessRoutes } from "./access-routes.js";
import * as profiles from "./profiles.js";
import "../public/tracker.js";

const { plan: planSteps } = globalThis.Tracker;

const here = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.disable("x-powered-by");
// One address for everyone: the short one goes to www (browsers keep sign-ins and notifications separately for each).
app.use((req, res, next) => {
  if (!/^thesquiggas\.store(:\d+)?$/i.test(req.headers.host || "")) return next();
  res.redirect(308, "https://www.thesquiggas.store" + req.originalUrl);
});
// Compress text responses (scripts, styles, the page, JSON): about 80% less to download. Photos and logos are already compressed.
app.use(compression());
app.use(express.json({ limit: "6mb" }));
// Behind Railway's proxy: the visitor's address and https come from its headers.
app.set("trust proxy", true);

/* ---------------- private access (server/auth.js, ACCESS.md) ---------------- */
// Who's signed in on this device (req.me), and whether the site requires it (req.private).
app.use(auth.middleware);
// Changes only from this site's own pages: a browser always says where a cross-site request came from.
app.use("/api", (req, res, next) => {
  const o = req.get("origin");
  if (req.method !== "GET" && req.method !== "HEAD" && o) {
    let host = ""; try { host = new URL(o).host; } catch {}
    if (host !== req.get("host")) return res.status(403).json({ error: "Not allowed from another site." });
  }
  next();
});
// While sign-in is required, someone not signed in gets only the sign-in page and what it needs (icons, the
// install manifest, the notification worker), and nothing from /api but signing in.
const joinPage = () => fs.readFileSync(path.join(here, "..", "public", "join.html"), "utf8");
const sendJoin = (res, status = 200) => res.status(status)
  .set({ "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" }).send(joinPage());
const OPEN_FILES = new Set(["/icon-gold.svg", "/icon-gold-192.png", "/join", "/join.js", "/manifest.webmanifest", "/icon.svg", "/icon-192.png", "/icon-512.png",
  "/icon-maskable-512.png", "/apple-touch-icon.png", "/og.jpg", "/sw.js", "/healthz", "/favicon.ico"]);
const OPEN_API = /^\/api\/auth\/(status|invite|invite\/accept|code\/redeem|recover)$/;
app.use((req, res, next) => {
  if (!req.private || req.me || OPEN_FILES.has(req.path) || OPEN_API.test(req.path)) return next();
  res.set("cache-control", "no-store");
  if (req.path.startsWith("/api/")) return res.status(401).json({ error: "Sign in to continue.", signin: true });
  if (req.method === "GET" && (req.path === "/" || req.path === "/index.html")) return sendJoin(res);
  res.status(401).type("text").send("Sign in to continue.");
});
app.get("/join", (req, res) => sendJoin(res));

/* ---------------- validation helpers ---------------- */
class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const bad = (msg) => { throw new HttpError(400, msg); };
const allow = (req, action) => { if (!can(req, action)) throw new HttpError(403, "You can't do that."); };
const GONE_FOR_GOOD = "That order was removed for good (deleted orders are kept for 30 days).";
const WAS_DELETED = "This order was deleted. Restore it from Recently Deleted to change it.";
const STATUSES = ["ordered", "shipped", "delivered", "exchange", "credited", "failed"];
const RESOLVED = ["delivered", "credited", "failed"]; // finished: these get a "… on" date
const RATED = ["exchange", "credited", "failed"];
const LABEL = { ordered: "Ordered", shipped: "Shipped", delivered: "Delivered", exchange: "Exchange", credited: "Kept", failed: "Returned" }; // "failed" is only the stored name
const todayUtc = () => new Date().toISOString().slice(0, 10);
const shortDate = (d) => new Date(d + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const text = (v, field, max = 120, { optional = false } = {}) => {
  const s = typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "";
  if (!s && !optional) bad(`${field} is required.`);
  if (s.length > max) bad(`${field} is too long.`);
  return s;
};
// A note keeps its line breaks (null: no note)
const noteText = (v) => {
  const s = typeof v === "string" ? v.replace(/\r\n?/g, "\n").trim() : "";
  if (s.length > 500) bad("Note is too long.");
  return s || null;
};
const cents = (v, field, { allowZero = false } = {}) => {
  const n = Math.round(Number(v) * 100);
  if (!Number.isFinite(n) || n < 0 || (!allowZero && n === 0) || n > 100_000_000) bad(`${field} must be a positive amount.`);
  return n;
};
const date = (v, field, { optional = false } = {}) => {
  if ((v == null || v === "") && optional) return null;
  if (typeof v !== "string" || !DATE.test(v) || isNaN(Date.parse(v))) bad(`${field} must be a date.`);
  return v;
};
const id = (v) => { const n = Number(v); if (!Number.isInteger(n) || n <= 0) throw new HttpError(404, "Not found."); return n; };
// Links: accept "gap.com/..." as well as full addresses; store them with https:// in front.
function normalizeLink(v) {
  let s = typeof v === "string" ? v.trim() : "";
  if (!s) return "";
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = "https://" + s.replace(/^\/+/, "");
  let url;
  try { url = new URL(s); } catch { bad("That link doesn't look right."); }
  if (!/^https?:$/.test(url.protocol) || !url.hostname.includes(".")) bad("That link doesn't look right.");
  return url.toString();
}

async function person(v) {
  const name = text(v, "Person", 40);
  const { rows } = await query("select 1 from people where name = $1", [name]);
  if (!rows.length) bad("Pick someone from the list.");
  return name;
}

// on: the date the order reached this status (every status but Ordered asks for one). Older pages send only
// resolved, for Delivered, Kept and Failed.
function orderFields(b) {
  const status = STATUSES.includes(b.status) ? b.status : bad("Pick a status.");
  const orderedOn = date(b.date, "Order date");
  const stepOn = status === "ordered" ? orderedOn
    : date(b.on ?? b.resolved, "Date", { optional: true }) || todayUtc();
  const resolvedOn = RESOLVED.includes(status) ? stepOn : null;
  if (stepOn < orderedOn) bad("That date is before the order date.");
  const rating = RATED.includes(status) && b.rating ? Number(b.rating) : null;
  if (rating !== null && !(Number.isInteger(rating) && rating >= 1 && rating <= 5)) bad("Rating must be 1 to 5 stars.");
  // undefined = not sent (a page from before notes, or the note wasn't touched): what's saved stays
  const note = b.note === undefined ? undefined : noteText(b.note);
  return { store: text(b.store, "Store"), amount: cents(b.amount, "Amount"), orderedOn, status, stepOn, resolvedOn, rating, note };
}

// Who's doing this: the person signed in on this device. Not signed in (only while sign-in isn't required), the name
// picked on the device in the Notifications sheet, as before (so their own changes don't notify them).
const actor = (req) => req.me?.name || (req.private ? null : (req.get("x-person") || "").trim().slice(0, 40) || null);
// The same, for Updates: only names of people on the list count.
async function actorName(req) {
  if (req.me) return req.me.name;
  const n = actor(req);
  if (!n) return null;
  const { rows } = await query("select 1 from people where name = $1", [n]);
  return rows.length ? n : null;
}
const orderInfo = (id, f, by) => ({ id, store: f.store, amount: f.amount / 100, status: f.status, person: by, rating: f.rating });

// Bring an order's steps in line with what was just saved (see public/tracker.js for when a change is a fix
// rather than a new step). Returns the id of the step added, if one was.
async function saveSteps(q, orderId, f) {
  const { rows } = await q("select id, status, on_date, rating, created_at from order_events where order_id = $1 order by id", [orderId]);
  let steps = rows.map((r) => ({ id: r.id, s: r.status, on: r.on_date, r: r.rating, at: new Date(r.created_at).getTime() }));
  if (!steps.length) {
    const { rows: [r] } = await q("insert into order_events (order_id, status, on_date) values ($1, 'ordered', $2) returning id", [orderId, f.orderedOn]);
    steps = [{ id: r.id, s: "ordered", on: f.orderedOn, at: Date.now() }];
  } else if (steps[0].s === "ordered" && steps[0].on !== f.orderedOn) {
    await q("update order_events set on_date = $1 where id = $2", [f.orderedOn, steps[0].id]);
    steps[0].on = f.orderedOn;
  }
  const { keep, add } = planSteps(steps, f.status, Date.now());
  const dropped = steps.slice(keep + 1).map((x) => x.id);
  if (dropped.length) await q("delete from order_events where id = any($1::int[])", [dropped]);
  steps = steps.slice(0, keep + 1);
  let added = null;
  if (add) {
    const { rows: [r] } = await q("insert into order_events (order_id, status, on_date, rating) values ($1, $2, $3, $4) returning id",
      [orderId, f.status, f.stepOn, f.rating]);
    added = r.id;
    steps.push({ id: r.id, s: f.status, on: f.stepOn });
  } else if (f.status !== "ordered") {
    const cur = steps[steps.length - 1];
    await q("update order_events set on_date = $1, rating = $2 where id = $3", [f.stepOn, f.rating, cur.id]);
    cur.on = f.stepOn;
  }
  // The dates have to run in order
  let prev = null;
  for (const [i, x] of steps.entries()) {
    if (!x.on) continue;
    if (prev && x.on < prev.on) {
      bad(i === steps.length - 1
        ? `That date is before it was marked ${LABEL[prev.s]} (${shortDate(prev.on)}).`
        : `The order date is after it was marked ${LABEL[x.s]} (${shortDate(x.on)}).`);
    }
    prev = x;
  }
  return added;
}

const logActivity = (q, kind, who, refs = {}) => q(
  "insert into activity (kind, actor, order_id, event_id, store_id, plan_id, person) values ($1, $2, $3, $4, $5, $6, $7)",
  [kind, who, refs.order ?? null, refs.event ?? null, refs.store ?? null, refs.plan ?? null, refs.person ?? null]);

async function savePhoto(q, dataUrl) {
  const m = /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl || "");
  if (!m) bad("That photo couldn't be read.");
  const data = Buffer.from(m[2], "base64");
  if (data.length > 4_000_000) bad("That photo is too large.");
  const { rows } = await q("insert into photos (mime, data) values ($1, $2) returning id", [m[1], data]);
  return rows[0].id;
}

/* ---------------- read everything ---------------- */
app.get("/api/state", async (req, res) => {
  const [people, categories, stores, allOrders, plans, items, budgets, follow, events, activity, looks, owed, outfits, extra, notes] = await Promise.all([
    query("select id, name, bg, fg from people order by position, name"),
    query("select id, name from categories order by position, id"),
    query("select id, name, category_id, domain, created_at from stores order by lower(name)"),
    // deleted orders too (only to count Recently Deleted and leave out their steps and follow-ups, below)
    query(`select id, store, amount_cents, ordered_on, status, person, resolved_on, rating, deleted_at, created_by_id, note
           from orders order by ordered_on desc, id desc`),
    query("select id, store, person from plans order by created_at, id"),
    query(`select id, plan_id, name, details, price_cents, link, person, photo_id
           from plan_items order by created_at, id`),
    query("select store_key, cents from budgets"),
    query(`select order_id, person, note, due_on, times, daily, reminded, reminded_on from follow_ups order by due_on, id`),
    query("select id, order_id, status, on_date, rating, created_at from order_events order by order_id, id"),
    // the last 30 days of Updates (each device filters out its own and works out what's new to it)
    query(`select a.id, a.kind, a.actor, a.created_at, a.order_id, a.event_id, a.plan_id, a.person,
             s.name as store_name, c.name as category, p.store as plan_store, p.person as plan_person
           from activity a left join stores s on s.id = a.store_id left join categories c on c.id = s.category_id
             left join plans p on p.id = a.plan_id left join orders o on o.id = a.order_id
           where a.created_at > now() - interval '30 days' and o.deleted_at is null
           order by a.created_at desc, a.id desc limit 300`),
    profiles.all(), // Profiles 2.0: only the people who changed theirs (server/profiles.js)
    money.see(req.me), // Where's my money?: only what this person may see (server/money.js)
    fits.cards(), // Fits (server/fits.js)
    extras.see(actor(req)), // Extras: packages, tags and return deadlines, only for someone who has them on (server/extras.js)
    storeNotes.list(req.me, actor(req)), // notes about a store itself (server/store-notes.js)
  ]);
  // A deleted order (Recently Deleted) is left out everywhere: its steps and follow-up aren't sent, and the
  // statistics, worked out on each device from this list, never see it.
  const orders = allOrders.rows.filter((o) => !o.deleted_at), live = new Set(orders.map((o) => o.id));
  const binFrom = Date.now() - trash.KEEP_DAYS * 864e5;
  const deleted = allOrders.rows.filter((o) => o.deleted_at && +new Date(o.deleted_at) > binFrom).length;
  const nameOf = new Map(people.rows.map((p) => [p.id, p.name]));
  const stepsOf = new Map();
  for (const e of events.rows) {
    if (!stepsOf.has(e.order_id)) stepsOf.set(e.order_id, []);
    stepsOf.get(e.order_id).push({ id: e.id, s: e.status, on: e.on_date || undefined, r: e.rating || undefined, at: new Date(e.created_at).getTime() });
  }
  // Every device revalidates this each time (no-cache) and nobody else may store it (private). The body has no clock in
  // it, so when nothing changed Express answers 304 with no body (from its ETag) and the browser reuses its copy.
  // x-seasons: the seasonal settings' fingerprint (season-config.js), so an open page learns of a change in a deploy
  res.set({ "cache-control": "no-cache, private", "x-server-now": String(Date.now()), "x-seasons": seasonConfig.fingerprint() }).json({
    people: people.rows.map((p) => ({ id: p.id, name: p.name, bg: p.bg, fg: p.fg })),
    // this device's sign-in (null: not signed in) and whether the site requires it
    me: req.me ? { id: req.me.personId, name: req.me.name, role: req.me.role, device: req.me.label } : null,
    profiles: looks,
    access: { private: req.private, paused: req.auth === "suspended" },
    categories: categories.rows.map((c) => ({
      id: c.id, name: c.name,
      stores: stores.rows.filter((s) => s.category_id === c.id).map((s) => ({
        id: s.id, name: s.name, domain: s.domain, added: s.created_at ? new Date(s.created_at).toISOString() : null,
      })),
    })),
    orders: orders.map((o) => ({
      id: o.id, store: o.store, amount: o.amount_cents / 100, date: o.ordered_on, status: o.status,
      by: o.person, resolved: o.resolved_on || undefined, rating: o.rating || undefined, note: o.note || undefined, steps: stepsOf.get(o.id) || [],
      addedBy: nameOf.get(o.created_by_id) || undefined, // who added it, when they were signed in
    })),
    plans: plans.rows.map((p) => ({
      id: p.id, store: p.store, person: p.person,
      items: items.rows.filter((i) => i.plan_id === p.id).map((i) => ({
        id: i.id, name: i.name, details: i.details, price: i.price_cents / 100, link: i.link, by: i.person,
        photo: i.photo_id ? `/api/photos/${i.photo_id}` : null, photoId: i.photo_id,
      })),
    })),
    budgets: Object.fromEntries(budgets.rows.map((b) => [b.store_key, b.cents / 100])),
    followUps: follow.rows.filter((f) => live.has(f.order_id)).map((f) => ({
      order: f.order_id, by: f.person, note: f.note, due: f.due_on, times: followups.parseTimes(f.times) || ["09:00"], daily: f.daily,
      reminded: f.reminded, remindedOn: f.reminded_on || undefined,
    })),
    activity: activity.rows.map((a) => ({
      id: a.id, k: a.kind, by: a.actor || undefined, at: new Date(a.created_at).getTime(), order: a.order_id || undefined,
      step: a.event_id || undefined, plan: a.plan_id || undefined, for: a.person || undefined,
      store: a.store_name || undefined, cat: a.category || undefined, planStore: a.plan_store || undefined, planFor: a.plan_person || undefined,
    })),
    deleted,
    money: owed,
    storeNotes: notes,
    fits: outfits,
    extras: extra,
    fitFinder: fits.enabled(), // New Fit shows only when its keys are set
  });
});

/* ---------------- orders ---------------- */
// by: whose order it is (their statistics). me: who's adding it, when signed in (req.me), kept as created_by_id.
async function createOrder(q, f, by, who, me = null) {
  const { rows: [order] } = await q(
    `insert into orders (store, amount_cents, ordered_on, status, person, resolved_on, rating, created_by_id, note)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning id`,
    [f.store, f.amount, f.orderedOn, f.status, by, f.resolvedOn, f.rating, me?.personId ?? null, f.note ?? null]
  );
  await saveSteps(q, order.id, f);
  await logActivity(q, "order", who, { order: order.id });
  await auth.log(me, "order.create", { order: order.id, detail: orderNote(f, by) }, q);
  return order.id;
}
const orderNote = (f, by) => `${by}'s ${f.store} order · $${(f.amount / 100).toFixed(2)}`;

app.post("/api/orders", async (req, res) => {
  const f = orderFields(req.body);
  const by = await person(req.body.by);
  const who = await actorName(req);
  const orderId = await tx((q) => createOrder(q, f, by, who, req.me));
  await returns.orderSaved(orderId, null); // its return deadline, if the store has one (an extra)
  push.orderCreated(orderInfo(orderId, f, by), actor(req));
  res.status(201).json({ id: orderId });
});

app.patch("/api/orders/:id", async (req, res) => {
  const f = orderFields(req.body);
  const by = await person(req.body.by);
  const orderId = id(req.params.id);
  const who = await actorName(req);
  const before = await tx(async (q) => {
    const { rows: [old] } = await q("select status, deleted_at from orders where id = $1 for update", [orderId]);
    if (!old) throw new HttpError(404, GONE_FOR_GOOD);
    // Someone deleted it while this was open: don't quietly bring it back or change it unseen
    if (old.deleted_at) throw new HttpError(409, WAS_DELETED);
    await q(`update orders set store = $1, amount_cents = $2, ordered_on = $3, status = $4, person = $5, resolved_on = $6, rating = $7
             where id = $8`, [f.store, f.amount, f.orderedOn, f.status, by, f.resolvedOn, f.rating, orderId]);
    if (f.note !== undefined) await q("update orders set note = $1 where id = $2", [f.note, orderId]);
    // A new step is an update for everyone else; a fix (an undone step) isn't, and takes its update away with it
    const added = await saveSteps(q, orderId, f);
    if (added) await logActivity(q, "status", who, { order: orderId, event: added });
    await auth.log(req.me, "order.edit", { order: orderId, detail: orderNote(f, by) + (old.status !== f.status ? ` · ${LABEL[f.status]}` : "") }, q);
    return old;
  });
  // Any order can have a follow-up, but moving to Exchange, Kept or Failed clears the one from before the move (it was
  // about getting the order), unless this save came from the Follow up button. Other edits leave it alone.
  if (before.status !== f.status && CLEARS_FOLLOW_UP.includes(f.status) && req.body.keepFollowUp !== true) {
    await query("delete from follow_ups where order_id = $1", [orderId]);
    await query("delete from activity where kind = 'follow' and order_id = $1", [orderId]);
  }
  await returns.orderSaved(orderId, before.status);
  push.orderChanged(before, orderInfo(orderId, f, by), actor(req));
  res.json({ ok: true });
});

// Delete = move to Recently Deleted (see trash.js). Deleting again, or an order that's gone, is fine: nothing changes.
app.delete("/api/orders/:id", async (req, res) => {
  allow(req, "orders.delete");
  const orderId = id(req.params.id);
  const r = await trash.remove(orderId, await actorName(req), new Date(), req.me?.personId ?? null);
  push.orderDeleted(orderId); // a notification still in its one-minute hold isn't sent
  if (r?.deleted) await auth.log(req.me, "order.delete", { order: orderId, detail: await orderLabel(orderId) });
  res.json({ ok: true, deleted: !!r?.deleted, keepDays: trash.KEEP_DAYS });
});

// Undo, or Restore from Recently Deleted: the order comes back with its steps, ratings, follow-up and updates.
// No notification goes out (restoring isn't news, and the order's own notifications already went out or were dropped).
// Who may restore which: access.js (the owner any; a member, the ones they deleted).
app.post("/api/orders/:id/restore", async (req, res) => {
  allow(req, "orders.restore");
  const orderId = id(req.params.id);
  const { rows: [o] } = await query("select deleted_at, deleted_by, deleted_by_id from orders where id = $1", [orderId]);
  if (o?.deleted_at && !mayRestore(req, o.deleted_by_id)) {
    throw new HttpError(403, `Only ${o.deleted_by || "the person who deleted it"} or the store owner can restore this order.`);
  }
  const r = await trash.restore(orderId);
  if (!r) throw new HttpError(404, GONE_FOR_GOOD);
  if (r.restored) await auth.log(req.me, "order.restore", { order: orderId, detail: await orderLabel(orderId) });
  res.json({ ok: true, restored: !!r.restored });
});
const orderLabel = async (orderId) => {
  const { rows: [o] } = await query("select store, amount_cents, person from orders where id = $1", [orderId]);
  return o ? `${o.person}'s ${o.store} order · $${(o.amount_cents / 100).toFixed(2)}` : null;
};

app.get("/api/orders/deleted", async (req, res) => {
  allow(req, "orders.deleted.list");
  const list = (await trash.list()).map(({ deletedById, ...o }) => ({ ...o, canRestore: mayRestore(req, deletedById) }));
  res.set("cache-control", "no-store").json({ keepDays: trash.KEEP_DAYS, orders: list, owner: req.me?.role === "owner" });
});

/* ---------------- follow-ups ---------------- */
const CLEARS_FOLLOW_UP = ["exchange", "credited", "failed"];
// Set or change an order's follow-up. A new date starts the reminders over.
app.put("/api/orders/:id/follow-up", async (req, res) => {
  const orderId = id(req.params.id);
  const due = date(req.body.due, "Reminder date");
  const note = text(req.body.note, "Note", 200, { optional: true });
  const by = await person(req.body.by);
  const tz = followups.validTimeZone(req.body.tz);
  const times = req.body.times === undefined ? ["09:00"] : followups.parseTimes(req.body.times);
  if (!times) bad(`Pick 1 to ${followups.MAX_TIMES} reminder times.`);
  const daily = req.body.daily === true;
  const { rows: [order] } = await query("select deleted_at from orders where id = $1", [orderId]);
  if (!order) throw new HttpError(404, GONE_FOR_GOOD);
  if (order.deleted_at) throw new HttpError(409, WAS_DELETED);
  const { rows: [prev] } = await query("select person from follow_ups where order_id = $1", [orderId]);
  // A new day starts the reminders over. Otherwise what's been sent stands: a time added later today still goes out,
  // and switching to repeat picks up again after the nudge.
  await query(`insert into follow_ups (order_id, person, note, due_on, tz, times, daily) values ($1, $2, $3, $4, $5, $6, $7)
               on conflict (order_id) do update set person = excluded.person, note = excluded.note, tz = excluded.tz,
                 due_on = excluded.due_on, times = excluded.times, daily = excluded.daily,
                 reminded = case when follow_ups.due_on <> excluded.due_on then 0
                                 when follow_ups.reminded = 2 then 1 else follow_ups.reminded end,
                 reminded_on = case when follow_ups.due_on = excluded.due_on then follow_ups.reminded_on else null end,
                 last_slot = case when follow_ups.due_on = excluded.due_on then follow_ups.last_slot else null end`,
    [orderId, by, note, due, tz, times.join(","), daily]);
  // An update for the person it's for (a new reminder, or one handed to someone else)
  if (!prev || prev.person !== by) {
    await query("delete from activity where kind = 'follow' and order_id = $1", [orderId]);
    await logActivity(query, "follow", await actorName(req), { order: orderId, person: by });
  }
  followups.check().catch(() => {}); // a date that's already passed gets its reminder straight away
  res.json({ ok: true });
});

// Done (or removed)
app.delete("/api/orders/:id/follow-up", async (req, res) => {
  await query("delete from follow_ups where order_id = $1", [id(req.params.id)]);
  await query("delete from activity where kind = 'follow' and order_id = $1", [id(req.params.id)]);
  res.json({ ok: true });
});

/* ---------------- stores ---------------- */
async function categoryId(name) {
  const { rows } = await query("select id from categories where name = $1", [text(name, "Category")]);
  if (!rows.length) bad("Pick a category.");
  return rows[0].id;
}

app.post("/api/stores", async (req, res) => {
  const name = text(req.body.name, "Store name", 60);
  const cat = await categoryId(req.body.category);
  const { rows: dup } = await query(
    "select s.name, c.name as category from stores s join categories c on c.id = s.category_id where lower(s.name) = lower($1)", [name]);
  if (dup.length) bad(`${dup[0].name} is already on the list, under ${dup[0].category}.`);
  const { rows } = await query("insert into stores (name, category_id, domain) values ($1, $2, $3) returning id",
    [name, cat, cleanDomain(req.body.domain)]);
  await logActivity(query, "store", await actorName(req), { store: rows[0].id });
  push.storeAdded({ id: rows[0].id, name, category: text(req.body.category, "Category") }, actor(req));
  res.status(201).json({ id: rows[0].id });
});

// Stores asked for outside the app, added once on the next start: each one that isn't on the list yet (ignoring case,
// spacing, punctuation and a leading "The", or one of its other names) is added the way the Add store button does it,
// so it gets the 30-day "new" ring and an Updates line, and one notification covers them all.
// `each: true` sends one notification per store instead, to every device with notifications on, whatever it picked.
// To add more later, add a new batch with a new key.
const STORE_BATCHES = [
  { key: "stores:2026-12-14", stores: [
    { name: "Oasis Lighting", category: "Home & Office" },
    { name: "Quince", category: "Clothing", domain: "quince.com" },
    { name: "Manscaped", category: "Beauty & Wellness", domain: "manscaped.com" },
    { name: "The Framery", category: "Home & Office", aka: ["Framery"] },
    { name: "Hatch Sleep", category: "Home & Office", domain: "hatch.co", aka: ["Hatch"] },
    { name: "TYR", category: "Outdoor & Activewear", domain: "tyr.com" },
  ] },
  { key: "stores:2026-12-28", stores: [
    { name: "Barnes & Noble", category: "Home & Office", domain: "barnesandnoble.com", aka: ["Barnes and Noble", "B&N"] },
  ] },
  { key: "stores:2027-01-01", each: true, stores: [
    { name: "Timberland", category: "Shoes & Accessories", domain: "timberland.com" },
    { name: "Boot Barn", category: "Shoes & Accessories", domain: "bootbarn.com" },
    { name: "Zara", category: "Clothing", domain: "zara.com" },
    { name: "Rhode", category: "Beauty & Wellness", domain: "rhodeskin.com", aka: ["Rhode Skin"] },
    { name: "eBay", category: "Marketplaces", domain: "ebay.com" },
    { name: "Bambu Lab", category: "Electronics & Tech", domain: "bambulab.com" },
    { name: "Victoria's Secret", category: "Clothing", domain: "victoriassecret.com", aka: ["Victoria Secret"] },
    { name: "Govee", category: "Electronics & Tech", domain: "govee.com" },
    { name: "B&H Photo", category: "Electronics & Tech", domain: "bhphotovideo.com", aka: ["B&H", "B&H Photo Video", "B and H Photo"] },
    { name: "Shoe Carnival", category: "Shoes & Accessories", domain: "shoecarnival.com" },
    { name: "Mous", category: "Electronics & Tech", domain: "mous.co" },
    { name: "Ridge", category: "Shoes & Accessories", domain: "ridge.com", aka: ["Ridge Wallet"] },
    { name: "Salt & Stone", category: "Beauty & Wellness", domain: "saltandstone.com", aka: ["Salt and Stone"] },
    { name: "Sephora", category: "Beauty & Wellness", domain: "sephora.com" },
    { name: "LSKD", category: "Outdoor & Activewear", domain: "lskd.co" },
    { name: "Massimo Dutti", category: "Clothing", domain: "massimodutti.com" },
    { name: "Anker", category: "Electronics & Tech", domain: "anker.com" },
    { name: "Next", category: "Clothing", domain: "next.us" },
    { name: "Levi's", category: "Clothing", domain: "levi.com" },
    { name: "Hugo Boss", category: "Clothing", domain: "hugoboss.com", aka: ["Boss"] },
    { name: "PlayStation", category: "Electronics & Tech", domain: "playstation.com", aka: ["PlayStation Direct"] },
    { name: "Solgaard", category: "Shoes & Accessories", domain: "solgaard.co" },
    { name: "Benchmade", category: "Outdoor & Activewear", domain: "benchmade.com" },
    { name: "Comfrt", category: "Clothing", domain: "comfrt.com", aka: ["Comfort"] },
    { name: "Lola Blankets", category: "Home & Office", domain: "lolablankets.com", aka: ["Lola Blanket"] },
    { name: "Makeup by Mario", category: "Beauty & Wellness", domain: "makeupbymario.com", aka: ["Makeup Mario"] },
  ] },
];
const storeKey = (s) => s.toLowerCase().replace(/^the\s+/, "").replace(/[^a-z0-9]/g, "");
async function addRequestedStores() {
  for (const batch of STORE_BATCHES) {
    const { rows: done } = await query("select 1 from meta where key = $1", [batch.key]);
    if (done.length) continue;
    const added = await tx(async (q) => {
      const { rows: have } = await q("select name from stores");
      const taken = new Set(have.map((r) => storeKey(r.name)));
      const out = [];
      for (const s of batch.stores) {
        if ([s.name, ...(s.aka || [])].some((n) => taken.has(storeKey(n)))) continue;
        const { rows: [cat] } = await q("select id from categories where name = $1", [s.category]);
        if (!cat) { console.error(`Skipped ${s.name}: no category called ${s.category}`); continue; }
        const { rows: [row] } = await q("insert into stores (name, category_id, domain) values ($1, $2, $3) returning id",
          [s.name, cat.id, s.domain || null]);
        await logActivity(q, "store", null, { store: row.id });
        taken.add(storeKey(s.name));
        out.push({ id: row.id, name: s.name, category: s.category });
      }
      await q("insert into meta (key, value) values ($1, $2)", [batch.key, JSON.stringify(out.map((s) => s.name))]);
      return out;
    });
    if (added.length) console.log(`Added stores: ${added.map((s) => s.name).join(", ")}`);
    push.storesAdded(added, null, { each: batch.each });
  }
}

app.patch("/api/stores/:id", async (req, res) => {
  const storeId = id(req.params.id);
  const name = text(req.body.name, "Store name", 60);
  const cat = await categoryId(req.body.category);
  await tx(async (q) => {
    const { rows: [old] } = await q("select name, domain from stores where id = $1", [storeId]);
    if (!old) throw new HttpError(404, "That store no longer exists.");
    const { rows: clash } = await q("select name from stores where lower(name) = lower($1) and id <> $2", [name, storeId]);
    if (clash.length) bad(`${clash[0].name} is already on the list.`);
    const domain = "domain" in req.body ? cleanDomain(req.body.domain) : old.domain;
    await q("update stores set name = $1, category_id = $2, domain = $3 where id = $4", [name, cat, domain, storeId]);
    if (name !== old.name) {
      // keep existing orders and lists linked to the renamed store
      await q("update orders set store = $1 where lower(store) = lower($2)", [name, old.name]);
      await q(`update plans p set store = $1 where lower(store) = lower($2)
               and not exists (select 1 from plans x where x.person = p.person and x.id <> p.id and lower(x.store) = lower($1))`, [name, old.name]);
      if (name.toLowerCase() !== old.name.toLowerCase()) {
        // the budget follows the store, unless the new name already has one
        await q(`update budgets set store_key = $1 where store_key = $2
                 and not exists (select 1 from budgets where store_key = $1)`, [name.toLowerCase(), old.name.toLowerCase()]);
        await q("update store_notes set store_key = $1 where store_key = $2", [name.toLowerCase(), old.name.toLowerCase()]);
      }
    }
  });
  push.storeChanged({ id: storeId, name, category: text(req.body.category, "Category") });
  res.json({ ok: true });
});

app.delete("/api/stores/:id", async (req, res) => {
  const storeId = id(req.params.id);
  await query("delete from stores where id = $1", [storeId]); // past orders keep the store name
  push.storeDeleted(storeId);
  res.json({ ok: true });
});

/* ---------------- Up Next: lists and items ---------------- */
// Set a store's budget (an empty or zero amount removes it)
app.put("/api/budgets", async (req, res) => {
  const store = text(req.body.store, "Store", 60);
  const amount = req.body.amount === "" || req.body.amount == null || Number(req.body.amount) === 0
    ? 0 : cents(req.body.amount, "Budget");
  if (amount) {
    await query(`insert into budgets (store_key, cents) values ($1, $2)
                 on conflict (store_key) do update set cents = excluded.cents`, [store.toLowerCase(), amount]);
  } else {
    await query("delete from budgets where store_key = $1", [store.toLowerCase()]);
  }
  res.json({ ok: true, budget: amount / 100 });
});

// Add one or more stores to a person's Up Next list: { person, stores: ["Bombas", "Gap"] }.
// Names on the store list take its spelling; ones already on that person's list are skipped.
app.post("/api/plans", async (req, res) => {
  const who = await person(req.body.person);
  const raw = Array.isArray(req.body.stores) ? req.body.stores : [req.body.store];
  if (!raw.length || raw.length > 25) bad("Add between 1 and 25 stores at a time.");
  const names = [];
  for (const r of raw) {
    let store = text(r, "Store", 60).replace(/\s+/g, " ");
    const { rows: known } = await query("select name from stores where lower(name) = lower($1)", [store]);
    store = known[0]?.name || store;
    if (!names.some((n) => n.toLowerCase() === store.toLowerCase())) names.push(store);
  }
  const added = [], skipped = [];
  const by = await actorName(req);
  await tx(async (q) => {
    for (const store of names) {
      const { rows } = await q(`insert into plans (store, person) values ($1, $2)
                                on conflict (person, lower(store)) do nothing returning id`, [store, who]);
      if (rows.length) { added.push({ id: rows[0].id, store }); await logActivity(q, "next", by, { plan: rows[0].id }); }
      else skipped.push(store);
    }
  });
  res.status(201).json({ added, skipped });
});

app.delete("/api/plans/:id", async (req, res) => {
  await tx(async (q) => {
    const { rows } = await q("delete from plan_items where plan_id = $1 returning photo_id", [id(req.params.id)]);
    for (const r of rows) if (r.photo_id) await q("delete from photos where id = $1", [r.photo_id]);
    await q("delete from plans where id = $1", [id(req.params.id)]);
  });
  res.json({ ok: true });
});

// "Mark as ordered": turn a list into an order in one step
app.post("/api/plans/:id/complete", async (req, res) => {
  const f = orderFields(req.body);
  const by = await person(req.body.by);
  const planId = id(req.params.id);
  const who = await actorName(req);
  const orderId = await tx(async (q) => {
    const order = { id: await createOrder(q, f, by, who, req.me) };
    const { rows } = await q("delete from plan_items where plan_id = $1 returning photo_id", [planId]);
    for (const r of rows) if (r.photo_id) await q("delete from photos where id = $1", [r.photo_id]);
    await q("delete from plans where id = $1", [planId]);
    return order.id;
  });
  await returns.orderSaved(orderId, null);
  push.orderCreated(orderInfo(orderId, f, by), actor(req));
  res.status(201).json({ id: orderId });
});

async function itemFields(b) {
  return {
    name: text(b.name, "Item", 120),
    details: text(b.details, "Details", 120, { optional: true }),
    price: b.price === "" || b.price == null ? 0 : cents(b.price, "Price", { allowZero: true }),
    link: (() => {
      const l = normalizeLink(b.link);
      if (l.length > 2000) bad("Link is too long.");
      return l;
    })(),
  };
}

app.post("/api/plans/:id/items", async (req, res) => {
  const planId = id(req.params.id);
  const f = await itemFields(req.body);
  const itemId = await tx(async (q) => {
    const { rows: [plan] } = await q("select person from plans where id = $1", [planId]);
    if (!plan) throw new HttpError(404, "That list no longer exists.");
    const photoId = req.body.photoData ? await savePhoto(q, req.body.photoData) : (req.body.photoId ? id(req.body.photoId) : null);
    const { rows } = await q(
      `insert into plan_items (plan_id, name, details, price_cents, link, person, photo_id)
       values ($1, $2, $3, $4, $5, $6, $7) returning id`,
      [planId, f.name, f.details, f.price, f.link, plan.person, photoId]
    );
    return rows[0].id;
  });
  res.status(201).json({ id: itemId });
});

app.patch("/api/items/:id", async (req, res) => {
  const itemId = id(req.params.id);
  const f = await itemFields(req.body);
  await tx(async (q) => {
    const { rows: [old] } = await q("select photo_id from plan_items where id = $1", [itemId]);
    if (!old) throw new HttpError(404, "That item no longer exists.");
    let photoId = old.photo_id;
    if (req.body.photoData) photoId = await savePhoto(q, req.body.photoData);
    else if (req.body.photoId !== undefined) photoId = req.body.photoId ? id(req.body.photoId) : null;
    await q(`update plan_items set name = $1, details = $2, price_cents = $3, link = $4, photo_id = $5 where id = $6`,
      [f.name, f.details, f.price, f.link, photoId, itemId]);
    if (old.photo_id && old.photo_id !== photoId) await q("delete from photos where id = $1", [old.photo_id]);
  });
  res.json({ ok: true });
});

app.delete("/api/items/:id", async (req, res) => {
  await tx(async (q) => {
    const { rows } = await q("delete from plan_items where id = $1 returning photo_id", [id(req.params.id)]);
    if (rows[0]?.photo_id) await q("delete from photos where id = $1", [rows[0].photo_id]);
  });
  res.json({ ok: true });
});

/* ---------------- photos, logos, link autofill ---------------- */
app.get("/api/photos/:id", async (req, res) => {
  const { rows } = await query("select mime, data from photos where id = $1", [id(req.params.id)]);
  if (!rows.length) throw new HttpError(404, "Not found.");
  res.set({ "content-type": rows[0].mime, "cache-control": "public, max-age=31536000, immutable" }).send(toBuffer(rows[0].data));
});

app.get("/api/logo", async (req, res) => {
  const name = text(req.query.name, "Store", 80);
  const logo = await logoForName(name);
  if (!logo) return res.status(404).set("cache-control", "public, max-age=86400").end();
  res.set({ "content-type": logo.mime, "cache-control": "public, max-age=604800" }).send(logo.data);
});

app.post("/api/unfurl", async (req, res) => {
  const url = normalizeLink(text(req.body.url, "Link", 2000));
  let info;
  try { info = await unfurl(url); } catch (err) { throw new HttpError(422, err.message || "Couldn't read that link."); }
  let photoId = null;
  if (info.image) {
    const { rows } = await query("insert into photos (mime, data) values ($1, $2) returning id", [info.image.mime, info.image.data]);
    photoId = rows[0].id;
  }
  // match the link's website to a store on the list (www.gap.com -> Gap)
  const host = new URL(info.finalUrl).hostname.replace(/^www\./, "");
  const { rows: stores } = await query("select name, domain from stores where domain is not null");
  const store = stores.find((s) => host === s.domain || host.endsWith("." + s.domain))?.name || null;
  res.json({ name: info.name, price: info.price, photoId, photo: photoId ? `/api/photos/${photoId}` : null, store });
});

/* ---------------- push notifications ---------------- */
function subscription(b) {
  const s = b?.subscription || {};
  if (!push.validEndpoint(s.endpoint)) bad("This browser's notification address isn't supported.");
  const key = (v, max) => (typeof v === "string" && /^[A-Za-z0-9_=-]{8,}$/.test(v) && v.length <= max ? v : bad("Notification keys are missing."));
  return { endpoint: s.endpoint, p256dh: key(s.keys?.p256dh, 200), auth: key(s.keys?.auth, 60) };
}
async function pushPrefs(b) {
  const events = Array.isArray(b.events) ? [...new Set(b.events.filter((e) => e in push.EVENTS))] : push.DEFAULT_EVENTS;
  const who = b.person ? await person(b.person) : null;
  const tz = b.tz ? followups.validTimeZone(b.tz) : null;
  return { events, person: who, tz };
}
const endpointOf = (b) => (push.validEndpoint(b?.endpoint) ? b.endpoint : bad("Unknown device."));

app.get("/api/push/key", async (req, res) => {
  res.json({ key: (await push.vapidKeys()).publicKey, events: push.EVENTS, defaults: push.DEFAULT_EVENTS });
});

// Turn on, or save changed choices. oldEndpoint: the browser replaced this device's subscription; keep its choices.
app.put("/api/push/subscription", async (req, res) => {
  const s = subscription(req.body);
  const p = await pushPrefs(req.body);
  const origin = `${req.protocol}://${req.get("host")}`;
  // Signed in: the subscription is this device's (one per device: one the browser replaced is removed), and its
  // person is whoever is signed in, whatever was picked.
  const dev = req.me?.deviceId ?? null;
  if (req.me) p.person = req.me.name;
  await tx(async (q) => {
    if (req.body.oldEndpoint && req.body.oldEndpoint !== s.endpoint) await q("delete from push_subs where endpoint = $1", [req.body.oldEndpoint]);
    if (dev) await q("delete from push_subs where device_id = $1 and endpoint <> $2", [dev, s.endpoint]);
    await q(`insert into push_subs (endpoint, p256dh, auth, person, events, origin, tz, device_id) values ($1, $2, $3, $4, $5, $6, $7, $8)
             on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth,
               person = excluded.person, events = excluded.events, origin = excluded.origin,
               tz = coalesce(excluded.tz, push_subs.tz), device_id = coalesce(excluded.device_id, push_subs.device_id)`,
      [s.endpoint, s.p256dh, s.auth, p.person, p.events, origin, p.tz, dev]);
  });
  res.json({ ok: true, person: p.person, events: p.events });
});

app.post("/api/push/subscription/find", async (req, res) => {
  const { rows } = await query("select person, events, tz, device_id from push_subs where endpoint = $1", [endpointOf(req.body)]);
  // linked: it belongs to the device signed in here (false: turned on before signing in; the app links it)
  res.json(rows[0] ? { on: true, person: rows[0].person, events: rows[0].events, tz: rows[0].tz,
    linked: !!req.me && rows[0].device_id === req.me.deviceId } : { on: false });
});

app.delete("/api/push/subscription", async (req, res) => {
  await query("delete from push_subs where endpoint = $1", [endpointOf(req.body)]);
  res.json({ ok: true });
});

// The "turn on notifications?" card was answered on this device. Kept in a cookie the server sets, because
// Safari wipes storage the page writes itself after 7 days without a visit, which would bring the card back.
app.post("/api/push/card", (req, res) => {
  res.cookie("push_card", "done", { maxAge: 365 * 864e5, path: "/", sameSite: "lax", secure: req.secure });
  res.json({ ok: true });
});

app.post("/api/push/test", async (req, res) => {
  const { rows } = await query("select id, endpoint, p256dh, auth, origin from push_subs where endpoint = $1", [endpointOf(req.body)]);
  if (!rows.length) throw new HttpError(404, "Notifications aren't on for this device. Turn them on again.");
  const ok = await push.sendTo(rows[0], { event: "test", title: "🔔 Notifications are on", body: "You'll get updates from Store Lists here.", tag: "test", url: "/" });
  if (!ok) throw new HttpError(502, "The notification couldn't be sent. Turn notifications off and on again.");
  res.json({ ok: true });
});

// Store Wrapped's developer preview: /?wrapped-dev asks here whether the typed key is right (see server/wrapped.js).
app.post("/api/wrapped/dev", (req, res) => {
  if (wrapped.tooManyTries(req.ip)) throw new HttpError(429, "Too many tries. Wait a few minutes.");
  if (!wrapped.previewAllowed(req.body?.key)) { wrapped.wrongKey(req.ip); throw new HttpError(403, "That preview key isn't right."); }
  res.set("cache-control", "no-store").json(wrapped.previewConfig(wrappedAssets));
});

app.get("/healthz", async (req, res) => {
  await query("select 1");
  res.json({ ok: true, database: kind.startsWith("postgres") ? "postgres (saved permanently)" : "embedded (local only)" });
});

accessRoutes(app, { HttpError, bad, id, text });
profiles.routes(app, { HttpError, bad, id });
storeNotes.routes(app, { HttpError, bad, id, text, noteText, actorName });
money.routes(app, { HttpError, bad, allow, id, text, cents, date });
extras.routes(app, { HttpError, bad, allow, id, text, date, actorName });
fits.routes(app, { HttpError, bad, id, text, normalizeLink, savePhoto, person, actorName, logActivity });

/* ---------------- web app ---------------- */
// The page is served with the site's own address filled in, because link previews need full image URLs.
// The script and styles are linked with a version tag (?v=…) that changes whenever they do, so phones
// never pair a new page with an old cached script after a deploy.
// f is a path inside public/, e.g. "app.js" or "xmas/kit.js".
const publicDir = path.join(here, "..", "public");
const versions = new Map(); // worked out once per file (the files only change with a deploy, which restarts the server)
const version = (f) => versions.get(f) || versions.set(f, crypto.createHash("sha1").update(fs.readFileSync(path.join(publicDir, f))).digest("hex").slice(0, 10)).get(f);
// The seasonal theme's files, listed in the page with their versions so the small loader (season.js) can fetch them
// only when the theme is on. Nothing in public/xmas/ is requested otherwise.
const xmasDir = path.join(publicDir, "xmas");
const xmasAssets = fs.existsSync(xmasDir)
  ? Object.fromEntries(fs.readdirSync(xmasDir).filter((f) => /^[\w-]+\.(js|css)$/.test(f)).sort().map((f) => [f, version("xmas/" + f)]))
  : {};
// Store Wrapped's files: listed in the page (at <!--WRAPPED-->) only while Wrapped is on (wrapped-config.js), so nothing in
// public/wrapped/ loads otherwise. Decided per request, so it switches off at the exact moment it expires.
const wrappedAssets = wrapped.assetList(path.join(publicDir, "wrapped"), version);
// New Year's files (public/newyear/), listed the same way: season.js fetches them only while that theme is on.
// The page also gets every seasonal window (season-config.js) and the server's time, decided per request.
const newyearDir = path.join(publicDir, "newyear");
const seasonAssets = {
  newyear: fs.existsSync(newyearDir)
    ? Object.fromEntries(fs.readdirSync(newyearDir).filter((f) => /^[\w-]+\.(js|css)$/.test(f)).sort().map((f) => [f, version("newyear/" + f)]))
    : {},
};
const indexHtml = fs.readFileSync(path.join(publicDir, "index.html"), "utf8")
  .replace('href="/squad.css"', `href="/squad.css?v=${version("squad.css")}"`)
  .replace('href="/extras.css"', `href="/extras.css?v=${version("extras.css")}"`)
  .replace('href="/fits.css"', `href="/fits.css?v=${version("fits.css")}"`)
  .replace('href="/profiles.css"', `href="/profiles.css?v=${version("profiles.css")}"`)
  .replace(/src="\/([\w-]+\.js)"/g, (m, f) => `src="/${f}?v=${version(f)}"`)
  .replace('href="/styles.css"', `href="/styles.css?v=${version("styles.css")}"`)
  .replace("__MANAGE_V__", version("manage.js"))
  .replace("<!--XMAS_ASSETS-->", `<script type="application/json" id="xmasAssets">${JSON.stringify(xmasAssets)}</script>`);
app.get(["/", "/index.html"], (req, res) => {
  const now = Date.now();
  const origin = `${req.protocol}://${req.get("host")}`.replace(/[<>"']/g, "");
  res.set({ "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" })
    .send(indexHtml.replaceAll("__ORIGIN__", origin).replace("<!--WRAPPED-->", wrapped.pageTag(now, wrappedAssets))
      .replace("<!--SEASONS-->", seasonConfig.pageTag(now, seasonAssets)));
});
// The service worker must always be checked for updates, or phones keep running an old copy.
app.get("/sw.js", (req, res) => res.set("cache-control", "no-cache").sendFile(path.join(here, "..", "public", "sw.js")));
// Versioned links (?v=…) never change, so phones keep them a year without asking; anything else is checked after 5 minutes.
// Only the current version is kept that long: an old or made-up ?v= gets the 5 minutes, so it can't pin stale content.
app.use(express.static(publicDir, {
  maxAge: "5m",
  setHeaders: (res, file) => {
    const v = res.req.query.v, f = path.relative(publicDir, file).split(path.sep).join("/");
    let ok = false; try { ok = typeof v === "string" && /^([\w-]+\/)?[\w-]+\.(js|css)$/.test(f) && v === version(f); } catch (e) {}
    if (ok) res.set("cache-control", "public, max-age=31536000, immutable");
  },
}));
app.use("/api", (req, res) => res.status(404).json({ error: "Not found." }));

app.use((err, req, res, next) => {
  const status = err.status || (err.type === "entity.too.large" ? 413 : 500);
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? "Something went wrong on the server. Try again." : err.message });
});

const seeded = await migrate();
await addRequestedStores();
await fits.addStarters();
await fits.start();
// Photos read from links but never saved to an item are removed after a day.
await query(`delete from photos where created_at < now() - interval '1 day'
             and id not in (select photo_id from plan_items where photo_id is not null)
             and id not in (select photo_id from fits)`);
await push.vapidKeys();
// Updates are kept for 30 days (a little longer, so nothing vanishes early)
// Once a day: old Updates, deleted orders past their 30 days, and old notification records
const daily = async () => {
  await query("delete from activity where created_at < now() - interval '45 days'").catch(() => {});
  const gone = await trash.purge().catch((e) => (console.error("Removing old deleted orders failed:", e), 0));
  if (gone) console.log(`Removed ${gone} order${gone === 1 ? "" : "s"} deleted more than ${trash.KEEP_DAYS} days ago.`);
  await delivery.prune();
  await auth.prune().catch(() => {});
  await fits.prune().catch(() => {});
};
daily(); setInterval(daily, 864e5).unref();
followups.start();
stale.start();
packages.start();
returns.start();
wrapped.start();
seasons.start();
announce.start(); // one-time announcements: nothing is enabled until announce-config.js says so
delivery.start();
// A redeploy stops this server: finish the notification being sent and send any still in their one-minute hold.
// (Railway waits RAILWAY_DEPLOYMENT_DRAINING_SECONDS between SIGTERM and SIGKILL; 0 unless set. delivery.js copes
// with being killed mid-send either way.)
for (const sig of ["SIGTERM", "SIGINT"]) {
  process.once(sig, async () => {
    await Promise.race([Promise.allSettled([push.flush(), delivery.drain(5000)]), new Promise((r) => setTimeout(r, 5000))]).catch(() => {});
    process.exit(0);
  });
}
const port = Number(process.env.PORT) || 3000;
app.listen(port, () => {
  console.log(`Store Lists running on http://localhost:${port}  (database: ${kind}${seeded ? ", loaded starting data" : ""})`);
});

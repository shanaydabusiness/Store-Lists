// Packages: shipments and returns followed by tracking number (an extra: server/extras.js, EXTRAS.md).
// - Live tracking comes from server/tracking.js when its key is set. Without it (or when the month's packages run out)
//   a package still works: it can be marked delivered by hand, and its reminder goes out as usual.
// - Checked every minute: packages due a look (next_at), then alerts and reminders. Everything is in the database, so
//   a restart loses nothing.
// - Alerts and reminders go only to the person who added the package, each once (package_alerts, delivery.js), and only
//   while they have Packages on. A deleted order's packages pause with it.
// - One on an order is seen by everyone with Packages on; one on its own, only by who added it.
import "../public/carriers.js";
import { query } from "./db.js";
import * as push from "./push.js";
import * as delivery from "./delivery.js";
import * as tracking from "./tracking.js";
import { localNow, validTimeZone } from "./followups.js";

const { Carriers } = globalThis;
export const REMIND = [3, 7, 14, 21, 30];
export const STUCK_DAYS = 5;              // no scans for this long
const A_DAY = 50;                         // new packages per person, a day
const MIN = 60_000, HOUR = 60 * MIN;
const EVERY = { pending: 3 * HOUR, label: 3 * HOUR, moving: 2 * HOUR, out: 30 * MIN, attempt: HOUR, pickup: 3 * HOUR, problem: 6 * HOUR };
// Just added and nothing came back yet: the tracking service is often still fetching it from the carrier, so ask again soon
const soon = (age) => (age < 10 * MIN ? 2 * MIN : age < HOUR ? 10 * MIN : age < 24 * HOUR ? 30 * MIN : EVERY.pending);
const RETRY_WINDOW_MS = HOUR;

const addDays = (s, n) => { const d = new Date(s + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const daysApart = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const arr = (v) => (typeof v === "string" ? JSON.parse(v) : v) || [];
const shortDay = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/* ---------------- for /api/state ---------------- */
// When it first reached each step, from its scans
function steps(p, events) {
  const first = (...s) => events.filter((e) => s.includes(e.s)).at(-1)?.at.slice(0, 10);
  return { label: first("label") || undefined, moving: first("moving") || undefined, out: first("out", "attempt", "pickup") || undefined };
}
export async function list(person) {
  const { rows } = await query(`select p.* from packages p left join orders o on o.id = p.order_id
    where o.deleted_at is null and (p.order_id is not null or p.person = $1) order by p.id desc limit 300`, [person]);
  return {
    live: tracking.enabled(),
    pkgs: rows.map((p) => {
      const ev = arr(p.events);
      return { id: p.id, by: p.person, order: p.order_id || undefined, n: p.number, carrier: p.carrier, dir: p.direction, note: p.note,
        alerts: { out: p.alert_out, delivered: p.alert_done, late: p.alert_late }, remind: p.remind_days || undefined,
        state: p.state, eta: p.eta_on || undefined, etaBy: p.eta_by || undefined, steps: steps(p, ev),
        events: ev.slice(0, 8).map(({ at, t, p: place }) => ({ at, t, p: place })),
        delivered: p.delivered_on || undefined, deliveredAt: p.delivered_at || undefined, manual: p.manual || undefined,
        problem: p.problem || undefined, checking: (tracking.enabled() && !p.checked_at && !p.problem && !p.manual) || undefined, added: +new Date(p.created_at) };
    }),
  };
}

/* ---------------- looking them up ---------------- */
async function lookUp(id, now, look) {
  // Take it first (for longer than a look can take), so two checks never look the same one up at once
  const { rows: [p] } = await query(`update packages set next_at = $2 where id = $1 and next_at <= $3 returning *`,
    [id, new Date(+now + 5 * MIN), now]);
  if (!p) return;
  let r;
  try { r = await look(p); }
  catch (e) {
    const why = e.why || "busy";
    if (why !== "busy") console.error(`Tracking package ${id}: ${e.message}`);
    const wait = e.after || { quota: 6 * HOUR, key: HOUR, number: 24 * HOUR, gone: MIN }[why] || 10 * MIN;
    await query(`update packages set next_at = $2, problem = $3, tracker_id = case when $4 then null else tracker_id end where id = $1 and not manual`,
      [id, new Date(+now + wait), why === "gone" ? null : why === "busy" ? p.problem : why, why === "gone"]);
    return;
  }
  const here = localNow(now, p.tz).date;
  const deliveredOn = r.state === "delivered" ? r.deliveredOn || here : null;
  // Delivered: nothing more to look for. A number with no news for two months is left alone too.
  const last = r.events[0]?.at.slice(0, 10) || new Date(p.created_at).toISOString().slice(0, 10);
  const next = deliveredOn || daysApart(last, here) > 60 ? null
    : new Date(+now + (r.state === "pending" && !r.events.length ? soon(+now - +new Date(p.created_at)) : EVERY[r.state]));
  const { rows: [saved] } = await query(`update packages set tracker_id = coalesce($2, tracker_id), state = $3, events = $4, eta_on = $5, eta_by = $6,
      delivered_on = $7, delivered_at = $8, carrier = case when $9 <> '' then $9 else carrier end, problem = null, checked_at = $10, next_at = $11
    where id = $1 and not manual returning *`,
    [id, r.trackerId, r.state, JSON.stringify(r.events), r.etaOn, r.etaBy, deliveredOn, r.deliveredAt, r.carrier || "", now, next]);
  // Just added: whoever added it is looking at it, so what it already says isn't news
  if (saved && !p.checked_at && +now - +new Date(p.created_at) < 10 * MIN) {
    for (const a of alerts(saved, now)) if (a.kind !== "remind") await claim(id, a.key);
  }
}

/* ---------------- alerts and reminders ---------------- */
const claim = async (id, key) => (await query("insert into package_alerts (package_id, key) values ($1, $2) on conflict do nothing returning key", [id, key])).rows.length > 0;
const unclaim = (id, key) => query("delete from package_alerts where package_id = $1 and key = $2", [id, key]);

// Late or stuck, right now? { key, why } or null. Only judged while live tracking is telling us something.
export function trouble(p, today) {
  if (p.delivered_on || !p.checked_at || p.problem) return null;
  const last = arr(p.events)[0]?.at;
  if (p.state === "problem") return { key: `problem:${last || ""}`, why: "The carrier says there's a problem with it." };
  if (p.eta_on && p.eta_on < today) return { key: `late:${p.eta_on}`, why: `It was due ${shortDay(p.eta_on)}.` };
  const n = daysApart(last ? last.slice(0, 10) : new Date(p.created_at).toISOString().slice(0, 10), today);
  return n >= STUCK_DAYS ? { key: `stuck:${last || ""}`, why: last ? `No scans for ${n} days.` : `Not scanned yet, ${n} days after you added it.` } : null;
}
const title = (p) => `${p.store || p.note || p.carrier || "Your"} ${p.direction === "out" ? "return" : "package"}`;

// Everything this package calls for at this moment, sent or not: [{ kind, key, msg }]
export function alerts(p, now) {
  const { date, time } = localNow(now, p.tz), out = [];
  const base = { event: "package", tag: `package-${p.id}`, url: `/?package=${p.id}` };
  const place = arr(p.events)[0]?.p, name = title(p), waking = time >= "09:00" && time < "21:00";
  if (p.alert_out && !p.delivered_on && ["out", "attempt", "pickup"].includes(p.state) && arr(p.events)[0]?.at.slice(0, 10) >= addDays(date, -1)) {
    const day = arr(p.events)[0].at.slice(0, 10);
    out.push({ kind: "out", key: `${p.state}:${day}`, msg: { ...base, title: { out: `🚚 ${name} is out for delivery`, attempt: `🚪 ${name}: delivery was tried`, pickup: `📍 ${name} is ready to pick up` }[p.state],
      body: p.state === "out" && p.eta_on === date && p.eta_by ? `Expected by ${clock(p.eta_by)}.` : place || "Tap to see where it is." } });
  }
  // Old news (it came days ago) isn't sent
  if (p.alert_done && p.delivered_on && !p.manual && p.delivered_on >= addDays(date, -1)) {
    out.push({ kind: "delivered", key: "delivered", msg: { ...base, title: `📦 ${name} was delivered`,
      body: [place, p.delivered_at && clock(p.delivered_at)].filter(Boolean).join(" · ") || shortDay(p.delivered_on) } });
  }
  const t = p.alert_late && waking && trouble(p, date);
  if (t) out.push({ kind: "late", key: t.key, msg: { ...base, title: `⚠️ ${name} looks ${t.key.startsWith("late") ? "late" : "stuck"}`, body: t.why } });
  if (p.remind_days && p.delivered_on) {
    const on = addDays(p.delivered_on, p.remind_days);
    if (`${date} ${time}` >= `${on} 09:00`) {
      const n = daysApart(p.delivered_on, date);
      out.push({ kind: "remind", key: `remind:${on}`, msg: { ...base, title: `⏰ ${name} was delivered ${n} day${n === 1 ? "" : "s"} ago`,
        body: p.note || (p.direction === "out" ? "Check that the refund came." : "You asked to be reminded.") } });
    }
  }
  return out;
}
const clock = (t) => { const [h, m] = t.split(":").map(Number); return `${h % 12 || 12}${m ? ":" + String(m).padStart(2, "0") : ""} ${h < 12 ? "AM" : "PM"}`; };

// Retries that ended with no device taking it: not sent after all
delivery.onSettled("package:", async (sum, ctx) => { if (ctx && !sum.accepted && !sum.unknown) await unclaim(ctx.id, ctx.key); });

async function sendAlerts(now, send) {
  const { rows } = await query(`select p.*, o.store, (select array_agg(key) from package_alerts a where a.package_id = p.id) as sent
    from packages p left join extras e on e.person = p.person left join orders o on o.id = p.order_id
    where coalesce(e.packages, true) and o.deleted_at is null and (p.delivered_on is null or p.remind_days is not null or p.delivered_on >= $1)`,
    [addDays(now.toISOString().slice(0, 10), -3)]);
  for (const p of rows) {
    for (const a of alerts(p, now)) {
      if (p.sent?.includes(a.key) || !(await claim(p.id, a.key))) continue;
      let r;
      try {
        r = await delivery.deliver(`package:${p.id}:${a.key}`, await push.devicesOf(p.person), a.msg,
          { until: new Date(+now + RETRY_WINDOW_MS), now, send, ctx: { id: p.id, key: a.key } });
      } catch (e) { console.error("Package push failed:", e); r = { accepted: 0, retry: 0, unknown: 0 }; }
      if (!r.accepted && !r.retry && !r.unknown) await unclaim(p.id, a.key); // nobody took it: try again later
    }
  }
}

let running = false;
export async function check(now = new Date(), { send = push.attempt, look = tracking.look, enabled = tracking.enabled() } = {}) {
  if (running) return; running = true;
  try {
    if (enabled) {
      const { rows } = await query(`select p.id from packages p left join orders o on o.id = p.order_id
        where p.next_at <= $1 and not p.manual and o.deleted_at is null order by p.next_at limit 20`, [now]);
      // a few at a time: a first look can take a minute
      for (let i = 0; i < rows.length; i += 5) await Promise.all(rows.slice(i, i + 5).map((r) => lookUp(r.id, now, look)));
    }
    await sendAlerts(now, send);
  } finally { running = false; }
}
export function start() {
  const tick = () => check().catch((e) => console.error("Package check failed:", e));
  // New ones still without any news don't wait out a longer turn across a restart
  query(`update packages set next_at = now() where next_at > now() and state = 'pending' and events = '[]' and not manual and problem is null and created_at > now() - interval '1 day'`)
    .catch((e) => console.error("Package catch-up failed:", e)).then(tick);
  setInterval(tick, MIN).unref?.();
}

/* ---------------- changing them ---------------- */
export function routes(app, { HttpError, bad, id, text, date, who }) {
  const GONE = "That package isn't there any more.";
  // One you may see (so also change): on an order, or your own
  const mine = async (req) => {
    const me = await who(req);
    const { rows: [p] } = await query(`select p.* from packages p left join orders o on o.id = p.order_id
      where p.id = $1 and o.deleted_at is null and (p.order_id is not null or p.person = $2)`, [id(req.params.id), me]);
    if (!p) throw new HttpError(404, GONE);
    return { me, p };
  };
  const remindOf = (v) => (v == null ? null : REMIND.includes(v) ? v : bad("Pick 3, 7, 14, 21 or 30 days."));

  app.post("/api/packages", async (req, res) => {
    const me = await who(req), b = req.body || {};
    const number = Carriers.find(typeof b.number === "string" ? b.number.slice(0, 500) : "");
    if (!number) bad("That doesn't look like a tracking number.");
    const order = b.order == null ? null : id(b.order);
    if (order) {
      const { rows: [o] } = await query("select 1 from orders where id = $1 and deleted_at is null", [order]);
      if (!o) throw new HttpError(404, "That order isn't there any more.");
    }
    const { rows: [dup] } = await query(`select 1 from packages p left join orders o on o.id = p.order_id
      where p.number = $1 and o.deleted_at is null and (p.order_id is not null or p.person = $2)`, [number, me]);
    if (dup) throw new HttpError(409, "That number is already being tracked.");
    const { rows: [{ n }] } = await query("select count(*)::int as n from packages where person = $1 and created_at > now() - interval '1 day'", [me]);
    if (n >= A_DAY) throw new HttpError(429, `That's ${A_DAY} packages in a day. Try again tomorrow.`);
    const a = b.alerts || {};
    const { rows: [p] } = await query(`insert into packages (person, order_id, number, carrier, direction, note, alert_out, alert_done, alert_late, remind_days, tz, next_at)
      values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, now()) returning id`,
      [me, order, number, Carriers.carrier(number), b.dir === "out" ? "out" : "in", text(b.note, "Note", 120, { optional: true }),
        a.out === true, a.delivered !== false, a.late !== false, remindOf(b.remind), validTimeZone(b.tz)]);
    if (tracking.enabled()) lookUp(p.id, new Date(Date.now() + 1000), tracking.look).catch((e) => console.error("First look failed:", e));
    res.status(201).json({ id: p.id });
  });

  // Only what's sent changes. delivered: the day it came, marked by hand (null takes that back).
  app.patch("/api/packages/:id", async (req, res) => {
    const { me, p } = await mine(req), b = req.body || {}, a = b.alerts || {}, bool = (v, old) => (typeof v === "boolean" ? v : old);
    let { state, delivered_on, delivered_at, manual, next_at } = p;
    if ("delivered" in b && (p.manual || !p.delivered_on)) {
      const on = date(b.delivered, "Delivery date", { optional: true });
      if (on && on > addDays(new Date().toISOString().slice(0, 10), 1)) bad("That day hasn't come yet.");
      manual = !!on; delivered_on = on; delivered_at = null; state = on ? "delivered" : "pending"; next_at = on ? null : new Date();
    }
    await query(`update packages set note = $2, alert_out = $3, alert_done = $4, alert_late = $5, remind_days = $6, tz = $7,
        state = $8, delivered_on = $9, delivered_at = $10, manual = $11, next_at = $12 where id = $1`,
      [p.id, "note" in b ? text(b.note, "Note", 120, { optional: true }) : p.note, bool(a.out, p.alert_out), bool(a.delivered, p.alert_done), bool(a.late, p.alert_late),
        "remind" in b ? remindOf(b.remind) : p.remind_days, b.tz && me === p.person ? validTimeZone(b.tz) : p.tz, state, delivered_on, delivered_at, manual, next_at]);
    res.json({ ok: true });
  });

  app.delete("/api/packages/:id", async (req, res) => {
    const { p } = await mine(req);
    await query("delete from packages where id = $1", [p.id]);
    res.json({ ok: true });
  });
}

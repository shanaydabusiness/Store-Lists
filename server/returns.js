// Return deadlines (an extra: server/extras.js, EXTRAS.md): the last day an order can be sent back, counted from the
// day it was delivered or picked by hand. Reminders go out at 9 AM, 7 and 2 days before, to who set it, each once.
// - The window picked for a store is remembered: its next order gets the same one when it's marked Delivered, and then
//   the reminders are for whoever's order it is.
// - A window can be picked while it's still Ordered or Shipped; that one wins, and the reminders are for who picked it.
// - It runs while the order is Delivered or Exchange. Sent back, Kept, Failed or deleted: no countdown, no reminders.
import { query } from "./db.js";
import * as push from "./push.js";
import * as delivery from "./delivery.js";
import { localNow, validTimeZone } from "./followups.js";

export const WINDOWS = [14, 30, 45, 60, 90];
const COMING = ["ordered", "shipped"];
const BEFORE = [2, 7]; // days before the last day, nearest first
const RETRY_WINDOW_MS = 60 * 60_000;
const addDays = (s, n) => { const d = new Date(s + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const daysApart = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const longDay = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" });

export async function list() {
  const { rows } = await query(`select r.* from return_deadlines r join orders o on o.id = r.order_id where o.deleted_at is null order by r.order_id`);
  // windows: what an order still on its way will start with, picked for it (by) or remembered for its store
  const { rows: w } = await query(`select o.id, coalesce(w.days, s.days) as days, w.person from orders o left join return_windows w on w.order_id = o.id
    left join store_returns s on s.store_key = lower(o.store) where o.deleted_at is null and o.status = any($1) and coalesce(w.days, s.days) is not null
    and not exists (select 1 from return_deadlines r where r.order_id = o.id) order by o.id`, [COMING]);
  return { returnWindows: w.map((x) => ({ order: x.id, days: x.days, by: x.person || undefined })), returnBy: rows.map((r) => ({ order: r.order_id, by: r.person, day: r.last_day, days: r.days || undefined, sent: r.sent_on || undefined })) };
}

// The reminder this deadline calls for right now: the nearest one whose time has come, or null. Being down at 9 AM (or
// for days) means one late reminder, never two.
export function due(r, now) {
  const { date, time } = localNow(now, r.tz), n = daysApart(date, r.last_day);
  if (n < 0) return null;
  const b = BEFORE.find((x) => n < x || (n === x && time >= "09:00"));
  return b ? { key: `${r.last_day}:${b}`, left: n } : null;
}
const message = (r, n) => ({ event: "return", tag: `return-${r.order_id}`, url: `/?order=${r.order_id}`,
  title: n === 0 ? `↩️ Last day to return ${r.store}` : `↩️ ${n} day${n === 1 ? "" : "s"} left to return ${r.store}`, body: `The last day is ${longDay(r.last_day)}.` });

const claim = async (id, key) => (await query("insert into return_alerts (order_id, key) values ($1, $2) on conflict do nothing returning key", [id, key])).rows.length > 0;
const unclaim = (id, key) => query("delete from return_alerts where order_id = $1 and key = $2", [id, key]);
delivery.onSettled("return:", async (sum, ctx) => { if (ctx && !sum.accepted && !sum.unknown) await unclaim(ctx.id, ctx.key); });

// Just set: whoever did it can see how long is left, so a reminder whose time already passed isn't sent
async function settleAlerts(orderId, now) {
  const { rows: [r] } = await query("select * from return_deadlines where order_id = $1", [orderId]);
  const d = r && due(r, now);
  if (d) await claim(orderId, d.key);
}

let running = false;
export async function check(now = new Date(), send = push.attempt) {
  if (running) return; running = true;
  try {
    const { rows } = await query(`select r.*, o.store, (select array_agg(key) from return_alerts a where a.order_id = r.order_id) as told
      from return_deadlines r join orders o on o.id = r.order_id left join extras e on e.person = r.person
      where coalesce(e.returns, true) and r.sent_on is null and o.deleted_at is null and o.status in ('delivered', 'exchange') and r.last_day >= $1`,
      [addDays(now.toISOString().slice(0, 10), -1)]);
    for (const r of rows) {
      const d = due(r, now);
      if (!d || r.told?.includes(d.key) || !(await claim(r.order_id, d.key))) continue;
      let out;
      try {
        out = await delivery.deliver(`return:${r.order_id}:${d.key}`, await push.devicesOf(r.person), message(r, d.left),
          { until: new Date(+now + RETRY_WINDOW_MS), now, send, ctx: { id: r.order_id, key: d.key } });
      } catch (e) { console.error("Return reminder failed:", e); out = { accepted: 0, retry: 0, unknown: 0 }; }
      if (!out.accepted && !out.retry && !out.unknown) await unclaim(r.order_id, d.key);
    }
  } finally { running = false; }
}
export function start() {
  const tick = () => check().catch((e) => console.error("Return check failed:", e));
  tick();
  setInterval(tick, 60_000).unref?.();
}

// After an order is saved. was: its status before (null: it's new). A new delivery day moves a countdown that's counted
// from it; an order that just arrived starts one if its store has a remembered window. Never stops an order from saving.
export async function orderSaved(orderId, was, now = new Date()) {
  try {
    const { rows: [o] } = await query("select store, person, status, resolved_on from orders where id = $1", [orderId]);
    if (o?.status !== "delivered" || !o.resolved_on) return;
    const { rows: [r] } = await query("select last_day, days from return_deadlines where order_id = $1", [orderId]);
    if (r) {
      if (!r.days || addDays(o.resolved_on, r.days) === r.last_day) return;
      await query("update return_deadlines set last_day = $2 where order_id = $1", [orderId, addDays(o.resolved_on, r.days)]);
    } else {
      const { rows: [w] } = await query("delete from return_windows where order_id = $1 returning person, days, tz", [orderId]);
      if (w) await query("insert into return_deadlines (order_id, person, last_day, days, tz) values ($1, $2, $3, $4, $5) on conflict do nothing",
        [orderId, w.person, addDays(o.resolved_on, w.days), w.days, w.tz]);
      if (w) return await settleAlerts(orderId, now);
      if (was === "delivered") return;
      const { rows: [s] } = await query("select days, tz from store_returns where store_key = $1", [o.store.toLowerCase()]);
      if (!s) return;
      const { rows: [d] } = await query("select tz from push_subs where person = $1 and tz is not null order by id desc limit 1", [o.person]);
      await query("insert into return_deadlines (order_id, person, last_day, days, tz) values ($1, $2, $3, $4, $5) on conflict do nothing",
        [orderId, o.person, addDays(o.resolved_on, s.days), s.days, d?.tz || s.tz]);
    }
    await settleAlerts(orderId, now);
  } catch (e) { console.error("Return deadline after saving an order failed:", e); }
}

export function routes(app, { HttpError, bad, id, date, who }) {
  // { days } (one of WINDOWS), { day } (picked by hand), or { sent: true/false }
  app.put("/api/orders/:id/return", async (req, res) => {
    const me = await who(req), orderId = id(req.params.id), b = req.body || {}, tz = validTimeZone(b.tz);
    const { rows: [o] } = await query("select store, status, resolved_on, ordered_on from orders where id = $1 and deleted_at is null", [orderId]);
    if (!o) throw new HttpError(404, "That order isn't there any more.");
    if (typeof b.sent === "boolean") {
      const { rowCount } = await query("update return_deadlines set sent_on = $2 where order_id = $1", [orderId, b.sent ? localNow(new Date(), tz).date : null]);
      if (!rowCount) throw new HttpError(404, "That countdown isn't there any more.");
      return res.json({ ok: true });
    }
    let day, days = null;
    if (b.days != null) {
      days = WINDOWS.includes(b.days) ? b.days : bad(`Pick ${WINDOWS.slice(0, -1).join(", ")} or ${WINDOWS.at(-1)} days.`);
      const coming = COMING.includes(o.status);
      if (o.status === "delivered" && !o.resolved_on) bad("Check the Delivered on date and tap Save first.");
      if (!coming && o.status !== "delivered") bad("The days are counted from delivery. Mark the order Delivered first.");
      await query(`insert into store_returns (store_key, days, tz) values ($1, $2, $3) on conflict (store_key) do update set days = excluded.days, tz = excluded.tz`,
        [o.store.toLowerCase(), days, tz]);
      if (coming) {
        // Marked Delivered before and moved back: that countdown no longer counts, and whoever set it keeps the reminders
        const { rows: [old] } = await query("delete from return_deadlines where order_id = $1 returning person", [orderId]);
        await query(`insert into return_windows (order_id, person, days, tz) values ($1, $2, $3, $4)
          on conflict (order_id) do update set days = excluded.days`, [orderId, old?.person || me, days, tz]);
        return res.json({ ok: true });
      }
      day = addDays(o.resolved_on, days);
    } else {
      day = date(b.day, "The last day");
      if (day < o.ordered_on) bad("That day is before the order.");
      if (daysApart(o.ordered_on, day) > 730) bad("That day is too far away.");
    }
    // Someone else's countdown stays theirs: they still get the reminders
    await query(`insert into return_deadlines (order_id, person, last_day, days, tz) values ($1, $2, $3, $4, $5)
      on conflict (order_id) do update set last_day = excluded.last_day, days = excluded.days, sent_on = null`, [orderId, me, day, days, tz]);
    await settleAlerts(orderId, new Date());
    res.json({ ok: true });
  });
  // Off this order, and the store's next one doesn't start with it either
  app.delete("/api/orders/:id/return", async (req, res) => {
    await who(req);
    const orderId = id(req.params.id);
    const { rows: [r] } = await query(`delete from return_deadlines r using orders o where o.id = r.order_id and r.order_id = $1 returning r.days`, [orderId]);
    const { rows: [w] } = await query("delete from return_windows where order_id = $1 returning days", [orderId]);
    const { rows: [o] } = await query("select store, status from orders where id = $1", [orderId]);
    // Still on its way: the window shown may be the store's own, so that one goes whatever it was
    if (o && COMING.includes(o.status)) await query("delete from store_returns where store_key = $1", [o.store.toLowerCase()]);
    else if (r?.days || w) await query("delete from store_returns where store_key = $1 and days = $2", [o.store.toLowerCase(), r?.days || w.days]);
    res.json({ ok: true });
  });
}

// Follow-up reminders. Checked every minute: at each time picked (9am unless changed, in the time zone of the phone
// that set it) on the day it's due, the person it's for gets a notification. Then either one more the next business
// day, or, if it's set to repeat, at the same times every business day until it's marked done.
// If the server was down at a reminder time it sends one catch-up, never a pile. Everything it needs is in the
// database, so a redeploy or restart never loses a reminder.
// Delivery (delivery.js): each of the person's devices gets each reminder at most once. A device whose push service
// is briefly unavailable is retried for up to an hour, without repeating it to the devices that already have it. If
// no device took it (none yet, or every one failed for good), the reminder isn't counted as sent: it stays due and
// goes out at the next check that finds a device to take it.
// A deleted order's reminders pause; if it's restored, the next reminder (or one catch-up) goes out as usual.
import "../public/business-days.js";
import { query } from "./db.js";
import * as push from "./push.js";
import * as delivery from "./delivery.js";

const RETRY_WINDOW_MS = 60 * 60_000; // a reminder's temporary failures are retried for up to an hour

const { nextBusinessDay, isBusinessDay } = globalThis.BusinessDays;
export const MAX_TIMES = 4;

export function validTimeZone(tz) {
  if (typeof tz !== "string" || !tz || tz.length > 64) return "UTC";
  try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return tz; } catch { return "UTC"; }
}

// "09:00,13:00" <-> ["09:00", "13:00"]: 1 to 4 times a day, sorted, no repeats. Anything else is null.
export function parseTimes(v) {
  const list = Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : [];
  const ok = list.every((t) => typeof t === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(t));
  const out = [...new Set(list)].sort();
  return ok && out.length >= 1 && out.length <= MAX_TIMES ? out : null;
}

// The date ("YYYY-MM-DD") and time ("HH:MM") it is right now in a time zone.
export function localNow(now, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(now).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

const addDays = (s, n) => { const d = new Date(s + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const weekday = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });

// The most recent reminder time that has come round, as { date, time, nudge }, or null if none has yet.
// The due day always counts, even on a weekend; repeats and the nudge only fall on business days.
export function latestSlot(f, local) {
  const times = parseTimes(f.times) || ["09:00"];
  if (local.date < f.due_on) return null;
  if (f.daily) {
    let day = local.date;
    for (let i = 0; i < 40 && day >= f.due_on; i++, day = addDays(day, -1)) {
      if (day !== f.due_on && !isBusinessDay(day)) continue;
      const done = day === local.date ? times.filter((t) => t <= local.time) : times;
      if (done.length) return { date: day, time: done[done.length - 1], nudge: day !== f.due_on };
    }
    return null;
  }
  const slots = times.map((time) => ({ date: f.due_on, time, nudge: false }));
  if (f.reminded_on) slots.push({ date: nextBusinessDay(f.reminded_on > f.due_on ? f.reminded_on : f.due_on), time: times[0], nudge: true });
  const key = (s) => `${s.date} ${s.time}`, nowKey = `${local.date} ${local.time}`;
  return slots.filter((s) => key(s) <= nowKey).sort((a, b) => key(a).localeCompare(key(b))).pop() || null;
}

export function message(f, nudge) {
  const note = f.note ? ` ${f.note}` : "";
  const base = { event: "followup", tag: `followup-${f.id}`, url: `/?order=${f.order_id}` };
  if (nudge) {
    return { ...base, title: `⏰ Still need to follow up with ${f.store}`, body: `It was due ${weekday(f.due_on)}.${note}` };
  }
  let why = "Time to reach out about this order.";
  if (f.status === "delivered" && f.resolved_on && f.resolved_on <= f.due_on) {
    const n = globalThis.BusinessDays.businessDaysBetween(f.resolved_on, f.due_on);
    why = n === 0 ? "It was delivered today." : `${n} business day${n === 1 ? "" : "s"} since it was delivered.`;
  }
  return { ...base, title: `⏰ Follow up with ${f.store}`, body: why + note };
}

// What's due now: [{ follow-up row, the slot, its key, local date }]. A slot is due once, the first time it's newer
// than the last one handled. The very first reminder is never a nudge.
export function dueNow(rows, now) {
  const out = [];
  for (const f of rows) {
    const local = localNow(now, f.tz), slot = latestSlot(f, local);
    if (!slot) continue;
    const key = `${slot.date} ${slot.time}`;
    if (key > (f.last_slot || "")) out.push({ f, slot: { ...slot, nudge: slot.nudge && !!f.reminded_on }, key, date: local.date });
  }
  return out;
}

// Put a reminder back as not sent (its slot is handled again at the next check), unless a newer one was claimed since.
async function unclaim(id, slot, prev) {
  await query(`update follow_ups set last_slot = $2, reminded = $3, reminded_on = $4 where id = $1 and last_slot = $5`,
    [id, prev.last_slot, prev.reminded, prev.reminded_on, slot]);
}
// Retries that ended with no device taking it (and none that might have): not sent after all.
delivery.onSettled("followup:", async (sum, ctx) => {
  if (ctx && !sum.accepted && !sum.unknown) await unclaim(ctx.id, ctx.slot, ctx.prev);
});

let running = false;
export async function check(now = new Date(), send = push.attempt) {
  if (running) return; running = true;
  try {
    const { rows } = await query(`
      select f.id, f.order_id, f.person, f.note, f.due_on, f.tz, f.times, f.daily, f.reminded, f.reminded_on, f.last_slot,
             o.store, o.status, o.resolved_on
      from follow_ups f join orders o on o.id = f.order_id where f.reminded < 2 and o.deleted_at is null`);
    for (const { f, slot, key, date } of dueNow(rows, now)) {
      // Claim it first, so it's never sent twice
      const finished = !f.daily && slot.nudge;
      const { rowCount } = await query(`update follow_ups set last_slot = $2, reminded = $3, reminded_on = coalesce(reminded_on, $4)
        where id = $1 and coalesce(last_slot, '') = $5`, [f.id, key, finished ? 2 : 1, date, f.last_slot || ""]);
      if (!rowCount) continue;
      const prev = { last_slot: f.last_slot, reminded: f.reminded, reminded_on: f.reminded_on };
      let r;
      try {
        r = await delivery.deliver(`followup:${f.id}:${key}`, await push.devicesOf(f.person), message(f, slot.nudge),
          { until: new Date(+now + RETRY_WINDOW_MS), now, send, ctx: { id: f.id, slot: key, prev } });
      } catch (e) { console.error("Follow-up push failed:", e); r = { accepted: 0, retry: 0, unknown: 0 }; }
      // Nobody took it and nothing is still being tried: put it back to try again later
      if (!r.accepted && !r.retry && !r.unknown) await unclaim(f.id, key, prev);
    }
  } finally { running = false; }
}

export function start() {
  const tick = () => check().catch((e) => console.error("Follow-up check failed:", e));
  tick();
  setInterval(tick, 60_000).unref?.();
}

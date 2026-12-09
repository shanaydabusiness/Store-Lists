// Follow-up reminders. Checked every minute: at 9am (in the time zone of the phone that set it) on the day it's due,
// the person it's for gets a notification; if it still isn't marked done, one more the next business day.
// Everything it needs is in the database, so a redeploy or restart never loses a reminder.
import "../public/business-days.js";
import { query } from "./db.js";
import * as push from "./push.js";

const { nextBusinessDay, businessDaysBetween } = globalThis.BusinessDays;
export const REMIND_HOUR = Math.min(23, Math.max(0, Number(process.env.FOLLOW_UP_HOUR ?? 9)));

export function validTimeZone(tz) {
  if (typeof tz !== "string" || !tz || tz.length > 64) return "UTC";
  try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return tz; } catch { return "UTC"; }
}

// The date ("YYYY-MM-DD") and hour it is right now in a time zone.
export function localNow(now, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23",
  }).formatToParts(now).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) };
}

// Is it 9am or later on `day` (or any time after it) where this follow-up was set?
const reached = (day, local) => local.date > day || (local.date === day && local.hour >= REMIND_HOUR);
const weekday = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });

export function message(f, nudge) {
  const note = f.note ? ` ${f.note}` : "";
  const base = { event: "followup", tag: `followup-${f.id}`, url: `/?order=${f.order_id}` };
  if (nudge) {
    return { ...base, title: `⏰ Still need to follow up with ${f.store}`, body: `It was due ${weekday(f.due_on)}.${note}` };
  }
  let why = "Time to reach out about this order.";
  if (f.status === "delivered" && f.resolved_on && f.resolved_on <= f.due_on) {
    const n = businessDaysBetween(f.resolved_on, f.due_on);
    why = n === 0 ? "It was delivered today." : `${n} business day${n === 1 ? "" : "s"} since it was delivered.`;
  }
  return { ...base, title: `⏰ Follow up with ${f.store}`, body: why + note };
}

// What's due now: [{ follow-up row, step 1 (the reminder) or 2 (the nudge), local date }]
export function dueNow(rows, now) {
  const out = [];
  for (const f of rows) {
    const local = localNow(now, f.tz);
    if (f.reminded === 0 && reached(f.due_on, local)) out.push({ f, step: 1, date: local.date });
    else if (f.reminded === 1 && f.reminded_on && reached(nextBusinessDay(f.reminded_on), local)) out.push({ f, step: 2, date: local.date });
  }
  return out;
}

let running = false;
export async function check(now = new Date(), send = push.sendToPerson) {
  if (running) return; running = true;
  try {
    const { rows } = await query(`
      select f.id, f.order_id, f.person, f.note, f.due_on, f.tz, f.reminded, f.reminded_on, o.store, o.status, o.resolved_on
      from follow_ups f join orders o on o.id = f.order_id where f.reminded < 2`);
    for (const { f, step, date } of dueNow(rows, now)) {
      // Claim it first, so it's never sent twice; if nobody got it (no devices yet), put it back to try again later.
      const { rowCount } = await query("update follow_ups set reminded = $2, reminded_on = $3 where id = $1 and reminded = $4",
        [f.id, step, date, step - 1]);
      if (!rowCount) continue;
      const devices = await send(f.person, message(f, step === 2)).catch((e) => (console.error("Follow-up push failed:", e), 0));
      if (!devices) await query("update follow_ups set reminded = $2, reminded_on = $3 where id = $1 and reminded = $4",
        [f.id, step - 1, f.reminded_on, step]);
    }
  } finally { running = false; }
}

export function start() {
  const tick = () => check().catch((e) => console.error("Follow-up check failed:", e));
  tick();
  setInterval(tick, 60_000).unref?.();
}

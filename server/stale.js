// Stuck orders: an order still Ordered, Shipped or Exchange whose status hasn't changed in 7 days (STALE_DAYS).
// It goes to the person whose order it is. If none of their devices get these (notifications off, or this switch
// off), it goes to Preston (STALE_FALLBACK) instead, so Preston can reach out. While it stays stuck, again every 7 days.
// Only sent between 9am and 9pm in the time zone of the phone it goes to; a whole batch at once is one notification.
// Checked every minute; what was sent is kept in the database, so a restart never repeats one.
import { query } from "./db.js";
import { sendTo, STALE_DAYS as DAYS, STALE_FALLBACK as FALLBACK } from "./push.js";
import { localNow, validTimeZone } from "./followups.js";

export const STALE_STATUSES = ["ordered", "shipped", "exchange"];
const DAY = 864e5;
const hour = (v, d) => { const n = Number(v); return Number.isInteger(n) && n >= 0 && n <= 23 ? n : d; };
const FROM = hour(process.env.FOLLOW_UP_HOUR, 9), UNTIL = 21;

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const STILL = { ordered: "Still hasn't shipped.", shipped: "Shipped, but not delivered yet.", exchange: "The exchange is still open." };
const SHORT = { ordered: "not shipped", shipped: "not delivered", exchange: "exchange open" };
const and = (list) => (list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`);
const daysSince = (o, now) => Math.floor((now - new Date(o.changed_at).getTime()) / DAY);

// Which stuck orders are due a notification: never sent for this step and DAYS since it changed,
// or sent already and DAYS since that.
export function dueOrders(rows, now) {
  return rows.filter((o) => {
    if (!STALE_STATUSES.includes(o.status)) return false;
    const fresh = o.alert_event !== o.event_id || !o.sent_at;
    const from = new Date(fresh ? o.changed_at : o.sent_at).getTime();
    return now - from >= DAYS * DAY;
  });
}

// Who gets each one: the order's person if any of their devices want these, otherwise the fallback person,
// otherwise nobody (it waits until someone turns them on). Returns Map(recipient -> orders).
export function recipients(orders, listening) {
  const out = new Map();
  for (const o of orders) {
    const to = listening.has(o.person) ? o.person : listening.has(FALLBACK) ? FALLBACK : null;
    if (!to) continue;
    if (!out.has(to)) out.set(to, []);
    out.get(to).push(o);
  }
  return out;
}

export function message(to, orders, now) {
  orders = [...orders].sort((a, b) => daysSince(b, now) - daysSince(a, now));
  const mine = (o) => o.person === to;
  if (orders.length === 1) {
    const o = orders[0], n = daysSince(o, now);
    const body = mine(o) ? `${STILL[o.status]} ${money.format(o.amount_cents / 100)}.`
      : `${STILL[o.status]} ${o.person} doesn't get these notifications, so you might want to let them know.`;
    return { event: "stale", tag: `stale-${o.id}`, url: `/?order=${o.id}`,
      title: `⏳ ${mine(o) ? o.store : `${o.person}'s ${o.store} order`}: no change in ${n} days`, body };
  }
  const line = (o) => `${mine(o) ? "" : `${o.person}'s `}${o.store} (${SHORT[o.status]}, ${daysSince(o, now)}d)`;
  const shown = orders.slice(0, 3).map(line), more = orders.length - shown.length;
  const others = [...new Set(orders.filter((o) => !mine(o)).map((o) => o.person))];
  const body = and(more ? [...shown, `${more} more`] : shown)
    + (others.length ? `. ${and(others)} ${others.length === 1 ? "doesn't" : "don't"} get these.` : "");
  return { event: "stale", tag: "stale-batch", url: "/", title: `⏳ ${orders.length} orders haven't moved in ${DAYS}+ days`, body };
}

let running = false;
export async function check(now = Date.now(), send = sendTo) {
  if (running) return; running = true;
  try {
    const { rows } = await query(`
      select o.id, o.store, o.status, o.person, o.amount_cents, e.id as event_id, e.created_at as changed_at,
             a.event_id as alert_event, a.sent_at
      from orders o
      join lateral (select id, created_at from order_events where order_id = o.id order by id desc limit 1) e on true
      left join stale_alerts a on a.order_id = o.id
      where o.status = any($1::text[]) and o.deleted_at is null`, [STALE_STATUSES]);
    const due = dueOrders(rows, now);
    if (!due.length) return;

    const { rows: subs } = await query(`select id, endpoint, p256dh, auth, origin, person, tz from push_subs
      where 'stale' = any(events) and person is not null order by id desc`);
    const listening = new Map();
    for (const s of subs) { if (!listening.has(s.person)) listening.set(s.person, []); listening.get(s.person).push(s); }
    const { rows: [recent] } = await query("select tz from follow_ups order by id desc limit 1");

    for (const [to, orders] of recipients(due, listening)) {
      const devices = listening.get(to);
      // Quiet overnight: wait for the morning where their newest device is
      const tz = validTimeZone(devices.find((d) => d.tz)?.tz || recent?.tz || "UTC");
      const h = Number(localNow(new Date(now), tz).time.slice(0, 2));
      if (h < FROM || h >= UNTIL) continue;
      const msg = message(to, orders, now);
      const sent = await Promise.all(devices.map((d) => send(d, msg).catch(() => false)));
      if (!sent.some(Boolean)) continue; // nobody got it: try again later
      for (const o of orders) {
        await query(`insert into stale_alerts (order_id, event_id, sent_at) values ($1, $2, $3)
          on conflict (order_id) do update set event_id = excluded.event_id, sent_at = excluded.sent_at`,
          [o.id, o.event_id, new Date(now)]);
      }
    }
  } finally { running = false; }
}

export function start() {
  const tick = () => check().catch((e) => console.error("Stuck-order check failed:", e));
  tick();
  setInterval(tick, 60_000).unref?.();
}

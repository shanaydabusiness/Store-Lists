// One-off notifications that must reach each device once: the seasonal ones and follow-up reminders.
//
// Each message gets one row per device in push_deliveries, written before anything is sent, so a restart, a
// redeploy or a second server never sends the same message to the same device twice. A temporary failure (the push
// service busy or down, no connection) is tried again a few times, never after the message's window has closed.
//
// The states of a row:
//   pending   claimed by a server, nothing sent yet. If that server stops here, nothing went out: another pass
//             tries again once the claim is older than LEASE_MS.
//   sending   the request to the push service has started. If the server stops here, nobody knows whether it
//             arrived, so it becomes unknown and is not sent again.
//   accepted  the push service took it. That is the most anyone can know: whether and when the phone showed it
//             is between the push service and the phone. So this is "at most once per device", never "exactly once".
//   retry     a temporary failure; tried again at next_at.
//   failed    a permanent failure, the retries ran out, or the window closed first.
//   gone      the device's subscription no longer exists (push.js forgets the device).
//   unknown   it may or may not have arrived (a timeout mid-request, or the server stopped mid-send). Left alone.
import { query } from "./db.js";
import { attempt } from "./push.js";

export const RETRY_DELAYS = [60_000, 5 * 60_000, 15 * 60_000]; // after the 1st, 2nd and 3rd attempt; 4 attempts at most
export const LEASE_MS = 2 * 60_000;                           // a send takes 10 s at most; older claims were abandoned
const MAX_WAIT = 30 * 60_000;                                  // a Retry-After longer than this is capped
const OPEN = ["pending", "sending", "retry"];

// What to do once every device has its final answer for a message, per key prefix ("followup:" -> fn(summary, ctx)).
const settledHandlers = new Map();
export function onSettled(prefix, fn) { settledHandlers.set(prefix, fn); }

// A redeploy: finish the send in flight, start no more (the next server picks up the rest).
let draining = false, inFlight = 0;
export async function drain(maxMs = 8000) {
  draining = true;
  const until = Date.now() + maxMs;
  while (inFlight > 0 && Date.now() < until) await new Promise((r) => setTimeout(r, 50));
}
export const _reset = () => { draining = false; };

// A sender's answer, whatever shape: true/false (older pretend senders in tests) or { outcome, retryAfter, detail }.
const outcomeOf = (r) => (r === true ? { outcome: "accepted" } : r === false || !r ? { outcome: "failed" } : r);

// Send one claimed row (state pending or retry, already ours) and record what happened. Returns the new state.
async function sendClaimed(key, sub, msg, until, attempts, stamp, send) {
  inFlight++;
  let r;
  try {
    await query("update push_deliveries set state = 'sending', attempts = $3, updated_at = $4 where key = $1 and sub_id = $2",
      [key, sub.id, attempts, stamp()]);
    try { r = outcomeOf(await send(sub, msg)); } catch (e) { r = { outcome: "unknown", detail: String(e?.message || e) }; }
  } finally { inFlight--; }
  let state = r.outcome, nextAt = null, detail = r.detail || null;
  if (state === "retry") {
    const wait = Math.min(MAX_WAIT, Math.max(r.retryAfter || 0, RETRY_DELAYS[attempts - 1] ?? Infinity));
    const at = new Date(+stamp() + wait);
    if (attempts > RETRY_DELAYS.length) { state = "failed"; detail = `gave up after ${attempts} attempts: ${detail || ""}`.trim(); }
    else if (+at >= +until) { state = "failed"; detail = `window closed: ${detail || ""}`.trim(); }
    else nextAt = at;
  }
  if (!["accepted", "gone", "retry", "failed", "unknown"].includes(state)) state = "unknown";
  await query("update push_deliveries set state = $3, next_at = $4, detail = $5, updated_at = $6 where key = $1 and sub_id = $2",
    [key, sub.id, state, nextAt, detail, stamp()]);
  return state;
}

// Send a message to each device that hasn't had it (under this key). Devices that already have a row are left
// to the retry pass. Returns { devices, claimed, accepted, retry, failed, gone, unknown }.
//   key    names the message, e.g. "season:newyear_2027_countdown" or "followup:12:2026-12-21 09:00"
//   until  nothing is sent at or after this time (Date)
//   ctx    kept with the rows (never sent) for the settled handler
export async function deliver(key, subs, msg, { until, now = new Date(), send = attempt, ctx = null } = {}) {
  const t0 = Date.now(), stamp = () => new Date(+now + (Date.now() - t0));
  const out = { devices: subs.length, claimed: 0, accepted: 0, retry: 0, failed: 0, gone: 0, unknown: 0 };
  const payload = JSON.stringify(msg), context = ctx == null ? null : JSON.stringify(ctx);
  for (const s of subs) {
    if (draining || +stamp() >= +until) break;
    const { rows } = await query(`insert into push_deliveries (key, sub_id, state, attempts, payload, until_at, ctx, updated_at)
      values ($1, $2, 'pending', 0, $3, $4, $5, $6) on conflict (key, sub_id) do nothing returning key`,
      [key, s.id, payload, until, context, stamp()]);
    if (!rows.length) continue; // this device already has (or had) this message
    out.claimed++;
    out[await sendClaimed(key, s, msg, until, 1, stamp, send)]++;
  }
  return out;
}

// The final tally for a message, or null while any device is still open.
async function settled(key) {
  const { rows } = await query("select state, count(*)::int as n, max(ctx) as ctx from push_deliveries where key = $1 group by state", [key]);
  if (rows.some((r) => OPEN.includes(r.state))) return null;
  const sum = { accepted: 0, failed: 0, gone: 0, unknown: 0 };
  for (const r of rows) sum[r.state] = r.n;
  const ctx = rows.find((r) => r.ctx)?.ctx;
  return { key, ...sum, ctx: ctx ? JSON.parse(ctx) : null };
}

// Once a minute: recover abandoned claims, close expired windows, send the retries that are due.
let running = false;
export async function retryDue(now = new Date(), send = attempt) {
  if (running) return { skipped: "already running" };
  // Nearly always nothing to do: one cheap look (partial index) and done
  const { rows: open } = await query("select 1 from push_deliveries where state in ('pending', 'sending', 'retry') limit 1");
  if (!open.length) return { skipped: "nothing open" };
  running = true;
  const t0 = Date.now(), stamp = () => new Date(+now + (Date.now() - t0));
  const touched = new Set(), out = { recovered: 0, unknown: 0, expired: 0, sent: 0 };
  try {
    const old = new Date(+now - LEASE_MS);
    // Claimed but never sent (the server stopped in between): safe to send, nothing went out.
    for (const r of (await query(`update push_deliveries set state = 'retry', next_at = $1, updated_at = $1
        where state = 'pending' and updated_at < $2 returning key`, [now, old])).rows) { out.recovered++; touched.add(r.key); }
    // Stopped mid-send: it may have arrived. Not sent again.
    for (const r of (await query(`update push_deliveries set state = 'unknown', detail = 'the server stopped during the send', updated_at = $1
        where state = 'sending' and updated_at < $2 returning key`, [now, old])).rows) { out.unknown++; touched.add(r.key); }
    // Windows that closed while waiting, and devices that were removed meanwhile.
    for (const r of (await query(`update push_deliveries set state = 'failed', detail = 'window closed', next_at = null, updated_at = $1
        where state = 'retry' and until_at <= $1 returning key`, [now])).rows) { out.expired++; touched.add(r.key); }
    for (const r of (await query(`update push_deliveries set state = 'gone', next_at = null, updated_at = $1
        where state = 'retry' and not exists (select 1 from push_subs s where s.id = sub_id) returning key`, [now])).rows) touched.add(r.key);

    const { rows: due } = await query(`select d.key, d.payload, d.until_at, d.attempts, s.id, s.endpoint, s.p256dh, s.auth, s.origin
      from push_deliveries d join push_subs s on s.id = d.sub_id
      where d.state = 'retry' and d.next_at <= $1 and d.until_at > $1 order by d.next_at`, [now]);
    for (const d of due) {
      if (draining) break;
      // Only one server gets each retry
      const { rows: mine } = await query(`update push_deliveries set state = 'pending', updated_at = $3
        where key = $1 and sub_id = $2 and state = 'retry' and next_at <= $3 returning attempts`, [d.key, d.id, stamp()]);
      if (!mine.length) continue;
      const sub = { id: d.id, endpoint: d.endpoint, p256dh: d.p256dh, auth: d.auth, origin: d.origin };
      await sendClaimed(d.key, sub, JSON.parse(d.payload), new Date(d.until_at), mine[0].attempts + 1, stamp, send);
      out.sent++; touched.add(d.key);
    }
    for (const key of touched) {
      const handler = [...settledHandlers].find(([p]) => key.startsWith(p))?.[1];
      if (!handler) continue;
      const s = await settled(key);
      if (s) await handler(s, s.ctx).catch((e) => console.error(`After ${key}:`, e));
    }
    return out;
  } finally { running = false; }
}

// Rows are kept 60 days (so a message is never sent twice within its window, and there's a record of what happened)
export const prune = (now = new Date()) =>
  query("delete from push_deliveries where updated_at < $1", [new Date(+now - 60 * 864e5)]).catch(() => {});

export function start() {
  const tick = () => retryDue().catch((e) => console.error("Notification retries failed:", e));
  setInterval(tick, 60_000).unref?.();
  tick();
}

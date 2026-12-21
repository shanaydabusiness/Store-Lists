// Seasonal notifications on the server (the dates and wording are in season-config.js; see SEASONS.md).
//
// Each scheduled notification goes to every device with notifications on, at most once per device, between its `at`
// and the end of that day in Indianapolis (`until`). Never before, never after.
//  - Only on the live site: Railway's production environment, never on a computer, in tests or in a Railway preview.
//    SEASON_PUSH=off turns them off; SEASON_PUSH=on forces them on (for a deliberate test against real devices).
//  - At most once per device: before sending to a device the server claims it ("season:<season>_<year>_<id>", device)
//    in push_deliveries in one statement (see delivery.js). A restart, a redeploy or two servers running at once
//    during a deploy can't send it twice; a device the first pass missed (it subscribed later that day, or the server
//    stopped halfway) is picked up by the next pass, still only that day.
//  - A temporary failure (the push service busy or down, no connection) is retried up to 3 more times (after 1, 5
//    and 15 minutes), only within the day. A send whose outcome is unknown (a timeout mid-request) isn't repeated:
//    never twice beats a retry. Devices claimed the older way (meta "push_<key>_<device>") count as done.
//  - Outside a notification's day nothing touches the database: the check is a clock comparison once a minute.
import { query } from "./db.js";
import { attempt } from "./push.js";
import { deliver } from "./delivery.js";
import { SEASONS } from "./season-config.js";

const liveSite = (env) => (env.RAILWAY_ENVIRONMENT_NAME || env.RAILWAY_ENVIRONMENT || "") === "production";

export function armed(env = process.env) {
  const flag = (env.SEASON_PUSH || "").trim().toLowerCase();
  if (flag === "off") return false;
  if (flag === "on") return true;
  return liveSite(env);
}

// Every scheduled notification, with the season it belongs to.
export function schedule(cfg = SEASONS) {
  const out = [];
  for (const [season, s] of Object.entries(cfg)) {
    if (!s || typeof s !== "object" || !Array.isArray(s.notifications)) continue;
    for (const n of s.notifications) {
      out.push({ ...n, season, year: s.year, enabled: !!s.enabled && n.enabled !== false, from: Date.parse(n.at), to: Date.parse(n.until),
        key: `${season}_${s.year}_${n.id}` });
    }
  }
  return out;
}

// The ones that may go out at this moment.
export const due = (now = Date.now(), cfg = SEASONS) => schedule(cfg).filter((n) => n.enabled && +now >= n.from && +now < n.to);

export const message = (n) => ({ event: "season", title: n.title, body: n.body, tag: n.key, url: n.url || "/" });

let running = false;
// One pass: returns what happened, for the log and the tests: [{ key, sent, claimed, devices }] or { skipped }.
export async function check(now = new Date(), send = attempt, env = process.env, cfg = SEASONS) {
  if (!armed(env)) return { skipped: "not the live site" };
  const list = due(now, cfg);
  if (!list.length) return { skipped: "nothing due" };
  if (running) return { skipped: "already running" };
  running = true;
  try {
    const out = [];
    for (const n of list) {
      const { rows: subs } = await query(`select id, endpoint, p256dh, auth, origin from push_subs s
        where not exists (select 1 from meta where key = 'push_' || $1 || '_' || s.id) order by id`, [n.key]);
      const r = await deliver(`season:${n.key}`, subs, message(n), { until: new Date(n.to), now, send });
      if (r.claimed) console.log(`Seasonal notification ${n.key}: accepted for ${r.accepted} of ${r.claimed} new devices`
        + `${r.retry ? `, ${r.retry} to retry` : ""}${r.failed + r.gone + r.unknown ? `, ${r.failed + r.gone + r.unknown} not sent` : ""}`
        + ` (${r.devices} devices in all).`);
      out.push({ key: n.key, sent: r.accepted, claimed: r.claimed, devices: r.devices, retry: r.retry });
    }
    return out;
  } finally { running = false; }
}

// A clock comparison once a minute while any notification is still ahead; stops for good after the last one's day.
// During a notification's day: a pass at the first minute, then every 10 minutes for devices that turn them on later.
export function start(cfg = SEASONS) {
  const ahead = schedule(cfg).filter((n) => n.enabled && Date.now() < n.to);
  if (!armed(process.env)) {
    if (ahead.length) console.log("Seasonal notifications: off on this server (only the live site sends them; SEASON_PUSH=off also stops them).");
    return;
  }
  const last = Math.max(0, ...schedule(cfg).filter((n) => n.enabled).map((n) => n.to));
  if (Date.now() >= last) return;
  // one line in the deploy's log, so the schedule can be checked without sending anything
  const tz = cfg.timeZone || "America/Indiana/Indianapolis", when = (t) => new Date(t).toLocaleString("en-US", { timeZone: tz, dateStyle: "medium", timeStyle: "short" });
  console.log(`Seasonal notifications: on. ${ahead.map((n) => `${n.key} ${when(n.from)} to ${when(n.to)}`).join("; ")} (${tz}).`);
  let lastPass = 0;
  const timer = setInterval(() => {
    if (Date.now() >= last) return clearInterval(timer);
    const now = Date.now(), list = due(now, cfg);
    if (!list.length) return; // no database work outside a notification's day
    // the first minute of a notification's day always gets a pass; otherwise every 10 minutes
    if (now - lastPass < 10 * 60_000 && !list.some((n) => now - n.from < 60_000)) return;
    lastPass = now;
    check().catch((e) => console.error("Seasonal notification failed:", e));
  }, 60_000);
  timer.unref?.();
  if (due(Date.now(), cfg).length) { lastPass = Date.now(); check().catch((e) => console.error("Seasonal notification failed:", e)); }
}

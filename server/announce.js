// One-time announcements (announce-config.js): each goes to every device with notifications on, at most once per
// device, only between its `at` and `until`, and only from the live site. They reuse the seasonal notifications'
// delivery (delivery.js: claimed per device before sending, bounded retries, never twice), under their own keys
// ("announce:<id>") and their own switch (ANNOUNCE_PUSH), so they never mix with the seasonal ones.
import { query } from "./db.js";
import { attempt } from "./push.js";
import { deliver } from "./delivery.js";
import { ANNOUNCEMENTS } from "./announce-config.js";

const liveSite = (env) => (env.RAILWAY_ENVIRONMENT_NAME || env.RAILWAY_ENVIRONMENT || "") === "production";

export function armed(env = process.env) {
  const flag = (env.ANNOUNCE_PUSH || "").trim().toLowerCase();
  if (flag === "off") return false;
  if (flag === "on") return true;
  return liveSite(env);
}

export const schedule = (cfg = ANNOUNCEMENTS) => (cfg.list || []).map((n) => ({
  ...n, enabled: n.enabled === true, from: Date.parse(n.at), to: Date.parse(n.until), key: `announce:${n.id}`,
}));
export const due = (now = Date.now(), cfg = ANNOUNCEMENTS) => schedule(cfg).filter((n) => n.enabled && +now >= n.from && +now < n.to);
export const message = (n) => ({ event: "announce", title: n.title, body: n.body, tag: n.key, url: n.url || "/" });

let running = false;
// One pass: [{ key, sent, claimed, devices }] or { skipped }.
export async function check(now = new Date(), send = attempt, env = process.env, cfg = ANNOUNCEMENTS) {
  if (!armed(env)) return { skipped: "not the live site" };
  const list = due(now, cfg);
  if (!list.length) return { skipped: "nothing due" };
  if (running) return { skipped: "already running" };
  running = true;
  try {
    const out = [];
    for (const n of list) {
      const { rows: subs } = await query("select id, endpoint, p256dh, auth, origin from push_subs order by id");
      const r = await deliver(n.key, subs, message(n), { until: new Date(n.to), now, send });
      if (r.claimed) console.log(`Announcement ${n.id}: accepted for ${r.accepted} of ${r.claimed} new devices (${r.devices} devices in all).`);
      out.push({ key: n.key, sent: r.accepted, claimed: r.claimed, devices: r.devices, retry: r.retry });
    }
    return out;
  } finally { running = false; }
}

// A clock comparison once a minute while an enabled announcement is still ahead; nothing at all otherwise.
export function start(cfg = ANNOUNCEMENTS) {
  const ahead = schedule(cfg).filter((n) => n.enabled && Date.now() < n.to);
  if (!ahead.length) return; // the usual case: nothing enabled, so not even a timer
  const tz = cfg.timeZone, when = (t) => new Date(t).toLocaleString("en-US", { timeZone: tz, dateStyle: "medium", timeStyle: "short" });
  if (!armed(process.env)) return console.log(`Announcements: off on this server (only the live site sends them; ANNOUNCE_PUSH=off also stops them).`);
  console.log(`Announcements: on. ${ahead.map((n) => `${n.id} ${when(n.from)} to ${when(n.to)}`).join("; ")} (${tz}).`);
  let lastPass = 0;
  const last = Math.max(...ahead.map((n) => n.to));
  const tick = () => {
    const now = Date.now();
    if (now >= last) return clearInterval(timer);
    const list = due(now, cfg);
    if (!list.length) return;
    if (now - lastPass < 10 * 60_000 && !list.some((n) => now - n.from < 60_000)) return;
    lastPass = now;
    check().catch((e) => console.error("Announcement failed:", e));
  };
  const timer = setInterval(tick, 60_000);
  timer.unref?.();
  tick();
}

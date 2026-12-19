// Store Wrapped on the server: what the page is told, the one release notification, and the developer preview key.
// Everything about dates, the year and the wording lives in wrapped-config.js. See WRAPPED.md.
//
// Release notification: sent once per edition to every device with notifications on, whatever they chose in the
// logo menu. Tapping it opens that person's Wrapped (/?wrapped=YEAR&person=…); after Wrapped expires the same link
// just opens the site.
//  - Only on the live site: Railway's production environment (RAILWAY_ENVIRONMENT_NAME = production), never on a
//    computer, in tests or in a Railway preview. WRAPPED_PUSH=off turns it off; WRAPPED_PUSH=on forces it on.
//  - Only while Wrapped is on, and only between the config's hours, so a late-night deploy waits for the morning.
//  - Once per edition, ever: the year is claimed in the meta table (key wrapped_push_<year>) before anything is sent,
//    in one statement, so a restart, a redeploy or two servers running at once during a deploy can't send it twice.
//    If the server stops halfway through sending, the devices it hadn't reached don't get it (never twice beats
//    late). To send it again on purpose, delete that row.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { query } from "./db.js";
import { sendTo } from "./push.js";
import { localNow } from "./followups.js";
import { WRAPPED, active, forPage } from "./wrapped-config.js";

export { active };
const liveSite = (env) => (env.RAILWAY_ENVIRONMENT_NAME || env.RAILWAY_ENVIRONMENT || "") === "production";

export function armed(env = process.env, cfg = WRAPPED) {
  if (!cfg.notification?.enabled) return false;
  const flag = (env.WRAPPED_PUSH || "").trim().toLowerCase();
  if (flag === "off") return false;
  if (flag === "on") return true;
  return liveSite(env);
}

// May the notification go out at this moment? (Wrapped on, and inside the hours where the group lives)
export function sendable(now, cfg = WRAPPED) {
  if (!active(now, cfg)) return false;
  if (cfg.notification.sendNow) return true;
  const h = Number(localNow(new Date(+now), cfg.timeZone).time.slice(0, 2));
  return h >= cfg.notification.fromHour && h < cfg.notification.untilHour;
}

export const message = (person, cfg = WRAPPED) => ({
  event: "wrapped",
  title: cfg.notification.title.replaceAll("{year}", cfg.year),
  body: cfg.notification.body.replaceAll("{year}", cfg.year),
  tag: `wrapped-${cfg.year}`,
  url: `/?wrapped=${cfg.year}` + (person ? `&person=${encodeURIComponent(person)}` : ""),
});

let running = false;
// Returns what happened, for the log and the tests: { year, sent, devices } or { skipped: reason }.
export async function check(now = new Date(), send = sendTo, env = process.env, cfg = WRAPPED) {
  if (!armed(env, cfg)) return { skipped: "not the live site" };
  if (!sendable(now, cfg)) return { skipped: "outside the release window" };
  if (running) return { skipped: "already running" };
  running = true;
  try {
    const round = cfg.notification.round || 1; // bump to send it once more on purpose
    const key = `wrapped_push_${cfg.year}` + (round > 1 ? `_${round}` : "");
    const { rows: claimed } = await query("insert into meta (key, value) values ($1, $2) on conflict (key) do nothing returning key",
      [key, JSON.stringify({ claimed: new Date(+now).toISOString() })]);
    if (!claimed.length) return { skipped: "already sent" };
    const { rows: subs } = await query("select id, endpoint, p256dh, auth, origin, person from push_subs order by id");
    const results = await Promise.all(subs.map((s) => send(s, message(s.person, cfg)).catch(() => false)));
    const sent = results.filter(Boolean).length;
    await query("update meta set value = $2 where key = $1", [key, JSON.stringify({ claimed: new Date(+now).toISOString(), devices: subs.length, sent })]);
    console.log(`Store Wrapped ${cfg.year}: release notification sent to ${sent} of ${subs.length} devices.`);
    return { year: cfg.year, sent, devices: subs.length };
  } finally { running = false; }
}

// Checks every 5 minutes while Wrapped is on, and stops for good once it has expired (or once it's been sent).
// When Wrapped is off nothing runs at all and nothing touches the database.
export function start(cfg = WRAPPED) {
  if (!armed(process.env, cfg)) return;
  if (Date.now() >= Date.parse(cfg.expires) || !cfg.enabled) return;
  let timer = null;
  const tick = async () => {
    if (Date.now() >= Date.parse(cfg.expires)) return clearInterval(timer);
    const r = await check().catch((e) => { console.error("Wrapped release notification failed:", e); return {}; });
    if (r.sent !== undefined || r.skipped === "already sent") clearInterval(timer);
  };
  timer = setInterval(tick, 5 * 60_000); timer.unref?.();
  tick();
}

/* ---------------- the page ---------------- */
// Wrapped's files in public/wrapped/ with their versions (js and css, and the cutout photos: dropping
// art/NAME.webp in is enough for the slides to use it in place of the drawn sticker).
export function assetList(dir, version) {
  if (!fs.existsSync(dir)) return {};
  const art = path.join(dir, "art");
  return Object.fromEntries([
    ...fs.readdirSync(dir).filter((f) => /^[\w-]+\.(js|css)$/.test(f)),
    ...(fs.existsSync(art) ? fs.readdirSync(art).filter((f) => /^[\w-]+\.webp$/.test(f)).map((f) => "art/" + f) : []),
  ].sort().map((f) => [f, version("wrapped/" + f)]));
}
// What goes into the page: Wrapped's config and file list while it's on; nothing at all otherwise.
export function pageTag(now, assets, cfg = WRAPPED) {
  if (!active(now, cfg)) return "";
  return `<script type="application/json" id="wrappedConfig">${JSON.stringify({ ...forPage(cfg), assets }).replace(/</g, "\\u003c")}</script>`;
}

/* ---------------- developer preview ---------------- */
// /?wrapped-dev asks for the key and opens the preview, on or off season. Needs WRAPPED_PREVIEW_KEY on the live site; anywhere else
// (your computer) it works without one.
export function previewAllowed(key, env = process.env) {
  const want = (env.WRAPPED_PREVIEW_KEY || "").trim();
  if (!want) return !liveSite(env) && !Object.keys(env).some((k) => k.startsWith("RAILWAY_"));
  const a = Buffer.from(String(key || "")), b = Buffer.from(want);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
// At most 10 wrong keys per address in 10 minutes (and 50 in all), so the key can't be guessed by trying.
const tries = new Map();
export function tooManyTries(ip, now = Date.now()) {
  for (const [k, t] of tries) if (now - t.at > 10 * 60e3) tries.delete(k);
  const all = [...tries.values()].reduce((a, t) => a + t.n, 0);
  return (tries.get(ip)?.n || 0) >= 10 || all >= 50;
}
export function wrongKey(ip, now = Date.now()) {
  const t = tries.get(ip);
  if (t) t.n++; else tries.set(ip, { n: 1, at: now });
}
export const previewConfig = (assets, cfg = WRAPPED) => ({ ...forPage(cfg), assets, preview: true });

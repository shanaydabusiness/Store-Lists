// Live tracking, from Ship24 (docs.ship24.com). On only when SHIP24_API_KEY is set. A number is charged once, when its
// tracker is made; looking at it again is free. Only the tracking number is sent: never who it's for or which order.
const BASE = (process.env.TRACKING_URL || "https://api.ship24.com").replace(/\/+$/, ""); // TRACKING_URL: a stand-in, for tests
const KEY = () => (process.env.SHIP24_API_KEY || "").trim();
export const enabled = () => !!KEY();

// why: "quota" (this month's packages are used up), "key" (the key was refused), "number" (not one it accepts),
// "gone" (the tracker no longer exists), "busy" (try again soon)
export class TrackingError extends Error { constructor(why, message, after) { super(message || why); this.why = why; this.after = after; } }

const STATES = { pending: "pending", info_received: "label", in_transit: "moving", out_for_delivery: "out",
  failed_attempt: "attempt", available_for_pickup: "pickup", delivered: "delivered", exception: "problem" };
const NAMES = { "us-post": "USPS", usps: "USPS", ups: "UPS", fedex: "FedEx", dhl: "DHL", ontrac: "OnTrac", lasership: "OnTrac" };
const nameOf = (code) => (!code ? "" : NAMES[code] || (/^(dhl|fedex|ups)-/.test(code) ? NAMES[code.split("-")[0]]
  : code.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ").slice(0, 40)));
// "2026-12-22T11:26:00-08:00" -> "2026-12-22T11:26": the time as the carrier wrote it
const local = (v) => (/^\d{4}-\d{2}-\d{2}/.test(v || "") ? v.slice(0, 16) : null);
const line = (v, max) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

// One of Ship24's "trackings" as what a package keeps
export function read(t) {
  const events = (t.events || []).map((e) => ({ at: local(e.occurrenceDatetime), t: line(e.status, 160), p: line(e.location, 80),
    s: STATES[e.statusMilestone] || "moving", o: e.order || 0 })).filter((e) => e.at)
    .sort((a, b) => b.at.localeCompare(a.at) || b.o - a.o).slice(0, 60).map(({ o, ...e }) => e);
  const d = t.shipment?.delivery || {}, by = local(d.courierEstimatedDeliveryDate?.to) || local(d.courierEstimatedDeliveryDate?.from);
  const eta = by || local(d.estimatedDeliveryDate), time = by?.slice(11) || "";
  const state = STATES[t.shipment?.statusMilestone] || "pending";
  const done = state === "delivered" ? (events.find((e) => e.s === "delivered") || events[0])?.at : null;
  return { trackerId: t.tracker?.trackerId || null, state, events, carrier: nameOf((t.events || []).find((e) => e.courierCode)?.courierCode),
    etaOn: eta?.slice(0, 10) || null, etaBy: time && time !== "00:00" && time !== "23:59" ? time : null,
    deliveredOn: done?.slice(0, 10) || null, deliveredAt: done && done.length > 10 && !done.endsWith("T00:00") ? done.slice(11) : null };
}

async function call(method, path, body) {
  let res, json;
  try {
    // the very first look can take up to a minute, while Ship24 asks the carrier
    res = await fetch(BASE + path, { method, signal: AbortSignal.timeout(75_000), body: body && JSON.stringify(body),
      headers: { authorization: `Bearer ${KEY()}`, accept: "application/json", ...(body ? { "content-type": "application/json; charset=utf-8" } : {}) } });
    json = await res.json().catch(() => null);
  } catch (e) { throw new TrackingError("busy", e.message); }
  if (res.ok) {
    const t = json?.data?.trackings?.[0];
    if (!t) throw new TrackingError("busy", "no tracking in the answer");
    return read(t);
  }
  const code = json?.errors?.[0]?.code || "", msg = `${res.status} ${code} ${line(json?.errors?.[0]?.message, 160)}`;
  if (code === "quota_limit_reached") throw new TrackingError("quota", msg);
  if (res.status === 401 || res.status === 403 || res.status === 422) throw new TrackingError("key", msg);
  if (res.status === 404) throw new TrackingError("gone", msg);
  if (res.status === 400) throw new TrackingError("number", msg);
  throw new TrackingError("busy", msg, Number(res.headers.get("retry-after")) * 1000 || undefined);
}

// Look a package up. The first time makes its tracker (the same number again never makes a second one).
export const look = (p) => (p.tracker_id
  ? call("GET", `/public/v1/trackers/${encodeURIComponent(p.tracker_id)}/results`)
  : call("POST", "/public/v1/trackers/track", { trackingNumber: p.number }));

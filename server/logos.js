// Store logos, fetched from Google's favicon service and cached in the database.
import { query, toBuffer } from "./db.js";

const RETRY_FAILED_AFTER_DAYS = 7;

// "The North Face" -> "thenorthface.com" (only used when a store has no website saved)
export const guessDomain = (name) => name.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]/g, "") + ".com";

export const cleanDomain = (value) => {
  if (!value) return null;
  const v = String(value).trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[/?#]/)[0];
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(v) ? v : null;
};

function pngWidth(buf) {
  const isPng = buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47;
  return isPng ? buf.readUInt32BE(16) : null;
}

// Returns a logo, null when the site has no usable logo, or throws on network trouble (not cached).
async function fetchLogo(domain) {
  const res = await fetch(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`, {
    signal: AbortSignal.timeout(6000),
  });
  if (res.status === 404) return null; // unknown sites get a 404 + generic globe
  if (!res.ok) throw new Error(`logo service answered ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const width = pngWidth(buf);
  if (width !== null && width < 32) return null; // too blurry to be useful
  return { mime: res.headers.get("content-type") || "image/png", data: buf };
}

export async function logoForName(name) {
  const { rows } = await query("select domain from stores where lower(name) = lower($1)", [name]);
  const domain = cleanDomain(rows[0]?.domain) || guessDomain(name);

  const cached = await query("select mime, data, ok, fetched_at from logos where domain = $1", [domain]);
  const hit = cached.rows[0];
  const stale = hit && !hit.ok && Date.now() - new Date(hit.fetched_at).getTime() > RETRY_FAILED_AFTER_DAYS * 864e5;
  if (hit && !stale) return hit.ok ? { mime: hit.mime, data: toBuffer(hit.data) } : null;

  let logo;
  try { logo = await fetchLogo(domain); } catch { return null; } // try again next time
  await query(
    `insert into logos (domain, mime, data, ok, fetched_at) values ($1, $2, $3, $4, now())
     on conflict (domain) do update set mime = excluded.mime, data = excluded.data, ok = excluded.ok, fetched_at = now()`,
    [domain, logo?.mime ?? null, logo?.data ?? null, !!logo]
  );
  return logo;
}

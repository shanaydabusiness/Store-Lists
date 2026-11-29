// Fetch helper for URLs that come from users (link autofill, product images).
// Refuses private/internal addresses, follows at most a few redirects (re-checking each hop),
// and caps time and size, so the public server can't be used to probe internal networks.
import dns from "node:dns/promises";
import net from "node:net";

const MAX_REDIRECTS = 4;
const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 198 && (b === 18 || b === 19)) || a >= 224
    );
  }
  const v = ip.toLowerCase();
  if (v.startsWith("::ffff:")) return isPrivateIp(v.slice(7));
  return v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe8") ||
    v.startsWith("fe9") || v.startsWith("fea") || v.startsWith("feb") || v.startsWith("ff");
}

async function assertPublicUrl(raw) {
  let url;
  try { url = new URL(raw); } catch { throw new Error("That doesn't look like a link."); }
  if (!/^https?:$/.test(url.protocol)) throw new Error("Only http and https links work.");
  if (url.username || url.password) throw new Error("Links with passwords aren't supported.");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const addrs = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true }).catch(() => []);
  if (!addrs.length) throw new Error("Couldn't find that website.");
  if (addrs.some((a) => isPrivateIp(a.address))) throw new Error("That address isn't allowed.");
  return url;
}

export async function safeFetch(raw, { maxBytes = 2_000_000, timeoutMs = 8000, accept = "*/*" } = {}) {
  let url = await assertPublicUrl(raw);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const res = await fetch(url, {
        redirect: "manual",
        signal: ctrl.signal,
        headers: { "user-agent": BROWSER_UA, accept, "accept-language": "en-US,en;q=0.9" },
      });
      if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
        url = await assertPublicUrl(new URL(res.headers.get("location"), url).toString());
        continue;
      }
      if (!res.ok) throw new Error(`The site answered with an error (${res.status}).`);
      const len = Number(res.headers.get("content-length") || 0);
      if (len > maxBytes) throw new Error("That page is too large.");
      const chunks = [];
      let total = 0;
      for await (const chunk of res.body) {
        total += chunk.length;
        if (total > maxBytes) { ctrl.abort(); throw new Error("That page is too large."); }
        chunks.push(chunk);
      }
      return { url: url.toString(), status: res.status, type: res.headers.get("content-type") || "", body: Buffer.concat(chunks) };
    }
    throw new Error("Too many redirects.");
  } catch (err) {
    if (err.name === "AbortError") throw new Error("The site took too long to answer.");
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

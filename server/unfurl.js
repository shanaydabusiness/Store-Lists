// Link autofill: read a product page and pull out its name, price and main image.
// Uses the same data stores publish for Google and link previews (JSON-LD Product, Open Graph).
import { safeFetch } from "./safe-fetch.js";

const decode = (s) =>
  s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)));

function metaTags(html) {
  const out = {};
  for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
    const key = (tag.match(/\b(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i) || [])[1];
    const val = (tag.match(/\bcontent\s*=\s*["']([^"']*)["']/i) || [])[1];
    if (key && val != null && !(key.toLowerCase() in out)) out[key.toLowerCase()] = decode(val.trim());
  }
  return out;
}

function findProduct(node) {
  if (!node || typeof node !== "object") return null;
  if (Array.isArray(node)) { for (const n of node) { const p = findProduct(n); if (p) return p; } return null; }
  const type = [].concat(node["@type"] || []).map(String);
  if (type.some((t) => /^(Product|ProductGroup)$/i.test(t))) return node;
  return findProduct(node["@graph"]) || findProduct(node.mainEntity) || null;
}

function jsonLdProduct(html) {
  for (const m of html.matchAll(/<script[^>]+type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { const p = findProduct(JSON.parse(m[1].trim())); if (p) return p; } catch { /* ignore bad blocks */ }
  }
  return null;
}

const firstPrice = (offers) => {
  for (const o of [].concat(offers || [])) {
    const v = o?.price ?? o?.lowPrice ?? o?.priceSpecification?.price;
    const n = parseFloat(String(v ?? "").replace(/[^0-9.]/g, ""));
    if (n > 0) return n;
  }
  return null;
};
const firstImage = (img) => {
  const v = [].concat(img || [])[0];
  return typeof v === "string" ? v : v?.url || v?.contentUrl || null;
};

export function parseProductPage(html, pageUrl) {
  const meta = metaTags(html);
  const product = jsonLdProduct(html);
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1];

  let name = product?.name || meta["og:title"] || meta["twitter:title"] || (title && decode(title.trim())) || "";
  name = decode(String(name)).replace(/\s+/g, " ").trim();
  // drop " | Store" / " - Store" suffixes from page titles
  name = name.replace(/\s+[|–—-]\s+[^|–—-]{2,40}$/, "").trim().slice(0, 120);

  const price =
    firstPrice(product?.offers) || firstPrice(product?.hasVariant?.map?.((v) => v.offers).flat()) ||
    parseFloat(meta["product:price:amount"] || meta["og:price:amount"] || meta["twitter:data1"]?.replace(/[^0-9.]/g, "") || "") || null;

  let image = firstImage(product?.image) || meta["og:image:secure_url"] || meta["og:image"] || meta["twitter:image"] || null;
  if (image) { try { image = new URL(image, pageUrl).toString(); } catch { image = null; } }

  return { name: name || null, price: price && price < 100000 ? Math.round(price * 100) / 100 : null, image };
}

// Backup reader for stores that block plain requests or build the page with JavaScript.
// Only used when FIRECRAWL_API_KEY is set (Railway > service > Variables). Each read costs Firecrawl credits.
const FIRECRAWL_PROMPT =
  "This is a product page. Return the product name, the current price as a number (null if not shown) " +
  "and the absolute https URL of the main product image (null if none).";
async function readWithFirecrawl(url) {
  const key = process.env.FIRECRAWL_API_KEY;
  if (!key) return null;
  const res = await fetch("https://api.firecrawl.dev/v2/scrape", {
    method: "POST",
    signal: AbortSignal.timeout(45_000),
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      url,
      onlyMainContent: true,
      formats: [{
        type: "json",
        prompt: FIRECRAWL_PROMPT,
        schema: {
          type: "object",
          properties: { name: { type: "string" }, price: { type: ["number", "null"] }, image: { type: ["string", "null"] } },
          required: ["name"],
        },
      }],
    }),
  }).catch(() => null);
  if (!res?.ok) return null;
  const { data } = await res.json().catch(() => ({}));
  if (!data) return null;
  const j = data.json || {}, m = data.metadata || {};
  if (Number(m.statusCode) >= 400) return null;
  const first = (v) => (Array.isArray(v) ? v[0] : v);
  const name = String(j.name || first(m.ogTitle) || first(m.title) || "").replace(/\s+[|–—-]\s+[^|–—-]{2,40}$/, "").trim().slice(0, 120);
  const price = parseFloat(String(j.price ?? "").replace(/[^0-9.]/g, ""));
  const image = [j.image, first(m.ogImage)].find((u) => typeof u === "string" && /^https:\/\//.test(u)) || null;
  return { name: name || null, price: price > 0 && price < 100000 ? Math.round(price * 100) / 100 : null, image, url: first(m.url) || url };
}

export async function unfurl(url) {
  let info = null, finalUrl = url, directError = null;
  try {
    const page = await safeFetch(url, { accept: "text/html,application/xhtml+xml" });
    if (!/html/i.test(page.type)) throw new Error("That link isn't a web page.");
    info = parseProductPage(page.body.toString("utf8"), page.url);
    finalUrl = page.url;
  } catch (err) { directError = err; }
  // Fill in what the page itself didn't give us
  if (!info?.name || !info?.price || !info?.image) {
    const fc = await readWithFirecrawl(finalUrl);
    if (fc) info = { name: info?.name || fc.name, price: info?.price || fc.price, image: info?.image || fc.image };
  }
  if (!info) throw directError || new Error("Couldn't read that link.");
  let image = null;
  if (info.image) {
    try {
      const img = await safeFetch(info.image, { maxBytes: 3_000_000, accept: "image/*" });
      const mime = img.type.split(";")[0].trim();
      if (/^image\/(jpeg|png|webp|gif|avif)$/.test(mime)) image = { mime, data: img.body };
    } catch { /* the page worked, the image didn't: return what we have */ }
  }
  return { finalUrl, name: info.name, price: info.price, image };
}

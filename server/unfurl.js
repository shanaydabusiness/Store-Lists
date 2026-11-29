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

export async function unfurl(url) {
  const page = await safeFetch(url, { accept: "text/html,application/xhtml+xml" });
  if (!/html/i.test(page.type)) throw new Error("That link isn't a web page.");
  const info = parseProductPage(page.body.toString("utf8"), page.url);
  let image = null;
  if (info.image) {
    try {
      const img = await safeFetch(info.image, { maxBytes: 3_000_000, accept: "image/*" });
      const mime = img.type.split(";")[0].trim();
      if (/^image\/(jpeg|png|webp|gif|avif)$/.test(mime)) image = { mime, data: img.body };
    } catch { /* the page worked, the image didn't: return what we have */ }
  }
  return { finalUrl: page.url, name: info.name, price: info.price, image };
}

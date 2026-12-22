// Profile pictures and banners: what the server accepts. The app crops and shrinks a photo on the device first
// (public/profile-edit.js); this checks the result again from its bytes, never from what the request says it is.
//
// - JPEG or WebP only, recognised from the file's own first bytes.
// - Exactly the saved size (picture 512 × 512, banner 1500 × 500: public/cosmetics.js), read from the image itself.
// - At most 300 KB (picture) or 600 KB (banner).
// - Metadata is removed: a JPEG's EXIF (which can hold where a photo was taken), XMP, comments and other APP
//   sections; a WebP's EXIF and XMP chunks. Animated WebP is refused.
import "../public/cosmetics.js";

const { IMAGES } = globalThis.Cosmetics;
export class ImageError extends Error {}
const fail = (m) => { throw new ImageError(m); };

// "data:image/webp;base64,…" → Buffer (the app sends images this way, inside the profile's JSON)
export function fromDataUrl(s) {
  const m = /^data:image\/(jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(typeof s === "string" ? s : "");
  if (!m) fail("That image couldn't be read. Try another photo.");
  return Buffer.from(m[2], "base64");
}

export function inspect(buf) {
  if (buf.length > 12 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return jpeg(buf);
  if (buf.length > 30 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return webp(buf);
  fail("That isn't a JPEG or WebP image.");
}

// Check one image for a slot ("picture" or "banner"); returns { mime, data } with its metadata removed
export function accept(slot, dataUrl) {
  const spec = IMAGES[slot] || fail("Unknown image.");
  const raw = fromDataUrl(dataUrl);
  if (raw.length > spec.maxBytes) fail(`That ${slot} is too large (${Math.round(raw.length / 1024)} KB; at most ${spec.maxBytes / 1024} KB).`);
  const img = inspect(raw);
  if (img.w !== spec.w || img.h !== spec.h) fail(`A ${slot} must be ${spec.w} × ${spec.h} (this one is ${img.w} × ${img.h}).`);
  return { mime: img.mime, data: img.data };
}

/* ---------------- JPEG ---------------- */
const SOF = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);
function jpeg(buf) {
  const keep = [buf.subarray(0, 2)];
  let i = 2, w = 0, h = 0;
  while (i < buf.length) {
    if (buf[i] !== 0xff) fail("That JPEG is damaged.");
    const marker = buf[i + 1];
    if (marker === 0xff) { i++; continue; }                      // fill byte
    if (marker === 0xd9) { keep.push(buf.subarray(i, i + 2)); break; }
    if (marker >= 0xd0 && marker <= 0xd7) { keep.push(buf.subarray(i, i + 2)); i += 2; continue; }
    if (i + 4 > buf.length) fail("That JPEG is damaged.");
    const len = buf.readUInt16BE(i + 2);
    if (len < 2 || i + 2 + len > buf.length) fail("That JPEG is damaged.");
    const seg = buf.subarray(i, i + 2 + len);
    if (SOF.has(marker)) { h = buf.readUInt16BE(i + 5); w = buf.readUInt16BE(i + 7); }
    // APP1–APP15 (EXIF, XMP, …) and comments are dropped; APP0 (JFIF) and the image itself are kept
    if (!((marker >= 0xe1 && marker <= 0xef) || marker === 0xfe)) keep.push(seg);
    i += 2 + len;
    if (marker === 0xda) { keep.push(buf.subarray(i)); break; } // the image data runs to the end
  }
  if (!w || !h) fail("That JPEG has no image in it.");
  return { mime: "image/jpeg", w, h, data: Buffer.concat(keep) };
}

/* ---------------- WebP ---------------- */
function webp(buf) {
  const end = Math.min(buf.length, 8 + buf.readUInt32LE(4));
  const chunks = [];
  for (let i = 12; i + 8 <= end;) {
    const type = buf.toString("ascii", i, i + 4), size = buf.readUInt32LE(i + 4), next = i + 8 + size + (size & 1);
    if (i + 8 + size > end) fail("That WebP is damaged.");
    chunks.push({ type, body: buf.subarray(i + 8, i + 8 + size), raw: buf.subarray(i, Math.min(next, end)) });
    i = next;
  }
  let w = 0, h = 0;
  const x = chunks.find((c) => c.type === "VP8X"), vp8 = chunks.find((c) => c.type === "VP8 "), vp8l = chunks.find((c) => c.type === "VP8L");
  if (x) {
    if (x.body[0] & 0x02 || chunks.some((c) => c.type === "ANIM" || c.type === "ANMF")) fail("Animated images can't be used.");
    w = 1 + x.body.readUIntLE(4, 3); h = 1 + x.body.readUIntLE(7, 3);
  } else if (vp8) {
    const b = vp8.body;
    if (b[3] !== 0x9d || b[4] !== 0x01 || b[5] !== 0x2a) fail("That WebP is damaged.");
    w = b.readUInt16LE(6) & 0x3fff; h = b.readUInt16LE(8) & 0x3fff;
  } else if (vp8l) {
    const b = vp8l.body;
    if (b[0] !== 0x2f) fail("That WebP is damaged.");
    const bits = b.readUInt32LE(1); w = (bits & 0x3fff) + 1; h = ((bits >> 14) & 0x3fff) + 1;
  }
  if (!w || !h || !(vp8 || vp8l)) fail("That WebP has no image in it.");
  // Drop EXIF and XMP, and say so in the VP8X flags
  const kept = chunks.filter((c) => c.type !== "EXIF" && c.type !== "XMP ");
  const parts = kept.map((c) => {
    if (c.type !== "VP8X") return c.raw;
    const r = Buffer.from(c.raw); r[8] &= ~(0x08 | 0x04); return r;
  });
  const body = Buffer.concat(parts), head = Buffer.alloc(12);
  head.write("RIFF", 0, "ascii"); head.writeUInt32LE(body.length + 4, 4); head.write("WEBP", 8, "ascii");
  return { mime: "image/webp", w, h, data: Buffer.concat([head, body]) };
}

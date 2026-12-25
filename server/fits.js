// Fits: outfits saved in Up Next, with where to buy each piece. Finding the products is in fit-finder.js; the page is
// public/fits.js. Like the lists, everyone sees every fit. See FITS.md for the keys, limits and costs.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { query, tx, toBuffer } from "./db.js";
import { safeFetch } from "./safe-fetch.js";
import { unfurl } from "./unfurl.js";
import { can } from "./access.js";
import * as finder from "./fit-finder.js";

const here = path.dirname(fileURLToPath(import.meta.url));
// Paid lookups a day (reading a photo, searching again): each person, and everyone together
const EACH = Number(process.env.FITS_PER_PERSON) || 10, ALL = Number(process.env.FITS_PER_DAY) || 40;
const FRESH_DAYS = 30; // product details older than this are looked up again when the fit is opened
const MAX_PIECES = 10;

const obj = (v) => (typeof v === "string" ? JSON.parse(v) : v);
async function stores(q = query) {
  const { rows } = await q("select s.name, s.domain, c.name as category from stores s join categories c on c.id = s.category_id");
  return finder.storeFinder(rows);
}
const pickCents = (options, pick) => { const o = options.find((x) => x.id === pick); return o ? Math.round(o.price * 100) : null; };

// For /api/state: every fit's card, no options
export async function cards() {
  const { rows } = await query(`select f.id, f.name, f.person, f.photo_id, count(p.id)::int as n, coalesce(sum(p.pick_cents), 0)::int as cents,
      count(*) filter (where p.state = 'finding')::int as finding
    from fits f left join fit_pieces p on p.fit_id = f.id group by f.id order by f.starter is not null, f.created_at desc, f.id desc`);
  return rows.map((f) => ({ id: f.id, name: f.name, by: f.person || undefined, photo: `/api/photos/${f.photo_id}`, n: f.n, total: f.cents / 100, finding: f.finding || undefined }));
}

async function full(fitId) {
  const { rows: [f] } = await query("select * from fits where id = $1", [fitId]);
  if (!f) return null;
  const { rows } = await query("select * from fit_pieces where fit_id = $1 order by id", [fitId]);
  const place = await stores();
  const pieces = rows.map((p) => {
    const options = obj(p.options).map((o) => { const w = place.of(o.domain); return { id: o.id, name: o.name, brand: o.brand, color: o.color, price: o.price, link: o.link, image: o.image, match: o.match, store: w.store, listed: w.listed }; });
    return { id: p.id, label: p.label, details: p.details, x: p.x ?? undefined, y: p.y ?? undefined, state: p.state, pick: p.pick || undefined, options,
      checked: p.checked_at ? new Date(p.checked_at).toISOString() : undefined };
  });
  return { id: f.id, name: f.name, by: f.person || undefined, link: f.link, starter: !!f.starter, photo: `/api/photos/${f.photo_id}`, pieces };
}

/* ---------------- finding, in the background ---------------- */
const photoOf = async (fitId) => {
  const { rows: [p] } = await query("select p.mime, p.data from photos p join fits f on f.photo_id = p.id where f.id = $1", [fitId]);
  return p ? { mime: p.mime, data: toBuffer(p.data) } : null;
};
// Looks up these pieces, each saved as soon as it's found. A piece that fails keeps what it had.
async function findPieces(fitId, ids) {
  const [img, place] = await Promise.all([photoOf(fitId), stores()]);
  const { rows } = await query("select id, label, details, seen, pick, chosen from fit_pieces where fit_id = $1 and id = any($2::int[])", [fitId, ids]);
  await Promise.all(rows.map(async (p) => {
    try {
      const options = await finder.find({ label: p.label, details: p.details, ...obj(p.seen) }, img, place);
      // a pick someone chose stays; otherwise the best match, which may be a new one
      const pick = p.chosen && options.some((o) => o.id === p.pick) ? p.pick : options[0]?.id || null;
      await query("update fit_pieces set options = $1, pick = $2, pick_cents = $3, state = 'done', checked_at = now() where id = $4",
        [JSON.stringify(options), pick, pickCents(options, pick), p.id]);
    } catch (err) {
      if (!(err instanceof finder.FinderError)) console.error("Fits: finding a piece failed:", err);
      await query("update fit_pieces set state = 'failed' where id = $1", [p.id]).catch(() => {});
    }
  }));
}
const startFinding = async (fitId, ids) => {
  await query("update fit_pieces set state = 'finding' where id = any($1::int[])", [ids]);
  findPieces(fitId, ids).catch(async (err) => {
    console.error("Fits: finding failed:", err);
    await query("update fit_pieces set state = 'failed' where state = 'finding' and id = any($1::int[])", [ids]).catch(() => {});
  });
};

/* ---------------- the photo behind a link ---------------- */
async function photoFrom(url) {
  let image = null;
  try {
    if (/(^|\.)tiktok\.com$/i.test(new URL(url).hostname)) {
      const r = await safeFetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`, { accept: "application/json" });
      const cover = JSON.parse(r.body.toString("utf8")).thumbnail_url;
      if (cover) { const i = await safeFetch(cover, { maxBytes: 4_000_000, accept: "image/*" }); image = { mime: i.type.split(";")[0].trim(), data: i.body }; }
    } else image = (await unfurl(url)).image;
  } catch { /* handled below */ }
  return image && /^image\/(jpeg|png|webp|gif)$/.test(image.mime) ? image : null;
}

/* ---------------- fits that come with the site ---------------- */
// server/starter-fits/<key>.json, with its photo <key>.jpg beside it. Each is added once; deleting one is for good.
// A higher "version" in the file refreshes the options and picks of one that's already there, once.
export async function addStarters(dir = path.join(here, "starter-fits")) {
  if (!fs.existsSync(dir)) return;
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort()) {
    const key = file.slice(0, -5), photo = path.join(dir, key + ".jpg");
    if (!fs.existsSync(photo)) continue;
    const s = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
    await tx(async (q) => {
      const { rows } = await q("insert into meta (key, value) values ($1, now()::text) on conflict (key) do nothing returning key", ["starter-fit:" + key]);
      if (s.version) {
        const { rows: [now] } = await q("insert into meta (key, value) values ($1, now()::text) on conflict (key) do nothing returning key", [`starter-fit:${key}:${s.version}`]);
        if (now && !rows.length) {
          for (const p of s.pieces) await q(`update fit_pieces set options = $1, pick = $2, pick_cents = $3, chosen = false, checked_at = $4
            where label = $5 and fit_id in (select id from fits where starter = $6)`, [JSON.stringify(p.options), p.options[0].id, pickCents(p.options, p.options[0].id), s.checked, p.label, key]);
          console.log(`Refreshed a starter fit: ${s.name}`);
        }
      }
      if (!rows.length) return;
      const { rows: [ph] } = await q("insert into photos (mime, data) values ('image/jpeg', $1) returning id", [fs.readFileSync(photo)]);
      const { rows: [f] } = await q("insert into fits (name, photo_id, starter) values ($1, $2, $3) returning id", [s.name, ph.id, key]);
      for (const p of s.pieces) {
        await q(`insert into fit_pieces (fit_id, label, details, seen, x, y, options, pick, pick_cents, checked_at) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
          [f.id, p.label, p.details, JSON.stringify(p.seen), p.x, p.y, JSON.stringify(p.options), p.options[0].id, pickCents(p.options, p.options[0].id), s.checked]);
      }
      console.log(`Added a starter fit: ${s.name}`);
    });
  }
}
// A restart stops any search that was running
export const start = () => query("update fit_pieces set state = 'failed' where state = 'finding'");
export const prune = () => query("delete from fit_uses where created_at < now() - interval '2 days'");

/* ---------------- routes ---------------- */
export function routes(app, { HttpError, bad, id, text, normalizeLink, savePhoto, person, actorName, logActivity }) {
  const gone = () => { throw new HttpError(404, "That fit no longer exists."); };
  const needFinder = () => { if (!finder.enabled()) throw new HttpError(503, "Finding outfits isn't switched on yet."); };
  // Takes one of today's lookups, or says there are none left
  async function use(req) {
    needFinder();
    const who = req.me?.name || (await actorName(req)) || "";
    await tx(async (q) => {
      await q("lock table fit_uses in exclusive mode"); // two at once can't both take the last one
      const { rows: [n] } = await q(`select count(*)::int as all, count(*) filter (where person = $1)::int as mine from fit_uses
        where created_at > now() - interval '24 hours'`, [who]);
      if (n.mine >= EACH) throw new HttpError(429, `You've used your ${EACH} outfit searches for today. Try again tomorrow.`);
      if (n.all >= ALL) throw new HttpError(429, "Everyone's outfit searches for today are used up. Try again tomorrow.");
      await q("insert into fit_uses (person) values ($1)", [who]);
    });
  }
  const finding = (fn) => async (req, res) => {
    try { await fn(req, res); } catch (err) { if (err instanceof finder.FinderError) throw new HttpError(502, err.message); throw err; }
  };
  const image = (d) => {
    const m = /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(d || "");
    return m ? { mime: m[1], data: Buffer.from(m[2], "base64") } : bad("That photo couldn't be read.");
  };
  // Starter fits are the site's own: only the owner changes or deletes them
  async function mayChange(req, fitId) {
    const { rows: [f] } = await query("select starter from fits where id = $1", [fitId]);
    if (!f) gone();
    if (f.starter && req.me?.role !== "owner") throw new HttpError(403, "Only the owner can change this one.");
  }
  const pieceOf = async (v) => {
    const { rows: [p] } = await query("select id, fit_id, options, seen, state from fit_pieces where id = $1", [id(v)]);
    return p || gone();
  };

  // Step 1: a photo (or the picture behind a link) → its pieces. Nothing is saved yet.
  app.post("/api/fits/read", finding(async (req, res) => {
    needFinder();
    let img;
    if (req.body.photoData) img = image(req.body.photoData);
    else {
      img = await photoFrom(normalizeLink(text(req.body.url, "Link", 2000)));
      if (!img) throw new HttpError(422, "Couldn't get a picture from that link. Take a screenshot and add that instead.");
    }
    await use(req);
    const out = await finder.read(img);
    res.json({ ...out, pieces: out.pieces.slice(0, MAX_PIECES), photo: req.body.photoData ? undefined : `data:${img.mime};base64,${img.data.toString("base64")}` });
  }));

  // Step 2: save it, and look for every piece in the background
  app.post("/api/fits", async (req, res) => {
    needFinder();
    const b = req.body, name = text(b.name, "Name", 60), link = normalizeLink(b.link);
    if (link.length > 2000) bad("Link is too long.");
    if (!Array.isArray(b.pieces) || !b.pieces.length) bad("Pick at least one piece.");
    if (b.pieces.length > MAX_PIECES) bad(`That's more than ${MAX_PIECES} pieces.`);
    const pct = (v) => (Number.isFinite(v) && v >= 0 && v <= 100 ? v : null);
    const opt = (v, max) => text(v, "Piece", max, { optional: true });
    const pieces = b.pieces.map((p) => {
      const label = text(p?.label, "Piece", 40), details = opt(p.details, 160);
      return { label, details, x: pct(p.x), y: pct(p.y), seen: { search: opt(p.search, 200) || label, brand: opt(p.brand, 60) || null, model: opt(p.model, 80) || null,
        gender: ["male", "female"].includes(p.gender) ? p.gender : "unisex" } };
    });
    const who = b.person ? await person(b.person) : await actorName(req);
    if (!who) bad("Pick who you are first.");
    const made = await tx(async (q) => {
      const photoId = await savePhoto(q, b.photoData);
      const { rows: [f] } = await q("insert into fits (name, person, photo_id, link) values ($1, $2, $3, $4) returning id", [name, who, photoId, link]);
      const ids = [];
      for (const p of pieces) {
        const { rows: [r] } = await q("insert into fit_pieces (fit_id, label, details, seen, x, y, state) values ($1, $2, $3, $4, $5, $6, 'finding') returning id",
          [f.id, p.label, p.details, JSON.stringify(p.seen), p.x, p.y]);
        ids.push(r.id);
      }
      return { id: f.id, ids };
    });
    await startFinding(made.id, made.ids);
    res.status(201).json({ id: made.id });
  });

  app.get("/api/fits/:id", async (req, res) => {
    const fitId = id(req.params.id), f = (await full(fitId)) || gone();
    const old = Date.now() - FRESH_DAYS * 864e5;
    const stale = finder.enabled() ? f.pieces.filter((p) => p.state === "done" && p.checked && Date.parse(p.checked) < old) : [];
    if (stale.length) { await startFinding(fitId, stale.map((p) => p.id)); stale.forEach((p) => { p.state = "finding"; }); }
    res.set("cache-control", "no-store").json(f);
  });

  app.patch("/api/fits/:id", async (req, res) => {
    const fitId = id(req.params.id); await mayChange(req, fitId);
    await query("update fits set name = $1 where id = $2", [text(req.body.name, "Name", 60), fitId]);
    res.json({ ok: true });
  });
  app.delete("/api/fits/:id", async (req, res) => {
    if (!can(req, "fits.delete")) throw new HttpError(403, "Only the store owner can delete fits.");
    const fitId = id(req.params.id); await mayChange(req, fitId);
    await tx(async (q) => {
      const { rows: [f] } = await q("delete from fits where id = $1 returning photo_id", [fitId]);
      if (f) await q("delete from photos where id = $1", [f.photo_id]);
    });
    res.json({ ok: true });
  });
  // Look every piece up again: prices change and things sell out
  app.post("/api/fits/:id/again", async (req, res) => {
    const fitId = id(req.params.id);
    const { rows } = await query("select id, state from fit_pieces where fit_id = $1", [fitId]);
    if (!rows.length) gone();
    if (rows.some((p) => p.state === "finding")) return res.json({ ok: true });
    await use(req);
    await startFinding(fitId, rows.map((p) => p.id));
    res.json({ ok: true });
  });

  app.patch("/api/fit-pieces/:id", async (req, res) => {
    const p = await pieceOf(req.params.id), options = obj(p.options);
    const pick = String(req.body.pick || "");
    if (!options.some((o) => o.id === pick)) bad("That option is gone. Pick another.");
    await query("update fit_pieces set pick = $1, pick_cents = $2, chosen = true where id = $3", [pick, pickCents(options, pick), p.id]);
    res.json({ ok: true });
  });
  app.delete("/api/fit-pieces/:id", async (req, res) => {
    const p = await pieceOf(req.params.id); await mayChange(req, p.fit_id);
    const { rows } = await query("select 1 from fit_pieces where fit_id = $1 limit 2", [p.fit_id]);
    if (rows.length < 2) bad("That's the last piece. Delete the fit instead.");
    await query("delete from fit_pieces where id = $1", [p.id]);
    res.json({ ok: true });
  });
  // "Not right?": search again for one piece, with what the person adds
  app.post("/api/fit-pieces/:id/again", async (req, res) => {
    const p = await pieceOf(req.params.id);
    if (p.state === "finding") return res.json({ ok: true });
    const hint = text(req.body.hint, "Hint", 120, { optional: true });
    await use(req);
    if (hint) await query("update fit_pieces set seen = $1 where id = $2", [JSON.stringify({ ...obj(p.seen), hint }), p.id]);
    await startFinding(p.fit_id, [p.id]);
    res.json({ ok: true });
  });

  // Add picked pieces to someone's Up Next: each under its store, with its photo, price and link
  app.post("/api/fits/:id/add", async (req, res) => {
    const f = (await full(id(req.params.id))) || gone();
    const who = await person(req.body.person), by = await actorName(req);
    const wanted = Array.isArray(req.body.pieces) ? new Set(req.body.pieces.map(Number)) : null;
    const picks = f.pieces.filter((p) => !wanted || wanted.has(p.id)).map((p) => p.options.find((o) => o.id === p.pick)).filter(Boolean);
    if (!picks.length) bad("Nothing to add yet.");
    // the pictures, fetched before the transaction; one that can't be fetched is left out
    const images = await Promise.all(picks.map(async (o) => {
      if (!o.image) return null;
      try {
        const r = await safeFetch(o.image, { maxBytes: 3_000_000, accept: "image/*" }), mime = r.type.split(";")[0].trim();
        return /^image\/(jpeg|png|webp|gif|avif)$/.test(mime) ? { mime, data: r.body } : null;
      } catch { return null; }
    }));
    const out = await tx(async (q) => {
      const items = [], plans = []; let already = 0;
      for (const [i, o] of picks.entries()) {
        const { rows: [added] } = await q("insert into plans (store, person) values ($1, $2) on conflict (person, lower(store)) do nothing returning id", [o.store.slice(0, 60), who]);
        if (added) { plans.push(added.id); await logActivity(q, "next", by, { plan: added.id }); }
        const planId = added?.id || (await q("select id from plans where person = $1 and lower(store) = lower($2)", [who, o.store.slice(0, 60)])).rows[0].id;
        const { rows: have } = await q("select 1 from plan_items where plan_id = $1 and link = $2", [planId, o.link]);
        if (have.length) { already++; continue; }
        const photo = images[i] && (await q("insert into photos (mime, data) values ($1, $2) returning id", [images[i].mime, images[i].data])).rows[0].id;
        const { rows: [it] } = await q(`insert into plan_items (plan_id, name, details, price_cents, link, person, photo_id) values ($1, $2, $3, $4, $5, $6, $7) returning id`,
          [planId, o.name, [o.color, `from ${f.name}`].filter(Boolean).join(" · ").slice(0, 120), Math.round(o.price * 100), o.link, who, photo || null]);
        items.push(it.id);
      }
      return { items, plans, already };
    });
    res.status(201).json(out);
  });
}
export const enabled = finder.enabled;

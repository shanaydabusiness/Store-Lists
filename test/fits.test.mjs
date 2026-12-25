// Fits through the real server: starter fits, reading a photo, finding pieces, swapping, limits, adding to Up Next.
// Claude and the product search are stood in for by a small local server with made-up answers: nothing is paid for or
// sent anywhere. Throwaway database with made-up people (SEED=demo).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { product, storeFinder, bestFirst } from "../server/fit-finder.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-fits-"));
const KEY = "a-long-enough-recovery-key-123";
const PIXEL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
let p, port, fake, fakePort, asked = [], breakSearch = false, sellNothing = false;

const item = (id, title, domain, price, more = {}) => ({ id, title, brands: [{ id: "b", name: more.brand || "Shop" }], images: [{ url: `https://img.example/${id}.jpg`, is_main_image: true, alt_text: title }],
  gender: more.gender || "male", age: more.age || "adult", colors: [{ hex: "#1b2340" }], variants: { selected: [{ name: "Color", label: "Navy" }] },
  offers: [{ url: `https://buy.example/${id}`, domain, price: { price, currency: more.currency || "USD" }, availability: "InStock", condition: "new" }] });
const listShop = [
  item("a", "Navy Quarter-Zip", "jcrew.com", 118), item("b", "Navy Cotton Quarter-Zip", "gap.com", 40), item("c", "Navy Wool Quarter-Zip", "abercrombie.com", 85),
  item("d", "Boys' Quarter-Zip", "macys.com", 20), item("e", "Quarter-Zip", "ralphlauren.ca", 90), item("f", "Orange Tent", "macys.com", 60), item("g", "Factory Quarter-Zip", "factory.jcrew.com", 70)];
const elsewhere = [item("x", "Barbour Quarter-Zip", "barbour.com", 200, { brand: "Barbour" }), item("y", "Other Quarter-Zip", "ssense.com", 300)];

function claude(body) {
  const text = body.messages[0].content.find((c) => c.type === "text").text;
  if (!text.includes("Candidates:")) return { name: "Test look", pieces: [
    { label: "Quarter-zip", details: "Navy knit", search: "men's navy quarter-zip", brand: "Barbour", model: null, gender: "male", x: 50, y: 20 },
    { label: "Trousers", details: "Cream wool", search: "men's cream trousers", brand: null, model: null, gender: "male", x: 50, y: 60 }] };
  const n = [...text.matchAll(/^(\d+)\. (.*)$/gm)].filter((m) => !/Tent/.test(m[2])).map((m) => ({ n: +m[1], match: "exact", score: 90 }));
  return { matches: [...n, { n: 999, match: "close", score: 50 }] };
}
before(async () => {
  fake = http.createServer((req, res) => {
    let b = ""; req.on("data", (d) => (b += d)).on("end", () => {
      const body = JSON.parse(b || "{}"); asked.push({ url: req.url, body });
      const send = (s, j) => { res.writeHead(s, { "content-type": "application/json" }); res.end(JSON.stringify(j)); };
      if (req.url.startsWith("/v1/messages")) return send(200, { id: "m", type: "message", role: "assistant", model: body.model, content: [{ type: "text", text: JSON.stringify(claude(body)) }], stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } });
      if (breakSearch) return send(500, { success: false, error: "down" });
      const o = body.alexandria.options;
      send(200, { success: true, data: { alexandria: [{ provider: "channel3", data: { products: o.website_ids ? (sellNothing ? [] : listShop) : elsewhere } }] } });
    });
  });
  await new Promise((r) => fake.listen(0, "127.0.0.1", r)); fakePort = fake.address().port;
  port = await new Promise((resolve) => { const s = net.createServer().listen(0, "127.0.0.1", () => { const n = s.address().port; s.close(() => resolve(n)); }); });
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== "DATABASE_URL" && k !== "PRIVATE_ACCESS" && !k.startsWith("RAILWAY_") && !/^(ANTHROPIC|FIRECRAWL|FITS)_/.test(k)));
  p = spawn(process.execPath, ["server/index.js"], { cwd: root, stdio: ["ignore", "pipe", "pipe"], env: { ...env, PGLITE_DIR: dir, PORT: String(port), SEED: "demo", SEASON_PUSH: "off", WRAPPED_PUSH: "off",
    ANTHROPIC_API_KEY: "test", ANTHROPIC_BASE_URL: `http://127.0.0.1:${fakePort}`, FIRECRAWL_API_KEY: "test", FIRECRAWL_URL: `http://127.0.0.1:${fakePort}`, OWNER_RECOVERY_KEY: KEY, FITS_PER_PERSON: "5", FITS_PER_DAY: "7", NO_PROXY: "127.0.0.1" } });
  let log = "";
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("server didn't start:\n" + log)), 60000);
    const on = (d) => { log += d; if (log.includes("running on")) { clearTimeout(t); resolve(); } };
    p.stdout.on("data", on); p.stderr.on("data", on);
  });
});
after(async () => {
  if (p.exitCode === null) { const gone = new Promise((r) => p.once("exit", r)); p.kill("SIGTERM"); await Promise.race([gone, new Promise((r) => setTimeout(r, 7000))]); if (p.exitCode === null) p.kill("SIGKILL"); }
  fake.close(); fs.rmSync(dir, { recursive: true, force: true });
});
const call = async (method, url, body, who = "Maya") => {
  const r = await fetch(`http://127.0.0.1:${port}${url}`, { method, headers: { "x-person": who, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, json: await r.json().catch(() => null) };
};
const settled = async (id) => { for (let i = 0; i < 100; i++) { const { json } = await call("GET", `/api/fits/${id}`); if (!json.pieces.some((x) => x.state === "finding")) return json; await new Promise((r) => setTimeout(r, 50)); } throw new Error("still finding"); };
let fitId, read;

test("a photo is read into its pieces, and nothing is saved yet", async () => {
  const before = (await call("GET", "/api/state")).json;
  assert.equal(before.fitFinder, true);
  read = await call("POST", "/api/fits/read", { photoData: PIXEL });
  assert.equal(read.status, 200, JSON.stringify(read.json));
  assert.deepEqual(read.json.pieces.map((x) => x.label), ["Quarter-zip", "Trousers"]);
  assert.equal((await call("GET", "/api/state")).json.fits.length, before.fits.length);
  assert.equal((await call("POST", "/api/fits/read", { photoData: "nope" })).status, 400);
});

test("saving finds every piece from any store: the best match first, and a tie goes to stores on the list", async () => {
  const r = await call("POST", "/api/fits", { name: "Test look", photoData: PIXEL, person: "Maya", pieces: read.json.pieces });
  assert.equal(r.status, 201, JSON.stringify(r.json)); fitId = r.json.id;
  const f = await settled(fitId), [zip, pants] = f.pieces;
  assert.deepEqual(zip.options.map((o) => o.store), ["Barbour", "J.Crew", "Gap", "Abercrombie & Fitch", "J.Crew", "SSENSE"]);
  assert.deepEqual(zip.options.map((o) => o.listed), [false, true, true, true, true, false]);
  assert.equal(zip.pick, zip.options[0].id);
  assert.equal(zip.options[0].match, "exact");
  assert.ok(zip.options.slice(1).every((o) => o.match === "close"), "exact needs the brand seen in the photo");
  assert.deepEqual(pants.options.map((o) => o.store), ["J.Crew", "Gap", "Abercrombie & Fitch", "J.Crew", "Barbour", "SSENSE"]);
  const card = (await call("GET", "/api/state")).json.fits.find((x) => x.id === fitId);
  assert.deepEqual([card.n, card.total, card.by], [2, 318, "Maya"]);
});

test("a swap is saved and changes the total; an option that isn't there is refused", async () => {
  const f = await settled(fitId), piece = f.pieces[0], gap = piece.options.find((o) => o.store === "Gap");
  assert.equal((await call("PATCH", `/api/fit-pieces/${piece.id}`, { pick: gap.id })).status, 200);
  assert.equal((await call("PATCH", `/api/fit-pieces/${piece.id}`, { pick: "made-up" })).status, 400);
  assert.equal((await call("GET", "/api/state")).json.fits.find((x) => x.id === fitId).total, 158);
  // looking it up again keeps what someone chose, though it isn't the best match
  assert.equal((await call("POST", `/api/fit-pieces/${piece.id}/again`, {}, "Jules")).status, 200);
  assert.equal((await settled(fitId)).pieces[0].pick, gap.id);
});

test("adding to Up Next puts each piece under its store, once", async () => {
  const r = await call("POST", `/api/fits/${fitId}/add`, { person: "Theo" }, "Theo");
  assert.equal(r.status, 201, JSON.stringify(r.json)); assert.equal(r.json.items.length, 2);
  const mine = (await call("GET", "/api/state")).json.plans.filter((x) => x.person === "Theo" && r.json.plans.includes(x.id));
  assert.deepEqual(mine.map((x) => [x.store, x.items.length, x.items[0].price]).sort(), [["Gap", 1, 40], ["J.Crew", 1, 118]]);
  const again = await call("POST", `/api/fits/${fitId}/add`, { person: "Theo" }, "Theo");
  assert.deepEqual([again.json.items.length, again.json.already], [0, 2]);
  assert.equal((await call("POST", `/api/fits/${fitId}/add`, { person: "Nobody" })).status, 400);
});

test("with nothing at stores on the list, other stores are used", async () => {
  sellNothing = true;
  const f0 = await settled(fitId);
  assert.equal((await call("POST", `/api/fit-pieces/${f0.pieces[1].id}/again`, { hint: "wool" })).status, 200);
  const f = await settled(fitId); sellNothing = false;
  assert.deepEqual(f.pieces[1].options.map((o) => [o.store, o.listed]), [["Barbour", false], ["SSENSE", false]]);
  assert.equal(f.pieces[1].pick, f.pieces[1].options[0].id, "nobody chose the old pick, so the new best one takes over");
  assert.ok(asked.some((a) => a.body.alexandria?.options.query === "men's cream trousers, wool"), "the hint is searched for");
});

test("a search that fails keeps what was there", async () => {
  breakSearch = true;
  const was = (await settled(fitId)).pieces[0];
  await call("POST", `/api/fit-pieces/${was.id}/again`, {});
  const now = (await settled(fitId)).pieces[0]; breakSearch = false;
  assert.equal(now.state, "failed"); assert.deepEqual(now.options, was.options); assert.equal(now.pick, was.pick);
});

test("daily limits: each person's, then everyone's", async () => {
  const codes = []; for (let i = 0; i < 3; i++) codes.push((await call("POST", "/api/fits/read", { photoData: PIXEL })).status);
  assert.deepEqual(codes, [200, 200, 429]);
  assert.deepEqual([(await call("POST", "/api/fits/read", { photoData: PIXEL }, "Theo")).status, (await call("POST", "/api/fits/read", { photoData: PIXEL }, "Theo")).status], [200, 429]);
});

test("rename, remove a piece (not the last); only the owner deletes a fit, and its photo goes too", async () => {
  assert.equal((await call("PATCH", `/api/fits/${fitId}`, { name: "Renamed" })).status, 200);
  const f = await settled(fitId); assert.equal(f.name, "Renamed");
  assert.equal((await call("DELETE", `/api/fit-pieces/${f.pieces[1].id}`)).status, 200);
  assert.equal((await call("DELETE", `/api/fit-pieces/${f.pieces[0].id}`)).status, 400);
  // the fit is Maya's own, but without the owner's sign-in it stays
  assert.equal((await call("DELETE", `/api/fits/${fitId}`)).status, 403);
  assert.equal((await call("GET", `/api/fits/${fitId}`)).status, 200);
  const base = `http://127.0.0.1:${port}`, json = { "content-type": "application/json" };
  const signIn = await fetch(`${base}/api/auth/recover`, { method: "POST", headers: json, body: JSON.stringify({ key: KEY }) });
  assert.equal(signIn.status, 200);
  const cookie = signIn.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  assert.equal((await fetch(`${base}/api/fits/${fitId}`, { method: "DELETE", headers: { cookie } })).status, 200);
  assert.equal((await call("GET", `/api/fits/${fitId}`)).status, 404);
  assert.equal((await fetch(`http://127.0.0.1:${port}${f.photo}`)).status, 404);
});

test("starter fits: every one with a photo is there, and only the owner may change it", async () => {
  const sdir = path.join(root, "server", "starter-fits"), files = fs.readdirSync(sdir);
  for (const f of files.filter((x) => x.endsWith(".json"))) {
    const s = JSON.parse(fs.readFileSync(path.join(sdir, f), "utf8"));
    assert.ok(s.name && s.pieces.length); for (const x of s.pieces) for (const o of x.options) assert.ok(o.id && o.price > 0 && /^https:/.test(o.link) && /^https:/.test(o.image), `${f}: ${o.name}`);
  }
  const { fits } = (await call("GET", "/api/state")).json, n = files.filter((x) => x.endsWith(".jpg")).length;
  assert.equal(fits.length, n);
  if (n) { assert.equal((await call("DELETE", `/api/fits/${fits[0].id}`)).status, 403); assert.equal((await call("GET", `/api/fits/${fits[0].id}`)).json.starter, true); }
});

test("what counts as something people here can buy", () => {
  assert.equal(product(item("1", "Girls' Coat", "gap.com", 10), "female"), null);
  assert.equal(product(item("1", "Coat", "gap.com", 10, { gender: "female" }), "male"), null);
  for (const d of ["ralphlauren.ca", "ralphlauren.de", "oldnavy.gapcanada.ca", "ca.coach.com", "next.co.uk"]) assert.equal(product(item("1", "Coat", d, 10)), null, d);
  for (const d of ["calvinklein.us", "mnml.la", "www2.hm.com", "gap.com"]) assert.ok(product(item("1", "Coat", d, 10)), d);
  assert.equal(product(item("1", "Coat", "gap.com", 10, { currency: "CAD" })), null);
  const s = storeFinder([{ name: "Gap", domain: "gap.com", category: "Clothing" }, { name: "H&M", domain: "hm.com", category: "Clothing" }, { name: "Sony", domain: "sony.com", category: "Electronics & Tech" }]);
  assert.deepEqual(s.of("www2.hm.com"), { store: "H&M", listed: true });
  assert.deepEqual(s.of("oldnavy.gap.com"), { store: "Old Navy", listed: false });
  assert.deepEqual(s.domains, ["gap.com", "hm.com"]);
});

test("best first: how good, then how close; near-ties go to our stores, then the brand's own site, resellers last", () => {
  const o = (id, match, score, domain, listed = false) => ({ id, match, score, domain, listed, brand: "Barbour" });
  const order = bestFirst([o("similar", "similar", 99, "gap.com", true), o("ours-far", "close", 60, "gap.com", true), o("reseller", "close", 90, "cettire.com"),
    o("shop", "close", 90, "nordstrom.com"), o("own", "close", 90, "barbour.com"), o("ours", "close", 89, "jcrew.com", true), o("closest", "close", 97, "zappos.com"), o("exact", "exact", 80, "zappos.com")]);
  assert.deepEqual(order.map((x) => x.id), ["exact", "closest", "ours", "own", "shop", "reseller", "ours-far", "similar"]);
});

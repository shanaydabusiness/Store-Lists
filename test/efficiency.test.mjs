// Compression, caching and revalidation checks against a real server on a throwaway embedded database.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let server, dir, port;

const freePort = () => new Promise((resolve, reject) => {
  const s = net.createServer().once("error", reject).listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => resolve(p)); });
});

// Raw request (no automatic decompression), so the encoding the server chose can be checked.
const get = (url, headers = {}, method = "GET", body) => new Promise((resolve, reject) => {
  const req = http.request({ host: "127.0.0.1", port, path: url, method, headers }, (res) => {
    const chunks = [];
    res.on("data", (c) => chunks.push(c)).on("end", () => {
      const raw = Buffer.concat(chunks);
      const enc = res.headers["content-encoding"];
      const text = (enc === "gzip" ? zlib.gunzipSync(raw) : enc === "br" ? zlib.brotliDecompressSync(raw) : enc === "deflate" ? zlib.inflateSync(raw) : raw).toString();
      resolve({ status: res.statusCode, headers: res.headers, raw, text });
    });
  });
  req.on("error", reject);
  req.end(body);
});
const post = (url, data, headers = {}) =>
  get(url, { "content-type": "application/json", ...headers }, "POST", JSON.stringify(data));

before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-test-"));
  port = await freePort();
  // Never a real database: no DATABASE_URL, no Railway variables.
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== "DATABASE_URL" && !k.startsWith("RAILWAY_")));
  server = spawn(process.execPath, ["server/index.js"], { cwd: root, env: { ...env, PGLITE_DIR: dir, PORT: String(port) }, stdio: ["ignore", "pipe", "pipe"] });
  let log = "";
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("server didn't start:\n" + log)), 60000);
    const on = (d) => { log += d; if (log.includes("running on")) { clearTimeout(t); resolve(); } };
    server.stdout.on("data", on); server.stderr.on("data", on);
    server.once("exit", (c) => { clearTimeout(t); reject(new Error(`server exited (${c}):\n` + log)); });
  });
});

after(async () => {
  if (server && server.exitCode === null) {
    const gone = new Promise((r) => server.once("exit", r));
    server.kill("SIGTERM");
    await Promise.race([gone, new Promise((r) => setTimeout(r, 7000))]);
    if (server.exitCode === null) server.kill("SIGKILL");
  }
  fs.rmSync(dir, { recursive: true, force: true });
});

const scriptUrl = async () => (await get("/")).text.match(/src="(\/app\.js\?v=[0-9a-f]+)"/)[1];

test("app.js and /api/state are compressed when the client accepts it", async () => {
  for (const enc of ["gzip", "br"]) {
    const js = await get("/app.js", { "accept-encoding": enc });
    assert.equal(js.headers["content-encoding"], enc);
    assert.ok(js.raw.length < js.text.length / 2, "app.js should shrink");
    assert.match(js.text, /async function load\(\)/);
    const st = await get("/api/state", { "accept-encoding": enc });
    assert.equal(st.status, 200);
    assert.equal(st.headers["content-encoding"], enc);
    assert.ok(Array.isArray(JSON.parse(st.text).orders));
  }
  const plain = await get("/api/state");
  assert.equal(plain.headers["content-encoding"], undefined);
  assert.ok(JSON.parse(plain.text).people);
});

test("versioned assets are cached for a year, unversioned for 5 minutes", async () => {
  const page = (await get("/")).text;
  const urls = [await scriptUrl(), page.match(/href="(\/styles\.css\?v=[0-9a-f]+)"/)[1]];
  for (const u of urls) {
    const r = await get(u);
    assert.equal(r.status, 200);
    assert.equal(r.headers["cache-control"], "public, max-age=31536000, immutable");
  }
  // no version, or one that isn't the file's current version: checked again after 5 minutes, never pinned for a year
  for (const u of ["/app.js", "/styles.css", "/styles.css?v=x", "/app.js?v=0000000000"]) assert.equal((await get(u)).headers["cache-control"], "public, max-age=300", u);
  // the page and the service worker are always checked
  assert.equal((await get("/")).headers["cache-control"], "no-cache");
  assert.equal((await get("/sw.js")).headers["cache-control"], "no-cache");
});

test("/api/state revalidates: no-cache + private, server clock header, ETag and 304", async () => {
  const r = await get("/api/state", { "accept-encoding": "gzip" });
  assert.match(r.headers["cache-control"], /no-cache/);
  assert.match(r.headers["cache-control"], /private/);
  assert.ok(Math.abs(Number(r.headers["x-server-now"]) - Date.now()) < 60000);
  assert.ok(r.headers.etag);
  assert.equal(JSON.parse(r.text).now, undefined, "no clock in the body, or the ETag would change every time");
  const again = await get("/api/state", { "accept-encoding": "gzip", "if-none-match": r.headers.etag });
  assert.equal(again.status, 304);
  assert.equal(again.raw.length, 0);
  assert.ok(again.headers["x-server-now"]);
});

test("a change gives a new ETag and the old one gets the new data", async () => {
  const first = await get("/api/state");
  const st = JSON.parse(first.text);
  const store = st.categories.flatMap((c) => c.stores)[0].name;
  const who = st.people[0].name;
  const made = await post("/api/orders", { store, amount: "12.34", date: "2026-12-01", status: "ordered", by: who }, { "x-person": who });
  assert.equal(made.status, 201, made.text);
  const { id } = JSON.parse(made.text);
  const next = await get("/api/state", { "if-none-match": first.headers.etag });
  assert.equal(next.status, 200);
  assert.notEqual(next.headers.etag, first.headers.etag);
  assert.ok(JSON.parse(next.text).orders.some((o) => o.id === id), "the new order is in the response");
});

test("the cached state is the same for everyone (no per-person data)", async () => {
  const st = JSON.parse((await get("/api/state")).text);
  const [a, b] = st.people.map((p) => p.name);
  const ra = await get("/api/state", { "x-person": a });
  const rb = await get("/api/state", { "x-person": b });
  assert.equal(ra.text, rb.text);
  assert.equal(ra.headers.etag, rb.headers.etag);
});

// The seasonal theme's files: listed in the page with their versions, cached for a year only at that version,
// and the page itself works the same with the theme off (the loader is the only always-loaded piece).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let server, dir, port;
const freePort = () => new Promise((resolve, reject) => {
  const s = net.createServer().once("error", reject).listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => resolve(p)); });
});
const get = (url) => new Promise((resolve, reject) => {
  http.get({ host: "127.0.0.1", port, path: url }, (res) => {
    let text = ""; res.setEncoding("utf8");
    res.on("data", (c) => (text += c)).on("end", () => resolve({ status: res.statusCode, headers: res.headers, text }));
  }).on("error", reject);
});

before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-season-"));
  port = await freePort();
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

test("the page lists every seasonal file with its version, and loads only the small loader itself", async () => {
  const page = (await get("/")).text;
  const json = page.match(/<script type="application\/json" id="xmasAssets">(.*?)<\/script>/);
  assert.ok(json, "manifest in the page");
  const list = JSON.parse(json[1]);
  const onDisk = fs.readdirSync(path.join(root, "public", "xmas")).filter((f) => /\.(js|css)$/.test(f)).sort();
  assert.deepEqual(Object.keys(list).sort(), onDisk);
  assert.match(page, /src="\/season\.js\?v=[0-9a-f]{10}"/);
  // no theme file is linked directly: season.js fetches them only when the theme is on
  assert.doesNotMatch(page, /src="\/xmas\//);
  assert.doesNotMatch(page, /href="\/xmas\//);
});

test("seasonal files are cached for a year at their listed version only", async () => {
  const list = JSON.parse((await get("/")).text.match(/id="xmasAssets">(.*?)<\/script>/)[1]);
  for (const [f, v] of Object.entries(list)) {
    const r = await get(`/xmas/${f}?v=${v}`);
    assert.equal(r.status, 200, f);
    assert.equal(r.headers["cache-control"], "public, max-age=31536000, immutable", f);
  }
  assert.equal((await get("/xmas/kit.js?v=0000000000")).headers["cache-control"], "public, max-age=300");
  assert.equal((await get("/xmas/kit.js")).headers["cache-control"], "public, max-age=300");
  // a version can't be borrowed from another file
  const [a, b] = Object.keys(list);
  assert.equal((await get(`/xmas/${a}?v=${list[b]}`)).headers["cache-control"], "public, max-age=300");
});

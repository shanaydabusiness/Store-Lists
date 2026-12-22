// The short address (no www) goes to www, keeping the path; every other address is served as usual.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-redirect-"));
const port = await new Promise((resolve, reject) => {
  const s = net.createServer().once("error", reject).listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => resolve(p)); });
});
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== "DATABASE_URL" && !k.startsWith("RAILWAY_")));
const server = spawn(process.execPath, ["server/index.js"], { cwd: root, stdio: ["ignore", "pipe", "inherit"],
  env: { ...env, SEED: "demo", PGLITE_DIR: dir, PORT: String(port), SEASON_PUSH: "off", WRAPPED_PUSH: "off" } });
after(async () => {
  if (server.exitCode === null) { const gone = new Promise((r) => server.once("exit", r)); server.kill("SIGKILL"); await gone; }
  fs.rmSync(dir, { recursive: true, force: true });
});
await new Promise((resolve, reject) => {
  server.stdout.on("data", (d) => { if (String(d).includes("running on")) resolve(); });
  server.once("exit", (c) => reject(new Error(`server stopped (${c})`)));
});
const get = (host, url) => new Promise((resolve, reject) => {
  http.get({ host: "127.0.0.1", port, path: url, headers: { host } }, (res) => { res.resume(); resolve(res); }).on("error", reject);
});

test("the short address goes to www with the same path", async () => {
  const res = await get("thesquiggas.store", "/styles.css?a=1");
  assert.equal(res.statusCode, 308);
  assert.equal(res.headers.location, "https://www.thesquiggas.store/styles.css?a=1");
});
test("www, Railway's health check and local addresses are not redirected", async () => {
  for (const host of ["www.thesquiggas.store", "healthcheck.railway.app", `localhost:${port}`])
    assert.equal((await get(host, "/healthz")).statusCode, 200, host);
});

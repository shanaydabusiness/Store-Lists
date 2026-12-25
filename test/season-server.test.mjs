// The real server on a pretend clock, either side of each seasonal boundary: what the page it serves says.
// (Throwaway database; no notification can be sent: SEASON_PUSH and WRAPPED_PUSH are off and Railway's variables removed.)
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
const servers = [];
const freePort = () => new Promise((resolve, reject) => {
  const s = net.createServer().once("error", reject).listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => resolve(p)); });
});
const get = (port, url) => new Promise((resolve, reject) => {
  http.get({ host: "127.0.0.1", port, path: url }, (res) => {
    let text = ""; res.setEncoding("utf8");
    res.on("data", (c) => (text += c)).on("end", () => resolve({ status: res.statusCode, headers: res.headers, text }));
  }).on("error", reject);
});

// A server that believes it is `when`, with both themes switched on (on: false = as season-config.js ships).
async function at(when, on = true) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-season-srv-"));
  const port = await freePort();
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== "DATABASE_URL" && !k.startsWith("RAILWAY_")));
  const p = spawn(process.execPath, ["--import", "./test/helpers/fake-clock.mjs", "server/index.js"], {
    cwd: root, env: { ...env, PGLITE_DIR: dir, PORT: String(port), FAKE_NOW: when, SEASONS_ON: on ? "1" : "", SEASON_PUSH: "off", WRAPPED_PUSH: "off" }, stdio: ["ignore", "pipe", "pipe"],
  });
  servers.push({ p, dir });
  let log = "";
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("server didn't start:\n" + log)), 60000);
    const on = (d) => { log += d; if (log.includes("running on")) { clearTimeout(t); resolve(); } };
    p.stdout.on("data", on); p.stderr.on("data", on);
    p.once("exit", (c) => { clearTimeout(t); reject(new Error(`server exited (${c}):\n` + log)); });
  });
  const res = await get(port, "/"), page = res.text;
  const tag = (id) => { const m = page.match(new RegExp(`<script type="application/json" id="${id}">(.*?)</script>`)); return m && JSON.parse(m[1]); };
  return { port, page, headers: res.headers, seasons: tag("seasonConfig"), wrapped: tag("wrappedConfig"), xmasAssets: tag("xmasAssets"), log: () => log };
}
after(async () => {
  for (const { p, dir } of servers) {
    if (p.exitCode === null) {
      const gone = new Promise((r) => p.once("exit", r));
      p.kill("SIGTERM");
      await Promise.race([gone, new Promise((r) => setTimeout(r, 7000))]);
      if (p.exitCode === null) p.kill("SIGKILL");
    }
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

const [eve, dec26, jan5, shipped, shippedXmas] = await Promise.all([
  at("2026-12-25T23:59:00-05:00"), at("2026-12-26T00:00:01-05:00"), at("2027-01-05T00:00:00-05:00"),
  at("2026-12-31T20:00:00-05:00", false), at("2026-12-25T12:00:00-05:00", false),
]);

test("as shipped, New Year's Eve is the regular site: no theme, no notification waiting", () => {
  assert.equal(shipped.seasons.christmas, undefined);
  assert.equal(shipped.seasons.newyear, undefined);
  assert.equal(shipped.seasons.christmasOff, true, "off for devices that had Christmas set to On too");
  assert.doesNotMatch(shipped.page, /\/newyear\//);
  assert.doesNotMatch(shipped.log(), /Seasonal notifications:/);
});

test("as shipped, December 25 is the regular site too: no Christmas, no Wrapped", () => {
  assert.equal(shippedXmas.seasons.christmas, undefined);
  assert.equal(shippedXmas.seasons.christmasOff, true);
  assert.equal(shippedXmas.wrapped, null);
  assert.doesNotMatch(shippedXmas.page, /\/wrapped\//);
});

test("December 25 at 11:59 PM: Christmas and Wrapped are on, New Year's is only scheduled", () => {
  const s = eve.seasons;
  assert.ok(s, "season config in the page");
  assert.ok(Math.abs(s.now - Date.parse("2026-12-25T23:59:00-05:00")) < 50e3, "the page gets the server's time");
  assert.deepEqual(s.christmas, { from: Date.parse("2026-12-01T00:00:00-05:00"), until: Date.parse("2026-12-26T00:00:00-05:00") });
  assert.equal(s.newyear.from, Date.parse("2026-12-26T00:00:00-05:00"));
  assert.ok(eve.wrapped, "Wrapped is still in the page");
  assert.equal(eve.wrapped.expires, s.christmas.until, "Wrapped and Christmas end together");
});

test("December 26 just after midnight: no Christmas window, no Wrapped, New Year's with its files", async () => {
  const s = dec26.seasons;
  assert.equal(s.christmas, undefined);
  assert.equal(dec26.wrapped, null, "Wrapped is gone from the page");
  assert.doesNotMatch(dec26.page, /\/wrapped\//);
  assert.equal(s.newyear.year, 2027);
  assert.equal(s.newyear.until, Date.parse("2027-01-05T00:00:00-05:00"));
  const onDisk = fs.readdirSync(path.join(root, "public", "newyear")).filter((f) => /\.(js|css)$/.test(f)).sort();
  assert.deepEqual(Object.keys(s.newyear.assets).sort(), onDisk);
  // listed, not linked: season.js fetches them, and only while the theme is on
  assert.doesNotMatch(dec26.page, /(src|href)="\/newyear\//);
  for (const [f, v] of Object.entries(s.newyear.assets)) {
    const r = await get(dec26.port, `/newyear/${f}?v=${v}`);
    assert.equal(r.status, 200, f);
    assert.equal(r.headers["cache-control"], "public, max-age=31536000, immutable", f);
  }
  assert.equal((await get(dec26.port, "/newyear/newyear.js?v=0000000000")).headers["cache-control"], "public, max-age=300");
});

test("January 5: the regular site; neither theme nor Wrapped is mentioned, and Christmas doesn't come back", () => {
  const s = jan5.seasons;
  assert.equal(s.christmas, undefined);
  assert.equal(s.newyear, undefined);
  assert.equal(jan5.wrapped, null);
  assert.doesNotMatch(jan5.page, /\/newyear\/|\/wrapped\//);
  // Christmas preferences saved before Christmas ended don't count any more (season.js clears them)
  assert.equal(s.christmasEnded, Date.parse("2026-12-26T00:00:00-05:00"));
});

test("the page is never cached, so a reopened app always learns the current season", () => {
  for (const srv of [eve, dec26, jan5]) { assert.equal(srv.headers["cache-control"], "no-cache"); assert.ok(srv.page.includes('id="seasonConfig"')); }
});

test("every refresh carries the settings' fingerprint, the same as the page's", async () => {
  for (const srv of [eve, dec26, jan5]) {
    const r = await get(srv.port, "/api/state");
    assert.equal(r.status, 200);
    assert.equal(r.headers["x-seasons"], srv.seasons.v);
  }
  assert.equal(eve.seasons.v, jan5.seasons.v, "the same across the boundaries");
});

test("no server sent or tried a notification", () => {
  for (const srv of [eve, dec26, jan5]) assert.doesNotMatch(srv.log(), /Seasonal notification [\w-]+:|notification failed|Wrapped notification|sent to/i);
  // and said so in its log while any were still ahead
  for (const srv of [eve, dec26]) assert.match(srv.log(), /Seasonal notifications: off on this server/);
  assert.doesNotMatch(jan5.log(), /Seasonal notifications:/, "after Jan 1 there's nothing to announce");
});

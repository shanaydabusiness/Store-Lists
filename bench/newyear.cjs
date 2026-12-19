// Performance of the New Year's theme against the regular app (and Christmas, for scale), on LOCAL throwaway servers
// with a pretend server clock. Nothing here can reach the real data or send a notification (see seasons-check.cjs).
//
//   npm run bench:newyear              every config        npm run bench:newyear -- dec28-phone jan1-phone
//
// Configs: <normal|christmas|dec28|dec31|jan1>-<phone|desktop>
//   normal = January 5 (the regular app), christmas = December 20, dec28 = New Year's countdown (a still picture, a tick
//   a minute), dec31 = New Year's Eve (the date line ticks every second), jan1 = January 1 (+ the celebration, replayed).
//   phone = 390x844, touch, CPU slowed 4x (CDP); desktop = 1280x860, full speed. Headless Chromium has no GPU here, so
//   frame rates are only comparable between runs, not with a real phone.
// Per config: load ms; the theme's own downloads (gzip); idle main-thread busy % over 28 s (two of the heading's 14-second shimmers, so runs compare fairly); JS heap and DOM nodes;
//   for jan1: the celebration's frames (fps, frames over 34 ms), its length, and whether its canvas is gone afterwards.
const { chromium } = require("playwright");
const { spawn } = require("child_process");
const fs = require("fs"), os = require("os"), path = require("path"), net = require("net"), zlib = require("zlib");

const root = path.join(__dirname, "..");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const WHEN = { normal: "2027-01-05T15:00:00-05:00", christmas: "2026-12-20T15:00:00-05:00", dec28: "2026-12-28T15:00:00-05:00", dec31: "2026-12-31T15:00:00-05:00", jan1: "2027-01-01T15:00:00-05:00" };
const DEV = { phone: { ctx: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, cpu: 4 }, desktop: { ctx: { viewport: { width: 1280, height: 860 } }, cpu: 1 } };

const freePort = () => new Promise((resolve, reject) => {
  const s = net.createServer().once("error", reject).listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => resolve(p)); });
});
async function server(when) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-bench-"));
  const port = await freePort();
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== "DATABASE_URL" && !k.startsWith("RAILWAY_")));
  const p = spawn(process.execPath, ["--import", "./test/helpers/fake-clock.mjs", "server/index.js"], {
    cwd: root, env: { ...env, PGLITE_DIR: dir, PORT: String(port), FAKE_NOW: when, SEASON_PUSH: "off", WRAPPED_PUSH: "off" }, stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  await new Promise((resolve, reject) => {
    const on = (d) => { log += d; if (log.includes("running on")) resolve(); };
    p.stdout.on("data", on); p.stderr.on("data", on); p.once("exit", (c) => reject(new Error(`server exited (${c}):\n${log}`)));
  });
  return { url: `http://127.0.0.1:${port}/`, stop: async () => { const g = new Promise((r) => p.once("exit", r)); p.kill("SIGTERM"); await Promise.race([g, sleep(6000)]); fs.rmSync(dir, { recursive: true, force: true }); } };
}
const gz = (f) => zlib.gzipSync(fs.readFileSync(path.join(root, "public", f))).length;

async function run(name, browser, srv) {
  const [when, dev] = name.split("-"), D = DEV[dev];
  const ctx = await browser.newContext(D.ctx);
  await ctx.addInitScript(() => localStorage.setItem("ny-2027-celebrated", "1")); // measure the quiet page; the celebration is replayed below
  const page = await ctx.newPage();
  const files = new Set();
  page.on("request", (r) => { const u = new URL(r.url()).pathname; if (/^\/(newyear|xmas)\//.test(u)) files.add(u.slice(1)); });
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Performance.enable");
  if (D.cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: D.cpu });
  const t0 = Date.now();
  await page.goto(srv.url);
  await page.waitForSelector("#stats .stat");
  if (when !== "normal" && when !== "christmas") await page.waitForSelector(".ny-head", { timeout: 20000 }).catch(() => {});
  const load = Date.now() - t0;
  await sleep(4000);
  const m = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value]));
  const a = await m(); await sleep(28000); const z = await m(); // 28 s: exactly two of the heading's shimmers
  const out = {
    name, load, themeKB: [...files].reduce((s, f) => s + gz(f), 0) / 1024, files: files.size,
    busy: ((z.TaskDuration - a.TaskDuration) / (z.Timestamp - a.Timestamp)) * 100,
    heapMB: z.JSHeapUsedSize / 1048576, nodes: z.Nodes,
  };
  if (when === "jan1") {
    const r = await page.evaluate(() => new Promise((res) => {
      const t = performance.now(); let n = 0, long = 0, last = t;
      window.NewYear.replay();
      const f = (x) => { n++; if (x - last > 34) long++; last = x; if (document.querySelector(".ny-cel")) requestAnimationFrame(f); else res({ secs: (x - t) / 1000, fps: n / ((x - t) / 1000), long }); };
      requestAnimationFrame(f);
    }));
    await sleep(1500);
    const b = await m(); await sleep(5000); const c = await m();
    Object.assign(out, { celSecs: r.secs, celFps: r.fps, celLong: r.long, afterBusy: ((c.TaskDuration - b.TaskDuration) / (c.Timestamp - b.Timestamp)) * 100,
      canvasGone: await page.evaluate(() => !document.querySelector("canvas")) });
  }
  await ctx.close();
  return out;
}

(async () => {
  const want = process.argv.slice(2);
  const names = want.length ? want : Object.keys(WHEN).flatMap((w) => ["phone", "desktop"].map((d) => `${w}-${d}`)).filter((n) => n !== "christmas-desktop");
  const browser = await chromium.launch();
  const rows = [];
  try {
    for (const w of Object.keys(WHEN)) {
      const mine = names.filter((n) => n.startsWith(w + "-")); if (!mine.length) continue;
      const srv = await server(WHEN[w]);
      try { for (const n of mine) { const r = await run(n, browser, srv); rows.push(r); console.log(JSON.stringify(r)); } } finally { await srv.stop(); }
    }
  } finally { await browser.close(); }
  const f = (x, d = 1) => (x === undefined ? "" : x.toFixed(d));
  console.log("\nconfig            load ms  theme KB (gz)  idle busy %  heap MB  DOM nodes  celebration");
  for (const r of rows) console.log(`${r.name.padEnd(18)}${String(r.load).padStart(7)}  ${f(r.themeKB).padStart(13)}  ${f(r.busy, 2).padStart(11)}  ${f(r.heapMB).padStart(7)}  ${String(r.nodes).padStart(9)}  ${r.celFps ? `${f(r.celFps, 0)} fps, ${r.celLong} slow frames, ${f(r.celSecs)} s, then ${f(r.afterBusy, 2)}% busy, canvas ${r.canvasGone ? "released" : "LEFT"}` : ""}`);
  if (process.env.BENCH_OUT) fs.writeFileSync(process.env.BENCH_OUT, JSON.stringify(rows, null, 2));
})();

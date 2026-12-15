// Repeatable performance benchmark: the original app vs North Pole After Dark V4 (mockup), on a LOCAL copy of the app.
// Never point this at the Railway deployment.
//
//   1. Start an isolated copy of the app (its own database folder, so nothing real is touched):
//        cp -r .data/pglite /tmp/benchdb && PGLITE_DIR=/tmp/benchdb PORT=3123 node server/index.js
//   2. Run:  APP_URL=http://localhost:3123 node mockups/christmas-v4/bench/bench.cjs [quick]
//
// Writes bench/results.json and prints a table. "quick" shortens the idle runs.
// Headless Chromium has no GPU here, so frame rates are only comparable with each other, not with a phone.
// Main-thread time, DOM size, heap, timers, requests and bytes are measured directly.
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), zlib = require("zlib"), http = require("http");
const APP = (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
const QUICK = process.argv.includes("quick");
if (/railway|\.app$|up\.railway/.test(APP)) { console.error("Refusing: run this against a local copy, not the deployment."); process.exit(1); }
const THEMES = path.join(__dirname, "..", "themes");
const CSS = ["kit.css", "npad.css", "npad4.css", "village.css", "gifts.css", "quality.css"];
const JS = ["kit.js", "npad-art.js", "npad4-art.js", "npad.js", "candy.js", "village-art.js", "village.js", "gifts.js", "quality.js", "snowcanvas.js", "boot.js"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DESK = { viewport: { width: 1280, height: 860 } }, PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 };

// counts timers the page sets, and how many intervals are alive
const INIT = `(() => {
  const s = window.__bench = { timeouts: 0, intervals: new Set(), raf: 0 };
  const st = window.setTimeout, si = window.setInterval, ci = window.clearInterval, ra = window.requestAnimationFrame;
  window.setTimeout = function (f, t, ...a) { s.timeouts++; return st.call(this, f, t, ...a); };
  window.setInterval = function (f, t, ...a) { const id = si.call(this, f, t, ...a); s.intervals.add(id); return id; };
  window.clearInterval = function (id) { s.intervals.delete(id); return ci.call(this, id); };
  window.requestAnimationFrame = function (f) { s.raf++; return ra.call(this, f); };
})();`;

async function open(browser, dev, { theme, quality = "full", hash = "", throttle = 1, bigList = 0 }) {
  const ctx = await browser.newContext(dev);
  const net = { reqs: 0, raw: 0, gz: 0, state: 0, byType: {} };
  await ctx.addInitScript(INIT);
  await ctx.addInitScript((q) => { try { localStorage.setItem("xk-quality", q); } catch (e) {} }, quality);
  if (theme) {
    await ctx.route("**/__xk/*", (r) => r.fulfill({ status: 200, contentType: r.request().url().endsWith(".css") ? "text/css" : "text/javascript", body: fs.readFileSync(path.join(THEMES, path.basename(new URL(r.request().url()).pathname))) }));
    await ctx.route(APP + "/", async (r) => {
      const res = await r.fetch(); let html = await res.text();
      html = html.replace("</head>", CSS.map((f) => `<link rel="stylesheet" href="/__xk/${f}">`).join("") + "</head>").replace("</body>", JS.map((f) => `<script src="/__xk/${f}"></script>`).join("") + "</body>");
      r.fulfill({ response: res, body: html, headers: { ...res.headers(), "content-type": "text/html" } });
    });
  }
  if (bigList) {
    // a long history: the real orders repeated back over several years (only in this browser; the server is untouched)
    await ctx.route(APP + "/api/state*", async (r) => {
      const res = await r.fetch(); const s = await res.json(); const base = s.orders.slice();
      for (let k = 1; s.orders.length < bigList; k++) base.forEach((o) => { if (s.orders.length < bigList) { const [y, m, d] = o.date.split("-"); s.orders.push({ ...o, id: o.id + k * 100000, date: `${+y - Math.ceil(k / 1)}-${m}-${d}`, steps: (o.steps || []).map((x) => ({ ...x, on: x.on && `${+x.on.slice(0, 4) - k}${x.on.slice(4)}` })) }); } });
      r.fulfill({ response: res, json: s });
    });
  }
  const page = await ctx.newPage();
  page.on("response", async (res) => {
    try {
      const b = await res.body(); net.reqs++; net.raw += b.length;
      const ct = res.headers()["content-type"] || "", t = /image/.test(ct) ? "image" : /javascript/.test(ct) ? "js" : /css/.test(ct) ? "css" : /json/.test(ct) ? "json" : /html/.test(ct) ? "html" : "other";
      const g = /image|font/.test(ct) ? b.length : zlib.gzipSync(b, { level: 6 }).length; net.gz += g;
      net.byType[t] = (net.byType[t] || 0) + g;
      if (res.url().includes("/api/state")) net.state++;
    } catch (e) {}
  });
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Performance.enable");
  if (throttle > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: throttle });
  return { ctx, page, cdp, net };
}
const metrics = async (cdp) => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
async function snapshot(page, cdp) {
  const m = await metrics(cdp);
  const p = await page.evaluate(() => ({
    dom: document.getElementsByTagName("*").length,
    svgEls: document.querySelectorAll("svg *").length,
    anims: document.getAnimations().length,
    running: document.getAnimations().filter((a) => a.playState === "running").length,
    intervals: window.__bench.intervals.size, timeouts: window.__bench.timeouts, raf: window.__bench.raf,
    level: document.body.dataset.xq || "",
  }));
  return { ...p, heapMB: +(m.JSHeapUsedSize / 1048576).toFixed(1), nodes: m.Nodes, layouts: m.LayoutCount, styles: m.RecalcStyleCount, task: m.TaskDuration, script: m.ScriptDuration };
}
// main-thread busy share, frames and work over a window of idle time
async function window_(page, cdp, ms) {
  const a = await snapshot(page, cdp);
  const f0 = await page.evaluate(() => new Promise((r) => { let n = 0; const t0 = performance.now(); const tick = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(tick); else r(n / 3); }; requestAnimationFrame(tick); }));
  await sleep(Math.max(0, ms - 3000));
  const b = await snapshot(page, cdp);
  return { fps: +f0.toFixed(0), busyPct: +(((b.task - a.task) / (ms / 1000)) * 100).toFixed(1), layoutsPerMin: Math.round(((b.layouts - a.layouts) * 60000) / ms), stylesPerMin: Math.round(((b.styles - a.styles) * 60000) / ms), heapDeltaMB: +(b.heapMB - a.heapMB).toFixed(1), domDelta: b.dom - a.dom, end: b };
}

const ready = (page, theme) => page.waitForFunction((t) => document.querySelector("#list .row") && (!t || document.querySelector(".n-scene") || document.body.dataset.xq === undefined), theme, { timeout: 30000 }).then(() => sleep(theme ? 3500 : 1500));

async function scenario(browser, name, dev, opt, extra) {
  const t0 = Date.now();
  const s = await open(browser, dev, opt);
  await s.page.goto(APP + "/" + (opt.hash || ""), { waitUntil: "load" });
  await ready(s.page, opt.theme);
  const load = Date.now() - t0;
  const first = await snapshot(s.page, s.cdp);
  const idle = await window_(s.page, s.cdp, QUICK ? 8000 : 15000);
  const out = { name, loadMs: load, requests: s.net.reqs, rawKB: Math.round(s.net.raw / 1024), gzKB: Math.round(s.net.gz / 1024), byTypeKB: Object.fromEntries(Object.entries(s.net.byType).map(([k, v]) => [k, Math.round(v / 1024)])), ...first, idle };
  if (extra) Object.assign(out, await extra(s));
  await s.ctx.close();
  console.log(JSON.stringify({ name, loadMs: out.loadMs, gzKB: out.gzKB, dom: out.dom, anims: out.anims, heapMB: out.heapMB, busy: out.idle.busyPct, fps: out.idle.fps, level: out.level }));
  return out;
}

// a long idle session: what the 20-second refresh does over time
const longIdle = (min) => async (s) => {
  const a = await snapshot(s.page, s.cdp), st0 = s.net.state;
  await sleep(min * 60000);
  const b = await snapshot(s.page, s.cdp);
  return { idleSession: { minutes: min, stateFetches: s.net.state - st0, heapMB: [a.heapMB, b.heapMB], dom: [a.dom, b.dom], nodesCDP: [a.nodes, b.nodes], layouts: b.layouts - a.layouts, busyPct: +(((b.task - a.task) / (min * 60)) * 100).toFixed(1) } };
};
// a hidden tab (simulated: the page is told it is hidden, as the browser does when you switch tabs)
const hidden = async (s) => {
  await s.page.evaluate(() => { Object.defineProperty(document, "visibilityState", { get: () => "hidden", configurable: true }); Object.defineProperty(document, "hidden", { get: () => true, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
  const a = await snapshot(s.page, s.cdp), st0 = s.net.state, t0 = a.timeouts;
  await sleep(QUICK ? 45000 : 65000);
  const b = await snapshot(s.page, s.cdp);
  return { hiddenTab: { seconds: QUICK ? 45 : 65, stateFetches: s.net.state - st0, runningAnimations: b.running, newTimeouts: b.timeouts - t0, busyPct: +(((b.task - a.task) / (QUICK ? 45 : 65)) * 100).toFixed(1) } };
};
// tabs back and forth (original app; the prototype reloads on a tab change, so it is not comparable there)
const navLoop = async (s) => {
  const a = await snapshot(s.page, s.cdp);
  for (let i = 0; i < 30; i++) { await s.page.click(`.seg button[data-view="${["stores", "next", "orders"][i % 3]}"]`); await sleep(250); }
  await s.page.evaluate(() => window.gc && gc()); await sleep(1000);
  const b = await snapshot(s.page, s.cdp);
  return { navigation: { switches: 30, heapMB: [a.heapMB, b.heapMB], dom: [a.dom, b.dom] } };
};
const village = async (s) => {
  const t = Date.now();
  await s.page.evaluate(() => XK.village.open(document.body, { from: "button" }));
  await s.page.waitForSelector(".xv.ready", { timeout: 20000 }).catch(() => {});
  const opened = Date.now() - t; const w = await window_(s.page, s.cdp, 8000);
  await s.page.evaluate(() => XK.village.close()); await sleep(2000);
  const after = await snapshot(s.page, s.cdp);
  return { village: { openMs: opened, dom: w.end.dom, anims: w.end.anims, heapMB: w.end.heapMB, busyPct: w.busyPct, fps: w.fps, afterClose: { dom: after.dom, heapMB: after.heapMB, anims: after.anims } } };
};

// several friends at once: concurrent clients polling the state endpoint (local copy only)
function serverPid() { if (process.env.SERVER_PID) return +process.env.SERVER_PID; try { const l = require("child_process").execSync("ps -eo pid,args").toString().split("\n").filter((x) => /node .*server\/index\.js/.test(x)); return l.length === 1 ? +l[0].trim().split(" ")[0] : 0; } catch (e) { return 0; } }
const proc = (pid) => { try { const st = fs.readFileSync(`/proc/${pid}/stat`, "utf8").split(") ")[1].split(" "); const rss = +/VmRSS:\s+(\d+)/.exec(fs.readFileSync(`/proc/${pid}/status`, "utf8"))[1]; return { cpuS: (+st[11] + +st[12]) / 100, rssMB: Math.round(rss / 1024) }; } catch (e) { return null; } };
const get = (p) => new Promise((res) => { const t = Date.now(); http.get(APP + p, { headers: { "accept-encoding": "gzip" } }, (r) => { let n = 0; r.on("data", (c) => (n += c.length)); r.on("end", () => res({ ms: Date.now() - t, bytes: n })); }).on("error", () => res({ ms: -1, bytes: 0 })); });
async function users(n, rounds) {
  const pid = serverPid(), a = pid && proc(pid), lat = [];
  for (let r = 0; r < rounds; r++) (await Promise.all(Array.from({ length: n }, () => get("/api/state")))).forEach((x) => lat.push(x.ms));
  const b = pid && proc(pid); lat.sort((x, y) => x - y);
  return { users: n, requests: n * rounds, p50ms: lat[Math.floor(lat.length / 2)], p95ms: lat[Math.floor(lat.length * 0.95)], serverCpuMsPerRequest: a && b ? +(((b.cpuS - a.cpuS) * 1000) / (n * rounds)).toFixed(2) : null, rssMB: b ? b.rssMB : null };
}

(async () => {
  const browser = await chromium.launch({ args: ["--js-flags=--expose-gc"] });
  const R = { app: APP, when: new Date().toISOString(), quick: QUICK, runs: [], users: [] };
  const pid = serverPid(); R.serverIdle = pid ? proc(pid) : null;
  const run = async (...a) => R.runs.push(await scenario(browser, ...a));
  await run("original · desktop", DESK, {}, navLoop);
  await run("christmas full · desktop", DESK, { theme: 1, quality: "full" });
  await run("christmas balanced · desktop", DESK, { theme: 1, quality: "balanced" });
  await run("christmas low · desktop", DESK, { theme: 1, quality: "low" });
  await run("original · phone 4x slower CPU", PHONE, { throttle: 4 });
  await run("christmas full · phone 4x slower CPU", PHONE, { theme: 1, quality: "full", throttle: 4 });
  await run("christmas auto · phone 6x slower CPU", PHONE, { theme: 1, quality: "auto", throttle: 6 });
  await run("christmas full · desktop · village open", DESK, { theme: 1, quality: "full" }, village);
  await run("original · 600-order list", DESK, { bigList: 600 });
  await run("christmas full · 600-order list", DESK, { theme: 1, quality: "full", bigList: 600 });
  await run("original · hidden tab", DESK, {}, hidden);
  await run("christmas full · hidden tab", DESK, { theme: 1, quality: "full" }, hidden);
  await run("original · idle session", DESK, {}, longIdle(QUICK ? 1 : 3));
  await run("christmas full · idle session", DESK, { theme: 1, quality: "full" }, longIdle(QUICK ? 1 : 3));
  await browser.close();
  for (const n of [5, 10, 25, 50]) R.users.push(await users(n, 10));
  R.serverAfter = pid ? proc(pid) : null;
  fs.writeFileSync(path.join(__dirname, "results.json"), JSON.stringify(R, null, 2));
  console.log("users", JSON.stringify(R.users)); console.log("server", JSON.stringify([R.serverIdle, R.serverAfter]));
})();

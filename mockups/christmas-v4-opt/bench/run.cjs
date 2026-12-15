// Benchmark: original app vs Christmas V4 (unoptimized) vs V4-opt, on the LOCAL isolated copy of the app only.
//
//   APP_URL=http://localhost:3123 node mockups/christmas-v4-opt/bench/run.cjs original opt-auto-desktop opt-auto-phone opt-low-phone v4-full-phone [flags]
//
// Config names: original[-desktop|-phone]  |  <v4|opt>-<auto|full|balanced|low>-<desktop|phone>
//   desktop = 1280x860;  phone = 390x844, isMobile, touch, DPR 3, CPU throttled 4x (CDP).
// Per config: load ms; first-load requests + gzip bytes split theme (/__xk/) vs app (gzipped here, the local server may not compress);
//   idle main-thread busy % (CDP TaskDuration delta over --window s after --settle s); rAF frame stats over --frames s
//   (fps, p50/p95/p99 frame ms, % frames >16.7 / >33 ms, each with +1 ms tolerance for vsync jitter); long tasks (PerformanceObserver 'longtask') during idle + frames;
//   JS heap (JSHeapUsedSize), DOM nodes, running animations; scroll test (rAF-driven smooth scroll down the Orders list and
//   back over --scroll s: busy %, frame stats, long tasks).
// Flags:
//   --long          the 600-order list (the real orders repeated back over years; rewritten in this browser only, as bench.cjs)
//   --village       XK.village.open(document.body) -> measure -> close; then 5 more open/close cycles, heap (after gc) + DOM before/after
//   --deliver       an open order becomes Delivered: XK.giftEvent(root,'deliver') if the prototype shim exists, otherwise
//                   /api/state is rewritten in this browser for one open order and the app's refresh() redraws it; busy/anims after
//   --hidden [s]    simulated hidden tab (visibilityState/hidden overridden + visibilitychange, as bench.cjs): busy, running anims,
//                   /api/state fetches over s seconds (default 30)
//   --idle [s]      extended idle (default 60): heap/DOM/anims at start and end, requests and busy % during
//   --nav           30 switches Orders/Stores/Up Next via .seg buttons; heap (after gc) and DOM before/after
//   --settle s (5)  --window s (6)  --frames s (4)  --scroll s (4)  --out file (default bench/results-opt.json, merged by run name)
// Configs run one after another, never in parallel. Headless Chromium has no GPU here: fps is only comparable between runs.
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), zlib = require("zlib");
const { themeFiles } = require("./lib.cjs");
const APP = (process.env.APP_URL || "http://localhost:3123").replace(/\/$/, "");
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(APP) || /railway/.test(APP)) { console.error("Refusing: only a local copy of the app (http://localhost:PORT), never a remote/railway URL."); process.exit(1); }
const ROOT = path.join(__dirname, "..", "..");
const THEMES = { v4: path.join(ROOT, "christmas-v4"), opt: path.join(ROOT, "christmas-v4-opt") };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- args ----------
const argv = process.argv.slice(2), flags = {}, configs = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a.startsWith("--")) { const k = a.slice(2), n = argv[i + 1]; if (n !== undefined && /^\d+(\.\d+)?$/.test(n)) { flags[k] = +n; i++; } else if (k === "out") { flags.out = n; i++; } else flags[k] = true; }
  else configs.push(a);
}
const SETTLE = flags.settle ?? 5, WIN = flags.window ?? 6, FRAMES = flags.frames ?? 4, SCROLL = flags.scroll ?? 4;
const OUT = flags.out ? path.resolve(flags.out) : path.join(__dirname, "results-opt.json");
if (!configs.length) { console.error("usage: node run.cjs original opt-auto-desktop opt-auto-phone ... [--long --village --deliver --hidden [s] --idle [s] --nav]"); process.exit(1); }
function parse(name) {
  let m = /^(original|none)(?:-(desktop|phone))?$/.exec(name);
  if (m) return { name, theme: null, quality: null, dev: m[2] || "desktop" };
  m = /^(v4|opt)-(auto|full|balanced|low|off)-(desktop|phone)$/.exec(name);
  if (m) return { name, theme: m[1], quality: m[2], dev: m[3] };
  throw new Error("unknown config " + name);
}
const DEV = {
  desktop: { viewport: { width: 1280, height: 860 } },
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 },
};

// ---------- page instrumentation ----------
const INIT = `(() => {
  const L = window.__lt = [];
  try { new PerformanceObserver((l) => l.getEntries().forEach((e) => L.push([e.startTime, e.duration]))).observe({ type: "longtask", buffered: true }); } catch (e) {}
})();`;
const longtasks = (page, t0, t1) => page.evaluate(([a, b]) => { const l = window.__lt.filter((x) => x[0] >= a && x[0] < b); return { n: l.length, ms: Math.round(l.reduce((s, x) => s + x[1], 0)) }; }, [t0, t1]);
const now = (page) => page.evaluate(() => performance.now());
const metrics = async (cdp) => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
async function snap(page, cdp, gc) {
  if (gc) { await page.evaluate(() => window.gc && gc()); await sleep(300); }
  const m = await metrics(cdp);
  const p = await page.evaluate(() => ({ dom: document.getElementsByTagName("*").length, anims: document.getAnimations().length, running: document.getAnimations().filter((a) => a.playState === "running").length, level: document.body.dataset.xq || "" }));
  return { ...p, heapMB: +(m.JSHeapUsedSize / 1048576).toFixed(1), task: m.TaskDuration };
}
function frameStats(d) {
  if (!d.length) return { fps: 0 };
  const s = d.slice().sort((a, b) => a - b), q = (p) => +s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(1), tot = d.reduce((a, b) => a + b, 0);
  return { fps: +((d.length * 1000) / tot).toFixed(1), p50: q(0.5), p95: q(0.95), p99: q(0.99), over16: +((d.filter((x) => x > 17.7).length / d.length) * 100).toFixed(1), over33: +((d.filter((x) => x > 34.4).length / d.length) * 100).toFixed(1), frames: d.length };
}
// rAF sampler: frame-to-frame deltas over ms
const sampleFrames = (page, ms) => page.evaluate((ms) => new Promise((r) => { const d = []; let last = 0; const t0 = performance.now(); const tick = (t) => { if (last) d.push(t - last); last = t; if (t - t0 < ms) requestAnimationFrame(tick); else r(d); }; requestAnimationFrame(tick); }), ms);
// busy % over sec seconds (TaskDuration is in seconds of main-thread task time)
async function busyOver(cdp, sec) { const a = (await metrics(cdp)).TaskDuration; await sleep(sec * 1000); const z = (await metrics(cdp)).TaskDuration; return +(((z - a) / sec) * 100).toFixed(1); }

// ---------- open a config ----------
async function open(browser, c) {
  const ctx = await browser.newContext(DEV[c.dev]);
  const net = { reqs: { theme: 0, app: 0 }, gz: { theme: 0, app: 0 }, raw: { theme: 0, app: 0 }, state: 0, all: 0 };
  const st = { deliverId: null };
  await ctx.addInitScript(INIT);
  if (c.theme) {
    const dir = THEMES[c.theme], files = themeFiles(path.join(dir, "preview.mjs")); c.files = files;
    await ctx.addInitScript((q) => { try { localStorage.setItem("xk-quality", q); } catch (e) {} }, c.quality);
    await ctx.route("**/__xk/*", (r) => { const f = path.join(dir, "themes", path.basename(new URL(r.request().url()).pathname)); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: "" }); r.fulfill({ status: 200, contentType: f.endsWith(".css") ? "text/css" : "text/javascript", body: fs.readFileSync(f) }); });
    await ctx.route(APP + "/", async (r) => {
      const res = await r.fetch(); let h = await res.text();
      h = h.replace("</head>", files.css.map((f) => `<link rel="stylesheet" href="/__xk/${f}">`).join("") + "</head>").replace("</body>", files.js.map((f) => `<script src="/__xk/${f}"></script>`).join("") + "</body>");
      const headers = { ...res.headers(), "content-type": "text/html" }; delete headers["content-length"]; delete headers["content-encoding"]; delete headers["content-security-policy"];
      r.fulfill({ status: res.status(), body: h, headers });
    });
  }
  // /api/state rewrites, in this browser only (never the server): the long list and the delivery demo
  if (flags.long || flags.deliver) await ctx.route(APP + "/api/state*", async (r) => {
    const res = await r.fetch(); const s = await res.json();
    if (flags.long) { const base = s.orders.slice(); for (let k = 1; s.orders.length < 600; k++) base.forEach((o) => { if (s.orders.length < 600) { const [y, m, d] = o.date.split("-"); s.orders.push({ ...o, id: o.id + k * 100000, date: `${+y - k}-${m}-${d}`, steps: (o.steps || []).map((x) => ({ ...x, on: x.on && `${+x.on.slice(0, 4) - k}${x.on.slice(4)}` })) }); } }); }
    if (st.deliverId != null) { const o = s.orders.find((x) => x.id === st.deliverId); if (o) { const today = new Date(s.now || Date.now()).toISOString().slice(0, 10); o.status = "delivered"; o.resolved = today; o.steps = [...(o.steps || []), { id: 1 + Math.max(0, ...(o.steps || []).map((x) => x.id)), s: "delivered", on: today, at: Date.now() }]; } }
    r.fulfill({ response: res, json: s });
  });
  const page = await ctx.newPage();
  page.on("response", async (res) => {
    try {
      const b = await res.body(), u = res.url(), k = u.includes("/__xk/") ? "theme" : "app", ct = res.headers()["content-type"] || "";
      net.all++; if (u.includes("/api/state")) net.state++;
      if (net.frozen) return;
      net.reqs[k]++; net.raw[k] += b.length; net.gz[k] += /image|font/.test(ct) ? b.length : zlib.gzipSync(b, { level: 6 }).length;
    } catch (e) {}
  });
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Performance.enable");
  if (c.dev === "phone") await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  return { ctx, page, cdp, net, st };
}

// ---------- tests ----------
async function idleBlock(page, cdp) {
  const t0 = await now(page);
  const busyPct = await busyOver(cdp, WIN);
  const frames = frameStats(await sampleFrames(page, FRAMES * 1000));
  const lt = await longtasks(page, t0, await now(page));
  return { busyPct, frames, longTasks: lt.n, longTaskMs: lt.ms };
}
// smooth scroll down the Orders list and back (rAF-driven so it is the same on every config); busy + frames while scrolling
async function scrollTest(page, cdp) {
  const t0 = await now(page), a = (await metrics(cdp)).TaskDuration;
  const r = await page.evaluate((ms) => new Promise((res) => {
    const list = document.querySelector("#list");
    let el = list; while (el && el !== document.body && !(el.scrollHeight > el.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(el).overflowY))) el = el.parentElement;
    const doc = !el || el === document.body; const sc = doc ? document.scrollingElement : el;
    const max = Math.max(0, Math.min(sc.scrollHeight - sc.clientHeight, list ? list.getBoundingClientRect().bottom + (doc ? scrollY : sc.scrollTop) - sc.clientHeight : 1e9));
    const d = []; let last = 0; const t0 = performance.now();
    const tick = (t) => { if (last) d.push(t - last); last = t; const k = (t - t0) / ms; const x = k < 0.5 ? k * 2 : 2 - k * 2; const e = x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; sc.scrollTop = Math.max(0, e) * max; if (k < 1) requestAnimationFrame(tick); else { sc.scrollTop = 0; res({ d, px: Math.round(max) }); } };
    requestAnimationFrame(tick);
  }), SCROLL * 1000);
  const z = (await metrics(cdp)).TaskDuration, t1 = await now(page), lt = await longtasks(page, t0, t1);
  return { distancePx: r.px, busyPct: +(((z - a) / ((t1 - t0) / 1000)) * 100).toFixed(1), frames: frameStats(r.d), longTasks: lt.n };
}
async function villageTest(page, cdp) {
  if (!(await page.evaluate(() => !!(window.XK && XK.village && XK.village.open)))) return { skipped: "XK.village not present" };
  const before = await snap(page, cdp, true), t = Date.now();
  await page.evaluate(() => XK.village.open(document.body, { from: "button" }));
  await page.waitForSelector(".xv.ready", { timeout: 20000 }).catch(() => {});
  const openMs = Date.now() - t; await sleep(1000);
  const inside = { ...(await idleBlock(page, cdp)), ...(await snap(page, cdp)) }; delete inside.task;
  await page.evaluate(() => XK.village.close()); await sleep(1500);
  const after1 = await snap(page, cdp, true);
  for (let i = 0; i < 5; i++) { await page.evaluate(() => XK.village.open(document.body, { from: "button" })); await page.waitForSelector(".xv.ready", { timeout: 20000 }).catch(() => {}); await sleep(800); await page.evaluate(() => XK.village.close()); await sleep(1200); }
  const after6 = await snap(page, cdp, true);
  const pick = (s) => ({ heapMB: s.heapMB, dom: s.dom, running: s.running });
  return { openMs, inside: { busyPct: inside.busyPct, frames: inside.frames, longTasks: inside.longTasks, dom: inside.dom, running: inside.running, heapMB: inside.heapMB }, before: pick(before), afterFirstClose: pick(after1), afterSixCycles: pick(after6) };
}
async function deliverTest(page, cdp, st) {
  const shim = await page.evaluate(() => !!(window.XK && XK.giftEvent && window.__xkDemo));
  const before = await snap(page, cdp);
  let how, id = null;
  if (shim) { how = "XK.giftEvent(deliver) via prototype shim"; await page.evaluate(() => XK.giftEvent(document.body, "deliver")); }
  else {
    id = await page.evaluate(() => { const r = [...document.querySelectorAll("#list .row")].find((x) => x.querySelector('.pill[data-s="ordered"],.pill[data-s="shipped"],.pill[data-s="exchange"]')); return r ? +r.dataset.id : null; });
    if (id == null) return { skipped: "no open order on screen" };
    if (!(await page.evaluate(() => typeof refresh === "function"))) return { skipped: "app refresh() not reachable" };
    st.deliverId = id; how = "plain app: /api/state rewritten in-browser for order " + id + ", then refresh()";
    await page.evaluate(() => refresh());
  }
  const t0 = await now(page), busyPct = await busyOver(cdp, 4), lt = await longtasks(page, t0, await now(page));
  const after = await snap(page, cdp);
  const ok = id == null ? null : await page.evaluate((id) => !!document.querySelector(`#list .row[data-id="${id}"] .pill[data-s="delivered"]`), id);
  return { how, rowShowsDelivered: ok, busyPct4s: busyPct, longTasks: lt.n, running: [before.running, after.running], dom: [before.dom, after.dom] };
}
async function hiddenTest(page, cdp, net, sec) {
  await page.evaluate(() => { Object.defineProperty(document, "visibilityState", { get: () => "hidden", configurable: true }); Object.defineProperty(document, "hidden", { get: () => true, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
  await sleep(500); const s0 = net.state, a = await snap(page, cdp); await sleep(sec * 1000); const b = await snap(page, cdp);
  return { seconds: sec, note: "simulated via visibility override (headless still runs rAF/animations unless the page stops them)", busyPct: +(((b.task - a.task) / sec) * 100).toFixed(1), running: b.running, stateFetches: net.state - s0 };
}
async function idleLong(page, cdp, net, sec) {
  const a = await snap(page, cdp, true), r0 = net.all, s0 = net.state; await sleep(sec * 1000); const b = await snap(page, cdp, true);
  return { seconds: sec, busyPct: +(((b.task - a.task) / sec) * 100).toFixed(1), requests: net.all - r0, stateFetches: net.state - s0, heapMB: [a.heapMB, b.heapMB], dom: [a.dom, b.dom], running: [a.running, b.running] };
}
async function navTest(page, cdp) {
  const a = await snap(page, cdp, true), t0 = Date.now();
  for (let i = 0; i < 30; i++) { await page.click(`.seg button[data-view="${["stores", "next", "orders"][i % 3]}"]`); await sleep(250); }
  const ms = Date.now() - t0; await sleep(1000); const b = await snap(page, cdp, true);
  return { switches: 30, ms, heapMB: [a.heapMB, b.heapMB], dom: [a.dom, b.dom], running: [a.running, b.running] };
}

async function runOne(browser, c) {
  const t0 = Date.now(); const s = await open(browser, c); const { page, cdp, net } = s;
  await page.goto(APP + "/", { waitUntil: "load" });
  await page.waitForSelector("#list .row", { timeout: 30000 });
  if (c.theme) await page.waitForSelector(".n-scene", { timeout: 20000 }).catch(() => {});
  const loadMs = Date.now() - t0;
  await sleep(SETTLE * 1000); net.frozen = true;
  const first = await snap(page, cdp);
  const kb = (x) => Math.round(x / 1024);
  const out = { name: c.name + (flags.long ? " +long" : ""), theme: c.theme || "none", quality: c.quality, dev: c.dev, level: first.level, loadMs,
    requests: net.reqs, gzKB: { theme: kb(net.gz.theme), app: kb(net.gz.app) }, rawKB: { theme: kb(net.raw.theme), app: kb(net.raw.app) },
    heapMB: first.heapMB, dom: first.dom, anims: first.anims, running: first.running, themeFiles: c.files ? c.files.css.length + c.files.js.length : 0 };
  out.idle = await idleBlock(page, cdp);
  out.scroll = await scrollTest(page, cdp); await sleep(500);
  if (flags.deliver) out.deliver = await deliverTest(page, cdp, s.st);
  if (flags.village) out.village = await villageTest(page, cdp);
  if (flags.nav) out.nav = await navTest(page, cdp);
  if (flags.idle) out.idleLong = await idleLong(page, cdp, net, flags.idle === true ? 60 : flags.idle);
  if (flags.hidden) out.hidden = await hiddenTest(page, cdp, net, flags.hidden === true ? 30 : flags.hidden);
  await s.ctx.close();
  return out;
}

function table(runs) {
  const h = "| config | level | busy % | fps | p95 ms | >16.7 % | >33 % | long tasks | heap MB | DOM | running anims | reqs theme/app | gz KB theme/app | scroll busy % | scroll fps | scroll p95 |";
  const rows = runs.map((r) => `| ${r.name} | ${r.level || "-"} | ${r.idle.busyPct} | ${r.idle.frames.fps} | ${r.idle.frames.p95} | ${r.idle.frames.over16} | ${r.idle.frames.over33} | ${r.idle.longTasks} | ${r.heapMB} | ${r.dom} | ${r.running} | ${r.requests.theme}/${r.requests.app} | ${r.gzKB.theme}/${r.gzKB.app} | ${r.scroll.busyPct} | ${r.scroll.frames.fps} | ${r.scroll.frames.p95} |`);
  return [h, h.replace(/[^|]/g, "-"), ...rows].join("\n");
}

(async () => {
  const list = configs.map(parse);
  const browser = await chromium.launch({ args: ["--js-flags=--expose-gc"] });
  const runs = [];
  for (const c of list) { // sequential on purpose
    process.stderr.write(`running ${c.name} ...\n`);
    try { runs.push(await runOne(browser, c)); } catch (e) { console.error(c.name, "failed:", e.message); }
  }
  await browser.close();
  let prev = {}; try { prev = JSON.parse(fs.readFileSync(OUT, "utf8")); } catch (e) {}
  const all = { ...(prev.runs || {}) };
  const tag = Object.keys(flags).filter((k) => !["out", "settle", "window", "frames", "scroll", "long"].includes(k)).join(",");
  for (const r of runs) all[r.name + (tag ? ` [${tag}]` : "")] = { ...r, when: new Date().toISOString(), windows: { settle: SETTLE, window: WIN, frames: FRAMES, scroll: SCROLL }, flags };
  fs.writeFileSync(OUT, JSON.stringify({ app: APP, updated: new Date().toISOString(), runs: all }, null, 2));
  console.log(table(runs));
  for (const r of runs) for (const k of ["deliver", "village", "nav", "idleLong", "hidden"]) if (r[k]) console.log(`${r.name} ${k}: ${JSON.stringify(r[k])}`);
  console.log("wrote " + OUT);
})();

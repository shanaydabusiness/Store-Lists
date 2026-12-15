// Visual regression: Christmas V4 (reference) vs V4-opt, same viewport, same frozen animation state. LOCAL app only.
//
//   APP_URL=http://localhost:3123 node mockups/christmas-v4-opt/bench/shots.cjs [--only desk-top,phone-orders] [--quality full] [--t 1500] [--out DIR]
//
// Shots: desk-top (1280x860 viewport: header + top of list), desk-full (full Orders page), crop-stats (#stats),
//        crop-logos (first 8 order rows with their logos), phone-orders / phone-stores / phone-next (390x844, DPR 2).
// Determinism: Math.random is seeded identically in both, snow (DOM flakes + canvas) is hidden, every animation is
// paused at --t ms (document.getAnimations().forEach(a => { a.pause(); a.currentTime = t })) right before each shot.
// Output: DIR/<shot>.v4.png, DIR/<shot>.opt.png, DIR/<shot>.cmp.png (v4 | opt | diff in red) and DIR/shots.json with diff %.
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const { themeFiles } = require("./lib.cjs");
const APP = (process.env.APP_URL || "http://localhost:3123").replace(/\/$/, "");
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(APP) || /railway/.test(APP)) { console.error("Refusing: only a local copy of the app (http://localhost:PORT)."); process.exit(1); }
const ROOT = path.join(__dirname, "..", "..");
const THEMES = { v4: path.join(ROOT, "christmas-v4"), opt: path.join(ROOT, "christmas-v4-opt") };
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = path.resolve(arg("out", "/tmp/claude-0/s/555479029664/scratchpad/opt/shots"));
const QUALITY = arg("quality", "full"), T = +arg("t", 1500);
const ONLY = arg("only", "") ? arg("only").split(",") : null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(OUT, { recursive: true });

const DEV = { desktop: { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 }, phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } };
const SHOTS = [
  { id: "desk-top", dev: "desktop", view: "orders" },
  { id: "desk-full", dev: "desktop", view: "orders", full: true },
  { id: "crop-stats", dev: "desktop", view: "orders", el: "#stats" },
  { id: "crop-logos", dev: "desktop", view: "orders", rows: 8 },
  { id: "phone-orders", dev: "phone", view: "orders" },
  { id: "phone-stores", dev: "phone", view: "stores" },
  { id: "phone-next", dev: "phone", view: "next" },
].filter((s) => !ONLY || ONLY.includes(s.id));

const SEED = `(() => { let s = 20261224 >>> 0; Math.random = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();`;
const FREEZE = (t) => {
  let st = document.getElementById("__shots"); if (!st) { st = document.createElement("style"); st.id = "__shots"; document.head.appendChild(st); }
  st.textContent = ".xk-snow,.xk-snowcv,canvas.xk-snowcv{visibility:hidden!important} *{transition:none!important;caret-color:transparent!important}";
  document.getAnimations().forEach((a) => { try { a.pause(); a.currentTime = t; } catch (e) {} });
  if (window.XK && XK.liftAlign) document.querySelectorAll(".xk").forEach((r) => XK.liftAlign(r)); // sprites: same phase as their originals
};

async function openTheme(browser, theme, dev) {
  const dir = THEMES[theme], files = themeFiles(path.join(dir, "preview.mjs"));
  const ctx = await browser.newContext(DEV[dev]);
  await ctx.addInitScript(SEED);
  await ctx.addInitScript((q) => { try { localStorage.setItem("xk-quality", q); } catch (e) {} }, QUALITY);
  await ctx.route("**/__xk/*", (r) => { const f = path.join(dir, "themes", path.basename(new URL(r.request().url()).pathname)); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: "" }); r.fulfill({ status: 200, contentType: f.endsWith(".css") ? "text/css" : "text/javascript", body: fs.readFileSync(f) }); });
  await ctx.route(APP + "/", async (r) => {
    const res = await r.fetch(); let h = await res.text();
    h = h.replace("</head>", files.css.map((f) => `<link rel="stylesheet" href="/__xk/${f}">`).join("") + "</head>").replace("</body>", files.js.map((f) => `<script src="/__xk/${f}"></script>`).join("") + "</body>");
    const headers = { ...res.headers(), "content-type": "text/html" }; delete headers["content-length"]; delete headers["content-encoding"]; delete headers["content-security-policy"];
    r.fulfill({ status: res.status(), body: h, headers });
  });
  const page = await ctx.newPage();
  await page.goto(APP + "/", { waitUntil: "load" });
  await page.waitForSelector("#list .row", { timeout: 30000 });
  await page.waitForSelector(".n-scene", { timeout: 20000 }).catch(() => {});
  await page.evaluate(() => document.fonts && document.fonts.ready); await sleep(4000);
  return { ctx, page };
}
async function shoot(page, s, file) {
  const cur = await page.evaluate(() => document.querySelector('.seg button[aria-pressed="true"]')?.dataset.view);
  if (cur !== s.view) { await page.click(`.seg button[data-view="${s.view}"]`); await sleep(2500); }
  await page.evaluate(() => window.scrollTo(0, 0)); await sleep(300);
  await page.evaluate(FREEZE, T); await sleep(150);
  const o = { path: file, caret: "hide" };
  if (s.el) return page.locator(s.el).screenshot(o);
  if (s.rows) {
    const box = await page.evaluate((n) => { const r = [...document.querySelectorAll("#list .row")].slice(0, n).map((x) => x.getBoundingClientRect()); if (!r.length) return null; const top = Math.min(...r.map((b) => b.top)) + scrollY, bot = Math.max(...r.map((b) => b.bottom)) + scrollY, l = Math.min(...r.map((b) => b.left)), rt = Math.max(...r.map((b) => b.right)); return { x: Math.max(0, l - 8), y: Math.max(0, top - 8), width: rt - l + 16, height: bot - top + 16 }; }, s.rows);
    if (!box) throw new Error("no rows");
    return page.screenshot({ ...o, fullPage: true, clip: box });
  }
  return page.screenshot({ ...o, fullPage: !!s.full });
}

(async () => {
  const browser = await chromium.launch();
  const res = {};
  for (const dev of ["desktop", "phone"]) {
    const list = SHOTS.filter((s) => s.dev === dev); if (!list.length) continue;
    for (const theme of ["v4", "opt"]) { // one page per theme and device, all its shots, then close
      const { ctx, page } = await openTheme(browser, theme, dev);
      for (const s of list) { try { await shoot(page, s, path.join(OUT, `${s.id}.${theme}.png`)); } catch (e) { (res[s.id] ||= {})["error_" + theme] = e.message; } }
      await ctx.close();
    }
  }
  await browser.close();
  for (const s of SHOTS) {
    const a = path.join(OUT, `${s.id}.v4.png`), b = path.join(OUT, `${s.id}.opt.png`);
    if (!fs.existsSync(a) || !fs.existsSync(b)) continue;
    try { res[s.id] = { ...(res[s.id] || {}), ...JSON.parse(execFileSync("python3", [path.join(__dirname, "diff.py"), a, b, path.join(OUT, `${s.id}.cmp.png`)]).toString()) }; }
    catch (e) { (res[s.id] ||= {}).diffError = e.message.split("\n")[0]; }
  }
  fs.writeFileSync(path.join(OUT, "shots.json"), JSON.stringify({ app: APP, quality: QUALITY, t: T, when: new Date().toISOString(), shots: res }, null, 2));
  console.log("| shot | diff % | v4 size | opt size |\n|---|---|---|---|");
  for (const [k, v] of Object.entries(res)) console.log(`| ${k} | ${v.diffPct ?? "err"} | ${(v.sizeA || []).join("x")} | ${(v.sizeB || []).join("x")} |${v.error_v4 || v.error_opt || v.diffError ? " " + (v.error_v4 || v.error_opt || v.diffError) : ""}`);
  console.log("wrote " + OUT);
})();

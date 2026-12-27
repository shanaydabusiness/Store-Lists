// Browser checks for the seasonal switches, on LOCAL throwaway servers with a pretend server clock (see SEASONS.md).
//
//   npm run check:seasons                 every check (about 6 minutes: several of them wait for a real midnight)
//   npm run check:seasons -- jan1 widths  only these (names below)
//
// Each check starts its own server (node --import ./test/helpers/fake-clock.mjs server/index.js) that believes it is a
// moment just before a boundary, with a new database in a temporary folder (the app's starting data), DATABASE_URL and
// Railway's variables removed, and SEASON_PUSH / WRAPPED_PUSH off: nothing here can reach the real data or send a
// notification. The browser keeps its own (real) clock unless a check changes it, like a phone would.
const { chromium } = require("playwright");
const { spawn } = require("child_process");
const fs = require("fs"), os = require("os"), path = require("path"), net = require("net");

const root = path.join(__dirname, "..");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const T = (s) => Date.parse(s);
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

// ---------- servers ----------
const freePort = () => new Promise((resolve, reject) => {
  const s = net.createServer().once("error", reject).listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => resolve(p)); });
});
const running = new Set();
async function server(when) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-check-"));
  const port = await freePort();
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== "DATABASE_URL" && !k.startsWith("RAILWAY_")));
  const p = spawn(process.execPath, ["--import", "./test/helpers/fake-clock.mjs", "server/index.js"], {
    cwd: root, env: { ...env, PGLITE_DIR: dir, PORT: String(port), FAKE_NOW: when, SEASONS_ON: "1", SEASON_PUSH: "off", WRAPPED_PUSH: "off" }, stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("server didn't start:\n" + log)), 60000);
    const on = (d) => { log += d; if (log.includes("running on")) { clearTimeout(t); resolve(); } };
    p.stdout.on("data", on); p.stderr.on("data", on);
    p.once("exit", (c) => { clearTimeout(t); reject(new Error(`server exited (${c}):\n` + log)); });
  });
  const srv = {
    url: `http://127.0.0.1:${port}/`, log: () => log,
    stop: async () => {
      running.delete(srv);
      if (p.exitCode === null) { const gone = new Promise((r) => p.once("exit", r)); p.kill("SIGTERM"); await Promise.race([gone, sleep(6000)]); if (p.exitCode === null) p.kill("SIGKILL"); }
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
  running.add(srv);
  return srv;
}

// ---------- pages ----------
let browser;
async function open(srv, opts = {}, url = "") {
  const ctx = await browser.newContext({ ...PHONE, ...opts.context });
  if (opts.init) await ctx.addInitScript(opts.init.fn, opts.init.arg);
  const page = await ctx.newPage();
  const errors = [], requests = [];
  let loads = 0;
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("request", (r) => requests.push(new URL(r.url()).pathname));
  page.on("load", () => loads++);
  await page.goto(srv.url + url);
  await page.waitForSelector("#stats .stat");
  return { ctx, page, errors, requests, loads: () => loads };
}
// the server's time, as the page knows it
const serverNow = (page) => page.evaluate(() => window.SEASON.now());
async function until(page, iso, plus = 0) { const d = T(iso) + plus - (await serverNow(page)); if (d > 0) await sleep(d); }
const state = (page) => page.evaluate(() => {
  const h = document.documentElement, q = (s) => !!document.querySelector(s);
  return {
    xmas: h.classList.contains("xmas"), ny: h.classList.contains("ny"), xmasFiles: q('link[href*="/xmas/"], script[src*="/xmas/"]'),
    nyFiles: q("#ny-css, #ny-js"), tab: document.querySelector('link[rel="icon"]').getAttribute("href"), wrapped: q("#wrBanner, #wrappedConfig, #wr-css"), today: document.getElementById("today")?.textContent || "",
    count: document.querySelector(".ny-count")?.textContent || "", big: document.querySelector(".ny-big .n")?.textContent || "",
    pill: q(".ny-final"), cel: q(".ny-cel"), card: q(".ny-card"), decor: q(".ny-sky, .ny-head, .ny-card, .ny-final, .ny-big, .ny-cel, .ny-count, [data-ny]"),
    seen: localStorage.getItem("ny-2027-celebrated"), phase: window.NewYear ? window.NewYear.phase : null,
  };
});
// The views and New Order: the top bar's on computers and tablets, the dock's on phones (whichever is showing)
const goView = (page, view) => page.click(`.bar nav button[data-view="${view}"]:visible, #dock .dk[data-view="${view}"]:visible`);
const newOrder = (page) => page.click("#newBtn:visible, #dockNew:visible");
// someone filling in a new order
async function startOrder(page, storeName) {
  await newOrder(page);
  await page.waitForSelector("#backdrop.open");
  await page.fill("#fAmount", "42.50");
  await page.fill("#fStore", storeName);
  await page.focus("#fStore");
}
async function finishOrder(page) {
  if (!(await page.evaluate(() => document.getElementById("byVal")?.textContent.trim()))) {
    await page.click("#byBtn"); await page.click("#byMenu .fitem");
  }
  await page.click("#saveBtn");
  // a device's first save asks who's using it (once)
  if (await page.waitForSelector("#whoBg.open", { timeout: 1500 }).catch(() => null)) await page.click("#whoPick button");
  await page.waitForFunction(() => !document.querySelector("#backdrop.open"));
}
const hasOrder = (page, name) => page.evaluate(async (n) => (await (await fetch("/api/state")).json()).orders.some((o) => o.store === n), name);

// ---------- results ----------
const results = [];
function check(name, ok, detail = "") { results.push({ name, ok: !!ok, detail }); console.log(`${ok ? "  ✓" : "  ✗"} ${name}${detail ? ` (${detail})` : ""}`); }
const noOverlap = (s, where) => check(`${where}: never Christmas and New Year's at once`, !((s.xmas || s.xmasFiles) && (s.ny || s.nyFiles)));

// ---------- the checks ----------
const CHECKS = {
  // December 25 → 26 on an open page: Christmas and Wrapped go together, New Year's arrives (one quiet reload)
  async dec26() {
    const srv = await server("2026-12-25T23:59:35-05:00");
    try {
      const a = await open(srv);
      await sleep(1500);
      let s = await state(a.page);
      check("Dec 25 11:59 PM: Christmas is on", s.xmas && s.xmasFiles && !s.ny && !s.nyFiles);
      check("Dec 25 11:59 PM: Store Wrapped is on", s.wrapped);
      await until(a.page, "2026-12-25T23:59:59-05:00");
      s = await state(a.page);
      check("Dec 25 11:59:59 PM: still Christmas and Wrapped", s.xmas && s.wrapped && !s.ny);
      const loads = a.loads();
      await until(a.page, "2026-12-26T00:00:00-05:00", 5000);
      await a.page.waitForSelector("#stats .stat");
      await a.page.waitForFunction(() => document.documentElement.classList.contains("ny"), null, { timeout: 15000 }).catch(() => {});
      s = await state(a.page);
      check("Dec 26 12:00 AM: Christmas is gone", !s.xmas && !s.xmasFiles, `page reloaded ${a.loads() - loads} time(s)`);
      check("Dec 26 12:00 AM: Store Wrapped is gone", !s.wrapped);
      check("Dec 26 12:00 AM: Grand Midnight is on", s.ny && s.nyFiles && /6 days till 2027/.test(s.today), s.today);
      check("Dec 26: one reload only", a.loads() - loads === 1);
      noOverlap(s, "Dec 26");
      check("Dec 26: no page errors", !a.errors.length, a.errors.join(" | "));

      // a second page, in the middle of a new order at midnight: nothing interrupts it
      await a.ctx.close();
    } finally { await srv.stop(); }
    const srv2 = await server("2026-12-25T23:59:25-05:00");
    try {
      const b = await open(srv2);
      await sleep(2500); // Christmas finishes loading first
      await until(b.page, "2026-12-25T23:59:50-05:00");
      await startOrder(b.page, "Midnight Test Store");
      const loads = b.loads();
      await until(b.page, "2026-12-26T00:00:00-05:00", 6000);
      let s = await state(b.page);
      check("Midnight while adding an order (Dec 26): no reload", b.loads() === loads);
      const typed = await b.page.inputValue("#fStore"), sheet = await b.page.isVisible("#backdrop.open");
      if (process.env.CHECK_SHOTS && !(typed && sheet)) await b.page.screenshot({ path: path.join(process.env.CHECK_SHOTS, "dec26-busy.png") });
      check("Midnight while adding an order (Dec 26): what was typed is still there", typed === "Midnight Test Store" && sheet, `${typed}, sheet ${sheet ? "open" : "closed"}`);
      check("Midnight while adding an order (Dec 26): Wrapped is gone even so", !s.wrapped);
      await finishOrder(b.page);
      await b.page.waitForFunction(() => document.documentElement.classList.contains("ny"), null, { timeout: 15000 }).catch(() => {});
      await b.page.waitForSelector("#stats .stat");
      s = await state(b.page);
      check("…the order is saved", await hasOrder(b.page, "Midnight Test Store"));
      check("…then Christmas gives way to Grand Midnight", !s.xmas && s.ny && b.loads() === loads + 1);
      await b.ctx.close();
    } finally { await srv2.stop(); }
  },

  // New Year's Eve: the live countdown follows the server, whatever this device's clock or time zone says
  async dec31() {
    const srv = await server("2026-12-31T21:30:00-05:00");
    try {
      const a = await open(srv);
      await sleep(1200);
      const t = await serverNow(a.page), s = await state(a.page);
      const left = Math.ceil((T("2027-01-01T00:00:00-05:00") - t) / 1000), want = `${Math.floor(left / 3600)}:${String(Math.floor(left / 60) % 60).padStart(2, "0")}`;
      check("Dec 31: hours, minutes and seconds till 2027", s.count.startsWith(want) && /^\d:\d\d:\d\d till 2027$/.test(s.count) && s.today.startsWith("New Year's Eve"), s.count);
      const c1 = s.count; await sleep(2100);
      check("Dec 31: it ticks every second", (await state(a.page)).count !== c1);
      await a.ctx.close();
      // a phone whose clock is 3 days and 5 hours fast, in Tokyo
      const b = await open(srv, { context: { timezoneId: "Asia/Tokyo" }, init: { fn: (off) => {
        const R = Date; class D extends R { constructor(...a) { if (a.length) super(...a); else super(R.now() + off); } static now() { return R.now() + off; } } globalThis.Date = D;
      }, arg: (3 * 24 + 5) * 3600e3 } });
      await sleep(1200);
      const t2 = await serverNow(b.page), s2 = await state(b.page);
      const left2 = Math.ceil((T("2027-01-01T00:00:00-05:00") - t2) / 1000);
      check("Dec 31, wrong clock and time zone on the phone: same countdown as the server", s2.count.startsWith(`${Math.floor(left2 / 3600)}:${String(Math.floor(left2 / 60) % 60).padStart(2, "0")}`) && !s2.cel, s2.count);
      await b.ctx.close();
    } finally { await srv.stop(); }
    // and before the season: a phone that thinks it's December 28 doesn't get New Year's early
    const srv2 = await server("2026-12-20T12:00:00-05:00");
    try {
      const c = await open(srv2, { init: { fn: (off) => {
        const R = Date; class D extends R { constructor(...a) { if (a.length) super(...a); else super(R.now() + off); } static now() { return R.now() + off; } } globalThis.Date = D;
      }, arg: 8 * 24 * 3600e3 } });
      await sleep(1500);
      const s = await state(c.page);
      check("Dec 20 on the server, Dec 28 on the phone: Christmas, not New Year's", s.xmas && !s.ny && !s.nyFiles);
      await c.ctx.close();
    } finally { await srv2.stop(); }
  },

  // the last ten seconds and the celebration, untouched
  async midnight() {
    const srv = await server("2026-12-31T23:59:38-05:00");
    try {
      const a = await open(srv);
      await until(a.page, "2026-12-31T23:59:51-05:00", 200);
      let s = await state(a.page);
      const dim1 = await a.page.evaluate(() => +getComputedStyle(document.querySelector(".ny-big-dim") || document.body).opacity);
      check("Final 10 seconds: a big gold number", s.big && +s.big <= 9 && +s.big >= 8 && !s.pill, `showing ${s.big}`);
      await until(a.page, "2026-12-31T23:59:57-05:00", 300);
      s = await state(a.page);
      const dim2 = await a.page.evaluate(() => +getComputedStyle(document.querySelector(".ny-big-dim")).opacity);
      check("Final 10 seconds: counts down and the page dims", +s.big <= 3 && dim2 > dim1, `${s.big}, dim ${dim1.toFixed(2)} → ${dim2.toFixed(2)}`);
      await until(a.page, "2027-01-01T00:00:00-05:00", 600);
      s = await state(a.page);
      check("Midnight: straight into the celebration", s.cel && !s.big && s.count === "Happy New Year!" && s.seen === "1");
      check("Midnight: the celebration has a Skip button and no sound", await a.page.isVisible(".ny-cel-skip") && !(await a.page.$("audio, video")));
      await sleep(7600);
      s = await state(a.page);
      check("After 7 seconds: back to the page, the January 1 card in place", !s.cel && s.card && !(await a.page.$(".ny-cel canvas")));
      check("Midnight: no page errors", !a.errors.length, a.errors.join(" | "));
      await a.ctx.close();
    } finally { await srv.stop(); }
  },

  async skip() {
    const srv = await server("2026-12-31T23:59:42-05:00");
    try {
      const a = await open(srv);
      await until(a.page, "2026-12-31T23:59:53-05:00");
      await a.page.click(".ny-big-skip");
      await sleep(500);
      let s = await state(a.page);
      check("Skip in the last 10 seconds: the big numbers go, a small countdown stays", !s.big && s.pill);
      await until(a.page, "2027-01-01T00:00:00-05:00", 1500);
      s = await state(a.page);
      check("Skip: no celebration at midnight (Replay still offers it)", !s.cel && s.count === "Happy New Year!" && s.card);
      await a.page.click(".ny-replay"); await sleep(400);
      check("Replay on the January 1 card", (await state(a.page)).cel);
      await a.ctx.close();
    } finally { await srv.stop(); }
  },

  // midnight in the middle of a new order: a small countdown, the celebration waits until the order is saved
  async busy() {
    const srv = await server("2026-12-31T23:59:36-05:00");
    try {
      const a = await open(srv);
      await until(a.page, "2026-12-31T23:59:45-05:00");
      await startOrder(a.page, "New Year Test Store");
      await until(a.page, "2026-12-31T23:59:54-05:00");
      let s = await state(a.page);
      check("Adding an order in the last 10 seconds: the small countdown instead of the big one", s.pill && !s.big);
      await until(a.page, "2027-01-01T00:00:00-05:00", 3000);
      s = await state(a.page);
      check("Adding an order at midnight: no celebration over the sheet", !s.cel && (await a.page.isVisible("#backdrop.open")) && (await a.page.inputValue("#fStore")) === "New Year Test Store");
      await finishOrder(a.page);
      await a.page.waitForSelector(".ny-cel", { timeout: 6000 }).catch(() => {});
      s = await state(a.page);
      check("Order saved, then the celebration plays", s.cel && (await hasOrder(a.page, "New Year Test Store")));
      await a.ctx.close();
    } finally { await srv.stop(); }
  },

  // January 1: the first visit celebrates, once; replays only when asked; the notification never replays it
  async jan1() {
    const srv = await server("2027-01-01T10:00:00-05:00");
    try {
      const a = await open(srv, {}, "?newyear=2027"); // as if opened from the January 1 notification
      await a.page.waitForSelector(".ny-cel", { timeout: 4000 }).catch(() => {});
      let s = await state(a.page);
      check("Jan 1, first visit (from the notification): the celebration plays", s.cel && s.seen === "1");
      check("Jan 1: the notification's address is tidied away", !(await a.page.evaluate(() => location.search)));
      await a.page.click(".ny-cel-skip"); await sleep(600);
      check("Skip ends it at once", !(await state(a.page)).cel);
      for (let i = 0; i < 3; i++) { await a.page.reload(); await a.page.waitForSelector("#stats .stat"); await sleep(1800); }
      s = await state(a.page);
      check("Jan 1: three reloads, no repeat", !s.cel && s.card && s.count === "Happy New Year!");
      await a.page.goto(srv.url + "?newyear=2027"); await a.page.waitForSelector("#stats .stat"); await sleep(1800);
      check("Jan 1: opening the notification again doesn't replay it", !(await state(a.page)).cel);
      // the notification tapped while the app is already open (the service worker's message)
      await a.page.evaluate(() => navigator.serviceWorker.dispatchEvent(new MessageEvent("message", { data: { type: "open", url: "/?newyear=2027" } })));
      await sleep(1500);
      check("Jan 1: …nor while the app is open", !(await state(a.page)).cel);
      await a.page.evaluate(() => localStorage.removeItem("ny-2027-celebrated"));
      await a.page.evaluate(() => navigator.serviceWorker.dispatchEvent(new MessageEvent("message", { data: { type: "open", url: "/?newyear=2027" } })));
      await a.page.waitForSelector(".ny-cel", { timeout: 4000 }).catch(() => {});
      check("Jan 1: the notification on a device that hasn't seen it: plays", (await state(a.page)).cel);
      await a.page.click(".ny-cel-skip"); await sleep(500);
      // Replay in the settings (the logo's sheet)
      await a.page.click("#brandBtn"); await a.page.waitForSelector("#pushBackdrop.open");
      await a.page.waitForSelector("[data-ny-replay]");
      check("Settings: New Year's theme and Replay", (await a.page.textContent("#seasonPrefs")).includes("New Year's theme") && !(await a.page.textContent("#seasonPrefs")).includes("Christmas"));
      await a.page.click("[data-ny-replay]");
      await a.page.waitForSelector(".ny-cel", { timeout: 3000 }).catch(() => {});
      check("Settings: Replay closes the sheet and plays", (await state(a.page)).cel && !(await a.page.isVisible("#pushBackdrop.open")));
      check("Jan 1: no page errors", !a.errors.length, a.errors.join(" | "));
      await a.ctx.close();
      // a device that already saw it (on another day's visit... or at midnight): nothing on opening
      const b = await open(srv, { init: { fn: () => localStorage.setItem("ny-2027-celebrated", "1") } });
      await sleep(2000);
      check("Jan 1: a device that already saw it isn't shown it again", !(await state(b.page)).cel);
      await b.ctx.close();
      // reduced motion: a short fade, no fireworks
      const c = await open(srv, { context: { reducedMotion: "reduce" } });
      await c.page.waitForSelector(".ny-cel", { timeout: 4000 }).catch(() => {});
      const rm = await c.page.evaluate(() => ({ rm: !!document.querySelector(".ny-cel.rm"), canvas: !!document.querySelector(".ny-cel canvas") }));
      check("Reduce Motion: the words fade in and out, no fireworks or confetti", rm.rm && !rm.canvas);
      await sleep(4600);
      check("Reduce Motion: over in about 4 seconds", !(await state(c.page)).cel);
      await c.ctx.close();
    } finally { await srv.stop(); }
  },

  async rmFinal() {
    const srv = await server("2026-12-31T23:59:40-05:00");
    try {
      const a = await open(srv, { context: { reducedMotion: "reduce" } });
      await until(a.page, "2026-12-31T23:59:54-05:00");
      const s = await state(a.page);
      check("Reduce Motion, last 10 seconds: the small countdown, no big numbers", s.pill && !s.big);
      await a.ctx.close();
    } finally { await srv.stop(); }
  },

  // a tab in the background at midnight does nothing, then celebrates when it's looked at again
  async hidden() {
    const srv = await server("2026-12-31T23:59:42-05:00");
    try {
      const a = await open(srv);
      const vis = (v) => a.page.evaluate((v) => { Object.defineProperty(document, "visibilityState", { configurable: true, get: () => v }); Object.defineProperty(document, "hidden", { configurable: true, get: () => v === "hidden" }); document.dispatchEvent(new Event("visibilitychange")); }, v);
      await until(a.page, "2026-12-31T23:59:46-05:00");
      await vis("hidden");
      const c1 = (await state(a.page)).count; await sleep(2200);
      check("Hidden: the countdown stops updating", (await state(a.page)).count === c1 && (await a.page.evaluate(() => document.documentElement.classList.contains("ny-paused"))));
      await until(a.page, "2027-01-01T00:00:00-05:00", 2500);
      let s = await state(a.page);
      check("Hidden at midnight: no big numbers or celebration in the background", !s.cel && !s.big);
      await vis("visible");
      await sleep(300);
      s = await state(a.page);
      check("Seen again: caught up straight away", s.count === "Happy New Year!");
      await a.page.waitForSelector(".ny-cel", { timeout: 4000 }).catch(() => {});
      check("Seen again: the celebration it missed", (await state(a.page)).cel);
      await a.ctx.close();
    } finally { await srv.stop(); }
  },

  // January 1 → 2: Happy New Year becomes Welcome to 2027, the card goes
  async jan2() {
    const srv = await server("2027-01-01T23:59:48-05:00");
    try {
      const a = await open(srv, { init: { fn: () => localStorage.setItem("ny-2027-celebrated", "1") } });
      await sleep(800);
      let s = await state(a.page);
      check("Jan 1 11:59 PM: Happy New Year! and the card", s.count === "Happy New Year!" && s.card);
      await until(a.page, "2027-01-02T00:00:00-05:00", 1200);
      s = await state(a.page);
      check("Jan 2: Welcome to 2027, no card, no celebration", s.count === "Welcome to 2027" && !s.card && !s.cel);
      await a.ctx.close();
    } finally { await srv.stop(); }
    // January 3, first visit of the year on this device: the greeting, no celebration (January 1 has passed)
    const srv2 = await server("2027-01-03T12:00:00-05:00");
    try {
      const b = await open(srv2);
      await sleep(2000);
      const s = await state(b.page);
      check("Jan 3, first visit: Welcome to 2027, no celebration, no card", s.count === "Welcome to 2027" && !s.cel && !s.card);
      await b.ctx.close();
    } finally { await srv2.stop(); }
  },

  // January 5: everything goes, in place; Christmas doesn't come back, even on a device that had it "On"
  async jan5() {
    const srv = await server("2027-01-04T23:59:44-05:00");
    try {
      const a = await open(srv, { init: { fn: () => { if (!sessionStorage.getItem("seeded")) { localStorage.setItem("xmas-theme", "on"); sessionStorage.setItem("seeded", "1"); } } } });
      await sleep(1000);
      let s = await state(a.page);
      check("Jan 4 11:59 PM, Christmas set to On: New Year's, not Christmas", s.ny && !s.xmas && !s.xmasFiles && /Welcome to 2027/.test(s.today));
      check("Jan 4: the browser tab's icon is gold", s.tab === "/icon-gold.svg", s.tab);
      check("The old Christmas: On choice is forgotten", (await a.page.evaluate(() => localStorage.getItem("xmas-theme"))) === null);
      await a.page.click("#brandBtn"); await a.page.waitForSelector("#pushBackdrop.open");
      const loads = a.loads(), before = await a.page.evaluate(() => document.getElementById("today").textContent);
      await until(a.page, "2027-01-05T00:00:00-05:00", 2500);
      check("Jan 5 with the settings sheet open: waits", (await state(a.page)).ny);
      await a.page.click("#pushClose"); await sleep(2500);
      s = await state(a.page);
      check("Jan 5: every New Year's decoration, countdown and file is gone, in place", !s.ny && !s.nyFiles && !s.decor && !s.count && a.loads() === loads, s.today);
      check("Jan 5: the browser tab's icon is the regular one", s.tab === "/icon.svg", s.tab);
      const own = await a.page.evaluate(() => new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }));
      check("Jan 5: the date line is the app's own again", s.today === own, `${before} → ${s.today}`);
      check("Jan 5: no Christmas, no Wrapped", !s.xmas && !s.xmasFiles && !s.wrapped);
      await a.page.click("#brandBtn"); await a.page.waitForSelector("#pushBackdrop.open");
      check("Jan 5: no seasonal settings left", await a.page.evaluate(() => document.getElementById("seasonPrefs").hidden));
      await a.page.click("#pushClose");
      await a.page.reload(); await a.page.waitForSelector("#stats .stat"); await sleep(1200);
      s = await state(a.page);
      check("Jan 5 after a reload: the regular app", !s.ny && !s.xmas && !s.xmasFiles && !s.nyFiles && !a.requests.slice(-60).some((r) => r.startsWith("/newyear/")));
      check("Jan 5: no page errors", !a.errors.length, a.errors.join(" | "));
      await a.ctx.close();
    } finally { await srv.stop(); }
  },

  // during New Year's: devices with Christmas On get New Year's; the app works as always; turning it off and on
  async app() {
    const srv = await server("2026-12-28T15:00:00-05:00");
    try {
      const a = await open(srv, { init: { fn: () => { localStorage.setItem("xmas-theme", "on"); localStorage.setItem("xk-quality", "full"); } } });
      await sleep(1500);
      let s = await state(a.page);
      check("Dec 28, Christmas On: New Year's takes over", s.ny && !s.xmas && !a.requests.some((r) => r.startsWith("/xmas/")));
      check("Dec 28: calendar days", /4 days till 2027/.test(s.today), s.today);
      // Orders
      await startOrder(a.page, "Theme Check Store"); await finishOrder(a.page);
      check("Orders: adding an order works", await hasOrder(a.page, "Theme Check Store"));
      await a.page.click("#list .row"); await a.page.waitForSelector("#backdrop.open"); await a.page.click("#closeBtn");
      await a.page.click('#filters .fbtn'); await a.page.waitForSelector("#fmenu:not([hidden]), .fmenu-bg.open").catch(() => {}); await a.page.keyboard.press("Escape").catch(() => {});
      await a.page.mouse.click(5, 300);
      // Stores
      await goView(a.page, "stores"); await sleep(400);
      check("Stores: dressed (sky)", await a.page.evaluate(() => !!document.querySelector(".ny-sky") && !document.getElementById("view-stores").hidden));
      await a.page.click("#cards .chip"); await a.page.waitForSelector("#drawer.open");
      check("Stores: a store's panel opens", await a.page.isVisible("#drawer.open"));
      await a.page.click("#dClose"); await sleep(300);
      // Up Next
      await goView(a.page, "next"); await sleep(400);
      check("Up Next: gold heading", await a.page.evaluate(() => !!document.querySelector("#view-next .hero h1 .ny-head")));
      await goView(a.page, "orders"); await sleep(300);
      // a profile
      // a profile: a page in Squad, and Back returns to Orders
      await a.page.evaluate(() => openPerson(Object.keys(PEOPLE)[0])); await a.page.waitForSelector("#sqProfile:not([hidden]) #sqName");
      check("Squad: a profile opens", await a.page.isVisible("#view-squad #sqName"));
      await a.page.goBack(); await sleep(300);
      check("Squad: Back returns to Orders", await a.page.isVisible("#view-orders"));
      // settings: turning it off and on, in place
      await a.page.click("#brandBtn"); await a.page.waitForSelector("#pushBackdrop.open");
      await a.page.waitForFunction(() => !document.getElementById("pushBody").textContent.includes("Loading"), null, { timeout: 8000 }).catch(() => {});
      const pb = await a.page.evaluate(() => ({ t: document.getElementById("pushBody").textContent.trim(), err: !!document.querySelector("#pushBody .add-error") }));
      check("Settings: the notification settings still load", pb.t.length > 20 && !pb.err, pb.t.slice(0, 70));
      const loads = a.loads();
      await a.page.click('#seasonPrefs [data-v="off"]'); await a.page.click("#pushClose"); await sleep(2000);
      s = await state(a.page);
      check("New Year's Off on this device: the regular app, in place", !s.ny && !s.decor && !s.xmas && a.loads() === loads);
      await a.page.click("#brandBtn"); await a.page.waitForSelector("#pushBackdrop.open");
      await a.page.click('#seasonPrefs [data-v="auto"]'); await a.page.click("#pushClose"); await sleep(2500);
      s = await state(a.page);
      check("…and back to Automatic", s.ny && !s.xmas && a.loads() === loads);
      check("Dec 28: no page errors", !a.errors.length, a.errors.join(" | "));
      await a.ctx.close();
    } finally { await srv.stop(); }
  },

  // the seasonal settings change in a deploy (a theme turned off early): open pages reload once, when idle
  async deploy() {
    const srv = await server("2026-12-28T15:00:00-05:00");
    try {
      const a = await open(srv);
      await sleep(1000);
      let changed = false;
      await a.ctx.route("**/api/state", async (r) => { const resp = await r.fetch(); await r.fulfill({ response: resp, headers: { ...resp.headers(), "x-seasons": changed ? "new-settings" : resp.headers()["x-seasons"] } }); });
      const loads = a.loads();
      await startOrder(a.page, "Deploy Check Store");
      changed = true;
      await a.page.evaluate(() => load()); // the app's 20-second refresh, now
      await sleep(2500);
      check("New seasonal settings while adding an order: no reload yet", a.loads() === loads && (await a.page.inputValue("#fStore")) === "Deploy Check Store");
      await finishOrder(a.page);
      await a.page.waitForFunction((n) => performance.getEntriesByType("navigation").length && document.readyState === "complete", null).catch(() => {});
      await sleep(3500);
      check("…then one quiet reload once it's saved", a.loads() === loads + 1 && (await hasOrder(a.page, "Deploy Check Store")));
      await a.page.waitForSelector("#stats .stat");
      await a.page.evaluate(() => load()); await sleep(2500);
      await a.page.evaluate(() => load()); await sleep(2500);
      check("…and only once, even while a server keeps sending settings this page doesn't have", a.loads() === loads + 1);
      await a.ctx.close();
    } finally { await srv.stop(); }
  },

  // every width: nothing sideways, the decorations in place
  async widths() {
    const srv = await server("2027-01-01T12:00:00-05:00");
    try {
      const sizes = [[320, 640, true], [375, 812, true], [390, 844, true], [430, 932, true], [768, 1024, true], [1024, 1366, true], [1280, 800, false], [1440, 900, false]];
      for (const [w, h, touch] of sizes) {
        for (const view of ["orders", "stores", "next"]) {
          const a = await open(srv, { context: { viewport: { width: w, height: h }, isMobile: touch && w < 1024, hasTouch: touch }, init: { fn: () => localStorage.setItem("ny-2027-celebrated", "1") } });
          if (view !== "orders") await goView(a.page, view);
          await sleep(900);
          const r = await a.page.evaluate(() => ({ over: document.documentElement.scrollWidth - document.documentElement.clientWidth, sky: !!document.querySelector(".ny-sky"),
            head: [...document.querySelectorAll(".ny-head")].some((e) => !e.closest("[hidden]")), year: [...document.querySelectorAll(".ny-sky text")].some((t) => /^\d{4}$/.test(t.textContent)) }));
          const needHead = view !== "stores";
          check(`${w}×${h} ${view}: fits, decorated`, r.over <= 0 && r.sky && (!needHead || r.head), `${r.over > 0 ? `${r.over}px too wide` : ""}${r.year ? " big 2027" : ""}`);
          await a.ctx.close();
        }
      }
    } finally { await srv.stop(); }
  },
};

(async () => {
  const want = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const names = want.length ? want : Object.keys(CHECKS);
  const bad = names.filter((n) => !CHECKS[n]); if (bad.length) { console.error(`Unknown: ${bad.join(", ")}. Checks: ${Object.keys(CHECKS).join(", ")}`); process.exit(2); }
  browser = await chromium.launch();
  const t0 = Date.now();
  try {
    for (const n of names) {
      console.log(`\n${n}`);
      try { await CHECKS[n](); } catch (e) { check(`${n} ran to the end`, false, String(e).split("\n")[0]); }
    }
  } finally {
    await browser.close();
    for (const s of [...running]) await s.stop();
  }
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length} of ${results.length} checks passed in ${Math.round((Date.now() - t0) / 1000)} s.`);
  if (process.env.CHECK_OUT) fs.writeFileSync(process.env.CHECK_OUT, JSON.stringify(results, null, 2));
  process.exit(failed.length ? 1 : 0);
})();

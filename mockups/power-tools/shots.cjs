// Draws Extras (Packages and Tags) into the real screens, using the demo site on localhost:3100:
//   SEED=demo PORT=3100 npm start    then    node mockups/power-tools/shots.cjs
// Made-up people, orders and packages. It's "Dec 27, 2026" in every shot.
const { chromium } = require("playwright"), fs = require("fs"), D = __dirname + "/";
const css = fs.readFileSync(D + "changes.css", "utf8"), js = fs.readFileSync(D + "draw.js", "utf8"), errs = [];
const steps = (...l) => l.map(([s, on], i) => ({ id: 900 + i, s, on, at: Date.parse(on + "T15:00Z") }));
const CHANGE = {
  3: { date: "2026-12-22", status: "shipped", steps: steps(["ordered", "2026-12-22"], ["shipped", "2026-12-24"]) },
  2: { date: "2026-12-06", status: "exchange", resolved: "2026-12-15", steps: steps(["ordered", "2026-12-06"], ["shipped", "2026-12-08"], ["delivered", "2026-12-11"], ["exchange", "2026-12-15"]) },
  5: { date: "2026-12-13", steps: steps(["ordered", "2026-12-13"], ["shipped", "2026-12-15"]) },
  7: { date: "2026-12-10", resolved: "2026-12-16", steps: steps(["ordered", "2026-12-10"], ["shipped", "2026-12-12"], ["delivered", "2026-12-16"]) },
};
(async () => {
  const b = await chromium.launch();
  const open = async (w, h, extras) => {
    const m = w < 641, c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: m, hasTouch: m, serviceWorkers: "block", timezoneId: "America/New_York" });
    await c.addInitScript(() => { localStorage.setItem("me", "Maya"); localStorage.setItem("pushCard", "done"); Object.defineProperty(Notification, "permission", { get: () => "default" }); });
    await c.route(/\/api\/state/, async r => { const x = await r.fetch(), s = await x.json();
      s.me = { name: "Maya", role: "member", device: "iPhone" }; s.activity = [];
      s.orders = s.orders.map(o => ({ ...o, ...CHANGE[o.id] })); r.fulfill({ response: x, json: s }); });
    const p = await c.newPage(); p.setDefaultTimeout(8000); p.on("pageerror", e => errs.push(e.message));
    await p.clock.setFixedTime(new Date("2026-12-27T15:00:00Z"));
    await p.goto("http://localhost:3100"); await p.waitForSelector("#list .row"); await p.addStyleTag({ content: css }); await p.addScriptTag({ content: js });
    if (extras) await p.evaluate(() => PW.rows()); return p;
  };
  const shot = async (p, n) => { await p.waitForTimeout(900); await p.screenshot({ path: D + n + ".png" });
    if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errs.push(n + " overflows"); await p.context().close(); };
  let p;
  const S = 844;
  p = await open(390, S, false); await p.evaluate(() => scrollTo(0, 400)); await shot(p, "s-off");
  p = await open(390, S, true); await p.evaluate(() => scrollTo(0, 400)); await shot(p, "s-on");
  p = await open(390, S, true); await shot(p, "s-top");
  p = await open(390, S, false); await p.click("#brandBtn"); await p.waitForSelector("#acctCode"); await p.evaluate(() => PW.settings()); await shot(p, "s-settings");
  p = await open(390, S, true); await p.click('#list .row[data-id="2"]'); await p.waitForTimeout(300); await p.evaluate(() => PW.order()); await shot(p, "s-order");
  for (const [n, h] of [["list", S], ["add", S], ["coming", S], ["back", S]]) { p = await open(390, h, true); await p.evaluate(k => PW[k](), n); await shot(p, "s-" + n); }
  p = await open(390, S, true); await p.click('.fbtn[data-k=status]'); await p.evaluate(() => PW.filter()); await shot(p, "s-filter");
  p = await open(1280, 860, true); await p.evaluate(() => scrollTo(0, 60)); await shot(p, "s-desk");
  console.log("errors:", errs); await b.close();
})().catch(e => { console.error(e.message, errs); process.exit(1); });

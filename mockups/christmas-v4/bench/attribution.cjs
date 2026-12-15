// Where does the Christmas dashboard's idle main-thread time go? Turns groups of animation off one at a time and
// measures main-thread busy time over a window. Local copy only:  APP_URL=http://localhost:3123 node attribution.cjs
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const APP = (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
if (/railway/.test(APP)) process.exit(1);
const T = path.join(__dirname, "..", "themes");
const CSS = ["kit.css", "npad.css", "npad4.css", "village.css", "gifts.css", "quality.css"];
const JS = ["kit.js", "npad-art.js", "npad4-art.js", "npad.js", "candy.js", "village-art.js", "village.js", "gifts.js", "quality.js", "snowcanvas.js", "boot.js"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const GROUPS = {
  "everything on": "",
  "snow off": ".xk-snow{display:none!important}",
  "header scene paused": ".n-scene *,.n-lanes *,.n-front *{animation-play-state:paused!important}",
  "margins + snowbank paused": ".n-margin *,.n-bank *{animation-play-state:paused!important}",
  "lights paused": ".xk-strand *,.n-garland *,[class*=bulb]{animation-play-state:paused!important}",
  "cards, ribbons, headings paused": "#stats *,.n-candy *,.xk-candy *,h1 *{animation-play-state:paused!important}",
  "all paused (static Christmas)": "*{animation-play-state:paused!important}",
  "snow only (rest paused)": "*:not(.xk-fall):not(.xk-sway){animation-play-state:paused!important}",
  "only the header scene moves": "*{animation-play-state:paused!important} .n-scene *,.n-lanes *,.n-front *{animation-play-state:running!important}",
  "only the margins + snowbank move": "*{animation-play-state:paused!important} .n-margin *,.n-bank *{animation-play-state:running!important}",
  "only cards, ribbons, headings move": "*{animation-play-state:paused!important} #stats *,h1 *,.stores-hero *,#view-next h1 *{animation-play-state:running!important}",
  "only the garland lights move": "*{animation-play-state:paused!important} .xk-strand *,.n-garland *,[class*=bulb]{animation-play-state:running!important}",
};
(async () => {
  const b = await chromium.launch(), out = {};
  for (const [dev, vp, thr] of [["desktop", { width: 1280, height: 860 }, 1], ["phone 4x", { width: 390, height: 844 }, 4]]) {
    const ctx = await b.newContext({ viewport: vp, isMobile: dev !== "desktop" });
    await ctx.addInitScript(() => localStorage.setItem("xk-quality", "full"));
    await ctx.route("**/__xk/*", (r) => r.fulfill({ status: 200, contentType: r.request().url().endsWith(".css") ? "text/css" : "text/javascript", body: fs.readFileSync(path.join(T, path.basename(new URL(r.request().url()).pathname))) }));
    await ctx.route(APP + "/", async (r) => { const res = await r.fetch(); let h = await res.text(); h = h.replace("</head>", CSS.map((f) => `<link rel="stylesheet" href="/__xk/${f}">`).join("") + "</head>").replace("</body>", JS.map((f) => `<script src="/__xk/${f}"></script>`).join("") + "</body>"); r.fulfill({ response: res, body: h }); });
    const p = await ctx.newPage(), cdp = await ctx.newCDPSession(p);
    await cdp.send("Performance.enable"); if (thr > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: thr });
    await p.goto(APP + "/"); await p.waitForSelector(".n-scene", { timeout: 30000 }); await sleep(4000);
    const task = async () => (await cdp.send("Performance.getMetrics")).metrics.find((m) => m.name === "TaskDuration").value;
    out[dev] = {};
    for (const [g, css] of Object.entries(GROUPS)) {
      await p.evaluate((c) => { let s = document.getElementById("attr"); if (!s) { s = document.createElement("style"); s.id = "attr"; document.head.appendChild(s); } s.textContent = c; }, css);
      await sleep(1500); const a = await task(); await sleep(6000); const z = await task();
      out[dev][g] = +(((z - a) / 6) * 100).toFixed(1);
      console.log(dev, g, out[dev][g] + "% busy");
    }
    // the same page with the snow drawn on one canvas instead of DOM flakes
    for (const lv of ["full", "balanced", "low"]) {
      await p.evaluate((l) => { document.getElementById("attr").textContent = ""; XK.snowCanvas(document.body, { level: l }); }, lv);
      await sleep(1500); const a0 = await task(); await sleep(6000); const z0 = await task();
      out[dev]["canvas snow (" + lv + "), everything else on"] = +(((z0 - a0) / 6) * 100).toFixed(1);
      console.log(dev, "canvas", lv, out[dev]["canvas snow (" + lv + "), everything else on"]);
    }
    await p.evaluate(() => document.body.__xsc && document.body.__xsc.stop());
    // scrolled down to the list: the header scene leaves the screen and pauses itself
    await p.evaluate(() => { document.getElementById("attr").textContent = ""; document.querySelector("#list").scrollIntoView(); });
    await sleep(1500); const a = await task(); await sleep(6000); const z = await task();
    out[dev]["scrolled to the list (scene off screen)"] = +(((z - a) / 6) * 100).toFixed(1);
    console.log(dev, "scrolled", out[dev]["scrolled to the list (scene off screen)"]);
    await ctx.close();
  }
  fs.writeFileSync(path.join(__dirname, "attribution.json"), JSON.stringify(out, null, 2));
  await b.close();
})();

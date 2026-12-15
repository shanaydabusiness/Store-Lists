// Cheap CSS mitigations tried on the Christmas dashboard, measured as idle main-thread busy time. Local copy only:  APP_URL=http://localhost:3123 node attribution.cjs
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const APP = (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
if (/railway/.test(APP)) process.exit(1);
const T = path.join(__dirname, "..", "themes");
const CSS = ["kit.css", "npad.css", "npad4.css", "village.css", "gifts.css", "quality.css"];
const JS = ["kit.js", "npad-art.js", "npad4-art.js", "npad.js", "candy.js", "village-art.js", "village.js", "gifts.js", "quality.js", "snowcanvas.js", "boot.js"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const GROUPS = {
  "as built": "",
  "contain: strict on scene, margins, cards": ".n-scene,.n-lanes,.n-front,.n-margin,.n-bank{contain:strict}#stats .stat,#list .group{contain:layout paint}",
  "no SVG filters (blur, glow)": "svg [filter]{filter:none!important}.n-scene *{filter:none!important}",
  "both": ".n-scene,.n-lanes,.n-front,.n-margin,.n-bank{contain:strict}#stats .stat,#list .group{contain:layout paint}svg [filter]{filter:none!important}.n-scene *{filter:none!important}",
  "both, scene only moving": ".n-scene,.n-lanes,.n-front,.n-margin,.n-bank{contain:strict}#stats .stat,#list .group{contain:layout paint}svg [filter]{filter:none!important}.n-scene *{filter:none!important} *{animation-play-state:paused!important} .n-scene *,.n-lanes *,.n-front *{animation-play-state:running!important}",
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
    await ctx.close();
  }
  fs.writeFileSync(path.join(__dirname, "mitigations.json"), JSON.stringify(out, null, 2));
  await b.close();
})();

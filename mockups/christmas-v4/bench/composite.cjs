// The proposed build for the header scene (still parts as one picture, moving parts as their own small layers),
// compared with the scene as built, as idle main-thread busy time. Local copy only:  APP_URL=http://localhost:3123 node attribution.cjs
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const APP = (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
if (/railway/.test(APP)) process.exit(1);
const T = path.join(__dirname, "..", "themes");
const CSS = ["kit.css", "npad.css", "npad4.css", "village.css", "gifts.css", "quality.css"];
const JS = ["kit.js", "npad-art.js", "npad4-art.js", "npad.js", "candy.js", "village-art.js", "village.js", "gifts.js", "quality.js", "snowcanvas.js", "boot.js"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const GROUPS = {
  "as built: header scene moving, rest still": "*{animation-play-state:paused!important} .n-scene *,.n-lanes *,.n-front *{animation-play-state:running!important}",
  "proposed: scene as one image + 60 moving sprites": "*{animation-play-state:paused!important} .xs-sprite{animation-play-state:running!important}",
};
const PROPOSED = async (p) => p.evaluate(() => {
  // stand-in for the proposed build: the scene's still parts become one picture, and each moving thing is its own
  // small layer moved with transform/opacity only (what the compositor can do without the main thread)
  const sc = document.querySelector(".n-scene"); const svg = sc.querySelector("svg");
  const img = new Image(); img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(svg));
  img.style.cssText = "position:absolute;left:0;top:0;width:" + svg.getAttribute("width") + "px;height:" + svg.getAttribute("height") + "px";
  svg.style.display = "none"; sc.appendChild(img);
  document.querySelectorAll(".n-lanes svg,.n-front svg").forEach((x) => (x.style.visibility = "hidden"));
  const st = document.createElement("style"); st.textContent = "@keyframes xsm{0%{transform:translateX(0)}100%{transform:translateX(120px)}}@keyframes xsb{0%,100%{opacity:.3}50%{opacity:1}}.xs-sprite{position:absolute;will-change:transform}";
  document.head.appendChild(st);
  for (let i = 0; i < 60; i++) { const d = document.createElement("div"); d.className = "xs-sprite"; d.style.cssText += `left:${(i * 37) % 1200}px;top:${200 + (i * 13) % 160}px;animation:${i % 2 ? "xsm" : "xsb"} ${2 + (i % 7)}s ease-in-out infinite alternate`; d.innerHTML = '<svg width="24" height="30" viewBox="0 0 24 30"><circle cx="12" cy="8" r="6" fill="#f2c9a4"/><rect x="5" y="14" width="14" height="14" rx="3" fill="#2f6b47"/></svg>'; sc.appendChild(d); }
});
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
      if (g.startsWith("proposed")) await PROPOSED(p);
      await p.evaluate((c) => { let s = document.getElementById("attr"); if (!s) { s = document.createElement("style"); s.id = "attr"; document.head.appendChild(s); } s.textContent = c; }, css);
      await sleep(1500); const a = await task(); await sleep(6000); const z = await task();
      out[dev][g] = +(((z - a) / 6) * 100).toFixed(1);
      console.log(dev, g, out[dev][g] + "% busy");
    }
    await ctx.close();
  }
  fs.writeFileSync(path.join(__dirname, "composite.json"), JSON.stringify(out, null, 2));
  await b.close();
})();

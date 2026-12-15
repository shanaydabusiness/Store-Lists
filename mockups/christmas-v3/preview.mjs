// Live preview of North Pole After Dark on the real app, at full size. Mockup only: nothing in the app changes.
//
//   1. Start the app:            npm start                (http://localhost:3000)
//   2. Start this preview:       node mockups/christmas-v3/preview.mjs
//   3. Open a variation:         http://localhost:3300/?theme=npad-b
//                                (npad-a Cinematic, npad-b Balanced, npad-c Immersive)
//
// It passes every request through to the app and, on the page itself, adds the kit and the chosen theme.
// Switching tab reloads the page on that tab, so each view gets its own scene. APP_URL and PREVIEW_PORT override the defaults.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const APP = new URL(process.env.APP_URL || "http://localhost:3000");
const PORT = Number(process.env.PREVIEW_PORT) || 3300;
const THEMES = ["npad-a", "npad-b", "npad-c"];
const FILES = { css: ["kit.css", "npad.css"], js: ["kit.js", "npad-art.js", "npad.js"] };

const boot = `
<script>
(() => {
  const q = new URLSearchParams(location.search);
  // the app tidies the address bar, so remember the choice for reloads
  const pick = (k, ok, dflt) => { const v = q.get(k) || sessionStorage.getItem("xk-" + k); const r = ok.includes(v) ? v : dflt; sessionStorage.setItem("xk-" + k, r); return r; };
  const theme = pick("theme", ${JSON.stringify(THEMES)}, "npad-b");
  const view = pick("view", ["orders", "stores", "next"], "orders");
  const phone = matchMedia("(max-width: 640px)").matches;
  const go = (v) => { const u = new URL(location.href); u.searchParams.set("theme", theme); u.searchParams.set("view", v); location.href = u; };
  const ready = () => document.querySelector(view === "orders" ? "#stats .stat" : view === "stores" ? "#cards .card" : "#plans .pl");
  const start = () => {
    if (view !== "orders") document.querySelector('.seg button[data-view="' + view + '"]')?.click();
    let tries = 0;
    const wait = () => (ready() || ++tries > 40) ? setTimeout(() => XK.apply(document.body, theme, { view, phone }), 250) : setTimeout(wait, 100);
    wait();
    document.addEventListener("click", (e) => {
      const b = e.target.closest(".seg button[data-view]");
      if (b && b.dataset.view !== view) { e.stopPropagation(); e.preventDefault(); go(b.dataset.view); }
    }, true);
    matchMedia("(max-width: 640px)").addEventListener("change", () => go(view));
  };
  document.readyState === "loading" ? addEventListener("DOMContentLoaded", start) : start();
})();
</script>`;

function inject(html) {
  // the three variations share one set of files; the boot script picks one
  const head = FILES.css.map((f) => `<link rel="stylesheet" href="/__xk/${f}">`).join("");
  const tail = FILES.js.map((f) => `<script src="/__xk/${f}"></script>`).join("") + boot;
  return html.replace("</head>", head + "</head>").replace("</body>", tail + "</body>");
}

http.createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname.startsWith("/__xk/")) {
    const file = path.join(here, "themes", path.basename(url.pathname));
    if (!fs.existsSync(file)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": file.endsWith(".css") ? "text/css" : "text/javascript", "cache-control": "no-store" });
    return fs.createReadStream(file).pipe(res);
  }
  const up = http.request({ host: APP.hostname, port: APP.port || 80, path: req.url, method: req.method, headers: { ...req.headers, host: APP.host, "accept-encoding": "identity" } }, (r) => {
    const isPage = (r.headers["content-type"] || "").includes("text/html");
    if (!isPage) { res.writeHead(r.statusCode, r.headers); return r.pipe(res); }
    let body = "";
    r.setEncoding("utf8"); r.on("data", (c) => (body += c));
    r.on("end", () => {
      const headers = { ...r.headers }; delete headers["content-length"]; delete headers["content-security-policy"];
      res.writeHead(r.statusCode, headers); res.end(inject(body));
    });
  });
  up.on("error", () => { res.writeHead(502, { "content-type": "text/plain" }); res.end(`The app is not running at ${APP.origin}. Start it with npm start, then reload.`); });
  req.pipe(up);
}).listen(PORT, () => console.log(`North Pole After Dark: http://localhost:${PORT}/?theme=npad-b  (npad-a Cinematic, npad-c Immersive)`));

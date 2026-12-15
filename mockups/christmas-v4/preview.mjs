// Live preview of North Pole After Dark V4 on the real app, at full size. Mockup only: nothing in the app changes.
//
//   1. Start the app:            npm start                (http://localhost:3000)
//   2. Start this preview:       node mockups/christmas-v4/preview.mjs
//   3. Open it:                  http://localhost:3400/
//
// Options, in the query string or the hash: view=orders|stores|next, candy=classic (locked; control|glossy|snow|frost for comparison),
// logos=status|control|bow|wrap|hat|snow|mix, panels=mix|control|holly|ornament|gold|frost|elf, quality=auto|full|balanced|low|off,
// explore=1 to open the village, go=station (or workshop, tree, post, hall, shop, library, pond, stable, friend:f0..f4).
// It passes every request through to the app and, on the page itself, adds the theme files. APP_URL and PREVIEW_PORT override the defaults.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const APP = new URL(process.env.APP_URL || "http://localhost:3000");
const PORT = Number(process.env.PREVIEW_PORT) || 3400;
const FILES = {
  css: ["kit.css", "npad.css", "npad4.css", "village.css", "gifts.css", "quality.css"],
  js: ["kit.js", "npad-art.js", "npad4-art.js", "npad.js", "candy.js", "village-art.js", "village.js", "gifts.js", "quality.js", "snowcanvas.js", "boot.js"],
};

function inject(html) {
  // the theme files go in after the app; boot.js starts the scene once the app has drawn its lists
  const head = FILES.css.map((f) => `<link rel="stylesheet" href="/__xk/${f}">`).join("");
  const tail = FILES.js.map((f) => `<script src="/__xk/${f}"></script>`).join("");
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
}).listen(PORT, () => console.log(`North Pole After Dark V4: http://localhost:${PORT}/  (?logos=mix, ?quality=low, ?explore=1, ?go=station)`));

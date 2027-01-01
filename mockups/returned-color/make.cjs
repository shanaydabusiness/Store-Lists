// Color options for the Returned status, on the real screens with made-up data. Start a demo server first:
//   SEED=demo PGLITE_DIR=<temp folder> PORT=3477 node server/index.js
//   node mockups/returned-color/make.cjs
const { chromium } = require("playwright"), path = require("path");
const OPTS = [
  ["Now: Red", null],
  ["A. Teal", ["#5ad1d6", "linear-gradient(90deg, #14b8b0, #5fe0e6)"]],
  ["B. Pink", ["#ff7ab8", "linear-gradient(90deg, #ff4fa0, #ff9ccb)"]],
  ["C. Copper", ["#d0a077", "linear-gradient(90deg, #a8703f, #e0b48c)"]],
];
(async () => {
  const b = await chromium.launch(), cells = [];
  for (const [name, c] of OPTS) {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    await p.goto("http://localhost:3477/"); await p.waitForTimeout(1800);
    if (c) await p.addStyleTag({ content: `[data-s="failed"][data-s], [data-st="failed"][data-st] { --t: ${c[0]} !important; --g: ${c[1]} !important; }` });
    const pill = p.locator(".pill[data-s=failed]:visible").first();
    await pill.evaluate((e) => e.scrollIntoView({ block: "center" })); await p.waitForTimeout(500);
    const y = (await pill.boundingBox()).y;
    const list = await p.screenshot({ clip: { x: 0, y: Math.max(0, Math.min(844 - 330, y - 165)), width: 390, height: 330 } });
    await pill.click(); await p.waitForTimeout(900);
    const sheet = await p.screenshot({ clip: { x: 0, y: 395, width: 390, height: 405 } });
    cells.push([name, list, sheet]); await p.close();
  }
  const p = await b.newPage({ viewport: { width: 1720, height: 900 }, deviceScaleFactor: 2 });
  const img = (x) => `<img src="data:image/png;base64,${x.toString("base64")}">`;
  await p.setContent(`<style>body{margin:0;padding:32px;background:#0b0b0d;color:#f5f5f7;font:600 26px system-ui;display:flex;gap:28px;width:max-content}img{display:block;width:390px;border-radius:18px;margin-top:16px}</style>${cells.map(([n, l, s]) => `<div>${n}${img(l)}${img(s)}</div>`).join("")}`);
  await p.locator("body").screenshot({ path: path.join(__dirname, "options.png") });
  await b.close();
})();

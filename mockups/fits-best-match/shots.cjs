// Draws the "best match first" idea into the real Fits screens, using the demo site on localhost:3100 (SEED=demo).
// The real fits.js and fits.css are served with the changes below, and the Christmas fit gets re-ordered options.
//   node mockups/fits-best-match/shots.cjs <folder with product pictures> <extra options json>
const { chromium } = require("playwright"), fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const D = __dirname + "/", R = path.join(D, "../../"), IMGS = process.argv[2], EXTRA = JSON.parse(fs.readFileSync(process.argv[3]));
let js = fs.readFileSync(R + "public/fits.js", "utf8");
const sub = (a, b) => { if (js.split(a).length !== 2) throw new Error("not found once: " + a.slice(0, 60)); js = js.replace(a, () => b); };
sub("  document.addEventListener(\"error\",", `  // Who in the squad has ordered from a store (failed orders don't count)
  const MADE_UP = { "Ralph Lauren": ["Maya"], "Quince": ["Jules", "Nina"], "Macy's": ["Rory"] };
  const doneBy = store => [...new Set([...(MADE_UP[store] || []), ...orders.filter(o => o.store === store && o.status !== "failed").map(o => o.by)])];
  const known = (o, long) => { const w = doneBy(o.store);
    return w.length ? \`<span class="ft-k done">\${long ? \`<i>\${w.slice(0, 3).map(n => avatar(n)).join("")}</i>\` : ICON.check}<span>Done before\${long && w.length === 1 ? " · " + esc(w[0]) : ""}</span></span>\`
      : o.listed ? '<span class="ft-k">In our stores</span>' : ""; };
  let only = "all";
  document.addEventListener("error",`);
// the main pick, and the two under it: the best one from our stores, then the cheapest
sub("<span>${esc(o.store)}</span></span></span>", "<span>${esc(o.store)}</span></span>${known(o, true)}</span>");
sub("<span>${esc(a.store)}</span><b class=\"num\">${m(a.price)}</b></span>", "<span>${esc(a.store)}</span><b class=\"num\">${m(a.price)}</b>${known(a) || '<span class=\"ft-k\">&nbsp;</span>'}</span>");
js = js.replace(/function alts\(p\) \{[\s\S]*?\n  \}/, `function alts(p) {
    const main = picked(p), rest = p.options.filter(o => o !== main), a = rest.find(o => o.listed) || rest[0];
    const b = rest.filter(o => o !== a && o.match !== "similar" && o.store !== a?.store).sort((x, y) => x.price - y.price)[0] || rest.find(o => o !== a);
    return [a, b].filter(Boolean);
  }`);
// every option: one list, closest first, with a filter
sub("${o.color ? ` · ${esc(o.color)}` : \"\"}</span></span></span>", "</span></span>${known(o, true)}</span>");
js = js.replace(/\$\{ours\.length \? `<p class="ft-sec">Stores on your list[\s\S]*?\n[^\n]*Same brand, other stores[^\n]*\n/, () => `<div class="ft-only" role="group" aria-label="Show">\${[["all", "All", p.options], ["ours", "Our stores", ours], ["done", "Done before", ours.filter(o => doneBy(o.store).length)]].map(([k, t, l]) => \`<button type="button" class="ft-chip\${k === only ? " on" : ""}" data-only="\${k}">\${t} <span>\${l.length}</span></button>\`).join("")}</div>
      <div class="ft-list">\${p.options.filter(o => only === "all" || (only === "ours" ? o.listed : doneBy(o.store).length)).map(row).join("")}</div>
`);
sub("  const renderSheet = ", `  $("#fitSheet").addEventListener("click", e => { const b = e.target.closest("[data-only]"); if (b) { only = b.dataset.only; renderSheet(); } });
  const renderSheet = `);
const css = fs.readFileSync(R + "public/fits.css", "utf8") + fs.readFileSync(D + "changes.css", "utf8");
const pic = u => { const f = path.join(IMGS, u.split("?")[0].slice(-50).replace(/[^a-z0-9]/g, "_")); if (!fs.existsSync(f)) try { execFileSync("curl", ["-sf", "-m", "15", "-o", f, u]); } catch { return null; } return f; };
const FIRST = { Jacket: "bvRGrLN:barbour.com", Sneakers: "edC8vsr:zappos.com" };
function reorder(f) {
  for (const p of f.pieces) {
    const first = p.options.find(o => o.id === FIRST[p.label]);
    if (first) { p.options = [first, ...p.options.filter(o => o !== first)]; p.pick = first.id; if (p.label === "Jacket") p.options.splice(2, 0, EXTRA[0]), p.options.splice(5, 0, EXTRA[1]); }
    for (const o of p.options) o.budget = false;
  }
  return f;
}
const errs = [];
(async () => {
  const b = await chromium.launch();
  const open = async (w, h, mobile) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile, serviceWorkers: "block" });
    await c.addInitScript(() => localStorage.setItem("me", "Theo"));
    await c.route(/cdn\.trychannel3/, r => { const f = pic(r.request().url()); f ? r.fulfill({ path: f, contentType: "image/webp" }) : r.abort(); });
    await c.route(/\/fits\.js/, r => r.fulfill({ body: js, contentType: "text/javascript" }));
    await c.route(/\/fits\.css/, r => r.fulfill({ body: css, contentType: "text/css" }));
    await c.route(/\/api\/fits\/\d+$/, async r => { const x = await r.fetch(); r.fulfill({ response: x, json: reorder(await x.json()) }); });
    const p = await c.newPage(); p.setDefaultTimeout(8000); p.on("pageerror", e => errs.push(e.message));
    await p.goto("http://localhost:3100"); await p.waitForSelector("#list .row");
    await p.click(mobile ? "#dock [data-view=next]" : ".bar [data-view=next]"); await p.click("[data-tab=fits]");
    await p.click('.ft-card:has-text("Christmas")'); await p.waitForSelector(".ft-alts"); return p;
  };
  const shot = async (p, n) => { await p.waitForTimeout(900); await p.screenshot({ path: D + n + ".png" }); const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) errs.push(n + " overflows by " + o); };
  const p = await open(390, 1290, true); await shot(p, "s-fit");
  await p.setViewportSize({ width: 390, height: 844 }); await p.click(".ft-more >> nth=0"); await shot(p, "s-options");
  await p.click("[data-only=done]"); await shot(p, "s-done");
  const d = await open(1280, 900, false); await shot(d, "s-desk");
  console.log("errors:", errs); await b.close();
})().catch(e => { console.error(e.message.slice(0,300), errs); process.exit(1); });

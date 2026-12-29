// Mockup pictures: the real app with made-up data and made-up notes, the proposed changes drawn in.
// Run: PREVIEW_PORT=3116 npm run preview:season -- 2026-12-29T14:00:00-05:00, then node mockups/notes-visible/shots.cjs
const { chromium } = require("playwright"), path = require("path");
const BASE = process.env.BASE || "http://localhost:3116";
const NOTES = { 3: "Gift for Sam, don't open the box.", 6: "Ask for the holiday price match.", 7: "Runs small, size up next time. Ask for Dana in chat, she waived the return fee.", 15: "The code only worked in the app." };
const LIST_CSS = {
  now: "/* as it is today */",
  a: `.nt-mark{color:var(--accent)!important}.nt-mark svg{width:14px;height:14px}`,
  b: `.nt-mark{color:var(--accent)!important;background:color-mix(in srgb,var(--accent) 18%,transparent);border-radius:980px;padding:0 7px;height:20px;margin-left:4px}`,
  c: `.nt-mark{color:var(--accent)!important;background:color-mix(in srgb,var(--accent) 18%,transparent);border-radius:980px;padding:0 8px 0 6px;height:20px;margin-left:4px;grid-auto-flow:column;gap:4px;font-size:12px;font-weight:600;letter-spacing:0}.nt-mark::after{content:"Note"}`,
};
const DRAWER_CSS = `.drawer>*{flex-shrink:0}
.dn{display:grid;grid-template-columns:30px minmax(0,1fr);gap:12px;width:100%;border:0;background:none;color:inherit;font:inherit;text-align:left;padding:12px 16px;position:relative;cursor:pointer}
.dn+.dn::before{content:"";position:absolute;top:0;left:58px;right:0;height:1px;background:var(--line)}
.dn .av{width:30px;height:30px;font-size:12px}.dn p{margin:0;font-size:15px;line-height:1.4;overflow-wrap:anywhere}.dn small{display:block;margin-top:2px;color:var(--text-2);font-size:13px}
.dn-in{grid-column:2/-1;margin:-2px 0 2px;display:grid;grid-template-columns:auto minmax(0,1fr);gap:7px;font-size:14px;line-height:1.4;color:var(--text)}.dn-in svg{margin-top:4px;color:var(--accent)}`;
(async () => {
  const br = await chromium.launch(), errs = [];
  const go = async (width, height, css) => {
    const c = await br.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: width < 500, hasTouch: width < 500, serviceWorkers: "block" }), p = await c.newPage();
    p.on("pageerror", e => errs.push(e.message));
    await p.addInitScript(() => { localStorage.setItem("me", "Maya"); localStorage.setItem("pushCard", "done"); });
    await p.goto(BASE); await p.waitForSelector("#list .row"); await p.addStyleTag({ content: css });
    await p.evaluate(n => { for (const o of orders) o.note = n[o.id] || ""; renderAll(); }, NOTES);
    await p.waitForTimeout(1200); return p;
  };
  const file = n => path.join(__dirname, `s-${n}.png`);
  const list = async (k, size, w, h) => {
    const p = await go(w, h, LIST_CSS[k]);
    await p.evaluate(() => { document.querySelector('#list .row[data-id="5"]').scrollIntoView({ block: "start" }); scrollBy(0, -120); });
    await p.waitForTimeout(500);
    const a = await p.locator('#list .row[data-id="5"]').boundingBox(), b = await p.locator('#list .row[data-id="7"]').boundingBox();
    await p.screenshot({ path: file(`${size}-${k}`), clip: { x: a.x, y: a.y, width: a.width, height: b.y + b.height - a.y } });
  };
  const drawer = async (kind, size, w, h) => {
    const p = await go(w, h, DRAWER_CSS);
    await p.evaluate(kind => {
      openStore("Banana Republic");
      const list = orders.filter(o => o.store === "Banana Republic" && o.note).sort((a, b) => b.date.localeCompare(a.date));
      if (kind === "section") document.querySelector("#dList").insertAdjacentHTML("afterend", `<h3 class="d-title">Notes</h3><div class="group">${list.map(o =>
        `<button type="button" class="dn">${avatar(o.by)}<span><p>${esc(o.note)}</p><small>${esc(o.by)} · ${md(o.date)} order</small></span></button>`).join("")}</div>`);
      else for (const o of list) document.querySelector(`#dList [data-id="${o.id}"]`).insertAdjacentHTML("beforeend", `<span class="dn-in">${NOTE_IC}<span>${esc(o.note)}</span></span>`);
    }, kind);
    await p.waitForTimeout(900); await p.evaluate(() => document.activeElement.blur());
    if (size === "phone") await p.evaluate(() => { const d = document.querySelector("#drawer"); d.scrollTop = d.scrollHeight; });
    await p.waitForTimeout(300);
    const box = await p.locator("#drawer").boundingBox();
    await p.screenshot({ path: file(`store-${size}-${kind}`), ...(size === "desk" ? { clip: box } : {}) });
  };
  await Promise.all([drawer("section", "desk", 1280, 860), drawer("section", "phone", 390, 844), drawer("under", "desk", 1280, 860)]);
  await Promise.all(Object.keys(LIST_CSS).map(k => list(k, "desk", 1100, 860)));
  await Promise.all(Object.keys(LIST_CSS).map(k => list(k, "phone", 390, 844)));
  console.log("errors", errs); await br.close();
})().catch(e => { console.error(e); process.exit(1); });

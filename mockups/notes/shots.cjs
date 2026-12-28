// Mockup pictures: the real app with made-up data (a local SEED=demo server), the proposed notes drawn in.
// Run: BASE=http://localhost:3116 node mockups/notes/shots.cjs
const { chromium } = require("playwright"), path = require("path");
const BASE = process.env.BASE || "http://localhost:3116";
const css = `.nt-sq{margin-left:auto}.nt-sq+.fu-sq{margin-left:0!important}.nt-sq+.fu-sq[hidden]+.btn-primary{margin-left:0}
.nt-sq.set,.nt-sq.open{color:var(--accent);background:color-mix(in srgb,var(--accent) 14%,var(--fill-2))}
.nt-mark{display:inline-grid;place-items:center;color:var(--text-2);margin-left:2px}
.nt-box{margin-top:18px}.nt-box textarea{min-height:0}`;
const NOTE = (sz, w = 2.2) => `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h14v10l-6 6H5zM19 14h-6v6M9 9h6"/></svg>`;
const TEXT = "Runs small, size up next time. Ask for Dana in chat, she waived the return fee.";
(async () => {
  const br = await chromium.launch(), errs = [];
  const go = async (width, height) => {
    const c = await br.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: width < 500, hasTouch: width < 500 }), p = await c.newPage();
    p.on("pageerror", e => errs.push(e.message));
    await p.addInitScript(() => { localStorage.setItem("me", "Maya"); localStorage.setItem("pushCard", "done"); });
    await p.goto(BASE); await p.waitForSelector("#list .row"); await p.addStyleTag({ content: css }); await p.waitForTimeout(1500); return p;
  };
  const shot = async (p, n) => { await p.waitForTimeout(600); await p.screenshot({ path: path.join(__dirname, `s-${n}.png`) }); };
  const mark = p => p.evaluate(svg => {
    for (const id of [3, 7, 10]) document.querySelector(`#list .row[data-id="${id}"] .meta`)?.insertAdjacentHTML("beforeend", `<span class="nt-mark" title="Has a note">${svg}</span>`);
  }, NOTE(12, 2.5));
  // text: null = closed, "" = just opened, otherwise the saved note
  const sheet = (p, text, id = 7) => p.evaluate(async ([text, svg, id]) => {
    openSheet(id); await new Promise(r => setTimeout(r, 600));
    document.querySelectorAll(".nt-sq,.nt-box").forEach(e => e.remove());
    document.querySelector("#fuAddBtn").insertAdjacentHTML("beforebegin", `<button type="button" class="fu-sq nt-sq${text === null ? "" : " open"}" aria-label="Note">${svg}</button>`);
    if (text !== null) {
      document.querySelector("#sheet .sheet-foot").insertAdjacentHTML("beforebegin", `<div class="nt-box fgroup"><textarea class="fu-text" rows="2" placeholder="Add a note" aria-label="Note"></textarea></div>`);
      const t = document.querySelector(".nt-box textarea"); t.value = text; t.style.height = t.scrollHeight + "px";
      if (!text) t.focus({ preventScroll: true });
    } else document.activeElement.blur();
    document.querySelector("#sheet").scrollTo(0, 9999);
  }, [text, NOTE(20), id]);
  const p = await go(390, 844);
  await sheet(p, null); await shot(p, "icon");
  await sheet(p, ""); await shot(p, "open");
  await sheet(p, TEXT); await shot(p, "written");
  await p.evaluate(() => closeSheet()); await mark(p);
  await p.evaluate(() => document.querySelector("#list .row").scrollIntoView({ block: "start" })); await p.evaluate(() => scrollBy(0, -140)); await shot(p, "list");
  const d = await go(1100, 860); await mark(d);
  await d.evaluate(() => { document.querySelector("#list .row").scrollIntoView({ block: "start" }); scrollBy(0, -140); }); await shot(d, "desk");
  console.log("errors", errs); await br.close();
})();

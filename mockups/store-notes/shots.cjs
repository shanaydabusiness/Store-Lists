// Mockup pictures: the real app with made-up data and made-up store notes, the proposed changes drawn in.
// Run: PREVIEW_PORT=3116 npm run preview:season -- 2026-12-29T14:00:00-05:00, then node mockups/store-notes/shots.cjs
const { chromium } = require("playwright"), path = require("path");
const BASE = process.env.BASE || "http://localhost:3116";
const STORE = "Banana Republic";
const ORDER_NOTES = { 7: "Gift for Sam, don't open the box." };
const NOTES = [["Theo", "Runs small, so size up. Final sale items can't go back.", "Dec 20"], ["Maya", "Ask for a price match in chat. They said yes twice.", "Nov 11"]];
const CSS = `
.sn-head{display:flex;align-items:center;justify-content:space-between;margin:4px 4px -8px}.sn-head .d-title{margin:0}
.sn-add{display:inline-flex;align-items:center;gap:5px;border:0;background:none;color:var(--accent);font:inherit;font-size:15px;font-weight:600;padding:4px 0;cursor:pointer}
.sn-empty{display:flex;align-items:center;gap:12px;width:100%;border:0;background:none;color:var(--accent);font:inherit;font-size:15px;font-weight:600;padding:14px 16px;text-align:left}
.sn-write{padding:0 0 12px}.sn-write textarea{min-height:76px}.sn-foot{display:flex;align-items:center;justify-content:flex-end;gap:8px;padding:0 12px}
.sn-foot small{margin-right:auto;padding-left:4px;color:var(--text-2);font-size:13px}.sn-foot .btn{padding:8px 16px;font-size:14px}
.sn-tip{padding:11px 16px 13px;position:relative;display:grid;grid-template-columns:auto minmax(0,1fr);gap:10px;font-size:14px;line-height:1.4}
.sn-tip::before{content:"";position:absolute;top:0;left:16px;right:0;height:1px;background:var(--line)}.sn-tip+.frow::before{content:"";position:absolute;top:0;left:16px;right:0;height:1px;background:var(--line)}
.sn-tip>svg{color:var(--accent);margin-top:3px}.sn-tip p{margin:0}.sn-tip p+p{margin-top:6px}.sn-tip b{color:var(--text-2);font-weight:500}
.chip .nt-mark{margin:0 -4px 0 0;padding:0 6px}`;
(async () => {
  const br = await chromium.launch(), errs = [];
  const go = async (width, height) => {
    const c = await br.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: width < 500, hasTouch: width < 500, serviceWorkers: "block" }), p = await c.newPage();
    p.on("pageerror", e => errs.push(e.message));
    await p.addInitScript(() => { localStorage.setItem("me", "Maya"); localStorage.setItem("pushCard", "done"); });
    await p.goto(BASE); await p.waitForSelector("#list .row"); await p.addStyleTag({ content: CSS });
    await p.evaluate(n => { for (const o of orders) o.note = n[o.id] || ""; renderAll(); }, ORDER_NOTES);
    await p.waitForTimeout(1200); return p;
  };
  const shot = (p, n, o = {}) => p.screenshot({ path: path.join(__dirname, `s-${n}.png`), ...o });
  // kind: top (own section, first thing), one (a single Notes section under Orders), write (adding), empty (no notes yet)
  const drawer = async (name, kind, w, h, end) => {
    const p = await go(w, h);
    await p.evaluate(({ kind, STORE, NOTES }) => {
      openStore(kind === "empty" ? "Uniqlo" : STORE);
      const plus = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
      const rows = NOTES.map(([by, t, d]) => `<button type="button" class="drow dnote">${avatar(by)}<span class="info"><span class="dn-text">${esc(t)}</span><span class="dn-by num">${by} · ${d}</span></span></button>`).join("");
      const head = (t, add = true) => `<div class="sn-head"><h3 class="d-title">${t}</h3>${add ? `<button type="button" class="sn-add">${plus}Add</button>` : ""}</div>`;
      const before = html => document.querySelector("#dStats").insertAdjacentHTML("beforebegin", html);
      if (kind !== "one") document.querySelector("#dNotesTitle").textContent = "Order notes";
      if (kind === "top") before(head("Store notes") + `<div class="group">${rows}</div>`);
      if (kind === "empty") before(`<div class="group"><button type="button" class="sn-empty">${NOTE_IC}Add a store note</button></div>`);
      if (kind === "write") before(head("Store notes", false) + `<div class="group sn-write"><textarea class="fu-text" rows="3">Free returns in store, even on online orders.</textarea><div class="sn-foot"><small>Everyone can see this</small><button type="button" class="btn btn-ghost">Cancel</button><button type="button" class="btn btn-primary">Save</button></div></div><div class="group">${rows}</div>`);
      if (kind === "one") { document.querySelector("#dNotesTitle").outerHTML = head("Notes"); document.querySelector("#dNotes").insertAdjacentHTML("afterbegin", rows); }
    }, { kind, STORE, NOTES });
    await p.waitForTimeout(900); await p.evaluate(() => document.activeElement.blur());
    if (end) await p.evaluate(() => { const d = document.querySelector("#drawer"); d.scrollTop = d.scrollHeight; });
    await p.waitForTimeout(300); await shot(p, name);
  };
  const order = async () => {
    const p = await go(390, 844);
    await p.evaluate(({ STORE, NOTES }) => {
      openSheet(null, STORE, { amount: 84.5 });
      document.querySelector("#fStore").closest(".frow").insertAdjacentHTML("afterend", `<div class="sn-tip">${NOTE_IC}<div>${NOTES.map(([by, t]) => `<p>${esc(t)} <b>${by}</b></p>`).join("")}</div></div>`);
    }, { STORE, NOTES });
    await p.waitForTimeout(900); await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(200); await shot(p, "order");
  };
  const stores = async () => {
    const p = await go(390, 844);
    await p.evaluate(() => { document.querySelector('.dk[data-view="stores"]').click(); });
    await p.waitForTimeout(900);
    await p.evaluate(() => {
      for (const s of ["Banana Republic", "Skims", "H&M"]) document.querySelector(`.chip[data-store="${s}"]`)?.insertAdjacentHTML("beforeend", `<span class="nt-mark">${NOTE_IC}</span>`);
      document.querySelector("#cards .card").scrollIntoView({ block: "start" }); scrollBy(0, -140);
    });
    await p.waitForTimeout(500); await shot(p, "stores");
  };
  await drawer("top", "top", 390, 844); await drawer("one", "one", 390, 844, true);
  await drawer("write", "write", 390, 844); await drawer("empty", "empty", 390, 844);
  await drawer("desk", "top", 1280, 860); await order(); await stores();
  console.log("errors", errs); await br.close();
})().catch(e => { console.error(e); process.exit(1); });

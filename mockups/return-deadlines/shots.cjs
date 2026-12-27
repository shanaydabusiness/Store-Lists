// Mockup pictures: the real app with made-up data (a local SEED=demo server with Packages and Tags on for Maya), the
// proposed return deadlines drawn in. Run: BASE=http://localhost:3101 node mockups/return-deadlines/shots.cjs
const { chromium } = require("playwright"), path = require("path");
const BASE = process.env.BASE || "http://localhost:3101", out = n => path.join(__dirname, `s-${n}.png`);
const css = `.rd-left{color:var(--text-2);font-weight:500}.rd-big{display:grid;grid-template-columns:auto 1fr auto;gap:14px;align-items:center;background:var(--fill-2);border-radius:14px;padding:14px 16px}
.rd-n{font-family:var(--font-display);font-size:34px;font-weight:600;letter-spacing:-.03em;line-height:1;color:var(--c)}.rd-big b{font-weight:600;font-size:15px;display:block}.rd-big small{color:var(--text-2);font-size:13px}
.rd-sent{border:0;background:var(--fill);color:var(--text);border-radius:980px;height:34px;padding:0 14px;font-size:14px;font-weight:600}`;
const draw = () => {
  const cal = n => `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="16" rx="3"/><path d="M4 10h16M8 3v4M16 3v4"/></svg>`;
  const sw = (t, on, h = "") => `<label class="frow ex-row"><span>${t}${h ? `<small>${h}</small>` : ""}</span><input type="checkbox" class="switch" ${on ? "checked" : ""}></label>`;
  window.RD = {
    rows(l) { for (const [id, txt, cls] of l) { const r = document.querySelector(`#list .row[data-id="${id}"]`); let w = r.querySelector(".pw"); r.classList.add("has-pw");
      if (!w) { w = document.createElement("span"); w.className = "pw" + (r.querySelector(".rcol .stars") ? "" : " mid"); r.append(w); }
      w.insertAdjacentHTML("afterbegin", `<span class="pw-t ${cls}" style="--c:${cls ? "" : "var(--text-2)"}">${cal(12)}${txt}</span>`); } },
    settings() { document.querySelector("#extrasBody .fgroup").insertAdjacentHTML("beforeend", sw("Return deadlines", false, "A countdown to the last day you can send something back")); },
    order(set) { const t = document.querySelector("#exOrder"); t.insertAdjacentHTML("afterbegin", `<div class="flabel">Return by</div>${set ? `
        <div class="rd-big" style="--c:var(--t-exchange)"><span class="rd-n num">3</span><span><b>days left</b><small>Tue, Dec 29 · H&amp;M gives 30 days</small></span><button type="button" class="rd-sent">Sent back</button></div>
        <div class="fgroup" style="margin-top:10px"><div class="frow"><span>Last day</span><span class="pk-val">Dec 29, 2026</span></div><div class="frow"><span>Remind me</span><span class="pk-val">7 and 2 days before</span></div></div>`
      : `<div class="fu-days">${[14, 30, 45, 60, 90].map(n => `<button type="button" aria-pressed="false"><b>${n}</b><small>days</small></button>`).join("")}</div>
        <div class="fgroup" style="margin-top:10px"><div class="frow"><span>Or pick the last day</span><span class="pk-val" style="color:var(--text-3)">mm/dd/yyyy</span></div></div>
        <p class="push-hint">Counted from the day it was delivered. Your next Banana Republic order starts with the same one.</p>`}`); },
  };
};
(async () => {
  const br = await chromium.launch(), errs = [];
  const page = async (w, h) => { const c = await br.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, timezoneId: "America/New_York", isMobile: w < 500, hasTouch: w < 500 }), p = await c.newPage();
    p.on("pageerror", e => errs.push(e.message)); await p.addInitScript(() => { localStorage.setItem("me", "Maya"); localStorage.setItem("pushCard", "done"); });
    await p.goto(BASE); await p.waitForSelector("#list .row"); await p.addStyleTag({ content: css }); await p.evaluate(draw); return p; };
  const shot = async (p, n) => { await p.waitForTimeout(450); await p.screenshot({ path: out(n) }); };
  const low = async p => { await p.waitForTimeout(200); await p.evaluate(() => document.querySelector("#sheet").scrollTo(0, 9999)); };
  const ROWS = [[7, "Return by Jan 10 · 15d", ""], [9, "Return by Tue · 3d left", "warn"]];
  const at = p => p.evaluate(() => { const r = document.querySelector('#list .row[data-id="7"]'); scrollTo(0, r.getBoundingClientRect().top + scrollY - 330); });
  await Promise.all([
    page(390, 844).then(async p => { await p.evaluate(r => RD.rows(r), ROWS); await at(p); await shot(p, "rows"); }),
    page(1280, 760).then(async p => { await p.evaluate(r => RD.rows(r), ROWS); await at(p); await shot(p, "desk"); }),
    page(390, 844).then(async p => { await p.evaluate(() => openPush()); await p.waitForSelector("[data-ex]"); await p.waitForTimeout(300); await p.evaluate(() => RD.settings()); await shot(p, "settings"); }),
    page(390, 844).then(async p => { await p.evaluate(() => { openSheet(7); RD.order(false); }); await low(p); await shot(p, "pick"); }),
    page(390, 844).then(async p => { await p.evaluate(() => { openSheet(9); RD.order(true); }); await low(p); await shot(p, "set"); }),
  ]);
  console.log("errors:", errs); await br.close();
})();

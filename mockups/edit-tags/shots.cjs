// Mockup pictures: the real app with made-up data (a local SEED=demo server), the proposed Edit tags window drawn in.
// Run: BASE=http://localhost:3116 node mockups/edit-tags/shots.cjs
const { chromium } = require("playwright"), path = require("path");
const BASE = process.env.BASE || "http://localhost:3116";
const css = `.et{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:12px;align-items:center;min-height:50px;padding:0 8px 0 16px;position:relative;font-size:16px}
.et+.et::before{content:"";position:absolute;top:0;left:37px;right:0;height:1px;background:var(--line)}
.et i{width:9px;height:9px;border-radius:50%;background:var(--c)}.et small{color:var(--text-2);font-size:13px;margin-left:8px}
.et-x{width:44px;height:44px;border:0;background:none;color:var(--text-3);display:grid;place-items:center}
.et-a{border:0;background:var(--fill);color:var(--accent);border-radius:980px;height:32px;padding:0 14px;font-size:14px;font-weight:600;margin-right:8px}`;
const ALL = { Contacted: "#409cff", "Following up": "#ff6fa5", "Awaiting reply": "#ffb340", "In limbo": "#b18cff", "Refund pending": "#30d158", Completed: "#5ac8fa" };
(async () => {
  const br = await chromium.launch(), errs = [];
  const go = async (width, height, me) => {
    const c = await br.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: width < 500, hasTouch: width < 500 }), p = await c.newPage();
    p.on("pageerror", e => errs.push(e.message));
    await p.addInitScript(m => { localStorage.setItem("me", m); localStorage.setItem("pushCard", "done"); localStorage.setItem("ny-theme", "off"); }, me);
    await p.goto(BASE); await p.waitForSelector("#list .row"); await p.addStyleTag({ content: css }); return p;
  };
  const shot = async (p, n) => { await p.waitForTimeout(450); await p.evaluate(() => document.activeElement.blur()); await p.screenshot({ path: path.join(__dirname, `s-${n}.png`) }); };
  // the order's tags as this person would see them: their own list, plus any tag already on the order
  const order = (p, names, on) => p.evaluate(async ([names, on, ALL]) => {
    openSheet(7); await new Promise(r => setTimeout(r, 500));
    document.querySelector("#exOrder .tags").innerHTML = names.map(n => `<button type="button" class="tg${n === on ? " on" : ""}" style="--c:${ALL[n]}"><i></i>${n}${n === on ? "<small>today</small>" : ""}</button>`).join("")
      + `<button type="button" class="tg new">Edit tags</button>`;
    document.querySelector("#sheet").scrollTo(0, 9999);
  }, [names, on, ALL]);
  const modal = (p, mine, more) => p.evaluate(async ([mine, more, ALL]) => {
    document.querySelector("#pkPill").click(); await new Promise(r => setTimeout(r, 400));
    const x = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>`;
    const row = (n, end, note = "") => `<div class="et" style="--c:${ALL[n]}"><i></i><span>${n}${note && `<small>${note}</small>`}</span>${end}</div>`;
    const s = document.querySelector("#exBackdrop .sheet"), head = s.querySelector(".sheet-head").outerHTML;
    s.innerHTML = head + `<div class="pk-in"><input placeholder="New tag" aria-label="New tag"><button type="button" class="btn btn-primary">Add</button></div>
      <div class="flabel">Your tags</div><div class="pk-list">${mine.map(n => row(n, `<button type="button" class="et-x" aria-label="Remove ${n}">${x}</button>`)).join("")}</div>`
      + (more.length ? `<div class="flabel">Add to yours</div><div class="pk-list">${more.map(([n, by]) => row(n, `<button type="button" class="et-a">Add</button>`, by)).join("")}</div>` : "")
      + `<p class="push-hint">Removing a tag only takes it off your list. Orders that already have it keep it.</p>`;
    s.querySelector("h3").textContent = "Edit tags"; s.querySelector(".sheet-sub").textContent = "Only changes your own list";
  }, [mine, more, ALL]);
  const five = Object.keys(ALL).slice(0, 5);
  const j = await go(390, 844, "Jules"), t = await go(390, 844, "Theo");
  await order(j, five, ""); await shot(j, "order"); await j.evaluate(() => closeSheet()); await j.waitForTimeout(300);
  await modal(j, [...five, "Completed"], []); await shot(j, "modal");
  await j.reload(); await j.waitForSelector("#list .row"); await j.addStyleTag({ content: css });
  await modal(j, ["Contacted", "Awaiting reply", "Refund pending", "Completed"], [["Following up", ""], ["In limbo", ""]]); await shot(j, "removed");
  await order(t, [...five, "Completed"], "Completed"); await shot(t, "other"); await t.evaluate(() => closeSheet()); await t.waitForTimeout(300);
  await modal(t, five, [["Completed", "made by Jules"]]); await shot(t, "add");
  const d = await go(1100, 860, "Jules"); await modal(d, ["Contacted", "Awaiting reply", "Refund pending", "Completed"], [["Following up", ""], ["In limbo", ""]]); await shot(d, "desk");
  console.log("errors", errs); await br.close();
})();

// Mockup pictures: the real app with made-up data (a local SEED=demo server), the smaller tags line drawn in.
// Run: BASE=http://localhost:3109 node mockups/smaller-tags/shots.cjs
const { chromium } = require("playwright"), path = require("path");
const BASE = process.env.BASE || "http://localhost:3109";
(async () => {
  const br = await chromium.launch(), errs = [];
  const go = async (width, height) => {
    const c = await br.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: width < 500, hasTouch: width < 500 }), p = await c.newPage();
    p.on("pageerror", e => errs.push(e.message));
    await p.addInitScript(() => { localStorage.setItem("me", "Maya"); localStorage.setItem("pushCard", "done"); });
    await p.goto(BASE); await p.waitForSelector("#list .row"); return p;
  };
  const p = await go(390, 844);
  const id = await p.evaluate(async () => {
    await api("PUT", "/api/extras", { packages: true, tags: true, returns: true });
    await refresh(); return orders.find(o => o.status === "shipped").id;
  });
  // kind: now | small | tagged | ret
  const shot = async (q, kind, name) => {
    await q.evaluate(([id, tagged]) => api(tagged ? "PUT" : "DELETE", `/api/orders/${id}/tags/3`), [id, kind === "tagged"]);
    await q.evaluate(async id => { await refresh(); openSheet(id); }, id);
    await q.waitForSelector("#exOrder .tg"); await q.waitForTimeout(500);
    await q.evaluate(kind => {
      if (kind === "now") return;
      const box = document.querySelector("#exOrder"), tags = box.querySelector(".tags"), label = tags.previousElementSibling;
      tags.querySelectorAll(".tg:not(.on)").forEach(t => t.remove());
      const line = t => `<button type="button" class="tg new">+ ${t}</button>`;
      tags.insertAdjacentHTML("beforeend", line("Add tag") + (kind === "ret" ? line("Return window") : ""));
      if (kind !== "tagged") { label.remove(); tags.style.marginTop = "18px"; }
    }, kind);
    await q.evaluate(() => { document.activeElement.blur(); document.querySelector("#sheet").scrollTo(0, 9999); }); await q.waitForTimeout(150);
    await q.screenshot({ path: path.join(__dirname, `s-${name}.png`) });
    await q.evaluate(() => closeSheet()); await q.waitForTimeout(400);
  };
  await shot(p, "now", "now"); await shot(p, "small", "small"); await shot(p, "tagged", "tagged"); await shot(p, "ret", "return");
  const d = await go(1100, 860); await shot(d, "small", "desk");
  console.log("errors", errs); await br.close();
})();

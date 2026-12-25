// Every guide screenshot, from a demo server with made-up data and the nine member names.
//   BUILD=1b BASE=http://localhost:3331 OUT=g1b node gguide.cjs   (Dec 27: private access, the top bar)
//   BUILD=2  BASE=http://localhost:3330 OUT=g2  node gguide.cjs   (Dec 30: Store Lists 2.0, the dock)
// 390×844 at 2x (780×1688, like the guide's own), highlight boxes in % in OUT/shots.json, same numbering as the guide.
const { as, chromium, BASE } = require("./h.cjs");
const fs = require("fs");
const BUILD = process.env.BUILD || "2", ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(",")) : null;
const OUT = __dirname + "/" + (process.env.OUT || "g" + BUILD) + "/";
fs.mkdirSync(OUT, { recursive: true });
const Q = "/?season-at=" + encodeURIComponent("2027-02-01T12:00:00-05:00"); // no seasonal theme in the guide
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1";
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, userAgent: UA };
const HIDE = ".wr-pf, #wrBanner, #wrIcon, .wr-banner, .wr-row { display: none !important; } *, *::before, *::after { caret-color: transparent !important; }";
const SH = fs.existsSync(OUT + "shots.json") ? JSON.parse(fs.readFileSync(OUT + "shots.json", "utf8")) : {};
const NAV = v => BUILD === "1b" ? `.seg [data-view=${v}]` : `.dk[data-view=${v}]`;
const NAVS = BUILD === "1b" ? ".seg" : [".dk[data-view=orders]", ".dk[data-view=stores]", ".dk[data-view=next]", ".dk[data-view=squad]"];
const NEW = BUILD === "1b" ? "#newBtn" : "#dockNew";
const wait = (p, ms = 350) => p.waitForTimeout(ms);

async function shot(p, name, sels, { keepFocus = false } = {}) {
  if (ONLY && !ONLY.has(name)) return;
  if (!keepFocus) await p.evaluate(() => document.activeElement?.blur?.()); await wait(p, 300);
  const r = await p.evaluate(sels => sels.map(s => {
    if (!s) return null;
    const list = [].concat(s).flatMap(x => typeof x === "string" ? [...document.querySelectorAll(x.replace(/\*$/, ""))].filter(e => e.getClientRects().length).slice(0, x.endsWith("*") ? 99 : 1) : []);
    if (!list.length) return null;
    const bs = list.map(e => e.getBoundingClientRect());
    let x0 = Math.min(...bs.map(b => b.left)), y0 = Math.min(...bs.map(b => b.top)), x1 = Math.max(...bs.map(b => b.right)), y1 = Math.max(...bs.map(b => b.bottom));
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(innerWidth, x1); y1 = Math.min(innerHeight, y1);
    if (x1 - x0 < 2 || y1 - y0 < 2) return "off";
    const f = n => Math.round(n * 100) / 100;
    return { x: f(x0 / innerWidth * 100), y: f(y0 / innerHeight * 100), w: f((x1 - x0) / innerWidth * 100), h: f((y1 - y0) / innerHeight * 100) };
  }), sels);
  const miss = r.map((x, i) => (x === null || x === "off") && sels[i] ? `${i}:${x || "missing"} ${[].concat(sels[i]).join("|")}` : null).filter(Boolean);
  if (miss.length) console.log("  !", name, miss.join("  "));
  await p.screenshot({ path: OUT + name + ".png" });
  SH[name] = { w: 780, h: 1688, r: r.map(x => x === "off" ? null : x) };
  fs.writeFileSync(OUT + "shots.json", JSON.stringify(SH));
  console.log("ok", name);
}
const row = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); return e && (e.closest(".frow") || e); }, sel);
// mark an element (found in the page) so a selector can point at it
const mark = (p, fn, tag) => p.evaluate(([src, tag]) => {
  document.querySelectorAll(`[data-g="${tag}"]`).forEach(e => e.removeAttribute("data-g"));
  const e = (0, eval)(`(${src})`)(); if (e) e.setAttribute("data-g", tag); return !!e;
}, [fn.toString(), tag]);
const byText = (p, sel, text, tag) => mark(p, new Function(`return [...document.querySelectorAll(${JSON.stringify(sel)})].find(e => e.textContent.trim().startsWith(${JSON.stringify(text)}) && e.getClientRects().length)`), tag);
const scrollTo = (p, sel, top = 80) => p.evaluate(([s, top]) => { const e = document.querySelector(s); if (e) scrollTo(0, e.getBoundingClientRect().top + scrollY - top); }, [sel, top]);
const inSheet = (p, sel, block = "center") => p.evaluate(([s, b]) => document.querySelector(s)?.scrollIntoView({ block: b }), [sel, block]);
const closeAll = async p => { for (let i = 0; i < 3; i++) { await p.keyboard.press("Escape"); await wait(p, 200); } };

const ASK = "Object.defineProperty(Notification, 'permission', { get: () => 'default' });";
async function open(b, who, extra = {}) {
  const { init, ...opts } = extra;
  const p = await as(b, null, { ...PHONE, ...opts });
  if (who) await p.context().addCookies([JSON.parse(fs.readFileSync(__dirname + "/cookies-" + new URL(BASE).port + ".json", "utf8"))[who]]);
  await p.addInitScript(init || ASK);
  await p.goto(BASE + Q); await p.waitForSelector("#list .row"); await wait(p, 900);
  await p.addStyleTag({ content: HIDE });
  await p.addStyleTag({ content: "#toast { visibility: hidden !important; }" }).then(h => h.evaluate(e => e.id = "noToast"));
  return p;
}

(async () => {
  const b = await chromium.launch();
  const ME = "Abram";
  {
    const CF = __dirname + "/cookies-" + new URL(BASE).port + ".json";
    let cs = fs.existsSync(CF) ? JSON.parse(fs.readFileSync(CF, "utf8")) : {};
    if (!cs.iphone) {
      const t = await as(b, "Preston"); await t.context().close(); // makes sure the owner is signed in
      cs = JSON.parse(fs.readFileSync(CF, "utf8"));
      const { request } = require("playwright");
      const o = await request.newContext({ baseURL: BASE, extraHTTPHeaders: { origin: BASE, cookie: `${cs.Preston.name}=${cs.Preston.value}` } });
      const st = await (await o.get("/api/state")).json();
      const inv = await (await o.post(`/api/admin/members/${st.people.find(x => x.name === ME).id}/invites`, { data: { replace: true } })).json();
      await o.dispose();
      const j = await b.newContext({ userAgent: UA }); const jr = j.request;
      const r = await jr.post(BASE + "/api/auth/invite/accept", { data: { token: inv.link.split("#i=")[1] }, headers: { origin: BASE } });
      if (!r.ok()) throw new Error("join: " + await r.text());
      cs[ME] = (await j.cookies()).find(c => c.name === "sl_device"); cs.iphone = true; await j.close();
      fs.writeFileSync(CF, JSON.stringify(cs));
    }
  }
  let p = await open(b, ME);
  // made-up Up Next lists (the demo data has none): Abram's Zara list with two items and a budget, and a few more
  {
    const { request } = require("playwright");
    const ck = JSON.parse(fs.readFileSync(__dirname + "/cookies-" + new URL(BASE).port + ".json", "utf8"))[ME];
    const api = await request.newContext({ baseURL: BASE, extraHTTPHeaders: { origin: BASE, cookie: `${ck.name}=${ck.value}` } });
    const st0 = await (await api.get("/api/state")).json();
    if (!st0.plans.length) {
      for (const [person, stores] of [["Abram", ["Zara", "Aritzia", "Nike"]], ["Alex", ["Uniqlo", "Patagonia"]], ["Jaxon", ["Skims"]], ["Isaac", ["Lululemon", "Gap"]]])
        await api.post("/api/plans", { data: { person, stores } });
      const st1 = await (await api.get("/api/state")).json();
      const zara = st1.plans.find(x => x.person === "Abram" && x.store === "Zara").id;
      await api.post(`/api/plans/${zara}/items`, { data: { name: "Wool blend coat", details: "Black, M", price: "129.00", link: "https://www.zara.com/us/en/" } });
      await api.post(`/api/plans/${zara}/items`, { data: { name: "Knit sweater", details: "Cream, M", price: "49.90" } });
      await api.put("/api/budgets", { data: { store: "Zara", amount: "250" } });
      await p.reload(); await p.waitForSelector("#list .row"); await wait(p, 900); await p.addStyleTag({ content: HIDE });
      await p.addStyleTag({ content: "#toast { visibility: hidden !important; }" }).then(h => h.evaluate(e => e.id = "noToast"));
    }
    await api.dispose();
  }
  p.on("pageerror", e => console.log("pageerror:", e.message));
  await p.addStyleTag({ content: "#pushCard { display: none !important; }" });
  // a follow-up so the Follow up button shows, and something in Updates
  await p.evaluate(() => { const u = document.querySelector("#upPill"); if (u?.hidden) { u.hidden = false; document.querySelector("#upPillN").textContent = "3"; } });

  /* ---------- Orders ---------- */
  // home-me / pills: 0 logo, 1 sections, 2 +, 3 updates, 4 follow up, 5 the cards, 6-9 each card
  const homeMe = async name => shot(p, name, ["#brandBtn", NAVS, NEW, "#upPill", "#fuPill", "#stats", "#stats > :nth-child(1)", "#stats > :nth-child(2)", "#stats > :nth-child(3)", "#stats > :nth-child(4)"]);
  // the order with the follow-up: make one first, through the app (Aritzia, shipped)
  {
    await p.evaluate(() => scrollTo(0, 0));
    const hasFu = await p.evaluate(() => !document.querySelector("#fuPill")?.hidden);
    if (!hasFu) {
      await mark(p, () => [...document.querySelectorAll("#list .row")].find(r => /Shipped/.test(r.textContent)), "fu-row");
      await p.click("[data-g=fu-row]"); await p.waitForSelector("#backdrop.open"); await wait(p);
      await p.click("#fuAddBtn"); await p.waitForSelector("#fuBackdrop.open"); await wait(p);
      await p.fill("#fuNote", "Ask about the tracking number");
      await p.click("#fuSave"); await wait(p, 800); await closeAll(p);
    }
  }
  await p.evaluate(() => scrollTo(0, 0)); await wait(p);
  await homeMe("home-me"); await homeMe("pills");

  // one order that went Ordered → Shipped → Delivered, for the day bubbles (made-up demo data)
  if (!(await p.evaluate(() => [...document.querySelectorAll("#list .row")].some(r => r.querySelectorAll(".dur").length >= 2)))) {
    const step = async (label, date) => {
      await p.evaluate(() => scrollTo(0, 0));
      await p.click("#list .row[data-g2step]"); await p.waitForSelector("#backdrop.open"); await wait(p, 500);
      await byText(p, "#fStatus button, #fStatus label", label, "st"); await p.click("[data-g=st]"); await wait(p, 300);
      await p.fill("#fResolved", date); await p.click("#saveBtn"); await wait(p, 900);
    };
    const md = await p.evaluate(() => { const rs = [...document.querySelectorAll("#list .row")].filter(r => r.querySelector('.pill[data-s="ordered"]') && !/Target/.test(r.textContent)); const r = rs[rs.length - 1]; r.setAttribute("data-g2step", ""); return r.querySelector(".meta").textContent.match(/(\d+)\/(\d+)/).slice(1).map(Number); });
    const id = await p.getAttribute("#list .row[data-g2step]", "data-id");
    const d = n => `2026-${String(md[0]).padStart(2, "0")}-${String(md[1] + n).padStart(2, "0")}`;
    await step("Shipped", d(1));
    await p.evaluate(id => document.querySelector(`#list .row[data-id="${id}"]`).setAttribute("data-g2step", ""), id);
    await step("Delivered", d(3));
  }
  // rows: 0 a logo, 2 its status, 3 its day bubbles, 4 the whole order, 5 the month heading
  await mark(p, () => [...document.querySelectorAll("#list .row")].find(r => r.querySelectorAll(".dur").length >= 2), "r");
  await p.evaluate(() => { const r = document.querySelector("[data-g=r]"); scrollTo(0, r.getBoundingClientRect().top + scrollY - 270); }); await wait(p);
  await mark(p, () => [...document.querySelectorAll("#list .group-head")].filter(h => h.getBoundingClientRect().top < document.querySelector("[data-g=r]").getBoundingClientRect().top).pop(), "mh");
  await shot(p, "rows", ["[data-g=r] .logo", null, "[data-g=r] .pill", "[data-g=r] .segs", "[data-g=r]", "[data-g=mh]"]);

  // toolbar: 0 the filter bar, 1-4 each filter, 5 sort, 6 search
  await scrollTo(p, "#filters", 64); await wait(p);
  await shot(p, "toolbar", ["#filters", "#filters > :nth-child(1)", "#filters > :nth-child(2)", "#filters > :nth-child(3)", "#filters > :nth-child(4)", "#sortWrap", "#q"]);
  // filter-menu: 0 the menu, 1 Delivered, 2 Ever exchanged, 3 its close
  await p.click("#filters > :nth-child(1)"); await wait(p, 500);
  await byText(p, "#fmenu button, #fmenu label, #fmenu [role=menuitemcheckbox], #fmenu [role=option]", "Delivered", "fd");
  await byText(p, "#fmenu button, #fmenu label, #fmenu [role=menuitemcheckbox], #fmenu [role=option]", "Ever exchanged", "fx");
  await shot(p, "filter-menu", ["#fmenu", "[data-g=fd]", "[data-g=fx]", "#fmenu .fmenu-done"]);
  await p.click("[data-g=fd]"); await wait(p, 500); await closeAll(p);
  await scrollTo(p, "#filters", 64); await wait(p);
  await byText(p, "#fsum button, #fsum a", "Clear", "fc");
  await shot(p, "filter-on", ["#filters > :nth-child(1)", "#fsum", "[data-g=fc]"]);
  await p.click("[data-g=fc]"); await wait(p, 400);
  // sort-menu: 0 the menu, 1 Highest
  await scrollTo(p, "#filters", 64); await wait(p);
  await p.click("#sortWrap button, #sortWrap select, #sortWrap"); await wait(p, 500);
  await mark(p, () => { const ms = [...document.querySelectorAll(".menu, [role=menu], [role=listbox], #fmenu")].filter(e => e.getClientRects().length); return ms[ms.length - 1] || null; }, "sm");
  await byText(p, "[data-g=sm] *", "Highest", "sh");
  await shot(p, "sort-menu", ["[data-g=sm]", "[data-g=sh]"]);
  await closeAll(p);
  // search: 0 the box, 1 what matched, 2 the first result
  await scrollTo(p, "#filters", 64); await p.fill("#q", "Zara"); await wait(p, 500);
  await scrollTo(p, "#q", 430); await wait(p);
  await shot(p, "search", ["#q", "#fsum", "#list .row"]);
  await p.fill("#q", "Jaxon"); await wait(p, 500); await scrollTo(p, "#q", 430); await wait(p);
  await shot(p, "search-person", ["#q", "#fsum"]);
  await p.fill("#q", ""); await wait(p, 400);

  /* ---------- the four cards ---------- */
  const card = async n => { await p.evaluate(() => scrollTo(0, 0)); await wait(p); await p.click(`#stats > :nth-child(${n})`); await p.waitForSelector("#statBackdrop.open"); await wait(p, 600); };
  await card(1);
  await mark(p, () => document.querySelector("#statBody .xm"), "s1");
  await shot(p, "stat-total", ["[data-g=s1]", null, null, null, null, null, "#statClose"]);
  await p.click("[data-g=s1]"); await wait(p, 500);
  await shot(p, "stat-total-month", ["#statBody .xnav", "#statBody .rk-wrap"]);
  await closeAll(p);
  await card(2);
  await mark(p, () => document.querySelector("#statBody .xrow"), "s2");
  await shot(p, "stat-open", [null, "[data-g=s2]", null, null, null, null, "#statClose"]);
  await closeAll(p);
  await card(3);
  await shot(p, "stat-top", [null, "#statBody .rk-orders", "#statBody .rk-wrap", "#statBody .xnav", "#statFoot", null, "#statClose"]);
  await closeAll(p);
  await card(4);
  await mark(p, () => document.querySelector("#statBody .xs"), "s4");
  await shot(p, "stat-fulfill", [null, null, null, null, null, "[data-g=s4]", "#statClose"]);
  await closeAll(p);

  /* ---------- New order ---------- */
  const fr = s => `[data-g=${s}]`;
  const newRows = async () => {
    await mark(p, () => document.querySelector("#fAmount").closest(".amount, .amt, .big, label, div"), "na");
    for (const [s, t] of [["#fStore", "ns"], ["#fDate", "nd"], ["#byBtn", "nb"]]) await mark(p, new Function(`return document.querySelector(${JSON.stringify(s)}).closest(".frow")`), t);
  };
  await p.evaluate(() => scrollTo(0, 0)); await p.evaluate(() => document.activeElement?.blur?.()); await wait(p, 300); await p.click(NEW); await p.waitForSelector("#backdrop.open"); await wait(p, 600);
  await newRows();
  await shot(p, "new-empty", ["#fAmount", fr("ns"), fr("nd"), fr("nb"), "#fStatus", "#saveBtn"]);
  await p.fill("#fAmount", "58"); await p.fill("#fStore", "Uniqlo"); await wait(p, 300); await p.keyboard.press("Escape").catch(() => {});
  if (!(await p.isVisible("#backdrop.open"))) { await p.evaluate(() => document.activeElement?.blur?.()); await wait(p, 300); await p.click(NEW); await p.waitForSelector("#backdrop.open"); await p.fill("#fAmount", "58"); await p.fill("#fStore", "Uniqlo"); }
  await p.evaluate(() => document.querySelector("#storeList")?.setAttribute("hidden", "")); await wait(p);
  await newRows();
  await shot(p, "new-filled", ["#fAmount", fr("ns"), fr("nd"), fr("nb"), "#fStatus", "#saveBtn"]);
  await p.click("#byBtn"); await wait(p, 400);
  await mark(p, () => [...document.querySelectorAll("#byMenu [role=option], #byMenu button, #byMenu li")].find(e => /Alex/.test(e.textContent)), "nx");
  await shot(p, "new-by", [fr("nb"), "#byMenu", fr("nx")]);
  await p.click(fr("nx")); await wait(p, 400);
  await shot(p, "new-by-picked", [fr("nb"), "#saveBtn"]);
  await closeAll(p);

  /* ---------- Editing an order ---------- */
  const openOrder = async test => {
    await closeAll(p); await p.evaluate(() => scrollTo(0, 0));
    await mark(p, new Function(`return [...document.querySelectorAll("#list .row")].find(r => ${test})`), "or");
    await p.click("[data-g=or]"); await p.waitForSelector("#backdrop.open"); await wait(p, 600);
  };
  const stat = s => `#fStatus [data-s=${s}], #fStatus [data-status=${s}], #fStatus [value=${s}]`;
  const statusRows = async () => {
    await mark(p, () => { const bs = [...document.querySelectorAll("#fStatus button, #fStatus label")].filter(e => e.getClientRects().length); bs.slice(0, 3).forEach(e => e.setAttribute("data-g1", "")); bs.slice(3, 6).forEach(e => e.setAttribute("data-g2", "")); return null; }, "x");
  };
  await openOrder(`/Shipped/.test(r.textContent) && !/Aritzia/.test(r.textContent)`);
  await statusRows();
  await shot(p, "edit", ["#sheetTitle", "[data-g1]*", "[data-g2]*", "#trkWrap", "#deleteBtn", "#fuAddBtn", "#saveBtn"]);
  await shot(p, "fu-button", ["#fuAddBtn", "#saveBtn"]);
  await shot(p, "tracker", ["#trkWrap", "[data-g1]*"]);
  await shot(p, "delete-btn", ["#deleteBtn"]);
  await byText(p, "#fStatus button, #fStatus label", "Delivered", "sd"); await p.click("[data-g=sd]"); await wait(p, 500);
  await byText(p, "#fStatus button, #fStatus label", "Delivered", "sd");
  await inSheet(p, "#saveBtn", "end"); await wait(p);
  await shot(p, "edit-delivered", ["[data-g=sd]", "#resolveRow", "#trkWrap", "#saveBtn"]);
  await byText(p, "#fStatus button, #fStatus label", "Fulfilled", "sf"); await p.click("[data-g=sf]"); await wait(p, 500);
  await byText(p, "#fStatus button, #fStatus label", "Fulfilled", "sf");
  await p.click("#fRate button:nth-child(5), #fRate [data-v='5'], #fRate label:nth-child(5)").catch(() => {}); await wait(p, 300);
  await inSheet(p, "#saveBtn", "end"); await wait(p);
  await shot(p, "edit-rated", ["[data-g=sf]", "#resolveRow", "#rateRow", "#trkWrap", "#saveBtn"]);
  await closeAll(p);
  // follow-ups
  await openOrder(`/Ordered/.test(r.textContent)`);
  await p.click("#fuAddBtn"); await p.waitForSelector("#fuBackdrop.open"); await wait(p, 600);
  await p.fill("#fuNote", "Check if it shipped");
  await shot(p, "fu-sheet", ["#fuDays", "#fuTimes", "#fuTimeAdd", "#fuNote", "#fuPeople", "#fuSave", null]);
  await closeAll(p);
  await p.evaluate(() => scrollTo(0, 0)); await p.click("#fuPill"); await p.waitForSelector("#fuListBackdrop.open"); await wait(p, 600);
  await mark(p, () => document.querySelector("#fuList > *"), "fl");
  await mark(p, () => document.querySelector("#fuList > * button[aria-label*=Done], #fuList > * .fu-done, #fuList > * button:last-of-type"), "flc");
  await shot(p, "fu-list", ["[data-g=fl]", "[data-g=flc]"]);
  await closeAll(p);
  // deleting and bringing back
  await openOrder(`/Delivered/.test(r.textContent) && r.querySelectorAll(".dur").length < 2`);
  await p.click("#deleteBtn"); await wait(p, 500);
  await shot(p, "delete-confirm", ["#cDelete", "#cCancel"]);
  await p.click("#cDelete"); await wait(p, 700);
  await p.evaluate(() => document.querySelector("#noToast")?.remove());
  await shot(p, "undo", ["#toast", "#toastAct"]);
  await p.addStyleTag({ content: "#toast { visibility: hidden !important; }" }).then(h => h.evaluate(e => e.id = "noToast"));
  await wait(p, 11000);
  await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await wait(p, 600);
  await shot(p, "trash-link", ["#trashLink"]);
  await p.click("#trashLink"); await p.waitForSelector("#trashBackdrop.open"); await wait(p, 600);
  await mark(p, () => document.querySelector("#trashList > *, #trashList .tr-row"), "tr");
  await mark(p, () => document.querySelector("[data-g=tr] button"), "trb");
  await shot(p, "trash", ["[data-g=tr]", "[data-g=trb]"]);
  await closeAll(p);
  // Updates
  await p.evaluate(() => scrollTo(0, 0)); await p.click("#upPill"); await wait(p, 800);
  await mark(p, () => document.querySelector("#upList > *, #upList .up-row"), "up");
  await shot(p, "updates", ["[data-g=up]", null, "#upClose"]);
  await closeAll(p);

  /* ---------- Stores ---------- */
  await p.evaluate(() => scrollTo(0, 0));
  await mark(p, () => [...document.querySelectorAll("#list .row")].find(r => /Lululemon|Zara|Nike/.test(r.textContent)), "or");
  await p.click("[data-g=or] .tile, [data-g=or] .logo"); await wait(p, 900);
  await shot(p, "store", ["#dTile", "#dStats", "#dList", "#dNew", "#dSite"]);
  if (BUILD === "1b") {
    // a profile, from a store's order list
    await closeAll(p);
    await p.evaluate(() => scrollTo(0, 0)); await p.click("#stats > :nth-child(3)"); await p.waitForSelector("#statBackdrop.open"); await wait(p, 600);
    await p.click("#statFoot .pf-link"); await wait(p, 900);
    await shot(p, "profile", ["#pf .pf-head", "#pf .pf-badges", "#pf .pf-tiles", "#pf .pf-card"]);
    await p.click("#pf .pm"); await wait(p, 500);
    await p.evaluate(() => { const m = document.querySelector("#pf .pm-wrap"); const pf = document.querySelector("#pf"); pf.scrollTop += m.getBoundingClientRect().top - 110; }); await wait(p);
    await shot(p, "profile-months", ["#pf .pm-wrap .pm", "#pf .pm-wrap .rk-orders"]);
    await p.evaluate(() => { const pf = document.querySelector("#pf"); pf.scrollTop = pf.scrollHeight; }); await wait(p);
    await mark(p, () => [...document.querySelectorAll("#pf .pf-list")].pop().querySelector(".xs"), "pfs");
    await shot(p, "profile-bottom", ["[data-g=pfs]", "#pfAll"]);
  }
  await closeAll(p);
  await p.click(NAV("stores")); await wait(p, 900); await p.evaluate(() => scrollTo(0, 0)); await wait(p);
  await p.evaluate(() => { const s = document.querySelector("#sq"); scrollTo(0, s.getBoundingClientRect().top + scrollY - 330); }); await wait(p);
  await shot(p, "stores", [NAV("stores"), "#cats", "#sq", "#storesBtn", ".legend", "#cards .card"]);
  await p.evaluate(() => scrollTo(0, 0)); await wait(p);
  await mark(p, () => document.querySelector('#cats a[data-cat^="Shoes"]') || document.querySelectorAll("#cats a")[1], "cat");
  await p.click("[data-g=cat]"); await wait(p, 1200);
  await mark(p, () => { const cs = [...document.querySelectorAll("#cards > *")]; return cs.find(c => { const r = c.getBoundingClientRect(); return r.top > -5 && r.top < 300; }) || cs[0]; }, "cc");
  await shot(p, "stores-cat", ["[data-g=cc]", "[data-g=cc] h2"]);
  await p.evaluate(() => scrollTo(0, 0)); await p.fill("#sq", "nor"); await wait(p, 700);
  await p.evaluate(() => { const s = document.querySelector("#sq"); scrollTo(0, s.getBoundingClientRect().top + scrollY - 140); }); await wait(p);
  await mark(p, () => [...document.querySelectorAll("#cards .chip, #cards button")].find(e => e.getClientRects().length && e.getBoundingClientRect().top > document.querySelector("#sq").getBoundingClientRect().bottom), "sr");
  await shot(p, "stores-search", ["#sq", "[data-g=sr]"]);
  await p.click("[data-g=sr]"); await wait(p, 900);
  await shot(p, "store-tnf", ["#dStats", "#dList", "#dNew", "#dSite"]);
  await closeAll(p); await p.fill("#sq", ""); await wait(p, 300);
  await p.click("#storesBtn"); await p.waitForSelector("#storeBackdrop.open"); await wait(p, 600);
  await p.fill("#sName", "Abercrombie"); await p.selectOption("#sCat", { index: 1 }).catch(() => {}); await p.fill("#sDomain", "abercrombie.com");
  for (const [s, t] of [["#sName", "mn"], ["#sCat", "mc"], ["#sDomain", "md"]]) await mark(p, new Function(`return document.querySelector(${JSON.stringify(s)}).closest(".frow")`), t);
  await mark(p, () => document.querySelector("#addStoreForm button[type=submit], #addStoreForm .btn-primary, #addStoreForm button:last-of-type"), "ma");
  await shot(p, "store-manager", ["#addStoreForm", fr("mn"), fr("mc"), fr("md"), fr("ma"), "#sFind"]);
  await closeAll(p);

  /* ---------- Up Next ---------- */
  await p.click(NAV("next")); await wait(p, 900); await p.evaluate(() => scrollTo(0, 0)); await wait(p);
  const PL = `#plans .pl[data-person="${ME}"]`;
  await shot(p, "upnext", [NAV("next"), PL, `${PL} .pls`, `${PL} .pl-add`, `${PL} .pl-head .av`]);
  await p.evaluate(s => { const i = document.querySelector(s + " input"); scrollTo(0, i.getBoundingClientRect().top + scrollY - 560); }, PL); await wait(p);
  await p.click(`${PL} input`); await p.keyboard.type("Pa", { delay: 80 }); await wait(p, 700);
  await shot(p, "upnext-typing", [`${PL} .pl-add`, `${PL} .pl-suggest`], { keepFocus: true });
  await p.fill(`${PL} input`, ""); await p.keyboard.press("Escape"); await wait(p, 300);
  await p.evaluate(() => document.activeElement.blur()); await wait(p, 300);
  // a plan with items and a budget
  await p.evaluate(() => scrollTo(0, 0));
  await mark(p, () => [...document.querySelectorAll("#plans .pls")].find(e => /items/.test(e.textContent)), "pi");
  await p.click("[data-g=pi]"); await p.waitForSelector("#psBackdrop.open"); await wait(p, 700);
  await mark(p, () => [...document.querySelectorAll("#psSheet *")].filter(e => /left of|Set budget/.test(e.textContent) && e.getClientRects().length).pop(), "pb");
  await mark(p, () => document.querySelector("#psBody .budget-bar, #psBody .budget, #psBody progress, #psBody [role=progressbar]"), "pbar");
  await mark(p, () => [...document.querySelectorAll("#psBody button, #psBody a")].find(e => /^Edit|Set budget/.test(e.textContent.trim())), "pe");
  await mark(p, () => document.querySelector("#psBody .item, #psBody .ps-item, #psBody .fgroup > *"), "pit");
  await mark(p, () => document.querySelector("[data-g=pit] a, [data-g=pit] .open, [data-g=pit] [aria-label*=Open]"), "pln");
  await mark(p, () => [...document.querySelectorAll("#psSheet button")].find(e => /Add item/.test(e.textContent)), "padd");
  await mark(p, () => [...document.querySelectorAll("#psSheet button")].find(e => /Mark as ordered/.test(e.textContent)), "pmo");
  await mark(p, () => [...document.querySelectorAll("#psSheet button")].find(e => /^Remove/.test(e.textContent.trim())), "prm");
  await shot(p, "plan", ["[data-g=pb]", "[data-g=pbar]", "[data-g=pe]", "[data-g=pit]", "[data-g=pln]", "[data-g=padd]", "[data-g=pmo]", "[data-g=prm]"]);
  await p.click("[data-g=pe]"); await p.waitForSelector("#budgetBackdrop.open"); await wait(p, 600);
  await mark(p, () => document.querySelector("#bAmount").closest(".frow, .amount, label, div"), "ba");
  await shot(p, "budget", ["[data-g=ba]", "#bHint", "#bSave"]);
  await p.keyboard.press("Escape"); await wait(p, 400);
  if (!(await p.isVisible("#psBackdrop.open"))) { await p.click("[data-g=pi]"); await wait(p, 700); }
  await p.click("[data-g=padd]"); await p.waitForSelector("#itemBackdrop.open"); await wait(p, 600);
  for (const [s, t] of [["#iLink", "il"], ["#iName", "in"], ["#iDetails", "id"], ["#iPrice", "ip"]]) await mark(p, new Function(`return document.querySelector(${JSON.stringify(s)}).closest(".frow")`), t);
  await shot(p, "item", ["#photoPick", fr("il"), fr("in"), fr("id"), fr("ip"), "#iSave"]);
  await p.keyboard.press("Escape"); await wait(p, 400);
  if (!(await p.isVisible("#psBackdrop.open"))) { await p.click("[data-g=pi]"); await wait(p, 700); }
  await p.click("[data-g=pmo]"); await p.waitForSelector("#backdrop.open"); await wait(p, 700);
  await newRows();
  await shot(p, "plan-ordered", ["#fAmount", fr("ns"), fr("nb"), "#saveBtn"]);
  await closeAll(p);

  /* ---------- Settings and notifications (signed in) ---------- */
  await p.click(NAV("orders")); await wait(p, 600); await p.evaluate(() => scrollTo(0, 0)); await wait(p);
  await p.click("#brandBtn"); await p.waitForSelector("#pushBackdrop.open"); await wait(p, 900);
  await shot(p, "settings", ["#acctBody .acct-me", "#pushEvents", "#pushOn", "#brandBtn"]);
  await shot(p, "b-settings", ["#acctBody .acct-me", "#acctCode", "#acctDevs", "#pushBody"]);
  await inSheet(p, "#pushOn", "end"); await wait(p, 400);
  await shot(p, "settings-on", ["#pushBody .flabel", "#pushEvents", "#pushOn"]);
  await inSheet(p, "#acctBody", "start"); await wait(p, 300);
  await p.click("#acctCode"); await wait(p, 1200);
  await shot(p, "b-code", ["#acctCode", "#acctBody .acct-code", "#acctBody .acct-digits"]);
  await p.click("#acctDevs"); await wait(p, 1200);
  await mark(p, () => [...document.querySelectorAll("#acctBody button")].find(e => /^Sign out everywhere$/.test(e.textContent.trim())), "soa");
  await shot(p, "b-devices", ["#acctDevs", "#acctBody .acct-devs", "#acctBody .acct-so", "[data-g=soa]"]);
  await closeAll(p);

  /* ---------- the very first visit (not signed in) ---------- */
  const g = await open(b, null);
  await g.evaluate(() => scrollTo(0, 0)); await wait(g, 600);
  await g.evaluate(() => { const u = document.querySelector("#upPill"); if (u?.hidden) { u.hidden = false; document.querySelector("#upPillN").textContent = "3"; } });
  const gp = p; p = g;
  await shot(g, "home", ["#brandBtn", NAVS, NEW, "#upPill", "#fuPill", "#pushCard", "#stats"]);
  await g.evaluate(() => document.activeElement?.blur?.()); await wait(g, 300); await g.click(NEW); await g.waitForSelector("#backdrop.open"); await g.fill("#fAmount", "24"); await g.fill("#fStore", "Target"); await wait(g, 300);
  await g.evaluate(() => document.querySelector("#storeList")?.setAttribute("hidden", ""));
  await g.click("#saveBtn"); await wait(g, 800);
  await mark(g, () => document.querySelector("#whoBg .who-card, #whoBg [role=dialog], #whoBg > div"), "wc");
  await shot(g, "who-ask", ["[data-g=wc]", "#whoPick > :first-child"]);
  await g.context().close();
  // iPhone Safari, not on the Home Screen: the add-to-Home-Screen steps
  const ios = await open(b, ME, { init: "delete window.PushManager" });
  p = ios;
  await ios.click("#brandBtn"); await ios.waitForSelector("#pushBackdrop.open"); await wait(ios, 900);
  await inSheet(ios, "#pushBody .push-note", "end"); await wait(ios, 300);
  await shot(ios, "settings-ios", ["#acctBody .acct-me", "#pushBody .push-note", "#pushBody .push-steps"]);
  await ios.context().close();
  const den = await open(b, ME, { init: "Object.defineProperty(Notification, 'permission', { get: () => 'denied' })" });
  p = den;
  await den.click("#brandBtn"); await den.waitForSelector("#pushBackdrop.open"); await wait(den, 900);
  await inSheet(den, "#pushBody .push-note", "end"); await wait(den, 300);
  await shot(den, "settings-blocked", ["#pushBody .push-note"]);
  await den.context().close();
  p = gp;

  /* ---------- invitations ---------- */
  const { request } = require("playwright");
  const owner = JSON.parse(fs.readFileSync(__dirname + "/cookies-" + new URL(BASE).port + ".json", "utf8")).Preston;
  const api = await request.newContext({ baseURL: BASE, extraHTTPHeaders: { origin: BASE, cookie: `${owner.name}=${owner.value}` } });
  const st = await (await api.get("/api/state")).json();
  const invite = async name => (await (await api.post(`/api/admin/members/${st.people.find(x => x.name === name).id}/invites`, { data: { replace: true } })).json()).link.replace(/^https?:\/\/[^/]+/, BASE);
  const link = await invite("Simon");
  const j = await b.newContext(PHONE); const jp = await j.newPage(); p = jp;
  await jp.goto(link); await wait(jp, 1200);
  await mark(jp, () => [...document.querySelectorAll("button")].find(e => /^Join as/.test(e.textContent.trim())), "jb");
  await mark(jp, () => document.querySelector("main .av, .av, .avatar"), "jv");
  await mark(jp, () => document.querySelector("h1"), "jh");
  await mark(jp, () => [...document.querySelectorAll("p, small")].find(e => /^Not /.test(e.textContent.trim())), "jn");
  await shot(jp, "b-invite", ["[data-g=jb]", "[data-g=jv]", "[data-g=jh]", "[data-g=jn]"]);
  await jp.click("[data-g=jb]"); await wait(jp, 1500);
  await mark(jp, () => document.querySelector("h1"), "wh");
  await mark(jp, () => document.querySelector("#appCode .card, #appCode"), "wcard");
  await mark(jp, () => document.querySelector("#appCode .code"), "wcode");
  await mark(jp, () => [...document.querySelectorAll("button")].find(e => /Open Store Lists/.test(e.textContent)), "wgo");
  await shot(jp, "b-welcome", ["[data-g=wh]", "[data-g=wcard]", "[data-g=wcode]", "[data-g=wgo]"]);
  await j.close();
  const j2 = await b.newContext(PHONE); const jp2 = await j2.newPage(); p = jp2;
  await jp2.goto(link); await wait(jp2, 1200);
  await mark(jp2, () => document.querySelector("h1"), "uh");
  await mark(jp2, () => document.querySelector(".card"), "uc");
  await mark(jp2, () => document.querySelector(".card input, .card .row"), "ui");
  await shot(jp2, "b-used", ["[data-g=uh]", "[data-g=uc]", "[data-g=ui]"]);
  await jp2.goto(BASE + "/join"); await wait(jp2, 1200);
  await mark(jp2, () => document.querySelector("h1"), "ph");
  await mark(jp2, () => document.querySelector(".card"), "pcard");
  await mark(jp2, () => document.querySelector(".card input"), "pin");
  await mark(jp2, () => document.querySelector(".card button"), "pgo");
  await shot(jp2, "b-private", ["[data-g=ph]", "[data-g=pcard]", "[data-g=pin]", "[data-g=pgo]"]);
  await j2.close(); await api.dispose();

  await b.close();
})().catch(e => { console.error(e); process.exit(1); });

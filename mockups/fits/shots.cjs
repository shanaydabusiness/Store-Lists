// Draws the Fits mockups into the real site (demo data) and takes the screenshots in this folder.
//   SEED=demo PGLITE_DIR=<a new temp folder> PORT=3100 node server/index.js     then:  node mockups/fits/shots.cjs
const { chromium } = require("playwright"), path = require("path");
const URL = process.env.URL || "http://localhost:3100", here = f => path.join(__dirname, f);

function ui() { // runs in the page
  const I = d => `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const plus = I('<path d="M12 5v14M5 12h14"/>'), check = I('<path d="m5 12.5 4.5 4.5L19 7.5"/>'), swap = I('<path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5"/>'), x = I('<path d="M6 6l12 12M18 6 6 18"/>');
  const W = "#f3f1ec", TAN = "#a8733f", DEN = "#2f4366", BRN = "#5b3b26";
  const fits = [
    ["Fall date night", "Maya", 5, 595, "#b89f82", [["jacket", [TAN, W], 122, 122, 1.12, -5], ["jeans", [DEN], 204, 266, 1.02, 7], ["boots", [BRN], 82, 318, .72, -6], ["shades", ["#3a2416"], 236, 54, .5, 12]]],
    ["Sunday coffee run", "Theo", 4, 268, "#7d8a86", [["hoodie", ["#c4c6c8"], 126, 116, 1.1, 4], ["pants", ["#2a2c30"], 196, 268, 1, -6], ["sneakers", ["#dfe1e2"], 82, 322, .68, -8], ["cap", ["#24344f"], 248, 60, .46, 10]]],
    ["Office but relaxed", "Nina", 4, 312, "#aab0ae", [["polo", ["#24344f"], 124, 118, 1.08, -4], ["pants", ["#d9cdb6"], 202, 266, 1.02, 6], ["loafers", ["#5a2f1e"], 82, 322, .72, -8], ["belt", ["#5a2f1e"], 246, 66, .5]]],
    ["Cabin weekend", "Jules", 4, 421, "#6d5a49", [["puffer", ["#3f5a43", "#e8dfcd"], 124, 122, 1.1, 3], ["jeans", ["#54708f"], 204, 268, 1, -6], ["boots", ["#8a5a30"], 80, 320, .7, -5], ["beanie", ["#b5532d"], 248, 58, .48, 8]]],
    ["Gym to lunch", "Rory", 4, 194, "#5f7480", [["tee", ["#26282d"], 120, 112, 1.08, -5], ["shorts", ["#33513f"], 200, 256, .98, 6], ["sneakers", ["#f0eee8", "#fff", "#e8740c"], 92, 320, .74, -8], ["cap", ["#26282d"], 246, 58, .46, 10]]],
    ["Clean and simple", "Maya", 3, 169, "#c9c3b8", [["tee", [W], 122, 114, 1.12, 4], ["pants", ["#6c6f58"], 196, 262, 1.04, -5], ["sneakers", ["#f6f5f1"], 86, 324, .72, -6]]],
    ["Airport fit", "Theo", 4, 240, "#8e8a94", [["knit", ["#3b4a3f"], 124, 116, 1.1, -4], ["pants", ["#8d8f93"], 200, 266, 1.02, 6], ["sneakers", ["#30343a", "#e8e6e0"], 84, 322, .7, -7], ["shades", ["#1c1c1e"], 240, 54, .46, 10]]],
    ["Rooftop dinner", "Nina", 4, 356, "#a08f86", [["jacket", ["#2b2d33", "#b9a78f"], 122, 122, 1.12, 4], ["pants", ["#4a4c51"], 204, 268, 1, -6], ["loafers", ["#20201f"], 82, 324, .7, -7], ["shades", ["#3a2416"], 240, 52, .46, 10]]],
  ];
  const vibe = ["#b3aba0", [["knit", ["#26282d"], 124, 116, 1.1, -4], ["pants", ["#8d8a84"], 204, 266, 1.02, 6], ["loafers", ["#6b3f27"], 84, 322, .72, -8], ["belt", ["#6b3f27"], 246, 64, .5]]];
  const photo = (f, dots = [], av = "") => `<span class="ft-ph">${flatlay(f[0], f[1])}${dots.map(([l, t], i) => `<span class="ft-dot" style="left:${l}%;top:${t}%">${i + 1}</span>`).join("")}${av}</span>`;
  const of = f => [f[4], f[5]];
  const m = n => "$" + (n % 1 ? n.toFixed(2) : n);
  const row = ([art, name, store, tag, price], i, ic, num) => `<div class="ft-row"><span class="ft-th">${product(...art)}${num ? `<i>${i + 1}</i>` : ""}</span><span style="min-width:0"><span class="ft-n">${name}</span><span class="ft-m">${tile(store)}${store}</span></span><span class="ft-r num"><b>${m(price)}</b><span class="ft-tag" data-t="${tag}">${tag}</span></span>${ic}</div>`;
  const ico = (s, c = "") => `<button class="ft-ic ${c}">${s}</button>`;
  const seg = on => `<div class="ft-bar"><div class="seg"><button aria-pressed="${on === 0}">Lists</button><button aria-pressed="${on === 1}">Fits</button></div>${on ? `<button class="btn btn-primary">${plus}New fit</button>` : ""}</div>`;
  const pieces = [
    [["jacket", TAN, W], "Suede trucker jacket", "Zara", "Close", 129], [["tee", W], "White heavy tee", "Buck Mason", "Exact", 45],
    [["jeans", DEN], "Dark straight jeans", "Levi's", "Exact", 98], [["boots", BRN], "Brown Chelsea boots", "Timberland", "Close", 160], [["shades", "#3a2416"], "Tortoise sunglasses", "Ray-Ban", "Exact", 163]];
  const made = [
    [["knit", "#26282d"], "Black crewneck sweater", "Quince", "", 60], [["pants", "#8d8a84"], "Pleated trousers, gray", "Uniqlo", "", 50],
    [["loafers", "#6b3f27"], "Brown penny loafers", "H&M", "", 65], [["belt", "#6b3f27"], "Brown leather belt", "Gap", "", 35]];
  const view = $("#view-next");
  const page = html => { view.querySelectorAll(":scope > *").forEach(e => e.hidden = true); view.insertAdjacentHTML("beforeend", html); scrollTo(0, 0); };
  const back = `<button class="sq-back">${I('<path d="m15 5-7 7 7 7"/>')}<span>Fits</span></button>`;
  const sheet = html => { document.body.insertAdjacentHTML("beforeend", `<div class="backdrop open"><div class="sheet">${html}</div></div>`); };
  const close = `<button class="icon-btn">${x}</button>`;
  const newSeg = on => `<div class="seg full"><button aria-pressed="${on === 0}">Photo or link</button><button aria-pressed="${on === 1}">Describe a vibe</button></div>`;
  const S = {
    lists() { view.querySelector(".hero").insertAdjacentHTML("afterend", seg(0)); },
    fits() { const h = view.querySelector(".hero"); page(seg(1) + `<div class="ft-grid">${fits.map(f => `<button class="ft-card">${photo(of(f), [], avatar(f[1]))}<b>${f[0]}</b><small>${f[2]} pieces · ${m(f[3])}</small></button>`).join("")}</div>`); h.hidden = false; $("#nextSummary").textContent = "8 fits saved"; },
    fit() { page(`<div class="ft-page"><div class="ft-top">${back}<button class="btn btn-ghost">Edit</button></div><div class="ft-hero">${photo(of(fits[0]), [[22, 34], [42, 27], [70, 70], [27, 82], [79, 13]])}<div><div><h1>Fall date night</h1><p class="ft-by">${avatar("Maya")}Maya · <a class="ft-src">TikTok</a></p></div><p class="ft-tot num">$595</p><p class="ft-note">5 pieces</p></div></div><div><div class="ft-list">${pieces.map((p, i) => row(p, i, `<a class="go" style="margin:0">${EXT}</a>`, 1)).join("")}</div><div class="ft-acts"><button class="btn btn-primary">Add all to Up Next</button></div></div></div>`); },
    photo() { S.fits(); sheet(`<div class="sheet-head"><h3>New fit</h3>${close}</div>${newSeg(0)}<div class="ft-found">${photo(of(fits[0]))}<div><h4>5 pieces found</h4><p>Tap one to leave it out.</p><div class="ft-chips">${["Jacket", "T-shirt", "Jeans", "Boots", "Sunglasses"].map(t => `<span class="ft-chip on">${check}${t}</span>`).join("")}<span class="ft-chip">${plus}Add</span></div></div></div><div class="fgroup"><div class="frow"><span>Name</span><span>Fall date night</span></div><div class="frow"><span>Link</span><span class="ft-link">tiktok.com/@madeup/video/72…</span></div></div><button class="btn btn-primary ft-wide">Find where to buy</button>`); },
    matches() { S.fit(); const J = (c, i = W) => ["jacket", c, i]; const r = (p, on) => row(p, 0, ico(on ? check : "", on ? "on" : "off")); sheet(`<div class="ft-mh"><span class="ft-th">${product(...J(TAN))}</span><div><h3>Jacket</h3><p>Tan suede, trucker cut, button front</p></div>${close}</div><p class="ft-sec">Stores on your list</p><div class="ft-list">${r([J(TAN), "Suede trucker jacket", "Zara", "Close", 129], 1)}${r([J("#8f6238"), "Faux suede jacket", "Levi's", "Close", 148])}${r([J("#b58a5c"), "Suede-look jacket", "H&M", "Budget", 59.99])}</div><p class="ft-sec">Other stores</p><div class="ft-list">${r([J("#a06a38"), "Tan suede trucker", "Huckberry", "Exact", 398])}${r([J("#b07e4c"), "Western jacket", "ASOS", "Budget", 85])}</div><div class="ft-acts" style="margin-top:18px"><button class="btn btn-ghost">Open Zara ${EXT}</button><button class="btn btn-primary">Add to Up Next</button></div>`); },
    vibe() { S.fits(); sheet(`<div class="sheet-head"><h3>New fit</h3>${close}</div>${newSeg(1)}<div class="ft-text">Clean fall date night, nothing too dressy, dark colors</div><div class="ft-chips" style="margin-top:14px">${["Streetwear", "Old money", "Gym", "Beach trip", "Wedding guest"].map(t => `<span class="ft-chip">${t}</span>`).join("")}</div><div class="fgroup"><div class="frow"><span>Budget</span><span class="num">$250</span></div><div class="frow"><span>Stores</span><span class="by-val">My list first ${I('<path d="m6 9 6 6 6-6"/>')}</span></div></div><button class="btn btn-primary ft-wide">Make the fit</button>`); },
    made() { page(`<div class="ft-page"><div class="ft-top">${back}<button class="btn btn-ghost">Change the vibe</button></div><div class="ft-hero">${photo(vibe, [[24, 33], [70, 70], [26, 82], [82, 12]])}<div><div><h1>Clean fall date night</h1><p class="ft-by">${avatar("Maya")}Made for Maya</p></div><p class="ft-tot num">$210</p><p class="ft-note">$40 under $250</p></div></div><div><div class="ft-list">${made.map((p, i) => row(p, i, ico(swap), 1)).join("")}</div><div class="ft-acts"><button class="btn btn-ghost">Try another</button><button class="btn btn-primary">Save fit</button></div></div></div>`); view.querySelectorAll(".ft-tag").forEach(t => t.remove()); },
  };
  window.S = S; window.PIECES = pieces;
}

(async () => {
  const b = await chromium.launch();
  const open = async (size, scale = 2) => {
    const c = await b.newContext({ viewport: size, deviceScaleFactor: scale, isMobile: size.width < 600, hasTouch: size.width < 600, serviceWorkers: "block" });
    await c.addInitScript(() => localStorage.setItem("me", "Maya"));
    const p = await c.newPage(); p.on("pageerror", e => console.log("page error:", e.message));
    await p.goto(URL); await p.waitForSelector("#list .row");
    await p.addStyleTag({ path: here("screens.css") }); await p.addScriptTag({ path: here("clothes.js") }); await p.evaluate(ui);
    await p.click(size.width < 600 ? '#dock [data-view="next"]' : '.bar [data-view="next"]');
    return p;
  };
  // Up Next lists, through the site itself: a friend's, then the fit's five pieces on Maya's
  let p = await open({ width: 390, height: 844 });
  if (!(await p.evaluate(async () => (await (await fetch("/api/state")).json()).plans.length))) {
    const imgs = []; for (let i = 0; i < 5; i++) {
      await p.evaluate(i => { document.body.insertAdjacentHTML("beforeend", `<div id="cut" style="position:fixed;inset:0 auto auto 0;width:200px;height:200px;z-index:999">${product(...PIECES[i][0])}</div>`); }, i);
      imgs.push("data:image/png;base64," + (await p.locator("#cut").screenshot()).toString("base64")); await p.evaluate(() => document.getElementById("cut").remove());
    }
    await p.evaluate(async imgs => {
      const post = async (u, d) => (await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(d) })).json();
      const { added } = await post("/api/plans", { person: "Maya", stores: PIECES.map(x => x[2]) });
      for (const [i, a] of added.entries()) await post(`/api/plans/${a.id}/items`, { name: PIECES[i][1], details: "From Fall date night", price: PIECES[i][4], link: "", photoData: imgs[i] });
      await post("/api/plans", { person: "Theo", stores: ["Nike", "Bombas"] });
    }, imgs);
  }
  const shots = [["added", "lists", 390], ["fits", "fits", 390], ["photo", "photo", 390], ["fit", "fit", 390], ["matches", "matches", 390], ["vibe", "vibe", 390], ["made", "made", 390], ["desk-fits", "fits", 1280], ["desk-fit", "fit", 1280]];
  await Promise.all(shots.map(async ([file, screen, w]) => {
    const p = await open(w < 600 ? { width: 390, height: 844 } : { width: 1280, height: 800 });
    await p.evaluate(s => S[s](), screen);
    if (screen === "lists") await p.evaluate(() => toast("5 pieces added to your Up Next", "", { label: "Undo", fn() {} }));
    await p.mouse.move(2, 2); await p.waitForTimeout(1200); await p.screenshot({ path: here(`s-${file}.png`) });
    const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (over > 0) console.log(file, "overflows", over);
    await p.context().close();
  }));
  await b.close();
})();

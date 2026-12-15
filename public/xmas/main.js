/* Store Lists · Christmas: starts North Pole After Dark on the app. Loaded last, by season.js, only while the theme is on.

   - Waits for the app's first drawing of its data, then dresses the page (XK.apply) and converts the moving parts of
     the scenery for the compositor (opt.js wraps XK.apply).
   - Orders, Stores and Up Next each have their own scenery. A view's layers are built the first time it is shown and
     kept (hidden, paused and taken out of rendering) while another view is up, so switching back costs nothing.
     The app tells us about a switch with the "appview" event; nothing reloads.
   - The margins and the snowbank follow the page's length; a change of width rebuilds the scenery for the new width.
   - The explorable village loads on first use (village-art.js, village.js, village.css).
   Development: SEASON.today (season.js ?xmas-date=) moves the countdown; XK.event(document.body, name) plays a rare event. */
(() => {
  const root = document.body, S = window.SEASON || { url: (f) => "/xmas/" + f, quality: "auto" };
  const T = XK.themes.npad4.apply;
  const VIEWS = ["orders", "stores", "next"];
  const shown = () => VIEWS.find((v) => !document.getElementById("view-" + v)?.hidden) || "orders";
  const phoneQ = matchMedia("(max-width: 640px)");
  const ctx = { view: shown(), phone: phoneQ.matches };
  const built = new Map(); // view -> { H, moon, len }
  let started = false, width = 0;

  // ---------- the explorable village, loaded on first use ----------
  let villageP = null;
  XK.loadVillage = () => villageP || (villageP = new Promise((ok, fail) => {
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = S.url("village.css"); document.head.appendChild(l);
    const files = ["village-art.js", "village.js"];
    let n = 0;
    files.forEach((f) => {
      const s = document.createElement("script"); s.src = S.url(f); s.async = false;
      s.onload = () => { if (++n === files.length) { XK.liftExplorer && XK.liftExplorer(); ok(XK.village); } };
      s.onerror = () => { villageP = null; fail(new Error("The village didn't load. Check the connection and try again.")); };
      document.head.appendChild(s);
    });
  }));
  // warm the cache once the page is quiet, so the first visit doesn't wait for the download
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 2500));
  function openVillage(from) {
    if (document.querySelector(".xv")) return;
    root.classList.add("xv-loading");
    XK.loadVillage().then((v) => v.open(root, { from }), (e) => XK.note && XK.note(root, e.message)).finally(() => root.classList.remove("xv-loading"));
  }

  // ---------- the ways in: a pill by each view's title, the workshop in the scene, and the gift in the bar ----------
  const ENTRY = `<button type="button" class="xv-entry" aria-label="Explore the village"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 20h18M5 20V11l4-3 4 3v9M13 20v-6l3-2.5 3 2.5v6M8 20v-3h2v3"/></svg><span>Explore the village</span></button>`;
  XK.villageEntry = function () {
    if (root.querySelector(".xv-entry")) return;
    root.querySelector("#view-orders .hero-pills")?.insertAdjacentHTML("afterbegin", ENTRY);
    ["#view-next .hero", "#view-stores .stores-hero"].forEach((sel) => root.querySelector(sel)?.insertAdjacentHTML("beforeend", ENTRY.replace('class="xv-entry"', 'class="xv-entry xv-entry-abs"')));
    alignEntries(); document.fonts && document.fonts.ready.then(alignEntries);
    root.addEventListener("click", (e) => {
      if (e.target.closest(".xv-entry")) { e.preventDefault(); openVillage("button"); }
      else if (e.target.closest(".xk-hub")) { e.preventDefault(); openVillage("button"); }
    });
  };
  // on a computer the pill sits at the right end of the title's line, as it does on Orders, clear of the moon and the village
  function alignEntries() {
    root.querySelectorAll(".xv-entry-abs").forEach((b) => {
      if (root.classList.contains("xk-phone")) { b.style.top = ""; return; }
      const h1 = b.parentElement.querySelector("h1"); if (!h1 || !h1.offsetParent) return;
      const hb = b.parentElement.getBoundingClientRect(), tb = h1.getBoundingClientRect();
      b.style.top = Math.round(tb.top - hb.top + tb.height / 2 - 17) + "px"; b.style.bottom = "auto";
    });
  }
  // the workshop in this view's scene opens the village too
  function workshopHot(view) {
    const ws = root.querySelector(`.n-scene[data-xkv="${view}"] .n-workshop`), hots = root.querySelector(`.xk-hots[data-xkv="${view}"]`);
    if (!ws || !hots || hots.querySelector(".xv-wshot")) return;
    const rb = root.getBoundingClientRect(), b = ws.getBoundingClientRect();
    hots.insertAdjacentHTML("beforeend", `<span class="xk-hot xv-wshot" data-hot="explore" data-mode="explore" role="button" aria-label="Enter Santa's Workshop" style="left:${Math.round(b.left - rb.left + b.width * 0.22)}px;top:${Math.round(b.top - rb.top + b.height * 0.35)}px;width:${Math.round(b.width * 0.56)}px;height:${Math.round(b.height * 0.6)}px"></span>`);
  }
  const fire0 = XK.fire;
  XK.fire = function (r, key, mode) { if (mode === "explore") return openVillage("workshop"); return fire0(r, key, mode); };

  // ---------- views ----------
  const contentLen = () => { const m = document.querySelector("main"); return m ? Math.round(m.offsetTop + m.offsetHeight) : 0; };
  function setViewClass(v) { VIEWS.forEach((x) => root.classList.toggle("xk-view-" + x, x === v)); }
  let fontsOk = false;
  function showView(v) {
    if (!VIEWS.includes(v)) return;
    ctx.view = v; setViewClass(v);
    root.querySelectorAll("[data-xkv]").forEach((e) => { if (e.dataset.xkv === v) e.removeAttribute("data-xkoff"); else e.setAttribute("data-xkoff", ""); });
    if (!built.has(v)) {
      const { H, moon } = T.view(root, ctx);
      built.set(v, { H, moon, len: contentLen() });
      workshopHot(v);
      XK.qualityWatch && XK.qualityWatch(root);
      XK.hubCount(root);
    } else follow();
    if (fontsOk) XK.candy(root, "classic", true);
    alignEntries();
  }
  // a much longer or shorter page (more orders, a filter, another view): the margins and snowbank follow
  function follow() {
    const b = built.get(ctx.view); if (!b) return;
    const len = contentLen();
    if (Math.abs(len - b.len) < 160) return;
    b.len = len;
    T.lower(root, ctx, b.H, b.moon);
    workshopHot(ctx.view);
    XK.hubCount(root);
  }
  // a new width (a window resized, a phone turned): this view is drawn again for it; the others when next shown
  function rebuild() {
    root.querySelectorAll("[data-xkv]").forEach((e) => { if (e.classList.contains("n-scene") && XK.qualityForget) XK.qualityForget(e); e.remove(); });
    built.clear();
    ctx.phone = phoneQ.matches; root.classList.toggle("xk-phone", ctx.phone);
    T.lights(root, ctx);
    width = root.clientWidth;
    showView(shown());
    if (fontsOk) XK.candy(root, "classic");
  }

  // ---------- start ----------
  function start() {
    if (started) return; started = true;
    ctx.view = shown();
    XK.apply(root, "npad4", ctx);
    const first = root.__xkView || {};
    built.set(ctx.view, { H: first.H || 0, moon: first.moon || null, len: contentLen() });
    width = root.clientWidth;
    workshopHot(ctx.view);
    XK.hubCount(root);
    XK.quality(root, S.quality === "off" ? "low" : S.quality);
    XK.gifts(root, "status");
    XK.panels(root, "mix");
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { fontsOk = true; XK.candy(root, "classic"); });
    document.addEventListener("appview", (e) => showView(e.detail));
    let rt = 0;
    addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { if (phoneQ.matches !== ctx.phone || Math.abs(root.clientWidth - width) > 24) rebuild(); else alignEntries(); }, 300); });
    let ft = 0;
    if (window.ResizeObserver) new ResizeObserver(() => { clearTimeout(ft); ft = setTimeout(follow, 400); }).observe(document.querySelector("main"));
    idle(() => XK.loadVillage().catch(() => {}), { timeout: 8000 });
  }
  // the app draws its data once it has arrived: dress the page then
  const ready = () => document.querySelector("#stats .stat") && document.querySelector("#list");
  if (ready()) requestAnimationFrame(start);
  else {
    const mo = new MutationObserver(() => { if (ready()) { mo.disconnect(); requestAnimationFrame(start); } });
    mo.observe(document.body, { childList: true, subtree: true });
  }
})();

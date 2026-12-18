/* Store Wrapped: the story player. Loaded only when someone opens Wrapped; everything it builds is removed on close.
   window.Wrapped.open({ person, device, data, cfg, today, onClose, dev })   data: { people, orders, categories, upNext }
   Tap right / left (30%) to move, hold to pause, swipe sideways to move and down to close; arrow keys, space, Esc.
   Sharing draws the slide itself (the same SVG) at 1080×1920: JPEG by default, PNG if asked, amounts hidden if asked. */
(function () {
  const K = window.KIT, NS = "http://www.w3.org/2000/svg";
  const esc = K.esc;
  const RM = matchMedia("(prefers-reduced-motion: reduce)");
  const LIGHT = new Set(["#fff6e2", "#e3ff17", "#bfe3c9"]);
  const ICON = {
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    prev: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m15 6-6 6 6 6"/></svg>',
    next: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>',
  };
  let S = null; // the open session (null when closed)

  /* ---------- fonts and logos ---------- */
  const FONT_FILES = { "WR Fx": "wr-fx", "WR Fxw": "wr-fxw", "WR Cn": "wr-cn", "WR Anton": "wr-anton", "WR Marker": "wr-marker", "WR Mono": "wr-mono", "WR Mono Bold": "wr-mono-bold" };
  const fontURL = (file) => `/wrapped/fonts/${file}.woff2?a=${encodeURIComponent(S.cfg.art || "")}`;
  function addFonts() {
    if (document.getElementById("wr-fonts")) return;
    const st = document.createElement("style"); st.id = "wr-fonts";
    st.textContent = Object.entries(FONT_FILES).map(([fam, f]) => `@font-face{font-family:"${fam}";src:url(${fontURL(f)}) format("woff2");font-display:block}`).join("");
    document.head.append(st);
  }
  const fontsReady = () => Promise.all(Object.keys(FONT_FILES).map((f) => document.fonts.load(`40px "${f}"`))).catch(() => {});
  // Logos come from the site, like the app's lists (usually cached already). Ones that don't load get the letter tile.
  function loadLogos(names) {
    const todo = [...names].filter((n) => !(n.trim().toLowerCase() in K.st.logos));
    return Promise.all(todo.map((n) => new Promise((done) => {
      const key = n.trim().toLowerCase(), src = `/api/logo?name=${encodeURIComponent(n)}`, img = new Image();
      const t = setTimeout(() => { img.onload = img.onerror = null; K.st.logos[key] = null; done(); }, 4000);
      img.onload = () => {
        clearTimeout(t); let full = false;
        try { // a logo with its own background fills the sticker (the app's own test)
          const c = document.createElement("canvas"), w = (c.width = img.naturalWidth), h = (c.height = img.naturalHeight), g = c.getContext("2d");
          g.drawImage(img, 0, 0);
          const px = [[1, 1], [w - 2, 1], [1, h - 2], [w - 2, h - 2]].map(([x, y]) => g.getImageData(x, y, 1, 1).data);
          full = px.every((p) => p[3] > 240) && !px.every((p) => Math.min(p[0], p[1], p[2]) > 235);
        } catch (e) {}
        K.st.logos[key] = { src, full }; done();
      };
      img.onerror = () => { clearTimeout(t); K.st.logos[key] = null; done(); };
      img.src = src;
    })));
  }

  /* ---------- stats and decks ---------- */
  function compute() {
    S.R = window.WrappedStats.compute(S.data, S.cfg.year, { today: S.today, off: S.cfg.off });
    S.R.peopleData = S.data.people;
  }
  const build = (name, hide = false) => window.SCENES.deck(S.R, name, { hide, slides: S.cfg.slides });
  async function deckFor(name) {
    K.st.wanted.clear();
    let d = build(name);
    if ([...K.st.wanted].some((n) => !(n.trim().toLowerCase() in K.st.logos))) { await loadLogos(K.st.wanted); d = build(name); }
    return d;
  }

  /* ---------- the overlay ---------- */
  function dom() {
    const el = document.createElement("div");
    el.id = "wr"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", `Store Wrapped ${S.cfg.year}`);
    el.innerHTML = `<div class="wr-stage"><div class="wr-story">
        <div class="wr-slide" aria-live="polite"></div><div class="wr-bars" aria-hidden="true"></div>
        <div class="wr-top"><button type="button" class="wr-who" aria-haspopup="dialog"></button>
          <button type="button" class="wr-ic wr-share" aria-label="Share this slide">${ICON.share}</button>
          <button type="button" class="wr-ic wr-close" aria-label="Close Wrapped">${ICON.close}</button></div>
        <div class="wr-paused">PAUSED</div>
        <div class="wr-sheet-bg"></div><div class="wr-sheet" role="dialog" aria-modal="true"></div>
      </div>
      <button type="button" class="wr-nav prev" aria-label="Previous slide">${ICON.prev}</button><button type="button" class="wr-nav next" aria-label="Next slide">${ICON.next}</button></div>`;
    return el;
  }
  const $ = (s) => S.el.querySelector(s);
  const av = (name) => { const p = S.data.people.find((x) => x.name === name); return `<span class="wr-av" style="background:${esc(p ? p.bg : "#888")}">${esc(K.st.mark(name))}</span>`; };

  function show(i) {
    S.idx = Math.max(0, Math.min(S.deck.length - 1, i));
    const s = S.deck[S.idx], story = $(".wr-story"), slide = $(".wr-slide");
    story.style.setProperty("--bg", s.bg);
    story.classList.toggle("light", LIGHT.has(s.bg));
    slide.className = "wr-slide";
    slide.innerHTML = s.svg;
    slide.firstChild.setAttribute("role", "img"); slide.firstChild.setAttribute("aria-label", s.name);
    void slide.offsetWidth; // restart the animations
    slide.classList.add("play");
    $(".wr-bars").innerHTML = S.deck.map((_, j) => `<i class="${j < S.idx ? "past" : ""}"><b></b></i>`).join("");
    $(".wr-who").innerHTML = av(S.watch) + `<span>${esc(S.watch === S.device ? "Your Wrapped" : `${S.watch}'s Wrapped`)}</span>`;
    $(".wr-nav.prev").disabled = S.idx === 0; $(".wr-nav.next").disabled = S.idx === S.deck.length - 1;
    countUps(slide);
    S.elapsed = 0; S.t0 = performance.now(); setPaused(false);
    cancelAnimationFrame(S.raf); S.raf = requestAnimationFrame(tick);
    if (S.onShow) S.onShow(S.idx);
  }
  function tick(now) {
    if (!S) return;
    const s = S.deck[S.idx];
    if (!S.paused) S.elapsed += now - S.t0;
    S.t0 = now;
    const bar = $(".wr-bars").children[S.idx]?.firstChild;
    if (!s.dur) { if (bar) bar.style.width = "100%"; return; }
    const p = Math.min(1, S.elapsed / (s.dur * 1000));
    if (bar) bar.style.width = p * 100 + "%";
    if (p >= 1) { if (S.idx < S.deck.length - 1) show(S.idx + 1); return; }
    S.raf = requestAnimationFrame(tick);
  }
  function setPaused(v, held) { S.paused = v; const st = $(".wr-story"); st.classList.toggle("paused", v); st.classList.toggle("held", !!held); }
  const next = () => (S.idx < S.deck.length - 1 ? show(S.idx + 1) : null);
  const prev = () => show(S.idx - 1);
  function countUps(slide) {
    if (S.rm) return;
    for (const el of slide.querySelectorAll("[data-count]")) {
      const v = +el.dataset.count, money = el.dataset.fmt === "money", final = el.textContent;
      const a = el.closest(".a"), delay = parseFloat(a?.style.getPropertyValue("--d") || 0) * 1000;
      const f = (x) => (money ? "$" + Math.round(x).toLocaleString("en-US") : String(Math.round(x)));
      const start = performance.now() + delay, D = 900;
      el.textContent = f(0);
      const step = (now) => {
        if (!S || !slide.contains(el)) return;
        if (S.paused) return requestAnimationFrame(step);
        const k = Math.min(1, Math.max(0, (now - start) / D));
        el.textContent = k >= 1 ? final : f(v * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
  }

  /* ---------- touch, mouse and keys ---------- */
  function wire() {
    const story = $(".wr-story");
    let down = null, holdT = 0, held = false;
    const on = (el, ev, f, o) => { el.addEventListener(ev, f, o); S.off.push(() => el.removeEventListener(ev, f, o)); };
    on(story, "pointerdown", (e) => {
      if (e.target.closest(".wr-top, .wr-sheet, .wr-sheet-bg") || e.button > 0) return;
      down = { x: e.clientX, y: e.clientY }; held = false;
      holdT = setTimeout(() => { held = true; setPaused(true, true); }, 220);
    });
    on(story, "pointerup", (e) => {
      clearTimeout(holdT);
      if (!down) return;
      const dx = e.clientX - down.x, dy = e.clientY - down.y, d0 = down; down = null;
      if (held) { setPaused(false); return; }
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) return dx < 0 ? next() : prev();
      if (dy > 90) return close();
      const act = e.target.closest("[data-act]");
      if (act) return doAct(act.dataset.act);
      const r = story.getBoundingClientRect();
      (d0.x - r.left) / r.width < 0.3 ? prev() : next();
    });
    on(story, "pointercancel", () => { clearTimeout(holdT); down = null; setPaused(false); });
    on(story, "contextmenu", (e) => e.preventDefault());
    on(document, "keydown", (e) => {
      if (e.key === "Escape") { e.preventDefault(); return sheetOpen() ? closeSheet() : close(); }
      if (sheetOpen() || e.target.matches?.("input, select, textarea")) return;
      if (e.key === "ArrowRight") next(); else if (e.key === "ArrowLeft") prev();
      else if (e.key === " " && !e.target.closest?.("button")) { e.preventDefault(); setPaused(!S.paused); }
      else if (e.key === "Tab") trap(e);
    }, true);
    on(document, "visibilitychange", () => { if (document.hidden) setPaused(true); });
    on($(".wr-close"), "click", () => close());
    on($(".wr-share"), "click", () => openShare(S.idx));
    on($(".wr-who"), "click", openWho);
    on($(".wr-nav.prev"), "click", prev); on($(".wr-nav.next"), "click", next);
    on($(".wr-sheet-bg"), "click", closeSheet);
    on($(".wr-sheet"), "click", onSheet);
    on($(".wr-sheet"), "change", onSheetChange);
    const mq = () => S.el.classList.toggle("rm", (S.rm = RM.matches || S.forceRm));
    on(RM, "change", mq); mq();
  }
  function trap(e) {
    const f = [...S.el.querySelectorAll("button:not([disabled]), input, [tabindex]")].filter((x) => x.offsetParent && (!sheetOpen() || x.closest(".wr-sheet")));
    if (!f.length) return;
    const i = f.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
  }
  function doAct(a) { if (a === "replay") show(0); else if (a === "save") openShare(S.deck.findIndex((s) => s.share)); else if (a === "close") close(); }

  /* ---------- sheets: whose Wrapped, and share ---------- */
  const sheetOpen = () => $(".wr-sheet").classList.contains("open");
  function openSheet(html) {
    setPaused(true);
    $(".wr-sheet").innerHTML = html;
    $(".wr-sheet").classList.add("open"); $(".wr-sheet-bg").classList.add("open");
    setTimeout(() => $(".wr-sheet button")?.focus({ preventScroll: true }), 60);
  }
  function closeSheet() {
    if (!S) return;
    $(".wr-sheet").classList.remove("open"); $(".wr-sheet-bg").classList.remove("open");
    if (S.shareURL) { URL.revokeObjectURL(S.shareURL); S.shareURL = null; }
    S.share = null; setPaused(false);
  }
  function openWho() {
    openSheet(`<h3>Whose Wrapped?</h3>` + S.R.people.map((n) => { const P = S.R.byName[n]; return `<button type="button" class="p" data-p="${esc(n)}" ${n === S.watch ? 'aria-current="true"' : ""}>${av(n)}${esc(n)}${n === S.device ? " (you)" : ""}<small>${P.n ? `${P.n} order${P.n > 1 ? "s" : ""}` : "nothing tracked"}</small></button>`; }).join(""));
  }
  async function watch(name, at = "intro") {
    S.watch = name; S.deck = await deckFor(name);
    if (!S) return;
    const i = S.deck.findIndex((s) => s.id === at); show(i >= 0 ? i : 0);
  }
  function onSheet(e) {
    const p = e.target.closest("[data-p]");
    if (p) { closeSheet(); watch(p.dataset.p); return; }
    if (e.target.closest(".wr-do-share")) shareNow();
    else if (e.target.closest(".wr-do-save")) download();
    else if (e.target.closest(".wr-do-cancel")) closeSheet();
  }
  function onSheetChange(e) { if (S.share && e.target.closest(".wr-opts")) { S.share.hide = $("#wrHide").checked; S.share.png = $("#wrPng").checked; prepare(); } }

  /* ---------- export ---------- */
  const inline = new Map();
  const dataURL = (url) => {
    if (!inline.has(url)) inline.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); })
      .then((b) => new Promise((res) => { const f = new FileReader(); f.onload = () => res(f.result); f.readAsDataURL(b); })).catch(() => { inline.delete(url); return null; }));
    return inline.get(url);
  };
  async function fontCSS() {
    const out = [];
    for (const [fam, file] of Object.entries(FONT_FILES)) {
      const d = await dataURL(fontURL(file));
      if (d) out.push(`@font-face{font-family:'${fam}';src:url(${d}) format('woff2')}`);
    }
    return out.join("");
  }
  // the slide's own SVG, minus anything marked noexport (buttons, confetti), with fonts and pictures inlined
  async function render(svg, type) {
    const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
    doc.querySelectorAll(".noexport").forEach((n) => n.remove());
    for (const im of doc.querySelectorAll("image")) {
      const h = im.getAttribute("href");
      if (h && !h.startsWith("data:")) { const d = await dataURL(h); if (d) im.setAttribute("href", d); else im.remove(); }
    }
    const style = doc.createElementNS(NS, "style"); style.textContent = await fontCSS();
    doc.documentElement.insertBefore(style, doc.documentElement.firstChild);
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(doc)], { type: "image/svg+xml" }));
    try {
      const img = new Image(); img.decoding = "sync";
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
      await new Promise((r) => setTimeout(r, 80)); // embedded fonts settle (WebKit)
      const cv = document.createElement("canvas"); cv.width = K.W; cv.height = K.H;
      const g = cv.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, K.W, K.H); g.drawImage(img, 0, 0, K.W, K.H);
      const blob = await new Promise((res) => cv.toBlob(res, type, 0.92));
      cv.width = cv.height = 0; // let the big canvas go now (iPhone Safari keeps canvas memory tight)
      return blob;
    } finally { URL.revokeObjectURL(url); }
  }
  function openShare(i) {
    const s = S.deck[i]; if (!s) return;
    S.share = { i, id: s.id, hide: false, png: false, file: null, n: 0 };
    const amounts = /\$[\d,]/.test(s.svg);
    openSheet(`<h3>Share</h3><div class="wr-prev" role="img" aria-label="Preview of the image"></div>
      <div class="wr-opts">${amounts ? '<label><input type="checkbox" id="wrHide"> Hide amounts</label>' : '<input type="checkbox" id="wrHide" hidden>'}<label><input type="checkbox" id="wrPng"> PNG (bigger file)</label></div>
      <div class="wr-row"><button type="button" class="wr-btn hi wr-do-share" disabled>Share</button><button type="button" class="wr-btn wr-do-save" disabled>Save</button></div>
      <p class="wr-msg">1080×1920, ready for Messages and Discord.</p>`);
    prepare();
  }
  // made ahead of the tap, so the share sheet opens straight from it (iPhone only allows that within a tap)
  async function prepare() {
    const sh = S.share, n = ++sh.n;
    $(".wr-do-share").disabled = $(".wr-do-save").disabled = true;
    $(".wr-msg").textContent = "Drawing…";
    try {
      const src = sh.hide ? (S.hidden ||= build(S.watch, true)).find((x) => x.id === sh.id) || S.deck[sh.i] : S.deck[sh.i];
      const type = sh.png ? "image/png" : "image/jpeg";
      const blob = await render(src.svg, type);
      if (!S || S.share !== sh || sh.n !== n) return;
      const name = `${S.watch.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-wrapped-${S.cfg.year}-${sh.id}.${sh.png ? "png" : "jpg"}`;
      sh.file = new File([blob], name, { type });
      if (S.shareURL) URL.revokeObjectURL(S.shareURL);
      S.shareURL = URL.createObjectURL(blob);
      $(".wr-prev").style.backgroundImage = `url(${S.shareURL})`;
      $(".wr-do-share").disabled = $(".wr-do-save").disabled = false;
      const canShare = !!(navigator.canShare && navigator.canShare({ files: [sh.file] }));
      $(".wr-do-share").hidden = !canShare;
      $(".wr-msg").textContent = `${sh.png ? "PNG" : "JPEG"} · 1080×1920 · ${Math.max(1, Math.round(blob.size / 1024))} KB${sh.hide ? " · amounts hidden" : ""}`;
    } catch (e) {
      if (S && S.share === sh) $(".wr-msg").textContent = "Couldn't draw this slide. Try again.";
    }
  }
  async function shareNow() {
    const f = S.share?.file; if (!f) return;
    try { await navigator.share({ files: [f] }); }
    catch (e) { if (e.name !== "AbortError") { $(".wr-msg").textContent = "Sharing didn't work here, so it was saved instead."; download(); } }
  }
  function download() {
    const f = S.share?.file; if (!f) return;
    const a = document.createElement("a"); a.href = S.shareURL; a.download = f.name; document.body.append(a); a.click(); a.remove();
  }

  /* ---------- open and close ---------- */
  async function open(o) {
    if (S) close(true);
    S = { cfg: o.cfg, data: o.data, today: o.today, device: o.device, watch: o.person, idx: 0, deck: [], off: [], paused: false, raf: 0,
      onClose: o.onClose, onShow: o.onShow, forceRm: !!o.reducedMotion, opener: document.activeElement, scrollY: window.scrollY };
    K.st.mark = o.mark || K.st.mark; K.st.art = o.cfg.art || "";
    addFonts();
    await fontsReady();
    if (!S) return;
    compute();
    if (!S.R.byName[S.watch]) S.watch = S.R.byName[S.device] ? S.device : S.R.people[0];
    S.deck = await deckFor(S.watch);
    if (!S) return;
    S.el = dom();
    document.body.append(S.el);
    const html = document.documentElement;
    html.classList.add("wr-lock");
    if (window.SEASON?.on) html.classList.add("xv-lock"); // the Christmas theme's own "hold still" switch (its explorer uses it too)
    wire();
    const i = o.slide ? S.deck.findIndex((s) => s.id === o.slide) : 0;
    show(i >= 0 ? i : 0);
    setTimeout(() => S && $(".wr-close").focus({ preventScroll: true }), 50);
    return S;
  }
  function close(now) {
    if (!S) return;
    const s = S; S = null;
    cancelAnimationFrame(s.raf);
    s.off.forEach((f) => f());
    if (s.shareURL) URL.revokeObjectURL(s.shareURL);
    inline.clear();
    const html = document.documentElement;
    const finish = () => {
      s.el?.remove();
      document.getElementById("wr-fonts")?.remove();
      html.classList.remove("wr-lock");
      if (window.SEASON?.on && !document.querySelector(".xv")) html.classList.remove("xv-lock");
      window.scrollTo(0, s.scrollY);
      if (s.opener?.isConnected) s.opener.focus?.({ preventScroll: true });
      s.onClose?.();
    };
    if (now || !s.el || s.rm) finish(); else { s.el.classList.add("out"); setTimeout(finish, 200); }
  }

  window.Wrapped = {
    open, close, isOpen: () => !!S,
    // for the developer preview
    get state() { return S; }, show: (i) => S && show(i), watch: (n, at) => S && watch(n, at), share: (i) => S && openShare(i),
    rebuild: async (patch) => { if (!S) return; Object.assign(S, patch); K.st.logos = K.st.logos || {}; compute(); S.hidden = null; const id = S.deck[S.idx]?.id; S.deck = await deckFor(S.watch); const i = S.deck.findIndex((x) => x.id === id); show(i >= 0 ? i : 0); },
    setReducedMotion: (v) => { if (!S) return; S.forceRm = v; S.el.classList.toggle("rm", (S.rm = RM.matches || v)); show(S.idx); },
    render: (svg, type) => render(svg, type),
    deckFor: (name, hide) => build(name, hide),
  };
})();

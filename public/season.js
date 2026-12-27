/* Store Lists · seasonal themes. Always loaded, and small: it decides which theme is on (Christmas, New Year's or
   none) and only then fetches that theme's files (public/xmas/ or public/newyear/, listed in the page with their
   versions by the server). Off, nothing else loads. See SEASONS.md.

   The season comes from the server's clock, not this device's: the page carries every seasonal window
   (server/season-config.js) and the server's time, and /api/state keeps that time current. So a phone with a wrong
   clock or in another time zone switches at the same moment as everyone else (midnight in Indianapolis).
   New Year's wins over Christmas, so the two never run together.

   An open page switches by itself at each boundary, also after sleeping in the background:
     - New Year's comes and goes in place (no reload).
     - Christmas can't be taken apart in place, so a page still showing it reloads once, quietly, as soon as
       nobody is in the middle of something (no sheet, menu, panel or dialog open, no field focused or half filled,
       nothing being saved).

   Per device, in this device's storage:
     xmas-theme   auto | on | off   (on: also outside the season; off: never). A choice made before Christmas
                  ended (xmas-theme-at) is forgotten once it has, so "On" can't bring Christmas back in January.
     xk-quality   auto | full | balanced | low | off   (Christmas animation; off: the regular app)
     ny-theme     auto | off        (New Year's)
   Developer preview, for this tab only (the address is cleaned up afterwards):
     ?xmas=on | off              force Christmas on or off            ?xmas=           back to the setting
     ?season-at=2026-12-31T23:59:50-05:00   pretend it is that moment (the clock keeps running)   ?season-at=   back
     ?xmas-date=2026-12-24       the same, at noon that day (Indianapolis)
   The seasonal settings live in the logo's sheet, under the notification settings. */
(() => {
  const store = (s) => (k, v) => { try { if (v === undefined) return s.getItem(k); if (v === null) s.removeItem(k); else s.setItem(k, v); } catch (e) {} return null; };
  const ls = store(window.localStorage), ss = store(window.sessionStorage);

  let cfg = {};
  try { cfg = JSON.parse(document.getElementById("seasonConfig").textContent) || {}; } catch (e) {}
  const TZ = cfg.tz || "America/Indiana/Indianapolis";

  // ---------- developer preview (tab only) ----------
  const q = new URLSearchParams(location.search);
  let tidy = false;
  if (q.has("xmas")) { const v = q.get("xmas"); ss("season-xmas", /^(on|off)$/.test(v) ? v : null); q.delete("xmas"); tidy = true; }
  const pretend = (iso) => { const t = Date.parse(iso); ss("season-at", isFinite(t) ? JSON.stringify({ at: t, set: Date.now() }) : null); };
  if (q.has("xmas-date")) { const v = q.get("xmas-date"); pretend(/^\d{4}-\d{2}-\d{2}$/.test(v) ? v + "T12:00:00-05:00" : ""); q.delete("xmas-date"); tidy = true; }
  if (q.has("season-at")) { pretend(q.get("season-at")); q.delete("season-at"); tidy = true; }
  if (tidy) history.replaceState(history.state, "", location.pathname + (q.toString() ? "?" + q : "") + location.hash);
  if (cfg.christmasOff) { ss("season-xmas", null); ls("xmas-theme", null); ls("xmas-theme-at", null); } // Christmas is switched off for everyone
  const preview = ss("season-xmas");
  let sim = null; try { sim = JSON.parse(ss("season-at") || "null"); } catch (e) {}

  // ---------- the clock: the server's, kept current by /api/state ----------
  let skew = isFinite(cfg.now) ? cfg.now - Date.now() : 0;
  const now = () => (sim ? sim.at + (Date.now() - sim.set) : Date.now() + skew);
  document.addEventListener("serverclock", (e) => { if (isFinite(e.detail)) { skew = e.detail; check(); } });
  const ymd = (t) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(t);
  const longDay = (t) => new Date(t).toLocaleDateString("en-US", { timeZone: TZ, month: "long", day: "numeric" });

  // ---------- this device's choices ----------
  const MODES = ["auto", "on", "off"], QUALITIES = ["auto", "full", "balanced", "low", "off"];
  // a Christmas choice saved before Christmas ended doesn't outlive it
  if (cfg.christmasEnded && now() >= cfg.christmasEnded && ls("xmas-theme") && !(+ls("xmas-theme-at") >= cfg.christmasEnded)) {
    ls("xmas-theme", null); ls("xmas-theme-at", null);
  }
  const mode = MODES.includes(ls("xmas-theme")) ? ls("xmas-theme") : "auto";
  const quality = !cfg.christmasOff && QUALITIES.includes(ls("xk-quality")) ? ls("xk-quality") : "auto";
  const nyOff = () => ls("ny-theme") === "off";

  // ---------- which theme, at a moment ----------
  const within = (w, t) => !!w && t >= w.from && t < w.until;
  const nyWindow = (t = now()) => within(cfg.newyear, t);
  const xmasWindow = (t = now()) => within(cfg.christmas, t);
  function wanted(t = now()) {
    if (preview === "on") return { xmas: true, ny: false };
    const ny = nyWindow(t);
    const xmas = !cfg.christmasOff && preview !== "off" && !ny && quality !== "off" && (mode === "on" || (mode === "auto" && xmasWindow(t)));
    return { xmas, ny: ny && !nyOff() && preview !== "off" ? true : false };
  }

  let assets = {};
  try { assets = JSON.parse(document.getElementById("xmasAssets").textContent); } catch (e) {}
  const url = (f) => `/xmas/${f}${assets[f] ? "?v=" + assets[f] : ""}`;
  const nyAssets = (cfg.newyear && cfg.newyear.assets) || {};
  const nyUrl = (f) => `/newyear/${f}${nyAssets[f] ? "?v=" + nyAssets[f] : ""}`;

  const first = wanted();
  const S = (window.SEASON = {
    on: first.xmas, mode, quality, preview, url, features: {},
    inSeason: xmasWindow(), today: ymd(now()), // Christmas's countdown day, in Indianapolis
    now, config: cfg, newyear: null, busy, check,
  });

  // ---------- Christmas: built once per page ----------
  if (first.xmas && assets["main.js"]) {
    const head = document.head;
    ["kit.css", "npad.css", "npad4.css", "gifts.css", "quality.css"].forEach((f) => {
      const l = document.createElement("link"); l.rel = "stylesheet"; l.href = url(f); head.appendChild(l);
    });
    // in order, without holding up the page: the app draws first, the theme dresses it as soon as it's here
    ["kit.js", "npad-art.js", "npad4-art.js", "npad.js", "candy.js", "gifts.js", "quality.js", "opt.js", "main.js"].forEach((f) => {
      const s = document.createElement("script"); s.src = url(f); s.async = false; head.appendChild(s);
    });
    document.documentElement.classList.add("xmas");
  }
  const xmasLoaded = document.documentElement.classList.contains("xmas");

  // ---------- New Year's: comes and goes in place ----------
  const tabIcon = (f) => { const l = document.querySelector('link[rel="icon"]'); if (l) l.href = f; };
  function nyLoad() {
    if (document.getElementById("ny-css") || !nyAssets["newyear.js"]) return;
    tabIcon("/icon-gold.svg");
    const l = document.createElement("link"); l.rel = "stylesheet"; l.id = "ny-css"; l.href = nyUrl("newyear.css"); document.head.appendChild(l);
    const s = document.createElement("script"); s.id = "ny-js"; s.src = nyUrl("newyear.js"); document.head.appendChild(s);
  }
  function nyUnload() {
    tabIcon("/icon.svg");
    try { window.NewYear && window.NewYear.stop(); } catch (e) {}
    document.querySelectorAll("#ny-css, #ny-js").forEach((e) => e.remove());
    try { delete window.NewYear; } catch (e) { window.NewYear = undefined; }
  }

  // ---------- someone is in the middle of something: switches wait ----------
  let saving = 0;
  const realFetch = window.fetch && window.fetch.bind(window);
  if (realFetch) window.fetch = function (input, init) {
    const m = String((init && init.method) || (input && input.method) || "GET").toUpperCase();
    if (m === "GET" || m === "HEAD") return realFetch(input, init);
    saving++;
    return realFetch(input, init).finally(() => { saving--; });
  };
  function busy() {
    if (saving > 0) return true;
    if (document.querySelector(".backdrop.open, .confirm-bg.open, .drawer.open, .fmenu-bg.open, .ny-cel")) return true;
    const h = document.documentElement;
    if (h.classList.contains("xv-lock") || h.classList.contains("wr-lock")) return true;
    const a = document.activeElement;
    if (a && a.matches && a.matches("input, textarea, select, [contenteditable]")) return true;
    // something typed but not yet added (Up Next's add fields keep their text outside a sheet)
    return [...document.querySelectorAll(".pl-add input, .pl-add textarea")].some((i) => i.value.trim());
  }

  // ---------- switching at the boundaries ----------
  let timer = 0, waiting = 0;
  function reloadWhenIdle() {
    clearTimeout(waiting);
    if (busy()) { waiting = setTimeout(reloadWhenIdle, 1500); return; }
    // at most once a minute, so a page can never reload in a loop
    const last = +ss("season-reload") || 0;
    if (Date.now() - last < 60e3) { waiting = setTimeout(reloadWhenIdle, 60e3 - (Date.now() - last)); return; }
    ss("season-reload", String(Date.now()));
    location.reload();
  }
  function check() {
    clearTimeout(timer);
    const t = now(), w = wanted(t);
    if (xmasLoaded !== w.xmas) reloadWhenIdle();
    else if (w.ny && !document.getElementById("ny-css")) { if (busy()) { timer = setTimeout(check, 1500); return; } nyLoad(); }
    else if (!w.ny && document.getElementById("ny-css")) { if (busy()) { timer = setTimeout(check, 1500); return; } nyUnload(); }
    render();
    // the next boundary (a long sleep is caught by the visibility and page-show checks below)
    const edges = [cfg.christmas && cfg.christmas.from, cfg.christmas && cfg.christmas.until, cfg.newyear && cfg.newyear.from, cfg.newyear && cfg.newyear.until]
      .filter((e) => e && e > t);
    if (edges.length) timer = setTimeout(check, Math.min(Math.min(...edges) - t + 1000, 6 * 3600e3)); // a second late, so a reload reaches the server after its midnight too
  }
  // the seasonal settings changed in a deploy (a theme turned off early, new dates): this page's copy is out of date,
  // so it reloads once, quietly, when nobody is in the middle of anything
  // (once for each new fingerprint, so servers of two versions overlapping during a deploy can't keep reloading it)
  document.addEventListener("seasonsettings", (e) => {
    if (!e.detail || !cfg.v || e.detail === cfg.v || ss("season-v-tried") === e.detail) return;
    ss("season-v-tried", e.detail); reloadWhenIdle();
  });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") check(); });
  addEventListener("pageshow", (e) => { if (e.persisted) check(); });
  addEventListener("focus", () => check());

  // ---------- settings, in the logo's sheet ----------
  const LABEL = { auto: "Automatic", on: "On", off: "Off" };
  const QLABEL = { auto: "Auto", full: "Full", balanced: "Balanced", low: "Low", off: "Off" };
  const seg = (name, list, cur, labels) => `<div class="season-seg" role="radiogroup" aria-label="${name}">${list.map((v) =>
    `<button type="button" role="radio" data-v="${v}" aria-checked="${v === cur}">${labels[v]}</button>`).join("")}</div>`;
  const REPLAY = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>`;
  function render() {
    const el = document.getElementById("seasonPrefs");
    if (!el) return;
    const t = now();
    if (nyWindow(t) && preview !== "on") {
      const n = cfg.newyear, off = nyOff(), after = t >= n.midnight;
      const html = `<div class="flabel">New Year's theme</div>${seg("New Year's theme", ["auto", "off"], off ? "off" : "auto", LABEL)}
        <p class="push-hint">${off ? `The regular app on this device until ${longDay(n.until - 1)}.` : `On until ${longDay(n.until - 1)}, then back to normal by itself.`}</p>
        ${after && !off ? `<div class="ny-prefs-row"><p class="push-hint">The midnight celebration, once more.</p><button type="button" class="btn btn-ghost" data-ny-replay>${REPLAY}Replay</button></div>` : ""}`;
      if (el.dataset.k !== html) { el.innerHTML = html; el.dataset.k = html; }
      el.hidden = false;
      return;
    }
    const inSeason = xmasWindow(t);
    // shown in Christmas, and whenever this device has chosen something (so it can always be undone)
    if (!inSeason && mode === "auto" && quality === "auto" && !preview) { el.hidden = true; el.innerHTML = ""; el.dataset.k = ""; return; }
    const end = cfg.christmas ? longDay(cfg.christmas.until - 1) : "December 25";
    const hint = preview ? `Preview in this tab: theme ${preview}.` :
      mode === "auto" ? (inSeason ? `On through ${end}, then back to normal.` : "Comes on by itself for the Christmas season.") :
      mode === "on" ? "On all year on this device." : "The regular app on this device.";
    const html = `
      <div class="flabel">Christmas theme</div>${seg("Christmas theme", MODES, mode, LABEL)}
      <p class="push-hint">${hint}</p>
      <div class="flabel">Animation</div>${seg("Animation", QUALITIES, quality, QLABEL)}
      <p class="push-hint">${quality === "auto" ? "Adjusts to this device. Choose Low to keep the scenery but hold it still." :
        quality === "off" ? "No Christmas scenery: the regular app." : quality === "low" ? "The scenery holds still. Tap it to wake it for a moment." : "Just for this device."}</p>`;
    if (el.dataset.k !== html) { el.innerHTML = html; el.dataset.k = html; }
    el.hidden = false;
  }
  function pick(e) {
    if (e.target.closest("[data-ny-replay]")) {
      // close the sheet first; the celebration plays once it has gone
      if (typeof window.closePush === "function") window.closePush();
      setTimeout(() => window.NewYear && window.NewYear.replay(), 380);
      return;
    }
    const b = e.target.closest(".season-seg button"); if (!b) return;
    const grp = b.parentElement.getAttribute("aria-label"), v = b.dataset.v;
    b.parentElement.querySelectorAll("button").forEach((x) => x.setAttribute("aria-checked", x === b));
    if (grp === "New Year's theme") { ls("ny-theme", v === "off" ? "off" : null); check(); return; } // in place
    if (grp === "Christmas theme") { ls("xmas-theme", v === "auto" ? null : v); ls("xmas-theme-at", v === "auto" ? null : String(now())); }
    else ls("xk-quality", v === "auto" ? null : v);
    if (preview) ss("season-xmas", null); // choosing a setting ends the tab's preview
    // Christmas is built once per page: reload to apply
    setTimeout(() => location.reload(), 150);
  }
  S.renderPrefs = render;
  const init = () => { document.getElementById("seasonPrefs")?.addEventListener("click", pick); check(); };
  document.readyState === "loading" ? addEventListener("DOMContentLoaded", init) : init();
})();

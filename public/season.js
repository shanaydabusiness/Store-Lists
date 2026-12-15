/* Store Lists · seasonal themes. Always loaded, and small: it decides whether the Christmas theme is on and only then
   fetches its files (public/xmas/, listed in the page with their versions by the server). Off, nothing else loads.

   On automatically from December 1 to 26 (this device's date). Per device, in this device's storage:
     xmas-theme   auto | on | off              (on: also outside the season; off: never)
     xk-quality   auto | full | balanced | low | off   (off: the regular app, like theme off)
   Developer preview, for this tab only (the address is cleaned up afterwards):
     ?xmas=on | off       force the theme on or off       ?xmas=        back to the setting
     ?xmas-date=2026-12-24   pretend it is that day (season and countdown)   ?xmas-date=   back to today
   The Christmas settings live in the logo's sheet, under the notification settings. */
(() => {
  const store = (s) => (k, v) => { try { if (v === undefined) return s.getItem(k); if (v === null) s.removeItem(k); else s.setItem(k, v); } catch (e) {} return null; };
  const ls = store(window.localStorage), ss = store(window.sessionStorage);

  // developer preview (tab only)
  const q = new URLSearchParams(location.search);
  let tidy = false;
  [["xmas", /^(on|off)$/], ["xmas-date", /^\d{4}-\d{2}-\d{2}$/]].forEach(([k, ok]) => {
    if (!q.has(k)) return;
    const v = q.get(k); ss("season-" + k, ok.test(v) ? v : null); q.delete(k); tidy = true;
  });
  if (tidy) history.replaceState(history.state, "", location.pathname + (q.toString() ? "?" + q : "") + location.hash);
  const preview = ss("season-xmas"), testDate = ss("season-xmas-date");

  const now = testDate ? new Date(testDate + "T12:00:00") : new Date();
  const inSeason = now.getMonth() === 11 && now.getDate() <= 26;
  const MODES = ["auto", "on", "off"], QUALITIES = ["auto", "full", "balanced", "low", "off"];
  const mode = MODES.includes(ls("xmas-theme")) ? ls("xmas-theme") : "auto";
  const quality = QUALITIES.includes(ls("xk-quality")) ? ls("xk-quality") : "auto";
  const wanted = preview === "on" ? true : preview === "off" ? false : mode === "on" ? true : mode === "off" ? false : inSeason;
  const on = wanted && quality !== "off";

  let assets = {};
  try { assets = JSON.parse(document.getElementById("xmasAssets").textContent); } catch (e) {}
  const url = (f) => `/xmas/${f}${assets[f] ? "?v=" + assets[f] : ""}`;
  const S = (window.SEASON = { on, mode, quality, preview, inSeason, today: testDate, url, features: {} });

  if (on && assets["main.js"]) {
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

  // ---------- settings, in the logo's sheet ----------
  const LABEL = { auto: "Automatic", on: "On", off: "Off" };
  const QLABEL = { auto: "Auto", full: "Full", balanced: "Balanced", low: "Low", off: "Off" };
  const seg = (name, list, cur, labels) => `<div class="season-seg" role="radiogroup" aria-label="${name}">${list.map((v) =>
    `<button type="button" role="radio" data-v="${v}" aria-checked="${v === cur}">${labels[v]}</button>`).join("")}</div>`;
  function render() {
    const el = document.getElementById("seasonPrefs");
    if (!el) return;
    // shown in the season, and whenever this device has chosen something (so it can always be undone)
    if (!inSeason && mode === "auto" && quality === "auto" && !preview) { el.hidden = true; return; }
    el.hidden = false;
    const hint = preview ? `Preview in this tab: theme ${preview}.` :
      mode === "auto" ? (inSeason ? "On until December 26, then back to normal." : "Comes on by itself from December 1 to 26.") :
      mode === "on" ? "On all year on this device." : "The regular app on this device.";
    el.innerHTML = `
      <div class="flabel">Christmas theme</div>${seg("Christmas theme", MODES, mode, LABEL)}
      <p class="push-hint">${hint}</p>
      <div class="flabel">Animation</div>${seg("Animation", QUALITIES, quality, QLABEL)}
      <p class="push-hint">${quality === "auto" ? "Adjusts to this device. Choose Low to keep the scenery but hold it still." :
        quality === "off" ? "No Christmas scenery: the regular app." : quality === "low" ? "The scenery holds still. Tap it to wake it for a moment." : "Just for this device."}</p>`;
  }
  function pick(e) {
    const b = e.target.closest(".season-seg button"); if (!b) return;
    const grp = b.parentElement.getAttribute("aria-label"), v = b.dataset.v;
    if (grp === "Christmas theme") ls("xmas-theme", v === "auto" ? null : v); else ls("xk-quality", v === "auto" ? null : v);
    if (preview) ss("season-xmas", null); // choosing a setting ends the tab's preview
    b.parentElement.querySelectorAll("button").forEach((x) => x.setAttribute("aria-checked", x === b));
    // the theme is built once per page: reload to apply
    setTimeout(() => location.reload(), 150);
  }
  S.renderPrefs = render;
  const init = () => { render(); document.getElementById("seasonPrefs")?.addEventListener("click", pick); };
  document.readyState === "loading" ? addEventListener("DOMContentLoaded", init) : init();
})();

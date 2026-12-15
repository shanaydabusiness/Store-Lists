// Starts North Pole After Dark V4 on a running copy of the app. Used by preview.mjs and by the prototype page.
// Settings come from the hash or the query string, and are remembered for the tab:
//   view=orders|stores|next   candy=control|classic|glossy|snow|frost   explore=1   go=<place id, e.g. station or friend:f2>
//   logos=control|bow|wrap|hat|snow|mix|status   panels=control|holly|ornament|gold|frost|elf|mix
//   snow=dom|canvas (canvas: the one-canvas snowfall being evaluated)   quality=auto|full|balanced|low|off   (remembered on this device, like the real setting would be)
// A page that frames the app can drive it with postMessage({ xk: "event" | "candy" | "explore" | "go" | "close" | "fire" | "view", ... }).
(() => {
  const p = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.slice(1));
  const store = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) {} return v; };
  const pick = (k, ok, d) => { const v = h.get(k) || p.get(k) || store("xk4-" + k); const r = ok.includes(v) ? v : d; store("xk4-" + k, r); return r; };
  const view = pick("view", ["orders", "stores", "next"], "orders");
  let candy = pick("candy", ["control", "classic", "glossy", "snow", "frost"], "classic");
  let logos = pick("logos", ["control", "bow", "wrap", "hat", "snow", "mix", "status"], "status");
  let panels = pick("panels", ["control", "holly", "ornament", "gold", "frost", "elf", "mix"], "mix");
  const snowMode = pick("snow", ["dom", "canvas"], "dom");
  const Q = ["auto", "full", "balanced", "low", "off"];
  const keep = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return v; };
  const qAsk = h.get("quality") || p.get("quality") || keep("xk-quality");
  const quality = Q.includes(qAsk) ? qAsk : "auto"; keep("xk-quality", quality);
  const explore = h.get("explore") || p.get("explore"), goTo = h.get("go") || p.get("go");
  const phone = matchMedia("(max-width: 640px)").matches;
  const root = document.body;

  // each view gets its own scene, so a change of tab reloads on that tab
  const go = (v) => { store("xk4-view", v); const hh = new URLSearchParams(location.hash.slice(1)); hh.set("view", v); hh.delete("explore"); hh.delete("go"); location.hash = hh.toString(); location.reload(); };
  const ready = () => document.querySelector(view === "orders" ? "#stats .stat" : view === "stores" ? "#cards .card" : "#plans .pl");
  const openAt = (id) => { if (!XK.village) return; const at = () => { const b = document.querySelector(`.xv-places [data-go="${id}"]`); if (b) b.click(); else setTimeout(at, 150); }; if (!document.querySelector(".xv")) XK.village.open(root, { from: "button" }); if (id) setTimeout(at, 1500); };

  const start = () => {
    if (view !== "orders") document.querySelector('.seg button[data-view="' + view + '"]')?.click();
    // Off: the plain app. Nothing is built, observed or timed (the theme's files are still fetched: static tags in the mockup)
    if (quality === "off") return parent !== window && parent.postMessage({ xk: "ready", view, candy, phone, quality }, "*");
    let tries = 0;
    const wait = () => (ready() || ++tries > 50) ? setTimeout(boot, 250) : setTimeout(wait, 100);
    wait();
    document.addEventListener("click", (e) => {
      const b = e.target.closest(".seg button[data-view]");
      if (b && b.dataset.view !== view) { e.stopPropagation(); e.preventDefault(); go(b.dataset.view); }
    }, true);
    matchMedia("(max-width: 640px)").addEventListener("change", () => go(view));
  };
  function boot() {
    XK.apply(root, "npad4", { view, phone });
    // Auto may step the level later: tell a framing page
    if (parent !== window) root.addEventListener("xkquality", (e) => parent.postMessage({ xk: "level", level: e.detail }, "*"));
    XK.quality(root, quality);
    if (snowMode === "canvas" && XK.snowCanvas) XK.snowCanvas(root, { level: root.dataset.xq });
    if (XK.gifts && view === "orders") { XK.gifts(root, logos); XK.panels(root, panels); }
    if (document.fonts) document.fonts.ready.then(() => XK.candy(root, candy)); else XK.candy(root, candy);
    if (explore || goTo) setTimeout(() => openAt(goTo), 600);
    parent !== window && parent.postMessage({ xk: "ready", view, candy, phone, quality, level: root.dataset.xq }, "*");
  }

  addEventListener("message", (e) => {
    const m = e.data; if (!m || typeof m !== "object" || !m.xk || !window.XK) return;
    if (m.xk === "quality" && Q.includes(m.v)) { keep("xk-quality", m.v); location.reload(); }
    if (m.xk === "view") go(String(m.v));
    if (quality === "off") return; // Off: no theme to drive
    if (m.xk === "event" && XK.events.includes(m.name)) [root, document.querySelector(".xv")].forEach((r) => r && XK.event(r, m.name));
    if (m.xk === "fire") XK.fire(document.querySelector(".xv") || root, String(m.key), String(m.mode || "pulse"));
    if (m.xk === "candy") { candy = String(m.v); store("xk4-candy", candy); XK.candy(root, candy); }
    if (m.xk === "logos") { logos = String(m.v); store("xk4-logos", logos); XK.gifts(root, logos); }
    if (m.xk === "panels") { panels = String(m.v); store("xk4-panels", panels); XK.panels(root, panels); }
    if (m.xk === "gift") XK.giftEvent(root, String(m.name), m.arg);
    if (m.xk === "explore") openAt("");
    if (m.xk === "go") openAt(String(m.id || ""));
    if (m.xk === "close" && XK.village) XK.village.close();
  });
  document.readyState === "loading" ? addEventListener("DOMContentLoaded", start) : start();
})();

/* Quality levels and good manners for the Christmas scene.

   XK.quality(root, level)   level: auto | full | balanced | low   ("off" never loads the theme at all)
     full      everything
     balanced  about two thirds of the snow, no blurred smoke, the side margins hold still
     low       a light, slow snowfall; scene, margins, bank, garland and card sheens hold still until a tap wakes them
     auto      starts from the level learned on this device (xk-quality-auto), never above what the device reports.
               While visible it times 3 s of frames every 25 s: two slow windows in a row (p75 > 28 ms) step down,
               three smooth ones (p75 < 18 ms) step back up, at most one change per 30 s. It stops for good once
               stable for 5 windows (~2 min) or after 10 windows, and saves the result. root.dataset: xq (level),
               xqFrame (p75 history, ">level" marks a change), xqAuto (sampling | stable | max).

   Always on: hidden tab pauses everything (xq-paused); header scene pauses off screen (xq-scene-off);
   explorer open pauses the dashboard (html.xv-lock, CSS only); "reduce motion" is Low with no tap-wake.
   Calling it again only changes the level: listeners are added once per root. Level changes fire "xkquality" on root. */
(function () {
  const ORDER = ["full", "balanced", "low"], KEY = "xk-quality-auto";
  const T = { first: 3000, win: 3000, gap: 25000, bad: 28, good: 18, down: 2, up: 3, hold: 30000, stable: 5, max: 10 };
  const RM = matchMedia("(prefers-reduced-motion: reduce)");
  const ls = (v) => { try { return v === undefined ? localStorage.getItem(KEY) : localStorage.setItem(KEY, v); } catch (e) {} };
  const html = document.documentElement;
  function hint() {
    const n = navigator, c = n.connection || {};
    if (RM.matches || c.saveData) return "low";
    if ((n.deviceMemory && n.deviceMemory <= 2) || (n.hardwareConcurrency && n.hardwareConcurrency <= 2)) return "low";
    if ((n.deviceMemory && n.deviceMemory <= 4) || (n.hardwareConcurrency && n.hardwareConcurrency <= 4)) return "balanced";
    return "full";
  }
  function set(root, lv) {
    if (RM.matches) lv = "low";
    if (root.dataset.xq === lv) return;
    ORDER.forEach((l) => root.classList.toggle("xq-" + l, l === lv));
    root.dataset.xq = lv;
    // low: the flakes that are left fall slower (getAnimations flushes style, so hidden flakes have none)
    root.querySelectorAll(":scope > .xk-snow .xk-fall").forEach((f) => f.getAnimations().forEach((a) => (a.playbackRate = lv === "low" ? 0.6 : 1)));
    root.dispatchEvent(new CustomEvent("xkquality", { detail: lv }));
  }
  const quiet = () => document.hidden || html.classList.contains("xv-lock");
  // one window of frame times: p75 in ms, or null if the tab hid or the explorer opened meanwhile
  function frames(cb) {
    const t = []; let last = 0, start = 0;
    const tick = (now) => {
      if (quiet()) return cb(null);
      if (!start) start = now; if (last) t.push(now - last); last = now;
      if (now - start < T.win) return requestAnimationFrame(tick);
      t.sort((a, b) => a - b);
      cb(t.length < 5 ? null : t[Math.floor(t.length * 0.75)]); // even a very slow device gives 5 frames in 3 s
    };
    requestAnimationFrame(tick);
  }
  function auto(root) {
    const hi = ORDER.indexOf(hint()), hist = [];
    let n = 0, calm = 0, bad = 0, good = 0, last = 0, timer = 0, live = true;
    set(root, ORDER[Math.max(hi, ORDER.indexOf(ls()))]); // learned level, never above the hint
    root.dataset.xqAuto = "sampling"; root.dataset.xqFrame = "";
    const stop = (why) => { live = false; clearTimeout(timer); if (why) { root.dataset.xqAuto = why; ls(root.dataset.xq); } };
    const next = (ms) => { timer = setTimeout(measure, ms); };
    function measure() {
      if (!live) return;
      if (quiet() || (document.getAnimations && !document.getAnimations().some((a) => a.playState === "running"))) return next(T.gap);
      frames((p) => {
        if (!live) return;
        if (p == null) return next(T.gap);
        n++;
        if (p > T.bad) { bad++; good = 0; } else if (p < T.good) { good++; bad = 0; } else bad = good = 0;
        const i = ORDER.indexOf(root.dataset.xq), may = Date.now() - last >= T.hold;
        const to = may && bad >= T.down && i < 2 ? ORDER[i + 1] : may && good >= T.up && i > hi ? ORDER[i - 1] : "";
        if (to) { set(root, to); ls(to); last = Date.now(); bad = good = calm = 0; } else calm++;
        hist.push(p.toFixed(1) + (to ? ">" + to : "")); root.dataset.xqFrame = hist.join(" ");
        if (calm >= T.stable) return stop("stable");
        if (n >= T.max) return stop("max");
        next(T.gap);
      });
    }
    next(T.first);
    return stop;
  }
  XK.quality = function (root, level) {
    if (root.__xqStop) root.__xqStop(), (root.__xqStop = null);
    root.dataset.xqAsked = level;
    if (level === "auto" && !RM.matches) root.__xqStop = auto(root);
    else { set(root, level === "auto" ? hint() : level); delete root.dataset.xqAuto; }
    if (root.__xq) return; // everything below is added once per root
    root.__xq = true;
    const vis = () => root.classList.toggle("xq-paused", document.hidden);
    document.addEventListener("visibilitychange", vis); vis();
    RM.addEventListener && RM.addEventListener("change", () => XK.quality(root, root.dataset.xqAsked));
    // the header scene is off screen: every view has its own scene, and the hidden ones never intersect
    if ("IntersectionObserver" in window) {
      const on = new Set();
      const io = new IntersectionObserver((es) => { es.forEach((e) => (e.isIntersecting ? on.add(e.target) : on.delete(e.target))); root.classList.toggle("xq-scene-off", !on.size); }, { rootMargin: "80px" });
      XK.qualityWatch = (r) => r.querySelectorAll(".n-scene").forEach((sc) => { if (!sc.__xqw) { sc.__xqw = true; io.observe(sc); } });
      XK.qualityForget = (sc) => { io.unobserve(sc); on.delete(sc); root.classList.toggle("xq-scene-off", !on.size); };
      XK.qualityWatch(root);
    }
    // low: a tap on the scene or a card wakes it for a few seconds (never with reduce motion)
    root.addEventListener("pointerdown", (e) => {
      if (root.dataset.xq !== "low" || RM.matches || !e.target.closest(".n-scene, .n-front, .n-lanes, .bar, .stat, [data-hot], .xk-capbtn")) return;
      root.classList.add("xq-wake"); clearTimeout(root.__xqWake); root.__xqWake = setTimeout(() => root.classList.remove("xq-wake"), 8000);
    }, true);
  };
  XK.quality.T = T; // timings, for tests
})();

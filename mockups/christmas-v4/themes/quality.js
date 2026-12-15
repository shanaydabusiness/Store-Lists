/* Quality levels and good manners for the Christmas scene (mockup only).

   XK.quality(root, level)   level: auto | full | balanced | low   ("off" never loads the theme at all)
     full      everything
     balanced  about two thirds of the snow, no soft-focus flakes, no blurred smoke
     low       a light, slow snowfall; the village holds still until you tap it, then wakes for a few seconds
     auto      starts from what the device reports (cores, memory, data saver, motion setting), then watches the
               frame rate for four seconds after the scene starts and steps down once if it is struggling.
               It measures once per visit and then stops, so it costs nothing afterwards.

   Always on, at every level:
     - nothing animates in a hidden tab (the class xq-paused stops every animation, and the timers check document.hidden)
     - the header scene pauses while it is scrolled out of view
     - a page with "reduce motion" set gets the still version (already in the theme's CSS) */
(function () {
  const ORDER = ["full", "balanced", "low"];
  function hint() {
    const n = navigator, c = n.connection || {};
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || c.saveData) return "low";
    if ((n.deviceMemory && n.deviceMemory <= 2) || (n.hardwareConcurrency && n.hardwareConcurrency <= 2)) return "low";
    if ((n.deviceMemory && n.deviceMemory <= 4) || (n.hardwareConcurrency && n.hardwareConcurrency <= 4)) return "balanced";
    return "full";
  }
  function set(root, lv) {
    ORDER.forEach((l) => root.classList.toggle("xq-" + l, l === lv));
    root.dataset.xq = lv;
  }
  // one short sample of frame times; if most frames take longer than ~28ms (under ~35 fps), step down a level
  function sample(root) {
    if (document.hidden) return;
    const t = []; let last = 0, start = 0;
    const tick = (now) => {
      if (!start) start = now; if (last) t.push(now - last); last = now;
      if (now - start < 4000 && !document.hidden) return requestAnimationFrame(tick);
      if (t.length < 20) return;
      t.sort((a, b) => a - b);
      const p75 = t[Math.floor(t.length * 0.75)], i = ORDER.indexOf(root.dataset.xq);
      root.dataset.xqFrame = p75.toFixed(1);
      if (p75 > 28 && i < ORDER.length - 1) set(root, ORDER[i + 1]);
    };
    setTimeout(() => requestAnimationFrame(tick), 1500); // let the first layout and paint settle
  }
  XK.quality = function (root, level) {
    set(root, level === "auto" ? hint() : level);
    root.dataset.xqAsked = level;
    if (level === "auto") sample(root);
    // hidden tab: stop everything
    const vis = () => root.classList.toggle("xq-paused", document.hidden);
    document.addEventListener("visibilitychange", vis); vis();
    // the header scene: pause while it is off screen
    const sc = root.querySelector(".n-scene");
    if (sc && "IntersectionObserver" in window) {
      new IntersectionObserver((es) => es.forEach((e) => root.classList.toggle("xq-scene-off", !e.isIntersecting)), { rootMargin: "80px" }).observe(sc);
    }
    // low: a tap in the scene wakes it for a few seconds
    root.addEventListener("pointerdown", (e) => {
      if (root.dataset.xq !== "low" || !e.target.closest(".n-scene, .n-front, .n-lanes, [data-hot], .xk-capbtn")) return;
      root.classList.add("xq-wake"); clearTimeout(root.__xqWake); root.__xqWake = setTimeout(() => root.classList.remove("xq-wake"), 8000);
    }, true);
  };
})();

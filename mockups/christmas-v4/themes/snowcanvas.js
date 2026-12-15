/* Snow on one canvas: an optimisation prototype (mockup only).

   XK.snowCanvas(root, { level })   level: full | balanced | low
   Replaces the ~160 animated DOM snowflakes (two CSS animations each) with one fixed, viewport-sized canvas and one
   animation loop. The look is the same three layers: fine far flakes, nearer flakes, and a few big soft out-of-focus ones.
     - flakes are drawn from three small pre-rendered sprites, so a frame is only drawImage calls (no blur filters)
     - the canvas is the size of the window, not the page, and its resolution is capped (1.5x, 1x on low)
     - it draws at 60 fps on full, 30 on balanced and low, and stops completely when the tab is hidden,
       when the window is minimised, or when motion is reduced (then a still frame stays)
     - wind changes now and then, so the fall isn't a loop */
(function () {
  XK.snowCanvas = function (root, { level = "full" } = {}) {
    if (root.__xsc) root.__xsc.stop();
    const old = root.querySelector(".xk-snow"); if (old) old.style.display = "none";
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const phone = innerWidth < 640;
    const N = { full: phone ? [46, 24, 4] : [110, 55, 9], balanced: phone ? [34, 16, 2] : [80, 38, 5], low: phone ? [16, 8, 0] : [40, 18, 0] }[level];
    const fps = level === "full" ? 60 : 30, cap = level === "low" ? 1 : 1.5;
    const cv = document.createElement("canvas"); cv.className = "xk-snowcv"; cv.setAttribute("aria-hidden", "true");
    root.appendChild(cv);
    const g = cv.getContext("2d");
    let W = 0, H = 0, dpr = 1;
    const size = () => { dpr = Math.min(cap, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0); };
    size(); addEventListener("resize", size);
    // sprites: a crisp dot, a soft dot, and a big blurred bokeh, drawn once
    const sprite = (r, soft) => { const c = document.createElement("canvas"), s = Math.ceil(r * 2 + 2); c.width = c.height = s * 2; const x = c.getContext("2d"), gr = x.createRadialGradient(s, s, 0, s, s, s); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(soft, "rgba(240,246,255,.9)"); gr.addColorStop(1, "rgba(230,240,255,0)"); x.fillStyle = gr; x.fillRect(0, 0, s * 2, s * 2); return c; };
    const S = [sprite(3, 0.45), sprite(5, 0.55), sprite(14, 0.2)];
    let seed = 7; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const L = [{ n: N[0], sz: [1.4, 2.4], v: [20, 34], o: [0.3, 0.6], sw: [4, 12], sp: 0 }, { n: N[1], sz: [2.6, 4.2], v: [38, 60], o: [0.55, 0.85], sw: [10, 24], sp: 1 }, { n: N[2], sz: [9, 15], v: [80, 120], o: [0.2, 0.4], sw: [18, 34], sp: 2 }];
    const flakes = [];
    L.forEach((l) => { for (let i = 0; i < l.n; i++) flakes.push({ x: r() * W, y: r() * H, s: l.sz[0] + r() * (l.sz[1] - l.sz[0]), v: l.v[0] + r() * (l.v[1] - l.v[0]), o: l.o[0] + r() * (l.o[1] - l.o[0]), a: l.sw[0] + r() * (l.sw[1] - l.sw[0]), f: 0.6 + r() * 1.2, p: r() * 6.28, sp: S[l.sp] }); });
    let wind = 0, windTo = 0, nextGust = 8 + r() * 20, last = 0, raf = 0, acc = 0, t = 0;
    const draw = () => {
      g.clearRect(0, 0, W, H);
      for (const k of flakes) {
        const x = k.x + Math.sin(t * k.f + k.p) * k.a * 0.5;
        g.globalAlpha = k.o; g.drawImage(k.sp, x - k.s, k.y - k.s, k.s * 2, k.s * 2);
      }
      g.globalAlpha = 1;
    };
    const step = (now) => {
      raf = requestAnimationFrame(step);
      const dt = Math.min(0.1, (now - (last || now)) / 1000); last = now; acc += dt;
      if (acc < 1 / fps - 0.002) return; // draw at the level's frame rate
      const d = acc; acc = 0; t += d;
      if ((nextGust -= d) < 0) { windTo = (r() - 0.4) * 40; nextGust = 10 + r() * 30; setTimeout(() => (windTo = 0), 3000 + r() * 4000); }
      wind += (windTo - wind) * Math.min(1, d * 0.8);
      for (const k of flakes) { k.y += k.v * d; k.x += wind * d * (k.v / 50); if (k.y > H + 20) { k.y = -20; k.x = r() * W; } if (k.x > W + 20) k.x = -20; else if (k.x < -20) k.x = W + 20; }
      draw();
    };
    const run = () => { if (!raf && !document.hidden && !reduce) { last = 0; raf = requestAnimationFrame(step); } };
    const halt = () => { cancelAnimationFrame(raf); raf = 0; };
    const vis = () => (document.hidden ? halt() : run());
    document.addEventListener("visibilitychange", vis);
    draw(); run();
    root.__xsc = { stop() { halt(); document.removeEventListener("visibilitychange", vis); removeEventListener("resize", size); cv.remove(); if (old) old.style.display = ""; } };
    return root.__xsc;
  };
})();

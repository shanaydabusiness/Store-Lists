/* Rendering optimisation for the Christmas theme.

   The scenery is drawn as large SVG pictures. A CSS animation on a shape *inside* an SVG makes the browser restyle and
   repaint on the main thread every frame; with ~400 of them a phone stayed 60-80% busy while idle. Animations of
   transform/opacity on ordinary page boxes run on the compositor instead (the snow already works that way).

   XK.lift(root) turns every moving shape into its own small page box ("sprite"):
     - the shape is copied with its parent groups (so colours, clip paths and coordinates are identical) into a small
       SVG of its own, frozen in its resting pose;
     - its motion is sampled (seeking the original animation and reading where the shape really is) and replayed as a
       transform/opacity keyframe animation on the sprite box, with the same duration, delay, direction and phase;
     - the original stays in the picture, hidden and paused, so taps and rare events still work: when a tap or event
       changes how a shape animates, the original takes over for as long as the change lasts, then the sprite resumes;
     - shapes that move inside a moving shape (an elf's legs inside the walking elf) become sprites inside the sprite.
   The pictures are then completely still, so they are painted once and kept.

   Work is done in batches (measure everything, then build everything, then measure, then write), because mixing DOM
   reads and writes per shape made the browser restyle the whole page hundreds of times. Identical motions share one
   keyframes rule, so the app's periodic redraws don't grow the style sheet.

   Plain spins (the train's wheels turn forty times a trip) are worked out from a few measured poses instead of being
   sampled every 40 degrees. The explorer's world is converted only where it is seen: the parts near the screen when it
   opens, more as the view pans, a batch at a time; parts still waiting stay paused (they are off-screen). */
(function () {
  const SKIP = "defs, clipPath, mask, pattern, symbol, marker, linearGradient, radialGradient, filter";
  const GEOM = /^(transform|translate|rotate|scale|offset(Path|Distance|Rotate|Anchor|Position))$/;
  const NS = "http://www.w3.org/2000/svg";
  const BASE = `.xo-src,.xo-src *{animation-play-state:paused!important}.xo-src{visibility:hidden!important}
.xo-pose{animation:none!important}
.xo-layer{position:absolute;left:0;top:0;width:0;height:0;pointer-events:none;overflow:visible}
.xo-space{position:absolute;left:0;top:0;transform-origin:0 0;pointer-events:none}
.xo-spr{position:absolute;pointer-events:none;will-change:transform}
.xo-spr>svg{position:absolute;left:0;top:0;overflow:visible;display:block}
.xo-probe{position:absolute;left:0;top:0;visibility:hidden}
.xo-occ{position:absolute;pointer-events:none}.xo-occ>svg{position:absolute;left:0;top:0;overflow:hidden;display:block}
.xo-off,.xo-gone{display:none!important}
.xo-idle .xo-spr,.xo-spr.xo-zz,.xo-zz .xo-spr{animation-play-state:paused!important}`;
  let uid = 0;
  const named = new Map(); // keyframes body -> name
  let pending = [];
  function rule(body) {
    let n = named.get(body);
    if (!n) { n = "xo" + (++uid).toString(36); named.set(body, n); pending.push(`@keyframes ${n}{${body}}`); }
    return n;
  }
  function flushRules() {
    if (!document.getElementById("xo-base")) { const b = document.createElement("style"); b.id = "xo-base"; b.textContent = BASE; document.head.appendChild(b); }
    if (!pending.length) return;
    // one shared sheet: new keyframes are appended to it, so opening the explorer again doesn't add another <style>
    let s = document.getElementById("xo-rules");
    if (!s) { s = document.createElement("style"); s.id = "xo-rules"; document.head.appendChild(s); }
    const sh = s.sheet;
    pending.forEach((r) => { try { sh.insertRule(r, sh.cssRules.length); } catch (e) { const x = document.createElement("style"); x.textContent = r; document.head.appendChild(x); } });
    pending = [];
  }
  const f = (n) => +n.toFixed(4);
  const mat = (m) => `matrix(${f(m.a)},${f(m.b)},${f(m.c)},${f(m.d)},${f(m.e)},${f(m.f)})`;
  const own = (el) => el.getAnimations().filter((a) => a.effect && a.effect.target === el && a.playState !== "finished");
  const geomOf = (a) => a.effect.getKeyframes().some((k) => Object.keys(k).some((p) => GEOM.test(p)));
  const opaOf = (a) => a.effect.getKeyframes().some((k) => "opacity" in k);
  const ctmIn = (svg, el) => { const r = svg.getScreenCTM(), e = el.getScreenCTM(); return r && e ? r.inverse().multiply(e) : null; };
  let hid = 0, hidAt = document.hidden ? performance.now() : 0;
  document.addEventListener("visibilitychange", () => { if (document.hidden) hidAt = performance.now(); else if (hidAt) { hid += performance.now() - hidAt; hidAt = 0; } });
  const clock = () => (hidAt || performance.now()) - hid;
  const timing = (a) => { const g = a.effect.getTiming(); return { dur: +g.duration || 0, delay: g.delay || 0, iter: g.iterations, dir: g.direction || "normal", fill: g.fill || "none", now: +a.currentTime || 0, at: clock() }; };
  function offsets(a) {
    const s = new Set([0, 1]); a.effect.getKeyframes().forEach((k) => s.add(+(k.computedOffset ?? k.offset ?? 0).toFixed(4)));
    for (let i = 1; i < 32; i++) s.add(+(i / 32).toFixed(4));
    return [...s].sort((x, y) => x - y);
  }
  // A time before 0 is always "not started yet" (even with a negative delay), so move it on by whole cycles
  // (two at a time, which keeps alternating animations facing the same way): same pose, valid time.
  const fwd = (a, t) => { const g = a.effect.getTiming(), d = +g.duration || 0; if (t >= 0 || !d || g.iterations !== Infinity) return Math.max(0, t); return t + Math.ceil(-t / (2 * d)) * 2 * d; };
  const seek = (a, o) => { const g = a.effect.getTiming(); a.currentTime = fwd(a, (g.delay || 0) + o * (+g.duration || 0)); };
  const rotOf = (k) => { const m = /rotate\((-?[\d.]+)(deg)?\)/.exec(k.transform || ""); return m && (m[2] || +m[1] === 0) ? +m[1] : null; };
  // an easing as a function of progress (linear, the named ones and cubic-bezier; anything else: null)
  const EASE = { linear: [0, 0, 1, 1], ease: [0.25, 0.1, 0.25, 1], "ease-in": [0.42, 0, 1, 1], "ease-out": [0, 0, 0.58, 1], "ease-in-out": [0.42, 0, 0.58, 1] };
  function easeFn(e) {
    const m = /^cubic-bezier\(([^)]+)\)$/.exec(e || "linear"), p = m ? m[1].split(",").map(Number) : EASE[e || "linear"];
    if (!p || p.length !== 4 || p.some(isNaN)) return null;
    if (p[0] === p[1] && p[2] === p[3]) return (t) => t;
    const [x1, y1, x2, y2] = p, B = (a, b, t) => 3 * a * t * (1 - t) * (1 - t) + 3 * b * t * t * (1 - t) + t * t * t;
    return (x) => { let lo = 0, hi = 1, t = x; for (let i = 0; i < 40; i++) { const v = B(x1, x2, t); if (Math.abs(v - x) < 1e-7) break; if (v < x) lo = t; else hi = t; t = (lo + hi) / 2; } return B(y1, y2, t); };
  }
  function turns(ks, x0, x1) { // coarse check against the keyframes' own rotate() angles ([offset, degrees][])
    for (let i = 1; i < ks.length; i++) { const [o0, r0] = ks[i - 1], [o1, r1] = ks[i]; if (o1 <= o0) continue;
      const lo = Math.max(o0, x0), hi = Math.min(o1, x1); if (hi > lo && Math.abs(r1 - r0) * (hi - lo) / (o1 - o0) >= 90) return true; }
    return false;
  }
  const frames = (list) => list.map(([o, v]) => `${f(o * 100)}%{${v}}`).join("");
  function animCSS(name, t) {
    const iter = t.iter === Infinity ? "infinite" : t.iter;
    // start where the original is now, so nothing jumps; a part that runs with a moving box of the page (a wheel with its
    // train) takes that box's own time, which pauses with it
    let now = t.now + (clock() - t.at);
    if (t.ref) {
      if (t.ref.playState === "idle" || t.ref.currentTime == null) { const a = t.refEl.isConnected && t.refEl.getAnimations().find((x) => x.animationName === t.ref.animationName); if (a) t.ref = a; }
      if (t.ref.currentTime != null) now = +t.ref.currentTime;
    }
    return `${name} ${f(t.dur)}ms linear ${f(t.delay - now)}ms ${iter} ${t.dir} ${t.fill === "auto" ? "none" : t.fill}`;
  }
  // Start sprite animations two frames after the sprites are first painted: an animation that starts in the same frame
  // as its box is created can't be handed to the compositor (the box has no layer yet) and would run on the main thread.
  const queue = []; let kicked = false;
  function kick() {
    if (kicked) return; kicked = true;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      kicked = false;
      queue.splice(0).forEach(([b, ps]) => { b.style.animation = typeof ps === "string" ? ps : ps.map(([n, t]) => animCSS(n, t)).join(","); });
    }));
  }
  function startLater(box, parts) { box.__xp = parts; queue.push([box, parts]); kick(); }
  // start again in step (a box that was off-screen or paused by itself has fallen behind the rest)
  const restart = (b) => { if (!b.__xp) return; b.style.animation = "none"; queue.push([b, b.__xp]); kick(); };
  const depthIn = (svg, el) => { let d = -1; for (let c = el; c && c !== svg; c = c.parentNode) d++; return d; };
  const nth = (n, d) => { for (let i = 0; i < d; i++) n = n.firstElementChild; return n; };
  function chainClone(svg, el) {
    let node = el.cloneNode(true);
    for (let cur = el.parentNode; cur && cur !== svg; cur = cur.parentNode) { const c = cur.cloneNode(false); c.removeAttribute("id"); c.appendChild(node); node = c; }
    return node;
  }
  // how a shape and its insides are animating; when a tap or event changes it, the original takes over
  // (its parent groups count too: a tap can start an animation on a group around it, like the tree's chase pattern)
  const sig = (el) => { const up = []; for (let a = el.parentNode; a && a.nodeType === 1 && a.tagName !== "svg"; a = a.parentNode) up.push(a);
    return [...up, el, ...el.querySelectorAll("*")].map((n) => getComputedStyle(n).animationName).join("|"); };
  const viewBoxOf = (svg) => { const v = svg.viewBox && svg.viewBox.baseVal; return v && v.width ? v : { x: 0, y: 0, width: svg.width.baseVal.value, height: svg.height.baseVal.value }; };

  // A. read: the topmost moving shapes of an SVG, with their motion sampled
  const LEAF = "path, circle, ellipse, rect, polygon, polyline, line, text, use, image";
  const gradOk = new WeakMap();
  function paintOk(v, alpha) {
    if (!v || v === "none") return true;
    if (+alpha < 0.995) return false;
    const m = /url\(["']?#([^"')]+)/.exec(v); if (!m) return true;
    const g = document.getElementById(m[1]); if (!g) return false;
    if (!gradOk.has(g)) gradOk.set(g, [...g.querySelectorAll("stop")].every((st) => +getComputedStyle(st).stopOpacity >= 0.995));
    return gradOk.get(g);
  }
  function opaque(n, svg) {
    const cs = getComputedStyle(n);
    if (cs.filter !== "none" || cs.mixBlendMode !== "normal" || !paintOk(cs.fill, cs.fillOpacity) || !paintOk(cs.stroke, cs.strokeOpacity)) return false;
    for (let a = n; a && a !== svg; a = a.parentNode) { const c = a === n ? cs : getComputedStyle(a); if (+c.opacity < 0.995 || (a !== n && c.filter !== "none") || c.mask !== "none") return false; }
    return true;
  }
  // Static shapes of an SVG in paint order, with their bounds in the SVG's units (reads only)
  function leaves(svg, moving) {
    const all = svg.querySelectorAll("*"), order = new Map(); all.forEach((n, i) => order.set(n, i));
    const ri = svg.getScreenCTM(); if (!ri) return { order, list: [] }; const rinv = ri.inverse();
    const list = [];
    all.forEach((n, i) => {
      if (!n.matches(LEAF) || n.closest(SKIP) || n.closest(".xo-src")) return;
      for (let a = n; a && a !== svg; a = a.parentNode) if (moving.has(a)) return;
      if (!opaque(n, svg)) return; // see-through shapes can't be drawn twice without getting brighter
      let bb; try { bb = n.getBBox(); } catch (e) { return; }
      if (!bb.width && !bb.height) return;
      const c = n.getScreenCTM(); if (!c) return; const m = rinv.multiply(c);
      const xs = [], ys = []; for (const [x, y] of [[bb.x, bb.y], [bb.x + bb.width, bb.y], [bb.x, bb.y + bb.height], [bb.x + bb.width, bb.y + bb.height]]) { xs.push(m.a * x + m.c * y + m.e); ys.push(m.b * x + m.d * y + m.f); }
      list.push({ n, i, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) });
    });
    return { order, list };
  }
  // A rotation that only turns (every keyframe a rotate(), linear easing, no fade) about a fixed point: once a few poses
  // are measured, every other pose follows from them, M(θ) = M(θ0) · T(o) R(θ - θ0) T(-o). The pivot o comes from two
  // measured poses; the result has to reproduce every measured pose, or the track is sampled as before.
  function spin(tr) {
    const fr = tr.out.fr, kf = tr.a.effect.getKeyframes().filter((k) => "transform" in k);
    if (tr.out.fade || kf.length < 2 || fr.length < 3) return false;
    if ((tr.a.effect.getTiming().easing || "linear") !== "linear") return false;
    // each segment: [from offset, from angle, to offset, to angle, its easing]
    const ks = kf.map((k) => [k.computedOffset, rotOf(k), easeFn(k.easing)]);
    if (ks.some((k) => k[1] === null || !k[2])) return false;
    const ang = (x) => { for (let i = 1; i < ks.length; i++) { const [o0, r0, e] = ks[i - 1], [o1, r1] = ks[i]; if (x <= o1 + 1e-9) return o1 > o0 ? r0 + (r1 - r0) * e(Math.max(0, (x - o0) / (o1 - o0))) : r1; } return ks[ks.length - 1][1]; };
    const [x0, M0] = fr[0], t0 = ang(x0), inv = M0.inverse();
    let o = null;
    for (const [x, M] of fr) {
      const d = ((ang(x) - t0) * Math.PI) / 180, c = Math.cos(d), sn = Math.sin(d), det = 2 - 2 * c;
      if (det < 0.1) continue;
      const N = inv.multiply(M);
      o = { x: ((1 - c) * N.e - sn * N.f) / det, y: (sn * N.e + (1 - c) * N.f) / det };
      break;
    }
    if (!o) return false;
    const D0 = DOMMatrix.fromMatrix({ a: M0.a, b: M0.b, c: M0.c, d: M0.d, e: M0.e, f: M0.f });
    const at = (x) => D0.multiply(new DOMMatrix().translate(o.x, o.y).rotate(ang(x) - t0).translate(-o.x, -o.y));
    for (const [x, M] of fr) { const P = at(x); if (Math.abs(P.a - M.a) > 0.01 || Math.abs(P.b - M.b) > 0.01 || Math.abs(P.e - M.e) > 0.05 || Math.abs(P.f - M.f) > 0.05) return false; }
    // frames at every keyframe and every 40° between them
    const xs = new Set(fr.map((p) => p[0]));
    // (eased segments: the steps are spaced by angle, so they stay < 40° where the turn is fastest)
    for (let i = 1; i < ks.length; i++) { const [o0, r0] = ks[i - 1], [o1, r1] = ks[i], n = Math.ceil(Math.abs(r1 - r0) / 40) * 3; if (n < 2 || o1 <= o0) continue;
      let last = r0; for (let j = 1; j < n; j++) { const x = o0 + ((o1 - o0) * j) / n, a = ang(x); if (Math.abs(a - last) >= 30) { xs.add(x); last = a; } }
      xs.add(o1); }
    tr.out.fr = [...xs].sort((p, q) => p - q).map((x) => [x, at(x)]);
    return true;
  }

  // A. read: the topmost moving shapes of each SVG, with their motion sampled.
  // All shapes are sampled together, one moment at a time (seek every shape, then measure every shape): seeking one
  // shape and measuring it straight away made the browser lay out the whole picture again for every single sample.
  // pick (optional): only these top-level moving shapes, for converting a big picture a batch at a time. The shapes drawn
  // over the moving ones are then worked out once per picture, against every shape that will move.
  const lvCache = new WeakMap();
  // anims (optional): the animations to look at, when the caller already has them (document.getAnimations() works out
  // every style in the page first, which in the explorer costs far more than the rest of a batch)
  // The point a shape turns (or scales) about: the fixed point of its most-turned pose, kept only if every pose leaves it
  // in place (a pure turn about one point, like a wheel or a waving arm). Anything else gets its middle (null here).
  function pivot(ks) {
    let best = null, size = 0;
    for (const k of ks) { const K = k[1], s = Math.abs(1 - K.a) + Math.abs(K.b) + Math.abs(K.c) + Math.abs(1 - K.d); if (s > size) { size = s; best = K; } }
    if (!best || size < 0.02) return null; // it only moves: any point will do
    const a = 1 - best.a, b = -best.c, c = -best.b, d = 1 - best.d, det = a * d - b * c;
    if (Math.abs(det) < 1e-6) return null;
    const p = { x: (best.e * d - b * best.f) / det, y: (a * best.f - c * best.e) / det };
    for (const [, K] of ks) if (Math.hypot(K.a * p.x + K.c * p.y + K.e - p.x, K.b * p.x + K.d * p.y + K.f - p.y) > 0.5) return null;
    return p;
  }
  function planAll(svgs, pick, anims) {
    const byEl = new Map(); // one lookup for the whole page (each element.getAnimations() call scans every animation)
    const boxes = new Map();
    for (const a of anims || document.getAnimations()) { const t = a.effect && a.effect.target; if (a.playState === "finished" || !t) continue; if (t instanceof SVGElement) (byEl.get(t) || byEl.set(t, []).get(t)).push(a); else if (a.animationName) (boxes.get(t) || boxes.set(t, []).get(t)).push(a); }
    // a part timed exactly like a moving box around its picture (same length and delay: a wheel and its train) runs on that box's time
    const follow = (svg, t) => { if (t.iter !== Infinity) return; for (let e = svg.parentElement; e && e !== document.body; e = e.parentElement) { const a = (boxes.get(e) || []).find((x) => { const g = x.effect.getTiming(); return Math.abs(+g.duration - t.dur) < 1 && Math.abs((g.delay || 0) - t.delay) < 1 && g.iterations === Infinity; }); if (a) { t.ref = a; t.refEl = e; return; } } };
    const svgSet = new Set(svgs);
    const bySvg = new Map(svgs.map((x) => [x, new Set()]));
    for (const t of byEl.keys()) { if (t.tagName === "svg" || t.closest(SKIP) || t.closest(".xo-src")) continue; let o = t.ownerSVGElement; while (o && !svgSet.has(o)) o = o.ownerSVGElement; if (o) bySvg.get(o).add(t); }
    const plans = svgs.map((svg) => {
      const set = bySvg.get(svg);
      const items = [], tops = [];
      for (const el of set) {
        let nested = false; for (let p = el.parentNode; p && p !== svg; p = p.parentNode) if (set.has(p)) { nested = true; break; }
        if (nested) continue;
        tops.push(el);
        if (pick && !pick(el)) continue;
        const anims = byEl.get(el) || []; if (!anims.length) continue;
        const geo = anims.filter(geomOf), opa = anims.filter((a) => !geomOf(a) && opaOf(a));
        if (geo.length > 1 || opa.length > 1 || anims.length > geo.length + opa.length) continue; // can't replay exactly: leave it
        if (geo.length && opaOf(geo[0]) && opa.length) continue;
        if ([...geo, ...opa].some((a) => !(+a.effect.getTiming().duration))) continue;
        items.push({ el, svg, anims, geo: geo[0], opa: opa[0] });
      }
      return { svg, items, tops };
    });
    const all = plans.flatMap((p) => p.items);
    all.forEach((it) => { it.sig = sig(it.el); it.keep = it.anims.map((a) => [a, a.currentTime]); });
    const tracks = [];
    for (const it of all) {
      const rots = (a) => a.effect.getKeyframes().map((k) => [k.computedOffset, rotOf(k)]).filter(([, r]) => r !== null);
      if (it.geo) { it.g = { t: timing(it.geo), name: it.geo.animationName, fade: opaOf(it.geo), fr: [] }; tracks.push({ it, a: it.geo, k: "g", out: it.g, rot: rots(it.geo) }); }
      if (it.opa) { it.o = { t: timing(it.opa), name: it.opa.animationName, fr: [] }; tracks.push({ it, a: it.opa, k: "o", out: it.o }); }
      if (it.g) follow(it.svg, it.g.t); if (it.o) follow(it.svg, it.o.t);
    }
    const sample = (reqs) => { // reqs: [track, offset][]; seek all, then read all
      for (let r = 0; reqs.length; r++) {
        const batch = []; const left = [];
        const seen = new Set(); for (const q of reqs) (seen.has(q[0]) ? left : (seen.add(q[0]), batch)).push(q);
        batch.forEach(([tr, x]) => { const t = tr.out.t, v = t.delay + x * t.dur; tr.a.currentTime = v >= 0 || t.iter !== Infinity ? Math.max(0, v) : v + Math.ceil(-v / (2 * t.dur)) * 2 * t.dur; });
        batch.forEach(([tr, x]) => { const el = tr.it.el;
          if (tr.k === "g") { const m = ctmIn(tr.it.svg, el); if (!m) tr.it.bad = true; tr.out.fr.push(tr.out.fade ? [x, m, +getComputedStyle(el).opacity] : [x, m]); }
          else tr.out.fr.push([x, +getComputedStyle(el).opacity]); });
        reqs = left;
      }
    };
    try {
      sample(tracks.flatMap((tr) => offsets(tr.a).map((x) => [tr, x])));
      tracks.forEach((tr) => tr.out.fr.sort((p, q) => p[0] - q[0]));
      // plain spins (train wheels turn 40 times a trip): their in-between poses are worked out, not sampled
      tracks.forEach((tr) => { if (tr.k === "g" && !tr.it.bad) tr.spun = spin(tr); });
      // other fast turns: add frames until each step turns < 45°, or CSS would take the short way round
      for (let pass = 0; pass < 9; pass++) {
        const reqs = [];
        for (const tr of tracks) { if (tr.k !== "g" || tr.it.bad || tr.spun) continue; const fr = tr.out.fr;
          for (let i = 1; i < fr.length; i++) { const [x0, m0] = fr[i - 1], [x1, m1] = fr[i];
            let da = Math.abs(Math.atan2(m1.b, m1.a) - Math.atan2(m0.b, m0.a)); if (da > Math.PI) da = 2 * Math.PI - da;
            if ((da > Math.PI / 4 || turns(tr.rot, x0, x1)) && x1 - x0 > 1e-4) reqs.push([tr, (x0 + x1) / 2]); } }
        if (!reqs.length) break;
        sample(reqs); tracks.forEach((tr) => tr.out.fr.sort((p, q) => p[0] - q[0]));
      }
    } finally { all.forEach((it) => it.keep.forEach(([a, t]) => { a.currentTime = t; })); }
    return plans.map(({ svg, items, tops }) => {
      const out = items.filter((it) => !it.bad);
      // the moving parts are drawn above the picture, so whatever the picture draws over them is copied on top of them
      const lv = !out.length ? null : !pick ? leaves(svg, new Set(out.map((x) => x.el))) : lvCache.get(svg) || lvCache.set(svg, leaves(svg, new Set(tops))).get(svg);
      if (lv) for (const it of out) it.after = (lv.order.get(it.el) || 0) + it.el.getElementsByTagName("*").length;
      out.sort((a, b) => a.after - b.after);
      return { items: out, leaves: lv ? lv.list : [] };
    });
  }

  // Lift a batch of SVGs, then the moving parts inside the new sprites, level by level
  function run(job, list, pick, anims) {
    flushRules(); // the layer styles must be in place before anything is measured
    while (list.length) {
      const planned = planAll(list.map((x) => x.svg), pick, anims); pick = null; // nested levels: everything inside the new sprites
      const plans = list.map(({ svg, host }, i) => ({ svg, host, ...planned[i] })).filter((p) => p.items.length);
      if (!plans.length) return;
      // B. write: layers, sprite boxes and frozen copies (in an SVG with the same view box, so units match)
      for (const p of plans) {
        const layer = document.createElement("div"); layer.className = "xo-layer"; layer.setAttribute("aria-hidden", "true");
        const space = document.createElement("div"); space.className = "xo-space";
        const probe = document.createElementNS(NS, "svg"); probe.setAttribute("class", "xo-probe"); probe.setAttribute("width", "1"); probe.setAttribute("height", "1");
        layer.append(probe, space);
        if (p.host) p.host.appendChild(layer); else p.svg.parentNode.insertBefore(layer, p.svg.nextSibling);
        p.L = { svg: p.svg, layer, space, probe, host: p.host }; job.layers.push(p.L);
        if (job.ro) job.ro.observe(p.svg);
        // nested layers follow their parent's; a later batch over the same picture takes its sibling's state (watching the
        // picture again would bring no new report, and the layer would stay idle)
        const sib = !p.host && job.layers.find((L) => L.svg === p.svg && L !== p.L && !L.host);
        if (sib) ["xo-idle", "xo-gone"].forEach((k) => layer.classList.toggle(k, sib.layer.classList.contains(k)));
        else if (job.io && !p.host) { job.io.observe(p.svg); layer.classList.add("xo-idle"); }
        const vb = viewBoxOf(p.svg);
        for (const it of p.items) {
          const box = document.createElement("div"); box.className = "xo-spr";
          const inner = document.createElementNS(NS, "svg"); inner.setAttribute("aria-hidden", "true");
          inner.setAttribute("viewBox", `${vb.x} ${vb.y} ${vb.width} ${vb.height}`); inner.setAttribute("width", vb.width); inner.setAttribute("height", vb.height);
          const chain = chainClone(p.svg, it.el); inner.appendChild(chain);
          it.copy = nth(chain, depthIn(p.svg, it.el)); it.copy.classList.add("xo-pose");
          if (it.o || (it.g && it.g.fade)) it.copy.style.opacity = "1"; // the animated opacity replaces the shape's own, as it did in the picture
          it.box = box; it.inner = inner; box.appendChild(inner); space.appendChild(box);
        }
      }
      // C. read: resting bounds of each copy, and where each layer sits
      for (const p of plans) {
        const r = p.svg.getScreenCTM(), q = p.L.probe.getScreenCTM();
        p.place = r && q ? mat(q.inverse().multiply(r)) : "";
        for (const it of p.items) {
          let bb = null; try { bb = it.copy.getBBox(); } catch (e) {}
          const m0 = ctmIn(it.inner, it.copy);
          if (!bb || !m0) { it.bad = true; continue; }
          const pts = [[bb.x, bb.y], [bb.x + bb.width, bb.y], [bb.x, bb.y + bb.height], [bb.x + bb.width, bb.y + bb.height]].map(([x, y]) => [m0.a * x + m0.c * y + m0.e, m0.b * x + m0.d * y + m0.f]);
          const pad = Math.max(6, 0.25 * Math.max(bb.width, bb.height)); // room for glow and parts that swing out
          it.x0 = Math.min(...pts.map((v) => v[0])) - pad; it.y0 = Math.min(...pts.map((v) => v[1])) - pad;
          it.w = Math.max(...pts.map((v) => v[0])) - it.x0 + pad; it.h = Math.max(...pts.map((v) => v[1])) - it.y0 + pad;
          it.rinv = m0.inverse(); it.base = +getComputedStyle(it.copy).opacity || 1;
          // everywhere the part goes
          const cs = [[it.x0, it.y0], [it.x0 + it.w, it.y0], [it.x0, it.y0 + it.h], [it.x0 + it.w, it.y0 + it.h]];
          let sx0 = it.x0, sy0 = it.y0, sx1 = it.x0 + it.w, sy1 = it.y0 + it.h;
          if (it.g) for (const [, m] of it.g.fr) { const M = m.multiply(it.rinv); for (const [x, y] of cs) { const X = M.a * x + M.c * y + M.e, Y = M.b * x + M.d * y + M.f; if (X < sx0) sx0 = X; if (X > sx1) sx1 = X; if (Y < sy0) sy0 = Y; if (Y > sy1) sy1 = Y; } }
          it.over = p.leaves.filter((l) => l.i >= it.after && l.x1 > sx0 && l.x0 < sx1 && l.y1 > sy0 && l.y0 < sy1).map((l) => l.n);
          it.sweep = [sx0, sy0, sx1 - sx0, sy1 - sy0];
        }
      }
      // D. write: crop each copy, add its motion, hide the original
      const next = [], inners = new Map();
      for (const p of plans) {
        p.L.space.style.transform = p.place;
        for (const it of p.items) {
          if (it.bad) { it.box.remove(); continue; }
          it.inner.setAttribute("viewBox", `${f(it.x0)} ${f(it.y0)} ${f(it.w)} ${f(it.h)}`); it.inner.setAttribute("width", f(it.w)); it.inner.setAttribute("height", f(it.h));
          // Each pose is expressed about the shape's own pivot (a wheel's axle, an arm's shoulder). CSS blends two poses
          // part by part (move, turn, scale): about the picture's corner, the blend between two turned poses cuts across
          // the arc and the shape drifts off its axle between frames; about its own pivot, the blend is the turn itself.
          const parts = [];
          let c = { x: it.x0 + it.w / 2, y: it.y0 + it.h / 2 };
          if (it.g) {
            const ks = it.g.fr.map(([x, m, v]) => [x, DOMMatrix.fromMatrix({ a: m.a, b: m.b, c: m.c, d: m.d, e: m.e, f: m.f }).multiply(it.rinv), v]);
            c = pivot(ks) || c;
            const T = new DOMMatrix().translate(c.x, c.y), Ti = new DOMMatrix().translate(-c.x, -c.y);
            parts.push([rule(frames(ks.map(([x, K, v]) => [x, "transform:" + mat(Ti.multiply(K).multiply(T)) + (it.g.fade ? ";opacity:" + f(Math.min(1, v / it.base)) : "")]))), it.g.t]);
          }
          it.box.style.cssText = `left:${f(it.x0)}px;top:${f(it.y0)}px;width:${f(it.w)}px;height:${f(it.h)}px;transform-origin:${f(c.x - it.x0)}px ${f(c.y - it.y0)}px`;
          if (it.o) parts.push([rule(frames(it.o.fr.map(([x, v]) => [x, "opacity:" + f(Math.min(1, v / it.base))]))), it.o.t]);
          startLater(it.box, parts);
          if (it.over.length) {
            const [cx, cy, cw, ch] = it.sweep, occ = document.createElement("div"); occ.className = "xo-occ";
            occ.style.cssText = `left:${f(cx)}px;top:${f(cy)}px;width:${f(cw)}px;height:${f(ch)}px`;
            const sv = document.createElementNS(NS, "svg"); sv.setAttribute("aria-hidden", "true");
            sv.setAttribute("viewBox", `${f(cx)} ${f(cy)} ${f(cw)} ${f(ch)}`); sv.setAttribute("width", f(cw)); sv.setAttribute("height", f(ch));
            for (const n of it.over) { const c = chainClone(p.svg, n); nth(c, depthIn(p.svg, n)).removeAttribute("id"); sv.appendChild(c); }
            occ.appendChild(sv); it.box.after(occ); it.occ = occ;
          }
          it.el.classList.add("xo-src");
          job.items.push({ el: it.el, box: it.box, sig: it.sig, names: [it.g, it.o].filter(Boolean).map((x) => x.name) });
          inners.set(it.inner, it.box);
        }
      }
      flushRules();
      // moving parts inside the new sprites: wherever something inside the original shape was moving (its copy has the
      // same classes, so it moves too); their animations are then looked up in those sprites alone
      // (one page-wide lookup per level, used again for planning that level: each lookup sorts every animation in the page)
      const docAnims = document.getAnimations(), mine = new Set();
      anims = docAnims.filter((a) => { const t = a.effect && a.effect.target; if (t && !(t instanceof SVGElement)) return true; // the page's moving boxes, for parts that follow them
        const ok = t instanceof SVGElement && t.tagName !== "svg" && t.ownerSVGElement && inners.has(t.ownerSVGElement); if (ok) mine.add(t.ownerSVGElement); return ok; });
      for (const [inner, box] of inners) if (mine.has(inner)) next.push({ svg: inner, host: box });
      list = next;
    }
  }

  // keep each layer over its SVG as the window changes (all reads, then all writes)
  function placeAll(job) {
    job.layers = job.layers.filter((L) => L.svg.isConnected || (L.layer.remove(), job.io && job.io.unobserve(L.svg), job.ro && job.ro.unobserve(L.svg), false));
    const m = job.layers.map((L) => { const r = L.svg.getScreenCTM(), q = L.probe.getScreenCTM(); return r && q ? mat(q.inverse().multiply(r)) : null; });
    job.layers.forEach((L, i) => { if (m[i]) L.space.style.transform = m[i]; });
  }
  // when a tap or event changes how a shape animates, hand it back to the original until the change is over
  function check(job) {
    job.items = job.items.filter((it) => it.el.isConnected);
    const st = job.items.map((it) => sig(it.el) === it.sig); // all reads first
    job.items.forEach((it, i) => {
      const on = !it.box.classList.contains("xo-off");
      if (st[i] && !on) { sync(it, false); it.el.classList.add("xo-src"); it.box.classList.remove("xo-off"); }
      else if (!st[i] && on) { sync(it, true); it.el.classList.remove("xo-src"); it.box.classList.add("xo-off"); }
    });
  }
  // carry the phase across so the hand-over doesn't jump (same timing, only the delays differ)
  function sync(it, toOriginal) {
    const o = it.names.map((n) => it.el.getAnimations().find((a) => a.effect.target === it.el && a.animationName === n));
    const s = it.box.getAnimations().filter((a) => a.effect.target === it.box); // same order as names (transform, then opacity)
    s.forEach((sa, i) => { const oa = o[i]; if (!oa) return; const d = (oa.effect.getTiming().delay || 0) - (sa.effect.getTiming().delay || 0);
      try { if (toOriginal) oa.currentTime = fwd(oa, sa.currentTime + d); else sa.currentTime = fwd(sa, oa.currentTime - d); } catch (e) {} });
  }

  // one resize listener for every converted picture; released jobs drop out
  const jobs = new Set();
  addEventListener("resize", () => { clearTimeout(XK.__xoR); XK.__xoR = setTimeout(() => jobs.forEach((j) => (j.root.isConnected ? placeAll(j) : XK.liftRelease(j.root))), 100); });

  // A big picture (the explorer's world) a batch at a time, nearest the middle of the screen first, with a frame painted
  // between batches: the parts not converted yet keep moving as they were, and nothing freezes while it happens.
  // A big picture (the explorer's world) is converted only where it is seen: the moving shapes near the screen when it
  // opens, then more as the view pans to them, nearest first, a batch at a time with a frame painted in between.
  // held: the animations paused while the camera flew in. Shapes wait, paused (off-screen, so nobody sees them hold
  // still), until their batch is done; each batch's style work then stays small. Every batch costs one restyle of the
  // whole page (its new keyframes), so batches are few: what comes into view together goes together.
  function batches(job, list, size, watch, held) {
    const svgs = new Set(list.map((x) => x.svg));
    const all = document.getAnimations(), targets = new Set(); for (const a of all) { const t = a.effect && a.effect.target; if (t instanceof SVGElement && t.tagName !== "svg" && !t.closest(SKIP) && svgs.has(t.ownerSVGElement)) targets.add(t); }
    const tops = [...targets].filter((t) => { for (let p = t.parentNode; p && !svgs.has(p); p = p.parentNode) if (targets.has(p)) return false; return true; });
    const topSet = new Set(tops), top = (t) => { for (let n = t; n && !svgs.has(n); n = n.parentNode) if (topSet.has(n)) return n; return null; };
    // what is drawn over the moving shapes, worked out once against all of them (the batches only see their own)
    svgs.forEach((svg) => { if (!lvCache.has(svg)) lvCache.set(svg, leaves(svg, new Set(tops.filter((t) => t.ownerSVGElement === svg)))); });
    const waiting = new Set(tops), due = new Map(); let queued = 0;
    const wake = (mine) => {
      if (!held) return;
      held = held.filter((a) => { const t = a.effect && a.effect.target; if (!t || !mine(t)) return true; if (!t.closest(".xo-src")) a.play(); return false; });
    };
    const later = () => { if (!queued) queued = requestAnimationFrame(() => (queued = setTimeout(step, 0))); };
    const step = () => {
      queued = 0;
      if (!jobs.has(job) || !job.root.isConnected) return io.disconnect();
      if (XK.liftHold && XK.liftHold()) { queued = setTimeout(step, 150); return; } // the page asked to wait (the camera is moving)
      const batch = new Set([...due.keys()].sort((p, q) => due.get(p) - due.get(q)).slice(0, size));
      batch.forEach((t) => { due.delete(t); waiting.delete(t); io.unobserve(t); });
      if (!batch.size) return;
      job.items = job.items.filter((it) => it.el.isConnected);
      const n0 = job.items.length;
      run(job, list.filter((x) => x.svg.isConnected), (el) => batch.has(el), all.filter((a) => a.effect && (batch.has(top(a.effect.target)) || !(a.effect.target instanceof SVGElement)))); watch(n0);
      wake((t) => batch.has(top(t)));
      if (due.size) later();
      if (!waiting.size) { io.disconnect(); wake(() => true); }
    };
    const io = new IntersectionObserver((es) => {
      const vx = innerWidth / 2, vy = innerHeight / 2;
      es.forEach((e) => { if (e.isIntersecting && waiting.has(e.target)) { const r = e.boundingClientRect; due.set(e.target, Math.hypot(r.left + r.width / 2 - vx, r.top + r.height / 2 - vy)); } else due.delete(e.target); });
      if (due.size) later();
    }, { rootMargin: "35%" });
    job.bio = io;
    tops.forEach((t) => io.observe(t));
  }

  // opts.perPart: pause each moving part while it is off-screen (the explorer's world is much bigger than the screen)
  XK.lift = function (root, sel, opts = {}) {
    const job = root.__xo || (root.__xo = { root, items: [], layers: [], hosts: new WeakSet(), obs: [] });
    jobs.add(job);
    // Off-screen pictures hold still: Chrome keeps ticking composited animations that are off-screen on the main thread
    // and are taken out of rendering altogether (hundreds of idle layers still cost every scroll frame). Coming back,
    // their animations are restarted two frames later, so they go to the compositor again.
    if (!job.io && window.IntersectionObserver) job.io = new IntersectionObserver((es) => es.forEach((e) => {
      job.layers.filter((x) => x.svg === e.target).forEach((L) => {
        const away = !e.isIntersecting, was = L.layer.classList.contains("xo-gone");
        L.layer.classList.toggle("xo-idle", away); L.layer.classList.toggle("xo-gone", away);
        if (was && !away) L.layer.querySelectorAll(".xo-spr").forEach(restart);
      });
    }), { rootMargin: "200px" });
    if (opts.perPart && !job.ip && window.IntersectionObserver) job.ip = new IntersectionObserver((es) => es.forEach((e) => {
      const b = e.target, was = b.classList.contains("xo-zz"); b.classList.toggle("xo-zz", !e.isIntersecting);
      if (was && e.isIntersecting) { restart(b); b.querySelectorAll(".xo-spr").forEach(restart); } // it held still while away: catch up
    }), { rootMargin: "160px" });
    if (!job.ro && window.ResizeObserver) job.ro = new ResizeObserver(() => { cancelAnimationFrame(job.rf); job.rf = requestAnimationFrame(() => placeAll(job)); });
    const list = [];
    root.querySelectorAll(sel || XK.liftHosts).forEach((svg) => {
      if (job.hosts.has(svg) || svg.closest(".xo-spr, .xo-src")) return;
      const xv = svg.closest(".xv"); if (xv && xv !== root) return; // the explorer converts its own pictures
      job.hosts.add(svg); list.push({ svg, host: null });
    });
    const watch = (n0) => { if (job.ip) job.items.slice(n0).forEach((it) => { if (!it.box.parentNode.closest(".xo-spr")) { it.box.classList.add("xo-zz"); job.ip.observe(it.box); } }); };
    if (list.length && opts.batch) batches(job, list, opts.batch, watch, opts.held);
    else if (list.length) {
      job.items = job.items.filter((it) => it.el.isConnected);
      const n0 = job.items.length; run(job, list); watch(n0);
    }
    if (!job.wired) {
      job.wired = true;
      // events and taps change classes on the root
      const a = new MutationObserver(() => { clearTimeout(job.t); job.t = setTimeout(() => check(job), 30); });
      a.observe(root, { attributes: true, attributeFilter: ["class"] });
      // drawings added later (the cards are dressed when the app's data arrives and again when it changes)
      const b = new MutationObserver((ms) => {
        if (!ms.some((m) => [...m.addedNodes].some((n) => n.nodeType === 1 && !n.classList.contains("xo-layer") && !n.classList.contains("xo-spr") && !n.classList.contains("xo-occ")))) return;
        clearTimeout(job.m); job.m = setTimeout(() => XK.lift(root, sel, opts), 150);
      });
      b.observe(root, { childList: true, subtree: true });
      job.obs.push(a, b);
    }
    return job;
  };
  // stop watching a converted picture (the explorer calls this when it closes; its elements are then removed)
  XK.liftRelease = function (root) {
    const job = root && root.__xo; if (!job) return;
    job.obs.forEach((o) => o.disconnect()); [job.io, job.ip, job.ro, job.bio].forEach((o) => o && o.disconnect());
    clearTimeout(job.t); clearTimeout(job.m); cancelAnimationFrame(job.rf);
    jobs.delete(job); root.__xo = null;
  };
  XK.liftHosts = ".n-barlights, .n-scene > svg, .n-front > svg, .n-bank > svg, .n-margin > svg, .n-lane svg, .n-flight svg, .stat svg, .n-peek svg";
  XK.liftPlace = (root) => root.__xo && placeAll(root.__xo);
  // put every sprite in the same phase as its original (used to compare frozen screenshots)
  XK.liftAlign = (root) => root.__xo && root.__xo.items.forEach((it) => sync(it, false));

  // The explorer: convert its world once the camera has flown in (so the flight isn't slowed), release it on close
  // While the explorer covers the screen, the dashboard underneath isn't drawn or laid out at all: with a long order list,
  // every measurement the explorer makes would otherwise lay out the whole list again (600 orders on a phone: 16 s -> see READINESS).
  // Sections in the page flow keep their height, so the scroll position is still there on the way back.
  let hidden = [];
  function under(on) {
    if (!on) { hidden.forEach(([e, h]) => { e.style.contentVisibility = ""; e.style.height = h; }); hidden = []; return; }
    if (hidden.length) return;
    const list = [...document.body.children].filter((e) => !e.classList.contains("xv") && !/^(SCRIPT|STYLE|LINK)$/.test(e.tagName));
    const sizes = list.map((e) => { const cs = getComputedStyle(e); return cs.position === "fixed" || cs.position === "absolute" ? null : e.offsetHeight; });
    list.forEach((e, i) => { hidden.push([e, e.style.height]); if (sizes[i] != null) e.style.height = sizes[i] + "px"; e.style.contentVisibility = "hidden"; });
  }

  XK.liftExplorer = function () {
    if (!XK.village || XK.village.__xo) return;
    const v = XK.village, open = v.open, close = v.close; v.__xo = true;
    v.open = function () {
      const r = open.apply(this, arguments);
      let timer = 0, held = null;
      const go = () => {
        wait.disconnect(); clearTimeout(timer); const el = document.querySelector(".xv");
        if (el) under(true);
        if (el && !el.__xo && !XK.noLift) { XK.lift(el, ".xv-world > svg, .xv-lanes svg, .xv-flight svg", { perPart: true, batch: 120, held }); held = null; }
        if (held) held.forEach((a) => { if (!a.effect.target.closest(".xo-src")) a.play(); }); held = null; // the rest moves again
      };
      // the world holds still while the camera flies in (no scripts or styles to work out), then is converted:
      // when the camera arrives (5 s fallback), so converting it never stalls the fly-in
      const wait = new MutationObserver(() => {
        const el = document.querySelector(".xv"); if (!el) return;
        const w = el.querySelector(".xv-world > svg"); if (w && !held && !XK.noLift) { held = el.querySelector(".xv-world").getAnimations({ subtree: true }).filter((a) => a.effect.target instanceof SVGElement && a.effect.target.tagName !== "svg"); held.forEach((a) => a.pause()); }
        if (el.classList.contains("ready")) go(); else if (!timer) timer = setTimeout(go, 5000);
      });
      wait.observe(document.body, { attributes: true, childList: true, subtree: true, attributeFilter: ["class"] });
      return r;
    };
    v.close = function () { const el = document.querySelector(".xv"); if (el) XK.liftRelease(el); under(false); return close.apply(this, arguments); };
  };

  // Run after the theme has drawn its scenes (they need a layout pass before they can be measured)
  const apply = XK.apply;
  XK.apply = function (root) {
    const r = apply.apply(this, arguments);
    if (!XK.noLift) requestAnimationFrame(() => setTimeout(() => XK.lift(root), 0));
    XK.liftExplorer();
    return r;
  };
})();

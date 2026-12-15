/* Rendering optimisation for the Christmas theme (mockup).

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
   keyframes rule, so the app's periodic redraws don't grow the style sheet. */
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
  const timing = (a) => { const g = a.effect.getTiming(); return { dur: +g.duration || 0, delay: g.delay || 0, iter: g.iterations, dir: g.direction || "normal", fill: g.fill || "none", now: +a.currentTime || 0, at: performance.now() }; };
  function offsets(a) {
    const s = new Set([0, 1]); a.effect.getKeyframes().forEach((k) => s.add(+(k.computedOffset ?? k.offset ?? 0).toFixed(4)));
    for (let i = 1; i < 32; i++) s.add(+(i / 32).toFixed(4));
    return [...s].sort((x, y) => x - y);
  }
  // A time before 0 is always "not started yet" (even with a negative delay), so move it on by whole cycles
  // (two at a time, which keeps alternating animations facing the same way): same pose, valid time.
  const fwd = (a, t) => { const g = a.effect.getTiming(), d = +g.duration || 0; if (t >= 0 || !d || g.iterations !== Infinity) return Math.max(0, t); return t + Math.ceil(-t / (2 * d)) * 2 * d; };
  const seek = (a, o) => { const g = a.effect.getTiming(); a.currentTime = fwd(a, (g.delay || 0) + o * (+g.duration || 0)); };
  const rotOf = (k) => { const m = /rotate\((-?[\d.]+)deg\)/.exec(k.transform || ""); return m ? +m[1] : null; };
  function turns(ks, x0, x1) { // coarse check against the keyframes' own rotate() angles ([offset, degrees][])
    for (let i = 1; i < ks.length; i++) { const [o0, r0] = ks[i - 1], [o1, r1] = ks[i]; if (o1 <= o0) continue;
      const lo = Math.max(o0, x0), hi = Math.min(o1, x1); if (hi > lo && Math.abs(r1 - r0) * (hi - lo) / (o1 - o0) >= 90) return true; }
    return false;
  }
  const frames = (list) => list.map(([o, v]) => `${f(o * 100)}%{${v}}`).join("");
  function animCSS(name, t) {
    const iter = t.iter === Infinity ? "infinite" : t.iter;
    const now = t.now + (performance.now() - t.at); // start where the original is now, so nothing jumps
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
  function startLater(box, parts) { queue.push([box, parts]); kick(); }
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
  // A. read: the topmost moving shapes of each SVG, with their motion sampled.
  // All shapes are sampled together, one moment at a time (seek every shape, then measure every shape): seeking one
  // shape and measuring it straight away made the browser lay out the whole picture again for every single sample.
  function planAll(svgs) {
    const byEl = new Map(); // one lookup for the whole page (each element.getAnimations() call scans every animation)
    for (const a of document.getAnimations()) { const t = a.effect && a.effect.target; if (!(t instanceof SVGElement) || a.playState === "finished") continue; (byEl.get(t) || byEl.set(t, []).get(t)).push(a); }
    const svgSet = new Set(svgs);
    const bySvg = new Map(svgs.map((x) => [x, new Set()]));
    for (const t of byEl.keys()) { if (t.tagName === "svg" || t.closest(SKIP) || t.closest(".xo-src")) continue; let o = t.ownerSVGElement; while (o && !svgSet.has(o)) o = o.ownerSVGElement; if (o) bySvg.get(o).add(t); }
    const plans = svgs.map((svg) => {
      const set = bySvg.get(svg);
      const items = [];
      for (const el of set) {
        let nested = false; for (let p = el.parentNode; p && p !== svg; p = p.parentNode) if (set.has(p)) { nested = true; break; }
        if (nested) continue;
        const anims = byEl.get(el) || []; if (!anims.length) continue;
        const geo = anims.filter(geomOf), opa = anims.filter((a) => !geomOf(a) && opaOf(a));
        if (geo.length > 1 || opa.length > 1 || anims.length > geo.length + opa.length) continue; // can't replay exactly: leave it
        if (geo.length && opaOf(geo[0]) && opa.length) continue;
        if ([...geo, ...opa].some((a) => !(+a.effect.getTiming().duration))) continue;
        items.push({ el, svg, anims, geo: geo[0], opa: opa[0] });
      }
      return { svg, items };
    });
    const all = plans.flatMap((p) => p.items);
    all.forEach((it) => { it.sig = sig(it.el); it.keep = it.anims.map((a) => [a, a.currentTime]); });
    const tracks = [];
    for (const it of all) {
      const rots = (a) => a.effect.getKeyframes().map((k) => [k.computedOffset, rotOf(k)]).filter(([, r]) => r !== null);
      if (it.geo) { it.g = { t: timing(it.geo), name: it.geo.animationName, fade: opaOf(it.geo), fr: [] }; tracks.push({ it, a: it.geo, k: "g", out: it.g, rot: rots(it.geo) }); }
      if (it.opa) { it.o = { t: timing(it.opa), name: it.opa.animationName, fr: [] }; tracks.push({ it, a: it.opa, k: "o", out: it.o }); }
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
      // fast spins (train wheels): add frames until each step turns < 45°, or CSS would take the short way round
      for (let pass = 0; pass < 9; pass++) {
        const reqs = [];
        for (const tr of tracks) { if (tr.k !== "g" || tr.it.bad) continue; const fr = tr.out.fr;
          for (let i = 1; i < fr.length; i++) { const [x0, m0] = fr[i - 1], [x1, m1] = fr[i];
            let da = Math.abs(Math.atan2(m1.b, m1.a) - Math.atan2(m0.b, m0.a)); if (da > Math.PI) da = 2 * Math.PI - da;
            if ((da > Math.PI / 4 || turns(tr.rot, x0, x1)) && x1 - x0 > 1e-4) reqs.push([tr, (x0 + x1) / 2]); } }
        if (!reqs.length) break;
        sample(reqs); tracks.forEach((tr) => tr.out.fr.sort((p, q) => p[0] - q[0]));
      }
    } finally { all.forEach((it) => it.keep.forEach(([a, t]) => { a.currentTime = t; })); }
    return plans.map(({ svg, items }) => {
      const out = items.filter((it) => !it.bad);
      // the moving parts are drawn above the picture, so whatever the picture draws over them is copied on top of them
      const lv = out.length ? leaves(svg, new Set(out.map((x) => x.el))) : null;
      if (lv) for (const it of out) it.after = (lv.order.get(it.el) || 0) + it.el.getElementsByTagName("*").length;
      out.sort((a, b) => a.after - b.after);
      return { items: out, leaves: lv ? lv.list : [] };
    });
  }

  // Lift a batch of SVGs, then the moving parts inside the new sprites, level by level
  function run(job, list) {
    flushRules(); // the layer styles must be in place before anything is measured
    while (list.length) {
      const planned = planAll(list.map((x) => x.svg));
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
        if (job.io && !p.host) { job.io.observe(p.svg); layer.classList.add("xo-idle"); } // nested layers follow their parent's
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
          it.box.style.cssText = `left:${f(it.x0)}px;top:${f(it.y0)}px;width:${f(it.w)}px;height:${f(it.h)}px;transform-origin:${f(-it.x0)}px ${f(-it.y0)}px`;
          const parts = [];
          if (it.g) parts.push([rule(frames(it.g.fr.map(([x, m, v]) => [x, "transform:" + mat(m.multiply(it.rinv)) + (it.g.fade ? ";opacity:" + f(Math.min(1, v / it.base)) : "")]))), it.g.t]);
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
      // moving parts inside the new sprites (one lookup, after all the writes)
      const has = new Set(); for (const a of document.getAnimations()) { const t = a.effect && a.effect.target; if (t instanceof SVGElement && t.tagName !== "svg" && t.ownerSVGElement && inners.has(t.ownerSVGElement)) has.add(t.ownerSVGElement); }
      for (const [inner, box] of inners) if (has.has(inner)) next.push({ svg: inner, host: box });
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

  // opts.perPart: pause each moving part while it is off-screen (the explorer's world is much bigger than the screen)
  XK.lift = function (root, sel, opts = {}) {
    const job = root.__xo || (root.__xo = { root, items: [], layers: [], hosts: new WeakSet(), obs: [] });
    jobs.add(job);
    // Off-screen pictures hold still: Chrome keeps ticking composited animations that are off-screen on the main thread
    // and are taken out of rendering altogether (hundreds of idle layers still cost every scroll frame). Coming back,
    // their animations are restarted two frames later, so they go to the compositor again.
    if (!job.io && window.IntersectionObserver) job.io = new IntersectionObserver((es) => es.forEach((e) => {
      const L = job.layers.find((x) => x.svg === e.target); if (!L) return;
      const away = !e.isIntersecting, was = L.layer.classList.contains("xo-gone");
      L.layer.classList.toggle("xo-idle", away); L.layer.classList.toggle("xo-gone", away);
      if (was && !away) L.layer.querySelectorAll(".xo-spr").forEach((b) => { const a = b.style.animation; if (!a) return; b.style.animation = "none"; queue.push([b, a]); kick(); });
    }), { rootMargin: "200px" });
    if (opts.perPart && !job.ip && window.IntersectionObserver) job.ip = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle("xo-zz", !e.isIntersecting)), { rootMargin: "160px" });
    if (!job.ro && window.ResizeObserver) job.ro = new ResizeObserver(() => { cancelAnimationFrame(job.rf); job.rf = requestAnimationFrame(() => placeAll(job)); });
    const list = [];
    root.querySelectorAll(sel || XK.liftHosts).forEach((svg) => {
      if (job.hosts.has(svg) || svg.closest(".xo-spr, .xo-src")) return;
      const xv = svg.closest(".xv"); if (xv && xv !== root) return; // the explorer converts its own pictures
      job.hosts.add(svg); list.push({ svg, host: null });
    });
    if (list.length) {
      job.items = job.items.filter((it) => it.el.isConnected);
      const n0 = job.items.length; run(job, list);
      if (job.ip) job.items.slice(n0).forEach((it) => { if (!it.box.parentNode.closest(".xo-spr")) { it.box.classList.add("xo-zz"); job.ip.observe(it.box); } });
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
    job.obs.forEach((o) => o.disconnect()); [job.io, job.ip, job.ro].forEach((o) => o && o.disconnect());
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
        if (el && !el.__xo && !XK.noLift) XK.lift(el, ".xv-world > svg, .xv-lanes svg, .xv-flight svg", { perPart: true });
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

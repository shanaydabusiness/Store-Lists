/* North Pole After Dark · V4 art (mockup only). Loaded after npad-art.js; adds the refined pieces:
   natural ridgelines, stone tunnel portals with signals, paths, walls, benches, outdoor trees, and the new characters. */
(function () {
  const { rng, f1, f2 } = XK, N = XK.night;
  const WARM = ["#fff1cf", "#ffe2a6", "#fff8e6"];

  // smooth value noise in [-1, 1], one random value per lattice point, eased between them
  function noise(r, span) {
    const v = [];
    const at = (i) => { i += 1000; while (v.length <= i) v.push(r() * 2 - 1); return v[i]; };
    return (x) => { const t = x / span, i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return at(i) * (1 - u) + at(i + 1) * u; };
  }
  XK.noise = noise;

  // ---------- mountains ----------
  // One range of mountains along a base line: a natural silhouette from layered noise (one ridged octave
  // gives sharp summits), faces toward the moon lit cool, the far faces in shade, snow that settles on
  // the high ground with couloirs running down, and a moonlit rim on the lit edges.
  XK.ridge = function (W, H, base, amp, o) {
    const r = o.r, step = o.step || 4, span = o.span || 240, mx = o.moonX == null ? W * 0.85 : o.moonX;
    const n1 = noise(r, span), n2 = noise(r, span * 0.45), n3 = noise(r, span * 0.17), n4 = noise(r, 14), n5 = noise(r, 60);
    const P = [];
    for (let x = -30; x <= W + 30; x += step) {
      let h = 0.48 + 0.3 * n1(x) + 0.42 * Math.pow(1 - Math.abs(n2(x)), 2) - 0.2 + 0.09 * n3(x) + 0.018 * n4(x);
      h = Math.max(0.03, h) * (o.shape ? o.shape(x / W) : 1);
      P.push([x, base - amp * Math.pow(h, 1.35), h]);
    }
    const id = XK.id("rg");
    let s = `<defs><linearGradient id="${id}b" gradientUnits="userSpaceOnUse" x1="0" y1="${f1(base - amp)}" x2="0" y2="${f1(base + 10)}"><stop offset="0" stop-color="${o.top}"/><stop offset="1" stop-color="${o.bottom}"/></linearGradient>` +
      `<linearGradient id="${id}l" gradientUnits="userSpaceOnUse" x1="0" y1="${f1(base - amp)}" x2="0" y2="${f1(base + 4)}"><stop offset="0" stop-color="${o.lit}" stop-opacity="1"/><stop offset=".65" stop-color="${o.lit}" stop-opacity=".35"/><stop offset="1" stop-color="${o.lit}" stop-opacity="0"/></linearGradient>` +
      `<linearGradient id="${id}d" gradientUnits="userSpaceOnUse" x1="0" y1="${f1(base - amp)}" x2="0" y2="${f1(base + 4)}"><stop offset="0" stop-color="#040915" stop-opacity="${o.shade || 0.3}"/><stop offset="1" stop-color="#040915" stop-opacity="0"/></linearGradient>`;
    const body = `M-30 ${f1(H)} L${P.map(([x, y]) => `${f1(x)} ${f1(y)}`).join(" L")} L${W + 30} ${f1(H)} Z`;
    s += `<clipPath id="${id}c"><path d="${body}"/></clipPath></defs><path d="${body}" fill="url(#${id}b)"/>`;
    // peaks and valleys along the ridge
    const ext = [0];
    for (let i = 2; i < P.length - 2; i++) {
      const y = P[i][1], last = ext[ext.length - 1];
      const isMax = y < P[i - 1][1] && y <= P[i + 1][1] && y < P[i - 2][1] && y <= P[i + 2][1], isMin = y > P[i - 1][1] && y >= P[i + 1][1] && y > P[i - 2][1] && y >= P[i + 2][1];
      if ((isMax || isMin) && i - last > 2) ext.push(i);
    }
    ext.push(P.length - 1);
    // a facet for each run between neighbouring extremes; the spur under each summit drops to the base
    const lit = [], dark = [], rim = [];
    for (let e = 0; e < ext.length - 1; e++) {
      const a = ext[e], b = ext[e + 1], pa = P[a], pb = P[b], up = pb[1] < pa[1];
      const peak = up ? pb : pa, valley = up ? pa : pb;
      const drop = Math.min(amp * 0.95, base - peak[1] + 6);
      const foot = [peak[0] + (peak[0] < mx ? 1 : -1) * drop * 0.18 + r.range(-4, 4), peak[1] + drop];
      const vf = [valley[0], valley[1] + Math.min(drop * 0.6, base - valley[1] + 6)];
      const run = P.slice(a, b + 1).map(([x, y]) => `${f1(x)} ${f1(y)}`);
      const d = up ? `M${run.join(" L")} L${f1(foot[0])} ${f1(foot[1])} L${f1(vf[0])} ${f1(vf[1])} Z` : `M${run.join(" L")} L${f1(vf[0])} ${f1(vf[1])} L${f1(foot[0])} ${f1(foot[1])} Z`;
      const toward = peak[0] < mx ? !up : up;
      (toward ? lit : dark).push(d);
      if (toward) rim.push(`M${run.join(" L")}`);
      // a second, smaller spur on long faces
      if (b - a > 14 && r() < 0.7) {
        const m = a + Math.floor((b - a) * r.range(0.35, 0.65)), pm = P[m], ff = [pm[0] + (toward ? 1 : -1) * 6, pm[1] + (base - pm[1]) * 0.7];
        const d2 = `M${P.slice(Math.min(m, up ? b : a), Math.max(m, up ? b : a) + 1).map(([x, y]) => `${f1(x)} ${f1(y)}`).join(" L")} L${f1(ff[0])} ${f1(ff[1])} Z`;
        (toward ? dark : lit).push(d2);
      }
    }
    s += `<g clip-path="url(#${id}c)">`;
    if (lit.length) s += `<path d="${lit.join("")}" fill="url(#${id}l)" opacity="${o.litOp || 0.75}"/>`;
    if (dark.length) s += `<path d="${dark.join("")}" fill="url(#${id}d)"/>`;
    // snow on the high ground, ragged along its lower edge, with couloirs; brighter on the moon faces
    if (o.snow) {
      const sl = o.snowLine == null ? 0.55 : o.snowLine;
      const D = P.map(([x, y, h]) => {
        if (h < sl) return 0;
        const t = (h - sl) / (1 - sl + 0.25);
        return amp * (0.04 + 0.34 * t) * (0.5 + 0.5 * (n5(x) + 1) / 2) * (0.6 + 0.7 * Math.abs(n4(x * 2.7)));
      });
      for (let i = 2; i < D.length - 2; i++) if (D[i] > amp * 0.07 && r() < 0.12) { const e = amp * r.range(0.1, 0.26); D[i] += e; D[i - 1] += e * 0.4; D[i + 1] += e * 0.4; }
      const top = P.map(([x, y]) => `${f1(x)} ${f1(y - 0.6)}`), bot = P.map(([x, y], i) => `${f1(x)} ${f1(y + D[i])}`).reverse();
      const sp = `M${top.join(" L")} L${bot.join(" L")} Z`;
      s += `<path d="${sp}" fill="${o.snow[0]}" opacity=".92"/><clipPath id="${id}s"><path d="${sp}"/></clipPath><g clip-path="url(#${id}s)">`;
      if (lit.length) s += `<path d="${lit.join("")}" fill="${o.snow[1]}"/>`;
      if (dark.length) s += `<path d="${dark.join("")}" fill="#0a1530" opacity=".18"/>`;
      s += `</g>`;
    }
    s += `</g>`;
    if (rim.length) s += `<path d="${rim.join("")}" stroke="${o.rim || o.lit}" stroke-width="${o.rimW || 1}" opacity="${o.rimOp || 0.5}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
    return { s, P };
  };

  // a band of tiny far pines along a line, thinned where it is steep
  XK.farForest = function (W, y, o) {
    const r = o.r; let d = "";
    for (let x = -10; x < W + 10; x += r.range(o.gap[0], o.gap[1])) {
      const h = r.range(o.h[0], o.h[1]), yy = y + (o.wave ? o.wave(x) : 0) + r.range(-1, 1), w = h * 0.28;
      d += `M${f1(x)} ${f1(yy - h)} L${f1(x + w)} ${f1(yy)} L${f1(x - w)} ${f1(yy)} Z`;
    }
    return `<path d="${d}" fill="${o.fill}"${o.op ? ` opacity="${o.op}"` : ""}/>`;
  };

  // ---------- tunnel portal ----------
  // A stone headwall cut into a snowy hill: coursed blocks, a ring of voussoirs with a keystone, a coping
  // with snow and icicles, a caged maintenance lamp, and a two-aspect signal by the line. Inside the mouth,
  // the train's headlamp warms the dark just before it comes out (left) or after it goes in (right).
  XK.tunnel4 = function (x, T, s, side, o = {}) {
    const dir = side === "left" ? 1 : -1, w = 42 * s, hw = w / 2, sp = T - 46 * s + hw, rr = rng(Math.round(x * 7) + 3);
    const id = XK.id("tp");
    const arch = `M${f1(x - hw)} ${f1(T + 6 * s)} V${f1(sp)} A${f1(hw)} ${f1(hw)} 0 0 1 ${f1(x + hw)} ${f1(sp)} V${f1(T + 6 * s)} Z`;
    // the hill: irregular, rising away from the village, its surface snowy and lit on the moon side
    const nz = noise(rr, 40 * s), hp = [];
    const out = x - dir * 260 * s;
    for (let i = 0; i <= 16; i++) {
      const t = i / 16, hx = out + (x + dir * 118 * s - out) * t;
      const prof = 128 * (1 - Math.pow(Math.max(0, (t - 0.35) / 0.65), 1.6)) - 6 * t;
      hp.push([hx, T + 8 * s - prof * s + nz(hx) * 7 * s * (1 - t)]);
    }
    const hill = `M${f1(out)} ${f1(T + 30 * s)} L${f1(hp[0][0])} ${f1(hp[0][1])}${XK.smooth(hp, 0.6)} L${f1(hp[hp.length - 1][0])} ${f1(T + 30 * s)} Z`;
    const crust = hp.map(([a, b], i) => [a, b + (3 + Math.abs(nz(a * 2.3)) * 8) * s * (1 - i / hp.length * 0.7)]).reverse();
    const crustD = `M${f1(hp[0][0])} ${f1(hp[0][1] - 1)}${XK.smooth(hp.map(([a, b]) => [a, b - 1]), 0.6)} L${crust.map(([a, b]) => `${f1(a)} ${f1(b)}`).join(" L")} Z`;
    // headwall: battered sides, a coping on top
    const L = x - hw - 17 * s, R = x + hw + 17 * s, top = T - 64 * s;
    const wall = `M${f1(L - 5 * s)} ${f1(T + 6 * s)} L${f1(L)} ${f1(top)} L${f1(R)} ${f1(top)} L${f1(R + 5 * s)} ${f1(T + 6 * s)} Z`;
    let blocks = "", shades = ["#46526d", "#4f5c79", "#576483", "#3f4a63"];
    for (let y = top + 1, row = 0; y < T + 6 * s; y += 6.4 * s, row++) {
      for (let bx = L - 6 * s + (row % 2 ? 5 * s : 0); bx < R + 6 * s;) {
        const bw = rr.range(8, 14) * s;
        blocks += `<rect x="${f1(bx + 0.5 * s)}" y="${f1(y + 0.5 * s)}" width="${f1(bw - 1 * s)}" height="${f1(5.4 * s)}" rx="${f1(0.9 * s)}" fill="${rr.pick(shades)}"/>`;
        bx += bw;
      }
    }
    // voussoirs and keystone
    let vous = "";
    const n = 11, r0 = hw + 0.6 * s, r1 = hw + 8.5 * s;
    for (let i = 0; i < n; i++) {
      const a0 = Math.PI + (i / n) * Math.PI + 0.012, a1 = Math.PI + ((i + 1) / n) * Math.PI - 0.012, key = i === (n - 1) / 2, ro = key ? r1 + 3 * s : r1;
      const p = [[r0, a0], [ro, a0], [ro, a1], [r0, a1]].map(([rd, a]) => `${f1(x + Math.cos(a) * rd)} ${f1(sp + Math.sin(a) * rd)}`);
      const lit = Math.cos((a0 + a1) / 2) > 0;
      vous += `<path d="M${p.join(" L")} Z" fill="${key ? "#7c88a4" : lit ? (i % 2 ? "#6b7795" : "#65718e") : (i % 2 ? "#525e7a" : "#4b5672")}"/>`;
    }
    // jambs
    vous += `<rect x="${f1(x - hw - 8.5 * s)}" y="${f1(sp)}" width="${f1(8 * s)}" height="${f1(T + 6 * s - sp)}" fill="#4c5873"/><rect x="${f1(x + hw + 0.5 * s)}" y="${f1(sp)}" width="${f1(8 * s)}" height="${f1(T + 6 * s - sp)}" fill="#5f6b88"/>`;
    for (let y = sp + 7 * s; y < T + 2 * s; y += 7 * s) vous += `<path d="M${f1(x - hw - 8.5 * s)} ${f1(y)} h${f1(8 * s)} M${f1(x + hw + 0.5 * s)} ${f1(y)} h${f1(8 * s)}" stroke="#2c3548" stroke-width="${f1(0.8 * s)}"/>`;
    // the back: the dark mouth, a lining ring receding, the glow of the headlamp coming
    const inner = `M${f1(x - hw * 0.7)} ${f1(T + 6 * s)} V${f1(sp + 4 * s)} A${f1(hw * 0.7)} ${f1(hw * 0.7)} 0 0 1 ${f1(x + hw * 0.7)} ${f1(sp + 4 * s)} V${f1(T + 6 * s)}`;
    const back = `<defs><radialGradient id="${id}g" cx=".5" cy=".75" r=".6"><stop offset="0" stop-color="#ffd48a" stop-opacity=".75"/><stop offset=".5" stop-color="#ff9e45" stop-opacity=".22"/><stop offset="1" stop-color="#ff9e45" stop-opacity="0"/></radialGradient></defs>` +
      `<path d="${arch}" fill="#03060c"/><path d="${inner}" fill="none" stroke="#0f1726" stroke-width="${f1(2 * s)}"/>` +
      `<ellipse class="n-tglow n-tglow-${side}" cx="${f1(x)}" cy="${f1(T - 8 * s)}" rx="${f1(hw * 0.9)}" ry="${f1(22 * s)}" fill="url(#${id}g)" opacity="0"/>`;
    let front = `<defs><clipPath id="${id}m"><path clip-rule="evenodd" d="M${f1(x - 300 * s)} ${f1(T - 180 * s)} h${f1(600 * s)} v${f1(220 * s)} h${f1(-600 * s)} Z ${arch}"/></clipPath>` +
      `<linearGradient id="${id}h" x1="${dir > 0 ? 0 : 1}" y1="0" x2="${dir > 0 ? 1 : 0}" y2="0"><stop offset="0" stop-color="#2c3a5c"/><stop offset=".7" stop-color="${dir > 0 ? "#4a5f8a" : "#33466e"}"/><stop offset="1" stop-color="${dir > 0 ? "#6880ab" : "#3d5178"}"/></linearGradient>` +
      `<linearGradient id="${id}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#050b18" stop-opacity=".45"/></linearGradient></defs>`;
    front += `<g clip-path="url(#${id}m)"><path d="${hill}" fill="url(#${id}h)"/><path d="${crustD}" fill="${N.snow}" opacity=".9"/><path d="${crustD}" fill="${dir > 0 ? N.snowHi : N.snowS}" opacity=".55" transform="translate(${f1(dir * 2 * s)} -1)"/>`;
    // pines on the hill
    for (let i = 0; i < 6; i++) {
      const t = 0.08 + i * 0.1 + rr.range(-0.03, 0.03), px = out + (x - out) * t, py = hp[Math.min(14, Math.round(t * 14))][1];
      front += XK.pine(px, py + 10 * s, rr.range(36, 62) * s, { r: rr, fill: "#0d1830", lit: "#162745", snow: "#a9bcd8", snowOp: 0.8, tiers: 4 });
    }
    front += `<path d="${wall}" fill="#3c4760"/><clipPath id="${id}k"><path d="${wall}"/></clipPath><g clip-path="url(#${id}k)">${blocks}<rect x="${f1(L - 6 * s)}" y="${f1(top)}" width="${f1(R - L + 12 * s)}" height="${f1(T + 6 * s - top)}" fill="url(#${id}w)"/></g>` +
      `<path d="${wall}" fill="none" stroke="#2a3346" stroke-width="${f1(0.8 * s)}"/>` + vous +
      // soot above the mouth
      `<ellipse cx="${f1(x)}" cy="${f1(sp - hw - 6 * s)}" rx="${f1(hw * 0.8)}" ry="${f1(7 * s)}" fill="#0b0f18" opacity=".35" filter="url(#nBlur2)"/></g>`;
    // coping with snow, icicles under it and from the keystone
    front += `<rect x="${f1(L - 4 * s)}" y="${f1(top - 4 * s)}" width="${f1(R - L + 8 * s)}" height="${f1(5 * s)}" rx="${f1(s)}" fill="#66728f"/><rect x="${f1(L - 4 * s)}" y="${f1(top + 0.4 * s)}" width="${f1(R - L + 8 * s)}" height="${f1(0.8 * s)}" fill="#2a3346"/>`;
    front += XK.roofSnowPoly([[L - 5 * s, top - 3 * s], [x, top - 4.5 * s], [R + 5 * s, top - 3 * s]], 6 * s, rr);
    for (let i = 0; i < 9; i++) {
      const ix = L + (R - L) * (0.06 + i * 0.11 + rr.range(-0.03, 0.03)), il = rr.range(3, 9) * s * (i % 3 === 1 ? 1.4 : 1);
      front += `<path d="M${f1(ix - 1.1 * s)} ${f1(top + 1 * s)} Q${f1(ix)} ${f1(top + 1 * s + il * 0.6)} ${f1(ix + 0.2 * s)} ${f1(top + 1 * s + il)} Q${f1(ix + 0.4 * s)} ${f1(top + 1 * s + il * 0.5)} ${f1(ix + 1.1 * s)} ${f1(top + 1 * s)} Z" fill="#d6e4f6" opacity=".8"/>`;
    }
    [[-2.5, 7], [0, 11], [2.6, 6]].forEach(([dx, il]) => { const ix = x + dx * s, iy = sp - r1 - 2.6 * s; front += `<path d="M${f1(ix - 1 * s)} ${f1(iy)} Q${f1(ix)} ${f1(iy + il * s * 0.6)} ${f1(ix + 0.2 * s)} ${f1(iy + il * s)} Q${f1(ix + 0.4 * s)} ${f1(iy + il * s * 0.5)} ${f1(ix + 1 * s)} ${f1(iy)} Z" fill="#e3edf9" opacity=".85"/>`; });
    // snow drifted onto the jamb tops and along the foot of the wall
    front += XK.roofSnowPoly([[x - hw - 9 * s, sp + 1 * s], [x - hw - 1 * s, sp + 1 * s]], 2.6 * s, rr) + XK.roofSnowPoly([[x + hw + 1 * s, sp + 1 * s], [x + hw + 9 * s, sp + 1 * s]], 2.6 * s, rr);
    // maintenance lamp on the village side of the arch, its light on the stones
    const lx = x + dir * (hw + 11 * s), ly = sp - 6 * s;
    front += `<g class="n-flicker" style="animation-duration:${f2(rr.range(5, 8))}s"><ellipse cx="${f1(lx)}" cy="${f1(ly + 6 * s)}" rx="${f1(16 * s)}" ry="${f1(20 * s)}" fill="url(#nGlow)"/></g>` +
      `<path d="M${f1(lx - dir * 5 * s)} ${f1(ly - 3 * s)} h${f1(dir * 5 * s)}" stroke="${N.iron}" stroke-width="${f1(1.2 * s)}"/><rect x="${f1(lx - 2.2 * s)}" y="${f1(ly - 4.5 * s)}" width="${f1(4.4 * s)}" height="${f1(6 * s)}" rx="${f1(1.2 * s)}" fill="${N.winHot}"/>` +
      `<path d="M${f1(lx - 2.2 * s)} ${f1(ly - 2.5 * s)} h${f1(4.4 * s)} M${f1(lx - 2.2 * s)} ${f1(ly - 0.5 * s)} h${f1(4.4 * s)} M${f1(lx)} ${f1(ly - 4.5 * s)} v${f1(6 * s)}" stroke="${N.iron}" stroke-width="${f1(0.6 * s)}"/><path d="M${f1(lx - 3 * s)} ${f1(ly - 4.5 * s)} h${f1(6 * s)} l${f1(-1 * s)} ${f1(-1.6 * s)} h${f1(-4 * s)} Z" fill="${N.iron}"/><path d="M${f1(lx - 3.4 * s)} ${f1(ly - 6 * s)} q${f1(3.4 * s)} ${f1(-2.4 * s)} ${f1(6.8 * s)} 0 Z" fill="${N.snowHi}"/>`;
    // the signal: a mast by the line on the village side, red and green lamps under hoods
    if (o.signal !== false) {
      const gx = x + dir * (hw + 34 * s), gt = T - 50 * s;
      front += `<g class="n-signal"><ellipse cx="${f1(gx - 3 * s)}" cy="${f1(T + 3 * s)}" rx="${f1(7 * s)}" ry="${f1(1.4 * s)}" fill="#06101f" opacity=".4"/>` +
        `<rect x="${f1(gx - 1 * s)}" y="${f1(gt)}" width="${f1(2 * s)}" height="${f1(T + 2 * s - gt)}" fill="${N.iron}"/><rect x="${f1(gx + 0.2 * s)}" y="${f1(gt)}" width="${f1(0.7 * s)}" height="${f1(T + 2 * s - gt)}" fill="${N.ironHi}" opacity=".7"/>` +
        `<path d="M${f1(gx - 3 * s)} ${f1(T + 2 * s)} h${f1(6 * s)} v${f1(-2 * s)} h${f1(-6 * s)} Z" fill="${N.iron}"/>` +
        `<rect x="${f1(gx - 3.6 * s)}" y="${f1(gt - 1 * s)}" width="${f1(7.2 * s)}" height="${f1(14 * s)}" rx="${f1(3.4 * s)}" fill="#0b101a" stroke="#2a3346" stroke-width="${f1(0.6 * s)}"/>` +
        `<circle cx="${f1(gx)}" cy="${f1(gt + 2.6 * s)}" r="${f1(1.9 * s)}" fill="#3a0f12"/><circle cx="${f1(gx)}" cy="${f1(gt + 8.6 * s)}" r="${f1(1.9 * s)}" fill="#0e2a1c"/>` +
        `<g class="n-sigR n-sigR-${side}"><circle cx="${f1(gx)}" cy="${f1(gt + 2.6 * s)}" r="${f1(8 * s)}" fill="#ff5a4a" opacity=".22"/><circle cx="${f1(gx)}" cy="${f1(gt + 2.6 * s)}" r="${f1(1.9 * s)}" fill="#ff6b5a"/></g>` +
        `<g class="n-sigG n-sigG-${side}"><circle cx="${f1(gx)}" cy="${f1(gt + 8.6 * s)}" r="${f1(8 * s)}" fill="#7dffb4" opacity=".2"/><circle cx="${f1(gx)}" cy="${f1(gt + 8.6 * s)}" r="${f1(1.9 * s)}" fill="#9dffc8"/></g>` +
        `<path d="M${f1(gx - 2.6 * s)} ${f1(gt + 1.2 * s)} q${f1(2.6 * s)} ${f1(-2 * s)} ${f1(5.2 * s)} 0 M${f1(gx - 2.6 * s)} ${f1(gt + 7.2 * s)} q${f1(2.6 * s)} ${f1(-2 * s)} ${f1(5.2 * s)} 0" stroke="#0b101a" stroke-width="${f1(1.2 * s)}" fill="none"/>` +
        `<path d="M${f1(gx - 4 * s)} ${f1(gt - 1.4 * s)} q${f1(4 * s)} ${f1(-3 * s)} ${f1(8 * s)} 0 Z" fill="${N.snowHi}"/>` +
        // a little ladder and a ground box
        `<path d="M${f1(gx - 2.4 * s)} ${f1(gt + 16 * s)} V${f1(T)} ${Array.from({ length: 6 }, (_, i) => `M${f1(gx - 2.4 * s)} ${f1(gt + 18 * s + i * 5 * s)} h${f1(1.4 * s)}`).join(" ")}" stroke="${N.iron}" stroke-width="${f1(0.5 * s)}"/></g>`;
    }
    // snow piled at the foot of the portal
    front += `<path d="M${f1(L - 14 * s)} ${f1(T + 7 * s)} Q${f1(L - 4 * s)} ${f1(T - 4 * s)} ${f1(x - hw - 2 * s)} ${f1(T + 4 * s)} L${f1(x - hw)} ${f1(T + 8 * s)} Z M${f1(x + hw)} ${f1(T + 8 * s)} L${f1(x + hw + 2 * s)} ${f1(T + 4 * s)} Q${f1(R + 4 * s)} ${f1(T - 4 * s)} ${f1(R + 14 * s)} ${f1(T + 7 * s)} Z" fill="${N.snow}"/>`;
    return { back, front };
  };

  // ---------- paths, walls, benches, outdoor trees ----------
  // A trodden path across the snow: a shallow, slightly darker channel with lit far edges and a few prints.
  XK.path = function (pts, wd, r) {
    const L = [], R = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1;
      const t = i / (pts.length - 1), ww = wd * (0.6 + 0.4 * t) * (1 + r.range(-0.08, 0.08));
      L.push([pts[i][0] - (dy / m) * ww, pts[i][1] + (dx / m) * ww * 0.45]); R.push([pts[i][0] + (dy / m) * ww, pts[i][1] - (dx / m) * ww * 0.45]);
    }
    const ring = [...L, ...R.reverse()];
    const d = XK.smoothClosed(ring, 0.5);
    let s = `<g class="n-path"><path d="${d}" fill="#5f749c" opacity=".55"/><path d="${d}" fill="#8095ba" opacity=".5" transform="translate(0 -.8)"/>`;
    s += `<path d="M${f1(R[R.length - 1][0])} ${f1(R[R.length - 1][1])}${XK.smooth(R.slice().reverse().map(([x, y]) => [x, y - 0.6]), 0.5)}" stroke="${N.snowHi}" stroke-width=".9" opacity=".45" fill="none"/>`;
    return s + `</g>`;
  };

  // A low dry-stone wall with snow along it; steps where it meets a path
  XK.wall = function (x1, x2, G, s, r, o = {}) {
    const h = (o.h || 9) * s;
    let st = "";
    for (let row = 0; row < 2; row++) for (let x = x1 + (row ? 3 * s : 0); x < x2 - 2 * s;) {
      const w = r.range(5, 9) * s, y = G - h + row * h * 0.5;
      st += `<rect x="${f1(x)}" y="${f1(y + 0.4 * s)}" width="${f1(Math.min(w, x2 - x) - 0.7 * s)}" height="${f1(h * 0.5 - 0.6 * s)}" rx="${f1(1.6 * s)}" fill="${r.pick(["#4e5874", "#58637f", "#47516b", "#616c88"])}"/>`;
      x += w;
    }
    let o2 = `<g class="n-wall">${XK.castShadow(x1, x2, G, h + 4 * s, 0.6)}<rect x="${f1(x1)}" y="${f1(G - h)}" width="${f1(x2 - x1)}" height="${f1(h)}" rx="${f1(1.5 * s)}" fill="#2b3348"/>${st}`;
    o2 += `<rect x="${f1(x1)}" y="${f1(G - h)}" width="${f1(x2 - x1)}" height="${f1(h)}" fill="url(#nWallShade)"/>`;
    o2 += XK.roofSnowPoly([[x1 - 1 * s, G - h + 0.5 * s], [(x1 + x2) / 2, G - h - 0.3 * s], [x2 + 1 * s, G - h + 0.5 * s]], 3.2 * s, r);
    return o2 + `</g>`;
  };

  // A bench under snow. o.cocoa: an elf sits on it with a mug of hot chocolate, sipping now and then.
  XK.bench = function (x, G, s, r, o = {}) {
    let b = `<g class="n-bench">${XK.castShadow(x - 16 * s, x + 16 * s, G, 14 * s, 0.6)}`;
    b += `<path d="M${f1(x - 15 * s)} ${f1(G)} v${f1(-9 * s)} M${f1(x + 14 * s)} ${f1(G)} v${f1(-9 * s)} M${f1(x - 13 * s)} ${f1(G - 9 * s)} v${f1(-11 * s)} M${f1(x + 12 * s)} ${f1(G - 9 * s)} v${f1(-11 * s)}" stroke="${N.iron}" stroke-width="${f1(1.6 * s)}" stroke-linecap="round"/>`;
    b += `<rect x="${f1(x - 17 * s)}" y="${f1(G - 10.5 * s)}" width="${f1(33 * s)}" height="${f1(2.6 * s)}" rx="${f1(0.8 * s)}" fill="${N.log}"/><rect x="${f1(x - 16 * s)}" y="${f1(G - 20 * s)}" width="${f1(31 * s)}" height="${f1(2.2 * s)}" rx="${f1(0.8 * s)}" fill="${N.logS}"/><rect x="${f1(x - 16 * s)}" y="${f1(G - 16 * s)}" width="${f1(31 * s)}" height="${f1(2.2 * s)}" rx="${f1(0.8 * s)}" fill="${N.logS}"/>`;
    b += XK.roofSnowPoly([[x - 17.5 * s, G - 20.5 * s], [x + 15.5 * s, G - 20.5 * s]], 2.4 * s, r);
    if (!o.cocoa) b += XK.roofSnowPoly([[x - 17.5 * s, G - 11 * s], [x + 16.5 * s, G - 11 * s]], 2.8 * s, r);
    else {
      b += XK.roofSnowPoly([[x + 4 * s, G - 11 * s], [x + 16.5 * s, G - 11 * s]], 2.6 * s, r);
      b += `<g transform="translate(${f1(x - 6 * s)} ${f1(G - 10.5 * s)}) scale(${f2(s * 0.92)})">${XK.cocoaElf()}</g>`;
    }
    return b + `</g>`;
  };

  // An elf sitting with a mug of cocoa: legs swinging a little, the mug lifted to sip, steam curling off it
  XK.cocoaElf = function () {
    return `<g class="n-cocoa">
      <g class="n-swing"><path d="M-2 -1 Q1 3 0 9" stroke="${N.red}" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M-2.4 9 q2.4 -1.6 5.8 -.2 q2 .2 2.2 -1.8 q1.4 1.2 0 3.2 q-3 1.2 -8 -1.2 Z" fill="${N.greenD}"/></g>
      <g class="n-swing2"><path d="M3 -1 Q6 3 5 9" stroke="${N.red}" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M2.6 9 q2.4 -1.6 5.8 -.2 q2 .2 2.2 -1.8 q1.4 1.2 0 3.2 q-3 1.2 -8 -1.2 Z" fill="${N.greenD}"/></g>
      <path d="M-5.5 -14 Q-7 -6 -6.8 0 L7 0 Q7 -6 5.5 -14 Q0 -16 -5.5 -14 Z" fill="${N.green}"/><path d="M-2 -15 Q-6 -12 -6.8 0 L-4.6 0 Q-5 -8 -2 -15 Z" fill="#000" opacity=".2"/>
      <path d="M-5.6 -14.4 Q0 -11 5.6 -14.4 L4 -16 Q0 -14 -4 -16 Z" fill="${N.cream}"/>
      <path d="M-6 -2 h13" stroke="${N.logD}" stroke-width="2"/>
      <circle cx="0" cy="-19.6" r="5" fill="${N.skin}"/><path d="M-5 -19.6 A5 5 0 0 0 -1.6 -14.9 Q-4.4 -17 -5 -19.6 Z" fill="${N.skinS}" opacity=".6"/>
      <path d="M4.2 -20 L8.6 -22.6 L5 -18 Z" fill="${N.skin}"/><path d="M-4.2 -20 L-8.6 -22.6 L-5 -18 Z" fill="${N.skinS}"/>
      <circle cx="2.6" cy="-18" r="1.2" fill="${N.cheek}" opacity=".7"/>
      <g class="n-blink"><path d="M.8 -20.4 q1 -.8 2 0 M-2.8 -20.4 q1 -.8 2 0" stroke="${N.ink}" stroke-width=".7" fill="none" stroke-linecap="round"/></g>
      <path d="M-5.6 -22 Q-5 -28 -1 -31 Q3 -34 8 -30 Q6 -28 5 -26 Q4.6 -24 5.6 -22 Z" fill="${N.navy}"/><circle cx="8.6" cy="-29.6" r="1.8" fill="${N.cream}"/>
      <rect x="-6.2" y="-23.6" width="12.4" height="3" rx="1.5" fill="${N.cream}"/>
      <path d="M-5 -8 Q-8 -4 -4 -2" stroke="${N.green}" stroke-width="2.8" stroke-linecap="round" fill="none"/>
      <g class="n-sip" style="transform-origin:4px -9px">
        <path d="M4 -9 Q8 -10 8.6 -14" stroke="${N.green}" stroke-width="2.8" stroke-linecap="round" fill="none"/>
        <g transform="translate(9 -16)"><rect x="-2.6" y="-3.4" width="5.2" height="5.6" rx="1.2" fill="${N.red}"/><path d="M2.6 -2.4 q2.2 0 2.2 1.8 q0 1.8 -2.2 1.8" stroke="${N.red}" stroke-width="1" fill="none"/><rect x="-2.6" y="-3.4" width="5.2" height="1.4" rx=".6" fill="#5a3324"/><rect x="-2.6" y="-1.6" width="1.6" height="3.8" fill="#000" opacity=".2"/>
          <g class="n-steamcup">${[0, 1, 2].map((i) => `<path class="n-wisp n-wisp${i}" d="M${-1 + i * 1.2} -4 q-1.6 -2.4 0 -4.4 q1.4 -2 0 -4" stroke="#dfe7f3" stroke-width=".8" fill="none" stroke-linecap="round"/>`).join("")}</g></g>
        <circle cx="8.4" cy="-13.6" r="1.6" fill="${N.skin}"/>
      </g>
    </g>`;
  };

  // A small outdoor pine decorated with a few warm bulbs and red bows, its light on the snow
  XK.xtree = function (x, G, s, r) {
    const h = 46 * s;
    let t = `<g class="n-xtree">${XK.castShadow(x - 10 * s, x + 10 * s, G, h, 0.6)}${XK.pool(x, G + 2 * s, 18 * s, 3 * s, 0.7)}`;
    t += XK.pine(x, G, h, { r, fill: N.pine, lit: N.pineHi, snow: N.snow, snowOp: 0.85, tiers: 4 });
    for (let i = 0; i < 9; i++) {
      const u = r.range(0.12, 0.85), lx = x + r.range(-1, 1) * h * 0.3 * (1 - u), ly = G - 4 * s - u * h * 0.82, c = r.pick(WARM);
      t += `<g class="xk-bulb" style="animation-duration:${f2(r.range(2, 6))}s;animation-delay:${f2(-r.range(0, 6))}s"><circle cx="${f1(lx)}" cy="${f1(ly)}" r="${f1(3.4 * s)}" fill="${c}" opacity=".3"/><circle cx="${f1(lx)}" cy="${f1(ly)}" r="${f1(0.9 * s)}" fill="${c}"/></g>`;
    }
    [[-0.18, 0.35], [0.2, 0.55]].forEach(([dx, u]) => { const bx = x + dx * h, by = G - u * h; t += `<path d="M${f1(bx)} ${f1(by)} l${f1(-2.4 * s)} ${f1(-1.6 * s)} v${f1(3.2 * s)} Z M${f1(bx)} ${f1(by)} l${f1(2.4 * s)} ${f1(-1.6 * s)} v${f1(3.2 * s)} Z M${f1(bx)} ${f1(by)} l${f1(-1 * s)} ${f1(3 * s)} M${f1(bx)} ${f1(by)} l${f1(1 * s)} ${f1(3 * s)}" fill="${N.red}" stroke="${N.red}" stroke-width="${f1(0.7 * s)}"/>`; });
    t += `<circle cx="${f1(x)}" cy="${f1(G - h - 1)}" r="${f1(1.6 * s)}" fill="#ffe08a"/><circle cx="${f1(x)}" cy="${f1(G - h - 1)}" r="${f1(6 * s)}" fill="url(#nStarGlow)" opacity=".6"/>`;
    return t + `</g>`;
  };

  // A wheelbarrow of presents left by the workshop wall (a small story: someone is coming back for it)
  XK.barrow = function (x, G, s) {
    return `<g class="n-barrow" transform="translate(${f1(x)} ${f1(G)}) scale(${f2(s)})"><ellipse cx="-2" cy=".8" rx="14" ry="1.8" fill="#06101f" opacity=".38"/>
      <path d="M-12 -6 L8 -6 L10 -13 L-14 -13 Z" fill="${N.redS}"/><path d="M-14 -13 L10 -13 L9.4 -11.4 L-13.4 -11.4 Z" fill="${N.red}"/>
      <rect x="-11" y="-21" width="8" height="8" rx=".8" fill="${N.green}"/><rect x="-7.8" y="-21" width="1.6" height="8" fill="${N.gold}"/><rect x="-2" y="-19" width="7" height="6" rx=".8" fill="${N.cream}"/><rect x=".8" y="-19" width="1.4" height="6" fill="${N.red}"/>
      <path d="M-11.4 -21.2 q4 -1.6 8.4 0 M-2.4 -19.2 q3.6 -1.4 7.6 0" stroke="${N.snowHi}" stroke-width="1.4" stroke-linecap="round"/>
      <circle cx="8" cy="-3.4" r="3.2" fill="none" stroke="${N.iron}" stroke-width="1.4"/><path d="M-12 -6 L-18 -2 M-10 -6 L-11 0" stroke="${N.logS}" stroke-width="1.4" stroke-linecap="round"/></g>`;
  };

  // ---------- characters ----------
  // An elf hauling a present far too big for them: leaning back, small quick steps, stopping to adjust it.
  XK.haulElf = function (pal) {
    return `<g class="n-elf n-hauler">
      <ellipse cx="0" cy=".6" rx="12" ry="1.6" fill="#06101f" opacity=".38"/>
      <g class="n-legL"><path d="M-2 -11 V-3" stroke="${pal.leg}" stroke-width="3" stroke-linecap="round"/><path d="M-4.4 -1.6 q2 -2.4 5.4 -1 q2.4 .2 2.8 -2 q1.6 1.2 .2 3.6 q-3 1.4 -8.4 -.6 Z" fill="${N.greenD}"/></g>
      <g class="n-legR"><path d="M2 -11 V-3" stroke="${pal.leg}" stroke-width="3" stroke-linecap="round"/><path d="M-.4 -1.6 q2 -2.4 5.4 -1 q2.4 .2 2.8 -2 q1.6 1.2 .2 3.6 q-3 1.4 -8.4 -.6 Z" fill="${N.greenD}"/></g>
      <g class="n-strain"><g transform="rotate(-6 0 -12)">
        <path d="M-5.5 -24 Q-7 -16 -7.4 -10 L7.4 -10 Q7 -16 5.5 -24 Q0 -26 -5.5 -24 Z" fill="${pal.tunic}"/><path d="M-2 -25 Q-6 -22 -7.4 -10 L-5 -9.6 Q-5 -18 -2 -25 Z" fill="#000" opacity=".22"/>
        <rect x="-6.6" y="-15" width="13.2" height="2.2" fill="${N.logD}"/>
        <circle cx="-.6" cy="-29.6" r="5" fill="${N.skin}"/><path d="M3.6 -30 L8 -32.6 L4.4 -28 Z" fill="${N.skin}"/><path d="M-4.8 -30 L-9.2 -32.6 L-5.6 -28 Z" fill="${N.skinS}"/>
        <path d="M.6 -30.6 l1.6 .6 M-2.6 -30.6 l-1.4 .6" stroke="${N.ink}" stroke-width=".8" stroke-linecap="round"/><path d="M-1.8 -27.2 q1.2 -.8 2.4 0" stroke="${N.ink}" stroke-width=".6" fill="none"/>
        <circle cx="2.4" cy="-28" r="1.2" fill="${N.cheek}" opacity=".9"/>
        <path d="M-6.2 -32 Q-6 -38 -2 -41 Q2 -44 6 -42 Q4 -39 3.4 -36 Q3 -34 4.6 -32 Z" fill="${pal.hat}"/><circle cx="6.4" cy="-41.6" r="1.8" fill="${N.gold}"/>
        <rect x="-6.8" y="-33.6" width="12.4" height="3" rx="1.5" fill="${N.cream}"/>
        <g class="n-sweat"><path d="M5.6 -34 q.8 1.4 0 2 q-.8 -.6 0 -2 Z" fill="#cfe2fa"/></g>
      </g></g>
      <g class="n-bigbox"><g transform="translate(5 -12)">
        <rect x="0" y="-26" width="26" height="24" rx="1.6" fill="${pal.box}"/><rect x="0" y="-26" width="8" height="24" fill="#000" opacity=".22"/><rect x="11.5" y="-26" width="3" height="24" fill="${N.gold}"/><rect x="0" y="-15.5" width="26" height="3" fill="${N.gold}"/>
        <path d="M13 -26 q-6 -7 -8.4 -2 q1.8 2.4 8.4 2 q6 -7 8.4 -2 q-1.8 2.4 -8.4 2" fill="${N.gold}"/><path d="M-.5 -25.6 q13.5 -3.6 27 0" stroke="${N.snowHi}" stroke-width="1.6" stroke-linecap="round"/>
        <circle cx="0" cy="-8" r="1.7" fill="${N.skin}"/><circle cx="1" cy="-18" r="1.7" fill="${N.skin}"/>
      </g></g>
    </g>`;
  };

  // Santa at the workshop door: steps out, checks his pocket watch, nods, waves, goes back in
  const santa0 = XK.santa;
  XK.santa4 = function (x, G, s) {
    const base = santa0(0, 0, 1);
    // swap the waving arm for one that can check a watch, keeping the wave
    const watch = `<g class="n-watcharm" style="transform-origin:-9px -25px"><path d="M-9 -25 Q-14 -19 -12 -13" stroke="${N.redS}" stroke-width="4.4" stroke-linecap="round" fill="none"/><circle cx="-12" cy="-12" r="2.2" fill="${N.snow}"/></g>` +
      `<g class="n-watch"><path d="M-6.8 -24 q2 2 1.6 5" stroke="${N.gold}" stroke-width=".6" fill="none"/><circle cx="-5.4" cy="-18.4" r="2.2" fill="${N.gold}"/><circle cx="-5.4" cy="-18.4" r="1.5" fill="#fff6dc"/><path d="M-5.4 -18.4 v-1.1 M-5.4 -18.4 h.8" stroke="${N.ink}" stroke-width=".35"/></g>`;
    return `<g transform="translate(${f1(x)} ${f1(G)}) scale(${f2(s)})"><g class="n-santa4">${base.replace(/<path d="M-9 -25 Q-14 -19 -12 -13"[^>]*\/>/, "").replace(/<path d="M-15 -16 h6 v9[^>]*\/>/, "").replace('class="n-santa"', 'class="n-santa"').replace(/<\/g>\s*$/, watch + "</g>")}</g></g>`;
  };

  // The snowman for V4: his hat can blow off in a gust and land beside him; he wiggles and it's back
  XK.snowman4 = function (x, G, s) {
    return XK.snowman(x, G, s).replace('<g class="n-tophat">', '<g class="n-hatfly"><g class="n-tophat">').replace(/(<circle cx="3" cy="-46" r="1.4"[^>]*\/><\/g>)/, "$1</g>");
  };

  // An elf who slips on the ice mid-walk: feet out, a bump, sits a moment, gets up, carries on
  XK.slipElf = function (pal) {
    return `<g class="n-slipper">${XK.elf("gift", 1, pal)}<g class="n-stars">${[0, 1, 2].map((i) => `<path d="M${-4 + i * 4} ${-44 - (i % 2) * 2} l.8 1.6 1.7 .2 -1.3 1.1 .4 1.7 -1.6 -.9 -1.6 .9 .4 -1.7 -1.3 -1.1 1.7 -.2 Z" fill="#ffe08a"/>`).join("")}</g></g>`;
  };
})();

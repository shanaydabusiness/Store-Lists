/* Concept 3 · North Pole Village
   A living miniature village at dusk, drawn in one storybook style: soft two-tone shading (light from the
   upper left), rounded shapes, chunky snow, warm windows. The title sits in the quiet sky on the left;
   the village lives on the right and along a strip of snow where the train runs and the elves walk. */
(function () {
  const { rng, f1, f2 } = XK;
  const C = {
    snow: "#f5f6ff", snowS: "#cdd0f4", snowD: "#a9abdf",
    red: "#c9483f", redS: "#97302b", green: "#2f7d5d", greenS: "#21604a", greenD: "#174634",
    cream: "#f4e7cb", creamS: "#d8c49f", wood: "#8c5b3d", woodS: "#6a412b", woodD: "#4d2e1f",
    roof: "#3a4f77", roofS: "#2b3c5f", plum: "#5d3f72", plumS: "#47305a",
    win: "#ffd56e", winHot: "#fff3c4", gold: "#eab64c", goldS: "#b9852c", skin: "#f3c6a3", cheek: "#ee9a8a", ink: "#2a2340",
  };
  const bulbsCol = ["#ff7a6e", "#ffd36a", "#7fe3b5", "#86c5ff", "#ffb0e0"];

  // ---------- Shared bits ----------
  // Snow lying on a gable roof: follows both slopes, lumpy on top, rounded dollops over the eaves.
  function roofSnow(L, R, px, py, ey, t, r) {
    const up = [], n = 9;
    for (let i = 0; i <= n; i++) { const u = i / n; up.push([L + (px - L) * u, ey + (py - ey) * u - t * (0.75 + r.range(0, 0.45))]); }
    for (let i = 1; i <= n; i++) { const u = i / n; up.push([px + (R - px) * u, py + (ey - py) * u - t * (0.75 + r.range(0, 0.45))]); }
    const pts = [[L - t * 0.5, ey + t * 0.2], ...up, [R + t * 0.5, ey + t * 0.2], [R + t * 0.1, ey + t * 0.9], [R - t * 0.6, ey + t * 0.5], [px, py + t * 0.45], [L + t * 0.6, ey + t * 0.5], [L - t * 0.1, ey + t * 0.9]];
    const d = XK.smoothClosed(pts, 0.7);
    return `<path d="${d}" fill="${C.snowS}" transform="translate(0 ${f1(t * 0.28)})"/><path d="${d}" fill="${C.snow}"/>`;
  }
  // A flat snow lump on a ledge (window box, sign, chimney)
  function ledge(x, y, w, t, r) {
    const pts = [[x - 1.5, y + 1], [x, y - t * 0.6], [x + w * 0.3, y - t * r.range(0.9, 1.2)], [x + w * 0.65, y - t * r.range(0.8, 1.15)], [x + w, y - t * 0.6], [x + w + 1.5, y + 1], [x + w * 0.5, y + t * 0.35]];
    const d = XK.smoothClosed(pts, 0.8);
    return `<path d="${d}" fill="${C.snowS}" transform="translate(0 ${f1(t * 0.3)})"/><path d="${d}" fill="${C.snow}"/>`;
  }
  function win(x, y, w, h, r, cross = true) {
    const fl = r() < 0.5 ? ` class="np-flicker" style="animation-duration:${f2(r.range(4, 9))}s;animation-delay:${f2(-r.range(0, 9))}s"` : "";
    return `<circle cx="${f1(x + w / 2)}" cy="${f1(y + h / 2)}" r="${f1(Math.max(w, h) * 1.3)}" fill="url(#npGlow)" opacity=".8"/>` +
      `<path d="M${f1(x)} ${f1(y + h)} V${f1(y + w / 2)} A${f1(w / 2)} ${f1(w / 2)} 0 0 1 ${f1(x + w)} ${f1(y + w / 2)} V${f1(y + h)} Z" fill="url(#npPane)"${fl}/>` +
      (cross ? `<path d="M${f1(x + w / 2)} ${f1(y + 1)} V${f1(y + h)} M${f1(x)} ${f1(y + h * 0.58)} H${f1(x + w)}" stroke="${C.woodD}" stroke-width="${f1(Math.max(0.8, w * 0.09))}" opacity=".75"/>` : "") +
      `<rect x="${f1(x - 1)}" y="${f1(y + h - 0.5)}" width="${f1(w + 2)}" height="${f1(Math.max(1.6, w * 0.16))}" rx=".8" fill="${C.woodS}"/>`;
  }
  function smoke(x, y, r, s = 1) { return XK.smoke(x, y, { seed: Math.floor(r() * 1e6), puffs: 5, color: "#d9d6f2", scale: s }); }

  // ---------- Buildings ----------
  function house(x, G, s, r, o = {}) {
    const w = 62 * s, h = 40 * s, L = x - w / 2, R = x + w / 2, top = G - h, py = top - 34 * s, ov = 8 * s;
    const wall = o.wall || C.cream, wallS = o.wallS || C.creamS, roof = o.roof || C.roof, roofS = o.roofS || C.roofS;
    let s_ = `<g class="np-house">`;
    if (o.chimney !== false) {
      const cx = x + w * 0.22, ct = py + 14 * s;
      s_ += `<rect x="${f1(cx)}" y="${f1(ct)}" width="${f1(9 * s)}" height="${f1(22 * s)}" fill="${C.redS}"/><rect x="${f1(cx - 1.5 * s)}" y="${f1(ct - 2 * s)}" width="${f1(12 * s)}" height="${f1(4 * s)}" rx="${f1(s)}" fill="${C.red}"/>`;
      s_ += ledge(cx - 1.5 * s, ct - 2 * s, 12 * s, 3.4 * s, r) + smoke(cx + 4.5 * s, ct - 5 * s, r, s);
    }
    s_ += `<rect x="${f1(L)}" y="${f1(top)}" width="${f1(w)}" height="${f1(h)}" fill="${wall}"/><rect x="${f1(R - w * 0.22)}" y="${f1(top)}" width="${f1(w * 0.22)}" height="${f1(h)}" fill="${wallS}"/>`;
    s_ += `<path d="M${f1(L - ov)} ${f1(top + 3 * s)} L${f1(x)} ${f1(py)} L${f1(R + ov)} ${f1(top + 3 * s)} L${f1(R + ov - 3 * s)} ${f1(top + 6 * s)} L${f1(x)} ${f1(py + 6 * s)} L${f1(L - ov + 3 * s)} ${f1(top + 6 * s)} Z" fill="${roof}"/>`;
    s_ += `<path d="M${f1(x)} ${f1(py)} L${f1(R + ov)} ${f1(top + 3 * s)} L${f1(R + ov - 3 * s)} ${f1(top + 6 * s)} L${f1(x)} ${f1(py + 6 * s)} Z" fill="${roofS}"/>`;
    s_ += `<path d="M${f1(x - w * 0.36)} ${f1(top + 2)} L${f1(x)} ${f1(py + 7 * s)} L${f1(x + w * 0.36)} ${f1(top + 2)} Z" fill="${wall}"/>`;
    s_ += win(x - 4 * s, py + 15 * s, 8 * s, 10 * s, r, false);
    s_ += roofSnow(L - ov, R + ov, x, py, top + 3 * s, 6.5 * s, r);
    // door with wreath, windows with snowy boxes
    s_ += `<path d="M${f1(x - 7 * s)} ${f1(G)} V${f1(G - 17 * s)} A${f1(7 * s)} ${f1(7 * s)} 0 0 1 ${f1(x + 7 * s)} ${f1(G - 17 * s)} V${f1(G)} Z" fill="${o.door || C.green}"/><circle cx="${f1(x + 4 * s)}" cy="${f1(G - 9 * s)}" r="${f1(0.9 * s)}" fill="${C.gold}"/>`;
    s_ += `<circle cx="${f1(x)}" cy="${f1(G - 17 * s)}" r="${f1(4.2 * s)}" fill="none" stroke="${C.greenS}" stroke-width="${f1(2.2 * s)}"/><circle cx="${f1(x)}" cy="${f1(G - 13 * s)}" r="${f1(1.2 * s)}" fill="${C.red}"/>`;
    [-1, 1].forEach((d) => { const wx = x + d * w * 0.3 - 5 * s; s_ += win(wx, top + 10 * s, 10 * s, 13 * s, r); s_ += ledge(wx - 1.5 * s, top + 24 * s, 13 * s, 2.6 * s, r); });
    if (o.lights) s_ += XK.strand({ x1: L - ov + 4 * s, y1: top + 5 * s, x2: R + ov - 4 * s, y2: top + 5 * s, sag: 2 * s, gap: 7 * s, seed: Math.floor(r() * 999), colors: bulbsCol, wire: "#2a2a44", bulb: 1.3 * s, glow: 4.5 * s });
    s_ += `<ellipse cx="${f1(x)}" cy="${f1(G + 1)}" rx="${f1(w * 0.75)}" ry="${f1(4 * s)}" fill="${C.snow}"/>`;
    return s_ + `</g>`;
  }

  function workshop(x, G, s, r) {
    const w = 168 * s, h = 64 * s, L = x - w / 2, R = x + w / 2, top = G - h, ov = 10 * s, py = top - 40 * s;
    let o = `<g class="np-workshop">`;
    // chimneys
    [[x - w * 0.32, py + 22 * s], [x + w * 0.3, py + 20 * s]].forEach(([cx, ct], i) => {
      o += `<rect x="${f1(cx)}" y="${f1(ct)}" width="${f1(12 * s)}" height="${f1(30 * s)}" fill="${C.redS}"/><path d="M${f1(cx)} ${f1(ct + 8 * s)} h${f1(12 * s)} M${f1(cx)} ${f1(ct + 16 * s)} h${f1(12 * s)}" stroke="#7a2520" stroke-width="${f1(0.8 * s)}"/><rect x="${f1(cx - 2 * s)}" y="${f1(ct - 3 * s)}" width="${f1(16 * s)}" height="${f1(5 * s)}" rx="${f1(1.2 * s)}" fill="${C.red}"/>`;
      o += ledge(cx - 2 * s, ct - 3 * s, 16 * s, 4 * s, r) + smoke(cx + 6 * s, ct - 7 * s, r, 1.2 * s);
    });
    // brick body, darker to the right
    o += `<rect x="${f1(L)}" y="${f1(top)}" width="${f1(w)}" height="${f1(h)}" fill="${C.red}"/><rect x="${f1(R - w * 0.18)}" y="${f1(top)}" width="${f1(w * 0.18)}" height="${f1(h)}" fill="${C.redS}"/>`;
    let bricks = "";
    for (let yy = top + 7 * s, row = 0; yy < G - 2; yy += 7 * s, row++) for (let xx = L + (row % 2 ? 6 : 0) * s; xx < R - 8 * s; xx += 22 * s) if (r() < 0.35) bricks += `M${f1(xx)} ${f1(yy)} h${f1(10 * s)}`;
    o += `<path d="${bricks}" stroke="#a8392f" stroke-width="${f1(1.2 * s)}" opacity=".7"/>`;
    // roof: long, with a central gable
    o += `<path d="M${f1(L - ov)} ${f1(top + 4 * s)} L${f1(L + 22 * s)} ${f1(py + 14 * s)} L${f1(R - 22 * s)} ${f1(py + 14 * s)} L${f1(R + ov)} ${f1(top + 4 * s)} Z" fill="${C.roof}"/>`;
    o += `<path d="M${f1(x + 10 * s)} ${f1(py + 14 * s)} L${f1(R - 22 * s)} ${f1(py + 14 * s)} L${f1(R + ov)} ${f1(top + 4 * s)} L${f1(x + 10 * s)} ${f1(top + 4 * s)} Z" fill="${C.roofS}" opacity=".55"/>`;
    // shingles
    let sh = "";
    for (let yy = py + 22 * s; yy < top; yy += 7 * s) sh += `M${f1(L - ov + (yy - py) * 0.4)} ${f1(yy)} H${f1(R + ov - (yy - py) * 0.4)}`;
    o += `<path d="${sh}" stroke="${C.roofS}" stroke-width="${f1(1.1 * s)}" opacity=".8"/>`;
    o += roofSnow(L - ov, R + ov, x, py + 10 * s, top + 4 * s, 7 * s, r).replace(/<path/g, `<path class="np-flat"`);
    // central gable with clock
    const gw = 52 * s, gt = py - 18 * s;
    o += `<path d="M${f1(x - gw / 2)} ${f1(top + 4 * s)} V${f1(py + 14 * s)} L${f1(x)} ${f1(gt)} L${f1(x + gw / 2)} ${f1(py + 14 * s)} V${f1(top + 4 * s)} Z" fill="${C.cream}"/><path d="M${f1(x + gw * 0.25)} ${f1(top + 4 * s)} V${f1(py + 6 * s)} L${f1(x + gw / 2)} ${f1(py + 14 * s)} V${f1(top + 4 * s)} Z" fill="${C.creamS}"/>`;
    o += `<path d="M${f1(x - gw / 2 - 7 * s)} ${f1(py + 17 * s)} L${f1(x)} ${f1(gt - 4 * s)} L${f1(x + gw / 2 + 7 * s)} ${f1(py + 17 * s)} L${f1(x + gw / 2 + 4 * s)} ${f1(py + 20 * s)} L${f1(x)} ${f1(gt + 2 * s)} L${f1(x - gw / 2 - 4 * s)} ${f1(py + 20 * s)} Z" fill="${C.plum}"/>`;
    o += roofSnow(x - gw / 2 - 7 * s, x + gw / 2 + 7 * s, x, gt - 4 * s, py + 17 * s, 6 * s, r);
    const cy = py + 18 * s, cr = 10 * s;
    o += `<circle cx="${f1(x)}" cy="${f1(cy)}" r="${f1(cr + 2 * s)}" fill="${C.goldS}"/><circle cx="${f1(x)}" cy="${f1(cy)}" r="${f1(cr)}" fill="#fff8e6"/>`;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; o += `<circle cx="${f1(x + Math.cos(a) * cr * 0.8)}" cy="${f1(cy + Math.sin(a) * cr * 0.8)}" r="${f1(0.7 * s)}" fill="${C.ink}"/>`; }
    o += `<g class="np-hand-h" style="transform-origin:${f1(x)}px ${f1(cy)}px"><path d="M${f1(x)} ${f1(cy)} V${f1(cy - cr * 0.5)}" stroke="${C.ink}" stroke-width="${f1(1.6 * s)}" stroke-linecap="round"/></g><g class="np-hand-m" style="transform-origin:${f1(x)}px ${f1(cy)}px"><path d="M${f1(x)} ${f1(cy)} V${f1(cy - cr * 0.78)}" stroke="${C.ink}" stroke-width="${f1(1 * s)}" stroke-linecap="round"/></g><circle cx="${f1(x)}" cy="${f1(cy)}" r="${f1(1.2 * s)}" fill="${C.ink}"/>`;
    // upper windows
    for (let i = 0; i < 6; i++) { if (i === 2 || i === 3) continue; const wx = L + 14 * s + i * ((w - 28 * s) / 6) + 2 * s; o += win(wx, top + 8 * s, 11 * s, 14 * s, r); o += ledge(wx - 1.5 * s, top + 23 * s, 14 * s, 2.6 * s, r); }
    // big open doors spilling light
    const dw = 36 * s, dh = 30 * s;
    o += `<ellipse cx="${f1(x)}" cy="${f1(G)}" rx="${f1(dw * 1.4)}" ry="${f1(10 * s)}" fill="url(#npGlow)"/>`;
    o += `<path d="M${f1(x - dw / 2)} ${f1(G)} V${f1(G - dh + dw / 2)} A${f1(dw / 2)} ${f1(dw / 2)} 0 0 1 ${f1(x + dw / 2)} ${f1(G - dh + dw / 2)} V${f1(G)} Z" fill="url(#npDoor)"/>`;
    o += `<path d="M${f1(x - dw / 2)} ${f1(G)} V${f1(G - dh + dw / 2)} A${f1(dw / 2)} ${f1(dw / 2)} 0 0 1 ${f1(x + dw / 2)} ${f1(G - dh + dw / 2)} V${f1(G)}" fill="none" stroke="${C.woodD}" stroke-width="${f1(3 * s)}"/>`;
    o += `<path d="M${f1(x - dw / 2 - 9 * s)} ${f1(G)} V${f1(G - dh + 6 * s)} L${f1(x - dw / 2)} ${f1(G - dh + 3 * s)} V${f1(G)} Z" fill="${C.green}"/><path d="M${f1(x + dw / 2 + 9 * s)} ${f1(G)} V${f1(G - dh + 6 * s)} L${f1(x + dw / 2)} ${f1(G - dh + 3 * s)} V${f1(G)} Z" fill="${C.greenS}"/>`;
    // sign
    const sw = 70 * s, sy = top + 4 * s;
    o += `<rect x="${f1(x - sw / 2)}" y="${f1(sy)}" width="${f1(sw)}" height="${f1(14 * s)}" rx="${f1(3 * s)}" fill="${C.green}" stroke="${C.gold}" stroke-width="${f1(1.2 * s)}"/>`;
    o += `<text x="${f1(x)}" y="${f1(sy + 10.2 * s)}" text-anchor="middle" font-family="Fredoka, ui-rounded, system-ui, sans-serif" font-weight="600" font-size="${f1(8.4 * s)}" fill="${C.cream}" letter-spacing=".04em">STORE LISTS CO.</text>`;
    o += ledge(x - sw / 2 - 1, sy, sw + 2, 3 * s, r);
    o += XK.strand({ x1: L - ov + 6 * s, y1: top + 6 * s, x2: x - gw / 2 - 2 * s, y2: top + 6 * s, sag: 3 * s, gap: 8 * s, seed: Math.floor(r() * 999), colors: bulbsCol, wire: "#2a2a44", bulb: 1.4 * s, glow: 5 * s });
    o += XK.strand({ x1: x + gw / 2 + 2 * s, y1: top + 6 * s, x2: R + ov - 6 * s, y2: top + 6 * s, sag: 3 * s, gap: 8 * s, seed: Math.floor(r() * 999), colors: bulbsCol, wire: "#2a2a44", bulb: 1.4 * s, glow: 5 * s });
    o += `<ellipse cx="${f1(x)}" cy="${f1(G + 1.5)}" rx="${f1(w * 0.62)}" ry="${f1(5 * s)}" fill="${C.snow}"/>`;
    return o + `</g>`;
  }

  function tree(x, G, s, r) {
    const h = 118 * s, tiers = 4, id = XK.id("tr");
    let o = `<g class="np-tree np-hot">`;
    o += `<rect x="${f1(x - 4 * s)}" y="${f1(G - 12 * s)}" width="${f1(8 * s)}" height="${f1(12 * s)}" fill="${C.woodS}"/>`;
    const lights = [], orns = [];
    for (let i = 0; i < tiers; i++) {
      const t = i / tiers, yb = G - 10 * s - (h - 22 * s) * t * 0.92, hw = 44 * s * (1 - t * 0.72), th = 38 * s * (1 - t * 0.25), yt = yb - th;
      const scal = 5;
      let body = `M${f1(x)} ${f1(yt)} Q${f1(x + hw * 0.4)} ${f1(yt + th * 0.5)} ${f1(x + hw)} ${f1(yb)}`;
      for (let k = scal; k > 0; k--) { const xa = x - hw + (2 * hw * k) / scal, xb = x - hw + (2 * hw * (k - 1)) / scal; body += ` Q${f1((xa + xb) / 2)} ${f1(yb + 5 * s)} ${f1(xb)} ${f1(yb)}`; }
      body += ` Q${f1(x - hw * 0.4)} ${f1(yt + th * 0.5)} ${f1(x)} ${f1(yt)} Z`;
      o += `<path d="${body}" fill="${C.green}"/>`;
      // shadow side (right), clipped to the tier
      o += `<clipPath id="${id}${i}"><path d="${body}"/></clipPath><rect x="${f1(x + hw * 0.12)}" y="${f1(yt)}" width="${f1(hw)}" height="${f1(th + 6 * s)}" fill="${C.greenS}" clip-path="url(#${id}${i})"/>`;
      // snow tufts on the scallops
      for (let k = 0; k < scal; k++) if (r() < 0.6) { const cx = x - hw + (2 * hw * (k + 0.5)) / scal; o += `<ellipse cx="${f1(cx)}" cy="${f1(yb + 2.4 * s)}" rx="${f1(hw / scal * 0.75)}" ry="${f1(2.2 * s)}" fill="${C.snow}"/>`; }
      // a looping garland of gold beads across the tier
      const gy = yb - th * 0.38;
      o += `<path d="M${f1(x - hw * 0.72)} ${f1(gy - 4 * s)} Q${f1(x)} ${f1(gy + 8 * s)} ${f1(x + hw * 0.72)} ${f1(gy - 2 * s)}" fill="none" stroke="${C.gold}" stroke-width="${f1(1.6 * s)}" stroke-dasharray="${f1(0.1)} ${f1(3 * s)}" stroke-linecap="round"/>`;
      for (let k = 0; k < 4 + (tiers - i); k++) lights.push([x + r.range(-hw * 0.75, hw * 0.75), yb - r.range(3, th * 0.8)]);
      for (let k = 0; k < 2; k++) orns.push([x + r.range(-hw * 0.6, hw * 0.6), yb - r.range(4, th * 0.5)]);
    }
    orns.forEach(([ox, oy], k) => { const c = [C.red, C.gold, "#86c5ff", C.cream][k % 4]; o += `<circle cx="${f1(ox)}" cy="${f1(oy)}" r="${f1(3 * s)}" fill="${c}"/><circle cx="${f1(ox - 1 * s)}" cy="${f1(oy - 1 * s)}" r="${f1(1 * s)}" fill="#fff" opacity=".7"/>`; });
    lights.forEach(([lx, ly], k) => {
      const c = bulbsCol[k % bulbsCol.length];
      o += `<g class="xk-bulb" style="animation-duration:${f2(r.range(1.8, 5.5))}s;animation-delay:${f2(-r.range(0, 5))}s"><circle cx="${f1(lx)}" cy="${f1(ly)}" r="${f1(4.5 * s)}" fill="${c}" opacity=".3"/><circle cx="${f1(lx)}" cy="${f1(ly)}" r="${f1(1.5 * s)}" fill="${c}"/></g>`;
    });
    // star
    const sy = G - h - 2 * s;
    let star = "";
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = (i % 2 ? 4 : 10) * s; star += `${i ? "L" : "M"}${f1(x + Math.cos(a) * rr)} ${f1(sy + Math.sin(a) * rr)} `; }
    o += `<g class="np-star" style="transform-origin:${f1(x)}px ${f1(sy)}px"><circle cx="${f1(x)}" cy="${f1(sy)}" r="${f1(26 * s)}" fill="url(#npStarGlow)"/><path d="${star}Z" fill="#ffe28a" stroke="${C.goldS}" stroke-width="${f1(0.8 * s)}" stroke-linejoin="round"/></g>`;
    // presents
    [[-26, 13, 12, C.red, C.gold], [-12, 10, 9, "#3f6fb5", C.cream], [14, 15, 11, C.cream, C.red], [28, 9, 8, C.plum, C.gold]].forEach(([dx, bw, bh, c, rb]) => {
      const bx = x + dx * s - (bw * s) / 2, by = G - bh * s;
      o += `<rect x="${f1(bx)}" y="${f1(by)}" width="${f1(bw * s)}" height="${f1(bh * s)}" rx="${f1(1 * s)}" fill="${c}"/><rect x="${f1(bx + bw * s * 0.62)}" y="${f1(by)}" width="${f1(bw * s * 0.38)}" height="${f1(bh * s)}" fill="#000" opacity=".14"/>`;
      o += `<rect x="${f1(bx + bw * s / 2 - 1 * s)}" y="${f1(by)}" width="${f1(2 * s)}" height="${f1(bh * s)}" fill="${rb}"/><path d="M${f1(bx + bw * s / 2)} ${f1(by)} q${f1(-4 * s)} ${f1(-5 * s)} ${f1(-5 * s)} ${f1(-1 * s)} q${f1(1 * s)} ${f1(2 * s)} ${f1(5 * s)} ${f1(1 * s)} q${f1(4 * s)} ${f1(-5 * s)} ${f1(5 * s)} ${f1(-1 * s)} q${f1(-1 * s)} ${f1(2 * s)} ${f1(-5 * s)} ${f1(1 * s)}" fill="${rb}"/>`;
    });
    o += `<ellipse cx="${f1(x)}" cy="${f1(G + 1)}" rx="${f1(52 * s)}" ry="${f1(4 * s)}" fill="${C.snow}"/>`;
    return o + `</g>`;
  }

  function stable(x, G, s, r) {
    const w = 64 * s, h = 34 * s, L = x - w / 2, R = x + w / 2, top = G - h;
    let o = `<g class="np-stable">`;
    o += `<rect x="${f1(L)}" y="${f1(top)}" width="${f1(w)}" height="${f1(h)}" fill="${C.wood}"/><rect x="${f1(R - w * 0.2)}" y="${f1(top)}" width="${f1(w * 0.2)}" height="${f1(h)}" fill="${C.woodS}"/>`;
    let pl = ""; for (let xx = L + 6 * s; xx < R; xx += 6 * s) pl += `M${f1(xx)} ${f1(top)} V${f1(G)}`;
    o += `<path d="${pl}" stroke="${C.woodD}" stroke-width="${f1(0.7 * s)}" opacity=".5"/>`;
    // gambrel roof
    const p = [[L - 6 * s, top + 3 * s], [L + 4 * s, top - 14 * s], [x, top - 24 * s], [R - 4 * s, top - 14 * s], [R + 6 * s, top + 3 * s]];
    o += `<path d="M${p.map((q) => `${f1(q[0])} ${f1(q[1])}`).join(" L")} Z" fill="${C.plum}"/><path d="M${f1(x)} ${f1(top - 24 * s)} L${f1(R - 4 * s)} ${f1(top - 14 * s)} L${f1(R + 6 * s)} ${f1(top + 3 * s)} L${f1(x)} ${f1(top + 3 * s)} Z" fill="${C.plumS}"/>`;
    o += roofSnow(L - 6 * s, R + 6 * s, x, top - 24 * s, top + 3 * s, 6 * s, r);
    // hay loft and door
    o += `<rect x="${f1(x - 6 * s)}" y="${f1(top - 11 * s)}" width="${f1(12 * s)}" height="${f1(9 * s)}" fill="${C.woodD}"/><path d="M${f1(x - 5 * s)} ${f1(top - 3 * s)} q${f1(2 * s)} ${f1(-4 * s)} ${f1(4 * s)} 0 q${f1(2 * s)} ${f1(-5 * s)} ${f1(5 * s)} 0" fill="${C.gold}"/>`;
    o += `<rect x="${f1(x - 11 * s)}" y="${f1(G - 22 * s)}" width="${f1(22 * s)}" height="${f1(22 * s)}" fill="${C.red}"/><path d="M${f1(x - 11 * s)} ${f1(G - 22 * s)} L${f1(x + 11 * s)} ${f1(G)} M${f1(x + 11 * s)} ${f1(G - 22 * s)} L${f1(x - 11 * s)} ${f1(G)}" stroke="${C.cream}" stroke-width="${f1(2 * s)}"/><rect x="${f1(x - 11 * s)}" y="${f1(G - 22 * s)}" width="${f1(22 * s)}" height="${f1(22 * s)}" fill="none" stroke="${C.cream}" stroke-width="${f1(2 * s)}"/>`;
    o += `<g class="np-lantern" style="animation-duration:4.7s"><circle cx="${f1(R - 6 * s)}" cy="${f1(top + 9 * s)}" r="${f1(9 * s)}" fill="url(#npGlow)"/><rect x="${f1(R - 8 * s)}" y="${f1(top + 6 * s)}" width="${f1(4 * s)}" height="${f1(6 * s)}" rx="${f1(1 * s)}" fill="${C.winHot}" stroke="${C.woodD}" stroke-width="${f1(0.6 * s)}"/></g>`;
    return o + `</g>`;
  }

  function fence(x1, x2, G, s) {
    let o = `<g class="np-fence">`;
    for (let x = x1; x <= x2; x += 13 * s) o += `<rect x="${f1(x - 1.5 * s)}" y="${f1(G - 13 * s)}" width="${f1(3 * s)}" height="${f1(14 * s)}" rx="${f1(1 * s)}" fill="${C.creamS}"/><ellipse cx="${f1(x)}" cy="${f1(G - 13 * s)}" rx="${f1(2.4 * s)}" ry="${f1(1.4 * s)}" fill="${C.snow}"/>`;
    o += `<rect x="${f1(x1)}" y="${f1(G - 10 * s)}" width="${f1(x2 - x1)}" height="${f1(2 * s)}" fill="${C.creamS}"/><rect x="${f1(x1)}" y="${f1(G - 5 * s)}" width="${f1(x2 - x1)}" height="${f1(2 * s)}" fill="${C.creamS}"/><rect x="${f1(x1)}" y="${f1(G - 11 * s)}" width="${f1(x2 - x1)}" height="${f1(1 * s)}" fill="${C.snow}"/>`;
    return o + `</g>`;
  }

  // ---------- Characters ----------
  // Reindeer, side view facing right. Grazes now and then, flicks an ear, swishes a tail; each on its own clock.
  function reindeer(x, G, s, r, flip) {
    const d1 = f2(r.range(7, 12)), del = f2(-r.range(0, 10));
    return `<g transform="translate(${f1(x)} ${f1(G)}) scale(${flip ? -s : s} ${s})"><g class="np-deer">
      <ellipse cx="0" cy="1" rx="17" ry="2.6" fill="${C.snowD}" opacity=".5"/>
      <path d="M-12 -16 V-1 M-8 -15 V0 M9 -15 V0 M13 -16 V-1" stroke="${C.woodS}" stroke-width="3" stroke-linecap="round"/>
      <path d="M-12 -1 v1.6 M-8 0 v1.6 M9 0 v1.6 M13 -1 v1.6" stroke="${C.woodD}" stroke-width="3.2" stroke-linecap="round"/>
      <g class="np-tail" style="animation-duration:${f2(r.range(2.2, 3.6))}s;animation-delay:${del}s"><ellipse cx="-17" cy="-24" rx="3" ry="2.2" fill="${C.cream}"/></g>
      <ellipse cx="0" cy="-21" rx="17" ry="8.5" fill="${C.wood}"/>
      <path d="M-14 -17 Q0 -10 14 -17 Q0 -13 -14 -17 Z" fill="#d9b58e"/>
      <ellipse cx="-4" cy="-24" rx="9" ry="3" fill="#a87250" opacity=".6"/>
      <g class="np-graze" style="animation-duration:${d1}s;animation-delay:${del}s;transform-origin:12px -24px">
        <path d="M10 -26 Q15 -36 20 -38 L25 -34 Q19 -30 17 -20 Z" fill="${C.wood}"/>
        <path d="M16 -24 Q18 -30 21 -33" stroke="#d9b58e" stroke-width="2.4" stroke-linecap="round" fill="none"/>
        <ellipse cx="25" cy="-38" rx="6.5" ry="4.6" fill="${C.wood}"/>
        <ellipse cx="30" cy="-36.5" rx="3.4" ry="2.8" fill="#a87250"/>
        <circle cx="32.6" cy="-37" r="1.5" fill="${C.woodD}"/>
        <circle cx="24.5" cy="-39.6" r="1.1" fill="${C.ink}"/><circle cx="24.9" cy="-40" r=".35" fill="#fff"/>
        <g class="np-ear" style="animation-duration:${f2(r.range(4, 7))}s;animation-delay:${f2(-r.range(0, 7))}s;transform-origin:21px -41px"><path d="M21 -41 Q15 -45 13 -42 Q17 -40 21 -40 Z" fill="#a87250"/></g>
        <path d="M22 -42 C21 -48 18 -51 14 -53 M19.5 -47 L15 -46 M17.5 -50 L18 -55 M25 -43 C26 -49 29 -52 33 -54 M27.5 -48 L32 -47.5 M29.5 -51 L29 -56" stroke="#e7d2a6" stroke-width="1.6" stroke-linecap="round" fill="none"/>
        <path d="M16 -30 Q20 -27 24 -30" stroke="${C.red}" stroke-width="2.2" fill="none"/><circle cx="20" cy="-27.4" r="1.6" fill="${C.gold}"/>
      </g></g></g>`;
  }

  // Santa by the workshop door, the list in one hand, waving now and then with the other
  function santa(x, G, s) {
    return `<g transform="translate(${f1(x)} ${f1(G)}) scale(${s})" class="np-santa">
      <ellipse cx="0" cy="0.5" rx="11" ry="2" fill="${C.snowD}" opacity=".6"/>
      <path d="M-6 -1 h5 v-9 h-5 Z M1 -1 h5 v-9 h-5 Z" fill="${C.redS}"/>
      <path d="M-8 0 q0 -3 3 -3 h4 v3 Z M8 0 q0 -3 -3 -3 h-4 v3 Z" fill="#26202e"/>
      <path d="M-11 -9 Q-13 -28 0 -30 Q13 -28 11 -9 Q0 -6 -11 -9 Z" fill="${C.red}"/>
      <path d="M4 -29 Q12 -26 11 -9 Q6 -7.5 3 -8 Q8 -18 4 -29 Z" fill="${C.redS}"/>
      <path d="M-11.4 -10 Q0 -6.2 11.4 -10 L11.2 -7.4 Q0 -3.6 -11.2 -7.4 Z" fill="${C.snow}"/>
      <rect x="-11.6" y="-17" width="23.2" height="3.4" fill="#26202e"/><rect x="-2.4" y="-17.6" width="4.8" height="4.6" rx=".8" fill="none" stroke="${C.gold}" stroke-width="1.2"/>
      <path d="M-1.4 -29 V-8" stroke="${C.snow}" stroke-width="2.6"/>
      <g class="np-wave" style="transform-origin:9px -25px"><path d="M9 -25 Q16 -30 17 -38" stroke="${C.red}" stroke-width="4.4" stroke-linecap="round" fill="none"/><circle cx="17.4" cy="-39.5" r="2.4" fill="${C.snow}"/><circle cx="17.6" cy="-41.8" r="2.1" fill="${C.skin}"/></g>
      <path d="M-9 -25 Q-14 -19 -12 -13" stroke="${C.red}" stroke-width="4.4" stroke-linecap="round" fill="none"/>
      <path d="M-15 -16 h6 v9 q-3 2 -6 0 Z" fill="${C.cream}" stroke="${C.creamS}" stroke-width=".6"/><path d="M-14 -13.5 h4 M-14 -11.5 h4 M-14 -9.5 h3" stroke="${C.ink}" stroke-width=".5" opacity=".5"/>
      <circle cx="0" cy="-35" r="6.2" fill="${C.skin}"/>
      <path d="M-7 -36 Q-8 -22 0 -21 Q8 -22 7 -36 Q4 -31 0 -32 Q-4 -31 -7 -36 Z" fill="#fbfbff"/>
      <path d="M-3.6 -32.6 Q0 -34 3.6 -32.6 Q0 -31 -3.6 -32.6 Z" fill="#e9e9f5"/>
      <circle cx="0" cy="-34.2" r="1.3" fill="${C.cheek}"/>
      <circle cx="-2.4" cy="-36.4" r=".8" fill="${C.ink}"/><circle cx="2.4" cy="-36.4" r=".8" fill="${C.ink}"/>
      <path d="M-4 -38.8 h2.8 M1.2 -38.8 h2.8" stroke="#fff" stroke-width="1.1" stroke-linecap="round"/>
      <path d="M-6.8 -39 Q-6 -48 2 -48 Q9 -47 12 -41 L9 -40 Q5 -44 2 -43 Z" fill="${C.red}"/>
      <rect x="-7.4" y="-41.4" width="14.8" height="3.4" rx="1.7" fill="${C.snow}"/><circle cx="12" cy="-40.2" r="2.4" fill="${C.snow}"/>
    </g>`;
  }

  // An elf: pointed hat with a bell, tunic with a zigzag hem, striped stockings, curled shoes.
  // carry: "gift" in its arms or "sack" over a shoulder. The walk is legs + bob, the trip across is a lane.
  function elf(kind, s, pal) {
    const t = pal.tunic, h = pal.hat, legA = pal.leg;
    const load = kind === "sack"
      ? `<path d="M-4 -26 Q-14 -30 -15 -20 Q-16 -12 -8 -12 Q-2 -13 -3 -20 Z" fill="#a9774c"/><path d="M-10 -26 Q-8 -24 -5 -25" stroke="#6a432b" stroke-width="1" fill="none"/><path d="M-11 -18 q2 -2 4 0" stroke="${C.gold}" stroke-width=".8" fill="none"/>`
      : `<g class="np-box"><rect x="2" y="-24" width="11" height="9" rx="1" fill="${pal.box}"/><rect x="9" y="-24" width="4" height="9" fill="#000" opacity=".15"/><rect x="6.6" y="-24" width="1.8" height="9" fill="${C.gold}"/><path d="M7.5 -24 q-3 -4 -4.4 -1 q1 1.4 4.4 1 q3 -4 4.4 -1 q-1 1.4 -4.4 1" fill="${C.gold}"/></g>`;
    return `<g class="np-elf" transform="scale(${s})">
      <ellipse cx="0" cy="0.6" rx="7" ry="1.4" fill="${C.snowD}" opacity=".55"/>
      <g class="np-legL"><path d="M-2 -11 V-3" stroke="${legA}" stroke-width="3" stroke-linecap="round"/><path d="M-2 -10 V-3" stroke="${C.cream}" stroke-width="3" stroke-dasharray="1.3 1.3"/><path d="M-4.4 -1.6 q2 -2.4 5.4 -1 q2.4 .2 2.8 -2 q1.6 1.2 .2 3.6 q-3 1.4 -8.4 -.6 Z" fill="${C.greenD}"/></g>
      <g class="np-legR"><path d="M2 -11 V-3" stroke="${legA}" stroke-width="3" stroke-linecap="round"/><path d="M2 -10 V-3" stroke="${C.cream}" stroke-width="3" stroke-dasharray="1.3 1.3"/><path d="M-.4 -1.6 q2 -2.4 5.4 -1 q2.4 .2 2.8 -2 q1.6 1.2 .2 3.6 q-3 1.4 -8.4 -.6 Z" fill="${C.greenD}"/></g>
      <g class="np-bodyb">
        ${kind === "sack" ? load : ""}
        <path d="M-5.5 -24 Q-7 -16 -7.4 -10 L-5 -12 L-3 -9.6 L-1 -12 L1 -9.6 L3 -12 L5 -9.6 L7.4 -10 Q7 -16 5.5 -24 Q0 -26 -5.5 -24 Z" fill="${t}"/>
        <path d="M2 -25 Q6 -22 7.4 -10 L5 -9.6 Q5 -18 2 -25 Z" fill="#000" opacity=".16"/>
        <rect x="-6.6" y="-15" width="13.2" height="2.2" fill="${C.woodD}"/><rect x="-1.4" y="-15.4" width="2.8" height="3" rx=".5" fill="none" stroke="${C.gold}" stroke-width=".8"/>
        <path d="M-5.6 -24.4 Q0 -21 5.6 -24.4 L4 -26 Q0 -24 -4 -26 Z" fill="${pal.collar}"/>
        <circle cx="0" cy="-29.6" r="5" fill="${C.skin}"/>
        <path d="M4.2 -30 L8.6 -32.6 L5 -28 Z" fill="${C.skin}"/><path d="M-4.2 -30 L-8.6 -32.6 L-5 -28 Z" fill="${C.skin}"/>
        <circle cx="2.6" cy="-28" r="1.2" fill="${C.cheek}" opacity=".7"/><circle cx="-2.6" cy="-28" r="1.2" fill="${C.cheek}" opacity=".7"/>
        <g class="np-blink"><circle cx="1.8" cy="-30" r=".75" fill="${C.ink}"/><circle cx="-1.8" cy="-30" r=".75" fill="${C.ink}"/></g>
        <path d="M-1.2 -27.4 Q0 -26.4 1.2 -27.4" stroke="${C.ink}" stroke-width=".55" fill="none" stroke-linecap="round"/>
        <path d="M-5.6 -32 Q-4 -40 2 -44 Q7 -47 10 -43" fill="none" stroke="none"/>
        <g class="np-hat"><path d="M-5.6 -32 Q-5 -38 -1 -41 Q4 -45 10 -44 Q6 -41 4.6 -37 Q4 -34 5.6 -32 Z" fill="${h}"/><path d="M1 -41 Q5 -44 10 -44 Q6 -41 4.6 -37 Z" fill="#000" opacity=".15"/><circle cx="10.4" cy="-43.6" r="1.8" fill="${C.gold}"/><circle cx="10" cy="-44.1" r=".6" fill="#fff6d6"/></g>
        <rect x="-6.2" y="-33.6" width="12.4" height="3" rx="1.5" fill="${C.cream}"/>
        ${kind === "sack" ? `<circle cx="-4.6" cy="-21" r="1.8" fill="${C.skin}"/>` : load + `<circle cx="2.4" cy="-19" r="1.7" fill="${C.skin}"/><circle cx="12.6" cy="-19" r="1.7" fill="${C.skin}"/>`}
      </g></g>`;
  }

  function snowman(x, G, s) {
    return `<g transform="translate(${f1(x)} ${f1(G)}) scale(${s})" class="np-snowman np-hot">
      <ellipse cx="0" cy="1" rx="14" ry="2.4" fill="${C.snowD}" opacity=".6"/>
      <circle cx="0" cy="-10" r="11" fill="${C.snow}"/><path d="M4 -19 A11 11 0 0 1 4 -1 A12 12 0 0 0 4 -19 Z" fill="${C.snowS}"/><circle cx="0" cy="-10" r="11" fill="none"/>
      <path d="M4.6 -19.6 A11 11 0 0 1 3 -0.4" fill="none" stroke="${C.snowS}" stroke-width="3" opacity=".7"/>
      <circle cx="0" cy="-26" r="7.6" fill="${C.snow}"/><path d="M3.6 -32.2 A7.6 7.6 0 0 1 3 -19" fill="none" stroke="${C.snowS}" stroke-width="2.4" opacity=".7"/>
      <circle cx="0" cy="-38" r="5.6" fill="${C.snow}"/><path d="M2.8 -42.6 A5.6 5.6 0 0 1 2.2 -33" fill="none" stroke="${C.snowS}" stroke-width="1.8" opacity=".7"/>
      <circle cx="0" cy="-27" r=".9" fill="${C.ink}"/><circle cx="0" cy="-23.4" r=".9" fill="${C.ink}"/><circle cx="0" cy="-13" r="1" fill="${C.ink}"/>
      <circle cx="-2" cy="-39" r=".8" fill="${C.ink}"/><circle cx="2" cy="-39" r=".8" fill="${C.ink}"/>
      <path d="M0 -37.4 L7 -36.4 L0 -35.6 Z" fill="#f08a3c"/>
      <path d="M-6 -28 L-15 -34 M-12.6 -32.4 L-14 -36 M6 -28 L15 -33 M12.4 -31.6 L14.6 -35.4" stroke="${C.woodS}" stroke-width="1.2" stroke-linecap="round"/>
      <path d="M-5.6 -33.2 Q0 -30 5.6 -33.2 L5.6 -31 Q0 -28 -5.6 -31 Z" fill="${C.red}"/>
      <g class="np-scarf" style="transform-origin:4px -31px"><path d="M3 -31 L8 -24 L10.6 -25.4 L5.6 -32 Z" fill="${C.red}"/><path d="M8 -24 l.6 1.6 M9.2 -24.6 l.8 1.4 M10.2 -25.2 l.8 1.4" stroke="${C.redS}" stroke-width=".7"/></g>
      <g class="np-tophat"><rect x="-6.4" y="-44.2" width="12.8" height="2" rx="1" fill="#2c2638"/><rect x="-4.4" y="-52" width="8.8" height="8" rx="1" fill="#2c2638"/><rect x="-4.4" y="-46.6" width="8.8" height="1.6" fill="${C.red}"/><circle cx="3" cy="-46" r="1.4" fill="${C.green}"/></g>
    </g>`;
  }

  function mailbox(x, G, s) {
    return `<g transform="translate(${f1(x)} ${f1(G)}) scale(${s})" class="np-mail np-hot">
      <rect x="-1.4" y="-18" width="2.8" height="18" fill="${C.woodS}"/>
      <path d="M-8 -18 V-28 A8 6 0 0 1 8 -28 V-18 Z" fill="${C.red}"/><path d="M3 -33.4 A8 6 0 0 1 8 -28 V-18 H3 Z" fill="${C.redS}"/>
      <path d="M-9 -33 Q0 -38 9 -33 Q8 -31 0 -32.6 Q-8 -31 -9 -33 Z" fill="${C.snow}"/>
      <rect x="-8.4" y="-27" width="5" height="3.4" rx=".4" fill="${C.cream}" transform="rotate(-12 -6 -25)"/><rect x="-7.6" y="-25" width="5" height="3.4" rx=".4" fill="#fff" transform="rotate(8 -5 -23)"/>
      <g class="np-flag" style="transform-origin:8px -20px"><path d="M8 -20 h1.6 v-10 h5 v4 h-5" fill="${C.gold}" stroke="${C.goldS}" stroke-width=".4"/></g>
    </g>`;
  }

  function lamp(x, G, s, r) {
    return `<g transform="translate(${f1(x)} ${f1(G)}) scale(${s})" class="np-lamp">
      <circle cx="0" cy="-46" r="20" fill="url(#npGlow)" class="np-flicker" style="animation-duration:${f2(r.range(4, 8))}s;animation-delay:${f2(-r.range(0, 8))}s"/>
      <rect x="-1.4" y="-40" width="2.8" height="40" fill="#24344a"/><rect x="-3.4" y="-2.4" width="6.8" height="2.6" rx=".6" fill="#24344a"/>
      <path d="M-5 -40 h10 l-2 -10 h-6 Z" fill="${C.winHot}" stroke="#24344a" stroke-width="1.2"/><path d="M-6 -51 h12 l-6 -5 Z" fill="#24344a"/>
      <path d="M-7 -51.6 Q0 -58 7 -51.6 Q0 -53.4 -7 -51.6 Z" fill="${C.snow}"/>
      <circle cx="0" cy="-30" r="4.2" fill="none" stroke="${C.green}" stroke-width="2"/><path d="M-1.6 -26.6 l1.6 2.4 l1.6 -2.4" fill="${C.red}"/>
      <path d="M0 -36 Q-9 -32 -12 -36" stroke="${C.red}" stroke-width="1.4" fill="none"/>
    </g>`;
  }

  // A candy-striped signpost pointing to the three parts of the app
  function signpost(x, G, s, labels) {
    const id = XK.id("pole");
    let o = `<g transform="translate(${f1(x)} ${f1(G)}) scale(${s})" class="np-sign"><defs><clipPath id="${id}"><rect x="-2.6" y="-62" width="5.2" height="62" rx="2.6"/></clipPath></defs>
      <rect x="-2.6" y="-62" width="5.2" height="62" rx="2.6" fill="${C.cream}"/><g clip-path="url(#${id})">`;
    for (let y = -70; y < 4; y += 7) o += `<path d="M-4 ${y} L4 ${y - 5} L4 ${y - 1.6} L-4 ${y + 3.4} Z" fill="${C.red}"/>`;
    o += `<rect x="1" y="-62" width="1.6" height="62" fill="#000" opacity=".12"/></g><circle cx="0" cy="-63" r="3" fill="${C.gold}"/>`;
    labels.forEach((t, i) => {
      const y = -54 + i * 13, dir = i % 2 ? -1 : 1, w = 9 + t.length * 4.3;
      const x0 = dir > 0 ? 2 : -2 - w;
      const pts = dir > 0 ? `${x0} ${y} h${w} l5 4.5 l-5 4.5 h${-w} Z` : `${x0 + w} ${y} h${-w} l-5 4.5 l5 4.5 h${w} Z`;
      o += `<path d="M${pts}" fill="${C.wood}" stroke="${C.woodD}" stroke-width=".7"/><text x="${f1(x0 + w / 2 + (dir > 0 ? 1 : -1))}" y="${f1(y + 6.4)}" text-anchor="middle" font-family="Fredoka, ui-rounded, system-ui, sans-serif" font-weight="600" font-size="6.6" fill="${C.cream}">${t}</text>`;
      o += `<path d="M${f1(x0 - (dir < 0 ? 4 : 0))} ${f1(y + 0.4)} q${f1(w / 2)} -3 ${f1(w + 4)} 0 q${f1(-w / 2)} 1.2 ${f1(-w - 4)} 0 Z" fill="${C.snow}"/>`;
    });
    return o + `</g>`;
  }

  // ---------- The train ----------
  function train(s) {
    const wheel = (cx, cy, rr, cls) => `<g class="np-wheel" style="transform-origin:${f1(cx)}px ${f1(cy)}px"><circle cx="${cx}" cy="${cy}" r="${rr}" fill="${C.red}" stroke="#3a1a1a" stroke-width="1.2"/><path d="M${cx - rr + 1.5} ${cy} H${cx + rr - 1.5} M${cx} ${cy - rr + 1.5} V${cy + rr - 1.5} M${f1(cx - rr * 0.6)} ${f1(cy - rr * 0.6)} L${f1(cx + rr * 0.6)} ${f1(cy + rr * 0.6)} M${f1(cx + rr * 0.6)} ${f1(cy - rr * 0.6)} L${f1(cx - rr * 0.6)} ${f1(cy + rr * 0.6)}" stroke="#7a2520" stroke-width="1"/><circle cx="${cx}" cy="${cy}" r="1.6" fill="${C.gold}"/></g>`;
    // cars (left to right): caboose, tree car, gift car, then the engine facing right
    let o = `<g class="np-train" transform="scale(${s})">`;
    // caboose
    o += `<g><rect x="0" y="-26" width="38" height="18" rx="2" fill="${C.red}"/><rect x="28" y="-26" width="10" height="18" fill="${C.redS}"/><rect x="10" y="-34" width="18" height="9" rx="1.5" fill="${C.redS}"/><path d="M-2 -26 h42 v-2.4 h-42 Z M8 -34 h22 v-2 h-22 Z" fill="${C.roof}"/><path d="M8 -36 q11 -5 22 0 Z" fill="${C.snow}"/><path d="M-2 -28 q21 -4 42 0 Z" fill="${C.snow}"/>
      <rect x="5" y="-22" width="7" height="7" rx="1.5" fill="url(#npPane)"/><rect x="16" y="-22" width="7" height="7" rx="1.5" fill="url(#npPane)"/><rect x="0" y="-9" width="38" height="2" fill="#2a2030"/>${wheel(9, -4, 4)}${wheel(29, -4, 4)}</g>`;
    o += `<path d="M38 -8 h6" stroke="#2a2030" stroke-width="1.6"/>`;
    // tree car
    o += `<g transform="translate(44 0)"><rect x="0" y="-14" width="40" height="7" rx="1.5" fill="${C.green}"/><rect x="0" y="-9" width="40" height="2" fill="#2a2030"/>
      <path d="M20 -42 L30 -24 H25 L32 -14 H8 L15 -24 H10 Z" fill="${C.green}"/><path d="M20 -42 L30 -24 H25 L32 -14 H20 Z" fill="${C.greenS}"/><path d="M12 -26 q8 -3 16 0 M10 -16 q10 -3 20 0" stroke="${C.snow}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <circle cx="14" cy="-20" r="1.4" fill="${C.red}"/><circle cx="24" cy="-28" r="1.4" fill="${C.gold}"/><circle cx="27" cy="-18" r="1.4" fill="#86c5ff"/><path d="M20 -46 l1.2 2.6 2.8 .3 -2.1 1.8 .6 2.8 -2.5 -1.5 -2.5 1.5 .6 -2.8 -2.1 -1.8 2.8 -.3 Z" fill="#ffe28a"/>
      ${wheel(9, -4, 4)}${wheel(31, -4, 4)}</g>`;
    o += `<path d="M84 -8 h6" stroke="#2a2030" stroke-width="1.6"/>`;
    // gift car
    o += `<g transform="translate(90 0)"><rect x="0" y="-14" width="44" height="7" rx="1.5" fill="${C.plum}"/><rect x="0" y="-9" width="44" height="2" fill="#2a2030"/>
      <rect x="3" y="-27" width="14" height="13" rx="1" fill="${C.red}"/><rect x="9" y="-27" width="2" height="13" fill="${C.gold}"/>
      <rect x="18" y="-24" width="11" height="10" rx="1" fill="${C.cream}"/><rect x="22.5" y="-24" width="2" height="10" fill="${C.red}"/>
      <rect x="30" y="-29" width="12" height="15" rx="1" fill="#3f6fb5"/><rect x="35" y="-29" width="2" height="15" fill="${C.cream}"/>
      <rect x="7" y="-37" width="13" height="10" rx="1" fill="${C.green}"/><rect x="12.5" y="-37" width="2" height="10" fill="${C.gold}"/><path d="M13.5 -37 q-4 -4 -5 -1 q1.2 1.2 5 1 q4 -4 5 -1 q-1.2 1.2 -5 1" fill="${C.gold}"/>
      <path d="M2 -27.4 q8 -2.4 16 0 M29 -29.4 q7 -2.4 14 0" stroke="${C.snow}" stroke-width="1.6" stroke-linecap="round"/>
      ${wheel(10, -4, 4)}${wheel(34, -4, 4)}</g>`;
    o += `<path d="M134 -8 h6" stroke="#2a2030" stroke-width="1.6"/>`;
    // engine
    o += `<g transform="translate(140 0)">
      <rect x="0" y="-36" width="22" height="28" rx="2" fill="${C.red}"/><rect x="16" y="-36" width="6" height="28" fill="${C.redS}"/><path d="M-3 -36 h28 v-3 q-14 -4 -28 0 Z" fill="${C.roof}"/><path d="M-3 -39 q14 -5 28 0 q-14 -2 -28 0 Z" fill="${C.snow}"/>
      <rect x="4" y="-31" width="11" height="10" rx="2" fill="url(#npPane)"/>
      <g class="np-driver"><circle cx="9.6" cy="-25" r="2.6" fill="${C.skin}"/><path d="M7 -26.6 Q9 -31 13 -31.6 Q11.4 -29 12.2 -26.6 Z" fill="${C.green}"/></g>
      <rect x="22" y="-26" width="34" height="18" rx="9" fill="${C.greenD}"/><rect x="22" y="-26" width="34" height="7" rx="3.5" fill="${C.green}" opacity=".7"/>
      <path d="M30 -26 v18 M40 -26 v18 M50 -26 v18" stroke="${C.gold}" stroke-width="1.6"/>
      <rect x="44" y="-40" width="8" height="14" fill="#2a2030"/><path d="M41 -44 h14 l-2 5 h-10 Z" fill="#2a2030"/><rect x="41" y="-45" width="14" height="2" rx="1" fill="${C.gold}"/>
      <rect x="31" y="-32" width="6" height="6" rx="3" fill="${C.gold}"/>
      <circle cx="56" cy="-19" r="3.4" fill="${C.winHot}"/><circle cx="56" cy="-19" r="12" fill="url(#npGlow)"/>
      <path d="M56 -8 L64 -2 H52 Z" fill="${C.redS}"/>
      <rect x="0" y="-9" width="56" height="2.4" fill="#2a2030"/>
      ${wheel(10, -6, 6)}${wheel(28, -4, 4)}${wheel(44, -4, 4)}
      <g class="np-rod"><path d="M10 -6 L28 -4 L44 -4" stroke="#c9c9d9" stroke-width="1.4" fill="none"/></g>
      <g transform="translate(48 -46)">${[0, 1, 2, 3, 4].map((i) => `<circle class="np-steam" r="${f1(3.4 + i * 0.3)}" fill="#f1f0ff" style="animation-delay:${f2(-i * 0.36)}s"/>`).join("")}</g>
    </g>`;
    return o + `</g>`;
  }

  // ---------- Scene ----------
  const LAYOUT = {
    orders: [["sign", 0.385, 1], ["house", 0.455, 0.95, { lights: true }], ["lamp", 0.512, 1], ["snowman", 0.54, 1], ["workshop", 0.645, 1], ["santa", 0.645, 1], ["mail", 0.742, 1], ["tree", 0.815, 1], ["stable", 0.945, 0.95], ["fence", 0.895, 1], ["deer", 0.9, 1], ["deer2", 0.968, 1]],
    stores: [["stable", 0.055, 0.95], ["fence", 0.03, 1], ["deer", 0.05, 1], ["tree", 0.17, 1], ["lamp", 0.225, 1], ["mail", 0.25, 1], ["snowman", 0.745, 1], ["workshop", 0.85, 1], ["santa", 0.85, 1], ["house", 0.975, 0.9, { lights: true }]],
    phone: [["house", 0.11, 0.8, { lights: true }], ["workshop", 0.5, 0.8], ["santa", 0.5, 0.8], ["tree", 0.875, 0.76], ["snowman", 0.27, 0.7]],
  };

  function scene(root, ctx) {
    const phone = ctx.phone, view = ctx.view;
    const r = rng(phone ? 515 : view === "stores" ? 808 : 1225);
    const W = Math.round(root.getBoundingClientRect().width);
    const top = XK.contentTop(root, view);
    const G = phone ? 214 : top - 50;              // where buildings stand
    const T = G + (phone ? 12 : 22);               // the track
    const H = phone ? 300 : top + 40;
    let s = `<svg class="np-scene-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
      <defs>
        <linearGradient id="npSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#15163d"/><stop offset=".42" stop-color="#2c2a66"/><stop offset=".72" stop-color="#5b4a8e"/><stop offset=".9" stop-color="#a5729e"/><stop offset="1" stop-color="#e6a49a"/></linearGradient>
        <radialGradient id="npGlow"><stop offset="0" stop-color="#ffd27a" stop-opacity=".6"/><stop offset=".45" stop-color="#ffb35a" stop-opacity=".18"/><stop offset="1" stop-color="#ffb35a" stop-opacity="0"/></radialGradient>
        <radialGradient id="npStarGlow"><stop offset="0" stop-color="#fff2b0" stop-opacity=".9"/><stop offset=".35" stop-color="#ffd76a" stop-opacity=".3"/><stop offset="1" stop-color="#ffd76a" stop-opacity="0"/></radialGradient>
        <linearGradient id="npPane" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.winHot}"/><stop offset="1" stop-color="#ffb24d"/></linearGradient>
        <linearGradient id="npDoor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a8"/><stop offset="1" stop-color="#ff9f45"/></linearGradient>
        <linearGradient id="npGround" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef0ff"/><stop offset=".5" stop-color="#d4d6f6"/><stop offset="1" stop-color="#b3b5e6"/></linearGradient>
        <radialGradient id="npMoon" cx=".4" cy=".4" r=".7"><stop offset="0" stop-color="#fffbe9"/><stop offset="1" stop-color="#f3e2b8"/></radialGradient>
        <linearGradient id="npFade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b1b42" stop-opacity="0"/><stop offset=".45" stop-color="#1b1b42" stop-opacity=".85"/><stop offset="1" stop-color="#1b1b42"/></linearGradient>
      </defs>
      <rect width="${W}" height="${H}" fill="url(#npSky)"/>`;
    // stars, some twinkling
    for (let i = 0; i < (phone ? 40 : 110); i++) {
      const x = r() * W, y = r() * (G - 70), rr = r() < 0.88 ? r.range(0.5, 1) : r.range(1.2, 1.8);
      const tw = r() < 0.3 ? ` class="np-twinkle" style="animation-duration:${f2(r.range(2, 6))}s;animation-delay:${f2(-r.range(0, 6))}s"` : "";
      s += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f2(rr)}" fill="#fff6e0" opacity="${f2(r.range(0.4, 0.95))}"${tw}/>`;
    }
    // crescent moon
    const mx = phone ? W * 0.16 : view === "stores" ? W * 0.62 : W * 0.53, my = phone ? 92 : 96, mr = phone ? 16 : 24;
    s += `<circle cx="${f1(mx)}" cy="${my}" r="${mr * 4}" fill="url(#npStarGlow)" opacity=".35"/><circle cx="${f1(mx)}" cy="${my}" r="${mr}" fill="url(#npMoon)"/><circle cx="${f1(mx + mr * 0.45)}" cy="${f1(my - mr * 0.25)}" r="${f1(mr * 0.86)}" fill="#25245a"/>`;
    // round, soft mountains in two layers
    const hills = (y0, amp, n, col, snowCol) => {
      let d = `M-20 ${H} L-20 ${y0}`;
      const tops = [];
      for (let i = 0; i <= n; i++) { const x = (W + 40) * (i / n) - 20, y = y0 - (i % 2 ? amp * r.range(0.55, 1) : amp * r.range(0, 0.25)); tops.push([x, y]); }
      d += XK.smooth(tops, 0.9) + ` L${W + 20} ${H} Z`;
      let caps = "";
      tops.forEach(([x, y], i) => { if (i % 2 && r() < 0.85) caps += `<path d="M${f1(x - amp * 0.42)} ${f1(y + amp * 0.32)} Q${f1(x - amp * 0.2)} ${f1(y + amp * 0.16)} ${f1(x - amp * 0.12)} ${f1(y + amp * 0.24)} Q${f1(x)} ${f1(y + amp * 0.12)} ${f1(x + amp * 0.12)} ${f1(y + amp * 0.26)} Q${f1(x + amp * 0.24)} ${f1(y + amp * 0.18)} ${f1(x + amp * 0.42)} ${f1(y + amp * 0.32)} Q${f1(x + amp * 0.2)} ${f1(y - amp * 0.02)} ${f1(x)} ${f1(y - 0.5)} Q${f1(x - amp * 0.2)} ${f1(y - amp * 0.02)} ${f1(x - amp * 0.42)} ${f1(y + amp * 0.32)} Z" fill="${snowCol}"/>`; });
      return `<path d="${d}" fill="${col}"/>` + caps;
    };
    s += hills(G - (phone ? 30 : 44), phone ? 34 : 64, phone ? 6 : 12, "#53508f", "#b9b4e6");
    s += hills(G - (phone ? 12 : 16), phone ? 18 : 30, phone ? 8 : 18, "#6e6aab", "#d6d3f4");
    // a row of tiny far pines
    let fp = "";
    for (let i = 0; i < (phone ? 26 : 70); i++) { const x = r() * W, h = r.range(phone ? 7 : 9, phone ? 13 : 18), y = G - r.range(2, 8); fp += `M${f1(x)} ${f1(y - h)} L${f1(x + h * 0.32)} ${f1(y)} L${f1(x - h * 0.32)} ${f1(y)} Z `; }
    s += `<path d="${fp}" fill="#3b3f78"/>`;
    // the ground: a soft rise, the track, a front drift
    const gp = []; for (let x = -20; x <= W + 20; x += W / (phone ? 5 : 10)) gp.push([x, G - r.range(2, 8)]);
    s += `<path d="M-20 ${H} L-20 ${f1(gp[0][1])}${XK.smooth(gp)} L${W + 20} ${H} Z" fill="url(#npGround)"/>`;
    // buildings and characters
    const items = phone ? LAYOUT.phone : view === "stores" ? LAYOUT.stores : LAYOUT.orders;
    const sc = phone ? 1 : 1.38 * Math.min(1.12, Math.max(0.9, W / 1280));
    const back = [], front = [];
    items.forEach(([k, fx, sz, o]) => {
      const x = fx * W, z = sz * sc;
      if (k === "house") back.push(house(x, G, z, r, o || {}));
      else if (k === "workshop") back.push(workshop(x, G, z, r));
      else if (k === "tree") back.push(tree(x, G, z, r));
      else if (k === "stable") back.push(stable(x, G, z, r));
      else if (k === "fence") front.push(fence(x - 40 * z, x + 44 * z, G + 4, z));
      else if (k === "deer") front.push(reindeer(x, G + 3, z * 0.95, r, false));
      else if (k === "deer2") front.push(reindeer(x, G + 1, z * 0.85, r, true));
      else if (k === "santa") front.push(santa(x - 34 * z, G + 1, z * 0.9));
      else if (k === "snowman") front.push(snowman(x, G + 2, z * 0.95));
      else if (k === "mail") front.push(mailbox(x, G + 2, z));
      else if (k === "lamp") front.push(lamp(x, G + 2, z, r));
      else if (k === "sign") front.push(signpost(x, G + 2, z * 1.05, ["Orders", "Stores", "Up Next"]));
    });
    s += back.join("") + front.join("");
    // track
    let ties = "";
    for (let x = -10; x < W + 10; x += phone ? 9 : 12) ties += `M${f1(x)} ${f1(T + 1)} h${phone ? 4 : 5}`;
    s += `<path d="M-10 ${f1(T + 3)} H${W + 10}" stroke="#a9abd9" stroke-width="${phone ? 6 : 8}"/><path d="${ties}" stroke="#7a5a4a" stroke-width="${phone ? 4 : 5}"/><path d="M-10 ${f1(T - 0.5)} H${W + 10} M-10 ${f1(T + 3.2)} H${W + 10}" stroke="#55597f" stroke-width="1.2"/>`;
    // front drift, then fade into the page
    const fp2 = []; for (let x = -20; x <= W + 20; x += W / (phone ? 4 : 9)) fp2.push([x, T + (phone ? 9 : 12) + r.range(-2, 4)]);
    s += `<path d="M-20 ${H} L-20 ${f1(fp2[0][1])}${XK.smooth(fp2)} L${W + 20} ${H} Z" fill="#c9cbef"/>`;
    s += `<rect y="${f1(T + 8)}" width="${W}" height="${f1(H - T - 8)}" fill="url(#npFade)"/>`;
    s += `</svg>`;
    const wrap = XK.deco(document.createElement("div"));
    wrap.className = "np-scene";
    wrap.style.height = H + "px";
    wrap.innerHTML = s;
    root.insertBefore(wrap, root.firstChild);

    // moving lanes: the train (in front of the elves) and the elves, each crossing on its own clock
    const lanes = XK.deco(document.createElement("div"));
    lanes.className = "np-lanes";
    lanes.style.height = H + "px";
    const tS = phone ? 0.62 : 1.25, trainW = 204 * tS;
    const pals = [
      { tunic: C.green, hat: C.red, leg: C.red, collar: C.cream, box: C.red },
      { tunic: C.red, hat: C.green, leg: C.green, collar: C.cream, box: "#3f6fb5" },
      { tunic: "#3f6fb5", hat: C.red, leg: C.red, collar: C.cream, box: C.cream },
    ];
    const walkers = phone ? [["gift", 1, 21, -6, 0], ["sack", -1, 26, -15, 1]] : [["gift", 1, 34, -4, 0], ["sack", -1, 41, -22, 1], ["gift", 1, 47, -30, 2]];
    let L = "";
    walkers.forEach(([kind, dir, dur, del, pi]) => {
      const ew = 40, sc = phone ? 0.85 : 1.4;
      L += `<div class="np-lane ${dir < 0 ? "np-rtl" : ""}" style="left:${-ew}px;width:${W + ew * 2}px;top:${f1(G + (phone ? 5 : 8))}px">` +
        `<div class="np-move" style="animation-duration:${dur}s;animation-delay:${del}s"><svg class="np-walker" viewBox="-16 -50 32 52" width="${f1(32 * sc)}" height="${f1(52 * sc)}" style="margin-top:${f1(-50 * sc)}px"><g class="${dir < 0 ? "np-face-l" : ""}">${elf(kind, 1, pals[pi])}</g></svg></div></div>`;
    });
    L += `<div class="np-lane np-trainlane" style="left:${f1(-trainW - 10)}px;width:${f1(W + trainW + 20)}px;top:${f1(T)}px"><div class="np-move np-trainmove"><svg class="np-trainsvg" viewBox="-2 -52 210 54" width="${f1(210 * tS)}" height="${f1(54 * tS)}" style="margin-top:${f1(-52 * tS)}px">${train(1)}</svg></div></div>`;
    lanes.innerHTML = L;
    root.insertBefore(lanes, wrap.nextSibling);
    return { G, T, H };
  }

  // ---------- Cards ----------
  function peekingElf(ctx) {
    const s = ctx.phone ? 1.25 : 2;
    return `<span class="np-peek" aria-hidden="true"><svg viewBox="-14 -26 28 26" width="${f1(28 * s)}" height="${f1(26 * s)}">
      <path d="M-6 -8 Q-5 -15 -1 -18 Q4 -22 10 -20 Q6 -17 5 -13 Q4.6 -10 6 -8 Z" fill="${C.red}"/><circle cx="10.4" cy="-19.8" r="1.8" fill="${C.gold}"/>
      <circle cx="0" cy="-3" r="6.4" fill="${C.skin}"/><path d="M5.4 -3.4 L10.4 -6.6 L6 -1 Z M-5.4 -3.4 L-10.4 -6.6 L-6 -1 Z" fill="${C.skin}"/>
      <rect x="-6.8" y="-9.6" width="13.6" height="3.2" rx="1.6" fill="${C.cream}"/>
      <g class="np-blink"><circle cx="-2.2" cy="-3" r=".9" fill="${C.ink}"/><circle cx="2.2" cy="-3" r=".9" fill="${C.ink}"/></g>
      <circle cx="-3.6" cy="-.6" r="1.2" fill="${C.cheek}" opacity=".7"/><circle cx="3.6" cy="-.6" r="1.2" fill="${C.cheek}" opacity=".7"/>
    </svg></span><span class="np-hands" aria-hidden="true"><i></i><i></i></span>`;
  }

  function wrap(el, i, ctx, opts = {}) {
    if (opts.ribbon) {
      el.insertAdjacentHTML("beforeend", `<span class="np-ribbon" aria-hidden="true"></span>`);
      el.insertAdjacentHTML("beforeend", XK.bow({ c: ["#ef8a80", "#c9483f", "#7d2620"], w: ctx.phone ? 34 : 44, cls: "np-bow" }));
    }
    XK.snowcap(el, { seed: 300 + i * 17, depth: opts.depth || (ctx.phone ? 12 : 16), radius: opts.radius || 18, drips: opts.drips || 3, tone: "lav", glints: 4 });
  }

  XK.themes["north-pole"] = {
    countdownText: (n) => `${n} sleeps till Christmas`,
    apply(root, ctx) {
      scene(root, ctx);
      const stats = root.querySelectorAll(".stat");
      stats.forEach((el, i) => { el.classList.add("np-gift", "np-g" + i); wrap(el, i, ctx, { ribbon: i !== 1 }); });
      if (stats[1]) stats[1].insertAdjacentHTML("beforeend", peekingElf(ctx));
      root.querySelectorAll("#list .group").forEach((el, i) => wrap(el, 20 + i, ctx, { depth: ctx.phone ? 13 : 18 }));
      root.querySelectorAll("#view-stores .card").forEach((el, i) => wrap(el, 30 + i, ctx, { depth: 15, radius: 28 }));
      root.querySelectorAll("#view-next .pl").forEach((el, i) => wrap(el, 40 + i, ctx, { depth: 12, radius: 22 }));
      root.querySelectorAll(".push-card").forEach((el) => el.remove());
      const eb = root.querySelector(".stores-hero .eyebrow");
      if (eb) eb.textContent = "The Nice List";
      XK.snow(root, {
        seed: 31, layers: [
          { n: ctx.phone ? 36 : 80, size: [2.4, 4], speed: [26, 42], opacity: [0.55, 0.9], sway: [6, 16] },
          { n: ctx.phone ? 12 : 26, size: [5, 7.5], speed: [46, 70], opacity: [0.8, 1], sway: [12, 26] },
        ],
      });
    },
  };
})();

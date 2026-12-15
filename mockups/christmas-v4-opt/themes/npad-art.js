/* North Pole After Dark · the illustration set (mockup only)
   One storybook style (rounded shapes, two-tone shading, chunky snow) lit for midnight:
   - the moon sits upper right, so right-hand faces and slopes catch a cool highlight and shadows fall to the left;
   - warm light comes only from things that make it: windows, doors, lamps, the tree, the train's headlamp,
     and it lands on the snow around them as soft pools;
   - no purple anywhere: night blues, pine, cranberry, wood, brass and champagne.
   Every function returns SVG markup. Interactive pieces carry data-xi (the trigger) and data-xfx (what reacts),
   which the live preview wires with a click handler and the canvas wires with state. */
(function () {
  const { rng, f1, f2 } = XK;
  const N = (XK.night = {
    // snow: moonlit top, body, shade, deep shade
    snowHi: "#e2eaf6", snow: "#bccbe1", snowS: "#8ea2c4", snowD: "#62779f", snowDD: "#3f5178",
    // materials at night
    log: "#4a3530", logS: "#36262a", logD: "#24191d",
    plaster: "#9d9585", plasterS: "#79725f",
    brick: "#7b2d31", brickS: "#5c2027", brickD: "#3f161c",
    roof: "#26344f", roofS: "#1b263b", roofHi: "#3d5277",
    pine: "#1d3b33", pineS: "#132a25", pineHi: "#2a5244",
    red: "#a8323f", redS: "#7a2331", redHi: "#c9475a",
    green: "#2d6450", greenS: "#1f4838", greenD: "#163428",
    navy: "#2c4a78", navyS: "#1f3558",
    gold: "#dcb76c", goldS: "#9c7a3e", brass: "#c79a4c",
    cream: "#e8dcc4", creamS: "#b9ab8f",
    win: "#ffcf7a", winHot: "#fff1c8", winDark: "#1a2233",
    skin: "#ecbf9e", skinS: "#c9967a", cheek: "#d98a7c", ink: "#121826",
    iron: "#1a2232", ironHi: "#3a4760",
  });
  const WARM = ["#fff1cf", "#ffe2a6", "#fff8e6"];
  const VINTAGE = ["#ff8f73", "#ffcf6b", "#9fdcb4", "#9cc2ff", "#fff1cf"];

  // ---------- defs every scene shares ----------
  XK.nightDefs = function () {
    return `<linearGradient id="nSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#02050d"/><stop offset=".4" stop-color="#07112a"/><stop offset=".78" stop-color="#11244a"/><stop offset="1" stop-color="#1b3359"/></linearGradient>
      <radialGradient id="nMoon" cx=".42" cy=".38" r=".7"><stop offset="0" stop-color="#fffdf2"/><stop offset=".6" stop-color="#f4ecd2"/><stop offset="1" stop-color="#d9cca4"/></radialGradient>
      <radialGradient id="nHalo"><stop offset="0" stop-color="#f4ecd2" stop-opacity=".32"/><stop offset=".3" stop-color="#b9c7e6" stop-opacity=".12"/><stop offset="1" stop-color="#b9c7e6" stop-opacity="0"/></radialGradient>
      <radialGradient id="nGlow"><stop offset="0" stop-color="#ffc06a" stop-opacity=".55"/><stop offset=".45" stop-color="#ff9e45" stop-opacity=".16"/><stop offset="1" stop-color="#ff9e45" stop-opacity="0"/></radialGradient>
      <radialGradient id="nGlowSoft"><stop offset="0" stop-color="#ffc06a" stop-opacity=".3"/><stop offset=".55" stop-color="#ff9e45" stop-opacity=".08"/><stop offset="1" stop-color="#ff9e45" stop-opacity="0"/></radialGradient>
      <radialGradient id="nPool"><stop offset="0" stop-color="#ffc884" stop-opacity=".62"/><stop offset=".45" stop-color="#f6a85e" stop-opacity=".24"/><stop offset="1" stop-color="#ffb066" stop-opacity="0"/></radialGradient>
      <radialGradient id="nTreeGlow"><stop offset="0" stop-color="#ffd890" stop-opacity=".42"/><stop offset=".4" stop-color="#ff9f6a" stop-opacity=".12"/><stop offset="1" stop-color="#ff9f6a" stop-opacity="0"/></radialGradient>
      <radialGradient id="nStarGlow"><stop offset="0" stop-color="#fff2c0" stop-opacity=".95"/><stop offset=".3" stop-color="#ffd780" stop-opacity=".3"/><stop offset="1" stop-color="#ffd780" stop-opacity="0"/></radialGradient>
      <radialGradient id="nShade"><stop offset="0" stop-color="#030812" stop-opacity=".5"/><stop offset="1" stop-color="#030812" stop-opacity="0"/></radialGradient>
      <linearGradient id="nPane" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0c4"/><stop offset=".6" stop-color="#ffc062"/><stop offset="1" stop-color="#f0903a"/></linearGradient>
      <linearGradient id="nDoor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe3a0"/><stop offset="1" stop-color="#e98a3c"/></linearGradient>
      <linearGradient id="nSnowLR" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${N.snowS}"/><stop offset=".55" stop-color="${N.snow}"/><stop offset="1" stop-color="${N.snowHi}"/></linearGradient>
      <linearGradient id="nGround" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#93a8ca"/><stop offset=".3" stop-color="#6f85ad"/><stop offset="1" stop-color="#34466c"/></linearGradient><linearGradient id="nHill" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3e5079"/><stop offset=".55" stop-color="#6a80a8"/><stop offset="1" stop-color="#9fb3d4"/></linearGradient>
      <linearGradient id="nBeam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff2c8" stop-opacity=".55"/><stop offset=".35" stop-color="#ffdd99" stop-opacity=".18"/><stop offset="1" stop-color="#ffdd99" stop-opacity="0"/></linearGradient>
      <linearGradient id="nWash" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffc77a" stop-opacity=".32"/><stop offset="1" stop-color="#ffc77a" stop-opacity="0"/></linearGradient>
      <radialGradient id="nIce" cx=".5" cy=".45" r=".6"><stop offset="0" stop-color="#2b4370"/><stop offset=".7" stop-color="#4a6797"/><stop offset="1" stop-color="#7d97c0"/></radialGradient>
      <filter id="nBlur2" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="2"/></filter>
      <filter id="nBlur5" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="5"/></filter>`;
  };

  // ---------- light and shade on the ground ----------
  // pool: warm light lying on the snow (flattened), shadow: cast to the lower left, away from the moon
  XK.pool = (x, y, rx, ry, op = 1, cls = "") => `<ellipse class="n-pool ${cls}" cx="${f1(x)}" cy="${f1(y)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="url(#nPool)" opacity="${f2(op)}"/>`;
  XK.castShadow = (L, R, G, h, k = 1) => {
    const len = h * 0.55 * k, d = Math.max(3, h * 0.07);
    return `<path d="M${f1(L)} ${f1(G)} L${f1(R)} ${f1(G)} L${f1(R - len)} ${f1(G + d)} L${f1(L - len)} ${f1(G + d)} Z" fill="#06101f" opacity=".32" filter="url(#nBlur2)"/>` +
      `<ellipse cx="${f1((L + R) / 2)}" cy="${f1(G + 1)}" rx="${f1((R - L) * 0.55)}" ry="${f1(Math.max(2, h * 0.04))}" fill="#06101f" opacity=".35" filter="url(#nBlur2)"/>`;
  };

  // ---------- snow shapes ----------
  // Snow on a gable roof: follows both slopes with soft lumps, dollops over the eaves, lit on the moon side.
  function roofSnowPoly(P, t, r, cls = "") {
    const up = [], lit = [];
    for (let k = 0; k < P.length - 1; k++) {
      const [x0, y0] = P[k], [x1, y1] = P[k + 1], n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / (t * 1.7)));
      const seg = [];
      for (let i = k ? 1 : 0; i <= n; i++) { const u = i / n, p = [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u - t * (0.72 + r.range(0, 0.42))]; up.push(p); seg.push(p); }
      if (y1 > y0 + 1) lit.push(seg);
    }
    const a = P[0], b = P[P.length - 1];
    const under = [];
    for (let k = P.length - 2; k >= 1; k--) under.push([P[k][0], P[k][1] + t * 0.45]);
    const pts = [[a[0] - t * 0.5, a[1] + t * 0.2], ...up, [b[0] + t * 0.5, b[1] + t * 0.2], [b[0] + t * 0.1, b[1] + t * 0.9], [b[0] - t * 0.6, b[1] + t * 0.5], ...under, [a[0] + t * 0.6, a[1] + t * 0.5], [a[0] - t * 0.1, a[1] + t * 0.9]];
    const d = XK.smoothClosed(pts, 0.7);
    let o = `<g class="n-roofsnow ${cls}"><path d="${d}" fill="${N.snowD}" transform="translate(0 ${f1(t * 0.3)})"/><path d="${d}" fill="${N.snowS}"/>`;
    o += `<path d="${XK.smoothClosed(pts.map(([x, y]) => [x, y - t * 0.12]), 0.7)}" fill="${N.snow}" transform="translate(0 ${f1(-t * 0.05)})" opacity=".85"/>`;
    lit.forEach((seg) => { const low = seg.map(([x, y]) => [x - t * 0.15, y + t * 0.42]).reverse(); o += `<path d="${XK.smoothClosed([...seg, ...low], 0.6)}" fill="${N.snowHi}" opacity=".8"/>`; });
    return o + `</g>`;
  }
  const roofSnow = (L, R, px, py, ey, t, r, cls) => roofSnowPoly([[L, ey], [px, py], [R, ey]], t, r, cls);
  XK.roofSnowPoly = roofSnowPoly;
  XK.ledge = (...a) => ledge(...a);
  XK.drift = (...a) => drift(...a);
  XK.roofSnow = roofSnow;
  function ledge(x, y, w, t, r) {
    const pts = [[x - 1.5, y + 1], [x, y - t * 0.6], [x + w * 0.3, y - t * r.range(0.9, 1.2)], [x + w * 0.65, y - t * r.range(0.8, 1.15)], [x + w, y - t * 0.6], [x + w + 1.5, y + 1], [x + w * 0.5, y + t * 0.35]];
    const d = XK.smoothClosed(pts, 0.8);
    return `<path d="${d}" fill="${N.snowS}" transform="translate(0 ${f1(t * 0.3)})"/><path d="${d}" fill="url(#nSnowLR)"/>`;
  }
  function drift(x, G, w, h, r) {
    const pts = [[x - w / 2, G + 1]];
    const n = 5; for (let i = 1; i < n; i++) pts.push([x - w / 2 + (w * i) / n, G - h * Math.sin((i / n) * Math.PI) * r.range(0.7, 1.1)]);
    pts.push([x + w / 2, G + 1]);
    return `<path d="M${f1(pts[0][0])} ${f1(pts[0][1])}${XK.smooth(pts, 0.8)} Z" fill="url(#nSnowLR)"/>`;
  }

  // ---------- a window: warm pane, glow on the wall, light dropping onto the sill snow ----------
  // o.dark: starts unlit (a cabin you can switch on); o.wake: lights itself now and then; o.santa: Santa looks out, rarely
  function win(x, y, w, h, r, o = {}) {
    const arch = o.arch !== false;
    const fl = !o.dark && !o.wake && r() < 0.5 ? ` n-flicker" style="animation-duration:${f2(r.range(4, 9))}s;animation-delay:${f2(-r.range(0, 9))}s` : "";
    const cls = `n-win${o.dark ? " n-dark" : ""}${o.wake ? " n-wake" : ""}`;
    const wakeSt = o.wake ? ` style="animation-duration:${f2(o.wake)}s;animation-delay:${f2(-r.range(0, o.wake))}s"` : "";
    const pane = arch ? `M${f1(x)} ${f1(y + h)} V${f1(y + w / 2)} A${f1(w / 2)} ${f1(w / 2)} 0 0 1 ${f1(x + w)} ${f1(y + w / 2)} V${f1(y + h)} Z` : `M${f1(x)} ${f1(y)} H${f1(x + w)} V${f1(y + h)} H${f1(x)} Z`;
    let s = `<g class="${cls}"${wakeSt}>`;
    s += `<circle class="n-winglow" cx="${f1(x + w / 2)}" cy="${f1(y + h / 2)}" r="${f1(Math.max(w, h) * 1.5)}" fill="url(#nGlow)"/>`;
    s += `<path d="${pane}" fill="${N.winDark}"/><path class="n-pane${fl}" d="${pane}" fill="url(#nPane)"/>`;
    if (o.santa) {
      const id = XK.id("sw");
      s += `<clipPath id="${id}"><path d="${pane}"/></clipPath><g clip-path="url(#${id})"><g class="n-santawin" style="animation-duration:${f2(o.santa)}s;animation-delay:${f2(-r.range(0, o.santa))}s">` +
        `<circle cx="${f1(x + w / 2)}" cy="${f1(y + h * 0.62)}" r="${f1(w * 0.26)}" fill="#3a1f1c"/><path d="M${f1(x + w * 0.2)} ${f1(y + h * 1.05)} Q${f1(x + w / 2)} ${f1(y + h * 0.62)} ${f1(x + w * 0.8)} ${f1(y + h * 1.05)} Z" fill="#3a1f1c"/>` +
        `<path d="M${f1(x + w * 0.28)} ${f1(y + h * 0.5)} Q${f1(x + w * 0.55)} ${f1(y + h * 0.12)} ${f1(x + w * 0.9)} ${f1(y + h * 0.3)} L${f1(x + w * 0.72)} ${f1(y + h * 0.5)} Z" fill="#5a2422"/><circle cx="${f1(x + w * 0.9)}" cy="${f1(y + h * 0.3)}" r="${f1(w * 0.08)}" fill="#3a1f1c"/>` +
        `<path d="M${f1(x + w * 0.3)} ${f1(y + h * 0.68)} Q${f1(x + w / 2)} ${f1(y + h * 1.05)} ${f1(x + w * 0.7)} ${f1(y + h * 0.68)} Z" fill="#4a2a26" opacity=".75"/></g></g>`;
    }
    if (o.elves) {
      const id = XK.id("ew");
      s += `<clipPath id="${id}"><path d="${pane}"/></clipPath><g clip-path="url(#${id})"><g class="n-elfwin" style="animation-duration:${f2(o.elves)}s;animation-delay:${f2(-r.range(0, o.elves))}s">` +
        `<circle cx="${f1(x - w * 0.3)}" cy="${f1(y + h * 0.7)}" r="${f1(w * 0.16)}" fill="#4a2a20"/><path d="M${f1(x - w * 0.46)} ${f1(y + h * 0.62)} L${f1(x - w * 0.24)} ${f1(y + h * 0.28)} L${f1(x - w * 0.14)} ${f1(y + h * 0.62)} Z" fill="#4a2a20"/><rect x="${f1(x - w * 0.46)}" y="${f1(y + h * 0.82)}" width="${f1(w * 0.32)}" height="${f1(h * 0.3)}" fill="#4a2a20"/></g></g>`;
    }
    if (o.cross !== false) s += `<path d="M${f1(x + w / 2)} ${f1(y + 1)} V${f1(y + h)} M${f1(x)} ${f1(y + h * 0.56)} H${f1(x + w)}" stroke="${N.logD}" stroke-width="${f1(Math.max(0.8, w * 0.09))}" opacity=".85"/>`;
    s += `<rect x="${f1(x - 1)}" y="${f1(y + h - 0.5)}" width="${f1(w + 2)}" height="${f1(Math.max(1.6, w * 0.16))}" rx=".8" fill="${N.logS}"/>`;
    return s + `</g>`;
  }
  XK.win = win;

  // ---------- pines: scalloped tiers, moonlit right side, snow on the tips ----------
  function pine(cx, base, h, o) {
    const r = o.r, tiers = o.tiers || (h > 60 ? 5 : 4), trunk = h * 0.07, w0 = h * (o.wide || 0.36);
    let body = "", lit = "", snow = "";
    for (let i = 0; i < tiers; i++) {
      const t = i / tiers, yb = base - trunk - (h - trunk) * t * 0.86, th = (h - trunk) * (1.5 / tiers + 0.06), yt = Math.max(base - h, yb - th);
      const hw = w0 * (1 - t * 0.78) * r.range(0.92, 1.08), jl = r.range(-1.5, 1.5), jr = r.range(-1.5, 1.5);
      body += `M${f1(cx)} ${f1(yt)} Q${f1(cx + hw * 0.32)} ${f1(yt + th * 0.55)} ${f1(cx + hw)} ${f1(yb + jr)} Q${f1(cx + hw * 0.62)} ${f1(yb - th * 0.16)} ${f1(cx + hw * 0.38)} ${f1(yb - th * 0.06)} Q${f1(cx)} ${f1(yb - th * 0.2)} ${f1(cx - hw * 0.38)} ${f1(yb - th * 0.06)} Q${f1(cx - hw * 0.62)} ${f1(yb - th * 0.16)} ${f1(cx - hw)} ${f1(yb + jl)} Q${f1(cx - hw * 0.32)} ${f1(yt + th * 0.55)} ${f1(cx)} ${f1(yt)} Z `;
      lit += `M${f1(cx)} ${f1(yt)} Q${f1(cx + hw * 0.32)} ${f1(yt + th * 0.55)} ${f1(cx + hw)} ${f1(yb + jr)} Q${f1(cx + hw * 0.62)} ${f1(yb - th * 0.16)} ${f1(cx + hw * 0.38)} ${f1(yb - th * 0.06)} Q${f1(cx + hw * 0.15)} ${f1(yb - th * 0.16)} ${f1(cx + hw * 0.05)} ${f1(yb - th * 0.15)} Z `;
      if (o.snow) {
        const sw = hw * 0.6;
        snow += `M${f1(cx + hw * 0.98)} ${f1(yb + jr - 0.5)} Q${f1(cx + hw * 0.7)} ${f1(yb - th * 0.22)} ${f1(cx + hw - sw)} ${f1(yb - th * 0.13)} Q${f1(cx + hw * 0.66)} ${f1(yb - th * 0.08)} ${f1(cx + hw * 0.98)} ${f1(yb + jr - 0.5)} Z `;
        snow += `M${f1(cx - hw * 0.98)} ${f1(yb + jl - 0.5)} Q${f1(cx - hw * 0.7)} ${f1(yb - th * 0.18)} ${f1(cx - hw + sw * 0.8)} ${f1(yb - th * 0.1)} Q${f1(cx - hw * 0.66)} ${f1(yb - th * 0.07)} ${f1(cx - hw * 0.98)} ${f1(yb + jl - 0.5)} Z `;
      }
    }
    return `<rect x="${f1(cx - h * 0.025)}" y="${f1(base - trunk - 2)}" width="${f1(h * 0.05)}" height="${f1(trunk + 2)}" fill="${o.trunk || o.fill}"/>` +
      `<path d="${body}" fill="${o.fill}"/>` + (o.lit ? `<path d="${lit}" fill="${o.lit}"/>` : "") +
      (o.snow ? `<path d="${snow}" fill="${o.snow}" opacity="${o.snowOp || 0.9}"/>` : "");
  }
  XK.pine = pine;
  XK.forest = function (W, base, { r, n, h, fill, lit, snow, snowOp, spread = [0, 1], jitter = 10, wide, skip }) {
    let s = "";
    for (let i = 0; i < n; i++) {
      const x = W * (spread[0] + (spread[1] - spread[0]) * (i + r()) / n);
      if (skip && skip(x)) continue;
      s += pine(x, base + r.range(-jitter, jitter) * 0.3, r.range(h[0], h[1]), { r, fill, lit, snow, snowOp, wide });
    }
    return s;
  };

  // Mountains: soft peaks with snowfields; the moon side of every ridge is lit
  XK.peaks = function (W, H, y0, amp, n, r, col, lit, snowCol) {
    const pk = [];
    for (let i = 0; i < n; i++) { const h = amp * r.range(0.45, 1); pk.push({ x: (W + 120) * (i + r.range(-0.3, 0.3)) / (n - 1) - 60, h, w: h * r.range(1.5, 2.3) }); }
    let s = `<rect x="-20" y="${f1(y0 + 6)}" width="${W + 40}" height="${f1(H - y0)}" fill="${col}"/>`;
    pk.forEach(({ x, h, w }) => {
      const top = y0 - h, jl = r.range(-0.06, 0.06) * h, jr = r.range(-0.06, 0.06) * h;
      const L = [x - w, y0 + 8], SL = [x - w * 0.45, y0 - h * 0.52 + jl], P = [x, top], SR = [x + w * 0.42, y0 - h * 0.5 + jr], R = [x + w, y0 + 8];
      const k1 = [x - w * 0.2, top + h * 0.22 + r.range(-2, 2)], k2 = [x + w * 0.18, top + h * 0.2 + r.range(-2, 2)];
      s += `<path d="M${f1(L[0])} ${f1(L[1])} L${f1(SL[0])} ${f1(SL[1])} L${f1(k1[0])} ${f1(k1[1])} L${f1(P[0])} ${f1(P[1])} L${f1(k2[0])} ${f1(k2[1])} L${f1(SR[0])} ${f1(SR[1])} L${f1(R[0])} ${f1(R[1])} Z" fill="${col}"/>`;
      // the face toward the moon, cut by a gully
      const g = [x + w * 0.08, y0 - h * 0.35];
      s += `<path d="M${f1(P[0])} ${f1(P[1])} L${f1(k2[0])} ${f1(k2[1])} L${f1(SR[0])} ${f1(SR[1])} L${f1(R[0])} ${f1(R[1])} L${f1(x + w * 0.3)} ${f1(y0 + 8)} L${f1(g[0])} ${f1(g[1])} L${f1(x + w * 0.04)} ${f1(top + h * 0.35)} Z" fill="${lit}"/>`;
      // snow: down both ridges, a ragged edge between
      const d = h * r.range(0.3, 0.42), lx = x - w * (d / h) * 0.95, rx = x + w * (d / h) * 0.9;
      let e = "";
      const m = 6;
      for (let q = 1; q < m; q++) { const t = q / m, ex = rx + (lx - rx) * t, ey = top + d * (0.62 + 0.38 * Math.abs(Math.sin(q * 1.7 + x))) + (q % 2 ? -1 : 1) * d * 0.18; e += ` L${f1(ex)} ${f1(ey)}`; }
      s += `<path d="M${f1(P[0])} ${f1(P[1])} L${f1(k2[0])} ${f1(k2[1])} L${f1(rx)} ${f1(top + d)}${e} L${f1(lx)} ${f1(top + d * 1.05)} L${f1(k1[0])} ${f1(k1[1])} Z" fill="${snowCol}" opacity=".78"/>`;
      s += `<path d="M${f1(P[0])} ${f1(P[1])} L${f1(k2[0])} ${f1(k2[1])} L${f1(rx)} ${f1(top + d)} L${f1(x + w * 0.05)} ${f1(top + d * 0.8)} Z" fill="${snowCol}"/>`;
    });
    return s;
  };

  // ---------- buildings ----------
  // A log cabin, front-gabled. o.dark: unlit until clicked (data-xi); o.lights: warm strand along the eaves.
  XK.cabin = function (x, G, s, r, o = {}) {
    const w = 60 * s, h = 34 * s, L = x - w / 2, R = x + w / 2, top = G - h, py = top - 30 * s, ov = 7 * s;
    const id = XK.id("cb"), key = o.key;
    const lights = [];
    let out = `<g class="n-cabin${o.dark ? " n-unlit" : ""}"${key ? ` data-xi="${key}" data-xfx="${key}" data-xmode="toggle"` : ""}>`;
    out += XK.castShadow(L, R, G, h + 30 * s);
    // chimney behind the roof
    if (o.chimney !== false) {
      const cx = x + (o.chimney === "left" ? -w * 0.24 : w * 0.2), ct = py + 12 * s;
      out += `<rect x="${f1(cx)}" y="${f1(ct)}" width="${f1(9 * s)}" height="${f1(22 * s)}" fill="${N.brickS}"/><rect x="${f1(cx + 6 * s)}" y="${f1(ct)}" width="${f1(3 * s)}" height="${f1(22 * s)}" fill="#8a4a52" opacity=".35"/><rect x="${f1(cx - 1.5 * s)}" y="${f1(ct - 2 * s)}" width="${f1(12 * s)}" height="${f1(4 * s)}" rx="${f1(s)}" fill="${N.brick}"/>`;
      out += ledge(cx - 1.5 * s, ct - 2 * s, 12 * s, 3.4 * s, r);
      if (!o.noSmoke) out += `<g class="n-smoke">${XK.smoke(cx + 4.5 * s, ct - 5 * s, { seed: Math.floor(r() * 1e6), puffs: 5, color: "#8d9bb6", scale: s })}</g>`;
    }
    // walls: logs, a warm wash under the eaves, a cool rim on the moon side
    out += `<defs><linearGradient id="${id}w" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${N.logD}"/><stop offset=".55" stop-color="${N.logS}"/><stop offset="1" stop-color="${N.log}"/></linearGradient></defs>`;
    out += `<path d="M${f1(L)} ${f1(G)} V${f1(top)} L${f1(x)} ${f1(py + 4 * s)} L${f1(R)} ${f1(top)} V${f1(G)} Z" fill="url(#${id}w)"/>`;
    let logs = ""; for (let yy = top + 4.5 * s; yy < G; yy += 4.5 * s) logs += `M${f1(L)} ${f1(yy)} H${f1(R)}`;
    out += `<path d="${logs}" stroke="${N.logD}" stroke-width="${f1(0.7 * s)}" opacity=".7"/>`;
    out += `<rect x="${f1(R - 2.2 * s)}" y="${f1(top)}" width="${f1(2.2 * s)}" height="${f1(h)}" fill="#8ea3c8" opacity=".22"/>`;
    if (o.lights) out += `<rect class="n-wash" x="${f1(L)}" y="${f1(top)}" width="${f1(w)}" height="${f1(h * 0.55)}" fill="url(#nWash)"/>`;
    // roof
    out += `<path d="M${f1(L - ov)} ${f1(top + 3 * s)} L${f1(x)} ${f1(py)} L${f1(R + ov)} ${f1(top + 3 * s)} L${f1(R + ov - 3 * s)} ${f1(top + 6 * s)} L${f1(x)} ${f1(py + 6 * s)} L${f1(L - ov + 3 * s)} ${f1(top + 6 * s)} Z" fill="${N.roofS}"/>`;
    // gable window
    out += win(x - 4 * s, py + 13 * s, 8 * s, 9 * s, r, { dark: o.dark, cross: false, wake: o.wake });
    out += roofSnow(L - ov, R + ov, x, py, top + 3 * s, 6.5 * s, r);
    // icicles hanging from the eaves
    for (let k = 0; k < 6; k++) {
      const t = r.range(0.08, 0.92), side = r() < 0.5 ? -1 : 1, ix = x + side * (w / 2 + ov) * t, iy = py + (top + 6 * s - py) * t + 1.5 * s;
      out += `<path d="M${f1(ix - 0.9 * s)} ${f1(iy)} L${f1(ix)} ${f1(iy + r.range(2.5, 6.5) * s)} L${f1(ix + 0.9 * s)} ${f1(iy)} Z" fill="#cfe0f4" opacity=".75"/>`;
    }
    // door with wreath
    out += `<path d="M${f1(x - 6.5 * s)} ${f1(G)} V${f1(G - 15 * s)} A${f1(6.5 * s)} ${f1(6.5 * s)} 0 0 1 ${f1(x + 6.5 * s)} ${f1(G - 15 * s)} V${f1(G)} Z" fill="${o.doorCol || N.greenS}"/><circle cx="${f1(x + 3.8 * s)}" cy="${f1(G - 8 * s)}" r="${f1(0.9 * s)}" fill="${N.gold}"/>`;
    out += `<circle cx="${f1(x)}" cy="${f1(G - 15 * s)}" r="${f1(3.8 * s)}" fill="none" stroke="${N.pine}" stroke-width="${f1(2.2 * s)}"/><circle cx="${f1(x)}" cy="${f1(G - 11.6 * s)}" r="${f1(1.1 * s)}" fill="${N.red}"/>`;
    // side windows with snowy sills
    [-1, 1].forEach((d, k) => {
      const wx = x + d * w * 0.3 - 5 * s;
      out += win(wx, top + 7 * s, 10 * s, 12 * s, r, { dark: o.dark, wake: k === 0 ? o.wake : 0, santa: k === 1 && o.santa });
      out += ledge(wx - 1.5 * s, top + 20 * s, 13 * s, 2.6 * s, r);
      lights.push(wx + 5 * s);
    });
    if (o.lights) out += `<g class="n-eaves">${XK.strand({ x1: L - ov + 3 * s, y1: top + 5 * s, x2: x, y2: py + 2 * s, sag: 1.2 * s, gap: 6.5 * s, seed: Math.floor(r() * 999), colors: o.lights === "vintage" ? VINTAGE : WARM, wire: "#0e1220", bulb: 1.15 * s, glow: 4.5 * s })}${XK.strand({ x1: x, y1: py + 2 * s, x2: R + ov - 3 * s, y2: top + 5 * s, sag: 1.2 * s, gap: 6.5 * s, seed: Math.floor(r() * 999), colors: o.lights === "vintage" ? VINTAGE.slice().reverse() : WARM, wire: "#0e1220", bulb: 1.15 * s, glow: 4.5 * s })}</g>`;
    // light on the snow from the windows and the door
    out += `<g class="n-spill">` + lights.map((lx) => XK.pool(lx, G + 4 * s, 16 * s, 4 * s, 0.9)).join("") + XK.pool(x, G + 3 * s, 12 * s, 3 * s, 0.6) + `</g>`;
    out += drift(x - w * 0.42, G, w * 0.55, 5 * s, r) + drift(x + w * 0.45, G, w * 0.5, 6 * s, r);
    return out + `</g>`;
  };

  // The workshop: brick, a central gable with a working clock, open doors spilling light, Santa now and then
  XK.workshop = function (x, G, s, r, o = {}) {
    const w = 168 * s, h = 62 * s, L = x - w / 2, R = x + w / 2, top = G - h, ov = 10 * s, py = top - 38 * s;
    const lights = o.vintage ? VINTAGE : WARM;
    let out = `<g class="n-workshop">`;
    out += XK.castShadow(L, R, G, h + 40 * s);
    out += `<ellipse cx="${f1(x)}" cy="${f1(G + 6 * s)}" rx="${f1(w * 0.75)}" ry="${f1(16 * s)}" fill="url(#nGlowSoft)"/>`;
    [[x - w * 0.32, py + 20 * s], [x + w * 0.3, py + 18 * s]].forEach(([cx, ct]) => {
      out += `<rect x="${f1(cx)}" y="${f1(ct)}" width="${f1(12 * s)}" height="${f1(30 * s)}" fill="${N.brickS}"/><rect x="${f1(cx + 8 * s)}" y="${f1(ct)}" width="${f1(4 * s)}" height="${f1(30 * s)}" fill="#8f525a" opacity=".3"/><rect x="${f1(cx - 2 * s)}" y="${f1(ct - 3 * s)}" width="${f1(16 * s)}" height="${f1(5 * s)}" rx="${f1(1.2 * s)}" fill="${N.brick}"/>`;
      out += ledge(cx - 2 * s, ct - 3 * s, 16 * s, 4 * s, r) + `<g class="n-smoke">${XK.smoke(cx + 6 * s, ct - 7 * s, { seed: Math.floor(r() * 1e6), puffs: 6, color: "#8d9bb6", scale: 1.15 * s })}</g>`;
    });
    // brick body, darker on the left (away from the moon)
    out += `<rect x="${f1(L)}" y="${f1(top)}" width="${f1(w)}" height="${f1(h)}" fill="${N.brick}"/><rect x="${f1(L)}" y="${f1(top)}" width="${f1(w * 0.2)}" height="${f1(h)}" fill="${N.brickS}"/><rect x="${f1(R - 2.5 * s)}" y="${f1(top)}" width="${f1(2.5 * s)}" height="${f1(h)}" fill="#a7b6d6" opacity=".2"/>`;
    let bricks = "";
    for (let yy = top + 6 * s, row = 0; yy < G - 2; yy += 6 * s, row++) for (let xx = L + (row % 2 ? 6 : 0) * s; xx < R - 8 * s; xx += 20 * s) if (r() < 0.4) bricks += `M${f1(xx)} ${f1(yy)} h${f1(10 * s)}`;
    out += `<path d="${bricks}" stroke="${N.brickD}" stroke-width="${f1(1.1 * s)}" opacity=".7"/>`;
    out += `<rect class="n-wash" x="${f1(L)}" y="${f1(top)}" width="${f1(w)}" height="${f1(h * 0.5)}" fill="url(#nWash)"/>`;
    // roof
    out += `<path d="M${f1(L - ov)} ${f1(top + 4 * s)} L${f1(L + 22 * s)} ${f1(py + 14 * s)} L${f1(R - 22 * s)} ${f1(py + 14 * s)} L${f1(R + ov)} ${f1(top + 4 * s)} Z" fill="${N.roof}"/>`;
    out += `<path d="M${f1(L - ov)} ${f1(top + 4 * s)} L${f1(L + 22 * s)} ${f1(py + 14 * s)} L${f1(x - 30 * s)} ${f1(py + 14 * s)} L${f1(x - 30 * s)} ${f1(top + 4 * s)} Z" fill="${N.roofS}" opacity=".7"/>`;
    let sh = ""; for (let yy = py + 22 * s; yy < top; yy += 6.5 * s) sh += `M${f1(L - ov + (yy - py) * 0.4)} ${f1(yy)} H${f1(R + ov - (yy - py) * 0.4)}`;
    out += `<path d="${sh}" stroke="${N.roofS}" stroke-width="${f1(1 * s)}" opacity=".9"/>`;
    out += roofSnowPoly([[L - ov, top + 4 * s], [L + 22 * s, py + 14 * s], [R - 22 * s, py + 14 * s], [R + ov, top + 4 * s]], 6.5 * s, r);
    // central gable, clock
    const gw = 52 * s, gt = py - 18 * s;
    out += `<path d="M${f1(x - gw / 2)} ${f1(top + 4 * s)} V${f1(py + 14 * s)} L${f1(x)} ${f1(gt)} L${f1(x + gw / 2)} ${f1(py + 14 * s)} V${f1(top + 4 * s)} Z" fill="${N.plaster}"/><path d="M${f1(x - gw / 2)} ${f1(top + 4 * s)} V${f1(py + 14 * s)} L${f1(x - gw * 0.2)} ${f1(py + 4 * s)} V${f1(top + 4 * s)} Z" fill="${N.plasterS}"/>`;
    out += `<path d="M${f1(x - gw / 2 - 7 * s)} ${f1(py + 17 * s)} L${f1(x)} ${f1(gt - 4 * s)} L${f1(x + gw / 2 + 7 * s)} ${f1(py + 17 * s)} L${f1(x + gw / 2 + 4 * s)} ${f1(py + 20 * s)} L${f1(x)} ${f1(gt + 2 * s)} L${f1(x - gw / 2 - 4 * s)} ${f1(py + 20 * s)} Z" fill="${N.greenS}"/>`;
    out += roofSnow(x - gw / 2 - 7 * s, x + gw / 2 + 7 * s, x, gt - 4 * s, py + 17 * s, 6 * s, r);
    const cy = py + 18 * s, cr = 10 * s;
    out += `<circle cx="${f1(x)}" cy="${f1(cy)}" r="${f1(cr * 2.6)}" fill="url(#nGlowSoft)"/>`;
    out += `<circle cx="${f1(x)}" cy="${f1(cy)}" r="${f1(cr + 2.2 * s)}" fill="${N.goldS}"/><circle cx="${f1(x)}" cy="${f1(cy)}" r="${f1(cr + 1 * s)}" fill="${N.gold}"/><circle cx="${f1(x)}" cy="${f1(cy)}" r="${f1(cr)}" fill="#fff4d8"/>`;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, rr = i % 3 ? 0.55 : 0.85; out += `<circle cx="${f1(x + Math.cos(a) * cr * 0.8)}" cy="${f1(cy + Math.sin(a) * cr * 0.8)}" r="${f1(rr * s)}" fill="${N.ink}"/>`; }
    // the hands show the real time: the live preview sets them; here they start at ten past ten
    out += `<g class="n-hand-h" data-clock="h" style="transform-origin:${f1(x)}px ${f1(cy)}px;transform:rotate(305deg)"><path d="M${f1(x)} ${f1(cy)} V${f1(cy - cr * 0.5)}" stroke="${N.ink}" stroke-width="${f1(1.6 * s)}" stroke-linecap="round"/></g><g class="n-hand-m" data-clock="m" style="transform-origin:${f1(x)}px ${f1(cy)}px;transform:rotate(60deg)"><path d="M${f1(x)} ${f1(cy)} V${f1(cy - cr * 0.78)}" stroke="${N.ink}" stroke-width="${f1(1 * s)}" stroke-linecap="round"/></g><circle cx="${f1(x)}" cy="${f1(cy)}" r="${f1(1.2 * s)}" fill="${N.ink}"/>`;
    // upper windows; one has Santa now and then, two have elves at work
    for (let i = 0, k = 0; i < 6; i++) {
      if (i === 2 || i === 3) continue;
      const wx = L + 14 * s + i * ((w - 28 * s) / 6) + 2 * s;
      out += win(wx, top + 8 * s, 11 * s, 14 * s, r, { santa: k === 2 && o.santaWin ? o.santaWin : 0, elves: (k === 0 || k === 3) && o.elfWin ? o.elfWin + k * 3 : 0 });
      out += ledge(wx - 1.5 * s, top + 22 * s, 14 * s, 2.6 * s, r); k++;
    }
    // open doors spilling light onto the snow
    const dw = 36 * s, dh = 30 * s;
    out += XK.pool(x, G + 6 * s, dw * 1.9, 9 * s, 1);
    out += `<path d="M${f1(x - dw / 2)} ${f1(G)} V${f1(G - dh + dw / 2)} A${f1(dw / 2)} ${f1(dw / 2)} 0 0 1 ${f1(x + dw / 2)} ${f1(G - dh + dw / 2)} V${f1(G)} Z" fill="url(#nDoor)"/>`;
    // workbench silhouettes inside
    out += `<path d="M${f1(x - dw * 0.4)} ${f1(G - 7 * s)} h${f1(dw * 0.8)} v${f1(1.6 * s)} h${f1(-dw * 0.8)} Z M${f1(x - dw * 0.34)} ${f1(G - 5.4 * s)} v${f1(5.4 * s)} M${f1(x + dw * 0.34)} ${f1(G - 5.4 * s)} v${f1(5.4 * s)}" stroke="#8a4a26" stroke-width="${f1(1.2 * s)}" fill="#8a4a26" opacity=".6"/>`;
    out += `<path d="M${f1(x - dw / 2)} ${f1(G)} V${f1(G - dh + dw / 2)} A${f1(dw / 2)} ${f1(dw / 2)} 0 0 1 ${f1(x + dw / 2)} ${f1(G - dh + dw / 2)} V${f1(G)}" fill="none" stroke="${N.logD}" stroke-width="${f1(3 * s)}"/>`;
    out += `<path d="M${f1(x - dw / 2 - 9 * s)} ${f1(G)} V${f1(G - dh + 6 * s)} L${f1(x - dw / 2)} ${f1(G - dh + 3 * s)} V${f1(G)} Z" fill="${N.greenD}"/><path d="M${f1(x + dw / 2 + 9 * s)} ${f1(G)} V${f1(G - dh + 6 * s)} L${f1(x + dw / 2)} ${f1(G - dh + 3 * s)} V${f1(G)} Z" fill="${N.greenS}"/>`;
    // sign
    const sw = 72 * s, sy = top + 3 * s;
    out += `<rect x="${f1(x - sw / 2)}" y="${f1(sy)}" width="${f1(sw)}" height="${f1(14 * s)}" rx="${f1(3 * s)}" fill="${N.greenD}" stroke="${N.gold}" stroke-width="${f1(1.1 * s)}"/>`;
    out += `<text x="${f1(x)}" y="${f1(sy + 10 * s)}" text-anchor="middle" font-family="Fredoka, ui-rounded, system-ui, sans-serif" font-weight="600" font-size="${f1(8.2 * s)}" fill="${N.cream}" letter-spacing=".05em">STORE LISTS CO.</text>`;
    out += ledge(x - sw / 2 - 1, sy, sw + 2, 3 * s, r);
    // lights along the eaves, following the roof
    out += `<g class="n-eaves">${XK.strand({ x1: L - ov + 6 * s, y1: top + 6 * s, x2: x - gw / 2 - 2 * s, y2: top + 6 * s, sag: 3 * s, gap: 8 * s, seed: Math.floor(r() * 999), colors: lights, wire: "#0e1220", bulb: 1.4 * s, glow: 5.5 * s })}${XK.strand({ x1: x + gw / 2 + 2 * s, y1: top + 6 * s, x2: R + ov - 6 * s, y2: top + 6 * s, sag: 3 * s, gap: 8 * s, seed: Math.floor(r() * 999), colors: lights, wire: "#0e1220", bulb: 1.4 * s, glow: 5.5 * s })}` +
      `${XK.strand({ x1: x - gw / 2 - 6 * s, y1: py + 19 * s, x2: x, y2: gt - 2 * s, sag: 0.8 * s, gap: 7 * s, seed: Math.floor(r() * 999), colors: lights, wire: "#0e1220", bulb: 1.2 * s, glow: 4.5 * s })}${XK.strand({ x1: x, y1: gt - 2 * s, x2: x + gw / 2 + 6 * s, y2: py + 19 * s, sag: 0.8 * s, gap: 7 * s, seed: Math.floor(r() * 999), colors: lights, wire: "#0e1220", bulb: 1.2 * s, glow: 4.5 * s })}</g>`;
    out += drift(L + 6 * s, G, 40 * s, 7 * s, r) + drift(R - 8 * s, G, 46 * s, 8 * s, r);
    // Santa steps out of the door now and then, waves, and goes back in
    if (o.santa) out += `<g class="n-santadoor" style="animation-duration:${f2(o.santa)}s;animation-delay:${f2(-r.range(0, o.santa))}s">${XK.santa(x + 2 * s, G + 1, s * 0.86)}</g>`;
    return out + `</g>`;
  };

  // A Christmas tree: tiers with shade, bead garlands, ornaments, bulbs in four patterns (click to cycle), a star
  XK.tree = function (x, G, s, r, o = {}) {
    const h = 118 * s, tiers = 4, id = XK.id("tr");
    let out = `<g class="n-tree" data-xi="tree" data-xfx="tree" data-xmode="cycle4">`;
    out += `<circle class="n-treeglow" cx="${f1(x)}" cy="${f1(G - h * 0.42)}" r="${f1(h * 0.95)}" fill="url(#nTreeGlow)"/>`;
    out += XK.pool(x, G + 4 * s, 70 * s, 9 * s, 1, "n-treepool");
    out += XK.castShadow(x - 30 * s, x + 30 * s, G, h * 0.7);
    out += `<rect x="${f1(x - 4 * s)}" y="${f1(G - 12 * s)}" width="${f1(8 * s)}" height="${f1(12 * s)}" fill="${N.logS}"/>`;
    const bulbs = [], orns = [];
    for (let i = 0; i < tiers; i++) {
      const t = i / tiers, yb = G - 10 * s - (h - 22 * s) * t * 0.92, hw = 44 * s * (1 - t * 0.72), th = 38 * s * (1 - t * 0.25), yt = yb - th, scal = 5;
      let body = `M${f1(x)} ${f1(yt)} Q${f1(x + hw * 0.4)} ${f1(yt + th * 0.5)} ${f1(x + hw)} ${f1(yb)}`;
      for (let k = scal; k > 0; k--) { const xa = x - hw + (2 * hw * k) / scal, xb = x - hw + (2 * hw * (k - 1)) / scal; body += ` Q${f1((xa + xb) / 2)} ${f1(yb + 5 * s)} ${f1(xb)} ${f1(yb)}`; }
      body += ` Q${f1(x - hw * 0.4)} ${f1(yt + th * 0.5)} ${f1(x)} ${f1(yt)} Z`;
      out += `<path d="${body}" fill="${N.pine}"/>`;
      // the left is in shade, the right edge catches the moon, the middle is warm from the bulbs
      out += `<clipPath id="${id}${i}"><path d="${body}"/></clipPath><g clip-path="url(#${id}${i})"><rect x="${f1(x - hw)}" y="${f1(yt)}" width="${f1(hw * 0.85)}" height="${f1(th + 6 * s)}" fill="${N.pineS}"/><rect x="${f1(x + hw * 0.62)}" y="${f1(yt)}" width="${f1(hw)}" height="${f1(th + 6 * s)}" fill="${N.pineHi}" opacity=".8"/><ellipse cx="${f1(x)}" cy="${f1(yb - th * 0.4)}" rx="${f1(hw * 0.7)}" ry="${f1(th * 0.5)}" fill="#ffb867" opacity=".1"/></g>`;
      for (let k = 0; k < scal; k++) if (r() < 0.45) { const cx = x - hw + (2 * hw * (k + 0.5)) / scal; out += `<path d="M${f1(cx - (hw / scal) * 0.55)} ${f1(yb + 2.6 * s)} Q${f1(cx)} ${f1(yb + 0.6 * s)} ${f1(cx + (hw / scal) * 0.55)} ${f1(yb + 2.6 * s)} Q${f1(cx)} ${f1(yb + 3.4 * s)} ${f1(cx - (hw / scal) * 0.55)} ${f1(yb + 2.6 * s)} Z" fill="${cx > x ? N.snow : N.snowS}" opacity=".8"/>`; }
      const gy = yb - th * 0.38;
      out += `<path d="M${f1(x - hw * 0.72)} ${f1(gy - 4 * s)} Q${f1(x)} ${f1(gy + 8 * s)} ${f1(x + hw * 0.72)} ${f1(gy - 2 * s)}" fill="none" stroke="${N.gold}" stroke-width="${f1(1.5 * s)}" stroke-dasharray="0.1 ${f1(3 * s)}" stroke-linecap="round" opacity=".9"/>`;
      for (let k = 0; k < 5 + (tiers - i); k++) bulbs.push([x + r.range(-hw * 0.78, hw * 0.78), yb - r.range(3, th * 0.82)]);
      for (let k = 0; k < 2; k++) orns.push([x + r.range(-hw * 0.6, hw * 0.6), yb - r.range(4, th * 0.5)]);
    }
    orns.forEach(([ox, oy], k) => { const c = [N.red, N.gold, "#6f9ad8", N.cream][k % 4]; out += `<circle cx="${f1(ox)}" cy="${f1(oy)}" r="${f1(3 * s)}" fill="${c}"/><circle cx="${f1(ox + 0.9 * s)}" cy="${f1(oy - 1 * s)}" r="${f1(1 * s)}" fill="#fff" opacity=".65"/>`; });
    // bulbs: the outer group follows the pattern, the inner one twinkles on its own clock
    const top = G - h, span = h;
    bulbs.forEach(([lx, ly], k) => {
      const c = VINTAGE[k % 4], chase = f2(-((ly - top) / span) * 1.6), dur = f2(r.range(1.8, 5.5)), del = f2(-r.range(0, 5));
      out += `<g class="n-tb" style="animation-delay:${chase}s"><g class="xk-bulb" style="animation-duration:${dur}s;animation-delay:${del}s">` +
        `<circle class="n-tbc" cx="${f1(lx)}" cy="${f1(ly)}" r="${f1(4.6 * s)}" fill="${c}" opacity=".28"/><circle class="n-tbc" cx="${f1(lx)}" cy="${f1(ly)}" r="${f1(1.5 * s)}" fill="${c}"/>` +
        `<circle class="n-tbw" cx="${f1(lx)}" cy="${f1(ly)}" r="${f1(4.6 * s)}" fill="#ffe7b0" opacity="0"/><circle class="n-tbw" cx="${f1(lx)}" cy="${f1(ly)}" r="${f1(1.5 * s)}" fill="#fff4d6" opacity="0"/></g></g>`;
    });
    const sy = G - h - 2 * s;
    let star = ""; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = (i % 2 ? 4 : 10) * s; star += `${i ? "L" : "M"}${f1(x + Math.cos(a) * rr)} ${f1(sy + Math.sin(a) * rr)} `; }
    out += `<g class="n-star" style="transform-origin:${f1(x)}px ${f1(sy)}px"><circle cx="${f1(x)}" cy="${f1(sy)}" r="${f1(28 * s)}" fill="url(#nStarGlow)"/><path d="${star}Z" fill="#ffe08a" stroke="${N.goldS}" stroke-width="${f1(0.8 * s)}" stroke-linejoin="round"/><path d="M${f1(x)} ${f1(sy - 10 * s)} L${f1(x + 2.2 * s)} ${f1(sy - 2 * s)} L${f1(x)} ${f1(sy)} Z" fill="#fff6d0" opacity=".8"/></g>`;
    // presents under the tree, catching the warm light
    [[-27, 14, 12, N.red, N.gold], [-12, 10, 9, N.navy, N.cream], [14, 15, 11, N.cream, N.red], [29, 9, 8, N.green, N.gold]].forEach(([dx, bw, bh, c, rb]) => {
      const bx = x + dx * s - (bw * s) / 2, by = G - bh * s;
      out += `<rect x="${f1(bx)}" y="${f1(by)}" width="${f1(bw * s)}" height="${f1(bh * s)}" rx="${f1(1 * s)}" fill="${c}"/><rect x="${f1(bx)}" y="${f1(by)}" width="${f1(bw * s * 0.35)}" height="${f1(bh * s)}" fill="#000" opacity=".22"/>`;
      out += `<rect x="${f1(bx + (bw * s) / 2 - 1 * s)}" y="${f1(by)}" width="${f1(2 * s)}" height="${f1(bh * s)}" fill="${rb}"/><path d="M${f1(bx + (bw * s) / 2)} ${f1(by)} q${f1(-4 * s)} ${f1(-5 * s)} ${f1(-5 * s)} ${f1(-1 * s)} q${f1(1 * s)} ${f1(2 * s)} ${f1(5 * s)} ${f1(1 * s)} q${f1(4 * s)} ${f1(-5 * s)} ${f1(5 * s)} ${f1(-1 * s)} q${f1(-1 * s)} ${f1(2 * s)} ${f1(-5 * s)} ${f1(1 * s)}" fill="${rb}"/>`;
      out += `<path d="M${f1(bx - 1)} ${f1(by + 0.5)} q${f1((bw * s) / 2)} ${f1(-2.4 * s)} ${f1(bw * s + 2)} 0 Z" fill="${N.snow}" opacity=".85"/>`;
    });
    out += drift(x, G + 1, 110 * s, 4 * s, r);
    return out + `</g>`;
  };

  XK.stable = function (x, G, s, r) {
    const w = 64 * s, h = 34 * s, L = x - w / 2, R = x + w / 2, top = G - h;
    let o = `<g class="n-stable">` + XK.castShadow(L, R, G, h + 24 * s);
    o += `<rect x="${f1(L)}" y="${f1(top)}" width="${f1(w)}" height="${f1(h)}" fill="${N.logS}"/><rect x="${f1(L)}" y="${f1(top)}" width="${f1(w * 0.25)}" height="${f1(h)}" fill="${N.logD}"/><rect x="${f1(R - 2 * s)}" y="${f1(top)}" width="${f1(2 * s)}" height="${f1(h)}" fill="#8ea3c8" opacity=".22"/>`;
    let pl = ""; for (let xx = L + 6 * s; xx < R; xx += 6 * s) pl += `M${f1(xx)} ${f1(top)} V${f1(G)}`;
    o += `<path d="${pl}" stroke="${N.logD}" stroke-width="${f1(0.7 * s)}" opacity=".6"/>`;
    const p = [[L - 6 * s, top + 3 * s], [L + 4 * s, top - 14 * s], [x, top - 24 * s], [R - 4 * s, top - 14 * s], [R + 6 * s, top + 3 * s]];
    o += `<path d="M${p.map((q) => `${f1(q[0])} ${f1(q[1])}`).join(" L")} Z" fill="${N.redS}"/><path d="M${f1(L - 6 * s)} ${f1(top + 3 * s)} L${f1(L + 4 * s)} ${f1(top - 14 * s)} L${f1(x)} ${f1(top - 24 * s)} L${f1(x)} ${f1(top + 3 * s)} Z" fill="#5a1a26"/>`;
    o += roofSnow(L - 6 * s, R + 6 * s, x, top - 24 * s, top + 3 * s, 6 * s, r);
    o += `<rect x="${f1(x - 6 * s)}" y="${f1(top - 11 * s)}" width="${f1(12 * s)}" height="${f1(9 * s)}" fill="#2a1a14"/><path d="M${f1(x - 5 * s)} ${f1(top - 3 * s)} q${f1(2 * s)} ${f1(-4 * s)} ${f1(4 * s)} 0 q${f1(2 * s)} ${f1(-5 * s)} ${f1(5 * s)} 0" fill="#c79a4c" opacity=".75"/>`;
    o += `<rect x="${f1(x - 11 * s)}" y="${f1(G - 22 * s)}" width="${f1(22 * s)}" height="${f1(22 * s)}" fill="${N.redS}"/><path d="M${f1(x - 11 * s)} ${f1(G - 22 * s)} L${f1(x + 11 * s)} ${f1(G)} M${f1(x + 11 * s)} ${f1(G - 22 * s)} L${f1(x - 11 * s)} ${f1(G)}" stroke="${N.creamS}" stroke-width="${f1(1.8 * s)}"/><rect x="${f1(x - 11 * s)}" y="${f1(G - 22 * s)}" width="${f1(22 * s)}" height="${f1(22 * s)}" fill="none" stroke="${N.creamS}" stroke-width="${f1(1.8 * s)}"/>`;
    // a lantern by the door, its light on the wall and the snow
    o += `<g class="n-flicker" style="animation-duration:4.7s"><circle cx="${f1(R - 6 * s)}" cy="${f1(top + 9 * s)}" r="${f1(12 * s)}" fill="url(#nGlow)"/><rect x="${f1(R - 8 * s)}" y="${f1(top + 6 * s)}" width="${f1(4 * s)}" height="${f1(6 * s)}" rx="${f1(1 * s)}" fill="${N.winHot}" stroke="${N.logD}" stroke-width="${f1(0.6 * s)}"/></g>`;
    o += XK.pool(R - 6 * s, G + 3 * s, 22 * s, 4 * s, 0.8);
    return o + drift(x, G, w * 1.1, 4 * s, r) + `</g>`;
  };

  XK.fence = function (x1, x2, G, s) {
    let o = `<g class="n-fence">`;
    for (let x = x1; x <= x2; x += 13 * s) o += `<rect x="${f1(x - 1.5 * s)}" y="${f1(G - 13 * s)}" width="${f1(3 * s)}" height="${f1(14 * s)}" rx="${f1(1 * s)}" fill="${N.logS}"/><ellipse cx="${f1(x)}" cy="${f1(G - 13 * s)}" rx="${f1(2.4 * s)}" ry="${f1(1.4 * s)}" fill="${N.snow}"/>`;
    o += `<rect x="${f1(x1)}" y="${f1(G - 10 * s)}" width="${f1(x2 - x1)}" height="${f1(2 * s)}" fill="${N.log}"/><rect x="${f1(x1)}" y="${f1(G - 5 * s)}" width="${f1(x2 - x1)}" height="${f1(2 * s)}" fill="${N.log}"/><rect x="${f1(x1)}" y="${f1(G - 11 * s)}" width="${f1(x2 - x1)}" height="${f1(1.1 * s)}" fill="${N.snow}"/>`;
    return o + `</g>`;
  };

  XK.chapel = function (x, G, s, r) {
    const w = 34 * s, hw = w / 2, wall = 44 * s, top = G - wall;
    let o = `<g class="n-chapel">` + XK.castShadow(x - hw, x + hw, G, wall + 60 * s);
    o += `<path d="M${f1(x - hw)} ${f1(G)} V${f1(top)} L${f1(x)} ${f1(top - 16 * s)} L${f1(x + hw)} ${f1(top)} V${f1(G)} Z" fill="${N.plasterS}"/><path d="M${f1(x - hw)} ${f1(G)} V${f1(top)} L${f1(x - hw * 0.3)} ${f1(top - 11 * s)} V${f1(G)} Z" fill="#5d5749"/>`;
    o += `<rect x="${f1(x - 6 * s)}" y="${f1(top - 40 * s)}" width="${f1(12 * s)}" height="${f1(26 * s)}" fill="${N.plasterS}"/>`;
    o += `<path d="M${f1(x - 8 * s)} ${f1(top - 38 * s)} L${f1(x)} ${f1(top - 66 * s)} L${f1(x + 8 * s)} ${f1(top - 38 * s)} Z" fill="${N.roofS}"/>`;
    o += `<path d="M${f1(x + 8.5 * s)} ${f1(top - 37 * s)} Q${f1(x + 4 * s)} ${f1(top - 46 * s)} ${f1(x)} ${f1(top - 64 * s)} L${f1(x - 1.5 * s)} ${f1(top - 58 * s)} Q${f1(x + 2 * s)} ${f1(top - 44 * s)} ${f1(x + 6 * s)} ${f1(top - 36 * s)} Z" fill="${N.snowHi}"/>`;
    o += `<path d="M${f1(x)} ${f1(top - 66 * s)} V${f1(top - 74 * s)} M${f1(x - 2.5 * s)} ${f1(top - 71 * s)} H${f1(x + 2.5 * s)}" stroke="${N.gold}" stroke-width="${f1(1 * s)}"/>`;
    o += win(x - 2.5 * s, top - 30 * s, 5 * s, 7 * s, r, { cross: false });
    o += roofSnow(x - hw - 5 * s, x + hw + 5 * s, x, top - 16 * s, top + 2 * s, 5 * s, r);
    o += win(x - 5 * s, top + 9 * s, 10 * s, 26 * s, r, { cross: true });
    o += XK.pool(x, G + 3 * s, 20 * s, 4 * s, 0.8);
    return o + drift(x, G, w * 1.6, 5 * s, r) + `</g>`;
  };

  // A railway station platform with a stack of presents the train collects when it stops
  XK.station = function (x, T, s, r) {
    let o = `<g class="n-station">`;
    o += `<rect x="${f1(x - 44 * s)}" y="${f1(T - 7 * s)}" width="${f1(88 * s)}" height="${f1(6 * s)}" fill="${N.logS}"/><rect x="${f1(x - 44 * s)}" y="${f1(T - 7 * s)}" width="${f1(88 * s)}" height="${f1(1.6 * s)}" fill="${N.snow}"/>`;
    // lamp on the platform
    o += `<rect x="${f1(x + 36 * s)}" y="${f1(T - 40 * s)}" width="${f1(2 * s)}" height="${f1(33 * s)}" fill="${N.iron}"/><circle cx="${f1(x + 37 * s)}" cy="${f1(T - 42 * s)}" r="${f1(14 * s)}" fill="url(#nGlow)"/><rect x="${f1(x + 34.5 * s)}" y="${f1(T - 46 * s)}" width="${f1(5 * s)}" height="${f1(6 * s)}" rx="${f1(1 * s)}" fill="${N.winHot}"/>`;
    o += XK.pool(x + 30 * s, T - 4 * s, 26 * s, 3.5 * s, 0.9);
    // the stack: the top two go into the train at the stop
    [[-30, 12, 10, N.red, N.gold, ""], [-17, 11, 9, N.navy, N.cream, ""], [-24, 9, 8, N.green, N.gold, "n-load1"], [-8, 8, 7, N.cream, N.red, "n-load2"]].forEach(([dx, bw, bh, c, rb, cls], i) => {
      const bx = x + dx * s, by = T - 7 * s - bh * s - (i === 2 ? 10 * s : 0);
      o += `<g class="${cls}"><rect x="${f1(bx)}" y="${f1(by)}" width="${f1(bw * s)}" height="${f1(bh * s)}" rx="${f1(0.8 * s)}" fill="${c}"/><rect x="${f1(bx)}" y="${f1(by)}" width="${f1(bw * s * 0.35)}" height="${f1(bh * s)}" fill="#000" opacity=".2"/><rect x="${f1(bx + (bw * s) / 2 - 0.8 * s)}" y="${f1(by)}" width="${f1(1.6 * s)}" height="${f1(bh * s)}" fill="${rb}"/><path d="M${f1(bx - 0.5)} ${f1(by + 0.4)} q${f1((bw * s) / 2)} ${f1(-2 * s)} ${f1(bw * s + 1)} 0 Z" fill="${N.snow}"/></g>`;
    });
    // the elf in charge of loading
    o += `<g transform="translate(${f1(x + 8 * s)} ${f1(T - 7 * s)})"><g class="n-loader">${XK.elf("wave", s * 0.9, { tunic: N.navy, hat: N.red, leg: N.red, collar: N.cream, box: N.red })}</g></g>`;
    return o + `</g>`;
  };

  // A tunnel portal cut into a snowy hillside: the train comes out of the dark and goes back into it.
  // Drawn twice: the dark mouth behind the train, the stone arch and hill in front of it.
  XK.tunnel = function (x, T, s, side, far) {
    const w = 46 * s, h = 46 * s, dir = side === "left" ? 1 : -1;
    const hill = side === "left"
      ? `M${f1(x - 200 * s)} ${f1(T + 20 * s)} L${f1(x - 200 * s)} ${f1(T - 110 * s)} Q${f1(x - 60 * s)} ${f1(T - 120 * s)} ${f1(x + 30 * s)} ${f1(T - 52 * s)} Q${f1(x + 70 * s)} ${f1(T - 20 * s)} ${f1(x + 90 * s)} ${f1(T + 20 * s)} Z`
      : `M${f1(x + 200 * s)} ${f1(T + 20 * s)} L${f1(x + 200 * s)} ${f1(T - 110 * s)} Q${f1(x + 60 * s)} ${f1(T - 120 * s)} ${f1(x - 30 * s)} ${f1(T - 52 * s)} Q${f1(x - 70 * s)} ${f1(T - 20 * s)} ${f1(x - 90 * s)} ${f1(T + 20 * s)} Z`;
    const arch = `M${f1(x - w / 2)} ${f1(T + 4 * s)} V${f1(T - h + w / 2)} A${f1(w / 2)} ${f1(w / 2)} 0 0 1 ${f1(x + w / 2)} ${f1(T - h + w / 2)} V${f1(T + 4 * s)} Z`;
    const id = XK.id("tn"), rr = XK.rng(Math.round(x));
    let hillPines = "";
    for (let i = 0; i < 7; i++) { const px = x - dir * (40 + i * 22) * s + rr.range(-6, 6) * s, py = T - (side === "left" ? (px < x ? 112 : 60) : (px > x ? 112 : 60)) * s * rr.range(0.85, 1); hillPines += XK.pine(px, py + 8 * s, rr.range(34, 58) * s, { r: rr, fill: "#0f1b33", lit: "#182945", snow: "#a9bcd8", snowOp: 0.8, tiers: 4 }); }
    const back = `<path d="${arch}" fill="#03060c"/>`;
    // the front: hill with the arch cut out, stones round the arch, snow on top, a lantern
    const front = `<defs><mask id="${id}"><rect x="${f1(x - 220 * s)}" y="${f1(T - 160 * s)}" width="${f1(440 * s)}" height="${f1(200 * s)}" fill="#fff"/><path d="${arch}" fill="#000"/></mask></defs>` +
      `<g mask="url(#${id})"><path d="${hill}" fill="url(#nHill)"/><path d="${hill}" fill="#0a1426" opacity="${far ? 0.55 : 0.18}"/>` +
      `<path d="M${f1(x - w / 2 - 7 * s)} ${f1(T + 4 * s)} V${f1(T - h + w / 2)} A${f1(w / 2 + 7 * s)} ${f1(w / 2 + 7 * s)} 0 0 1 ${f1(x + w / 2 + 7 * s)} ${f1(T - h + w / 2)} V${f1(T + 4 * s)} Z" fill="#4b5670"/>` +
      Array.from({ length: 9 }, (_, i) => { const a = Math.PI + (i / 8) * Math.PI, rx = x + Math.cos(a) * (w / 2 + 3.5 * s), ry = T - h + w / 2 + Math.sin(a) * (w / 2 + 3.5 * s); return `<circle cx="${f1(rx)}" cy="${f1(ry)}" r="${f1(3 * s)}" fill="${i > 4 ? "#6b7895" : "#3c465c"}"/>`; }).join("") +
      `</g>` + hillPines +
      `<path d="M${f1(x - w / 2 - 12 * s)} ${f1(T - h - 2 * s)} Q${f1(x)} ${f1(T - h - 16 * s)} ${f1(x + w / 2 + 12 * s)} ${f1(T - h - 2 * s)} Q${f1(x)} ${f1(T - h - 6 * s)} ${f1(x - w / 2 - 12 * s)} ${f1(T - h - 2 * s)} Z" fill="${N.snowHi}"/>` +
      `<g class="n-flicker" style="animation-duration:5.3s"><circle cx="${f1(x + dir * (w / 2 + 14 * s))}" cy="${f1(T - h * 0.7)}" r="${f1(14 * s)}" fill="url(#nGlow)"/><rect x="${f1(x + dir * (w / 2 + 14 * s) - 2 * s)}" y="${f1(T - h * 0.7 - 3 * s)}" width="${f1(4 * s)}" height="${f1(6 * s)}" rx="${f1(1 * s)}" fill="${N.winHot}" stroke="${N.iron}" stroke-width="${f1(0.6 * s)}"/></g>`;
    return { back, front };
  };

  // ---------- props ----------
  XK.lamp = function (x, G, s, r) {
    return `<g class="n-lamp">${XK.pool(x, G + 3 * s, 30 * s, 6 * s, 1)}<g transform="translate(${f1(x)} ${f1(G)}) scale(${s})">
      <circle cx="0" cy="-46" r="22" fill="url(#nGlow)" class="n-flicker" style="animation-duration:${f2(r.range(4, 8))}s;animation-delay:${f2(-r.range(0, 8))}s"/>
      <rect x="-1.4" y="-40" width="2.8" height="40" fill="${N.iron}"/><rect x=".2" y="-40" width="1.2" height="40" fill="${N.ironHi}" opacity=".6"/><rect x="-3.4" y="-2.4" width="6.8" height="2.6" rx=".6" fill="${N.iron}"/>
      <path d="M-5 -40 h10 l-2 -10 h-6 Z" fill="${N.winHot}" stroke="${N.iron}" stroke-width="1.2"/><path d="M-6 -51 h12 l-6 -5 Z" fill="${N.iron}"/>
      <path d="M-7 -51.6 Q0 -58 7 -51.6 Q0 -53.4 -7 -51.6 Z" fill="${N.snowHi}"/>
      <circle cx="0" cy="-30" r="4.2" fill="none" stroke="${N.pine}" stroke-width="2"/><path d="M-1.6 -26.6 l1.6 2.4 l1.6 -2.4" fill="${N.red}"/>
    </g></g>`;
  };

  XK.snowman = function (x, G, s) {
    return `<g class="n-snowman" data-xi="snowman" data-xfx="snowman" data-xmode="pulse"><g transform="translate(${f1(x)} ${f1(G)}) scale(${s})"><g class="n-sm">
      <ellipse cx="-6" cy="1" rx="16" ry="2.4" fill="#06101f" opacity=".35"/>
      <circle cx="0" cy="-10" r="11" fill="${N.snowS}"/><path d="M0 -21 A11 11 0 0 1 0 1 A9 11 0 0 0 0 -21 Z" fill="${N.snow}"/><path d="M5 -19.4 A11 11 0 0 1 9 -6" stroke="${N.snowHi}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <circle cx="0" cy="-26" r="7.6" fill="${N.snowS}"/><path d="M0 -33.6 A7.6 7.6 0 0 1 0 -18.4 A6 7.6 0 0 0 0 -33.6 Z" fill="${N.snow}"/><path d="M3.6 -32.2 A7.6 7.6 0 0 1 6.4 -24" stroke="${N.snowHi}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <circle cx="0" cy="-38" r="5.6" fill="${N.snowS}"/><path d="M0 -43.6 A5.6 5.6 0 0 1 0 -32.4 A4.4 5.6 0 0 0 0 -43.6 Z" fill="${N.snow}"/>
      <circle cx="0" cy="-27" r=".9" fill="${N.ink}"/><circle cx="0" cy="-23.4" r=".9" fill="${N.ink}"/><circle cx="0" cy="-13" r="1" fill="${N.ink}"/>
      <circle cx="-2" cy="-39" r=".8" fill="${N.ink}"/><circle cx="2" cy="-39" r=".8" fill="${N.ink}"/>
      <path d="M0 -37.4 L7 -36.4 L0 -35.6 Z" fill="#d9783a"/>
      <g class="n-smarm" style="transform-origin:6px -28px"><path d="M6 -28 L15 -33 M12.4 -31.6 L14.6 -35.4" stroke="${N.logS}" stroke-width="1.2" stroke-linecap="round"/></g>
      <path d="M-6 -28 L-15 -34 M-12.6 -32.4 L-14 -36" stroke="${N.logS}" stroke-width="1.2" stroke-linecap="round"/>
      <path d="M-5.6 -33.2 Q0 -30 5.6 -33.2 L5.6 -31 Q0 -28 -5.6 -31 Z" fill="${N.red}"/>
      <g class="n-scarf" style="transform-origin:4px -31px"><path d="M3 -31 L8 -24 L10.6 -25.4 L5.6 -32 Z" fill="${N.red}"/><path d="M8 -24 l.6 1.6 M9.2 -24.6 l.8 1.4 M10.2 -25.2 l.8 1.4" stroke="${N.redS}" stroke-width=".7"/></g>
      <g class="n-tophat"><rect x="-6.4" y="-44.2" width="12.8" height="2" rx="1" fill="#141a28"/><rect x="-4.4" y="-52" width="8.8" height="8" rx="1" fill="#141a28"/><rect x="2" y="-52" width="2.4" height="8" fill="#3a4a6a" opacity=".5"/><rect x="-4.4" y="-46.6" width="8.8" height="1.6" fill="${N.red}"/><circle cx="3" cy="-46" r="1.4" fill="${N.pineHi}"/></g>
    </g></g></g>`;
  };

  XK.mailbox = function (x, G, s) {
    return `<g class="n-mail" data-xi="mail" data-xfx="mail" data-xmode="pulse"><g transform="translate(${f1(x)} ${f1(G)}) scale(${s})">
      <ellipse cx="-4" cy="0.5" rx="9" ry="1.6" fill="#06101f" opacity=".35"/>
      <rect x="-1.4" y="-18" width="2.8" height="18" fill="${N.logS}"/>
      <path d="M-8 -18 V-28 A8 6 0 0 1 8 -28 V-18 Z" fill="${N.red}"/><path d="M-8 -18 V-28 A8 6 0 0 1 -3 -33.4 V-18 Z" fill="${N.redS}"/>
      <path d="M-9 -33 Q0 -38 9 -33 Q8 -31 0 -32.6 Q-8 -31 -9 -33 Z" fill="${N.snowHi}"/>
      <g class="n-letter"><rect x="-5" y="-26" width="7" height="4.6" rx=".4" fill="${N.cream}"/><path d="M-5 -26 l3.5 2.6 l3.5 -2.6" stroke="${N.creamS}" stroke-width=".5" fill="none"/><circle cx="-1.5" cy="-23" r=".9" fill="${N.red}"/></g>
      <g class="n-flag" style="transform-origin:8px -20px"><path d="M8 -20 h1.6 v-10 h5 v4 h-5" fill="${N.gold}" stroke="${N.goldS}" stroke-width=".4"/></g>
    </g></g>`;
  };

  XK.signpost = function (x, G, s, labels) {
    const id = XK.id("pole");
    let o = `<g transform="translate(${f1(x)} ${f1(G)}) scale(${s})" class="n-sign"><ellipse cx="-8" cy="1" rx="10" ry="1.6" fill="#06101f" opacity=".35"/><defs><clipPath id="${id}"><rect x="-2.6" y="-62" width="5.2" height="62" rx="2.6"/></clipPath></defs>
      <rect x="-2.6" y="-62" width="5.2" height="62" rx="2.6" fill="${N.cream}"/><g clip-path="url(#${id})">`;
    for (let y = -70; y < 4; y += 7) o += `<path d="M-4 ${y} L4 ${y - 5} L4 ${y - 1.6} L-4 ${y + 3.4} Z" fill="${N.red}"/>`;
    o += `<rect x="-2.6" y="-62" width="2" height="62" fill="#000" opacity=".25"/></g><circle cx="0" cy="-63" r="3" fill="${N.gold}"/>`;
    labels.forEach((t, i) => {
      const y = -54 + i * 13, dir = i % 2 ? -1 : 1, w = 9 + t.length * 4.3, x0 = dir > 0 ? 2 : -2 - w;
      const pts = dir > 0 ? `${x0} ${y} h${w} l5 4.5 l-5 4.5 h${-w} Z` : `${x0 + w} ${y} h${-w} l-5 4.5 l5 4.5 h${w} Z`;
      o += `<path d="M${pts}" fill="${N.log}" stroke="${N.logD}" stroke-width=".7"/><text x="${f1(x0 + w / 2 + (dir > 0 ? 1 : -1))}" y="${f1(y + 6.4)}" text-anchor="middle" font-family="Fredoka, ui-rounded, system-ui, sans-serif" font-weight="600" font-size="6.6" fill="${N.cream}">${t}</text>`;
      o += `<path d="M${f1(x0 - (dir < 0 ? 4 : 0))} ${f1(y + 0.4)} q${f1(w / 2)} -3 ${f1(w + 4)} 0 q${f1(-w / 2)} 1.2 ${f1(-w - 4)} 0 Z" fill="${N.snow}"/>`;
    });
    return o + `</g>`;
  };

  // Footprints wandering across the snow between two points
  XK.footprints = function (x0, y0, x1, y1, n, s, r, op = 0.85) {
    let o = `<g class="n-steps" opacity="${f2(op)}">`;
    const ang = Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), x = x0 + (x1 - x0) * t + Math.sin(t * 6 + 1) * 6 * s, y = y0 + (y1 - y0) * t + Math.sin(t * 9) * 1.2 * s + (i % 2 ? 1.6 : -1.6) * s;
      o += `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(1.9 * s)}" ry="${f1(0.9 * s)}" transform="rotate(${f1(ang)} ${f1(x)} ${f1(y)})" fill="${N.snowD}"/><ellipse cx="${f1(x + 0.4 * s)}" cy="${f1(y - 0.4 * s)}" rx="${f1(1.6 * s)}" ry="${f1(0.5 * s)}" transform="rotate(${f1(ang)} ${f1(x)} ${f1(y)})" fill="${N.snowHi}" opacity=".45"/>`;
    }
    return o + `</g>`;
  };

  // A small present hidden in the scene: click to open it (counts in the gift hub)
  XK.hiddenGift = function (x, y, s, key, col = N.red, rib = N.gold) {
    return `<g class="n-gift" data-xi="${key}" data-xfx="${key}" data-xmode="once" data-gift="1"><g transform="translate(${f1(x)} ${f1(y)}) scale(${s})">
      <ellipse cx="0" cy="0.5" rx="9" ry="1.8" fill="#06101f" opacity=".35"/>
      <g class="n-giftglow"><circle cx="0" cy="-8" r="16" fill="url(#nStarGlow)"/></g>
      <rect x="-7" y="-11" width="14" height="11" rx="1" fill="${col}"/><rect x="-7" y="-11" width="5" height="11" fill="#000" opacity=".22"/><rect x="-1" y="-11" width="2" height="11" fill="${rib}"/>
      <g class="n-lid"><rect x="-8" y="-14" width="16" height="3.6" rx=".8" fill="${col}"/><rect x="-1" y="-14" width="2" height="3.6" fill="${rib}"/><path d="M0 -14 q-4 -5 -5.6 -1.4 q1 1.6 5.6 1.4 q4 -5 5.6 -1.4 q-1 1.6 -5.6 1.4" fill="${rib}"/><path d="M-8.4 -13.6 q8 -3.2 16.8 0 Z" fill="${N.snowHi}"/></g>
      <g class="n-sparks">${Array.from({ length: 7 }, (_, i) => { const a = -Math.PI / 2 + (i - 3) * 0.42; return `<path d="M${f1(Math.cos(a) * 8)} ${f1(-12 + Math.sin(a) * 8)} L${f1(Math.cos(a) * 15)} ${f1(-12 + Math.sin(a) * 15)}" stroke="#ffe7a8" stroke-width="1.2" stroke-linecap="round"/>`; }).join("")}</g>
    </g></g>`;
  };

  // ---------- characters ----------
  XK.santa = function (x, G, s) {
    return `<g transform="translate(${f1(x)} ${f1(G)}) scale(${s})" class="n-santa">
      <ellipse cx="-5" cy="0.5" rx="12" ry="2" fill="#06101f" opacity=".35"/>
      <path d="M-6 -1 h5 v-9 h-5 Z M1 -1 h5 v-9 h-5 Z" fill="${N.redS}"/>
      <path d="M-8 0 q0 -3 3 -3 h4 v3 Z M8 0 q0 -3 -3 -3 h-4 v3 Z" fill="#141a28"/>
      <path d="M-11 -9 Q-13 -28 0 -30 Q13 -28 11 -9 Q0 -6 -11 -9 Z" fill="${N.red}"/>
      <path d="M-4 -29 Q-12 -26 -11 -9 Q-6 -7.5 -3 -8 Q-8 -18 -4 -29 Z" fill="${N.redS}"/>
      <path d="M8 -26 Q11 -20 11 -10" stroke="${N.redHi}" stroke-width="1.4" fill="none" opacity=".7"/>
      <path d="M-11.4 -10 Q0 -6.2 11.4 -10 L11.2 -7.4 Q0 -3.6 -11.2 -7.4 Z" fill="${N.snow}"/>
      <rect x="-11.6" y="-17" width="23.2" height="3.4" fill="#141a28"/><rect x="-2.4" y="-17.6" width="4.8" height="4.6" rx=".8" fill="none" stroke="${N.gold}" stroke-width="1.2"/>
      <path d="M-1.4 -29 V-8" stroke="${N.snow}" stroke-width="2.6"/>
      <g class="n-wave" style="transform-origin:9px -25px"><path d="M9 -25 Q16 -30 17 -38" stroke="${N.red}" stroke-width="4.4" stroke-linecap="round" fill="none"/><circle cx="17.4" cy="-39.5" r="2.4" fill="${N.snow}"/><circle cx="17.6" cy="-41.8" r="2.1" fill="${N.skin}"/></g>
      <path d="M-9 -25 Q-14 -19 -12 -13" stroke="${N.redS}" stroke-width="4.4" stroke-linecap="round" fill="none"/>
      <path d="M-15 -16 h6 v9 q-3 2 -6 0 Z" fill="${N.cream}" stroke="${N.creamS}" stroke-width=".6"/>
      <circle cx="0" cy="-35" r="6.2" fill="${N.skin}"/><path d="M-6 -36 A6.2 6.2 0 0 0 -2 -29.4 Q-5 -33 -6 -36 Z" fill="${N.skinS}" opacity=".6"/>
      <path d="M-7 -36 Q-8 -22 0 -21 Q8 -22 7 -36 Q4 -31 0 -32 Q-4 -31 -7 -36 Z" fill="#e9eef7"/><path d="M-7 -36 Q-8 -22 0 -21 Q-4 -26 -5 -33 Z" fill="${N.snowS}" opacity=".7"/>
      <circle cx="0" cy="-34.2" r="1.3" fill="${N.cheek}"/>
      <circle cx="-2.4" cy="-36.4" r=".8" fill="${N.ink}"/><circle cx="2.4" cy="-36.4" r=".8" fill="${N.ink}"/>
      <path d="M-4 -38.8 h2.8 M1.2 -38.8 h2.8" stroke="#fff" stroke-width="1.1" stroke-linecap="round"/>
      <path d="M-6.8 -39 Q-6 -48 2 -48 Q9 -47 12 -41 L9 -40 Q5 -44 2 -43 Z" fill="${N.red}"/>
      <rect x="-7.4" y="-41.4" width="14.8" height="3.4" rx="1.7" fill="${N.snow}"/><circle cx="12" cy="-40.2" r="2.4" fill="${N.snow}"/>
    </g>`;
  };

  // An elf. kind: "gift" (box in arms), "sack" (over a shoulder), "wave" (standing, waving), "drop" (drops the box mid-walk)
  XK.elf = function (kind, s, pal) {
    const t = pal.tunic, h = pal.hat, legA = pal.leg;
    const box = `<rect x="2" y="-24" width="11" height="9" rx="1" fill="${pal.box}"/><rect x="2" y="-24" width="4" height="9" fill="#000" opacity=".2"/><rect x="6.6" y="-24" width="1.8" height="9" fill="${N.gold}"/><path d="M7.5 -24 q-3 -4 -4.4 -1 q1 1.4 4.4 1 q3 -4 4.4 -1 q-1 1.4 -4.4 1" fill="${N.gold}"/>`;
    const load = kind === "sack"
      ? `<path d="M-4 -26 Q-14 -30 -15 -20 Q-16 -12 -8 -12 Q-2 -13 -3 -20 Z" fill="#7d5a3c"/><path d="M-15 -20 Q-16 -12 -8 -12 Q-12 -16 -12 -24 Z" fill="#5d4029"/><path d="M-10 -26 Q-8 -24 -5 -25" stroke="#4a3220" stroke-width="1" fill="none"/>`
      : kind === "wave" ? "" : `<g class="${kind === "drop" ? "n-dropbox" : "n-box"}">${box}</g>`;
    const walk = kind !== "wave";
    return `<g class="n-elf" transform="scale(${s})">
      <ellipse cx="-3" cy="0.6" rx="8" ry="1.4" fill="#06101f" opacity=".38"/>
      <g class="${walk ? "n-legL" : ""}"><path d="M-2 -11 V-3" stroke="${legA}" stroke-width="3" stroke-linecap="round"/><path d="M-2 -10 V-3" stroke="${N.cream}" stroke-width="3" stroke-dasharray="1.3 1.3" opacity=".85"/><path d="M-4.4 -1.6 q2 -2.4 5.4 -1 q2.4 .2 2.8 -2 q1.6 1.2 .2 3.6 q-3 1.4 -8.4 -.6 Z" fill="${N.greenD}"/></g>
      <g class="${walk ? "n-legR" : ""}"><path d="M2 -11 V-3" stroke="${legA}" stroke-width="3" stroke-linecap="round"/><path d="M2 -10 V-3" stroke="${N.cream}" stroke-width="3" stroke-dasharray="1.3 1.3" opacity=".85"/><path d="M-.4 -1.6 q2 -2.4 5.4 -1 q2.4 .2 2.8 -2 q1.6 1.2 .2 3.6 q-3 1.4 -8.4 -.6 Z" fill="${N.greenD}"/></g>
      <g class="${walk ? "n-bodyb" : ""}">
        ${kind === "sack" ? load : ""}
        <path d="M-5.5 -24 Q-7 -16 -7.4 -10 L-5 -12 L-3 -9.6 L-1 -12 L1 -9.6 L3 -12 L5 -9.6 L7.4 -10 Q7 -16 5.5 -24 Q0 -26 -5.5 -24 Z" fill="${t}"/>
        <path d="M-2 -25 Q-6 -22 -7.4 -10 L-5 -9.6 Q-5 -18 -2 -25 Z" fill="#000" opacity=".22"/><path d="M5 -23 Q6.6 -17 7 -11" stroke="#a9bde0" stroke-width=".8" fill="none" opacity=".35"/>
        <rect x="-6.6" y="-15" width="13.2" height="2.2" fill="${N.logD}"/><rect x="-1.4" y="-15.4" width="2.8" height="3" rx=".5" fill="none" stroke="${N.gold}" stroke-width=".8"/>
        <path d="M-5.6 -24.4 Q0 -21 5.6 -24.4 L4 -26 Q0 -24 -4 -26 Z" fill="${pal.collar}"/>
        <circle cx="0" cy="-29.6" r="5" fill="${N.skin}"/><path d="M-5 -29.6 A5 5 0 0 0 -1.6 -24.9 Q-4.4 -27 -5 -29.6 Z" fill="${N.skinS}" opacity=".6"/>
        <path d="M4.2 -30 L8.6 -32.6 L5 -28 Z" fill="${N.skin}"/><path d="M-4.2 -30 L-8.6 -32.6 L-5 -28 Z" fill="${N.skinS}"/>
        <circle cx="2.6" cy="-28" r="1.2" fill="${N.cheek}" opacity=".7"/><circle cx="-2.6" cy="-28" r="1.2" fill="${N.cheek}" opacity=".6"/>
        <g class="n-blink"><circle cx="1.8" cy="-30" r=".75" fill="${N.ink}"/><circle cx="-1.8" cy="-30" r=".75" fill="${N.ink}"/></g>
        <path d="M-1.2 -27.4 Q0 -26.4 1.2 -27.4" stroke="${N.ink}" stroke-width=".55" fill="none" stroke-linecap="round"/>
        <g class="n-hat"><path d="M-5.6 -32 Q-5 -38 -1 -41 Q4 -45 10 -44 Q6 -41 4.6 -37 Q4 -34 5.6 -32 Z" fill="${h}"/><path d="M-5.6 -32 Q-5 -38 -1 -41 Q-2 -36 -2 -32 Z" fill="#000" opacity=".2"/><circle cx="10.4" cy="-43.6" r="1.8" fill="${N.gold}"/><circle cx="10.8" cy="-44.1" r=".6" fill="#fff6d6"/></g>
        <rect x="-6.2" y="-33.6" width="12.4" height="3" rx="1.5" fill="${N.cream}"/>
        ${kind === "sack" ? `<circle cx="-4.6" cy="-21" r="1.8" fill="${N.skin}"/>` : kind === "wave" ? `<g class="n-elfwave" style="transform-origin:5px -22px"><path d="M5 -22 Q9 -26 10 -31" stroke="${t}" stroke-width="3" stroke-linecap="round" fill="none"/><circle cx="10.3" cy="-32.4" r="1.7" fill="${N.skin}"/></g><circle cx="-6" cy="-17" r="1.6" fill="${N.skinS}"/>` : load + `<circle cx="2.4" cy="-19" r="1.7" fill="${N.skin}"/><circle cx="12.6" cy="-19" r="1.7" fill="${N.skin}"/>`}
      </g></g>`;
  };

  // Reindeer, facing right: grazes, flicks an ear, now and then shakes the snow off its back. Click to make it shake.
  XK.reindeer = function (x, G, s, r, flip, key) {
    const d1 = f2(r.range(7, 12)), del = f2(-r.range(0, 10)), sh = f2(r.range(31, 47)), shd = f2(-r.range(0, 40));
    const dark = "#5a3e2c", mid = "#6f4d36", light = "#8a6448", belly = "#b89574";
    return `<g class="n-deer"${key ? ` data-xi="${key}" data-xfx="${key}" data-xmode="pulse"` : ""}><g transform="translate(${f1(x)} ${f1(G)}) scale(${flip ? -s : s} ${s})"><g class="n-deerbody" style="animation-duration:${sh}s;animation-delay:${shd}s">
      <ellipse cx="-5" cy="1" rx="19" ry="2.6" fill="#06101f" opacity=".38"/>
      <path d="M-12 -16 V-1 M-8 -15 V0 M9 -15 V0 M13 -16 V-1" stroke="${dark}" stroke-width="3" stroke-linecap="round"/>
      <path d="M-12 -1 v1.6 M-8 0 v1.6 M9 0 v1.6 M13 -1 v1.6" stroke="#2a1d16" stroke-width="3.2" stroke-linecap="round"/>
      <g class="n-tail" style="animation-duration:${f2(r.range(2.2, 3.6))}s;animation-delay:${del}s"><ellipse cx="-17" cy="-24" rx="3" ry="2.2" fill="${N.cream}"/></g>
      <ellipse cx="0" cy="-21" rx="17" ry="8.5" fill="${mid}"/>
      <path d="M-17 -21 A17 8.5 0 0 0 -6 -13 Q-14 -17 -17 -21 Z" fill="${dark}"/><path d="M6 -28.5 Q14 -27 17 -22" stroke="${light}" stroke-width="1.6" fill="none" opacity=".8"/>
      <path d="M-14 -17 Q0 -10 14 -17 Q0 -13 -14 -17 Z" fill="${belly}"/>
      <path class="n-backsnow" d="M-11 -28 Q-6 -31.5 -1 -29.6 Q4 -31.5 8 -28.4 Q-1 -26.6 -11 -28 Z" fill="${N.snowHi}"/>
      <g class="n-shake-snow">${[[-8, -30], [-3, -32], [2, -31], [6, -30]].map(([sx, sy], i) => `<circle cx="${sx}" cy="${sy}" r="1.1" fill="${N.snowHi}" class="n-flake${i}"/>`).join("")}</g>
      <g class="n-graze" style="animation-duration:${d1}s;animation-delay:${del}s;transform-origin:12px -24px">
        <path d="M10 -26 Q15 -36 20 -38 L25 -34 Q19 -30 17 -20 Z" fill="${mid}"/>
        <path d="M16 -24 Q18 -30 21 -33" stroke="${belly}" stroke-width="2.4" stroke-linecap="round" fill="none"/>
        <ellipse cx="25" cy="-38" rx="6.5" ry="4.6" fill="${mid}"/><ellipse cx="30" cy="-36.5" rx="3.4" ry="2.8" fill="${light}"/>
        <circle cx="32.6" cy="-37" r="1.5" fill="#2a1d16"/>
        <circle cx="24.5" cy="-39.6" r="1.1" fill="${N.ink}"/><circle cx="24.9" cy="-40" r=".35" fill="#fff"/>
        <g class="n-ear" style="animation-duration:${f2(r.range(4, 7))}s;animation-delay:${f2(-r.range(0, 7))}s;transform-origin:21px -41px"><path d="M21 -41 Q15 -45 13 -42 Q17 -40 21 -40 Z" fill="${light}"/></g>
        <path d="M22 -42 C21 -48 18 -51 14 -53 M19.5 -47 L15 -46 M17.5 -50 L18 -55 M25 -43 C26 -49 29 -52 33 -54 M27.5 -48 L32 -47.5 M29.5 -51 L29 -56" stroke="#d9c39a" stroke-width="1.6" stroke-linecap="round" fill="none"/>
        <path d="M16 -30 Q20 -27 24 -30" stroke="${N.red}" stroke-width="2.2" fill="none"/><circle cx="20" cy="-27.4" r="1.6" fill="${N.gold}"/>
      </g></g></g></g>`;
  };

  // ---------- the train: caboose, tree car, gift car, engine with a working headlamp ----------
  XK.train = function () {
    const wheel = (cx, cy, rr) => `<g class="n-wheel" style="transform-origin:${f1(cx)}px ${f1(cy)}px"><circle cx="${cx}" cy="${cy}" r="${rr}" fill="${N.redS}" stroke="#1c0d10" stroke-width="1.2"/><path d="M${cx - rr + 1.5} ${cy} H${cx + rr - 1.5} M${cx} ${cy - rr + 1.5} V${cy + rr - 1.5} M${f1(cx - rr * 0.6)} ${f1(cy - rr * 0.6)} L${f1(cx + rr * 0.6)} ${f1(cy + rr * 0.6)} M${f1(cx + rr * 0.6)} ${f1(cy - rr * 0.6)} L${f1(cx - rr * 0.6)} ${f1(cy + rr * 0.6)}" stroke="#4a1a20" stroke-width="1"/><circle cx="${cx}" cy="${cy}" r="1.6" fill="${N.gold}"/></g>`;
    let o = `<g class="n-train" data-xi="train" data-xfx="train" data-xmode="pulse">`;
    // headlamp beam along the track, and its light on the snow ahead
    o += `<path class="n-beam" d="M196 -21 L330 -40 L330 2 Z" fill="url(#nBeam)"/><ellipse cx="250" cy="-1" rx="60" ry="5" fill="url(#nPool)" opacity=".7"/>`;
    o += `<ellipse cx="102" cy="0" rx="104" ry="3" fill="#06101f" opacity=".4"/>`;
    o += `<g><rect x="0" y="-26" width="38" height="18" rx="2" fill="${N.red}"/><rect x="0" y="-26" width="10" height="18" fill="${N.redS}"/><rect x="10" y="-34" width="18" height="9" rx="1.5" fill="${N.redS}"/><path d="M-2 -26 h42 v-2.4 h-42 Z M8 -34 h22 v-2 h-22 Z" fill="${N.roof}"/><path d="M8 -36 q11 -5 22 0 Z" fill="${N.snowHi}"/><path d="M-2 -28 q21 -4 42 0 Z" fill="${N.snow}"/>
      <rect x="5" y="-22" width="7" height="7" rx="1.5" fill="url(#nPane)"/><rect x="16" y="-22" width="7" height="7" rx="1.5" fill="url(#nPane)"/><circle cx="2" cy="-12" r="1.6" fill="#ff5a4a"/><circle cx="2" cy="-12" r="5" fill="#ff5a4a" opacity=".25"/><rect x="0" y="-9" width="38" height="2" fill="${N.iron}"/>${wheel(9, -4, 4)}${wheel(29, -4, 4)}</g>`;
    o += `<path d="M38 -8 h6" stroke="${N.iron}" stroke-width="1.6"/>`;
    o += `<g transform="translate(44 0)"><rect x="0" y="-14" width="40" height="7" rx="1.5" fill="${N.green}"/><rect x="0" y="-9" width="40" height="2" fill="${N.iron}"/>
      <path d="M20 -42 L30 -24 H25 L32 -14 H8 L15 -24 H10 Z" fill="${N.pine}"/><path d="M20 -42 L10 -24 H15 L8 -14 H20 Z" fill="${N.pineS}"/><path d="M12 -26 q8 -3 16 0 M10 -16 q10 -3 20 0" stroke="${N.snow}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <circle cx="14" cy="-20" r="1.4" fill="#ff8f73"/><circle cx="24" cy="-28" r="1.4" fill="#ffcf6b"/><circle cx="27" cy="-18" r="1.4" fill="#9cc2ff"/><circle cx="18" cy="-31" r="1.3" fill="#fff1cf"/><path d="M20 -46 l1.2 2.6 2.8 .3 -2.1 1.8 .6 2.8 -2.5 -1.5 -2.5 1.5 .6 -2.8 -2.1 -1.8 2.8 -.3 Z" fill="#ffe08a"/><circle cx="20" cy="-43" r="7" fill="url(#nStarGlow)"/>
      ${wheel(9, -4, 4)}${wheel(31, -4, 4)}</g>`;
    o += `<path d="M84 -8 h6" stroke="${N.iron}" stroke-width="1.6"/>`;
    o += `<g transform="translate(90 0)"><rect x="0" y="-14" width="44" height="7" rx="1.5" fill="${N.navyS}"/><rect x="0" y="-9" width="44" height="2" fill="${N.iron}"/>
      <rect x="3" y="-27" width="14" height="13" rx="1" fill="${N.red}"/><rect x="9" y="-27" width="2" height="13" fill="${N.gold}"/>
      <rect x="18" y="-24" width="11" height="10" rx="1" fill="${N.cream}"/><rect x="22.5" y="-24" width="2" height="10" fill="${N.red}"/>
      <rect x="30" y="-29" width="12" height="15" rx="1" fill="${N.navy}"/><rect x="35" y="-29" width="2" height="15" fill="${N.cream}"/>
      <g class="n-got1"><rect x="7" y="-37" width="13" height="10" rx="1" fill="${N.green}"/><rect x="12.5" y="-37" width="2" height="10" fill="${N.gold}"/><path d="M13.5 -37 q-4 -4 -5 -1 q1.2 1.2 5 1 q4 -4 5 -1 q-1.2 1.2 -5 1" fill="${N.gold}"/></g>
      <g class="n-got2"><rect x="24" y="-33" width="9" height="9" rx="1" fill="${N.cream}"/><rect x="27.6" y="-33" width="1.8" height="9" fill="${N.red}"/></g>
      <path d="M2 -27.4 q8 -2.4 16 0 M29 -29.4 q7 -2.4 14 0" stroke="${N.snow}" stroke-width="1.6" stroke-linecap="round"/>
      <rect x="0" y="-27" width="5" height="13" fill="#000" opacity=".18"/>
      ${wheel(10, -4, 4)}${wheel(34, -4, 4)}</g>`;
    o += `<path d="M134 -8 h6" stroke="${N.iron}" stroke-width="1.6"/>`;
    o += `<g transform="translate(140 0)">
      <rect x="0" y="-36" width="22" height="28" rx="2" fill="${N.red}"/><rect x="0" y="-36" width="6" height="28" fill="${N.redS}"/><path d="M-3 -36 h28 v-3 q-14 -4 -28 0 Z" fill="${N.roof}"/><path d="M-3 -39 q14 -5 28 0 q-14 -2 -28 0 Z" fill="${N.snowHi}"/>
      <rect x="4" y="-31" width="11" height="10" rx="2" fill="url(#nPane)"/>
      <g class="n-driver"><circle cx="9.6" cy="-25" r="2.6" fill="${N.skin}"/><path d="M7 -26.6 Q9 -31 13 -31.6 Q11.4 -29 12.2 -26.6 Z" fill="${N.green}"/></g>
      <rect x="22" y="-26" width="34" height="18" rx="9" fill="${N.greenD}"/><rect x="22" y="-26" width="34" height="7" rx="3.5" fill="${N.green}" opacity=".7"/><path d="M30 -25 Q45 -27 55 -21" stroke="#9fb6da" stroke-width="1" fill="none" opacity=".4"/>
      <path d="M30 -26 v18 M40 -26 v18 M50 -26 v18" stroke="${N.brass}" stroke-width="1.6"/>
      <rect x="44" y="-40" width="8" height="14" fill="${N.iron}"/><path d="M41 -44 h14 l-2 5 h-10 Z" fill="${N.iron}"/><rect x="41" y="-45" width="14" height="2" rx="1" fill="${N.brass}"/>
      <rect x="31" y="-32" width="6" height="6" rx="3" fill="${N.brass}"/><rect x="33" y="-36" width="2" height="4" fill="${N.brass}"/>
      <circle cx="56" cy="-19" r="14" fill="url(#nGlow)"/><circle cx="56" cy="-19" r="3.6" fill="${N.winHot}" stroke="${N.brass}" stroke-width="1"/>
      <path d="M56 -8 L64 -2 H52 Z" fill="${N.redS}"/>
      <rect x="0" y="-9" width="56" height="2.4" fill="${N.iron}"/>
      ${wheel(10, -6, 6)}${wheel(28, -4, 4)}${wheel(44, -4, 4)}
      <g class="n-rod"><path d="M10 -6 L28 -4 L44 -4" stroke="#aab4c9" stroke-width="1.4" fill="none"/></g>
      <g transform="translate(48 -46)">${[0, 1, 2, 3, 4].map((i) => `<circle class="n-steam" r="${f1(3.4 + i * 0.3)}" fill="#c9d3e6" style="animation-delay:${f2(-i * 0.36)}s"/>`).join("")}
        <g class="n-whistle">${[0, 1, 2, 3, 4, 5].map((i) => `<circle class="n-wpuff n-wp${i}" r="${f1(4 + i * 0.6)}" fill="#e2e9f5"/>`).join("")}<path class="n-toot" d="M8 -10 l6 -6 M12 -4 l8 -2 M4 -14 l2 -8" stroke="#fff4d0" stroke-width="1.6" stroke-linecap="round"/></g></g>
    </g>`;
    return o + `</g>`;
  };

  // ---------- the sleigh in silhouette, for the moon ----------
  XK.sleighTeam = function () {
    const deer = (x, y, k) => `<g transform="translate(${x} ${y})"><g class="xk-deer" style="animation-delay:${-k * 0.13}s">
      <g class="xk-leg-b" style="animation-delay:${-k * 0.13}s"><path d="M20 27 L11 33 L5 32 M24 29 L15 38 L9 39" /></g>
      <g class="xk-leg-f" style="animation-delay:${-k * 0.13 - 0.2}s"><path d="M51 27 L61 34 L67 33 M47 29 L55 38 L61 38" /></g>
      <path class="xk-sil" d="M14 23 C14 16 24 13 36 14 C46 15 54 16 58 20 C61 24 58 30 50 31 C40 33 24 33 18 31 C14 30 13 27 14 24 Z M52 19 C55 12 60 7 66 5 C70 4 74 6 76 8 L79 10 C80 11 79 13 77 13 L71 13 C68 15 64 20 60 24 Z M64 7 L60 4 L62 8 Z M15 21 L9 18 L12 24 Z"/>
      <path class="xk-ant" d="M66 5 C64 0 61 -3 57 -5 M62 0 L58 1 M64 -1 L64 -6 M69 4 C70 -1 73 -4 77 -6 M72 -1 L76 0 M71 -2 L71 -7"/></g></g>`;
    return `<svg class="xk-team" viewBox="-6 -14 330 70" aria-hidden="true">
      <path class="xk-rein" d="M66 32 Q100 36 118 26 Q160 20 196 18 Q236 12 262 10"/>
      <g class="xk-sleigh"><path class="xk-sil" d="M6 34 C4 48 14 52 26 52 L58 52 C68 52 72 44 72 34 C72 29 76 26 80 27 C76 22 68 23 67 30 L64 36 L18 36 C12 36 10 33 10 30 Z"/>
      <path class="xk-sil" d="M14 30 C10 20 18 12 26 15 C30 9 40 10 41 19 C45 22 44 32 40 34 L20 34 Z"/>
      <path class="xk-sil" d="M44 36 C43 25 46 17 54 16 C61 15 64 22 64 36 Z M50 15 C51 9 55 6 60 7 C64 8 66 11 67 15 L63 16 C62 13 60 12 58 12 C60 14 60 16 60 17 Z"/>
      <circle class="xk-sil" cx="54.5" cy="14" r="5"/><path class="xk-rail" d="M2 58 H62 C72 58 78 54 78 47 C78 43 74 42 72 45 M22 52 V58 M54 52 V58"/></g>
      ${deer(110, 10, 1)}${deer(170, 4, 2)}${deer(230, -2, 3)}</svg>`;
  };

  // A shooting star streak. cls n-shoot-* sets its timing; data-xfx lets the moon trigger one.
  XK.shootingStar = (x, y, len, ang, cls, extra = "") => `<g class="n-shoot ${cls}"${extra} transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(ang)})"><g class="n-shootmove"><path d="M0 0 L${f1(-len)} 0" stroke="url(#nTrail)" stroke-width="1.6" stroke-linecap="round"/><circle r="1.6" fill="#fffaf0"/></g></g>`;
  XK.trailDef = `<linearGradient id="nTrail" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".95"/></linearGradient>`;
})();

/* Concept 1 · Christmas After Dark
   A snowy village under the moon, behind the dashboard. Sky and far forests are quiet; the warm light
   is kept to the village, so the eye goes title → village → cards. */
(function () {
  const { rng, f1, f2, smooth } = XK;

  // ---------- Pines ----------
  // Stacked tiers with scalloped hems; the side facing the moon (right) is lighter; snow sits on the tips.
  function pine(cx, base, h, o) {
    const r = o.r, tiers = o.tiers || (h > 60 ? 5 : 4), trunk = h * 0.07;
    const w0 = h * (o.wide || 0.36);
    let body = "", lit = "", snow = "";
    for (let i = 0; i < tiers; i++) {
      const t = i / tiers;
      const yb = base - trunk - (h - trunk) * t * 0.86;
      const th = (h - trunk) * (1.5 / tiers + 0.06);
      const yt = Math.max(base - h, yb - th);
      const hw = w0 * (1 - t * 0.78) * r.range(0.92, 1.08);
      const jl = r.range(-1.5, 1.5), jr = r.range(-1.5, 1.5);
      body += `M${f1(cx)} ${f1(yt)} Q${f1(cx + hw * 0.32)} ${f1(yt + th * 0.55)} ${f1(cx + hw)} ${f1(yb + jr)} Q${f1(cx + hw * 0.62)} ${f1(yb - th * 0.16)} ${f1(cx + hw * 0.38)} ${f1(yb - th * 0.06)} Q${f1(cx)} ${f1(yb - th * 0.2)} ${f1(cx - hw * 0.38)} ${f1(yb - th * 0.06)} Q${f1(cx - hw * 0.62)} ${f1(yb - th * 0.16)} ${f1(cx - hw)} ${f1(yb + jl)} Q${f1(cx - hw * 0.32)} ${f1(yt + th * 0.55)} ${f1(cx)} ${f1(yt)} Z `;
      lit += `M${f1(cx)} ${f1(yt)} Q${f1(cx + hw * 0.32)} ${f1(yt + th * 0.55)} ${f1(cx + hw)} ${f1(yb + jr)} Q${f1(cx + hw * 0.62)} ${f1(yb - th * 0.16)} ${f1(cx + hw * 0.38)} ${f1(yb - th * 0.06)} Q${f1(cx + hw * 0.15)} ${f1(yb - th * 0.16)} ${f1(cx + hw * 0.05)} ${f1(yb - th * 0.15)} Z `;
      if (o.snow) {
        const sw = hw * 0.55;
        snow += `M${f1(cx + hw * 0.98)} ${f1(yb + jr - 0.5)} Q${f1(cx + hw * 0.7)} ${f1(yb - th * 0.2)} ${f1(cx + hw - sw)} ${f1(yb - th * 0.12)} Q${f1(cx + hw * 0.66)} ${f1(yb - th * 0.08)} ${f1(cx + hw * 0.98)} ${f1(yb + jr - 0.5)} Z `;
        snow += `M${f1(cx - hw * 0.98)} ${f1(yb + jl - 0.5)} Q${f1(cx - hw * 0.7)} ${f1(yb - th * 0.2)} ${f1(cx - hw + sw)} ${f1(yb - th * 0.12)} Q${f1(cx - hw * 0.66)} ${f1(yb - th * 0.08)} ${f1(cx - hw * 0.98)} ${f1(yb + jl - 0.5)} Z `;
      }
    }
    return `<rect x="${f1(cx - h * 0.025)}" y="${f1(base - trunk - 2)}" width="${f1(h * 0.05)}" height="${f1(trunk + 2)}" fill="${o.trunk || o.fill}"/>` +
      `<path d="${body}" fill="${o.fill}"/>` + (o.lit ? `<path d="${lit}" fill="${o.lit}"/>` : "") +
      (o.snow ? `<path d="${snow}" fill="${o.snow}" opacity="${o.snowOp || 0.9}"/>` : "");
  }

  function forest(W, base, { r, n, h, fill, lit, snow, snowOp, spread = [0, 1], jitter = 10, wide }) {
    let s = "";
    const xs = [];
    for (let i = 0; i < n; i++) xs.push(W * (spread[0] + (spread[1] - spread[0]) * (i + r()) / n));
    xs.forEach((x) => { const hh = r.range(h[0], h[1]); s += pine(x, base + r.range(-jitter, jitter) * 0.3, hh, { r, fill, lit, snow, snowOp, wide }); });
    return s;
  }

  // ---------- A cabin, front-gabled, snow on the roof, warm windows ----------
  function cabin(x, g, s, o) {
    const r = o.r, w = 58 * s * (o.w || 1), hw = w / 2, wall = 30 * s * (o.tall || 1), gable = 24 * s;
    const L = x - hw, R = x + hw, top = g - wall, peak = top - gable, eave = 7 * s;
    const id = XK.id("cab");
    let out = `<g class="xk-cabin">`;
    // side wing in shadow
    if (o.wing) {
      const ww = 34 * s, wh = wall * 0.78;
      out += `<path d="M${f1(R - 2)} ${f1(g)} V${f1(g - wh)} L${f1(R + ww)} ${f1(g - wh + 6 * s)} V${f1(g)} Z" fill="#1d1620"/>`;
      out += `<path d="M${f1(R - 4)} ${f1(g - wh - 6 * s)} L${f1(R + ww + 5 * s)} ${f1(g - wh + 2 * s)} L${f1(R + ww + 5 * s)} ${f1(g - wh + 6 * s)} L${f1(R - 4)} ${f1(g - wh - 1 * s)} Z" fill="#14101a"/>`;
      out += `<path d="M${f1(R - 6)} ${f1(g - wh - 6 * s)} Q${f1(R + ww * 0.5)} ${f1(g - wh - 6 * s)} ${f1(R + ww + 6 * s)} ${f1(g - wh + 1 * s)} L${f1(R + ww + 5 * s)} ${f1(g - wh + 4 * s)} Q${f1(R + ww * 0.5)} ${f1(g - wh - 1 * s)} ${f1(R - 6)} ${f1(g - wh - 2 * s)} Z" fill="#dfe8f4"/>`;
      out += win(R + ww * 0.45, g - wh * 0.5, 6.5 * s, 7.5 * s, r, true);
    }
    // wall with planks
    out += `<defs><linearGradient id="${id}w" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2a1d1f"/><stop offset=".7" stop-color="#3a2a28"/><stop offset="1" stop-color="#46332c"/></linearGradient></defs>`;
    out += `<path d="M${f1(L)} ${f1(g)} V${f1(top)} L${f1(x)} ${f1(peak)} L${f1(R)} ${f1(top)} V${f1(g)} Z" fill="url(#${id}w)"/>`;
    for (let yy = top + 5 * s; yy < g; yy += 5 * s) out += `<path d="M${f1(L)} ${f1(yy)} H${f1(R)}" stroke="#1b1316" stroke-width=".6" opacity=".6"/>`;
    // chimney (behind roof snow)
    if (o.chimney) {
      const cx = x + (o.chimney === "left" ? -hw * 0.45 : hw * 0.45), cw = 8 * s, chTop = peak + gable * 0.25 - 14 * s;
      out += `<rect x="${f1(cx - cw / 2)}" y="${f1(chTop)}" width="${f1(cw)}" height="${f1(gable * 0.6 + 6 * s)}" fill="#2b2026"/>`;
      out += `<rect x="${f1(cx - cw / 2 - 1.5 * s)}" y="${f1(chTop - 2 * s)}" width="${f1(cw + 3 * s)}" height="${f1(3 * s)}" fill="#3a2c30"/>`;
      out += `<path d="M${f1(cx - cw / 2 - 2 * s)} ${f1(chTop - 1.5 * s)} Q${f1(cx)} ${f1(chTop - 6 * s)} ${f1(cx + cw / 2 + 2 * s)} ${f1(chTop - 1.5 * s)} Z" fill="#eef3fa"/>`;
      o.smokeAt.push([cx, chTop - 3 * s, s]);
    }
    // roof slabs + thick snow
    const ox = 7 * s;
    out += `<path d="M${f1(L - ox)} ${f1(top + eave * 0.5)} L${f1(x)} ${f1(peak - 3 * s)} L${f1(R + ox)} ${f1(top + eave * 0.5)} L${f1(R + ox)} ${f1(top + eave * 0.5 + 3.5 * s)} L${f1(x)} ${f1(peak + 1 * s)} L${f1(L - ox)} ${f1(top + eave * 0.5 + 3.5 * s)} Z" fill="#17121a"/>`;
    const sn = `M${f1(L - ox - 2 * s)} ${f1(top + eave * 0.5 + 1.5 * s)} Q${f1(L - ox)} ${f1(top - 2 * s)} ${f1(L + hw * 0.3)} ${f1(top - gable * 0.34)} L${f1(x)} ${f1(peak - 8 * s)} L${f1(R - hw * 0.3)} ${f1(top - gable * 0.34)} Q${f1(R + ox)} ${f1(top - 2 * s)} ${f1(R + ox + 2 * s)} ${f1(top + eave * 0.5 + 1.5 * s)} Q${f1(R + ox * 0.4)} ${f1(top + eave * 0.5 + 2.5 * s)} ${f1(x)} ${f1(peak + 0.5 * s)} Q${f1(L - ox * 0.4)} ${f1(top + eave * 0.5 + 2.5 * s)} ${f1(L - ox - 2 * s)} ${f1(top + eave * 0.5 + 1.5 * s)} Z`;
    out += `<path d="${sn}" fill="#dce6f2"/>`;
    out += `<path d="M${f1(x)} ${f1(peak - 8 * s)} L${f1(R - hw * 0.3)} ${f1(top - gable * 0.34)} Q${f1(R + ox)} ${f1(top - 2 * s)} ${f1(R + ox + 2 * s)} ${f1(top + eave * 0.5 + 1.5 * s)} Q${f1(R + ox * 0.4)} ${f1(top + eave * 0.5 + 2.5 * s)} ${f1(x)} ${f1(peak + 0.5 * s)} Z" fill="#f6f9fd"/>`;
    // icicles
    for (let k = 0; k < 5; k++) {
      const t = r.range(0.1, 0.9), side = r() < 0.5 ? -1 : 1;
      const ix = x + side * (hw + ox) * t, iy = peak + (top + eave * 0.5 + 3 * s - peak) * t + 1.5 * s;
      out += `<path d="M${f1(ix - 1 * s)} ${f1(iy)} L${f1(ix)} ${f1(iy + r.range(3, 7) * s)} L${f1(ix + 1 * s)} ${f1(iy)} Z" fill="#cfe0f2" opacity=".8"/>`;
    }
    // windows and door
    out += win(x - hw * 0.5, top + wall * 0.42, 9 * s, 10 * s, r) + win(x + hw * 0.5, top + wall * 0.42, 9 * s, 10 * s, r);
    out += `<circle cx="${f1(x)}" cy="${f1(peak + gable * 0.6)}" r="${f1(4.2 * s)}" fill="#ffcf7a" class="xk-win"/><circle cx="${f1(x)}" cy="${f1(peak + gable * 0.6)}" r="${f1(4.2 * s)}" fill="none" stroke="#1a1216" stroke-width="${f1(1.2 * s)}"/>`;
    if (o.door) {
      out += `<rect x="${f1(x - 6 * s)}" y="${f1(g - 17 * s)}" width="${f1(12 * s)}" height="${f1(17 * s)}" rx="${f1(1.5 * s)}" fill="#4a2a22"/>`;
      out += `<circle cx="${f1(x)}" cy="${f1(g - 12 * s)}" r="${f1(3.4 * s)}" fill="none" stroke="#2f5a3b" stroke-width="${f1(1.8 * s)}"/><path d="M${f1(x - 1.2 * s)} ${f1(g - 9 * s)} l${f1(1.2 * s)} ${f1(-1.2 * s)} l${f1(1.2 * s)} ${f1(1.2 * s)}" fill="none" stroke="#b3263e" stroke-width="${f1(1.2 * s)}"/>`;
      out += `<ellipse cx="${f1(x)}" cy="${f1(g + 2 * s)}" rx="${f1(20 * s)}" ry="${f1(5 * s)}" fill="url(#adGlow)"/>`;
    }
    // warm white lights along the eaves
    if (o.lights) {
      out += XK.strand({ x1: L - ox + 2, y1: top + eave * 0.5 + 4 * s, x2: x, y2: peak + 2 * s, sag: 1.2 * s, gap: 7 * s, seed: o.seed, colors: ["#fff1cf", "#ffe2a6"], wire: "#120e14", bulb: 1.1 * s, glow: 4 * s });
      out += XK.strand({ x1: x, y1: peak + 2 * s, x2: R + ox - 2, y2: top + eave * 0.5 + 4 * s, sag: 1.2 * s, gap: 7 * s, seed: o.seed + 7, colors: ["#ffe2a6", "#fff1cf"], wire: "#120e14", bulb: 1.1 * s, glow: 4 * s });
    }
    // snow drift at the base
    out += `<path d="M${f1(L - 12 * s)} ${f1(g + 2)} Q${f1(L)} ${f1(g - 6 * s)} ${f1(L + hw * 0.6)} ${f1(g - 2 * s)} Q${f1(x)} ${f1(g - 4 * s)} ${f1(R - hw * 0.4)} ${f1(g - 1.5 * s)} Q${f1(R + 6 * s)} ${f1(g - 7 * s)} ${f1(R + 16 * s)} ${f1(g + 2)} Z" fill="#cfdbea"/>`;
    return out + "</g>";
  }

  function win(cx, cy, w, h, r, dim) {
    const fl = r() < 0.55 ? ` xk-flicker` : "";
    const d1 = f2(r.range(3.5, 7.5)), d2 = f2(-r.range(0, 6));
    return `<g class="xk-window">` +
      `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(w * 2.1)}" fill="url(#adGlow)" class="xk-winglow${fl}" style="animation-duration:${d1}s;animation-delay:${d2}s"/>` +
      `<rect x="${f1(cx - w / 2 - 1)}" y="${f1(cy - h / 2 - 1)}" width="${f1(w + 2)}" height="${f1(h + 2)}" fill="#160f12"/>` +
      `<rect x="${f1(cx - w / 2)}" y="${f1(cy - h / 2)}" width="${f1(w)}" height="${f1(h)}" fill="url(#adPane)" opacity="${dim ? 0.75 : 1}" class="xk-win${fl}" style="animation-duration:${d1}s;animation-delay:${d2}s"/>` +
      `<path d="M${f1(cx)} ${f1(cy - h / 2)} V${f1(cy + h / 2)} M${f1(cx - w / 2)} ${f1(cy)} H${f1(cx + w / 2)}" stroke="#2a1a18" stroke-width="${f1(Math.max(0.8, w * 0.1))}"/>` +
      `<path d="M${f1(cx - w / 2 - 2)} ${f1(cy + h / 2 + 1)} Q${f1(cx)} ${f1(cy + h / 2 - 2.5)} ${f1(cx + w / 2 + 2)} ${f1(cy + h / 2 + 1)} Z" fill="#e8eef7"/>` +
      `<ellipse cx="${f1(cx)}" cy="${f1(cy + h * 1.6)}" rx="${f1(w * 1.2)}" ry="${f1(h * 0.35)}" fill="#ffb45c" opacity=".12"/></g>`;
  }

  function chapel(x, g, s, o) {
    const w = 34 * s, hw = w / 2, wall = 44 * s, top = g - wall;
    let out = `<g class="xk-chapel">`;
    out += `<path d="M${f1(x - hw)} ${f1(g)} V${f1(top)} L${f1(x)} ${f1(top - 16 * s)} L${f1(x + hw)} ${f1(top)} V${f1(g)} Z" fill="#2c2228"/>`;
    // steeple
    out += `<rect x="${f1(x - 6 * s)}" y="${f1(top - 40 * s)}" width="${f1(12 * s)}" height="${f1(26 * s)}" fill="#2a2027"/>`;
    out += `<path d="M${f1(x - 8 * s)} ${f1(top - 38 * s)} L${f1(x)} ${f1(top - 66 * s)} L${f1(x + 8 * s)} ${f1(top - 38 * s)} Z" fill="#1a141a"/>`;
    out += `<path d="M${f1(x - 8.5 * s)} ${f1(top - 37 * s)} Q${f1(x - 4 * s)} ${f1(top - 46 * s)} ${f1(x)} ${f1(top - 64 * s)} L${f1(x + 1.5 * s)} ${f1(top - 58 * s)} Q${f1(x - 2 * s)} ${f1(top - 44 * s)} ${f1(x - 6 * s)} ${f1(top - 36 * s)} Z" fill="#e5edf7"/>`;
    out += `<path d="M${f1(x)} ${f1(top - 66 * s)} V${f1(top - 74 * s)} M${f1(x - 2.5 * s)} ${f1(top - 71 * s)} H${f1(x + 2.5 * s)}" stroke="#d6b878" stroke-width="${f1(1 * s)}"/>`;
    out += `<path d="M${f1(x - 2.5 * s)} ${f1(top - 25 * s)} a${f1(2.5 * s)} ${f1(2.5 * s)} 0 0 1 ${f1(5 * s)} 0 v${f1(5 * s)} h${f1(-5 * s)} Z" fill="#ffcf7a" class="xk-win"/>`;
    // roof snow
    out += `<path d="M${f1(x - hw - 5 * s)} ${f1(top + 3 * s)} L${f1(x)} ${f1(top - 19 * s)} L${f1(x + hw + 5 * s)} ${f1(top + 3 * s)} Q${f1(x + hw)} ${f1(top - 1 * s)} ${f1(x)} ${f1(top - 13 * s)} Q${f1(x - hw)} ${f1(top - 1 * s)} ${f1(x - hw - 5 * s)} ${f1(top + 3 * s)} Z" fill="#dfe8f4"/>`;
    // tall arched window
    out += `<path d="M${f1(x - 5 * s)} ${f1(g - 8 * s)} V${f1(top + 14 * s)} a${f1(5 * s)} ${f1(5 * s)} 0 0 1 ${f1(10 * s)} 0 V${f1(g - 8 * s)} Z" fill="url(#adPane)" class="xk-win xk-flicker" style="animation-duration:6.3s;animation-delay:-2s"/>`;
    out += `<circle cx="${f1(x)}" cy="${f1(top + 22 * s)}" r="${f1(22 * s)}" fill="url(#adGlow)" opacity=".7"/>`;
    out += `<path d="M${f1(x - hw - 12 * s)} ${f1(g + 2)} Q${f1(x)} ${f1(g - 9 * s)} ${f1(x + hw + 12 * s)} ${f1(g + 2)} Z" fill="#cfdbea"/>`;
    return out + "</g>";
  }

  // ---------- Reindeer and sleigh in silhouette ----------
  function deer(x, y, k) {
    return `<g transform="translate(${x} ${y})"><g class="xk-deer" style="animation-delay:${-k * 0.13}s">
      <g class="xk-leg-b" style="animation-delay:${-k * 0.13}s"><path d="M20 27 L11 33 L5 32 M24 29 L15 38 L9 39" /></g>
      <g class="xk-leg-f" style="animation-delay:${-k * 0.13 - 0.2}s"><path d="M51 27 L61 34 L67 33 M47 29 L55 38 L61 38" /></g>
      <path class="xk-sil" d="M14 23 C14 16 24 13 36 14 C46 15 54 16 58 20 C61 24 58 30 50 31 C40 33 24 33 18 31 C14 30 13 27 14 24 Z M52 19 C55 12 60 7 66 5 C70 4 74 6 76 8 L79 10 C80 11 79 13 77 13 L71 13 C68 15 64 20 60 24 Z M64 7 L60 4 L62 8 Z M15 21 L9 18 L12 24 Z"/>
      <path class="xk-ant" d="M66 5 C64 0 61 -3 57 -5 M62 0 L58 1 M64 -1 L64 -6 M69 4 C70 -1 73 -4 77 -6 M72 -1 L76 0 M71 -2 L71 -7"/>
    </g></g>`;
  }
  const team = `<svg class="xk-team" viewBox="-6 -14 330 70" aria-hidden="true">
    <path class="xk-rein" d="M66 32 Q100 36 118 26 Q160 20 196 18 Q236 12 262 10"/>
    <g class="xk-sleigh">
      <path class="xk-sil" d="M6 34 C4 48 14 52 26 52 L58 52 C68 52 72 44 72 34 C72 29 76 26 80 27 C76 22 68 23 67 30 L64 36 L18 36 C12 36 10 33 10 30 Z"/>
      <path class="xk-sil" d="M14 30 C10 20 18 12 26 15 C30 9 40 10 41 19 C45 22 44 32 40 34 L20 34 Z"/>
      <path class="xk-sil" d="M44 36 C43 25 46 17 54 16 C61 15 64 22 64 36 Z M50 15 C51 9 55 6 60 7 C64 8 66 11 67 15 L63 16 C62 13 60 12 58 12 C60 14 60 16 60 17 Z"/>
      <circle class="xk-sil" cx="54.5" cy="14" r="5"/>
      <path class="xk-rail" d="M2 58 H62 C72 58 78 54 78 47 C78 43 74 42 72 45 M22 52 V58 M54 52 V58"/>
    </g>
    ${deer(110, 10, 1)}${deer(170, 4, 2)}${deer(230, -2, 3)}
  </svg>`;

  // ---------- The scene ----------
  function scene(root, ctx) {
    const phone = ctx.phone, r = rng(phone ? 4041 : 2026 + (ctx.view === "stores" ? 7 : ctx.view === "next" ? 3 : 0));
    const W = Math.round(root.getBoundingClientRect().width);
    const H = XK.contentTop(root, ctx.view) + (phone ? 46 : 60);
    const horizon = phone ? 188 : H - 96;
    const moon = phone ? { x: W * 0.78, y: 96, r: 22 } : ctx.view === "stores" ? { x: W * 0.83, y: 128, r: 34 } : { x: W * 0.8, y: 128, r: 36 };
    let s = `<svg class="xk-scene-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="xMidYMax slice">
    <defs>
      <linearGradient id="adSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#03060f"/><stop offset=".45" stop-color="#08122a"/><stop offset=".8" stop-color="#14254a"/><stop offset="1" stop-color="#1c3159"/></linearGradient>
      <radialGradient id="adMoon" cx=".42" cy=".38" r=".7"><stop offset="0" stop-color="#fffdf2"/><stop offset=".6" stop-color="#f4ecd2"/><stop offset="1" stop-color="#ddd0a8"/></radialGradient>
      <radialGradient id="adHalo"><stop offset="0" stop-color="#f4ecd2" stop-opacity=".34"/><stop offset=".35" stop-color="#b9c7e6" stop-opacity=".12"/><stop offset="1" stop-color="#b9c7e6" stop-opacity="0"/></radialGradient>
      <radialGradient id="adGlow"><stop offset="0" stop-color="#ffbf66" stop-opacity=".55"/><stop offset=".5" stop-color="#ff9c3d" stop-opacity=".16"/><stop offset="1" stop-color="#ff9c3d" stop-opacity="0"/></radialGradient>
      <linearGradient id="adPane" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe2a0"/><stop offset=".6" stop-color="#ffb653"/><stop offset="1" stop-color="#f08a33"/></linearGradient>
      <linearGradient id="adFog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a6290" stop-opacity="0"/><stop offset="1" stop-color="#4a6290" stop-opacity=".45"/></linearGradient>
      <linearGradient id="adFog2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a3d63" stop-opacity="0"/><stop offset="1" stop-color="#2a3d63" stop-opacity=".55"/></linearGradient>
      <linearGradient id="adHill" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#55698e"/><stop offset=".6" stop-color="#7a90b6"/><stop offset="1" stop-color="#97abcb"/></linearGradient>
      <linearGradient id="adNear" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a6b8d4"/><stop offset=".18" stop-color="#6e84aa"/><stop offset="1" stop-color="#26344f"/></linearGradient>
      <linearGradient id="adDark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1428" stop-opacity="0"/><stop offset=".22" stop-color="#070d1c" stop-opacity=".88"/><stop offset="1" stop-color="#050a16"/></linearGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#adSky)"/>`;
    // stars: most still, a few twinkling on their own clocks
    for (let i = 0; i < (phone ? 46 : 120); i++) {
      const x = r() * W, y = r() * horizon * 0.75, rr = r() < 0.9 ? r.range(0.4, 0.9) : r.range(1, 1.5);
      const tw = r() < 0.35 ? ` class="xk-star" style="animation-duration:${f2(r.range(2.5, 7))}s;animation-delay:${f2(-r.range(0, 7))}s"` : "";
      s += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f2(rr)}" fill="#e9eefc" opacity="${f2(r.range(0.35, 0.9))}"${tw}/>`;
    }
    // moon, haze and a thin cloud drifting across it
    s += `<circle cx="${f1(moon.x)}" cy="${moon.y}" r="${moon.r * 7}" fill="url(#adHalo)"/>`;
    s += `<circle cx="${f1(moon.x)}" cy="${moon.y}" r="${moon.r}" fill="url(#adMoon)"/>`;
    s += `<g opacity=".16" fill="#b8aa80"><circle cx="${f1(moon.x - moon.r * 0.3)}" cy="${f1(moon.y - moon.r * 0.2)}" r="${f1(moon.r * 0.22)}"/><circle cx="${f1(moon.x + moon.r * 0.25)}" cy="${f1(moon.y + moon.r * 0.3)}" r="${f1(moon.r * 0.15)}"/><circle cx="${f1(moon.x + moon.r * 0.35)}" cy="${f1(moon.y - moon.r * 0.35)}" r="${f1(moon.r * 0.1)}"/><ellipse cx="${f1(moon.x - moon.r * 0.1)}" cy="${f1(moon.y + moon.r * 0.45)}" rx="${f1(moon.r * 0.25)}" ry="${f1(moon.r * 0.12)}"/></g>`;
    s += `<g class="xk-cloud" style="animation-duration:${phone ? 70 : 110}s;animation-delay:-38s"><ellipse cx="${f1(moon.x - moon.r * 3)}" cy="${f1(moon.y + moon.r * 0.5)}" rx="${moon.r * 3.2}" ry="${f1(moon.r * 0.32)}" fill="#7d8fb5" opacity=".22" filter="url(#adBlur)"/><ellipse cx="${f1(moon.x - moon.r * 1.6)}" cy="${f1(moon.y + moon.r * 0.75)}" rx="${moon.r * 2}" ry="${f1(moon.r * 0.18)}" fill="#9fb0d2" opacity=".16" filter="url(#adBlur)"/></g>`;
    s += `<filter id="adBlur" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="${phone ? 3 : 5}"/></filter>`;
    // far mountains and forests, fading into haze
    const m = (y0, amp, col, op) => {
      const pts = []; for (let x = -20; x <= W + 20; x += W / 9) pts.push([x, y0 - r.range(0, amp)]);
      return `<path d="M-20 ${H} L${f1(pts[0][0])} ${f1(pts[0][1])}${smooth(pts)} L${W + 20} ${H} Z" fill="${col}" opacity="${op}"/>`;
    };
    s += m(horizon - (phone ? 26 : 56), phone ? 18 : 40, "#1b2c4f", 0.9);
    s += forest(W, horizon - (phone ? 10 : 24), { r, n: phone ? 34 : 90, h: phone ? [10, 20] : [16, 34], fill: "#1a2b4c", lit: "#22365d", snow: "#5b7299", snowOp: 0.55 });
    s += `<rect y="${horizon - (phone ? 40 : 80)}" width="${W}" height="${phone ? 46 : 90}" fill="url(#adFog)"/>`;
    // the village hill
    const hillY = horizon + (phone ? 4 : 2);
    const hill = [[-20, hillY + 18], [W * 0.2, hillY + 6], [W * 0.45, hillY - (phone ? 6 : 14)], [W * 0.7, hillY - (phone ? 2 : 6)], [W + 20, hillY + 12]];
    s += forest(W, hillY + 2, { r, n: phone ? 22 : 54, h: phone ? [14, 28] : [24, 52], fill: "#121f38", lit: "#1a2b4a", snow: "#8aa0c4", snowOp: 0.7 });
    s += `<rect y="${hillY - (phone ? 30 : 60)}" width="${W}" height="${phone ? 34 : 64}" fill="url(#adFog2)"/>`;
    s += `<path d="M-20 ${H} L-20 ${hill[0][1]}${smooth(hill)} L${W + 20} ${H} Z" fill="url(#adHill)"/>`;
    // village: cabins at different depths, a chapel, lights between houses
    const smokeAt = [];
    const vil = phone
      ? [{ x: 0.16, s: 0.62, chimney: "left", lights: true }, { x: 0.39, s: 0.5, chapel: true }, { x: 0.6, s: 0.72, chimney: "right", lights: true, door: true }, { x: 0.86, s: 0.58, chimney: "left", wing: false }]
      : ctx.view === "stores"
        ? [{ x: 0.08, s: 0.9, chimney: "left" }, { x: 0.2, s: 0.7, chapel: true }, { x: 0.78, s: 1.05, chimney: "right", lights: true, door: true, wing: true }, { x: 0.93, s: 0.82, chimney: "left", lights: true }]
        : [{ x: 0.405, s: 0.92, chimney: "left", lights: true }, { x: 0.505, s: 0.78, chapel: true }, { x: 0.615, s: 1.3, chimney: "right", lights: true, door: true, wing: true }, { x: 0.755, s: 0.98, chimney: "left", lights: true }];
    const yAt = (fx) => { // follow the hill
      const x = fx * W; let best = hill[0][1];
      for (let i = 0; i < hill.length - 1; i++) if (x >= hill[i][0] && x <= hill[i + 1][0]) { const t = (x - hill[i][0]) / (hill[i + 1][0] - hill[i][0]); best = hill[i][1] + (hill[i + 1][1] - hill[i][1]) * (t * t * (3 - 2 * t)); }
      return best + 6;
    };
    const roofs = [];
    vil.forEach((v, i) => {
      const gx = v.x * W, gy = yAt(v.x) + (phone ? 3 : 6);
      if (v.chapel) s += chapel(gx, gy, v.s * (phone ? 1 : 1.1), { r });
      else { s += cabin(gx, gy, v.s * (phone ? 1 : 1.25), { r, seed: 50 + i, chimney: v.chimney, lights: v.lights, door: v.door, wing: v.wing, smokeAt }); roofs.push([gx, gy - 32 * v.s * (phone ? 1 : 1.25)]); }
    });
    for (let i = 0; i < roofs.length - 1; i++) {
      const [a, b] = [roofs[i], roofs[i + 1]];
      if (b[0] - a[0] < W * 0.32) s += XK.strand({ x1: a[0] + 14, y1: a[1] + 6, x2: b[0] - 14, y2: b[1] + 6, sag: phone ? 5 : 9, gap: phone ? 9 : 12, seed: 90 + i, colors: ["#fff3d6", "#ffe1a1"], wire: "#0e1322", bulb: phone ? 1 : 1.4, glow: phone ? 4 : 6 });
    }
    smokeAt.forEach(([x, y, k], i) => { s += XK.smoke(x, y, { seed: 300 + i, puffs: 5, color: "#9aa8c2", scale: phone ? 0.65 : k * 0.9 }); });
    // near pines framing the edges, darker and larger, with snow on the moonlit side
    const near = phone ? [[-0.02, 0.9], [0.06, 0.62], [1.0, 0.82], [0.94, 0.55]] : ctx.view === "stores" ? [[0.01, 1.05], [0.05, 0.78], [0.99, 1.0], [0.955, 0.72]] : [[0.015, 1], [0.055, 0.72], [0.31, 0.55], [0.985, 0.95], [0.955, 0.7]];
    near.forEach(([fx, k], i) => { s += pine(fx * W, H - (phone ? 16 : 26), (phone ? 120 : 190) * k, { r, fill: "#08101f", lit: "#0d182c", snow: "#c9d6e9", snowOp: 0.85, tiers: 6, wide: 0.33 }); });
    // foreground snowbank and the dark below it
    const bank = []; for (let x = -20; x <= W + 20; x += W / (phone ? 5 : 11)) bank.push([x, H - (phone ? 20 : 32) - r.range(0, phone ? 8 : 14)]);
    s += `<path d="M-20 ${H} L${bank[0][0]} ${f1(bank[0][1])}${smooth(bank)} L${W + 20} ${H} Z" fill="url(#adNear)"/>`;
    if (phone) s += `<rect y="${horizon + 6}" width="${W}" height="${H - horizon - 6}" fill="url(#adDark)"/>`;
    s += `</svg>`;
    const sc = XK.deco(document.createElement("div"));
    sc.className = "xk-scene";
    sc.style.height = H + "px";
    sc.innerHTML = s;
    root.insertBefore(sc, root.firstChild);
    // Santa crossing the moon: a lane centred on it
    const lane = XK.deco(document.createElement("div"));
    lane.className = "xk-flight";
    const lw = phone ? 300 : 560;
    lane.style.cssText = `left:${Math.round(moon.x - lw / 2)}px;top:${Math.round(moon.y - (phone ? 34 : 52))}px;width:${lw}px`;
    lane.innerHTML = `<div class="xk-lane"><div class="xk-arc">${team}</div></div>`;
    root.insertBefore(lane, sc.nextSibling);
    return { H, moon };
  }

  // ---------- Cards: frosted, a thin champagne ribbon, a bow, settled snow ----------
  function wrap(el, i, ctx, opts = {}) {
    const r = rng(700 + i);
    if (opts.ribbon !== false) el.insertAdjacentHTML("beforeend", `<span class="xk-ribbon" aria-hidden="true"></span>`);
    if (opts.bow !== false && (opts.ribbon !== false || opts.bow)) {
      el.insertAdjacentHTML("beforeend", XK.bow({ c: ["#f8ecd0", "#dcc08a", "#8f6f3a"], w: ctx.phone ? 34 : 42, cls: "xk-bow" }));
    }
    XK.snowcap(el, { seed: 900 + i * 13, depth: opts.depth || (ctx.phone ? 11 : 14), radius: opts.radius || 18, drips: opts.drips || r.int(2, 4) });
  }

  XK.themes["after-dark"] = {
    countdownText: (n) => `${n} nights till Christmas`,
    apply(root, ctx) {
      const { moon } = scene(root, ctx);
      root.querySelectorAll(".stat").forEach((el, i) => wrap(el, i, ctx));
      root.querySelectorAll("#list .group").forEach((el, i) => wrap(el, 20 + i, ctx, { ribbon: false, depth: ctx.phone ? 12 : 16, drips: 6 }));
      root.querySelectorAll("#view-stores .card").forEach((el, i) => wrap(el, 30 + i, ctx, { ribbon: false, depth: 13, radius: 28 }));
      root.querySelectorAll("#view-next .pl").forEach((el, i) => wrap(el, 40 + i, ctx, { ribbon: false, bow: i % 2 === 0, depth: 10, radius: 22 }));
      root.querySelectorAll(".push-card").forEach((el) => el.remove());
      // warm white strand draped under the top bar
      const bar = root.querySelector(".bar");
      if (bar) {
        const W = Math.round(bar.getBoundingClientRect().width);
        let s = "";
        const span = ctx.phone ? 130 : 240;
        for (let x = 0, i = 0; x < W; x += span, i++) s += XK.strand({ x1: x, y1: 0, x2: x + span, y2: 0, sag: ctx.phone ? 4 : 6, gap: ctx.phone ? 26 : 34, seed: 140 + i, colors: ["#fff4da", "#ffe6b0", "#fff9ec"], wire: "#1a2236", bulb: 1.4, glow: 8 });
        bar.insertAdjacentHTML("beforeend", `<svg class="xk-barlights" aria-hidden="true" viewBox="0 0 ${W} 22" width="${W}" height="22" preserveAspectRatio="none">${s}</svg>`);
      }
      // snow: far, mid and a few close, blurred flakes
      XK.snow(root, {
        seed: 11, layers: [
          { n: ctx.phone ? 46 : 110, size: [1.4, 2.4], speed: [22, 36], opacity: [0.35, 0.65], sway: [4, 12] },
          { n: ctx.phone ? 24 : 55, size: [2.6, 4.2], speed: [40, 62], opacity: [0.6, 0.9], sway: [10, 24] },
          { n: ctx.phone ? 4 : 9, size: [9, 15], speed: [80, 120], blur: 3.2, opacity: [0.25, 0.45], sway: [18, 34], kind: "bokeh" },
        ],
      });
    },
  };
})();

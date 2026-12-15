/* North Pole After Dark · three variations of one direction
   npad-a  Cinematic   70% After Dark: a wide moonlit valley, the village small on a far hill, a toy train on a mountain line
   npad-b  Balanced    50/50: the living village under the title, lit for midnight, the train stopping at the station
   npad-c  Immersive   30/70: a deeper, busier village with a foreground (pond, sled, lamps) and the woods running down the margins
   The art is in npad-art.js. Everything here only places it, then dresses the dashboard. */
(function () {
  const { rng, f1, f2 } = XK, N = XK.night;
  const WARM = ["#fff1cf", "#ffe2a6", "#fff8e6"];

  // ---------- extra pieces this direction needs ----------

  // Frost on the top edge of a card: a thin lit rim of rime with tiny bumps, and feathered crystals in the corners.
  // (Replaces the thick "icing" on the order list.)
  XK.frost = function (el, { seed = 1, radius = 18, corners = true, width } = {}) {
    // pass width when frosting many cards at once: measuring each card right after writing the previous one forces a layout per card
    const r = rng(seed), w = Math.round(width ?? el.getBoundingClientRect().width);
    if (w < 60) return;
    const H = 30, id = XK.id("fr");
    const rim = [];
    for (let x = radius * 0.7; x <= w - radius * 0.7; x += r.range(5, 9)) rim.push([x, 1.2 - r.range(0, 1.6) * (r() < 0.25 ? 1.6 : 1)]);
    let s = `<svg class="n-frost" width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#dfe9f8" stop-opacity=".25"/><stop offset=".5" stop-color="#eef4fc" stop-opacity=".7"/><stop offset="1" stop-color="#dfe9f8" stop-opacity=".35"/></linearGradient></defs>`;
    s += `<path d="M${f1(rim[0][0])} 1.6${XK.smooth(rim, 0.6)} L${f1(rim[rim.length - 1][0])} 2.6 Q${f1(w / 2)} 3.4 ${f1(rim[0][0])} 2.6 Z" fill="url(#${id})"/>`;
    const fern = (x0, y0, dir, len) => {
      let d = "", a = dir > 0 ? 0.35 : Math.PI - 0.35;
      let x = x0, y = y0;
      for (let i = 0; i < 5; i++) {
        const l = len * (1 - i * 0.16), nx = x + Math.cos(a) * l, ny = y + Math.sin(a) * l;
        d += `M${f1(x)} ${f1(y)} L${f1(nx)} ${f1(ny)} `;
        [-1, 1].forEach((k) => { const b = a + k * 0.9, bl = l * 0.55; d += `M${f1((x + nx) / 2)} ${f1((y + ny) / 2)} l${f1(Math.cos(b) * bl)} ${f1(Math.sin(b) * bl)} `; });
        x = nx; y = ny; a += r.range(-0.25, 0.35) * dir;
      }
      return d;
    };
    if (corners) {
      let d = "";
      for (let k = 0; k < 3; k++) d += fern(radius * 0.5 + k * 9, 2 + k * 2.5, 1, r.range(5, 8));
      for (let k = 0; k < 3; k++) d += fern(w - radius * 0.5 - k * 9, 2 + k * 2.5, -1, r.range(5, 8));
      s += `<path d="${d}" stroke="#e8f0fb" stroke-width=".6" stroke-linecap="round" fill="none" opacity=".32"/>`;
    }
    el.classList.add("n-frosted");
    el.insertAdjacentHTML("beforeend", s + `</svg>`);
  };

  // A satin bow: two loops shaded along their length with a crease, a knotted centre, tails cut in a V.
  XK.bow2 = function ({ w = 46, cls = "n-bow", c = ["#fbf0d4", "#e2c58b", "#b99350", "#7a5a2b"] } = {}) {
    const id = XK.id("b2");
    return `<svg class="${cls}" viewBox="0 0 64 44" width="${w}" height="${f1(w * 44 / 64)}" aria-hidden="true">
      <defs>
        <linearGradient id="${id}L" x1="1" y1=".6" x2="0" y2=".2"><stop offset="0" stop-color="${c[3]}"/><stop offset=".35" stop-color="${c[2]}"/><stop offset=".7" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[0]}"/></linearGradient>
        <linearGradient id="${id}R" x1="0" y1=".6" x2="1" y2=".2"><stop offset="0" stop-color="${c[3]}"/><stop offset=".35" stop-color="${c[2]}"/><stop offset=".75" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient>
        <linearGradient id="${id}T" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c[1]}"/><stop offset=".5" stop-color="${c[2]}"/><stop offset="1" stop-color="${c[3]}"/></linearGradient>
        <radialGradient id="${id}K" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="${c[0]}"/><stop offset=".6" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></radialGradient>
      </defs>
      <path d="M29 24 C26 30 22 36 17 42 L21.5 40.2 L23.4 43.6 C27 37 30 31 31.5 25.5 Z" fill="url(#${id}T)"/>
      <path d="M35 24 C38 30 42 36 47 42 L42.5 40.2 L40.6 43.6 C37 37 34 31 32.5 25.5 Z" fill="url(#${id}T)"/>
      <path d="M34.5 33 C36.5 36.5 38.5 39 40.6 41" stroke="${c[0]}" stroke-width=".7" opacity=".5" fill="none"/>
      <path d="M30 20 C25 10 14 3.5 6.5 6.5 C1.5 8.5 1.6 16 6 20 C11 24.5 21 25 30.5 22.5 Z" fill="url(#${id}L)"/>
      <path d="M30 20.6 C23 15.5 15 12.5 9.5 13.6 C12.5 18 20.5 21.4 30.2 22 Z" fill="${c[3]}" opacity=".5"/>
      <path d="M7 8.4 C12 6.2 20 9 26 15" stroke="${c[0]}" stroke-width="1.3" stroke-linecap="round" fill="none" opacity=".85"/>
      <path d="M34 20 C39 10 50 3.5 57.5 6.5 C62.5 8.5 62.4 16 58 20 C53 24.5 43 25 33.5 22.5 Z" fill="url(#${id}R)"/>
      <path d="M34 20.6 C41 15.5 49 12.5 54.5 13.6 C51.5 18 43.5 21.4 33.8 22 Z" fill="${c[3]}" opacity=".45"/>
      <path d="M57 8.4 C52 6.2 46 8 40 13" stroke="${c[0]}" stroke-width="1" stroke-linecap="round" fill="none" opacity=".55"/>
      <path d="M27.2 16.5 C29 14.8 35 14.8 36.8 16.5 C38 20 37.6 24.4 36.2 26.4 C34 27.6 30 27.6 27.8 26.4 C26.4 24.4 26 20 27.2 16.5 Z" fill="url(#${id}K)"/>
      <path d="M28.6 18 C30.5 17 33.5 17 35.4 18 M28.6 24.6 C30.5 25.6 33.5 25.6 35.4 24.6" stroke="${c[3]}" stroke-width=".7" opacity=".45" fill="none"/>
      <path d="M29.4 16.4 C30.6 15.9 32 15.9 33 16.2" stroke="#fffaf0" stroke-width=".9" stroke-linecap="round" opacity=".9" fill="none"/>
    </svg>`;
  };

  const SM = (seed) => Math.floor(rng(seed)() * 1e6);

  // ---------- the sky, mountains, forests and snowy ground ----------
  function land(W, H, G, r, V, ctx) {
    const phone = ctx.phone, k = V.k;
    const moon = V.moon;
    let s = `<defs>${XK.nightDefs()}${XK.trailDef}
      <linearGradient id="nFog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a6290" stop-opacity="0"/><stop offset="1" stop-color="#4a6290" stop-opacity=".42"/></linearGradient>
      <linearGradient id="nFog2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a3d63" stop-opacity="0"/><stop offset="1" stop-color="#2a3d63" stop-opacity=".5"/></linearGradient>
      <linearGradient id="nFade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#060b17" stop-opacity="0"/><stop offset=".55" stop-color="#060b17" stop-opacity=".82"/><stop offset="1" stop-color="#060b17"/></linearGradient>
      <linearGradient id="nFadeP" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#060b17" stop-opacity="0"/><stop offset=".35" stop-color="#060b17" stop-opacity=".78"/><stop offset="1" stop-color="#060b17"/></linearGradient>
      <radialGradient id="nMoonSnow"><stop offset="0" stop-color="#dfe8f7" stop-opacity=".22"/><stop offset="1" stop-color="#dfe8f7" stop-opacity="0"/></radialGradient>
    </defs><rect width="${W}" height="${H}" fill="url(#nSky)"/>`;
    // stars: most still, some twinkling on their own clocks
    const ns = V.stars;
    for (let i = 0; i < ns; i++) {
      const x = r() * W, y = r() * (G - (phone ? 80 : 120)) * 0.9, rr = r() < 0.9 ? r.range(0.4, 0.9) : r.range(1, 1.5);
      if (Math.hypot(x - moon.x, y - moon.y) < moon.r * 2.4) continue;
      const tw = r() < 0.35 ? ` class="n-tw" style="animation-duration:${f2(r.range(2.5, 7))}s;animation-delay:${f2(-r.range(0, 7))}s"` : "";
      s += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f2(rr)}" fill="#e9eefc" opacity="${f2(r.range(0.35, 0.9))}"${tw}/>`;
    }
    // shooting stars: rare, on long uneven clocks; one more waits for a tap on the moon
    (V.shoot || []).forEach(([fx, fy, len, ang, cls]) => { s += XK.shootingStar(fx * W, fy, len, ang, cls); });
    s += `<g data-xfx="moon">${XK.shootingStar(moon.x - moon.r * 2.6, moon.y - moon.r * 1.2, phone ? 70 : 120, 158, "n-shoot-tap")}</g>`;
    // moon, halo, haze
    s += `<circle class="n-halo" cx="${f1(moon.x)}" cy="${moon.y}" r="${moon.r * 7}" fill="url(#nHalo)"/>`;
    s += `<g class="n-moon" data-xfx="moon"><circle cx="${f1(moon.x)}" cy="${moon.y}" r="${moon.r}" fill="url(#nMoon)"/>`;
    s += `<g opacity=".16" fill="#b8aa80"><circle cx="${f1(moon.x - moon.r * 0.3)}" cy="${f1(moon.y - moon.r * 0.2)}" r="${f1(moon.r * 0.22)}"/><circle cx="${f1(moon.x + moon.r * 0.25)}" cy="${f1(moon.y + moon.r * 0.3)}" r="${f1(moon.r * 0.15)}"/><circle cx="${f1(moon.x + moon.r * 0.35)}" cy="${f1(moon.y - moon.r * 0.35)}" r="${f1(moon.r * 0.1)}"/><ellipse cx="${f1(moon.x - moon.r * 0.1)}" cy="${f1(moon.y + moon.r * 0.45)}" rx="${f1(moon.r * 0.25)}" ry="${f1(moon.r * 0.12)}"/></g></g>`;
    s += `<g class="n-cloud" style="animation-duration:${phone ? 70 : 120}s;animation-delay:-40s"><ellipse cx="${f1(moon.x - moon.r * 3)}" cy="${f1(moon.y + moon.r * 0.5)}" rx="${moon.r * 3.2}" ry="${f1(moon.r * 0.32)}" fill="#7d8fb5" opacity=".2" filter="url(#nBlur5)"/><ellipse cx="${f1(moon.x - moon.r * 1.6)}" cy="${f1(moon.y + moon.r * 0.75)}" rx="${moon.r * 2}" ry="${f1(moon.r * 0.18)}" fill="#9fb0d2" opacity=".14" filter="url(#nBlur5)"/></g>`;
    if (V.v4) { s += mountains4(W, H, G, r, V, moon, phone, k); return { s, moon }; }
    // mountains: far, then nearer; the moon side of each ridge catches the light
    const m = V.mtn;
    const mc = V.mtnCol || [["#16264a", "#1f3560", "#566f9c"], ["#1a2c50", "#253e6b", "#7d93bb"]];
    s += XK.peaks(W, H, G - m.far[0], m.far[1], m.far[2], r, ...mc[0]);
    s += `<rect y="${f1(G - m.far[0] - 10)}" width="${W}" height="${f1(m.far[0] + 10)}" fill="url(#nFog)" opacity=".8"/>`;
    s += XK.peaks(W, H, G - m.near[0], m.near[1], m.near[2], r, ...mc[1]);
    s += XK.forest(W, G - m.forest[0], { r, n: m.forest[1], h: m.forest[2], fill: "#172747", lit: "#20355e", snow: "#5b7299", snowOp: 0.55 });
    s += `<rect y="${f1(G - m.forest[0] - 30 * k)}" width="${W}" height="${f1(34 * k)}" fill="url(#nFog)"/>`;
    s += XK.forest(W, G - m.mid[0], { r, n: m.mid[1], h: m.mid[2], fill: "#111e37", lit: "#1a2b4a", snow: "#8aa0c4", snowOp: 0.7, skip: V.skipMid });
    s += `<rect y="${f1(G - m.mid[0] - 40 * k)}" width="${W}" height="${f1(44 * k)}" fill="url(#nFog2)"/>`;
    // the ground: a soft rise lit cool by the moon, brightest under it
    const gp = []; for (let x = -20; x <= W + 20; x += W / (phone ? 5 : 11)) gp.push([x, G - r.range(2, 8) * k]);
    s += `<path d="M-20 ${H} L-20 ${f1(gp[0][1])}${XK.smooth(gp)} L${W + 20} ${H} Z" fill="url(#nGround)"/>`;
    s += `<ellipse cx="${f1(moon.x)}" cy="${f1(G + 10)}" rx="${f1(W * 0.3)}" ry="${f1(26 * k)}" fill="url(#nMoonSnow)"/>`;
    return { s, moon };
  }

  // V4: three overlapping ranges with real silhouettes, haze between them, far forests along their feet
  function mountains4(W, H, G, r, V, moon, phone, k) {
    const kk = phone ? 0.62 : k;
    let s = `<defs><linearGradient id="nWallShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#050b18" stop-opacity=".4"/></linearGradient>
      <linearGradient id="nHaze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3c5583" stop-opacity="0"/><stop offset=".7" stop-color="#3c5583" stop-opacity=".38"/><stop offset="1" stop-color="#3c5583" stop-opacity=".5"/></linearGradient></defs>`;
    const span = phone ? 120 : 260 * k;
    // the far range: tall, pale, low contrast, almost the colour of the sky at the horizon
    const fb = G - (phone ? 34 : 52 * k), fa = phone ? 96 : 175 * k;
    s += XK.ridge(W, H, fb, fa, { r, span, moonX: moon.x, top: "#30497a", bottom: "#233a66", lit: "#9db3da", snow: ["#8399c0", "#cfdaee"], snowLine: 0.42, shade: 0.22, rim: "#d6e0f1", rimOp: 0.32, shape: (t) => 0.75 + 0.35 * Math.sin(t * 5.3 + 1.2) * Math.sin(t * 2.1) }).s;
    s += `<rect y="${f1(fb - fa * 0.55)}" width="${W}" height="${f1(fa * 0.55 + 14)}" fill="url(#nHaze)"/>`;
    s += XK.farForest(W, fb + 4, { r, h: phone ? [3, 6] : [4, 9], gap: phone ? [2, 4] : [2.5, 5], fill: "#223a66", op: 0.9 });
    // the middle range: nearer, darker, sharper light on its moon faces
    const mb = G - (phone ? 16 : 24 * k), ma = phone ? 64 : 112 * k;
    s += XK.ridge(W, H, mb, ma, { r, span: span * 0.8, moonX: moon.x, top: "#1d3259", bottom: "#152747", lit: "#7893c4", snow: ["#6880a8", "#c3d1e9"], snowLine: 0.5, shade: 0.34, rim: "#c7d5ec", rimOp: 0.5, shape: (t) => 0.7 + 0.4 * Math.abs(Math.sin(t * 3.7 + 0.4)) }).s;
    s += `<rect y="${f1(mb - ma * 0.45)}" width="${W}" height="${f1(ma * 0.45 + 12)}" fill="url(#nFog)" opacity=".9"/>`;
    s += XK.farForest(W, mb + 6, { r, h: phone ? [5, 10] : [7, 15], gap: phone ? [2.5, 5] : [3, 6], fill: "#162a4c" });
    // foothills with forest, then the woods at the edge of the village
    const m = V.mtn;
    s += XK.ridge(W, H, G - (phone ? 8 : 12 * k), phone ? 16 : 26 * k, { r, span: span * 0.55, moonX: moon.x, top: "#14243f", bottom: "#101d35", lit: "#3d5683", shade: 0.2, rimOp: 0.35 }).s;
    s += XK.forest(W, G - m.forest[0], { r, n: m.forest[1], h: m.forest[2], fill: "#14233f", lit: "#1d3155", snow: "#5b7299", snowOp: 0.55 });
    s += `<rect y="${f1(G - m.forest[0] - 30 * kk)}" width="${W}" height="${f1(34 * kk)}" fill="url(#nFog)" opacity=".85"/>`;
    s += XK.forest(W, G - m.mid[0], { r, n: m.mid[1], h: m.mid[2], fill: "#101c34", lit: "#192a48", snow: "#8aa0c4", snowOp: 0.7, skip: V.skipMid });
    s += `<rect y="${f1(G - m.mid[0] - 40 * kk)}" width="${W}" height="${f1(44 * kk)}" fill="url(#nFog2)"/>`;
    if (V.back) return s;
    const gp = []; for (let x = -20; x <= W + 20; x += W / (phone ? 5 : 11)) gp.push([x, G - r.range(2, 8) * kk]);
    s += `<path d="M-20 ${H} L-20 ${f1(gp[0][1])}${XK.smooth(gp)} L${W + 20} ${H} Z" fill="url(#nGround)"/>`;
    s += `<ellipse cx="${f1(moon.x)}" cy="${f1(G + 10)}" rx="${f1(W * 0.3)}" ry="${f1(26 * kk)}" fill="url(#nMoonSnow)"/>`;
    return s;
  }

  // ---------- the track, between two tunnels ----------
  function track(W, T, Lx, Rx, k, r) {
    let s = `<path d="M${f1(Lx)} ${f1(T + 6 * k)} C${f1(Lx + 40)} ${f1(T - 1)} ${f1(Rx - 40)} ${f1(T - 1)} ${f1(Rx)} ${f1(T + 6 * k)} L${f1(Rx)} ${f1(T + 9 * k)} L${f1(Lx)} ${f1(T + 9 * k)} Z" fill="${N.snowD}"/>`;
    let ties = "", dabs = "";
    for (let x = Lx; x < Rx; x += 11 * k) { ties += `M${f1(x)} ${f1(T + 2.6 * k)} h${f1(5 * k)}`; if (r() < 0.5) dabs += `<ellipse cx="${f1(x + 2.5 * k + r.range(-1, 1))}" cy="${f1(T + 2 * k)}" rx="${f1(2.6 * k)}" ry="${f1(0.9 * k)}" fill="${N.snow}" opacity=".8"/>`; }
    s += `<path d="${ties}" stroke="#2e2324" stroke-width="${f1(3.4 * k)}"/>` + dabs;
    s += `<path d="M${f1(Lx)} ${f1(T)} H${f1(Rx)} M${f1(Lx)} ${f1(T + 3.6 * k)} H${f1(Rx)}" stroke="#1d2433" stroke-width="${f1(1.4 * k)}"/><path d="M${f1(Lx)} ${f1(T - 0.7 * k)} H${f1(Rx)}" stroke="#a9bde0" stroke-width=".8" opacity=".45"/>`;
    return s;
  }

  // ---------- characters on the move ----------
  const PAL = [
    { tunic: N.green, hat: N.red, leg: N.red, collar: N.cream, box: N.red },
    { tunic: N.red, hat: N.green, leg: N.green, collar: N.cream, box: N.navy },
    { tunic: N.navy, hat: N.red, leg: N.red, collar: N.cream, box: N.cream },
    { tunic: N.redS, hat: N.green, leg: N.cream, collar: N.cream, box: N.green },
  ];
  function walker({ kind, x1, x2, y, sc, pal, dur, del, mode }) {
    // mode: "cross" (one way, fades at the ends), "shuttle" (there and back, hands the box over), "drop" (drops the box halfway)
    const L = Math.min(x1, x2), w = Math.abs(x2 - x1), rtl = x2 < x1;
    const st = `animation-duration:${f2(dur)}s;animation-delay:${f2(del)}s`;
    const art = kind === "haul" ? XK.haulElf(PAL[pal]) : kind === "slip" ? XK.slipElf(PAL[pal]).replace('class="n-slipper"', `class="n-slipper" style="${st}"`).replace('class="n-stars"', `class="n-stars" style="${st}"`) : XK.elf(kind, 1, PAL[pal]);
    const svg = `<svg class="n-walker" viewBox="-16 -50 32 52" width="${f1(32 * sc)}" height="${f1(52 * sc)}" style="margin-left:${f1(-16 * sc)}px;margin-top:${f1(-50 * sc)}px"><g class="n-face">${art}</g></svg>`;
    return `<div class="n-lane n-${mode}${rtl ? " n-rtl" : ""}" style="left:${f1(L)}px;width:${f1(w)}px;top:${f1(y)}px"><div class="n-move" style="${st}"><div class="n-turn" style="${st}">${svg.replace('class="n-box"', `class="n-box" style="${st}"`).replace('class="n-dropbox"', `class="n-dropbox" style="${st}"`)}</div></div></div>`;
  }

  // the train: from the left tunnel to the right one, stopping at the station on the way.
  // the stop is always at 60% of the run, so the station is placed to meet it.
  const STOP = 0.6;
  function trainLane(Lx, Rx, T, tS, dur, del) {
    const tw = 204 * tS, lw = Rx - Lx + tw;
    const st = `animation-duration:${f2(dur)}s;animation-delay:${f2(del)}s`;
    const svg = `<svg class="n-trainsvg" viewBox="-2 -52 336 56" width="${f1(336 * tS)}" height="${f1(56 * tS)}" style="margin-left:${f1(-tw - 2 * tS)}px;margin-top:${f1(-52 * tS)}px">${XK.train().replace(/class="n-wheel"/g, `class="n-wheel" data-st="1"`).replace(/class="n-got(\d)"/g, (m, n) => `class="n-got${n}" style="${st}"`).replace(/data-st="1" style="/g, `style="${st};`)}</svg>`;
    return { html: `<div class="n-lane n-trainlane" style="left:${f1(Lx)}px;width:${f1(lw)}px;top:${f1(T + 1)}px"><div class="n-move n-trainmove" style="${st}">${svg}</div></div>`, stopHead: Lx + lw * STOP, st };
  }

  // ---------- the three compositions ----------
  // Each returns the scene's numbers and a list of things to draw: [kind, x (fraction of width), scale, options]
  function layout(id, ctx, W, top) {
    const phone = ctx.phone, view = ctx.view, wide = view === "stores";
    const k = phone ? 0.62 : Math.min(1.12, Math.max(0.86, W / 1280));
    if (id === "a") {
      // Cinematic: the After Dark valley. The village is small and far on a hill; the train runs behind it on the mountain line.
      const H = top + (phone ? 46 : 60), G = phone ? 186 : H - 92;
      return {
        k, H, G, T: G - (phone ? 9 : 16), stars: phone ? 50 : 130, depth: "far",
        moon: phone ? { x: W * 0.78, y: 104, r: 24 } : { x: W * (wide ? 0.83 : 0.8), y: 124, r: 38 },
        mtnCol: [["#101c36", "#172947", "#3c527c"], ["#14223e", "#1c3050", "#5a7098"]],
        mtn: { far: phone ? [44, 40, 6] : [64, 72, 12], near: phone ? [24, 22, 8] : [36, 40, 16], forest: phone ? [14, 34, [10, 20]] : [22, 90, [16, 34]], mid: phone ? [4, 22, [14, 26]] : [6, 54, [24, 50]] },
        shoot: phone ? [[0.3, 40, 60, 162, "n-shoot1"]] : [[0.32, 60, 110, 160, "n-shoot1"], [0.58, 34, 80, 166, "n-shoot2"]],
        tunnels: phone ? [W * 0.04, W * 0.97] : wide ? [W * 0.05, W * 0.965] : [W * 0.5, W * 0.94], tunnelS: phone ? 0.36 : 0.55, tS: phone ? 0.32 : 0.5, trainDur: phone ? 30 : 48,
        sleigh: 46, flightW: phone ? 300 : 560,
        items: phone
          ? [["cabin", 0.17, 0.56, { lights: "warm", chimney: "left" }], ["snowman", 0.3, 0.5], ["chapel", 0.4, 0.5], ["workshop", 0.585, 0.46, {}], ["tree", 0.77, 0.46], ["cabin", 0.91, 0.5, { dark: true, key: "cab", chimney: "right" }]]
          : wide
            ? [["cabin", 0.09, 0.68, { lights: "warm" }], ["chapel", 0.175, 0.62], ["snowman", 0.225, 0.62], ["gift", 0.27, 0.6, { key: "g1" }], ["workshop", 0.775, 0.5, {}], ["tree", 0.85, 0.48], ["cabin", 0.91, 0.6, { dark: true, key: "cab", chimney: "left" }]]
            : [["gift", 0.47, 0.6, { key: "g1" }], ["chapel", 0.555, 0.62], ["cabin", 0.6, 0.66, { lights: "warm", chimney: "left", wake: 53 }], ["snowman", 0.637, 0.6], ["workshop", 0.697, 0.52, {}], ["lamp", 0.75, 0.6], ["tree", 0.787, 0.5], ["cabin", 0.842, 0.6, { dark: true, key: "cab", chimney: "right", santa: 71 }], ["deer", 0.886, 0.5, { key: "deer" }]],
        walkers: [],
        nearPines: phone ? [[-0.02, 0.9], [0.06, 0.62], [1.0, 0.82], [0.94, 0.55]] : wide ? [[0.01, 1.05], [0.05, 0.78], [0.99, 1.0], [0.955, 0.72]] : [[0.015, 1], [0.055, 0.72], [0.985, 0.95], [0.955, 0.7]],
        peek: false, station: false,
      };
    }
    if (id === "b") {
      const G = phone ? 236 : top - 48, T = G + (phone ? 14 : 24), H = phone ? 318 : top + 50;
      const V = {
        k, H, G, T, stars: phone ? 46 : 110, depth: "mid",
        moon: phone ? { x: W * 0.8, y: 112, r: 20 } : { x: W * (wide ? 0.86 : 0.87), y: wide ? 118 : 108, r: 30 },
        mtn: { far: phone ? [52, 46, 6] : [62, 96, 11], near: phone ? [30, 24, 8] : [40, 48, 16], forest: phone ? [18, 30, [10, 18]] : [26, 80, [14, 30]], mid: phone ? [6, 20, [16, 30]] : [8, 46, [26, 52]] },
        shoot: phone ? [[0.4, 30, 60, 160, "n-shoot1"]] : [[0.24, 46, 120, 162, "n-shoot1"], [0.62, 30, 90, 168, "n-shoot2"]],
        tunnels: phone ? [8, W - 8] : [24, W - 24], tunnelS: phone ? 0.5 : 1, tS: phone ? 0.56 : 1.12, trainDur: phone ? 30 : 44,
        sleigh: 40, flightW: phone ? 280 : 520,
        items: phone
          ? [["cabin", 0.135, 0.84, { lights: "warm", chimney: "left", wake: 47 }], ["snowman", 0.315, 0.86], ["workshop", 0.565, 0.78, { santa: 61 }], ["tree", 0.875, 0.8], ["gift", 0.74, 0.8, { key: "g1" }]]
          : wide
            ? [["stable", 0.135, 0.84], ["fence", 0.135, 0.9], ["deer", 0.105, 0.86, { key: "deer" }], ["deer", 0.168, 0.8, { flip: true }], ["tree", 0.245, 0.92], ["lamp", 0.3, 0.96], ["mail", 0.322, 0.96], ["gift", 0.06, 0.9, { key: "g1" }],
              ["snowman", 0.69, 0.96], ["workshop", 0.785, 0.88, { santa: 61, elfWin: 29 }], ["cabin", 0.9, 0.8, { dark: true, key: "cab", chimney: "left", santa: 73 }]]
            : [["sign", 0.3, 0.9], ["gift", 0.185, 0.9, { key: "g1" }], ["cabin", 0.395, 0.92, { lights: "warm", chimney: "left", wake: 47 }], ["lamp", 0.437, 0.96], ["snowman", 0.466, 0.96],
              ["workshop", 0.57, 0.92, { santa: 61, elfWin: 29 }], ["mail", 0.665, 0.96], ["tree", 0.722, 0.9], ["cabin", 0.793, 0.76, { dark: true, key: "cab", chimney: "right", santa: 73 }],
              ["stable", 0.865, 0.8], ["fence", 0.865, 0.86], ["deer", 0.838, 0.84, { key: "deer" }], ["deer", 0.892, 0.76, { flip: true }]],
        walkers: phone
          ? [{ kind: "gift", x1: 0.2, x2: 0.42, sc: 0.62, pal: 0, mode: "shuttle", dur: 22, del: -4 }, { kind: "sack", x1: 1.04, x2: -0.04, sc: 0.62, pal: 1, mode: "cross", dur: 34, del: -20 }]
          : wide
            ? [{ kind: "gift", x1: 0.73, x2: 0.62, sc: 0.86, pal: 0, mode: "shuttle", dur: 20, del: -3 }, { kind: "sack", x1: 0.4, x2: 0.02, sc: 0.86, pal: 1, mode: "cross", dur: 38, del: -12 }, { kind: "drop", x1: 0.3, x2: 0.62, sc: 0.86, pal: 2, mode: "drop", dur: 44, del: -30 }]
            : [{ kind: "gift", x1: 0.57, x2: 0.61, sc: 0.86, pal: 0, mode: "shuttle", dur: 17, del: -2 }, { kind: "sack", x1: 0.93, x2: 0.3, sc: 0.86, pal: 1, mode: "cross", dur: 46, del: -16 }, { kind: "drop", x1: 0.41, x2: 0.7, sc: 0.86, pal: 2, mode: "drop", dur: 41, del: -33 }],
        footprints: phone ? [[0.2, 0.42, 6]] : [[0.395, 0.19, 18], [0.57, 0.66, 9], [0.722, 0.84, 10]],
        peek: true, station: true,
      };
      if (ctx.v4) v4b(V, ctx);
      return V;
    }
    // c · Immersive: a deeper village, a terrace behind it, a foreground in front of the track
    const G = phone ? 244 : top - 96, T = G + (phone ? 14 : 24), H = phone ? 372 : top + 46;
    return {
      k, H, G, T, stars: phone ? 50 : 120, depth: "near", fg: true,
      moon: phone ? { x: W * 0.8, y: 108, r: 20 } : { x: W * (wide ? 0.86 : 0.88), y: wide ? 116 : 104, r: 30 },
      mtn: { far: phone ? [80, 50, 6] : [100, 100, 11], near: phone ? [52, 26, 8] : [72, 52, 16], forest: phone ? [40, 30, [10, 18]] : [56, 80, [14, 30]], mid: phone ? [26, 22, [16, 30]] : [40, 50, [26, 52]] },
      shoot: phone ? [[0.4, 30, 60, 160, "n-shoot1"], [0.15, 60, 40, 170, "n-shoot3"]] : [[0.24, 46, 120, 162, "n-shoot1"], [0.62, 30, 90, 168, "n-shoot2"], [0.42, 70, 70, 172, "n-shoot3"]],
      tunnels: phone ? [8, W - 8] : [24, W - 24], tunnelS: phone ? 0.5 : 1, tS: phone ? 0.56 : 1.16, trainDur: phone ? 28 : 40,
      sleigh: 33, flightW: phone ? 280 : 520,
      terrace: phone
        ? [["chapel", 0.62, 0.42], ["cabin", 0.4, 0.4, { lights: "warm", chimney: "right" }], ["pine", 0.25, 0.5], ["pine", 0.75, 0.42]]
        : wide
          ? [["chapel", 0.08, 0.62], ["cabin", 0.17, 0.56, { lights: "vintage", chimney: "right" }], ["cabin", 0.83, 0.58, { lights: "warm", chimney: "left" }], ["chapel", 0.93, 0.56]]
          : [["chapel", 0.36, 0.64], ["cabin", 0.455, 0.56, { lights: "vintage", chimney: "right" }], ["pine", 0.51, 0.5], ["cabin", 0.69, 0.5, { lights: "warm", chimney: "left" }], ["cabin", 0.9, 0.58, { lights: "warm", chimney: "right" }]],
      items: phone
        ? [["cabin", 0.135, 0.82, { lights: "vintage", chimney: "left", wake: 47 }], ["workshop", 0.53, 0.78, { santa: 53 }], ["tree", 0.88, 0.8], ["gift", 0.3, 0.7, { key: "g1" }]]
        : wide
          ? [["stable", 0.13, 0.86], ["fence", 0.13, 0.92], ["deer", 0.1, 0.88, { key: "deer" }], ["deer", 0.165, 0.8, { flip: true }], ["tree", 0.245, 0.98], ["lamp", 0.3, 0.98], ["mail", 0.323, 0.98], ["gift", 0.055, 0.92, { key: "g1" }],
            ["workshop", 0.775, 0.92, { santa: 53, elfWin: 23, santaWin: 67 }], ["cabin", 0.895, 0.82, { dark: true, key: "cab", chimney: "left", santa: 79 }]]
          : [["sign", 0.26, 0.98], ["gift", 0.165, 0.92, { key: "g1" }], ["cabin", 0.39, 0.94, { lights: "vintage", chimney: "left", wake: 43 }], ["lamp", 0.433, 0.98],
            ["workshop", 0.565, 0.96, { santa: 53, elfWin: 23, santaWin: 67 }], ["mail", 0.66, 0.98], ["tree", 0.72, 0.98], ["cabin", 0.795, 0.78, { dark: true, key: "cab", chimney: "right", santa: 79 }],
            ["stable", 0.87, 0.82], ["fence", 0.87, 0.88], ["deer", 0.842, 0.86, { key: "deer" }], ["deer", 0.898, 0.78, { flip: true }], ["gift", 0.948, 0.8, { key: "g2" }]],
      fgItems: phone
        ? [["snowman", 0.16, 0.86], ["sled", 0.45, 0.78], ["lamp", 0.72, 0.84]]
        : wide
          ? [["pond", 0.2, 1], ["snowman", 0.36, 1], ["lamp", 0.64, 1], ["sled", 0.7, 0.98], ["lamp", 0.88, 1]]
          : [["pond", 0.23, 1], ["lamp", 0.355, 1], ["snowman", 0.45, 1], ["sled", 0.6, 0.98], ["lamp", 0.69, 1], ["gift", 0.53, 0.9, { key: "g3" }]],
      walkers: phone
        ? [{ kind: "gift", x1: 0.2, x2: 0.4, sc: 0.62, pal: 0, mode: "shuttle", dur: 20, del: -4 }, { kind: "sack", x1: 1.04, x2: -0.04, sc: 0.62, pal: 1, mode: "cross", dur: 32, del: -18 }, { kind: "drop", x1: 0.06, x2: 0.66, sc: 0.62, pal: 2, mode: "drop", dur: 38, del: -26 }]
        : wide
          ? [{ kind: "gift", x1: 0.73, x2: 0.62, sc: 0.88, pal: 0, mode: "shuttle", dur: 20, del: -3 }, { kind: "sack", x1: 0.4, x2: 0.02, sc: 0.88, pal: 1, mode: "cross", dur: 38, del: -12 }, { kind: "drop", x1: 0.3, x2: 0.66, sc: 0.88, pal: 2, mode: "drop", dur: 44, del: -30 }, { kind: "gift", x1: 0.97, x2: 0.72, sc: 0.88, pal: 3, mode: "cross", dur: 30, del: -9 }]
          : [{ kind: "gift", x1: 0.58, x2: 0.655, sc: 0.88, pal: 0, mode: "shuttle", dur: 16, del: -2 }, { kind: "sack", x1: 0.95, x2: 0.28, sc: 0.88, pal: 1, mode: "cross", dur: 44, del: -16 }, { kind: "drop", x1: 0.4, x2: 0.7, sc: 0.88, pal: 2, mode: "drop", dur: 39, del: -31 }, { kind: "gift", x1: 0.3, x2: 0.39, sc: 0.88, pal: 3, mode: "shuttle", dur: 15, del: -8 }],
      footprints: phone ? [[0.15, 0.33, 6]] : [[0.39, 0.165, 18], [0.565, 0.655, 9], [0.72, 0.84, 10]],
      peek: true, station: true, skater: !phone,
    };
  }

  // V4 Balanced: the same village with depth. A terrace behind it (a chapel, two more houses, a stone wall with
  // steps), a knoll under the first cabin, paths trodden between doors, a bench with an elf and a mug of cocoa,
  // a decorated outdoor tree, a barrow of presents by the workshop; new characters with their own habits.
  function v4b(V, ctx) {
    const phone = ctx.phone, wide = ctx.view === "stores";
    V.v4 = true;
    V.stars = phone ? 54 : 130;
    V.tunnelS = phone ? 0.46 : 0.92;
    V.back = phone
      ? [["chapel", 0.33, 0.5], ["cabin", 0.75, 0.42, { lights: "warm", chimney: "right" }]]
      : wide
        ? [["chapel", 0.205, 0.56], ["cabin", 0.375, 0.5, { lights: "vintage", chimney: "right" }], ["cabin", 0.62, 0.5, { lights: "warm", chimney: "left" }]]
        : [["chapel", 0.338, 0.58], ["cabin", 0.49, 0.52, { lights: "vintage", chimney: "right" }], ["cabin", 0.757, 0.48, { lights: "warm", chimney: "left" }]];
    V.backWall = phone ? [] : wide ? [[0.18, 0.235, 0.2]] : [[0.308, 0.372, 0.33]];
    const snowman = (it) => (it[0] === "snowman" ? ["snowman4", ...it.slice(1)] : it[0] === "workshop" ? [it[0], it[1], it[2], { ...it[3], santa4: true }] : it);
    V.items = V.items.map(snowman);
    if (phone) {
      V.items.push(["wall", 0.135, 0.7, { w: 0.2 }]);
      V.paths = [[[0.565, 2], [0.585, 8], [0.62, 13]], [[0.135, 2], [0.24, 6], [0.4, 4]]];
      V.walkers = [V.walkers[0], V.walkers[1], { kind: "haul", x1: 0.0, x2: 0.3, sc: 0.62, pal: 3, mode: "haul", dur: 46, del: -14 }];
      V.footprints = [[0.2, 0.42, 6]];
    } else if (wide) {
      V.items.push(["bench", 0.352, 0.92, { cocoa: true }], ["xtree", 0.635, 0.9], ["barrow", 0.73, 0.9], ["knoll", 0.9, 1, { w: 0.075, dy: 5 }], ["wall", 0.9, 0.85, { w: 0.07 }]);
      V.items = V.items.map((it) => (it[0] === "cabin" && it[1] === 0.9 ? [it[0], it[1], it[2], { ...it[3], dy: -5 }] : it));
      V.paths = [[[0.785, 3], [0.79, 12], [0.81, 18]], [[0.245, 3], [0.3, 6], [0.352, 4]]];
      V.walkers = [...V.walkers.slice(0, 2), { kind: "haul", x1: 0.42, x2: 0.62, sc: 0.86, pal: 3, mode: "haul", dur: 52, del: -20 }, { kind: "slip", x1: 0.05, x2: 0.3, sc: 0.86, pal: 2, mode: "slip", dur: 38, del: -5 }];
    } else {
      V.items.push(["bench", 0.247, 0.9, { cocoa: true }], ["xtree", 0.212, 0.9], ["barrow", 0.628, 0.86], ["knoll", 0.395, 1, { w: 0.07, dy: 6 }], ["wall", 0.395, 0.82, { w: 0.062 }]);
      V.items = V.items.map((it) => (it[0] === "cabin" && it[1] === 0.395 ? [it[0], it[1], it[2], { ...it[3], dy: -6 }] : it));
      V.paths = [[[0.395, 2], [0.43, 7], [0.5, 8], [0.57, 3]], [[0.57, 3], [0.585, 11], [0.61, 18]], [[0.3, 4], [0.318, -4], [0.338, -16]], [[0.722, 3], [0.76, 6], [0.793, 2]]];
      V.footprints = [[0.247, 0.37, 12], [0.466, 0.55, 8], [0.722, 0.84, 10]];
      V.walkers = [V.walkers[0], V.walkers[1], { kind: "haul", x1: 0.45, x2: 0.54, sc: 0.86, pal: 3, mode: "haul", dur: 48, del: -18 }, { kind: "slip", x1: 0.66, x2: 0.92, sc: 0.86, pal: 2, mode: "slip", dur: 41, del: -6 }, { ...V.walkers[2], del: -12 }];
    }
  }

  // ---------- draw one thing ----------
  function item(kind, x, G, z, r, o, V) {
    switch (kind) {
      case "cabin": return XK.cabin(x, G + (o.dy || 0) * z, z, r, o);
      case "workshop": {
        if (!o.santa4) return XK.workshop(x, G, z, r, o);
        const keep = XK.santa; XK.santa = XK.santa4;
        let h = XK.workshop(x, G, z, r, o);
        XK.santa = keep;
        // Santa's watch keeps the same appointment as his trip outside
        const m = h.match(/n-santadoor" style="([^"]+)"/);
        if (m) h = h.replace('class="n-watcharm"', `class="n-watcharm" data-sync="1"`).replace(/class="n-watcharm" data-sync="1" style="/, `class="n-watcharm" style="${m[1]};`).replace('class="n-watch"', `class="n-watch" style="${m[1]}"`);
        return h;
      }
      case "tree": return XK.tree(x, G, z, r, o);
      case "stable": return XK.stable(x, G, z, r);
      case "chapel": return XK.chapel(x, G, z, r);
      case "fence": return XK.fence(x - 36 * z, x + 40 * z, G + 4 * z, z);
      case "deer": return XK.reindeer(x, G + 3 * z, z * 0.95, r, o.flip, o.key);
      case "snowman": return XK.snowman(x, G + 2 * z, z * 0.95);
      case "mail": return XK.mailbox(x, G + 2 * z, z);
      case "lamp": return XK.lamp(x, G + 2 * z, z, r);
      case "sign": return XK.signpost(x, G + 2 * z, z, ["Orders", "Stores", "Up Next"]);
      case "gift": return XK.hiddenGift(x, G + 4 * z, z, o.key, r.pick([N.red, N.green, N.navy]), N.gold);
      case "pine": return XK.pine(x, G + 2, 90 * z, { r, fill: "#14223c", lit: "#1d3152", snow: "#9cb0d0", snowOp: 0.8, tiers: 5 });
      case "sled": return sled(x, G, z);
      case "pond": return pond(x, G, z, r, V);
      case "snowman4": return XK.snowman4(x, G + 2 * z, z * 0.95);
      case "bench": return XK.bench(x, G + 2 * z, z, r, o);
      case "xtree": return XK.xtree(x, G + 2 * z, z, r);
      case "barrow": return XK.barrow(x, G + 2 * z, z);
      case "wall": return XK.wall(x - (o.w || 0.06) * V.W / 2, x + (o.w || 0.06) * V.W / 2, G + 6 * z, z, r);
      case "knoll": { const w = (o.w || 0.07) * V.W, d = (o.dy || 6) * z; return `<path d="M${f1(x - w * 0.8)} ${f1(G + 3)} Q${f1(x - w * 0.45)} ${f1(G - d)} ${f1(x)} ${f1(G - d - 1)} Q${f1(x + w * 0.45)} ${f1(G - d)} ${f1(x + w * 0.8)} ${f1(G + 3)} Z" fill="url(#nGround)"/><path d="M${f1(x - w * 0.5)} ${f1(G - d * 0.7)} Q${f1(x)} ${f1(G - d - 2)} ${f1(x + w * 0.6)} ${f1(G - d * 0.5)}" stroke="${N.snowHi}" stroke-width="1.2" opacity=".5" fill="none"/>`; }
    }
    return "";
  }

  // a sled piled with presents, a rope trailing in the snow
  function sled(x, G, z) {
    return `<g class="n-sled" transform="translate(${f1(x)} ${f1(G)}) scale(${z})"><ellipse cx="-6" cy="1" rx="30" ry="2.6" fill="#06101f" opacity=".35"/>
      <path d="M-28 -2 H22 Q30 -2 30 -9 Q30 -13 26 -12" stroke="${N.brass}" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M-20 -2 v-5 M12 -2 v-5" stroke="${N.brass}" stroke-width="1.6"/>
      <rect x="-28" y="-11" width="52" height="5" rx="1.6" fill="${N.redS}"/><rect x="-28" y="-11" width="52" height="1.6" rx=".8" fill="${N.red}"/>
      <rect x="-24" y="-25" width="15" height="14" rx="1" fill="${N.green}"/><rect x="-17.5" y="-25" width="2" height="14" fill="${N.gold}"/><path d="M-16.5 -25 q-4 -4 -5 -1 q1.2 1.2 5 1 q4 -4 5 -1 q-1.2 1.2 -5 1" fill="${N.gold}"/>
      <rect x="-8" y="-21" width="12" height="10" rx="1" fill="${N.cream}"/><rect x="-3" y="-21" width="2" height="10" fill="${N.red}"/>
      <rect x="5" y="-27" width="14" height="16" rx="1" fill="${N.navy}"/><rect x="11" y="-27" width="2" height="16" fill="${N.cream}"/>
      <rect x="-18" y="-35" width="11" height="10" rx="1" fill="${N.red}"/><rect x="-13.5" y="-35" width="2" height="10" fill="${N.gold}"/>
      <path d="M-25 -25.5 q8 -2.4 15 0 M-9 -21.5 q6 -2 13 0 M4 -27.5 q8 -2.4 15 0 M-19 -35.4 q6 -2 12 0" stroke="${N.snow}" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M-28 -8 Q-44 -4 -56 0" stroke="#7d5a3c" stroke-width=".9" fill="none"/></g>`;
  }

  // a frozen pond: dark ice holding the reflections of the village lights, a skating elf on it
  function pond(x, G, z, r, V) {
    const w = 150 * z, h = 22 * z, y = G + 4 * z;
    let s = `<g class="n-pond"><ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(w / 2 + 6 * z)}" ry="${f1(h / 2 + 4 * z)}" fill="${N.snowS}"/>`;
    s += `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(w / 2)}" ry="${f1(h / 2)}" fill="url(#nIce)"/>`;
    // reflections: soft warm streaks and a moonlit sheen
    for (let i = 0; i < 6; i++) { const rx = x + r.range(-w * 0.38, w * 0.38); s += `<rect class="n-refl" x="${f1(rx)}" y="${f1(y - h * 0.3)}" width="${f1(r.range(2, 4) * z)}" height="${f1(h * 0.55)}" rx="1" fill="#ffd08a" opacity="${f2(r.range(0.25, 0.5))}" style="animation-duration:${f2(r.range(3, 6))}s;animation-delay:${f2(-r.range(0, 5))}s"/>`; }
    s += `<path d="M${f1(x - w * 0.3)} ${f1(y - h * 0.18)} Q${f1(x)} ${f1(y - h * 0.32)} ${f1(x + w * 0.35)} ${f1(y - h * 0.1)}" stroke="#d6e3f7" stroke-width="${f1(1.2 * z)}" opacity=".45" fill="none"/>`;
    s += `<path d="M${f1(x - w * 0.42)} ${f1(y + h * 0.1)} q${f1(w * 0.2)} ${f1(-h * 0.2)} ${f1(w * 0.35)} ${f1(h * 0.05)} M${f1(x + w * 0.05)} ${f1(y + h * 0.2)} q${f1(w * 0.12)} ${f1(-h * 0.12)} ${f1(w * 0.3)} 0" stroke="#e9f1fc" stroke-width=".7" opacity=".35" fill="none"/>`;
    return s + `</g>`;
  }

  // ---------- the scene ----------
  function scene(root, ctx, id) {
    const phone = ctx.phone, view = ctx.view;
    const W = Math.round(root.getBoundingClientRect().width);
    const top = XK.contentTop(root, view);
    const V = layout(id, ctx, W, top);
    // Cinematic desktop: the far village sits beside the title, so fit it between the title and the Updates pill.
    if (id === "a" && !phone && view !== "stores") {
      const pill = root.querySelector(`#view-${view} .hero-pills`);
      const pr = pill && pill.getBoundingClientRect();
      const R = pr && pr.width ? Math.min(0.94, (pr.left - root.getBoundingClientRect().left) / W - 0.02) : 0.94;
      const L = R - 0.47 < 0.4 ? Math.max(0.4, R - 0.4) : 0.47;
      const m = (x) => L + ((x - 0.47) * (R - L)) / 0.47;
      V.items = V.items.map((it) => [it[0], m(it[1]), ...it.slice(2)]);
      V.tunnels = [m(0.5) * W, R * W];
    }
    const { H, G, T, k } = V;
    V.W = W;
    const r = rng((phone ? 4041 : 2026) + (view === "stores" ? 7 : view === "next" ? 3 : 0) + id.charCodeAt(0));
    let { s, moon } = land(W, H, G, r, V, ctx);
    let front = "";
    const z0 = phone ? 1 : 1.25 * k;
    // terrace behind the village (immersive)
    if (V.terrace) {
      const tG = G - (phone ? 30 : 46) * k;
      const tp = []; for (let x = -20; x <= W + 20; x += W / (phone ? 5 : 9)) tp.push([x, tG - r.range(0, 6) * k]);
      s += `<path d="M-20 ${H} L-20 ${f1(tp[0][1])}${XK.smooth(tp)} L${W + 20} ${H} Z" fill="#7f95bb"/><path d="M-20 ${H} L-20 ${f1(tp[0][1] + 3)}${XK.smooth(tp.map(([x, y]) => [x, y + 3]))} L${W + 20} ${H} Z" fill="url(#nGround)" opacity=".9"/>`;
      V.terrace.forEach(([kind, fx, z, o]) => { s += item(kind, fx * W, tG, z * z0, r, o || {}, V); });
      s += `<rect y="${f1(tG - 90 * k)}" width="${W}" height="${f1(96 * k)}" fill="url(#nFog2)" opacity=".75"/>`;
      s += `<path d="M-20 ${H} L-20 ${f1(G - 4)} ${XK.smooth(Array.from({ length: 12 }, (_, i) => [-20 + (W + 40) * i / 11, G - r.range(2, 7) * k]))} L${W + 20} ${H} Z" fill="url(#nGround)"/>`;
    }
    // V4: a terrace behind the village, a stone wall along part of its edge, haze, then the village's own ground
    if (V.back) {
      const kk = phone ? 0.62 : k, BG = G - (phone ? 17 : 28 * k);
      const tp = []; for (let x = -20; x <= W + 20; x += W / (phone ? 5 : 10)) tp.push([x, BG - r.range(0, 5) * kk]);
      s += `<path d="M-20 ${H} L-20 ${f1(tp[0][1])}${XK.smooth(tp)} L${W + 20} ${H} Z" fill="url(#nGround)"/>`;
      s += `<path d="M-20 ${f1(tp[0][1] + 1)}${XK.smooth(tp.map(([x, y]) => [x, y + 1]))}" stroke="${N.snowHi}" stroke-width="1" opacity=".35" fill="none"/>`;
      V.back.forEach(([kind, fx, z, o]) => { s += item(kind, fx * W, BG, z * z0, r, o || {}, V); });
      s += `<rect y="${f1(BG - 70 * kk)}" width="${W}" height="${f1(78 * kk)}" fill="url(#nFog2)" opacity=".55"/>`;
      const gp = []; for (let x = -20; x <= W + 20; x += W / (phone ? 5 : 11)) gp.push([x, G - r.range(1, 5) * kk]);
      s += `<path d="M-20 ${H} L-20 ${f1(gp[0][1])}${XK.smooth(gp)} L${W + 20} ${H} Z" fill="url(#nGround)"/>`;
      s += `<path d="M-20 ${f1(gp[0][1] + 0.5)}${XK.smooth(gp.map(([x, y]) => [x, y + 0.5]))}" stroke="#c5d3ea" stroke-width="1" opacity=".3" fill="none"/>`;
      // the retaining wall under the chapel, with steps up to it
      (V.backWall || []).forEach(([a, b, st]) => {
        const x1 = a * W, x2 = b * W, hh = G - BG;
        s += XK.wall(x1, x2, G + 1, z0 * 0.9, r, { h: hh / (z0 * 0.9) });
        const sx = st * W;
        for (let i = 0; i < 4; i++) { const y = G + 1 - (i + 1) * hh / 4, w = 16 * z0 - i * 1.5 * z0; s += `<rect x="${f1(sx - w / 2)}" y="${f1(y)}" width="${f1(w)}" height="${f1(hh / 4 + 0.5)}" fill="${i % 2 ? "#5d6884" : "#54607b"}"/><rect x="${f1(sx - w / 2)}" y="${f1(y - 0.5)}" width="${f1(w)}" height="${f1(1.6 * z0)}" rx="1" fill="${N.snow}"/>`; }
      });
      s += `<ellipse cx="${f1(moon.x)}" cy="${f1(G + 10)}" rx="${f1(W * 0.3)}" ry="${f1(26 * kk)}" fill="url(#nMoonSnow)"/>`;
    }
    // tunnels and the station, then the village (back row first), footprints, track
    const [Lx, Rx] = V.tunnels;
    const ts = V.tunnelS * (phone ? 1 : k);
    const far = V.depth === "far", tun = V.v4 ? (x, side) => XK.tunnel4(x, T, ts * 1.1, side) : (x, side) => XK.tunnel(x, T, ts * (far ? 0.8 : 1.1), side, far);
    const tl = tun(Lx, "left"), tr = tun(Rx, "right");
    s += tl.back + tr.back;
    const behind = V.depth === "far";
    const tS = V.tS * (phone ? 1 : k);
    const tw = 204 * tS, lw = Rx - Lx + tw;
    const giftCar = Lx + lw * STOP - (204 - 112) * tS;
    const ord = (t) => (t === "knoll" ? -1 : ["deer", "fence", "snowman", "snowman4", "mail", "lamp", "sign", "gift", "bench", "xtree", "barrow", "wall"].includes(t) ? 1 : 0);
    const items = V.items.slice().sort((a, b) => ord(a[0]) - ord(b[0]));
    // footprints first, so things stand on them
    (V.paths || []).forEach((pts) => { const kk = phone ? 0.62 : k; s += XK.path(pts.map(([fx, dy]) => [fx * W, G + dy * kk]), (phone ? 4 : 6.5) * kk, r); });
    (V.footprints || []).forEach(([a, b, n], i) => { s += XK.footprints(a * W, G + 5 * k, b * W, G + (7 + (i % 2) * 3) * k, n, z0 * 0.9, r); });
    let vil = "";
    if (behind) s += track(W, T, Lx, Rx, phone ? 0.45 : 0.6 * k, r);
    items.forEach(([kind, fx, z, o]) => { vil += item(kind, fx * W, G, z * z0, r, o || {}, V); });
    if (behind) {
      // the hill the village stands on, in front of the line
      const hp = []; for (let x = -20; x <= W + 20; x += W / (phone ? 5 : 11)) hp.push([x, G - r.range(1, 5) * k]);
      front += `<path d="M-20 ${H} L-20 ${f1(hp[0][1])}${XK.smooth(hp)} L${W + 20} ${H} Z" fill="url(#nGround)"/>` + vil;
    } else s += vil;
    if (V.station) s += XK.station(giftCar, T, (phone ? 0.6 : 1.05 * k), r);
    if (!behind) s += track(W, T, Lx, Rx, phone ? 0.7 : k, r);
    // in front of the track (immersive): pond, snowman, sled, lamps
    if (V.fg) {
      const FG = T + (phone ? 52 : 46) * k;
      const fp = []; for (let x = -20; x <= W + 20; x += W / (phone ? 4 : 9)) fp.push([x, T + 12 * k + r.range(-2, 3)]);
      s += `<path d="M-20 ${H} L-20 ${f1(fp[0][1])}${XK.smooth(fp)} L${W + 20} ${H} Z" fill="#8fa4c6"/>`;
      s += `<path d="M-20 ${H} L-20 ${f1(fp[0][1] + 4)}${XK.smooth(fp.map(([x, y]) => [x, y + 4]))} L${W + 20} ${H} Z" fill="url(#nGround)" opacity=".85"/>`;
      V.fgItems.forEach(([kind, fx, z, o]) => { s += item(kind, fx * W, FG, z * z0, r, o || {}, V); });
      V.fgY = FG;
    } else {
      const fp = []; for (let x = -20; x <= W + 20; x += W / (phone ? 4 : 9)) fp.push([x, T + (phone ? 9 : 12) * k + r.range(-2, 4)]);
      s += `<path d="M-20 ${H} L-20 ${f1(fp[0][1])}${XK.smooth(fp)} L${W + 20} ${H} Z" fill="#7d92b6" opacity=".9"/>`;
    }
    // near pines framing the edges (cinematic, immersive)
    let edge = "";
    if (V.nearPines) V.nearPines.forEach(([fx, kk]) => { edge += XK.pine(fx * W, H - (phone ? 16 : 26), (phone ? 120 : 190) * kk, { r, fill: "#08101f", lit: "#0d182c", snow: "#c9d6e9", snowOp: 0.85, tiers: 6, wide: 0.33 }); });
    // phones: the title sits on the lower part of the scene, so it fades to night sooner
    if (phone) { const f0 = (V.fg ? V.fgY + 6 : behind ? G + 10 : T + 14); edge += `<rect y="${f1(f0)}" width="${W}" height="${f1(H - f0)}" fill="url(#nFadeP)"/>`; }
    else edge += `<rect y="${f1(H - 60)}" width="${W}" height="60" fill="url(#nFade)"/>`;
    // the front of the tunnels goes over the train
    front = tl.front + tr.front + front;
    if (behind) front += edge; else s += edge;
    if (V.fg && !phone) {
      // big dark pines at the very front corners
      front += XK.pine(W * 0.012, H - 10, 230 * k, { r, fill: "#070e1c", lit: "#0c1628", snow: "#b9c8df", snowOp: 0.8, tiers: 7, wide: 0.3 });
      front += XK.pine(W * 0.988, H - 6, 250 * k, { r, fill: "#070e1c", lit: "#0c1628", snow: "#b9c8df", snowOp: 0.8, tiers: 7, wide: 0.3 });
    }

    const sc = XK.deco(document.createElement("div"));
    sc.className = "n-scene";
    sc.style.height = H + "px";
    sc.innerHTML = `<svg class="n-scene-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${s}</svg>`;
    root.insertBefore(sc, root.firstChild);

    // Santa crossing the moon
    const lane = XK.deco(document.createElement("div"));
    lane.className = "n-flight";
    const lw2 = V.flightW;
    // kept inside the page's width: a box past the right edge makes a phone's page wider than the screen
    const fl = Math.max(0, Math.round(moon.x - lw2 / 2)), fw = Math.min(lw2, Math.round(W) - fl);
    lane.style.cssText = `left:${fl}px;top:${Math.round(moon.y - (phone ? 34 : 52))}px;width:${fw}px`;
    lane.innerHTML = `<div class="n-fl" style="animation-duration:${V.sleigh}s"><div class="n-arc" style="animation-duration:${V.sleigh}s">${XK.sleighTeam()}</div></div>`;
    root.insertBefore(lane, sc.nextSibling);

    // moving things: elves, then the train in front of them
    const lanes = XK.deco(document.createElement("div"));
    lanes.className = "n-lanes";
    lanes.style.height = H + "px";
    let L = "";
    (V.walkers || []).forEach((w) => {
      const y = G + (w.dy || (phone ? 6 : 9 * k)), sc = w.sc * (phone ? 1 : k);
      L += walker({ ...w, x1: w.x1 * W, x2: w.x2 * W, y, sc });
    });
    if (V.skater) {
      const FG = V.fgY, px = V.fgItems.find((i) => i[0] === "pond")[1] * W, pw = 120 * z0;
      L += `<div class="n-lane n-skate" style="left:${f1(px - pw / 2)}px;width:${f1(pw)}px;top:${f1(FG + 6 * k)}px"><div class="n-move"><svg class="n-walker" viewBox="-16 -50 32 52" width="${f1(32 * 0.9 * k)}" height="${f1(52 * 0.9 * k)}" style="margin-left:${f1(-14 * k)}px;margin-top:${f1(-46 * k)}px"><g class="n-lean">${XK.elf("wave", 1, PAL[3]).replace("n-elf", "n-elf n-skater")}<path d="M-6 0.6 h8 M1 0.6 h8" stroke="#cfd9ea" stroke-width="1.1" stroke-linecap="round"/></g></svg></div></div>`;
    }
    const tl2 = trainLane(Lx, Rx, T, tS, V.trainDur, -V.trainDur * 0.12);
    L += tl2.html;
    lanes.innerHTML = L;
    root.insertBefore(lanes, lane.nextSibling);
    // the station's presents leave on the train's clock
    sc.querySelectorAll(".n-load1, .n-load2, .n-tglow").forEach((e) => { e.style.animationDuration = V.trainDur + "s"; e.style.animationDelay = -V.trainDur * 0.12 + "s"; });

    const fr = XK.deco(document.createElement("div"));
    fr.className = "n-front";
    fr.style.height = H + "px";
    fr.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs><linearGradient id="nSnowLR2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${N.snowS}"/><stop offset="1" stop-color="${N.snowHi}"/></linearGradient></defs>${front}</svg>`;
    root.insertBefore(fr, lanes.nextSibling);
    fr.querySelectorAll(".n-sigR, .n-sigG").forEach((e) => { e.style.animationDuration = V.trainDur + "s"; e.style.animationDelay = -V.trainDur * 0.12 + "s"; });
    return { W, H, G, T, moon, V, Lx, Rx, tS };
  }

  // ---------- the margins and the bottom of the page ----------
  function margins(root, ctx, id, sceneH) {
    if (ctx.phone) return bottom(root, ctx, id, true);
    const W = Math.round(root.getBoundingClientRect().width), D = Math.ceil(root.scrollHeight);
    const gutter = (W - 1080) / 2;
    const r = rng(77 + id.charCodeAt(0));
    const h = D - sceneH;
    if (h < 200) return;
    let s = "";
    if (gutter > 60) {
      const density = id === "a" ? 0 : id === "b" ? 1 : 2;
      // pines down both sides, dimmer the further down the page, lit on the moon side
      const rows = density === 0 ? [] : density === 1 ? [0.18, 0.56, 0.9] : [0.06, 0.28, 0.46, 0.66, 0.84];
      [0, 1].forEach((side) => rows.forEach((fy, i) => {
        const x = side ? W - gutter * r.range(0.3, 0.6) : gutter * r.range(0.35, 0.65), y = sceneH * 0 + h * fy + r.range(-30, 30), hh = r.range(70, 120) * (density === 2 ? 1.1 : 0.9);
        s += `<g opacity="${f2(0.75 - fy * 0.25)}">` + XK.pine(x, y, hh, { r, fill: "#0e1a30", lit: "#16253f", snow: "#8ea3c6", snowOp: 0.7, tiers: 5 }) + XK.pine(x + (side ? -1 : 1) * r.range(14, 24), y + 6, hh * 0.62, { r, fill: "#0e1a30", lit: "#16253f", snow: "#8ea3c6", snowOp: 0.7, tiers: 4 });
        s += `<ellipse cx="${f1(x)}" cy="${f1(y + 4)}" rx="${f1(hh * 0.4)}" ry="${f1(hh * 0.05)}" fill="#8ea3c6" opacity=".22"/></g>`;
      }));
      if (density === 2) {
        s += XK.lamp(gutter * 0.5, h * 0.38, 0.95, r) + XK.lamp(W - gutter * 0.5, h * 0.74, 0.95, r);
        // a fox curled in the snow under a tree, and a deer that leans out now and then
        s += `<g class="n-peekdeer" transform="translate(${f1(W - gutter * 0.4)} ${f1(h * 0.28)})">${XK.reindeer(0, 0, 0.8, r, true)}</g>`;
      }
      if (density >= 1) {
        // an elf leans out from behind a margin tree now and then
        const py = h * (density === 2 ? 0.56 : 0.6);
        s += `<g class="n-peekelf" transform="translate(${f1(gutter * 0.56)} ${f1(py)})"><g class="n-peekin">${XK.elf("wave", 0.9, PAL[0])}</g></g>`;
        s += XK.pine(gutter * 0.5, py + 8, 96, { r, fill: "#0e1a30", lit: "#16253f", snow: "#8ea3c6", snowOp: 0.7, tiers: 5 });
        s += XK.hiddenGift(W - gutter * 0.42, h * (density === 2 ? 0.48 : 0.36), 1.1, "g4", N.navy, N.gold);
      }
      if (id === "a") s += XK.hiddenGift(gutter * 0.5, h * 0.5, 1.1, "g2", N.green, N.gold);
    }
    const mg = XK.deco(document.createElement("div"));
    mg.className = "n-margin";
    mg.style.cssText = `top:${sceneH}px;height:${h}px`;
    mg.innerHTML = `<svg viewBox="0 0 ${W} ${h}" width="${W}" height="${h}">${s}</svg>`;
    root.insertBefore(mg, root.querySelector(".n-front:not([data-xkoff])").nextSibling);
    bottom(root, ctx, id, false);
  }

  // V4 margins: a connected woodland down each side. A snowy bank runs the length of the page along the outer
  // edge, fading toward the content; clusters of pines stand on it (some cut by the window edge), with a lantern
  // now and then, footprints between them, a reindeer half-hidden in the branches, a present under a tree.
  // Clusters repeat down long pages and thin out further down; short pages get one cluster a side.
  function margins4(root, ctx, id, sceneH) {
    if (ctx.phone) return bottom(root, ctx, id, true);
    const W = Math.round(root.getBoundingClientRect().width), D = Math.ceil(root.scrollHeight);
    const gutter = (W - 1080) / 2, h = D - sceneH;
    const r = rng(177 + id.charCodeAt(0));
    if (h < 160) return bottom(root, ctx, id, false);
    let s = `<defs><linearGradient id="nBankL" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1d2f52" stop-opacity=".55"/><stop offset=".6" stop-color="#16264a" stop-opacity=".22"/><stop offset="1" stop-color="#101c36" stop-opacity="0"/></linearGradient>
      <linearGradient id="nBankR" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#223860" stop-opacity=".55"/><stop offset=".6" stop-color="#1b2c4f" stop-opacity=".22"/><stop offset="1" stop-color="#101c36" stop-opacity="0"/></linearGradient>
      <linearGradient id="nDriftG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7d93ba" stop-opacity=".42"/><stop offset=".5" stop-color="#3d5178" stop-opacity=".35"/><stop offset="1" stop-color="#1a2a4a" stop-opacity="0"/></linearGradient>
      <linearGradient id="nBankTop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>
      <linearGradient id="nMarFade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="${f2(Math.min(0.3, 90 / h))}" stop-color="#fff"/><stop offset=".55" stop-color="#fff" stop-opacity=".8"/><stop offset="1" stop-color="#fff" stop-opacity=".45"/></linearGradient>
      <mask id="nMarMask"><rect width="${W}" height="${h}" fill="url(#nMarFade)"/></mask></defs><g mask="url(#nMarMask)">`;
    if (gutter > 56) {
      const nz = XK.noise(r, 160);
      [0, 1].forEach((side) => {
        // the bank: its inner edge wanders, wider where the trees stand
        const pts = [];
        for (let y = -10; y <= h + 10; y += 24) pts.push([gutter * (0.62 + 0.22 * nz(y + side * 999)), y]);
        const X = (x) => (side ? W - x : x);
        const edge = pts.map(([x, y]) => [X(x), y]);
        s += `<path d="M${X(-4)} -10 L${edge.map(([x, y]) => `${f1(x)} ${f1(y)}`).join(" L")} L${X(-4)} ${h + 10} Z" fill="url(#${side ? "nBankR" : "nBankL"})"/>`;
        s += `<path d="M${f1(edge[0][0])} ${f1(edge[0][1])}${XK.smooth(edge, 0.5)}" stroke="#8ea3c6" stroke-width="1" opacity=".08" fill="none"/>`;
        // clusters
        const gap = gutter > 140 ? 360 : 420;
        let y = 60 + r.range(0, 80) + side * 140, n = 0;
        while (y < h - 40) {
          const far = y / Math.max(h, 1), big = r.range(0.85, 1.2) * Math.min(1.25, gutter / 100);
          const cx = gutter * r.range(0.18, 0.45);
          const grp = [];
          // a tall one partly cut by the window, a middle one, a small one in front
          grp.push([cx - 34 * big, r.range(118, 150) * big, 7]);
          grp.push([cx + 6 * big, r.range(80, 104) * big, 5]);
          if (r() < 0.75) grp.push([cx + 34 * big, r.range(46, 62) * big, 4]);
          const base = y;
          // the drift the cluster stands in: a soft mound, lit along its top
          const dw = 110 * big, dh = 16 * big, mp = [[X(-10), base + dh], [X(cx - dw * 0.5), base + 2], [X(cx), base - dh * 0.25], [X(cx + dw * 0.6), base + 4], [X(cx + dw), base + dh * 1.4]];
          s += `<path d="M${f1(mp[0][0])} ${f1(mp[0][1])}${XK.smooth(mp, 0.6)} L${f1(mp[4][0])} ${f1(base + dh * 3)} L${f1(X(-10))} ${f1(base + dh * 3)} Z" fill="url(#nDriftG)"/>`;
          s += `<path d="M${f1(mp[1][0])} ${f1(mp[1][1])}${XK.smooth(mp.slice(1, 4), 0.6)}" stroke="#a9bcd8" stroke-width="1.2" opacity=".28" fill="none"/>`;
          // a reindeer half hidden in the branches (one per side), drawn before the front tree
          if (n === 1 && !side) s += `<g class="n-peekdeer" transform="translate(${f1(X(cx + 12 * big))} ${f1(base + 2)})"><g class="n-deerpeek">${XK.reindeer(0, 0, 0.62 * big, r, false, "deer2")}</g></g>`;
          grp.forEach(([gx, gh, tiers], i) => {
            const fill = i === 2 ? "#0c1629" : "#0e1a30", lit = i === 2 ? "#152340" : "#16253f";
            s += XK.pine(X(gx), base + (i === 2 ? 6 : 0), gh, { r, fill, lit, snow: "#8ea3c6", snowOp: 0.72, tiers, wide: 0.36 });
          });
          s += `<ellipse cx="${f1(X(cx))}" cy="${f1(base + 5)}" rx="${f1(44 * big)}" ry="${f1(3 * big)}" fill="#030812" opacity=".35"/>`;
          // a lantern on a post every other cluster, its light on the bank
          if ((n + side) % 2 === 0) {
            const lx = X(cx + 58 * big), ly = base + 10;
            s += `<g class="n-lantern">${XK.pool(lx, ly + 2, 30, 6, 0.9)}<circle cx="${f1(lx)}" cy="${f1(ly - 26)}" r="22" fill="url(#nGlow)" class="n-flicker" style="animation-duration:${f2(r.range(4, 8))}s;animation-delay:${f2(-r.range(0, 8))}s"/>` +
              `<rect x="${f1(lx - 1)}" y="${f1(ly - 22)}" width="2" height="22" fill="${N.iron}"/><path d="M${f1(lx)} ${f1(ly - 22)} h${side ? -6 : 6}" stroke="${N.iron}" stroke-width="1.4"/>` +
              `<rect x="${f1(lx + (side ? -9 : 3))}" y="${f1(ly - 22)}" width="6" height="8" rx="1.4" fill="${N.winHot}" stroke="${N.iron}" stroke-width=".8"/><path d="M${f1(lx + (side ? -10 : 2))} ${f1(ly - 23)} q4 -3 8 0 Z" fill="${N.snowHi}"/></g>`;
          }
          // footprints wandering down to the next cluster
          if (r() < 0.6) s += XK.footprints(X(cx + 30 * big), base + 14, X(cx + r.range(-10, 30)), base + r.range(120, 200), 9, 1, r, 0.45);
          if (n === 0 && side) s += XK.hiddenGift(X(cx + 20 * big), base + 6, 1.05, "g4", N.navy, N.gold);
          if (n === 1 && !side) {
            // the elf who leans out from behind a tree now and then
            s += `<g class="n-peekelf" transform="translate(${f1(X(cx - 4 * big))} ${f1(base - 30)})"><g class="n-peekin">${XK.elf("wave", 0.9, PAL[0])}</g></g>` + XK.pine(X(cx - 10 * big), base - 22, 70 * big, { r, fill: "#0e1a30", lit: "#16253f", snow: "#8ea3c6", snowOp: 0.72, tiers: 5 });
          }
          y += gap * r.range(0.85, 1.2) * (1 + far * 0.4);
          n++;
        }
      });
    }
    s += `</g>`;
    const mg = XK.deco(document.createElement("div"));
    mg.className = "n-margin";
    mg.style.cssText = `top:${sceneH}px;height:${h}px`;
    mg.innerHTML = `<svg viewBox="0 0 ${W} ${h}" width="${W}" height="${h}">${s}</svg>`;
    root.insertBefore(mg, root.querySelector(".n-front:not([data-xkoff])").nextSibling);
    bottom(root, ctx, id, false);
  }

  // A snowbank along the bottom of the page: drifts, a buried present or two, a last lamp
  function bottom(root, ctx, id, phone) {
    const W = Math.round(root.getBoundingClientRect().width), D = Math.ceil(root.scrollHeight);
    const r = rng(91 + id.charCodeAt(0)), Hb = phone ? 70 : 110;
    const dr = (y0, amp, n, fill) => { const p = []; for (let i = 0; i <= n; i++) p.push([-20 + (W + 40) * i / n, y0 - r.range(0, amp)]); return `<path d="M-20 ${Hb} L-20 ${f1(p[0][1])}${XK.smooth(p, 0.8)} L${W + 20} ${Hb} Z" fill="${fill}"/>`; };
    let s = `<defs><linearGradient id="nBank" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fb3d3"/><stop offset=".5" stop-color="#5f7499"/><stop offset="1" stop-color="#2d3c5c"/></linearGradient><linearGradient id="nBank2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6a7fa6"/><stop offset=".6" stop-color="#a9bcd8"/><stop offset="1" stop-color="#c9d6ea"/></linearGradient></defs>`;
    s += dr(Hb * 0.5, Hb * 0.18, phone ? 5 : 10, "#3b4c70");
    s += dr(Hb * 0.62, Hb * 0.22, phone ? 4 : 8, "url(#nBank)");
    // half-buried presents and a few footprints
    const g = id === "a" ? [[0.86, "g3"]] : id === "b" ? [[0.82, "g3"]] : [[0.12, "g5"]];
    if (!phone) g.forEach(([fx, key]) => { s += XK.hiddenGift(W * fx, Hb * 0.62, 1.15, key, N.red, N.gold); });
    if (phone && id !== "a") s += XK.hiddenGift(W * 0.84, Hb * 0.66, 0.9, "g2", N.red, N.gold);
    s += dr(Hb * 0.8, Hb * 0.14, phone ? 4 : 9, "url(#nBank2)");
    for (let i = 0; i < (phone ? 6 : 14); i++) { const x = r() * W, y = Hb * r.range(0.82, 0.95); s += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f2(r.range(0.5, 1))}" fill="#fff" class="n-tw" style="animation-duration:${f2(r.range(3, 7))}s;animation-delay:${f2(-r.range(0, 6))}s"/>`; }
    const bk = XK.deco(document.createElement("div"));
    bk.className = "n-bank";
    bk.style.cssText = `top:${D - Hb}px;height:${Hb}px`;
    bk.innerHTML = `<svg viewBox="0 0 ${W} ${Hb}" width="${W}" height="${Hb}" preserveAspectRatio="none">${s}</svg>`;
    root.insertBefore(bk, root.querySelector(".n-front:not([data-xkoff])").nextSibling);
  }

  // ---------- click targets over the art (the same markup works in the canvas) ----------
  function hotspots(root, moon) {
    const rb = root.getBoundingClientRect();
    root.classList.add("n-measure");
    let s = "";
    const box = (x, y, w, h, key, mode, label) => `<span class="xk-hot" data-hot="${key}" data-mode="${mode}" role="button" aria-label="${label}" style="left:${Math.round(x)}px;top:${Math.round(y)}px;width:${Math.round(w)}px;height:${Math.round(h)}px"></span>`;
    const LABEL = { snowman: "Say hello to the snowman", tree: "Change the tree lights", mail: "Check the mailbox", deer: "Startle the reindeer", cab: "Switch on the cabin lights", train: "Blow the train whistle", moon: "Wish on a shooting star" };
    // the train moves (its target goes underneath the others), so its target is the whole line
    const tr = root.querySelector(".n-lanes:not([data-xkoff]) .n-trainlane");
    if (tr) { const b = tr.getBoundingClientRect(); s += box(b.left - rb.left, b.top - rb.top - 46, Math.min(b.width, rb.width - (b.left - rb.left)), 52, "train", "pulse", LABEL.train); }
    if (moon) s += box(moon.x - moon.r - 6, moon.y - moon.r - 6, moon.r * 2 + 12, moon.r * 2 + 12, "moon", "pulse", LABEL.moon);
    root.querySelectorAll(".n-scene [data-xi], .n-front [data-xi], .n-margin [data-xi], .n-bank [data-xi]").forEach((el) => {
      const b = el.getBoundingClientRect(), key = el.getAttribute("data-xi");
      if (!b.width) return;
      s += box(b.left - rb.left - 4, b.top - rb.top - 4, b.width + 8, b.height + 8, key, el.getAttribute("data-xmode"), LABEL[key] || "Open the hidden present");
    });
    root.classList.remove("n-measure");
    const hot = XK.deco(document.createElement("div"));
    hot.className = "xk-hots";
    hot.removeAttribute("aria-hidden");
    hot.innerHTML = s;
    root.appendChild(hot);
  }

  // A short line saying what happened, for when motion is reduced (the change itself is still made)
  const NOTE = { snowman: "The snowman tips his hat", tree: "The tree lights change", mail: "A letter for Santa", deer: "The reindeer shakes off the snow", deer2: "A reindeer in the woods looks up", cab: "The cabin lights switch", train: "The train whistles", moon: "A shooting star", cap0: "Snow slides off the card", cap1: "Snow slides off the card", cap2: "Snow slides off the card", cap3: "Snow slides off the card" };
  XK.note = function (root, text) {
    let n = root.querySelector(".xk-note");
    if (!n) { n = document.createElement("div"); n.className = "xk-note"; n.setAttribute("role", "status"); root.appendChild(n); }
    n.textContent = text; n.classList.add("show"); clearTimeout(n.__t); n.__t = setTimeout(() => n.classList.remove("show"), 2600);
  };
  // Rare events on demand (developer panel): adds ev-<name> to the root for as long as the event lasts
  const EV = { gust: 6200, hat: 7200, sleigh: 18500, star: 1800, santa: 12000, window: 10000, wake: 8000, deer: 1500, peek: 8000, slip: 4200, cocoa: 3400, train: 3200 };
  XK.event = function (root, name) {
    const c = "ev-" + name;
    root.classList.remove(c); void root.offsetWidth; root.classList.add(c);
    clearTimeout(root["__ev" + name]); root["__ev" + name] = setTimeout(() => root.classList.remove(c), EV[name] || 5000);
  };
  XK.events = Object.keys(EV);
  // live wiring: taps change classes on the root, which the CSS animates. The canvas does the same with state.
  XK.fire = function (root, key, mode) {
    const c = root.classList;
    if (NOTE[key] && matchMedia("(prefers-reduced-motion: reduce)").matches) XK.note(root, NOTE[key]);
    if (mode === "pulse") { if (c.contains(`fx-${key}-a`)) { c.remove(`fx-${key}-a`); c.add(`fx-${key}-b`); } else { c.remove(`fx-${key}-b`); c.add(`fx-${key}-a`); } }
    else if (mode === "toggle") c.toggle(`fx-${key}-on`);
    else if (mode === "cycle4") { const i = [1, 2, 3].find((n) => c.contains(`fx-${key}-p${n}`)) || 0; if (i) c.remove(`fx-${key}-p${i}`); const n = (i + 1) % 4; if (n) c.add(`fx-${key}-p${n}`); }
    else if (mode === "once" && !c.contains(`fx-${key}`)) {
      c.add(`fx-${key}`);
      const { found, total } = XK.hubCount(root);
      const t = root.querySelector(".xk-toast");
      if (t) { t.textContent = found === total ? `All ${total} presents found. Merry Christmas!` : `You found a present · ${found} of ${total}`; t.classList.remove("show"); void t.offsetWidth; t.classList.add("show"); }
    }
  };
  // Hidden presents: each one is counted once, whichever views it appears in (a view keeps its scenery once built)
  XK.hubCount = function (root) {
    const total = new Set([...root.querySelectorAll('.xk-hot[data-mode="once"]')].map((e) => e.getAttribute("data-hot"))).size;
    const found = [...root.classList].filter((x) => /^fx-g\d$/.test(x)).length;
    root.querySelectorAll(".xk-hubn").forEach((e) => (e.textContent = found));
    root.querySelectorAll(".xk-hubof").forEach((e) => (e.textContent = "/" + total));
    root.querySelectorAll(".xk-hub").forEach((b) => b.setAttribute("aria-label", `Christmas village. Presents found: ${found} of ${total}`));
    return { found, total };
  };
  XK.wire = function (root) {
    if (root.__xkWired) return;
    root.__xkWired = true;
    root.addEventListener("click", (e) => {
      const h = e.target.closest && e.target.closest("[data-hot]");
      if (!h) return;
      e.stopPropagation(); e.preventDefault();
      XK.fire(root, h.getAttribute("data-hot"), h.getAttribute("data-mode"));
    }, true);
  };

  // ---------- the dashboard ----------
  function nav(root, ctx, id) {
    const bar = root.querySelector(".bar");
    if (!bar) return;
    // a small Santa hat on the logo
    const mark = root.querySelector(".brand-mark");
    if (mark && !mark.querySelector(".n-santahat")) mark.insertAdjacentHTML("beforeend", `<svg class="n-santahat" viewBox="0 0 40 30" aria-hidden="true"><defs><linearGradient id="nHatG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d84a5e"/><stop offset="1" stop-color="#8e1a2e"/></linearGradient></defs><path d="M4 22 C6 12 14 4 24 4 C31 4 35 9 37 17 L33 18 C31 13 28 11 25 12 C21 13 18 18 17 22 Z" fill="url(#nHatG)"/><path d="M24 4 C29 4.5 33 8 35 13" stroke="#f08a98" stroke-width="1" fill="none" opacity=".6"/><rect x="1.5" y="19.5" width="20" height="6.5" rx="3.25" fill="#f1ece2"/><rect x="1.5" y="19.5" width="20" height="2.4" rx="1.2" fill="#fff" opacity=".7"/><circle cx="35.5" cy="18.5" r="3.6" fill="#f1ece2"/><circle cx="34.6" cy="17.4" r="1.3" fill="#fff"/></svg>`);
    // a gift for the Christmas hub that is coming; it counts the presents found in the scene
    const end = root.querySelector(".bar-end");
    if (end && !end.querySelector(".xk-hub")) {
      end.insertAdjacentHTML("afterbegin", `<button type="button" class="xk-hub" aria-label="Christmas village"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><defs><linearGradient id="nHubG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d43d55"/><stop offset="1" stop-color="#97213a"/></linearGradient></defs><rect x="4" y="10" width="16" height="10.5" rx="1.6" fill="url(#nHubG)"/><rect x="3" y="7.2" width="18" height="4" rx="1.2" fill="#c3324a"/><rect x="10.8" y="7.2" width="2.4" height="13.3" fill="#ecd29a"/><path d="M12 7.2 C10 3 6.4 3.6 7 5.8 C7.4 7.2 10 7.4 12 7.2 C14 3 17.6 3.6 17 5.8 C16.6 7.2 14 7.4 12 7.2 Z" fill="none" stroke="#ecd29a" stroke-width="1.5"/></svg><b class="xk-hubn">0</b><i class="xk-hubof"></i><span class="xk-hubtip">Christmas village</span></button><span class="xk-toast" role="status"></span>`);
    }
    lights(root, ctx, id);
  }
  // warm incandescent lights on a thin pine garland under the bar
  function lights(root, ctx, id) {
    const bar = root.querySelector(".bar");
    if (!bar) return;
    const W = Math.round(bar.getBoundingClientRect().width), r = rng(140 + id.charCodeAt(0));
    const span = ctx.phone ? 130 : id === "a" ? 260 : 210, sag = ctx.phone ? 5 : id === "a" ? 6 : 9, Hh = id === "a" ? 22 : 30;
    let g = "", lights = "";
    for (let x = 0, i = 0; x < W; x += span, i++) {
      const mx = x + span / 2, my = sag * 2;
      if (id !== "a") {
        // needles along the swag, darker underneath, a few lit tips
        let nd = "";
        for (let t = 0; t <= 1; t += 1 / (span / 2.6)) {
          const px = (1 - t) ** 2 * x + 2 * (1 - t) * t * mx + t * t * (x + span), py = 2 * (1 - t) * t * my + 1.5;
          for (let q = 0; q < 3; q++) { const a = r.range(0, Math.PI * 2), l = r.range(2.5, 5.2); nd += `M${f1(px)} ${f1(py)} l${f1(Math.cos(a) * l)} ${f1(Math.sin(a) * l * 0.7)} `; }
        }
        g += `<path d="${nd}" stroke="#163428" stroke-width="1.5" stroke-linecap="round"/><path d="${nd}" stroke="#2c5a46" stroke-width=".8" stroke-linecap="round" transform="translate(.4 -.6)" opacity=".8"/>`;
        // a gold bell or a red berry cluster where the swags meet
        g += id === "c" ? `<g transform="translate(${x} 3)"><circle r="3.6" fill="#d8b46a"/><circle cx="-1" cy="-1" r="1.2" fill="#fff3cf" opacity=".8"/><path d="M-2.4 3 h4.8" stroke="#8a6a32" stroke-width="1"/></g>` : `<g transform="translate(${x} 3)"><circle cx="-2" r="2" fill="#a8323f"/><circle cx="1.8" cy=".6" r="2" fill="#c43b4b"/><circle cx="0" cy="-2" r="1.8" fill="#8f2633"/></g>`;
      }
      lights += XK.strand({ x1: x, y1: 0, x2: x + span, y2: 0, sag, gap: ctx.phone ? 24 : 30, seed: 140 + i, colors: WARM, wire: "#1a2236", bulb: 1.5, glow: 9 });
    }
    bar.insertAdjacentHTML("beforeend", `<svg class="n-barlights" aria-hidden="true" viewBox="0 0 ${W} ${Hh}" width="${W}" height="${Hh}" preserveAspectRatio="none">${g}${lights}</svg>`);
  }

  function cards(root, ctx, id) {
    const big = id !== "a";
    // safe to run again: anything already dressed is left alone, so it can follow the app's re-renders
    const sw = [...root.querySelectorAll(".stat")].map((el) => el.getBoundingClientRect().width);
    root.querySelectorAll(".stat").forEach((el, i) => {
      if (el.querySelector(".n-ribbon")) return;
      el.insertAdjacentHTML("beforeend", `<span class="n-ribbon" aria-hidden="true"><i></i></span>`);
      el.insertAdjacentHTML("beforeend", XK.bow2({ w: ctx.phone ? 34 : 44, cls: "n-bow" }));
      // V4: each card has gathered its own amount of snow
      const d4 = [12, 7.5, 10, 6][i % 4], dr4 = [2, 1, 3, 1][i % 4];
      const cap = XK.snowcap(el, ctx.v4 ? { seed: 905 + i * 17, depth: d4 * (ctx.phone ? 0.78 : 1), overhang: [7, 4, 6, 3][i % 4], radius: 18, drips: dr4, tone: "cool", glints: [5, 3, 4, 2][i % 4], width: sw[i] } : { seed: 900 + i * 13, depth: ctx.phone ? 10 : 12, radius: 18, drips: 2, tone: "cool", glints: 5 });
      if (cap) { cap.setAttribute("data-xfx", "cap" + i); cap.classList.add("n-cap"); }
      el.insertAdjacentHTML("beforeend", `<span class="xk-capbtn" data-hot="cap${i}" data-mode="pulse" role="button" aria-label="Knock the snow off"></span>`);
    });
    const stats = root.querySelectorAll(".stat");
    if (big && stats[1] && !stats[1].querySelector(".n-peek")) stats[1].insertAdjacentHTML("beforeend", peekingElf(ctx));
    // read every width first, then write: one layout for the whole list instead of one per card (600 orders: 3.5 s -> 0.3 s on a phone)
    const fresh = (el) => !el.classList.contains("n-frosted");
    const todo = [];
    root.querySelectorAll("#list .group").forEach((el, i) => fresh(el) && todo.push([el, { seed: 20 + i }]));
    root.querySelectorAll("#view-stores .card").forEach((el, i) => fresh(el) && todo.push([el, { seed: 30 + i, radius: 28 }]));
    root.querySelectorAll("#view-next .pl").forEach((el, i) => fresh(el) && todo.push([el, { seed: 40 + i, radius: 22 }, i % 2 === 0]));
    todo.forEach((t) => { t[1].width = t[0].getBoundingClientRect().width; });
    todo.forEach(([el, o, bow]) => {
      XK.frost(el, o);
      if (bow) el.insertAdjacentHTML("beforeend", XK.bow2({ w: ctx.phone ? 30 : 36, cls: "n-bow n-plbow" }));
    });
  }

  function peekingElf(ctx) {
    const s = ctx.phone ? 1.2 : 1.8;
    return `<span class="n-peek" aria-hidden="true"><svg viewBox="-14 -26 28 26" width="${f1(28 * s)}" height="${f1(26 * s)}">
      <path d="M-6 -8 Q-5 -15 -1 -18 Q4 -22 10 -20 Q6 -17 5 -13 Q4.6 -10 6 -8 Z" fill="${N.red}"/><path d="M-6 -8 Q-5 -15 -1 -18 Q-2 -13 -2 -8 Z" fill="#000" opacity=".2"/><circle cx="10.4" cy="-19.8" r="1.8" fill="${N.gold}"/>
      <circle cx="0" cy="-3" r="6.4" fill="${N.skin}"/><path d="M-6.4 -3 A6.4 6.4 0 0 0 -2 3 Q-5.6 0 -6.4 -3 Z" fill="${N.skinS}" opacity=".6"/><path d="M5.4 -3.4 L10.4 -6.6 L6 -1 Z" fill="${N.skin}"/><path d="M-5.4 -3.4 L-10.4 -6.6 L-6 -1 Z" fill="${N.skinS}"/>
      <rect x="-6.8" y="-9.6" width="13.6" height="3.2" rx="1.6" fill="${N.cream}"/>
      <g class="n-blink"><circle cx="-2.2" cy="-3" r=".9" fill="${N.ink}"/><circle cx="2.2" cy="-3" r=".9" fill="${N.ink}"/></g>
      <circle cx="-3.6" cy="-.6" r="1.2" fill="${N.cheek}" opacity=".7"/><circle cx="3.6" cy="-.6" r="1.2" fill="${N.cheek}" opacity=".7"/>
    </svg></span><span class="n-hands" aria-hidden="true"><i></i><i></i></span>`;
  }

  // the clock shows the real time
  function clock(root) {
    const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60, h = (d.getHours() % 12) + m / 60;
    root.querySelectorAll('[data-clock="m"]').forEach((e) => { e.style.transform = `rotate(${f1(m * 6)}deg)`; });
    root.querySelectorAll('[data-clock="h"]').forEach((e) => { e.style.transform = `rotate(${f1(h * 30)}deg)`; });
  }

  function snow(root, ctx, id) {
    const p = ctx.phone, d = id === "a" ? 1 : id === "b" ? 0.9 : 1.1;
    XK.snow(root, {
      seed: 11 + id.charCodeAt(0), layers: [
        { n: Math.round((p ? 46 : 110) * d), size: [1.4, 2.4], speed: [20, 34], opacity: [0.3, 0.6], sway: [4, 12] },
        { n: Math.round((p ? 24 : 55) * d), size: [2.6, 4.2], speed: [38, 60], opacity: [0.55, 0.85], sway: [10, 24] },
        { n: Math.round((p ? 4 : 9) * d), size: [9, 15], speed: [80, 120], blur: 3.2, opacity: [0.2, 0.4], sway: [18, 34], kind: "bokeh" },
      ],
    });
  }

  // One view's scenery: the header scene, its moving lanes, the margins and snowbank, and the tap targets over them.
  // Each view (Orders, Stores, Up Next) has its own composition; its layers are tagged data-xkv="<view>" so the
  // page can keep them while another view is showing and swap them back without building them again.
  const VIEW_LAYER = /\b(n-scene|n-flight|n-lanes|n-front|n-margin|n-bank|xk-hots)\b/;
  function buildView(root, ctx, id) {
    const before = new Set(root.children);
    const { H, moon } = scene(root, ctx, id);
    (ctx.v4 ? margins4 : margins)(root, ctx, id, H);
    hotspots(root, moon);
    [...root.children].forEach((e) => { if (!before.has(e) && VIEW_LAYER.test(e.className)) e.dataset.xkv = ctx.view; });
    return { H, moon };
  }
  // The margins, the snowbank and the tap targets depend on how long the page is: redrawn when it changes a lot.
  function lower(root, ctx, id, H, moon) {
    root.querySelectorAll(`[data-xkv="${ctx.view}"]`).forEach((e) => { if (/\b(n-margin|n-bank|xk-hots)\b/.test(e.className)) e.remove(); });
    const before = new Set(root.children);
    (ctx.v4 ? margins4 : margins)(root, ctx, id, H);
    hotspots(root, moon);
    [...root.children].forEach((e) => { if (!before.has(e) && VIEW_LAYER.test(e.className)) e.dataset.xkv = ctx.view; });
  }

  function apply(id, v4) {
    const fn = function (root, ctx) {
      root.classList.add("xk-npad");
      if (v4) { ctx.v4 = true; root.classList.add("xk-npad-" + id, "xk-v4"); }
      nav(root, ctx, id);
      cards(root, ctx, id);
      // the app redraws its lists when data refreshes (every 20 seconds, and after any change): dress the new ones
      if (root.__xkObs) root.__xkObs.disconnect();
      // Runs as a microtask, before the browser paints, so the redrawn rows never show undressed (no flicker).
      // cards() is idempotent and only writes inside the observed children, so it cannot retrigger itself.
      root.__xkObs = new MutationObserver(() => { cards(root, ctx, id); root.__xkObs.takeRecords(); });
      ["#stats", "#list", "#cards", "#plans"].forEach((q) => { const t = root.querySelector(q); if (t) root.__xkObs.observe(t, { childList: true, subtree: false }); });
      const eb = root.querySelector(".stores-hero .eyebrow");
      if (eb && !eb.dataset.xkText) { eb.dataset.xkText = eb.textContent; eb.textContent = "The Nice List"; }
      const v = buildView(root, ctx, id);
      clock(root);
      clearInterval(root.__xkClock); root.__xkClock = setInterval(() => { if (!document.hidden) clock(root); }, 20000);
      snow(root, ctx, id);
      XK.wire(root);
      if (ctx.v4 && XK.villageEntry) XK.villageEntry(root);
      XK.hubCount && XK.hubCount(root);
      return v;
    };
    fn.view = (root, ctx) => { const v = buildView(root, ctx, id); clock(root); return v; };
    fn.lower = (root, ctx, H, moon) => lower(root, ctx, id, H, moon);
    // the bar's lights are as wide as the window
    fn.lights = (root, ctx) => { root.querySelectorAll(".n-barlights").forEach((e) => e.remove()); lights(root, ctx, id); };
    return fn;
  }
  // shared with the village explorer (village.js), which builds its world from the same pieces
  XK._npad = { land, track, trainLane, walker, item, pond, sled, PAL, STOP };
  XK.themes["npad4"] = { apply: apply("b", true) };
})();

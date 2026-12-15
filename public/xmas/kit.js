/* Store Lists · Christmas kit
   Shared pieces every concept draws with: seeded randomness, depth-layered snow, snow that settles on
   cards, light strings, chimney smoke. Everything it adds is decoration: aria-hidden, never takes a tap.
   XK.apply(root, themeId, { view: "orders" | "stores" | "next", phone: bool }) */
(function () {
  const XK = (window.XK = window.XK || { themes: {} });

  // ---------- randomness that repeats (same seed, same picture) ----------
  XK.rng = function (seed) {
    let a = seed >>> 0 || 1;
    const r = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    r.range = (lo, hi) => lo + r() * (hi - lo);
    r.int = (lo, hi) => Math.floor(lo + r() * (hi - lo + 1));
    r.pick = (arr) => arr[Math.floor(r() * arr.length)];
    return r;
  };
  const f1 = (n) => +n.toFixed(1), f2 = (n) => +n.toFixed(2);
  XK.f1 = f1; XK.f2 = f2;
  let uid = 0; XK.id = (p) => `${p}${++uid}`;

  // Smooth curve through points (Catmull-Rom as cubic Béziers). pts: [[x,y],…]; returns path data after the first point.
  XK.smooth = function (pts, tension = 0.5) {
    let d = "";
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) * tension / 3, p1[1] + (p2[1] - p0[1]) * tension / 3];
      const c2 = [p2[0] - (p3[0] - p1[0]) * tension / 3, p2[1] - (p3[1] - p1[1]) * tension / 3];
      d += ` C${f1(c1[0])} ${f1(c1[1])} ${f1(c2[0])} ${f1(c2[1])} ${f1(p2[0])} ${f1(p2[1])}`;
    }
    return d;
  };

  // Closed smooth outline through points
  XK.smoothClosed = function (pts, tension = 0.5) {
    const n = pts.length, P = (i) => pts[(i + n) % n];
    let d = `M${f1(pts[0][0])} ${f1(pts[0][1])}`;
    for (let i = 0; i < n; i++) {
      const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
      d += ` C${f1(p1[0] + (p2[0] - p0[0]) * tension / 3)} ${f1(p1[1] + (p2[1] - p0[1]) * tension / 3)} ${f1(p2[0] - (p3[0] - p1[0]) * tension / 3)} ${f1(p2[1] - (p3[1] - p1[1]) * tension / 3)} ${f1(p2[0])} ${f1(p2[1])}`;
    }
    return d + " Z";
  };

  XK.html = (s) => { const t = document.createElement("template"); t.innerHTML = s.trim(); return t.content.firstElementChild; };
  XK.deco = (el) => { el.setAttribute("aria-hidden", "true"); return el; };

  // ---------- Snow ----------
  // layers: [{ n, size:[min,max], speed:[px/s min,max], blur, opacity:[min,max], sway:[px min,max], kind }]
  // Each flake falls on its own wrapper and sways on its own inner element, every duration different,
  // so nothing lines up. Speeds are in px/s so a tall page and a phone fall alike.
  XK.snow = function (host, { seed = 1, layers, height, cls = "" }) {
    const r = XK.rng(seed);
    const h = height || host.getBoundingClientRect().height || 900;
    const wrap = XK.deco(document.createElement("div"));
    wrap.className = "xk-snow " + cls;
    let out = "";
    layers.forEach((L, li) => {
      for (let i = 0; i < L.n; i++) {
        const size = r.range(L.size[0], L.size[1]);
        const speed = r.range(L.speed[0], L.speed[1]);
        const fall = (h + 40) / speed;
        // sway amplitude and direction come from a class (no inline custom properties)
        const sx = Math.min(6, 1 + Math.floor(r() * (L.sway[1] > 20 ? 6 : 4))) * (r() < 0.5 ? -1 : 1);
        const swayDur = r.range(2.6, 6.4);
        const op = r.range(L.opacity[0], L.opacity[1]);
        const kind = L.kind || "dot";
        const spin = kind === "crystal" ? ` xk-spin` : "";
        out += `<i class="xk-fall xk-l${li}" style="left:${f2(r() * 100)}%;animation-duration:${f2(fall)}s;animation-delay:${f2(-r() * fall)}s">` +
          `<b class="xk-sway xk-${kind}${spin}" style="width:${f1(size)}px;height:${f1(size)}px;opacity:${f2(op)};${L.blur ? `filter:blur(${f1(L.blur * (0.7 + r() * 0.6))}px);` : ""}` +
          `animation-duration:${f2(swayDur)}s;animation-delay:${f2(-r() * swayDur)}s"></b></i>`.replace('xk-sway ', `xk-sway xk-sx${sx < 0 ? 'n' : 'p'}${Math.abs(sx)} `);
      }
    });
    wrap.innerHTML = out;
    host.appendChild(wrap);
    return wrap;
  };

  // ---------- Snow that has settled on top of something ----------
  // Irregular drift with rounded lumps, ends that droop over the edges, small drips on the face,
  // a shaded underside and a few icy glints.
  XK.snowcap = function (el, { seed = 1, depth = 14, overhang = 7, drips = 3, radius = 18, glints = 6, tone = "cool", cls = "", width } = {}) {
    const r = XK.rng(seed);
    const w = Math.round(width ?? el.getBoundingClientRect().width);
    if (w < 40) return null;
    const W = w + overhang * 2, base = Math.round(depth * 1.25 + 6), H = Math.round(base + 22);
    const id = XK.id("cap");
    // drift height along the card: a few wind-shaped mounds over a thin even layer, small lumps on top
    const nm = Math.max(2, Math.min(6, Math.round(W / 190) + r.int(0, 1)));
    const mounds = Array.from({ length: nm }, () => ({ c: r.range(0.06, 0.94), w: r.range(0.06, 0.2), h: r.range(0.45, 1) }));
    const ph = r() * 6.28, ph2 = r() * 6.28;
    const heightAt = (x) => {
      const t = x / W; let m = 0.26;
      mounds.forEach((k) => { m += k.h * 0.75 * Math.exp(-(((t - k.c) / k.w) ** 2)); });
      return Math.min(1.1, m) + 0.06 * Math.sin(x * 0.11 + ph) + 0.04 * Math.sin(x * 0.27 + ph2);
    };
    const edgeIn = overhang + radius * 0.55;               // where the card's rounded corner starts
    const pts = [];
    // left end: rounded lump that hangs over the corner
    pts.push([overhang * 0.15, base + 6], [overhang * 0.1, base + 1.5]);
    const steps = Math.max(10, Math.round(W / r.range(8, 11)));
    for (let i = 1; i < steps; i++) {
      const x = (W * i) / steps + r.range(-0.6, 0.6);
      const edge = Math.min(x, W - x), t = Math.min(1, edge / (edgeIn + 10));
      const ease = Math.sin(t * Math.PI / 2);
      pts.push([x, base - 2 - depth * heightAt(x) * ease - r.range(0, 0.35)]);
    }
    // right end
    pts.push([W - overhang * 0.1, base + 1.5], [W - overhang * 0.15, base + 6], [W - overhang * 0.6, base + 8.5]);
    // underside, right to left: along the card's top edge with a few soft drips
    const dx = Array.from({ length: drips }, () => r.range(edgeIn + 28, W - edgeIn - 28)).sort((a, b) => b - a);
    pts.push([W - edgeIn, base + 3.2]);
    let last = W - edgeIn;
    // keep underside points close together so the curve never overshoots on a long straight run
    const fill = (to) => { for (let x = last - 30; x > to + 15; x -= 30) pts.push([x, base + 3.2]); };
    dx.forEach((x) => {
      const dw = r.range(4, 8), dl = r.range(4, 8);
      if (last - (x + dw * 1.8) < 8 || x - dw * 1.8 < edgeIn + 8) return;
      fill(x + dw * 1.8);
      pts.push([x + dw * 1.8, base + 2.6], [x + dw * 0.5, base + dl * 0.75], [x, base + dl], [x - dw * 0.5, base + dl * 0.75], [x - dw * 1.8, base + 2.6]);
      last = x - dw * 1.8;
    });
    fill(edgeIn);
    pts.push([edgeIn, base + 3.2], [overhang * 0.6, base + 8.5]);
    const outline = XK.smoothClosed(pts, 0.85);
    // lit top surface: the top line and a line 35–50% of the way down
    const topPts = pts.slice(1, steps + 2);
    const low = topPts.map(([x, y]) => [x, y + Math.max(2.2, (base - y) * 0.48)]);
    const surface = `M${f1(topPts[0][0])} ${f1(topPts[0][1])}` + XK.smooth(topPts, 0.85) + ` L${f1(low[low.length - 1][0])} ${f1(low[low.length - 1][1])}` + XK.smooth(low.slice().reverse(), 0.85) + " Z";
    const rim = `M${f1(topPts[1][0])} ${f1(topPts[1][1] + 0.6)}` + XK.smooth(topPts.slice(1, -1).map(([x, y]) => [x, y + 0.6]), 0.85);
    let g = "";
    for (let i = 0; i < glints; i++) {
      const p = topPts[r.int(2, topPts.length - 3)];
      g += `<circle class="xk-glint" cx="${f1(p[0] + r.range(-3, 3))}" cy="${f1(p[1] + r.range(1.2, 3))}" r="${f2(r.range(0.6, 1.25))}" style="animation-duration:${f2(r.range(2.6, 7.4))}s;animation-delay:${f2(-r.range(0, 7))}s"/>`;
    }
    const c = tone === "warm" ? ["#fffaf2", "#efe6d8", "#cdbda5", "#a8957b"] : tone === "lav" ? ["#ffffff", "#f1f2ff", "#cfd0f3", "#9c9edb"] : ["#ffffff", "#e9f0f9", "#b8c9e0", "#8197ba"];
    const svg = XK.deco(XK.html(`<svg class="xk-cap ${cls}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="left:${-overhang}px;top:${-base}px">
      <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c[1]}"/><stop offset=".7" stop-color="${c[2]}"/><stop offset="1" stop-color="${c[3]}"/></linearGradient>
      <linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></linearGradient>
      <linearGradient id="${id}h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".42"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient></defs>
      <rect x="${overhang + 6}" y="${base + 2}" width="${W - overhang * 2 - 12}" height="12" fill="url(#${id}h)"/>
      <path d="${outline}" fill="url(#${id})"/>
      <path d="${surface}" fill="url(#${id}s)"/>
      <path d="${rim}" fill="none" stroke="rgba(255,255,255,.95)" stroke-width="1" stroke-linecap="round"/>
      ${g}</svg>`));
    el.classList.add("xk-capped");
    el.appendChild(svg);
    return svg;
  };

  // ---------- A string of lights hanging between two points ----------
  // Every bulb twinkles on its own clock. warm: incandescent whites; or pass colors.
  XK.strand = function ({ x1, y1, x2, y2, sag = 18, gap = 26, seed = 1, colors = ["#ffe7b0"], wire = "#1b2330", bulb = 2.6, glow = 9 }) {
    const r = XK.rng(seed);
    const len = Math.hypot(x2 - x1, y2 - y1), n = Math.max(2, Math.round(len / gap));
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + sag * 2;
    const at = (t) => [(1 - t) ** 2 * x1 + 2 * (1 - t) * t * mx + t * t * x2, (1 - t) ** 2 * y1 + 2 * (1 - t) * t * my + t * t * y2];
    const gid = XK.id("glow");
    let s = `<defs>${colors.map((c, k) => `<radialGradient id="${gid}${k}"><stop offset="0" stop-color="${c}" stop-opacity=".85"/><stop offset=".35" stop-color="${c}" stop-opacity=".28"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join("")}</defs>`;
    s += `<path d="M${f1(x1)} ${f1(y1)} Q${f1(mx)} ${f1(my)} ${f1(x2)} ${f1(y2)}" fill="none" stroke="${wire}" stroke-width="1.2"/>`;
    for (let i = 1; i < n; i++) {
      const [x, y] = at(i / n);
      const ci = i % colors.length, col = colors[ci];
      const dur = r.range(2.2, 6.5), del = -r.range(0, 6);
      s += `<g class="xk-bulb" style="animation-duration:${f2(dur)}s;animation-delay:${f2(del)}s"><circle cx="${f1(x)}" cy="${f1(y + bulb + 1.5)}" r="${glow}" fill="url(#${gid}${ci})" class="xk-halo"/><rect x="${f1(x - 1)}" y="${f1(y - 0.5)}" width="2" height="2.4" rx=".5" fill="${wire}"/><ellipse cx="${f1(x)}" cy="${f1(y + bulb + 1.6)}" rx="${f1(bulb * 0.75)}" ry="${f1(bulb)}" fill="${col}"/></g>`;
    }
    return s;
  };

  // ---------- Chimney smoke: puffs that rise, widen, drift with the wind and fade, each on its own clock ----------
  XK.smoke = function (x, y, { seed = 1, puffs = 5, color = "#8a97ad", wind = 1, scale = 1 } = {}) {
    const r = XK.rng(seed);
    let s = `<g class="xk-smoke" transform="translate(${f1(x)} ${f1(y)})">`;
    for (let i = 0; i < puffs; i++) {
      const dur = r.range(6.5, 11), del = -(dur * i) / puffs - r.range(0, 1.2);
      s += `<circle class="xk-puff xk-pf${r.int(1, 4)}" r="${f1(r.range(3.2, 4.8) * scale)}" fill="${color}" style="animation-duration:${f2(dur)}s;animation-delay:${f2(del)}s"/>`;
    }
    return s + "</g>";
  };

  // ---------- A bow, shaded like satin or velvet ----------
  // c: [highlight, base, shadow]; size in px (width). Loops, inner folds, knot, tails.
  XK.bow = function ({ c = ["#f6e7c1", "#d9bd7f", "#9c7a3e"], w = 46, cls = "xk-bow", style = "" } = {}) {
    const id = XK.id("bow");
    return `<svg class="${cls}" viewBox="0 0 60 38" width="${w}" height="${f1(w * 38 / 60)}" style="${style}" aria-hidden="true">
      <defs><linearGradient id="${id}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset=".55" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient>
      <linearGradient id="${id}b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient></defs>
      <path d="M27 21 L18 36 L22.5 34.6 L25 37.5 L31 22 Z" fill="url(#${id}b)"/>
      <path d="M33 21 L42 36 L37.5 34.6 L35 37.5 L29 22 Z" fill="url(#${id}b)"/>
      <path d="M30 18 C24 6 9 0 4.5 8.5 C1.5 15 9 22.5 30 19.5 Z" fill="url(#${id}a)"/>
      <path d="M30 18 C22 11 12 8 9.5 12.5 C13 15.5 21 18 30 19 Z" fill="${c[2]}" opacity=".55"/>
      <path d="M30 18 C36 6 51 0 55.5 8.5 C58.5 15 51 22.5 30 19.5 Z" fill="url(#${id}a)"/>
      <path d="M30 18 C38 11 48 8 50.5 12.5 C47 15.5 39 18 30 19 Z" fill="${c[2]}" opacity=".55"/>
      <path d="M7 7 C12 2.5 20 5 25 10" fill="none" stroke="${c[0]}" stroke-width="1" opacity=".8" stroke-linecap="round"/>
      <path d="M53 7 C48 2.5 40 5 35 10" fill="none" stroke="${c[0]}" stroke-width="1" opacity=".55" stroke-linecap="round"/>
      <rect x="25.5" y="14" width="9" height="9.5" rx="3.6" fill="url(#${id}a)"/>
      <path d="M27 16 C29 15.2 31 15.2 33 16" fill="none" stroke="${c[0]}" stroke-width=".9" opacity=".9" stroke-linecap="round"/>
    </svg>`;
  };

  // ---------- Apply a theme ----------
  // ---------- Christmas countdown ----------
  // Today (season.js can set a test date), the nights until the next Christmas Day, and the line for the date bar:
  // "10 nights till Christmas", "1 night till Christmas" on Christmas Eve, "Merry Christmas" on the 25th and 26th,
  // and from the 27th the count to next year's.
  XK.today = () => { const t = window.SEASON && window.SEASON.today; const d = t ? new Date(t + "T12:00:00") : new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
  XK.nights = (d = XK.today()) => {
    let x = new Date(d.getFullYear(), 11, 25);
    if (d > x) x = new Date(d.getFullYear() + 1, 11, 25);
    return Math.round((x - d) / 864e5);
  };
  XK.nightsText = (d = XK.today()) => {
    if (d.getMonth() === 11 && (d.getDate() === 25 || d.getDate() === 26)) return "Merry Christmas";
    const n = XK.nights(d);
    return n === 1 ? "1 night till Christmas" : `${n} nights till Christmas`;
  };

  XK.apply = function (root, themeId, ctx = {}) {
    const theme = XK.themes[themeId];
    if (!theme) throw new Error("no theme " + themeId);
    root.classList.add("xk", "xk-" + themeId);
    if (ctx.phone) root.classList.add("xk-phone");
    ctx.root = root;
    ctx.view = ctx.view || (root.querySelector("#view-stores:not([hidden])") ? "stores" : root.querySelector("#view-next:not([hidden])") ? "next" : "orders");
    root.classList.add("xk-view-" + ctx.view);
    // Countdown in the date line
    const today = root.querySelector("#today");
    if (today && !today.querySelector(".xk-count") && theme.countdown !== false) {
      today.insertAdjacentHTML("beforeend", `<span class="xk-sep"> · </span><span class="xk-count">${XK.nightsText()}</span>`);
    }
    root.__xkView = theme.apply(root, ctx) || null; // the first view's numbers ({ H, moon }), for main.js
    return root;
  };

  // Top of the first content block below a view's title: where scenes end and the calm part begins
  XK.contentTop = function (root, view) {
    const sel = { orders: "#stats", stores: "#view-stores .cats", next: "#plans" }[view];
    const el = root.querySelector(sel);
    const rt = root.getBoundingClientRect().top;
    return el ? Math.round(el.getBoundingClientRect().top - rt) : 300;
  };
})();

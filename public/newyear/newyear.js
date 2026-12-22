/* Store Lists · New Year's: Grand Midnight. Loaded by season.js only while the theme is on (its dates are in
   server/season-config.js; see SEASONS.md), and taken out again in place when it ends (NewYear.stop()).

   The scenery is drawn once as a still picture and only redrawn when the width or the page changes: a gold city,
   a large 2027 (computers), still fireworks, a constellation, sparse confetti and two ribbons. The only motion while
   idle is a few CSS twinkles and a light across the heading every 14 seconds. The last ten seconds count down over
   the page, and midnight plays a 7-second celebration on one canvas that is removed afterwards.
   - Every time comes from season.js (the server's clock, in Indianapolis), so it can't drift or follow a wrong phone.
   - Nothing runs in a hidden tab; the countdown catches up as soon as the page is seen again.
   - Never over a form: while someone is in a sheet, menu, panel or field, the last ten seconds show as a small pill
     and the celebration waits until they've finished.
   - The celebration plays once on each device (saved here, for this edition): at midnight if the page is open, or the
     first time the site is opened on January 1. Replay is on the January 1 card and in the logo's settings.
   - Reduce Motion: no fireworks, confetti or big numbers; the words fade in and out. Never any sound. */
(() => {
  const S = window.SEASON, C = S && S.config && S.config.newyear;
  if (!C || window.NewYear) return;
  const YEAR = C.year, TZ = S.config.tz || "America/Indiana/Indianapolis";
  const START = C.from, EVE = C.eve, MID = C.midnight, JAN2 = C.welcome, END = C.until;
  const now = S.now;
  const root = document.documentElement, body = document.body;
  const store = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} } };
  const SEEN = `ny-${YEAR}-celebrated`, HIDE = `ny-${YEAR}-card-hidden`;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const phoneQ = matchMedia("(max-width: 640px)");
  const off = new AbortController(), on = (t, ev, fn, o = {}) => t.addEventListener(ev, fn, { ...o, signal: off.signal });
  const busy = () => S.busy();
  let ph; // "count" before midnight, "new" after; undefined until the first tick, null once stopped
  let skipped = false; // the last ten seconds were skipped on this page: no big numbers, no celebration

  const f1 = (n) => Math.round(n * 10) / 10;
  const rnd = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const STAR = (x, y, s, fill, cls = "") => `<path${cls ? ` class="${cls}"` : ""} d="M${f1(x)} ${f1(y - s)}C${f1(x + s * .08)} ${f1(y - s * .33)} ${f1(x + s * .33)} ${f1(y - s * .08)} ${f1(x + s)} ${f1(y)} ${f1(x + s * .33)} ${f1(y + s * .08)} ${f1(x + s * .08)} ${f1(y + s * .33)} ${f1(x)} ${f1(y + s)} ${f1(x - s * .08)} ${f1(y + s * .33)} ${f1(x - s * .33)} ${f1(y + s * .08)} ${f1(x - s)} ${f1(y)} ${f1(x - s * .33)} ${f1(y - s * .08)} ${f1(x - s * .08)} ${f1(y - s * .33)} ${f1(x)} ${f1(y - s)}Z" fill="${fill}"/>`;
  const view = () => document.querySelector("main > section:not([hidden])");
  const SERIF = `Didot, "Bodoni 72", "Bodoni MT", "Playfair Display", Georgia, serif`;

  function textRect(el) {
    const rg = document.createRange(); rg.selectNodeContents(el);
    const rs = [...rg.getClientRects()].filter((r) => r.width > 0);
    if (!rs.length) return null;
    const L = Math.min(...rs.map((r) => r.left)), Tp = Math.min(...rs.map((r) => r.top)), Rr = Math.max(...rs.map((r) => r.right)), B = Math.max(...rs.map((r) => r.bottom));
    return { left: L, top: Tp, right: Rr, bottom: B, width: Rr - L, height: B - Tp };
  }

  // ---------------- the sky behind the hero: one still SVG, rebuilt only when the width or the view changes ----------------
  function sky() {
    document.querySelector(".ny-sky")?.remove();
    const v = view(); if (!v) return;
    const vid = v.id.replace("view-", "");
    const anchor = vid === "orders" ? v.querySelector(".ny-card") || v.querySelector("#stats") : vid === "stores" ? v.querySelector(".cats") : v.querySelector(".pls-grid");
    if (!anchor) return;
    const W = root.clientWidth, phone = phoneQ.matches, desk = W >= 900;
    const Hh = Math.round(anchor.getBoundingClientRect().top + scrollY + (phone ? 10 : 30));
    const h1el = v.querySelector("h1"), h1 = h1el ? textRect(h1el) : null;
    const headSvg = h1el?.querySelector(".ny-head")?.getBoundingClientRect();
    const pillsEl = v.querySelector(".hero-pills"), pills = pillsEl && [...pillsEl.children].some((c) => !c.hidden) ? pillsEl.getBoundingClientRect() : null;
    const boxes = [v.querySelector(".eyebrow"), h1el].filter((e) => e && e.offsetParent).map((e) => {
      const b = textRect(e) || e.getBoundingClientRect(); return { l: b.left - 18, r: b.right + 26, t: b.top + scrollY - 14, b: b.top + scrollY + b.height + 10 };
    });
    if (pills) boxes.push({ l: pills.left - 12, r: pills.right + 12, t: pills.top + scrollY - 10, b: pills.bottom + scrollY + 10 });
    const free = (x, y, m = 0) => boxes.every((q) => x < q.l - m || x > q.r + m || y < q.t - m || y > q.b + m);
    const R = rnd(291 + (phone ? 1 : 2) + vid.length * 13); // the approved placement
    const kept = []; // points to keep confetti off the constellation
    let defs = "", art = "", front = "";

    // warm light, a richer second glow, and a fan of faint art deco rays from above
    defs += `<radialGradient id="ga" cx="${W * .8}" cy="70" r="${Math.max(W * .55, 320)}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#d9a957" stop-opacity=".28"/><stop offset=".55" stop-color="#d9a957" stop-opacity=".08"/><stop offset="1" stop-color="#d9a957" stop-opacity="0"/></radialGradient>
      <linearGradient id="gl" x1="0" x2="1"><stop offset="0" stop-color="#e7c57f" stop-opacity="0"/><stop offset=".5" stop-color="#e7c57f" stop-opacity=".55"/><stop offset="1" stop-color="#e7c57f" stop-opacity="0"/></linearGradient>
      <radialGradient id="g3" cx="${W * .42}" cy="${Hh}" r="${Math.max(W * .45, 260)}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#c9913f" stop-opacity=".16"/><stop offset="1" stop-color="#c9913f" stop-opacity="0"/></radialGradient>
      <linearGradient id="gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0cf8a" stop-opacity=".09"/><stop offset="1" stop-color="#f0cf8a" stop-opacity="0"/></linearGradient>`;
    art += `<rect width="${W}" height="${Hh}" fill="url(#g3)"/>`;
    {
      const ox = W * .5, oy = -80;
      let rays = "";
      for (let i = 0; i <= 18; i++) { const a = Math.PI * (.12 + .76 * i / 18); rays += `<path d="M${f1(ox)} ${oy}L${f1(ox + Math.cos(a) * (Hh + 200) * 2.2)} ${f1(oy + Math.sin(a) * (Hh + 200))}"/>`; }
      art += `<g stroke="url(#gr)" stroke-width="${desk ? 1.2 : .8}" fill="none">${rays}</g>`;
    }
    art += `<rect width="${W}" height="${Hh}" fill="url(#ga)"/>`;
    // the constellation: on a computer top right; on a phone beside the heading, or along the top elsewhere
    {
      const hr = h1 || { top: 120, bottom: 160, right: 200 };
      let ox, ow, oy, oh;
      if (!phone) { ox = W * .6; ow = Math.min(W * .34, 460); oy = 78; oh = 70; }
      else if (vid !== "stores" && W - 18 - Math.max(W * .6, (headSvg ? headSvg.right : hr.right) + 26) > 60) { ox = Math.max(W * .6, (headSvg ? headSvg.right : hr.right) + 26); ow = W - 18 - ox; oy = hr.top + scrollY + 6; oh = hr.bottom - hr.top - 14; }
      else { ox = W * .58; ow = W * .36; oy = 64; oh = 16; }
      const pts = [[0, .55], [.2, .1], [.42, .45], [.63, .05], [.82, .6], [1, .25]].map(([x, y]) => [ox + x * ow, oy + y * oh]);
      if (pts.every(([x, y]) => free(x, y, -14))) {
        art += `<polyline points="${pts.map((p) => p.map(f1).join(",")).join(" ")}" fill="none" stroke="#e2c07a" stroke-opacity=".35" stroke-width=".8"/>`;
        pts.forEach(([x, y], i) => { art += STAR(x, y, [5, 8, 4.5, 10, 6, 5][i], "#f0d38e", i === 1 || i === 3 ? "ny-tw" : ""); kept.push([x, y]); });
      }
    }
    for (let i = 0; i < (phone ? 22 : 40); i++) { const x = R() * W, y = 62 + R() * (Hh - 80); if (free(x, y)) art += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(.5 + R() * .8)}" fill="#f1dba6" opacity="${f1(.18 + R() * .45)}"/>`; }
    art += `<rect x="0" y="${phone ? 58 : 62}" width="${W}" height=".8" fill="url(#gl)"/>`;

    // a big year, a gold city in front of it, and a few still fireworks
    defs += `<linearGradient id="gy" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7e2a8" stop-opacity=".5"/><stop offset=".6" stop-color="#c79a4c" stop-opacity=".2"/><stop offset="1" stop-color="#c79a4c" stop-opacity=".14"/></linearGradient>
      <linearGradient id="gs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2c14"/><stop offset="1" stop-color="#120d06"/></linearGradient>`;
    const base = Hh - (phone ? 6 : 26);
    // the city: between the heading and the pills on a computer, on the right of a phone; never behind Stores' chips
    let x0, x1, mh;
    if (vid === "stores") { x0 = x1 = 0; }
    else if (desk) { x0 = Math.max(W * .3, (headSvg ? headSvg.right : h1 ? h1.right : W * .3) + 30); x1 = pills ? pills.left - 26 : W * .86; mh = 44; }
    else { x0 = Math.max(W * .42, (headSvg ? headSvg.right : h1 ? h1.right : W * .42) - 10); x1 = W + 4; mh = phone ? 34 : 48; }
    if (desk && vid !== "stores" && x1 - x0 > 260) {
      // the year stands just above the rooftops, so only the tallest towers cross its foot (computers only)
      const yb = base - mh * .42, top = (h1 ? h1.top + scrollY : 120) - 4;
      const fs = Math.min(96, (x1 - x0) / 2.9, (yb - top) / .72), cx = Math.min((x0 + x1) / 2, W * .6 - fs * 1.25);
      if (fs > 50) {
        art += `<text x="${f1(cx)}" y="${f1(yb)}" text-anchor="middle" font-family='${SERIF}' font-size="${f1(fs)}" font-weight="600" letter-spacing="${f1(fs * .02)}" fill="url(#gy)" stroke="#e8c47d" stroke-opacity=".5" stroke-width=".8">${YEAR}</text>`;
        [[cx - fs * 1.5, yb - fs * .95, fs * .22, "#ecc97f"], [cx + fs * 1.5, yb - fs * 1.05, fs * .18, "#f3e3c0"], [cx + fs * .15, yb - fs * 1.15, fs * .11, "#e8c47d"]].forEach(([x, y, r, col], i) => {
          if (free(x, y, r) && y - r > 66 && kept.every(([kx, ky]) => Math.hypot(kx - x, ky - y) > r + 14)) art += burst(x, y, r, col, i);
        });
      }
    } else if (vid !== "stores") {
      // a phone, or no room: two small fireworks along the top
      [[W * (phone ? .62 : .7), phone ? 74 : 86, phone ? 9 : 14, "#ecc97f"], [W * (phone ? .86 : .82), phone ? 72 : 80, phone ? 11 : 12, "#f3e3c0"]].forEach(([x, y, r, col], i) => {
        if (free(x, y, r) && kept.every(([kx, ky]) => Math.hypot(kx - x, ky - y) > r + 10)) art += burst(x, y, r, col, i);
      });
    } else {
      [[W * .18, 104, 16, "#ecc97f"], [W * .84, 118, 13, "#f3e3c0"]].forEach(([x, y, r, col], i) => { if (free(x, y, r)) art += burst(x, y, r, col, i); });
    }
    if (x1 - x0 > 80) {
      let x = x0, sk = "", edge = "", win = "";
      const RR = rnd(42 + (phone ? 1 : 0));
      while (x < x1) {
        const w = (phone ? 10 : 16) + RR() * (phone ? 14 : 26), mid = 1 - Math.abs((x - (x0 + x1) / 2) / ((x1 - x0) / 2));
        const h = mh * (.3 + .7 * Math.pow(RR(), .8)) * (.55 + .45 * mid), top = base - h, kind = RR();
        if (kind < .22) { // a stepped deco tower
          const s = w * .22;
          sk += `<path d="M${f1(x)} ${base}V${f1(top + 10)}H${f1(x + s)}V${f1(top + 4)}H${f1(x + w - s)}V${f1(top + 10)}H${f1(x + w)}V${base}Z"/><path d="M${f1(x + w / 2)} ${f1(top + 4)}V${f1(top - 10)}" stroke="#d9b469" stroke-width=".8"/>`;
          edge += `M${f1(x)} ${f1(top + 10)}H${f1(x + s)}V${f1(top + 4)}H${f1(x + w - s)}V${f1(top + 10)}H${f1(x + w)}`;
        } else if (kind < .36) { // a spire
          sk += `<path d="M${f1(x)} ${base}V${f1(top + 8)}L${f1(x + w / 2)} ${f1(top - 8)}L${f1(x + w)} ${f1(top + 8)}V${base}Z"/>`;
          edge += `M${f1(x)} ${f1(top + 8)}L${f1(x + w / 2)} ${f1(top - 8)}L${f1(x + w)} ${f1(top + 8)}`;
        } else {
          sk += `<rect x="${f1(x)}" y="${f1(top)}" width="${f1(w + .5)}" height="${f1(h)}"/>`;
          edge += `M${f1(x)} ${f1(top)}H${f1(x + w)}`;
        }
        for (let k = 0; k < 3; k++) if (RR() < .55) win += `<rect x="${f1(x + 3 + RR() * (w - 6))}" y="${f1(top + 10 + RR() * Math.max(2, h - 16))}" width="1.4" height="2" fill="#f3d28c" opacity="${f1(.35 + RR() * .45)}"/>`;
        x += w + RR() * 2;
      }
      front += `<g fill="url(#gs)">${sk}</g><path d="${edge}" fill="none" stroke="#e2bd72" stroke-opacity=".55" stroke-width=".8"/>${win}`;
    }

    // sparse gold and silver confetti in the upper sky, and two curled ribbons at the outer edges
    {
      const cols = ["#ecd29b", "#f6e6bd", "#c99a4a", "#dfe3e8", "#b9bfc8", "#f3dca6"];
      const n = phone ? 16 : 34, top = 66, depth = Math.min((Hh - top) * (phone ? .55 : .5), phone ? 110 : 150);
      for (let i = 0; i < n; i++) {
        const x = 8 + R() * (W - 16), y = top + Math.pow(R(), 1.5) * depth, c = cols[Math.floor(R() * cols.length)], rot = Math.round(R() * 180), o = f1(.92 - (y - top) / depth * .4), k = R();
        if (!free(x, y, 4) || kept.some(([kx, ky]) => Math.hypot(kx - x, ky - y) < 16)) continue;
        if (k < .55) art += `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(2.4 + R() * 1.2)}" height="${f1(5 + R() * 2.4)}" rx=".6" fill="${c}" opacity="${o}" transform="rotate(${rot} ${f1(x)} ${f1(y)})"/>`;
        else if (k < .85) art += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(1 + R())}" fill="${c}" opacity="${o}"/>`;
        else art += `<path d="M${f1(x)} ${f1(y)}c2.5 -1.8 3.5 1.8 6 0s3.5 1.8 6 0" fill="none" stroke="${c}" stroke-width="1.3" stroke-linecap="round" opacity="${o}" transform="rotate(${rot} ${f1(x)} ${f1(y)})"/>`;
      }
      defs += `<linearGradient id="r1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbefd1"/><stop offset=".5" stop-color="#cfa95f"/><stop offset="1" stop-color="#f3e2b8"/></linearGradient>
        <linearGradient id="r2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f6f9"/><stop offset=".5" stop-color="#a9b1bd"/><stop offset="1" stop-color="#e3e7ec"/></linearGradient>`;
      const amp = phone ? 5 : 11, y0 = phone ? 58 : 62;
      [[phone ? 7 : 26, "r1", phone ? 40 : 76], [W - (phone ? 7 : 26), "r2", phone ? 32 : 62]].forEach(([x, g, L], i) => {
        const turns = phone ? 3 : 4, step = L / turns; let d = `M${f1(x)} ${y0}`;
        for (let k = 0; k < turns; k++) { const dir = (k + i) % 2 ? -1 : 1, yy = y0 + step * (k + 1); d += ` C${f1(x + dir * amp)} ${f1(yy - step * .9)} ${f1(x + dir * amp)} ${f1(yy - step * .1)} ${f1(x)} ${f1(yy)}`; }
        if ([0, .5, 1].every((q) => free(x, y0 + L * q, amp))) art += `<path d="${d}" fill="none" stroke="url(#${g})" stroke-width="${phone ? 1.6 : 2.2}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width=".6" transform="translate(-.5 0)"/>`;
      });
    }

    const el = document.createElement("div");
    el.className = "ny-sky"; el.style.height = Hh + "px"; el.setAttribute("aria-hidden", "true");
    el.innerHTML = `<svg viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none"><defs>${defs}</defs>${art}${front}</svg>`;
    body.prepend(el);
  }
  // a still, distant firework: thin rays and a twinkling heart
  function burst(cx, cy, r, col, i) {
    let rays = "";
    const n = 14 + (i % 2) * 4;
    for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + i; rays += `<line x1="${f1(cx + Math.cos(a) * r * .35)}" y1="${f1(cy + Math.sin(a) * r * .35)}" x2="${f1(cx + Math.cos(a) * r)}" y2="${f1(cy + Math.sin(a) * r)}"/><circle cx="${f1(cx + Math.cos(a) * r * 1.13)}" cy="${f1(cy + Math.sin(a) * r * 1.13)}" r=".9" fill="${col}" stroke="none"/>`; }
    return `<g stroke="${col}" stroke-width=".8" stroke-linecap="round" opacity=".7">${rays}</g>${STAR(cx, cy, Math.max(2.5, r * .16), "#fff3d6", i === 0 ? "ny-tw" : "")}`;
  }

  // ---------------- headings: the real text stays (transparent); a metallic copy is drawn over it ----------------
  const GRAD = [[0, "#fff4d2"], [.26, "#eccd85"], [.48, "#be8f40"], [.54, "#8e6426"], [.7, "#d8b064"], [1, "#f7e4a9"]];
  function heading(el, n) {
    el.querySelector(".ny-head")?.remove();
    if (!el.offsetParent) return;
    const cs = getComputedStyle(el), fs = parseFloat(cs.fontSize), text = el.firstChild?.textContent.trim() || el.textContent.trim();
    const r = textRect(el); if (!r) return;
    const er = el.getBoundingClientRect();
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const asc = ctx.measureText(text).fontBoundingBoxAscent || fs * .93;
    const pills = el.closest(".hero")?.querySelector(".hero-pills");
    const pr = pills && [...pills.children].some((c) => !c.hidden) ? pills.getBoundingClientRect() : null;
    const room = Math.max(0, Math.min(fs * 2.4, (pr && pr.top < r.top + r.height && pr.bottom > r.top ? pr.left : innerWidth - 16) - r.right - 12));
    const pad = Math.round(fs * .35), W = Math.ceil(r.width + pad * 2 + room), Hh = Math.ceil(r.height + pad * 2), base = pad + asc;
    const id = "nyh" + n;
    const font = `font-family:${cs.fontFamily.replace(/"/g, "'")};font-size:${cs.fontSize};font-weight:${cs.fontWeight};letter-spacing:${cs.letterSpacing}`;
    const Tx = (a) => `<text x="${pad}" y="${f1(base)}" style="${font}" ${a}>${text.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</text>`;
    const stops = GRAD.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("");
    const s = fs * .04;
    const defs = `<linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="0" y1="${f1(base - asc * .78)}" x2="0" y2="${f1(base + fs * .04)}">${stops}</linearGradient>
      <filter id="${id}f" x="-5%" y="-12%" width="110%" height="124%" color-interpolation-filters="sRGB">
      <feGaussianBlur in="SourceAlpha" stdDeviation="${f1(fs * .03)}" result="b"/>
      <feDiffuseLighting in="b" surfaceScale="${f1(s)}" diffuseConstant="1" lighting-color="#fff" result="dl"><feDistantLight azimuth="235" elevation="62"/></feDiffuseLighting>
      <feComponentTransfer in="dl" result="dl2"><feFuncR type="linear" slope="1.2"/><feFuncG type="linear" slope="1.2"/><feFuncB type="linear" slope="1.2"/></feComponentTransfer>
      <feBlend in="SourceGraphic" in2="dl2" mode="multiply" result="sh"/>
      <feSpecularLighting in="b" surfaceScale="${f1(s)}" specularConstant=".85" specularExponent="26" lighting-color="#fff6de" result="sp"><feDistantLight azimuth="225" elevation="44"/></feSpecularLighting>
      <feComposite in="sp" in2="SourceAlpha" operator="in" result="spc"/>
      <feComposite in="sh" in2="spc" operator="arithmetic" k2="1" k3=".55" result="m"/><feComposite in="m" in2="SourceAlpha" operator="in"/></filter>
      <filter id="${id}s" x="-10%" y="-25%" width="120%" height="150%"><feGaussianBlur stdDeviation="${f1(fs * .05)}"/></filter>
      <mask id="${id}m"><rect width="${W}" height="${Hh}" fill="#000"/>${Tx('fill="#fff"')}</mask>
      <linearGradient id="${id}l" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`;
    const under = Tx(`fill="#000" opacity=".6" filter="url(#${id}s)" transform="translate(0 ${f1(fs * .05)})"`);
    const ex = pad + r.width, top = base - asc * .74, mid = base - asc * .36;
    let extra = STAR(ex - fs * .02, top - fs * .02, fs * .1, "#fbe7b2", "ny-tw");
    // the rule ends in a small engraved year (or, without room for it, a star)
    const bf = Math.max(10, fs * .27), bw = bf * 3.3, bh = bf * 1.55, gap = fs * .18;
    if (room > bw + fs * .7) {
      const bx = ex + room - bw - 4, by = mid - bh / 2;
      extra += `<line x1="${f1(ex + fs * .22)}" y1="${f1(mid)}" x2="${f1(bx - gap)}" y2="${f1(mid)}" stroke="#ddb96f" stroke-width="1" opacity=".8"/>`
        + `<rect x="${f1(bx)}" y="${f1(by)}" width="${f1(bw)}" height="${f1(bh)}" rx="${f1(bh / 2)}" fill="rgba(30,24,12,.75)" stroke="#e0bd74" stroke-width="1" stroke-opacity=".75"/>`
        + `<text x="${f1(bx + bw / 2)}" y="${f1(mid + bf * .36)}" text-anchor="middle" font-size="${f1(bf)}" font-weight="600" letter-spacing="${f1(bf * .12)}" fill="#f1d390" style="font-family:Didot,'Bodoni 72','Playfair Display',Georgia,serif;font-style:italic">${YEAR}</text>`
        + STAR(bx + bw + 1, by + 1, fs * .07, "#f6e6bd");
    } else if (room > fs * .9) { const L = room - fs * .3; extra += `<line x1="${f1(ex + fs * .22)}" y1="${f1(mid)}" x2="${f1(ex + fs * .1 + L - fs * .2)}" y2="${f1(mid)}" stroke="#ddb96f" stroke-width="1" opacity=".8"/>${STAR(ex + fs * .1 + L, mid, fs * .12, "#f0d38e")}`; }
    const glintEl = `<g mask="url(#${id}m)"><g class="ny-glint"><rect x="${f1(-fs * .8)}" y="0" width="${f1(fs * .6)}" height="${Hh}" fill="url(#${id}l)" transform="skewX(-20)"/></g></g>`;
    const svg = `<svg class="ny-head" aria-hidden="true" width="${W}" height="${Hh}" viewBox="0 0 ${W} ${Hh}" style="left:${f1(r.left - er.left - pad)}px;top:${f1(r.top - er.top - pad)}px"><defs>${defs}</defs>${under}${Tx(`fill="url(#${id}g)" filter="url(#${id}f)"`)}${glintEl}${extra}</svg>`;
    el.setAttribute("data-ny", "");
    el.insertAdjacentHTML("beforeend", svg);
  }
  function headings() { ["#view-orders .hero h1", "#view-next .hero h1", "#sqHome .hero h1"].forEach((sel, n) => { const el = document.querySelector(sel); if (el) heading(el, n); }); }
  // a light passing across the heading's gold: on load, after the celebration, and every 14 seconds while in view
  function glint() {
    if (reduce.matches || !ph) return;
    document.querySelectorAll(".ny-head").forEach((s) => { if (!s.closest("[hidden]")) s.querySelector(".ny-glint")?.animate([{ transform: "translateX(0)" }, { transform: `translateX(${+s.getAttribute("width") * 1.35}px)` }], { duration: 1500, easing: "cubic-bezier(.4,0,.2,1)" }); });
  }
  let shimmerT;
  function shimmer() { clearTimeout(shimmerT); if (!ph) return; shimmerT = setTimeout(() => { if (document.visibilityState === "visible" && !playing) glint(); shimmer(); }, 14000); }

  // ---------------- the countdown in the date line (Indianapolis days) ----------------
  const pad2 = (n) => String(n).padStart(2, "0");
  const ymd = (t) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(t);
  const dayNo = (t) => { const [y, m, d] = ymd(t).split("-").map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
  const isEve = (t) => t >= EVE && t < MID;
  function countText(t) {
    if (t >= JAN2) return `Welcome to ${YEAR}`;
    if (t >= MID) return "Happy New Year!";
    if (isEve(t)) { const s = Math.ceil((MID - t) / 1e3); return `${Math.floor(s / 3600)}:${pad2(Math.floor(s / 60) % 60)}:${pad2(s % 60)} till ${YEAR}`; }
    const days = Math.round(dayNo(MID) - dayNo(t)); // calendar days, so it changes at midnight
    return days === 1 ? `1 day till ${YEAR}` : `${days} days till ${YEAR}`;
  }
  let todayText = null; // the date line as the app wrote it (set once the theme has changed it; the app's date goes back when it ends)
  function chip(t) {
    const el = document.getElementById("today"); if (!el) return;
    if (todayText === null && el.firstChild?.nodeType === 3) todayText = el.firstChild.textContent;
    const date = isEve(t) ? "New Year's Eve" : new Date(t).toLocaleDateString("en-US", { timeZone: TZ, weekday: "long", month: "long", day: "numeric" });
    if (el.firstChild?.nodeType === 3 && el.firstChild.textContent !== date) el.firstChild.textContent = date;
    let c = el.querySelector(".ny-count");
    if (!c) { el.insertAdjacentHTML("beforeend", `<span class="ny-sep">·</span><span class="ny-count"></span>`); c = el.querySelector(".ny-count"); }
    const txt = countText(t); if (c.textContent !== txt) c.textContent = txt;
  }
  // the last minute: a small pill while the date line is out of sight (and in the last ten seconds while someone is busy,
  // with Reduce Motion, or once the big countdown was skipped)
  function finalPill(t) {
    const left = MID - t; let el = document.querySelector(".ny-final");
    if (!el && !(left > 0 && left <= 60e3)) return;
    const eye = document.getElementById("today")?.getBoundingClientRect();
    const seen = eye && eye.bottom > 60 && eye.top < innerHeight && !document.getElementById("view-orders").hidden;
    const want = left > 0 && left <= 60e3 && (left <= 10e3 ? busy() || reduce.matches || skipped : !seen);
    if (!want || playing) { el?.remove(); return; }
    if (!el) { el = document.createElement("div"); el.className = "ny-final"; el.setAttribute("role", "timer"); el.setAttribute("aria-live", "off"); body.appendChild(el); }
    const txt = `<b>0:${pad2(Math.ceil(left / 1e3))}</b> till ${YEAR}`;
    if (el.innerHTML !== txt) el.innerHTML = txt;
  }
  // the last ten seconds: one big gold number a second over a page that dims as midnight comes; Skip ends it
  function bigCount(t) {
    const left = MID - t, s = Math.ceil(left / 1e3);
    let el = document.querySelector(".ny-big");
    if (!el && !(left > 0 && s <= 10)) return;
    if (!(left > 0 && s <= 10) || skipped || busy() || reduce.matches || playing) { el?.remove(); return; }
    if (!el) {
      el = document.createElement("div"); el.className = "ny-big";
      el.innerHTML = `<i class="ny-big-dim" aria-hidden="true"></i><div class="ny-big-in" aria-hidden="true"><span class="n"></span><span class="ny-big-cap">till ${YEAR}</span></div><button type="button" class="ny-big-skip">Skip</button>`;
      el.querySelector(".ny-big-skip").onclick = skip;
      body.appendChild(el);
    }
    const n = el.querySelector(".n");
    if (n.textContent !== String(s)) {
      const m = n.cloneNode(); m.textContent = s; n.replaceWith(m); // a new node restarts its animation
      el.querySelector(".r")?.remove(); el.querySelector(".ny-big-in").insertAdjacentHTML("afterbegin", `<i class="r"></i>`);
      el.querySelector(".ny-big-dim").style.opacity = String(Math.min(.82, (11 - s) / 12)); // darker every second
    }
  }
  // skipping the last ten seconds skips the celebration too (Replay brings it back)
  function skip() {
    skipped = true; store.set(SEEN, "1");
    const el = document.querySelector(".ny-big");
    if (el) { el.classList.add("going"); setTimeout(() => el.remove(), 360); }
    finalPill(now());
  }

  // ---------------- January 1: the greeting card ----------------
  const ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3h4l-.4 5.2a1.6 1.6 0 0 1-3.2 0Z"/><path d="M9 9.8V17M7 17h4M13 3h4l-.4 5.2a1.6 1.6 0 0 1-3.2 0Z"/><path d="M15 9.8V17M13 17h4"/><path d="M12 1v1.2M19.5 4.5l-.9.6M4.5 4.5l.9.6"/></svg>`;
  const REPLAY = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>`;
  function card(inBuild) {
    const has = document.querySelector(".ny-card");
    if (ph !== "new" || now() >= JAN2 || store.get(HIDE)) { if (has) { has.remove(); if (!inBuild) sky(); } return; }
    if (has) return;
    const stats = document.getElementById("stats"); if (!stats) return;
    stats.insertAdjacentHTML("beforebegin", `<section class="ny-card${playing || pending ? " pre" : ""}" aria-label="Happy New Year">
      <div class="ny-mark">${ICON}</div>
      <div><h2 class="ny-card-t">Happy New Year!</h2><p class="ny-card-s">Welcome to ${YEAR}. Every order is right where you left it.</p></div>
      <div class="ny-card-x"><button type="button" class="ny-replay">${REPLAY}<span>Replay</span></button>
      <button type="button" class="ny-close" aria-label="Hide the New Year greeting"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div></section>`);
    const el = document.querySelector(".ny-card");
    el.querySelector(".ny-replay").onclick = () => play();
    el.querySelector(".ny-close").onclick = () => { store.set(HIDE, "1"); el.remove(); sky(); };
    if (!inBuild) sky(); // the sky ends at the first block below the heading
  }

  // ---------------- midnight: once on each device, never over a form ----------------
  let playing = false, pending = false, idleT, celStop = null;
  function wantCelebrate() {
    if (skipped) return;
    if (busy() || document.visibilityState !== "visible") { pending = true; waitIdle(); return; }
    play();
  }
  function waitIdle() {
    clearTimeout(idleT);
    idleT = setTimeout(() => {
      if (!pending || !ph) return;
      if (now() >= JAN2) { pending = false; return; } // still busy when January 1 ended: it's no longer the moment
      if (document.visibilityState !== "visible" || busy()) return waitIdle();
      pending = false; idleT = setTimeout(play, 600);
    }, 1200);
  }
  function play() {
    if (playing || !ph) return;
    store.set(SEEN, "1");
    playing = true;
    document.querySelectorAll(".ny-big, .ny-final").forEach((e) => e.remove());
    document.querySelector(".ny-card")?.classList.add("pre");
    const rm = reduce.matches, dur = rm ? 4000 : 7000;
    const el = document.createElement("div");
    el.className = "ny-cel" + (rm ? " rm" : "");
    el.innerHTML = `<div class="ny-cel-veil"></div>${rm ? "" : "<canvas></canvas>"}
      <div class="ny-cel-txt" role="status"><div class="ny-cel-year" aria-label="${YEAR}">${[...String(YEAR)].map((d) => `<span>${d}</span>`).join("")}</div><div><span class="ny-cel-msg">Happy New Year!</span></div></div>
      <button type="button" class="ny-cel-skip">Skip</button>`;
    body.appendChild(el);
    let stopFx = () => {}, endT;
    const finish = (fast) => {
      if (!el.isConnected) return;
      stopFx(); clearTimeout(endT); el.classList.add("end"); celStop = null;
      removeEventListener("keydown", onKey);
      setTimeout(() => { el.remove(); playing = false; document.querySelector(".ny-card")?.classList.remove("pre"); glint(); }, fast ? 360 : 10);
    };
    const onKey = (e) => { if (e.key === "Escape") finish(true); };
    addEventListener("keydown", onKey);
    el.querySelector(".ny-cel-skip").onclick = () => finish(true);
    if (!rm) stopFx = fireworks(el.querySelector("canvas"), dur);
    endT = setTimeout(() => finish(false), dur);
    celStop = () => { stopFx(); clearTimeout(endT); removeEventListener("keydown", onKey); el.remove(); playing = false; };
  }

  // gold and champagne fireworks, then metallic confetti: one canvas, about 7 seconds, then released
  function fireworks(cv, dur) {
    const dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, Hh = innerHeight, phone = W < 641;
    cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr);
    const x = cv.getContext("2d"); x.scale(dpr, dpr);
    const R = rnd((Date.now() & 0xffff) + 3), k = Math.min(1.2, Math.max(.75, Math.min(W, Hh * 1.2) / 820));
    const GOLD = ["#ffe6a8", "#f3c96f", "#fff3d6", "#e2b25c", "#f6e1b5"], CHAMP = ["#f7ead0", "#efd9a8", "#fffaf0"], METAL = ["#f0d38e", "#d9ad5b", "#f7e9c6", "#dfe3e8", "#b9bfc8", "#c99a4a"];
    const rockets = [], sparks = [], confetti = [];
    // where and when each rocket goes up; the words sit around 41% of the height, so the bursts frame them
    const plan = phone
      ? [[0, .22, .2], [380, .78, .17], [900, .5, .12], [1500, .3, .3], [2100, .72, .32], [2800, .5, .16], [3500, .2, .24]]
      : [[0, .2, .2], [300, .8, .18], [750, .38, .12], [1100, .64, .14], [1600, .12, .34], [2000, .88, .32], [2600, .5, .14], [3200, .28, .26], [3700, .74, .24]];
    plan.push([1300, .5, .62], [4200, .52, .2]);
    const launches = plan.map(([at, fx, fy], i) => ({ at, fx, fy, i })).sort((a, b) => a.at - b.at);
    const pal = (i) => (i % 3 === 2 ? CHAMP : GOLD);
    function boom(cx, cy, i) {
      const n = Math.round((phone ? 46 : 70) * 1.1), kind = i % 3, cols = pal(i);
      for (let j = 0; j < n; j++) {
        const a = (j / n) * Math.PI * 2 + R() * .15, v = (kind === 1 ? 2.2 : 3.1) * (.7 + R() * .45) * k;
        sparks.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: (kind === 1 ? 95 : 70) + R() * 30, c: cols[j % cols.length], w: kind === 1, tw: R() < .35 });
      }
      for (let j = 0; j < 10; j++) sparks.push({ x: cx, y: cy, vx: (R() - .5) * 1.2 * k, vy: (R() - .5) * 1.2 * k, life: 0, max: 30, c: "#fffaf0", w: false, tw: false });
    }
    // confetti from above, from 0.9 s
    const nC = phone ? 90 : 150;
    for (let j = 0; j < nC; j++) confetti.push({ x: R() * W, y: -20 - R() * Hh * .9, vx: (R() - .5) * .6, vy: (1.6 + R() * 1.6) * k, r: R() * 6, vr: (R() - .5) * .16, f: R() * 6, vf: .08 + R() * .12, w: (4 + R() * 3) * k, h: (8 + R() * 5) * k, c: METAL[j % METAL.length], at: 900 + R() * 900 });
    let raf, t0 = performance.now(), last = t0, alive = true;
    const frame = (tn) => {
      if (!alive) return;
      const el = tn - t0, dt = Math.min(3, (tn - last) / 16.67); last = tn;
      while (launches.length && launches[0].at <= el) { const l = launches.shift(); rockets.push({ x: l.fx * W, y: Hh + 10, tx: l.fx * W + (R() - .5) * 30, ty: l.fy * Hh, i: l.i, t: 0, d: 620 + R() * 200 }); }
      const fade = el > dur - 1400 ? Math.max(0, (dur - el) / 1400) : 1;
      x.clearRect(0, 0, W, Hh);
      x.globalCompositeOperation = "lighter";
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i]; r.t += dt * 16.67;
        const p = Math.min(1, r.t / r.d), e = 1 - Math.pow(1 - p, 3), px = r.x + (r.tx - r.x) * e, py = r.y + (r.ty - r.y) * e, qy = r.y + (r.ty - r.y) * Math.max(0, e - .08);
        const g = x.createLinearGradient(px, qy, px, py); g.addColorStop(0, "rgba(255,226,160,0)"); g.addColorStop(1, `rgba(255,236,190,${.9 * fade})`);
        x.strokeStyle = g; x.lineWidth = 2; x.beginPath(); x.moveTo(px, qy + 26); x.lineTo(px, py); x.stroke();
        if (p >= 1) { boom(px, py, r.i); rockets.splice(i, 1); }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i]; s.life += dt;
        const drag = Math.pow(s.w ? .965 : .955, dt); s.vx *= drag; s.vy = s.vy * drag + (s.w ? .05 : .035) * k * dt;
        const ox = s.x, oy = s.y; s.x += s.vx * dt; s.y += s.vy * dt;
        let a = Math.max(0, 1 - s.life / s.max); if (a <= 0) { sparks.splice(i, 1); continue; }
        if (s.tw && s.life > s.max * .45) a *= R() < .5 ? .25 : 1;
        x.globalAlpha = a * fade; x.strokeStyle = s.c; x.lineWidth = s.w ? 1.4 : 1.8;
        x.beginPath(); x.moveTo(ox - s.vx * 2.2, oy - s.vy * 2.2); x.lineTo(s.x, s.y); x.stroke();
      }
      x.globalCompositeOperation = "source-over";
      for (const c of confetti) {
        if (el < c.at) continue;
        c.vy += .012 * dt; c.x += (c.vx + Math.sin(c.f) * .6) * dt; c.y += c.vy * dt; c.r += c.vr * dt; c.f += c.vf * dt;
        if (c.y > Hh + 20) continue;
        const flip = Math.cos(c.f * 1.6);
        x.globalAlpha = .95 * fade; x.save(); x.translate(c.x, c.y); x.rotate(c.r); x.scale(flip, 1);
        x.fillStyle = c.c; x.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
        if (flip > .55) { x.fillStyle = "rgba(255,255,255,.55)"; x.fillRect(-c.w / 2, -c.h / 2, c.w, c.h * .3); } // the metal catching the light
        x.restore();
      }
      x.globalAlpha = 1;
      if (el < dur) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    // release the canvas's memory straight away
    return () => { alive = false; cancelAnimationFrame(raf); sparks.length = confetti.length = rockets.length = 0; cv.width = cv.height = 0; };
  }

  // ---------------- the clock ----------------
  let lastW = 0;
  function build() { lastW = root.clientWidth; chip(now()); card(true); headings(); sky(); }
  let timer;
  function tick() {
    clearTimeout(timer);
    if (ph === null) return;
    const t = now(), p = t < MID ? "count" : "new";
    if (p !== ph) {
      const was = ph; ph = p;
      if (was === undefined) { root.classList.add("ny"); root.dataset.ny = "grand"; build(); shimmer(); }
      // the moment of midnight on an open page (whatever it was doing: the celebration waits for a form)
      // (a page asleep since before midnight and woken after January 1 just moves on: the day has passed)
      if (was === "count" && t < JAN2) wantCelebrate();
    }
    chip(t); card(); finalPill(t); bigCount(t);
    if (document.visibilityState !== "visible") return; // a hidden tab does nothing; coming back runs tick() again
    // every second on New Year's Eve, every minute otherwise, never past the next change
    const next = isEve(t) ? 1000 - (t % 1000) + 4 : 60000 - (t % 60000) + 4;
    const edge = [EVE, MID, JAN2].find((e) => e > t);
    timer = setTimeout(tick, Math.max(20, Math.min(next, edge ? edge - t + 4 : next)));
  }
  on(document, "visibilitychange", () => { root.classList.toggle("ny-paused", document.visibilityState !== "visible"); tick(); });
  on(window, "pageshow", () => tick());
  on(window, "scroll", () => { if (ph === "count" && MID - now() <= 60e3) finalPill(now()); }, { passive: true });
  on(window, "keydown", (e) => { if (e.key === "Escape" && document.querySelector(".ny-big")) skip(); });
  // the server's clock was corrected (every /api/state): re-time the countdown
  on(document, "serverclock", () => setTimeout(tick, 0));
  let rz;
  const ro = new ResizeObserver(() => { if (!ph || root.clientWidth === lastW) return; clearTimeout(rz); rz = setTimeout(build, 120); });
  // the app shows another view: dress it
  on(document, "appview", () => setTimeout(() => { if (ph) { headings(); sky(); } }, 40));
  on(document, "squadhome", () => setTimeout(() => { if (ph) headings(); }, 40)); // back to Squad from a profile
  // the January 1 notification was opened: the celebration, if this device hasn't seen it
  on(document, "newyearlink", () => { if (ph === "new" && !store.get(SEEN) && now() < JAN2 && !playing) wantCelebrate(); });

  // ---------------- start and stop ----------------
  let startT;
  function start() {
    const go = () => {
      if (ph === null) return;
      ro.observe(root);
      tick();
      glint();
      // the first time the site is opened on January 1, if this device hasn't seen it
      if (ph === "new" && !store.get(SEEN) && now() < JAN2) setTimeout(wantCelebrate, 500);
    };
    // wait for the app's first render (its stats), then for the fonts so the heading is measured right
    const wait = (n = 0) => (document.querySelector("#stats .stat") ? (document.fonts ? document.fonts.ready.then(go) : go()) : (startT = setTimeout(() => wait(n + 1), n < 50 ? 60 : 500)));
    wait();
  }
  // Everything goes, in place: called by season.js when the theme ends (January 5) or is turned off on this device.
  function stop() {
    ph = null;
    off.abort(); ro.disconnect();
    [timer, shimmerT, idleT, rz, startT].forEach(clearTimeout);
    if (celStop) celStop();
    document.querySelectorAll(".ny-sky, .ny-head, .ny-card, .ny-final, .ny-big, .ny-cel, .ny-sep, .ny-count").forEach((e) => e.remove());
    document.querySelectorAll("[data-ny]").forEach((e) => e.removeAttribute("data-ny"));
    root.classList.remove("ny", "ny-paused");
    const el = document.getElementById("today");
    // the app's own date line, as it would write it now (it may have been loaded the day before)
    if (todayText !== null && el?.firstChild?.nodeType === 3) el.firstChild.textContent = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  }
  window.NewYear = { stop, replay: () => { if (ph === "new") play(); }, get phase() { return ph; }, year: YEAR };
  start();
})();

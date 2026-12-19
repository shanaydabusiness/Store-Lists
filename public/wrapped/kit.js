/* Store Wrapped drawing kit: everything a slide is made of, as SVG strings in a 1080×1920 frame.
   Positioning lives on an outer <g transform>, animation on an inner <g class="a …"> (CSS transforms on SVG
   replace the transform attribute, so the two never share an element). */
(function () {
  const W = 1080, H = 1920;
  const C = { cobalt: "#123ffe", red: "#f73929", violet: "#740aec", pink: "#ff639b", forest: "#004936", orange: "#fa5020",
    indigo: "#33169d", blue: "#0b32ee", cream: "#fff6e2", lime: "#e3ff17", ink: "#121212", plum: "#241335", gold: "#f4c542" };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const r1 = (v) => Math.round(v * 10) / 10;

  // deterministic randomness, so a slide looks the same every time it's drawn (and in its export)
  const rng = (seed) => { let s = typeof seed === "string" ? [...seed].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) : seed; s = s % 2147483646 + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

  /* ---------- text ---------- */
  // one static font file per look (wrapped.css), so measuring and exporting never depend on variable-font support
  const FONTS = { fx: "font-family:'WR Fx'", fxw: "font-family:'WR Fxw'", cn: "font-family:'WR Cn'", an: "font-family:'WR Anton'",
    mk: "font-family:'WR Marker'", mo: "font-family:'WR Mono Bold'", mr: "font-family:'WR Mono'" };
  // set by the player: hide amounts, the year, people's marks, loaded logos
  const st = { hide: false, year: 0, art: "", mark: (n) => n[0].toUpperCase(), logos: {}, wanted: new Set() };
  const scrub = (s) => (st.hide ? String(s).replace(/\$[\d,]+(\.\d\d)?(k)?/g, "$•••") : String(s));
  let meter, cache = new Map();
  function width(str, cls, size) {
    const k = cls + "|" + size + "|" + str;
    if (cache.has(k)) return cache.get(k);
    if (!meter || !meter.isConnected) { meter = document.createElementNS("http://www.w3.org/2000/svg", "svg"); meter.setAttribute("aria-hidden", "true"); meter.setAttribute("style", "position:fixed;left:-9999px;top:0;width:10px;height:10px;visibility:hidden"); document.body.append(meter); }
    const t = document.createElementNS("http://www.w3.org/2000/svg", "text");
    t.setAttribute("style", FONTS[cls]); t.setAttribute("font-size", size); t.textContent = str; meter.append(t);
    const w = t.getComputedTextLength(); t.remove(); cache.set(k, w); return w;
  }
  // Text, shrunk to fit maxW if needed. o: x, y, size, cls, fill, anchor, ls, ws, stroke, sw, max, op, count, fmt
  function T(str, o = {}) {
    str = scrub(str);
    const cls = o.cls || "fx";
    let size = o.size || 100;
    if (o.max) { const w = width(str, cls, size) + (o.ls || 0) * str.length; if (w > o.max) size = Math.floor(size * o.max / w); }
    const a = [`x="${r1(o.x ?? W / 2)}"`, `y="${r1(o.y ?? 0)}"`, `font-size="${size}"`, `style="${FONTS[cls]}"`, `fill="${o.fill || C.cream}"`, `text-anchor="${o.anchor || "middle"}"`];
    if (o.ls) a.push(`letter-spacing="${o.ls}"`);
    if (o.ws) a.push(`word-spacing="${o.ws}"`);
    if (o.stroke) a.push(`stroke="${o.stroke}" stroke-width="${o.sw || 8}" paint-order="stroke" stroke-linejoin="round"`);
    if (o.op) a.push(`opacity="${o.op}"`);
    if (o.count !== undefined) a.push(`data-count="${o.count}" data-fmt="${o.fmt || "int"}"`);
    return `<text ${a.join(" ")}>${esc(str)}</text>`;
  }
  T.size = (str, o) => { str = scrub(str); const cls = o.cls || "fx"; let size = o.size; const w = width(str, cls, size) + (o.ls || 0) * str.length; return w > o.max ? Math.floor(size * o.max / w) : size; };
  // split a phrase into at most n lines of similar length
  function lines(str, n) {
    const words = str.split(" "); if (n <= 1 || words.length === 1) return [str];
    let best = [str], score = Infinity;
    const go = (i, acc) => {
      if (acc.length === n - 1) { const l = [...acc, words.slice(i).join(" ")]; if (!l[l.length - 1]) return; const s = Math.max(...l.map((x) => x.length)); if (s < score) { score = s; best = l; } return; }
      for (let j = i + 1; j < words.length; j++) go(j, [...acc, words.slice(i, j).join(" ")]);
    };
    go(0, []); return best;
  }

  /* ---------- wrappers ---------- */
  const G = (x, y, rot, inner, extra = "") => `<g transform="translate(${r1(x)} ${r1(y)})${rot ? ` rotate(${rot})` : ""}"${extra}>${inner}</g>`;
  // animated group: anim = drop | slam | pop | rise | left | right | stamp | peel | flip | swing | wipe | fade | print | draw | spin
  const A = (anim, d, inner, origin) => `<g class="a ${anim}" style="--d:${d}s${origin ? `;transform-origin:${origin}` : ""}">${inner}</g>`;

  /* ---------- paper ---------- */
  // torn paper rectangle centred on 0,0 (edges: which sides are ragged)
  function torn(w, h, fill, seed, edges = "tblr", jag = 14) {
    const r = rng(seed), pts = [], step = 22;
    const edge = (x0, y0, x1, y1, rough, nx, ny) => {
      const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(len / step));
      for (let i = 0; i < n; i++) { const t = i / n, j = rough ? (r() - 0.35) * jag : 0; pts.push([x0 + (x1 - x0) * t + nx * j, y0 + (y1 - y0) * t + ny * j]); }
    };
    const x = -w / 2, y = -h / 2;
    edge(x, y, x + w, y, edges.includes("t"), 0, -1); edge(x + w, y, x + w, y + h, edges.includes("r"), 1, 0);
    edge(x + w, y + h, x, y + h, edges.includes("b"), 0, 1); edge(x, y + h, x, y, edges.includes("l"), -1, 0);
    return `<path d="M${pts.map((p) => p.map(r1).join(" ")).join("L")}Z" fill="${fill}"/>`;
  }
  // receipt: zigzag top and bottom, centred horizontally, top at 0
  function receiptPath(w, h, tooth = 18) {
    const x = -w / 2; let d = `M${x} ${tooth}`;
    for (let i = 0; i < w / tooth; i++) d += `L${x + i * tooth + tooth / 2} 0L${x + (i + 1) * tooth} ${tooth}`;
    d += `L${-x} ${h - tooth}`;
    for (let i = w / tooth; i > 0; i--) d += `L${x + i * tooth - tooth / 2} ${h}L${x + (i - 1) * tooth} ${h - tooth}`;
    return d + "Z";
  }
  const tape = (w, h, fill, text, tc = C.ink, size, cls = "fx") => torn(w, h, fill, "tape" + w + text, "lr", 10) + (text ? T(text, { x: 0, y: h * 0.18, size: size || h * 0.56, max: w - 50, fill: tc, cls }) : "");
  function starburst(r1_, r2, n, fill, seed = 3) {
    const r = rng(seed); let d = "";
    for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2, rad = i % 2 ? r2 * (0.94 + r() * 0.12) : r1_; d += (i ? "L" : "M") + r1(Math.cos(a) * rad) + " " + r1(Math.sin(a) * rad); }
    return `<path d="${d}Z" fill="${fill}"/>`;
  }
  function scallop(r, n, fill) { let d = ""; for (let i = 0; i < n; i++) { const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2; d += (i ? "" : `M${r1(Math.cos(a0) * r)} ${r1(Math.sin(a0) * r)}`) + `A${r1(r * Math.sin(Math.PI / n) * 1.1)} ${r1(r * Math.sin(Math.PI / n) * 1.1)} 0 0 1 ${r1(Math.cos(a1) * r)} ${r1(Math.sin(a1) * r)}`; } return `<path d="${d}Z" fill="${fill}"/>`; }

  /* ---------- hand-drawn marks (stroked, drawn on with class draw) ---------- */
  const stroke = (d, color, w = 10) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" pathLength="1"/>`;
  function scribbleCircle(rx, ry, color, w = 10, seed = 5) {
    const r = rng(seed); let d = "";
    for (let i = 0; i <= 44; i++) { const a = (i / 36) * Math.PI * 2 - 2.2, k = 1 + (r() - 0.5) * 0.06 + i * 0.002; d += (i ? "L" : "M") + r1(Math.cos(a) * rx * k) + " " + r1(Math.sin(a) * ry * k); }
    return stroke(d, color, w);
  }
  const underline = (w, color, sw = 10) => stroke(`M${-w / 2} 0 C ${-w / 4} -14, ${w / 6} 12, ${w / 2} -6 M ${-w / 2 + 30} 18 C ${-w / 8} 6, ${w / 4} 22, ${w / 2 - 20} 12`, color, sw);
  const arrow = (dx, dy, color, sw = 9) => stroke(`M0 0 C ${dx * 0.2} ${dy * 0.9}, ${dx * 0.7} ${dy * 1.1}, ${dx} ${dy} M ${dx} ${dy} l -34 -6 M ${dx} ${dy} l -10 -32`, color, sw);
  const sparkle = (s, fill) => `<path d="M0 ${-s}C${s * 0.12} ${-s * 0.12} ${s * 0.12} ${-s * 0.12} ${s} 0C${s * 0.12} ${s * 0.12} ${s * 0.12} ${s * 0.12} 0 ${s}C${-s * 0.12} ${s * 0.12} ${-s * 0.12} ${s * 0.12} ${-s} 0C${-s * 0.12} ${-s * 0.12} ${-s * 0.12} ${-s * 0.12} 0 ${-s}Z" fill="${fill}"/>`;
  const crown = (color) => stroke("M-90 40 L-100 -40 L-50 0 L0 -60 L50 0 L100 -40 L90 40 Z", color, 11);
  function barcode(w, h, color, seed) { const r = rng(seed); let x = -w / 2, s = ""; while (x < w / 2 - 6) { const bw = 3 + Math.floor(r() * 4) * 3; s += `<rect x="${r1(x)}" y="0" width="${bw}" height="${h}" fill="${color}"/>`; x += bw + 4 + Math.floor(r() * 3) * 3; } return s; }

  /* ---------- the brand ---------- */
  function ring(x, y, rot = 7, color = C.cream, scale = 1) {
    return G(x, y, rot, `<ellipse rx="${115 * scale}" ry="${54 * scale}" fill="none" stroke="${color}" stroke-width="${6 * scale}"/>` + T(String(st.year), { x: 0, y: 17 * scale, size: 58 * scale, fill: color }));
  }
  const header = (color = C.cream, x = 70, y = 214) => G(x, y, 0, T("STORE WRAPPED", { x: 0, y: 0, size: 54, anchor: "start", fill: color })) + ring(W - 190, y - 18, 7, color, 0.85);
  // a big pressed number in the brand ring (the year), as on the prototype's cover
  // bottom band: square-wave paper edge (from the prototype) + who and where
  function footer(name, bg, ink = C.ink, paper = C.cream) {
    let d = `M0 ${H}L0 1822`; for (let i = 0; i <= 48; i++) d += `L${i * 23} ${1822 + (i % 2 ? -10 : 8)}L${i * 23 + 23} ${1822 + (i % 2 ? -10 : 8)}`;
    d += `L${W} ${H}Z`;
    return `<path d="${d}" fill="${paper}"/>` + T((name ? name.toUpperCase() + "  ·  " : "") + "STORE WRAPPED " + st.year, { x: 60, y: 1886, size: 34, cls: "mo", anchor: "start", fill: ink }) + T("THESQUIGGAS.STORE", { x: W - 60, y: 1886, size: 34, cls: "mo", anchor: "end", fill: ink });
  }

  /* ---------- pictures ---------- */
  // a cutout: the photo if there is one (art/NAME.webp), else its drawn sticker (art.js). Soft contact shadow under it.
  function photo(art, x, y, size, rot = 0, anim = "drop", d = 0.2) {
    const shadow = `<ellipse cx="0" cy="${size * 0.43}" rx="${size * 0.34}" ry="${size * 0.05}" fill="#000" opacity=".22"/>`;
    const file = window.WR_ART.file(art);
    const img = file ? `<image href="${file}" x="${-size / 2}" y="${-size / 2}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet"/>` : `<g transform="scale(${r1(size / 440)})">${window.WR_ART.draw(art)}</g>`;
    return G(x, y, rot, A(anim, d, shadow + img));
  }
  // Store logo on a white sticker (circle or rounded square). Logos come from the site (/api/logo), loaded before the
  // slides are drawn; a logo with its own background fills the sticker, others sit inside it. No logo (or a store
  // that's since been deleted): a coloured letter tile, like the app.
  let clip = 0;
  function logo(store, x, y, size, rot = 0, shape = "circle", anim = "peel", d = 0.3) {
    const key = store.trim().toLowerCase(), L = st.logos[key];
    st.wanted.add(store);
    const half = size / 2, inner = size * 0.62;
    const base = shape === "circle" ? `<circle r="${half}" fill="#fff"/><circle r="${half - 5}" fill="none" stroke="#111" stroke-opacity=".08" stroke-width="3"/>`
      : `<rect x="${-half}" y="${-half}" width="${size}" height="${size}" rx="${size * 0.2}" fill="#fff"/>`;
    const hue = [...key].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 0);
    let mark;
    if (L && L.full) {
      const id = "lc" + ++clip, r = half - 8;
      mark = `<clipPath id="${id}">${shape === "circle" ? `<circle r="${r}"/>` : `<rect x="${-r}" y="${-r}" width="${r * 2}" height="${r * 2}" rx="${size * 0.17}"/>`}</clipPath><image href="${L.src}" x="${-r}" y="${-r}" width="${r * 2}" height="${r * 2}" clip-path="url(#${id})" preserveAspectRatio="xMidYMid slice"/>`;
    } else if (L) mark = `<image href="${L.src}" x="${-inner / 2}" y="${-inner / 2}" width="${inner}" height="${inner}" preserveAspectRatio="xMidYMid meet"/>`;
    else mark = `<circle r="${inner / 2}" fill="hsl(${hue} 62% 46%)"/>` + T((store.replace(/^the\s+/i, "").match(/[a-z0-9]/i) || ["?"])[0].toUpperCase(), { x: 0, y: inner * 0.2, size: inner * 0.56, cls: "cn", fill: "#fff" });
    return G(x, y, rot, A(anim, d, `<ellipse cy="${half * 0.95}" rx="${half * 0.8}" ry="${half * 0.12}" fill="#000" opacity=".18"/>` + base + mark));
  }
  // a person: their app gradient and initials, as a sticker
  function avatar(name, x, y, r, rot = 0, anim = "pop", d = 0.3, ring_ = "#fff") {
    const init = st.mark(name);
    return G(x, y, rot, A(anim, d, `<circle r="${r + 10}" fill="${ring_}"/><circle r="${r}" fill="url(#pg-${pid(name)})"/>` + T(init, { x: 0, y: r * 0.3, size: r * (init.length > 1 ? 0.78 : 0.95), cls: "fxw", fill: "#fff" })));
  }

  /* ---------- the frame ---------- */
  function defs(people) {
    return `<defs><pattern id="grain" width="160" height="160" patternUnits="userSpaceOnUse"><image href="/wrapped/art/grain.png?a=${encodeURIComponent(st.art || "")}" width="160" height="160"/></pattern>` +
      people.map((p) => { const c = (String(p.bg).match(/#[0-9a-f]{6}/gi) || ["#888888", "#aaaaaa"]); return `<linearGradient id="pg-${pid(p.name)}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1] || c[0]}"/></linearGradient>`; }).join("") + `</defs>`;
  }
  const pid = (n) => [...n].map((c) => (/[A-Za-z0-9]/.test(c) ? c : "_" + c.charCodeAt(0))).join("");
  let uid = 0;
  function frame(bg, body, people) {
    const u = "w" + (++uid).toString(36) + "-";   // ids unique per drawing, so many slides can share a page
    return (`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${defs(people)}<rect width="${W}" height="${H}" fill="${bg}"/>${body}<rect width="${W}" height="${H}" fill="url(#grain)" pointer-events="none"/></svg>`).replace(/url\(#/g, "url(#" + u).replace(/ id="/g, ' id="' + u);
  }

  window.KIT = { W, H, C, st, esc, rng, T, lines, G, A, torn, receiptPath, tape, starburst, scallop, stroke, scribbleCircle, underline, arrow, sparkle, crown, barcode, ring, header, footer, photo, logo, avatar, frame, FONTS, width };
})();

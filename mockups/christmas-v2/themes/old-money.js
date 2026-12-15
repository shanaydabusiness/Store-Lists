/* Concept 2 · Old Money Christmas
   A winter catalog, lit by lamplight. Evergreen and oxblood, brass and champagne, a little tartan.
   The pine garland across the top is the one show piece; everything below it stays quiet and well made. */
(function () {
  const { rng, f1, f2 } = XK;

  // ---------- Pine garland ----------
  // Built from thousands of needle strokes, grouped by shade into a few paths: dark needles at the back,
  // lit tips on the upper side. Swags hang between brass hooks; bows and bells sit on the hooks;
  // incandescent bulbs and vintage glass ornaments hang along the rope.
  function garland(W, ctx) {
    const phone = ctx.phone, r = rng(phone ? 77 : 1931);
    const nSwags = phone ? 2 : W > 1100 ? 4 : 3;
    const top = 8, sag = phone ? 34 : 52, H = phone ? 160 : 210;
    const anchors = Array.from({ length: nSwags + 1 }, (_, i) => (W * i) / nSwags);
    const shades = {
      back: ["#06160e", "#0a2015"],
      mid: ["#0f311e", "#143f27", "#1a4c30"],
      lit: ["#2a6340", "#367350", "#4c8660"],
      frost: ["#b9c9b2"],
    };
    const paths = { back0: "", back1: "", mid0: "", mid1: "", mid2: "", lit0: "", lit1: "", lit2: "", frost0: "" };
    const along = []; // points along the rope, for bulbs and ornaments
    for (let k = 0; k < nSwags; k++) {
      const a = anchors[k], b = anchors[k + 1];
      const sg = sag * r.range(0.9, 1.08);
      const len = b - a;
      for (let x = a - 6; x <= b + 6; x += phone ? 2.4 : 2.6) {
        const t = Math.max(0, Math.min(1, (x - a) / len));
        const y = top + sg * 4 * t * (1 - t) + Math.sin(x * 0.05 + k) * 1.4;
        const thick = (phone ? 15 : 22) * (0.85 + 0.25 * Math.sin(t * Math.PI));
        along.push({ x, y, t, k });
        const needles = phone ? 10 : 14;
        for (let n = 0; n < needles; n++) {
          const ox = r.range(-thick * 0.5, thick * 0.5), oy = r.range(-thick * 0.55, thick * 0.55);
          const ang = r.range(0, Math.PI * 2), L = r.range(phone ? 6 : 8, phone ? 12 : 16);
          const x0 = x + ox, y0 = y + oy, x1 = x0 + Math.cos(ang) * L, y1 = y0 + Math.sin(ang) * L;
          const seg = `M${f1(x0)} ${f1(y0)}L${f1(x1)} ${f1(y1)}`;
          // light from above: strokes pointing up on the upper half get the lit shades
          const upper = oy < 0 && Math.sin(ang) < 0.2;
          const roll = r();
          if (roll < 0.34) paths["back" + r.int(0, 1)] += seg;
          else if (upper && roll > 0.7) paths["lit" + r.int(0, 2)] += seg;
          else paths["mid" + r.int(0, 2)] += seg;
          if (upper && r() < 0.035) paths.frost0 += seg;
        }
      }
    }
    const id = XK.id("om");
    let s = `<svg class="om-garland" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">
      <defs>
        <radialGradient id="${id}glow"><stop offset="0" stop-color="#ffd58a" stop-opacity=".7"/><stop offset=".35" stop-color="#ffb04a" stop-opacity=".22"/><stop offset="1" stop-color="#ffb04a" stop-opacity="0"/></radialGradient>
        <linearGradient id="${id}brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbe7b0"/><stop offset=".45" stop-color="#c99a4a"/><stop offset="1" stop-color="#6e4a1c"/></linearGradient>
        <radialGradient id="${id}bell" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff2c8"/><stop offset=".35" stop-color="#d9ad5c"/><stop offset=".8" stop-color="#8a5f24"/><stop offset="1" stop-color="#4f3412"/></radialGradient>
        <radialGradient id="${id}cone" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#8a5a34"/><stop offset="1" stop-color="#3a2212"/></radialGradient>
      </defs>
      <ellipse cx="${W / 2}" cy="${top + sag * 0.6}" rx="${W * 0.6}" ry="${sag * 1.5}" fill="#000" opacity=".22" filter="url(#${id}soft)"/>
      <filter id="${id}soft" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>`;
    const order = ["back0", "back1", "mid0", "mid1", "mid2", "lit0", "lit1", "lit2", "frost0"];
    const col = { back0: shades.back[0], back1: shades.back[1], mid0: shades.mid[0], mid1: shades.mid[1], mid2: shades.mid[2], lit0: shades.lit[0], lit1: shades.lit[1], lit2: shades.lit[2], frost0: shades.frost[0] };
    order.forEach((k) => {
      s += `<path d="${paths[k]}" stroke="${col[k]}" stroke-width="${k.startsWith("back") ? 1.7 : k === "frost0" ? 1.1 : 1.35}" stroke-linecap="round" fill="none"${k === "frost0" ? ' opacity=".55"' : ""}/>`;
    });
    // pinecones tucked in near the hooks
    anchors.forEach((ax, i) => {
      [-1, 1].forEach((side) => {
        if ((ax === 0 && side < 0) || (ax === W && side > 0)) return;
        const cx = ax + side * r.range(phone ? 18 : 26, phone ? 26 : 40), cy = top + (phone ? 10 : 14) + r.range(0, 6);
        const rot = side * r.range(20, 40);
        let cone = `<g transform="translate(${f1(cx)} ${f1(cy)}) rotate(${f1(rot)})"><ellipse rx="${phone ? 4.5 : 6}" ry="${phone ? 7 : 9.5}" fill="url(#${id}cone)"/>`;
        for (let j = -2; j <= 2; j++) cone += `<path d="M${-5 * (phone ? 0.75 : 1)} ${j * 3.2} Q0 ${j * 3.2 + 2.6} ${5 * (phone ? 0.75 : 1)} ${j * 3.2}" stroke="#2a170b" stroke-width=".8" fill="none" opacity=".8"/>`;
        s += cone + `</g>`;
      });
    });
    // incandescent bulbs nestled in the needles
    const bulbs = along.filter((p, i) => i % (phone ? 11 : 13) === 0);
    bulbs.forEach((p, i) => {
      const x = p.x + r.range(-4, 4), y = p.y + r.range(-2, 9), c = r.pick(["#fff1c9", "#ffe0a0", "#ffd27a", "#ffc65e"]);
      const dur = r.range(3.2, 9), del = -r.range(0, 9), rot = r.range(-35, 35);
      s += `<g class="xk-bulb om-bulb" style="animation-duration:${f2(dur)}s;animation-delay:${f2(del)}s"><circle cx="${f1(x)}" cy="${f1(y + 3)}" r="${phone ? 13 : 18}" fill="url(#${id}glow)"/><g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(rot)}) scale(${phone ? 1.1 : 1.35})"><rect x="-1.6" y="-5.4" width="3.2" height="2.6" rx=".6" fill="#7a5a2a"/><path d="M0 -3.2 C2.6 -3.2 3 0.4 2.2 2.4 C1.6 4 0.6 5 0 5.6 C-0.6 5 -1.6 4 -2.2 2.4 C-3 0.4 -2.6 -3.2 0 -3.2 Z" fill="${c}"/><ellipse cx="-.8" cy="-.6" rx=".6" ry="1.4" fill="#fff" opacity=".8"/></g></g>`;
    });
    // ornaments hanging from the lowest parts of each swag, each on its own thread and its own clock
    const palettes = [
      { base: "#7a1626", hi: "#e9a3aa", lo: "#2a050b", band: "#e6cf9c" },   // oxblood glass
      { base: "#153d2b", hi: "#9fd0b0", lo: "#04120b", band: "#e6cf9c" },   // evergreen glass
      { base: "#c9a964", hi: "#fff4d4", lo: "#5c4318", band: "#7a1626" },   // champagne
      { base: "#a9b4c2", hi: "#ffffff", lo: "#39424f", band: "#7a1626" },   // mercury silver
      { base: "#1d2a4a", hi: "#b8c6ea", lo: "#070b18", band: "#e6cf9c" },   // midnight
    ];
    for (let k = 0; k < nSwags; k++) {
      const pts = along.filter((p) => p.k === k && p.t > 0.12 && p.t < 0.88);
      const count = phone ? 3 : 3 + (k % 2);
      for (let j = 0; j < count; j++) {
        const t = (j + 0.5 + r.range(-0.18, 0.18)) / count;
        const p = pts[Math.min(pts.length - 1, Math.floor(t * pts.length))];
        const thread = r.range(phone ? 10 : 14, phone ? 30 : 46) * (0.6 + Math.sin(p.t * Math.PI) * 0.6);
        const rr = r.range(phone ? 7 : 9, phone ? 10.5 : 14);
        const pal = palettes[(k * 3 + j * 2 + (phone ? 1 : 0)) % palettes.length];
        const shape = r.pick(["ball", "ball", "drop", "ribbed"]);
        s += ornament(p.x, p.y + 3, thread, rr, pal, shape, r);
      }
    }
    // velvet bows and brass bells on the hooks
    anchors.forEach((ax, i) => {
      const bw = phone ? 44 : 64, bx = Math.min(W - bw / 2 - 2, Math.max(bw / 2 + 2, ax));
      // bells first, so the bow sits over their hanger
      const bells = phone ? 1 : 2;
      for (let b = 0; b < bells; b++) {
        const off = bells === 1 ? 10 : (b ? 15 : -15);
        const len = phone ? 18 : 24 + b * 9;
        const dur = r.range(2.8, 4.6);
        s += `<g class="xk-swing om-bell" style="animation-duration:${f2(dur)}s;animation-delay:${f2(-r.range(0, dur))}s"><path d="M${f1(bx + off)} ${top + 10} V${f1(top + 10 + len)}" stroke="#6b1220" stroke-width="2.2"/>${bell(bx + off, top + 10 + len, phone ? 6.5 : 8.5, id)}</g>`;
      }
      // long tails
      const tl = phone ? 26 : 38, tw = phone ? 6 : 8;
      s += `<path d="M${f1(bx - 3)} ${top + 12} C${f1(bx - 8)} ${top + 26} ${f1(bx - 16)} ${f1(top + tl * 0.7)} ${f1(bx - 13)} ${f1(top + tl)} L${f1(bx - 13 + tw)} ${f1(top + tl - 5)} L${f1(bx - 13 + tw * 1.4)} ${f1(top + tl + 2)} C${f1(bx - 6)} ${f1(top + tl * 0.6)} ${f1(bx - 1)} ${top + 26} ${f1(bx + 1)} ${top + 14} Z" fill="#5c0f1b"/>`;
      s += `<path d="M${f1(bx + 3)} ${top + 12} C${f1(bx + 10)} ${top + 28} ${f1(bx + 20)} ${f1(top + tl * 0.75)} ${f1(bx + 17)} ${f1(top + tl + 4)} L${f1(bx + 17 - tw)} ${f1(top + tl - 1)} L${f1(bx + 17 - tw * 1.4)} ${f1(top + tl + 6)} C${f1(bx + 8)} ${f1(top + tl * 0.6)} ${f1(bx + 1)} ${top + 28} ${f1(bx - 1)} ${top + 14} Z" fill="#6e1523"/>`;
      s += `<g transform="translate(${f1(bx - bw / 2)} ${top - 4})">${XK.bow({ c: ["#c4505f", "#86182a", "#3d0811"], w: bw, cls: "om-velvet" })}</g>`;
    });
    return s + `</svg>`;
  }

  function bell(x, y, s, id) {
    return `<g transform="translate(${f1(x)} ${f1(y)})"><path d="M0 0 C${f1(s * 0.6)} 0 ${f1(s * 0.75)} ${f1(s * 0.5)} ${f1(s * 0.8)} ${f1(s * 1.0)} C${f1(s * 0.85)} ${f1(s * 1.35)} ${f1(s * 1.05)} ${f1(s * 1.45)} ${f1(s * 1.1)} ${f1(s * 1.6)} L${f1(-s * 1.1)} ${f1(s * 1.6)} C${f1(-s * 1.05)} ${f1(s * 1.45)} ${f1(-s * 0.85)} ${f1(s * 1.35)} ${f1(-s * 0.8)} ${f1(s * 1.0)} C${f1(-s * 0.75)} ${f1(s * 0.5)} ${f1(-s * 0.6)} 0 0 0 Z" fill="url(#${id}bell)"/><circle cy="${f1(s * 1.72)}" r="${f1(s * 0.28)}" fill="#6e4a1c"/><path d="M${f1(-s * 0.4)} ${f1(s * 0.35)} C${f1(-s * 0.5)} ${f1(s * 0.8)} ${f1(-s * 0.6)} ${f1(s * 1.1)} ${f1(-s * 0.7)} ${f1(s * 1.4)}" stroke="#fff6dc" stroke-width="${f2(s * 0.14)}" opacity=".7" fill="none" stroke-linecap="round"/></g>`;
  }

  // A vintage glass ornament: brass cap, glass with a soft reflection, sometimes a painted band
  function ornament(x, y, thread, rr, pal, shape, r) {
    const id = XK.id("orn");
    const dur = r.range(3.4, 7.8), del = -r.range(0, 8);
    const cy = y + thread + rr + 3;
    let glass;
    if (shape === "drop") glass = `<path d="M0 ${f1(-rr * 1.1)} C${f1(rr * 0.7)} ${f1(-rr * 0.6)} ${f1(rr * 1.05)} ${f1(rr * 0.2)} ${f1(rr * 0.85)} ${f1(rr * 0.75)} C${f1(rr * 0.6)} ${f1(rr * 1.3)} ${f1(rr * 0.2)} ${f1(rr * 1.6)} 0 ${f1(rr * 2.1)} C${f1(-rr * 0.2)} ${f1(rr * 1.6)} ${f1(-rr * 0.6)} ${f1(rr * 1.3)} ${f1(-rr * 0.85)} ${f1(rr * 0.75)} C${f1(-rr * 1.05)} ${f1(rr * 0.2)} ${f1(-rr * 0.7)} ${f1(-rr * 0.6)} 0 ${f1(-rr * 1.1)} Z" fill="url(#${id})"/>`;
    else glass = `<circle r="${f1(rr)}" fill="url(#${id})"/>`;
    let deco = "";
    if (shape === "ribbed") for (let i = -2; i <= 2; i++) deco += `<path d="M${f1(i * rr * 0.36)} ${f1(-rr * 0.95)} Q${f1(i * rr * 0.62)} 0 ${f1(i * rr * 0.36)} ${f1(rr * 0.95)}" stroke="${pal.lo}" stroke-width=".8" fill="none" opacity=".45"/>`;
    else if (shape === "ball") deco = `<path d="M${f1(-rr * 0.98)} ${f1(rr * 0.12)} Q0 ${f1(rr * 0.42)} ${f1(rr * 0.98)} ${f1(rr * 0.12)} L${f1(rr * 0.94)} ${f1(rr * 0.36)} Q0 ${f1(rr * 0.66)} ${f1(-rr * 0.94)} ${f1(rr * 0.36)} Z" fill="${pal.band}" opacity=".85"/>` +
      `<path d="M${f1(-rr * 0.5)} ${f1(rr * 0.33)} l1.2 -1.6 1.2 1.6 1.2 -1.6 1.2 1.6 M${f1(rr * 0.1)} ${f1(rr * 0.4)} l1.2 -1.6 1.2 1.6 1.2 -1.6 1.2 1.6" stroke="${pal.lo}" stroke-width=".6" fill="none" opacity=".6"/>`;
    return `<g class="xk-swing om-orn" style="animation-duration:${f2(dur)}s;animation-delay:${f2(del)}s">
      <defs><radialGradient id="${id}" cx=".36" cy=".3" r=".85"><stop offset="0" stop-color="${pal.hi}"/><stop offset=".28" stop-color="${pal.base}"/><stop offset=".85" stop-color="${pal.lo}"/><stop offset="1" stop-color="${pal.base}"/></radialGradient></defs>
      <path d="M${f1(x)} ${f1(y)} V${f1(cy - rr - 3)}" stroke="#c9a964" stroke-width=".7" opacity=".85"/>
      <g transform="translate(${f1(x)} ${f1(cy)})">${glass}${deco}
        <ellipse cx="${f1(-rr * 0.38)}" cy="${f1(-rr * 0.42)}" rx="${f1(rr * 0.22)}" ry="${f1(rr * 0.34)}" fill="#fff" opacity=".55" transform="rotate(-30 ${f1(-rr * 0.38)} ${f1(-rr * 0.42)})"/>
        <path d="M${f1(rr * 0.55)} ${f1(-rr * 0.1)} Q${f1(rr * 0.7)} ${f1(rr * 0.35)} ${f1(rr * 0.42)} ${f1(rr * 0.68)}" stroke="#fff" stroke-width=".9" opacity=".25" fill="none" stroke-linecap="round"/>
        <rect x="${f1(-rr * 0.32)}" y="${f1(-rr - 3.4)}" width="${f1(rr * 0.64)}" height="4" rx="1" fill="#c99a4a"/>
        <path d="M${f1(-rr * 0.32)} ${f1(-rr - 2.2)} H${f1(rr * 0.32)} M${f1(-rr * 0.32)} ${f1(-rr - 0.9)} H${f1(rr * 0.32)}" stroke="#7a5a24" stroke-width=".5"/>
        <circle cy="${f1(-rr - 4.6)}" r="1.4" fill="none" stroke="#c99a4a" stroke-width=".8"/>
      </g></g>`;
  }

  // ---------- A wax seal ----------
  function seal(size, letters = "SL") {
    const r = rng(size * 7 + 3), id = XK.id("wax");
    const pts = [];
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, rad = 20 + r.range(-1.2, 1.8) + (i % 5 === 0 ? 2.2 : 0); pts.push([24 + Math.cos(a) * rad, 24 + Math.sin(a) * rad]); }
    return `<svg class="om-seal" viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">
      <defs><radialGradient id="${id}" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="#c2404f"/><stop offset=".55" stop-color="#8a1628"/><stop offset="1" stop-color="#4a0712"/></radialGradient>
      <radialGradient id="${id}i" cx=".6" cy=".65" r=".7"><stop offset="0" stop-color="#9b1d30"/><stop offset="1" stop-color="#5a0a17"/></radialGradient></defs>
      <path d="${XK.smoothClosed(pts, 0.9)}" fill="url(#${id})"/>
      <circle cx="24" cy="24" r="13.5" fill="url(#${id}i)"/>
      <circle cx="24" cy="24" r="13.5" fill="none" stroke="#d65a69" stroke-width=".7" opacity=".55" stroke-dasharray="1.2 1.6"/>
      <text x="24" y="28.6" text-anchor="middle" font-family="Cormorant Garamond, Georgia, serif" font-style="italic" font-weight="700" font-size="13.5" fill="#4a0712">${letters}</text>
      <text x="23.6" y="28.1" text-anchor="middle" font-family="Cormorant Garamond, Georgia, serif" font-style="italic" font-weight="700" font-size="13.5" fill="#d9707e" opacity=".55">${letters}</text>
      <ellipse cx="17" cy="14" rx="5" ry="2.4" fill="#fff" opacity=".18" transform="rotate(-30 17 14)"/>
    </svg>`;
  }

  // ---------- Fabric and paper grain (an SVG noise layer, no images) ----------
  function grain(kind, seed) {
    const id = XK.id("gr");
    const f = kind === "velvet" ? { bf: "0.9", oct: 2, op: 0.16 } : kind === "paper" ? { bf: "0.75", oct: 3, op: 0.22 } : { bf: "1.6 0.06", oct: 2, op: 0.13 };
    return `<svg class="om-grain om-grain-${kind}" aria-hidden="true" preserveAspectRatio="none"><filter id="${id}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${f.bf}" numOctaves="${f.oct}" seed="${seed}"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 ${f.op * 4} 0"/></filter><rect width="100%" height="100%" filter="url(#${id})"/></svg>`;
  }

  // ---------- Stat cards wrapped in four different materials ----------
  const WRAPS = [
    { cls: "om-oxblood", grain: "velvet", tie: "bow", bow: ["#fbe7b0", "#cfa75b", "#7a5524"] },     // oxblood velvet, brass satin bow
    { cls: "om-evergreen", grain: "velvet", tie: "bow", bow: ["#c4505f", "#86182a", "#3d0811"] },  // evergreen velvet, oxblood velvet bow
    { cls: "om-kraft", grain: "paper", tie: "seal" },                                               // ivory paper, wax seal, tartan ribbon
    { cls: "om-tartan", grain: "twill", tie: "bow", bow: ["#f8eed6", "#e3d3ad", "#a28f67"] },      // tartan, ivory grosgrain bow
  ];
  function wrapStat(el, i, ctx) {
    const w = WRAPS[i % WRAPS.length];
    el.classList.add("om-gift", w.cls);
    el.insertAdjacentHTML("afterbegin", grain(w.grain, 11 + i));
    el.insertAdjacentHTML("beforeend", `<span class="om-band" aria-hidden="true"></span>`);
    if (w.tie === "seal") el.insertAdjacentHTML("beforeend", `<span class="om-tie" aria-hidden="true">${seal(ctx.phone ? 34 : 42)}</span>`);
    else el.insertAdjacentHTML("beforeend", `<span class="om-tie" aria-hidden="true">${XK.bow({ c: w.bow, w: ctx.phone ? 44 : 54, cls: "om-bow" })}</span>`);
  }

  // ---------- Up Next: each list is a gift tag on a string ----------
  function tag(el, i, ctx) {
    const b = el.getBoundingClientRect(), W = Math.round(b.width), H = Math.round(b.height);
    const c = 22, id = XK.id("tag");
    const d = `M${c} 0 H${W - c} L${W} ${c} V${H - 18} Q${W} ${H} ${W - 18} ${H} H18 Q0 ${H} 0 ${H - 18} V${c} Z`;
    const inset = 7, ci = c - 3;
    const d2 = `M${ci + inset} ${inset} H${W - ci - inset} L${W - inset} ${ci + inset} V${H - 18} Q${W - inset} ${H - inset} ${W - 18} ${H - inset} H18 Q${inset} ${H - inset} ${inset} ${H - 18} V${ci + inset} Z`;
    el.classList.add("om-tag");
    el.insertAdjacentHTML("afterbegin", `<svg class="om-tagbg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">
      <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#173a2a"/><stop offset="1" stop-color="#0f2a1e"/></linearGradient>
      <filter id="${id}n" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="3" seed="${i + 4}"/><feColorMatrix values="0 0 0 0 .6  0 0 0 0 .55  0 0 0 0 .4  0 0 0 .14 0"/><feComposite in2="SourceGraphic" operator="in"/></filter></defs>
      <path d="${d}" fill="url(#${id})"/>
      <path d="${d}" fill="#000" filter="url(#${id}n)"/>
      <path d="${d2}" fill="none" stroke="#c9a964" stroke-opacity=".38" stroke-width="1" stroke-dasharray="4 3"/>
      <circle cx="${W / 2}" cy="15" r="6.5" fill="#0a1d14" stroke="url(#${id}r)" stroke-width="2.6"/>
      <linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbe7b0"/><stop offset="1" stop-color="#8a6428"/></linearGradient>
    </svg><svg class="om-string" width="60" height="60" viewBox="0 0 60 60" aria-hidden="true"><path d="M30 53 C17 40 15 14 27 6 C32 3 37 8 38 14 C40 26 36 42 30 53" stroke="#86182a" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M30 53 C19 40 18 16 27 8" stroke="#c4505f" stroke-width="1" fill="none" stroke-linecap="round" opacity=".7"/></svg>`);
  }

  XK.themes["old-money"] = {
    countdownText: (n) => `${n} days till Christmas`,
    apply(root, ctx) {
      // the edit's masthead line
      const eb = root.querySelector(".stores-hero .eyebrow");
      if (eb) eb.textContent = "The Holiday Edit";
      // lamplight and tartan behind everything
      const bg = XK.deco(document.createElement("div"));
      bg.className = "om-room";
      bg.innerHTML = `<i class="om-tartan-bg"></i><i class="om-lamp"></i>${grain("paper", 3)}`;
      root.insertBefore(bg, root.firstChild);
      // garland under the bar
      const W = Math.round(root.getBoundingClientRect().width);
      const g = XK.deco(document.createElement("div"));
      g.className = "om-swag";
      g.innerHTML = garland(W, ctx);
      const bar = root.querySelector(".bar");
      g.style.top = Math.round(bar.getBoundingClientRect().bottom - root.getBoundingClientRect().top - 4) + "px";
      root.insertBefore(g, bg.nextSibling);
      // materials
      root.querySelectorAll(".stat").forEach((el, i) => wrapStat(el, i, ctx));
      root.querySelectorAll("#view-next .pl").forEach((el, i) => tag(el, i, ctx));
      root.querySelectorAll(".push-card").forEach((el) => el.remove());
      // a hairline brass rule under each month
      root.querySelectorAll("#list .group-head h2").forEach((h) => h.insertAdjacentHTML("afterend", `<i class="om-rule" aria-hidden="true"></i>`));
      // warm dust in the lamplight, drifting slowly up and across: no snow indoors
      XK.snow(root, {
        seed: 52, cls: "om-motes", layers: [
          { n: ctx.phone ? 16 : 34, size: [2, 4], speed: [6, 12], opacity: [0.25, 0.6], sway: [12, 30], kind: "gold" },
          { n: ctx.phone ? 3 : 7, size: [10, 18], speed: [4, 8], blur: 2.4, opacity: [0.12, 0.25], sway: [20, 34], kind: "gold" },
        ],
      });
    },
  };
})();

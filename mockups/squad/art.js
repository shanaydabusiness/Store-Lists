// Store Lists 2.0 mockup: original artwork drawn in SVG (badges, banners, illustrated avatars, nav icons).
// Nothing here is a photo or an icon library; every badge is drawn from a rarity shape plus its own glyph.
(function () {
  const A = {};

  /* ---------------- Rarity palettes ---------------- */
  // [rim light, rim dark, face light, face dark, glyph, glow]
  const PAL = {
    common:    ["#f2f4f7", "#8a9099", "#c9cdd3", "#6d727a", "#ffffff", "#c7ccd4"],
    uncommon:  ["#b9f5c9", "#1f8a45", "#43c46e", "#126b33", "#f2fff5", "#30d158"],
    rare:      ["#b8dcff", "#1556c9", "#3d8bff", "#0f3f9e", "#f2f8ff", "#409cff"],
    epic:      ["#e6c8ff", "#6a22c9", "#a35cff", "#4c1596", "#fbf5ff", "#bf5af2"],
    legendary: ["#fff1b8", "#a8700c", "#f2c544", "#b07a10", "#fffbea", "#ffcc33"],
    locked:    ["#5a5a60", "#2c2c30", "#3a3a3f", "#26262a", "#76767d", "#3a3a3f"],
  };
  // Limited-edition collections: each season keeps its own permanent identity
  const LTD = {
    xmas26:   { a: "#0f5a3c", b: "#06281b", rim: "#e9d9a6", rim2: "#9a7b33", glyph: "#f4fbf7", glow: "#7fd1a8", tag: "2026" },
    wrapped26:{ a: "#123ffe", b: "#0a1f8c", rim: "#e3ff17", rim2: "#9bb30a", glyph: "#e3ff17", glow: "#5b7cff", tag: "2026" },
    gm27:     { a: "#1b1f4a", b: "#07081c", rim: "#f6e3b0", rim2: "#a88a4a", glyph: "#fff4d6", glow: "#8d8cff", tag: "2027" },
    bf26:     { a: "#1a1a1c", b: "#000000", rim: "#f5f5f7", rim2: "#8e8e93", glyph: "#ffffff", glow: "#a1a1a6", tag: "2026" },
  };
  A.PAL = PAL; A.LTD = LTD;
  A.RARITY = {
    common:    { label: "Common", color: "#c7ccd4", ink: "#d7dbe0" },
    uncommon:  { label: "Uncommon", color: "#30d158", ink: "#5fe08a" },
    rare:      { label: "Rare", color: "#409cff", ink: "#6fb3ff" },
    epic:      { label: "Epic", color: "#bf5af2", ink: "#d18cff" },
    legendary: { label: "Legendary", color: "#ffcc33", ink: "#ffd75e" },
    limited:   { label: "Limited Edition", color: "#ff7a59", ink: "#ff9f80" },
  };

  /* ---------------- Glyphs (24-unit grid, drawn as strokes unless noted) ---------------- */
  const T = (s, size = 9) => `<text x="12" y="${12 + size * 0.36}" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif" font-weight="800" font-size="${size}" letter-spacing="-.4" fill="currentColor" stroke="none">${s}</text>`;
  const G = {
    box: `<path d="M12 3 4 7v10l8 4 8-4V7l-8-4Z"/><path d="m4 7 8 4 8-4M12 11v10"/>`,
    n10: T("10", 11), n25: T("25", 11), n50: T("50", 11), n100: T("100", 9),
    plane: `<path d="M3 11.5 21 4l-5 16-4.5-6.5L3 11.5Z"/><path d="m11.5 13.5 9.5-9.5"/>`,
    awning: `<path d="M4 9h16l-1.5-5h-13L4 9Z"/><path d="M4 9a2 2 0 0 0 4 0 2 2 0 0 0 4 0 2 2 0 0 0 4 0 2 2 0 0 0 4 0"/><path d="M5.5 11v9h13v-9M10 20v-5h4v5"/>`,
    compass: `<circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z"/>`,
    globe: `<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.4 3.8 5.2 3.8 8.5S14.6 18.1 12 20.5M12 3.5C9.4 5.9 8.2 8.7 8.2 12s1.2 6.1 3.8 8.5"/>`,
    grid4: `<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>`,
    punch: `<rect x="3" y="6" width="18" height="12" rx="2.5"/><circle cx="8" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><path d="m14.8 12 1.4 1.4 2.6-2.8"/>`,
    hearttag: `<path d="M3.5 12.5V4.5h8l9 9-8 8-9-9Z"/><path d="M12 16.2s-3.2-1.9-3.2-4a1.6 1.6 0 0 1 3.2-.6 1.6 1.6 0 0 1 3.2.6c0 2.1-3.2 4-3.2 4Z" fill="currentColor"/>`,
    bolt: `<path d="M13 2.5 5 13.5h6l-1 8 8-11h-6l1-8Z"/>`,
    stack: `<rect x="5" y="14" width="14" height="6" rx="1.2"/><rect x="6.5" y="8.5" width="11" height="5.5" rx="1.2"/><rect x="8" y="3.5" width="8" height="5" rx="1.2"/>`,
    hourglass: `<path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"/>`,
    rise: `<path d="M20 12a8 8 0 1 1-3-6.2"/><path d="M20 4v5h-5"/>`,
    megaphone: `<path d="M3.5 10v4h3l9 5V5l-9 5h-3Z"/><path d="M6.5 14 8 20h2.5l-1-5.4M19 9.5a3.5 3.5 0 0 1 0 5"/>`,
    trio: `<circle cx="12" cy="8" r="3"/><circle cx="5.5" cy="10" r="2.3"/><circle cx="18.5" cy="10" r="2.3"/><path d="M6.5 20a5.5 5.5 0 0 1 11 0M1.8 19a3.8 3.8 0 0 1 5-3.6M22.2 19a3.8 3.8 0 0 0-5-3.6"/>`,
    checklist: `<path d="m4 6 1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17M11 6.5h9M11 12.5h9M11 18.5h6"/>`,
    gift: `<rect x="3.5" y="9" width="17" height="4" rx="1"/><path d="M5 13v7.5h14V13M12 9v11.5M12 9C10 5 6.5 5.5 7.5 7.5 8.3 9 12 9 12 9Zm0 0c2-4 5.5-3.5 4.5-1.5C15.7 9 12 9 12 9Z"/>`,
    star: `<path d="m12 3.2 2.7 5.5 6 .9-4.35 4.25 1.03 6L12 17l-5.38 2.85 1.03-6L3.3 9.6l6-.9L12 3.2Z"/>`,
    crown: `<path d="M3.5 8 7 11l5-6.5 5 6.5 3.5-3-1.8 10.5H5.3L3.5 8Z"/><path d="M5.5 21h13"/>`,
    flag: `<path d="M5 21V4M5 4.5c4-2 6.5 2 10.5 0S19 4 19 4v9s-1.5 1.5-3.5 1.5c-4 0-6.5-3-10.5-1"/>`,
    snow: `<path d="M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2 3.8 16.8"/><path d="m9.5 4.2 2.5 2.3 2.5-2.3M9.5 19.8l2.5-2.3 2.5 2.3M3.6 10.4l3.3.8-1 3.2M20.4 13.6l-3.3-.8 1-3.2M5.9 4.9l1 3.2-3.3.8M18.1 19.1l-1-3.2 3.3-.8"/>`,
    ribbon: `<rect x="3.5" y="8" width="17" height="12.5" rx="1.5"/><path d="M12 8v12.5M3.5 13h17"/><path d="M12 8c-1.5-3.5-5-4.2-5.2-2.2C6.6 7.6 12 8 12 8Zm0 0c1.5-3.5 5-4.2 5.2-2.2.2 1.8-5.2 2.2-5.2 2.2Z"/>`,
    moon: `<path d="M17.5 15.5A7.5 7.5 0 0 1 9 4a8 8 0 1 0 10.5 10.3 7 7 0 0 1-2 1.2Z"/><path d="m17 3 .7 1.8 1.8.7-1.8.7L17 8l-.7-1.8-1.8-.7 1.8-.7L17 3Z" fill="currentColor"/>`,
    tagbf: `<path d="M3.5 12.5V4.5h8l9 9-8 8-9-9Z"/><circle cx="8" cy="9" r="1.3" fill="currentColor"/>`,
    cloud: `<path d="M7 15.5a4 4 0 1 1 .8-7.9 5 5 0 0 1 9.6 1.4A3.3 3.3 0 0 1 17 15.5H7Z"/><path d="m9 18.5-1 2M13 18.5l-1 2M17 18.5l-1 2"/>`,
    dejavu: `<circle cx="9" cy="12" r="5.5"/><circle cx="15" cy="12" r="5.5"/>`,
    boomerang: `<path d="M4 17 12 4l1.5 2.5L7.5 16.5 19 15l1 2.5L4 17Z"/>`,
    q: T("?", 14),
  };
  A.GLYPH = G;

  /* ---------------- Shapes ---------------- */
  const star = (cx, cy, n, r1, r2, rot = -90) => {
    let d = "";
    for (let i = 0; i < n * 2; i++) {
      const r = i % 2 ? r2 : r1, a = (rot + i * 180 / n) * Math.PI / 180;
      d += (i ? "L" : "M") + (cx + r * Math.cos(a)).toFixed(2) + " " + (cy + r * Math.sin(a)).toFixed(2);
    }
    return d + "Z";
  };
  const poly = (cx, cy, n, r, rot = -90) => {
    let d = "";
    for (let i = 0; i < n; i++) { const a = (rot + i * 360 / n) * Math.PI / 180; d += (i ? "L" : "M") + (cx + r * Math.cos(a)).toFixed(2) + " " + (cy + r * Math.sin(a)).toFixed(2); }
    return d + "Z";
  };
  const SHAPE = {
    common: { outer: `<circle cx="50" cy="50" r="44"/>`, inner: `<circle cx="50" cy="50" r="35"/>` },
    uncommon: { outer: `<path d="M50 5 88 18v30c0 24-17 39-38 47C29 87 12 72 12 48V18L50 5Z"/>`, inner: `<path d="M50 14 80 24.5v23.5c0 19-13.5 31-30 38-16.5-7-30-19-30-38V24.5L50 14Z"/>` },
    rare: { outer: `<path d="${poly(50, 50, 6, 46, -90)}" stroke-linejoin="round"/>`, inner: `<path d="${poly(50, 50, 6, 36, -90)}"/>` },
    epic: { outer: `<path d="${star(50, 50, 8, 47, 38, -90)}"/>`, inner: `<circle cx="50" cy="50" r="31"/>` },
    legendary: { outer: `<circle cx="50" cy="48" r="38"/>`, inner: `<circle cx="50" cy="48" r="29"/>` },
  };
  // Laurel leaves around the medal: two arcs, left and right, each leaf turned along the arc
  const LAUREL = (c) => {
    let s = "";
    for (let i = 0; i < 6; i++) for (const a of [110 + i * 24, 70 - i * 24]) {
      const x = (50 + 45 * Math.cos(a * Math.PI / 180)).toFixed(1), y = (48 + 45 * Math.sin(a * Math.PI / 180)).toFixed(1);
      s += `<ellipse cx="${x}" cy="${y}" rx="3.4" ry="7" transform="rotate(${a + 90 + (a > 90 ? 25 : -25)} ${x} ${y})" fill="${c}"/>`;
    }
    return s;
  };

  let uid = 0;
  // A badge. def: { id, rarity, glyph, series? }; state: "on" | "locked" | "hidden"
  A.badge = function (def, state = "on", size = 64) {
    const id = "b" + (++uid);
    const limited = def.rarity === "limited";
    const hidden = state === "hidden";
    const locked = state !== "on";
    const glyph = G[hidden ? "q" : def.glyph] || G.star;
    if (limited) {
      const L = LTD[def.series];
      const p = locked ? { a: "#38383d", b: "#1f1f22", rim: "#5a5a60", rim2: "#2c2c30", glyph: "#77777e", glow: "#38383d", tag: L.tag } : L;
      // Ticket-stub medallion: scalloped edge, a year banner. One shape for every limited edition, its colours from the season.
      const scal = star(50, 48, 14, 45, 41, -90);
      return `<svg class="bdg${locked ? " lk" : ""}" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">
        <defs><linearGradient id="${id}r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.rim}"/><stop offset="1" stop-color="${p.rim2}"/></linearGradient>
        <radialGradient id="${id}f" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="${p.a}"/><stop offset="1" stop-color="${p.b}"/></radialGradient></defs>
        <path d="${scal}" fill="url(#${id}r)"/>
        <circle cx="50" cy="48" r="36" fill="url(#${id}f)"/>
        <circle cx="50" cy="48" r="31.5" fill="none" stroke="${p.rim}" stroke-opacity=".45" stroke-width="1" stroke-dasharray="2 3"/>
        ${!locked && def.series === "xmas26" ? `<g fill="#fff" opacity=".55"><circle cx="30" cy="34" r="1.2"/><circle cx="68" cy="30" r="1"/><circle cx="72" cy="58" r="1.3"/><circle cx="33" cy="62" r="1"/></g>` : ""}
        ${!locked && def.series === "gm27" ? `<g fill="#fff4d6" opacity=".7"><circle cx="28" cy="38" r=".9"/><circle cx="70" cy="34" r="1.2"/><circle cx="66" cy="62" r=".8"/><circle cx="36" cy="28" r=".7"/></g>` : ""}
        <g transform="translate(31 29) scale(1.58)" fill="none" stroke="${p.glyph}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" color="${p.glyph}">${glyph}</g>
        <path d="M24 78h52l-4 7 4 7H24l4-7-4-7Z" fill="url(#${id}r)"/>
        <text x="50" y="88.6" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif" font-weight="800" font-size="9" letter-spacing=".6" fill="${locked ? "#2c2c30" : p.b}">${p.tag}</text>
      </svg>`;
    }
    const r = locked ? "locked" : def.rarity;
    const [r1, r2, f1, f2, gc] = PAL[r];
    const sh = SHAPE[def.rarity];
    const legend = def.rarity === "legendary";
    return `<svg class="bdg${locked ? " lk" : ""}" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">
      <defs><linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${r1}"/><stop offset=".55" stop-color="${r2}"/><stop offset="1" stop-color="${r1}"/></linearGradient>
      <radialGradient id="${id}f" cx=".35" cy=".28" r=".85"><stop offset="0" stop-color="${f1}"/><stop offset="1" stop-color="${f2}"/></radialGradient>
      <linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
      ${legend ? `<path d="M30 80 22 96l12-4 6 8 4-18M70 80l8 16-12-4-6 8-4-18" fill="${locked ? r2 : "#b8322a"}"/>` + LAUREL(locked ? r1 : "#e5b434") : ""}
      <g fill="url(#${id}r)">${sh.outer}</g>
      <g fill="url(#${id}f)">${sh.inner}</g>
      <g fill="url(#${id}s)" opacity="${locked ? .25 : 1}">${sh.inner}</g>
      <g transform="translate(${legend ? 32 : 31} ${legend ? 30 : 31}) scale(${legend ? 1.5 : 1.58})" fill="none" stroke="${gc}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" color="${gc}">${glyph}</g>
      ${locked && !hidden ? `<g transform="translate(64 64)"><circle r="13" cx="12" cy="12" fill="#1c1c1f" stroke="#3a3a3f" stroke-width="2"/><g fill="none" stroke="#a1a1a6" stroke-width="2.4" stroke-linecap="round"><rect x="6.5" y="11" width="11" height="8" rx="1.6" fill="#a1a1a6" stroke="none"/><path d="M8.8 11V9a3.2 3.2 0 0 1 6.4 0v2"/></g></g>` : ""}
    </svg>`;
  };

  /* ---------------- Banners ---------------- */
  // Abstract banners drawn from the person's accent colour. viewBox 600x200, cropped to fill.
  const hex = (h) => { h = h.replace("#", ""); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
  const mix = (a, b, t) => { const x = hex(a), y = hex(b); return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join(""); };
  A.mix = mix;
  const R = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  A.BANNERS = [
    ["tide", "Tide"], ["aurora", "Aurora"], ["topo", "Contours"], ["burst", "Sunburst"], ["grid", "Horizon"],
    ["dunes", "Dunes"], ["confetti", "Confetti"], ["skyline", "Storefronts"], ["bloom", "Bloom"], ["mono", "Pinstripe"],
  ];
  A.banner = function (kind, c) {
    const d1 = mix(c, "#0b0b0d", .55), d2 = mix(c, "#0b0b0d", .78), l1 = mix(c, "#ffffff", .25), bg = mix(c, "#111113", .86);
    const wrap = (inner, base = bg) => `<svg viewBox="0 0 600 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="600" height="200" fill="${base}"/>${inner}</svg>`;
    switch (kind) {
      case "tide": return wrap(`<path d="M0 110c80-30 160 30 240 0s160-40 240-10 120 10 120 10v90H0z" fill="${d2}"/><path d="M0 135c90-25 170 25 260 0s170-35 250-5 90 10 90 10v60H0z" fill="${d1}"/><path d="M0 165c100-20 180 20 280 0s180-30 260 0 60 5 60 5v30H0z" fill="${c}" opacity=".85"/><circle cx="470" cy="55" r="26" fill="${l1}" opacity=".35"/>`);
      case "aurora": return wrap(`<defs><radialGradient id="au1"><stop offset="0" stop-color="${c}" stop-opacity=".9"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient><radialGradient id="au2"><stop offset="0" stop-color="${l1}" stop-opacity=".55"/><stop offset="1" stop-color="${l1}" stop-opacity="0"/></radialGradient><radialGradient id="au3"><stop offset="0" stop-color="#5ac8fa" stop-opacity=".35"/><stop offset="1" stop-color="#5ac8fa" stop-opacity="0"/></radialGradient></defs><ellipse cx="150" cy="80" rx="260" ry="110" fill="url(#au1)"/><ellipse cx="430" cy="140" rx="220" ry="100" fill="url(#au2)"/><ellipse cx="520" cy="30" rx="160" ry="90" fill="url(#au3)"/>`);
      case "topo": { let s = ""; for (let i = 0; i < 9; i++) s += `<ellipse cx="420" cy="120" rx="${40 + i * 34}" ry="${22 + i * 17}" fill="none" stroke="${i % 3 ? d1 : c}" stroke-opacity="${.9 - i * .07}" stroke-width="2" transform="rotate(-12 420 120)"/>`; for (let i = 0; i < 5; i++) s += `<ellipse cx="90" cy="30" rx="${30 + i * 30}" ry="${18 + i * 16}" fill="none" stroke="${d1}" stroke-opacity=".6" stroke-width="2"/>`; return wrap(s); }
      case "burst": { let s = ""; for (let i = 0; i < 18; i++) { const a1 = (-90 + i * 10) * Math.PI / 180, a2 = (-85 + i * 10) * Math.PI / 180; s += `<path d="M40 210 L${40 + 900 * Math.cos(a1)} ${210 + 900 * Math.sin(a1)} L${40 + 900 * Math.cos(a2)} ${210 + 900 * Math.sin(a2)}Z" fill="${i % 2 ? d1 : c}" opacity="${i % 2 ? .9 : .55}"/>`; } return wrap(s + `<circle cx="40" cy="210" r="70" fill="${l1}" opacity=".5"/>`, d2); }
      case "grid": { let s = `<rect y="110" width="600" height="90" fill="${d2}"/>`; for (let i = -10; i <= 10; i++) s += `<path d="M300 110 L${300 + i * 70} 200" stroke="${c}" stroke-opacity=".55" stroke-width="1.5"/>`; [118, 128, 142, 162, 190].forEach((y) => s += `<path d="M0 ${y}H600" stroke="${c}" stroke-opacity=".5" stroke-width="1.5"/>`); s += `<circle cx="300" cy="110" r="58" fill="${c}" opacity=".9"/><rect x="230" y="78" width="140" height="5" fill="${bg}"/><rect x="230" y="92" width="140" height="6" fill="${bg}"/><rect x="230" y="104" width="140" height="7" fill="${bg}"/>`; return wrap(s, mix(c, "#111113", .9)); }
      case "dunes": return wrap(`<circle cx="140" cy="70" r="34" fill="${l1}" opacity=".65"/><path d="M0 120c120-50 220-40 330 0s190 20 270-20v100H0z" fill="${d1}"/><path d="M0 150c150-40 260-10 360 10s180 0 240-30v70H0z" fill="${c}" opacity=".8"/><path d="M0 180c130-20 300-25 600-5v25H0z" fill="${d2}"/>`);
      case "confetti": { const r = R(7); let s = ""; for (let i = 0; i < 46; i++) { const x = r() * 600, y = r() * 200, k = r(), col = [c, l1, d1, "#ffffff"][Math.floor(r() * 4)], rot = r() * 180; s += k < .4 ? `<circle cx="${x}" cy="${y}" r="${3 + r() * 4}" fill="${col}" opacity=".8"/>` : k < .75 ? `<rect x="${x}" y="${y}" width="${10 + r() * 8}" height="4" rx="2" fill="${col}" opacity=".8" transform="rotate(${rot} ${x} ${y})"/>` : `<path d="M${x} ${y}l6 10h-12z" fill="${col}" opacity=".7" transform="rotate(${rot} ${x} ${y})"/>`; } return wrap(s); }
      case "skyline": { const r = R(11); let s = `<circle cx="480" cy="60" r="30" fill="${l1}" opacity=".45"/>`; let x = 0; while (x < 600) { const w = 46 + r() * 50, h = 60 + r() * 80; s += `<rect x="${x}" y="${200 - h}" width="${w - 6}" height="${h}" fill="${d1}"/><path d="M${x - 2} ${200 - h} h${w - 2} l-5 12 h-${w - 12}z" fill="${c}"/>`; for (let j = 0; j < 3; j++) s += `<rect x="${x + 8 + j * ((w - 22) / 3)}" y="${200 - h + 22}" width="${(w - 30) / 3}" height="10" rx="2" fill="${l1}" opacity=".35"/>`; s += `<rect x="${x + w / 2 - 10}" y="${180}" width="14" height="20" fill="${d2}"/>`; x += w; } return wrap(s); }
      case "bloom": { let s = ""; for (let i = 7; i > 0; i--) s += `<circle cx="470" cy="160" r="${i * 34}" fill="${i % 2 ? c : d1}" opacity="${.15 + (7 - i) * .09}"/>`; return wrap(s); }
      case "mono": { let s = ""; for (let i = -20; i < 40; i++) s += `<path d="M${i * 22} 0 l-80 200" stroke="${i % 4 ? d1 : c}" stroke-width="${i % 4 ? 1.5 : 3}" opacity=".8"/>`; return wrap(s, d2); }
      default: return wrap("");
    }
  };

  /* ---------------- Illustrated avatars ---------------- */
  // A friendly, generic character (never a likeness): skin, hair colour, hair style, accessory, background.
  A.SKIN = ["#f6d3b3", "#e8b48f", "#c98c62", "#9c6644", "#6b4429", "#f1c7a5"];
  A.HAIR = ["#1d1b1a", "#4a2f1f", "#8a5a2b", "#d9a441", "#b8b8bd", "#6b3fa0"];
  A.face = function (f, size = 64) {
    const sk = f.skin, hr = f.hair, bg = f.bg || "#2a2a2e", sh = f.shirt || "#0a84ff";
    const hair = [
      `<path d="M24 44c0-16 11-26 26-26s26 10 26 26c-4-8-12-12-26-12s-22 4-26 12Z" fill="${hr}"/>`,
      `<path d="M23 46c-2-18 12-30 29-28 12 1 22 9 25 22-10-7-20-2-28-10-4 8-14 9-26 16Z" fill="${hr}"/>`,
      [[30, 28], [40, 21], [52, 19], [63, 23], [71, 32], [26, 38], [74, 42]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="${hr}"/>`).join(""),
      `<path d="M22 42c0-17 12-28 28-28s28 11 28 28H22Z" fill="${sh}"/><rect x="20" y="38" width="60" height="8" rx="4" fill="${mix(sh, "#000000", .3)}"/><circle cx="50" cy="13" r="5" fill="${mix(sh, "#ffffff", .4)}"/>`,
      `<path d="M25 40c1-13 11-21 25-21s24 8 25 21c-6-4-14-6-25-6s-19 2-25 6Z" fill="${hr}" opacity=".85"/>`,
    ][f.style || 0];
    return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">
      <rect width="100" height="100" fill="${bg}"/>
      <path d="M14 104c2-20 17-30 36-30s34 10 36 30" fill="${sh}"/>
      <path d="M42 66h16v10c-3 3-13 3-16 0Z" fill="${mix(sk, "#000000", .12)}"/>
      <circle cx="50" cy="48" r="23" fill="${sk}"/>
      <circle cx="27.5" cy="50" r="4" fill="${sk}"/><circle cx="72.5" cy="50" r="4" fill="${sk}"/>
      ${hair}
      <circle cx="41.5" cy="50" r="2.6" fill="#1c1c1e"/><circle cx="58.5" cy="50" r="2.6" fill="#1c1c1e"/>
      <path d="M43 59c3.5 3.5 10.5 3.5 14 0" fill="none" stroke="#1c1c1e" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="36" cy="57" r="3.4" fill="#ff6b6b" opacity=".25"/><circle cx="64" cy="57" r="3.4" fill="#ff6b6b" opacity=".25"/>
      ${f.glasses ? `<g fill="none" stroke="#1c1c1e" stroke-width="2.2"><circle cx="41.5" cy="50" r="6.5"/><circle cx="58.5" cy="50" r="6.5"/><path d="M48 50h4"/></g>` : ""}
    </svg>`;
  };

  /* ---------------- UI icons (monochrome, 24-unit) ---------------- */
  const I = (d, sw = 2) => (size = 24, cls = "") => `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  A.ICON = {
    orders: I(`<path d="M6 3.5h12a1 1 0 0 1 1 1V21l-2.5-1.6L14 21l-2-1.6L10 21l-2.5-1.6L5 21V4.5a1 1 0 0 1 1-1Z"/><path d="M9 8.5h6M9 12.5h6"/>`),
    ordersOn: I(`<path d="M6 3.5h12a1 1 0 0 1 1 1V21l-2.5-1.6L14 21l-2-1.6L10 21l-2.5-1.6L5 21V4.5a1 1 0 0 1 1-1Z" fill="currentColor" fill-opacity=".22"/><path d="M9 8.5h6M9 12.5h6"/>`),
    stores: I(`<path d="M4 9.5h16L18.6 4H5.4L4 9.5Z"/><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M5.5 12.5V20h13v-7.5M10 20v-4.5h4V20"/>`),
    storesOn: I(`<path d="M4 9.5h16L18.6 4H5.4L4 9.5Z" fill="currentColor" fill-opacity=".22"/><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M5.5 12.5V20h13v-7.5M10 20v-4.5h4V20"/>`),
    next: I(`<path d="M7 3.5h10a1 1 0 0 1 1 1v16.2l-6-3.8-6 3.8V4.5a1 1 0 0 1 1-1Z"/><path d="m9.5 10 1.8 1.8 3.4-3.6"/>`),
    nextOn: I(`<path d="M7 3.5h10a1 1 0 0 1 1 1v16.2l-6-3.8-6 3.8V4.5a1 1 0 0 1 1-1Z" fill="currentColor" fill-opacity=".22"/><path d="m9.5 10 1.8 1.8 3.4-3.6"/>`),
    squad: I(`<circle cx="12" cy="8" r="3.2"/><circle cx="5.2" cy="10" r="2.3"/><circle cx="18.8" cy="10" r="2.3"/><path d="M6.6 19.5a5.4 5.4 0 0 1 10.8 0M1.8 18.5a3.6 3.6 0 0 1 4.6-3.4M22.2 18.5a3.6 3.6 0 0 0-4.6-3.4"/>`),
    squadOn: I(`<circle cx="12" cy="8" r="3.2" fill="currentColor" fill-opacity=".22"/><circle cx="5.2" cy="10" r="2.3"/><circle cx="18.8" cy="10" r="2.3"/><path d="M6.6 19.5a5.4 5.4 0 0 1 10.8 0Z" fill="currentColor" fill-opacity=".22"/><path d="M1.8 18.5a3.6 3.6 0 0 1 4.6-3.4M22.2 18.5a3.6 3.6 0 0 0-4.6-3.4"/>`),
    plus: I(`<path d="M12 5v14M5 12h14"/>`, 2.6),
    bell: I(`<path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9Z"/><path d="M10 20a2 2 0 0 0 4 0"/>`),
    pulse: I(`<path d="M3 12h4l3-7 4 14 3-7h4"/>`, 2.3),
    back: I(`<path d="m15 5-7 7 7 7"/>`, 2.6),
    chev: I(`<path d="m9 6 6 6-6 6"/>`, 2.6),
    chevDown: I(`<path d="m6 9 6 6 6-6"/>`, 3),
    close: I(`<path d="M6 6l12 12M18 6 6 18"/>`, 3),
    search: I(`<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>`, 2.4),
    edit: I(`<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>`),
    trophy: I(`<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM17 6h3a3 3 0 0 1-3 4M7 6H4a3 3 0 0 0 3 4"/>`),
    medal: I(`<circle cx="12" cy="15" r="5.5"/><path d="M8.5 10.5 5 3h5l2 4 2-4h5l-3.5 7.5"/>`),
    spark: I(`<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/>`),
    lock: I(`<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>`),
    upload: I(`<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M5 14v5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5"/>`),
    check: I(`<path d="m5 12.5 5 4.5 9-10"/>`, 2.8),
    sort: I(`<path d="M7 4v16M3.5 16.5 7 20l3.5-3.5M17 20V4M13.5 7.5 17 4l3.5 3.5"/>`, 2.4),
    info: I(`<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>`),
    gear: I(`<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1Z"/>`, 1.8),
    bag: I(`<path d="M6 7h12l-1 13H7L6 7Z"/><path d="M9 7a3 3 0 0 1 6 0"/>`, 2.4),
    clock: I(`<circle cx="12" cy="13" r="7.5"/><path d="M12 9.5V13l2.5 1.5M4.5 4.5 2.5 6.5M19.5 4.5l2 2"/>`, 2.3),
    crop: I(`<path d="M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14"/>`),
    image: I(`<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>`),
    flame: I(`<path d="M12 21c4 0 7-2.8 7-6.8 0-3.7-2.6-5.8-4-8.7-.5 2-1.6 3.2-3 3.7.3-2.7-.6-5.2-3-6.7.1 3.2-4 5.7-4 10.9C5 18.2 8 21 12 21Z"/>`),
  };
  // Reactions: tapback-style glyphs, drawn here rather than emoji
  A.REACT = [
    ["hype", "Hype", `<path d="M12 21c4 0 7-2.8 7-6.8 0-3.7-2.6-5.8-4-8.7-.5 2-1.6 3.2-3 3.7.3-2.7-.6-5.2-3-6.7.1 3.2-4 5.7-4 10.9C5 18.2 8 21 12 21Z" fill="currentColor"/>`, "#ff9f0a"],
    ["love", "Love", `<path d="M12 20s-7.5-4.6-7.5-10.1A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20Z" fill="currentColor"/>`, "#ff375f"],
    ["clap", "GG", `<text x="12" y="16.2" text-anchor="middle" font-family="-apple-system,Inter,system-ui,sans-serif" font-weight="800" font-size="13" fill="currentColor">GG</text>`, "#30d158"],
    ["ha", "Haha", `<text x="12" y="16.2" text-anchor="middle" font-family="-apple-system,Inter,system-ui,sans-serif" font-weight="800" font-size="12.5" fill="currentColor">HA</text>`, "#ffd60a"],
    ["wow", "Wow", `<text x="12" y="17" text-anchor="middle" font-family="-apple-system,Inter,system-ui,sans-serif" font-weight="900" font-size="17" fill="currentColor">!!</text>`, "#409cff"],
  ];

  window.ART = A;
})();

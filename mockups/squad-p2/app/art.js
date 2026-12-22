/* Squad Phase 2 prototype · artwork: the 12 profile themes (each its own banner illustration), avatar frames,
   illustrated sample pictures and a sample photo for the cropper. Everything is drawn here: no outside images.
   Banners are SVG turned into data: URLs once, so the browser rasterises each a single time (cheap to scroll). */
(function () {
  const A = (window.ART = {});
  const R = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const f = (n) => Math.round(n * 10) / 10;
  const W = 1200, H = 400; // 3:1, the stored banner shape
  const svg = (defs, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><defs>${defs}</defs>${body}</svg>`;
  const lg = (id, stops, x2 = 0, y2 = 1, x1 = 0, y1 = 0) => `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join("")}</linearGradient>`;
  const rg = (id, stops, cx = .5, cy = .5, r = .5) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join("")}</radialGradient>`;
  const stars = (rnd, n, h = H, col = "#fff", max = 1.6) => { let s = ""; for (let i = 0; i < n; i++) s += `<circle cx="${f(rnd() * W)}" cy="${f(rnd() * h)}" r="${f(.4 + rnd() * max)}" fill="${col}" opacity="${f(.25 + rnd() * .7)}"/>`; return s; };
  const sparkle = (x, y, s, col, o = 1) => `<path d="M${x} ${y - s}C${x + s * .12} ${y - s * .12} ${x + s * .12} ${y - s * .12} ${x + s} ${y}C${x + s * .12} ${y + s * .12} ${x + s * .12} ${y + s * .12} ${x} ${y + s}C${x - s * .12} ${y + s * .12} ${x - s * .12} ${y + s * .12} ${x - s} ${y}C${x - s * .12} ${y - s * .12} ${x - s * .12} ${y - s * .12} ${x} ${y - s}Z" fill="${col}" opacity="${o}"/>`;
  const ridge = (rnd, base, amp, step, jag = 1) => { let d = `M0 ${H}L0 ${base}`; for (let x = 0; x <= W + step; x += step) d += `L${x} ${f(base - amp * (.35 + .65 * Math.abs(Math.sin(x / 210 + rnd() * jag))) - rnd() * amp * .25)}`; return d + `L${W} ${H}Z`; };

  const THEMES = [
    { id: "midnight", name: "Midnight", line: "Deep navy and a quiet sky", accent: "#8fb0ff", tint: "#111a33", glow: "#3a5cff",
      art() {
        const r = R(11);
        let s = `<rect width="${W}" height="${H}" fill="url(#mBg)"/><rect width="${W}" height="${H}" fill="url(#mGlow)"/>` + stars(r, 170, H * .85, "#dfe7ff", 1.3);
        [[180, 80, 9], [420, 150, 6], [640, 60, 7], [300, 230, 5], [1100, 210, 6]].forEach(([x, y, z]) => s += sparkle(x, y, z, "#fff", .85));
        const c = [[520, 120], [580, 92], [655, 104], [702, 150], [770, 138], [820, 182]];
        s += `<path d="M${c.map((p) => p.join(" ")).join("L")}" fill="none" stroke="#b9c8ff" stroke-width="1.2" opacity=".35"/>` + c.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="#eef2ff"/>`).join("");
        s += `<circle cx="990" cy="118" r="120" fill="url(#mMoonG)"/><circle cx="990" cy="118" r="48" fill="#f4f1de"/><circle cx="1012" cy="104" r="44" fill="#0b1430"/>`;
        s += `<path d="${ridge(r, 340, 70, 40)}" fill="#0a1229"/><path d="${ridge(r, 368, 40, 30)}" fill="#060b1b"/>`;
        return svg(lg("mBg", [[0, "#040818"], [.6, "#0c1738"], [1, "#16244f"]]) + rg("mGlow", [[0, "#2f4bb5", .55], [1, "#2f4bb5", 0]], .82, .3, .6) + rg("mMoonG", [[0, "#f4f1de", .35], [1, "#f4f1de", 0]]), s);
      } },
    { id: "carbon", name: "Carbon", line: "Black, graphite and machined edges", accent: "#d4d4d8", tint: "#151517", glow: "#71717a",
      art() {
        let s = `<rect width="${W}" height="${H}" fill="#0b0b0c"/><rect width="${W}" height="${H}" fill="url(#cW)"/>`;
        s += `<path d="M0 0H560L440 400H0Z" fill="#141416" opacity=".9"/><path d="M560 0L440 400" stroke="#3f3f46" stroke-width="2"/><path d="M566 0L446 400" stroke="#000" stroke-width="3" opacity=".6"/>`;
        s += `<path d="M860 0H1200V400H760Z" fill="#18181b" opacity=".85"/><path d="M860 0L760 400" stroke="#52525b" stroke-width="1.5"/>`;
        for (let i = 0; i < 14; i++) s += `<path d="M${880 + i * 22} ${30 + i * 4}H1200" stroke="#fff" stroke-width=".6" opacity="${.03 + (i % 3) * .02}"/>`;
        s += `<rect width="${W}" height="${H}" fill="url(#cSheen)"/>`;
        [[620, 200], [660, 200], [700, 200]].forEach(([x, y]) => s += `<circle cx="${x}" cy="${y}" r="5" fill="#27272a" stroke="#52525b"/>`);
        return svg(`<pattern id="cW" width="20" height="20" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#1b1b1e"/><rect x="10" y="10" width="10" height="10" fill="#1b1b1e"/><rect x="10" width="10" height="10" fill="#101012"/><rect y="10" width="10" height="10" fill="#101012"/><path d="M0 0h10v2H0zM10 10h10v2H10z" fill="#fff" opacity=".05"/></pattern>` +
          lg("cSheen", [[0, "#fff", 0], [.45, "#fff", 0], [.52, "#fff", .1], [.6, "#fff", 0], [1, "#fff", 0]], 1, 1), s);
      } },
    { id: "aurora", name: "Aurora", line: "Northern lights over still mountains", accent: "#3ee6c1", tint: "#07201f", glow: "#14b8a6",
      art() {
        const r = R(29);
        let s = `<rect width="${W}" height="${H}" fill="url(#aBg)"/>` + stars(r, 90, 220, "#e6fffb", 1.1);
        const band = (y0, amp, col, op, ph) => { let o = ""; for (let x = 0; x < W; x += 6) { const y = y0 + Math.sin(x / 140 + ph) * amp + Math.sin(x / 47 + ph * 2) * amp * .25, h = 70 + 60 * Math.abs(Math.sin(x / 90 + ph)); o += `<rect x="${x}" y="${f(y - h)}" width="5" height="${f(h)}" fill="url(#${col})" opacity="${f(op * (.55 + .45 * Math.abs(Math.sin(x / 33 + ph))))}"/>`; } return o; };
        s += band(170, 40, "aG", .75, 0) + band(140, 30, "aV", .45, 2) + band(200, 26, "aG", .5, 4);
        s += `<path d="${ridge(r, 330, 120, 60, 2)}" fill="#05141a"/><path d="M180 262L230 300L205 300Z M560 250L610 290L585 292Z M890 270L930 300L910 302Z" fill="#cdeee9" opacity=".35"/><path d="${ridge(r, 372, 46, 34)}" fill="#020a0e"/>`;
        return svg(lg("aBg", [[0, "#010509"], [.55, "#04151d"], [1, "#0a2a2c"]]) + lg("aG", [[0, "#3ee6c1", 0], [.55, "#3ee6c1", .9], [1, "#7cffb2", 0]], 0, 0, 0, 1) + lg("aV", [[0, "#8b5cf6", 0], [.5, "#a78bfa", .8], [1, "#5eead4", 0]], 0, 0, 0, 1), s);
      } },
    { id: "sunset", name: "Sunset", line: "Orange, pink and violet hills", accent: "#ff8a5b", tint: "#2a1230", glow: "#ff5c8a",
      art() {
        const r = R(5);
        let s = `<rect width="${W}" height="${H}" fill="url(#sBg)"/>`;
        s += `<circle cx="860" cy="290" r="200" fill="url(#sHalo)"/><circle cx="860" cy="290" r="128" fill="url(#sSun)"/>`;
        for (let i = 0; i < 6; i++) s += `<rect x="720" y="${292 + i * 18}" width="280" height="${3 + i * 1.6}" fill="#d24d7a" opacity=".9"/>`;
        [[120, 90, 420], [520, 130, 300], [980, 70, 220]].forEach(([x, y, w]) => s += `<rect x="${x}" y="${y}" width="${w}" height="6" rx="3" fill="#ffc2d1" opacity=".35"/><rect x="${x + 60}" y="${y + 14}" width="${w * .6}" height="4" rx="2" fill="#ffc2d1" opacity=".22"/>`);
        s += `<path d="${ridge(r, 330, 70, 70, 2)}" fill="#7a2f6b"/><path d="${ridge(r, 360, 55, 55)}" fill="#4a1a52"/><path d="${ridge(r, 386, 32, 40)}" fill="#26102e"/>`;
        return svg(lg("sBg", [[0, "#2b0f4d"], [.45, "#a3307a"], [.8, "#ff6f61"], [1, "#ffb36b"]]) + lg("sSun", [[0, "#fff1a8"], [.6, "#ffb347"], [1, "#ff6f61"]]) + rg("sHalo", [[0, "#ffd36e", .45], [1, "#ffd36e", 0]]), s);
      } },
    { id: "ocean", name: "Ocean", line: "Sunlight through deep blue water", accent: "#38bdf8", tint: "#06223a", glow: "#0ea5e9",
      art() {
        const r = R(17);
        let s = `<rect width="${W}" height="${H}" fill="url(#oBg)"/>`;
        for (let i = 0; i < 7; i++) { const x = 140 + i * 150 + r() * 40; s += `<path d="M${x} -10L${x + 60} -10L${x + 220 + r() * 60} ${H}L${x + 120} ${H}Z" fill="url(#oRay)" opacity="${f(.35 + r() * .4)}"/>`; }
        for (let k = 0; k < 4; k++) { let d = `M0 ${18 + k * 16}`; for (let x = 0; x <= W; x += 40) d += `Q${x + 20} ${f(10 + k * 16 + r() * 14)} ${x + 40} ${f(18 + k * 16 + r() * 6)}`; s += `<path d="${d}" fill="none" stroke="#bfe9ff" stroke-width="1.2" opacity="${.25 - k * .05}"/>`; }
        for (let i = 0; i < 26; i++) { const x = 900 + r() * 260, y = 60 + r() * 300, rr = 2 + r() * 9; s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rr)}" fill="none" stroke="#d7f3ff" stroke-width="1.2" opacity="${f(.25 + r() * .45)}"/><circle cx="${f(x - rr * .35)}" cy="${f(y - rr * .35)}" r="${f(rr * .22)}" fill="#fff" opacity=".5"/>`; }
        for (let i = 0; i < 9; i++) { const x = 40 + i * 70 + r() * 30, h = 120 + r() * 130; s += `<path d="M${x} ${H}C${x - 20} ${H - h * .4} ${x + 26} ${H - h * .6} ${x + 4} ${H - h}" stroke="#04263a" stroke-width="${f(10 + r() * 8)}" fill="none" stroke-linecap="round"/>`; }
        s += `<path d="${ridge(r, 380, 26, 50)}" fill="#021220"/>`;
        return svg(lg("oBg", [[0, "#0d6a9c"], [.45, "#07406b"], [1, "#021427"]]) + lg("oRay", [[0, "#e0f7ff", .5], [1, "#e0f7ff", 0]]), s);
      } },
    { id: "emerald", name: "Emerald", line: "Cut green facets with gold edges", accent: "#34d399", tint: "#082317", glow: "#10b981",
      art() {
        const r = R(41);
        let s = `<rect width="${W}" height="${H}" fill="#04170f"/>`;
        const cols = ["#0a2a1c", "#0d3624", "#0f402b", "#124d33", "#0b3020", "#165a3c"];
        for (let gx = 0; gx < 14; gx++) for (let gy = 0; gy < 5; gy++) {
          const x = gx * 92 - 20, y = gy * 92 - 20, j = () => f((r() - .5) * 40);
          s += `<path d="M${x + j()} ${y + j()}L${x + 92 + j()} ${y + j()}L${x + j()} ${y + 92 + j()}Z" fill="${cols[Math.floor(r() * cols.length)]}"/><path d="M${x + 92} ${y}L${x + 92} ${y + 92}L${x} ${y + 92}Z" fill="${cols[Math.floor(r() * cols.length)]}" opacity=".9"/>`;
        }
        s += `<rect width="${W}" height="${H}" fill="url(#eShade)"/>`;
        const g = [[880, 70], [1010, 130], [1010, 270], [880, 330], [750, 270], [750, 130]];
        s += `<path d="M${g.map((p) => p.join(" ")).join("L")}Z" fill="url(#eGem)" stroke="url(#eGold)" stroke-width="3"/>`;
        s += g.map(([x, y]) => `<path d="M880 200L${x} ${y}" stroke="url(#eGold)" stroke-width="1.4" opacity=".8"/>`).join("") + `<path d="M815 165L945 165L880 245Z" fill="#7cf0c0" opacity=".18"/>`;
        s += `<path d="M0 34H620M0 366H1200" stroke="url(#eGold)" stroke-width="1.5" opacity=".6"/>`;
        for (let i = 0; i < 40; i++) s += `<circle cx="${f(r() * W)}" cy="${f(r() * H)}" r="${f(.6 + r() * 1.4)}" fill="#f3d98b" opacity="${f(.2 + r() * .6)}"/>`;
        s += sparkle(1040, 92, 12, "#fff3c4", .9) + sparkle(760, 300, 8, "#fff3c4", .7);
        return svg(lg("eShade", [[0, "#000", .55], [.5, "#000", 0], [1, "#000", .5]], 1, 0) + lg("eGem", [[0, "#2ee6a2"], [.5, "#0f9b67"], [1, "#05462e"]], 1, 1) + lg("eGold", [[0, "#8a6a2b"], [.35, "#f7e2a8"], [.6, "#c9973f"], [1, "#fff1c7"]], 1, 1), s);
      } },
    { id: "royal", name: "Royal", line: "Violet light on an ornate hall", accent: "#b18cff", tint: "#1d0d3a", glow: "#8b5cf6",
      art() {
        const r = R(23);
        let s = `<rect width="${W}" height="${H}" fill="url(#rBg)"/><rect width="${W}" height="${H}" fill="url(#rPat)" opacity=".5"/>`;
        for (let i = -3; i <= 3; i++) s += `<path d="M${600 + i * 12} -20L${600 + i * 12 + 24} -20L${600 + i * 170 + 70} ${H}L${600 + i * 170 - 50} ${H}Z" fill="url(#rBeam)" opacity="${f(.25 + .1 * (3 - Math.abs(i)))}"/>`;
        s += `<ellipse cx="600" cy="400" rx="420" ry="80" fill="url(#rFloor)"/>`;
        for (let k = 0; k < 3; k++) s += `<path d="M${380 - k * 70} 360C${430 - k * 60} ${170 - k * 30} ${770 + k * 60} ${170 - k * 30} ${820 + k * 70} 360" fill="none" stroke="#d8c3ff" stroke-width="${1.6 - k * .4}" opacity="${.55 - k * .14}"/>`;
        s += `<path d="M560 96L575 70L590 92L600 62L610 92L625 70L640 96Z" fill="none" stroke="#efe3ff" stroke-width="2" opacity=".75"/>` + sparkle(600, 46, 8, "#fff", .9);
        for (let i = 0; i < 30; i++) s += `<circle cx="${f(r() * W)}" cy="${f(r() * 260)}" r="${f(.6 + r() * 1.5)}" fill="#e9dcff" opacity="${f(.2 + r() * .6)}"/>`;
        return svg(rg("rBg", [[0, "#4a1d8f"], [.6, "#24104d"], [1, "#0e0622"]], .5, .25, .85) + lg("rBeam", [[0, "#e4d4ff", .55], [1, "#e4d4ff", 0]]) + rg("rFloor", [[0, "#b18cff", .35], [1, "#b18cff", 0]]) +
          `<pattern id="rPat" width="60" height="60" patternUnits="userSpaceOnUse"><path d="M30 6L38 30L30 54L22 30Z" fill="none" stroke="#9f7aea" stroke-width="1" opacity=".35"/><circle cx="0" cy="0" r="3" fill="#9f7aea" opacity=".3"/><circle cx="60" cy="60" r="3" fill="#9f7aea" opacity=".3"/></pattern>`, s);
      } },
    { id: "crimson", name: "Crimson", line: "Dark red, black and rising embers", accent: "#ff4d5e", tint: "#2a0a10", glow: "#e11d48",
      art() {
        const r = R(13);
        let s = `<rect width="${W}" height="${H}" fill="url(#crBg)"/>`;
        [[120, 260], [560, 380], [980, 200]].forEach(([x, rr]) => s += `<circle cx="${x}" cy="${H}" r="${rr}" fill="url(#crSmoke)"/>`);
        [[300, 120], [620, 200], [900, 150]].forEach(([x, w], i) => s += `<path d="M${x} -10L${x + w} -10L${x + w - 260} ${H + 10}L${x - 260} ${H + 10}Z" fill="url(#crSlash)" opacity="${.9 - i * .2}"/><path d="M${x + w} -10L${x + w - 260} ${H + 10}" stroke="#ff3b4e" stroke-width="2" opacity=".7"/>`);
        for (let i = 0; i < 55; i++) { const x = r() * W, y = 80 + r() * 320, rr = .8 + r() * 2.6; s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rr * 3)}" fill="url(#crEm)" opacity="${f(.3 + r() * .5)}"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(rr * .6)}" fill="#ffd0a8"/>`; }
        return svg(lg("crBg", [[0, "#050102"], [.6, "#2a0509"], [1, "#4d0a14"]]) + lg("crSlash", [[0, "#7f0d1d"], [1, "#2b0308"]], 1, 1) + rg("crSmoke", [[0, "#9f1239", .35], [1, "#9f1239", 0]]) + rg("crEm", [[0, "#ff7a45", .9], [1, "#ff2d55", 0]]), s);
      } },
    { id: "glacier", name: "Glacier", line: "Ice blue shards and silver light", accent: "#a8dcff", tint: "#0e2433", glow: "#7dd3fc",
      art() {
        const r = R(37);
        let s = `<rect width="${W}" height="${H}" fill="url(#gBg)"/><rect width="${W}" height="${H}" fill="url(#gGlow)"/>`;
        const shard = (x, w, h, op) => { const t = x + w * (.3 + r() * .4); return `<path d="M${x} ${H}L${f(t)} ${f(H - h)}L${x + w} ${H}Z" fill="url(#gIce)" opacity="${op}"/><path d="M${f(t)} ${f(H - h)}L${f(t + w * .08)} ${H}" stroke="#ffffff" stroke-width="1.5" opacity=".55"/><path d="M${x} ${H}L${f(t)} ${f(H - h)}" stroke="#e0f2fe" stroke-width="1" opacity=".5"/>`; };
        for (let i = 0; i < 16; i++) s += shard(-40 + i * 80 + r() * 30, 90 + r() * 90, 120 + r() * 200, f(.45 + r() * .4));
        for (let i = 0; i < 10; i++) s += shard(-20 + i * 130 + r() * 40, 70 + r() * 60, 60 + r() * 110, .95);
        s += `<path d="M0 118H1200" stroke="url(#gSilver)" stroke-width="1.2" opacity=".7"/>`;
        for (let i = 0; i < 14; i++) s += sparkle(f(r() * W), f(r() * 300), f(3 + r() * 7), "#fff", f(.4 + r() * .5));
        return svg(lg("gBg", [[0, "#0a1824"], [.55, "#1c3a52"], [1, "#4f7f9e"]]) + rg("gGlow", [[0, "#e0f2fe", .35], [1, "#e0f2fe", 0]], .7, 0, .6) + lg("gIce", [[0, "#f0f9ff"], [.4, "#9fd3f5"], [1, "#2b5a7a"]]) + lg("gSilver", [[0, "#fff", 0], [.5, "#f8fafc"], [1, "#fff", 0]], 1, 0), s);
      } },
    { id: "monochrome", name: "Monochrome", line: "Minimal black and white", accent: "#f5f5f5", tint: "#141414", glow: "#a3a3a3",
      art() {
        let s = `<rect width="${W}" height="${H}" fill="#0a0a0a"/>`;
        for (let x = 0; x < 40; x++) for (let y = 0; y < 14; y++) { const t = x / 39, rr = Math.max(0, (t - .35) * 1.6) * 13 * (1 - Math.abs(y - 6.5) / 14); if (rr > .3) s += `<circle cx="${x * 30 + 15}" cy="${y * 30 + 5}" r="${f(rr)}" fill="#f5f5f5"/>`; }
        s += `<circle cx="300" cy="200" r="150" fill="none" stroke="#f5f5f5" stroke-width="1.4"/><circle cx="300" cy="200" r="110" fill="none" stroke="#f5f5f5" stroke-width=".7" opacity=".6"/>`;
        s += `<path d="M0 330H1200" stroke="#f5f5f5" stroke-width="2"/><path d="M0 342H1200" stroke="#f5f5f5" stroke-width=".7" opacity=".5"/><rect x="290" y="0" width="20" height="400" fill="#f5f5f5"/>`;
        return svg("", s);
      } },
    { id: "champagne", name: "Champagne", line: "Black with metallic gold deco", accent: "#e6c27a", tint: "#1a150c", glow: "#c9973f",
      art() {
        const r = R(53);
        let s = `<rect width="${W}" height="${H}" fill="url(#chBg)"/>`;
        for (let i = 0; i < 25; i++) { const a = (-180 + i * 7.5) * Math.PI / 180; s += `<path d="M600 420L${f(600 + 760 * Math.cos(a))} ${f(420 + 760 * Math.sin(a))}" stroke="url(#chGold)" stroke-width="${i % 3 ? .8 : 1.6}" opacity="${i % 3 ? .35 : .7}"/>`; }
        for (let k = 1; k <= 5; k++) s += `<path d="M${600 - k * 70} 420A${k * 70} ${k * 70} 0 0 1 ${600 + k * 70} 420" fill="none" stroke="url(#chGold)" stroke-width="${k === 5 ? 3 : 1.4}" opacity="${.4 + k * .1}"/>`;
        s += `<path d="M0 26H1200M0 34H1200" stroke="url(#chGold)" stroke-width="1.2" opacity=".75"/>`;
        for (let i = 0; i < 46; i++) { const x = r() * W, y = r() * 330, rr = 1.5 + r() * 6; s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rr)}" fill="none" stroke="#f3d98b" stroke-width="1" opacity="${f(.25 + r() * .5)}"/>`; }
        s += sparkle(980, 110, 14, "#fff6dc", .95) + sparkle(220, 90, 9, "#fff6dc", .8);
        return svg(rg("chBg", [[0, "#2a2012"], [.7, "#0c0906"], [1, "#050403"]], .5, 1, .9) + lg("chGold", [[0, "#8a6a2b"], [.3, "#f7e2a8"], [.55, "#c9973f"], [.8, "#fff1c7"], [1, "#a7782f"]], 1, 1), s);
      } },
    { id: "cyber", name: "Cyber", line: "Electric blue grid and neon", accent: "#22d3ee", tint: "#06162e", glow: "#06b6d4",
      art() {
        let s = `<rect width="${W}" height="${H}" fill="url(#cyBg)"/>`;
        s += `<circle cx="880" cy="230" r="120" fill="none" stroke="#ff3df2" stroke-width="10" opacity=".18"/><circle cx="880" cy="230" r="120" fill="none" stroke="#ff7af6" stroke-width="2.5"/><rect x="740" y="230" width="280" height="120" fill="#04102a"/>`;
        const hz = 232, vx = 600;
        for (let i = -16; i <= 16; i++) { const x = vx + i * 90; s += `<path d="M${vx + i * 8} ${hz}L${x} ${H}" stroke="#22d3ee" stroke-width="${i % 4 ? .9 : 1.6}" opacity=".55"/>`; }
        for (let k = 0; k < 9; k++) { const y = hz + Math.pow(k / 8, 1.8) * (H - hz); s += `<path d="M0 ${f(y)}H${W}" stroke="#22d3ee" stroke-width="${1 + k * .15}" opacity="${f(.25 + k * .07)}"/>`; }
        s += `<path d="M0 ${hz}H${W}" stroke="#7df9ff" stroke-width="6" opacity=".18"/><path d="M0 ${hz}H${W}" stroke="#a5f3fc" stroke-width="1.6"/>`;
        const tr = "M40 40H180L210 70H330M60 90H150L170 110H260M40 140H120L140 120H220";
        s += `<path d="${tr}" fill="none" stroke="#22d3ee" stroke-width="6" opacity=".15"/><path d="${tr}" fill="none" stroke="#67e8f9" stroke-width="1.6"/>` + [[330, 70], [260, 110], [220, 120], [40, 40], [60, 90], [40, 140]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#04102a" stroke="#a5f3fc" stroke-width="1.6"/>`).join("");
        return svg(lg("cyBg", [[0, "#010414"], [.58, "#061a3d"], [.585, "#04102a"], [1, "#020818"]]), s);
      } },
  ];
  const cache = new Map();
  A.THEMES = THEMES;
  A.theme = (id) => THEMES.find((t) => t.id === id) || null;
  A.themeURL = (id) => {
    if (!cache.has(id)) cache.set(id, "data:image/svg+xml;charset=utf-8," + encodeURIComponent(A.theme(id).art()));
    return cache.get(id);
  };

  /* The default banner (no theme, no upload): the person's own two colours, a soft light and a fine pattern */
  A.defaultBannerURL = (c1, c2) => {
    const k = c1 + c2;
    if (!cache.has(k)) cache.set(k, "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg(
      lg("dB", [[0, c1], [1, c2]], 1, 1) + rg("dL", [[0, "#fff", .35], [1, "#fff", 0]], .85, -.1, .7) +
      `<pattern id="dP" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="14" cy="14" r="1.3" fill="#fff" opacity=".22"/></pattern>` + lg("dS", [[0, "#000", 0], [1, "#000", .45]]),
      `<rect width="${W}" height="${H}" fill="url(#dB)"/><rect width="${W}" height="${H}" fill="url(#dP)"/><rect width="${W}" height="${H}" fill="url(#dL)"/><rect width="${W}" height="${H}" fill="url(#dS)"/>`)));
    return cache.get(k);
  };

  /* Avatar frames. "default" is today's look (a ring the colour of the page). Each is CSS (cheap) and static. */
  A.FRAMES = [
    { id: "none", name: "No frame" },
    { id: "default", name: "Default" },
    { id: "silver", name: "Minimal silver" },
    { id: "gold", name: "Metallic gold" },
    { id: "neon", name: "Neon" },
    { id: "chrome", name: "Chrome" },
    { id: "carbon", name: "Carbon" },
    { id: "aurora", name: "Aurora" },
    { id: "holo", name: "Holographic" },
  ];

  /* Illustrated pictures, standing in for photos people upload (fictional, drawn here) */
  const mix = (a, b, t) => { const h = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)); const x = h(a), y = h(b); return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join(""); };
  A.face = (o) => {
    const sk = o.skin, hr = o.hair, bg = o.bg, sh = o.shirt;
    const hair = [
      `<path d="M24 44c0-16 11-26 26-26s26 10 26 26c-4-8-12-12-26-12s-22 4-26 12Z" fill="${hr}"/>`,
      `<path d="M23 46c-2-18 12-30 29-28 12 1 22 9 25 22-10-7-20-2-28-10-4 8-14 9-26 16Z" fill="${hr}"/>`,
      [[30, 28], [40, 21], [52, 19], [63, 23], [71, 32], [26, 38], [74, 42]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="${hr}"/>`).join(""),
      `<path d="M22 42c0-17 12-28 28-28s28 11 28 28H22Z" fill="${sh}"/><rect x="20" y="38" width="60" height="8" rx="4" fill="${mix(sh, "#000000", .3)}"/>`,
    ][o.style || 0];
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs>${lg("fb", [[0, mix(bg, "#ffffff", .15)], [1, bg]], 1, 1)}</defs><rect width="100" height="100" fill="url(#fb)"/>
      <path d="M14 104c2-20 17-30 36-30s34 10 36 30" fill="${sh}"/><path d="M42 66h16v10c-3 3-13 3-16 0Z" fill="${mix(sk, "#000000", .12)}"/>
      <circle cx="50" cy="48" r="23" fill="${sk}"/><circle cx="27.5" cy="50" r="4" fill="${sk}"/><circle cx="72.5" cy="50" r="4" fill="${sk}"/>${hair}
      <circle cx="41.5" cy="50" r="2.6" fill="#1c1c1e"/><circle cx="58.5" cy="50" r="2.6" fill="#1c1c1e"/><path d="M43 59c3.5 3.5 10.5 3.5 14 0" fill="none" stroke="#1c1c1e" stroke-width="2.4" stroke-linecap="round"/>
      ${o.glasses ? `<g fill="none" stroke="#1c1c1e" stroke-width="2.2"><circle cx="41.5" cy="50" r="6.5"/><circle cx="58.5" cy="50" r="6.5"/><path d="M48 50h4"/></g>` : ""}</svg>`);
  };
  // An abstract picture (some people use a thing, not a face)
  A.abstract = (kind, c1, c2) => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs>${lg("ab", [[0, c1], [1, c2]], 1, 1)}</defs><rect width="100" height="100" fill="url(#ab)"/>${{
    sneaker: `<path d="M16 64c6 0 12-2 18-9l8 4c6 3 14 4 22 4 10 0 18 3 20 9v4H16Z" fill="#fff"/><path d="M16 72h68v6H16Z" fill="#1c1c1e" opacity=".85"/><path d="M40 58l6 6M48 58l5 6M56 60l4 4" stroke="${c2}" stroke-width="2.4" stroke-linecap="round"/><path d="M60 66c6 0 14 1 18 4" stroke="${c1}" stroke-width="3" fill="none"/>`,
    planet: `<circle cx="50" cy="50" r="22" fill="#fff" opacity=".92"/><ellipse cx="50" cy="52" rx="38" ry="9" fill="none" stroke="#fff" stroke-width="3" transform="rotate(-18 50 52)"/><circle cx="42" cy="44" r="5" fill="${c2}" opacity=".35"/><circle cx="78" cy="22" r="2" fill="#fff"/><circle cx="20" cy="78" r="1.6" fill="#fff"/>`,
    bolt: `<path d="M56 12L28 56h18l-6 32 30-46H52Z" fill="#fff"/>`,
    box: `<path d="M50 18L80 32V68L50 82L20 68V32Z" fill="#fff" opacity=".95"/><path d="M20 32L50 46L80 32M50 46V82" fill="none" stroke="${c2}" stroke-width="3" stroke-linejoin="round"/><path d="M35 25L65 39V52" fill="none" stroke="${c1}" stroke-width="5" stroke-linejoin="round" opacity=".55"/>`,
    peak: `<path d="M8 80L38 34L52 54L62 42L92 80Z" fill="#fff" opacity=".94"/><path d="M38 34L46 46L40 44L34 50L31 45Z" fill="${c2}" opacity=".6"/><circle cx="72" cy="24" r="7" fill="#fff" opacity=".9"/>`,
    sun: `<circle cx="50" cy="58" r="24" fill="#fff" opacity=".95"/><rect x="0" y="62" width="100" height="5" fill="${c2}"/><rect x="0" y="72" width="100" height="4" fill="${c2}"/><rect x="0" y="80" width="100" height="20" fill="${c2}"/>`,
    wave: `<path d="M0 62C14 50 26 50 38 60S62 72 76 58 94 48 100 52V100H0Z" fill="#fff" opacity=".9"/><path d="M0 76C16 66 28 68 40 74S66 84 80 72 96 66 100 68V100H0Z" fill="${c2}" opacity=".7"/><circle cx="70" cy="28" r="9" fill="#fff" opacity=".85"/>`,
  }[kind]}</svg>`);

  /* A photo-like picture drawn on a canvas (a city at dusk), standing in for a photo someone uploaded */
  A.photo = (w, h, seed = 99) => {
    const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"), r = R(seed);
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, "#1b2a6b"); sky.addColorStop(.55, "#c2577a"); sky.addColorStop(1, "#ffb26b"); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(255,236,190,.9)"; g.beginPath(); g.arc(w * .68, h * .64, h * .12, 0, 7); g.fill();
    for (let i = 0; i < w / 5; i++) { g.fillStyle = `rgba(255,255,255,${r() * .6})`; g.fillRect(r() * w, r() * h * .4, 2, 2); }
    for (let layer = 0; layer < 3; layer++) {
      const col = ["#3a2a5c", "#241a3d", "#120c22"][layer];
      for (let x = -40; x < w; x += w / 40 + r() * w / 20) {
        const bw = w / 34 + r() * w / 16, bh = h * (.16 + r() * .34) * (1 - layer * .12) + layer * h * .04;
        g.fillStyle = col; g.fillRect(x, h - bh, bw, bh);
        if (layer === 2) { g.fillStyle = "rgba(255,214,140,.85)"; for (let wy = h - bh + h * .02; wy < h - h * .02; wy += h * .03) for (let wx = x + bw * .12; wx < x + bw * .85; wx += bw * .2) if (r() > .55) g.fillRect(wx, wy, bw * .08, h * .014); }
      }
    }
    return c;
  };
  /* A large sample photo for trying the cropper without your own (a drawn city at dusk, made on a canvas) */
  A.samplePhoto = (kind = "wide") => new Promise((res) => (kind === "wide" ? A.photo(2400, 1600, 99) : A.photo(1800, 1800, 7)).toBlob((b) => res(b), "image/jpeg", .9));
})();

/* North Pole After Dark V4 · store logo presents and month panel touches (mockup only)

   XK.gifts(root, mode)    mode: control | bow | wrap | hat | snow | mix | status
   XK.panels(root, mode)   mode: control | holly | ornament | gold | frost | elf | mix
   XK.giftEvent(root, name)  name: deliver | glint | panelelf | reset

   Everything sits in one <i class="xg"> laid over each logo tile. The logo image is never touched, covered
   in its middle, or replaced. Decorations are chosen from the store name or the order's status, so they are the same
   on every load. The art is drawn once as <symbol>s, so a dressed row adds one small <svg> with a <use> or two.

   Status presents use the app's own statuses (no new ones):
     ordered            gold satin ribbon along two edges and a gold bow
     shipped            the same, with a small sleigh tag, and now and then a golden glint (one tile at a time)
     exchange           cranberry ribbon and a swap tag
     delivered, Fulfilled (stored as "credited")   unwrapped: the logo alone, with a loose gold curl
     failed             plain
   An order you watched while it was open, and that has since become Delivered or Fulfilled, unwraps once (about a
   second) the first time you see it. What has been unwrapped is remembered on this device, so a refresh, a reload or
   the app's 20-second update never plays it again. */
(function () {
  const quiet = (root) => document.documentElement.classList.contains("xv-lock") || /\bxq-(low|paused)\b/.test(root.className);
  const OPEN = ["ordered", "shipped", "exchange"], DONE = ["delivered", "credited"];
  const reduce = () => (XK.reduceMotion != null ? XK.reduceMotion : matchMedia("(prefers-reduced-motion: reduce)").matches);
  const hash = (s) => { let h = 2166136261; for (const c of String(s).toLowerCase()) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const f1 = (n) => Math.round(n * 10) / 10;

  // ---------- the art, drawn once ----------
  const BOW = (g) => `
    <path d="M29 24 C26 30 22 36 17 42 L21.5 40.2 L23.4 43.6 C27 37 30 31 31.5 25.5 Z" fill="url(#${g}T)"/>
    <path d="M35 24 C38 30 42 36 47 42 L42.5 40.2 L40.6 43.6 C37 37 34 31 32.5 25.5 Z" fill="url(#${g}T)"/>
    <path d="M30 20 C25 10 14 3.5 6.5 6.5 C1.5 8.5 1.6 16 6 20 C11 24.5 21 25 30.5 22.5 Z" fill="url(#${g}L)"/>
    <path d="M30 20.6 C23 15.5 15 12.5 9.5 13.6 C12.5 18 20.5 21.4 30.2 22 Z" fill="url(#${g}S)"/>
    <path d="M7 8.4 C12 6.2 20 9 26 15" stroke="url(#${g}H)" stroke-width="1.8" stroke-linecap="round" fill="none"/>
    <path d="M34 20 C39 10 50 3.5 57.5 6.5 C62.5 8.5 62.4 16 58 20 C53 24.5 43 25 33.5 22.5 Z" fill="url(#${g}R)"/>
    <path d="M34 20.6 C41 15.5 49 12.5 54.5 13.6 C51.5 18 43.5 21.4 33.8 22 Z" fill="url(#${g}S)"/>
    <path d="M27.2 16.5 C29 14.8 35 14.8 36.8 16.5 C38 20 37.6 24.4 36.2 26.4 C34 27.6 30 27.6 27.8 26.4 C26.4 24.4 26 20 27.2 16.5 Z" fill="url(#${g}K)"/>
    <path d="M29.2 16.6 C30.6 15.9 32.2 15.9 33.4 16.3" stroke="#fffaf0" stroke-width="1.3" stroke-linecap="round" opacity=".85" fill="none"/>`;
  const bowGrads = (g, c) => `
    <linearGradient id="${g}L" x1="1" y1=".6" x2="0" y2=".2"><stop offset="0" stop-color="${c[3]}"/><stop offset=".35" stop-color="${c[2]}"/><stop offset=".7" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[0]}"/></linearGradient>
    <linearGradient id="${g}R" x1="0" y1=".6" x2="1" y2=".2"><stop offset="0" stop-color="${c[3]}"/><stop offset=".35" stop-color="${c[2]}"/><stop offset=".75" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient>
    <linearGradient id="${g}T" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c[1]}"/><stop offset=".5" stop-color="${c[2]}"/><stop offset="1" stop-color="${c[3]}"/></linearGradient>
    <linearGradient id="${g}S" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c[3]}" stop-opacity=".7"/><stop offset="1" stop-color="${c[3]}" stop-opacity=".2"/></linearGradient>
    <linearGradient id="${g}H" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${c[0]}" stop-opacity=".2"/><stop offset=".5" stop-color="${c[0]}"/><stop offset="1" stop-color="${c[0]}" stop-opacity=".1"/></linearGradient>
    <radialGradient id="${g}K" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="${c[0]}"/><stop offset=".6" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></radialGradient>`;
  // satin across its width: dark selvedge, a soft sheen off-centre, dark selvedge
  const satin = (id, c, vertical) => `<linearGradient id="${id}" x1="0" y1="0" x2="${vertical ? 1 : 0}" y2="${vertical ? 0 : 1}">
    <stop offset="0" stop-color="${c[3]}"/><stop offset=".22" stop-color="${c[2]}"/><stop offset=".42" stop-color="${c[0]}"/><stop offset=".62" stop-color="${c[1]}"/><stop offset=".86" stop-color="${c[2]}"/><stop offset="1" stop-color="${c[3]}"/></linearGradient>`;
  const GOLD = ["#fbf0d4", "#e2c58b", "#b99350", "#6e5026"], CRAN = ["#f08a98", "#c73a50", "#8e1a2e", "#4f0c19"];

  // Ribbons along the top and right edges (off-centre, so the middle of the logo stays clear), clipped to the tile.
  const wrapSym = (id, rib, bow) => `<symbol id="${id}" viewBox="0 0 44 44" overflow="visible">
      <g clip-path="url(#xgClip)">
        <path d="M37.7 0 V44 M0 7.4 H44" stroke="#0b1020" stroke-opacity=".2" stroke-width="1" fill="none"/>
        <rect class="xg-rv" x="38.2" y="-1" width="2.8" height="46" fill="url(#${rib}V)"/>
        <rect class="xg-rh" x="-1" y="3.8" width="46" height="2.8" fill="url(#${rib}H)"/>
        <path d="M38.2 0 V44 M0 3.8 H44" stroke="#fff6dd" stroke-opacity=".35" stroke-width=".45" fill="none"/>
      </g>
      <ellipse cx="39.6" cy="8.4" rx="8.5" ry="3.2" fill="#0b1020" opacity=".22"/>
      <use class="xg-b" href="#${bow}" x="29" y="-1.8" width="21" height="14.4"/>
    </symbol>`;

  const DEFS = `<svg id="xg-defs" width="0" height="0" style="position:absolute;width:0;height:0" aria-hidden="true" focusable="false"><defs>
    <clipPath id="xgClip"><rect width="44" height="44" rx="12"/></clipPath>
    ${bowGrads("xgG", GOLD)}${bowGrads("xgC", CRAN)}
    ${satin("xgGoldV", GOLD, true)}${satin("xgGoldH", GOLD, false)}${satin("xgCranV", CRAN, true)}${satin("xgCranH", CRAN, false)}
    <linearGradient id="xgHat" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e0485d"/><stop offset=".45" stop-color="#b3263c"/><stop offset="1" stop-color="#6a1020"/></linearGradient>
    <linearGradient id="xgFur" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf8"/><stop offset=".6" stop-color="#efe8db"/><stop offset="1" stop-color="#b9c4d8"/></linearGradient>
    <radialGradient id="xgPom" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#eee8de"/><stop offset="1" stop-color="#aab6cc"/></radialGradient>
    <linearGradient id="xgLeaf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4f8a58"/><stop offset=".55" stop-color="#25553a"/><stop offset="1" stop-color="#123222"/></linearGradient>
    <radialGradient id="xgBerry" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#ff8a95"/><stop offset=".45" stop-color="#cf2c40"/><stop offset="1" stop-color="#6e0f1d"/></radialGradient>
    <linearGradient id="xgTag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf4e4"/><stop offset="1" stop-color="#e3d3b2"/></linearGradient>
    <linearGradient id="xgSnow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".7" stop-color="#f2f6fc"/><stop offset="1" stop-color="#d6e0ef"/></linearGradient>
    <radialGradient id="xgSpark"><stop offset="0" stop-color="#fffbe9"/><stop offset=".35" stop-color="#f3d998" stop-opacity=".9"/><stop offset="1" stop-color="#d6b674" stop-opacity="0"/></radialGradient>

    <symbol id="xg-bowG" viewBox="0 0 64 44" overflow="visible">${BOW("xgG")}</symbol>
    <symbol id="xg-bowC" viewBox="0 0 64 44" overflow="visible">${BOW("xgC")}</symbol>
    ${wrapSym("xg-wrapG", "xgGold", "xg-bowG")}
    ${wrapSym("xg-wrapC", "xgCran", "xg-bowG")}

    <symbol id="xg-hat" viewBox="0 0 34 28" overflow="visible">
      <ellipse cx="15" cy="21" rx="12" ry="2.6" fill="#0b1020" opacity=".25"/>
      <path d="M5.5 18.5 C7 10.5 12 4.8 18.6 4 C24 3.4 28 6.4 29.4 11.8 C27.4 9.6 24.6 9.2 22.8 10.6 C23.4 12.8 23.8 14.8 24 16.6 Z" fill="url(#xgHat)"/>
      <path d="M8.2 16.6 C9.8 10.6 13.4 6.6 18.2 5.6" stroke="#ff9aa6" stroke-width="1.1" stroke-linecap="round" opacity=".55" fill="none"/>
      <path d="M22.8 10.6 C23.4 12.8 23.8 14.8 24 16.6 L20.6 17.2 C21 14.6 21.6 12.4 22.8 10.6 Z" fill="#4c0a16" opacity=".45"/>
      <path d="M3.4 19.4 C3 16.6 5.6 15.4 8.4 15.6 C11 14.2 14 14.6 16.4 14 C19 13.2 22.2 13.4 24.6 14.4 C27 15 27.6 17.6 26.2 19.2 C24.6 21 21.8 20.6 19.4 21 C16.4 21.6 13.4 21.4 10.4 21.8 C7.6 22.2 4.2 22 3.4 19.4 Z" fill="url(#xgFur)"/>
      <path d="M5 17.2 C8 16.4 12 16 15.6 15.4 M17.4 15 C20 14.6 22.6 14.8 24.6 15.6" stroke="#fff" stroke-width=".9" stroke-linecap="round" opacity=".9" fill="none"/>
      <circle cx="29.6" cy="13.4" r="3.4" fill="url(#xgPom)"/>
      <circle cx="28.6" cy="12.2" r="1" fill="#fff" opacity=".9"/>
    </symbol>

    <symbol id="xg-holly" viewBox="0 0 28 20" overflow="visible">
      <ellipse cx="13" cy="14" rx="10" ry="2.6" fill="#0b1020" opacity=".25"/>
      <path d="M13 10 C11.6 8.6 9.6 9.4 8.6 8 C7.4 8.8 5.6 8.4 4.8 7 C4 8.2 2.2 8.4 1 7.8 C2 6.4 1.6 4.6 2.4 3.8 C3.4 4.2 5 3.6 5.6 2.4 C6.8 3.4 8.6 3 9.6 4 C10.4 5.4 12 6 13 10 Z" fill="url(#xgLeaf)"/>
      <path d="M13 10 C10 7.4 6 5.6 2.4 5.2" stroke="#9cc79a" stroke-width=".6" opacity=".6" fill="none"/>
      <path d="M14 10 C15.6 8.4 17.4 9.4 18.6 8 C19.6 9 21.6 8.6 22.4 7.4 C23.2 8.6 25 8.8 26.4 8.4 C25.4 7 25.8 5.2 25 4.2 C24 4.6 22.2 4 21.8 2.8 C20.4 3.8 18.6 3.4 17.6 4.4 C16.8 5.8 15.2 6.4 14 10 Z" fill="url(#xgLeaf)"/>
      <path d="M14 10 C17 7.4 21.4 5.8 25 5.4" stroke="#9cc79a" stroke-width=".6" opacity=".6" fill="none"/>
      <circle cx="11.4" cy="11.4" r="2.6" fill="url(#xgBerry)"/><circle cx="15.6" cy="11.8" r="2.5" fill="url(#xgBerry)"/><circle cx="13.6" cy="8.6" r="2.4" fill="url(#xgBerry)"/>
      <circle cx="10.7" cy="10.6" r=".7" fill="#fff" opacity=".85"/><circle cx="14.9" cy="11" r=".7" fill="#fff" opacity=".85"/><circle cx="12.9" cy="7.8" r=".65" fill="#fff" opacity=".85"/>
    </symbol>

    <symbol id="xg-tag" viewBox="0 0 20 14" overflow="visible">
      <path d="M1.5 3 L5.5 .6 H18 C18.8 .6 19.4 1.2 19.4 2 V11.4 C19.4 12.2 18.8 12.8 18 12.8 H5.5 L1.5 10.4 Z" fill="#0b1020" opacity=".25" transform="translate(.6 1)"/>
      <path d="M1.5 3 L5.5 .6 H18 C18.8 .6 19.4 1.2 19.4 2 V11.4 C19.4 12.2 18.8 12.8 18 12.8 H5.5 L1.5 10.4 Z" fill="url(#xgTag)" stroke="#a58852" stroke-width=".5"/>
      <circle cx="5" cy="6.7" r="1.1" fill="#7a6036"/><circle cx="5" cy="6.7" r=".55" fill="#2a2a32"/>
    </symbol>
    <symbol id="xg-tagStar" viewBox="0 0 20 14" overflow="visible"><use href="#xg-tag"/>
      <path d="M12.6 3.2 L13.5 5.6 L16 5.7 L14 7.2 L14.7 9.7 L12.6 8.3 L10.5 9.7 L11.2 7.2 L9.2 5.7 L11.7 5.6 Z" fill="#c99d4e"/></symbol>
    <symbol id="xg-tagSleigh" viewBox="0 0 20 14" overflow="visible"><use href="#xg-tag"/>
      <path d="M8.6 5 H14.6 L15.6 8.2 H9.6 Z" fill="#b3263c"/><path d="M8.4 9.6 H16.4 C17.4 9.6 17.6 8.6 17 8" stroke="#8e6a2c" stroke-width=".8" fill="none" stroke-linecap="round"/>
      <rect x="10.4" y="3.6" width="2.6" height="1.6" rx=".3" fill="#c99d4e"/></symbol>
    <symbol id="xg-tagSwap" viewBox="0 0 20 14" overflow="visible"><use href="#xg-tag"/>
      <path d="M9 5.4 H16 L14.4 3.8 M16.2 8.6 H9.2 L10.8 10.2" stroke="#b3263c" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></symbol>

    <symbol id="xg-curl" viewBox="0 0 16 14" overflow="visible">
      <path d="M1 12 C4 12.6 6.4 10.6 6 8.2 C5.6 6 3 6.2 3.4 8.2 C3.8 10.4 7.6 10.6 9.6 8.4 C11.6 6.2 10.8 3 13.6 1.6" stroke="url(#xgGoldV)" stroke-width="2" stroke-linecap="round" fill="none"/>
      <path d="M1.6 11.4 C4.2 11.8 5.8 10.4 5.6 8.6 M9.8 7.6 C11.2 5.6 11.4 3.4 13.4 2.2" stroke="#fff6dd" stroke-width=".5" opacity=".6" fill="none" stroke-linecap="round"/>
    </symbol>

    <symbol id="xg-spark" viewBox="-6 -6 12 12" overflow="visible">
      <circle r="4.6" fill="url(#xgSpark)"/><path d="M0 -6 L.9 -.9 L6 0 L.9 .9 L0 6 L-.9 .9 L-6 0 L-.9 -.9 Z" fill="#fff7dc"/></symbol>

    <symbol id="xg-orn" viewBox="0 0 14 22" overflow="visible">
      <path d="M7 0 V6" stroke="#d6b674" stroke-width=".7"/>
      <rect x="5.2" y="5.6" width="3.6" height="2.4" rx=".6" fill="#c9a764"/><path d="M5.2 6.4 H8.8" stroke="#fbf0d4" stroke-width=".5"/>
      <circle cx="7" cy="14" r="6.4" fill="currentColor"/>
      <circle cx="7" cy="14" r="6.4" fill="url(#xgOrnShade)"/>
      <path d="M1.2 13.2 C3.6 14.6 10.4 14.6 12.8 13.2" stroke="#f3dfae" stroke-width=".6" opacity=".7" fill="none"/>
      <ellipse cx="4.8" cy="11.4" rx="1.6" ry="2.4" transform="rotate(30 4.8 11.4)" fill="#fff" opacity=".55"/>
    </symbol>
    <radialGradient id="xgOrnShade" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".25"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
  </defs></svg>`;
  function defs() { if (!document.getElementById("xg-defs")) document.body.insertAdjacentHTML("afterbegin", DEFS); }

  // Snow on top of the tile: generated per store (so each looks gathered, not stamped), cached by store.
  const snowCache = new Map();
  function snowCap(name) {
    if (snowCache.has(name)) return snowCache.get(name);
    let s = hash(name) || 1; const r = () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) >>> 0) % 10000) / 10000;
    // the tile's top edge, rounded corners included
    const lip = (x) => (x < 12 ? 12 - Math.sqrt(Math.max(0, 144 - (12 - x) ** 2)) : x > 32 ? 12 - Math.sqrt(Math.max(0, 144 - (x - 32) ** 2)) : 0);
    // snow lies on part of the top, in two or three soft mounds that thin out at the ends
    const a = 2 + r() * 7, b = 33 + r() * 9, mounds = [];
    const k = 2 + Math.floor(r() * 2);
    for (let i = 0; i < k; i++) mounds.push([a + (b - a) * ((i + 0.5) / k) + (r() - 0.5) * 6, 2.4 + r() * 2.2, 3.6 + r() * 3.6]);
    const h = (x) => { const t = Math.min(1, (x - a) / 4, (b - x) / 4); return Math.max(0, t) * (1.1 + mounds.reduce((m, [c, hh, w]) => m + hh * Math.exp(-((x - c) ** 2) / (2 * w * w)), 0)); };
    const xs = []; for (let x = a; x < b; x += 1.5) xs.push(x); xs.push(b);
    const drip = a + 4 + r() * (b - a - 8);
    const under = (x) => lip(x) + 0.7 + Math.max(0, 1.8 - Math.abs(x - drip) * 0.9);
    const top = xs.map((x) => [x, lip(x) - h(x)]);
    let d = `M${f1(a)} ${f1(lip(a) + 0.3)}`;
    top.forEach(([x, y]) => { d += ` L${f1(x)} ${f1(y)}`; });
    for (let i = xs.length - 1; i >= 0; i--) d += ` L${f1(xs[i])} ${f1(under(xs[i]))}`;
    d += " Z";
    const shade = xs.map((x) => `${f1(x)} ${f1(lip(x) - h(x) * 0.12)}`).join(" L") + " " + [...xs].reverse().map((x) => `L${f1(x)} ${f1(under(x))}`).join(" ");
    const hi = top.filter((_, i) => i > 1 && i < top.length - 2).map(([x, y]) => `${f1(x)} ${f1(y + 0.45)}`).join(" L");
    const glints = [0, 1].map(() => { const x = a + 3 + r() * (b - a - 6); return `<circle cx="${f1(x)}" cy="${f1(lip(x) - h(x) + 0.7)}" r=".42" fill="#fff"/>`; }).join("");
    const svg = `<path d="M${f1(a + 1)} ${f1(lip(a + 1) + 1.6)} Q${f1((a + b) / 2)} 3.4 ${f1(b - 1)} ${f1(lip(b - 1) + 1.6)}" stroke="#0b1020" stroke-opacity=".07" stroke-width="1.4" fill="none"/>
      <path d="${d}" fill="url(#xgSnow)"/><path d="M${shade} Z" fill="#9fb2d2" opacity=".55"/>
      <path d="M${hi}" stroke="#fff" stroke-width=".6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>${glints}`;
    snowCache.set(name, svg);
    return svg;
  }

  // ---------- one tile ----------
  const use = (id, x, y, w, h, extra = "") => `<use href="#${id}" x="${x}" y="${y}" width="${w}" height="${h}"${extra}/>`;
  const PIECE = {
    bowG: () => `<ellipse cx="39" cy="6" rx="9" ry="3.2" fill="#0b1020" opacity=".22"/>` + use("xg-bowG", 28.4, -3.6, 22, 15.1, ` class="xg-b"`),
    bowC: () => `<ellipse cx="39" cy="6" rx="9" ry="3.2" fill="#0b1020" opacity=".22"/>` + use("xg-bowC", 28.4, -3.6, 22, 15.1, ` class="xg-b"`),
    wrapG: () => use("xg-wrapG", 0, 0, 44, 44),
    wrapC: () => use("xg-wrapC", 0, 0, 44, 44),
    hat: () => use("xg-hat", -5.6, -8.6, 28, 23, ` transform="rotate(-22 6 2)"`),
    holly: () => use("xg-holly", -6, -7, 22, 15.7, ` transform="rotate(-14 4 1)"`),
    tag: () => `<path d="M40 30 C43.5 31.5 45 33 45.6 35.4" stroke="#b99350" stroke-width=".7" fill="none"/>` + use("xg-tagStar", 41.6, 32.2, 13, 9.1, ` transform="rotate(22 42 34)"`),
    snow: (name) => snowCap(name),
    curl: () => use("xg-curl", 34, 36.4, 13, 11.4),
  };
  // the delivery tag hangs from the bow on a gold thread
  const hangTag = (sym) => `<path d="M40.6 8.6 C43.4 12.6 44.8 16.4 44.4 20.6" stroke="#b99350" stroke-width=".7" fill="none"/>` + use(sym, 40.6, 19.4, 13, 9.1, ` transform="rotate(64 41 21)"`);
  const MIX = ["bowG", "bowG", "bowC", "hat", "snow", "holly", "tag"];

  function pick(mode, name, status) {
    if (mode === "bow") return ["bowG"];
    if (mode === "wrap") return ["wrapG"];
    if (mode === "hat") return ["hat"];
    if (mode === "snow") return ["snow"];
    if (mode === "mix") return [MIX[hash(name) % MIX.length]];
    if (mode === "status") {
      if (status === "ordered") return ["wrapG"];
      if (status === "shipped") return ["wrapG", "ship"];
      if (status === "exchange") return ["wrapC", "swap"];
      if (DONE.includes(status)) return ["curl"];
      return [];
    }
    return [];
  }
  function art(keys, name) {
    return keys.map((k) => k === "ship" ? hangTag("xg-tagSleigh") : k === "swap" ? hangTag("xg-tagSwap") : PIECE[k](name)).join("");
  }

  // ---------- what this device has already unwrapped ----------
  const key = () => XK.presentsKey || "xk-presents";
  let mem = null;
  function memory() {
    if (mem) return mem;
    let raw = null; try { raw = JSON.parse(localStorage.getItem(key())); } catch (e) {}
    mem = raw && raw.open ? { open: new Set(raw.open), done: new Set(raw.done), first: false } : { open: new Set(), done: new Set(), first: true };
    return mem;
  }
  function save() {
    const m = memory(); m.first = false;
    // keep it small: the last 400 of each is far more than five friends will have open or finish in a season
    const cut = (s) => [...s].slice(-400);
    try { localStorage.setItem(key(), JSON.stringify({ open: cut(m.open), done: cut(m.done) })); } catch (e) {}
  }
  const playing = new Map(); // order id -> when its unwrap started (survives a redraw mid-animation)

  // ---------- dress the list ----------
  function dress(root) {
    const mode = root.__xgMode || "control";
    if (mode === "control") return;
    const m = memory(); let dirty = false;
    root.querySelectorAll("#list .row").forEach((row) => {
      const tile = row.querySelector(".mono"); if (!tile) return;
      const id = row.dataset.id, status = row.querySelector(".pill")?.dataset.s || "", name = row.querySelector(".name")?.textContent || "";
      const was = tile.querySelector(":scope > .xg");
      const sig = mode + ":" + status;
      if (was && was.dataset.sig === sig) return;
      if (was) was.remove();
      let keys = pick(mode, name, status), anim = "";
      if (mode === "status" || true) {
        if (OPEN.includes(status) && !m.open.has(id)) { m.open.add(id); m.done.delete(id); dirty = true; }
        if (DONE.includes(status) && !m.done.has(id)) {
          if (m.open.has(id) && !m.first) { playing.set(id, performance.now()); }
          m.done.add(id); m.open.delete(id); dirty = true;
        }
      }
      if (mode === "status" && playing.has(id)) {
        const t = performance.now() - playing.get(id);
        if (t < 1600) anim = unwrapArt(row, -t); else playing.delete(id);
      }
      tile.classList.add("xg-host");
      tile.insertAdjacentHTML("beforeend", `<i class="xg${anim ? " xg-unwrapping" : ""}" data-sig="${sig}" aria-hidden="true"><svg viewBox="0 0 44 44" overflow="visible">${anim || art(keys, name)}</svg></i>`);
      if (anim) setTimeout(() => { playing.delete(id); const x = tile.querySelector(":scope > .xg.xg-unwrapping"); if (x) { x.dataset.sig = ""; dress(root); } }, 1700 - (performance.now() - playing.get(id) || 0));
    });
    if (dirty) save();
  }

  // ---------- the unwrap: ~1s. The bow springs loose, the ribbons run back off the tile, sparkles bloom and fade ----------
  function unwrapArt(row, off) {
    const status = "x", d = (ms) => `style="animation-delay:${Math.round(ms + off)}ms"`;
    if (reduce()) {
      return `<rect class="xg-ring-still" x="-2" y="-2" width="48" height="48" rx="14" fill="none" stroke="#e6cf9c" stroke-width="1.6" ${d(0)}/>` + use("xg-curl", 34, 36.4, 13, 11.4, ` class="xg-in" ${d(500)}`);
    }
    let sp = "";
    const pts = [[-4, 6, 0], [47, 18, 90], [8, 47, 160], [40, -4, 60], [-5, 34, 210], [26, -6, 120], [49, 40, 260]];
    pts.forEach(([x, y, t], i) => { sp += `<g transform="translate(${x} ${y})"><use class="xg-sp" href="#xg-spark" x="-${3 + (i % 3)}" y="-${3 + (i % 3)}" width="${6 + (i % 3) * 2}" height="${6 + (i % 3) * 2}" ${d(280 + t)}/></g>`; });
    const dots = [[-10, -6], [12, -12], [-12, 10], [14, 8], [2, -14], [-4, 13]].map(([dx, dy], i) =>
      `<circle class="xg-dot" cx="22" cy="22" r="${i % 2 ? 0.9 : 1.2}" fill="#f3d998" style="--dx:${dx * 2.2}px;--dy:${dy * 2.2}px;animation-delay:${Math.round(300 + i * 35 + off)}ms"/>`).join("");
    return `<rect class="xg-ring" x="0" y="0" width="44" height="44" rx="12" fill="none" stroke="#f0d79a" stroke-width=".8" ${d(320)}/>
      <g clip-path="url(#xgClip)">
        <rect class="xg-rv xg-go-v" x="38.2" y="-1" width="2.8" height="46" fill="url(#xgGoldV)" ${d(140)}/>
        <rect class="xg-rh xg-go-h" x="-1" y="3.8" width="46" height="2.8" fill="url(#xgGoldH)" ${d(200)}/>
      </g>
      <g class="xg-pop" ${d(0)}>${use("xg-bowG", 29, -1.8, 21, 14.4)}</g>
      ${dots}${sp}${use("xg-curl", 34, 36.4, 13, 11.4, ` class="xg-in" ${d(760)}`)}`;
  }

  function floatGift(tile) {
    if (reduce() || !floatOn) return;
    const r = tile.getBoundingClientRect(), g = document.createElement("i");
    g.className = "xg-float"; g.setAttribute("aria-hidden", "true");
    g.style.left = Math.round(r.left + r.width / 2 - 9) + "px"; g.style.top = Math.round(r.top - 6) + "px";
    g.innerHTML = `<svg viewBox="0 0 20 20" width="18" height="18"><rect x="2" y="7" width="16" height="12" rx="2" fill="#7a1428"/><rect x="2" y="7" width="16" height="12" rx="2" fill="url(#xgGoldV)" opacity=".0"/><rect x="8.4" y="7" width="3.2" height="12" fill="url(#xgGoldV)"/><rect x="1" y="5" width="18" height="4" rx="1.2" fill="#9e2238"/><rect x="8.4" y="5" width="3.2" height="4" fill="url(#xgGoldV)"/>${use("xg-bowG", 3.5, -1.2, 13, 9)}</svg>`;
    document.body.appendChild(g);
    setTimeout(() => g.remove(), 2200);
  }
  let floatOn = true;

  // ---------- an occasional glint on a shipped present (one tile, on an uneven clock, only while visible) ----------
  function glint(root, force) {
    const tiles = [...root.querySelectorAll('#list .row .pill[data-s="shipped"]')].map((p) => p.closest(".row").querySelector(".xg svg")).filter(Boolean);
    const vis = tiles.filter((s) => { const b = s.getBoundingClientRect(); return b.bottom > 0 && b.top < innerHeight; });
    const list = vis.length ? vis : force ? tiles : [];
    if (!list.length) return false;
    const svg = list[Math.floor(Math.random() * list.length)];
    svg.insertAdjacentHTML("beforeend", `<g class="xg-glint"><use class="xg-sp" href="#xg-spark" x="35" y="0.5" width="9" height="9"/><rect class="xg-sheen" x="38.2" y="0" width="2.8" height="10" fill="#fffbe9" clip-path="url(#xgClip)"/></g>`);
    if (force && svg.getBoundingClientRect().top > innerHeight) svg.scrollIntoView({ block: "center", behavior: "smooth" });
    setTimeout(() => svg.querySelector(".xg-glint")?.remove(), 1400);
    return true;
  }
  function glintClock(root) {
    clearTimeout(root.__xgGlint);
    const next = () => { root.__xgGlint = setTimeout(() => { if (!document.hidden && root.__xgMode === "status" && !reduce() && !quiet(root)) glint(root); next(); }, 9000 + Math.random() * 7000); };
    next();
  }

  XK.gifts = function (root, mode) {
    defs();
    root.__xgMode = mode;
    root.classList.toggle("xg-on", mode !== "control");
    root.querySelectorAll("#list .xg").forEach((x) => x.remove());
    dress(root);
    if (!root.__xgObs) {
      const list = root.querySelector("#list");
      // runs before paint, so a redrawn list never shows bare logos between the app's update and the decoration
      root.__xgObs = new MutationObserver(() => { dress(root); panelsDress(root); root.__xgObs.takeRecords(); });
      if (list) root.__xgObs.observe(list, { childList: true });
    }
    glintClock(root);
  };

  // ---------- month panels ----------
  const ORN = ["#b3263c", "#c99d4e", "#2c4f86", "#2f6b47", "#8e1a2e", "#d9b25f"];
  function panelsDress(root) {
    const mode = root.__xpMode || "control";
    const heads = [...root.querySelectorAll("#list .group-head")];
    heads.forEach((h, i) => {
      const g = h.nextElementSibling; if (!g || !g.classList.contains("group")) return;
      if (g.dataset.xp === mode) return;
      g.querySelectorAll(":scope > .xp").forEach((x) => x.remove()); h.querySelectorAll(".xp").forEach((x) => x.remove());
      g.dataset.xp = mode; h.dataset.xp = mode;
      const label = h.querySelector("h2")?.textContent || "";
      const holly = (mode === "holly" && i % 2 === 0) || (mode === "mix" && i === 0);
      if (holly) g.insertAdjacentHTML("beforeend", `<i class="xp xp-holly ${i % 4 === 2 ? "xp-r" : "xp-l"}" aria-hidden="true"><svg viewBox="0 0 28 20" width="44" height="31"><use href="#xg-holly"/></svg></i>`);
      if (mode === "ornament" || mode === "mix") {
        const c = ORN[hash(label) % ORN.length];
        h.querySelector("h2")?.insertAdjacentHTML("beforeend", `<i class="xp xp-orn" style="color:${c}" aria-hidden="true"><svg viewBox="0 0 14 22" width="12" height="19"><use href="#xg-orn"/></svg></i>`);
      }
      if (mode === "gold" || mode === "mix") g.insertAdjacentHTML("beforeend", `<i class="xp xp-gold" aria-hidden="true"></i>`);
      if (mode === "frost") g.insertAdjacentHTML("beforeend", `<i class="xp xp-crys" aria-hidden="true">${crystals(hash(label))}</i>`);
    });
  }
  function crystals(seed) {
    let s = seed || 7; const r = () => ((s = Math.imul(s ^ (s >>> 13), 1274126177) >>> 0) % 1000) / 1000;
    const flake = (x, y, R, a0) => { let d = ""; for (let k = 0; k < 6; k++) { const a = a0 + (k * Math.PI) / 3, ex = x + Math.cos(a) * R, ey = y + Math.sin(a) * R; d += `M${f1(x)} ${f1(y)} L${f1(ex)} ${f1(ey)} `; const bx = x + Math.cos(a) * R * 0.55, by = y + Math.sin(a) * R * 0.55; [-0.7, 0.7].forEach((t) => { d += `M${f1(bx)} ${f1(by)} l${f1(Math.cos(a + t) * R * 0.32)} ${f1(Math.sin(a + t) * R * 0.32)} `; }); } return d; };
    let d = flake(12, 50, 7, r()) + flake(26, 58, 4.4, r()) + flake(6, 34, 3.4, r());
    return `<svg viewBox="0 0 64 64" width="64" height="64"><path d="${d}" stroke="#e8f0fb" stroke-width=".7" stroke-linecap="round" fill="none" opacity=".5"/><path d="M0 64 Q2 40 0 22 M0 64 Q24 62 44 64" stroke="#e8f0fb" stroke-width="1.2" opacity=".16" fill="none"/></svg>`;
  }
  // the elf: rarely, over one panel's top edge, for a few seconds
  function panelElf(root) {
    const gs = [...root.querySelectorAll("#list .group")].filter((g) => { const b = g.getBoundingClientRect(); return b.top > 60 && b.top < innerHeight - 120; });
    const g = gs[0] || root.querySelector("#list .group"); if (!g || g.querySelector(".xp-elf")) return;
    const peek = root.querySelector(".n-peek");
    const svg = peek ? peek.innerHTML : "";
    g.insertAdjacentHTML("beforeend", `<i class="xp xp-elf" aria-hidden="true"><span class="xp-elf-in">${svg}</span><span class="xp-hands"><b></b><b></b></span></i>`);
    const el = g.querySelector(".xp-elf");
    if (reduce()) el.classList.add("still");
    setTimeout(() => el.remove(), reduce() ? 3000 : 5200);
  }
  function elfClock(root) {
    clearTimeout(root.__xpElf);
    const next = () => { root.__xpElf = setTimeout(() => { if (!document.hidden && ["elf", "mix"].includes(root.__xpMode) && !quiet(root)) panelElf(root); next(); }, 45000 + Math.random() * 75000); };
    next();
  }
  XK.panels = function (root, mode) {
    defs();
    root.__xpMode = mode;
    root.classList.toggle("xp-on", mode !== "control");
    root.classList.toggle("xp-goldmode", mode === "gold" || mode === "mix");
    root.querySelectorAll("#list .xp").forEach((x) => x.remove());
    root.querySelectorAll("#list [data-xp]").forEach((x) => delete x.dataset.xp);
    panelsDress(root);
    if (!root.__xgObs) XK.gifts(root, root.__xgMode || "control");
    elfClock(root);
  };

  // ---------- developer triggers ----------
  XK.giftEvent = function (root, name, arg) {
    if (name === "glint") return glint(root, true);
    if (name === "panelelf") return panelElf(root);
    if (name === "float") { floatOn = !!arg; return; }
    if (name === "deliver") {
      // the prototype's data shim turns one open order into Delivered and redraws, as the 20-second update would
      if (window.__xkDemo) return window.__xkDemo.deliver(arg);
    }
    if (name === "reset") { try { localStorage.removeItem(key()); } catch (e) {} mem = null; }
  };
  // when the shim (or, later, the real refresh) changes a row's status, the observer above sees the redraw;
  // after an unwrap starts, float the little gift toward the village
  const _set = playing.set.bind(playing);
  playing.set = (id, t) => { _set(id, t); requestAnimationFrame(() => { const row = document.querySelector(`#list .row[data-id="${id}"] .mono`); if (row) floatGift(row); }); return playing; };
})();

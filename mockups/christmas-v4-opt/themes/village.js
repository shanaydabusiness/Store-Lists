/* North Pole After Dark · V4 · the explorable village (mockup only).
   The dashboard keeps its village header. "Explore the village" (or a tap on the workshop) opens the same village
   full screen: the camera starts exactly where the header's workshop was and moves in, so it feels like stepping
   closer into the picture rather than opening a new page. The world is wider than the header: the header's main
   street sits in the middle, with new districts on both sides and a lane of friends' houses in the foreground.
   Drag or swipe to look around, pinch or scroll to zoom, tap anything to interact. Read-only, mock data only.
   Exposes XK.village.open(root, {from}) / .close() and wires the dashboard entry points. */
(function () {
  const { rng, f1, f2 } = XK, N = XK.night, NP = () => XK._npad;
  const WW = 4400, WH = 1020, BG = 572, G = 640, T = 666, FG = 872;
  const Z = 1.45; // main-street scale (the header used about 1.15)
  const OPEN = ["ordered", "shipped", "exchange"], DONE = ["delivered", "credited"];
  const STATUS = { ordered: ["Ordered", "#a1a1a6"], shipped: ["Shipped", "#409cff"], delivered: ["Delivered", "#30d158"], exchange: ["Exchange", "#ffb340"], credited: ["Fulfilled", "#b48cff"], failed: ["Failed", "#ff6961"] };
  const HOUSE = { Abram: ["aframe", "#8f2a3a", "#661c2a", "The A-frame"], Alex: ["saltbox", "#2f6650", "#1f4838", "The saltbox"], Jaxon: ["log", "#2f4b74", "#1f3558", "The log cabin"], Preston: ["victorian", "#6e2230", "#4e1622", "The Victorian"], Isaac: ["cottage", "#3c6670", "#2a4a52", "The cottage"] };
  const STYLES = Object.values(HOUSE);
  const FRIEND_X = [520, 1060, 1600, 2780, 3330];
  // the header's main street, mapped into the middle of the world (same order, same spacing ratios)
  const M = (f) => 2000 + (f - 0.57) * 1800;
  const money = (n) => "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- data ----------
  let STATE = null;
  function loadState() {
    if (STATE) return Promise.resolve(STATE);
    return fetch("/api/state").then((r) => r.json()).then((s) => (STATE = s)).catch(() => (STATE = { people: [], orders: [] }));
  }
  function friends(state) {
    const ppl = state.people || [];
    return ppl.slice(0, 5).map((p, i) => {
      const mine = (state.orders || []).filter((o) => o.by === p.name);
      const st = HOUSE[p.name] || STYLES[i % STYLES.length];
      const cols = (p.bg || "").match(/#[0-9a-f]{3,6}/gi) || ["#2c4a78", "#409cff"];
      const clash = ppl.some((q) => q !== p && q.name[0] === p.name[0]);
      return {
        key: "f" + i, name: p.name, style: st[0], accent: st[1], accentS: st[2], styleName: st[3], x: FRIEND_X[i],
        open: mine.filter((o) => OPEN.includes(o.status)).length, delivered: mine.filter((o) => DONE.includes(o.status)).length,
        failed: mine.filter((o) => o.status === "failed").length,
        spent: mine.filter((o) => o.status !== "failed").reduce((a, o) => a + (+o.amount || 0), 0),
        orders: mine.slice().sort((a, b) => (a.date < b.date ? 1 : -1)), avatar: [cols[0], cols[1] || cols[0]], fg: p.fg || "#fff",
        initials: clash ? p.name.slice(0, 2) : p.name[0], bg: p.bg,
      };
    });
  }

  // ---------- the world ----------
  // locations: id -> focus point in world units, a name, a line, and how the camera frames it
  const LOCS = {
    workshop: { x: 2000, y: 560, name: "Santa's Workshop", sub: "Christmas event hub", icon: "star" },
    tree: { x: M(0.722), y: 560, name: "The Christmas Tree", sub: "Group gift tree", icon: "tree" },
    stable: { x: M(0.865), y: 590, name: "Santa's Stable", sub: "Reindeer and secrets", icon: "deer" },
    station: { x: 2840, y: 585, name: "Train Station", sub: "Incoming orders", icon: "train" },
    post: { x: 1200, y: 580, name: "Post Office", sub: "Gifts and messages", icon: "mail" },
    hall: { x: 960, y: 505, name: "Town Hall", sub: "The Nice List", icon: "scroll" },
    shop: { x: 700, y: 575, name: "Gift Shop", sub: "Advent calendar", icon: "gift" },
    library: { x: 3350, y: 575, name: "Library", sub: "Store Lists Wrapped", icon: "book" },
    pond: { x: 2150, y: 866, name: "Frozen Pond", sub: "Snowball fights", icon: "flake" },
  };
  const LOC_ORDER = ["workshop", "tree", "station", "post", "hall", "shop", "library", "pond", "stable"];

  function world(state, fr) {
    const { land, track, trainLane, walker, item, pond, PAL } = NP();
    const r = rng(4400);
    const V = {
      k: 2, v4: true, back: true, W: WW, stars: 330, moon: { x: 2420, y: 196, r: 52 },
      mtn: { forest: [30, 260, [20, 42]], mid: [10, 150, [34, 70]] },
      shoot: [[0.2, 60, 150, 162, "n-shoot1"], [0.5, 40, 120, 166, "n-shoot2"], [0.78, 90, 110, 170, "n-shoot3"]],
    };
    let { s, moon } = land(WW, WH, G, r, V, { phone: false });
    const back = (kind, fx, z, o) => item(kind, fx, BG, z, r, o || {}, V);
    // the terrace behind the street: the town hall, the chapel, more houses, a stone wall with steps
    const tp = []; for (let x = -20; x <= WW + 20; x += WW / 28) tp.push([x, BG - r.range(0, 8)]);
    s += `<path d="M-20 ${WH} L-20 ${f1(tp[0][1])}${XK.smooth(tp)} L${WW + 20} ${WH} Z" fill="url(#nGround)"/><path d="M-20 ${f1(tp[0][1] + 1)}${XK.smooth(tp.map(([x, y]) => [x, y + 1]))}" stroke="${N.snowHi}" stroke-width="1.2" opacity=".35" fill="none"/>`;
    [["cabin", 300, 0.74, { lights: "warm", chimney: "right" }], ["chapel", 120, 0.7], ["cabin", M(0.49), 0.74, { lights: "vintage", chimney: "right" }], ["chapel", M(0.338), 0.84],
      ["cabin", M(0.757), 0.7, { lights: "warm", chimney: "left" }], ["cabin", 3110, 0.76, { lights: "vintage", chimney: "left", wake: 59 }], ["cabin", 3700, 0.72, { lights: "warm", chimney: "right" }], ["chapel", 4020, 0.78]]
      .forEach(([k, x, z, o]) => { s += back(k, x, z, o); });
    s += `<g data-loc="hall">${XK.townHall(960, BG, 0.8, r)}</g>`;
    s += `<rect y="${BG - 105}" width="${WW}" height="114" fill="url(#nFog2)" opacity=".5"/>`;
    // the street
    const gp = []; for (let x = -20; x <= WW + 20; x += WW / 32) gp.push([x, G - r.range(1, 6)]);
    s += `<path d="M-20 ${WH} L-20 ${f1(gp[0][1])}${XK.smooth(gp)} L${WW + 20} ${WH} Z" fill="url(#nGround)"/><path d="M-20 ${f1(gp[0][1] + 0.5)}${XK.smooth(gp.map(([x, y]) => [x, y + 0.5]))}" stroke="#c5d3ea" stroke-width="1" opacity=".3" fill="none"/>`;
    s += XK.wall(M(0.308), M(0.372), G + 1, 1.2, r, { h: (G - BG) / 1.2 });
    for (let i = 0; i < 4; i++) { const hh = G - BG, y = G + 1 - (i + 1) * hh / 4, w = 22 - i * 2, sx = M(0.33); s += `<rect x="${f1(sx - w / 2)}" y="${f1(y)}" width="${w}" height="${f1(hh / 4 + 0.5)}" fill="${i % 2 ? "#5d6884" : "#54607b"}"/><rect x="${f1(sx - w / 2)}" y="${f1(y - 0.5)}" width="${w}" height="2" rx="1" fill="${N.snow}"/>`; }
    s += `<ellipse cx="${moon.x}" cy="${G + 14}" rx="1300" ry="40" fill="url(#nMoonSnow)"/>`;
    // tunnels at both ends of the line; the train stops at the station
    const Lx = 170, Rx = 4230, tS = 1.45, trainDur = 82;
    const tl = XK.tunnel4(Lx, T, 1.15, "left"), tr = XK.tunnel4(Rx, T, 1.15, "right");
    s += tl.back + tr.back;
    // paths first, so everything stands on them
    [[[M(0.395), 2], [M(0.43), 8], [M(0.5), 9], [M(0.57), 3]], [[M(0.57), 3], [M(0.6), 12], [2210, 18]], [[M(0.722), 3], [M(0.76), 7], [M(0.793), 2]],
      [[700, 3], [900, 9], [1200, 4]], [[1200, 4], [1300, 10], [M(0.212), 6]], [[2840, 3], [3100, 10], [3350, 4]], [[3350, 4], [3600, 9], [3800, 6]]]
      .forEach((pts) => { s += XK.path(pts.map(([x, dy]) => [x, G + dy]), 8, r); });
    [[M(0.247), M(0.37), 14], [M(0.466), M(0.55), 9], [M(0.722), M(0.84), 12], [2600, 2780, 10], [3420, 3640, 12]].forEach(([a, b, n], i) => { s += XK.footprints(a, G + 8, b, G + 10 + (i % 2) * 4, n, 1.2, r); });
    // the header's street, in the same order, and the new buildings either side
    const z0 = Z;
    const street = [["sign", M(0.3), 0.9], ["cabin", M(0.395), 0.92, { lights: "warm", chimney: "left", wake: 47, dy: -6 }], ["knoll", M(0.395), 1, { w: 0.03, dy: 6 }], ["lamp", M(0.437), 0.96], ["snowman4", M(0.466), 0.96],
      ["workshop", M(0.57), 0.92, { santa: 61, elfWin: 29, santa4: true }], ["mail", M(0.665), 0.96], ["tree", M(0.722), 0.9], ["cabin", M(0.793), 0.76, { dark: true, key: "cab", chimney: "right", santa: 73 }],
      ["stable", M(0.865), 0.8], ["fence", M(0.865), 0.86], ["deer", M(0.838), 0.84, { key: "deer" }], ["deer", M(0.892), 0.76, { flip: true }],
      ["bench", M(0.247), 0.9, { cocoa: true }], ["xtree", M(0.212), 0.9], ["barrow", M(0.628), 0.86], ["lamp", 1000, 0.96], ["lamp", 2700, 0.96], ["xtree", 3620, 1], ["lamp", 3520, 0.96], ["lamp", 3900, 0.96]];
    const ord = (t) => (t === "knoll" ? -1 : ["deer", "fence", "snowman4", "mail", "lamp", "sign", "bench", "xtree", "barrow"].includes(t) ? 1 : 0);
    const wrapLoc = { workshop: "workshop", tree: "tree", stable: "stable" };
    street.sort((a, b) => ord(a[0]) - ord(b[0])).forEach(([k, x, z, o]) => {
      const h = item(k, x, G, z * z0, r, o || {}, V);
      s += wrapLoc[k] ? `<g data-loc="${wrapLoc[k]}">${h}</g>` : h;
    });
    s += `<g data-loc="shop">${XK.giftShop(700, G, 1.25, r)}</g><g data-loc="post">${XK.postOffice(1200, G, 1.2, r)}</g>`;
    s += `<g data-loc="station">${XK.stationHouse(2840, G, 1.3, r)}</g><g data-loc="library">${XK.library(3350, G, 1.25, r)}</g>`;
    // the line, the platform where the train collects its presents
    // the run carries on past the right portal, hidden in the hill, so the stop lands at the station
    const RxRun = Rx + 340, tw = 204 * tS, lw = RxRun - Lx + tw, giftCar = Lx + lw * NP().STOP - (204 - 112) * tS;
    s += `<g data-loc="station">${XK.station(giftCar, T, 1.5, r)}</g>`;
    s += track(WW, T, Lx, Rx, 1.45, r);
    // below the line: a lower field, then the lane of friends' houses
    const fp = []; for (let x = -20; x <= WW + 20; x += WW / 24) fp.push([x, T + 16 + r.range(-2, 5)]);
    s += `<path d="M-20 ${WH} L-20 ${f1(fp[0][1])}${XK.smooth(fp)} L${WW + 20} ${WH} Z" fill="#7d92b6"/>`;
    const lp = []; for (let x = -20; x <= WW + 20; x += WW / 26) lp.push([x, FG - 128 + r.range(-6, 6)]);
    s += `<defs><linearGradient id="xvField" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ea3c7"/><stop offset=".35" stop-color="#6c82a9"/><stop offset="1" stop-color="#2c3c5f"/></linearGradient></defs>`;
    s += `<path d="M-20 ${WH} L-20 ${f1(lp[0][1])}${XK.smooth(lp)} L${WW + 20} ${WH} Z" fill="url(#xvField)"/><path d="M-20 ${f1(lp[0][1])}${XK.smooth(lp)}" stroke="${N.snowHi}" stroke-width="1.4" opacity=".35" fill="none"/>`;
    // a hedgerow along the top of the lane: clumps of small pines, a fence or two, a few snowy rocks
    [[440, 2], [800, 3], [1340, 2], [1800, 2], [2560, 3], [3060, 2], [3600, 3], [3950, 3]].forEach(([x, n]) => {
      for (let i = 0; i < n; i++) { const px = x + (i - (n - 1) / 2) * r.range(18, 26), h = r.range(52, 96) * (i === 1 ? 1.2 : 1); s += XK.pine(px, FG - 124 + r.range(-3, 3), h, { r, fill: "#16263f", lit: "#203559", snow: "#9cb0d0", snowOp: 0.8, tiers: 5 }); }
      s += `<ellipse cx="${x}" cy="${FG - 121}" rx="${30 * n}" ry="7" fill="#06101f" opacity=".25" filter="url(#nBlur2)"/>`;
    });
    [[640, 760], [1180, 1290], [2930, 3010], [3480, 3560]].forEach(([a, b]) => { s += XK.fence(a, b, FG - 118, 1.25); });
    for (let i = 0; i < 14; i++) { const x = r.range(460, WW - 460), y = r.range(T + 40, FG - 140), w = r.range(14, 34); s += `<ellipse cx="${f1(x)}" cy="${f1(y + 2)}" rx="${f1(w)}" ry="${f1(w * 0.2)}" fill="#5a6f96" opacity=".4"/><path d="M${f1(x - w)} ${f1(y + 2)} Q${f1(x)} ${f1(y - w * 0.4)} ${f1(x + w)} ${f1(y + 2)} Z" fill="${N.snow}" opacity=".7"/>`; }
    // paths from each friend's door up to the street, the pond, the forts, lamps along the lane
    fr.forEach((f, i) => { const d = i % 2 ? -1 : 1; s += XK.path([[f.x + 6, FG + 4], [f.x + d * 50, FG - 50], [f.x + d * 24, T + 44], [f.x - d * 30, T + 18]], 15, r); s += XK.footprints(f.x + d * 46, FG - 44, f.x + d * 14, T + 40, 8, 1.4, r); });
    s += `<g data-loc="pond">${pond(2150, FG - 8, 2.1, r, V)}${XK.fort(1945, FG + 4, 1.7, r, false)}${XK.fort(2355, FG + 4, 1.7, r, true)}<g class="xv-volley">${Array.from({ length: 6 }, (_, i) => `<circle class="xv-ball xv-ball${i}" cx="${i % 2 ? 2340 : 1960}" cy="${FG - 22}" r="4" fill="${N.snowHi}"/>`).join("")}</g></g>`;
    [790, 1330, 1870, 2460, 3060, 3610, 4060].forEach((x) => { s += XK.lamp(x, FG + 6, 1.35, r); });
    fr.forEach((f) => { s += `<g data-loc="friend:${f.key}">${XK.friendHouse(f.x, FG, 1.7, r, f)}</g>`; });
    s += XK.xtree(3900, FG + 4, 1.7, r) + XK.barrow(4000, FG + 6, 1.7) + XK.bench(250, FG + 6, 1.6, r, { cocoa: false });
    // hidden presents: some easy, some hidden behind things
    const gifts = [[M(0.2), G + 6, 1.1, N.red], [3700, BG + 4, 0.9, N.green], [2500, FG + 40, 1.3, N.navy], [150, FG + 30, 1.3, N.red], [4250, FG + 20, 1.2, N.green], [1500, T + 34, 1.1, N.cream], [3030, BG + 2, 0.9, N.red]];
    gifts.forEach(([x, y, sc, c], i) => { s += XK.hiddenGift(x, y, sc, "w" + (i + 1), c, N.gold); });
    // the foreground: a snowbank along the bottom, big dark pines framing both ends
    const bp = []; for (let x = -20; x <= WW + 20; x += WW / 30) bp.push([x, WH - 34 + r.range(-10, 8)]);
    let front = tl.front + tr.front;
    // a drifted bank in front of each tunnel hill, so the hill settles into the field instead of ending in a line
    front += `<defs><linearGradient id="xvBank" gradientUnits="userSpaceOnUse" x1="0" y1="${T + 18}" x2="0" y2="${T + 120}"><stop offset="0" stop-color="#8ea3c7"/><stop offset="1" stop-color="#7389b0"/></linearGradient></defs>`;
    [[Lx, 1], [Rx, -1]].forEach(([x0, d]) => {
      const e = d > 0 ? -20 : WW + 20, pts = [[e, T + 24], [x0 - d * 60, T + 28], [x0 + d * 70, T + 32], [x0 + d * 150, T + 37], [x0 + d * 205, T + 46]];
      front += `<path d="M${e} ${T + 72} L${pts.map(([a, b]) => `${f1(a)} ${f1(b)}`).join(" L")} Q${f1(x0 + d * 232)} ${T + 56} ${f1(x0 + d * 200)} ${T + 66} Q${f1(x0 + d * 80)} ${T + 74} ${e} ${T + 72} Z" fill="url(#xvBank)"/>` +
        `<path d="M${pts.slice(1).map(([a, b]) => `${f1(a)} ${f1(b - 0.5)}`).join(" L")}" stroke="${N.snowHi}" stroke-width="1.4" opacity=".5" fill="none" stroke-linejoin="round"/>`;
    });
    front += `<path d="M-20 ${WH + 4} L-20 ${f1(bp[0][1])}${XK.smooth(bp)} L${WW + 20} ${WH + 4} Z" fill="#26375a" opacity=".85"/><path d="M-20 ${f1(bp[0][1])}${XK.smooth(bp)}" stroke="${N.snowS}" stroke-width="1.6" opacity=".45" fill="none"/>`;
    // near things at the bottom edge, cropped by it: dark pines in twos and threes, snow mounds, a buried fence
    [[-10, 300], [70, 230], [880, 170], [940, 120], [1730, 150], [2600, 190], [2670, 140], [3480, 160], [3540, 210], [4330, 290], [4410, 340]].forEach(([x, h]) => { front += XK.pine(x, WH + 30, h, { r, fill: "#08101f", lit: "#0d182c", snow: "#b9c8df", snowOp: 0.8, tiers: 7, wide: 0.33 }); });
    [[420, 90], [1260, 120], [2150, 140], [3020, 110], [3900, 100]].forEach(([x, w]) => { front += `<path d="M${x - w} ${WH + 4} Q${x - w * 0.5} ${WH - 46} ${x} ${WH - 50} Q${x + w * 0.6} ${WH - 44} ${x + w} ${WH + 4} Z" fill="#2b3d62"/><path d="M${x - w * 0.7} ${WH - 30} Q${x - w * 0.3} ${WH - 50} ${x + w * 0.2} ${WH - 48}" stroke="${N.snowS}" stroke-width="2" opacity=".5" fill="none"/>`; });
    // moving things: elves on the street and on the lane, a skater, the train
    let L = "";
    const lane = (w, y, sc) => { L += walker({ ...w, y, sc }); };
    [{ kind: "gift", x1: M(0.57), x2: M(0.61), pal: 0, mode: "shuttle", dur: 17, del: -2 }, { kind: "sack", x1: 3800, x2: 1100, pal: 1, mode: "cross", dur: 96, del: -30 }, { kind: "haul", x1: M(0.45), x2: M(0.54), pal: 3, mode: "haul", dur: 48, del: -18 },
      { kind: "slip", x1: M(0.66), x2: M(0.92), pal: 2, mode: "slip", dur: 41, del: -6 }, { kind: "drop", x1: M(0.41), x2: M(0.7), pal: 2, mode: "drop", dur: 41, del: -12 }, { kind: "gift", x1: 1200, x2: 700, pal: 3, mode: "shuttle", dur: 28, del: -9 }]
      .forEach((w) => lane(w, G + 13, 0.86 * Z));
    [{ kind: "gift", x1: 2840, x2: 3330, pal: 0, mode: "shuttle", dur: 34, del: -11 }, { kind: "sack", x1: 300, x2: 1600, pal: 1, mode: "shuttle", dur: 52, del: -20 }, { kind: "gift", x1: 4300, x2: 2400, pal: 3, mode: "cross", dur: 70, del: -40 }]
      .forEach((w) => lane(w, FG + 20, 1.6));
    L += `<div class="n-lane n-skate" style="left:${2150 - 120}px;width:240px;top:${FG + 2}px"><div class="n-move"><svg class="n-walker" viewBox="-16 -50 32 52" width="${f1(32 * 1.7)}" height="${f1(52 * 1.7)}" style="margin-left:-26px;margin-top:-80px"><g class="n-lean">${XK.elf("wave", 1, PAL[3]).replace("n-elf", "n-elf n-skater")}<path d="M-6 0.6 h8 M1 0.6 h8" stroke="#cfd9ea" stroke-width="1.1" stroke-linecap="round"/></g></svg></div></div>`;
    const tl2 = trainLane(Lx, Rx + 340, T, tS, trainDur, -trainDur * 0.2);
    L += tl2.html;
    return { s, front, lanes: L, moon, trainDur };
  }

  // ---------- panels ----------
  const ICON = {
    star: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>',
    tree: '<path d="M12 3l5 7h-3l4 6h-5v4h-2v-4H6l4-6H7z"/>',
    deer: '<path d="M8 3v3l-2 1M16 3v3l2 1M8 6c0 2 1 3 4 3s4-1 4-3M9 9l-1 5c0 3 2 6 4 6s4-3 4-6l-1-5"/>',
    train: '<rect x="5" y="4" width="14" height="12" rx="3"/><path d="M5 11h14M8 20l2-4M16 20l-2-4"/><circle cx="9" cy="13.5" r=".6"/><circle cx="15" cy="13.5" r=".6"/>',
    mail: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="m3 7 9 6 9-6"/>',
    scroll: '<path d="M7 4h10v13a3 3 0 0 1-3 3H6a3 3 0 0 1 0-6h1z"/><path d="M10 8h4M10 11h4"/>',
    gift: '<rect x="4" y="9" width="16" height="11" rx="1.5"/><path d="M3 9h18M12 9v11M12 9C9 3 6 6 8 8c1 1 4 1 4 1s3 0 4-1c2-2-1-5-4 1"/>',
    book: '<path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1z"/><path d="M12 6v14"/>',
    flake: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>',
    house: '<path d="M4 11 12 4l8 7v9H4z"/><path d="M10 20v-5h4v5"/>',
    back: '<path d="M15 5l-7 7 7 7"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  };
  const ic = (n, sz = 18) => `<svg viewBox="0 0 24 24" width="${sz}" height="${sz}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;
  const chip = (s) => `<span class="xv-st" style="color:${STATUS[s][1]}"><i style="background:${STATUS[s][1]}"></i>${STATUS[s][0]}</span>`;
  const av = (f, sz = 30) => `<span class="xv-av" style="width:${sz}px;height:${sz}px;background:${esc(f.bg || `linear-gradient(135deg,${f.avatar[0]},${f.avatar[1]})`)};color:${esc(f.fg)}">${esc(f.initials)}</span>`;
  const row = (o, fr) => { const f = fr.find((x) => x.name === o.by); return `<li><span class="xv-li-a">${f ? av(f, 22) : ""}</span><span class="xv-li-m"><b>${esc(o.store)}</b><small>${o.date.slice(5).replace("-", "/")}</small></span>${chip(o.status)}<span class="xv-li-v">${money(+o.amount)}</span></li>`; };
  function nights() { const d = new Date(), x = new Date(d.getFullYear(), 11, 25); return Math.max(0, Math.round((x - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5)); }
  function panel(id, state, fr) {
    const orders = state.orders || [];
    if (id.startsWith("friend:")) {
      const f = fr.find((x) => "friend:" + x.key === id);
      const stores = {}; f.orders.forEach((o) => (stores[o.store] = (stores[o.store] || 0) + 1));
      const top = Object.entries(stores).sort((a, b) => b[1] - a[1]).slice(0, 3);
      return { title: `${esc(f.name)}'s house`, kicker: f.styleName, head: av(f, 44),
        body: `<div class="xv-stats"><div><b>${money(f.spent)}</b><span>spent</span></div><div><b>${f.orders.length}</b><span>orders</span></div><div><b>${f.open}</b><span>${f.open === 1 ? "parcel" : "parcels"} on the porch</span></div><div><b>${f.delivered}</b><span>under the tree</span></div></div>
          <h4>Latest orders</h4><ul class="xv-list">${f.orders.slice(0, 5).map((o) => row(o, fr)).join("") || `<li class="xv-empty">Nothing yet</li>`}</ul>
          ${top.length ? `<h4>Favourite stores</h4><p class="xv-tags">${top.map(([n, c]) => `<span>${esc(n)} <i>${c}</i></span>`).join("")}</p>` : ""}
          <div class="xv-acts"><button type="button" class="xv-btn" data-act="knock" data-f="${f.key}">Knock on the door</button><button type="button" class="xv-btn ghost" data-act="lights" data-f="${f.key}">Switch the lights</button></div>
          <p class="xv-fine">Parcels on the porch are open orders. Presents under the porch tree are delivered ones.</p>` };
    }
    if (id === "workshop") return { title: "Santa's Workshop", kicker: "Christmas event hub", head: badge("star"),
      body: `<p class="xv-lead">${nights()} nights till Christmas. Everything happening in the village this season starts here.</p>
        <ul class="xv-hub">${[["gift", "Advent calendar", "A door a day at the Gift Shop", "shop"], ["flake", "Snowball fight", "Teams at the Frozen Pond", "pond"], ["scroll", "The Nice List", "Standings at the Town Hall", "hall"], ["book", "Store Lists Wrapped", "Your year, at the Library", "library"], ["mail", "Gifts and messages", "At the Post Office", "post"]].map(([i, a, b, go]) => `<li><button type="button" data-go="${go}">${ic(i)}<span><b>${a}</b><small>${b}</small></span><em>Visit</em></button></li>`).join("")}</ul>
        <p class="xv-fine">A design prototype: the events are previews and nothing here is saved.</p>` };
    if (id === "tree") {
      const goal = 600, parts = fr.map((f, i) => [f, [140, 95, 60, 120, 45][i % 5]]), have = parts.reduce((a, p) => a + p[1], 0);
      return { title: "The Christmas Tree", kicker: "Group gift tree", head: badge("tree"),
        body: `<p class="xv-lead">One shared present, chipped in by everyone. Each ornament on the tree is a share.</p>
          <div class="xv-goal"><div class="xv-goal-h"><b>Cabin weekend</b><span>${money(have)} of ${money(goal)}</span></div><div class="xv-bar"><i style="width:${Math.round((have / goal) * 100)}%"></i></div></div>
          <ul class="xv-list">${parts.map(([f, v]) => `<li><span class="xv-li-a">${av(f, 22)}</span><span class="xv-li-m"><b>${esc(f.name)}</b><small>${v ? "chipped in" : "not yet"}</small></span><span class="xv-li-v">${money(v)}</span></li>`).join("")}</ul>
          <div class="xv-acts"><button type="button" class="xv-btn" data-act="lights-tree">Change the tree lights</button></div><p class="xv-fine">Example numbers. Nothing is collected.</p>` };
    }
    if (id === "station") {
      const inc = orders.filter((o) => OPEN.includes(o.status)).sort((a, b) => (a.date < b.date ? 1 : -1));
      const got = orders.filter((o) => DONE.includes(o.status)).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 4);
      return { title: "Train Station", kicker: "Incoming orders and deliveries", head: badge("train"),
        body: `<div class="xv-board"><span>Next train</span><b class="xv-next">on its way</b><span>${inc.length} parcels aboard</span></div>
          <h4>On the line</h4><ul class="xv-list">${inc.slice(0, 6).map((o) => row(o, fr)).join("")}</ul>${inc.length > 6 ? `<p class="xv-fine">and ${inc.length - 6} more</p>` : ""}
          <h4>Recently arrived</h4><ul class="xv-list">${got.map((o) => row(o, fr)).join("")}</ul>
          <div class="xv-acts"><button type="button" class="xv-btn ghost" data-act="whistle">Blow the whistle</button></div>` };
    }
    if (id === "post") return { title: "Post Office", kicker: "Gifts and messages", head: badge("mail"),
      body: `<p class="xv-lead">Leave a note or a small virtual gift on a friend's doorstep. A preview of how it could look:</p>
        <ul class="xv-mail">${fr.slice(0, 3).map((f, i) => `<li>${av(f, 30)}<div><b>${["A cocoa for whoever finds the last present", "Who ordered eleven things this month?", "See you at the pond at 8"][i]}</b><small>from ${esc(f.name)} · sample</small></div></li>`).join("")}</ul>
        <div class="xv-acts"><button type="button" class="xv-btn" disabled>Write a note · coming soon</button></div>` };
    if (id === "hall") {
      const sc = fr.map((f) => [f, f.delivered * 10 + f.open * 3 - f.failed * 6]).sort((a, b) => b[1] - a[1]);
      return { title: "Town Hall", kicker: "The Naughty and Nice List", head: badge("scroll"),
        body: `<p class="xv-lead">Just for fun: points for orders that arrived, a few for ones on the way, a few off for ones that failed.</p>
          <ol class="xv-rank">${sc.map(([f, v], i) => `<li><em>${i + 1}</em>${av(f, 28)}<span><b>${esc(f.name)}</b><small>${v >= 20 ? "Nice" : v >= 0 ? "Nice, mostly" : "On thin ice"}</small></span><strong>${v}</strong></li>`).join("")}</ol>` };
    }
    if (id === "shop") {
      const today = Math.min(25, new Date().getMonth() === 11 ? new Date().getDate() : 15);
      const doors = Array.from({ length: 25 }, (_, i) => i + 1).map((d) => `<button type="button" class="xv-door-c${d < today ? " done" : d === today ? " today" : ""}" ${d > today ? "disabled" : ""} data-day="${d}"><span>${d}</span></button>`).join("");
      return { title: "Gift Shop", kicker: "Advent calendar and keepsakes", head: badge("gift"),
        body: `<p class="xv-lead">A door a day until Christmas. Today's door is lit.</p><div class="xv-advent">${doors}</div>
          <h4>On the shelves</h4><div class="xv-shelf">${[["Gold ribbon", "for your stat cards"], ["Snow globe", "for the dashboard"], ["Plaid scarf", "for your avatar"], ["Lantern", "for your porch"]].map(([a, b]) => `<div><i></i><b>${a}</b><small>${b}</small></div>`).join("")}</div>
          <p class="xv-fine">Previews of collectible decorations. Nothing is unlocked or saved.</p>` };
    }
    if (id === "library") {
      const ok = orders.filter((o) => o.status !== "failed"), tot = ok.reduce((a, o) => a + (+o.amount || 0), 0);
      const by = (k) => { const m = {}; ok.forEach((o) => (m[o[k]] = (m[o[k]] || 0) + 1)); return Object.entries(m).sort((a, b) => b[1] - a[1])[0] || ["", 0]; };
      const mon = {}; ok.forEach((o) => { const k = o.date.slice(0, 7); mon[k] = (mon[k] || 0) + 1; });
      const best = Object.entries(mon).sort((a, b) => b[1] - a[1])[0] || ["", 0];
      const mname = best[0] ? new Date(best[0] + "-15").toLocaleString("en-US", { month: "long" }) : "";
      const big = ok.slice().sort((a, b) => b.amount - a.amount)[0];
      return { title: "Library", kicker: "Store Lists Wrapped", head: badge("book"),
        body: `<div class="xv-wrapped"><div class="w1"><small>Together you spent</small><b>${money(tot)}</b><span>on ${ok.length} orders</span></div>
          <div><small>Most visited store</small><b>${esc(by("store")[0])}</b><span>${by("store")[1]} orders</span></div>
          <div><small>Busiest month</small><b>${mname}</b><span>${best[1]} orders</span></div>
          <div><small>Biggest single order</small><b>${big ? money(+big.amount) : "-"}</b><span>${big ? esc(big.store) + " · " + esc(big.by) : ""}</span></div>
          <div><small>Most orders</small><b>${esc(by("by")[0])}</b><span>${by("by")[1]} orders</span></div></div>
          <p class="xv-fine">Worked out from the order list, read-only.</p>` };
    }
    if (id === "pond") return { title: "Frozen Pond", kicker: "Snowball fights", head: badge("flake"),
      body: `<div class="xv-teams"><div class="red"><small>Team Cranberry</small><b>14</b><span>${fr.filter((_, i) => i % 2 === 0).map((f) => esc(f.name)).join(", ")}</span></div><div class="grn"><small>Team Evergreen</small><b>11</b><span>${fr.filter((_, i) => i % 2).map((f) => esc(f.name)).join(", ")}</span></div></div>
        <p class="xv-lead">The elves keep score while everyone is away. Tap the pond to start a volley.</p>
        <div class="xv-acts"><button type="button" class="xv-btn" data-act="volley">Throw a snowball</button></div><p class="xv-fine">Sample scores. There's no multiplayer in this prototype.</p>` };
    if (id === "stable") return { title: "Santa's Stable", kicker: "Reindeer and secrets", head: badge("deer"),
      body: `<p class="xv-lead">Eight names over the stalls. Two of them are out tonight.</p><p class="xv-tags">${["Dasher", "Dancer", "Prancer", "Vixen", "Comet", "Cupid", "Donner", "Blitzen"].map((n, i) => `<span${i === 2 || i === 5 ? ' class="out"' : ""}>${n}</span>`).join("")}</p>
        <div class="xv-acts"><button type="button" class="xv-btn" data-act="carrot">Offer a carrot</button></div><p class="xv-fine">Secrets found here stay a secret: there are 7 presents hidden around the village.</p>` };
    return { title: "", body: "" };
  }
  const badge = (i) => `<span class="xv-badge">${ic(i, 22)}</span>`;

  // ---------- the overlay and its camera ----------
  let ov = null;
  function build(root) {
    const el = document.createElement("div");
    el.className = "xv";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", "The North Pole village");
    el.innerHTML = `<div class="xv-view"><div class="xv-world" style="width:${WW}px;height:${WH}px"></div></div><div class="xv-vign" aria-hidden="true"></div>
      <div class="xv-top"><button type="button" class="xv-pill xv-back">${ic("back", 16)}<span>Dashboard</span></button><div class="xv-title"><b>The North Pole</b><span>${nights()} nights till Christmas</span></div>
        <div class="xv-tr"><span class="xv-pill xv-found" aria-live="polite">${ic("gift", 16)}<b>0</b><i>/7</i></span><span class="xv-zoom"><button type="button" class="xv-pill xv-zin" aria-label="Zoom in">${ic("plus", 16)}</button><button type="button" class="xv-pill xv-zout" aria-label="Zoom out">${ic("minus", 16)}</button></span></div></div>
      <nav class="xv-places" aria-label="Places"><div class="xv-places-in"></div></nav>
      <div class="xv-hint" aria-hidden="true">Drag to look around · tap anything that glows</div>
      <div class="xv-tip" aria-hidden="true"></div>
      <aside class="xv-panel" aria-live="polite" hidden><button type="button" class="xv-x" aria-label="Close">${ic("x", 18)}</button><div class="xv-panel-in"></div></aside>
      <div class="xk-note" role="status"></div>`;
    root.appendChild(el);
    return el;
  }

  function Camera(o) {
    const view = o.el.querySelector(".xv-view"), worldEl = o.el.querySelector(".xv-world");
    const c = { x: 2000, y: 560, z: 1, anim: 0 };
    const size = () => ({ w: view.clientWidth, h: view.clientHeight });
    c.zMin = () => { const { w, h } = size(); return Math.max(h / WH, w / WW); };
    c.zMax = () => (size().w < 640 ? 2.3 : 2.4);
    c.padB = 0; // room for a phone's bottom sheet: the camera may look past the foot of the world while the sheet covers it
    c.clamp = (p) => { const { w, h } = size(); const z = p.z, hw = w / 2 / z, hh = h / 2 / z; return { x: Math.min(Math.max(p.x, hw), WW - hw), y: Math.min(Math.max(p.y, hh), WH - hh + c.padB / z), z }; };
    c.apply = (p, free) => {
      const q = free ? p : c.clamp({ ...p, z: Math.min(c.zMax(), Math.max(c.zMin(), p.z)) });
      c.x = q.x; c.y = q.y; c.z = q.z;
      const { w, h } = size();
      worldEl.style.transform = `translate3d(${f2(w / 2 - q.x * q.z)}px, ${f2(h / 2 - q.y * q.z)}px, 0) scale(${f2(q.z)})`;
      o.el.querySelectorAll(".xv-tag").forEach((t) => (t.style.transform = `translate(-50%, -100%) scale(${f2(1 / q.z)})`));
    };
    c.stop = () => { cancelAnimationFrame(c.anim); c.anim = 0; };
    c.fly = (to, ms = 900, free = false, done) => {
      c.stop();
      const from = { x: c.x, y: c.y, z: c.z }, tgt = free ? to : c.clamp({ ...to, z: Math.min(c.zMax(), Math.max(c.zMin(), to.z)) });
      if (reduce() || ms <= 0) { c.apply(tgt, free); done && done(); return; }
      const t0 = performance.now(), ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
      // zoom moves in log space so the speed of the scene feels even
      const step = (now) => {
        const t = Math.min(1, (now - t0) / ms), e = ease(t);
        const z = Math.exp(Math.log(from.z) + (Math.log(tgt.z) - Math.log(from.z)) * e);
        c.apply({ x: from.x + (tgt.x - from.x) * e, y: from.y + (tgt.y - from.y) * e, z }, true);
        if (t < 1) c.anim = requestAnimationFrame(step); else { c.anim = 0; c.apply(tgt, free); done && done(); }
      };
      c.anim = requestAnimationFrame(step);
    };
    // focus a world point at a screen point (used to keep a place clear of the panel)
    c.focus = (p, z, sx, sy, ms) => { const { w, h } = size(); sx = sx == null ? w / 2 : sx; sy = sy == null ? h / 2 : sy; c.fly({ x: p.x + (w / 2 - sx) / z, y: p.y + (h / 2 - sy) / z, z }, ms); };
    c.size = size;
    return c;
  }

  function open(root, { from } = {}) {
    if (ov) return;
    const trigger = document.activeElement;
    const scrollY = window.scrollY;
    loadState().then((state) => {
      const fr = friends(state);
      const el = build(root);
      ov = { el, root, trigger, scrollY, state, fr };
      const w = world(state, fr);
      const worldEl = el.querySelector(".xv-world");
      worldEl.innerHTML = `<svg class="xv-svg" viewBox="0 0 ${WW} ${WH}" width="${WW}" height="${WH}">${w.s}</svg><div class="xv-lanes">${w.lanes}</div>
        <div class="n-flight xv-flight" style="left:${w.moon.x - 460}px;top:${w.moon.y - 70}px;width:920px;height:170px"><div class="n-fl" style="animation-duration:38s"><div class="n-arc" style="animation-duration:38s;width:260px">${XK.sleighTeam()}</div></div></div>
        <svg class="xv-svg xv-frontsvg" viewBox="0 0 ${WW} ${WH}" width="${WW}" height="${WH}">${w.front}</svg>
        <div class="xv-tags">${LOC_ORDER.map((id) => { const L = LOCS[id]; return `<button type="button" class="xv-tag" data-go="${id}" style="left:${L.x}px;top:${L.y - (id === "pond" ? 64 : id === "hall" ? 150 : id === "workshop" ? 138 : id === "tree" ? 120 : id === "station" ? 70 : 100)}px">${ic(L.icon, 13)}<span>${L.name}</span></button>`; }).join("")}${fr.map((f) => `<button type="button" class="xv-tag xv-tag-f" data-go="friend:${f.key}" style="left:${f.x}px;top:${FG - { aframe: 214, victorian: 226, saltbox: 158, log: 142, cottage: 134 }[f.style] || 160}px">${av(f, 16)}<span>${esc(f.name)}</span></button>`).join("")}</div>`;
      // the station's presents and signals keep the train's time; clocks show the real time
      worldEl.querySelectorAll(".n-load1, .n-load2, .n-tglow, .n-sigR, .n-sigG").forEach((e) => { e.style.animationDuration = w.trainDur + "s"; e.style.animationDelay = -w.trainDur * 0.2 + "s"; });
      clock(el);
      XK.snow(el.querySelector(".xv-view"), { seed: 808, cls: "xv-snow", layers: [
        { n: 120, size: [1.4, 2.4], speed: [24, 38], opacity: [0.3, 0.6], sway: [4, 12] }, { n: 60, size: [2.6, 4.4], speed: [42, 64], opacity: [0.5, 0.85], sway: [10, 24] },
        { n: 10, size: [10, 16], speed: [90, 130], blur: 3.4, opacity: [0.18, 0.36], sway: [18, 34], kind: "bokeh" }] });
      // places strip
      el.querySelector(".xv-places-in").innerHTML = LOC_ORDER.map((id) => `<button type="button" data-go="${id}">${ic(LOCS[id].icon, 15)}<span>${LOCS[id].name}</span></button>`).join("") + fr.map((f) => `<button type="button" data-go="friend:${f.key}">${av(f, 18)}<span>${esc(f.name)}</span></button>`).join("");
      document.documentElement.classList.add("xv-lock");
      const cam = (ov.cam = Camera({ el }));
      wire(el, cam, state, fr);
      // start exactly over the header's workshop, then move in
      const ws = root.querySelector(".n-scene .n-workshop");
      const wsb = ws && ws.getBoundingClientRect();
      const vb = cam.size();
      const target = { x: from === "workshop" ? 2000 : 1980, y: 650, z: Math.max(cam.zMin() * (vb.w < 640 ? 1.35 : 1.28), cam.zMin()) };
      const wsW = 168 * 0.92 * Z; // the workshop's width in the world
      if (wsb && wsb.width > 20 && wsb.bottom > 0 && wsb.top < innerHeight) {
        const z0 = wsb.width / wsW, cx = wsb.left + wsb.width / 2, cy = wsb.bottom - 6;
        cam.apply({ x: 2000 + (vb.w / 2 - cx) / z0, y: G + (vb.h / 2 - cy) / z0, z: z0 }, true);
      } else cam.apply({ ...target, z: target.z * 0.7 }, true);
      requestAnimationFrame(() => {
        el.classList.add("in");
        cam.fly(target, 1300, false, () => { el.classList.add("ready"); setTimeout(() => el.classList.add("hint-off"), 4200); });
        el.querySelector(".xv-back").focus({ preventScroll: true });
      });
    });
  }

  function close() {
    if (!ov) return;
    const { el, root, cam, trigger, scrollY } = ov;
    const pnl = el.querySelector(".xv-panel"); pnl.hidden = true;
    el.classList.remove("ready", "in");
    el.classList.add("out");
    const ws = root.querySelector(".n-scene .n-workshop"), wsb = ws && ws.getBoundingClientRect(), vb = cam.size();
    const finish = () => { if (ov && ov.unwire) ov.unwire(); el.remove(); document.documentElement.classList.remove("xv-lock"); window.scrollTo(0, scrollY); if (trigger && trigger.focus) trigger.focus({ preventScroll: true }); ov = null; };
    if (wsb && wsb.width > 20 && wsb.bottom > 0 && wsb.top < innerHeight) {
      const z0 = wsb.width / (168 * 0.92 * Z), cx = wsb.left + wsb.width / 2, cy = wsb.bottom - 6;
      cam.fly({ x: 2000 + (vb.w / 2 - cx) / z0, y: G + (vb.h / 2 - cy) / z0, z: z0 }, 950, true, finish);
    } else cam.fly({ x: cam.x, y: cam.y, z: cam.z * 0.7 }, 600, true, finish);
    if (reduce()) setTimeout(finish, 160);
  }

  function clock(el) {
    const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60, h = (d.getHours() % 12) + m / 60;
    el.querySelectorAll('[data-clock="m"]').forEach((e) => (e.style.transform = `rotate(${f1(m * 6)}deg)`));
    el.querySelectorAll('[data-clock="h"]').forEach((e) => (e.style.transform = `rotate(${f1(h * 30)}deg)`));
  }

  function showPanel(id, el, cam, state, fr) {
    const p = panel(id, state, fr);
    const pnl = el.querySelector(".xv-panel");
    pnl.querySelector(".xv-panel-in").innerHTML = `<header>${p.head || ""}<div><small>${p.kicker || ""}</small><h3>${p.title}</h3></div></header><div class="xv-body">${p.body}</div>`;
    pnl.hidden = false;
    pnl.scrollTop = 0;
    el.classList.add("has-panel");
    el.querySelectorAll(".xv-places [data-go]").forEach((b) => b.classList.toggle("on", b.dataset.go === id));
    const f = id.startsWith("friend:") && fr.find((x) => "friend:" + x.key === id);
    const L = f ? { x: f.x, y: FG - 60 } : LOCS[id];
    const { w, h } = cam.size(), phone = w < 700;
    cam.padB = phone ? h * 0.58 : 0;
    const z = Math.max(cam.z, cam.zMin() * (phone ? 1.6 : 1.25), f ? cam.zMin() * (phone ? 1.7 : 1.3) : 0);
    cam.focus(L, Math.min(z, cam.zMax()), phone ? w / 2 : (w - 400) / 2, phone ? h * 0.26 : h / 2, 850);
    setTimeout(() => pnl.querySelector(".xv-x").focus({ preventScroll: true }), 50);
  }
  function hidePanel(el) { if (ov && ov.cam && ov.cam.padB) { ov.cam.padB = 0; ov.cam.fly({ x: ov.cam.x, y: ov.cam.y, z: ov.cam.z }, 500); } el.querySelector(".xv-panel").hidden = true; el.classList.remove("has-panel"); el.querySelectorAll(".xv-places .on").forEach((b) => b.classList.remove("on")); }

  function note(el, t) { XK.note(el, t); }
  function found(el) {
    const n = [...el.classList].filter((c) => /^fx-w\d$/.test(c)).length;
    el.querySelector(".xv-found b").textContent = n;
    const p = el.querySelector(".xv-found"); p.classList.remove("pop"); void p.offsetWidth; p.classList.add("pop");
    note(el, n === 7 ? "All 7 presents found. Merry Christmas!" : `You found a present · ${n} of 7`);
  }

  function wire(el, cam, state, fr) {
    const view = el.querySelector(".xv-view");
    el.querySelector(".xv-back").addEventListener("click", close);
    el.querySelector(".xv-x").addEventListener("click", () => hidePanel(el));
    el.querySelector(".xv-zin").addEventListener("click", () => cam.fly({ x: cam.x, y: cam.y, z: cam.z * 1.4 }, 450));
    el.querySelector(".xv-zout").addEventListener("click", () => cam.fly({ x: cam.x, y: cam.y, z: cam.z / 1.4 }, 450));
    el.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.preventDefault(); if (!el.querySelector(".xv-panel").hidden) hidePanel(el); else close(); }
      const k = { ArrowLeft: [-160, 0], ArrowRight: [160, 0], ArrowUp: [0, -120], ArrowDown: [0, 120] }[e.key];
      if (k && !e.target.closest(".xv-panel")) { e.preventDefault(); cam.fly({ x: cam.x + k[0] / cam.z, y: cam.y + k[1] / cam.z, z: cam.z }, 300); }
      if ((e.key === "+" || e.key === "=") && !e.target.closest("input")) cam.fly({ x: cam.x, y: cam.y, z: cam.z * 1.3 }, 300);
      if (e.key === "-" && !e.target.closest("input")) cam.fly({ x: cam.x, y: cam.y, z: cam.z / 1.3 }, 300);
    });
    // drag, flick, pinch
    const pts = new Map();
    let drag = null, moved = 0, vel = { x: 0, y: 0 }, lastT = 0, pinch = null, inertia = 0;
    view.addEventListener("pointerdown", (e) => {
      if (e.target.closest(".xv-tag")) return;
      cam.stop(); cancelAnimationFrame(inertia);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1) { drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y }; moved = 0; vel = { x: 0, y: 0 }; lastT = performance.now(); }
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: cam.z, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, cx: cam.x, cy: cam.y }; }
    });
    view.addEventListener("pointermove", (e) => {
      if (!pts.has(e.pointerId)) { hover(e); return; }
      const prev = pts.get(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && pts.size >= 2) {
        const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y), z = Math.min(cam.zMax(), Math.max(cam.zMin(), (pinch.z * d) / pinch.d));
        const { w, h } = cam.size(), wx = pinch.cx + (pinch.mx - w / 2) / pinch.z, wy = pinch.cy + (pinch.my - h / 2) / pinch.z;
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        cam.apply({ x: wx - (mx - w / 2) / z, y: wy - (my - h / 2) / z, z }); moved = 99; return;
      }
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved = Math.max(moved, Math.hypot(dx, dy));
      if (moved > 5) { if (!view.hasPointerCapture(e.pointerId)) view.setPointerCapture(e.pointerId); view.classList.add("dragging"); }
      const now = performance.now(), dt = Math.max(8, now - lastT); lastT = now;
      vel = { x: (e.clientX - prev.x) / dt, y: (e.clientY - prev.y) / dt };
      cam.apply({ x: drag.cx - dx / cam.z, y: drag.cy - dy / cam.z, z: cam.z });
    });
    const up = (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch = null;
      if (pts.size === 0) {
        view.classList.remove("dragging");
        if (drag && moved > 5 && !reduce()) {
          let vx = vel.x * 16, vy = vel.y * 16;
          const glide = () => { vx *= 0.92; vy *= 0.92; cam.apply({ x: cam.x - vx / cam.z, y: cam.y - vy / cam.z, z: cam.z }); if (Math.hypot(vx, vy) > 0.3) inertia = requestAnimationFrame(glide); };
          inertia = requestAnimationFrame(glide);
        }
        drag = null;
      }
    };
    view.addEventListener("pointerup", up); view.addEventListener("pointercancel", up);
    view.addEventListener("wheel", (e) => {
      e.preventDefault(); cam.stop();
      const { w, h } = cam.size();
      if (e.ctrlKey || e.metaKey) {
        const z = Math.min(cam.zMax(), Math.max(cam.zMin(), cam.z * Math.exp(-e.deltaY * 0.01)));
        const wx = cam.x + (e.clientX - w / 2) / cam.z, wy = cam.y + (e.clientY - h / 2) / cam.z;
        cam.apply({ x: wx - (e.clientX - w / 2) / z, y: wy - (e.clientY - h / 2) / z, z });
      } else if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) cam.apply({ x: cam.x + (e.deltaX || e.deltaY) / cam.z, y: cam.y, z: cam.z });
      else {
        // a plain mouse wheel zooms around the pointer
        const z = Math.min(cam.zMax(), Math.max(cam.zMin(), cam.z * Math.exp(-e.deltaY * 0.0015)));
        const wx = cam.x + (e.clientX - w / 2) / cam.z, wy = cam.y + (e.clientY - h / 2) / cam.z;
        cam.apply({ x: wx - (e.clientX - w / 2) / z, y: wy - (e.clientY - h / 2) / z, z });
      }
    }, { passive: false });
    // removed on close: left behind, it kept every closed explorer alive (about 13k elements each time)
    const onResize = () => ov && cam.apply({ x: cam.x, y: cam.y, z: cam.z });
    addEventListener("resize", onResize); if (ov) ov.unwire = () => removeEventListener("resize", onResize);
    // names on hover (a pointer only); touch gets the places strip and the floating name tags
    const tip = el.querySelector(".xv-tip");
    function hover(e) {
      if (e.pointerType !== "mouse") return;
      const g = e.target.closest && e.target.closest("[data-loc]");
      if (!g) { tip.classList.remove("show"); return; }
      const id = g.getAttribute("data-loc"), f = id.startsWith("friend:") && fr.find((x) => "friend:" + x.key === id);
      tip.innerHTML = f ? `<b>${esc(f.name)}'s house</b><span>${f.open} on the porch · ${f.delivered} under the tree</span>` : `<b>${LOCS[id].name}</b><span>${LOCS[id].sub}</span>`;
      tip.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 16}px)`; tip.classList.add("show");
    }
    view.addEventListener("pointerleave", () => tip.classList.remove("show"));
    // taps: little things first (a door, a window, a character), then the place itself
    el.addEventListener("click", (e) => {
      const t = e.target;
      const go = t.closest("[data-go]");
      if (go) { e.preventDefault(); showPanel(go.dataset.go, el, cam, state, fr); return; }
      const act = t.closest("[data-act]");
      if (act) { action(act.dataset.act, act.dataset.f, el, fr); return; }
      const day = t.closest("[data-day]");
      if (day) { day.classList.add("opened"); note(el, day.classList.contains("today") ? "Today's door: a gold ribbon for your stat cards" : `Door ${day.dataset.day}: already opened`); return; }
      if (!t.closest(".xv-view") || moved > 5) return;
      const fx = t.closest("[data-xi]");
      if (fx) {
        const key = fx.getAttribute("data-xi"), mode = fx.getAttribute("data-xmode");
        if (/^w\d$/.test(key)) { if (!el.classList.contains("fx-" + key)) { el.classList.add("fx-" + key); found(el); } return; }
        XK.fire(el, key, mode);
        if (key !== "tree" && key !== "cab") return;
      }
      if (t.closest(".n-trainmove")) { XK.fire(el, "train", "pulse"); if (reduce()) note(el, "The train whistles"); return; }
      if (t.closest(".n-moon")) { XK.fire(el, "moon", "pulse"); return; }
      const house = t.closest("[data-house]");
      if (house && t.closest(".xv-door")) { house.classList.toggle("xv-open"); note(el, house.classList.contains("xv-open") ? "The door creaks open. It's warm inside." : "The door swings shut"); return; }
      if (house && t.closest(".xv-hw")) { house.classList.toggle("xv-off"); return; }
      const walker = t.closest(".n-walker");
      if (walker) { walker.classList.remove("xv-hop"); void walker.getBoundingClientRect(); walker.classList.add("xv-hop"); note(el, ["\"Coming through! This one's for Jaxon.\"", "\"Have you seen the train?\"", "\"Mind the ice.\"", "\"Cocoa break in five.\""][Math.floor(Math.random() * 4)]); return; }
      if (t.closest(".xv-fort")) { volley(el); }
      const g = t.closest("[data-loc]");
      if (g) { const id = g.getAttribute("data-loc"); if (id === "pond") volley(el); if (id === "stable") XK.fire(el, "deer", "pulse"); showPanel(id, el, cam, state, fr); }
    });
  }
  function volley(el) { el.classList.remove("fx-volley"); void el.offsetWidth; el.classList.add("fx-volley"); clearTimeout(el.__v); el.__v = setTimeout(() => el.classList.remove("fx-volley"), 2600); if (reduce()) note(el, "Snowballs fly across the pond"); }
  function action(a, fk, el, fr) {
    const house = fk && el.querySelector(`[data-house="${fk}"]`);
    if (a === "knock" && house) { house.classList.add("xv-open"); note(el, `${fr.find((f) => f.key === fk).name} opens the door`); }
    if (a === "lights" && house) house.classList.toggle("xv-off");
    if (a === "lights-tree") XK.fire(el, "tree", "cycle4");
    if (a === "whistle") XK.fire(el, "train", "pulse");
    if (a === "volley") volley(el);
    if (a === "carrot") { XK.fire(el, "deer", "pulse"); note(el, "Crunch. The reindeer shakes off the snow and looks pleased."); }
  }

  // ---------- the way in from the dashboard ----------
  // a discreet pill near the title, and the workshop itself
  XK.villageEntry = function (root) {
    if (root.querySelector(".xv-entry")) return;
    const btn = `<button type="button" class="xv-entry" aria-label="Explore the village"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 20h18M5 20V11l4-3 4 3v9M13 20v-6l3-2.5 3 2.5v6M8 20v-3h2v3"/></svg><span>Explore the village</span></button>`;
    const pills = root.querySelector("#view-orders .hero-pills");
    if (pills) pills.insertAdjacentHTML("afterbegin", btn);
    ["#view-next .hero", "#view-stores .stores-hero"].forEach((sel) => { const h = root.querySelector(sel); if (h) h.insertAdjacentHTML("beforeend", btn.replace('class="xv-entry"', 'class="xv-entry xv-entry-abs"')); });
    // on a computer the pill sits at the right end of the title's line, as it does on Orders, clear of the moon and the village
    const align = () => root.querySelectorAll(".xv-entry-abs").forEach((b) => {
      if (root.classList.contains("xk-phone")) { b.style.top = ""; return; }
      const h1 = b.parentElement.querySelector("h1"); if (!h1) return;
      const hb = b.parentElement.getBoundingClientRect(), tb = h1.getBoundingClientRect();
      b.style.top = Math.round(tb.top - hb.top + tb.height / 2 - 17) + "px"; b.style.bottom = "auto";
    });
    align(); addEventListener("resize", align); document.fonts && document.fonts.ready.then(align);
    // the workshop in the header: a hit area over it
    const ws = root.querySelector(".n-scene .n-workshop"), hots = root.querySelector(".xk-hots");
    if (ws && hots) {
      const rb = root.getBoundingClientRect(), b = ws.getBoundingClientRect();
      hots.insertAdjacentHTML("beforeend", `<span class="xk-hot xv-wshot" data-hot="explore" data-mode="explore" role="button" aria-label="Enter Santa's Workshop" style="left:${Math.round(b.left - rb.left + b.width * 0.22)}px;top:${Math.round(b.top - rb.top + b.height * 0.35)}px;width:${Math.round(b.width * 0.56)}px;height:${Math.round(b.height * 0.6)}px"></span>`);
    }
    root.addEventListener("click", (e) => { const b = e.target.closest(".xv-entry"); if (b) { e.preventDefault(); open(root, { from: "button" }); } });
  };
  const fire0 = XK.fire;
  XK.fire = function (root, key, mode) { if (mode === "explore") return open(root.closest ? root : document.body, { from: "workshop" }); return fire0(root, key, mode); };
  XK.village = { open, close, LOCS, cam: () => ov && ov.cam, el: () => ov && ov.el };
})();

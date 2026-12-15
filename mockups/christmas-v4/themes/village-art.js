/* North Pole After Dark · V4 · the buildings that only the explorable village has (mockup only).
   Same drawing system as npad-art.js: moonlight from the upper right (cool rims on the right-hand faces, shade on the
   left), warm light from windows and doors falling onto the snow, contact shadows, snow that sits on every ledge.
   Each building has its own architecture so it reads at a glance:
     post office  · a painted clapboard false front, a pillar box, letters coming and going
     town hall    · stone, a columned porch under a pediment, a clock tower with a bell cupola
     gift shop    · two storeys, timber framing over a green shopfront, a striped awning, a glowing bay window
     library      · brick with tall arched windows full of books, a snowy dome and lantern
     station      · board and batten, a deep canopy over the platform, a hanging clock, a luggage cart
     friend houses· five different houses (A-frame, saltbox, log cabin, Victorian, storybook cottage),
                    each with a nameplate, an avatar, parcels for open orders and presents for delivered ones */
(function () {
  const { f1, f2 } = XK, N = XK.night;
  const WARM = ["#fff1cf", "#ffe2a6", "#fff8e6"];
  const ledge = XK.ledge, drift = XK.drift, win = XK.win, roofSnow = XK.roofSnow, roofSnowPoly = XK.roofSnowPoly;
  const P = (pts) => "M" + pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join(" L") + " Z";
  const strand = (x1, y1, x2, y2, s, r, sag = 1.6, colors = WARM) => XK.strand({ x1, y1, x2, y2, sag: sag * s, gap: 7 * s, seed: Math.floor(r() * 999), colors, wire: "#0e1220", bulb: 1.2 * s, glow: 4.6 * s });
  // a wall lit from the right: dark at the left edge, a cool rim at the right
  function wall(L, top, w, h, c, id) {
    return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${c[2]}"/><stop offset=".45" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[0]}"/></linearGradient></defs>` +
      `<rect x="${f1(L)}" y="${f1(top)}" width="${f1(w)}" height="${f1(h)}" fill="url(#${id})"/><rect x="${f1(L + w - Math.max(1.5, w * 0.025))}" y="${f1(top)}" width="${f1(Math.max(1.5, w * 0.025))}" height="${f1(h)}" fill="#a9bde0" opacity=".2"/>`;
  }
  const icicles = (x1, x2, y, s, r, n = 6) => { let o = ""; for (let i = 0; i < n; i++) { const ix = x1 + (x2 - x1) * r.range(0.04, 0.96); o += `<path d="M${f1(ix - 0.9 * s)} ${f1(y)} L${f1(ix)} ${f1(y + r.range(2.5, 6.5) * s)} L${f1(ix + 0.9 * s)} ${f1(y)} Z" fill="#cfe0f4" opacity=".72"/>`; } return o; };
  const board = (x, y, w, h, text, s, o = {}) => `<rect x="${f1(x - w / 2)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="${f1(2 * s)}" fill="${o.fill || N.greenD}" stroke="${o.stroke || N.gold}" stroke-width="${f1(0.9 * s)}"/>` +
    `<text x="${f1(x)}" y="${f1(y + h * 0.7)}" text-anchor="middle" font-family="Fredoka, ui-rounded, system-ui, sans-serif" font-weight="600" font-size="${f1(o.fs || h * 0.62)}" fill="${o.ink || N.cream}" letter-spacing=".06em">${text}</text>`;
  const present = (x, y, w, h, c, rib, s, snow = true) => `<g><rect x="${f1(x)}" y="${f1(y - h)}" width="${f1(w)}" height="${f1(h)}" rx="${f1(0.7 * s)}" fill="${c}"/><rect x="${f1(x)}" y="${f1(y - h)}" width="${f1(w * 0.35)}" height="${f1(h)}" fill="#000" opacity=".22"/><rect x="${f1(x + w / 2 - 0.7 * s)}" y="${f1(y - h)}" width="${f1(1.4 * s)}" height="${f1(h)}" fill="${rib}"/><path d="M${f1(x + w / 2)} ${f1(y - h)} q${f1(-2.6 * s)} ${f1(-3 * s)} ${f1(-3.6 * s)} ${f1(-0.8 * s)} q${f1(0.8 * s)} ${f1(1 * s)} ${f1(3.6 * s)} ${f1(0.8 * s)} q${f1(2.6 * s)} ${f1(-3 * s)} ${f1(3.6 * s)} ${f1(-0.8 * s)} q${f1(-0.8 * s)} ${f1(1 * s)} ${f1(-3.6 * s)} ${f1(0.8 * s)}" fill="${rib}"/>${snow ? `<path d="M${f1(x - 0.4)} ${f1(y - h + 0.4)} q${f1(w / 2)} ${f1(-1.8 * s)} ${f1(w + 0.8)} 0 Z" fill="${N.snow}"/>` : ""}</g>`;
  const parcel = (x, y, w, h, s) => `<g><rect x="${f1(x)}" y="${f1(y - h)}" width="${f1(w)}" height="${f1(h)}" rx="${f1(0.4 * s)}" fill="#a07c55"/><rect x="${f1(x)}" y="${f1(y - h)}" width="${f1(w * 0.33)}" height="${f1(h)}" fill="#6f5238"/><rect x="${f1(x)}" y="${f1(y - h * 0.62)}" width="${f1(w)}" height="${f1(1.1 * s)}" fill="#d8c29a" opacity=".85"/><rect x="${f1(x + w * 0.55)}" y="${f1(y - h + 1.2 * s)}" width="${f1(w * 0.3)}" height="${f1(h * 0.24)}" fill="#efe6d2" opacity=".85"/><path d="M${f1(x - 0.3)} ${f1(y - h + 0.3)} q${f1(w / 2)} ${f1(-1.4 * s)} ${f1(w + 0.6)} 0 Z" fill="${N.snow}" opacity=".9"/></g>`;
  const tag = (x, y, text, s) => `<g class="xv-ctag"><rect x="${f1(x - 8 * s)}" y="${f1(y - 5.5 * s)}" width="${f1(16 * s)}" height="${f1(7.6 * s)}" rx="${f1(3.8 * s)}" fill="#0c1426" stroke="${N.gold}" stroke-width="${f1(0.6 * s)}" opacity=".92"/><text x="${f1(x)}" y="${f1(y + 0.4 * s)}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-weight="700" font-size="${f1(4.8 * s)}" fill="${N.cream}">${text}</text></g>`;
  const step = (L, R, y, h, s) => `<rect x="${f1(L)}" y="${f1(y - h)}" width="${f1(R - L)}" height="${f1(h)}" fill="#55607a"/><rect x="${f1(L)}" y="${f1(y - h)}" width="${f1(R - L)}" height="${f1(1.4 * s)}" rx="${f1(0.7 * s)}" fill="${N.snow}"/>`;

  // ---------- the post office ----------
  XK.postOffice = function (x, G, s, r) {
    const w = 76 * s, h = 44 * s, L = x - w / 2, R = x + w / 2, top = G - h, ft = top - 24 * s;
    const id = XK.id("po");
    let o = `<g class="xv-post">` + XK.castShadow(L, R, G, h + 26 * s);
    // a pitched roof behind the false front
    o += `<path d="${P([[L + 6 * s, top + 2 * s], [x, top - 16 * s], [R - 6 * s, top + 2 * s]])}" fill="${N.roofS}"/>` + roofSnow(L + 4 * s, R - 4 * s, x, top - 16 * s, top + 2 * s, 5 * s, r);
    // the painted clapboard false front, stepped at the top
    o += wall(L, top, w, h, ["#3f5a86", "#30476d", "#223553"], id + "w");
    o += `<path d="${P([[L + 8 * s, top], [L + 8 * s, ft + 8 * s], [L + 20 * s, ft + 8 * s], [L + 20 * s, ft], [R - 20 * s, ft], [R - 20 * s, ft + 8 * s], [R - 8 * s, ft + 8 * s], [R - 8 * s, top]])}" fill="#2c4268"/>`;
    let cl = ""; for (let yy = top + 3.4 * s; yy < G - 1; yy += 3.4 * s) cl += `M${f1(L)} ${f1(yy)} H${f1(R)}`;
    o += `<path d="${cl}" stroke="#1a2944" stroke-width="${f1(0.6 * s)}" opacity=".75"/>`;
    o += `<path d="M${f1(L)} ${f1(top)} H${f1(R)}" stroke="${N.cream}" stroke-width="${f1(2 * s)}"/><path d="M${f1(L + 1 * s)} ${f1(top)} V${f1(G)} M${f1(R - 1 * s)} ${f1(top)} V${f1(G)}" stroke="${N.creamS}" stroke-width="${f1(2 * s)}"/>`;
    // cornices with snow
    o += ledge(L + 19 * s, ft, w - 38 * s, 3.4 * s, r) + ledge(L + 7 * s, ft + 8 * s, 14 * s, 3 * s, r) + ledge(R - 21 * s, ft + 8 * s, 14 * s, 3 * s, r) + ledge(L - 1.5 * s, top, w + 3 * s, 3.2 * s, r);
    o += icicles(L, R, top + 1.4 * s, s, r, 7);
    // sign with an envelope
    o += board(x, ft + 4 * s, 46 * s, 11 * s, "POST OFFICE", s, { fs: 6.4 * s, fill: "#7a2331" });
    o += `<g transform="translate(${f1(x)} ${f1(ft - 6.5 * s)})"><rect x="${f1(-6 * s)}" y="${f1(-4 * s)}" width="${f1(12 * s)}" height="${f1(8 * s)}" rx="${f1(0.8 * s)}" fill="${N.cream}"/><path d="M${f1(-6 * s)} ${f1(-4 * s)} L0 ${f1(0.8 * s)} L${f1(6 * s)} ${f1(-4 * s)}" stroke="#8c7a5e" stroke-width="${f1(0.8 * s)}" fill="none"/><circle cx="${f1(3.4 * s)}" cy="${f1(1.4 * s)}" r="${f1(1.4 * s)}" fill="${N.red}"/></g>`;
    // two tall windows with pigeonholes, the double door between
    [-1, 1].forEach((d) => {
      const wx = x + d * 22 * s - 7 * s, wy = top + 9 * s, ww = 14 * s, wh = 22 * s;
      o += win(wx, wy, ww, wh, r, { arch: false, cross: false });
      let ph = ""; for (let i = 1; i < 4; i++) ph += `M${f1(wx)} ${f1(wy + (wh * i) / 4)} h${f1(ww)}`; for (let i = 1; i < 3; i++) ph += `M${f1(wx + (ww * i) / 3)} ${f1(wy)} v${f1(wh)}`;
      o += `<path d="${ph}" stroke="#7a4a24" stroke-width="${f1(0.7 * s)}" opacity=".55"/>`;
      for (let i = 0; i < 5; i++) o += `<rect x="${f1(wx + r.range(0.5, 2.4) * s + (i % 3) * ww / 3)}" y="${f1(wy + Math.floor(i / 3 + 1.4) * wh / 4 - 2.6 * s)}" width="${f1(2.8 * s)}" height="${f1(2.2 * s)}" fill="#fff6e0" opacity=".85"/>`;
      o += `<rect x="${f1(wx - 1.6 * s)}" y="${f1(wy - 1.6 * s)}" width="${f1(ww + 3.2 * s)}" height="${f1(wh + 3.2 * s)}" fill="none" stroke="${N.cream}" stroke-width="${f1(1.2 * s)}"/>` + ledge(wx - 2 * s, wy + wh + 1 * s, ww + 4 * s, 2.4 * s, r);
      o += XK.pool(wx + ww / 2, G + 4 * s, 16 * s, 3.6 * s, 0.8);
    });
    const dw = 15 * s, dh = 24 * s;
    o += `<rect x="${f1(x - dw / 2 - 2 * s)}" y="${f1(G - dh - 7 * s)}" width="${f1(dw + 4 * s)}" height="${f1(dh + 7 * s)}" fill="${N.cream}"/><rect x="${f1(x - dw / 2)}" y="${f1(G - dh - 5.5 * s)}" width="${f1(dw)}" height="${f1(4.5 * s)}" fill="url(#nPane)"/>`;
    o += `<rect x="${f1(x - dw / 2)}" y="${f1(G - dh)}" width="${f1(dw)}" height="${f1(dh)}" fill="${N.greenS}"/><path d="M${f1(x)} ${f1(G - dh)} V${f1(G)}" stroke="${N.greenD}" stroke-width="${f1(0.8 * s)}"/><rect x="${f1(x - dw / 2 + 2 * s)}" y="${f1(G - dh + 3 * s)}" width="${f1(4.4 * s)}" height="${f1(7 * s)}" fill="url(#nPane)" opacity=".8"/><rect x="${f1(x + 0.6 * s + 1.4 * s)}" y="${f1(G - dh + 3 * s)}" width="${f1(4.4 * s)}" height="${f1(7 * s)}" fill="url(#nPane)" opacity=".8"/>`;
    o += `<rect x="${f1(x - 3 * s)}" y="${f1(G - dh * 0.45)}" width="${f1(6 * s)}" height="${f1(1.2 * s)}" fill="${N.brass}"/>`;
    o += `<circle cx="${f1(x)}" cy="${f1(G - dh - 12 * s)}" r="${f1(4 * s)}" fill="none" stroke="${N.pine}" stroke-width="${f1(2.2 * s)}"/><circle cx="${f1(x)}" cy="${f1(G - dh - 8.6 * s)}" r="${f1(1.1 * s)}" fill="${N.red}"/>`;
    o += XK.pool(x, G + 3 * s, 14 * s, 3 * s, 0.7);
    o += `<g class="n-eaves">${strand(L + 2 * s, top + 2.5 * s, R - 2 * s, top + 2.5 * s, s, r, 2.4)}</g>`;
    // the pillar box by the door, and letters that go in and out of it now and then
    const bx = R + 9 * s;
    o += XK.castShadow(bx - 4 * s, bx + 4 * s, G, 24 * s) + `<g class="xv-pillar"><rect x="${f1(bx - 4.6 * s)}" y="${f1(G - 20 * s)}" width="${f1(9.2 * s)}" height="${f1(20 * s)}" rx="${f1(1 * s)}" fill="${N.red}"/><rect x="${f1(bx - 4.6 * s)}" y="${f1(G - 20 * s)}" width="${f1(3 * s)}" height="${f1(20 * s)}" fill="#000" opacity=".22"/><path d="M${f1(bx - 5.4 * s)} ${f1(G - 20 * s)} Q${f1(bx)} ${f1(G - 27 * s)} ${f1(bx + 5.4 * s)} ${f1(G - 20 * s)} Z" fill="${N.redS}"/><rect x="${f1(bx - 3 * s)}" y="${f1(G - 15 * s)}" width="${f1(6 * s)}" height="${f1(1.2 * s)}" fill="#1a0b10"/><rect x="${f1(bx - 5.4 * s)}" y="${f1(G - 2 * s)}" width="${f1(10.8 * s)}" height="${f1(2 * s)}" fill="${N.redS}"/><path d="M${f1(bx - 5.4 * s)} ${f1(G - 20.4 * s)} Q${f1(bx)} ${f1(G - 28.6 * s)} ${f1(bx + 5.4 * s)} ${f1(G - 20.4 * s)} Q${f1(bx)} ${f1(G - 25 * s)} ${f1(bx - 5.4 * s)} ${f1(G - 20.4 * s)} Z" fill="${N.snowHi}"/></g>`;
    for (let i = 0; i < 3; i++) o += `<g class="xv-env xv-env${i}" style="transform-origin:${f1(bx)}px ${f1(G - 15 * s)}px"><g transform="translate(${f1(bx)} ${f1(G - 15 * s)})"><rect x="${f1(-3 * s)}" y="${f1(-2 * s)}" width="${f1(6 * s)}" height="${f1(4 * s)}" rx="${f1(0.4 * s)}" fill="#f6efe0"/><path d="M${f1(-3 * s)} ${f1(-2 * s)} L0 ${f1(0.4 * s)} L${f1(3 * s)} ${f1(-2 * s)}" stroke="#a8977a" stroke-width="${f1(0.5 * s)}" fill="none"/></g></g>`;
    return o + drift(L + 8 * s, G, 30 * s, 5 * s, r) + drift(R - 2 * s, G, 26 * s, 6 * s, r) + `</g>`;
  };

  // ---------- the town hall ----------
  XK.townHall = function (x, G, s, r) {
    const w = 150 * s, h = 52 * s, L = x - w / 2, R = x + w / 2, top = G - h;
    const id = XK.id("th"), stone = ["#8f94a6", "#737a8f", "#535a70"];
    let o = `<g class="xv-hall">` + XK.castShadow(L, R, G, h + 80 * s);
    // the clock tower rises behind the porch
    const tw = 30 * s, tt = top - 44 * s;
    o += wall(x - tw / 2, tt, tw, 50 * s, stone, id + "t");
    o += `<rect x="${f1(x - tw / 2 - 2 * s)}" y="${f1(tt - 2 * s)}" width="${f1(tw + 4 * s)}" height="${f1(4 * s)}" fill="#a5aabb"/>` + ledge(x - tw / 2 - 2.5 * s, tt - 2 * s, tw + 5 * s, 3 * s, r);
    const cy = tt + 16 * s, cr = 9.5 * s;
    o += `<circle cx="${f1(x)}" cy="${f1(cy)}" r="${f1(cr * 2.4)}" fill="url(#nGlowSoft)"/><circle cx="${f1(x)}" cy="${f1(cy)}" r="${f1(cr + 1.8 * s)}" fill="${N.goldS}"/><circle cx="${f1(x)}" cy="${f1(cy)}" r="${f1(cr + 0.8 * s)}" fill="${N.gold}"/><circle cx="${f1(x)}" cy="${f1(cy)}" r="${f1(cr)}" fill="#fff4d8"/>`;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; o += `<circle cx="${f1(x + Math.cos(a) * cr * 0.8)}" cy="${f1(cy + Math.sin(a) * cr * 0.8)}" r="${f1((i % 3 ? 0.5 : 0.8) * s)}" fill="${N.ink}"/>`; }
    o += `<g data-clock="h" style="transform-origin:${f1(x)}px ${f1(cy)}px;transform:rotate(305deg)"><path d="M${f1(x)} ${f1(cy)} V${f1(cy - cr * 0.5)}" stroke="${N.ink}" stroke-width="${f1(1.5 * s)}" stroke-linecap="round"/></g><g data-clock="m" style="transform-origin:${f1(x)}px ${f1(cy)}px;transform:rotate(60deg)"><path d="M${f1(x)} ${f1(cy)} V${f1(cy - cr * 0.78)}" stroke="${N.ink}" stroke-width="${f1(1 * s)}" stroke-linecap="round"/></g>`;
    // bell cupola: an open arch with the bell in warm light, a snowy dome and a weathervane
    const ct = tt - 22 * s, cw = 20 * s;
    o += `<rect x="${f1(x - cw / 2)}" y="${f1(ct)}" width="${f1(cw)}" height="${f1(22 * s)}" fill="#6a7186"/><path d="M${f1(x - cw / 2 + 3 * s)} ${f1(tt)} V${f1(ct + 9 * s)} A${f1(cw / 2 - 3 * s)} ${f1(cw / 2 - 3 * s)} 0 0 1 ${f1(x + cw / 2 - 3 * s)} ${f1(ct + 9 * s)} V${f1(tt)} Z" fill="#ffcf7a" opacity=".85"/>`;
    o += `<g class="xv-bell" style="transform-origin:${f1(x)}px ${f1(ct + 6 * s)}px"><path d="M${f1(x - 4.6 * s)} ${f1(ct + 17 * s)} Q${f1(x - 4 * s)} ${f1(ct + 7 * s)} ${f1(x)} ${f1(ct + 6.5 * s)} Q${f1(x + 4 * s)} ${f1(ct + 7 * s)} ${f1(x + 4.6 * s)} ${f1(ct + 17 * s)} Z" fill="${N.goldS}"/><path d="M${f1(x + 1 * s)} ${f1(ct + 8 * s)} Q${f1(x + 3 * s)} ${f1(ct + 12 * s)} ${f1(x + 3.4 * s)} ${f1(ct + 16 * s)}" stroke="#ffe6a8" stroke-width="${f1(0.8 * s)}" fill="none"/></g>`;
    o += `<path d="M${f1(x - cw / 2 - 3 * s)} ${f1(ct + 1 * s)} Q${f1(x - cw / 2)} ${f1(ct - 14 * s)} ${f1(x)} ${f1(ct - 16 * s)} Q${f1(x + cw / 2)} ${f1(ct - 14 * s)} ${f1(x + cw / 2 + 3 * s)} ${f1(ct + 1 * s)} Z" fill="${N.green}"/><path d="M${f1(x - cw / 2 - 3 * s)} ${f1(ct + 1 * s)} Q${f1(x - cw / 2)} ${f1(ct - 14 * s)} ${f1(x)} ${f1(ct - 16 * s)} Q${f1(x - cw / 4)} ${f1(ct - 8 * s)} ${f1(x - cw / 6)} ${f1(ct + 1 * s)} Z" fill="${N.greenD}"/>`;
    o += `<path d="M${f1(x - cw / 2 - 3.6 * s)} ${f1(ct + 0.4 * s)} Q${f1(x - cw / 2 + 1 * s)} ${f1(ct - 15 * s)} ${f1(x)} ${f1(ct - 17.4 * s)} Q${f1(x + cw / 2 - 1 * s)} ${f1(ct - 15 * s)} ${f1(x + cw / 2 + 3.6 * s)} ${f1(ct + 0.4 * s)} Q${f1(x + cw / 2 - 2 * s)} ${f1(ct - 6 * s)} ${f1(x)} ${f1(ct - 12 * s)} Q${f1(x - cw / 2 + 2 * s)} ${f1(ct - 6 * s)} ${f1(x - cw / 2 - 3.6 * s)} ${f1(ct + 0.4 * s)} Z" fill="${N.snowHi}"/>`;
    o += `<path d="M${f1(x)} ${f1(ct - 17 * s)} V${f1(ct - 28 * s)} M${f1(x - 4 * s)} ${f1(ct - 24 * s)} H${f1(x + 4 * s)}" stroke="${N.gold}" stroke-width="${f1(0.9 * s)}"/><path d="M${f1(x)} ${f1(ct - 27 * s)} l${f1(6 * s)} ${f1(1.4 * s)} l${f1(-6 * s)} ${f1(1.4 * s)} Z" fill="${N.gold}" class="xv-vane" style="transform-origin:${f1(x)}px ${f1(ct - 26 * s)}px"/>`;
    // the hall: stone, a hipped roof, two wings of tall arched windows
    o += `<path d="${P([[L - 6 * s, top + 3 * s], [L + 14 * s, top - 18 * s], [R - 14 * s, top - 18 * s], [R + 6 * s, top + 3 * s]])}" fill="${N.roof}"/><path d="${P([[L - 6 * s, top + 3 * s], [L + 14 * s, top - 18 * s], [x - 40 * s, top - 18 * s], [x - 40 * s, top + 3 * s]])}" fill="${N.roofS}" opacity=".7"/>`;
    o += roofSnowPoly([[L - 6 * s, top + 3 * s], [L + 14 * s, top - 18 * s], [R - 14 * s, top - 18 * s], [R + 6 * s, top + 3 * s]], 6 * s, r);
    o += wall(L, top, w, h, stone, id + "w");
    let bl = ""; for (let yy = top + 7 * s, row = 0; yy < G - 2; yy += 7 * s, row++) { bl += `M${f1(L)} ${f1(yy)} H${f1(R)}`; for (let xx = L + (row % 2 ? 9 : 0) * s; xx < R; xx += 18 * s) if (r() < 0.7) bl += `M${f1(xx)} ${f1(yy)} v${f1(-7 * s)}`; }
    o += `<path d="${bl}" stroke="#454b5e" stroke-width="${f1(0.55 * s)}" opacity=".55"/>`;
    o += `<rect class="n-wash" x="${f1(L)}" y="${f1(top)}" width="${f1(w)}" height="${f1(h * 0.5)}" fill="url(#nWash)"/>`;
    o += `<rect x="${f1(L - 2 * s)}" y="${f1(top - 1 * s)}" width="${f1(w + 4 * s)}" height="${f1(4 * s)}" fill="#a5aabb"/>` + ledge(L - 2.5 * s, top - 1 * s, w + 5 * s, 3.2 * s, r) + icicles(L, R, top + 3 * s, s, r, 9);
    [-1, 1].forEach((d) => [0, 1].forEach((k) => {
      const wx = x + d * (42 + k * 24) * s - 6 * s;
      o += win(wx, top + 12 * s, 12 * s, 28 * s, r, { wake: k === 1 && d === 1 ? 61 : 0 });
      o += ledge(wx - 1.5 * s, top + 40 * s, 15 * s, 2.6 * s, r) + XK.pool(wx + 6 * s, G + 4 * s, 14 * s, 3 * s, 0.75);
    }));
    // the porch: four columns, a pediment with a wreath, steps up
    const pw = 56 * s, pt = top - 6 * s;
    o += `<rect x="${f1(x - pw / 2)}" y="${f1(pt + 10 * s)}" width="${f1(pw)}" height="${f1(G - pt - 10 * s)}" fill="#3b4256"/>`;
    o += `<path d="M${f1(x - 9 * s)} ${f1(G - 4.5 * s)} V${f1(G - 26 * s)} A${f1(9 * s)} ${f1(9 * s)} 0 0 1 ${f1(x + 9 * s)} ${f1(G - 26 * s)} V${f1(G - 4.5 * s)} Z" fill="url(#nDoor)"/>` + XK.pool(x, G + 4 * s, 34 * s, 7 * s, 1);
    [-1, -0.36, 0.36, 1].forEach((t) => { const cx = x + t * (pw / 2 - 4 * s); o += `<rect x="${f1(cx - 2.6 * s)}" y="${f1(pt + 10 * s)}" width="${f1(5.2 * s)}" height="${f1(G - pt - 15 * s)}" fill="#b6bccb"/><rect x="${f1(cx - 2.6 * s)}" y="${f1(pt + 10 * s)}" width="${f1(1.8 * s)}" height="${f1(G - pt - 15 * s)}" fill="#7e8599"/><rect x="${f1(cx - 3.6 * s)}" y="${f1(pt + 9 * s)}" width="${f1(7.2 * s)}" height="${f1(2.2 * s)}" fill="#c9cedb"/>`; });
    o += `<path d="${P([[x - pw / 2 - 4 * s, pt + 10 * s], [x, pt - 10 * s], [x + pw / 2 + 4 * s, pt + 10 * s]])}" fill="#a3a9b9"/><path d="${P([[x - pw / 2, pt + 8 * s], [x, pt - 6 * s], [x + pw / 2, pt + 8 * s]])}" fill="#7f869a"/>`;
    o += roofSnow(x - pw / 2 - 5 * s, x + pw / 2 + 5 * s, x, pt - 10 * s, pt + 10 * s, 4.6 * s, r);
    o += `<circle cx="${f1(x)}" cy="${f1(pt + 2.5 * s)}" r="${f1(4.2 * s)}" fill="none" stroke="${N.pine}" stroke-width="${f1(2.4 * s)}"/><path d="M${f1(x - 2 * s)} ${f1(pt + 6.4 * s)} l${f1(2 * s)} ${f1(-1.6 * s)} l${f1(2 * s)} ${f1(1.6 * s)}" fill="${N.red}"/>`;
    // garland swags along the porch beam with red bows
    let sw = ""; for (let i = 0; i < 3; i++) { const a = x - pw / 2 + (i * pw) / 3, b = a + pw / 3; sw += `<path d="M${f1(a)} ${f1(pt + 11 * s)} Q${f1((a + b) / 2)} ${f1(pt + 17 * s)} ${f1(b)} ${f1(pt + 11 * s)}" stroke="${N.pine}" stroke-width="${f1(2.4 * s)}" fill="none" stroke-linecap="round"/><circle cx="${f1(b)}" cy="${f1(pt + 11 * s)}" r="${f1(1.4 * s)}" fill="${N.red}"/>`; }
    o += sw;
    o += `<g class="n-eaves">${strand(x - pw / 2 - 4 * s, pt + 10 * s, x, pt - 9 * s, s, r, 0.6)}${strand(x, pt - 9 * s, x + pw / 2 + 4 * s, pt + 10 * s, s, r, 0.6)}</g>`;
    for (let i = 0; i < 3; i++) o += step(x - pw / 2 + 4 * s + i * 3 * s, x + pw / 2 - 4 * s - i * 3 * s, G - i * 2.4 * s + 0.6 * s, 2.8 * s, s);
    // the notice board on the lawn: the Nice List
    const nx = R + 14 * s;
    o += XK.castShadow(nx - 10 * s, nx + 10 * s, G, 26 * s) + `<g class="xv-nicelist"><rect x="${f1(nx - 8 * s)}" y="${f1(G - 22 * s)}" width="${f1(1.6 * s)}" height="${f1(22 * s)}" fill="${N.logS}"/><rect x="${f1(nx + 6.4 * s)}" y="${f1(G - 22 * s)}" width="${f1(1.6 * s)}" height="${f1(22 * s)}" fill="${N.logS}"/>`;
    o += `<rect x="${f1(nx - 10 * s)}" y="${f1(G - 30 * s)}" width="${f1(20 * s)}" height="${f1(16 * s)}" rx="${f1(1 * s)}" fill="${N.log}"/><rect x="${f1(nx - 8.4 * s)}" y="${f1(G - 28.4 * s)}" width="${f1(16.8 * s)}" height="${f1(12.8 * s)}" fill="#efe3c7"/>`;
    for (let i = 0; i < 4; i++) o += `<path d="M${f1(nx - 6.8 * s)} ${f1(G - 25.4 * s + i * 2.6 * s)} h${f1(r.range(7, 11) * s)}" stroke="#7d6a4c" stroke-width="${f1(0.7 * s)}"/><path d="M${f1(nx + 4.2 * s)} ${f1(G - 26 * s + i * 2.6 * s)} l${f1(0.8 * s)} ${f1(0.8 * s)} l${f1(1.6 * s)} ${f1(-1.8 * s)}" stroke="${i === 2 ? N.red : N.green}" stroke-width="${f1(0.7 * s)}" fill="none"/>`;
    o += ledge(nx - 10.5 * s, G - 30 * s, 21 * s, 2.6 * s, r) + `</g>`;
    return o + drift(L + 10 * s, G, 50 * s, 6 * s, r) + drift(R - 14 * s, G, 40 * s, 7 * s, r) + `</g>`;
  };

  // ---------- the gift shop ----------
  XK.giftShop = function (x, G, s, r) {
    const w = 80 * s, h1 = 30 * s, h2 = 26 * s, L = x - w / 2, R = x + w / 2, t1 = G - h1, t2 = t1 - h2, py = t2 - 30 * s, ov = 7 * s;
    const id = XK.id("gs");
    let o = `<g class="xv-shop">` + XK.castShadow(L, R, G, h1 + h2 + 30 * s);
    // chimney
    o += `<rect x="${f1(R - 20 * s)}" y="${f1(py + 6 * s)}" width="${f1(9 * s)}" height="${f1(26 * s)}" fill="${N.brickS}"/><rect x="${f1(R - 21.5 * s)}" y="${f1(py + 4 * s)}" width="${f1(12 * s)}" height="${f1(4 * s)}" rx="${f1(1 * s)}" fill="${N.brick}"/>` + ledge(R - 21.5 * s, py + 4 * s, 12 * s, 3.4 * s, r) + `<g class="n-smoke">${XK.smoke(R - 15.5 * s, py + 1 * s, { seed: Math.floor(r() * 1e6), puffs: 5, color: "#8d9bb6", scale: s })}</g>`;
    // upper storey: cream plaster with dark timbers
    o += wall(L, t2, w, h2 + 2 * s, [N.cream, "#bdb196", "#8f8670"], id + "u");
    o += `<path d="${P([[L, t2], [x, py + 4 * s], [R, t2]])}" fill="#a69b82"/><path d="${P([[L, t2], [x, py + 4 * s], [x, t2]])}" fill="#8f8670"/>`;
    let tb = `M${f1(L + 1 * s)} ${f1(t2)} V${f1(t1)} M${f1(R - 1 * s)} ${f1(t2)} V${f1(t1)} M${f1(L)} ${f1(t2 + 1 * s)} H${f1(R)} M${f1(x)} ${f1(py + 6 * s)} V${f1(t1)}`;
    [L + w * 0.18, L + w * 0.82].forEach((bx) => { tb += `M${f1(bx)} ${f1(t2)} V${f1(t1)}`; });
    tb += `M${f1(L + 2 * s)} ${f1(t1)} L${f1(L + w * 0.18)} ${f1(t2 + 3 * s)} M${f1(R - 2 * s)} ${f1(t1)} L${f1(L + w * 0.82)} ${f1(t2 + 3 * s)} M${f1(x - 14 * s)} ${f1(t2)} L${f1(x)} ${f1(py + 12 * s)} L${f1(x + 14 * s)} ${f1(t2)}`;
    o += `<path d="${tb}" stroke="${N.logD}" stroke-width="${f1(2 * s)}" fill="none"/>`;
    [x - 22 * s, x + 12 * s].forEach((wx, k) => { o += win(wx, t2 + 6 * s, 10 * s, 13 * s, r, { arch: false, wake: k ? 43 : 0 }) + ledge(wx - 1.5 * s, t2 + 19 * s, 13 * s, 2.4 * s, r); });
    o += win(x - 4 * s, py + 15 * s, 8 * s, 9 * s, r, { cross: false });
    // a steep gable roof with a deep overhang
    o += `<path d="${P([[L - ov, t2 + 3 * s], [x, py], [R + ov, t2 + 3 * s], [R + ov - 3 * s, t2 + 6 * s], [x, py + 6 * s], [L - ov + 3 * s, t2 + 6 * s]])}" fill="${N.roofS}"/>`;
    o += roofSnow(L - ov, R + ov, x, py, t2 + 3 * s, 6.5 * s, r) + icicles(L - ov, R + ov, t2 + 5 * s, s, r, 6);
    o += `<g class="n-eaves">${strand(L - ov + 3 * s, t2 + 5 * s, x, py + 2 * s, s, r, 1.2)}${strand(x, py + 2 * s, R + ov - 3 * s, t2 + 5 * s, s, r, 1.2)}</g>`;
    // the green shopfront with a bay window full of presents
    o += wall(L, t1, w, h1, ["#2f6b55", N.green, N.greenS], id + "s");
    o += `<rect x="${f1(L - 1 * s)}" y="${f1(t1 - 1 * s)}" width="${f1(w + 2 * s)}" height="${f1(4 * s)}" fill="${N.greenD}"/>`;
    const bw = 40 * s, bh = 19 * s, bx = L + 6 * s, by = G - bh - 3 * s;
    o += `<circle cx="${f1(bx + bw / 2)}" cy="${f1(by + bh / 2)}" r="${f1(bw * 0.9)}" fill="url(#nGlow)" class="n-winglow"/><rect x="${f1(bx)}" y="${f1(by)}" width="${f1(bw)}" height="${f1(bh)}" fill="url(#nPane)"/>`;
    // inside the window: a tiny tree, stacked presents, a hanging ornament
    o += `<path d="${P([[bx + bw * 0.78, by + 4 * s], [bx + bw * 0.7, by + bh - 3 * s], [bx + bw * 0.86, by + bh - 3 * s]])}" fill="#1f4a3a"/><circle cx="${f1(bx + bw * 0.78)}" cy="${f1(by + 3.5 * s)}" r="${f1(1 * s)}" fill="#fff4c0"/>`;
    o += present(bx + 4 * s, by + bh, 9 * s, 7 * s, N.red, N.gold, s * 0.8, false) + present(bx + 14 * s, by + bh, 7 * s, 9 * s, N.navy, N.cream, s * 0.8, false) + present(bx + 6 * s, by + bh - 7 * s, 6 * s, 5 * s, N.green, N.gold, s * 0.7, false) + present(bx + 22 * s, by + bh, 6 * s, 5 * s, N.cream, N.red, s * 0.7, false);
    o += `<path d="M${f1(bx + bw * 0.55)} ${f1(by)} V${f1(by + 5 * s)}" stroke="#6b4a24" stroke-width="${f1(0.4 * s)}"/><circle cx="${f1(bx + bw * 0.55)}" cy="${f1(by + 6.4 * s)}" r="${f1(1.5 * s)}" fill="${N.red}"/>`;
    o += `<path d="M${f1(bx + bw / 3)} ${f1(by)} V${f1(by + bh)} M${f1(bx + (bw * 2) / 3)} ${f1(by)} V${f1(by + bh)}" stroke="${N.greenD}" stroke-width="${f1(1 * s)}"/><rect x="${f1(bx - 1.6 * s)}" y="${f1(by - 1.6 * s)}" width="${f1(bw + 3.2 * s)}" height="${f1(bh + 3.2 * s)}" fill="none" stroke="${N.gold}" stroke-width="${f1(0.9 * s)}"/>` + ledge(bx - 2 * s, by + bh + 1.6 * s, bw + 4 * s, 2.6 * s, r);
    o += XK.pool(bx + bw / 2, G + 5 * s, 34 * s, 6 * s, 1);
    // the striped awning, scalloped, snow on top
    const aw = bw + 8 * s, ax = bx - 4 * s, ay = by - 9 * s;
    let st = ""; for (let i = 0; i < 8; i++) st += `<path d="${P([[ax + (aw * i) / 8, ay], [ax + (aw * (i + 1)) / 8, ay], [ax + (aw * (i + 1)) / 8 + 1.6 * s, ay + 7 * s], [ax + (aw * i) / 8 + 1.6 * s, ay + 7 * s]])}" fill="${i % 2 ? N.cream : N.red}"/>`;
    o += st + `<path d="M${f1(ax + 1.6 * s)} ${f1(ay + 7 * s)}${Array.from({ length: 8 }, (_, i) => ` q${f1(aw / 16)} ${f1(3 * s)} ${f1(aw / 8)} 0`).join("")}" fill="${N.redS}" opacity=".9"/><path d="M${f1(ax)} ${f1(ay)} H${f1(ax + aw)}" stroke="#000" stroke-width="${f1(0.6 * s)}" opacity=".3"/>` + ledge(ax - 1 * s, ay, aw + 2 * s, 3 * s, r);
    // door with a bell and a wreath; a hanging sign with a gift on it
    const dx = R - 16 * s;
    o += `<rect x="${f1(dx - 7 * s)}" y="${f1(G - 22 * s)}" width="${f1(14 * s)}" height="${f1(22 * s)}" fill="${N.redS}"/><rect x="${f1(dx - 5 * s)}" y="${f1(G - 20 * s)}" width="${f1(10 * s)}" height="${f1(9 * s)}" fill="url(#nPane)" opacity=".9"/><circle cx="${f1(dx + 4.6 * s)}" cy="${f1(G - 9 * s)}" r="${f1(0.9 * s)}" fill="${N.gold}"/>`;
    o += `<circle cx="${f1(dx)}" cy="${f1(G - 15.5 * s)}" r="${f1(3.4 * s)}" fill="none" stroke="${N.pine}" stroke-width="${f1(2 * s)}"/>` + XK.pool(dx, G + 3 * s, 12 * s, 3 * s, 0.7);
    o += `<path d="M${f1(R)} ${f1(t1 + 3 * s)} h${f1(12 * s)}" stroke="${N.iron}" stroke-width="${f1(1.2 * s)}"/><g class="xv-swing" style="transform-origin:${f1(R + 9 * s)}px ${f1(t1 + 3 * s)}px"><path d="M${f1(R + 5 * s)} ${f1(t1 + 3 * s)} v${f1(3 * s)} M${f1(R + 13 * s)} ${f1(t1 + 3 * s)} v${f1(3 * s)}" stroke="${N.iron}" stroke-width="${f1(0.6 * s)}"/><rect x="${f1(R + 3 * s)}" y="${f1(t1 + 6 * s)}" width="${f1(12 * s)}" height="${f1(11 * s)}" rx="${f1(1.4 * s)}" fill="${N.greenD}" stroke="${N.gold}" stroke-width="${f1(0.7 * s)}"/>${present(R + 5.6 * s, t1 + 15 * s, 6.8 * s, 5.6 * s, N.red, N.gold, s * 0.7, false)}</g>`;
    // presents stacked by the door
    o += present(R - 4 * s, G, 9 * s, 8 * s, N.navy, N.gold, s) + present(R + 4 * s, G, 7 * s, 6 * s, N.red, N.cream, s) + present(R - 2 * s, G - 8 * s, 6 * s, 5 * s, N.green, N.gold, s);
    o += `<g class="n-eaves">${strand(ax, ay + 7.6 * s, ax + aw, ay + 7.6 * s, s, r, 2)}</g>`;
    return o + drift(L + 4 * s, G, 24 * s, 4 * s, r) + `</g>`;
  };

  // ---------- the library ----------
  XK.library = function (x, G, s, r) {
    const w = 112 * s, h = 50 * s, L = x - w / 2, R = x + w / 2, top = G - h;
    const id = XK.id("lb");
    let o = `<g class="xv-lib">` + XK.castShadow(L, R, G, h + 56 * s);
    // the drum and the dome, with a lit lantern on top
    const dr = 26 * s, dt = top - 16 * s;
    o += wall(x - dr, dt, dr * 2, 18 * s, ["#8f3a3e", N.brick, N.brickD], id + "d");
    for (let i = -2; i <= 2; i++) o += win(x + i * 9 * s - 2.4 * s, dt + 4 * s, 4.8 * s, 9 * s, r, { cross: false });
    o += `<rect x="${f1(x - dr - 2 * s)}" y="${f1(dt - 2 * s)}" width="${f1(dr * 2 + 4 * s)}" height="${f1(3 * s)}" fill="#a5aabb"/>`;
    o += `<path d="M${f1(x - dr)} ${f1(dt - 1 * s)} A${f1(dr)} ${f1(dr * 0.9)} 0 0 1 ${f1(x + dr)} ${f1(dt - 1 * s)} Z" fill="#2c5a4f"/><path d="M${f1(x - dr)} ${f1(dt - 1 * s)} A${f1(dr)} ${f1(dr * 0.9)} 0 0 1 ${f1(x - dr * 0.1)} ${f1(dt - dr * 0.89)} Q${f1(x - dr * 0.5)} ${f1(dt - dr * 0.5)} ${f1(x - dr * 0.45)} ${f1(dt - 1 * s)} Z" fill="#1e4239"/>`;
    for (let i = -2; i <= 2; i++) o += `<path d="M${f1(x + i * dr * 0.38)} ${f1(dt - 1 * s)} Q${f1(x + i * dr * 0.22)} ${f1(dt - dr * 0.7)} ${f1(x)} ${f1(dt - dr * 0.9)}" stroke="#163830" stroke-width="${f1(0.8 * s)}" fill="none"/>`;
    // snow lies on the top of the dome and slides off the sides in tongues
    o += `<path d="M${f1(x - dr * 0.86)} ${f1(dt - dr * 0.42)} Q${f1(x - dr * 0.6)} ${f1(dt - dr * 0.86)} ${f1(x)} ${f1(dt - dr * 0.96)} Q${f1(x + dr * 0.6)} ${f1(dt - dr * 0.86)} ${f1(x + dr * 0.9)} ${f1(dt - dr * 0.38)} Q${f1(x + dr * 0.8)} ${f1(dt - dr * 0.28)} ${f1(x + dr * 0.72)} ${f1(dt - dr * 0.42)} Q${f1(x + dr * 0.55)} ${f1(dt - dr * 0.56)} ${f1(x + dr * 0.4)} ${f1(dt - dr * 0.5)} Q${f1(x)} ${f1(dt - dr * 0.66)} ${f1(x - dr * 0.4)} ${f1(dt - dr * 0.54)} Q${f1(x - dr * 0.7)} ${f1(dt - dr * 0.36)} ${f1(x - dr * 0.86)} ${f1(dt - dr * 0.42)} Z" fill="${N.snow}"/>`;
    o += `<path d="M${f1(x - dr * 0.2)} ${f1(dt - dr * 0.94)} Q${f1(x + dr * 0.4)} ${f1(dt - dr * 0.88)} ${f1(x + dr * 0.82)} ${f1(dt - dr * 0.46)}" stroke="${N.snowHi}" stroke-width="${f1(2.2 * s)}" fill="none" stroke-linecap="round" opacity=".9"/>`;
    const lt = dt - dr * 0.9 - 9 * s;
    o += `<circle cx="${f1(x)}" cy="${f1(lt + 4 * s)}" r="${f1(16 * s)}" fill="url(#nGlow)" class="n-flicker" style="animation-duration:6.3s"/><rect x="${f1(x - 3 * s)}" y="${f1(lt)}" width="${f1(6 * s)}" height="${f1(8 * s)}" fill="${N.winHot}" stroke="${N.iron}" stroke-width="${f1(0.7 * s)}"/><path d="${P([[x - 4.4 * s, lt], [x, lt - 5 * s], [x + 4.4 * s, lt]])}" fill="#2c5a4f"/><path d="M${f1(x - 4.6 * s)} ${f1(lt - 0.2 * s)} Q${f1(x)} ${f1(lt - 6.4 * s)} ${f1(x + 4.6 * s)} ${f1(lt - 0.2 * s)} Q${f1(x)} ${f1(lt - 3 * s)} ${f1(x - 4.6 * s)} ${f1(lt - 0.2 * s)} Z" fill="${N.snowHi}"/><path d="M${f1(x)} ${f1(lt - 5 * s)} v${f1(-4 * s)}" stroke="${N.gold}" stroke-width="${f1(0.8 * s)}"/>`;
    // brick hall, stone cornice and plinth
    o += wall(L, top, w, h, ["#8f3a3e", N.brick, N.brickD], id + "w");
    let br = ""; for (let yy = top + 5 * s, row = 0; yy < G - 2; yy += 5 * s, row++) for (let xx = L + (row % 2 ? 5 : 0) * s; xx < R - 6 * s; xx += 16 * s) if (r() < 0.45) br += `M${f1(xx)} ${f1(yy)} h${f1(8 * s)}`;
    o += `<path d="${br}" stroke="${N.brickD}" stroke-width="${f1(0.9 * s)}" opacity=".6"/>`;
    o += `<rect class="n-wash" x="${f1(L)}" y="${f1(top)}" width="${f1(w)}" height="${f1(h * 0.55)}" fill="url(#nWash)"/>`;
    o += `<rect x="${f1(L - 3 * s)}" y="${f1(top - 3 * s)}" width="${f1(w + 6 * s)}" height="${f1(5 * s)}" fill="#a5aabb"/><rect x="${f1(L - 3 * s)}" y="${f1(top + 1 * s)}" width="${f1(w + 6 * s)}" height="${f1(1.2 * s)}" fill="#6b7186"/>` + ledge(L - 3.5 * s, top - 3 * s, w + 7 * s, 3.4 * s, r) + icicles(L, R, top + 2 * s, s, r, 8);
    o += `<rect x="${f1(L - 2 * s)}" y="${f1(G - 4 * s)}" width="${f1(w + 4 * s)}" height="${f1(4 * s)}" fill="#6b7186"/>`;
    o += board(x, top + 5.5 * s, 34 * s, 7.4 * s, "LIBRARY", s, { fill: "#a5aabb", stroke: "#7d8498", ink: "#2b3348", fs: 5.6 * s });
    // tall arched windows full of books
    const BOOK = ["#7a2331", "#2c4a78", "#2d6450", "#9c7a3e", "#5d3a2c", "#e8dcc4"];
    [-1, 1].forEach((d) => [0, 1].forEach((k) => {
      const ww = 13 * s, wh = 30 * s, wx = x + d * (22 + k * 20) * s - ww / 2, wy = top + 15 * s;
      const cid = XK.id("bk");
      o += win(wx, wy, ww, wh, r, { cross: false });
      let bk = ""; for (let sh = 0; sh < 3; sh++) { const sy = wy + ww / 2 + 2 * s + sh * 7.2 * s; let bx2 = wx; while (bx2 < wx + ww) { const bw2 = r.range(1.1, 2.2) * s, bh2 = r.range(4, 6) * s; bk += `<rect x="${f1(bx2)}" y="${f1(sy + 6 * s - bh2)}" width="${f1(bw2)}" height="${f1(bh2)}" fill="${r.pick(BOOK)}" opacity=".78"/>`; bx2 += bw2 + 0.2 * s; } bk += `<rect x="${f1(wx)}" y="${f1(sy + 6 * s)}" width="${f1(ww)}" height="${f1(0.9 * s)}" fill="#5a3b20"/>`; }
      o += `<clipPath id="${cid}"><path d="M${f1(wx)} ${f1(wy + wh)} V${f1(wy + ww / 2)} A${f1(ww / 2)} ${f1(ww / 2)} 0 0 1 ${f1(wx + ww)} ${f1(wy + ww / 2)} V${f1(wy + wh)} Z"/></clipPath><g clip-path="url(#${cid})">${bk}</g>`;
      o += `<path d="M${f1(wx - 1.6 * s)} ${f1(wy + wh)} V${f1(wy + ww / 2)} A${f1(ww / 2 + 1.6 * s)} ${f1(ww / 2 + 1.6 * s)} 0 0 1 ${f1(wx + ww + 1.6 * s)} ${f1(wy + ww / 2)} V${f1(wy + wh)}" fill="none" stroke="#b9bfcd" stroke-width="${f1(1.4 * s)}"/>` + ledge(wx - 2 * s, wy + wh + 0.5 * s, ww + 4 * s, 2.6 * s, r);
      o += XK.pool(wx + ww / 2, G + 5 * s, 15 * s, 3.4 * s, 0.85);
    }));
    // the entrance: a stone surround, steps, two lamps
    o += `<path d="M${f1(x - 8 * s)} ${f1(G - 4 * s)} V${f1(G - 24 * s)} A${f1(8 * s)} ${f1(8 * s)} 0 0 1 ${f1(x + 8 * s)} ${f1(G - 24 * s)} V${f1(G - 4 * s)} Z" fill="url(#nDoor)"/><path d="M${f1(x - 10 * s)} ${f1(G - 4 * s)} V${f1(G - 24 * s)} A${f1(10 * s)} ${f1(10 * s)} 0 0 1 ${f1(x + 10 * s)} ${f1(G - 24 * s)} V${f1(G - 4 * s)}" fill="none" stroke="#b9bfcd" stroke-width="${f1(2.4 * s)}"/>`;
    o += `<path d="M${f1(x - 7 * s)} ${f1(G - 9 * s)} h${f1(14 * s)} M${f1(x - 6 * s)} ${f1(G - 15 * s)} h${f1(12 * s)}" stroke="#8a5a2a" stroke-width="${f1(1 * s)}" opacity=".5"/>`;
    for (let i = 0; i < 2; i++) o += step(x - 14 * s + i * 3 * s, x + 14 * s - i * 3 * s, G + 1 * s - i * 2.4 * s, 2.6 * s, s);
    o += XK.pool(x, G + 5 * s, 30 * s, 6 * s, 1) + XK.lamp(x - 20 * s, G, s * 0.55, r) + XK.lamp(x + 20 * s, G, s * 0.55, r);
    o += `<g class="n-eaves">${strand(L - 2 * s, top + 1.6 * s, x - 20 * s, top + 1.6 * s, s, r, 1.6)}${strand(x + 20 * s, top + 1.6 * s, R + 2 * s, top + 1.6 * s, s, r, 1.6)}</g>`;
    return o + drift(L + 10 * s, G, 40 * s, 6 * s, r) + drift(R - 10 * s, G, 36 * s, 5 * s, r) + `</g>`;
  };

  // ---------- the railway station ----------
  XK.stationHouse = function (x, G, s, r) {
    const w = 92 * s, h = 40 * s, L = x - w / 2, R = x + w / 2, top = G - h, py = top - 22 * s;
    const id = XK.id("sh");
    let o = `<g class="xv-station">` + XK.castShadow(L, R, G, h + 22 * s);
    // a hipped roof
    o += `<path d="${P([[L - 6 * s, top + 2 * s], [L + 18 * s, py], [R - 18 * s, py], [R + 6 * s, top + 2 * s]])}" fill="${N.roof}"/><path d="${P([[L - 6 * s, top + 2 * s], [L + 18 * s, py], [x - 10 * s, py], [x - 22 * s, top + 2 * s]])}" fill="${N.roofS}" opacity=".7"/>`;
    o += roofSnowPoly([[L - 6 * s, top + 2 * s], [L + 18 * s, py], [R - 18 * s, py], [R + 6 * s, top + 2 * s]], 5.6 * s, r);
    // board-and-batten walls in a deep oxblood with cream trim
    o += wall(L, top, w, h, ["#6e3a34", "#56302c", "#3c201f"], id + "w");
    let bb = ""; for (let xx = L + 4 * s; xx < R; xx += 4 * s) bb += `M${f1(xx)} ${f1(top)} V${f1(G)}`;
    o += `<path d="${bb}" stroke="#2a1716" stroke-width="${f1(0.8 * s)}" opacity=".7"/><path d="M${f1(L)} ${f1(G - 12 * s)} H${f1(R)}" stroke="${N.cream}" stroke-width="${f1(1.2 * s)}" opacity=".85"/>`;
    o += `<rect class="n-wash" x="${f1(L)}" y="${f1(top)}" width="${f1(w)}" height="${f1(h * 0.6)}" fill="url(#nWash)"/>`;
    // windows, a ticket window, a door
    [L + 12 * s, L + 28 * s, R - 22 * s].forEach((wx, k) => { o += win(wx, top + 12 * s, 10 * s, 15 * s, r, { arch: false, wake: k === 1 ? 37 : 0 }) + ledge(wx - 1.5 * s, top + 27 * s, 13 * s, 2.4 * s, r) + XK.pool(wx + 5 * s, G + 4 * s, 14 * s, 3 * s, 0.8); });
    o += `<rect x="${f1(x - 6 * s)}" y="${f1(G - 22 * s)}" width="${f1(12 * s)}" height="${f1(22 * s)}" fill="url(#nDoor)"/><rect x="${f1(x - 6 * s)}" y="${f1(G - 22 * s)}" width="${f1(12 * s)}" height="${f1(22 * s)}" fill="none" stroke="${N.cream}" stroke-width="${f1(1.2 * s)}"/>` + XK.pool(x, G + 4 * s, 18 * s, 4 * s, 1);
    // the platform canopy on brackets, its edge lit, a clock hanging under it
    const cy = top + 1 * s;
    o += `<path d="${P([[L - 14 * s, cy - 1 * s], [R + 14 * s, cy - 1 * s], [R + 18 * s, cy + 6 * s], [L - 18 * s, cy + 6 * s]])}" fill="${N.roofS}"/><path d="M${f1(L - 18 * s)} ${f1(cy + 6 * s)}${Array.from({ length: 18 }, () => ` l${f1((w + 36 * s) / 36)} ${f1(2 * s)} l${f1((w + 36 * s) / 36)} ${f1(-2 * s)}`).join("")}" fill="${N.cream}" opacity=".85"/>`;
    o += ledge(L - 15 * s, cy - 1 * s, w + 30 * s, 3.4 * s, r) + icicles(L - 18 * s, R + 18 * s, cy + 7 * s, s, r, 10);
    [L - 10 * s, R + 10 * s].forEach((px) => { o += `<rect x="${f1(px - 1.2 * s)}" y="${f1(cy + 6 * s)}" width="${f1(2.4 * s)}" height="${f1(G - cy - 6 * s)}" fill="${N.iron}"/><path d="M${f1(px)} ${f1(cy + 14 * s)} q${f1((px < x ? 1 : -1) * 6 * s)} 0 ${f1((px < x ? 1 : -1) * 6 * s)} ${f1(-8 * s)}" stroke="${N.iron}" stroke-width="${f1(1 * s)}" fill="none"/>`; });
    o += `<g class="n-eaves">${strand(L - 16 * s, cy + 7 * s, R + 16 * s, cy + 7 * s, s, r, 2.2)}</g>`;
    const kx = R + 2 * s, ky = cy + 14 * s;
    o += `<path d="M${f1(kx)} ${f1(cy + 6 * s)} V${f1(ky - 4 * s)}" stroke="${N.iron}" stroke-width="${f1(0.8 * s)}"/><circle cx="${f1(kx)}" cy="${f1(ky)}" r="${f1(4.6 * s)}" fill="${N.goldS}"/><circle cx="${f1(kx)}" cy="${f1(ky)}" r="${f1(3.8 * s)}" fill="#fff4d8"/><g data-clock="h" style="transform-origin:${f1(kx)}px ${f1(ky)}px;transform:rotate(305deg)"><path d="M${f1(kx)} ${f1(ky)} V${f1(ky - 2 * s)}" stroke="${N.ink}" stroke-width="${f1(0.8 * s)}"/></g><g data-clock="m" style="transform-origin:${f1(kx)}px ${f1(ky)}px;transform:rotate(60deg)"><path d="M${f1(kx)} ${f1(ky)} V${f1(ky - 3 * s)}" stroke="${N.ink}" stroke-width="${f1(0.6 * s)}"/></g>`;
    // the name board on the gable, a luggage cart of parcels, a bench
    o += board(x, py + 6 * s, 44 * s, 9 * s, "NORTH POLE", s, { fill: N.cream, stroke: "#7a2331", ink: "#3c201f", fs: 5.8 * s });
    const cx = L - 4 * s;
    o += `<g class="xv-cart"><rect x="${f1(cx - 14 * s)}" y="${f1(G - 7 * s)}" width="${f1(24 * s)}" height="${f1(2 * s)}" fill="${N.logS}"/><circle cx="${f1(cx - 10 * s)}" cy="${f1(G - 2.4 * s)}" r="${f1(2.4 * s)}" fill="${N.iron}"/><circle cx="${f1(cx + 6 * s)}" cy="${f1(G - 2.4 * s)}" r="${f1(2.4 * s)}" fill="${N.iron}"/><path d="M${f1(cx + 10 * s)} ${f1(G - 6 * s)} l${f1(5 * s)} ${f1(-9 * s)}" stroke="${N.logS}" stroke-width="${f1(1.2 * s)}"/>${parcel(cx - 13 * s, G - 7 * s, 9 * s, 7 * s, s)}${parcel(cx - 3 * s, G - 7 * s, 10 * s, 9 * s, s)}${parcel(cx - 10 * s, G - 14 * s, 7 * s, 5 * s, s)}</g>`;
    o += `<rect x="${f1(R - 6 * s)}" y="${f1(G - 7 * s)}" width="${f1(14 * s)}" height="${f1(1.6 * s)}" fill="${N.log}"/><rect x="${f1(R - 6 * s)}" y="${f1(G - 12 * s)}" width="${f1(14 * s)}" height="${f1(1.4 * s)}" fill="${N.log}"/><path d="M${f1(R - 5 * s)} ${f1(G - 7 * s)} v${f1(7 * s)} M${f1(R + 7 * s)} ${f1(G - 7 * s)} v${f1(7 * s)}" stroke="${N.iron}" stroke-width="${f1(1 * s)}"/><rect x="${f1(R - 6.4 * s)}" y="${f1(G - 7.8 * s)}" width="${f1(15 * s)}" height="${f1(1.2 * s)}" rx="${f1(0.6 * s)}" fill="${N.snow}"/>`;
    return o + drift(R + 18 * s, G, 24 * s, 5 * s, r) + `</g>`;
  };

  // ---------- the friend houses ----------
  // f: { key, name, style, accent, accentS, open, delivered, avatar: [c1, c2], fg, initials }
  // The door (.xv-door) swings open on a tap, the windows (.xv-hw) switch off and on; parcels on the porch stand for
  // orders still open, wrapped presents for orders delivered.
  function doorway(x, G, dw, dh, col, s, arch) {
    const top = G - dh;
    const shape = arch ? `M${f1(x - dw / 2)} ${f1(G)} V${f1(top + dw / 2)} A${f1(dw / 2)} ${f1(dw / 2)} 0 0 1 ${f1(x + dw / 2)} ${f1(top + dw / 2)} V${f1(G)} Z` : `M${f1(x - dw / 2)} ${f1(G)} V${f1(top)} H${f1(x + dw / 2)} V${f1(G)} Z`;
    const id = XK.id("dc");
    return `<clipPath id="${id}"><path d="${shape}"/></clipPath><path d="${shape}" fill="url(#nDoor)"/><g clip-path="url(#${id})"><rect x="${f1(x - dw / 2)}" y="${f1(G - dh * 0.3)}" width="${f1(dw)}" height="${f1(dh * 0.3)}" fill="#c4682e" opacity=".5"/></g>` +
      `<g class="xv-door" style="transform-origin:${f1(x - dw / 2)}px ${f1(G)}px"><path d="${shape}" fill="${col}"/><path d="M${f1(x - dw / 2 + 1.4 * s)} ${f1(G - 2 * s)} V${f1(top + (arch ? dw / 2 : 2 * s))} M${f1(x + dw / 2 - 1.4 * s)} ${f1(G - 2 * s)} V${f1(top + (arch ? dw / 2 : 2 * s))}" stroke="#000" stroke-width="${f1(0.6 * s)}" opacity=".25"/><circle cx="${f1(x + dw * 0.28)}" cy="${f1(G - dh * 0.45)}" r="${f1(0.9 * s)}" fill="${N.gold}"/><circle cx="${f1(x)}" cy="${f1(top + dh * 0.32)}" r="${f1(dw * 0.27)}" fill="none" stroke="${N.pine}" stroke-width="${f1(1.8 * s)}"/><circle cx="${f1(x)}" cy="${f1(top + dh * 0.32 + dw * 0.27)}" r="${f1(0.9 * s)}" fill="${N.red}"/></g>`;
  }
  const hwin = (x, y, w, h, r, o = {}) => `<g class="xv-hw">${win(x, y, w, h, r, o)}</g>`;
  function porchGoods(f, x0, x1, G, s, r) {
    // open orders: kraft parcels by the door, stacked up to six, a tag for the rest
    let o = "";
    const nP = Math.min(f.open, 6), slots = [[0, 0, 9, 7], [9.4, 0, 8, 9], [18, 0, 7, 6], [2, -7, 7, 5.6], [10.6, -9, 6, 5], [4, -12.6, 5, 4]];
    for (let i = 0; i < nP; i++) { const [dx, dy, ww, hh] = slots[i]; o += parcel(x1 + dx * s, G + dy * s, ww * s, hh * s, s); }
    if (f.open > 6) o += tag(x1 + 14 * s, G - 19 * s, `+${f.open - 6}`, s);
    // delivered: wrapped presents round a little porch tree
    const nG = Math.min(f.delivered, 8), C = [[N.red, N.gold], [N.navy, N.cream], [N.green, N.gold], [N.cream, N.red], [f.accent, N.gold], [N.redS, N.cream], [N.navyS, N.gold], [N.greenS, N.cream]];
    if (f.delivered) {
      o += `<path d="${P([[x0, G - 26 * s], [x0 - 8 * s, G - 4 * s], [x0 + 8 * s, G - 4 * s]])}" fill="#1f4a3a"/><path d="${P([[x0, G - 26 * s], [x0 - 8 * s, G - 4 * s], [x0 - 2 * s, G - 4 * s]])}" fill="#163428"/><rect x="${f1(x0 - 1.2 * s)}" y="${f1(G - 4 * s)}" width="${f1(2.4 * s)}" height="${f1(4 * s)}" fill="${N.logS}"/><path d="M${f1(x0 - 4 * s)} ${f1(G - 21 * s)} l${f1(4 * s)} ${f1(-5 * s)} l${f1(4 * s)} ${f1(5 * s)}" fill="${N.snowHi}" opacity=".85"/><circle cx="${f1(x0)}" cy="${f1(G - 27 * s)}" r="${f1(1.2 * s)}" fill="#ffe7a8"/>`;
      o += `<g class="n-flicker" style="animation-duration:${f2(r.range(3, 6))}s">${[[-3, -18], [3, -13], [-4.5, -9], [2, -7], [0, -22]].map(([dx, dy], i) => `<circle cx="${f1(x0 + dx * s)}" cy="${f1(G + dy * s)}" r="${f1(0.9 * s)}" fill="${["#ffcf6b", "#ff8f73", "#fff1cf", "#9fdcb4", "#ffcf6b"][i]}"/>`).join("")}</g>`;
      const gs = [[-12, 0, 8, 6], [-4, 0, 7, 5], [3, 0, 8, 7], [-10, -6, 6, 5], [5, -7, 5.4, 4.4], [-16, 0, 5, 4], [10, 0, 6, 5], [-1, -5, 5, 4]];
      for (let i = 0; i < nG; i++) { const [dx, dy, ww, hh] = gs[i]; o += present(x0 + dx * s, G + dy * s, ww * s, hh * s, C[i][0], C[i][1], s * 0.85); }
      if (f.delivered > 8) o += tag(x0, G - 32 * s, `×${f.delivered}`, s);
    }
    return o;
  }
  function nameplate(f, x, G, s) {
    // a carved sign on a post by the path, with the friend's avatar on a round medallion
    const w = Math.max(30, f.name.length * 5.4 + 16) * s, y = G - 22 * s, ax = x - w / 2 + 6 * s, id = XK.id("av");
    return `<g class="xv-plate"><rect x="${f1(x - 1.2 * s)}" y="${f1(y)}" width="${f1(2.4 * s)}" height="${f1(22 * s)}" fill="${N.logS}"/>` +
      `<rect x="${f1(x - w / 2)}" y="${f1(y - 6 * s)}" width="${f1(w)}" height="${f1(11 * s)}" rx="${f1(2 * s)}" fill="${N.log}" stroke="${N.gold}" stroke-width="${f1(0.7 * s)}"/>` +
      `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${f.avatar[0]}"/><stop offset="1" stop-color="${f.avatar[1]}"/></linearGradient></defs><circle cx="${f1(ax)}" cy="${f1(y - 0.5 * s)}" r="${f1(4.6 * s)}" fill="url(#${id})" stroke="${N.cream}" stroke-width="${f1(0.7 * s)}"/><text x="${f1(ax)}" y="${f1(y + 1.3 * s)}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-weight="700" font-size="${f1(4.4 * s)}" fill="${f.fg}">${f.initials}</text>` +
      `<text x="${f1(ax + 7 * s)}" y="${f1(y + 1.6 * s)}" font-family="Fredoka, ui-rounded, system-ui, sans-serif" font-weight="600" font-size="${f1(6.2 * s)}" fill="${N.cream}" letter-spacing=".02em">${f.name}</text>` +
      `<path d="M${f1(x - w / 2 - 0.6 * s)} ${f1(y - 6 * s)} q${f1(w / 2)} ${f1(-2.6 * s)} ${f1(w + 1.2 * s)} 0 Z" fill="${N.snowHi}"/></g>`;
  }

  XK.friendHouse = function (x, G, s, r, f) {
    const A = f.accent, AS = f.accentS;
    let o = `<g class="xv-house xv-h-${f.key}" data-house="${f.key}">`, front = "";
    let doorX = x, doorW = 12 * s, doorH = 20 * s, L, R, H;
    if (f.style === "aframe") {
      // Abram: an A-frame with a glass gable, a deck in front
      const w = 92 * s, apex = G - 112 * s; L = x - w / 2; R = x + w / 2; H = 112 * s;
      o += XK.castShadow(L, R, G, H);
      o += `<rect x="${f1(x + 14 * s)}" y="${f1(apex + 40 * s)}" width="${f1(8 * s)}" height="${f1(24 * s)}" fill="${N.brickS}"/><rect x="${f1(x + 12.5 * s)}" y="${f1(apex + 38 * s)}" width="${f1(11 * s)}" height="${f1(4 * s)}" rx="${f1(1 * s)}" fill="${N.brick}"/><g class="n-smoke">${XK.smoke(x + 18 * s, apex + 34 * s, { seed: Math.floor(r() * 1e6), puffs: 5, color: "#8d9bb6", scale: s })}</g>`;
      o += `<path d="${P([[L - 4 * s, G], [x, apex - 4 * s], [R + 4 * s, G], [R - 4 * s, G], [x, apex + 6 * s], [L + 4 * s, G]])}" fill="${N.roofS}"/>`;
      o += `<path d="${P([[L + 5 * s, G], [x, apex + 7 * s], [R - 5 * s, G]])}" fill="${N.logS}"/><path d="${P([[L + 5 * s, G], [x, apex + 7 * s], [x - 6 * s, G]])}" fill="${N.logD}"/>`;
      // the glass: a triangle of warm panes in a timber grid
      const gT = apex + 22 * s, gB = G - 26 * s, gw = ((gB - gT) / (G - apex)) * w * 0.9;
      o += `<g class="xv-hw"><circle class="n-winglow" cx="${f1(x)}" cy="${f1((gT + gB) / 2 + 6 * s)}" r="${f1(46 * s)}" fill="url(#nGlow)"/><path class="n-pane" d="${P([[x, gT], [x - gw / 2 - 10 * s, gB + 12 * s], [x + gw / 2 + 10 * s, gB + 12 * s]])}" fill="url(#nPane)"/></g>`;
      o += `<path d="M${f1(x)} ${f1(gT)} V${f1(gB + 12 * s)} M${f1(x - 18 * s)} ${f1(gB - 8 * s)} H${f1(x + 18 * s)} M${f1(x - 10 * s)} ${f1(gB - 28 * s)} H${f1(x + 10 * s)} M${f1(x - 13 * s)} ${f1(gB + 12 * s)} L${f1(x)} ${f1(gT + 18 * s)} L${f1(x + 13 * s)} ${f1(gB + 12 * s)}" stroke="${N.logD}" stroke-width="${f1(1.4 * s)}" fill="none"/>`;
      o += `<path d="${P([[L - 4 * s, G], [x, apex - 4 * s], [x, apex + 6 * s], [L + 4 * s, G]])}" fill="${A}" opacity=".9"/><path d="${P([[x, apex - 4 * s], [R + 4 * s, G], [R - 4 * s, G], [x, apex + 6 * s]])}" fill="${AS}"/>`;
      o += roofSnowPoly([[L - 4 * s, G - 4 * s], [x, apex - 4 * s], [R + 4 * s, G - 4 * s]], 7.5 * s, r);
      o += `<g class="n-eaves">${strand(L + 2 * s, G - 8 * s, x, apex + 4 * s, s, r, 0.8)}${strand(x, apex + 4 * s, R - 2 * s, G - 8 * s, s, r, 0.8)}</g>`;
      // the deck and its rail
      front += `<rect x="${f1(x - 30 * s)}" y="${f1(G - 6 * s)}" width="${f1(60 * s)}" height="${f1(6 * s)}" fill="${N.log}"/><rect x="${f1(x - 30 * s)}" y="${f1(G - 6.6 * s)}" width="${f1(60 * s)}" height="${f1(1.4 * s)}" fill="${N.snow}"/>`;
      doorW = 11 * s; doorH = 18 * s; doorX = x;
      o += doorway(doorX, G - 6 * s, doorW, doorH, A, s, false);
      front += XK.pool(x, G + 6 * s, 50 * s, 8 * s, 1);
    } else if (f.style === "saltbox") {
      // Alex: a two-storey saltbox in painted clapboard, shutters, a porch roof over the door
      const w = 78 * s, h = 54 * s, top = G - h, py = top - 30 * s; L = x - w / 2; R = x + w / 2; H = h + 30 * s;
      o += XK.castShadow(L, R, G, H);
      o += `<rect x="${f1(x - 4 * s)}" y="${f1(py - 6 * s)}" width="${f1(9 * s)}" height="${f1(20 * s)}" fill="${N.brickS}"/><rect x="${f1(x - 5.5 * s)}" y="${f1(py - 8 * s)}" width="${f1(12 * s)}" height="${f1(4 * s)}" rx="${f1(1 * s)}" fill="${N.brick}"/>` + ledge(x - 5.5 * s, py - 8 * s, 12 * s, 3.4 * s, r) + `<g class="n-smoke">${XK.smoke(x + 0.5 * s, py - 11 * s, { seed: Math.floor(r() * 1e6), puffs: 5, color: "#8d9bb6", scale: s })}</g>`;
      o += wall(L, top, w, h, [A, AS, "#10241c"], XK.id("sb"));
      let cl = ""; for (let yy = top + 3.6 * s; yy < G - 1; yy += 3.6 * s) cl += `M${f1(L)} ${f1(yy)} H${f1(R)}`;
      o += `<path d="${cl}" stroke="#000" stroke-width="${f1(0.5 * s)}" opacity=".25"/><path d="M${f1(L + 1 * s)} ${f1(top)} V${f1(G)} M${f1(R - 1 * s)} ${f1(top)} V${f1(G)}" stroke="${N.cream}" stroke-width="${f1(1.8 * s)}" opacity=".85"/>`;
      // asymmetric roof: short and steep at the front left, long down the right
      o += `<path d="${P([[L - 6 * s, top + 3 * s], [x - 14 * s, py], [R + 7 * s, top + 16 * s], [R + 7 * s, top + 19 * s], [x - 14 * s, py + 6 * s], [L - 3 * s, top + 6 * s]])}" fill="${N.roofS}"/>`;
      o += `<path d="${P([[R, top], [R, top + 16 * s], [x - 14 * s, py + 6 * s]])}" fill="${AS}"/>`;
      o += roofSnowPoly([[L - 6 * s, top + 3 * s], [x - 14 * s, py], [R + 7 * s, top + 16 * s]], 6.5 * s, r) + icicles(x - 14 * s, R + 7 * s, top + 8 * s, s, r, 5);
      o += `<g class="n-eaves">${strand(x - 12 * s, py + 3 * s, R + 5 * s, top + 18 * s, s, r, 1.2)}</g>`;
      [[L + 9 * s, top + 8 * s], [R - 21 * s, top + 8 * s], [L + 9 * s, top + 30 * s], [R - 21 * s, top + 30 * s]].forEach(([wx, wy], k) => {
        if (k === 2) return;
        o += hwin(wx, wy, 12 * s, 14 * s, r, { arch: false }) + `<rect x="${f1(wx - 4.2 * s)}" y="${f1(wy)}" width="${f1(3.6 * s)}" height="${f1(14 * s)}" fill="${N.navyS}"/><rect x="${f1(wx + 12.6 * s)}" y="${f1(wy)}" width="${f1(3.6 * s)}" height="${f1(14 * s)}" fill="${N.navyS}"/>` + ledge(wx - 4.5 * s, wy + 14 * s, 21 * s, 2.4 * s, r) + XK.pool(wx + 6 * s, G + 4 * s, 14 * s, 3 * s, k > 1 ? 0.9 : 0.5);
      });
      doorX = L + 16 * s; doorW = 11 * s; doorH = 20 * s;
      o += doorway(doorX, G, doorW, doorH, N.redS, s, false);
      o += `<path d="${P([[doorX - 11 * s, G - 22 * s], [doorX, G - 29 * s], [doorX + 11 * s, G - 22 * s]])}" fill="${N.roofS}"/>` + roofSnow(doorX - 12 * s, doorX + 12 * s, doorX, G - 29 * s, G - 22 * s, 3.2 * s, r) + `<path d="M${f1(doorX - 9 * s)} ${f1(G - 22 * s)} V${f1(G)} M${f1(doorX + 9 * s)} ${f1(G - 22 * s)} V${f1(G)}" stroke="${N.cream}" stroke-width="${f1(1.4 * s)}"/>`;
      front += XK.pool(doorX, G + 4 * s, 18 * s, 4 * s, 1);
    } else if (f.style === "log") {
      // Jaxon: a long low log cabin, a porch along the front, a big fieldstone chimney
      const w = 96 * s, h = 40 * s, top = G - h, py = top - 26 * s; L = x - w / 2; R = x + w / 2; H = h + 34 * s;
      o += XK.castShadow(L - 10 * s, R, G, H);
      // stone chimney on the left end
      const cx = L - 6 * s;
      let st = ""; for (let yy = py - 10 * s; yy < G; yy += 4.4 * s) for (let xx = cx; xx < cx + 13 * s; xx += r.range(3.6, 5.4) * s) st += `<rect x="${f1(xx)}" y="${f1(yy)}" width="${f1(r.range(3, 4.8) * s)}" height="${f1(3.8 * s)}" rx="${f1(1.2 * s)}" fill="${r.pick(["#6b7183", "#5b6174", "#7a8092", "#4e5466"])}"/>`;
      o += `<rect x="${f1(cx)}" y="${f1(py - 10 * s)}" width="${f1(13 * s)}" height="${f1(G - py + 10 * s)}" fill="#3e4456"/>${st}` + ledge(cx - 1 * s, py - 10 * s, 15 * s, 3.6 * s, r) + `<g class="n-smoke">${XK.smoke(cx + 6.5 * s, py - 13 * s, { seed: Math.floor(r() * 1e6), puffs: 6, color: "#8d9bb6", scale: 1.1 * s })}</g>`;
      o += wall(L, top, w, h, [N.log, N.logS, N.logD], XK.id("lg"));
      let logs = ""; for (let yy = top + 4.4 * s; yy < G; yy += 4.4 * s) logs += `M${f1(L)} ${f1(yy)} H${f1(R)}`;
      o += `<path d="${logs}" stroke="${N.logD}" stroke-width="${f1(0.8 * s)}" opacity=".75"/>`;
      for (let yy = top + 2 * s; yy < G; yy += 4.4 * s) o += `<circle cx="${f1(R + 1 * s)}" cy="${f1(yy)}" r="${f1(2.1 * s)}" fill="#6a4c3e"/><circle cx="${f1(R + 1 * s)}" cy="${f1(yy)}" r="${f1(1 * s)}" fill="#8a6a54"/>`;
      o += `<path d="${P([[L - 7 * s, top + 3 * s], [x, py], [R + 7 * s, top + 3 * s], [R + 4 * s, top + 6 * s], [x, py + 6 * s], [L - 4 * s, top + 6 * s]])}" fill="${N.roofS}"/><path d="${P([[L, top], [x, py + 6 * s], [R, top]])}" fill="${N.logS}"/>`;
      o += hwin(x - 5 * s, py + 12 * s, 10 * s, 9 * s, r, { cross: true });
      o += roofSnow(L - 7 * s, R + 7 * s, x, py, top + 3 * s, 7 * s, r) + icicles(L - 7 * s, R + 7 * s, top + 5 * s, s, r, 7);
      [L + 12 * s, R - 24 * s].forEach((wx) => { o += hwin(wx, top + 14 * s, 12 * s, 13 * s, r, { arch: false }) + ledge(wx - 1.5 * s, top + 27 * s, 15 * s, 2.6 * s, r) + XK.pool(wx + 6 * s, G + 5 * s, 16 * s, 3.6 * s, 0.9); });
      doorX = x + 4 * s; doorW = 12 * s; doorH = 21 * s;
      o += doorway(doorX, G, doorW, doorH, A, s, false);
      // porch roof on posts, accent trim, lights along it
      front += `<path d="${P([[L - 4 * s, top + 4 * s], [R + 4 * s, top + 4 * s], [R + 8 * s, top + 10 * s], [L - 8 * s, top + 10 * s]])}" fill="${N.roofS}"/><rect x="${f1(L - 8 * s)}" y="${f1(top + 9 * s)}" width="${f1(w + 16 * s)}" height="${f1(1.6 * s)}" fill="${A}"/>` + ledge(L - 5 * s, top + 4 * s, w + 10 * s, 3.4 * s, r);
      [L - 4 * s, x - 22 * s, x + 30 * s, R + 4 * s].forEach((px) => { front += `<rect x="${f1(px - 1.4 * s)}" y="${f1(top + 10 * s)}" width="${f1(2.8 * s)}" height="${f1(G - top - 10 * s)}" fill="${N.log}"/>`; });
      front += `<rect x="${f1(L - 6 * s)}" y="${f1(G - 9 * s)}" width="${f1(28 * s)}" height="${f1(1.6 * s)}" fill="${N.log}"/><rect x="${f1(L - 6 * s)}" y="${f1(G - 9.6 * s)}" width="${f1(28 * s)}" height="${f1(1.2 * s)}" fill="${N.snow}"/>`;
      front += `<g class="n-eaves">${strand(L - 6 * s, top + 11 * s, R + 6 * s, top + 11 * s, s, r, 2.4)}</g>` + XK.pool(doorX, G + 5 * s, 22 * s, 5 * s, 1);
    } else if (f.style === "victorian") {
      // Preston: a tall Victorian with a turret, a bay window and gingerbread trim, painted oxblood
      const w = 84 * s, h = 64 * s, top = G - h, py = top - 30 * s; L = x - w / 2; R = x + w / 2; H = h + 60 * s;
      o += XK.castShadow(L, R + 10 * s, G, H);
      o += wall(L, top, w, h, [A, AS, "#2a0d14"], XK.id("vc"));
      let cl = ""; for (let yy = top + 3.2 * s; yy < G - 1; yy += 3.2 * s) cl += `M${f1(L)} ${f1(yy)} H${f1(R)}`;
      o += `<path d="${cl}" stroke="#000" stroke-width="${f1(0.45 * s)}" opacity=".25"/><path d="M${f1(L)} ${f1(top + h * 0.48)} H${f1(R)}" stroke="${N.cream}" stroke-width="${f1(1.6 * s)}" opacity=".9"/>`;
      o += `<rect class="n-wash" x="${f1(L)}" y="${f1(top)}" width="${f1(w)}" height="${f1(h * 0.5)}" fill="url(#nWash)"/>`;
      o += `<path d="${P([[L - 6 * s, top + 3 * s], [x - 10 * s, py], [R - 22 * s, top + 3 * s]])}" fill="${N.roofS}"/>` + roofSnow(L - 6 * s, R - 20 * s, x - 10 * s, py, top + 3 * s, 6.2 * s, r);
      // gingerbread trim in the gable
      o += `<path d="M${f1(x - 26 * s)} ${f1(top + 1 * s)} Q${f1(x - 10 * s)} ${f1(py + 22 * s)} ${f1(x + 6 * s)} ${f1(top + 1 * s)}" stroke="${N.cream}" stroke-width="${f1(1.2 * s)}" fill="none"/>` + hwin(x - 15 * s, py + 14 * s, 10 * s, 12 * s, r, { cross: true });
      // turret on the right corner
      const tx = R - 8 * s, tr = 14 * s, tt = top - 26 * s;
      o += `<rect x="${f1(tx - tr)}" y="${f1(tt)}" width="${f1(tr * 2)}" height="${f1(G - tt)}" fill="${AS}"/><rect x="${f1(tx + tr * 0.4)}" y="${f1(tt)}" width="${f1(tr * 0.6)}" height="${f1(G - tt)}" fill="${A}"/><rect x="${f1(tx + tr - 1.5 * s)}" y="${f1(tt)}" width="${f1(1.5 * s)}" height="${f1(G - tt)}" fill="#a9bde0" opacity=".22"/>`;
      o += hwin(tx - 5 * s, tt + 8 * s, 10 * s, 16 * s, r, {}) + hwin(tx - 5 * s, top + 26 * s, 10 * s, 16 * s, r, {}) + ledge(tx - 6.5 * s, tt + 24 * s, 13 * s, 2.4 * s, r);
      o += `<path d="${P([[tx - tr - 4 * s, tt + 1 * s], [tx, tt - 34 * s], [tx + tr + 4 * s, tt + 1 * s]])}" fill="${N.roof}"/><path d="${P([[tx - tr - 4 * s, tt + 1 * s], [tx, tt - 34 * s], [tx - 2 * s, tt + 1 * s]])}" fill="${N.roofS}"/>`;
      o += roofSnowPoly([[tx - tr - 4 * s, tt + 1 * s], [tx, tt - 34 * s], [tx + tr + 4 * s, tt + 1 * s]], 4.6 * s, r) + `<path d="M${f1(tx)} ${f1(tt - 34 * s)} v${f1(-7 * s)}" stroke="${N.gold}" stroke-width="${f1(0.9 * s)}"/><circle cx="${f1(tx)}" cy="${f1(tt - 42 * s)}" r="${f1(1.6 * s)}" fill="${N.gold}"/>`;
      o += `<g class="n-eaves">${strand(L - 4 * s, top + 5 * s, x - 10 * s, py + 2 * s, s, r, 1)}${strand(x - 10 * s, py + 2 * s, R - 24 * s, top + 5 * s, s, r, 1)}${strand(tx - tr - 2 * s, tt + 2 * s, tx + tr + 2 * s, tt + 2 * s, s, r, 1.6)}</g>`;
      // upper windows, the bay window below with its own little roof
      o += hwin(L + 8 * s, top + 8 * s, 11 * s, 15 * s, r, { arch: false }) + ledge(L + 6.5 * s, top + 23 * s, 14 * s, 2.4 * s, r) + hwin(x - 4 * s, top + 8 * s, 11 * s, 15 * s, r, { arch: false, santa: 89 }) + ledge(x - 5.5 * s, top + 23 * s, 14 * s, 2.4 * s, r);
      const bx = L + 6 * s, bw = 26 * s, by = G - 24 * s;
      o += `<rect x="${f1(bx - 2 * s)}" y="${f1(by - 2 * s)}" width="${f1(bw + 4 * s)}" height="${f1(24 * s)}" fill="${N.cream}" opacity=".9"/>` + hwin(bx, by, bw, 16 * s, r, { arch: false, cross: false });
      o += `<path d="M${f1(bx + bw / 3)} ${f1(by)} V${f1(by + 16 * s)} M${f1(bx + (2 * bw) / 3)} ${f1(by)} V${f1(by + 16 * s)}" stroke="${N.cream}" stroke-width="${f1(1.2 * s)}"/><path d="${P([[bx - 4 * s, by - 2 * s], [bx + 2 * s, by - 8 * s], [bx + bw - 2 * s, by - 8 * s], [bx + bw + 4 * s, by - 2 * s]])}" fill="${N.roofS}"/>` + ledge(bx - 4 * s, by - 7 * s, bw + 8 * s, 3 * s, r) + XK.pool(bx + bw / 2, G + 5 * s, 28 * s, 5 * s, 1);
      doorX = x + 12 * s; doorW = 12 * s; doorH = 22 * s;
      o += `<rect x="${f1(doorX - 8 * s)}" y="${f1(G - 26 * s)}" width="${f1(16 * s)}" height="${f1(26 * s)}" fill="${N.cream}" opacity=".9"/>` + doorway(doorX, G, doorW, doorH, N.greenS, s, true);
      for (let i = 0; i < 2; i++) front += step(doorX - 10 * s + i * 2 * s, doorX + 10 * s - i * 2 * s, G + 1 * s - i * 2.2 * s, 2.4 * s, s);
      front += XK.pool(doorX, G + 5 * s, 18 * s, 4 * s, 1);
    } else {
      // Isaac: a storybook cottage, stone below and plaster above, a heavy curved roof, a round door and a round window
      const w = 76 * s, h = 34 * s, top = G - h, py = top - 30 * s; L = x - w / 2; R = x + w / 2; H = h + 36 * s;
      o += XK.castShadow(L, R, G, H);
      o += `<rect x="${f1(R - 22 * s)}" y="${f1(py - 2 * s)}" width="${f1(10 * s)}" height="${f1(26 * s)}" fill="${N.brickS}"/><path d="M${f1(R - 24 * s)} ${f1(py - 2 * s)} h${f1(14 * s)} l${f1(-2 * s)} ${f1(-4 * s)} h${f1(-10 * s)} Z" fill="${N.brick}"/>` + ledge(R - 24 * s, py - 6 * s, 14 * s, 3.4 * s, r) + `<g class="n-smoke">${XK.smoke(R - 17 * s, py - 9 * s, { seed: Math.floor(r() * 1e6), puffs: 5, color: "#8d9bb6", scale: s })}</g>`;
      o += wall(L, top, w, h, ["#a89f8c", "#8a8270", "#625b4c"], XK.id("ct"));
      let st = ""; for (let yy = G - 14 * s; yy < G; yy += 4 * s) for (let xx = L; xx < R; xx += r.range(4, 6.4) * s) st += `<rect x="${f1(xx)}" y="${f1(yy)}" width="${f1(r.range(3.6, 5.6) * s)}" height="${f1(3.4 * s)}" rx="${f1(1.4 * s)}" fill="${r.pick(["#6b7183", "#5b6174", "#7a8092"])}"/>`;
      o += st;
      // the curved roof: it swells over the eaves, with deep rounded snow
      const roof = `M${f1(L - 9 * s)} ${f1(top + 6 * s)} Q${f1(L - 2 * s)} ${f1(top - 4 * s)} ${f1(L + 10 * s)} ${f1(py + 10 * s)} Q${f1(x)} ${f1(py - 8 * s)} ${f1(R - 10 * s)} ${f1(py + 10 * s)} Q${f1(R + 2 * s)} ${f1(top - 4 * s)} ${f1(R + 9 * s)} ${f1(top + 6 * s)} Q${f1(x)} ${f1(top + 2 * s)} ${f1(L - 9 * s)} ${f1(top + 6 * s)} Z`;
      o += `<path d="${roof}" fill="${AS}"/><path d="M${f1(L - 9 * s)} ${f1(top + 6 * s)} Q${f1(L - 2 * s)} ${f1(top - 4 * s)} ${f1(L + 10 * s)} ${f1(py + 10 * s)} Q${f1(x - 10 * s)} ${f1(py)} ${f1(x - 6 * s)} ${f1(py + 2 * s)} Q${f1(x - 16 * s)} ${f1(top - 6 * s)} ${f1(x - 10 * s)} ${f1(top + 3 * s)} Q${f1(L)} ${f1(top + 3 * s)} ${f1(L - 9 * s)} ${f1(top + 6 * s)} Z" fill="#000" opacity=".22"/>`;
      o += roofSnowPoly([[L - 9 * s, top + 4 * s], [L + 4 * s, top - 12 * s], [L + 14 * s, py + 6 * s], [x, py - 2 * s], [R - 14 * s, py + 6 * s], [R - 4 * s, top - 12 * s], [R + 9 * s, top + 4 * s]], 9 * s, r) + icicles(L - 6 * s, R + 6 * s, top + 7 * s, s, r, 6);
      o += `<g class="n-eaves">${strand(L - 6 * s, top + 8 * s, R + 6 * s, top + 8 * s, s, r, 3.4)}</g>`;
      // round window in the roof, flower box with holly under the front window
      const rw = 5.5 * s, rcx = x - 4 * s, rcy = py + 18 * s;
      o += `<g class="xv-hw"><circle class="n-winglow" cx="${f1(rcx)}" cy="${f1(rcy)}" r="${f1(rw * 3)}" fill="url(#nGlow)"/><circle cx="${f1(rcx)}" cy="${f1(rcy)}" r="${f1(rw)}" fill="${N.winDark}"/><circle class="n-pane" cx="${f1(rcx)}" cy="${f1(rcy)}" r="${f1(rw)}" fill="url(#nPane)"/></g><circle cx="${f1(rcx)}" cy="${f1(rcy)}" r="${f1(rw + 1 * s)}" fill="none" stroke="${N.logD}" stroke-width="${f1(1.4 * s)}"/><path d="M${f1(rcx - rw)} ${f1(rcy)} H${f1(rcx + rw)} M${f1(rcx)} ${f1(rcy - rw)} V${f1(rcy + rw)}" stroke="${N.logD}" stroke-width="${f1(0.8 * s)}"/>`;
      const wx = L + 10 * s;
      o += hwin(wx, top + 8 * s, 16 * s, 13 * s, r, { arch: false }) + `<rect x="${f1(wx - 2 * s)}" y="${f1(top + 21 * s)}" width="${f1(20 * s)}" height="${f1(4 * s)}" fill="${N.logS}"/>`;
      for (let i = 0; i < 6; i++) o += `<circle cx="${f1(wx + i * 3.2 * s)}" cy="${f1(top + 20.6 * s)}" r="${f1(1.8 * s)}" fill="${N.pine}"/>${i % 2 ? `<circle cx="${f1(wx + i * 3.2 * s)}" cy="${f1(top + 19.4 * s)}" r="${f1(0.8 * s)}" fill="${N.red}"/>` : ""}`;
      o += ledge(wx - 2.4 * s, top + 21 * s, 21 * s, 2.4 * s, r) + XK.pool(wx + 8 * s, G + 5 * s, 18 * s, 4 * s, 0.9);
      o += hwin(R - 20 * s, top + 8 * s, 10 * s, 12 * s, r, {});
      doorX = x + 8 * s; doorW = 13 * s; doorH = 21 * s;
      o += doorway(doorX, G, doorW, doorH, A, s, true) + `<path d="M${f1(doorX - doorW / 2 - 1.6 * s)} ${f1(G)} V${f1(G - doorH + doorW / 2)} A${f1(doorW / 2 + 1.6 * s)} ${f1(doorW / 2 + 1.6 * s)} 0 0 1 ${f1(doorX + doorW / 2 + 1.6 * s)} ${f1(G - doorH + doorW / 2)} V${f1(G)}" fill="none" stroke="#7a8092" stroke-width="${f1(2 * s)}"/>`;
      front += XK.pool(doorX, G + 5 * s, 18 * s, 4 * s, 1);
    }
    // a lantern by the door, then the goods on the porch, then the nameplate and drifts
    o += `<g class="n-flicker" style="animation-duration:${f2(r.range(4, 7))}s"><circle cx="${f1(doorX + doorW / 2 + 4 * s)}" cy="${f1(G - doorH + 2 * s)}" r="${f1(10 * s)}" fill="url(#nGlow)"/><rect x="${f1(doorX + doorW / 2 + 2.6 * s)}" y="${f1(G - doorH)}" width="${f1(3 * s)}" height="${f1(4.4 * s)}" rx="${f1(0.6 * s)}" fill="${N.winHot}" stroke="${N.iron}" stroke-width="${f1(0.5 * s)}"/></g>`;
    o += front + porchGoods(f, L + 2 * s, doorX + doorW / 2 + 7 * s, G, s, r);
    o += drift(L + 4 * s, G, 30 * s, 5 * s, r) + drift(R - 4 * s, G, 26 * s, 6 * s, r);
    o += nameplate(f, R + 18 * s, G + 6 * s, s);
    return o + `</g>`;
  };

  // ---------- the pond's snowball forts ----------
  XK.fort = function (x, G, s, r, flip) {
    const d = flip ? -1 : 1;
    let o = `<g class="xv-fort">`;
    o += `<path d="M${f1(x - 18 * s)} ${f1(G + 1)} Q${f1(x - 16 * s)} ${f1(G - 12 * s)} ${f1(x)} ${f1(G - 13 * s)} Q${f1(x + 16 * s)} ${f1(G - 12 * s)} ${f1(x + 18 * s)} ${f1(G + 1)} Z" fill="${N.snowS}"/><path d="M${f1(x - 16 * s)} ${f1(G - 6 * s)} Q${f1(x - 12 * s)} ${f1(G - 13 * s)} ${f1(x)} ${f1(G - 13 * s)} Q${f1(x + 14 * s)} ${f1(G - 12 * s)} ${f1(x + 16 * s)} ${f1(G - 6 * s)}" stroke="${N.snowHi}" stroke-width="${f1(2 * s)}" fill="none" opacity=".8"/>`;
    for (let i = 0; i < 5; i++) o += `<circle cx="${f1(x + (i - 2) * 6 * s)}" cy="${f1(G - 13 * s)}" r="${f1(3.2 * s)}" fill="${i % 2 ? N.snow : N.snowHi}"/>`;
    o += `<g transform="translate(${f1(x + d * 6 * s)} ${f1(G - 4 * s)}) scale(${d} 1)"><g class="xv-thrower">${XK.elf("wave", s * 0.8, { tunic: flip ? N.red : N.green, hat: flip ? N.green : N.red, leg: N.cream, collar: N.cream, box: N.red })}</g></g>`;
    for (let i = 0; i < 4; i++) o += `<circle cx="${f1(x - d * (8 - i * 3) * s)}" cy="${f1(G - 1.6 * s)}" r="${f1(1.7 * s)}" fill="${N.snowHi}"/>`;
    return o + `</g>`;
  };
})();

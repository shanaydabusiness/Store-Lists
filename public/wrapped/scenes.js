/* Store Wrapped: the slides. Each scene is drawn for one person from the computed stats, as one 1080×1920 SVG.
   A scene returns null when the data can't support it (it's skipped, never padded with made-up numbers).
   Which slides run, and in what order, comes from the config (WRAPPED.slides in server/wrapped-config.js). */
(function () {
  const K = window.KIT, { C, T, G, A, W } = K;
  const S = window.WrappedStats;
  const MON = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  const up = (s) => String(s).toUpperCase();
  const pct = (x) => Math.round(x * 100) + "%";
  const and = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} & ${l[l.length - 1]}`);
  const dateLong = (s) => new Date(s + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" });
  const dateShort = (s) => new Date(s + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  const plural = (n, w, p) => `${n} ${n === 1 ? w : p || w + (w === w.toUpperCase() ? "S" : "s")}`;
  // money: whole dollars for big display, cents in fine print; "$•••" when amounts are hidden
  let HIDE = false, SOFAR = true;
  const $ = (v, cents = true) => HIDE ? "$•••" : "$" + v.toLocaleString("en-US", { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });
  const countMoney = (v) => (HIDE ? {} : { count: v, fmt: "money" });

  /* ---------- shared bits ---------- */
  const eyebrow = (text, x, y, rot, bg, ink, w) => G(x, y, rot, A("wipe", 0.05, K.tape(w || Math.min(900, K.width(text, "mo", 40) + 120), 84, bg, text, ink, 40, "mo")));
  const marker = (text, x, y, rot, fill, size = 62, d = 1.1, anchor = "middle", max = 940) => G(x, y, rot, A("rise", d, T(text, { x: 0, y: 0, size, cls: "mk", fill, anchor, max })));
  const confetti = (seed, colors) => {
    const r = K.rng(seed); let s = "";
    for (let i = 0; i < 70; i++) {
      const x = r() * W, y = 300 + r() * 1300, w = 14 + r() * 18, h = 8 + r() * 10, c = colors[i % colors.length];
      s += `<rect class="cf" x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" fill="${c}" style="--d:${(r() * 0.5).toFixed(2)}s;--r:${(r() * 720 - 360).toFixed(0)}deg;--y:${(-y - 100).toFixed(0)}px"/>`;
    }
    return `<g class="confetti noexport">${s}</g>`;
  };
  // A big stacked title from a phrase: lines balanced, each line as large as fits
  function stack(text, { x = W / 2, y, n, size, max = 960, cls = "fx", fill, gap = 0.9, anchor = "middle", rot = 0, anim = "slam", d = 0.15, step = 0.12, stroke, sw }) {
    const L = K.lines(up(text), n); let out = "", yy = 0;
    L.forEach((l, i) => { const sz = T.size(l, { cls, size, max }); yy += i ? sz * gap : 0; out += A(anim, d + i * step, T(l, { x: 0, y: yy, size: sz, cls, fill, anchor, stroke, sw })); });
    return { svg: G(x, y, rot, out), h: yy };
  }

  /* ---------- 1. Intro ---------- */
  function intro(c) {
    const { me } = c;
    let b = K.header(C.cream);
    b += G(540, 1180, 3, A("wipe", 0.55, K.torn(1200, 120, C.cream, "intro-strip", "tb", 10) + T("STORE WRAPPED · STORE WRAPPED · STORE WRAPPED · STORE WRAPPED", { x: 0, y: 16, size: 46, cls: "mo", fill: C.ink })));
    b += K.photo("star", 210, 1490, 400, -12, "swing", 0.9);
    b += K.photo("hero", 770, 1440, 640, -4, "drop", 0.75);
    b += G(70, 560, -5, A("slam", 0.1, T(up(me) + ",", { x: 0, y: 0, size: 250, max: 930, anchor: "start", fill: C.lime })));
    b += G(70, 760, -5, A("slam", 0.25, T("YOUR " + c.year, { x: 0, y: 0, size: 200, max: 930, anchor: "start", fill: C.cream })));
    b += G(70, 980, -5, A("slam", 0.4, T("WRAPPED", { x: 0, y: 0, size: 250, max: 930, anchor: "start", fill: C.pink, stroke: C.ink, sw: 14 })));
    b += G(660, 1080, -8, A("rise", 0.7, T("is here.", { x: 0, y: 0, size: 120, cls: "mk", fill: C.cream })));
    b += G(150, 380, 0, A("pop", 0.9, K.sparkle(40, C.lime))) + G(960, 930, 0, A("pop", 1.0, K.sparkle(54, C.cream)));
    if (SOFAR) b += G(350, 318, -5, A("wipe", 1.1, K.tape(580, 64, C.lime, "THE YEAR SO FAR · AS OF " + up(dateShort(c.R.today)), C.ink, 30, "mo")));
    b += K.footer(me, C.cobalt);
    return { id: "intro", name: "Intro", bg: C.cobalt, body: b, dur: 5 };
  }

  /* ---------- 1b. Nothing tracked (people with no orders this year) ---------- */
  function empty(c) {
    const { me, R } = c;
    let b = K.header(C.ink);
    b += stack(SOFAR ? "Nothing on the tracker for you yet this year" : "Nothing on the tracker for you this year", { y: 470, n: 4, size: 190, fill: C.ink, rot: -3 }).svg;
    // a blank receipt
    b += G(540, 1080, 3, A("drop", 0.6, `<path d="${K.receiptPath(560, 520)}" fill="#fff"/>` +
      T("STORE WRAPPED " + c.year, { x: 0, y: 90, size: 34, cls: "mo", fill: C.ink }) + T("- - - - - - - - - - - - - - -", { x: 0, y: 150, size: 30, cls: "mr", fill: C.ink }) +
      T("NO ITEMS", { x: 0, y: 250, size: 70, cls: "fx", fill: C.ink }) + T("- - - - - - - - - - - - - - -", { x: 0, y: 330, size: 30, cls: "mr", fill: C.ink }) +
      G(0, 400, 0, K.barcode(380, 60, C.ink, "empty"))));
    b += marker(`But you're still in the group. Here's how everyone did.`, 540, 1720, -2, C.red, 52, 1.0, "middle", 960);
    b += K.footer(me, C.cream, C.cream, C.ink);
    return { id: "empty", name: "Nothing tracked", bg: C.cream, body: b, dur: 6 };
  }

  /* ---------- 2. Total orders ---------- */
  function orders(c) {
    const { P, G: Gr, me } = c;
    const r = Gr.ranks.orders.find((x) => x.name === me), tied = Gr.ranks.orders.filter((x) => x.rank === r.rank).length > 1;
    let line;
    if (P.n === 1) line = "One order. Short and sweet.";
    else if (r.rank === 1 && Gr.people > 1) line = tied ? "Tied for the most in the group." : "More than anyone else in the group.";
    else line = `#${r.rank} in the group for orders.`;
    let b = K.header(C.cream);
    b += K.photo("boxes", 790, 600, 560, 8, "drop", 0.5);
    b += eyebrow("TOTAL ORDERS", 300, 470, -4, C.lime, C.ink, 460);
    const num = String(P.n), sz = T.size(num, { size: 1000, max: 940 });
    b += G(540, 1340, -3, A("slam", 0.15, T(num, { x: 16, y: 16, size: sz, fill: C.ink }) + T(num, { x: 0, y: 0, size: sz, fill: C.cream, count: P.n })));
    if (Gr.people > 1) b += G(250, 1440, -10, A("stamp", 0.9, K.starburst(170, 200, 18, C.lime, 7) + T(pct(P.shareN), { x: 0, y: 6, size: 110, fill: C.ink }) + T("OF THE GROUP'S", { x: 0, y: 52, size: 28, cls: "mo", fill: C.ink }) + T("ORDERS", { x: 0, y: 84, size: 28, cls: "mo", fill: C.ink })));
    b += marker(line, 640, 1690, -3, C.cream, 58, 1.2, "middle", 700);
    b += K.footer(me, C.red);
    return { id: "orders", name: "Total orders", bg: C.red, body: b, dur: 6 };
  }

  /* ---------- 3. Total order value: a printed receipt ---------- */
  function receipt(c) {
    const { P, G: Gr, me } = c;
    const bySpend = [...P.stores].sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
    const shown = bySpend.slice(0, bySpend.length > 7 ? 6 : 7), rest = bySpend.slice(shown.length);
    const w = 720, rowH = 54, h = 470 + shown.length * rowH + (rest.length ? rowH : 0) + 420;
    let rc = `<path d="${K.receiptPath(w, h)}" fill="#fffdf6"/>`;
    let y = 90;
    const row = (l, r, cls = "mr", size = 32) => { const s = T(l, { x: -w / 2 + 50, y, size, cls, fill: C.ink, anchor: "start", max: w - 330 }) + T(r, { x: w / 2 - 50, y, size, cls, fill: C.ink, anchor: "end" }); y += rowH; return s; };
    rc += T("STORE WRAPPED " + c.year, { x: 0, y, size: 44, cls: "mo", fill: C.ink }); y += 50;
    rc += T("THESQUIGGAS.STORE", { x: 0, y, size: 28, cls: "mr", fill: C.ink }); y += 70;
    rc += row("CUSTOMER", up(me)) + row("ORDERS", String(P.n)) + row("PERIOD", P.n > 1 ? `${up(dateShort(P.first.date))} – ${up(dateShort(P.last.date))}` : up(dateShort(P.first.date)));
    rc += T("- - - - - - - - - - - - - - - - - - -", { x: 0, y: y - 18, size: 30, cls: "mr", fill: C.ink }); y += 30;
    for (const s of shown) rc += row(up(s.name) + (s.n > 1 ? `  x${s.n}` : ""), $(s.value));
    if (rest.length) rc += row(`+ ${plural(rest.length, "MORE STORE")}`, $(rest.reduce((a, s) => a + s.value, 0)));
    rc += T("= = = = = = = = = = = = = = = = = = =", { x: 0, y: y - 18, size: 30, cls: "mr", fill: C.ink }); y += 60;
    rc += T("TOTAL ORDER VALUE", { x: 0, y, size: 40, cls: "mo", fill: C.ink }); y += 150;
    rc += T($(P.value), { x: 0, y, size: T.size($(P.value), { size: 150, max: w - 80 }), fill: C.ink, ...countMoney(P.value) }); y += 70;
    rc += G(0, y, 0, K.barcode(460, 80, C.ink, me)); y += 130;
    rc += T("THANK YOU. COME AGAIN.", { x: 0, y, size: 30, cls: "mr", fill: C.ink });
    let b = K.header(C.cream);
    b += G(540, 380, -2, A("left", 0.05, T("TOTAL ORDER VALUE", { x: 0, y: 0, size: 130, max: 980, fill: C.lime })));
    b += K.photo("card", 190, 640, 420, -18, "drop", 0.2);
    const top = Math.max(440, Math.round((440 + 1790 - h) / 2));
    b += G(560, top, 2, A("print", 0.25, rc));
    if (Gr.people > 1 && !HIDE) b += G(190, top + h - 190, -14, A("stamp", 1.4, `<circle r="118" fill="none" stroke="${C.red}" stroke-width="10"/><circle r="100" fill="none" stroke="${C.red}" stroke-width="4"/>` + T(pct(P.shareV), { x: 0, y: 4, size: 74, fill: C.red }) + T("OF THE GROUP", { x: 0, y: 44, size: 24, cls: "mo", fill: C.red })));
    b += K.footer(me, C.forest);
    return { id: "receipt", name: "Total order value", bg: C.forest, body: b, dur: 7 };
  }

  /* ---------- 4. Favorite store + the rest of the top five ---------- */
  function favorite(c) {
    const { P, me } = c;
    if (!P.favorite) return P.n >= 4 && P.neverTwice ? scatter(c) : null;
    const F = P.favorite, tie = F.stores.length > 1;
    let b = K.header(C.ink);
    b += eyebrow(tie ? "YOUR FAVORITE STORES" : "YOUR FAVORITE STORE", 330, 330, -3, C.ink, C.cream, 560);
    if (tie) {
      b += K.logo(F.stores[0].name, 330, 690, 340, -8, "circle", "peel", 0.3) + K.logo(F.stores[1].name, 750, 720, 340, 7, "circle", "peel", 0.45);
      b += G(540, 470, 0, A("pop", 0.8, T("IT'S A TIE", { x: 0, y: 0, size: 70, cls: "mk", fill: C.cream })));
    } else {
      b += G(540, 700, 0, A("draw", 0.7, K.scribbleCircle(270, 250, C.ink, 12, 4)));
      b += K.logo(F.stores[0].name, 540, 700, 420, -6, "circle", "peel", 0.3);
      b += K.photo("crown", 690, 470, 250, 16, "drop", 1.0);
    }
    const name = up(and(F.stores.map((s) => s.name)));
    b += G(540, 1110, -2, A("slam", 0.5, T(name, { x: 0, y: 0, size: 170, max: 980, fill: C.ink })));
    b += G(540, 1190, -2, A("rise", 0.7, T(tie ? `${F.n} ORDERS EACH` : `${plural(F.n, "ORDER")} · ${pct(F.share)} OF YOURS`, { x: 0, y: 0, size: 46, cls: "mo", fill: C.ink })));
    if (!tie && F.tiedOnCount > 1) b += marker(`Tied on orders with ${and(P.stores.filter((s) => s.n === F.n).slice(1).map((s) => s.name))}. More spent here.`, 540, 1260, -1, C.cream, 40, 0.9);
    const rest = P.top5.filter((s) => !F.stores.includes(s)).slice(0, 4);
    if (rest.length) {
      b += T("THE REST OF YOUR TOP 5", { x: 90, y: 1350, size: 34, cls: "mo", fill: C.ink, anchor: "start" });
      rest.forEach((s, i) => {
        const y = 1430 + i * 100, rank = P.top5.indexOf(s) + 1;
        b += G(540, y, i % 2 ? 1.5 : -1.5, A(i % 2 ? "right" : "left", 0.9 + i * 0.12,
          K.torn(900, 88, C.cream, "t5" + s.key, "lr", 9) + T("#" + rank, { x: -390, y: 22, size: 64, fill: C.red, anchor: "start" }) +
          K.logo(s.name, -250, 0, 66, 0, "circle", "fade", 0) + T(up(s.name), { x: -200, y: 18, size: 54, cls: "cn", fill: C.ink, anchor: "start", max: 480 }) +
          T(plural(s.n, "order"), { x: 410, y: 14, size: 34, cls: "mo", fill: C.ink, anchor: "end" })));
      });
    }
    b += K.footer(me, C.pink);
    return { id: "favorite", name: "Favorite store + top 5", bg: C.pink, body: b, dur: 7 };
  }
  // no favorite: every order at a different store
  function scatter(c) {
    const { P, me } = c, r = K.rng(me + "scatter");
    let b = K.header(C.ink);
    const list = P.stores.slice(0, 12);
    list.forEach((s, i) => {
      const col = i % 4, row = Math.floor(i / 4);
      b += K.logo(s.name, 180 + col * 240 + (r() - 0.5) * 50, 450 + row * 240 + (r() - 0.5) * 50, 170, (r() - 0.5) * 40, i % 2 ? "circle" : "square", "peel", 0.1 + i * 0.07);
    });
    b += G(540, 1300, -4, A("slam", 0.9, K.torn(980, 330, C.ink, "nt", "tblr", 16) + T(`${P.n} ORDERS.`, { x: 0, y: -20, size: 140, fill: C.cream }) + T(`${P.n} STORES.`, { x: 0, y: 120, size: 140, fill: C.lime })));
    b += marker("Never the same store twice.", 540, 1640, -2, C.ink, 66, 1.3);
    b += K.footer(me, C.pink);
    return { id: "favorite", name: "Favorite store (no repeats version)", bg: C.pink, body: b, dur: 6 };
  }

  /* ---------- 5. The big one: biggest order + average ---------- */
  function biggest(c) {
    const { P, G: Gr, me } = c;
    const O = P.biggest[0], one = P.n === 1;
    let b = K.header(C.cream);
    b += G(540, 400, -4, A("slam", 0.1, T(one ? "YOUR ONE ORDER" : "THE BIG ONE", { x: 0, y: 0, size: 190, max: 960, fill: C.cream, stroke: C.ink, sw: 12 })));
    // the price tag, swinging from its string
    const tag = `<path d="M-430 -200H300L430 0L300 200H-430Z" fill="#fff6e2"/><path d="M-430 -200H300L430 0L300 200H-430Z" fill="none" stroke="${C.ink}" stroke-opacity=".12" stroke-width="4" stroke-dasharray="10 10" transform="scale(.96)"/>` +
      `<circle cx="330" cy="0" r="26" fill="${C.orange}"/><circle cx="330" cy="0" r="26" fill="none" stroke="${C.ink}" stroke-opacity=".3" stroke-width="5"/>` +
      K.logo(O.store, -330, -100, 120, -6, "circle", "fade", 0) +
      T(up(O.store), { x: -250, y: -76, size: 66, cls: "cn", fill: C.ink, anchor: "start", max: 500 }) +
      T($(O.amount), { x: -60, y: 90, size: T.size($(O.amount), { size: 170, max: 660 }), fill: C.red, ...countMoney(O.amount) }) +
      T(up(dateLong(O.date)) + (P.biggest.length > 1 ? `  ·  ${P.biggest.length}× THIS AMOUNT` : ""), { x: -60, y: 160, size: 34, cls: "mo", fill: C.ink });
    b += G(540, 840, -8, `<path d="M330 -420 C 360 -300, 300 -120, 330 0" fill="none" stroke="#fff" stroke-width="6"/>` + A("swing", 0.35, tag, "330px -420px"));
    if (!one) {
      const ratio = P.avg / Gr.avg;
      const line = ratio >= 1.5 ? `${Math.round(ratio * 10) / 10}× the group average. Big-ticket energy.` : ratio >= 1.1 ? "Above the group average." : ratio > 0.9 ? "Right on the group average." : ratio > 0.6 ? "Under the group average. Keeping it light." : "Small baskets. Very sensible.";
      b += G(540, 1300, 2, A("left", 0.9, K.torn(860, 150, C.cream, "avg1", "lr", 10) + T("YOUR AVERAGE ORDER", { x: -390, y: -20, size: 34, cls: "mo", fill: C.ink, anchor: "start" }) + T($(P.avg), { x: -390, y: 52, size: 72, fill: C.ink, anchor: "start", ...countMoney(P.avg) })));
      b += G(560, 1470, -2, A("right", 1.05, K.torn(760, 110, C.ink, "avg2", "lr", 10) + T("GROUP AVERAGE", { x: -340, y: 12, size: 32, cls: "mo", fill: C.lime, anchor: "start" }) + T($(Gr.avg), { x: 340, y: 20, size: 56, fill: C.cream, anchor: "end" })));
      b += marker(line, 540, 1660, -3, C.ink, 54, 1.4);
    } else b += marker("One order. Made it count.", 540, 1560, -3, C.ink, 70, 1.0);
    b += K.footer(me, C.orange);
    return { id: "biggest", name: one ? "Your one order" : "Biggest order + average", bg: C.orange, body: b, dur: 7 };
  }

  /* ---------- 6. Busiest month: a loyalty punch card ---------- */
  function punch(c) {
    const { P, me } = c;
    if (!P.busiest) return null;
    const B = P.busiest;
    let b = K.header(C.ink);
    b += G(540, 380, -3, A("left", 0.05, T("BUSIEST MONTH", { x: 0, y: 0, size: 150, max: 960, fill: C.ink })));
    let card = `<rect x="-450" y="-290" width="900" height="580" rx="34" fill="${C.cream}"/><rect x="-450" y="-290" width="900" height="120" rx="34" fill="${C.cobalt}"/><rect x="-450" y="-210" width="900" height="40" fill="${C.cobalt}"/>` +
      T("STORE WRAPPED LOYALTY CARD", { x: -400, y: -215, size: 34, cls: "mo", fill: C.cream, anchor: "start" }) + T(up(me), { x: 400, y: -215, size: 34, cls: "mo", fill: C.lime, anchor: "end" });
    const slot = (i) => ({ x: -350 + (i % 6) * 140, y: -60 + Math.floor(i / 6) * 200 });
    P.months.forEach((m, i) => {
      const { x, y } = slot(i), peak = B.months.includes(i);
      card += T(MON[i], { x, y: y + 100, size: 28, cls: "mo", fill: C.ink, op: m.n ? 1 : 0.4 });
      if (!m.n) card += `<circle cx="${x}" cy="${y}" r="52" fill="none" stroke="${C.ink}" stroke-opacity=".25" stroke-width="4" stroke-dasharray="8 9"/>`;
      else if (!peak) card += G(x, y, 0, A("pop", 0.6 + i * 0.05, `<circle r="52" fill="${C.lime}"/><circle r="52" fill="none" stroke="${C.ink}" stroke-opacity=".25" stroke-width="3"/>` + T(String(m.n), { x: 0, y: 14, size: 40, cls: "mo", fill: C.ink })));
      else card += G(x, y, -12, A("stamp", 1.3, K.starburst(70, 92, 12, C.red, i) + T(String(m.n), { x: 0, y: 20, size: 62, fill: C.cream })));
    });
    b += G(540, 860, -4, A("pop", 0.25, card));
    b += K.photo("stamp", 950, 1130, 260, 20, "drop", 1.0);
    const label = B.months.length > 1 ? and(B.months.map((i) => MON[i])) : up(S.MONTHS[B.months[0]]);
    b += G(540, 1380, -2, A("slam", 1.5, T(label, { x: 0, y: 0, size: 230, max: 980, fill: C.ink })));
    b += G(540, 1460, -2, A("rise", 1.7, T(B.months.length > 1 ? `${B.n} ORDERS EACH · ${$(B.v)} TOGETHER` : `${plural(B.n, "ORDER")} · ${$(B.v)}`, { x: 0, y: 0, size: 44, cls: "mo", fill: C.ink })));
    b += G(540, 1600, 2, A("wipe", 1.9, K.torn(900, 92, C.ink, "pm", "lr", 10) + T(`ORDERS IN ${P.monthsActive} OF 12 MONTHS` + (P.streak.len >= 2 ? ` · ${P.streak.len} IN A ROW` : ""), { x: 0, y: 14, size: 36, cls: "mo", fill: C.lime, max: 840 })));
    b += K.footer(me, C.lime);
    return { id: "punch", name: "Busiest month", bg: C.lime, body: b, dur: 7 };
  }

  /* ---------- 7. Shopping habits ---------- */
  function habits(c) {
    const { P, me } = c;
    if (!P.favWeekday) return null;
    const F = P.favWeekday;
    let b = K.header(C.cream);
    b += eyebrow("SHOPPING HABITS", 290, 330, -3, C.lime, C.ink, 470);
    b += K.photo("calendar", 880, 450, 300, 7, "drop", 0.3);
    // the week as a row of day stickers, favourite circled
    "SMTWTFS".split("").forEach((d, i) => {
      const x = 120 + i * 140, fav = F.days.includes(i);
      b += G(x, 760, 0, A("pop", 0.2 + i * 0.06, `<circle r="56" fill="${fav ? C.lime : C.cream}" opacity="${P.weekdays[i] ? 1 : 0.35}"/>` + T(d, { x: 0, y: 18, size: 54, fill: C.ink }) + T(String(P.weekdays[i]), { x: 0, y: 112, size: 32, cls: "mo", fill: C.cream })));
      if (fav) b += G(x, 760, 0, A("draw", 0.9, K.scribbleCircle(84, 80, C.pink, 9, i)));
    });
    const day = F.days.length > 1 ? and(F.days.map((i) => S.WEEKDAYS[i].slice(0, 3))) : S.WEEKDAYS[F.days[0]];
    b += G(540, 1090, -5, A("slam", 0.7, T(up(day) + (F.days.length > 1 ? "" : "S"), { x: 0, y: 0, size: 270, max: 1000, fill: C.lime, stroke: C.ink, sw: 14 })));
    b += G(540, 1170, -5, A("rise", 0.9, T(`${F.n} OF ${P.n} ORDERS${F.days.length > 1 ? " EACH" : ""}`, { x: 0, y: 0, size: 46, cls: "mo", fill: C.cream })));
    // up to three more facts, each its own kind of sticker
    const facts = [];
    if (P.bestWeek.n >= 2) facts.push(["ORDERS IN", "ONE WEEK", P.bestWeek.n]);
    if (P.doubleDip >= 1) facts.push(["DAYS WITH", "2+ ORDERS", P.doubleDip]);
    if (P.weekend.n === 0 && P.n >= 4) facts.push(["WEEKEND", "ORDERS", 0]); else if (P.weekend.n) facts.push(["ON A", "WEEKEND", pct(P.weekend.share)]);
    if (P.fulfill && P.fulfill.n >= 2) facts.push(["DAYS TO", "FULFILLED", (Math.round(P.fulfill.avg * 10) / 10).toString()]);
    const spots = [[230, 1440, -8, "burst"], [560, 1520, 5, "circle"], [870, 1420, -4, "scallop"]];
    facts.slice(0, 3).forEach((f, i) => {
      const [x, y, rot, shape] = spots[i];
      const base = shape === "burst" ? K.starburst(140, 165, 16, C.pink, i) : shape === "circle" ? `<circle r="150" fill="${C.cream}"/>` : K.scallop(150, 16, C.lime);
      b += G(x, y, rot, A("stamp", 1.1 + i * 0.15, base + T(String(f[2]), { x: 0, y: 0, size: 110, fill: C.ink }) + T(f[0], { x: 0, y: 48, size: 26, cls: "mo", fill: C.ink }) + T(f[1], { x: 0, y: 80, size: 26, cls: "mo", fill: C.ink })));
    });
    b += K.footer(me, C.violet);
    return { id: "habits", name: "Shopping habits", bg: C.violet, body: b, dur: 7 };
  }

  /* ---------- 8. Store exploration ---------- */
  function explorer(c) {
    const { P, G: Gr, me } = c;
    if (P.stores.length < 3) return null;
    const num = String(P.stores.length), nw = K.width(num, "fx", 560);
    let b = K.header(C.cream);
    b += G(70, 900, -4, A("slam", 0.15, T(num, { x: 0, y: 0, size: 560, fill: C.lime, anchor: "start", count: P.stores.length })));
    b += G(70 + nw + 40, 640, -4, A("left", 0.4, T("DIFFERENT", { x: 0, y: 0, size: 110, max: 1000 - nw - 120, fill: C.cream, anchor: "start" }) + T("STORES", { x: 0, y: 110, size: 110, max: 1000 - nw - 120, fill: C.cream, anchor: "start" })));
    b += K.photo("compass", 200, 1560, 420, -12, "spin", 0.9);
    // categories as luggage labels
    const cats = P.categories.slice(0, 4);
    cats.forEach((ct, i) => {
      const top = i === 0;
      b += G(690, 1080 + i * 120, i % 2 ? 2 : -2, A("right", 0.6 + i * 0.12, K.torn(620, 96, top ? C.lime : C.cream, "cat" + ct.name, "lr", 9) +
        T(up(ct.name), { x: -280, y: 16, size: 44, cls: "cn", fill: C.ink, anchor: "start", max: 430 }) + T("×" + ct.n, { x: 280, y: 18, size: 52, fill: C.red, anchor: "end" })));
    });
    const only = P.stores.filter((s) => Gr.stores.find((g) => g.key === s.key).who.size === 1).length;
    const lines = [`${plural(P.categories.length, "CATEGORY", "CATEGORIES")}`];
    if (P.loyalty) lines.push(`${pct(P.loyalty)} OF ORDERS AT A REPEAT STORE`);
    if (Gr.people > 1 && only) lines.push(`${only} ONLY YOU ORDERED FROM`);
    lines.forEach((l, i) => (b += G(1010, 1600 + i * 60, 0, A("rise", 1.1 + i * 0.1, T(l, { x: 0, y: 0, size: 34, cls: "mo", fill: C.cream, anchor: "end", max: 620 })))));
    const ratio = P.stores.length / P.n;
    b += marker(ratio === 1 ? "A new store every single time." : ratio >= 0.8 ? "Basically a new store every time." : P.loyalty >= 0.5 ? "You know where you like to shop." : "Old favorites and new finds.", 540, 1000, -3, C.pink, 56, 1.0);
    b += K.footer(me, C.indigo);
    return { id: "explorer", name: "Store exploration", bg: C.indigo, body: b, dur: 7 };
  }

  /* ---------- 9. Store soulmate ---------- */
  function soulmate(c) {
    const { P, me } = c;
    if (!P.soulmate) return null;
    const M = P.soulmate;
    let b = K.header(C.red);
    b += G(540, 340, -3, A("left", 0.05, T("YOUR STORE SOULMATE", { x: 0, y: 0, size: 120, max: 980, fill: C.red })));
    b += K.avatar(me, 300, 780, 190, -6, "left", 0.3) + K.avatar(M.name, 780, 780, 190, 6, "right", 0.45);
    b += K.photo("heart", 540, 560, 300, -6, "pop", 0.9);
    b += G(540, 1180, -3, A("slam", 1.0, T(up(M.name), { x: 0, y: 0, size: 240, max: 960, fill: C.red })));
    b += T("YOU BOTH ORDERED FROM", { x: 540, y: 1280, size: 36, cls: "mo", fill: C.ink });
    const sh = M.shared.slice(0, 5), gap = Math.min(190, 900 / sh.length);
    sh.forEach((s, i) => (b += K.logo(s, 540 + (i - (sh.length - 1) / 2) * gap, 1420, 150, (i % 2 ? 6 : -6), "circle", "peel", 1.2 + i * 0.1)));
    b += G(540, 1600, 2, A("wipe", 1.6, K.torn(820, 90, C.ink, "sm", "lr", 10) + T(`${plural(M.shared.length, "STORE")} IN COMMON`, { x: 0, y: 14, size: 40, cls: "mo", fill: C.lime })));
    b += marker("Great minds shop alike.", 540, 1740, -2, C.red, 56, 1.8);
    b += K.footer(me, C.cream, C.cream, C.ink);
    return { id: "soulmate", name: "Store soulmate", bg: C.cream, body: b, dur: 6 };
  }

  /* ---------- 10. Achievements: a sticker sheet ---------- */
  const TIERS = { bronze: ["#d98b4a", C.ink], silver: ["#d7dce4", C.ink], gold: [C.gold, C.ink], legendary: [C.violet, C.lime] };
  function badgeSticker(bd, i) {
    const [fill, ink] = TIERS[bd.tier];
    const shape = bd.tier === "gold" ? K.starburst(150, 172, 20, fill, i) : bd.tier === "silver" ? K.scallop(160, 18, fill) : bd.tier === "legendary" ? `<path d="M0 -175L152 -88V88L0 175L-152 88V-88Z" fill="${fill}"/>` : `<circle r="160" fill="${fill}"/>`;
    const L = K.lines(up(bd.name), bd.name.length > 11 ? 2 : 1);
    let t = ""; L.forEach((l, j) => (t += T(l, { x: 0, y: (j - (L.length - 1) / 2) * 56 + 10, size: 56, max: 250, fill: ink })));
    return `<circle r="178" fill="#fff"/>` + shape + t + T(up(bd.tier), { x: 0, y: -92, size: 22, cls: "mo", fill: ink, ls: 3 }) +
      T(bd.holders === 1 ? "ONLY YOU" : `${bd.holders} OF ${bd.of}`, { x: 0, y: 110, size: 24, cls: "mo", fill: ink });
  }
  function badges(c) {
    const { P, me } = c;
    if (!P.badges || !P.badges.shown.length) return null;
    const list = P.badges.shown;
    let b = K.header(C.cobalt);
    b += G(70, 360, -2, A("left", 0.05, T("ACHIEVEMENTS", { x: 0, y: 0, size: 130, max: 700, fill: C.cobalt, anchor: "start" })));
    b += G(70, 430, -2, A("rise", 0.2, T(`${plural(P.badges.all.length, "BADGE")} EARNED · YOUR BEST ${list.length}`, { x: 0, y: 0, size: 32, cls: "mo", fill: C.ink, anchor: "start" })));
    const rows = Math.ceil(list.length / 2), sheetH = rows * 420 + 80;
    let sheet = `<rect x="-470" y="0" width="940" height="${sheetH}" rx="24" fill="#e8ecf7"/><rect x="-470" y="0" width="940" height="${sheetH}" rx="24" fill="none" stroke="${C.cobalt}" stroke-opacity=".2" stroke-width="4" stroke-dasharray="14 12"/>`;
    list.forEach((bd, i) => {
      const x = list.length === 1 ? 0 : i % 2 ? 225 : -225, y = 220 + Math.floor(i / 2) * 420;
      sheet += G(x, y, (i % 3 - 1) * 6, A("peel", 0.5 + i * 0.15, badgeSticker(bd, i)));
      sheet += T(up(bd.detail), { x, y: y + 215, size: 24, cls: "mo", fill: C.ink, max: 400 });
    });
    b += G(540, 500 + Math.max(0, Math.round((1260 - sheetH) / 2)), -1.5, A("rise", 0.3, sheet));
    b += K.photo("medal", 920, 470, 260, 10, "swing", 1.3);
    const big = list.some((x) => x.tier === "gold" || x.tier === "legendary");
    if (big) b += confetti(me + "badges", [C.gold, C.cobalt, C.pink, C.lime]);
    b += K.footer(me, C.cream, C.cobalt, C.cream);
    return { id: "badges", name: "Achievements", bg: C.cream, body: b, dur: 8, confetti: big };
  }

  /* ---------- 11. Shopping personality ---------- */
  const P_ART = { "big-spender": "card", loyalist: "heart", explorer: "compass", "frequent-flyer": "boxes", consistent: "calendar", binger: "cart", "weekend-warrior": "shades",
    specialist: "bags", trendsetter: "megaphone", copycat: "mirror", comeback: "rocket", sniper: "target", minimalist: "gift", wildcard: "dice" };
  function personality(c) {
    const { P, me } = c;
    const Y = P.personality; if (!Y) return null;
    const ink = Y.ink, bg = Y.color;
    let b = K.header(ink);
    b += eyebrow("YOUR SHOPPING PERSONALITY", 540, 330, -2, ink, bg, 760);
    b += G(540, 760, 0, A("spin", 0.4, K.starburst(330, 380, 22, ink, 9)));
    b += `<g opacity=".14">${G(540, 760, 0, A("spin", 0.4, K.starburst(330, 380, 22, bg, 9)))}</g>`;
    if (Y.id === "never-twice") P.stores.slice(0, 6).forEach((s, i) => (b += K.logo(s.name, 540 + Math.cos(i * 1.05) * 200, 760 + Math.sin(i * 1.05) * 200, 150, (i - 3) * 8, "circle", "peel", 0.8 + i * 0.08)));
    else b += K.photo(P_ART[Y.id] || "star", 540, 760, Y.id === "minimalist" ? 260 : 520, Y.id === "minimalist" ? 0 : -6, "pop", 0.8);
    const words = Y.title.replace(/^The /, "");
    const hasThe = /^The /.test(Y.title);
    if (hasThe) b += G(540, 1170, -4, A("rise", 1.1, T("THE", { x: 0, y: 0, size: 110, fill: ink })));
    const st = stack(words, { y: hasThe ? 1350 : 1250, n: words.length > 14 ? 2 : 1, size: 230, max: 980, fill: ink, rot: -4, d: 1.25 });
    b += st.svg;
    const yL = (hasThe ? 1350 : 1250) + st.h + 130;
    b += marker(Y.line, 540, yL, -3, ink, 54, 1.7);
    b += G(540, Math.min(yL + 120, 1750), 1.5, A("wipe", 1.9, K.torn(Math.min(980, K.width(Y.why, "mo", 32) + 100), 80, ink, "why" + Y.id, "lr", 8) + T(Y.why, { x: 0, y: 11, size: 32, cls: "mo", fill: bg, max: 900 })));
    b += confetti(me + "pers", [ink, C.pink, C.lime, C.cream]);
    b += K.footer(me, bg, bg, ink);
    return { id: "personality", name: "Shopping personality", bg, body: b, dur: 8, confetti: true };
  }

  /* ---------- 12. Group rankings: a podium ---------- */
  function podium(c) {
    const { G: Gr, me } = c;
    if (Gr.people < 2) return null;
    const R = Gr.ranks.value, top = R.slice(0, 3);
    let b = K.header(C.cream);
    b += G(540, 400, -3, A("slam", 0.05, T("THE PODIUM", { x: 0, y: 0, size: 190, max: 960, fill: C.cream })));
    b += G(540, 470, -3, A("rise", 0.2, T("RANKED BY TOTAL ORDER VALUE", { x: 0, y: 0, size: 36, cls: "mo", fill: C.lime })));
    const H = { 1: 520, 2: 400, 3: 300 }, X = [540, 220, 860], base = 1460;
    const order = [1, 0, 2].filter((i) => top[i]);
    for (const i of order) {
      const r = top[i], h = H[Math.min(r.rank, 3)] || 260, x = X[i], mine = r.name === me;
      b += G(x, base, 0, A("rise", 0.4 + (2 - i) * 0.2, `<rect x="-150" y="${-h}" width="300" height="${h}" fill="${mine ? C.lime : C.cream}"/><rect x="-150" y="${-h}" width="300" height="26" fill="${C.ink}" opacity=".12"/>` +
        T(String(r.rank), { x: 0, y: -h + 200, size: 200, fill: C.ink }) + T(up(r.name), { x: 0, y: -h + 270, size: 44, cls: "cn", fill: C.ink, max: 260 })));
      b += K.avatar(r.name, x, base - h - 120, 100, i === 0 ? -4 : 5, "drop", 1.0 + (2 - i) * 0.2, mine ? C.lime : "#fff");
    }
    b += K.photo("trophy", 900, 640, 300, 12, "drop", 1.6);
    const mine = (k) => Gr.ranks[k].find((r) => r.name === me);
    if (mine("orders")) {
      const items = [["ORDERS", mine("orders").rank], ["VALUE", mine("value").rank], ["STORES", mine("stores").rank]];
      b += T(`WHERE YOU PLACED`, { x: 540, y: 1560, size: 34, cls: "mo", fill: C.cream });
      items.forEach(([k, rk], i) => (b += G(260 + i * 280, 1680, (i - 1) * 6, A("stamp", 1.8 + i * 0.15, `<circle r="92" fill="${rk === 1 ? C.lime : C.cream}"/>` + T("#" + rk, { x: 0, y: 14, size: 80, fill: C.ink }) + T(k, { x: 0, y: 56, size: 24, cls: "mo", fill: C.ink })))));
    } else b += marker("Next year's podium is wide open.", 540, 1660, -2, C.cream, 60, 1.8);
    b += K.footer(me, C.cobalt);
    return { id: "podium", name: "Group rankings", bg: C.cobalt, body: b, dur: 7 };
  }

  /* ---------- 13. Group awards: one slide each, laid out by kind ---------- */
  const AW_ART = { "still-in-business": "cash", menace: "cash", "heavy-hitter": "cash", economy: "boxes", penny: "piggy", speedrunner: "stopwatch", patient: "stopwatch", mvp: "trophy",
    "universe-no": "cone", "double-trouble": "cone", trendsetter: "megaphone", "opening-act": "megaphone", copycat: "mirror", explorer: "compass", habit: "crown",
    ghost: "calendar", weekend: "calendar", weekday: "calendar", binge: "calendar" };
  const AW_LOOK = {
    money: { bg: C.forest, ink: C.lime, sub: C.cream },
    boxes: { bg: C.red, ink: C.cream, sub: C.lime },
    calendar: { bg: C.violet, ink: C.lime, sub: C.cream },
    store: { bg: C.pink, ink: C.ink, sub: C.cream },
    chaos: { bg: C.ink, ink: C.cream, sub: C.lime },
    megaphone: { bg: C.cream, ink: C.red, sub: C.ink },
    copy: { bg: C.pink, ink: C.cobalt, sub: C.cream },
    map: { bg: C.indigo, ink: C.lime, sub: C.cream },
    calm: { bg: "#bfe3c9", ink: C.forest, sub: C.ink },
  };
  const AW_ID_LOOK = { menace: { bg: C.red, ink: C.cream, sub: C.lime }, "heavy-hitter": { bg: C.ink, ink: C.gold, sub: C.cream }, economy: { bg: C.orange, ink: C.ink, sub: C.cream },
    mvp: { bg: C.cobalt, ink: C.cream, sub: C.lime }, speedrunner: { bg: C.lime, ink: C.ink, sub: C.cobalt }, patient: { bg: C.indigo, ink: C.pink, sub: C.cream }, binge: { bg: C.orange, ink: C.cream, sub: C.ink } };
  function award(c, a, idx, total) {
    const { me } = c, L = AW_ID_LOOK[a.id] || AW_LOOK[a.kind] || AW_LOOK.money;
    const won = a.winners.includes(me), flip = idx % 2 === 1;   // alternate layouts so awards in a row never look alike
    const art = a.id.startsWith("ambassador-") ? "crown" : AW_ART[a.id] || "trophy";
    const proof = HIDE && a.money ? a.proof.replace(/\$[\d,]+\.\d\d/g, "$•••") : a.proof;
    const feature = a.kind === "calendar" || a.store || a.id === "habit" || a.kind === "copy";
    let b = K.header(L.ink);
    b += eyebrow(total > 1 ? `YOUR AWARD ${idx + 1} OF ${total}` : "YOUR GROUP AWARD", 300, 320, -3, L.ink, L.bg, 470);
    // kind-specific backdrop
    if (a.kind === "chaos") for (let i = 0; i < 2; i++) b += G(540, 640 + i * 900, i ? 8 : -10, A("wipe", 0.1 + i * 0.2, `<rect x="-800" y="-50" width="1600" height="100" fill="${C.lime}"/>` + Array.from({ length: 30 }, (_, j) => `<path d="M${-800 + j * 60} 50l40 -100h30l-40 100z" fill="${C.ink}"/>`).join("")));
    if (a.kind === "megaphone") for (let i = 0; i < 3; i++) b += G(flip ? 640 : 300, flip ? 1330 : 1470, -30, A("draw", 1.0 + i * 0.1, K.stroke(`M${200 + i * 60} ${-120 - i * 40} q 60 ${120 + i * 40} 0 ${240 + i * 80}`, L.ink, 12)));
    const fx = flip ? 760 : 540, fy = flip ? 1230 : 820, fs = flip ? 0.72 : 0.85;
    if (a.kind === "calendar") b += G(fx, fy, 4, A("drop", 0.2, `<g transform="scale(${fs})"><rect x="-300" y="-300" width="600" height="600" rx="20" fill="#fff"/><rect x="-300" y="-300" width="600" height="150" rx="20" fill="${C.red}"/><rect x="-300" y="-180" width="600" height="30" fill="${C.red}"/>` + T("AWARD", { x: 0, y: -195, size: 70, fill: C.cream }) + `</g>`));
    if (a.store || a.id === "habit") { const sn = a.store || c.R.byName[a.winners[0]].favorite.stores[0].name; b += K.logo(sn, fx, fy, 380 * fs, -6, "circle", "peel", 0.3); }
    if (a.kind === "copy") { const st = c.R.byName[a.winners[0]].copies[0].store; b += `<g opacity=".35">${K.logo(st, fx - 70, fy - 40, 320 * fs, -10, "circle", "fade", 0.2)}</g>` + K.logo(st, fx + 60, fy, 320 * fs, 6, "circle", "peel", 0.5); }
    const n = a.winners.length;
    let ty, st;
    if (!flip) {
      a.winners.forEach((w, i) => (b += K.avatar(w, 540 + (i - (n - 1) / 2) * 300 + (feature ? 200 : 0), feature ? 1110 : 900, n > 1 ? 130 : feature ? 150 : 200, (i % 2 ? 6 : -6), "drop", 0.5 + i * 0.12)));
      if (feature && a.kind !== "calendar") b += K.photo(art, fx - 220, fy - 230, 220, -12, "drop", 0.9);
      else b += K.photo(art, a.kind === "chaos" ? 220 : 860, a.kind === "chaos" ? 1080 : 1100, 360, a.kind === "chaos" ? -25 : 10, "drop", 0.9);
      ty = feature ? 1400 : 1300;
      st = stack(a.title, { y: ty, n: a.title.length > 18 ? 2 : 1, size: 170, max: 980, fill: L.ink, rot: -3, d: 1.0 });
    } else {
      ty = 560;
      st = stack(a.title, { y: ty, n: a.title.length > 14 ? 2 : 1, size: 190, max: 980, fill: L.ink, rot: 3, d: 0.3, anim: "left" });
      a.winners.forEach((w, i) => (b += K.avatar(w, (feature ? 300 : 330) + i * 120, 1260 + i * 60, n > 1 ? 150 : 210, (i % 2 ? 8 : -8), "pop", 0.9 + i * 0.12)));
      if (!feature) b += K.photo(art, 790, 1260, 420, -8, "drop", 1.1);
      else b += K.photo(art, 900, fy - 280, 220, 12, "drop", 1.1);
    }
    b += st.svg;
    const ny = flip ? ty + st.h + 120 : ty + st.h + 110;
    b += G(540, ny, 0, A("rise", 1.4, T(up(and(a.winners)), { x: 0, y: 0, size: 54, cls: "mo", fill: L.sub })));
    b += marker(proof, 540, flip ? 1660 : Math.min(ty + st.h + 200, 1770), -2, L.sub, 44, 1.6, "middle", 980);
    if (won) b += G(flip ? 880 : 860, flip ? 1000 : 560, 14, A("stamp", 1.9, K.starburst(110, 130, 14, C.lime, 3) + T("THAT'S", { x: 0, y: -10, size: 36, cls: "mo", fill: C.ink }) + T("YOU!", { x: 0, y: 50, size: 74, fill: C.ink })));
    if (won) b += confetti(me + a.id, [C.lime, C.pink, C.cream, C.cobalt]);
    const lightBg = [C.cream, C.lime, "#bfe3c9"].includes(L.bg);
    b += K.footer(me, L.bg, lightBg ? C.ink : C.cream, lightBg ? C.cream : C.ink);
    return { id: "award-" + a.id, name: "Award: " + a.title, bg: L.bg, body: b, dur: 6, confetti: won };
  }

  /* ---------- 14. The squad: a line-up of everyone's personality ---------- */
  function squad(c) {
    const { R, me } = c;
    const ppl = R.people.filter((n) => R.byName[n].n);
    if (ppl.length < 2) return null;
    let b = "";
    for (let i = 0; i < 12; i++) b += `<line x1="0" x2="${W}" y1="${560 + i * 80}" y2="${560 + i * 80}" stroke="${C.ink}" stroke-opacity="${i % 2 ? 0.12 : 0.3}" stroke-width="4"/>` + (i % 2 ? "" : T(`${7 - i / 2}'`, { x: 40, y: 552 + i * 80, size: 30, cls: "mo", fill: C.ink, anchor: "start", op: 0.5 }));
    b += K.header(C.ink);
    b += G(540, 400, -2, A("slam", 0.05, T("THE SQUAD, " + c.year, { x: 0, y: 0, size: 170, max: 980, fill: C.ink })));
    const gap = Math.min(200, 960 / ppl.length);
    ppl.forEach((n, i) => {
      const x = 540 + (i - (ppl.length - 1) / 2) * gap, Pn = R.byName[n], y = 980 + (i % 2) * 40;
      b += K.avatar(n, x, y, Math.min(92, gap * 0.44), (i % 2 ? 4 : -4), "rise", 0.2 + i * 0.12, n === me ? C.lime : "#fff");
      b += G(x, y + 150, 0, A("rise", 0.3 + i * 0.12, `<rect x="${-gap * 0.46}" y="-40" width="${gap * 0.92}" height="76" fill="${C.ink}"/>` + T(up(n), { x: 0, y: 12, size: 34, cls: "mo", fill: C.cream, max: gap * 0.85 })));
      const L = K.lines(up(Pn.personality.title.replace(/^The /, "")), 2);
      b += G(x, y + 300 + (i % 2) * 70, (i % 2 ? 6 : -6), A("peel", 0.9 + i * 0.12, K.torn(gap * 0.96, 140, Pn.personality.color, "sq" + n, "tblr", 8) + L.map((l, j) => T(l, { x: 0, y: -8 + j * 46, size: 42, cls: "cn", fill: Pn.personality.ink, max: gap * 0.86 })).join("")));
      if (n === me) b += G(x, y - 170, 0, A("pop", 1.4, T("YOU", { x: 0, y: -40, size: 44, cls: "mk", fill: C.red }) + K.arrow(0, 60, C.red, 8)));
    });
    const none = R.people.filter((n) => !R.byName[n].n);
    if (none.length) b += T(`Not on the tracker this year: ${and(none)}`, { x: 540, y: 1740, size: 30, cls: "mo", fill: C.ink, op: 0.7 });
    b += K.footer(me, C.lime);
    return { id: "squad", name: "The squad (personality line-up)", bg: C.lime, body: b, dur: 7 };
  }

  /* ---------- 15. Group stats: the newspaper ---------- */
  function group(c) {
    const { G: Gr, R, me } = c;
    if (!Gr.n) return null;
    const fav = Gr.favorite[0], busy = Gr.busiestMonth, big = Gr.biggest[0];
    let p = `<rect x="-470" y="-740" width="940" height="1480" fill="#f4efe2"/>`;
    p += T("THE SQUIGGAS TIMES", { x: 0, y: -620, size: 110, cls: "an", fill: C.ink, max: 860 });
    p += `<rect x="-430" y="-590" width="860" height="6" fill="${C.ink}"/><rect x="-430" y="-540" width="860" height="2" fill="${C.ink}"/>`;
    p += T(`${SOFAR ? "THE YEAR SO FAR" : "YEAR IN REVIEW"} · ${c.year} · ${Gr.everyone} READERS`, { x: 0, y: -553, size: 26, cls: "mo", fill: C.ink, max: 840 });
    const head = K.lines(`GROUP PLACES ${Gr.n} ORDERS${HIDE ? "" : ", TOTALS " + $(Gr.value, false)}`, 2);
    head.forEach((l, i) => (p += T(l, { x: 0, y: -420 + i * 110, size: 110, cls: "an", fill: C.ink, max: 860 })));
    p += `<rect x="-430" y="-270" width="860" height="2" fill="${C.ink}"/>`;
    // photo box
    p += `<rect x="-430" y="-240" width="470" height="420" fill="#d8d1c0"/>` + G(-195, -30, -6, window.WR_ART.file("bags") ? `<image href="${window.WR_ART.file("bags")}" x="-170" y="-170" width="340" height="340"/>` : `<g transform="scale(.75)">${window.WR_ART.draw("gift")}</g>`) + T("PICTURED: THE EVIDENCE.", { x: -195, y: 220, size: 22, cls: "mo", fill: C.ink });
    // right column
    let y = -200;
    const col = (h, v, s) => { let o = T(h, { x: 80, y, size: 24, cls: "mo", fill: C.ink, anchor: "start" }) + T(v, { x: 80, y: y + 66, size: 64, cls: "an", fill: C.ink, anchor: "start", max: 350 }) + (s ? T(s, { x: 80, y: y + 104, size: 24, cls: "mr", fill: C.ink, anchor: "start", max: 350 }) : ""); y += 150; return o; };
    p += col("MOST POPULAR STORE", up(Gr.favorite.length > 1 ? and(Gr.favorite.map((s) => s.name)) : fav.name), Gr.favorite.length > 1 ? `${fav.n} orders each` : `${fav.n} orders by ${plural(fav.who.size, "person", "people")}`);
    p += col("BUSIEST MONTH", busy.length > 1 ? and(busy.map((m) => MON[m.i])) : up(S.MONTHS[busy[0].i]), `${busy[0].n} orders${busy.length > 1 ? " each" : ""}`);
    p += col("DIFFERENT STORES", String(Gr.stores.length), `${plural(Gr.categories, "category", "categories")}`);
    p += `<rect x="-430" y="220" width="860" height="2" fill="${C.ink}"/>`;
    const fact = (txt, yy) => T(txt, { x: -430, y: yy, size: 30, cls: "mr", fill: C.ink, anchor: "start", max: 860 });
    p += fact(`BIGGEST ORDER: ${up(big.by)} AT ${up(big.store)}, ${$(big.amount)}${Gr.biggest.length > 1 ? " (TIED)" : ""}`, 280);
    if (Gr.busiestDay[0].c >= 2) p += fact(`BUSIEST DAY: ${up(dateLong(Gr.busiestDay[0].date))}, ${Gr.busiestDay[0].c} ORDERS${Gr.busiestDay.length > 1 ? " (TIED)" : ""}`, 330);
    if (Gr.shared.length) p += fact(`MOST SHARED: ${up(Gr.shared[0].name)}, ORDERED BY ${Gr.shared[0].who.size} OF YOU`, 380);
    p += fact(`AVERAGE ORDER: ${$(Gr.avg)} · ${plural(Gr.people, "SHOPPER")}`, 430);
    p += `<rect x="-430" y="480" width="860" height="2" fill="${C.ink}"/>`;
    p += T(`CONTINUED ON PAGE ${c.year + 1}`, { x: 0, y: 560, size: 34, cls: "an", fill: C.ink });
    p += G(320, 640, -8, T("EXTRA!", { x: 0, y: 0, size: 80, cls: "mk", fill: C.red }));
    let b = G(540, 1060, -2, A("spin", 0.1, p));
    b += K.footer(me, C.ink, C.ink, C.cream);
    return { id: "group", name: "Group stats (newspaper)", bg: C.ink, body: b, dur: 9 };
  }

  /* ---------- 16. On deck for 2027 ---------- */
  function onDeck(c) {
    const { P, me } = c;
    if (!P.upNext || !P.upNext.length) return null;
    const list = P.upNext.slice(0, 4);
    let b = K.header(C.cream);
    b += G(540, 400, -3, A("slam", 0.05, T("ON DECK FOR " + (c.year + 1), { x: 0, y: 0, size: 160, max: 980, fill: C.cream })));
    b += marker("Already on your Up Next list.", 540, 500, -2, C.lime, 54, 0.3);
    const notes = list.length <= 2 ? [[310, 950, -6, "#ffe066"], [770, 1040, 5, C.pink]] : [[300, 800, -6, "#ffe066"], [780, 860, 5, C.pink], [320, 1280, 4, C.lime], [770, 1330, -5, "#ffe066"]];
    list.forEach((s, i) => {
      const [x, y, rot, col] = notes[i];
      b += G(x, y, rot, A("drop", 0.4 + i * 0.15, `<rect x="-200" y="-200" width="400" height="400" fill="${col}"/><path d="M-200 170 L-200 200 L-170 200 Z" fill="#000" opacity=".08"/>` +
        G(0, -200, -4, K.tape(170, 54, "rgba(255,255,255,.6)", "")) +
        K.logo(s, 0, -40, 150, 0, "circle", "fade", 0) + T(s, { x: 0, y: 120, size: 56, cls: "mk", fill: C.ink, max: 340 })));
    });
    b += K.photo("bags", 880, 1640, 340, 8, "drop", 1.0);
    b += K.footer(me, C.cobalt);
    return { id: "ondeck", name: "On deck for 2027", bg: C.cobalt, body: b, dur: 6 };
  }

  /* ---------- 16b. The awards ceremony: every group award on one programme ---------- */
  function ceremony(c) {
    const { R, me } = c;
    const list = [...R.awards].sort((a, b) => b.pri - a.pri || a.title.localeCompare(b.title)).slice(0, 8);
    if (list.length < 2) return null;
    let b = "";
    // stage lights
    for (let i = 0; i < 3; i++) b += `<path d="M${180 + i * 360} 0 L${60 + i * 360} 1920 L${330 + i * 360} 1920 Z" fill="${C.gold}" opacity=".07"/>`;
    b += K.header(C.gold);
    b += G(540, 400, -3, A("slam", 0.05, T("THE AWARDS", { x: 0, y: 0, size: 200, max: 960, fill: C.gold })));
    b += marker("And the winners are…", 540, 500, -3, C.cream, 60, 0.3);
    const top = 560, rowH = Math.min(150, Math.floor(1180 / list.length));
    list.forEach((a, i) => {
      const y = top + i * rowH + rowH / 2, mine = a.winners.includes(me), rot = i % 2 ? 1.2 : -1.2;
      const av = a.winners.slice(0, 2).map((w, j) => K.avatar(w, 330 + j * 60, 0, Math.min(46, rowH * 0.32), 0, "fade", 0, mine ? C.lime : "#fff")).join("");
      b += G(540, y, rot, A(i % 2 ? "right" : "left", 0.5 + i * 0.1,
        K.torn(960, rowH - 22, mine ? C.lime : C.cream, "cer" + a.id, "lr", 9) +
        T(up(a.title), { x: -440, y: -6, size: Math.min(50, rowH * 0.36), cls: "cn", fill: C.ink, anchor: "start", max: 700 }) +
        T(up(and(a.winners)), { x: -440, y: Math.min(40, rowH * 0.3), size: 26, cls: "mo", fill: mine ? C.ink : C.red, anchor: "start", max: 680 }) + av));
    });
    b += K.photo("trophy", 900, 1700, 260, 10, "drop", 1.4);
    b += K.footer(me, C.plum, C.cream, C.ink);
    return { id: "ceremony", name: "The awards (everyone's)", bg: C.plum, body: b, dur: 8 };
  }

  /* ---------- 17. The summary card (the one people share): a collage of their year ---------- */
  function summary(c) {
    const { P, G: Gr, me } = c;
    let b = "";
    // the card: an ink sheet with torn paper bits pasted on
    b += G(540, 1010, -1.5, `<rect x="-490" y="-890" width="980" height="1740" rx="36" fill="${C.ink}"/>`);
    b += G(910, 140, 14, K.tape(220, 60, "rgba(255,246,226,.75)", "")) + G(170, 1890, -10, K.tape(240, 60, "rgba(227,255,23,.8)", ""));
    b += T("STORE WRAPPED", { x: 110, y: 260, size: 72, fill: C.lime, anchor: "start" }) + K.ring(860, 236, 7, C.lime, 0.9);
    if (SOFAR) b += T("THE YEAR SO FAR", { x: 112, y: 306, size: 26, cls: "mo", fill: C.cream, anchor: "start" });
    b += K.photo("star", 990, 430, 190, 16, "swing", 1.3);
    b += K.avatar(me, 250, 500, 128, -6, "pop", 0.1);
    b += G(250, 500, 0, A("draw", 0.6, K.scribbleCircle(170, 170, C.pink, 9, 11)));
    b += G(420, 500, -4, A("left", 0.2, T(up(me), { x: 0, y: 34, size: 200, max: 460, fill: C.cream, anchor: "start" })));
    const cell = (x, y, rot, w, h, bg, seed, inner, anim = "pop", d = 0.4) => G(x, y, rot, A(anim, d, K.torn(w, h, bg, seed, "tblr", 10) + inner));
    if (!P.n) {
      b += G(540, 770, -2, A("wipe", 0.3, K.torn(880, 110, C.cream, "sumx", "lr", 10) + T("GROUP EDITION", { x: 0, y: 20, size: 66, fill: C.ink, ws: 16 })));
      b += cell(320, 1030, -3, 430, 300, C.red, "sx0", T("GROUP ORDERS", { x: -180, y: -90, size: 26, cls: "mo", fill: C.cream, anchor: "start" }) + T(String(Gr.n), { x: -180, y: 70, size: 150, fill: C.cream, anchor: "start", max: 370 }));
      b += cell(770, 1050, 2, 430, 300, C.cobalt, "sx1", T("GROUP ORDER VALUE", { x: -180, y: -90, size: 26, cls: "mo", fill: C.cream, anchor: "start" }) + T($(Gr.value, false), { x: -180, y: 60, size: 100, fill: C.cream, anchor: "start", max: 370 }), "pop", 0.5);
      b += cell(330, 1380, 2, 430, 300, C.pink, "sx2", T("MOST POPULAR", { x: -180, y: -90, size: 26, cls: "mo", fill: C.ink, anchor: "start" }) + T(up(Gr.favorite[0].name), { x: -180, y: 60, size: 80, fill: C.ink, anchor: "start", max: 370 }), "pop", 0.6);
      b += K.logo(Gr.favorite[0].name, 470, 1260, 110, 10, "circle", "peel", 0.9);
      b += cell(770, 1400, -3, 430, 300, C.lime, "sx3", T("STORES", { x: -180, y: -90, size: 26, cls: "mo", fill: C.ink, anchor: "start" }) + T(String(Gr.stores.length), { x: -180, y: 70, size: 150, fill: C.ink, anchor: "start" }), "pop", 0.7);
    } else {
      const Y = P.personality;
      b += G(540, 770, -2.5, A("wipe", 0.3, K.torn(900, 130, Y.color, "sumP", "lr", 10) + T(up(Y.title), { x: 0, y: 26, size: 78, max: 820, fill: Y.ink })));
      // orders: a big red torn number
      b += cell(300, 1040, -4, 400, 330, C.red, "sc0", T("TOTAL ORDERS", { x: -170, y: -110, size: 26, cls: "mo", fill: C.cream, anchor: "start" }) + T(String(P.n), { x: -170, y: 100, size: 220, fill: C.cream, anchor: "start", max: 340 }));
      // value: a little receipt
      const rh = 330, v = $(P.value, false);
      b += G(760, 880, 3, A("print", 0.5, `<path d="${K.receiptPath(420, rh, 16)}" fill="#fffdf6"/>` + T("TOTAL ORDER VALUE", { x: 0, y: 70, size: 26, cls: "mo", fill: C.ink }) + T("- - - - - - - - - - - - -", { x: 0, y: 108, size: 24, cls: "mr", fill: C.ink }) +
        T(v, { x: 0, y: 200, size: T.size(v, { size: 110, max: 360 }), fill: C.ink }) + G(0, 236, 0, K.barcode(300, 50, C.ink, me + "sum"))));
      // favorite (or top) store: its logo on a pink scrap
      const fav = P.favorite ? P.favorite.stores[0].name : P.stores[0].name;
      b += cell(330, 1420, 3, 430, 300, C.pink, "sc2", T(P.favorite ? "FAVORITE STORE" : "TOP STORE", { x: -180, y: -100, size: 26, cls: "mo", fill: C.ink, anchor: "start" }) + T(up(fav), { x: -180, y: 90, size: 76, fill: C.ink, anchor: "start", max: 370 }), "pop", 0.6);
      b += K.logo(fav, 485, 1285, 120, 10, "circle", "peel", 0.9);
      // rank: a lime starburst stamp
      const rk = Gr.ranks.value.find((r) => r.name === me);
      if (Gr.people > 1 && rk) b += G(770, 1360, -10, A("stamp", 1.0, K.starburst(190, 222, 20, C.lime, 5) + T(`#${rk.rank}`, { x: 0, y: 30, size: 150, fill: C.ink }) + T(`OF ${Gr.people} · ORDER VALUE`, { x: 0, y: 84, size: 24, cls: "mo", fill: C.ink })));
      else b += K.photo("trophy", 770, 1360, 320, 8, "drop", 1.0);
      // badges along the bottom, award on tape
      const bl = (P.badges?.shown || []).slice(0, 3);
      bl.forEach((bd, i) => (b += G(250 + i * 290, 1660, (i - 1) * 8, A("peel", 1.1 + i * 0.1, `<g transform="scale(.5)">${badgeSticker(bd, i)}</g>`))));
      const own = (P.awards || [])[0];
      if (own) b += G(540, 1800, -2, A("wipe", 1.4, K.torn(Math.min(960, K.width(up(own.title), "mo", 30) + 220), 70, C.cream, "suma", "lr", 8) + T("AWARD: " + up(own.title), { x: 0, y: 11, size: 30, cls: "mo", fill: C.ink, max: 900 })));
    }
    b += T("THESQUIGGAS.STORE", { x: 540, y: 1896, size: 30, cls: "mo", fill: C.ink });
    return { id: "summary", name: "Summary card (share this)", bg: C.pink, body: b, dur: 12, share: true };
  }

  /* ---------- 18. Closing ---------- */
  function closing(c) {
    const { me } = c;
    let b = K.header(C.cream);
    b += stack(`That's a wrap, ${me}.`, { y: 500, n: 3, size: 220, fill: C.cream, rot: -4 }).svg;
    b += G(540, 1080, -3, A("rise", 0.7, T(SOFAR ? "Happy holidays." : "Happy New Year.", { x: 0, y: 0, size: 100, cls: "mk", fill: C.lime })));
    b += G(540, 1170, -3, A("rise", 0.85, T(`SEE YOU IN ${c.year + 1}`, { x: 0, y: 0, size: 54, cls: "mo", fill: C.cream })));
    b += K.photo("popper", 190, 1500, 360, -30, "drop", 0.9);
    const icon = { replay: K.stroke("M14 -16 A22 22 0 1 0 22 4 M14 -16 L22 -30 M14 -16 L30 -12", C.ink, 7), save: K.stroke("M0 -24 V14 M-16 -2 L0 14 L16 -2 M-22 24 H22", C.ink, 7), close: "" };
    const btn = (y, label, act, fill, ink) => G(620, y, 0, A("rise", 1.1 + (y - 1300) / 1000, `<g data-act="${act}" class="noexport" role="button" style="cursor:pointer"><rect x="-320" y="-62" width="640" height="124" rx="62" fill="${fill}"/>` + (icon[act] ? G(-220, 0, 0, icon[act].replace(new RegExp(C.ink, "g"), ink)) : "") + T(label, { x: icon[act] ? 20 : 0, y: 18, size: 50, cls: "cn", fill: ink, max: 420 }) + `</g>`));
    b += btn(1350, "REPLAY", "replay", C.cream, C.ink) + btn(1500, "SAVE MY CARD", "save", C.lime, C.ink) + btn(1650, "BACK TO STORE LISTS", "close", C.ink, C.cream);
    b += confetti(me + "end", [C.lime, C.cream, C.pink, C.gold]);
    b += K.footer(me, C.red);
    return { id: "closing", name: "Closing", bg: C.red, body: b, dur: 0, confetti: true, end: true };
  }

  /* ---------- the running order ---------- */
  // opt: hide (amounts), slides (ids in order, from the config). Awards: the person's own, two at most.
  function deck(R, me, opt = {}) {
    HIDE = !!opt.hide; SOFAR = !R.final; K.st.hide = HIDE; K.st.year = R.year;
    const P = R.byName[me];
    const c = { R, P, G: R.group, me, year: R.year };
    const order = opt.slides || ["intro", "empty", "orders", "receipt", "favorite", "biggest", "punch", "habits", "explorer", "soulmate", "badges", "personality", "podium", "awards", "ceremony", "squad", "group", "ondeck", "summary", "closing"];
    const make = {
      intro: () => [intro(c)], empty: () => [P.n ? null : empty(c)],
      orders: () => [P.n ? orders(c) : null], receipt: () => [P.n ? receipt(c) : null], favorite: () => [P.n ? favorite(c) : null],
      biggest: () => [P.n ? biggest(c) : null], punch: () => [P.n ? punch(c) : null], habits: () => [P.n ? habits(c) : null],
      explorer: () => [P.n ? explorer(c) : null], soulmate: () => [P.n ? soulmate(c) : null], badges: () => [P.n ? badges(c) : null],
      personality: () => [P.n ? personality(c) : null], podium: () => [podium(c)],
      awards: () => { const aw = (P.awards || []).slice(0, 2); return aw.map((a, i) => award(c, a, i, aw.length)); },
      ceremony: () => [ceremony(c)], squad: () => [squad(c)], group: () => [group(c)], ondeck: () => [P.n ? onDeck(c) : null],
      summary: () => [summary(c)], closing: () => [closing(c)],
    };
    const out = order.flatMap((id) => (make[id] ? make[id]() : [])).filter(Boolean);
    return out.map((s) => ({ ...s, svg: K.frame(s.bg, s.body, R.peopleData) }));
  }

  window.SCENES = { deck };
})();

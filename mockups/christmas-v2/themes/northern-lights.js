/* Concept 4 · Northern Lights: a limited-time season event
   The brief asked for opening the site to feel like a Christmas event in a game, so this one takes that
   literally: an event banner with a live countdown, an advent reward track (Dec 1–25) where today's gift
   is waiting to be claimed, the four stats dealt as loot cards with rarity frames, all under an aurora
   over glacier ice. Status colours stay exactly as they are. */
(function () {
  const { rng, f1, f2 } = XK;

  // ---------- Sky: aurora curtains, faceted glacier, stars ----------
  function sky(root, ctx) {
    const phone = ctx.phone, r = rng(phone ? 61 : 1225 + (ctx.view === "stores" ? 5 : 0));
    const W = Math.round(root.getBoundingClientRect().width);
    const H = phone ? 300 : ctx.view === "stores" ? 700 : 520;
    const base = phone ? 172 : ctx.view === "stores" ? 600 : H - 150;           // glacier line
    let s = `<svg class="nl-sky-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="none">
      <defs>
        <linearGradient id="nlSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#02050d"/><stop offset=".55" stop-color="#061427"/><stop offset="1" stop-color="#0a2236"/></linearGradient>
        <linearGradient id="nlIceL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fe8e0"/><stop offset=".25" stop-color="#2b6f86"/><stop offset="1" stop-color="#0c2a40"/></linearGradient>
        <linearGradient id="nlIceR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a5a7c"/><stop offset="1" stop-color="#071a2b"/></linearGradient>
        <linearGradient id="nlShelf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bff6ff" stop-opacity=".55"/><stop offset=".08" stop-color="#3d8fae"/><stop offset=".5" stop-color="#0d2c44"/><stop offset="1" stop-color="#050d1a"/></linearGradient>
      </defs>
      <rect width="${W}" height="${H}" fill="url(#nlSky)"/>`;
    for (let i = 0; i < (phone ? 60 : 160); i++) {
      const x = r() * W, y = r() * base * 0.9, rr = r() < 0.9 ? r.range(0.4, 0.9) : r.range(1.1, 1.6);
      const tw = r() < 0.3 ? ` class="nl-star" style="animation-duration:${f2(r.range(2, 6.5))}s;animation-delay:${f2(-r.range(0, 6))}s"` : "";
      s += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f2(rr)}" fill="#eaf6ff" opacity="${f2(r.range(0.3, 0.9))}"${tw}/>`;
    }
    // glacier: faceted peaks, lit faces catching the aurora
    const peaks = (y0, amp, n, op, rim) => {
      let o = "";
      let x = -40;
      while (x < W + 40) {
        const w = r.range(W / n * 0.7, W / n * 1.4), h = r.range(amp * 0.45, amp), px = x + w * r.range(0.35, 0.6), py = y0 - h;
        const mid = [px + r.range(-w * 0.08, w * 0.08), y0 - h * r.range(0.25, 0.45)];
        o += `<path d="M${f1(x)} ${f1(y0)} L${f1(px)} ${f1(py)} L${f1(mid[0])} ${f1(mid[1])} L${f1(mid[0] - w * 0.12)} ${f1(y0)} Z" fill="url(#nlIceL)" opacity="${op}"/>`;
        o += `<path d="M${f1(px)} ${f1(py)} L${f1(x + w)} ${f1(y0)} L${f1(mid[0] - w * 0.12)} ${f1(y0)} L${f1(mid[0])} ${f1(mid[1])} Z" fill="url(#nlIceR)" opacity="${op}"/>`;
        if (rim) o += `<path d="M${f1(x + w * 0.08)} ${f1(y0 - h * 0.15)} L${f1(px)} ${f1(py)} L${f1(px + w * 0.2)} ${f1(py + h * 0.25)}" fill="none" stroke="#a8fff0" stroke-width=".9" opacity=".5"/>`;
        x += w * r.range(0.55, 0.8);
      }
      return o;
    };
    const tall = ctx.view === "stores" && !phone ? 0.75 : 1;
    s += `<g class="nl-ice">${peaks(base, (phone ? 60 : 130) * tall, phone ? 5 : 9, 0.55, false)}${peaks(base + (phone ? 8 : 14), (phone ? 42 : 90) * tall, phone ? 6 : 12, 1, true)}</g>`;
    // ice shelf with a bright rim, then dark water-ice
    const sp = []; for (let x = -20; x <= W + 20; x += W / (phone ? 6 : 14)) sp.push([x, base + (phone ? 6 : 10) + r.range(-3, 3)]);
    s += `<path d="M-20 ${H} L-20 ${f1(sp[0][1])}${XK.smooth(sp, 0.4)} L${W + 20} ${H} Z" fill="url(#nlShelf)"/>`;
    s += `</svg>`;
    // aurora: several curtains, each moving on its own long clock; rays come from a mask on the layer
    const cols = [["#3dffb0", "#1bd6a0"], ["#2fe0ff", "#19a7d6"], ["#9a74ff", "#6b4dff"], ["#ff6ad5", "#c13fb0"]];
    let a = "";
    const nC = phone ? 3 : 4;
    for (let i = 0; i < nC; i++) {
      const c = cols[i % cols.length], y0 = (phone ? 70 : 120) + i * (phone ? 26 : 34), amp = r.range(phone ? 18 : 30, phone ? 34 : 60), th = r.range(phone ? 70 : 110, phone ? 110 : 170);
      const ph = r() * 6.28, fq = r.range(1.4, 2.6);
      const top = [], bot = [];
      for (let k = 0; k <= 24; k++) {
        const x = -W * 0.15 + (W * 1.3 * k) / 24, t = k / 24;
        const y = y0 + Math.sin(t * Math.PI * fq + ph) * amp + Math.sin(t * Math.PI * 5.3 + ph * 2) * amp * 0.25;
        bot.push([x, y]); top.push([x, y - th * (0.65 + 0.35 * Math.sin(t * Math.PI * 3 + ph))]);
      }
      const d = `M${f1(bot[0][0])} ${f1(bot[0][1])}` + XK.smooth(bot, 0.6) + ` L${f1(top[24][0])} ${f1(top[24][1])}` + XK.smooth(top.slice().reverse(), 0.6) + " Z";
      a += `<svg class="nl-curtain nl-c${i}" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="none"><defs><linearGradient id="nlA${i}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${c[0]}" stop-opacity="0"/><stop offset=".06" stop-color="${c[0]}" stop-opacity=".95"/><stop offset=".3" stop-color="${c[1]}" stop-opacity=".45"/><stop offset="1" stop-color="${c[1]}" stop-opacity="0"/></linearGradient>
        <filter id="nlB${i}" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation="${phone ? 5 : 8}"/></filter></defs>
        <path d="${d}" fill="url(#nlA${i})" filter="url(#nlB${i})"/></svg>`;
    }
    const wrap = XK.deco(document.createElement("div"));
    wrap.className = "nl-sky";
    wrap.style.height = H + "px";
    wrap.innerHTML = s + `<div class="nl-aurora">${a}</div>` + `<i class="nl-shoot"></i><i class="nl-shoot nl-shoot2"></i>`;
    root.insertBefore(wrap, root.firstChild);
    return { H };
  }

  // ---------- Icons for the reward track ----------
  const gift = (c, rb, sz = 20) => `<svg viewBox="0 0 24 24" width="${sz}" height="${sz}" aria-hidden="true"><path d="M12 7 C9 2 4.5 3.5 6.5 6.8 C7.5 8 10 7.6 12 7 C14 7.6 16.5 8 17.5 6.8 C19.5 3.5 15 2 12 7 Z" fill="${rb}"/><rect x="3.5" y="7.5" width="17" height="4.5" rx="1" fill="${c}"/><rect x="4.5" y="12" width="15" height="9" rx="1.2" fill="${c}"/><rect x="4.5" y="12" width="15" height="2" fill="#000" opacity=".18"/><rect x="10.8" y="7.5" width="2.4" height="13.5" fill="${rb}"/></svg>`;
  const ornament = (c, sz = 22) => `<svg viewBox="0 0 24 24" width="${sz}" height="${sz}" aria-hidden="true"><rect x="10" y="3" width="4" height="3" rx=".8" fill="#e8c46a"/><circle cx="12" cy="14" r="8" fill="${c}"/><path d="M4.4 12.6 Q12 16.4 19.6 12.6 L19.8 14.6 Q12 18.4 4.2 14.6 Z" fill="#fff" opacity=".35"/><ellipse cx="9" cy="10.4" rx="2" ry="3" fill="#fff" opacity=".45" transform="rotate(-30 9 10.4)"/></svg>`;
  const check = `<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path d="M5 12.5 L10 17 L19 7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const lock = `<svg viewBox="0 0 24 24" width="10" height="10" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2" fill="currentColor"/><path d="M8 10.5 V8 a4 4 0 0 1 8 0 V10.5" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>`;

  function node(d, today) {
    const ms = d === 7 || d === 14 || d === 21, big = d === 25;
    const state = d < today ? "claimed" : d === today ? "today" : "locked";
    let icon;
    if (big) icon = gift("#c9283f", "#ffd66b", 30);
    else if (ms) icon = ornament(d === 7 ? "#2fe0ff" : d === 14 ? "#9a74ff" : "#3dffb0");
    else icon = gift(state === "locked" ? "#2a3d55" : ["#c9283f", "#1f8a5c", "#2f6fd6", "#c9283f", "#b0841f"][d % 5], state === "locked" ? "#3b5370" : "#ffd66b", 20);
    const badge = state === "claimed" ? `<span class="nl-badge">${check}</span>` : state === "locked" ? `<span class="nl-badge nl-lock">${lock}</span>` : "";
    return `<li class="nl-node nl-${state}${ms ? " nl-ms" : ""}${big ? " nl-big" : ""}"${state === "today" ? ' data-nl-claim=""' : ""}><span class="nl-orb">${icon}${badge}</span><span class="nl-day">${state === "today" ? "Claim" : d === 25 ? "Dec 25" : d}</span></li>`;
  }

  function countdown() {
    const now = new Date(), end = new Date(now.getFullYear(), 11, 25);
    let ms = Math.max(0, end - now);
    const d = Math.floor(ms / 864e5); ms -= d * 864e5;
    const h = Math.floor(ms / 36e5); ms -= h * 36e5;
    const m = Math.floor(ms / 6e4); ms -= m * 6e4;
    const sec = Math.floor(ms / 1e3);
    return [d, h, m, sec].map((n) => String(n).padStart(2, "0"));
  }

  function banner(ctx) {
    const today = new Date().getDate();
    const [d, h, m, s] = countdown();
    const days = ctx.phone ? [today - 2, today - 1, today, today + 1, today + 2, today + 3, 21, 25].filter((v, i, a) => v >= 1 && v <= 25 && a.indexOf(v) === i) : Array.from({ length: 25 }, (_, i) => i + 1);
    const pct = ctx.phone ? ((days.indexOf(today) + 0.5) / days.length) * 100 : ((today - 0.5) / 25) * 100;
    return `<section class="nl-event" aria-label="Season event: Northern Lights">
      <i class="nl-event-glow" aria-hidden="true"></i>
      <div class="nl-event-head">
        <div class="nl-event-title"><span class="nl-tag"><i></i>Season event</span><h2>Northern Lights</h2><p>Gift Hunt · Day ${today} of 25</p></div>
        <div class="nl-timer" aria-label="Event ends in ${+d} days ${+h} hours"><span class="nl-tl">Ends in</span><span class="nl-tc"><b>${d}</b><i>d</i></span><span class="nl-tc"><b>${h}</b><i>h</i></span><span class="nl-tc"><b>${m}</b><i>m</i></span><span class="nl-tc"><b class="nl-sec">${s}</b><i>s</i></span></div>
      </div>
      <div class="nl-track"><div class="nl-bar" aria-hidden="true"><i style="width:${f1(pct)}%"></i></div><ol>${days.map((v, i) => (ctx.phone && i > 0 && v - days[i - 1] > 1 ? `<li class="nl-gap" aria-hidden="true">···</li>` : "") + node(v, today)).join("")}</ol></div>
    </section>`;
  }

  // ---------- Loot cards ----------
  const RARITY = [
    { cls: "nl-legendary", name: "Legendary" },
    { cls: "nl-rare", name: "Rare" },
    { cls: "nl-epic", name: "Epic" },
    { cls: "nl-uncommon", name: "Uncommon" },
  ];
  const crown = `<svg class="nl-crown" viewBox="0 0 24 16" width="22" height="15" aria-hidden="true"><path d="M2 14 L3.5 4 L8.5 9 L12 2 L15.5 9 L20.5 4 L22 14 Z" fill="#ffd66b" stroke="#a8741f" stroke-width="1" stroke-linejoin="round"/><circle cx="12" cy="2.4" r="1.6" fill="#ff6ad5"/><circle cx="3.5" cy="4" r="1.3" fill="#2fe0ff"/><circle cx="20.5" cy="4" r="1.3" fill="#3dffb0"/></svg>`;
  function loot(el, i) {
    const R = RARITY[i % RARITY.length];
    el.classList.add("nl-loot", R.cls);
    el.insertAdjacentHTML("afterbegin", `<span class="nl-frame" aria-hidden="true"><i></i></span><span class="nl-face" aria-hidden="true"></span><span class="nl-holo" aria-hidden="true"></span>`);
    el.insertAdjacentHTML("beforeend", `<span class="nl-rarity" aria-hidden="true">${R.name}</span>`);
    const ts = el.querySelector(".top-shopper");
    if (ts) ts.insertAdjacentHTML("afterbegin", crown);
  }

  // ---------- Frost in a corner: a cold glow and a few small six-armed crystals ----------
  function crystal(x, y, R, r) {
    let d = "";
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3 + 0.26, x2 = x + Math.cos(a) * R, y2 = y + Math.sin(a) * R;
      d += `M${f1(x)} ${f1(y)}L${f1(x2)} ${f1(y2)}`;
      [0.45, 0.7].forEach((t) => {
        const bx = x + Math.cos(a) * R * t, by = y + Math.sin(a) * R * t, l = R * (t === 0.45 ? 0.32 : 0.22);
        d += `M${f1(bx)} ${f1(by)}l${f1(Math.cos(a + 1) * l)} ${f1(Math.sin(a + 1) * l)}M${f1(bx)} ${f1(by)}l${f1(Math.cos(a - 1) * l)} ${f1(Math.sin(a - 1) * l)}`;
      });
    }
    return `<path class="nl-flake" d="${d}" stroke="#dff8ff" stroke-width="${R > 6 ? 0.9 : 0.7}" stroke-linecap="round" fill="none" style="animation-duration:${f2(r.range(3, 7))}s;animation-delay:${f2(-r.range(0, 7))}s"/>`;
  }
  function frost(seed, w = 120, h = 90, corner = "tl") {
    const r = rng(seed), id = XK.id("fr");
    const cx = corner === "br" ? w : 0, cy = corner === "br" ? h : 0;
    let flakes = "";
    for (let k = 0; k < 3; k++) {
      const t = r.range(0.08, 0.32), u = r.range(0.06, 0.3);
      const x = corner === "br" ? w - w * t : w * t, y = corner === "br" ? h - h * u : h * u;
      flakes += crystal(x, y, r.range(3.5, 7.5), r);
    }
    return `<svg class="nl-frost nl-frost-${corner}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><defs><radialGradient id="${id}" cx="${cx ? 1 : 0}" cy="${cy ? 1 : 0}" r="1"><stop offset="0" stop-color="#bfefff" stop-opacity=".16"/><stop offset=".6" stop-color="#bfefff" stop-opacity=".03"/><stop offset="1" stop-color="#bfefff" stop-opacity="0"/></radialGradient></defs><rect width="${w}" height="${h}" fill="url(#${id})"/>${flakes}</svg>`;
  }

  XK.themes["northern-lights"] = {
    countdownText: (n) => `${n} days till Christmas`,
    apply(root, ctx) {
      sky(root, ctx);
      // the event banner sits between the title and the stats
      const stats = root.querySelector("#stats");
      if (stats && ctx.view === "orders") stats.insertAdjacentHTML("beforebegin", banner(ctx));
      root.querySelectorAll(".stat").forEach((el, i) => loot(el, i));
      root.querySelectorAll("#list .group, #view-stores .card, #view-next .pl").forEach((el, i) => {
        el.classList.add("nl-glass");
        el.insertAdjacentHTML("beforeend", frost(170 + i * 11, ctx.phone ? 90 : 150, ctx.phone ? 60 : 90, "br"));
      });
      root.querySelectorAll(".push-card").forEach((el) => el.remove());
      const eb = root.querySelector(".stores-hero .eyebrow");
      if (eb) eb.textContent = "Event store list";
      // the countdown ticks, and today's gift can be claimed (live preview only; the canvas shows both states)
      const sec = root.querySelector(".nl-timer");
      if (sec && !window.__nlTick) window.__nlTick = setInterval(() => {
        const t = root.querySelector(".nl-timer"); if (!t) return;
        const v = countdown(); t.querySelectorAll("b").forEach((b, k) => { b.textContent = v[k]; });
      }, 1000);
      const claim = root.querySelector("[data-nl-claim]");
      if (claim) claim.addEventListener("click", () => {
        if (claim.classList.contains("nl-claimed")) return;
        claim.classList.remove("nl-today"); claim.classList.add("nl-claimed", "nl-just");
        claim.querySelector(".nl-day").textContent = "Got it";
        claim.querySelector(".nl-orb").insertAdjacentHTML("beforeend", `<span class="nl-badge">${check}</span><span class="nl-burst" aria-hidden="true">${"<i></i>".repeat(10)}</span>`);
      });
      XK.snow(root, {
        seed: 9, layers: [
          { n: ctx.phone ? 30 : 70, size: [1.2, 2.2], speed: [16, 28], opacity: [0.35, 0.7], sway: [6, 14] },
          { n: ctx.phone ? 10 : 22, size: [5, 8], speed: [20, 34], opacity: [0.5, 0.9], sway: [10, 22], kind: "glintdust" },
        ],
      });
    },
  };
})();

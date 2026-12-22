// Store Lists 2.0 mockup: the app. Each phone or desktop frame on the page runs its own App; they share one
// sample-data store (ST), so a profile edit or a new order shows in every frame. Local state only: nothing is sent.
(function () {
  const D = window.DATA, ART = window.ART, I = ART.ICON;

  /* ---------------- Shared store ---------------- */
  const ST = window.ST = {
    scn: "light", viewer: "Preston", xp: false, kb: true, rm: false, slow: false, sync: true,
    extra: { light: [], active: [], fresh: [] }, over: { light: {}, active: {}, fresh: {} }, reacts: {},
    data: null, apps: [], nextId: 100000,
  };
  const S = () => ST.data || (ST.data = D.build(ST.scn, ST.extra[ST.scn], ST.over[ST.scn]));
  ST.invalidate = () => { ST.data = null; ST.apps.forEach((a) => a.refresh()); };

  /* ---------------- Helpers ---------------- */
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
  const $m = (v) => money.format(v);
  const $k = (v) => v >= 10000 ? "$" + (v / 1000).toLocaleString("en-US", { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + "K" : $m(v);
  const hue = (s) => { let h = 0; for (const c of s.toLowerCase()) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
  const mono = (s) => (s.replace(/^the\s+/i, "").match(/[a-z0-9]/i) || ["?"])[0].toUpperCase();
  const tile = (s) => `<div class="mono" style="--h:${hue(s)}" aria-hidden="true">${mono(s)}</div>`;
  const md = (d) => { const [, m, dd] = d.split("-").map(Number); return `${m}/${dd}`; };
  const short = (d) => D.parse(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const longD = (d) => D.parse(d).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  const monthName = (k, long) => D.parse(k + "-01").toLocaleDateString("en-US", long ? { month: "long", year: "numeric" } : { month: "short" });
  const ago = (d) => { const n = D.days(d, D.TODAY); return n <= 0 ? "Today" : n === 1 ? "Yesterday" : n < 7 ? `${n}d ago` : short(d); };
  const plural = (n, w) => `${n.toLocaleString()} ${w}${n === 1 ? "" : "s"}`;
  const LABEL = { ordered: "Ordered", shipped: "Shipped", delivered: "Delivered", exchange: "Exchange", credited: "Fulfilled", failed: "Failed" };
  const OPEN = ["ordered", "shipped", "exchange"];
  const STAR = `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.8l2.8 5.7 6.3.9-4.55 4.43 1.07 6.27L12 17.15 6.38 20.1l1.07-6.27L2.9 9.4l6.3-.9L12 2.8Z"/></svg>`;
  const stars = (n) => `<span class="stars" aria-label="${n} stars">${STAR.repeat(n)}</span>`;
  const RC = (r) => ART.RARITY[r].color;
  const member = (n) => D.MEMBERS.find((m) => m.name === n);
  const prof = (n) => S().profile[n];
  const disp = (n) => prof(n).display || n;
  const mark = (n) => { const clash = D.MEMBERS.some((p) => p.name !== n && p.name[0] === n[0]); return clash ? n.slice(0, 2) : n[0]; };
  const isInput = (el) => el && (el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && /^(text|search|number|email|url|tel|)$/.test(el.type)));

  // A title is an achievement id (its title) or, with XP on, a level title ("lvl:Seasoned")
  function titleOf(n, p = prof(n)) {
    const t = p.title;
    if (!t) return null;
    if (t.startsWith("lvl:")) { const want = D.LEVEL_TITLES.find(([, x]) => x === t.slice(4)); return ST.xp && want && S().xp[n].level >= want[0] ? { text: t.slice(4), color: "#9be8b0" } : null; }
    const a = D.achById[t];
    if (!a || !a.title) return null;
    return { text: a.title, color: RC(a.rarity) };
  }
  const titleChip = (n, p) => { const t = titleOf(n, p); return t ? `<span class="title-chip" style="--tc:${t.color};color:${t.color}"><i></i><span>${esc(t.text)}</span></span>` : ""; };

  // Avatar: illustrated, uploaded or initials; with the person's frame from 40px up, and their level with XP on
  function avatar(n, size = 32, o = {}) {
    const p = o.p || prof(n), m = member(n);
    const a = p.avatar || { kind: "initials" };
    const inner = a.kind === "face" ? ART.face(a, size) : a.kind === "photo" ? `<img src="${a.url}" alt="">` : `<span class="ini" style="background:${m.bg};color:${m.fg};font-size:${Math.round(size * .4)}px">${mark(n)}</span>`;
    const fr = o.frame === false || size < 40 ? (size >= 26 && p.frame && p.frame !== "none" ? "accent-thin" : "none") : (p.frame || "none");
    const ring = fr === "none" ? "" : fr === "accent-thin" ? "" : ` fr f-${fr}`;
    let deco = "";
    if (size >= 56 && fr === "gilded") deco = `<svg class="deco" viewBox="0 0 100 100" aria-hidden="true"><g fill="#e5b434">${[0, 1, 2, 3].map((i) => `<ellipse cx="${14 + i * 5}" cy="${78 - i * 9}" rx="3" ry="6.5" transform="rotate(${-40 + i * 12} ${14 + i * 5} ${78 - i * 9})"/><ellipse cx="${86 - i * 5}" cy="${78 - i * 9}" rx="3" ry="6.5" transform="rotate(${40 - i * 12} ${86 - i * 5} ${78 - i * 9})"/>`).join("")}</g></svg>`;
    if (size >= 56 && fr === "frost") deco = `<svg class="deco" viewBox="0 0 100 100" aria-hidden="true"><g stroke="#e8fbff" stroke-width="2" stroke-linecap="round"><path d="M84 10v16M76 18h16M78.5 12.5l11 11M89.5 12.5l-11 11"/><path d="M14 80v10M9 85h10"/></g></svg>`;
    if (size >= 56 && fr === "midnight") deco = `<svg class="deco" viewBox="0 0 100 100" aria-hidden="true"><g fill="#f6e3b0"><path d="m86 8 2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/><circle cx="12" cy="20" r="1.6"/><circle cx="92" cy="40" r="1.2"/></g></svg>`;
    const lvl = o.level && ST.xp ? `<span class="lvl" aria-label="Level ${S().xp[n].level}">${S().xp[n].level}</span>` : "";
    const thin = fr === "accent-thin" ? `box-shadow:0 0 0 1.5px ${p.accent};` : "";
    return `<span class="avx${ring}" style="--s:${size}px;--ac:${p.accent};${thin}${o.gap ? `--ringgap:${o.gap};` : ""}"><span class="in">${inner}</span>${deco}${lvl}</span>`;
  }
  const bannerHTML = (p) => p.bannerImg ? `<img src="${p.bannerImg}" alt="">` : ART.banner(p.banner || "tide", p.accent);
  const badgeFor = (id, who, size = 56) => {
    const a = D.achById[id], st = S().ach[who].find((x) => x.id === id);
    return ART.badge(a, st.on ? "on" : a.hidden ? "hidden" : "locked", size);
  };

  function row(o) {
    const end = o.resolved || null;
    const gap = end ? D.days(o.date, end) : null;
    const dates = end ? `${md(o.date)}<span class="arrow">→</span>${md(end)}<span class="dur" data-s="${o.status}">${gap}d</span>` : md(o.date);
    return `<button type="button" class="row" data-act="order" data-id="${o.id}">
      ${tile(o.store)}
      <div class="info"><div class="name">${esc(o.store)}</div><div class="meta num">${dates}<span class="who-inline">${avatar(o.by, 16, { frame: false })}</span>${o.rating ? `<span class="rate-inline">${stars(o.rating).replace(/width="12" height="12"/g, 'width="11" height="11"')}</span>` : ""}</div></div>
      <div class="rcol">${o.rating ? stars(o.rating) : ""}</div>
      <span class="who" data-act="person" data-who="${o.by}" title="${esc(o.by)}" role="link" aria-label="${esc(o.by)}'s profile">${avatar(o.by, 24, { frame: false })}</span>
      <span class="pill" data-s="${o.status}">${LABEL[o.status]}</span>
      <div class="amount num">${$m(o.amount)}</div>
    </button>`;
  }
  const xrow = (o) => `<button type="button" class="fav" data-act="order" data-id="${o.id}" style="border:0;background:none;width:100%;text-align:left;color:inherit;border-radius:12px">${tile(o.store)}<span><b>${esc(o.store)}</b><small>${short(o.date)} · ${LABEL[o.status]}</small></span><span class="amount num">${$m(o.amount)}</span></button>`;

  const PERSONAS = [
    { title: "The Frequent Flyer", line: "Your delivery driver knows your name.", color: "#123ffe", ink: "#e3ff17", ok: (P) => P.n >= 25, why: (P) => `${P.n} orders` },
    { title: "The Loyalist", line: "You found your store and you committed.", color: "#f73929", ink: "#fff6e2", ok: (P) => P.fav && P.fav.n / P.n >= .35, why: (P) => `${P.fav.n} of ${P.n} orders at ${P.fav.store}` },
    { title: "The Explorer", line: "Every checkout is a new adventure.", color: "#33169d", ink: "#e3ff17", ok: (P) => P.unique / P.n >= .6, why: (P) => `${P.unique} stores in ${P.n} orders` },
    { title: "The Consistent One", line: "Steady. Reliable. Always something on the way.", color: "#004936", ink: "#e3ff17", ok: (P) => P.monthStreak >= 4, why: (P) => `${P.monthStreak} months in a row` },
    { title: "The Minimalist", line: "Quality over quantity.", color: "#fff6e2", ink: "#111111", ok: (P) => P.n < 10, why: (P) => `${P.n} carefully chosen orders` },
    { title: "The Wildcard", line: "Impossible to categorize. We tried.", color: "#123ffe", ink: "#fff6e2", ok: () => true, why: () => "Nothing else fits" },
  ];

  /* =====================================================================================================
     One running app
     ===================================================================================================== */
  class App {
    constructor(host, cfg) {
      this.host = host; this.cfg = cfg;
      this.tab = "orders"; this.stack = []; this.squad = "home";
      this.lb = { id: "orders", p: "month" }; this.rf = "all"; this.afl = "all"; this.prf = "all";
      this.f = { person: new Set(), status: new Set(), cat: new Set(), date: "any", sort: "new", q: "" };
      this.pq = ""; this.pst = "all";
      this.mem = {}; this.seen = new Set(); this.limit = 50; this.lastY = 0;
      this.phone = cfg.w < 700;
      ST.apps.push(this);
      this.mount();
    }
    destroy() { ST.apps = ST.apps.filter((a) => a !== this); clearTimeout(this.tt); }

    /* ---------- skeleton ---------- */
    mount() {
      const c = this.cfg;
      this.host.innerHTML = `
        <div class="app c${c.concept}${ST.rm ? " rm" : ""}" style="--sat:${c.sat}px;--sab:${c.sab}px;--H:${c.h}px;--kb:${c.w <= 375 ? 226 : 262}px">
          <div class="main"><header class="bar"></header><div class="page"></div></div>
          <nav class="tabbar" aria-label="Sections"></nav>
          <nav class="dock" aria-label="Sections"></nav>
          <div class="layer" role="presentation"></div>
          <div class="unl" role="dialog" aria-modal="true" aria-label="Achievement unlocked"></div>
          <div class="toast" role="status" aria-live="polite"></div>
          <div class="kb" aria-hidden="true"><div>${"<i></i>".repeat(10)}</div><div>${"<i></i>".repeat(9)}</div><div>${"<i></i>".repeat(9)}</div><div><i></i><i></i><i></i></div><span>Keyboard (simulated)</span></div>
        </div>`;
      this.root = this.host.firstElementChild;
      this.main = this.root.querySelector(".main");
      this.pageEl = this.root.querySelector(".page");
      this.layer = this.root.querySelector(".layer");
      this.bind();
      this.chrome();
      this.render("fade");
    }
    setRM() { this.root.classList.toggle("rm", ST.rm); }
    refresh() { this.chrome(); this.render(null, true); if (this.layer.classList.contains("open") && this.layerRefresh) this.layerRefresh(); }

    /* ---------- header and navigation (differs by concept on phones only) ---------- */
    chrome() {
      const c = this.cfg.concept, t = this.tab;
      const tabs = [["orders", "Orders"], ["stores", "Stores"], ["next", "Up Next"], ["squad", "Squad"]];
      const seg = `<nav class="seg" aria-label="Sections">${tabs.map(([k, l]) => `<button type="button" data-act="tab" data-tab="${k}"${t === k ? ' aria-current="page"' : ""}>${l}</button>`).join("")}</nav>`;
      const brand = (label) => `<button type="button" class="brand" data-act="brand" aria-label="Store Lists: settings and notifications"><span class="brand-mark" aria-hidden="true">${I.bag(16)}</span>${label ? `<span class="bn">Store Lists</span>` : ""}</button>`;
      const me = `<button type="button" class="me-btn" data-act="me" aria-label="Your profile">${avatar(ST.viewer, 32, { frame: false })}</button>`;
      const newBtn = `<button type="button" class="btn btn-primary new" data-act="new" aria-label="New order">${I.plus(14)}<span class="lbl">New Order</span><kbd>N</kbd></button>`;
      const bar = this.root.querySelector(".bar");
      if (!this.phone) bar.innerHTML = `<div class="wrap">${brand(true)}${seg}<div class="bar-end">${newBtn}${me}</div></div>`;
      else if (c === "A") bar.innerHTML = `<div class="wrap">${brand(false)}${seg}<div class="bar-end">${newBtn}</div></div>`;
      else {
        const title = this.stack.length ? disp(this.stack.at(-1).who) : { orders: "Orders", stores: "Stores", next: "Up Next", squad: "Squad" }[t];
        bar.innerHTML = `<div class="wrap">${brand(false)}<div class="bar-title">${esc(title)}</div><button type="button" class="hdr-btn" data-act="updates" aria-label="Updates, 3 new">${I.bell(21)}<span class="dot">3</span></button></div>`;
      }
      if (!this.phone || c === "A") return;
      const it = (k, l) => { const on = t === k; return `<button type="button" class="${c === "B" ? "tb" : "dk"}" data-act="tab" data-tab="${k}"${on ? ' aria-current="page"' : ""}>${c === "B" ? `<span class="ic">${I[on ? k + "On" : k](24)}</span>` : I[on ? k + "On" : k](23)}<span>${l}</span></button>`; };
      if (c === "B") this.root.querySelector(".tabbar").innerHTML = `<div class="tabbar-in">${it("orders", "Orders")}${it("stores", "Stores")}<button type="button" class="tb-new" data-act="new" aria-label="New order"><span class="fab">${I.plus(26)}</span>New Order</button>${it("next", "Up Next")}${it("squad", "Squad")}</div>`;
      if (c === "C") {
        this.root.querySelector(".dock").innerHTML = `<div class="dock-in"><span class="dock-hl" aria-hidden="true"></span>${it("orders", "Orders")}${it("stores", "Stores")}<button type="button" class="dk-new" data-act="new" aria-label="New order"><span class="fab">${I.plus(24)}</span></button>${it("next", "Up Next")}${it("squad", "Squad")}</div>`;
        this.placeHL();
      }
    }
    placeHL() {
      const d = this.root.querySelector(".dock-in"); if (!d) return;
      const on = d.querySelector(".dk[aria-current]"), hl = d.querySelector(".dock-hl");
      if (on) { hl.style.width = on.offsetWidth + "px"; hl.style.transform = `translateX(${on.offsetLeft - 6}px)`; }
    }

    /* ---------- routes ---------- */
    key() { const top = this.stack.at(-1); return top ? `p:${top.who}:${top.ptab}` : this.tab === "squad" ? `squad:${this.squad}` : this.tab; }
    save() { this.mem[this.key()] = this.main.scrollTop; }
    go(tab, from) {
      if (tab === this.tab && !this.stack.length) { this.main.scrollTo({ top: 0, behavior: ST.rm ? "auto" : "smooth" }); if (tab === "squad" && this.squad !== "home") { this.squad = "home"; this.render("fade"); } return; }
      this.save(); this.closeLayer(true);
      this.tab = tab; this.stack = []; if (tab !== "orders") this.limit = 50;
      this.chrome(); this.render("fade");
      if (!from) this.emit({ t: "tab", tab });
    }
    push(who, ptab = "overview", from) {
      if (!who) return;
      this.save(); this.closeLayer(true);
      if (this.tab !== "squad" && this.phone && this.cfg.concept !== "A") { /* profiles live under Squad: the tab lights up */ }
      this.stack.push({ who, ptab });
      this.chrome(); this.render("push");
      if (!from) this.emit({ t: "push", who, ptab });
    }
    back(from) {
      if (!this.stack.length) return;
      this.save(); this.stack.pop(); this.chrome(); this.render("pop");
      if (!from) this.emit({ t: "back" });
    }
    setSquad(s, from) { this.save(); this.squad = s; this.render("fade"); if (!from) this.emit({ t: "squad", s }); }
    emit(m) { if (!ST.sync) return; ST.apps.forEach((a) => { if (a !== this && a.cfg.group === this.cfg.group) a.apply(m); }); }
    apply(m) { if (m.t === "tab") this.go(m.tab, true); if (m.t === "push") this.push(m.who, m.ptab, true); if (m.t === "back") this.back(true); if (m.t === "squad") { if (this.tab !== "squad") this.go("squad", true); this.setSquad(m.s, true); } if (m.t === "ptab") { const top = this.stack.at(-1); if (top) { top.ptab = m.ptab; this.render(null); } } }

    render(anim, keep) {
      const k = this.key();
      const y = keep ? this.main.scrollTop : this.mem[k] || 0;
      const top = this.stack.at(-1);
      const needsLoad = (top || this.tab === "squad") && !this.seen.has(top ? "p:" + top.who : "squad") && !keep;
      let html;
      if (needsLoad) { html = this.skeleton(!!top); this.seen.add(top ? "p:" + top.who : "squad"); clearTimeout(this.lt); this.lt = setTimeout(() => { if (this.key() === k) this.render(null, true); }, ST.slow ? 1500 : 420); }
      else html = top ? this.pProfile(top.who, top.ptab) : this[{ orders: "pOrders", stores: "pStores", next: "pNext", squad: "pSquad" }[this.tab]]();
      this.pageEl.innerHTML = html;
      this.pageEl.className = "page" + (anim && !ST.rm ? " " + anim : "");
      this.main.scrollTop = anim === "push" ? 0 : y;
      this.root.classList.toggle("scrolled", this.main.scrollTop > 60);
      if (!keep) this.dockMini(false);
      // Profiles sit under Squad in the tab bar and dock
      const navTab = top ? "squad" : this.tab;
      this.root.querySelectorAll("[data-act=tab]").forEach((b) => { const on = b.dataset.tab === navTab; if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
      this.placeHL();
      // Keep the chosen chip visible in horizontally scrolling rows
      this.pageEl.querySelectorAll(".subnav-in, .cat-row").forEach((r) => { const on = r.querySelector('[aria-current="page"], [aria-pressed="true"]'); if (on && (on.offsetLeft + on.offsetWidth > r.scrollLeft + r.clientWidth || on.offsetLeft < r.scrollLeft)) r.scrollLeft = on.offsetLeft - 16; });
    }
    skeleton(profile) {
      const b = (w, h, r = 14, extra = "") => `<div class="sk" style="width:${w};height:${h}px;border-radius:${r}px;${extra}"></div>`;
      if (profile) return `<div class="sk" style="height:150px;border-radius:0"></div><section class="wrap"><div style="display:flex;gap:14px;align-items:flex-end;margin-top:-44px">${b("96px", 96, 48, "box-shadow:0 0 0 4px #161618")}</div>${b("55%", 28, 8, "margin-top:16px")}${b("80%", 16, 8, "margin-top:10px")}${b("100%", 46, 10, "margin-top:20px")}<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin-top:16px">${b("100%", 110, 18)}${b("100%", 110, 18)}${b("100%", 110, 18)}</div>${b("100%", 180, 22, "margin-top:14px")}</section>`;
      return `<section class="wrap"><div style="padding:34px 0 10px">${b("30%", 14, 7)}${b("45%", 40, 10, "margin-top:8px")}</div><div style="display:flex;gap:6px;margin:10px 0 16px">${b("70px", 36, 18)}${b("90px", 36, 18)}${b("110px", 36, 18)}</div>${b("100%", 250, 24)}<div class="members" style="margin-top:20px">${Array(4).fill(b("100%", 150, 20)).join("")}</div></section>`;
    }

    /* =================================================================================================
       Pages
       ================================================================================================= */
    pOrders() {
      const s = S(), all = s.orders, f = this.f;
      const month = all.filter((o) => o.date.startsWith(D.TODAY.slice(0, 7)));
      const open = all.filter((o) => OPEN.includes(o.status));
      const ful = all.filter((o) => o.status === "credited" && o.resolved);
      const avgF = ful.length ? Math.round(ful.reduce((t, o) => t + D.days(o.date, o.resolved), 0) / ful.length) : null;
      const top = D.board(s, "value", month.length ? "month" : "all").rows[0];
      const total = D.sum(all);
      const stats = [
        ["Total value", `<span class="grad">${$k(total)}</span>`, `${$m(D.sum(month))} this month`],
        ["On the way", open.length, `${$m(D.sum(open))} pending`],
        [`Top shopper<span class="stat-tag">${month.length ? "Dec" : "All time"}</span>`, top ? `<span class="top-shopper">${avatar(top.name, 30, { frame: false })}<span style="overflow:hidden;text-overflow:ellipsis">${esc(top.name)}</span></span>` : "—", top ? `${$m(top.v)} · ${plural(top.sub ? parseInt(top.sub) : 0, "order")}` : "No orders yet", top ? top.name : ""],
        ["Avg time to fulfill", avgF === null ? "—" : `${avgF} days`, ful.length ? `${ful.length} fulfilled orders` : "No fulfilled orders yet"],
      ].map(([l, v, sub, who]) => `<button type="button" class="stat"${who ? ` data-act="person" data-who="${who}"` : ` data-act="stat"`}><div class="stat-label">${l}</div><div class="stat-value num">${v}</div><div class="stat-sub">${sub}</div></button>`).join("");
      const passes = (o) => (!f.person.size || f.person.has(o.by)) && (!f.status.size || f.status.has(o.status)) && (!f.cat.size || f.cat.has(D.catOf(o.store))) && D.inPeriod(o.date, f.date === "any" ? "all" : f.date) && (!f.q || (o.store + " " + o.by).toLowerCase().includes(f.q.toLowerCase()));
      const rows = all.filter(passes).sort((a, b) => f.sort === "high" ? b.amount - a.amount : f.sort === "low" ? a.amount - b.amount : f.sort === "old" ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date) || b.id - a.id);
      const shown = rows.slice(0, this.limit);
      const groups = new Map(); shown.forEach((o) => { const k = o.date.slice(0, 7); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(o); });
      const fb = (k, l) => { const n = k === "date" ? (f.date !== "any") : f[k].size; return `<button type="button" class="fbtn${n ? " on" : ""}" data-act="fmenu" data-k="${k}" aria-haspopup="dialog">${l}${n && k !== "date" ? `<span class="fcount">${n}</span>` : ""}${I.chevDown(10, "fchev")}</button>`; };
      const showUpdatesPill = !this.phone || this.cfg.concept === "A";
      const list = !all.length ? `<div class="empty"><strong>No orders yet</strong>Tap New Order to log the first one.</div>` : !rows.length ? `<div class="empty"><strong>No orders found</strong>Try a different search or filter.</div>` :
        [...groups].map(([k, l]) => `<div class="group-head"><h2>${monthName(k, true)}</h2><span class="num">${$m(D.sum(l))}</span></div><div class="group">${l.map(row).join("")}</div>`).join("") + (rows.length > shown.length ? `<button type="button" class="more-btn" data-act="more">Show earlier orders (${rows.length - shown.length})</button>` : "");
      return `<section class="wrap">
        <div class="hero hero-row"><div><p class="eyebrow">Tuesday, December 22</p><h1>Orders</h1></div>
          <div class="hero-pills">${showUpdatesPill ? `<button type="button" class="fu-pill" data-act="updates" aria-label="Updates, 3 new">${I.pulse(15)}<span class="fu-pill-n">3</span></button>` : ""}<button type="button" class="fu-pill" data-act="toast" data-msg="Follow-ups are unchanged in this mockup">${I.clock(15)}${this.cfg.w < 360 ? "" : "Follow up"}<span class="fu-pill-n">1</span></button></div></div>
        <div class="stats">${stats}</div>
        <div class="toolbar"><div class="filters" role="group" aria-label="Filter orders">${fb("status", "Status")}${fb("person", "Person")}${fb("cat", "Category")}${fb("date", "Date")}</div>
          <div class="tool-end"><button type="button" class="fbtn" data-act="fmenu" data-k="sort">${I.sort(14)}${{ new: "Newest", old: "Oldest", high: "Highest $", low: "Lowest $" }[f.sort]}${I.chevDown(10, "fchev")}</button>
          <label class="search">${I.search(15)}<input type="search" data-in="q" placeholder="Search stores or people" value="${esc(f.q)}" autocomplete="off" aria-label="Search orders"></label></div></div>
        <div class="olist">${list}</div>
        <p class="foot">Sample orders · the Orders page itself is unchanged</p>
      </section>`;
    }
    pStores() {
      const s = S(), hot = new Set(s.orders.filter((o) => D.days(o.date, D.TODAY) <= 30).map((o) => o.store));
      return `<section class="wrap"><div class="stores-hero"><p class="eyebrow">The List</p><h1>Where to <span class="grad">shop.</span></h1><p>${D.ALL_STORES.length} stores in ${Object.keys(D.STORES).length} categories</p></div>
        <div class="cards">${Object.entries(D.STORES).map(([c, st], i) => `<section class="card"${i === 0 ? ' style="grid-column:1/-1"' : ""}><h2>${esc(c)}</h2><p class="count">${st.length} stores</p><div class="chips">${st.map((x) => `<button type="button" class="chip${hot.has(x) ? " hot" : ""}" data-act="toast" data-msg="Stores is unchanged in this mockup">${esc(x)}</button>`).join("")}</div></section>`).join("")}</div>
        <p class="foot">Unchanged from today's site</p></section>`;
    }
    pNext() {
      const s = S(), people = D.MEMBERS.filter((m) => s.stats[m.name].n).slice(0, 6);
      return `<section class="wrap"><div class="hero"><p class="eyebrow">${people.length * 2} stores planned</p><h1>Up Next</h1></div>
        <div class="pls-grid">${people.map((m) => { const st = s.stats[m.name].stores.slice(0, 2); return `<div class="pl"><div class="pl-head">${avatar(m.name, 30, { frame: false })}<h2>${esc(m.name)}</h2><span class="pl-count">${st.length} stores</span></div><div class="pl-stores">${st.map((x) => `<div class="pls">${tile(x.store)}<b>${esc(x.store)}</b><span>${1 + (x.n % 3)} items</span></div>`).join("")}</div></div>`; }).join("")}</div>
        <p class="foot">Unchanged from today's site</p></section>`;
    }

    /* ---------- Squad ---------- */
    pSquad() {
      const tabs = [["home", "Home"], ["members", "Members"], ["boards", "Leaderboards"], ["ach", "Achievements"], ["activity", "Activity"]];
      const sub = { home: () => this.sqHome(), members: () => this.sqMembers(), boards: () => this.sqBoards(), ach: () => this.sqAch(), activity: () => this.sqActivity() }[this.squad]();
      return `<section class="wrap">
        <div class="sq-hero"><div><p class="eyebrow">${plural(D.MEMBERS.length, "member")}</p><h1>Squad</h1></div><span class="sample-tag">Sample data</span></div>
        <nav class="subnav" aria-label="Squad"><div class="subnav-in">${tabs.map(([k, l]) => `<button type="button" class="sn" data-act="sq" data-sq="${k}"${this.squad === k ? ' aria-current="page"' : ""}>${l}</button>`).join("")}</div></nav>
        ${sub}
      </section>`;
    }
    meCard(n = ST.viewer, p = prof(n), preview) {
      const s = S(), x = s.xp[n];
      const feat = (p.featured || []).slice(0, 3);
      const slots = [0, 1, 2].map((i) => {
        const id = feat[i];
        if (!id) return `<span class="feat-b empty-slot">${preview ? "Empty slot" : "Pick a badge"}</span>`;
        const a = D.achById[id];
        return `<button type="button" class="feat-b" data-act="ach" data-id="${id}" data-who="${n}" style="--rc:${RC(a.rarity)}">${ART.badge(a, "on", 44)}<b>${esc(a.name)}</b><small>${ART.RARITY[a.rarity].label.replace(" Edition", "")}</small></button>`;
      }).join("");
      const nxt = D.xpAt(x.level + 1), cur = D.xpAt(x.level);
      const xp = ST.xp ? `<div class="xpbar"><div class="xpbar-t"><span><b>Level ${x.level}</b> · ${x.total.toLocaleString()} XP</span><span>${(nxt - x.total).toLocaleString()} to ${x.level + 1}</span></div><div class="xpbar-track" style="--ac:${p.accent}"><i style="width:${Math.round((x.total - cur) / (nxt - cur) * 100)}%"></i></div></div>` : "";
      return `<div class="me-card" style="--ac:${p.accent}">
        <div class="me-ban">${bannerHTML(p)}</div>
        <div class="me-body"><div class="me-top">${avatar(n, 76, { p, level: true, gap: "var(--surface)" })}<div class="me-name"><h3>${esc(p.display || n)}</h3>${titleChip(n, p)}</div>${preview ? "" : `<span class="me-you">You</span>`}</div>
        <div class="feat">${slots}</div>${xp}
        ${preview ? "" : `<div class="me-acts"><button type="button" class="btn btn-ghost" data-act="edit">${I.edit(15)}Edit Profile</button><button type="button" class="btn btn-primary" data-act="person" data-who="${n}">View Profile</button></div>`}</div>
      </div>`;
    }
    memberCard(n) {
      const s = S(), p = prof(n), m = member(n), cnt = s.ach[n].filter((x) => x.on).length;
      const mini = (p.featured || []).slice(0, 3).map((id) => ART.badge(D.achById[id], "on", 22)).join("");
      const isNew = m.joined && D.days(m.joined, D.TODAY) <= 14;
      return `<button type="button" class="mc" data-act="person" data-who="${n}" aria-label="${esc(p.display || n)}'s profile" style="--ac:${p.accent}">
        <div class="mc-ban">${bannerHTML(p)}</div>
        ${n === ST.viewer ? `<span class="mc-you">You</span>` : isNew ? `<span class="mc-new">New</span>` : ""}
        <div class="mc-b">${avatar(n, 52, { p, level: true, gap: "var(--surface)" })}<span class="mc-n">${esc(p.display || n)}</span><span class="mc-t" style="--tc:${titleOf(n) ? titleOf(n).color : "var(--text-3)"}">${titleOf(n) ? esc(titleOf(n).text) : s.stats[n].n ? plural(s.stats[n].n, "order") : "No orders yet"}</span>
          <span class="mc-f"><span class="mini">${mini}</span><small>${cnt ? plural(cnt, "badge") : "—"}</small></span></div>
      </button>`;
    }
    podium(r, big) {
      const b = r.board, rows = r.rows;
      const val = (x) => b.money ? $k(x.v) : b.id === "level" ? `Lv ${x.v}` : x.v.toLocaleString();
      const order = [1, 0, 2].map((i) => rows[i]);
      const tiedBelow = rows[3] && rows[3].rank === rows[2].rank ? rows.filter((x) => x.rank === rows[2].rank).length - 1 : 0;
      return `<div class="podium${big ? " big" : ""}">${order.map((x, j) => {
        const rk = x.rank, cls = rk === 1 ? "r1" : rk === 2 ? "r2" : "r3", pos = [2, 1, 3][j];
        return `<button type="button" class="pod ${cls}${x.name === ST.viewer ? " you" : ""}" data-act="person" data-who="${x.name}" aria-label="${x.tied ? "Tied " : ""}${["", "first", "second", "third"][rk] || "#" + rk}: ${esc(disp(x.name))}, ${val(x)}">
          <span class="crown">${rk === 1 ? `<svg width="18" height="16" viewBox="0 0 24 22" fill="currentColor" aria-hidden="true"><path d="M3 7.5 7.2 11 12 4l4.8 7L21 7.5 19.2 18H4.8Z"/></svg>` : ""}</span>${avatar(x.name, big ? 56 : 44, { gap: "var(--surface)" })}<span class="nm">${esc(disp(x.name))}</span><span class="vl num">${val(x)}</span>
          <span class="step" style="height:${[0, big ? 104 : 74, big ? 78 : 54, big ? 58 : 40][pos]}px">${x.tied ? "=" : ""}${rk}${pos === 3 && tiedBelow ? `<span class="tie-note" style="position:absolute;bottom:6px;font-family:var(--font)">+${tiedBelow} tied</span>` : ""}</span></button>`;
      }).join("")}</div>`;
    }
    sqHome() {
      const s = S(), r = D.board(s, this.lb.id, D.BOARDS.find((b) => b.id === this.lb.id).periods.includes(this.lb.p) ? this.lb.p : "all");
      const recent = s.feed.filter((f) => f.k === "ach").slice(0, 4);
      const lbBody = r.rows.length >= 3 ? this.podium(r) : r.rows.length ? `<div style="margin-top:8px">${r.rows.map((x) => this.lbRow(x, r.board)).join("")}</div>` : `<p class="lb-sub" style="margin:10px 2px 4px">Nobody has ${r.board.short.toLowerCase()} ${D.PERIODS[this.lb.p].toLowerCase()} yet.</p>`;
      return `<div class="sq-grid" style="grid-template-areas:${this.phone ? "'me' 'mem' 'lb' 'ra'" : "'me mem' 'lb mem' 'ra mem'"};${this.phone ? "" : "grid-template-rows:auto auto 1fr;"}">
        <div style="grid-area:me">${this.meCard()}</div>
        <div style="grid-area:mem"><div class="sec-h" style="margin-top:${this.phone ? 18 : 0}px"><h2>Members</h2><button type="button" class="linkbtn" data-act="sq" data-sq="members">All ${D.MEMBERS.length}${I.chev(12)}</button></div><div class="members">${D.MEMBERS.map((m) => this.memberCard(m.name)).join("")}</div></div>
        <div style="grid-area:lb" class="panel"><div class="panel-h"><h3>${esc(r.board.name)}</h3><small>${D.PERIODS[r.board.periods.includes(this.lb.p) ? this.lb.p : "all"]}</small></div>${lbBody}<button type="button" class="btn btn-ghost" data-act="sq" data-sq="boards" style="width:100%;margin-top:14px;padding:11px;font-weight:600">${I.trophy(16)}View Leaderboards</button></div>
        <div style="grid-area:ra" class="panel"><div class="panel-h"><h3>Recent achievements</h3><button type="button" class="linkbtn" data-act="sq" data-sq="activity">Activity${I.chev(12)}</button></div>
          ${recent.length ? recent.map((f) => { const a = D.achById[f.id]; return `<button type="button" class="ra" data-act="ach" data-id="${f.id}" data-who="${f.who}">${ART.badge(a, "on", 44)}<span class="ra-t"><b>${esc(disp(f.who))}</b> earned <b>${esc(a.name)}</b><small><span class="rr" style="--rc:${RC(a.rarity)}">${ART.RARITY[a.rarity].label}</span> · ${S().owners[a.id]} of ${D.MEMBERS.length} have it</small></span><span class="ra-when">${ago(f.date)}</span></button>`; }).join("") : `<p class="lb-sub" style="margin:8px 2px 2px">Nothing earned recently. The first order unlocks First Order.</p>`}
        </div>
      </div>`;
    }
    sqMembers() {
      const s = S();
      const list = [...D.MEMBERS].sort((a, b) => (b.name === ST.viewer) - (a.name === ST.viewer) || s.ach[b.name].filter((x) => x.on).length - s.ach[a.name].filter((x) => x.on).length);
      return `<p class="lb-sub" style="margin-top:4px">${plural(D.MEMBERS.length, "member")}. Tap anyone for their profile. New people slot into the grid on their own.</p><div class="members">${list.map((m) => this.memberCard(m.name)).join("")}</div>`;
    }
    lbRow(x, b, compact) {
      const val = b.money ? $m(x.v) : b.id === "level" ? `Level ${x.v}` : x.v.toLocaleString();
      const t = titleOf(x.name);
      return `<button type="button" class="lb${x.name === ST.viewer ? " you" : ""}" data-act="person" data-who="${x.name}">
        <span class="lb-r num">${x.tied ? "=" : ""}${x.rank}</span>${avatar(x.name, 40, { gap: x.name === ST.viewer ? "#1b2a3d" : "var(--surface)" })}
        <span class="lb-w"><span class="lb-n">${esc(disp(x.name))}${x.name === ST.viewer ? `<span class="you-tag">You</span>` : ""}</span><span class="lb-s">${t ? `<span style="color:${t.color};font-weight:600">${esc(t.text)}</span> · ` : ""}${esc(x.sub)}</span></span>
        <span class="lb-v num">${val}</span></button>`;
    }
    sqBoards() {
      const s = S();
      const boards = D.BOARDS.filter((b) => !b.xp || ST.xp);
      if (!boards.some((b) => b.id === this.lb.id)) this.lb.id = "orders";
      const b = D.BOARDS.find((x) => x.id === this.lb.id);
      if (!b.periods.includes(this.lb.p)) this.lb.p = b.periods.includes("month") ? "month" : b.periods.at(-1);
      const r = D.board(s, b.id, this.lb.p);
      const me = r.rows.find((x) => x.name === ST.viewer);
      const per = b.periods.length > 1 ? `<div class="per" role="group" aria-label="Time">${b.periods.map((p) => `<button type="button" data-act="lbper" data-p="${p}" aria-pressed="${this.lb.p === p}">${D.PERIODS[p]}</button>`).join("")}</div>` : `<p class="lb-sub" style="margin-top:2px">All time only: this one doesn't change week to week.</p>`;
      const how = { value: "Every order counts, whatever its status.", orders: "Every order counts, whatever its status.", stores: "Different stores ordered from.", biggest: "The single largest order.", avg: `Needs at least ${b.min} orders in the period to qualify.`, days: "Days with at least one order.", ach: "Achievements unlocked, limited editions included.", rare: "Achievements held by 2 people or fewer.", level: "XP from achievements and participation, never spending." }[b.id];
      const pod = r.rows.length >= 3;
      const rest = pod ? r.rows.slice(3) : r.rows;
      const out = r.out.length ? `<div class="lb-out"><b style="color:var(--text);font-weight:600">${b.id === "avg" ? "Not ranked yet" : `No ${b.short.toLowerCase()} ${D.PERIODS[this.lb.p].toLowerCase()}`}</b> · ${r.out.length}<div class="avs">${r.out.map((x) => `<span>${avatar(x.name, 22, { frame: false })}${esc(disp(x.name))}${x.sub && b.id === "avg" ? ` <small>${esc(x.sub)}</small>` : ""}</span>`).join("")}</div></div>` : "";
      return `<div class="cat-row" role="group" aria-label="Category">${boards.map((x) => `<button type="button" class="cat" data-act="lbcat" data-id="${x.id}" aria-pressed="${x.id === b.id}">${x.name}</button>`).join("")}</div>
        ${per}
        <p class="lb-sub"><span>${how}</span><span>Ties share a place.</span></p>
        ${me && me.rank > 3 ? `<div class="lb-me">${avatar(ST.viewer, 28, { frame: false })}<span>You're <b>${me.tied ? "tied " : ""}#${me.rank}</b> of ${r.rows.length}</span><span style="margin-left:auto;font-weight:700" class="num">${b.money ? $m(me.v) : me.v}</span></div>` : ""}
        ${pod ? this.podium(r, true) : `<div class="nopod">${I.info(18)}<span>${r.rows.length ? `Only ${r.rows.length} ${r.rows.length === 1 ? "person qualifies" : "people qualify"} ${D.PERIODS[this.lb.p].toLowerCase()}, so there's no podium. It appears once three people are on the board.` : `Nobody is on this board ${D.PERIODS[this.lb.p].toLowerCase()} yet.`}</span></div>`}
        ${rest.length ? `<div class="lb-list">${rest.map((x) => this.lbRow(x, b)).join("")}</div>` : ""}
        ${out}`;
    }
    cabinet(who, filter, mode) {
      const s = S(), mine = s.ach[who];
      const by = (id) => mine.find((x) => x.id === id);
      const p = prof(who);
      const card = (a) => {
        const st = by(a.id), hid = a.hidden && !st.on;
        const prog = !st.on && !hid && st.target > 1 ? `<span class="pbar"><i style="width:${Math.min(100, st.have / st.target * 100)}%"></i></span><span class="pn num">${Math.min(st.have, st.target)} / ${st.target}</span>` : "";
        return `<button type="button" class="ac${st.on ? "" : " off"}${st.on && (p.featured || []).includes(a.id) ? " fe" : ""}" data-act="ach" data-id="${a.id}" data-who="${who}" style="--rc:${RC(a.rarity)}" aria-label="${hid ? "Hidden achievement" : esc(a.name)}, ${st.on ? "unlocked" : "locked"}">
          ${ART.badge(a, st.on ? "on" : hid ? "hidden" : "locked", 62)}<b>${hid ? "Hidden" : esc(a.name)}</b><small>${ART.RARITY[a.rarity].label}</small>${prog}${mode === "squad" ? `<span class="own">${s.owners[a.id]} of ${D.MEMBERS.length}</span>` : ""}</button>`;
      };
      const list = D.ACH.filter((a) => a.rarity !== "limited");
      const total = list.length, got = list.filter((a) => by(a.id).on).length;
      const rar = ["common", "uncommon", "rare", "epic", "legendary"];
      const sum = `<div class="cab-sum"><div class="ring" style="--p:${Math.round(got / total * 100)}"><b class="num">${got}<small>/${total}</small></b></div><div><b style="font-size:15px">${mode === "squad" ? "Your progress" : who === ST.viewer ? "Your trophy cabinet" : `${esc(disp(who))}'s trophy cabinet`}</b><div class="rbar">${rar.map((r) => { const n = list.filter((a) => a.rarity === r && by(a.id).on).length; return n ? `<i style="--rc:${RC(r)};flex:${n}"></i>` : ""; }).join("")}</div><div class="rkey">${rar.map((r) => `<span><i style="--rc:${RC(r)}"></i>${list.filter((a) => a.rarity === r && by(a.id).on).length} ${ART.RARITY[r].label}</span>`).join("")}</div></div></div>`;
      const chips = [["all", "All"], ...rar.map((r) => [r, ART.RARITY[r].label]), ["limited", "Limited"]];
      const fl = `<div class="rf" role="group" aria-label="Rarity">${chips.map(([k, l]) => `<button type="button" data-act="${mode === "squad" ? "rf" : "prf"}" data-r="${k}" aria-pressed="${filter === k}" style="--rc:${k === "all" ? "var(--text)" : RC(k)}">${k === "all" ? "" : "<i></i>"}${l}</button>`).join("")}</div>`;
      const cats = filter === "limited" ? "" : D.CATS.filter(([c]) => c !== "seasonal").map(([c, l]) => {
        const items = list.filter((a) => a.cat === c && (filter === "all" || a.rarity === filter));
        if (!items.length) return "";
        return `<div class="cab-cat">${l}<span>${items.filter((a) => by(a.id).on).length} of ${items.length}</span></div><div class="cab">${items.map(card).join("")}</div>`;
      }).join("");
      const ltdItems = D.ACH.filter((a) => a.rarity === "limited");
      const ltd = filter === "all" || filter === "limited" ? `<div class="ltd"><h3>Limited Edition</h3><p>Seasonal collectibles. Each was only available during its event and keeps its own look for good.</p><div class="ltd-row">${ltdItems.map((a) => { const st = by(a.id); return `<button type="button" class="lt" data-act="ach" data-id="${a.id}" data-who="${who}">${ART.badge(a, st.on ? "on" : "locked", 78)}<b>${esc(a.name)}</b><small>${st.preview ? "Preview artwork" : st.on ? `Earned ${short(st.date)}` : `${s.owners[a.id]} of ${D.MEMBERS.length} have it`}</small></button>`; }).join("")}</div></div>` : "";
      return sum + fl + cats + ltd;
    }
    sqAch() { return this.cabinet(ST.viewer, this.rf, "squad"); }
    sqActivity() {
      const s = S();
      let feed = s.feed.slice();
      if (ST.xp) { const top = [...D.MEMBERS].sort((a, b) => s.xp[b.name].level - s.xp[a.name].level).slice(0, 2); top.forEach((m, i) => feed.push({ k: "level", who: m.name, date: D.addDays(D.TODAY, -1 - i * 3), key: "lvl:" + m.name, reacts: { hype: 2 } })); feed.sort((a, b) => b.date.localeCompare(a.date)); }
      const keep = { all: () => true, ach: (f) => f.k === "ach" || f.k === "level", records: (f) => f.k === "record", squad: (f) => f.k === "group" || f.k === "join" }[this.afl];
      feed = feed.filter(keep);
      const days = new Map(); feed.forEach((f) => { const k = ago(f.date) === "Today" || ago(f.date) === "Yesterday" ? ago(f.date) : longD(f.date).replace(", 2026", ""); if (!days.has(k)) days.set(k, []); days.get(k).push(f); });
      const fls = [["all", "All"], ["ach", "Achievements"], ["records", "Records"], ["squad", "Squad"]];
      return `<div class="act-note">${I.info(17)}<span>Celebrations only. Order changes stay in <b style="color:var(--text)">Updates</b>, and nothing here sends a notification.</span></div>
        <div class="fl rf" role="group" aria-label="Show">${fls.map(([k, l]) => `<button type="button" data-act="afl" data-f="${k}" aria-pressed="${this.afl === k}">${l}</button>`).join("")}</div>
        ${feed.length ? [...days].map(([d, l]) => `<div class="day">${d}</div><div class="feed">${l.map((f) => this.feedCard(f)).join("")}</div>`).join("") : `<div class="zero">${I.spark(28)}<h3>Quiet so far</h3><p>Achievements, records and squad milestones show up here.</p></div>`}`;
    }
    feedCard(f) {
      const nm = `<button type="button" class="nm" data-act="person" data-who="${f.who}">${esc(disp(f.who))}</button>`;
      let t = "", sub = "", big = "", ic = avatar(f.who, 44, { frame: false });
      if (f.k === "ach") {
        const a = D.achById[f.id];
        t = `${nm} ${a.rarity === "limited" ? "collected" : "earned"} <b>${esc(a.name)}</b>`;
        sub = `<span class="rr" style="--rc:${RC(a.rarity)}">${ART.RARITY[a.rarity].label}</span> · ${esc(a.desc)}`;
        ic += `<span class="bdgw">${ART.badge(a, "on", 30)}</span>`;
        if (a.rarity === "legendary" || a.rarity === "epic" || a.rarity === "limited") big = `<button type="button" class="fc-big" data-act="ach" data-id="${a.id}" data-who="${f.who}">${ART.badge(a, "on", 48)}<span><b>${esc(a.name)}</b><small>Only ${S().owners[a.id]} of ${D.MEMBERS.length} have it</small></span></button>`;
      } else if (f.k === "record") { t = `${nm} set a new personal record`; sub = esc(f.text); ic += `<span class="bdgw" style="width:30px;height:30px;border-radius:50%;background:#ffb340;display:grid;place-items:center;color:#161618;box-shadow:0 0 0 2px var(--surface)">${I.medal(16)}</span>`; }
      else if (f.k === "group") { t = `The squad reached <b>${f.n.toLocaleString()} orders</b>`; sub = `Order #${f.n} was ${esc(disp(f.who))}'s`; ic = `<span style="width:44px;height:44px;border-radius:14px;background:var(--grad);display:grid;place-items:center;color:#fff">${I.squad(24)}</span>`; }
      else if (f.k === "join") { t = `${nm} joined the Squad`; sub = "Say hi"; }
      else if (f.k === "level") { t = `${nm} reached <b>Level ${S().xp[f.who].level}</b>`; sub = "From achievements and participation"; ic += `<span class="bdgw lvl" style="position:absolute;right:-6px;bottom:-6px">${S().xp[f.who].level}</span>`; }
      const mine = ST.reacts[f.key];
      const counts = { ...f.reacts }; if (mine) counts[mine] = (counts[mine] || 0) + 1;
      const rx = ART.REACT.filter(([k]) => counts[k]).map(([k, l, svg, c]) => `<button type="button" class="rx${mine === k ? " on" : ""}" data-act="react" data-key="${f.key}" data-r="${k}" style="--rx:${c}" aria-pressed="${mine === k}" aria-label="${l}, ${counts[k]}"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">${svg}</svg>${counts[k]}</button>`).join("");
      const open = this.rxOpen === f.key;
      return `<article class="fc"><div class="fc-ic">${ic}</div><div><div class="fc-t">${t}</div><div class="fc-sub">${sub}</div>${big}
        <div class="reacts">${rx}<button type="button" class="rx add" data-act="rxadd" data-key="${f.key}" aria-expanded="${open}" aria-label="React">${I.plus(14)}</button></div>
        ${open ? `<div class="rx-pick" role="group" aria-label="Pick a reaction">${ART.REACT.map(([k, l, svg, c]) => `<button type="button" data-act="react" data-key="${f.key}" data-r="${k}" style="--rx:${c}" aria-label="${l}"><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">${svg}</svg></button>`).join("")}</div>` : ""}</div></article>`;
    }

    /* ---------- Profile ---------- */
    pProfile(n, ptab, over) {
      const s = S(), p = over || prof(n), P = s.stats[n], m = member(n), own = n === ST.viewer && !over;
      const x = s.xp[n], cnt = s.ach[n].filter((a) => a.on).length;
      const meta = [
        m.founding ? `<span>Founding member</span>` : m.joined ? `<span>Joined ${longD(m.joined)}</span>` : "",
        P.first ? `<span>On the tracker since ${monthName(P.first.date.slice(0, 7), true)}</span>` : `<span>No orders yet</span>`,
        `<span>${plural(cnt, "achievement")}</span>`,
      ].join("");
      const nxt = D.xpAt(x.level + 1), cur = D.xpAt(x.level);
      const xp = ST.xp ? `<div class="xpbar" style="max-width:460px"><div class="xpbar-t"><span><b>Level ${x.level}</b> · ${x.total.toLocaleString()} XP</span><button type="button" class="linkbtn" data-act="xpinfo">How XP works</button></div><div class="xpbar-track" style="--ac:${p.accent}"><i style="width:${Math.round((x.total - cur) / (nxt - cur) * 100)}%"></i></div></div>` : "";
      const tabs = [["overview", "Overview"], ["ach", "Achievements"], ["stats", "Statistics"], ["orders", "Orders"]];
      const body = { overview: () => this.pfOverview(n, p), ach: () => this.cabinet(n, this.prf, "profile"), stats: () => this.pfStats(n, p), orders: () => this.pfOrders(n) }[ptab]();
      const fx = ST.xp && x.level >= 15 ? " fx" : "";
      return `<div class="p-ban${fx}" style="--ac:${p.accent}">${bannerHTML(p)}${this.stack.length > (over ? -1 : 0) || over ? `<button type="button" class="p-back" data-act="${over ? "closeprev" : "back"}" aria-label="${over ? "Back to editing" : "Back"}">${I.back(20)}</button>` : ""}</div>
        <section class="wrap p-wrap" style="--ac:${p.accent}">
          <div class="p-head">${avatar(n, 96, { p, level: true, gap: "var(--bg)" })}
            <div class="p-acts">${own ? `<button type="button" class="btn btn-ghost" data-act="edit">${I.edit(15)}Edit Profile</button>` : over ? `<span class="view-only">Preview</span>` : `<span class="view-only">${I.lock(13)}View only</span>`}</div></div>
          <div class="p-name"><h1>${esc(p.display || n)}</h1><div class="nick">${p.nick ? `“${esc(p.nick)}” · ` : ""}${(p.display || n) !== n ? `${esc(n)} on orders · ` : ""}${titleChip(n, p) || ""}</div></div>
          ${p.bio ? `<p class="p-bio">${esc(p.bio)}</p>` : own ? `<p class="p-bio" style="color:var(--text-3)">Add a short bio in Edit Profile.</p>` : ""}
          <div class="p-meta">${meta}</div>${xp}
          <div class="p-tabs" role="tablist" aria-label="Profile">${tabs.map(([k, l]) => `<button type="button" class="p-tab" role="tab" data-act="ptab" data-ptab="${k}" aria-selected="${ptab === k}">${l}</button>`).join("")}</div>
          ${body}
        </section>`;
    }
    pfOverview(n, p) {
      const s = S(), P = s.stats[n], own = n === ST.viewer;
      if (!P.n) {
        const prog = D.ACH.filter((a) => !a.hidden && a.rarity !== "limited" && a.id !== "founding").slice(0, 3);
        return `<div class="zero">${ART.badge(D.achById["first-order"], "locked", 72)}<h3>${own ? "Your profile starts here" : `${esc(disp(n))} hasn't ordered yet`}</h3><p>${own ? "Log your first order to unlock First Order and start your trophy cabinet." : "Their achievements, records and favorite stores will show up after the first order."}</p>${own ? `<button type="button" class="btn btn-primary" data-act="new">${I.plus(14)}Log your first order</button>` : ""}</div>
          <div class="panel" style="margin-top:14px"><h3 style="margin:0 0 10px;font-size:13px;font-weight:600;color:var(--text-2)">${own ? "Closest achievements" : "Up for grabs"}</h3><div class="cab">${prog.map((a) => `<button type="button" class="ac off" data-act="ach" data-id="${a.id}" data-who="${n}" style="--rc:${RC(a.rarity)}">${ART.badge(a, "locked", 56)}<b>${esc(a.name)}</b><small>${ART.RARITY[a.rarity].label}</small></button>`).join("")}</div></div>`;
      }
      const feat = (p.featured || []).slice(0, 3);
      const fb = feat.length ? `<div class="feat-big">${feat.map((id) => { const a = D.achById[id], st = s.ach[n].find((x) => x.id === id); return `<button type="button" class="fb" data-act="ach" data-id="${id}" data-who="${n}" style="--rc:${RC(a.rarity)}">${ART.badge(a, "on", 66)}<b>${esc(a.name)}</b><small>${ART.RARITY[a.rarity].label}${st.date ? ` · ${short(st.date)}` : ""}</small></button>`; }).join("")}${[0, 1, 2].slice(feat.length).map(() => `<span class="feat-b empty-slot">${own ? "Pick a badge" : "—"}</span>`).join("")}</div>` : `<p class="lb-sub">No featured achievements yet.</p>`;
      const favs = P.stores.slice(0, 3).map((x) => `<div class="fav">${tile(x.store)}<span><b>${esc(x.store)}</b><small>${plural(x.n, "order")} · last ${short(x.last)}</small></span><span class="amount num">${$m(x.amt)}</span></div>`).join("");
      const recs = [
        ["Biggest order", P.biggest ? $k(P.biggest.amount) : "—", P.biggest ? `${P.biggest.store}, ${short(P.biggest.date)}` : ""],
        ["Busiest month", P.busiest ? plural(P.busiest.n, "order") : "—", P.busiest ? monthName(P.busiest.k, true) : "Needs 2+ orders in a month"],
        ["Best week", P.bestWeek ? plural(P.bestWeek, "order") : "—", "Most in 7 days"],
        ["Fastest fulfilled", P.fastest !== null ? `${P.fastest} day${P.fastest === 1 ? "" : "s"}` : "—", P.fastest !== null ? "Ordered to Fulfilled" : "Nothing fulfilled yet"],
      ].map(([l, v, sub]) => `<div class="rec"><span>${l}</span><b class="num">${v}</b><small>${esc(sub)}</small></div>`).join("");
      const places = [["orders", "all"], ["value", "month"], ["stores", "all"], ["ach", "all"], ["days", "year"]].map(([id, per]) => { const r = D.board(s, id, per).rows.find((x) => x.name === n); return r && r.rank <= 3 ? `<button type="button" class="place g${r.rank}" data-act="lbgo" data-id="${id}" data-p="${per}"><b>#${r.rank}</b>${D.BOARDS.find((b) => b.id === id).name} · ${D.PERIODS[per]}</button>` : ""; }).join("");
      const pers = P.n >= 5 ? PERSONAS.find((x) => x.ok(P)) : null;
      const firsts = Object.entries(s.G.firstAt).filter(([, f]) => f.by === n && f.later >= 1).map(([st]) => st);
      const only = P.stores.filter((x) => !D.MEMBERS.some((m) => m.name !== n && s.stats[m.name].stores.some((y) => y.store === x.store))).map((x) => x.store);
      const hl = [
        firsts.length ? `First in the squad to order from ${esc(firsts.slice(0, 2).join(" and "))}` : "",
        P.monthStreak >= 3 ? `Ordered ${P.monthStreak} months in a row` : "",
        only.length ? `The only one who orders from ${esc(only[0])}` : "",
        P.favCat ? `Most orders in ${esc(P.favCat[0])}` : "",
      ].filter(Boolean).slice(0, 3);
      const recent = P.list.slice(-3).reverse();
      return `<div class="ov">
        <div class="panel wide"><h3>Featured achievements</h3>${fb}</div>
        ${pers ? `<div class="persona" style="--pc:${pers.color};--pi:${pers.ink}"><small>Shopping personality</small><b>${pers.title}</b><p>${pers.line}</p><p style="font-size:12.5px;opacity:.75;margin-top:6px">${esc(pers.why(P))}</p></div>` : ""}
        <div class="panel"><h3>Favorite stores</h3><div class="favs">${favs}</div></div>
        <div class="panel"><h3>Personal records</h3><div class="recs">${recs}</div></div>
        ${places ? `<div class="panel"><h3>Leaderboard places</h3><div class="places">${places}</div></div>` : ""}
        ${hl.length ? `<div class="panel"><h3>Highlights</h3><div class="hl">${hl.map((h) => `<div>${I.spark(16)}<span>${h}</span></div>`).join("")}</div></div>` : ""}
        <div class="panel${pers ? "" : " wide"}"><h3>Recent orders</h3><div class="favs">${recent.map(xrow).join("")}</div></div>
      </div>`;
    }
    pfStats(n, p) {
      const s = S(), P = s.stats[n];
      if (!P.n) return `<div class="zero">${I.trophy(28)}<h3>No statistics yet</h3><p>Statistics start with the first order.</p></div>`;
      const act = D.MEMBERS.filter((m) => s.stats[m.name].n);
      const avg = (f) => act.reduce((t, m) => t + f(s.stats[m.name]), 0) / act.length;
      const vs = (v, a, fmt) => { if (!a) return ""; const d = Math.round((v - a) / a * 100); return d === 0 ? "Same as the squad average" : `<span class="cmp ${d > 0 ? "up" : "dn"}">${d > 0 ? "+" : ""}${d}%</span> vs squad average (${fmt(a)})`; };
      const ful = P.fulfill === null ? null : Math.round(P.fulfill * 10) / 10;
      const tiles = [
        ["Lifetime order value", `<span class="grad">${$k(P.value)}</span>`, vs(P.value, avg((x) => x.value), $k), $m(P.value)],
        ["Total orders", P.n.toLocaleString(), vs(P.n, avg((x) => x.n), (v) => Math.round(v))],
        ["Average order", $k(P.avg), vs(P.avg, avg((x) => x.avg), $k)],
        ["Biggest order", $k(P.biggest.amount), `${esc(P.biggest.store)} · ${short(P.biggest.date)}`, $m(P.biggest.amount)],
        ["Favorite store", P.fav ? esc(P.fav.store) : "—", P.fav ? plural(P.fav.n, "order") : "Needs 2+ orders at one store"],
        ["Most active month", P.busiest ? monthName(P.busiest.k) : "—", P.busiest ? `${plural(P.busiest.n, "order")} · ${P.busiest.k.slice(0, 4)}` : "Needs 2+ orders in a month"],
        ["Unique stores", P.unique, vs(P.unique, avg((x) => x.unique), (v) => Math.round(v))],
        ["Favorite category", P.favCat ? esc(P.favCat[0].replace(" & ", " & ")) : "—", P.favCat ? plural(P.favCat[1], "order") : ""],
        ["Avg time to fulfill", ful === null ? "—" : `${ful}d`, ful === null ? "Nothing fulfilled yet" : `From ${plural(P.nFul, "fulfilled order")}`],
      ].map(([l, v, sub, full]) => `<div class="stat"${full ? ` title="${full}"` : ""}><div class="stat-label">${l}</div><div class="stat-value num" style="font-size:${String(v).length > 12 ? 19 : ""}px">${v}</div><div class="stat-sub">${sub}</div></div>`).join("");
      const months = Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, "0")}`);
      const counts = months.map((k) => (P.months.get(k) || []).length), max = Math.max(1, ...counts);
      const bars = months.map((k, i) => `<div class="mb" title="${monthName(k, true)}: ${plural(counts[i], "order")}, ${$m(D.sum(P.months.get(k) || []))}"><i class="${counts[i] ? "" : "z"}" style="height:${counts[i] ? Math.max(6, counts[i] / max * 100) : 3}%"></i><span>${monthName(k)[0]}</span></div>`).join("");
      const cmpRow = (l, v, a, mx, fmt) => `<div class="vs-r"><b>${l}</b><em class="num">${fmt(v)} · avg ${fmt(a)}</em><div class="vs-t"><i style="width:${Math.min(100, v / mx * 100)}%"></i><u style="left:${Math.min(99, a / mx * 100)}%"></u></div></div>`;
      const mxOf = (f) => Math.max(...act.map((m) => f(s.stats[m.name])));
      return `<div class="tiles">${tiles}</div>
        <div class="panel" style="margin-top:14px"><div class="panel-h"><h3>Orders by month · 2026</h3><small>${plural(counts.reduce((a, b) => a + b, 0), "order")}</small></div><div class="mbars" role="img" aria-label="Orders each month of 2026: ${months.map((k, i) => `${monthName(k)} ${counts[i]}`).join(", ")}">${bars}</div></div>
        <div class="panel" style="margin-top:14px"><div class="panel-h"><h3>Compared with the squad</h3><small>${act.length} people with orders</small></div><div class="vs" style="margin-top:10px">
          ${cmpRow("Orders", P.n, avg((x) => x.n), mxOf((x) => x.n), (v) => Math.round(v))}
          ${cmpRow("Unique stores", P.unique, avg((x) => x.unique), mxOf((x) => x.unique), (v) => Math.round(v))}
          ${cmpRow("Active days", P.activeDays, avg((x) => x.activeDays), mxOf((x) => x.activeDays), (v) => Math.round(v))}
          ${cmpRow("Average order", P.avg, avg((x) => x.avg), mxOf((x) => x.avg), $k)}
          <div class="vs-k"><span><i></i>${esc(disp(n))}</span><span><u></u>Squad average</span></div></div></div>`;
    }
    pfOrders(n) {
      const s = S(), P = s.stats[n];
      if (!P.n) return `<div class="zero">${I.orders(28)}<h3>No orders yet</h3><p>Orders ${n === ST.viewer ? "you log for yourself" : `logged for ${esc(disp(n))}`} show up here.</p></div>`;
      const st = { all: () => true, open: (o) => OPEN.includes(o.status), credited: (o) => o.status === "credited", exchange: (o) => o.status === "exchange", failed: (o) => o.status === "failed" }[this.pst];
      const rows = [...P.list].reverse().filter((o) => st(o) && (!this.pq || o.store.toLowerCase().includes(this.pq.toLowerCase())));
      const groups = new Map(); rows.slice(0, 80).forEach((o) => { const k = o.date.slice(0, 7); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(o); });
      const chips = [["all", "All"], ["open", "On the way"], ["credited", "Fulfilled"], ["exchange", "Exchange"], ["failed", "Failed"]];
      return `<div class="p-orders"><div class="toolbar" style="margin-top:16px"><div class="filters rf" role="group" aria-label="Status" style="margin-top:0;margin-bottom:0">${chips.map(([k, l]) => `<button type="button" data-act="pst" data-s="${k}" aria-pressed="${this.pst === k}">${l}</button>`).join("")}</div>
        <div class="tool-end"><label class="search">${I.search(15)}<input type="search" data-in="pq" placeholder="Search ${esc(disp(n))}'s stores" value="${esc(this.pq)}" autocomplete="off" aria-label="Search this person's orders"></label></div></div>
        ${rows.length ? [...groups].map(([k, l]) => `<div class="group-head"><h2>${monthName(k, true)}</h2><span class="num">${$m(D.sum(l))}</span></div><div class="group">${l.map(row).join("")}</div>`).join("") : `<div class="empty"><strong>No orders found</strong>Try a different search or status.</div>`}
        <button type="button" class="more-btn" data-act="allorders" data-who="${n}">Open in Orders with the Person filter</button></div>`;
    }

    /* =================================================================================================
       Layers: sheets, menus, editor
       ================================================================================================= */
    openLayer(html, refresh) {
      this.layer.innerHTML = html; this.layer.classList.add("open"); this.layerRefresh = refresh || null;
      this.lastFocus = document.activeElement;
      setTimeout(() => { const f = this.layer.querySelector("[data-autofocus]") || this.layer.querySelector(".icon-btn, button, input"); if (f && !this.phone) f.focus({ preventScroll: true }); }, 60);
    }
    closeLayer(quiet) { if (!this.layer.classList.contains("open")) return; this.layer.classList.remove("open"); this.layerRefresh = null; this.draft = null; this.crop = null; setTimeout(() => { if (!this.layer.classList.contains("open")) this.layer.innerHTML = ""; }, 260); if (!quiet && this.lastFocus && this.root.contains(this.lastFocus)) this.lastFocus.focus({ preventScroll: true }); }
    head(t, sub) { return `<div class="sheet-head"><div><h3>${t}</h3>${sub ? `<p class="sheet-sub">${sub}</p>` : ""}</div><button type="button" class="icon-btn" data-act="close" aria-label="Close">${I.close(12)}</button></div>`; }
    toast(msg) { const t = this.root.querySelector(".toast"); t.innerHTML = `${I.check(15)}<span>${esc(msg)}</span>`; t.classList.add("show"); clearTimeout(this.tt); this.tt = setTimeout(() => t.classList.remove("show"), 2400); }

    sheetOrder(id) {
      const o = S().orders.find((x) => x.id === id); if (!o) return;
      const steps = ["ordered", "shipped", "delivered"], idx = { ordered: 0, shipped: 1, delivered: 2, credited: 2, exchange: 2, failed: 2 }[o.status];
      this.openLayer(`<div class="sheet" role="dialog" aria-modal="true" aria-label="Order">${this.head("Edit Order", `${esc(o.store)} · sample order`)}
        <div class="amount-input"><span>$</span><input inputmode="decimal" value="${o.amount.toFixed(2)}" aria-label="Amount" style="width:${String(o.amount.toFixed(2)).length * .62}em"></div>
        <div class="fgroup"><label class="frow"><span>Store</span><input value="${esc(o.store)}"></label><div class="frow"><span>Date</span><span style="color:var(--text-2)">${longD(o.date)}</span></div><button type="button" class="frow" data-act="person" data-who="${o.by}"><span>Ordered by</span><span style="display:flex;align-items:center;gap:8px">${avatar(o.by, 24, { frame: false })}${esc(o.by)}${I.chev(12)}</span></button></div>
        <div class="flabel">Status</div><div class="track">${steps.map((st, i) => `<button type="button" class="step${i <= idx ? " done" : ""}" data-s="${i <= idx ? o.status === "credited" || o.status === "failed" || o.status === "exchange" ? o.status : st : st}" aria-pressed="${i === idx}">${LABEL[st]}</button>`).join("")}</div>
        <p class="hint">Order sheet unchanged. "Ordered by" now opens that person's profile.</p>
        <div class="sheet-foot"><button type="button" class="btn btn-danger" data-act="close">Delete</button><button type="button" class="btn btn-primary" data-act="close">Save</button></div></div>`);
    }
    sheetNew(preset) {
      const who = preset || ST.viewer;
      this.newBy = who;
      const draw = () => `<form class="sheet tall" data-form="new" role="dialog" aria-modal="true" aria-label="New order" style="display:flex;flex-direction:column">${this.head("New Order")}
        <label class="amount-input"><span>$</span><input data-new="amount" inputmode="decimal" placeholder="0.00" aria-label="Amount" data-autofocus></label>
        <div class="fgroup"><label class="frow"><span>Store</span><input data-new="store" placeholder="Where'd you order?" list="sl-${this.cfg.id}"></label><div class="frow"><span>Date</span><span style="color:var(--text-2)">Today</span></div></div>
        <datalist id="sl-${this.cfg.id}">${D.ALL_STORES.map((s) => `<option value="${esc(s)}">`).join("")}</datalist>
        <div class="flabel">Ordered by<em>${esc(this.newBy)}</em></div>
        <div class="people">${D.MEMBERS.map((m) => `<button type="button" class="person" data-act="newby" data-who="${m.name}" aria-pressed="${m.name === this.newBy}" aria-label="${m.name}">${avatar(m.name, 38, { frame: false })}</button>`).join("")}</div>
        <p class="hint">Adds a sample order on this page only. If it completes an achievement for you, you'll see the unlock.</p>
        <div class="sheet-foot" style="margin-top:auto;padding-top:20px"><button type="submit" class="btn btn-primary">Add Order</button></div></form>`;
      this.openLayer(draw());
      this.redrawNew = () => { const a = this.layer.querySelector("[data-new=amount]").value, s = this.layer.querySelector("[data-new=store]").value; this.layer.innerHTML = draw(); this.layer.querySelector("[data-new=amount]").value = a; this.layer.querySelector("[data-new=store]").value = s; };
    }
    addOrder() {
      const a = parseFloat((this.layer.querySelector("[data-new=amount]").value || "").replace(/[^0-9.]/g, ""));
      const store = (this.layer.querySelector("[data-new=store]").value || "").trim();
      if (!(a > 0) || !store) { const f = this.layer.querySelector(".sheet"); f.animate([{ transform: "translateX(-6px)" }, { transform: "translateX(6px)" }, { transform: "none" }], { duration: 250 }); return; }
      const who = this.newBy;
      const before = new Set(S().ach[who].filter((x) => x.on).map((x) => x.id));
      ST.extra[ST.scn].push({ id: ST.nextId++, store, amount: Math.round(a * 100) / 100, date: D.TODAY, status: "ordered", by: who, resolved: null, rating: null });
      this.closeLayer(true);
      ST.invalidate();
      const fresh = S().ach[who].filter((x) => x.on && !before.has(x.id)).map((x) => x.id);
      if (fresh.length && who === ST.viewer) this.unlock(fresh[0]);
      else this.toast(fresh.length ? `${who} unlocked ${D.achById[fresh[0]].name}` : "Order added (sample data)");
    }
    sheetAch(id, who) {
      const draw = () => {
        const s = S(), a = D.achById[id], st = s.ach[who].find((x) => x.id === id), hid = a.hidden && !st.on;
        const owners = D.MEMBERS.filter((m) => s.ach[m.name].find((x) => x.id === id).on);
        const viewerSt = s.ach[ST.viewer].find((x) => x.id === id);
        const own = who === ST.viewer;
        const feat = (prof(ST.viewer).featured || []).includes(id);
        const pct = Math.round(owners.length / D.MEMBERS.length * 100);
        const prog = !st.on && !hid && !st.preview ? `<div class="ad-prog" style="--rc:${RC(a.rarity)}"><div class="xpbar-t"><span>${own ? "Your progress" : `${esc(disp(who))}'s progress`}</span><b class="num">${Math.min(st.have, st.target)} / ${st.target}</b></div><div class="xpbar-track"><i style="width:${Math.min(100, st.have / st.target * 100)}%"></i></div></div>` : "";
        return `<div class="sheet" role="dialog" aria-modal="true" aria-label="${hid ? "Hidden achievement" : esc(a.name)}">${this.head("", "")}
          <div class="ad" style="--rc:${RC(a.rarity)}">${ART.badge(a, st.on ? "on" : hid ? "hidden" : "locked", 132)}
            <span class="rpill">${ART.RARITY[a.rarity].label}${a.rarity === "limited" ? "" : ""}</span>
            <h3>${hid ? "Hidden achievement" : esc(a.name)}</h3>
            <p>${hid ? "Keep using the tracker. This one reveals itself when it's earned." : esc(a.desc)}</p>
            ${st.preview ? `<p style="font-size:13px;color:var(--text-3)">Shown as preview artwork. It's awarded after the event and can't be earned any other way.</p>` : ""}
            <div class="ad-meta"><div><span>${st.on ? "Unlocked" : "Status"}</span><b>${st.on ? (st.date ? longD(st.date) : "From the start") : st.preview ? "Not yet awarded" : "Locked"}</b></div><div><span>In the squad</span><b>${owners.length} of ${D.MEMBERS.length} · ${pct}%</b></div>${ST.xp ? `<div><span>XP</span><b>+${D.XP_FOR[a.rarity]}</b></div>` : ""}${a.title ? `<div><span>Unlocks title</span><b>${esc(a.title)}</b></div>` : ""}</div>
            ${prog}
            ${!own && !hid && !viewerSt.on && !viewerSt.preview ? `<div class="ad-prog" style="--rc:${RC(a.rarity)}"><div class="xpbar-t"><span>Your progress</span><b class="num">${Math.min(viewerSt.have, viewerSt.target)} / ${viewerSt.target}</b></div><div class="xpbar-track"><i style="width:${Math.min(100, viewerSt.have / viewerSt.target * 100)}%"></i></div></div>` : ""}
            ${owners.length && !hid ? `<div class="owners">${owners.map((m) => `<div class="ow">${avatar(m.name, 26, { frame: false })}${esc(disp(m.name))}<small>${(() => { const d = s.ach[m.name].find((x) => x.id === id).date; return d ? short(d) : "From the start"; })()}</small></div>`).join("")}</div>` : ""}
            ${viewerSt.on && (own || who !== ST.viewer) ? `<button type="button" class="btn ${feat ? "btn-ghost" : "btn-primary"}" data-act="feature" data-id="${id}" style="width:100%;margin-top:12px;padding:12px;font-weight:600">${feat ? "Remove from your profile" : "Feature on your profile"}</button>` : ""}
          </div></div>`;
      };
      this.openLayer(draw(), () => { this.layer.innerHTML = draw(); });
    }
    toggleFeature(id) {
      const cur = [...(prof(ST.viewer).featured || [])];
      const i = cur.indexOf(id);
      if (i >= 0) cur.splice(i, 1); else { if (cur.length >= 3) cur.pop(); cur.unshift(id); }
      ST.over[ST.scn][ST.viewer] = { ...(ST.over[ST.scn][ST.viewer] || {}), featured: cur };
      ST.invalidate();
      this.toast(i >= 0 ? "Removed from your profile" : "Featured on your profile");
    }
    sheetSettings() {
      const n = ST.viewer;
      this.openLayer(`<div class="sheet" role="dialog" aria-modal="true" aria-label="Settings">${this.head("Settings", "Your sign-in and this device's notifications. Find this again by tapping the logo.")}
        <div class="fgroup" style="margin-top:16px"><button type="button" class="set-row" data-act="person" data-who="${n}">${avatar(n, 36, { frame: false })}<span>Signed in as <b>${esc(n)}</b><small>View your profile</small></span><span class="chev">${I.chev(14)}</span></button><button type="button" class="set-row" data-act="edit">${I.edit(20)}<span>Edit Profile<small>Picture, banner, title and colours</small></span><span class="chev">${I.chev(14)}</span></button></div>
        <div class="flabel">Notifications on this device</div>
        <div class="fgroup"><div class="set-row"><span>New orders</span><span class="sw-t"></span></div><div class="set-row"><span>Fulfilled, failed and exchanged</span><span class="sw-t"></span></div><div class="set-row"><span>Squad celebrations<small>Your own unlocks only. Off by default; proposed.</small></span><span class="sw-t" style="background:#3a3a40"></span></div></div>
        <p class="hint">Phase 1B's Settings, with a way into your profile. Devices and sign-out stay as built.</p></div>`);
    }
    sheetUpdates() {
      const o = [...S().orders].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
      this.openLayer(`<div class="sheet" role="dialog" aria-modal="true" aria-label="Updates">${this.head("Updates", "What everyone else changed since you last looked")}
        <div class="fgroup" style="margin-top:14px">${o.map((x) => `<div class="up-row">${avatar(x.by, 34, { frame: false })}<span><b>${esc(x.by)}</b> ${x.status === "ordered" ? "added" : "marked"} ${esc(x.store)} ${x.status === "ordered" ? "" : `<span class="pill" data-s="${x.status}" style="font-size:11px;padding:1px 8px 1px 7px">${LABEL[x.status]}</span>`}</span><small>${ago(x.date)}</small></div>`).join("")}</div>
        <p class="hint">Unchanged. Order updates stay here; achievements and milestones live in Squad › Activity.</p></div>`);
    }
    sheetXP() {
      this.openLayer(`<div class="sheet" role="dialog" aria-modal="true" aria-label="How XP works">${this.head("How XP works", "Exploration: shown only while the XP preview is on")}
        <div class="xpr" style="margin-top:14px">${D.XP_RULES.map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join("")}</div>
        <div class="flabel">Levels unlock</div><div class="xpr">${D.LEVEL_TITLES.map(([l, t]) => `<div><b>Level ${l}</b><span>“${t}” title</span></div>`).join("")}${D.FRAMES.filter((f) => f.level).map((f) => `<div><b>Level ${f.level}</b><span>${f.name} frame</span></div>`).join("")}<div><b>Level 15</b><span>Banner sheen effect</span></div></div>
        <div class="never"><b>Never:</b> XP for money spent, daily tasks, streaks that reset, or anything you lose by taking a break.</div></div>`);
    }
    menu(k) {
      const f = this.f;
      const opts = { status: Object.entries(LABEL), person: D.MEMBERS.map((m) => [m.name, m.name]), cat: Object.keys(D.STORES).map((c) => [c, c]), date: [["any", "Any time"], ["week", "This week"], ["month", "This month"], ["year", "This year"]], sort: [["new", "Newest first"], ["old", "Oldest first"], ["high", "Highest amount"], ["low", "Lowest amount"]] }[k];
      const single = k === "date" || k === "sort";
      const on = (v) => single ? f[k] === v : f[k].has(v);
      const draw = () => `<div class="fmenu" role="dialog" aria-modal="true" aria-label="${k}"><div class="fmenu-h"><span>${{ status: "Status", person: "Person", cat: "Category", date: "Date", sort: "Sort by" }[k]}</span>${single ? "" : `<button type="button" class="linkbtn" data-act="fclear" data-k="${k}">Clear</button>`}<button type="button" class="linkbtn" data-act="close">Done</button></div>
        ${opts.map(([v, l]) => `<button type="button" class="fitem" data-act="fpick" data-k="${k}" data-v="${esc(v)}"><span class="ck">${on(v) ? I.check(14) : ""}</span><span class="fl2">${k === "person" ? avatar(v, 22, { frame: false }) : k === "status" ? `<i class="pill" data-s="${v}" style="padding:0;gap:0"></i>` : ""}${esc(l)}</span><small>${k === "person" ? S().stats[v].n || "" : ""}</small></button>`).join("")}</div>`;
      this.openLayer(draw(), () => { this.layer.innerHTML = draw(); });
    }

    /* ---------- Profile editor ---------- */
    sheetEditor() {
      const base = prof(ST.viewer);
      this.draft = JSON.parse(JSON.stringify(base));
      this.draftBase = JSON.stringify(base);
      this.edSection = null;
      this.openLayer(this.editorHTML(), () => {});
    }
    editorHTML() {
      const d = this.draft, n = ST.viewer, s = S(), x = s.xp[n];
      const unlocked = s.ach[n].filter((a) => a.on).map((a) => a.id);
      const hasR = (r) => unlocked.some((id) => D.achById[id].rarity === r) || (r && unlocked.includes(r));
      const faces = [
        { kind: "face", skin: "#f1c7a5", hair: "#4a2f1f", style: 0, bg: "#163a63", shirt: d.accent },
        { kind: "face", skin: "#e8b48f", hair: "#1d1b1a", style: 1, bg: "#2a2a2e", shirt: d.accent },
        { kind: "face", skin: "#9c6644", hair: "#1d1b1a", style: 2, bg: "#3a2a1c", shirt: d.accent, glasses: true },
        { kind: "face", skin: "#f6d3b3", hair: "#d9a441", style: 4, bg: "#203a2c", shirt: d.accent },
        { kind: "face", skin: "#c98c62", hair: "#6b3fa0", style: 3, bg: "#2e1f3d", shirt: d.accent },
        { kind: "face", skin: "#6b4429", hair: "#1d1b1a", style: 0, bg: "#3d1f22", shirt: d.accent, glasses: true },
      ];
      const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
      const pics = `<div class="pic-row"><label class="pic up" tabindex="0" role="button" aria-label="Upload a photo">${I.upload(20)}Upload<input type="file" accept="image/*" data-ed="upload-av" hidden></label>
        <button type="button" class="pic" data-ed="av-ini" aria-pressed="${d.avatar.kind === "initials"}" aria-label="Initials">${avatar(n, 56, { p: { ...d, avatar: { kind: "initials" }, frame: "none" } })}</button>
        ${d.avatar.kind === "photo" ? `<button type="button" class="pic" aria-pressed="true" aria-label="Your photo">${avatar(n, 56, { p: { ...d, frame: "none" } })}</button>` : ""}
        ${faces.map((f, i) => `<button type="button" class="pic" data-ed="av-face" data-i="${i}" aria-pressed="${d.avatar.kind === "face" && d.avatar.style === f.style && d.avatar.skin === f.skin}" aria-label="Illustrated picture ${i + 1}">${avatar(n, 56, { p: { ...d, avatar: f, frame: "none" } })}</button>`).join("")}</div>`;
      this.faces = faces;
      const bans = `<div class="bans"><label class="ban-o upl" tabindex="0" role="button">${I.image(18)}Upload<input type="file" accept="image/*" data-ed="upload-ban" hidden></label>${d.bannerImg ? `<button type="button" class="ban-o" aria-pressed="true"><img src="${d.bannerImg}" alt=""><span>Your image</span></button>` : ""}${ART.BANNERS.map(([k, l]) => `<button type="button" class="ban-o" data-ed="ban" data-k="${k}" aria-pressed="${!d.bannerImg && d.banner === k}">${ART.banner(k, d.accent)}<span>${l}</span></button>`).join("")}</div>`;
      const sw = `<div class="sw">${D.ACCENTS.map((c) => `<button type="button" data-ed="accent" data-c="${c}" style="--c:${c}" aria-pressed="${d.accent === c}" aria-label="Accent ${c}"></button>`).join("")}<label aria-label="Custom colour"><input type="color" data-ed="accent-custom" value="${d.accent}"></label></div>`;
      const frames = `<div class="frames">${D.FRAMES.map((f) => {
        const ok = !f.need || hasR(f.need) || (ST.xp && f.level && x.level >= f.level);
        const req = f.need ? (["xmas26", "gm27"].includes(f.need) ? `${D.achById[f.need].name}` : `Any ${ART.RARITY[f.need].label} achievement`) + (ST.xp && f.level ? ` or level ${f.level}` : "") : "";
        return `<button type="button" class="fo${ok ? "" : " lk"}" data-ed="frame" data-f="${f.id}" aria-pressed="${d.frame === f.id}" ${ok ? "" : 'aria-disabled="true"'}>${ok ? "" : `<span class="lkm">${I.lock(12)}</span>`}${avatar(n, 46, { p: { ...d, frame: f.id } })}${f.name}${ok ? "" : `<small>${esc(req)}</small>`}</button>`;
      }).join("")}</div>`;
      const earned = D.ACH.filter((a) => a.title && unlocked.includes(a.id));
      const locked = D.ACH.filter((a) => a.title && !unlocked.includes(a.id) && !a.hidden).slice(0, 3);
      const lvl = ST.xp ? D.LEVEL_TITLES : [];
      const titles = `<div class="titles"><button type="button" class="to" data-ed="title" data-t=""><span class="ck">${!d.title ? I.check(14) : ""}</span>No title</button>
        ${earned.map((a) => `<button type="button" class="to" data-ed="title" data-t="${a.id}"><span class="ck">${d.title === a.id ? I.check(14) : ""}</span><span style="color:${RC(a.rarity)};font-weight:600">${esc(a.title)}</span><small>${esc(a.name)}</small></button>`).join("")}
        ${lvl.map(([l, t]) => { const ok = x.level >= l; return `<button type="button" class="to${ok ? "" : " lk"}" data-ed="${ok ? "title" : ""}" data-t="lvl:${t}"><span class="ck">${d.title === "lvl:" + t ? I.check(14) : ok ? "" : I.lock(13)}</span>${t}<small>Level ${l}</small></button>`; }).join("")}
        ${locked.map((a) => `<div class="to lk"><span class="ck">${I.lock(13)}</span>${esc(a.title)}<small>${esc(a.name)}</small></div>`).join("")}</div>`;
      const pickable = D.ACH.filter((a) => unlocked.includes(a.id));
      const fp = pickable.length ? `<div class="fpick">${pickable.map((a) => { const i = (d.featured || []).indexOf(a.id); return `<button type="button" class="fp" data-ed="feat" data-id="${a.id}" aria-pressed="${i >= 0}">${i >= 0 ? `<span class="n">${i + 1}</span>` : ""}${ART.badge(a, "on", 40)}${esc(a.name)}</button>`; }).join("")}</div>` : `<p class="ed-hint">Nothing earned yet. Your first order unlocks First Order.</p>`;
      const changed = JSON.stringify(d) !== this.draftBase;
      return `<div class="sheet tall wide ed" role="dialog" aria-modal="true" aria-label="Edit profile">
        <div class="ed-top"><button type="button" class="btn btn-ghost" data-ed="cancel">Cancel</button><h3>Edit Profile</h3><button type="button" class="btn btn-primary" data-ed="save"${changed ? "" : " disabled style='opacity:.45'"}>Save</button></div>
        <div class="ed-prev">${this.meCard(n, d, true)}<span class="prev-tag">Preview</span></div>
        <div style="padding:10px 16px 0"><button type="button" class="btn btn-ghost" data-ed="fullprev" style="width:100%;padding:10px;font-weight:600">Preview full profile</button></div>
        <div class="ed-body">
          <div class="flabel">Profile picture<em>Square, cropped to a circle</em></div>${pics}
          <div class="flabel">Banner</div>${bans}
          <div class="flabel">Name</div>
          <div class="fgroup"><label class="frow"><span>Display name</span><input data-ed="display" maxlength="40" value="${esc(d.display)}" placeholder="${esc(n)}"></label><label class="frow"><span>Nickname</span><input data-ed="nick" maxlength="20" value="${esc(d.nick)}" placeholder="Optional"></label></div>
          <p class="ed-hint"><span>Orders, Updates and history keep “${esc(n)}”.</span></p>
          <div class="flabel">Bio<em class="num" data-bioc>${(d.bio || "").length} / 140</em></div>
          <div class="fgroup"><textarea data-ed="bio" maxlength="140" rows="3" placeholder="A line about you">${esc(d.bio)}</textarea></div>
          <div class="flabel">Accent colour</div>${sw}
          <div class="flabel">Avatar frame<em>${ST.xp ? "From achievements or levels" : "From achievements"}</em></div>${frames}
          <div class="flabel">Title</div>${titles}
          <div class="flabel">Featured achievements<em>${(d.featured || []).length} / 3</em></div>${fp}
          <p class="ed-hint" style="margin-top:18px">Mockup: pictures stay in this page's memory. Nothing is uploaded.</p>
        </div></div>`;
    }
    redrawEditor(keepScroll = true) {
      const sh = this.layer.querySelector(".sheet"), y = sh ? sh.scrollTop : 0;
      this.layer.innerHTML = this.editorHTML();
      if (keepScroll) this.layer.querySelector(".sheet").scrollTop = y;
    }
    edPreviewOnly() { const box = this.layer.querySelector(".ed-prev"); if (box) box.innerHTML = this.meCard(ST.viewer, this.draft, true) + `<span class="prev-tag">Preview</span>`; const sv = this.layer.querySelector("[data-ed=save]"); if (sv) { const ch = JSON.stringify(this.draft) !== this.draftBase; sv.disabled = !ch; sv.style.opacity = ch ? "" : ".45"; } }
    edClick(t) {
      const d = this.draft, e = t.dataset.ed;
      if (e === "av-ini") d.avatar = { kind: "initials" };
      else if (e === "av-face") d.avatar = { ...this.faces[+t.dataset.i] };
      else if (e === "ban") { d.banner = t.dataset.k; delete d.bannerImg; }
      else if (e === "accent") { d.accent = t.dataset.c; if (d.avatar.kind === "face") d.avatar.shirt = d.accent; }
      else if (e === "frame") { if (t.getAttribute("aria-disabled")) { this.toast("Locked: see what unlocks it"); return; } d.frame = t.dataset.f; }
      else if (e === "title") d.title = t.dataset.t;
      else if (e === "feat") { const f = d.featured = d.featured || []; const i = f.indexOf(t.dataset.id); if (i >= 0) f.splice(i, 1); else if (f.length < 3) f.push(t.dataset.id); else { this.toast("Three at most: tap one to remove it"); return; } }
      else if (e === "save") { const o = this.draft; ST.over[ST.scn][ST.viewer] = { display: o.display, nick: o.nick, bio: o.bio, accent: o.accent, banner: o.banner, bannerImg: o.bannerImg, avatar: o.avatar, frame: o.frame, title: o.title, featured: o.featured }; this.closeLayer(); ST.invalidate(); this.toast("Saved in this preview only"); return; }
      else if (e === "cancel") { if (JSON.stringify(d) !== this.draftBase) return this.confirmDiscard(); this.closeLayer(); return; }
      else if (e === "fullprev") { this.edY = this.layer.querySelector(".sheet").scrollTop; this.layer.innerHTML = `<div class="sheet tall wide" style="padding:0;overflow:auto" role="dialog" aria-modal="true" aria-label="Profile preview">${this.pProfile(ST.viewer, "overview", this.draft)}<div style="height:24px"></div></div>`; return; }
      else if (e === "crop-use") return this.cropUse();
      else if (e === "crop-back") { this.crop = null; this.redrawEditor(false); return; }
      else if (e === "discard") { this.closeLayer(); return; }
      else if (e === "keep") { this.redrawEditor(false); this.layer.querySelector(".sheet").scrollTop = this.edY || 0; return; }
      else return;
      this.redrawEditor();
    }
    confirmDiscard() { this.edY = this.layer.querySelector(".sheet").scrollTop; this.layer.innerHTML = `<div class="confirm" role="alertdialog" aria-modal="true" aria-label="Discard changes"><h3>Discard your changes?</h3><p>Your profile stays as it was.</p><div class="c-actions"><button type="button" class="btn btn-ghost" data-ed="keep">Keep editing</button><button type="button" class="btn c-delete" data-ed="discard">Discard</button></div></div>`; }
    // Upload: read locally, then crop. The result is a data URL kept in this page only.
    startCrop(file, kind) {
      if (!file || !/^image\//.test(file.type)) { this.toast("Pick an image file"); return; }
      const fr = new FileReader();
      fr.onload = () => {
        const img = new Image();
        img.onload = () => { this.crop = { kind, img, url: fr.result, w: img.naturalWidth, h: img.naturalHeight, z: 1, x: 0, y: 0 }; this.edY = this.layer.querySelector(".sheet").scrollTop; this.drawCrop(); };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    }
    drawCrop() {
      const c = this.crop, av = c.kind === "av";
      this.layer.innerHTML = `<div class="sheet ${av ? "" : "wide"}" role="dialog" aria-modal="true" aria-label="Crop">
        <div class="sheet-head"><button type="button" class="btn btn-ghost" data-ed="crop-back" style="padding:8px 14px">Back</button><h3>${av ? "Move and scale" : "Position your banner"}</h3><button type="button" class="btn btn-primary" data-ed="crop-use" style="padding:8px 14px">Use</button></div>
        <div class="crop"><div class="crop-box${av ? "" : " ban"}" data-crop><img src="${c.url}" alt="" draggable="false"><div class="crop-mask"></div></div>
          <label style="display:grid;gap:6px;width:100%;max-width:280px;font-size:13px;color:var(--text-2)">Zoom<input type="range" min="1" max="3" step="0.01" value="${c.z}" data-ed="zoom"></label>
          <p class="hint" style="margin:0">Drag to move. Only the ${av ? "circle" : "frame"} is kept.</p></div></div>`;
      this.layoutCrop();
      const box = this.layer.querySelector("[data-crop]");
      let drag = null;
      box.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, ox: c.x, oy: c.y }; box.setPointerCapture(e.pointerId); box.style.cursor = "grabbing"; });
      box.addEventListener("pointermove", (e) => { if (!drag) return; const k = this.cfg.scale || 1; c.x = drag.ox + (e.clientX - drag.x) / k; c.y = drag.oy + (e.clientY - drag.y) / k; this.layoutCrop(); });
      const end = () => { drag = null; box.style.cursor = ""; };
      box.addEventListener("pointerup", end); box.addEventListener("pointercancel", end);
    }
    layoutCrop() {
      const c = this.crop, box = this.layer.querySelector("[data-crop]"); if (!box) return;
      const bw = box.offsetWidth, bh = box.offsetHeight, av = c.kind === "av";
      const rw = av ? 236 : bw, rh = av ? 236 : bh; // the kept region
      const base = Math.max(rw / c.w, rh / c.h), s = base * c.z;
      const mx = Math.max(0, (c.w * s - rw) / 2), my = Math.max(0, (c.h * s - rh) / 2);
      c.x = Math.max(-mx, Math.min(mx, c.x)); c.y = Math.max(-my, Math.min(my, c.y));
      c.s = s; c.rw = rw; c.rh = rh;
      const img = box.querySelector("img");
      img.style.width = c.w * s + "px"; img.style.height = c.h * s + "px";
      img.style.transform = `translate(${-c.w * s / 2 + c.x}px, ${-c.h * s / 2 + c.y}px)`;
    }
    cropUse() {
      const c = this.crop, av = c.kind === "av";
      const out = document.createElement("canvas"); out.width = av ? 256 : 900; out.height = av ? 256 : 300;
      const sw = c.rw / c.s, sh = c.rh / c.s, sx = c.w / 2 - c.x / c.s - sw / 2, sy = c.h / 2 - c.y / c.s - sh / 2;
      out.getContext("2d").drawImage(c.img, sx, sy, sw, sh, 0, 0, out.width, out.height);
      const url = out.toDataURL("image/jpeg", .86);
      if (av) this.draft.avatar = { kind: "photo", url }; else this.draft.bannerImg = url;
      this.crop = null; this.redrawEditor(false); this.layer.querySelector(".sheet").scrollTop = this.edY || 0;
    }

    /* ---------- The unlock moment ---------- */
    unlock(id) {
      const a = D.achById[id], u = this.root.querySelector(".unl");
      const sparks = Array.from({ length: 14 }, (_, i) => { const ang = i / 14 * Math.PI * 2, r = 110 + (i % 3) * 26; return `<i class="sp" style="--x:${Math.cos(ang) * r}px;--y:${Math.sin(ang) * r}px;animation-delay:${.2 + (i % 4) * .05}s;${i % 2 ? "width:5px;height:5px;" : ""}"></i>`; }).join("");
      u.style.setProperty("--rc", RC(a.rarity));
      u.innerHTML = `<div class="unl-in"><div class="unl-glow"></div><div class="unl-rays"></div>${sparks}<div class="unl-b">${ART.badge(a, "on", 168)}<span class="shine"></span></div>
        <div class="unl-k">${a.rarity === "limited" ? "Limited edition collected" : `Achievement unlocked · ${ART.RARITY[a.rarity].label}`}</div><h3>${esc(a.name)}</h3><p>${esc(a.desc)}</p>${ST.xp ? `<div class="xp-g">+${D.XP_FOR[a.rarity]} XP</div>` : ""}
        <div class="unl-acts"><button type="button" class="btn btn-ghost" data-act="unl-feature" data-id="${id}">Feature it</button><button type="button" class="btn btn-primary" data-act="unl-close">Done</button></div></div>`;
      u.classList.remove("play"); u.classList.add("open");
      requestAnimationFrame(() => requestAnimationFrame(() => u.classList.add("play")));
      setTimeout(() => u.querySelector("[data-act=unl-close]")?.focus({ preventScroll: true }), 300);
    }
    demoUnlock() {
      const s = S(), mine = s.ach[ST.viewer];
      const locked = mine.filter((x) => !x.on && !x.preview && !D.achById[x.id].hidden).sort((a, b) => (b.have / b.target) - (a.have / a.target));
      this.unlock((locked[0] || mine[0]).id);
    }

    /* ---------- Events ---------- */
    bind() {
      const R = this.root;
      R.addEventListener("click", (e) => {
        const ed = e.target.closest("[data-ed]");
        if (ed && this.layer.contains(ed) && ed.tagName !== "INPUT" && ed.tagName !== "LABEL" && ed.dataset.ed) { e.preventDefault(); this.edClick(ed); return; }
        const t = e.target.closest("[data-act]"); if (!t) { if (e.target === this.layer) this.closeLayer(); return; }
        const a = t.dataset.act;
        if (a !== "rxadd" && a !== "react" && this.rxOpen) { this.rxOpen = null; }
        e.preventDefault(); e.stopPropagation();
        switch (a) {
          case "tab": return this.go(t.dataset.tab);
          case "new": this.closeLayer(true); return this.sheetNew();
          case "brand": return this.sheetSettings();
          case "updates": return this.sheetUpdates();
          case "me": return this.push(ST.viewer);
          case "person": { const w = t.dataset.who; if (this.layer.classList.contains("open")) this.closeLayer(true); const top = this.stack.at(-1); if (top && top.who === w) return; return this.push(w); }
          case "back": return this.back();
          case "sq": if (this.tab !== "squad") { this.save(); this.tab = "squad"; this.stack = []; this.chrome(); } return this.setSquad(t.dataset.sq);
          case "ptab": { const top = this.stack.at(-1); this.save(); top.ptab = t.dataset.ptab; const y = this.main.scrollTop; this.render(null, true); this.main.scrollTop = Math.min(y, this.pageEl.querySelector(".p-tabs").offsetTop - (this.cfg.sat + 40)); this.emit({ t: "ptab", ptab: top.ptab }); return; }
          case "edit": this.closeLayer(true); return this.sheetEditor();
          case "lbcat": this.lb.id = t.dataset.id; return this.render(null, true);
          case "lbper": this.lb.p = t.dataset.p; return this.render(null, true);
          case "lbgo": this.lb = { id: t.dataset.id, p: t.dataset.p }; this.save(); this.stack = []; this.tab = "squad"; this.squad = "boards"; this.chrome(); return this.render("fade");
          case "rf": this.rf = t.dataset.r; return this.render(null, true);
          case "prf": this.prf = t.dataset.r; return this.render(null, true);
          case "afl": this.afl = t.dataset.f; return this.render(null, true);
          case "pst": this.pst = t.dataset.s; return this.render(null, true);
          case "ach": return this.sheetAch(t.dataset.id, t.dataset.who);
          case "feature": this.toggleFeature(t.dataset.id); return;
          case "react": { const k = t.dataset.key; ST.reacts[k] = ST.reacts[k] === t.dataset.r ? null : t.dataset.r; this.rxOpen = null; return ST.apps.forEach((x) => x.render(null, true)); }
          case "rxadd": this.rxOpen = this.rxOpen === t.dataset.key ? null : t.dataset.key; return this.render(null, true);
          case "order": return this.sheetOrder(+t.dataset.id);
          case "more": this.limit += 100; return this.render(null, true);
          case "allorders": { const w = t.dataset.who; this.save(); this.stack = []; this.tab = "orders"; this.f.person = new Set([w]); this.chrome(); this.render("fade"); this.main.scrollTop = this.pageEl.querySelector(".toolbar").offsetTop - 70; return; }
          case "fmenu": return this.menu(t.dataset.k);
          case "fpick": { const k = t.dataset.k, v = t.dataset.v; if (k === "date" || k === "sort") { this.f[k] = v; this.closeLayer(); } else { this.f[k].has(v) ? this.f[k].delete(v) : this.f[k].add(v); this.layerRefresh && this.layerRefresh(); } return this.render(null, true); }
          case "fclear": this.f[t.dataset.k].clear(); this.layerRefresh && this.layerRefresh(); return this.render(null, true);
          case "newby": this.newBy = t.dataset.who; return this.redrawNew();
          case "close": return this.closeLayer();
          case "closeprev": this.redrawEditor(false); this.layer.querySelector(".sheet").scrollTop = this.edY || 0; return;
          case "xpinfo": return this.sheetXP();
          case "stat": return this.toast("Statistics modals are unchanged");
          case "toast": return this.toast(t.dataset.msg);
          case "unl-close": this.root.querySelector(".unl").classList.remove("open", "play"); return;
          case "unl-feature": { this.root.querySelector(".unl").classList.remove("open", "play"); const f = prof(ST.viewer).featured || []; if (!f.includes(t.dataset.id)) this.toggleFeature(t.dataset.id); else this.toast("Already featured"); return; }
        }
      });
      R.addEventListener("submit", (e) => { if (e.target.dataset.form === "new") { e.preventDefault(); this.addOrder(); } });
      R.addEventListener("input", (e) => {
        const t = e.target;
        if (t.dataset.in === "q") { this.f.q = t.value; const pos = t.selectionStart; this.renderListOnly(); return; }
        if (t.dataset.in === "pq") { this.pq = t.value; const v = t.value; this.render(null, true); const n = this.pageEl.querySelector("[data-in=pq]"); n.focus({ preventScroll: true }); n.setSelectionRange(v.length, v.length); return; }
        if (!this.draft) return;
        const e2 = t.dataset.ed;
        if (e2 === "display" || e2 === "nick" || e2 === "bio") { this.draft[e2] = t.value; if (e2 === "bio") this.layer.querySelector("[data-bioc]").textContent = `${t.value.length} / 140`; this.edPreviewOnly(); }
        if (e2 === "accent-custom") { this.draft.accent = t.value; this.edPreviewOnly(); }
        if (e2 === "zoom" && this.crop) { this.crop.z = +t.value; this.layoutCrop(); }
      });
      R.addEventListener("change", (e) => {
        const t = e.target;
        if (t.dataset.ed === "upload-av") this.startCrop(t.files[0], "av");
        if (t.dataset.ed === "upload-ban") this.startCrop(t.files[0], "ban");
        if (t.dataset.ed === "accent-custom") this.redrawEditor();
      });
      R.addEventListener("keydown", (e) => {
        if (e.key === "Escape") { if (R.querySelector(".unl.open")) { R.querySelector(".unl").classList.remove("open", "play"); return; } if (this.layer.classList.contains("open")) { if (this.draft && JSON.stringify(this.draft) !== this.draftBase && !this.layer.querySelector(".confirm")) return this.confirmDiscard(); return this.closeLayer(); } if (this.stack.length) this.back(); }
        if ((e.key === "Enter" || e.key === " ") && e.target.matches("label[role=button]")) { e.preventDefault(); e.target.querySelector("input").click(); }
      });
      // The simulated keyboard: phones only, while a text field has focus
      R.addEventListener("focusin", (e) => { if (this.phone && ST.kb && isInput(e.target)) { R.classList.add("kbo"); setTimeout(() => e.target.scrollIntoView({ block: "center", behavior: ST.rm ? "auto" : "smooth" }), 260); } });
      R.addEventListener("focusout", () => setTimeout(() => { if (!isInput(document.activeElement) || !R.contains(document.activeElement)) R.classList.remove("kbo"); }, 40));
      this.main.addEventListener("scroll", () => {
        const y = this.main.scrollTop;
        R.classList.toggle("scrolled", y > 60);
        if (this.cfg.concept === "C" && this.phone) { if (y > this.lastY + 8 && y > 140) this.dockMini(true); else if (y < this.lastY - 8 || y < 80) this.dockMini(false); }
        this.lastY = y;
      }, { passive: true });
    }
    dockMini(on) { const d = this.root.querySelector(".dock"); if (d && d.classList.contains("mini") !== on) { d.classList.toggle("mini", on); setTimeout(() => this.placeHL(), 260); } }
    renderListOnly() {
      const html = this.pOrders(); const tmp = document.createElement("div"); tmp.innerHTML = html;
      this.pageEl.querySelector(".olist").innerHTML = tmp.querySelector(".olist").innerHTML;
    }
  }

  window.App = App;
})();

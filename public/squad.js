/* Store Lists · Squad: getting around (the phone's dock, the top tabs, Back), the Squad page and everyone's profile.

   - Loaded before app.js, and only ever called once app.js has run: it uses app.js's data and helpers (PEOPLE, orders,
     avatar, row, money…), so every number here is the real one, worked out the same way as everywhere else.
   - Views: Orders, Stores, Up Next and Squad. Switching keeps each view's scroll position, so coming back is where you
     left it; tapping the view you're on goes back to its top. The address follows (#stores, #next, #squad), so a
     reload or a Home Screen relaunch opens the same view.
   - A profile is a page in Squad (#squad/Name) with its own history entry, so Back (the button, the browser, a swipe)
     returns to wherever it was opened from, scrolled where it was.
   - Phase 2: profiles are personalized (profiles.js) and you can edit your own, signed in (profile-edit.js).
     Display names show here only; everything about orders keeps the account name. */
const Squad = (() => {
  const $ = s => document.querySelector(s);
  const VIEWS = ["orders", "stores", "next", "squad"];
  const TABS = [["overview", "Overview"], ["stats", "Statistics"], ["orders", "Orders"]];
  const nav = { view: "orders", profile: null, tab: "overview" };
  const ui = { month: null, q: "" };    // the profile's open month (Statistics) and search (Orders)
  const scrolls = new Map();            // "orders" | "squad" | "p:Name" -> where that page was scrolled to
  let started = false;
  if ("scrollRestoration" in history) history.scrollRestoration = "manual"; // we put each page back ourselves

  // Who's using this device: the person signed in (once private access is on), else the name picked here once
  const me = () => (typeof ME !== "undefined" && ME?.name) || remember("me") || null;
  const P = Profiles, dn = name => P.displayName(name);
  const page = () => nav.profile ? "p:" + nav.profile : nav.view;
  const hashFor = (v, p) => p ? "#squad/" + encodeURIComponent(p) : v === "orders" ? location.pathname + location.search : "#" + v;
  const stateFor = (v, p, extra = {}) => ({ sl: 1, v, p: p || null, tab: p ? nav.tab : null, ...extra });
  function parseHash() {
    const m = location.hash.match(/^#(orders|stores|next|squad)(?:\/(.+))?$/);
    if (!m) return { v: "orders", p: null };
    let p = null; try { p = m[2] ? decodeURIComponent(m[2]) : null; } catch (e) {}
    return { v: m[1], p: m[1] === "squad" && p && PEOPLE[p] ? p : null };
  }

  /* ---------------- getting around ---------------- */
  function show(v, p, { scroll = "restore", tab } = {}) {
    scrolls.set(page(), scrollY);
    const was = nav.view;
    nav.view = v; nav.profile = v === "squad" ? p || null : null;
    if (nav.profile && tab) nav.tab = tab;
    if (v !== was || state.view !== v) setView(v); else window.scrollTo({ top: 0 });
    if (v === "squad") render(); // (the other views are already drawn, and kept up to date by app.js)
    const homeWas = $("#sqHome").hidden || $("#view-squad").hidden;
    $("#sqHome").hidden = !!nav.profile; $("#sqProfile").hidden = !nav.profile;
    // the Squad page came back from a profile: a seasonal theme may draw on its heading (it can't while hidden)
    if (v === "squad" && !nav.profile && homeWas && v === was) document.dispatchEvent(new CustomEvent("squadhome"));
    const y = scroll === "top" ? 0 : scrolls.get(page()) || 0;
    window.scrollTo({ top: y });
    syncDock();
  }
  // A tab or dock button: no new history entry (like an app's tab bar). The one you're on: back to its top.
  function go(v) {
    if (!VIEWS.includes(v)) return;
    if (v === nav.view && v === "next" && window.Fits?.close()) return; // Up Next again from an opened fit: back to the fits
    if (v === nav.view && !nav.profile) return window.scrollTo({ top: 0, behavior: reduced() ? "auto" : "smooth" });
    if (v === "squad" && nav.profile) return closeProfile(); // Squad again from a profile: the Squad page
    show(v, null);
    history.replaceState(stateFor(v), "", hashFor(v));
  }
  function openProfile(name, tab = "overview") {
    if (!PEOPLE[name]) return;
    closeStore(); // the store drawer can open a profile; it goes away, the profile is the page now
    if (nav.profile === name) { if (tab !== nav.tab) setTab(tab); return; }
    ui.month = null; ui.q = ""; nav.tab = tab;
    scrolls.delete("p:" + name); // a profile always opens at its top
    show("squad", name, { scroll: "top", tab });
    history.pushState(stateFor("squad", name, { pushed: true }), "", hashFor("squad", name));
    setTimeout(() => $("#sqBack")?.focus({ preventScroll: true }), 0);
  }
  // The profile's Back: the page it was opened from, if this page opened it; else the Squad page
  function closeProfile() {
    if (history.state?.pushed && history.state.p === nav.profile) return history.back();
    show("squad", null);
    history.replaceState(stateFor("squad"), "", hashFor("squad"));
  }
  addEventListener("popstate", e => {
    const s = e.state?.sl ? e.state : parseHash();
    if (s.tab) nav.tab = s.tab;
    if (s.p !== nav.profile) { ui.month = null; ui.q = ""; }
    show(s.v, s.p);
  });
  // Something in app.js switched views itself (a notification, "See all orders"): follow it
  document.addEventListener("appview", e => {
    if (e.detail === nav.view && !(nav.profile && e.detail !== "squad")) return;
    scrolls.set(page(), scrollY);
    nav.view = e.detail; nav.profile = null;
    $("#sqHome").hidden = false; $("#sqProfile").hidden = true;
    syncDock();
    if (started) history.replaceState(stateFor(e.detail), "", hashFor(e.detail));
  });
  function start() {
    started = true;
    const s = history.state?.sl ? history.state : parseHash();
    if (s.tab) nav.tab = s.tab;
    if (s.v !== "orders" || s.p) show(s.v, s.p, { scroll: "top" });
    history.replaceState(stateFor(nav.view, nav.profile, { pushed: !!history.state?.pushed }), "", hashFor(nav.view, nav.profile));
    syncDock();
  }
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------- the dock (phones) ---------------- */
  function syncDock() {
    document.body.classList.toggle("sq-view", nav.view === "squad"); // squad.css: a seasonal theme's scenery is for the other views
    document.querySelectorAll("#dock .dk").forEach(b => b.dataset.view === nav.view ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
  }
  $("#dock").addEventListener("click", e => {
    if (e.target.closest("#dockNew")) return openSheet();
    const b = e.target.closest(".dk"); if (b) go(b.dataset.view);
  });
  // Typing: the dock steps aside (it would otherwise float over the keyboard, or be pushed around by it)
  const TYPING = "input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]), textarea, select, [contenteditable=true]";
  function keyboard() {
    const a = document.activeElement, vv = window.visualViewport;
    const typing = !!a?.matches?.(TYPING);
    const squeezed = !!vv && Math.abs(vv.scale - 1) < .01 && innerHeight - vv.height > 140;
    document.body.classList.toggle("kb-open", typing || squeezed);
  }
  document.addEventListener("focusin", keyboard);
  document.addEventListener("focusout", () => setTimeout(keyboard, 0));
  window.visualViewport?.addEventListener("resize", keyboard);

  /* ---------------- the numbers (all from the real orders) ---------------- */
  const byDate = (a, b) => b.date.localeCompare(a.date) || b.id - a.id;
  const ordersOf = name => orders.filter(o => o.by === name).sort(byDate);
  function storesOf(list) {
    const m = new Map();
    list.forEach(o => { const k = o.store.toLowerCase(); if (!m.has(k)) m.set(k, { store: o.store, l: [] }); m.get(k).l.push(o); });
    return [...m.values()].map(x => ({ ...x, amt: sumAmt(x.l) }));
  }
  const favOf = stores => [...stores].sort((a, b) => b.l.length - a.l.length || b.amt - a.amt)[0];
  const sinceOf = list => list.length ? monthName(list[list.length - 1].date.slice(0, 7), true) : null;
  const ago = d => { const n = days(d, TODAY); return n <= 0 ? "today" : n === 1 ? "yesterday" : n < 30 ? `${n} days ago` : n < 365 ? `${Math.round(n / 30)} mo ago` : `${Math.round(n / 365)} yr ago`; };
  // A person's banner comes from their colours (a gradient's two stops, or a single colour)
  // Phase 2: their banner (a theme, an upload, or their colours) and accent; Phase 1 (look=before): their colours
  // Their banner (a theme, an upload, or their colours) and accent
  const banner = name => P.style(name);
  const big = (name, cls) => P.framed(name, cls);
  const PEN = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/></svg>`;

  /* ---------------- the Squad page ---------------- */
  function renderHome() {
    const people = Object.keys(PEOPLE), you = me();
    const month = TODAY.slice(0, 7), active = new Set(orders.filter(o => o.date.startsWith(month)).map(o => o.by));
    $("#sqSummary").textContent = active.size ? `${active.size} of ${people.length} ordered this month` : "Everyone in the group";
    $("#sqCount").textContent = people.length;
    $("#sqMe").innerHTML = (you && PEOPLE[you] ? meCard(you) : "") + note(you);
    $("#sqGrid").innerHTML = people.map(n => memberCard(n, n === you)).join("");
  }
  function meCard(name) {
    const list = ordersOf(name), last = list[0];
    return `
      <div class="sq-me-wrap">
      <button type="button" class="sq-me" data-person="${esc(name)}" style="${banner(name)}" aria-label="Your profile, ${esc(dn(name))}">
        <span class="sq-me-banner" aria-hidden="true"></span>
        ${big(name, "sq-me-av")}
        <span class="sq-me-t"><span class="sq-you">You</span><b>${esc(dn(name))}</b>
          <small>${list.length ? `${nOrders(list.length)} · last one ${ago(last.date)}` : "No orders yet"}</small></span>
        <span class="sq-me-go">View profile ${CHEV}</span>
      </button>
      ${P.canEdit(name) ? `<button type="button" class="sq-me-edit" data-edit="${esc(name)}">${PEN}<span>Edit</span></button>` : ""}
      </div>`;
  }
  // Not signed in on this device (while Require sign-in is off), or paused: everyone can look, only you edit yours
  const note = you => P.viewer() && !P.paused ? ""
    : P.paused ? `<p class="sq-signed-out"><span>Your account is paused, so your profile can't be changed right now.</span></p>`
    : you && PEOPLE[you] ? `<p class="sq-signed-out"><span>Sign in on this device with your invitation link to personalize your profile.</span></p>`
    : `<div class="sq-signed-out"><b>Viewing as a guest</b><span>Sign in with your invitation link to personalize your profile.</span></div>`;
  function memberCard(name, isYou) {
    const list = ordersOf(name), fav = list.length ? favOf(storesOf(list)) : null;
    const line = !list.length ? "No orders yet" : fav.l.length > 1 ? `Shops most at ${esc(fav.store)}` : `Since ${sinceOf(list)}`;
    return `
      <button type="button" class="sq-card" data-person="${esc(name)}" style="${banner(name)}"${dn(name) !== name ? ` aria-label="${esc(dn(name))} (${esc(name)})"` : ""}>
        <span class="sq-card-banner" aria-hidden="true"></span>
        ${big(name, "sq-card-av")}
        <span class="sq-card-name">${esc(dn(name))}${isYou ? `<i class="sq-you">You</i>` : ""}</span>
        <span class="sq-card-n num">${list.length ? nOrders(list.length) : "&nbsp;"}</span>
        <span class="sq-card-sub">${line}</span>
      </button>`;
  }
  $("#sqHome").addEventListener("click", e => {
    const ed = e.target.closest("[data-edit]"); if (ed) return ProfileEdit.open(ed.dataset.edit);
    const c = e.target.closest("[data-person]"); if (c) openProfile(c.dataset.person);
  });

  /* ---------------- a profile ---------------- */
  function renderProfile() {
    const name = nav.profile, list = ordersOf(name), you = me() === name;
    const monthKey = TODAY.slice(0, 7);
    const rankIn = pool => shopperRanks(pool).find(r => r.name === name)?.rank;
    const rMonth = rankIn(orders.filter(o => o.date.startsWith(monthKey))), rAll = rankIn(orders);
    const stores = storesOf(list), fav = list.length ? favOf(stores) : null;
    const badges = list.length ? [
      rMonth ? `<span class="pf-badge${rMonth === 1 ? " first" : ""}">#${rMonth} this month</span>` : "",
      rAll ? `<span class="pf-badge">#${rAll} all time</span>` : "",
      fav.l.length > 1 ? `<span class="pf-badge">Shops most at ${esc(fav.store)}</span>` : "",
    ].join("") : "";
    const tabs = list.length ? `
      <div class="sq-tabs" role="tablist" aria-label="${esc(dn(name))}'s profile">${TABS.map(([k, l]) =>
        `<button type="button" role="tab" id="sqTab-${k}" aria-controls="sqPanel" aria-selected="${nav.tab === k}" tabindex="${nav.tab === k ? 0 : -1}" data-tab="${k}">${l}</button>`).join("")}</div>` : "";
    const body = !list.length ? emptyProfile(name, you)
      : nav.tab === "stats" ? statsPanel(name, list, stores)
      : nav.tab === "orders" ? ordersPanel(name, list)
      : overviewPanel(name, list, stores);
    const p = P.view(name), acct = [dn(name) !== name ? esc(name) : "", p.pronouns ? esc(p.pronouns) : ""].filter(Boolean).join(" · ");
    const tools = P.canEdit(name) ? `<button type="button" class="sq-edit" data-edit="${esc(name)}">${PEN}<span>Edit profile</span></button>`
      : P.canModerate(name) && P.isCustom(name) ? `<button type="button" class="sq-mod" data-mod="${esc(name)}" aria-label="Owner tools for ${esc(dn(name))}'s profile"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg></button>` : "";
    $("#sqProfile").innerHTML = `
      <div class="sq-top"><button type="button" class="sq-back" id="sqBack">${BACK}<span>Squad</span></button></div>
      <div class="sq-hero" style="${banner(name)}">
        <div class="sq-banner" aria-hidden="true"></div>
        <div class="sq-hero-row">${big(name, "sq-pf-av")}${tools}</div>
        <div class="sq-id">
          <h2 id="sqName">${esc(dn(name))}${you ? `<i class="sq-you">You</i>` : ""}</h2>
          ${acct ? `<p class="sq-acct">${acct}</p>` : ""}
          ${p.bio ? `<p class="sq-bio">${esc(p.bio)}</p>` : ""}
          <p>${list.length ? `${nOrders(list.length)} since ${sinceOf(list)}` : "No orders yet"}</p>
          ${badges ? `<div class="pf-badges">${badges}</div>` : ""}
        </div>
      </div>
      ${tabs}
      <div class="sq-panel" id="sqPanel" ${list.length ? `role="tabpanel" aria-labelledby="sqTab-${nav.tab}"` : ""}>${body}</div>`;
    $("#sqProfile").setAttribute("style", banner(name)); // their accent reaches the tabs and badges too
  }
  const BACK = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>`;
  function emptyProfile(name, you) {
    return `<div class="sq-empty"><strong>${you ? "You haven't" : `${esc(dn(name))} hasn't`} ordered anything yet</strong>
      <span>${you ? "Your" : "Their"} orders, favorite stores and numbers show up here after the first one.</span>
      ${you ? `<button type="button" class="btn btn-primary" data-act="new">Log an order</button>` : ""}</div>${wrProfileRow(name)}`;
  }

  // Overview: what stands out, then the latest
  function overviewPanel(name, list, stores) {
    const biggest = [...list].sort((a, b) => b.amount - a.amount || byDate(a, b))[0];
    const months = new Map(); list.forEach(o => { const k = o.date.slice(0, 7); months.set(k, (months.get(k) || 0) + 1); });
    const [busyK, busyN] = [...months].sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]))[0];
    const favs = [...stores].sort((a, b) => b.l.length - a.l.length || b.amt - a.amt).slice(0, 3);
    const rec = (label, value, sub, attrs = "") => `<${attrs ? "button type=\"button\"" : "div"} class="sq-rec"${attrs}><span class="stat-label">${label}</span><span class="sq-rec-v num">${value}</span><span class="stat-sub">${sub}</span></${attrs ? "button" : "div"}>`;
    const mix = STATUSES.map(st => [st, list.filter(o => o.status === st).length]).filter(([, n]) => n);
    return `
      ${wrProfileRow(name)}
      <div class="sq-recs">
        ${rec("Biggest order", money.format(biggest.amount), `${esc(biggest.store)} · ${md(biggest.date)}`, ` data-id="${biggest.id}"`)}
        ${rec("Busiest month", monthLabel(busyK), nOrders(busyN))}
        ${rec("Stores", stores.length, stores.length === 1 ? "One store so far" : `${esc(favs[0].store)} the most`)}
        ${rec("Last order", ago(list[0].date).replace(/^./, c => c.toUpperCase()), esc(list[0].store), ` data-id="${list[0].id}"`)}
      </div>
      <h3 class="d-title">Favorite stores</h3>
      <div class="pf-list">${favs.map(t => storeRow(t, favs[0].l.length, "count")).join("")}</div>
      <h3 class="d-title">Latest orders</h3>
      <div class="group">${list.slice(0, 3).map(row).join("")}</div>
      ${list.length > 3 ? `<div class="d-actions solo"><button type="button" class="btn btn-ghost" data-tab-go="orders">All ${list.length} orders</button></div>` : ""}
      <div class="pf-card sq-mix"><div class="pf-card-h"><h4>Where they stand</h4><span>${nOrders(list.length)}</span></div>
        <div class="mix" role="img" aria-label="${mix.map(([st, n]) => `${n} ${LABEL[st]}`).join(", ")}">${mix.map(([st, n]) => `<i data-s="${st}" style="flex:${n}"></i>`).join("")}</div>
        <div class="mix-key">${mix.map(([st, n]) => `<span><i class="fdot" data-s="${st}"></i>${LABEL[st]} <b class="num">${n}</b></span>`).join("")}</div></div>`;
  }
  const storeRow = (t, max, by) => `
      <button type="button" class="xs" data-store="${esc(t.store)}">${tile(t.store)}
        <span class="rk-who"><span class="rk-name">${esc(t.store)}</span><span class="rk-sub num">${by === "count" ? money.format(t.amt) : nOrders(t.l.length)}</span></span>
        ${bar(by === "count" ? t.l.length : t.amt, max)}
        <span class="amount num">${by === "count" ? nOrders(t.l.length) : money.format(t.amt)}</span>
      </button>`;

  // Statistics: the numbers the profile has always had, compared with everyone where that means something
  function statsPanel(name, list, stores) {
    const total = sumAmt(list);
    const [fy, fm] = list[list.length - 1].date.split("-").map(Number), [ty, tm] = TODAY.split("-").map(Number);
    const span = (ty - fy) * 12 + (tm - fm) + 1;
    const del = avgDays(list, toDeliver), ful = avgDays(list, toFulfill);
    const allDel = avgDays(orders, toDeliver), allFul = avgDays(orders, toFulfill);
    const cmp = (v, all) => {
      if (v === null || all === null) return "";
      const d = Math.round((all - v) * 10) / 10;
      return d > 0 ? `<span class="cmp good">${d}d faster</span> than everyone` : d < 0 ? `<span class="cmp bad">${-d}d slower</span> than everyone` : "Same as everyone";
    };
    const xo = list.filter(o => exchanges(o)), settle = avgOf(list.flatMap(settleTimes));
    const failed = list.filter(o => o.status === "failed");
    const nDel = list.filter(o => toDeliver(o) !== null).length, nFul = list.filter(o => toFulfill(o) !== null).length;
    const tiles = [
      ["Total spent", `<span class="grad">${money.format(total)}</span>`, `${money.format(total / span)} a month on average`],
      ["Orders", list.length, `${money.format(total / list.length)} average order`],
      ["Avg to deliver", fmtD(del), del === null ? "Nothing delivered yet" : cmp(del, allDel) || `From ${nOrders(nDel)}`],
      ["Avg to keep", fmtD(ful), ful === null ? "Nothing kept yet" : cmp(ful, allFul) || `From ${nOrders(nFul)}`],
      ["Exchanges", xo.length, xo.length ? `${Math.round(xo.length / list.length * 100)}% of orders${settle !== null ? ` · settled in ${fmtD(settle)} on average` : ""}` : "None"],
      ["Returned", failed.length, failed.length ? `${esc(failed[0].store)}, ${parse(failed[0].date).toLocaleDateString("en-US", { month: "short" })}` + (failed.length > 1 ? ` · +${failed.length - 1} more` : "") : "None"],
    ].map(([l, v, sub]) => `<div class="stat"><div class="stat-label">${l}</div><div class="stat-value num">${v}</div><div class="stat-sub">${sub}</div></div>`).join("");

    const months = [...new Set(list.map(o => o.date.slice(0, 7)))];
    const max = Math.max(...months.map(k => sumAmt(list.filter(o => o.date.startsWith(k)))));
    const monthRows = months.map(k => {
      const l = list.filter(o => o.date.startsWith(k)), amt = sumAmt(l), on = ui.month === k;
      const d = avgDays(l, toDeliver), f = avgDays(l, toFulfill), x = l.filter(o => exchanges(o)).length, fl = l.filter(o => o.status === "failed").length;
      const kpis = [
        d !== null ? `<span class="kpi" data-s="delivered">Deliver <b>${fmtD(d)}</b></span>` : "",
        f !== null ? `<span class="kpi" data-s="credited">Keep <b>${fmtD(f)}</b></span>` : "",
        x ? `<span class="kpi" data-s="exchange">${SWAP(11)}<b>${x}</b> exchanged</span>` : "",
        fl ? `<span class="kpi" data-s="failed"><b>${fl}</b> returned</span>` : "",
      ].join("") || `<span class="kpi muted">Nothing delivered yet</span>`;
      return `
        <div class="pm-wrap${on ? " on" : ""}">
          <button type="button" class="pm" data-month="${k}" aria-expanded="${on}">
            <span class="pm-l"><b>${monthLabel(k)}</b><small class="num">${nOrders(l.length)}</small></span>
            ${bar(amt, max)}
            <span class="amount num">${money.format(amt)}</span>${CHEV_DOWN}
            <span class="pm-k">${kpis}</span>
          </button>
          ${on ? `<div class="rk-orders">${l.map(o => xrow(o)).join("")}</div>` : ""}
        </div>`;
    }).join("");
    const top = [...stores].sort((a, b) => b.amt - a.amt).slice(0, 5);
    return `
      <div class="d-stats pf-tiles">${tiles}</div>
      <h3 class="d-title">Month by month</h3>
      <div class="pf-list">${monthRows}</div>
      <h3 class="d-title">Top stores</h3>
      <div class="pf-list">${top.map(t => storeRow(t, top[0].amt, "amount")).join("")}</div>`;
  }

  // Orders: every one of theirs, by month, as on the Orders page; the full filters are one tap away
  function ordersPanel(name, list) {
    return `
      <div class="sq-otools">
        <label class="search"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          <input id="sqQ" type="search" placeholder="Search ${esc(dn(name))}'s orders" autocomplete="off" value="${esc(ui.q)}" aria-label="Search ${esc(dn(name))}'s orders"></label>
        <button type="button" class="btn btn-ghost" id="sqFilter">Filter in Orders</button>
      </div>
      <div id="sqList">${orderList(list)}</div>`;
  }
  function orderList(list) {
    const q = ui.q.trim().toLowerCase();
    const l = q ? list.filter(o => o.store.toLowerCase().includes(q) || LABEL[o.status].toLowerCase().includes(q) || money.format(o.amount).includes(q)) : list;
    if (!l.length) return `<div class="empty"><strong>No orders found</strong>Try a different search.</div>`;
    const groups = new Map();
    l.forEach(o => { const k = o.date.slice(0, 7); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(o); });
    return [...groups].map(([k, g]) => `
      <div class="group-head"><h2>${monthName(k, true)}</h2><span class="num">${money.format(sumAmt(g))}</span></div>
      <div class="group">${g.map(row).join("")}</div>`).join("");
  }
  function setTab(k) {
    if (!TABS.some(([t]) => t === k) || k === nav.tab) return;
    nav.tab = k; renderProfile();
    history.replaceState({ ...history.state, tab: k }, "");
    const tabs = $("#sqProfile .sq-tabs");
    if (tabs && tabs.getBoundingClientRect().top < 0) tabs.scrollIntoView({ block: "start" }); // keep the tabs in view
    $(`#sqTab-${k}`)?.focus({ preventScroll: true });
  }

  $("#sqProfile").addEventListener("click", e => {
    const t = e.target;
    if (t.closest("#sqBack")) return closeProfile();
    const ed = t.closest("[data-edit]"); if (ed) return ProfileEdit.open(ed.dataset.edit);
    const mo = t.closest("[data-mod]"); if (mo) return ProfileEdit.moderate(mo.dataset.mod);
    const tb = t.closest("[data-tab]"); if (tb) return setTab(tb.dataset.tab);
    const tg = t.closest("[data-tab-go]"); if (tg) return setTab(tg.dataset.tabGo);
    if (t.closest("[data-act=new]")) return openSheet(null, "", { by: nav.profile });
    const m = t.closest(".pm");
    if (m) {
      ui.month = ui.month === m.dataset.month ? null : m.dataset.month; renderProfile();
      $(`#sqProfile .pm[data-month="${m.dataset.month}"]`)?.scrollIntoView({ block: "nearest" });
      return;
    }
    // an order row: its store logo opens the store, the rest opens the order (as on the Orders page)
    const mono = t.closest(".row .mono"); if (mono) return openStore(orderById(+mono.closest(".row").dataset.id)?.store);
    const r = t.closest(".row, .xrow, .sq-rec[data-id]"); if (r) return openSheet(+r.dataset.id);
    const st = t.closest(".xs"); if (st) return openStore(st.dataset.store);
    if (t.closest("#sqFilter")) {
      const name = nav.profile;
      history.pushState(stateFor("orders"), "", hashFor("orders")); // Back comes back to the profile
      scrolls.set(page(), scrollY);
      nav.view = "orders"; nav.profile = null; setView("orders"); syncDock();
      resetFilters(); state.f.person.add(name); applyFilters();
      $("#filters").scrollIntoView({ block: "start" });
    }
  });
  $("#sqProfile").addEventListener("input", e => {
    if (e.target.id !== "sqQ") return;
    ui.q = e.target.value; $("#sqList").innerHTML = orderList(ordersOf(nav.profile));
  });
  // Arrow keys move between the profile's tabs
  $("#sqProfile").addEventListener("keydown", e => {
    const tb = e.target.closest?.("[role=tab]"); if (!tb || !/^(ArrowLeft|ArrowRight|Home|End)$/.test(e.key)) return;
    e.preventDefault();
    const i = TABS.findIndex(([k]) => k === tb.dataset.tab), n = TABS.length;
    const j = e.key === "Home" ? 0 : e.key === "End" ? n - 1 : (i + (e.key === "ArrowRight" ? 1 : -1) + n) % n;
    setTab(TABS[j][0]);
  });
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape" || !nav.profile || nav.view !== "squad" || document.querySelector(".backdrop.open, .confirm-bg.open, .drawer.open, .fmenu-bg.open")) return;
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return;
    closeProfile();
  });

  // The order sheet, editing: whose order it is, a tap away from their profile
  const who = document.createElement("button");
  who.type = "button"; who.className = "sheet-who"; who.id = "sheetWho"; who.hidden = true;
  $("#closeBtn").before(who);
  who.addEventListener("click", () => { const n = who.dataset.person; closeSheet(); openProfile(n); });
  function sheetWho(name) {
    who.hidden = !name;
    if (!name) return;
    who.dataset.person = name;
    who.setAttribute("aria-label", `Ordered by ${name}: open their profile`);
    who.innerHTML = `${avatar(name)}<span>${esc(name)}</span>${CHEV}`;
  }

  // app.js's renderAll: everything here is drawn again from the latest data
  function render() {
    if (!started && !nav.profile) { renderHome(); return; }
    renderHome();
    if (!nav.profile) return;
    if (!PEOPLE[nav.profile]) { nav.profile = null; $("#sqHome").hidden = false; $("#sqProfile").hidden = true; return; }
    // typing in the profile's search: only the list changes, so the field keeps its place
    if (document.activeElement?.id === "sqQ") { $("#sqList").innerHTML = orderList(ordersOf(nav.profile)); return; }
    renderProfile();
  }


  return { go, openProfile, closeProfile, render, start, sheetWho, get profile() { return nav.profile; }, get view() { return nav.view; } };
})();

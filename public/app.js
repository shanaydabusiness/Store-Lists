/* ---------------- Data (loaded from the server) ---------------- */
let PEOPLE = {};          // name -> [background, initials color]
const STATUSES = ["ordered", "shipped", "delivered", "exchange", "credited", "failed"];
const LABEL = { all: "All", ordered: "Ordered", shipped: "Shipped", delivered: "Delivered", exchange: "Exchange", credited: "Kept", failed: "Returned" };
const TRACK = ["ordered", "shipped", "delivered"];        // the normal journey, drawn as a progress bar in the order sheet
const ISSUES = ["exchange", "credited", "failed"];        // everything else, offered underneath
const OPEN = ["ordered", "shipped", "exchange"];          // still waiting on something: counts as "on the way"
const RESOLVED = ["delivered", "credited", "failed"];     // finished: gets a "… on" date
const RATED = ["exchange", "credited", "failed"];
let orders = [];
let DELETED_N = 0; // how many orders are in Recently Deleted
let CATEGORIES = [];      // [categoryName, [storeName, ...]]
let STORE_IDS = {};       // lower-case store name -> id
let STORE_DOMAINS = {};   // lower-case store name -> website
let STORE_ADDED = {};     // lower-case store name -> when it was added (ISO), if known
let plans = [];
let moneyData = null;     // Where's my money? (money.js)
let storeNotes = [];      // notes about a store itself, newest first: { id, store (lower case), by, note, at, mine }
let budgets = {};         // lower-case store name -> budget in dollars
let followUps = [];       // [{ order: id, by, note, due, reminded, remindedOn }]: one per order at most
let activity = [];        // Updates: the last 30 days of what people did, newest first
let SERVER_NOW = Date.now(); // the server's clock at the last load (Updates "seen" times use it, not this device's)
let SERVER_SKEW = 0;         // the server's clock minus this device's (Store Wrapped ends on the server's clock)
let ME = null;               // who's signed in on this device: { name, role, device } (null: not signed in)
let PRIVATE = false;         // the site requires sign-in (Manage Store › Access)
// Signed out while the site is private (the device was signed out, or its person paused): the server now shows only
// the sign-in page. Nothing private stays on screen.
const signedOut = () => { document.body.hidden = true; location.replace("/"); };

// This device remembers the last person picked (for New Order). Who's using it: the person signed in, or, if
// nobody is, the name picked once (askWho).
const remember = (k, v) => { try { v === undefined ? (v = localStorage.getItem(k)) : localStorage.setItem(k, v); } catch (e) {} return v; };
let LAST_BY = remember("lastBy");

async function api(method, url, body) {
  // The first change saved on a device with no name picked asks once who's using it (for Updates)
  if (method !== "GET" && !/^\/api\/(push|unfurl|auth|admin)/.test(url) && !ME && !remember("me")) await askWho();
  const headers = body ? { "content-type": "application/json" } : {};
  const me = remember("me"); if (me) headers["x-person"] = me; // so your own changes don't notify your other devices
  const res = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && data.signin) { signedOut(); throw new Error(data.error); }
  if (!res.ok) throw new Error(data.error || "Couldn't reach the server. Check your connection and try again.");
  return data;
}

// Returns false (and leaves everything as it was) when nothing changed since the last load.
let lastState = null;
async function load() {
  // Not signed in, the name picked on this device says whose extras to send (extras.js)
  const who = !ME && remember("me"), hd = who && /^[\x20-\x7e]+$/.test(who) ? { headers: { "x-person": who } } : undefined;
  const res = await fetch("/api/state", hd); // the browser revalidates its copy (ETag), so an unchanged state is a tiny 304
  const body = await res.text();
  if (res.status === 401) { signedOut(); throw new Error("Signed out"); }
  if (!res.ok) { let e; try { e = JSON.parse(body).error; } catch (x) {} throw new Error(e || "Couldn't reach the server. Check your connection and try again."); }
  SERVER_NOW = Number(res.headers.get("x-server-now")) || Date.parse(res.headers.get("date")) || Date.now();
  SERVER_SKEW = SERVER_NOW - Date.now();
  document.dispatchEvent(new CustomEvent("serverclock", { detail: SERVER_SKEW })); // the seasonal themes keep to it too
  document.dispatchEvent(new CustomEvent("seasonsettings", { detail: res.headers.get("x-seasons") })); // and reload if their settings changed
  if (body === lastState) return false;
  const st = JSON.parse(body);
  PEOPLE = Object.fromEntries(st.people.map(p => [p.name, [p.bg, p.fg]]));
  ME = st.me || null; PRIVATE = !!st.access?.private;
  Profiles.load(st); // everyone's display name, picture, banner and colours (Squad and profiles)
  if (ME && remember("me") !== ME.name) remember("me", ME.name); // signed in: that's who's using this device
  if (LAST_BY && !PEOPLE[LAST_BY]) LAST_BY = null;
  CATEGORIES = st.categories.map(c => [c.name, c.stores.map(x => x.name)]);
  STORE_IDS = {}; STORE_DOMAINS = {}; STORE_ADDED = {};
  st.categories.forEach(c => c.stores.forEach(x => { STORE_IDS[x.name.toLowerCase()] = x.id; STORE_DOMAINS[x.name.toLowerCase()] = x.domain || ""; STORE_ADDED[x.name.toLowerCase()] = x.added; }));
  orders = st.orders;
  DELETED_N = st.deleted || 0;
  plans = st.plans;
  budgets = st.budgets || {};
  storeNotes = st.storeNotes || [];
  followUps = st.followUps || [];
  activity = st.activity || [];
  moneyData = st.money || null;
  window.Fits?.load(st);
  window.Extras?.load(st);
  pruneFilters();
  lastState = body;
  return true;
}
const loadState = load; // for extras.js, which has its own load()
async function refresh() { await load(); renderAll(); }
const defaultPerson = () => LAST_BY || (ME && PEOPLE[ME.name] ? ME.name : Object.keys(PEOPLE)[0]);
const rememberPerson = p => { LAST_BY = p; remember("lastBy", p); };

// Run a server change; on failure show the reason and keep what's on screen.
async function run(fn) {
  try { return await fn(); }
  catch (err) { toast(err.message, "error"); throw err; }
}

/* ---------------- Helpers ---------------- */
const $ = s => document.querySelector(s);
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const moneyShort = n => n >= 10000 ? "$" + (n / 1000).toFixed(2) + "k" : money.format(n);
const parse = d => { const [y, m, dd] = d.split("-").map(Number); return new Date(y, m - 1, dd); };
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const md = d => { const [, m, dd] = d.split("-").map(Number); return `${m}/${dd}`; };
const short = d => parse(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const days = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
const esc = s => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const hue = s => { let h = 0; for (const c of s.toLowerCase()) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
const initials = n => n.split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase();
const monogram = s => (s.replace(/^the\s+/i, "").match(/[a-z0-9]/i) || ["?"])[0].toUpperCase();
// Store logos load from the server; until one loads (or if there is none) the letter tile shows.
const logoState = {}; // lower-case name -> "full" | "fit" | "none"
const logoSrc = s => `/api/logo?name=${encodeURIComponent(s)}`;
function logoLoaded(img) {
  const key = img.dataset.logo.toLowerCase();
  if (!logoState[key]) {
    let full = false;
    try { // logos that fill their square (own background) get no padding
      const c = document.createElement("canvas"), w = c.width = img.naturalWidth, h = c.height = img.naturalHeight, g = c.getContext("2d");
      g.drawImage(img, 0, 0);
      const px = [[1, 1], [w - 2, 1], [1, h - 2], [w - 2, h - 2]].map(([x, y]) => g.getImageData(x, y, 1, 1).data);
      full = px.every(p => p[3] > 240) && !px.every(p => Math.min(p[0], p[1], p[2]) > 235);
    } catch (e) {}
    logoState[key] = full ? "full" : "fit";
  }
  const box = img.parentElement;
  box.classList.add("logo");
  box.classList.toggle("full", logoState[key] === "full");
}
function logoFailed(img) {
  logoState[img.dataset.logo.toLowerCase()] = "none";
  const box = img.parentElement;
  img.remove();
  if (box.classList.contains("cl")) box.remove();
}
const logoClass = s => { const st = logoState[s.toLowerCase()]; return st && st !== "none" ? ` logo${st === "full" ? " full" : ""}` : ""; };
const logoTag = s => `<img src="${logoSrc(s)}" alt="" data-logo="${esc(s)}" onload="logoLoaded(this)" onerror="logoFailed(this)">`;
const tile = s => logoState[s.toLowerCase()] === "none"
  ? `<div class="mono" style="--h:${hue(s)}">${monogram(s)}</div>`
  : `<div class="mono${logoClass(s)}" style="--h:${hue(s)}"><span class="ml">${monogram(s)}</span>${logoTag(s)}</div>`;
// One letter per person, two when first letters clash (Abram -> Ab, Alex -> Al)
const personMark = name => {
  const clash = Object.keys(PEOPLE).some(p => p !== name && p[0].toUpperCase() === name[0].toUpperCase());
  return clash ? name[0].toUpperCase() + name[1].toLowerCase() : initials(name);
};
const avatar = name => {
  const pic = Profiles.picture(name); if (pic) return pic; // their own picture (profiles.js), wherever avatars show
  const c = PEOPLE[name];
  const style = c ? `background:${c[0]};color:${c[1]}` : `--h:${hue(name)}`;
  return `<span class="av" style="${style}">${personMark(name)}</span>`;
};

const today = new Date(); today.setHours(0, 0, 0, 0);
const TODAY = iso(today);

let state = { view: "orders", q: "", sq: "", activeCat: null,
  // Orders filters (empty sets mean "all") and sort order; back to everything when you leave Orders
  f: null, sort: "new" };
function resetFilters() {
  state.f = { status: new Set(), person: new Set(), cat: new Set(), date: "any" };
  state.sort = "new"; state.q = "";
  const q = document.querySelector("#q"); if (q) q.value = "";
}
resetFilters();

/* ---------------- Orders ---------------- */
// Tap a card at the top of Orders to open its breakdown in a modal.
// period: "YYYY-MM" or "all" (Top shopper); person: whose orders are open ("" = nobody, null = the #1). One open at a time.
const statUI = { open: null, period: null, person: null };
const sumAmt = arr => arr.reduce((t, o) => t + o.amount, 0);
const nOrders = n => `${n} order${n === 1 ? "" : "s"}`;
const monthName = (k, long) => parse(k + "-01").toLocaleDateString("en-US", long ? { month: "long", year: "numeric" } : { month: "short" });
const CHEV_DOWN = `<svg class="xchev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`;
const arrow = d => `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d < 0 ? "m15 6-6 6 6 6" : "m9 6 6 6-6 6"}"/></svg>`;
const bar = (v, max) => `<span class="xbar" aria-hidden="true"><i style="width:${max > 0 ? Math.max(2, v / max * 100) : 0}%"></i></span>`;

// One order inside a breakdown: tap to open it (the order sheet opens on top of the modal)
const xrow = (o, extra = "") => `
  <button type="button" class="xrow" data-id="${o.id}">
    ${tile(o.store)}
    <div class="info"><div class="xname">${esc(o.store)}</div><div class="meta num">${dateLine(o)}${xmark(o)}${extra}</div></div>
    <div class="amount num">${money.format(o.amount)}</div>
    <span class="pill" data-s="${o.status}">${LABEL[o.status]}</span>
  </button>`;

// The numbers behind the cards (and their modals)
function statData() {
  const monthKey = TODAY.slice(0, 7);
  const thisMonth = orders.filter(o => o.date.startsWith(monthKey));
  const open = orders.filter(o => OPEN.includes(o.status));
  // Kept orders with a date (stored status: "credited"), for the average days from ordered to Kept
  const fulfilled = orders.filter(o => o.status === "credited" && o.resolved);
  // Top shopper: this month, or all time until someone orders this month
  const topPeriod = thisMonth.length ? monthKey : "all";
  return { monthKey, thisMonth, open, fulfilled, topPeriod };
}

function renderStats() {
  const { monthKey, thisMonth, open, fulfilled, topPeriod } = statData();
  const avgFulfill = fulfilled.length ? Math.round(fulfilled.reduce((t, o) => t + days(o.date, o.resolved), 0) / fulfilled.length) : null;
  const top = shopperRanks(thisMonth.length ? thisMonth : orders)[0];
  const topValue = top ? `<span class="top-shopper">${avatar(top.name)}<span class="top-name">${esc(top.name)}</span></span>` : "—";
  const topSub = top ? `${money.format(top.amount)} · ${nOrders(top.list.length)}` : "No orders yet";

  $("#stats").innerHTML = [
    ["total", "Total value", moneyShort(sumAmt(orders)), `${money.format(sumAmt(thisMonth))} this month`, true],
    ["open", "On the way", open.length, `${money.format(sumAmt(open))} pending`],
    ["top", `Top shopper<span class="stat-tag">${topPeriod === "all" ? "All time" : monthName(monthKey)}</span>`, topValue, topSub],
    ["fulfill", "Avg time to keep", avgFulfill === null ? "—" : `${avgFulfill} day${avgFulfill === 1 ? "" : "s"}`,
      fulfilled.length ? `${fulfilled.length} kept order${fulfilled.length === 1 ? "" : "s"}` : "No kept orders yet"],
  ].map(([k, l, v, s, g]) => `
    <button type="button" class="stat" data-k="${k}" aria-haspopup="dialog">
      <div class="stat-label">${l}</div>
      <div class="stat-value num${g ? " grad" : ""}">${v}</div>
      <div class="stat-sub">${s}</div>
    </button>`).join("");
}

// Everyone's spend in a set of orders, biggest first; equal totals share a rank (1, 1, 3)
function shopperRanks(list) {
  const by = new Map();
  list.forEach(o => { if (!by.has(o.by)) by.set(o.by, []); by.get(o.by).push(o); });
  const ranks = [...by].map(([name, l]) => ({ name, amount: sumAmt(l), list: l.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id) }))
    .sort((a, b) => b.amount - a.amount || b.list.length - a.list.length || a.name.localeCompare(b.name));
  ranks.forEach((r, i) => r.rank = i && ranks[i - 1].amount === r.amount ? ranks[i - 1].rank : i + 1);
  return ranks;
}

function openStat(k) {
  statUI.open = k; statUI.period = null; statUI.person = null;
  renderStatModal();
  $("#statBackdrop").classList.add("open");
  $("#statBody").scrollTop = 0;
  setTimeout(() => $("#statClose").focus(), 50);
}
function closeStat() { statUI.open = null; $("#statBackdrop").classList.remove("open"); }

function renderStatModal() {
  if (!statUI.open) return;
  const d = statData();
  const [title, sub, html] = { total: statTotal, open: () => statOpen(d.open), top: () => statTop(d.topPeriod), fulfill: () => statFulfill(d.fulfilled) }[statUI.open]();
  $("#statTitle").textContent = title;
  $("#statSub").textContent = sub;
  $("#statBody").innerHTML = html;
  const who = statUI.open === "top" && statUI.person;
  $("#statFoot").hidden = !who;
  $("#statFoot").innerHTML = who ? `<button type="button" class="pf-link" data-person="${esc(who)}">${avatar(who)}<span>View ${esc(who)}'s profile<small>Every month, speeds, exchanges</small></span>${CHEV}</button>` : "";
}

function statTop(fallback) {
  const months = [...new Set(orders.map(o => o.date.slice(0, 7)))].sort().reverse();
  let p = statUI.period;
  if (p !== "all" && !months.includes(p)) p = statUI.period = fallback;
  const pool = p === "all" ? orders : orders.filter(o => o.date.startsWith(p));
  const ranks = shopperRanks(pool);
  if (statUI.person === null || (statUI.person && !ranks.some(r => r.name === statUI.person))) statUI.person = ranks[0]?.name || "";
  const i = months.indexOf(p), earlier = p === "all" ? months[0] : months[i + 1], later = p === "all" ? null : months[i - 1];
  const nav = `
    <div class="xnav">
      <button type="button" class="xnav-btn" data-period="${earlier || ""}" ${earlier ? "" : "disabled"} aria-label="Earlier month">${arrow(-1)}</button>
      <span class="xnav-label">${p === "all" ? "All time" : monthName(p, true)}</span>
      <button type="button" class="xnav-btn" data-period="${later || ""}" ${later ? "" : "disabled"} aria-label="Later month">${arrow(1)}</button>
      <button type="button" class="xnav-all${p === "all" ? " on" : ""}" data-period="${p === "all" ? (fallback === "all" ? months[0] || "all" : fallback) : "all"}" aria-pressed="${p === "all"}">All time</button>
    </div>`;
  const total = sumAmt(pool);
  const body = ranks.length ? ranks.map(r => {
    const on = statUI.person === r.name;
    return `
      <div class="rk-wrap${on ? " on" : ""}${r.rank === 1 ? " first" : ""}">
        <button type="button" class="rk" data-person="${esc(r.name)}" aria-expanded="${on}">
          <span class="rk-n num">#${r.rank}</span>
          ${avatar(r.name)}
          <span class="rk-who"><span class="rk-name">${esc(r.name)}</span><span class="rk-sub num">${nOrders(r.list.length)}${total ? ` · ${Math.round(r.amount / total * 100)}%` : ""}</span></span>
          <span class="amount num">${money.format(r.amount)}</span>
          ${CHEV_DOWN}
        </button>
        ${on ? `<div class="rk-orders">${r.list.map(o => xrow(o)).join("")}</div>` : ""}
      </div>`;
  }).join("") : `<div class="d-empty">No orders ${p === "all" ? "yet" : "this month"}.</div>`;
  const quiet = Object.keys(PEOPLE).filter(n => !ranks.some(r => r.name === n));
  const rest = quiet.length && ranks.length ? `<p class="xnote">No orders ${p === "all" ? "yet" : `in ${monthName(p)}`}: ${quiet.map(n => `<span class="xq">${avatar(n)}${esc(n)}</span>`).join("")}</p>` : "";
  return ["Top shopper", `${money.format(total)} · ${nOrders(pool.length)}`, nav + `<div class="xlist">${body}</div>` + rest];
}

function statTotal() {
  const byMonth = new Map();
  orders.forEach(o => { const k = o.date.slice(0, 7); if (!byMonth.has(k)) byMonth.set(k, []); byMonth.get(k).push(o); });
  const rows = [...byMonth].sort((a, b) => b[0].localeCompare(a[0])).map(([k, l]) => ({ k, l, amount: sumAmt(l) }));
  const max = Math.max(0, ...rows.map(r => r.amount));
  const body = rows.length ? rows.map(r => `
    <button type="button" class="xm" data-month="${r.k}" aria-label="${monthName(r.k, true)}: ${money.format(r.amount)}, ${nOrders(r.l.length)}. See who ordered what">
      <span class="xm-label"><span>${monthName(r.k, true)}</span><span class="rk-sub num">${nOrders(r.l.length)}</span></span>
      ${bar(r.amount, max)}
      <span class="amount num">${money.format(r.amount)}</span>
    </button>`).join("") : `<div class="d-empty">No orders yet.</div>`;
  return ["Total value", `${money.format(sumAmt(orders))} · tap a month for its ranking`, `<div class="xlist">${body}</div>`];
}

function statOpen(open) {
  const list = [...open].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id); // waiting longest first
  const body = list.length ? list.map(o => { const d = days(o.date, TODAY); return xrow(o, `<span class="xwait">${d === 0 ? "today" : `${d}d`}</span><span class="who-x">${avatar(o.by)}</span>`); }).join("")
    : `<div class="d-empty">Nothing on the way.</div>`;
  return ["On the way", list.length ? `${money.format(sumAmt(list))} · ${nOrders(list.length)} · waiting longest first` : "", `<div class="xlist">${body}</div>`];
}

function statFulfill(fulfilled) {
  const by = new Map();
  fulfilled.forEach(o => { const k = o.store.toLowerCase(); if (!by.has(k)) by.set(k, { store: o.store, d: [] }); by.get(k).d.push(days(o.date, o.resolved)); });
  const rows = [...by.values()].map(s => ({ ...s, avg: s.d.reduce((a, b) => a + b, 0) / s.d.length })).sort((a, b) => b.avg - a.avg || a.store.localeCompare(b.store));
  const max = Math.max(0, ...rows.map(r => r.avg));
  const body = rows.length ? rows.map(r => `
    <button type="button" class="xs" data-store="${esc(r.store)}">
      ${tile(r.store)}
      <span class="rk-who"><span class="rk-name">${esc(r.store)}</span><span class="rk-sub num">${r.d.length} kept</span></span>
      ${bar(r.avg, max)}
      <span class="amount num">${Math.round(r.avg)}d</span>
    </button>`).join("") : `<div class="d-empty">No kept orders yet.</div>`;
  return ["Avg time to keep", rows.length ? "Average days from ordered to Kept, by store · slowest first" : "", `<div class="xlist">${body}</div>`];
}

$("#stats").addEventListener("click", e => { const c = e.target.closest(".stat[data-k]"); if (c) openStat(c.dataset.k); });
$("#statClose").addEventListener("click", closeStat);
$("#statBackdrop").addEventListener("mousedown", e => { if (e.target.id === "statBackdrop") closeStat(); });
$("#statBody").addEventListener("click", e => {
  const t = e.target;
  const per = t.closest("[data-period]");
  if (per && !per.disabled) { statUI.period = per.dataset.period; statUI.person = null; renderStatModal(); return; }
  const m = t.closest(".xm");
  if (m) { statUI.open = "top"; statUI.period = m.dataset.month; statUI.person = null; renderStatModal(); $("#statBody").scrollTop = 0; return; }
  const rk = t.closest(".rk");
  if (rk) {
    statUI.person = statUI.person === rk.dataset.person ? "" : rk.dataset.person; renderStatModal();
    // Closing a long list above can move the row you tapped off screen: keep it in view
    [...document.querySelectorAll("#statBody .rk")].find(b => b.dataset.person === rk.dataset.person)?.scrollIntoView({ block: "nearest" });
    return;
  }
  const who = t.closest(".who-x"); if (who) { const o = orderById(+who.closest(".xrow").dataset.id); closeStat(); return openPerson(o?.by); }
  const r = t.closest(".xrow"); if (r) return openSheet(+r.dataset.id);
  const s = t.closest(".xs"); if (s) { closeStat(); openStore(s.dataset.store); }
});
// Top shopper: the open person's profile, at the bottom of the modal
$("#statFoot").addEventListener("click", e => { const b = e.target.closest("[data-person]"); if (b) { closeStat(); openPerson(b.dataset.person); } });

/* Orders filters: Status, Person, Category (the store's category on The List) and Date, each a small menu. */
const OTHER_CAT = "Other";
const EVER_X = "ever-exchange"; // Status filter: exchanged at some point, whatever it says now
const DATES = [["any", "Any time"], ["month", "This month"], ["30", "Last 30 days"], ["90", "Last 3 months"], ["year", "This year"]];
// Single-choice filters ("any" means off); the rest pick any number of values
const RADIO = { date: DATES };
const FILTER_KEYS = ["status", "person", "cat", "date"];
const FILTER_NAME = { status: "Status", person: "Person", cat: "Category", date: "Date", sort: "Sort by" };
const SORTS = [["new", "Newest first", "Newest"], ["old", "Oldest first", "Oldest"], ["high", "Highest amount", "Highest $"], ["low", "Lowest amount", "Lowest $"]];
const SORT_ICON = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4v16M3.5 16.5 7 20l3.5-3.5M17 20V4M13.5 7.5 17 4l3.5 3.5"/></svg>`;
const FCHEV = `<svg class="fchev" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`;
const FCHECK = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5 10 17 19 7"/></svg>`;

// A store can sit in more than one category; stores not on The List count as "Other".
const catsOf = store => {
  const k = store.toLowerCase();
  const found = CATEGORIES.filter(([, st]) => st.some(x => x.toLowerCase() === k)).map(([c]) => c);
  return found.length ? found : [OTHER_CAT];
};
const peopleInOrders = () => [...Object.keys(PEOPLE), ...new Set(orders.map(o => o.by).filter(p => !PEOPLE[p]))];
const catNames = () => [...CATEGORIES.map(([c]) => c), OTHER_CAT];

function inDate(o, d) {
  if (d === "any") return true;
  if (d === "month") return o.date.startsWith(TODAY.slice(0, 7));
  if (d === "year") return o.date.startsWith(TODAY.slice(0, 4));
  const from = new Date(today); from.setDate(from.getDate() - Number(d));
  return parse(o.date) >= from;
}
const inRadio = (k, v, o) => inDate(o, v);
// Does an order pass every filter (and the search), skipping one filter so its own menu can count what each choice would give?
function passes(o, skip) {
  const f = state.f, q = state.q.trim().toLowerCase();
  if (skip !== "status" && f.status.size && !f.status.has(o.status) && !(f.status.has(EVER_X) && exchanges(o)) && !window.Extras?.matches(o, f.status)) return false;
  if (skip !== "person" && f.person.size && !f.person.has(o.by)) return false;
  if (skip !== "cat" && f.cat.size && !catsOf(o.store).some(c => f.cat.has(c))) return false;
  for (const k in RADIO) if (skip !== k && !inRadio(k, f[k], o)) return false;
  if (q && !o.store.toLowerCase().includes(q) && !o.by.toLowerCase().includes(q)) return false;
  return true;
}
// Picked values that no longer exist (a person or category removed meanwhile) would hide everything, so drop them.
function pruneFilters() {
  const keep = (k, ok) => state.f[k].forEach(v => { if (!ok.includes(v)) state.f[k].delete(v); });
  keep("status", [...STATUSES, EVER_X, ...(window.Extras?.filterKeys() || [])]); keep("person", peopleInOrders()); keep("cat", catNames());
  for (const k in RADIO) if (!RADIO[k].some(([v]) => v === state.f[k])) state.f[k] = "any";
  if (!SORTS.some(([v]) => v === state.sort)) state.sort = "new";
}
const isOn = k => k in RADIO ? state.f[k] !== "any" : state.f[k].size > 0;
const filtersOn = () => FILTER_KEYS.some(isOn);

function filterLabel(k) {
  const f = state.f;
  if (k in RADIO) return f[k] === "any" ? FILTER_NAME[k] : RADIO[k].find(([v]) => v === f[k])[1];
  const set = f[k];
  if (set.size === 1) {
    const v = [...set][0];
    if (k === "status") return v === EVER_X ? `<span class="xmark solo">${SWAP(13)}</span>Ever exchanged` : LABEL[v] ? `<i class="fdot" data-s="${v}"></i>${LABEL[v]}` : window.Extras?.tagLabel(v) || "";
    if (k === "person") return `${avatar(v)}${esc(v)}`;
    return esc(v);
  }
  return FILTER_NAME[k] + (set.size > 1 ? `<span class="fcount num">${set.size}</span>` : "");
}

function renderFilters() {
  $("#filters").innerHTML = FILTER_KEYS.map(k => {
    const on = isOn(k);
    return `<button type="button" class="fbtn${on ? " on" : ""}" data-k="${k}" aria-haspopup="menu" aria-expanded="${openMenuKey === k}">${filterLabel(k)}${FCHEV}</button>`;
  }).join("");
  const sortName = SORTS.find(([v]) => v === state.sort)[2];
  $("#sortWrap").innerHTML = `<button type="button" class="fbtn sortbtn" data-k="sort" aria-haspopup="menu" aria-expanded="${openMenuKey === "sort"}" aria-label="Sort by: ${sortName}">${SORT_ICON}${sortName}${FCHEV}</button>`;
}

// "12 of 65 orders · $1,234.56" with a way out, while anything narrows the list.
function renderFilterSummary(rows) {
  const box = $("#fsum");
  const narrowed = filtersOn() || state.q.trim();
  box.hidden = !narrowed;
  if (!narrowed) return;
  const total = rows.reduce((t, o) => t + o.amount, 0);
  box.innerHTML = `<span><strong class="num">${rows.length}</strong> of <span class="num">${orders.length}</span> orders<span class="dotsep">·</span><span class="num">${money.format(total)}</span></span>`
    + (filtersOn() ? `<button type="button" class="linkbtn" id="fClear">Clear filters</button>` : "");
}

let openMenuKey = null, menuReturn = null;
const mobileMenu = () => matchMedia("(max-width: 640px)").matches;

function menuItems(k) {
  const f = state.f;
  const count = test => orders.filter(o => passes(o, k) && test(o)).length;
  if (k === "sort") return SORTS.map(([v, l]) => ({ v, label: l, n: null, on: state.sort === v, radio: true }));
  if (k in RADIO) return RADIO[k].map(([v, l]) => ({ v, label: l, n: count(o => inRadio(k, v, o)), on: f[k] === v, radio: true }));
  if (k === "status") return [...STATUSES.map(v => ({ v, label: `<i class="fdot" data-s="${v}"></i>${LABEL[v]}`, n: count(o => o.status === v), on: f.status.has(v) })),
    ...(window.Extras?.filterItems(count, f.status) || []),
    { sep: "History" },
    { v: EVER_X, label: `<span class="xmark solo">${SWAP(13)}</span>Ever exchanged`, n: count(o => exchanges(o) > 0), on: f.status.has(EVER_X),
      note: "Orders that were exchanged at some point, whatever they say now." }];
  if (k === "person") return peopleInOrders().map(v => ({ v, label: `${avatar(v)}${esc(v)}`, n: count(o => o.by === v), on: f.person.has(v) }));
  // Categories nobody has ordered from stay out of the way (unless picked)
  return catNames()
    .map(v => ({ v, label: esc(v), n: count(o => catsOf(o.store).includes(v)), on: f.cat.has(v), any: orders.some(o => catsOf(o.store).includes(v)) }))
    .filter(x => x.any || x.on);
}

function renderMenu() {
  const k = openMenuKey, m = $("#fmenu");
  const items = menuItems(k), multi = !(k in RADIO) && k !== "sort";
  const picked = multi && state.f[k].size;
  m.setAttribute("aria-label", FILTER_NAME[k]);
  m.innerHTML = `
    <div class="fmenu-head"><span>${FILTER_NAME[k]}</span>
      ${picked ? `<button type="button" class="linkbtn" data-clear="${k}">Clear</button>` : ""}
      <button type="button" class="linkbtn fmenu-done" data-done>Done</button></div>
    <div class="fmenu-list">${items.map(x => x.sep ? `<div class="fsep" role="presentation">${x.sep}</div>` : `
      <button type="button" class="fitem${x.on ? " on" : ""}${x.n === 0 ? " zero" : ""}" role="${x.radio ? "menuitemradio" : "menuitemcheckbox"}" aria-checked="${x.on}" data-v="${esc(x.v)}">
        <span class="fcheck">${x.on ? FCHECK : ""}</span><span class="fi-label">${x.label}</span><span class="fn num">${x.n ?? ""}</span>
      </button>${x.note ? `<p class="fnote">${x.note}</p>` : ""}`).join("")}</div>`;
}

function placeMenu() {
  const m = $("#fmenu"), b = document.querySelector(`.fbtn[data-k="${openMenuKey}"]`);
  if (!b || mobileMenu()) { m.style.top = m.style.left = ""; return; }
  const r = b.getBoundingClientRect(), w = m.offsetWidth;
  m.style.top = `${r.bottom + 6}px`;
  m.style.left = `${Math.max(8, Math.min(r.left, innerWidth - w - 8))}px`;
}

function openMenu(k) {
  if (openMenuKey === k) return closeMenu();
  openMenuKey = k;
  menuReturn = document.querySelector(`.fbtn[data-k="${k}"]`);
  renderMenu(); renderFilters();
  $("#fmenu").hidden = false; $("#fmenuBg").classList.add("open");
  placeMenu();
  (document.querySelector("#fmenu .fitem.on") || document.querySelector("#fmenu .fitem"))?.focus({ preventScroll: true });
}
function closeMenu(focusBack = true) {
  if (!openMenuKey) return;
  openMenuKey = null;
  $("#fmenu").hidden = true; $("#fmenuBg").classList.remove("open");
  renderFilters();
  if (focusBack && menuReturn) document.querySelector(`.fbtn[data-k="${menuReturn.dataset.k}"]`)?.focus({ preventScroll: true });
}

// Every pick closes the menu; reopen it to pick another value of the same filter.
function pickFilter(k, v) {
  if (k === "sort") state.sort = v;
  else if (k in RADIO) state.f[k] = v;
  else { const set = state.f[k]; set.has(v) ? set.delete(v) : set.add(v); }
  closeMenu();
  applyFilters();
}
function applyFilters() { renderFilters(); renderList(); }
function clearFilters(k) {
  (k ? [k] : FILTER_KEYS).forEach(x => x in RADIO ? state.f[x] = "any" : state.f[x].clear());
  closeMenu(!!k);
  applyFilters();
}

function renderList() {
  const byDate = (a, b) => b.date.localeCompare(a.date) || b.id - a.id;
  const order = {
    new: byDate,
    old: (a, b) => -byDate(a, b),
    high: (a, b) => b.amount - a.amount || byDate(a, b),
    low: (a, b) => a.amount - b.amount || byDate(a, b),
  }[state.sort];
  const rows = orders.filter(o => passes(o)).sort(order);
  renderFilterSummary(rows);

  if (!rows.length) {
    $("#list").innerHTML = `<div class="empty"><strong>No orders found</strong>Try a different search or filter.</div>`;
    return;
  }

  // By date: a section per month. By amount: one list, biggest (or smallest) first.
  if (state.sort === "high" || state.sort === "low") {
    const total = rows.reduce((t, o) => t + o.amount, 0);
    $("#list").innerHTML = `
      <div class="group-head"><h2>${state.sort === "high" ? "Highest amount first" : "Lowest amount first"}</h2><span class="num">${money.format(total)}</span></div>
      <div class="group">${rows.map(row).join("")}</div>`;
    return;
  }

  const groups = new Map();
  rows.forEach(o => {
    const k = o.date.slice(0, 7);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(o);
  });

  $("#list").innerHTML = [...groups].map(([k, list]) => {
    const label = parse(k + "-01").toLocaleDateString("en-US", { month: "long", year: "numeric" });
    const total = list.reduce((t, o) => t + o.amount, 0);
    return `
      <div class="group-head"><h2>${label}</h2><span class="num">${money.format(total)}</span></div>
      <div class="group">${list.map(row).join("")}</div>`;
  }).join("");
}

// The tracker: "12/3 → 12/9" then one bubble per status change, the days since the step before, coloured by the
// status it reached (2d to Shipped, then 4d to Delivered). An order that's only been ordered shows just its date.
const dlabel = n => `${n} day${n === 1 ? "" : "s"}`;
const stepsOf = o => o.steps?.length ? o.steps : [{ s: "ordered", on: o.date }];
function trackGaps(o) {
  const out = []; let prev = null;
  stepsOf(o).forEach((x, i) => { if (i && x.on && prev) out.push({ s: x.s, d: days(prev.on, x.on) }); if (x.on) prev = x; });
  return out;
}
function dateLine(o) {
  const gaps = trackGaps(o);
  if (!gaps.length) return md(o.date);
  const end = stepsOf(o).filter(x => x.on).at(-1).on;
  const words = gaps.map(g => `${dlabel(g.d)} to ${LABEL[g.s]}`).join(", then ");
  return `${md(o.date)}<span class="arrow" aria-label="to">→</span>${md(end)}<span class="segs" role="img" aria-label="${words}">${gaps.map(g =>
    `<span class="dur" data-s="${g.s}" title="${dlabel(g.d)} to ${LABEL[g.s]}">${g.d}d</span>`).join("")}</span>`;
}
// Exchanged at some point. While the pill says something else, a small swap mark keeps that visible.
const exchanges = o => stepsOf(o).filter(x => x.s === "exchange").length;
const SWAP = (sz = 12) => `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h14l-4-4M20 16H6l4 4"/></svg>`;
const xmark = o => { const n = exchanges(o); return n && o.status !== "exchange" ? `<span class="xmark" title="Exchanged before" aria-label="Exchanged before${n > 1 ? `, ${n} times` : ""}">${SWAP(12)}${n > 1 ? `<b>${n}</b>` : ""}</span>` : ""; };

// A small page after the dates: this order has a note
const NOTE_IC = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h14v10l-6 6H5zM19 14h-6v6M9 9h6"/></svg>`;

function row(o) {
  const dates = dateLine(o), extra = window.Extras?.row(o) || "";
  // after the dates; on phones beside the name instead, where there is always room (styles.css shows one of the two)
  const note = o.note ? `<span class="nt-mark" title="${esc(o.note)}" role="img" aria-label="Has a note">${NOTE_IC}</span>` : "";
  return `
    <button class="row${extra ? " has-pw" : ""}" data-id="${o.id}">
      ${tile(o.store)}
      <div class="info">
        <div class="name${note && " noted"}">${note ? `<span>${esc(o.store)}</span>${note}` : esc(o.store)}</div>
        <div class="meta num">${dates}${o.rating && stepsOf(o).length <= 2 ? `<span class="rate-inline">${stars(o.rating, 11)}</span>` : ""}${xmark(o)}${fuFor(o.id) ? `<span class="fu-mark" title="Follow-up set" aria-label="Follow-up set">${CLOCK(12)}</span>` : ""}${note}</div>
      </div>
      <span class="row-by" role="img" aria-label="Ordered by ${esc(o.by)}" title="${esc(o.by)}">${avatar(o.by)}</span>
      <div class="rcol">${o.rating ? stars(o.rating, 14) : ""}</div>
      <span class="pill" data-s="${o.status}">${LABEL[o.status]}</span>
      <div class="amount num">${money.format(o.amount)}</div>${extra}
    </button>`;
}

const STAR = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.8l2.8 5.7 6.3.9-4.55 4.43 1.07 6.27L12 17.15 6.38 20.1l1.07-6.27L2.9 9.4l6.3-.9L12 2.8Z"/></svg>`;
// Show only the earned stars (3 stars = three icons, no greyed-out ones)
const stars = (n, sz = 14) => {
  const k = Math.round(n);
  return `<span class="stars" style="--sz:${sz}px" aria-label="${k} star${k === 1 ? "" : "s"}">${STAR.repeat(k)}</span>`;
};

/* ---------------- Store drawer ---------------- */
let drawerStore = null;
const sameStore = (a, b) => a.toLowerCase() === b.toLowerCase();

function openStore(name) {
  drawerStore = name;
  if (snDraft && !$("#snText").value.trim()) snDraft = null; // one half typed for a store is still there on coming back to it
  renderDrawer();
  $("#drawer").classList.add("open"); $("#drawerBg").classList.add("open");
  $("#drawer").scrollTop = 0;
  setTimeout(() => $("#dClose").focus(), 50);
}
function closeStore() { drawerStore = null; $("#drawer").classList.remove("open"); $("#drawerBg").classList.remove("open"); }

// The open store on my own Up Next list (mine: whoever is signed in, or picked on this device)
const myPlan = store => { const me = remember("me"); return me && plans.find(p => p.person === me && sameStore(p.store, store)); };
let nextBusy = false;
async function drawerNext() {
  const store = drawerStore;
  if (!store || nextBusy) return;
  if (myPlan(store)) {
    closeStore(); Squad.go("next");
    [...document.querySelectorAll(".pl")].find(c => c.dataset.person === remember("me"))?.scrollIntoView({ block: "center" });
    return;
  }
  nextBusy = true;
  try {
    let me = remember("me");
    if (!(me && PEOPLE[me])) { await askWho(); me = remember("me"); }
    if (!(me && PEOPLE[me])) return;
    const r = await api("POST", "/api/plans", { person: me, stores: [store] });
    r.added.forEach(p => planJustAdded.add(p.id));
    await refresh();
    if (r.added.length) toast(`${store} added to your Up Next`, "", { label: "Undo", fn: async () => {
      try { await api("DELETE", `/api/plans/${r.added[0].id}`); await refresh(); } catch (err) { toast(err.message, "error"); }
    } });
  } catch (err) { toast(err.message, "error"); } finally { nextBusy = false; }
}

function renderDrawer() {
  if (!drawerStore) return;
  const name = drawerStore;
  const list = orders.filter(o => sameStore(o.store, name)).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  const cat = (CATEGORIES.find(([, st]) => st.some(x => sameStore(x, name))) || ["Store"])[0];
  const total = list.reduce((t, o) => t + o.amount, 0);
  const resolved = list.filter(o => o.resolved);
  const avgDays = resolved.length ? resolved.reduce((t, o) => t + days(o.date, o.resolved), 0) / resolved.length : null;
  const rated = list.filter(o => o.rating);
  const avgRating = rated.length ? rated.reduce((t, o) => t + o.rating, 0) / rated.length : null;
  const people = [...new Set(list.map(o => o.by))];

  $("#dTile").innerHTML = tile(name);
  $("#dTitle").textContent = name;
  $("#dSub").textContent = `${cat} · ${list.length} order${list.length === 1 ? "" : "s"}`;
  $("#dNew").setAttribute("aria-label", `New order from ${name}`);
  // Store website (the same one used for the logo); offer to add one when it's missing
  const domain = STORE_DOMAINS[name.toLowerCase()] || "";
  $("#dSite").hidden = !domain;
  $("#dAddSite").hidden = !!domain || !STORE_IDS[name.toLowerCase()];
  const mine = myPlan(name); // on my Up Next already? then the button goes to the list
  $("#dNext").classList.toggle("on", !!mine);
  $("#dNext").innerHTML = mine ? `${CHECK}On your Up Next` : `${PLUS}Add to Up Next`;
  $("#dNext").setAttribute("aria-label", mine ? `${name} is on your Up Next. See your list` : `Add ${name} to your Up Next`);
  if (domain) {
    $("#dSite").href = "https://" + domain; $("#dSite").innerHTML = `<span>${esc(domain)}</span>${EXT}`;
    $("#dSite").setAttribute("aria-label", `Go to ${domain}`); $("#dSite").title = `Go to ${domain}`;
  }

  $("#dStats").innerHTML = `
    <div class="stat"><div class="stat-label">Total value</div><div class="stat-value num">${money.format(total)}</div>
      <div class="stat-sub">${people.length ? `${people.length} ${people.length === 1 ? "person" : "people"}` : "No orders yet"}</div></div>
    <div class="stat"><div class="stat-label">Avg. resolution</div><div class="stat-value num">${avgDays === null ? "—" : avgDays.toFixed(1) + "d"}</div>
      <div class="stat-sub">${resolved.length ? `from ${resolved.length} order${resolved.length === 1 ? "" : "s"}` : "Nothing resolved yet"}</div></div>
    <div class="stat rating">
      <div><div class="stat-label">Avg. rating</div>
        <div class="stat-sub">${rated.length ? `${rated.length} rating${rated.length === 1 ? "" : "s"}` : "No ratings yet"}</div></div>
      <div class="stat-value num">${avgRating === null ? "—" : stars(avgRating, 20) + avgRating.toFixed(1)}</div>
    </div>`;

  $("#dList").innerHTML = list.length ? list.map(o => {
    const dates = dateLine(o);
    return `
      <button class="drow" data-id="${o.id}">
        ${avatar(o.by)}
        <div class="info"><div class="amt num">${money.format(o.amount)}</div><div class="meta num">${dates}${xmark(o)}</div></div>
        <div class="end"><span class="pill" data-s="${o.status}">${LABEL[o.status]}</span>${o.rating ? stars(o.rating, 12) : ""}</div>
      </button>`;
  }).join("") : `<div class="d-empty">No orders from ${esc(name)} yet.</div>`;

  // Notes: the store's own, newest first, then the ones from its orders, newest order first
  const own = notesFor(name), noted = list.filter(o => o.note), writing = !!snDraft && sameStore(snDraft.store, name);
  if (writing && snDraft.id && !own.some(n => n.id === snDraft.id)) snDraft.id = null; // deleted meanwhile (on another device): saving adds it again
  const shown = own.filter(n => !(writing && n.id === snDraft.id));
  $("#dNotesHead").hidden = !own.length && !noted.length && !writing;
  $("#snAdd").hidden = writing; $("#snForm").hidden = !writing;
  $("#snDelete").hidden = !(writing && snDraft.id); $("#snHint").hidden = !$("#snDelete").hidden;
  $("#dNotes").hidden = writing && !shown.length && !noted.length;
  $("#dNotes").innerHTML = !own.length && !noted.length ? `<button type="button" class="sn-empty">${NOTE_IC}Add a store note</button>`
    : shown.map(n => {
      const inner = `${avatar(n.by)}<span class="info"><span class="dn-text">${esc(n.note)}</span><span class="dn-by num">${esc(n.by)} · ${noteDay(n.at)}</span></span>`;
      return n.mine ? `<button type="button" class="drow dnote" data-note="${n.id}" title="Edit your note">${inner}</button>` : `<div class="drow dnote fixed" data-by="${esc(n.by)}">${inner}</div>`;
    }).join("") + noted.map(o => `
      <button type="button" class="drow dnote" data-id="${o.id}">
        ${avatar(o.by)}
        <span class="info"><span class="dn-text">${esc(o.note)}</span><span class="dn-by num">${esc(o.by)} · ${md(o.date)} order</span></span>
      </button>`).join("");
}

/* ---------------- Store notes ---------------- */
// Written in the store's drawer; also shown on a new order for the store, and marked in Stores (server/store-notes.js).
let snDraft = null; // the note being written: { store, id (null: a new one) }. Its text stays in the box, so a refresh never loses it.
const notesFor = store => { const k = store.trim().replace(/\s+/g, " ").toLowerCase(); return storeNotes.filter(n => n.store === k); };
const noteDay = at => { const d = new Date(at); return d.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(d.getFullYear() !== today.getFullYear() ? { year: "numeric" } : {}) }); };
function sizeStoreNote() { const t = $("#snText"); t.style.height = ""; if (t.scrollHeight > t.clientHeight) t.style.height = t.scrollHeight + "px"; }
function writeStoreNote(n) {
  snDraft = { store: drawerStore, id: n?.id || null };
  $("#snText").value = n?.note || "";
  renderDrawer(); sizeStoreNote();
  $("#snText").focus({ preventScroll: true }); $("#snForm").scrollIntoView({ block: "nearest" });
}
function endStoreNote() { snDraft = null; $("#snText").value = ""; renderDrawer(); }
async function saveStoreNote(e) {
  e.preventDefault();
  const d = snDraft, note = $("#snText").value.trim(), btn = $("#snSave");
  if (!d || btn.disabled) return;
  if (!note) return $("#snText").focus();
  btn.disabled = true;
  try {
    await run(() => d.id ? api("PATCH", `/api/store-notes/${d.id}`, { note }) : api("POST", "/api/store-notes", { store: d.store, note }));
    if (snDraft === d) endStoreNote();
    await refresh(); toast("Note saved");
  } catch (err) { /* reason already shown */ }
  finally { btn.disabled = false; }
}
function deleteStoreNote() {
  const d = snDraft; if (!d?.id) return;
  askConfirm({ store: d.store, title: "Delete this note?", html: "It goes away for everyone.", ok: "Delete",
    onOk: () => run(async () => {
      await api("DELETE", `/api/store-notes/${d.id}`);
      if (snDraft === d) endStoreNote();
      await refresh(); toast("Note deleted");
    }).catch(() => {}) });
}
// On a new order: the picked store's newest notes, under its name
const TIP_MAX = 3;
function renderStoreTip() {
  const list = editing ? [] : notesFor($("#fStore").value), more = list.length - TIP_MAX;
  $("#snTip").hidden = !list.length;
  $("#snTip").innerHTML = list.length ? `${NOTE_IC}<div>${list.slice(0, TIP_MAX).map(n => `<p>${esc(n.note)} <b>${esc(n.by)}</b></p>`).join("")}${more > 0 ? `<p><b>${more} more on the store's page</b></p>` : ""}</div>` : "";
}

/* ---------------- A person's numbers ---------------- */
// How fast orders get delivered and kept, and exchanges: for the stats and for each person's profile (squad.js).
const firstOn = (o, st) => stepsOf(o).find(x => x.s === st && x.on)?.on;
const toDeliver = o => { const d = firstOn(o, "delivered"); return d ? days(o.date, d) : null; };
const toFulfill = o => { const d = firstOn(o, "credited"); return d ? days(o.date, d) : null; };
// From each Exchange to whatever came next
const settleTimes = o => stepsOf(o).flatMap((x, i, all) => x.s === "exchange" && x.on && all[i + 1]?.on ? [days(x.on, all[i + 1].on)] : []);
const avgOf = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : null;
const avgDays = (list, fn) => avgOf(list.map(fn).filter(v => v !== null));
const fmtD = v => v === null ? "—" : `${Math.round(v * 10) / 10}d`;
const monthLabel = k => k.startsWith(TODAY.slice(0, 4)) ? parse(k + "-01").toLocaleDateString("en-US", { month: "long" }) : monthName(k, true);

// A person's profile is a page in Squad (squad.js). It opens from an order, the Top Shopper card, Up Next and a store.
function openPerson(name) { if (name && PEOPLE[name]) Squad.openProfile(name); }
function renderPerson() { Squad.render(); }

/* ---------------- Stores ---------------- */
const STORE_LIMIT = 20;
const expanded = new Set();
let justAdded = null;

function renderStores() {
  const cutoff = new Date(today); cutoff.setDate(cutoff.getDate() - 30);
  const hot = new Set(orders.filter(o => parse(o.date) >= cutoff).map(o => o.store.toLowerCase()));
  // added to the list in the last 30 days (the ordered ring wins if a store is both)
  const isNew = s => { const a = STORE_ADDED[s.toLowerCase()]; return !!a && new Date(a) >= cutoff; };
  const withNotes = new Set(storeNotes.map(n => n.store));
  const q = state.sq.trim().toLowerCase();
  const total = CATEGORIES.reduce((t, [, s]) => t + s.length, 0);
  // Most-ordered stores first; stores with the same count (including none) stay alphabetical.
  const orderCount = {};
  orders.forEach(o => { const k = o.store.toLowerCase(); orderCount[k] = (orderCount[k] || 0) + 1; });
  const byOrders = list => list.slice().sort((a, b) =>
    (orderCount[b.toLowerCase()] || 0) - (orderCount[a.toLowerCase()] || 0) || a.localeCompare(b, undefined, { sensitivity: "base" }));

  $("#storeCount").textContent = `${total} stores. ${CATEGORIES.length} categories.`;
  // only explain the gold ring when some store is actually showing it
  $("#legendNew").hidden = !CATEGORIES.some(([, st]) => st.some(s => isNew(s) && !hot.has(s.toLowerCase())));
  const newCount = CATEGORIES.reduce((t, [, st]) => t + st.filter(isNew).length, 0);
  $("#cats").innerHTML = (newCount ? `<button type="button" class="new-chip" id="newChip">New <span class="n">· ${newCount}</span></button>` : "") +
    CATEGORIES.map(([c]) =>
    `<a href="#cat-${hue(c)}" data-cat="${esc(c)}"${c === state.activeCat ? ' class="active" aria-current="true"' : ""}>${esc(c)}</a>`).join("");

  const html = CATEGORIES.map(([c, stores], i) => {
    const matches = byOrders(stores.filter(s => !q || s.toLowerCase().includes(q)));
    if (!matches.length) return "";
    const open = q || expanded.has(c) || matches.length <= STORE_LIMIT;
    // Collapsed shows exactly STORE_LIMIT stores. Newly added stores always make the cut; each one
    // takes the place of the lowest-ranked store (fewest orders, last alphabetically).
    let shown = matches;
    if (!open) {
      const fresh = matches.filter(s => isNew(s) && !hot.has(s.toLowerCase())).slice(0, STORE_LIMIT);
      const keep = new Set([...matches.filter(s => !fresh.includes(s)).slice(0, STORE_LIMIT - fresh.length), ...fresh]);
      shown = matches.filter(s => keep.has(s));
    }
    const more = matches.length > STORE_LIMIT && !q
      ? `<div class="more-wrap"><button type="button" class="more-btn" data-cat="${esc(c)}" aria-expanded="${expanded.has(c)}">${expanded.has(c) ? "Show less" : "Show all"}
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></button></div>`
      : "";
    return `
      <section class="card${i === 0 && !q ? " wide" : ""}${c === state.activeCat ? " selected" : ""}" id="cat-${hue(c)}">
        <h2>${esc(c)}</h2>
        <p class="count">${stores.length} stores</p>
        <div class="chips">${shown.map(s =>
          `<button class="chip${hot.has(s.toLowerCase()) ? " hot" : isNew(s) ? " fresh" : ""}${s === justAdded ? " just-added" : ""}" data-store="${esc(s)}">${chipLogo(s)}${esc(s)}${withNotes.has(s.toLowerCase()) ? `<span class="nt-mark" role="img" aria-label="Has notes">${NOTE_IC}</span>` : ""}</button>`
        ).join("")}</div>${more}
      </section>`;
  }).join("");
  $("#cards").innerHTML = html || `<div class="empty" style="grid-column:1/-1"><strong>No stores match</strong>Try another name.</div>`;
}

let editingStore = null, storeFind = "", lastAdded = null;
const catOf = name => (CATEGORIES.find(([, st]) => st.some(x => sameStore(x, name))) || [null])[0];
const sortStores = list => list.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
const catOptions = sel => CATEGORIES.map(([c]) => `<option${c === sel ? " selected" : ""}>${esc(c)}</option>`).join("");

function openStores() {
  editingStore = null; storeFind = ""; lastAdded = null;
  $("#sName").value = ""; $("#sDomain").value = ""; $("#sError").textContent = ""; $("#sFind").value = "";
  $("#sCat").innerHTML = catOptions(CATEGORIES[0][0]);
  renderStoreManager();
  $("#storeBackdrop").classList.add("open");
  $("#storeList2").scrollTop = 0;
  setTimeout(() => $("#sName").focus(), 60);
}
function closeStores() { $("#storeBackdrop").classList.remove("open"); editingStore = null; }

function renderStoreManager() {
  const all = sortStores(CATEGORIES.flatMap(([, st]) => st.slice()));
  const q = storeFind.trim().toLowerCase();
  const list = all.filter(n => !q || n.toLowerCase().includes(q));
  $("#sListLabel").textContent = `All stores · ${all.length}`;
  if (!list.length) { $("#storeList2").innerHTML = `<div class="s-empty">No stores match “${esc(storeFind)}”.</div>`; return; }
  $("#storeList2").innerHTML = list.map(n => {
    const cat = catOf(n);
    if (n === editingStore) {
      const count = orders.filter(o => sameStore(o.store, n)).length;
      return `
        <div class="srow editing" data-name="${esc(n)}">
          <div class="fgroup">
            <label class="frow"><span>Name</span><input id="eName" value="${esc(n)}" autocomplete="off"></label>
            <label class="frow"><span>Category</span><select id="eCat">${catOptions(cat)}</select></label>
            <label class="frow"><span>Website</span><input id="eDomain" value="${esc(STORE_DOMAINS[n.toLowerCase()] || "")}" placeholder="For the logo, e.g. gap.com" autocomplete="off"></label>
          </div>
          ${count ? `<p class="s-hint">Renaming also updates its ${count} order${count === 1 ? "" : "s"}.</p>` : ""}
          <p class="add-error" id="eError" role="alert"></p>
          <div class="s-actions">
            <button type="button" class="btn btn-danger" data-act="delete">Delete</button>
            <button type="button" class="btn btn-ghost" data-act="cancel">Cancel</button>
            <button type="button" class="btn btn-primary" data-act="save">Save</button>
          </div>
        </div>`;
    }
    return `
      <div class="srow${n === lastAdded ? " new-row" : ""}" data-name="${esc(n)}">
        <button type="button" class="srow-main" data-act="edit" aria-label="Edit ${esc(n)}">
          ${tile(n)}<span class="sname">${esc(n)}</span><span class="scat">${esc(cat)}</span>
          <svg class="chev" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>
        </button>
      </div>`;
  }).join("");
}

async function addStore(e) {
  e.preventDefault();
  const name = $("#sName").value.trim().replace(/\s+/g, " ");
  const cat = $("#sCat").value;
  if (!name) { $("#sError").textContent = "Type the store's name."; $("#sName").focus(); return; }
  try { await api("POST", "/api/stores", { name, category: cat, domain: $("#sDomain").value }); }
  catch (err) { $("#sError").textContent = err.message; $("#sName").focus(); return; }
  await refresh();
  lastAdded = name; editingStore = null; storeFind = ""; $("#sFind").value = "";
  $("#sName").value = ""; $("#sDomain").value = "";
  renderStoreManager();
  document.querySelector(`#storeList2 .srow[data-name="${CSS.escape(name)}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  toast(`${name} added to ${cat}`);
  $("#sName").focus();
}

async function saveStore() {
  const old = editingStore;
  const name = $("#eName").value.trim().replace(/\s+/g, " ");
  const cat = $("#eCat").value;
  if (!name) { $("#eError").textContent = "The name can't be empty."; $("#eName").focus(); return; }
  try { await api("PATCH", `/api/stores/${STORE_IDS[old.toLowerCase()]}`, { name, category: cat, domain: $("#eDomain").value }); }
  catch (err) { $("#eError").textContent = err.message; $("#eName").focus(); return; }
  if (drawerStore && sameStore(drawerStore, old)) drawerStore = name;
  delete logoState[old.toLowerCase()]; delete logoState[name.toLowerCase()];
  editingStore = null; lastAdded = null;
  await refresh(); renderStoreManager();
  toast(name === old ? `${name} saved` : `${old} renamed to ${name}`);
}

function deleteStore(name) {
  askConfirm({
    store: name,
    title: `Remove ${name}?`,
    html: `It comes off the store list. Past orders from ${esc(name)} stay on the Orders page.`,
    ok: "Remove",
    onOk: () => run(async () => {
      await api("DELETE", `/api/stores/${STORE_IDS[name.toLowerCase()]}`);
      editingStore = null;
      await refresh(); renderStoreManager();
      toast(`${name} removed`);
    }).catch(() => {}),
  });
}

/* ---------------- New stores pop-up ---------------- */
function openNewStores() {
  const cutoff = new Date(today); cutoff.setDate(cutoff.getDate() - 30);
  const fresh = CATEGORIES.flatMap(([c, st]) => st.map(n => ({ n, c, added: STORE_ADDED[n.toLowerCase()] })))
    .filter(x => x.added && new Date(x.added) >= cutoff)
    .sort((a, b) => new Date(b.added) - new Date(a.added));
  const ago = iso => {
    const d = Math.floor((today - new Date(new Date(iso).setHours(0, 0, 0, 0))) / 864e5);
    return d <= 0 ? "Added today" : d === 1 ? "Added yesterday" : `Added ${d} days ago`;
  };
  $("#newList").innerHTML = fresh.length ? fresh.map(x => `
    <div class="srow">
      <button type="button" class="srow-main" data-store="${esc(x.n)}" aria-label="Open ${esc(x.n)}">
        ${tile(x.n)}
        <span class="sinfo"><span class="sname">${esc(x.n)}</span><span class="scat-line">${esc(x.c)}</span></span>
        <span class="when">${ago(x.added)}</span>
        <svg class="chev" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>
      </button>
    </div>`).join("") : `<div class="s-empty">No stores added in the last 30 days.</div>`;
  $("#newBackdrop").classList.add("open");
  setTimeout(() => $("#newClose").focus(), 50);
}
function closeNewStores() { $("#newBackdrop").classList.remove("open"); }

function chipLogo(s) {
  return logoState[s.toLowerCase()] === "none" ? "" : `<span class="cl${logoClass(s)}">${logoTag(s)}</span>`;
}

/* ---------------- Up Next ---------------- */
const SHIRT = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 3.5 4 6l1.8 4 2.2-1v11.5h8V9l2.2 1L20 6l-4.5-2.5c-.6 1.4-1.9 2.2-3.5 2.2s-2.9-.8-3.5-2.2Z"/></svg>`;
const EXT = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>`;
const PLUS = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`;
const CHEV = `<svg class="chev" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>`;
const planTotal = p => p.items.reduce((t, i) => t + (i.price || 0), 0);
const parseMoney = v => parseFloat(String(v ?? "").replace(/[^0-9.]/g, "")) || 0;
const moneyB = n => Number.isInteger(n) ? "$" + n.toLocaleString("en-US") : money.format(n);
// Links: add https:// when it's missing; only ever link out to web pages
function safeUrl(v) {
  let s = String(v || "").trim(); if (!s) return "";
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = "https://" + s.replace(/^\/+/, "");
  try {
    const u = new URL(s);
    return /^https?:$/.test(u.protocol) && u.hostname.includes(".") ? u.href : "";
  } catch { return ""; }
}
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };
const budgetFor = s => budgets[String(s).toLowerCase()] || 0;
function budgetBlock(p) {
  const b = budgetFor(p.store), t = planTotal(p);
  if (!b) return `<div class="budget"><div class="budget-row"><span>No budget set</span><button type="button" class="budget-edit" data-act="budget">Set budget</button></div></div>`;
  const left = b - t, s = left < 0 ? "over" : t >= b * .9 ? "near" : "ok";
  return `<div class="budget" data-s="${s}">
        <div class="budget-track" role="progressbar" aria-label="${esc(p.store)} budget used" aria-valuemin="0" aria-valuemax="${b}" aria-valuenow="${t.toFixed(2)}"><div class="budget-fill" style="width:${Math.min(100, t / b * 100)}%"></div></div>
        <div class="budget-row"><span>${left < 0 ? `<b>${money.format(-left)}</b> over the ${moneyB(b)} budget` : `<b>${money.format(left)}</b> left of ${moneyB(b)}`}</span><button type="button" class="budget-edit" data-act="budget">Edit</button></div>
      </div>`;
}

// People with stores planned get a card, whoever planned first at the top (plans come oldest first). Everyone else is a
// small button under "Start a list", which opens their empty card; it stays open until the page is loaded again.
const plansOf = name => plans.filter(p => p.person === name);
const planOpen = new Set();
function planPeople() {
  const all = Object.keys(PEOPLE), listed = [...new Set(plans.map(p => p.person))].filter(n => all.includes(n));
  listed.forEach(n => planOpen.delete(n));
  const me = remember("me"), rest = all.filter(n => !listed.includes(n) && !planOpen.has(n));
  return { cards: [...listed, ...[...planOpen].filter(n => all.includes(n))],
    rest: rest.includes(me) ? [me, ...rest.filter(n => n !== me)] : rest };
}
const itemsLine = p => p.items.length ? `${p.items.length} item${p.items.length === 1 ? "" : "s"} · <b>${money.format(planTotal(p))}</b>` : "";
let planJustAdded = new Set(); // plan ids to flash once after they're added
function renderPlans() {
  const total = plans.reduce((t, p) => t + planTotal(p), 0);
  const itemCount = plans.reduce((t, p) => t + p.items.length, 0);
  if (!window.Fits?.tabOpen()) $("#nextSummary").textContent = plans.length
    ? `${plans.length} store${plans.length === 1 ? "" : "s"}${itemCount ? ` · ${itemCount} item${itemCount === 1 ? "" : "s"} · ${money.format(total)} planned` : ""}`
    : "Nothing planned yet";
  // Re-rendering replaces the add boxes: keep whatever someone is typing, and where
  const a = document.activeElement, typing = a?.matches?.(".pl-add input") ? { who: a.dataset.person, v: a.value, at: a.selectionStart } : null;
  const { cards, rest } = planPeople();
  $("#plans").innerHTML = cards.map(name => {
    const mine = plansOf(name);
    return `
    <article class="pl" data-person="${esc(name)}">
      <header class="pl-head">${avatar(name)}<h2>${esc(name)}</h2><span class="pl-count">${mine.length ? `${mine.length} store${mine.length === 1 ? "" : "s"}` : ""}</span></header>
      <div class="pl-stores">
        ${mine.map(p => `<button type="button" class="pls${planJustAdded.has(p.id) ? " just" : ""}" data-plan="${p.id}">${tile(p.store)}<span class="pls-name">${esc(p.store)}</span><span class="pls-meta">${itemsLine(p)}</span>${CHEV}</button>`).join("")}
        <label class="pl-add">${PLUS}<input data-person="${esc(name)}" placeholder="Add stores" aria-label="Add stores to ${esc(name)}'s list" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="done"></label>
        <div class="pl-suggest" role="listbox" hidden></div>
      </div>
      ${mine.length ? "" : `<p class="pl-empty">Nothing planned yet</p>`}
    </article>`;
  }).join("");
  $("#planStart").hidden = !rest.length;
  $("#planStart").innerHTML = rest.length ? `<h2>Start a list</h2><div class="pl-start-row">${rest.map(n =>
    `<button type="button" data-start="${esc(n)}" aria-label="Start a list for ${esc(n)}">${avatar(n)}<span>${esc(n)}</span></button>`).join("")}</div>` : "";
  planJustAdded = new Set();
  if (typing) {
    const inp = [...document.querySelectorAll(".pl-add input")].find(i => i.dataset.person === typing.who);
    if (inp) { inp.value = typing.v; inp.focus({ preventScroll: true }); try { inp.setSelectionRange(typing.at, typing.at); } catch {} renderSuggest(inp); }
  }
  if (psCtx) renderStoreSheet();
}

// ---- adding stores: type a name, return adds it (or the highlighted suggestion); commas add several at once
let sugIndex = 0;
function suggestionsFor(inp) {
  const q = inp.value.split(",").pop().trim().toLowerCase();
  if (!q) return [];
  const taken = new Set(plansOf(inp.dataset.person).map(p => p.store.toLowerCase()));
  const pool = allStores().filter(s => !taken.has(s.toLowerCase()));
  const starts = pool.filter(s => s.toLowerCase().startsWith(q));
  const words = pool.filter(s => !starts.includes(s) && s.toLowerCase().split(/[\s.&'-]+/).some(w => w.startsWith(q)));
  return [...starts, ...words].slice(0, 4);
}
function renderSuggest(inp) {
  const box = inp.closest(".pl-stores").querySelector(".pl-suggest");
  const list = suggestionsFor(inp);
  sugIndex = Math.min(sugIndex, Math.max(0, list.length - 1));
  box.hidden = !list.length;
  box.innerHTML = list.map((s, i) => `<button type="button" role="option" tabindex="-1" class="${i === sugIndex ? "on" : ""}" aria-selected="${i === sugIndex}" data-store="${esc(s)}">${tile(s)}<span>${esc(s)}</span>${i === sugIndex ? "<kbd>return</kbd>" : ""}</button>`).join("");
}
function hideSuggest() { document.querySelectorAll(".pl-suggest").forEach(b => { b.hidden = true; b.innerHTML = ""; }); }
async function addStores(who, names) {
  names = names.map(n => n.trim().replace(/\s+/g, " ")).filter(Boolean);
  if (!names.length) return;
  try {
    const r = await api("POST", "/api/plans", { person: who, stores: names });
    r.added.forEach(p => planJustAdded.add(p.id));
    await refresh();
    if (r.skipped.length && !r.added.length) toast(`${r.skipped.join(", ")} ${r.skipped.length === 1 ? "is" : "are"} already on ${who}'s list`);
    else if (r.added.length > 1) toast(`${r.added.length} stores added to ${who}'s list`);
  } catch (err) { toast(err.message, "error"); }
}
function pickSuggestion(inp, store) {
  const parts = inp.value.split(","); parts.pop();
  const who = inp.dataset.person;
  inp.value = ""; sugIndex = 0; hideSuggest();
  addStores(who, [...parts, store]);
}

// ---- store sheet: one store on one person's list (items, budget, mark as ordered, remove)
let psCtx = null; // { id }
function openStoreSheet(planId) {
  psCtx = { id: planId };
  if (!renderStoreSheet()) return;
  $("#psBackdrop").classList.add("open");
}
function closeStoreSheet() { $("#psBackdrop").classList.remove("open"); psCtx = null; }
function renderStoreSheet() {
  const p = plans.find(x => x.id === psCtx?.id);
  if (!p) { closeStoreSheet(); return false; }
  $("#psTile").innerHTML = tile(p.store);
  $("#psTitle").textContent = p.store;
  $("#psSub").innerHTML = `${avatar(p.person)} ${esc(p.person)}'s list`;
  const b = budgetFor(p.store);
  $("#psBody").innerHTML = p.items.length ? `
    <div class="ps-total"><span>${p.items.length} item${p.items.length === 1 ? "" : "s"}</span><b class="num">${money.format(planTotal(p))}</b></div>
    ${budgetBlock(p)}
    <div class="plan-items">${p.items.map(i => `
      <div class="item" data-item="${i.id}">
        <button type="button" class="item-main" data-act="edit-item" aria-label="Edit ${esc(i.name)}">
          <span class="thumb" style="--h:${hue(i.name)}">${i.photo ? `<img src="${i.photo}" alt="">` : SHIRT}</span>
          <span class="item-info">
            <span class="item-name">${esc(i.name)}</span>
            ${i.details ? `<span class="item-meta"><span class="d">${esc(i.details)}</span></span>` : ""}
          </span>
          <span class="item-price num">${i.price ? money.format(i.price) : "—"}</span>
        </button>
        ${safeUrl(i.link) ? `<a class="go" href="${esc(safeUrl(i.link))}" target="_blank" rel="noopener noreferrer" aria-label="Open ${esc(i.name)} on ${esc(hostOf(safeUrl(i.link)))}" title="Open on ${esc(hostOf(safeUrl(i.link)))}">${EXT}</a>` : `<span class="go-sp" aria-hidden="true"></span>`}
      </div>`).join("")}</div>
    <button type="button" class="btn btn-ghost ps-add" data-act="add-item">${PLUS}Add item</button>`
  : `
    <div class="ps-empty"><span class="thumb" style="--h:${hue(p.store)}">${SHIRT}</span>
      <strong>No items yet</strong><p>That's fine. Add some if you want: paste a product link, a screenshot or a price.</p>
      <button type="button" class="btn btn-ghost" data-act="add-item">${PLUS}Add item</button></div>
    <div class="fgroup ps-budget"><div class="frow"><span>Budget</span><span class="ps-bset">${b ? `<b class="num">${moneyB(b)}</b>` : ""}<button type="button" class="budget-edit" data-act="budget">${b ? "Edit" : "Set budget"}</button></span></div></div>`;
  return true;
}

// ---- item sheet
let itemCtx = null, iPhotoData = null;
const PASTE_KEY = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? "⌘V" : "Ctrl+V";
async function usePhotoFile(f) {
  if (!f || !f.type.startsWith("image/")) return false;
  try { iPhotoData = await shrinkImage(f); renderPhoto(); $("#iError").textContent = ""; return true; }
  catch { $("#iError").textContent = "That image couldn't be read. Try a JPG or PNG."; return false; }
}
function renderPhoto() {
  $("#photoPreview").innerHTML = iPhotoData
    ? `<img src="${iPhotoData}" alt="Item photo"><span class="change">Change photo</span>`
    : `<span class="ph"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="12" cy="12" r="3.2"/><path d="M8 5l1.5-2h5L16 5"/></svg>Paste a screenshot<small>${PASTE_KEY} to paste · or click to choose a photo · or drop one here</small></span>`;
}
function openItem(planIdArg, itemIdArg) {
  const plan = plans.find(p => p.id === planIdArg);
  const item = itemIdArg ? plan.items.find(i => i.id === itemIdArg) : null;
  itemCtx = { plan, item };
  $("#itemTitle").textContent = item ? "Edit Item" : `Add to ${plan.person}'s ${plan.store} list`;
  $("#iSave").textContent = item ? "Save" : "Add to List";
  $("#iDelete").hidden = !item;
  $("#iName").value = item?.name || ""; $("#iDetails").value = item?.details || "";
  $("#iPrice").value = item?.price ? item.price.toFixed(2) : ""; $("#iLink").value = item?.link || "";
  $("#iPhoto").value = ""; iPhotoData = item?.photo || null;
  $("#iError").textContent = ""; $("#iHint").textContent = ""; unfurlFor = safeUrl(item?.link); clearTimeout(unfurlTimer);
  renderPhoto(); renderOpenLink(); renderItemBudget();
  $("#itemBackdrop").classList.add("open");
  setTimeout(() => (item ? $("#iName") : $("#iLink")).focus(), 60);
}
function closeItem() { $("#itemBackdrop").classList.remove("open"); itemCtx = null; clearTimeout(unfurlTimer); }
function renderOpenLink() {
  const u = safeUrl($("#iLink").value), a = $("#iOpen");
  a.hidden = !u; if (u) { a.href = u; a.title = "Open on " + hostOf(u); } else a.removeAttribute("href");
}
function renderItemBudget() {
  const el = $("#iBudgetHint"); el.className = "budget-hint"; el.textContent = "";
  if (!itemCtx) return;
  const { plan, item } = itemCtx, b = budgetFor(plan.store);
  if (!b) return;
  const t = planTotal(plan) - (item?.price || 0) + parseMoney($("#iPrice").value);
  if (t > b) { el.classList.add("over"); el.textContent = `This puts ${plan.store} ${money.format(t - b)} over its ${moneyB(b)} budget.`; }
  else el.textContent = `${plan.store}: ${money.format(t)} of ${moneyB(b)} budget · ${money.format(b - t)} left`;
}
async function saveItem(e) {
  e.preventDefault();
  const name = $("#iName").value.trim();
  const price = parseMoney($("#iPrice").value);
  if (!name) { $("#iError").textContent = "Give the item a name."; $("#iName").focus(); return; }
  const { plan, item } = itemCtx;
  const rawLink = $("#iLink").value.trim();
  const body = { name, details: $("#iDetails").value.trim(), price, link: safeUrl(rawLink) || rawLink };
  const existing = /^\/api\/photos\/(\d+)$/.exec(iPhotoData || "");
  if (iPhotoData && iPhotoData.startsWith("data:")) body.photoData = iPhotoData;
  else body.photoId = existing ? Number(existing[1]) : null;
  const btn = $("#iSave"); btn.disabled = true;
  try {
    if (item) await api("PATCH", `/api/items/${item.id}`, body);
    else await api("POST", `/api/plans/${plan.id}/items`, body);
  } catch (err) { $("#iError").textContent = err.message; return; }
  finally { btn.disabled = false; }
  closeItem(); await refresh();
  toast(item ? `${name} updated` : `${name} added to ${plan.store}`);
}
function shrinkImage(file, max = 800) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = reject;
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/jpeg", .85));
      };
      img.onerror = reject; img.src = r.result;
    };
    r.readAsDataURL(file);
  });
}

// ---- budget sheet
let budgetStore = null;
function sizeBudget() { $("#bAmount").style.width = Math.max(3, $("#bAmount").value.length) + 0.3 + "ch"; }
function renderBudgetHint() {
  const plan = (psCtx && plans.find(p => p.id === psCtx.id && sameStore(p.store, budgetStore))) || plans.find(p => sameStore(p.store, budgetStore)), v = parseMoney($("#bAmount").value);
  const t = plan ? planTotal(plan) : 0, el = $("#bHint");
  el.classList.toggle("over", v > 0 && t > v);
  el.textContent = !plan ? "" : v > 0 ? (t > v ? `${money.format(t)} planned · ${money.format(t - v)} over` : `${money.format(t)} planned · ${money.format(v - t)} left`) : `${money.format(t)} planned so far`;
}
function openBudget(store) {
  budgetStore = store; const b = budgetFor(store);
  $("#budgetTitle").textContent = `${store} budget`;
  $("#bAmount").value = b ? String(b) : ""; $("#bClear").hidden = !b; $("#bError").textContent = "";
  sizeBudget(); renderBudgetHint();
  $("#budgetBackdrop").classList.add("open");
  setTimeout(() => { $("#bAmount").focus(); $("#bAmount").select(); }, 60);
}
function closeBudget() { $("#budgetBackdrop").classList.remove("open"); budgetStore = null; }
async function saveBudget(e) {
  e?.preventDefault();
  const store = budgetStore, v = parseMoney($("#bAmount").value);
  const btn = $("#bSave"); btn.disabled = true;
  try { await api("PUT", "/api/budgets", { store, amount: v }); }
  catch (err) { $("#bError").textContent = err.message; return; }
  finally { btn.disabled = false; }
  closeBudget(); await refresh();
  toast(v > 0 ? `${store} budget set to ${moneyB(v)}` : `${store} budget removed`);
}

/* ---------------- Sheet ---------------- */
let editing = null, fStatus = "ordered", fBy = null;

// Store suggestions: only stores on the store list. Any other name can still be typed in;
// it just doesn't get added to the suggestions.
function allStores() {
  return CATEGORIES.flatMap(([, s]) => s).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
}

let fRating = 0;
let fromPlan = null;
function openSheet(id, presetStore, preset = {}) {
  fromPlan = preset.planId || null;
  editing = id ? orders.find(o => o.id === id) : null;
  const o = editing;
  $("#sheetTitle").textContent = o ? "Edit Order" : "New Order";
  $("#saveBtn").textContent = o ? "Save" : "Add Order";
  $("#deleteBtn").hidden = !o;
  // Added by someone else for this person (known for orders added while signed in, never guessed for older ones)
  $("#addedBy").hidden = !(o?.addedBy && o.addedBy !== o.by);
  $("#addedBy").textContent = o?.addedBy && o.addedBy !== o.by ? `${o.by}'s order · added by ${o.addedBy}` : "";
  $("#fAmount").value = o ? o.amount.toFixed(2) : (preset.amount ? preset.amount.toFixed(2) : "");
  $("#fStore").value = o ? o.store : (presetStore || "");
  $("#fDate").value = o ? o.date : TODAY;
  fStatus = o ? o.status : "ordered";
  $("#fResolved").value = stepDateFor(fStatus);
  fBy = o ? o.by : (preset.by && PEOPLE[preset.by] ? preset.by : defaultPerson());
  fRating = o ? stepRatingFor(fStatus) : 0;

  $("#storeList").innerHTML = allStores().map(s => `<option value="${esc(s)}">`).join("");

  closeBy(false); renderStoreTip(); renderSheetControls(); sizeAmount(); renderFuAdd(); window.Extras?.order(o);
  $("#fNote").value = o?.note || ""; showNote(!!o?.note);
  $("#backdrop").classList.add("open"); sizeNote();
  setTimeout(() => (o ? $("#fStore") : $("#fAmount")).focus(), 60);
}

// The order's note: a box above the buttons, already open when there is one. Closing it keeps what's typed.
function showNote(open) {
  $("#ntBox").hidden = !open; $("#ntBtn").setAttribute("aria-expanded", open);
  $("#ntBtn").classList.toggle("noted", !!$("#fNote").value.trim());
}
function sizeNote() { const t = $("#fNote"); t.style.height = ""; if (t.scrollHeight > t.clientHeight) t.style.height = t.scrollHeight + "px"; }

function renderSheetControls() {
  $("#byVal").innerHTML = `${avatar(fBy)}${esc(fBy)}`;
  Squad.sheetWho(editing ? fBy : null); // editing: their name by the title opens their profile
  if (!$("#byMenu").hidden) renderByMenu();
  const step = TRACK.indexOf(fStatus);
  const btn = (s, cls) => `<button type="button" class="${cls}" data-st="${s}" aria-pressed="${fStatus === s}">${LABEL[s]}</button>`;
  $("#fStatus").innerHTML =
    `<div class="track">${TRACK.map((s, i) => btn(s, "step" + (step >= 0 && i <= step ? " done" : ""))).join("")}</div>
     <div class="issues">${ISSUES.map(s => btn(s, "issue")).join("")}</div>`;
  renderResolve();
}

function renderRating() {
  $("#fRate").innerHTML = [1, 2, 3, 4, 5].map(i =>
    `<button type="button" class="${i <= fRating ? "on" : ""}" data-r="${i}" role="radio" aria-checked="${i === fRating}" aria-label="${i} star${i > 1 ? "s" : ""}">${STAR}</button>`
  ).join("");
}

// What saving would do to the order's steps (public/tracker.js): a new step, or a fix back to an earlier one.
// For a new order: Ordered, then the status picked.
function stepsPreview() {
  const on = fStatus === "ordered" ? null : $("#fResolved").value || TODAY;
  const r = RATED.includes(fStatus) && fRating ? fRating : undefined;
  if (!editing) return [{ s: "ordered", on: $("#fDate").value || TODAY }, ...(fStatus === "ordered" ? [] : [{ s: fStatus, on, r, pending: true }])];
  const steps = stepsOf(editing).map(x => ({ ...x }));
  steps[0].on = $("#fDate").value || steps[0].on;
  const { keep, add } = Tracker.plan(steps, fStatus, Date.now());
  const out = steps.slice(0, keep + 1);
  if (add) out.push({ s: fStatus, on, r, pending: true });
  else if (fStatus !== "ordered") Object.assign(out[out.length - 1], { on, r });
  return out;
}
// Picking a status: the same status keeps its date and rating; a fix back to an earlier step brings that step's back;
// anything new starts at today with no rating.
function stepPicked(status) {
  if (!editing) return null;
  const steps = stepsOf(editing), { keep, add } = Tracker.plan(steps, status, Date.now());
  return add ? null : steps[keep];
}
const stepDateFor = status => stepPicked(status)?.on || (editing && status === editing.status && editing.resolved) || TODAY;
const stepRatingFor = status => { const x = stepPicked(status); return x ? x.r || (status === editing.status ? editing.rating : 0) || 0 : 0; };
// The step before this one: what the date and its hint count from
const prevStep = () => { const p = stepsPreview(); return p.length > 1 ? p[p.length - 2] : null; };

// Every status but Ordered asks when it happened (today unless changed), so the tracker can count each gap.
// Exchange, Kept and Failed take a rating (how the store handled it); Delivered doesn't.
function renderResolve() {
  const dated = fStatus !== "ordered", rated = RATED.includes(fStatus);
  $("#resolveRow").hidden = !dated;
  $("#rateRow").hidden = !rated;
  renderRating();
  $("#resolveWrap").classList.toggle("open", dated || rated);
  $("#fResolved").tabIndex = dated ? 0 : -1;
  const hint = $("#resolveHint");
  renderTracker();
  if (!dated) { hint.className = "resolve-hint"; hint.textContent = ""; return; }
  $("#resolveLabel").textContent = `${LABEL[fStatus]} on`;
  const from = $("#fDate").value || TODAY, to = $("#fResolved").value;
  if (!to) { hint.className = "resolve-hint"; hint.textContent = "Pick the date it happened"; return; }
  const prev = prevStep(), base = prev?.on || from, d = days(base, to);
  if (days(from, to) < 0) { hint.className = "resolve-hint bad"; hint.textContent = "This date is before the order date"; return; }
  if (d < 0) { hint.className = "resolve-hint bad"; hint.textContent = `This date is before it was marked ${LABEL[prev.s]} (${short(prev.on)})`; return; }
  // A good date needs no line: the tracker below shows the days between each step
  hint.className = "resolve-hint"; hint.textContent = "";
}

// The order's steps side by side, with the days between them in bubbles. Only for logged orders with more than
// one step; a step that only exists once you save gets a hollow dot. Long histories scroll sideways.
const shortDay = d => new Date(d + "T12:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
function renderTracker() {
  const box = $("#trkWrap"), st = editing ? stepsPreview() : [];
  box.hidden = st.length < 2;
  if (box.hidden) { box.innerHTML = ""; return; }
  const n = st.length, pct = i => `${(i / n) * 100}%`;
  const steps = st.map((x, i) => `
    <div class="ht-step${i === n - 1 ? " now" : ""}${x.pending ? " pending" : ""}" data-s="${x.s}"
      aria-label="${LABEL[x.s]}${x.on ? ", " + longDate(x.on) : ", date not recorded"}${x.pending ? " (new)" : ""}${x.r ? `, ${x.r} star${x.r > 1 ? "s" : ""}` : ""}" role="listitem">
      <i class="ht-dot"></i><b>${LABEL[x.s]}</b><small>${x.on ? shortDay(x.on) : "—"}</small>
    </div>`).join("");
  const gaps = st.slice(1).map((x, i) => st[i].on && x.on
    ? `<span class="ht-gap dur" data-s="${x.s}" style="left:${pct(i + 1)}" aria-hidden="true">${days(st[i].on, x.on)}d</span>` : "").join("");
  const dated = st.filter(x => x.on), last = st[n - 1];
  const foot = last.on && dated.length > 1 ? `<div class="trk-foot"><span>Ordered to ${LABEL[last.s]}</span><b class="num">${dlabel(days(st[0].on, last.on))}</b></div>` : "";
  box.innerHTML = `<div class="flabel">Tracker</div><div class="htrk"><div class="htrk-sc"><div class="htrk-in${n > 4 ? " many" : ""}" role="list" style="--n:${n}">
    <i class="ht-rail" style="left:${50 / n}%;right:${50 / n}%"></i>${steps}${gaps}</div></div>${foot}</div>`;
}

// "Ordered by": one row that drops down a list of everyone
function renderByMenu() {
  $("#byMenu").innerHTML = Object.keys(PEOPLE).map(p =>
    `<button type="button" class="fitem${p === fBy ? " on" : ""}" role="option" aria-selected="${p === fBy}" data-p="${esc(p)}">
      <span class="fcheck">${p === fBy ? FCHECK : ""}</span><span class="fi-label">${avatar(p)}${esc(p)}</span><span></span></button>`).join("");
}
function openBy() {
  renderByMenu();
  $("#byMenu").hidden = false; $("#byBtn").setAttribute("aria-expanded", "true");
  placeBy();
  ($("#byMenu .fitem.on") || $("#byMenu .fitem"))?.focus({ preventScroll: true });
}
// On a computer the list floats over the sheet (fixed, see .by-menu) so the sheet's edge can't cut it off:
// under the row, moved up if the window is too short
function placeBy() {
  const m = $("#byMenu"), b = $("#byBtn").getBoundingClientRect();
  m.style.top = m.style.right = "";
  if (m.hidden || getComputedStyle(m).position !== "fixed") return;
  m.style.right = document.documentElement.clientWidth - b.right + 8 + "px";
  m.style.top = Math.max(8, Math.min(b.bottom - 4, innerHeight - 8 - m.offsetHeight)) + "px";
}
function closeBy(focusBack = true) {
  if ($("#byMenu").hidden) return;
  $("#byMenu").hidden = true; $("#byBtn").setAttribute("aria-expanded", "false");
  if (focusBack) $("#byBtn").focus({ preventScroll: true });
}

function sizeAmount() { const v = $("#fAmount").value; $("#fAmount").style.width = Math.max(4, v.length) + 0.3 + "ch"; }

function closeSheet() { $("#backdrop").classList.remove("open"); editing = null; fromPlan = null; }

// opts.followUp: after saving, open the follow-up sheet for this order (the sheet's Follow up button)
async function save(e, opts = {}) {
  e?.preventDefault();
  const amount = parseFloat($("#fAmount").value.replace(/[^0-9.]/g, ""));
  const store = $("#fStore").value.trim();
  const date = $("#fDate").value || TODAY;
  if (!store || !(amount > 0)) {
    const s = $("#sheet"); s.classList.remove("shake"); void s.offsetWidth; s.classList.add("shake");
    (!(amount > 0) ? $("#fAmount") : $("#fStore")).focus();
    return;
  }
  // on: when it reached this status (every status but Ordered); resolved: the same, for the finished ones
  const on = fStatus !== "ordered" ? ($("#fResolved").value || TODAY) : undefined;
  const prev = prevStep();
  if (on && (on < date || (prev?.on && on < prev.on))) {
    const s = $("#sheet"); s.classList.remove("shake"); void s.offsetWidth; s.classList.add("shake");
    $("#fResolved").focus();
    return;
  }
  const resolved = RESOLVED.includes(fStatus) ? on : undefined;
  const rating = RATED.includes(fStatus) && fRating ? fRating : undefined;
  const body = { store, amount, date, status: fStatus, by: fBy, on, resolved, rating };
  // Only when it was changed, so saving something else never puts back an older note
  const note = $("#fNote").value.trim();
  if (note !== (editing?.note || "")) body.note = note;
  if (opts.followUp) body.keepFollowUp = true;
  const btn = $("#saveBtn"); btn.disabled = true;
  try {
    let msg, savedId;
    if (editing) { await run(() => api("PATCH", `/api/orders/${editing.id}`, body)); msg = `${store} updated`; savedId = editing.id; }
    else if (fromPlan) { savedId = (await run(() => api("POST", `/api/plans/${fromPlan}/complete`, body))).id; msg = `${store} list moved to Orders`; }
    else { savedId = (await run(() => api("POST", "/api/orders", body))).id; msg = `${store} · ${money.format(amount)} added`; }
    if (!editing) rememberPerson(fBy);
    closeSheet(); await refresh();
    if (opts.followUp) openFollowUp(savedId); else toast(msg);
  } catch (err) { /* reason already shown */ }
  finally { btn.disabled = false; }
}

let toastTimer, toastFn = null;
// action: { label, fn } adds a button (Undo) and keeps the toast up for 10 seconds
function toast(msg, kind, action) {
  $("#toastText").textContent = msg;
  $("#toast").classList.toggle("error", kind === "error");
  $("#toast").classList.toggle("has-act", !!action);
  $("#toastAct").hidden = !action;
  $("#toastAct").textContent = action ? action.label : "";
  toastFn = action ? action.fn : null;
  $("#toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, action ? 10000 : kind === "error" ? 4500 : 2200);
}
function hideToast() { $("#toast").classList.remove("show"); toastFn = null; $("#toastAct").hidden = true; }
$("#toastAct").addEventListener("click", () => { const fn = toastFn; hideToast(); fn?.(); });

/* ---------------- Wiring ---------------- */
// The top tabs and the phone's dock go through Squad.go (squad.js), which also keeps each view's scroll position and
// the address (#stores, #squad/Name); anything calling this directly is followed there too.
function setView(v) {
  closeMenu(false);
  if (state.view === "orders" && v !== "orders" && (filtersOn() || state.sort !== "new" || state.q)) { resetFilters(); applyFilters(); }
  state.view = v;
  if (state.activeCat) { state.activeCat = null; renderStores(); } // leaving clears the highlighted category
  document.querySelectorAll(".bar nav button").forEach(b => b.setAttribute("aria-pressed", b.dataset.view === v));
  ["orders", "stores", "next", "squad"].forEach(k => $("#view-" + k).hidden = v !== k);
  window.scrollTo({ top: 0 });
  document.dispatchEvent(new CustomEvent("appview", { detail: v })); // a seasonal theme swaps its scenery
}

let renderedAt = 0, renderedDay = ""; // when the screen was last drawn (poll() redraws stale "x min ago" text)
function renderAll() { renderedAt = Date.now(); renderedDay = iso(new Date()); wrRender(); renderStats(); renderStatModal(); renderFilters(); renderList(); renderStores(); renderDrawer(); renderPerson(); renderPlans(); renderFollowUps(); renderUpdates(); renderTrashLink(); window.Money?.render(); window.Fits?.render(); window.Extras?.render(); }

$("#today").textContent = today.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

document.querySelector(".bar nav").addEventListener("click", e => { const b = e.target.closest("button"); if (b) Squad.go(b.dataset.view); });
$("#filters").addEventListener("click", e => { const b = e.target.closest(".fbtn"); if (b) openMenu(b.dataset.k); });
$("#sortWrap").addEventListener("click", e => { if (e.target.closest(".fbtn")) openMenu("sort"); });
$("#fmenu").addEventListener("click", e => {
  const it = e.target.closest(".fitem");
  if (it) return pickFilter(openMenuKey, it.dataset.v);
  const c = e.target.closest("[data-clear]"); if (c) return clearFilters(c.dataset.clear);
  if (e.target.closest("[data-done]")) closeMenu();
});
$("#fmenu").addEventListener("keydown", e => {
  if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Home" && e.key !== "End") return;
  e.preventDefault();
  const items = [...document.querySelectorAll("#fmenu .fitem")], i = items.indexOf(document.activeElement);
  const next = e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : (i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
  items[next]?.focus();
});
$("#fmenuBg").addEventListener("mousedown", () => closeMenu(false));
document.addEventListener("focusin", e => { if (openMenuKey && !e.target.closest("#fmenu, #filters, #sortWrap")) closeMenu(false); });
addEventListener("scroll", () => { if (openMenuKey) placeMenu(); }, { passive: true });
addEventListener("resize", () => { if (openMenuKey) placeMenu(); });
$("#fsum").addEventListener("click", e => { if (e.target.closest("#fClear")) clearFilters(); });
$("#q").addEventListener("input", e => { state.q = e.target.value; renderList(); });
$("#sq").addEventListener("input", e => { state.sq = e.target.value; renderStores(); });
$("#list").addEventListener("click", e => { const r = e.target.closest(".row"); if (r) openSheet(+r.dataset.id); });
$("#cards").addEventListener("click", e => {
  const m = e.target.closest(".more-btn");
  if (m) { const c = m.dataset.cat; expanded.has(c) ? expanded.delete(c) : expanded.add(c); renderStores(); return; }
  const c = e.target.closest(".chip"); if (c) openStore(c.dataset.store);
});
$("#storesBtn").addEventListener("click", openStores);
$("#legendNew").addEventListener("click", openNewStores);
$("#newClose").addEventListener("click", closeNewStores);
$("#newBackdrop").addEventListener("mousedown", e => { if (e.target.id === "newBackdrop") closeNewStores(); });
$("#newList").addEventListener("click", e => {
  const b = e.target.closest("[data-store]"); if (!b) return;
  closeNewStores(); openStore(b.dataset.store);
});
$("#cats").addEventListener("click", e => {
  if (e.target.closest("#newChip")) { openNewStores(); return; }
  const a = e.target.closest("a[data-cat]"); if (!a) return;
  e.preventDefault();
  state.activeCat = a.dataset.cat;
  if (state.sq) { state.sq = ""; $("#sq").value = ""; } // make sure the chosen category is on screen
  renderStores();
  document.getElementById(`cat-${hue(state.activeCat)}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
});
$("#itemClose").addEventListener("click", closeItem);
$("#itemBackdrop").addEventListener("mousedown", e => { if (e.target.id === "itemBackdrop") closeItem(); });
$("#itemSheet").addEventListener("submit", saveItem);
$("#iName").addEventListener("input", () => { $("#iError").textContent = ""; });
$("#iPhoto").addEventListener("change", e => usePhotoFile(e.target.files?.[0]));
// Paste a screenshot anywhere while the item form is open (text pastes still go into the fields)
document.addEventListener("paste", e => {
  if (!$("#itemBackdrop").classList.contains("open")) return;
  const file = [...(e.clipboardData?.items || [])].find(i => i.kind === "file" && i.type.startsWith("image/"))?.getAsFile();
  if (!file) return;
  e.preventDefault();
  usePhotoFile(file).then(ok => ok && toast("Screenshot added"));
});
// Drag and drop onto the photo box
["dragenter", "dragover"].forEach(t => $("#photoPick").addEventListener(t, e => { e.preventDefault(); $("#photoPick").classList.add("drop"); }));
["dragleave", "drop"].forEach(t => $("#photoPick").addEventListener(t, () => $("#photoPick").classList.remove("drop")));
$("#photoPick").addEventListener("drop", e => { e.preventDefault(); usePhotoFile(e.dataTransfer?.files?.[0]); });
$("#iDelete").addEventListener("click", () => {
  const { plan, item } = itemCtx || {}; if (!item) return;
  askConfirm({ store: plan.store, title: `Remove ${item.name}?`, html: `It comes off the ${esc(plan.store)} list.`, ok: "Remove",
    onOk: () => run(async () => { await api("DELETE", `/api/items/${item.id}`); closeItem(); await refresh(); toast(`${item.name} removed`); }).catch(() => {}) });
});
$("#planStart").addEventListener("click", e => {
  const b = e.target.closest("[data-start]"); if (!b) return;
  planOpen.add(b.dataset.start); renderPlans();
  [...document.querySelectorAll(".pl-add input")].find(i => i.dataset.person === b.dataset.start)?.focus();
});
$("#plans").addEventListener("click", e => {
  const b = e.target.closest(".pls"); if (b) return openStoreSheet(+b.dataset.plan);
  const h = e.target.closest(".pl-head .av"); if (h) openPerson(h.closest(".pl").dataset.person);
});
$("#plans").addEventListener("input", e => {
  if (!e.target.matches(".pl-add input")) return;
  const inp = e.target;
  // a comma finishes a store name: add everything before it, keep typing the next one
  if (inp.value.includes(",")) {
    const parts = inp.value.split(","), rest = parts.pop();
    inp.value = rest.trimStart();
    addStores(inp.dataset.person, parts);
  }
  sugIndex = 0; renderSuggest(inp);
});
$("#plans").addEventListener("keydown", e => {
  if (!e.target.matches(".pl-add input")) return;
  const inp = e.target, list = suggestionsFor(inp);
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    if (!list.length) return;
    e.preventDefault(); sugIndex = (sugIndex + (e.key === "ArrowDown" ? 1 : list.length - 1)) % list.length; renderSuggest(inp);
  } else if (e.key === "Enter") {
    e.preventDefault();
    const typed = inp.value.split(",").pop().trim();
    if (list.length) pickSuggestion(inp, list[sugIndex]);
    else if (typed) pickSuggestion(inp, typed);
  } else if (e.key === "Escape") {
    e.stopPropagation(); inp.value = ""; hideSuggest(); inp.blur();
  }
});
$("#plans").addEventListener("focusout", e => {
  if (!e.target.matches(".pl-add input")) return;
  const inp = e.target;
  setTimeout(() => {
    if (document.activeElement === inp) return;
    hideSuggest();
    // leaving the box with a name typed in adds it, so nothing typed is lost
    const typed = inp.value.trim();
    if (typed && inp.isConnected) { inp.value = ""; addStores(inp.dataset.person, typed.split(",")); }
  }, 120);
});
// mousedown, so the box keeps focus and the pick lands before blur
$("#plans").addEventListener("mousedown", e => {
  const s = e.target.closest(".pl-suggest button"); if (!s) return;
  e.preventDefault();
  pickSuggestion(s.closest(".pl-stores").querySelector(".pl-add input"), s.dataset.store);
});
$("#psClose").addEventListener("click", closeStoreSheet);
$("#psBackdrop").addEventListener("mousedown", e => { if (e.target.id === "psBackdrop") closeStoreSheet(); });
$("#psSheet").addEventListener("click", e => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  const plan = plans.find(p => p.id === psCtx?.id); if (!plan) return;
  const itemEl = b.closest(".item");
  const item = itemEl && plan.items.find(i => i.id === +itemEl.dataset.item);
  switch (b.dataset.act) {
    case "add-item": openItem(plan.id); break;
    case "edit-item": openItem(plan.id, item.id); break;
    case "budget": openBudget(plan.store); break;
    case "ordered": closeStoreSheet(); openSheet(null, plan.store, { amount: planTotal(plan), planId: plan.id, by: plan.person }); break;
    case "remove-plan":
      askConfirm({ store: plan.store, title: `Remove ${plan.store} from ${plan.person}'s list?`,
        html: plan.items.length ? `Its ${plan.items.length} item${plan.items.length === 1 ? "" : "s"} will be removed too.` : "It has no items.", ok: "Remove",
        onOk: () => run(async () => { await api("DELETE", `/api/plans/${plan.id}`); closeStoreSheet(); await refresh(); toast(`${plan.store} removed from ${plan.person}'s list`); }).catch(() => {}) });
      break;
  }
});
$("#storeClose").addEventListener("click", closeStores);
$("#storeBackdrop").addEventListener("mousedown", e => { if (e.target.id === "storeBackdrop") closeStores(); });
$("#addStoreForm").addEventListener("submit", addStore);
$("#sName").addEventListener("input", () => { $("#sError").textContent = ""; });
$("#sFind").addEventListener("input", e => { storeFind = e.target.value; editingStore = null; renderStoreManager(); });
$("#storeList2").addEventListener("click", e => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  const name = b.closest(".srow").dataset.name;
  if (b.dataset.act === "edit") { editingStore = name; lastAdded = null; renderStoreManager(); setTimeout(() => $("#eName")?.focus(), 30); }
  else if (b.dataset.act === "cancel") { editingStore = null; renderStoreManager(); }
  else if (b.dataset.act === "save") saveStore();
  else if (b.dataset.act === "delete") deleteStore(name);
});
$("#storeList2").addEventListener("keydown", e => { if (e.key === "Enter" && (e.target.id === "eName" || e.target.id === "eDomain")) { e.preventDefault(); saveStore(); } });
$("#list").addEventListener("click", e => {
  const t = e.target.closest(".mono, .row-by"); if (!t) return; // the small picture sits on the logo
  e.stopPropagation(); openStore(orders.find(o => o.id === +t.closest(".row").dataset.id).store);
}, true);
$("#dClose").addEventListener("click", closeStore);
$("#drawerBg").addEventListener("click", closeStore);
$("#snAdd").addEventListener("click", () => writeStoreNote());
$("#snForm").addEventListener("submit", saveStoreNote);
$("#snCancel").addEventListener("click", endStoreNote);
$("#snDelete").addEventListener("click", deleteStoreNote);
$("#snText").addEventListener("input", sizeStoreNote);
$("#fStore").addEventListener("input", renderStoreTip);
for (const id of ["#dList", "#dNotes"]) $(id).addEventListener("click", e => {
  if (e.target.closest(".sn-empty")) return writeStoreNote();
  const r = e.target.closest(".drow"); if (!r) return;
  if (r.dataset.by) { if (e.target.closest(".av")) openPerson(r.dataset.by); return; } // someone else's store note
  if (r.dataset.note) {
    // one half typed already isn't thrown away for this one
    if (!$("#snForm").hidden && $("#snText").value.trim()) { $("#snForm").scrollIntoView({ block: "nearest" }); return $("#snText").focus({ preventScroll: true }); }
    return writeStoreNote(storeNotes.find(n => n.id === +r.dataset.note));
  }
  if (e.target.closest(".av")) return openPerson(orderById(+r.dataset.id)?.by);
  openSheet(+r.dataset.id);
});
$("#dNew").addEventListener("click", () => openSheet(null, drawerStore));
$("#dNext").addEventListener("click", drawerNext);
$("#dAddSite").addEventListener("click", () => {
  const name = drawerStore; closeStore(); openStores();
  storeFind = name; $("#sFind").value = name; editingStore = name; renderStoreManager();
  setTimeout(() => $("#eDomain")?.focus(), 80);
});
$("#fRate").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  const r = +b.dataset.r; fRating = fRating === r ? 0 : r; renderRating(); renderTracker();
});

$("#newBtn").addEventListener("click", () => openSheet());
$("#closeBtn").addEventListener("click", closeSheet);
$("#backdrop").addEventListener("mousedown", e => { if (e.target.id === "backdrop") closeSheet(); });
$("#sheet").addEventListener("submit", save);
$("#fAmount").addEventListener("input", sizeAmount);
$("#sheet").addEventListener("scroll", placeBy, { passive: true });
window.addEventListener("resize", placeBy);
$("#byBtn").addEventListener("click", () => $("#byMenu").hidden ? openBy() : closeBy());
$("#byMenu").addEventListener("click", e => {
  const b = e.target.closest("[data-p]"); if (!b) return;
  fBy = b.dataset.p; closeBy(); renderSheetControls();
});
$("#byMenu").addEventListener("keydown", e => {
  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
  e.preventDefault();
  const items = [...$("#byMenu").querySelectorAll(".fitem")], i = items.indexOf(document.activeElement);
  items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
});
document.addEventListener("mousedown", e => { if (!$("#byMenu").hidden && !e.target.closest("#byMenu, #byBtn")) closeBy(false); });
$("#fStatus").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  fStatus = b.dataset.st;
  if (editing) { $("#fResolved").value = stepDateFor(fStatus); fRating = stepRatingFor(fStatus); }
  renderSheetControls(); renderFuAdd();
});
$("#fResolved").addEventListener("input", renderResolve);
$("#fDate").addEventListener("input", renderResolve);
let pendingConfirm = null, confirmReturn = null;
function askConfirm({ store, title, html, ok, onOk }) {
  pendingConfirm = onOk; confirmReturn = document.activeElement;
  $("#cTile").innerHTML = store ? tile(store) : "";
  $("#cTitle").textContent = title;
  $("#cText").innerHTML = html;
  $("#cDelete").textContent = ok;
  $("#confirmBg").classList.add("open");
  setTimeout(() => $("#cCancel").focus(), 50);
}
function closeConfirm() { $("#confirmBg").classList.remove("open"); pendingConfirm = null; confirmReturn?.focus?.(); }
$("#deleteBtn").addEventListener("click", () => {
  if (!editing) return;
  const o = editing;
  askConfirm({
    store: o.store, title: "Delete this order?", ok: "Delete",
    html: `<span class="c-order">${esc(o.store)} · ${money.format(o.amount)} · ${md(o.date)}</span><br>It stays in Recently Deleted for 30 days.`,
    onOk: () => run(async () => {
      await api("DELETE", `/api/orders/${o.id}`); closeSheet(); await refresh();
      toast(`${o.store} order deleted`, null, { label: "Undo", fn: () => restoreOrder(o.id, o.store) });
    }).catch(() => {}),
  });
});
$("#cCancel").addEventListener("click", closeConfirm);
$("#confirmBg").addEventListener("mousedown", e => { if (e.target.id === "confirmBg") closeConfirm(); });
$("#cDelete").addEventListener("click", () => { const fn = pendingConfirm; confirmReturn = null; closeConfirm(); fn?.(); });

document.addEventListener("keydown", e => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
  if (e.key === "Escape" && $("#whoBg").classList.contains("open")) return;
  if (e.key === "Escape" && openMenuKey) closeMenu();
  else if (e.key === "Escape" && !$("#byMenu").hidden) closeBy();
  else if (e.key === "Escape" && $("#confirmBg").classList.contains("open")) closeConfirm();
  else if (e.key === "Escape" && $("#pushBackdrop").classList.contains("open")) { /* the notifications sheet closes itself */ }
  else if (e.key === "Escape" && $("#fuBackdrop").classList.contains("open")) closeFollowUp();
  else if (e.key === "Escape" && $("#fuListBackdrop").classList.contains("open")) closeFuList();
  else if (e.key === "Escape" && $("#trashBackdrop").classList.contains("open")) closeTrash();
  else if (e.key === "Escape" && $("#upBackdrop").classList.contains("open")) closeUpdates();
  else if (e.key === "Escape" && $("#newBackdrop").classList.contains("open")) closeNewStores();
  else if (e.key === "Escape" && $("#budgetBackdrop").classList.contains("open")) closeBudget();
  else if (e.key === "Escape" && $("#itemBackdrop").classList.contains("open")) closeItem();
  else if (e.key === "Escape" && $("#psBackdrop").classList.contains("open")) closeStoreSheet();
  else if (e.key === "Escape" && editingStore && $("#storeBackdrop").classList.contains("open")) { editingStore = null; renderStoreManager(); }
  else if (e.key === "Escape" && $("#storeBackdrop").classList.contains("open")) closeStores();
  else if (e.key === "Escape" && $("#backdrop").classList.contains("open")) closeSheet();
  else if (e.key === "Escape" && statUI.open) closeStat();
  else if (e.key === "Escape" && drawerStore && document.activeElement === $("#snText")) endStoreNote();
  else if (e.key === "Escape" && drawerStore) closeStore();
  else if (!typing && !e.metaKey && !e.ctrlKey && (e.key === "n" || e.key === "N") && !document.querySelector(".backdrop.open, .confirm-bg.open")) { e.preventDefault(); openSheet(); }
  else if (!typing && e.key === "/" && (state.view === "orders" || state.view === "stores")) { e.preventDefault(); (state.view === "orders" ? $("#q") : $("#sq")).focus(); }
});

/* ---------------- Link autofill (Up Next items) ---------------- */
let unfurlFor = "", unfurlTimer = 0;
async function autofillFromLink() {
  clearTimeout(unfurlTimer);
  const url = safeUrl($("#iLink").value);
  if (!url || url === unfurlFor || !itemCtx) return;
  unfurlFor = url;
  const hint = $("#iHint");
  hint.className = "item-hint"; hint.textContent = "Reading the link…";
  try {
    const info = await api("POST", "/api/unfurl", { url });
    if (url !== safeUrl($("#iLink").value)) return; // link changed while we were reading
    const filled = [];
    if (info.name && !$("#iName").value.trim()) { $("#iName").value = info.name; filled.push("name"); }
    if (info.price && !$("#iPrice").value.trim()) { $("#iPrice").value = info.price.toFixed(2); filled.push("price"); }
    if (info.photo && !iPhotoData) { iPhotoData = info.photo; renderPhoto(); filled.push("photo"); }
    renderItemBudget();
    const other = info.store && itemCtx && !sameStore(info.store, itemCtx.plan.store) ? ` This link is from ${info.store}, not ${itemCtx.plan.store}.` : "";
    hint.className = "item-hint" + (filled.length ? " ok" : "");
    hint.textContent = (filled.length ? `Filled in the ${filled.join(", ").replace(/, ([^,]*)$/, " and $1")} from the link.` : "Couldn't find product details on that page. Add them yourself or paste a screenshot.") + other;
  } catch (err) {
    if (url !== safeUrl($("#iLink").value)) return;
    hint.className = "item-hint warn";
    hint.textContent = `${err.message} You can still fill it in yourself or paste a screenshot.`;
  }
}
$("#iLink").addEventListener("change", autofillFromLink);
$("#iLink").addEventListener("paste", () => setTimeout(autofillFromLink, 0));
$("#iLink").addEventListener("input", () => {
  renderOpenLink(); clearTimeout(unfurlTimer);
  if (!$("#iLink").value.trim()) { $("#iHint").textContent = ""; unfurlFor = ""; return; }
  unfurlTimer = setTimeout(autofillFromLink, 800); // typed links too, once you stop typing
});
$("#iPrice").addEventListener("input", renderItemBudget);
$("#budgetClose").addEventListener("click", closeBudget);
$("#budgetBackdrop").addEventListener("mousedown", e => { if (e.target.id === "budgetBackdrop") closeBudget(); });
$("#budgetSheet").addEventListener("submit", saveBudget);
$("#bAmount").addEventListener("input", () => { sizeBudget(); renderBudgetHint(); $("#bError").textContent = ""; });
$("#bClear").addEventListener("click", () => { $("#bAmount").value = ""; saveBudget(); });

/* ---------------- Follow-ups ---------------- */
// "Remind me to reach out about this order": set from the order sheet; on the day, only the person picked gets a
// notification (sent by the server at 9am), and one more the next business day if it isn't marked done. While one is
// overdue the button beside the Orders title turns into a strip.
const BD = globalThis.BusinessDays;
const CLOCK = (sz = 14, sw = 2.6) => `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="7.5"/><path d="M12 9.5V13l2.5 1.5M4.5 4.5 2.5 6.5M19.5 4.5l2 2"/></svg>`;
const CHECK = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>`;
const XMARK = `<svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>`;
const REPEAT = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 2l4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>`;
const FU_DAYS = [1, 2, 3, 5, 10];
const fuFor = id => followUps.find(f => f.order === id);
const orderById = id => orders.find(o => o.id === id);
const longDate = d => parse(d).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
// Overdue from the business day after the reminder went out: the same day as the second nudge.
const fuOverdueFrom = f => BD.nextBusinessDay(f.remindedOn && f.remindedOn > f.due ? f.remindedOn : f.due);
const fuState = f => TODAY >= fuOverdueFrom(f) ? "late" : TODAY >= f.due ? "due" : "soon";
const fuRank = { late: 0, due: 1, soon: 2 };
const openFollowUps = () => followUps.filter(f => orderById(f.order))
  .sort((a, b) => fuRank[fuState(a)] - fuRank[fuState(b)] || a.due.localeCompare(b.due));
const ago = d => { const n = days(d, TODAY); return n <= 1 ? "yesterday" : `${n} days ago`; };

function renderFollowUps() {
  const open = openFollowUps(), late = open.filter(f => fuState(f) === "late");
  $("#fuStrip").hidden = !late.length;
  $("#fuPill").hidden = !open.length || late.length > 0;
  if (late.length) {
    const first = orderById(late[0].order), others = open.length - late.length;
    $("#fuStripTitle").textContent = late.length === 1 ? `${first.store} follow-up is overdue` : `${late.length} follow-ups are overdue`;
    $("#fuStripSub").textContent = (late.length === 1 ? [late[0].by, `was due ${ago(late[0].due)}`] : [late.map(f => orderById(f.order).store).join(", ")])
      .concat(others ? [`+${others} more`] : []).join(" · ");
    $("#fuStrip").setAttribute("aria-label", `${$("#fuStripTitle").textContent}. Open follow-ups`);
  } else if (open.length) {
    const due = open.some(f => fuState(f) === "due");
    $("#fuPillN").textContent = open.length;
    $("#fuPill").classList.toggle("due", due);
    $("#fuPill").setAttribute("aria-label", `Follow up: ${open.length} open${due ? ", one due today" : ""}`);
  }
  if ($("#fuListBackdrop").classList.contains("open")) renderFuList();
}

function fuRow(f) {
  const o = orderById(f.order), st = fuState(f);
  const times = f.times || ["09:00"], at = `${fmtTime(times[0], true)}${times.length > 1 ? ` +${times.length - 1}` : ""}`;
  const when = (st === "late" ? `Overdue · was due ${short(f.due)}` : st === "due" ? (f.due === TODAY ? `Due today · ${at}` : `Due ${short(f.due)}`) : `${longDate(f.due)} · ${at}`)
    + (f.daily ? ` <span class="fu-rep-ic" title="Repeats every business day" aria-label="repeats every business day">${REPEAT}</span>` : "");
  return `
    <div class="fu" data-state="${st}" data-order="${f.order}">
      <button type="button" class="fu-main" data-act="edit" aria-label="Change the ${esc(o.store)} follow-up">${tile(o.store)}
        <span class="fu-info"><span class="fu-name">${esc(o.store)}</span>${f.note ? `<span class="fu-note">${esc(f.note)}</span>` : ""}
          <span class="fu-meta"><span class="fu-when">${CLOCK(12)}${when}</span>${avatar(f.by)}</span></span>
      </button>
      <button type="button" class="fu-done" data-act="done" aria-label="Done: followed up with ${esc(o.store)}" title="Done">${CHECK}</button>
    </div>`;
}
function renderFuList() {
  const list = openFollowUps();
  $("#fuListSub").textContent = list.length ? `${list.length} open · tap ✓ once you've reached out` : "Nothing to follow up on";
  $("#fuList").innerHTML = list.length ? list.map(fuRow).join("") : `<div class="fu-empty">No follow-ups right now.</div>`;
}
function openFuList() { renderFuList(); $("#fuListBackdrop").classList.add("open"); setTimeout(() => $("#fuListClose").focus(), 50); }
function closeFuList() { $("#fuListBackdrop").classList.remove("open"); }

// The order sheet's Follow up button: shows the reminder when there is one
// On every order already logged, whatever its status (not while adding a new one). Moving an order to Exchange, Kept or
// Failed still clears the follow-up it had, unless that save came from this button.
function renderFuAdd() {
  const b = $("#fuAddBtn");
  b.hidden = !editing;
  const f = editing && fuFor(editing.id);
  const label = f ? `Follow up ${longDate(f.due)}${f.note ? ": " + f.note : ""}` : "Set a follow-up";
  b.setAttribute("aria-label", label); b.title = label;
  b.classList.toggle("set", !!f);
}

// ---- the follow-up sheet
let fuCtx = null; // { order, f, base, by }
function openFollowUp(orderId) {
  const o = orderById(orderId); if (!o) return;
  const f = fuFor(orderId);
  // Count from the delivery date, or from today if it hasn't arrived (or arrived so long ago that even a day has passed)
  let base = o.status === "delivered" && o.resolved ? o.resolved : TODAY;
  if (BD.addBusinessDays(base, 1) < TODAY) base = TODAY;
  const me = remember("me");
  fuCtx = { order: o, f, base, by: f?.by || (me && PEOPLE[me] ? me : o.by), times: [...(f?.times || ["09:00"])], daily: !!f?.daily };
  $("#fuDaily").checked = fuCtx.daily;
  $("#fuTitle").textContent = `Follow up with ${o.store}`;
  $("#fuSub").textContent = `${money.format(o.amount)} · ${o.status === "delivered" && o.resolved ? `delivered ${longDate(o.resolved)}` : `${LABEL[o.status].toLowerCase()} · ordered ${longDate(o.date)}`}`;
  $("#fuDate").value = f?.due || BD.addBusinessDays(base, 3);
  $("#fuNote").value = f?.note || "";
  $("#fuSave").textContent = f ? "Save" : "Set reminder";
  $("#fuRemove").hidden = $("#fuDoneBtn").hidden = !f;
  $("#fuError").textContent = "";
  renderFuSheet();
  $("#fuBackdrop").classList.add("open");
  setTimeout(() => $("#fuNote").focus({ preventScroll: true }), 60);
}
function closeFollowUp() { $("#fuBackdrop").classList.remove("open"); fuCtx = null; }

function renderFuSheet() {
  if (!fuCtx) return;
  const { base, by } = fuCtx, d = $("#fuDate").value;
  $("#fuDays").innerHTML = FU_DAYS.map(n => `<button type="button" data-n="${n}" aria-label="${n} business day${n === 1 ? "" : "s"}" aria-pressed="${d === BD.addBusinessDays(base, n)}"><b>${n}</b><small>biz day${n === 1 ? "" : "s"}</small></button>`).join("");
  // Only a line when something needs saying: the day buttons and time chips already say when it goes out
  const hint = $("#fuHint"); hint.className = "resolve-hint";
  if (!d) hint.textContent = "Pick the day to be reminded.";
  else if (d < TODAY) { hint.className = "resolve-hint bad"; hint.textContent = "That day has passed, so the reminder goes out right away."; }
  else hint.textContent = "";
  renderFuTimes();
  $("#fuPeople").innerHTML = Object.keys(PEOPLE).map(p =>
    `<button type="button" class="person" data-p="${esc(p)}" aria-pressed="${by === p}" aria-label="${esc(p)}" title="${esc(p)}">${avatar(p)}</button>`).join("");
  $("#fuByName").textContent = "· " + by;
  // Point out when this phone is the one that should get it but notifications aren't on here
  const mine = !remember("me") || remember("me") === by;
  $("#fuWho").innerHTML = `Only ${esc(by)}'s phone gets the reminder. Everyone can see it on Orders.` +
    (mine && !push.on ? ` <button type="button" class="fu-who-on" id="fuPushOn">Turn on notifications on this device</button>` : "");
}

async function saveFollowUp(e) {
  e.preventDefault();
  const { order, f, by } = fuCtx, due = $("#fuDate").value;
  if (!due) { $("#fuError").textContent = "Pick the day to be reminded."; $("#fuDate").focus(); return; }
  let tz = "UTC"; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch (err) {}
  const btn = $("#fuSave"); btn.disabled = true;
  try { await api("PUT", `/api/orders/${order.id}/follow-up`, { due, note: $("#fuNote").value.trim(), by, tz, times: fuCtx.times, daily: fuCtx.daily }); }
  catch (err) { $("#fuError").textContent = err.message; return; }
  finally { btn.disabled = false; }
  closeFollowUp(); await refresh();
  toast(f ? `${order.store} follow-up saved` : `Reminder set for ${longDate(due)}`);
}
async function finishFollowUp(orderId, removed) {
  const o = orderById(orderId);
  await run(() => api("DELETE", `/api/orders/${orderId}/follow-up`));
  await refresh();
  toast(removed ? `${o.store} follow-up removed` : `${o.store} follow-up done`);
}

/* ---------------- Recently Deleted ---------------- */
// A deleted order is hidden everywhere but kept for 30 days (server/trash.js). Undo (the toast) and Restore (this
// sheet) both bring it back whole. Anyone can restore for now; Phase 1B can make it the owner's (server/access.js).
function renderTrashLink() {
  $("#trashWrap").hidden = !DELETED_N;
  $("#trashLink").textContent = `Recently Deleted · ${DELETED_N}`;
}
async function restoreOrder(orderId, store) {
  try {
    const r = await run(() => api("POST", `/api/orders/${orderId}/restore`));
    await refresh();
    toast(r.restored ? `${store} order restored` : `${store} order is already back`);
    return true;
  } catch (err) { await refresh().catch(() => {}); return false; } // the reason is already showing
}
const leftLabel = until => { const n = Math.max(1, Math.ceil((until - (Date.now() + SERVER_SKEW)) / 864e5)); return `${n} day${n === 1 ? "" : "s"} left`; };
const deletedAgo = at => {
  const n = Math.floor((Date.now() + SERVER_SKEW - at) / 864e5);
  return n < 1 ? "today" : n === 1 ? "yesterday" : `${n} days ago`;
};
function trashRow(o) {
  return `
    <div class="tr-row" data-id="${o.id}" data-store="${esc(o.store)}">
      ${tile(o.store)}
      <span class="tr-info"><span class="tr-name">${esc(o.store)}</span>
        <span class="tr-meta">${money.format(o.amount)} · ${md(o.date)} · ${esc(o.by)}</span>
        <span class="tr-left">Deleted ${deletedAgo(o.deletedAt)}${o.deletedBy ? ` by ${esc(o.deletedBy)}` : ""} · ${leftLabel(o.until)}</span></span>
      ${o.canRestore === false ? `<span class="tr-who">${esc(o.deletedBy || "Someone")} or the owner can restore</span>`
        : `<button type="button" class="btn btn-ghost tr-restore" data-act="restore" aria-label="Restore the ${esc(o.store)} order">Restore</button>`}
    </div>`;
}
async function renderTrash() {
  const { orders: list, keepDays } = await api("GET", "/api/orders/deleted");
  $("#trashSub").textContent = list.length ? `${list.length} order${list.length === 1 ? "" : "s"} · kept for ${keepDays} days` : "Nothing here";
  $("#trashList").innerHTML = list.length ? list.map(trashRow).join("") : `<div class="fu-empty">No deleted orders.</div>`;
  return list.length;
}
function openTrash() {
  $("#trashSub").textContent = ""; $("#trashList").innerHTML = `<div class="fu-empty">Loading…</div>`;
  $("#trashBackdrop").classList.add("open"); setTimeout(() => $("#trashClose").focus(), 50);
  run(renderTrash).catch(() => { $("#trashList").innerHTML = `<div class="fu-empty">Couldn't load Recently Deleted.</div>`; });
}
function closeTrash() { $("#trashBackdrop").classList.remove("open"); }
$("#trashLink").addEventListener("click", openTrash);
$("#trashClose").addEventListener("click", closeTrash);
$("#trashBackdrop").addEventListener("mousedown", e => { if (e.target.id === "trashBackdrop") closeTrash(); });
$("#trashList").addEventListener("click", async e => {
  const b = e.target.closest("[data-act=restore]"); if (!b || b.disabled) return;
  const r = b.closest(".tr-row"); b.disabled = true;
  await restoreOrder(+r.dataset.id, r.dataset.store);
  const left = await renderTrash().catch(() => 0);
  if (!left) closeTrash();
});

$("#fuPill").addEventListener("click", openFuList);
$("#fuStrip").addEventListener("click", openFuList);
$("#fuListClose").addEventListener("click", closeFuList);
$("#fuListBackdrop").addEventListener("mousedown", e => { if (e.target.id === "fuListBackdrop") closeFuList(); });
$("#fuList").addEventListener("click", e => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  const orderId = +b.closest(".fu").dataset.order;
  if (b.dataset.act === "edit") { closeFuList(); openFollowUp(orderId); }
  else if (b.dataset.act === "done") {
    b.disabled = true;
    finishFollowUp(orderId).then(() => { if (!openFollowUps().length) closeFuList(); }).catch(() => { b.disabled = false; });
  }
});
$("#ntBtn").addEventListener("click", () => {
  const open = $("#ntBox").hidden; showNote(open);
  if (open) { sizeNote(); $("#fNote").focus({ preventScroll: true }); $("#sheet .sheet-foot").scrollIntoView({ block: "end" }); }
});
$("#fNote").addEventListener("input", () => { showNote(true); sizeNote(); $("#sheet .sheet-foot").scrollIntoView({ block: "nearest" }); }); // a growing note keeps Save in view
$("#fuAddBtn").addEventListener("click", () => save(null, { followUp: true }));
$("#fuClose").addEventListener("click", closeFollowUp);
$("#fuBackdrop").addEventListener("mousedown", e => { if (e.target.id === "fuBackdrop") closeFollowUp(); });
$("#fuSheet").addEventListener("submit", saveFollowUp);
$("#fuDays").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b || !fuCtx) return;
  $("#fuDate").value = BD.addBusinessDays(fuCtx.base, +b.dataset.n); $("#fuError").textContent = ""; renderFuSheet();
});
$("#fuDate").addEventListener("input", () => { $("#fuError").textContent = ""; renderFuSheet(); });
$("#fuPeople").addEventListener("click", e => { const b = e.target.closest("button"); if (b && fuCtx) { fuCtx.by = b.dataset.p; renderFuSheet(); } });
$("#fuWho").addEventListener("click", e => { if (e.target.closest("#fuPushOn")) openPush(); });
// Reminder times: 1 to 4 a day. "+ Add time" is the phone's own time picker; while it's open, turning the wheel
// changes the one time being added rather than adding one per turn.
const FU_MAX_TIMES = 4;
const fmtTime = (t, brief) => {
  const [h, m] = t.split(":").map(Number), h12 = h % 12 || 12, ap = h < 12 ? "AM" : "PM";
  return brief && !m ? `${h12} ${ap}` : `${h12}:${String(m).padStart(2, "0")} ${ap}`;
};
let fuDraft = null;
function renderFuTimes() {
  if (!fuCtx) return;
  const { times } = fuCtx;
  $("#fuTimeChips").innerHTML = times.map(t => `<span class="fu-time">${fmtTime(t)}${times.length > 1
    ? `<button type="button" class="fu-x" data-t="${t}" aria-label="Remove ${fmtTime(t)}">${XMARK}</button>` : ""}</span>`).join("");
  if (document.activeElement !== $("#fuTimeIn")) $("#fuTimeAdd").hidden = times.length >= FU_MAX_TIMES;
}
$("#fuTimeChips").addEventListener("click", e => {
  const b = e.target.closest("[data-t]"); if (!b || !fuCtx || fuCtx.times.length < 2) return;
  fuCtx.times = fuCtx.times.filter(t => t !== b.dataset.t); renderFuTimes();
});
$("#fuTimeAdd").addEventListener("click", () => { try { $("#fuTimeIn").showPicker?.(); } catch (e) {} });
$("#fuTimeIn").addEventListener("focus", () => { fuDraft = null; });
$("#fuTimeIn").addEventListener("change", e => {
  const t = e.target.value; if (!fuCtx || !/^\d{2}:\d{2}$/.test(t)) return;
  let list = fuCtx.times.filter(x => x !== fuDraft);
  if (!list.includes(t)) { if (list.length >= FU_MAX_TIMES) return; list = [...list, t].sort(); fuDraft = t; }
  else fuDraft = null;
  fuCtx.times = list; renderFuTimes();
});
$("#fuTimeIn").addEventListener("blur", e => { fuDraft = null; e.target.value = ""; renderFuTimes(); });
$("#fuDaily").addEventListener("change", e => { if (fuCtx) fuCtx.daily = e.target.checked; });
$("#fuDoneBtn").addEventListener("click", () => {
  const { order } = fuCtx || {}; if (!order) return;
  closeFollowUp(); finishFollowUp(order.id).catch(() => {});
});
$("#fuRemove").addEventListener("click", () => {
  const { order } = fuCtx || {}; if (!order) return;
  askConfirm({ store: order.store, title: "Remove this follow-up?", html: `No reminder will be sent about ${esc(order.store)}.`, ok: "Remove",
    onOk: () => { closeFollowUp(); finishFollowUp(order.id, true).catch(() => {}); } });
});

/* ---------------- Updates: what everyone else changed since this device last looked ---------------- */
// The server keeps 30 days of who did what. Each device remembers when it last looked (on the server's clock) and
// counts what's newer, leaving out its own changes; the first time, it starts 3 days back. Closing the list marks
// it all seen. Follow-ups show only on the devices of the person they're for.
const UP_KEY = "updatesSeen";
const upUI = { all: false, first: false };
function upSeen() {
  let v = Number(remember(UP_KEY));
  if (!v) { v = SERVER_NOW - 3 * 864e5; remember(UP_KEY, String(v)); upUI.first = true; }
  return v;
}
const PULSE = (sz = 15) => `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h4l3-7 4 14 3-7h4"/></svg>`;
const UP_ICON = {
  status: `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 5 4.5 9-10"/></svg>`,
  order: `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`,
  store: `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7h12l-1 13H7L6 7Z"/></svg>`,
  next: `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>`,
  follow: `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="7.5"/><path d="M12 9.5V13"/></svg>`,
};
const SINCE = { ordered: "ordering", shipped: "shipping", delivered: "delivery", exchange: "the exchange", credited: "it was kept", failed: "it was returned" };

// Everything this device should see, with stores added to someone's Up Next in one go folded into one line
function updateList() {
  const me = remember("me");
  const ok = a => {
    if (me && a.by === me) return false;
    if (a.k === "follow") return a.for === me && !!orderById(a.order);
    if (a.k === "order") return !!orderById(a.order);
    if (a.k === "status") return !!orderById(a.order)?.steps?.some(x => x.id === a.step);
    if (a.k === "store") return !!a.store;
    if (a.k === "next") return !!a.planStore;
    return false;
  };
  const out = [];
  for (const a of activity.filter(ok)) {
    const last = out[out.length - 1];
    if (a.k === "next" && last?.k === "next" && last.by === a.by && last.planFor === a.planFor && last.at - a.at < 15 * 60e3) {
      last.stores.unshift(a.planStore); last.plans.unshift(a.plan); last.ids.push(a.id);
    } else if (a.k === "store" && last?.k === "store" && last.by === a.by && last.at - a.at < 15 * 60e3) {
      last.stores.unshift(a.store); last.cats.add(a.cat); last.ids.push(a.id);
    } else out.push({ ...a, stores: a.k === "next" ? [a.planStore] : a.k === "store" ? [a.store] : null, cats: a.k === "store" ? new Set([a.cat]) : null,
      plans: a.k === "next" ? [a.plan] : null, ids: [a.id] });
  }
  return out;
}

function renderUpdates() {
  const list = updateList(), seen = upSeen(), fresh = list.filter(u => u.at > seen);
  $("#upPill").hidden = !fresh.length;
  $("#upPillN").textContent = fresh.length;
  $("#upPill").setAttribute("aria-label", `Updates: ${fresh.length} new`);
  if ($("#upBackdrop").classList.contains("open")) renderUpList(list, seen, fresh);
}

const clock = t => new Date(t).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
function dayOf(t) {
  const d = new Date(t); d.setHours(0, 0, 0, 0);
  const n = Math.round((today - d) / 864e5);
  return n <= 0 ? "Today" : n === 1 ? "Yesterday" : n < 7 ? d.toLocaleDateString("en-US", { weekday: "long" }) : d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}
function whenOf(t) {
  if (dayOf(t) !== "Today") return clock(t);
  const m = Math.round((SERVER_NOW - t) / 60e3);
  return m < 1 ? "Just now" : m < 60 ? `${m}m ago` : `${Math.round(m / 60)}h ago`;
}
function sinceWhen(t) {
  const d = dayOf(t);
  return d === "Today" ? `today at ${clock(t)}` : d === "Yesterday" ? `yesterday at ${clock(t)}` : `${d.split(",")[0].slice(0, 3)} at ${clock(t)}`;
}
const andList = l => l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`;
const upPill = st => `<span class="pill" data-s="${st}">${LABEL[st]}</span>`;

function upRow(u, isNew) {
  const who = u.by || "Someone", o = u.order && orderById(u.order);
  let kind = `data-k="${u.k}"`, text = "", sub = "";
  if (u.k === "status") {
    const steps = stepsOf(o), i = steps.findIndex(x => x.id === u.step), x = steps[i], prev = steps[i - 1];
    kind = `data-s="${x.s}"`;
    text = `marked <b>${esc(o.store)}</b> ${upPill(x.s)}${x.r ? ` ${stars(x.r, 11)}` : ""}`;
    const d = x.on && prev?.on ? days(prev.on, x.on) : null;
    sub = [d === null ? "" : d === 0 ? `Same day as ${SINCE[prev.s]}` : `${dlabel(d)} after ${SINCE[prev.s]}`, money.format(o.amount)].filter(Boolean).join(" · ");
  } else if (u.k === "order") {
    // the status it was added with
    const st = stepsOf(o).filter(x => !x.at || x.at <= u.at + 60e3).at(-1)?.s || o.status;
    kind = `data-s="${st}"`;
    text = `added an order from <b>${esc(o.store)}</b> ${upPill(st)}`;
    sub = money.format(o.amount) + (o.by !== u.by ? ` · for ${esc(o.by)}` : "");
  } else if (u.k === "store") {
    text = `added ${andList(u.stores.map(x => `<b>${esc(x)}</b>`))} to the store list`;
    sub = u.stores.length > 1 ? `${u.stores.length} stores` : esc(u.cat || "");
  } else if (u.k === "next") {
    const whose = u.planFor === u.by ? "their" : `${esc(u.planFor)}'s`;
    text = `added ${andList(u.stores.map(x => `<b>${esc(x)}</b>`))} to ${whose} Up Next`;
    sub = u.stores.length > 1 ? `${u.stores.length} stores` : "Up Next";
  } else if (u.k === "follow") {
    const f = fuFor(u.order);
    text = `set a follow-up for <b>you</b> on <b>${esc(o.store)}</b>`;
    sub = f ? `Reminds you ${longDate(f.due)}` : "Done";
  }
  return `<button type="button" class="up${isNew ? " up-new" : ""}" data-i="${u.ids[0]}">
      <span class="up-who">${u.by && PEOPLE[u.by] ? avatar(u.by) : `<span class="av" style="--h:0;background:var(--fill)">?</span>`}<span class="up-k" ${kind}>${UP_ICON[u.k]}</span></span>
      <span class="up-t"><b>${esc(who)}</b> ${text}${sub ? `<span class="up-sub">${sub}</span>` : ""}</span>
      <span class="up-when">${whenOf(u.at)}</span></button>`;
}

function renderUpList(list = updateList(), seen = upSeen(), fresh = list.filter(u => u.at > seen)) {
  const shown = upUI.all ? list : fresh;
  $("#upSub").textContent = upUI.all ? `The last 30 days · ${list.length} change${list.length === 1 ? "" : "s"}`
    : fresh.length ? `${fresh.length} change${fresh.length === 1 ? "" : "s"} ${upUI.first ? "in the last 3 days" : `since you were last here, ${sinceWhen(seen)}`}` : "Nothing new";
  let day = "";
  $("#upList").innerHTML = shown.length ? shown.map(u => {
    const d = dayOf(u.at), h = d !== day ? `<div class="up-day">${d}</div>` : ""; day = d;
    return h + upRow(u, u.at > seen);
  }).join("") : `<div class="fu-empty">Nothing in the last 30 days.</div>`;
  $("#upEarlier").hidden = upUI.all || list.length === fresh.length;
}
function openUpdates() {
  upUI.all = false;
  renderUpList();
  $("#upBackdrop").classList.add("open");
  $("#upList").scrollTop = 0;
  setTimeout(() => $("#upClose").focus(), 50);
}
function closeUpdates() {
  if (!$("#upBackdrop").classList.contains("open")) return;
  $("#upBackdrop").classList.remove("open");
  remember(UP_KEY, String(Math.max(upSeen(), SERVER_NOW))); upUI.first = false;
  renderUpdates();
}
$("#upPill").addEventListener("click", openUpdates);
$("#upClose").addEventListener("click", closeUpdates);
$("#upBackdrop").addEventListener("mousedown", e => { if (e.target.id === "upBackdrop") closeUpdates(); });
$("#upEarlier").addEventListener("click", () => { upUI.all = true; renderUpList(); });
$("#upList").addEventListener("click", e => {
  const b = e.target.closest(".up"); if (!b) return;
  const u = updateList().find(x => x.ids.includes(+b.dataset.i)); if (!u) return;
  closeUpdates();
  if (u.k === "store") { setView("stores"); if (u.stores.length === 1) openStore(u.store); }
  else if (u.k === "next") { setView("next"); if (u.plans.length === 1 && plans.some(p => p.id === u.plans[0])) openStoreSheet(u.plans[0]); }
  else { setView("orders"); openSheet(u.order); }
});

/* ---------------- Who's using this device ---------------- */
// Asked once, the first time a device with no name picked saves a change, so Updates can say who did it (and this
// device stops being told about its own changes). The same name as in the logo's settings, where it can be changed.
let whoWait = null, whoDone = null;
function askWho() {
  if (ME) return Promise.resolve();
  if (whoWait) return whoWait;
  $("#whoPick").innerHTML = Object.keys(PEOPLE).map(p => `<button type="button" class="who-p" data-p="${esc(p)}">${avatar(p)}<span>${esc(p)}</span></button>`).join("");
  $("#whoBg").classList.add("open");
  setTimeout(() => $("#whoPick button")?.focus(), 50);
  return whoWait = new Promise(res => { whoDone = res; });
}
$("#whoPick").addEventListener("click", e => {
  const b = e.target.closest("[data-p]"); if (!b) return;
  remember("me", b.dataset.p); push.me = b.dataset.p;
  $("#whoBg").classList.remove("open");
  const done = whoDone; whoWait = whoDone = null;
  savePushPrefs(); renderPlans(); renderUpdates();
  done();
});

/* ---------------- Push notifications ---------------- */
// Each device chooses for itself. The server keeps the choices with the device's subscription.
const IS_IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const IS_PHONE = IS_IOS || /Android|Mobi/i.test(navigator.userAgent) || matchMedia("(hover: none) and (pointer: coarse)").matches;
const IS_STANDALONE = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const PUSH_OK = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && window.isSecureContext;
const PUSH_ORDER = ["new", "shipped", "delivered", "exchange", "credited", "failed", "store", "stale"];
const DEVICE_TZ = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || null; } catch { return null; } })();
const push = { on: false, sub: null, events: null, catalog: null, me: null, busy: false };

const swReady = PUSH_OK ? navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready) : null;
const b64bytes = k => { const r = atob(k.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - k.length % 4) % 4)); return Uint8Array.from(r, c => c.charCodeAt(0)); };

async function pushCatalog() {
  if (!push.catalog) push.catalog = await api("GET", "/api/push/key");
  return push.catalog;
}
// Find out whether this device is already subscribed, and with which choices.
async function pushRefresh() {
  const cat = await pushCatalog();
  push.me = ME?.name || remember("me") || null;
  push.on = false; push.sub = null;
  if (PUSH_OK && Notification.permission === "granted") {
    push.sub = await (await swReady).pushManager.getSubscription();
    if (push.sub) {
      const found = await api("POST", "/api/push/subscription/find", { endpoint: push.sub.endpoint });
      if (found.on) {
        push.on = true; push.events = found.events;
        // Turned on before signing in: it becomes this signed-in device's (and stops if the device is signed out)
        if (ME && !found.linked) savePushPrefs();
        if (!ME && found.person && PEOPLE[found.person]) { push.me = found.person; if (!remember("me")) { remember("me", found.person); renderPlans(); renderUpdates(); } }
        // Stuck-order notifications wait for the morning here: keep the server's copy of this device's time zone current
        if (DEVICE_TZ && found.tz !== DEVICE_TZ) savePushPrefs();
      }
    }
  }
  if (!push.events) push.events = [...cat.defaults];
  renderBell();
}
// One-time card on Orders inviting this device to turn notifications on. Gone for good once either button is
// tapped or notifications are on. (An iPhone Home Screen app keeps its own storage, so it gets asked once more there.)
const cardAnswered = () => remember("pushCard") === "done" || /(^|;\s*)push_card=done/.test(document.cookie);
function answerPushCard() {
  remember("pushCard", "done");
  api("POST", "/api/push/card").catch(() => {});
  renderPushCard();
}
function renderPushCard() {
  if (push.on && !cardAnswered()) answerPushCard();
  // Phones and tablets only (computers can still turn them on from the logo), and only where notifications can work.
  const canAsk = IS_PHONE && (PUSH_OK || IS_IOS);
  $("#pushCard").hidden = !canAsk || cardAnswered() || push.on;
}
function renderBell() { renderPushCard(); }

function renderPush() {
  const body = $("#pushBody");
  // Who this device belongs to: always here, since Updates uses it too (even where notifications can't work).
  // Signed in, it's whoever is signed in (the Account section above).
  const who = ME ? `<div class="flabel">Notifications</div>` : `
    <div class="flabel">This device belongs to<span class="by-name">${push.me ? `· ${esc(push.me)}` : ""}</span></div>
    <div class="people" id="pushPeople">${Object.keys(PEOPLE).map(p =>
      `<button type="button" class="person" data-p="${esc(p)}" aria-pressed="${push.me === p}" aria-label="${esc(p)}" title="${esc(p)}">${avatar(p)}</button>`).join("")}</div>
    <p class="push-hint">Your own changes won't show in Updates or notify you.</p>`;
  if (!PUSH_OK) {
    body.innerHTML = who + (IS_IOS && !IS_STANDALONE
      ? `<div class="push-note"><strong>First, add Store Lists to your Home Screen</strong>
           <p>iPhones only allow notifications from apps on the Home Screen.</p>
           <ol class="push-steps">
             <li>In Safari, tap the <b>Share</b> button <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11v9h12v-9"/></svg></li>
             <li>Tap <b>Add to Home Screen</b></li>
             <li>Open Store Lists from the new icon and tap the logo in the top-left</li>
           </ol></div>`
      : `<div class="push-note"><strong>This browser can't show notifications</strong>
           <p>Try opening Store Lists in Chrome, Safari or Edge${IS_IOS ? ", or update your iPhone to the latest iOS" : ""}.</p></div>`);
    return;
  }
  if (Notification.permission === "denied") {
    body.innerHTML = who + `<div class="push-note"><strong>Notifications are blocked</strong>
      <p>${IS_IOS ? "Open your iPhone's <b>Settings → Notifications → Store Lists</b> and turn on Allow Notifications."
        : "Allow notifications for this site in your browser's site settings, then come back here."}</p></div>`;
    return;
  }
  const cat = push.catalog;
  body.innerHTML = who + `
    <div class="flabel">Notify me about</div>
    <div class="fgroup" id="pushEvents">${PUSH_ORDER.filter(k => cat.events[k]).map(k => `
      <label class="frow push-row${cat.events[k].hint ? " has-hint" : ""}"><span><i class="push-dot" data-k="${k}"${STATUSES.includes(k) ? ` data-s="${k}"` : ""}></i><span>${esc(cat.events[k].label)}${cat.events[k].hint ? `<small class="push-row-hint">${esc(cat.events[k].hint)}</small>` : ""}</span></span>
        <input type="checkbox" class="switch" role="switch" data-k="${k}" ${push.events.includes(k) ? "checked" : ""}></label>`).join("")}
    </div>
    <p class="add-error" id="pushError" role="alert"></p>
    <div class="sheet-foot">
      ${push.on
        ? `<button type="button" class="btn btn-danger" id="pushOff">Turn off</button>
           <button type="button" class="btn btn-ghost push-test" id="pushTest">Send a test</button>`
        : `<button type="button" class="btn btn-primary" id="pushOn">Turn on notifications</button>`}
    </div>`;
}

async function openPush() {
  renderAcct(); window.Extras?.settings();
  $("#pushBody").innerHTML = `<p class="push-hint">Loading…</p>`;
  $("#pushBackdrop").classList.add("open");
  try { await pushRefresh(); } catch (err) { $("#pushBody").innerHTML = `<p class="add-error">${esc(err.message)}</p>`; return; }
  renderPush();
}
function closePush() { $("#pushBackdrop").classList.remove("open"); }
const pushError = msg => { const el = $("#pushError"); if (el) el.textContent = msg || ""; };

async function savePushPrefs() {
  if (!push.on || !push.sub) return;
  try { await api("PUT", "/api/push/subscription", { subscription: push.sub.toJSON(), person: push.me, events: push.events, tz: DEVICE_TZ }); pushError(""); }
  catch (err) { pushError(err.message); }
}

async function pushTurnOn() {
  if (push.busy) return;
  if (!push.me) { pushError("First, pick who this device belongs to."); return; }
  push.busy = true; $("#pushOn").disabled = true; pushError("");
  try {
    // Must be the first thing after the tap, or iPhones won't show the permission prompt.
    const perm = await Notification.requestPermission();
    if (perm !== "granted") { renderPush(); if (perm === "default") pushError("Notifications weren't allowed. Tap the button to try again."); return; }
    const reg = await swReady;
    const { key } = await pushCatalog();
    push.sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64bytes(key) });
    remember("me", push.me);
    await api("PUT", "/api/push/subscription", { subscription: push.sub.toJSON(), person: push.me, events: push.events, tz: DEVICE_TZ });
    push.on = true; renderBell(); renderPush();
    toast("Notifications are on");
  } catch (err) {
    renderPush();
    pushError(err.message && !/push service/i.test(err.message) ? err.message : "Couldn't turn on notifications on this device. Try again in a moment.");
  } finally { push.busy = false; const b = $("#pushOn"); if (b) b.disabled = false; }
}

async function pushTurnOff() {
  const sub = push.sub;
  try {
    if (sub) { await api("DELETE", "/api/push/subscription", { endpoint: sub.endpoint }); await sub.unsubscribe().catch(() => {}); }
    push.on = false; push.sub = null; renderBell(); renderPush(); toast("Notifications are off");
  } catch (err) { pushError(err.message); }
}

async function pushTest() {
  const b = $("#pushTest"); b.disabled = true;
  try { await api("POST", "/api/push/test", { endpoint: push.sub.endpoint }); toast("Test sent. It should arrive in a few seconds"); }
  catch (err) { pushError(err.message); }
  finally { b.disabled = false; }
}

/* ---------------- Account: sign-in, devices, Manage Store (server/auth.js, ACCESS.md) ---------------- */
const acct = { panel: null, code: null, devices: null, busy: false };
const seenAgo = t => {
  const m = Math.round((Date.now() + SERVER_SKEW - t) / 60e3);
  return m < 2 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : m < 2880 ? "yesterday" : `${Math.round(m / 1440)} days ago`;
};
const VIA = { invite: "invitation", code: "code", recovery: "owner recovery" };
function renderAcct() {
  const box = $("#acctBody");
  if (!ME) {
    box.innerHTML = `<div class="push-note acct-out"><strong>Not signed in on this device</strong>
      <p>Open your invitation link, or <a href="/join">enter a 6-digit code</a> from a device where you're signed in.${PRIVATE ? "" : " Until the store requires sign-in, everything still works without it."}</p></div>`;
    return;
  }
  const owner = ME.role === "owner";
  let panel = "";
  if (acct.panel === "code") {
    panel = acct.code
      ? `<div class="push-note acct-code"><strong>Your code</strong><div class="acct-digits num">${acct.code.code.slice(0, 3)} ${acct.code.code.slice(3)}</div>
          <p>On the other device (or the Home Screen app), open Store Lists and enter this code. It works once, for 10 minutes.</p></div>`
      : `<p class="push-hint">Making a code…</p>`;
  } else if (acct.panel === "devices") {
    panel = acct.devices ? `<div class="fgroup acct-devs">${acct.devices.map(d => `
        <div class="frow acct-dev"><span><b>${esc(d.label)}</b>${d.current ? `<i class="acct-tag">This device</i>` : ""}<small>Added ${new Date(d.added).toLocaleDateString("en-US", { month: "short", day: "numeric" })} · active ${seenAgo(d.seen)}</small></span>
          <button type="button" class="btn btn-ghost acct-so" data-dev="${d.id}">Sign out</button></div>`).join("")}</div>
        <div class="acct-actions">${acct.devices.length > 1 ? `<button type="button" class="btn btn-ghost" data-scope="others">Sign out everywhere else</button>` : ""}
          ${owner ? "" : `<button type="button" class="btn btn-danger" data-scope="all">Sign out everywhere</button>`}</div>`
      : `<p class="push-hint">Loading…</p>`;
  }
  box.innerHTML = `
    <div class="flabel">Signed in</div>
    <div class="fgroup">
      <div class="frow acct-me">${avatar(ME.name)}<span><b>${esc(ME.name)}</b><small>${owner ? "Store owner · " : ""}this device: ${esc(ME.device)}</small></span></div>
      ${owner ? `<button type="button" class="frow acct-row" id="acctManage"><span>Manage Store</span>${CHEV}</button>` : ""}
      <button type="button" class="frow acct-row" id="acctCode" aria-expanded="${acct.panel === "code"}"><span>Add a device</span>${CHEV}</button>
      <button type="button" class="frow acct-row" id="acctDevs" aria-expanded="${acct.panel === "devices"}"><span>Your devices</span>${CHEV}</button>
    </div>
    ${panel}
    <p class="add-error" id="acctError" role="alert"></p>`;
}
const acctError = msg => { const el = $("#acctError"); if (el) el.textContent = msg || ""; };
async function acctToggle(which) {
  acct.panel = acct.panel === which ? null : which;
  acct.code = null; acct.devices = null; renderAcct();
  try {
    if (acct.panel === "code") acct.code = await api("POST", "/api/auth/code");
    if (acct.panel === "devices") acct.devices = (await api("GET", "/api/auth/devices")).devices;
    renderAcct();
  } catch (err) { acct.panel = null; renderAcct(); acctError(err.message); }
}
async function acctSignOut(body, devId) {
  const all = body?.scope === "all" || (devId && acct.devices?.find(d => d.id === devId)?.current);
  try {
    if (devId) await api("POST", `/api/auth/devices/${devId}/revoke`);
    else await api("POST", "/api/auth/signout", body);
    if (all) { location.replace(PRIVATE ? "/" : "/join"); return; }
    acct.devices = (await api("GET", "/api/auth/devices")).devices; renderAcct();
    toast("Signed out");
  } catch (err) { acctError(err.message); }
}
$("#acctBody").addEventListener("click", e => {
  if (e.target.closest("#acctManage")) return openManage();
  if (e.target.closest("#acctCode")) return acctToggle("code");
  if (e.target.closest("#acctDevs")) return acctToggle("devices");
  const so = e.target.closest("[data-dev]");
  if (so) return acctSignOut(null, +so.dataset.dev);
  const sc = e.target.closest("[data-scope]");
  if (sc) {
    const everywhere = sc.dataset.scope === "all";
    askConfirm({ store: "", title: everywhere ? "Sign out everywhere?" : "Sign out your other devices?", ok: "Sign out",
      html: everywhere ? "Every device you're signed in on, this one too. To get back in, ask the store owner for a new invitation."
        : "Every device you're signed in on except this one. You can add them again with a code.",
      onOk: () => acctSignOut({ scope: sc.dataset.scope }) });

  }
});

// Manage Store (the owner's): manage.js loads the first time it's opened. The server allows its routes to the owner only.
let manageLoad = null;
function openManage() {
  closePush();
  manageLoad ||= new Promise((res, rej) => {
    const sc = document.createElement("script");
    sc.src = document.querySelector('meta[name="manage-js"]').content;
    sc.onload = res; sc.onerror = () => { manageLoad = null; rej(new Error("Couldn't open Manage Store. Check your connection.")); };
    document.head.append(sc);
  });
  manageLoad.then(() => window.Manage.open()).catch(err => toast(err.message, "error"));
}

$("#brandBtn").addEventListener("click", openPush);
$("#pushCardOn").addEventListener("click", () => { answerPushCard(); openPush(); });
$("#pushCardLater").addEventListener("click", () => { answerPushCard(); toast("You can turn notifications on any time by tapping the logo"); });
$("#pushClose").addEventListener("click", closePush);
$("#pushBackdrop").addEventListener("mousedown", e => { if (e.target.id === "pushBackdrop") closePush(); });
$("#pushBody").addEventListener("click", e => {
  const person = e.target.closest("#pushPeople button");
  if (person) { push.me = person.dataset.p; remember("me", push.me); pushError(""); renderPush(); savePushPrefs(); renderPlans(); renderUpdates(); refresh().then(() => window.Extras?.settings()).catch(() => {}); return; }
  if (e.target.closest("#pushOn")) pushTurnOn();
  else if (e.target.closest("#pushOff")) pushTurnOff();
  else if (e.target.closest("#pushTest")) pushTest();
});
$("#pushBody").addEventListener("change", e => {
  const sw = e.target.closest(".switch"); if (!sw) return;
  push.events = PUSH_ORDER.filter(k => k === sw.dataset.k ? sw.checked : push.events.includes(k));
  savePushPrefs();
});
document.addEventListener("keydown", e => { if (e.key === "Escape" && $("#pushBackdrop").classList.contains("open") && !$("#confirmBg").classList.contains("open")) closePush(); });

// Tapping a notification opens the order or store it's about (?order=12 or ?store=Nike).
function openFromLink(href) {
  const u = new URL(href, location.href);
  const pkg = Number(u.searchParams.get("package"));
  const orderId = Number(u.searchParams.get("order")), store = u.searchParams.get("store"), who = u.searchParams.get("person");
  // a Wrapped link (its notification) opens it while it's on; after it ends it's just the site
  if (u.searchParams.has("wrapped")) wrFromLink(u.searchParams.get("wrapped"), u.searchParams.get("person"));
  else if (pkg) window.Extras?.openLink(pkg);
  else if (orderId && orders.some(o => o.id === orderId)) { setView("orders"); openSheet(orderId); }
  else if (who && PEOPLE[who]) openPerson(who);
  else if (store) { setView("stores"); openStore(store); }
  else if (u.searchParams.get("view") === "stores") setView("stores");
  else if (u.searchParams.get("view") === "squad") Squad.go("squad"); // the Store Lists 2.0 announcement
  // the New Year's notification: the celebration plays if this device hasn't seen it (never again if it has)
  if (u.searchParams.has("newyear")) document.dispatchEvent(new CustomEvent("newyearlink"));
  if (u.search && location.search) history.replaceState(history.state, "", location.pathname + location.hash);
}
if (PUSH_OK) navigator.serviceWorker.addEventListener("message", e => {
  if (e.data?.type === "open") refresh().catch(() => {}).then(() => openFromLink(e.data.url));
});

/* ---------------- Store Wrapped (a limited-time event: see WRAPPED.md) ----------------
   While it's on, the server puts its settings in the page (#wrappedConfig): the year, when it ends, its files.
   Without that there is no Wrapped anywhere: nothing below draws or loads anything.
   On: a banner on Orders until this device first opens Wrapped (from the banner, a notification or a profile),
   then a small icon in the bar instead; a row in everyone's profile. No popup.
   At the moment it ends (on the server's clock, so a wrong phone clock can't keep it), every trace is removed,
   in open pages too: an open Wrapped closes, its styles, scripts and fonts go, and its links just open the site.
   Saved on this device, per edition: wrapped-viewed-YEAR (opened it once; the developer preview keeps its own). */
let WR = (() => { try { return JSON.parse($("#wrappedConfig")?.textContent || "null"); } catch (e) { return null; } })();
let WR_SIM = null; // developer preview: a pretend "now" (ms)
const wrNow = () => WR_SIM ?? Date.now() + SERVER_SKEW;
// on: inside its dates (the preview ignores them unless it's pretending a date)
const wrOn = () => !!WR && (WR.preview && WR_SIM == null || (wrNow() >= WR.activates && wrNow() < WR.expires));
const wrKey = k => `wrapped-${WR.preview ? "preview-" : ""}${k}-${WR.year}`;
const wrViewed = () => !!remember(wrKey("viewed"));
const wrToday = () => { const d = new Date(wrNow()); return iso(d); };
const WR_ICON = `<svg viewBox="0 0 36 36" width="36" height="36" aria-hidden="true"><path d="M5 27.5 L9.5 26 L8 30.5 Z" fill="#ff639b"/><path d="M6.5 9 H12 L13.2 19.5 L16.6 9 H20.4 L21.6 19.5 L25 9 H30.5 L23.6 27 H18.6 L17.6 18 L14.6 27 H9.6 Z" fill="#121212" transform="translate(1.6 1.6)"/><path d="M6.5 9 H12 L13.2 19.5 L16.6 9 H20.4 L21.6 19.5 L25 9 H30.5 L23.6 27 H18.6 L17.6 18 L14.6 27 H9.6 Z" fill="#e3ff17"/></svg>`;

// Ends Wrapped on this page: called the moment it expires, and on every check after.
function wrCheck() {
  if (WR && (WR.preview ? WR_SIM != null && WR_SIM >= WR.expires : wrNow() >= WR.expires)) wrEnd();
}
function wrEnd() {
  if (!WR) return;
  try { window.Wrapped?.close(true); } catch (e) {}
  document.querySelectorAll("#wrBanner, #wrIcon, .wr-pf, #wr, #wr-css, #wr-fonts, #wr-host-fonts, script[data-wr], #wrappedConfig, #wrDev").forEach(e => e.remove());
  document.documentElement.classList.remove("wr-lock");
  ["Wrapped", "WrappedStats", "KIT", "SCENES", "WR_ART", "WR_CFG"].forEach(k => { try { delete window[k]; } catch (e) { window[k] = undefined; } });
  try { Object.keys(localStorage).filter(k => k.startsWith("wrapped-") && k.endsWith("-" + WR.year)).forEach(k => localStorage.removeItem(k)); } catch (e) {}
  clearTimeout(wrTimer); wrLoading = null; WR = null;
}
let wrTimer = 0;
function wrArm() { // a timer for the exact moment (re-armed on each render, so sleep and clock changes are caught too)
  clearTimeout(wrTimer);
  if (!WR || WR.preview) return;
  const left = WR.expires - wrNow();
  if (left <= 0) return wrEnd();
  wrTimer = setTimeout(wrCheck, Math.min(left + 50, 2 ** 31 - 1));
}

// The banner's two fonts, only while it's on (the same files Wrapped itself uses).
function wrFonts() {
  if ($("#wr-host-fonts")) return;
  const u = f => `/wrapped/fonts/${f}.woff2?a=${encodeURIComponent(WR.art || "")}`;
  document.head.insertAdjacentHTML("beforeend", `<style id="wr-host-fonts">@font-face{font-family:"WR Fx";src:url(${u("wr-fx")}) format("woff2");font-display:swap}@font-face{font-family:"WR Mono Bold";src:url(${u("wr-mono-bold")}) format("woff2");font-display:swap}</style>`);
}
function wrRender() {
  wrCheck();
  if (!wrOn()) return;
  wrArm(); wrFonts();
  const viewed = wrViewed();
  // the banner, above the stats, until this device has opened Wrapped once
  let b = $("#wrBanner");
  if (!viewed && !b) {
    $("#stats").insertAdjacentHTML("beforebegin", `<div class="wr-banner-wrap" id="wrBanner"><button type="button" class="wr-banner" aria-label="Open your Store Wrapped ${WR.year}">
      ${WR_ICON.replace('width="36" height="36"', 'width="56" height="56" class="wr-banner-w"')}
      <span class="wr-bt"><span class="wr-t">Your ${WR.year} Wrapped<br>is here<span class="wr-dot"></span></span><span class="wr-s">YOUR YEAR ON THE TRACKER · 2 MIN</span></span>
      <span class="wr-ring" aria-hidden="true">${WR.year}</span></button></div>`);
  } else if (viewed && b && !b.classList.contains("going")) b.remove();
  // then the icon in the bar, left of everything else there (the Christmas present included)
  if (viewed && !$("#wrIcon")) {
    $(".bar-end").insertAdjacentHTML("afterbegin", `<button type="button" class="wr-hicon" id="wrIcon" aria-label="Store Wrapped ${WR.year}" title="Store Wrapped ${WR.year}">${WR_ICON}</button>`);
  }
}
// the profile row: anyone's Wrapped, from their profile
function wrProfileRow(name) {
  if (!wrOn()) return "";
  const n = orders.filter(o => o.by === name && o.date.startsWith(WR.year + "-")).length;
  return `<button type="button" class="wr-pf" data-wr-person="${esc(name)}"><span class="wr-pf-tile" aria-hidden="true">${WR_ICON}</span><span class="wr-pf-t"><b>${esc(name)}'s ${WR.year} Wrapped</b><small>${n ? `${n} ORDER${n === 1 ? "" : "S"} IN ${WR.year}` : "THE GROUP EDITION"}</small></span><span class="wr-pf-chev" aria-hidden="true">›</span></button>`;
}
// loading Wrapped's own files the first time it opens
let wrLoading = null;
function wrLoad() {
  if (window.Wrapped) return Promise.resolve();
  return wrLoading ||= new Promise((ok, fail) => {
    window.WR_CFG = WR;
    const v = f => `/wrapped/${f}?v=${WR.assets[f] || ""}`;
    document.head.insertAdjacentHTML("beforeend", `<link rel="stylesheet" id="wr-css" href="${v("wrapped.css")}">`);
    const files = ["stats.js", "kit.js", "art.js", "scenes.js", "player.js"];
    let n = 0;
    files.forEach(f => {
      const s = document.createElement("script"); s.src = v(f); s.async = false; s.dataset.wr = "";
      s.onload = () => { if (++n === files.length) ok(); };
      s.onerror = () => { wrLoading = null; document.querySelectorAll("script[data-wr], #wr-css").forEach(e => e.remove()); fail(new Error("Wrapped didn't load. Check your connection and try again.")); };
      document.head.appendChild(s);
    });
  });
}
function wrData() {
  const categories = {};
  CATEGORIES.forEach(([c, list]) => list.forEach(st => categories[st.toLowerCase()] = c));
  const upNext = {};
  plans.forEach(p => { if (p.person) (upNext[p.person] ||= []).includes(p.store) || upNext[p.person].push(p.store); });
  return { people: Object.entries(PEOPLE).map(([name, [bg, fg]]) => ({ name, bg, fg })), orders, categories, upNext };
}
// Open someone's Wrapped (default: this device's person). Counts as "viewed" for this device once it's showing.
let wrOpening = false;
async function wrOpen(person, opt = {}) {
  if (!wrOn() || wrOpening || window.Wrapped?.isOpen()) return;
  let me = remember("me");
  if (!person && !(me && PEOPLE[me])) { await askWho(); me = remember("me"); }
  person = person && PEOPLE[person] ? person : me;
  if (!person || !wrOn()) return;
  wrOpening = true;
  document.body.classList.add("wr-loading");
  try {
    await wrLoad();
    if (!wrOn()) return;
    const first = !wrViewed();
    const s = await window.Wrapped.open({ cfg: WR, data: opt.data || wrData(), person, device: me && PEOPLE[me] ? me : person, today: opt.today || wrToday(),
      mark: personMark, slide: opt.slide, reducedMotion: opt.reducedMotion, onShow: opt.onShow,
      onClose: () => { if (first) wrSwap(); else wrRender(); } });
    if (s) remember(wrKey("viewed"), String(Date.now()));
  } catch (e) { toast(e.message || "Wrapped didn't open.", "error"); }
  finally { wrOpening = false; document.body.classList.remove("wr-loading"); }
}
// back from the first Wrapped: the banner folds away and the bar icon appears
function wrSwap() {
  const b = $("#wrBanner");
  const rm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (b && !rm) { b.classList.add("going"); b.style.height = b.offsetHeight + "px"; requestAnimationFrame(() => { b.style.height = "0px"; }); setTimeout(() => b.remove(), 420); }
  else b?.remove();
  wrRender();
  if (!rm) $("#wrIcon")?.classList.add("arrive");
}
function wrFromLink(year, person) {
  if (!wrOn() || String(year) !== String(WR.year)) return;
  wrOpen(person && PEOPLE[person] ? person : null);
}
document.addEventListener("click", e => {
  if (!WR) return;
  const t = e.target.closest("#wrBanner .wr-banner, #wrIcon, .wr-pf");
  if (!t) return;
  if (t.matches(".wr-pf")) wrOpen(t.dataset.wrPerson);
  else wrOpen();
});

// Developer preview: open /?wrapped-dev and type the key (any time of year). The key is never put in a URL, so it
// stays out of history and server logs; the server checks it and it's kept for this tab only.
async function wrDevStart() {
  const asked = new URLSearchParams(location.search).has("wrapped-dev");
  if (asked) { const u = new URL(location.href); u.searchParams.delete("wrapped-dev"); history.replaceState(null, "", u.pathname + u.search); }
  let key = null;
  try { key = sessionStorage.getItem("wrapped-dev"); } catch (e) {}
  if (!key && asked) key = (prompt("Wrapped preview key") || "").trim();
  if (!key) return;
  try {
    const res = await fetch("/api/wrapped/dev", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key }) });
    if (!res.ok) { try { sessionStorage.removeItem("wrapped-dev"); } catch (e) {} if (asked) toast(res.status === 429 ? "Too many tries. Wait a few minutes." : "That Wrapped preview key isn't right.", "error"); return; }
    WR = await res.json();
    try { sessionStorage.setItem("wrapped-dev", key); } catch (e) {}
    const s = document.createElement("script"); s.src = `/wrapped/dev.js?v=${WR.assets["dev.js"] || ""}`; s.dataset.wr = ""; document.head.appendChild(s);
  } catch (e) {}
}
// For the preview's number check: Wrapped's totals next to the site's own (same orders, the site's sum) for the year.
async function wrNumbers(data = wrData()) {
  await wrLoad();
  const y = WR.year, inYear = data.orders.filter(o => o.date.startsWith(y + "-"));
  const R = window.WrappedStats.compute(data, y, { today: wrToday(), off: WR.off });
  const cents = v => Math.round(v * 100);
  const people = Object.keys(PEOPLE).map(name => {
    const mine = inYear.filter(o => o.by === name), P = R.byName[name];
    return { name, orders: mine.length, value: sumAmt(mine), failed: mine.filter(o => o.status === "failed").length, december: mine.filter(o => o.date.startsWith(y + "-12")).length,
      wrOrders: P.n, wrValue: P.value, ok: P.n === mine.length && cents(P.value) === cents(sumAmt(mine)),
      personality: P.personality?.title || "", badges: (P.badges?.shown || []).length, awards: (P.awards || []).map(a => a.title) };
  });
  const group = { orders: inYear.length, value: sumAmt(inYear), wrOrders: R.group.n, wrValue: R.group.value,
    sumOfPeople: people.reduce((a, p) => a + p.wrOrders, 0), unassigned: inYear.filter(o => !PEOPLE[o.by]).length };
  group.ok = group.orders === group.wrOrders && cents(group.value) === cents(group.wrValue) && group.sumOfPeople + group.unassigned === group.orders;
  return { year: y, people, group, awards: R.awards.length, otherYears: data.orders.length - inYear.length };
}
// what the developer preview may use
window.WR_HOST = { get cfg() { return WR; }, open: wrOpen, render: wrRender, end: wrEnd, check: wrNumbers, data: wrData, today: wrToday,
  sim(ms) { WR_SIM = ms; wrCheck(); if (WR) wrRender(); }, key: wrKey, people: () => Object.keys(PEOPLE) };

/* ---------------- Start-up and live updates ---------------- */
const busy = () => document.querySelector(".backdrop.open, .confirm-bg.open") || document.activeElement?.matches?.(".pl-add input");
// Background check: redraw only when something changed, the times shown are 5+ minutes old, or it's a new day.
async function poll() {
  wrCheck();
  if (document.visibilityState !== "visible") return;
  // Something's open: don't redraw under it, but on a private site still check this device is signed in
  if (busy()) {
    if (PRIVATE) { const st = await (await fetch("/api/auth/status", { cache: "no-store" })).json(); if (!st.signedIn) signedOut(); }
    return;
  }
  if (await load() || Date.now() - renderedAt > 5 * 60e3 || iso(new Date()) !== renderedDay) renderAll();
}
setInterval(() => poll().catch(() => {}), 20000);
document.addEventListener("visibilitychange", () => poll().catch(() => {}));
addEventListener("pageshow", e => { wrCheck(); if (e.persisted) poll().catch(() => {}); }); // back from the back/forward cache
addEventListener("online", () => poll().catch(() => {}));

(async function start() {
  try { await load(); }
  catch (err) {
    $("#list").innerHTML = `<div class="empty"><strong>Couldn't load your orders</strong>${esc(err.message)}</div>`;
    return;
  }
  await wrDevStart();
  renderAll();
  Squad.start(); // the view or profile in the address (#squad/Name), after a reload or relaunch
  if (location.search) openFromLink(location.href);
  renderPushCard();
  if (PUSH_OK && Notification.permission === "granted") pushRefresh().catch(() => {});
})();

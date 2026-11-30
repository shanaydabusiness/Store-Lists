/* ---------------- Data (loaded from the server) ---------------- */
let PEOPLE = {};          // name -> [background, initials color]
const STATUSES = ["ordered", "shipped", "delivered", "exchange", "credited", "failed"];
const LABEL = { all: "All", ordered: "Ordered", shipped: "Shipped", delivered: "Delivered", exchange: "Exchange", credited: "Credited", failed: "Failed" };
const TRACK = ["ordered", "shipped", "delivered"];        // the normal journey, drawn as a progress bar in the order sheet
const ISSUES = ["exchange", "credited", "failed"];        // everything else, offered underneath
const OPEN = ["ordered", "shipped", "exchange"];          // still waiting on something: counts as "on the way"
const RESOLVED = ["delivered", "credited", "failed"];     // finished: gets a "… on" date
const RATED = ["delivered", "credited"];
let orders = [];
let CATEGORIES = [];      // [categoryName, [storeName, ...]]
let STORE_IDS = {};       // lower-case store name -> id
let STORE_DOMAINS = {};   // lower-case store name -> website
let STORE_ADDED = {};     // lower-case store name -> when it was added (ISO), if known
let plans = [];
let budgets = {};         // lower-case store name -> budget in dollars

// No sign-in: this device remembers the last person picked.
const remember = (k, v) => { try { v === undefined ? (v = localStorage.getItem(k)) : localStorage.setItem(k, v); } catch (e) {} return v; };
let LAST_BY = remember("lastBy");

async function api(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: body ? { "content-type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Couldn't reach the server. Check your connection and try again.");
  return data;
}

async function load() {
  const st = await api("GET", "/api/state");
  PEOPLE = Object.fromEntries(st.people.map(p => [p.name, [p.bg, p.fg]]));
  if (LAST_BY && !PEOPLE[LAST_BY]) LAST_BY = null;
  CATEGORIES = st.categories.map(c => [c.name, c.stores.map(x => x.name)]);
  STORE_IDS = {}; STORE_DOMAINS = {}; STORE_ADDED = {};
  st.categories.forEach(c => c.stores.forEach(x => { STORE_IDS[x.name.toLowerCase()] = x.id; STORE_DOMAINS[x.name.toLowerCase()] = x.domain || ""; STORE_ADDED[x.name.toLowerCase()] = x.added; }));
  orders = st.orders;
  plans = st.plans;
  budgets = st.budgets || {};
}
async function refresh() { await load(); renderAll(); }
const defaultPerson = () => LAST_BY || Object.keys(PEOPLE)[0];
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
  const c = PEOPLE[name];
  const style = c ? `background:${c[0]};color:${c[1]}` : `--h:${hue(name)}`;
  return `<span class="av" style="${style}">${personMark(name)}</span>`;
};

const today = new Date(); today.setHours(0, 0, 0, 0);
const TODAY = iso(today);

let state = { view: "orders", filter: "all", q: "", sq: "", activeCat: null };

/* ---------------- Orders ---------------- */
function renderStats() {
  const sum = arr => arr.reduce((t, o) => t + o.amount, 0);
  const monthKey = TODAY.slice(0, 7);
  const thisMonth = orders.filter(o => o.date.startsWith(monthKey));
  const open = orders.filter(o => OPEN.includes(o.status));
  const credited = orders.filter(o => o.status === "credited");
  const rated = orders.filter(o => o.resolved);
  const avgDays = rated.length ? Math.round(rated.reduce((t, o) => t + days(o.date, o.resolved), 0) / rated.length) : 0;

  $("#stats").innerHTML = [
    ["Total value", moneyShort(sum(orders)), `${money.format(sum(thisMonth))} this month`, true],
    ["Orders", orders.length, `${thisMonth.length} this month`],
    ["On the way", open.length, `${money.format(sum(open))} pending`],
    ["Credited", moneyShort(sum(credited)), `${credited.length} orders · avg ${avgDays} days to resolve`],
  ].map(([l, v, s, g]) => `
    <div class="stat">
      <div class="stat-label">${l}</div>
      <div class="stat-value num${g ? " grad" : ""}">${v}</div>
      <div class="stat-sub">${s}</div>
    </div>`).join("");
}

function renderFilters() {
  const counts = { all: orders.length };
  STATUSES.forEach(s => counts[s] = orders.filter(o => o.status === s).length);
  $("#filters").innerHTML = ["all", ...STATUSES].map(f =>
    `<button data-f="${f}" aria-pressed="${state.filter === f}">${LABEL[f]}<span class="c num">${counts[f]}</span></button>`
  ).join("");
}

function renderList() {
  const q = state.q.trim().toLowerCase();
  const rows = orders
    .filter(o => state.filter === "all" || o.status === state.filter)
    .filter(o => !q || o.store.toLowerCase().includes(q) || o.by.toLowerCase().includes(q))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);

  if (!rows.length) {
    $("#list").innerHTML = `<div class="empty"><strong>No orders found</strong>Try a different search or filter.</div>`;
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

const SWAP = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h14l-4-4M20 15H6l4 4"/></svg>`;
// "11/24 → 11/29 5d". An open exchange runs to the day it started; a finished order that was exchanged gets a small swap mark.
function dateLine(o) {
  const end = o.resolved || (o.status === "exchange" ? o.exchanged : null);
  if (!end) return md(o.date);
  const ex = o.exchanged && o.status !== "exchange"
    ? `<span class="ex-mark" title="Exchanged ${md(o.exchanged)}" aria-label="exchanged ${md(o.exchanged)}">${SWAP}</span>` : "";
  return `${md(o.date)}<span class="arrow" aria-label="to">→</span>${md(end)}<span class="dur" data-s="${o.status}">${days(o.date, end)}d</span>${ex}`;
}

function row(o) {
  const dates = dateLine(o);
  return `
    <button class="row" data-id="${o.id}">
      ${tile(o.store)}
      <div class="info">
        <div class="name">${esc(o.store)}</div>
        <div class="meta num">${dates}<span class="who-inline">${avatar(o.by)}</span>${o.rating ? `<span class="rate-inline">${stars(o.rating, 11)}</span>` : ""}</div>
      </div>
      <div class="rcol">${o.rating ? stars(o.rating, 14) : ""}</div>
      <div class="who">${avatar(o.by)}<span>${esc(o.by)}</span></div>
      <span class="pill" data-s="${o.status}">${LABEL[o.status]}</span>
      <div class="amount num">${money.format(o.amount)}</div>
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
  renderDrawer();
  $("#drawer").classList.add("open"); $("#drawerBg").classList.add("open");
  $("#drawer").scrollTop = 0;
  setTimeout(() => $("#dClose").focus(), 50);
}
function closeStore() { drawerStore = null; $("#drawer").classList.remove("open"); $("#drawerBg").classList.remove("open"); }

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
  $(".d-actions").classList.toggle("solo", $("#dSite").hidden && $("#dAddSite").hidden); // store isn't on the list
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
        <div class="info"><div class="amt num">${money.format(o.amount)}</div><div class="meta num">${dates}</div></div>
        <div class="end"><span class="pill" data-s="${o.status}">${LABEL[o.status]}</span>${o.rating ? stars(o.rating, 12) : ""}</div>
      </button>`;
  }).join("") : `<div class="d-empty">No orders from ${esc(name)} yet.</div>`;
}

/* ---------------- Stores ---------------- */
const STORE_LIMIT = 20;
const expanded = new Set();
let justAdded = null;

function renderStores() {
  const cutoff = new Date(today); cutoff.setDate(cutoff.getDate() - 30);
  const hot = new Set(orders.filter(o => parse(o.date) >= cutoff).map(o => o.store.toLowerCase()));
  // added to the list in the last 30 days (the ordered ring wins if a store is both)
  const isNew = s => { const a = STORE_ADDED[s.toLowerCase()]; return !!a && new Date(a) >= cutoff; };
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
          `<button class="chip${hot.has(s.toLowerCase()) ? " hot" : isNew(s) ? " fresh" : ""}${s === justAdded ? " just-added" : ""}" data-store="${esc(s)}">${chipLogo(s)}${esc(s)}</button>`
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

function renderPlans() {
  const total = plans.reduce((t, p) => t + planTotal(p), 0);
  const budgeted = plans.reduce((t, p) => t + budgetFor(p.store), 0);
  $("#nextSummary").textContent = plans.length ? `${plans.length} list${plans.length === 1 ? "" : "s"} · ${money.format(total)} planned${budgeted ? ` · ${moneyB(budgeted)} budget` : ""}` : "Nothing planned yet";
  if (!plans.length) {
    $("#plans").innerHTML = `<div class="empty-plans"><strong>No lists yet</strong>Start one when someone's about to order, so everyone can add what they want.</div>`;
    return;
  }
  $("#plans").innerHTML = plans.map(p => `
    <article class="plan" data-plan="${p.id}">
      <header class="plan-head">
        ${tile(p.store)}
        <div><h2>${esc(p.store)}</h2><p>${p.items.length} item${p.items.length === 1 ? "" : "s"}</p></div>
        <div class="plan-total num">${money.format(planTotal(p))}</div>
      </header>
      ${budgetBlock(p)}
      ${p.items.length ? `<div class="plan-items">${p.items.map(i => `
        <div class="item" data-item="${i.id}">
          <button type="button" class="item-main" data-act="edit-item" aria-label="Edit ${esc(i.name)}">
            <span class="thumb" style="--h:${hue(i.name)}">${i.photo ? `<img src="${i.photo}" alt="">` : SHIRT}</span>
            <span class="item-info">
              <span class="item-name">${esc(i.name)}</span>
              <span class="item-meta">${avatar(i.by)}${i.details ? `<span class="d">${esc(i.details)}</span>` : ""}</span>
            </span>
            <span class="item-price num">${i.price ? money.format(i.price) : "—"}</span>
          </button>
          ${safeUrl(i.link) ? `<a class="go" href="${esc(safeUrl(i.link))}" target="_blank" rel="noopener noreferrer" aria-label="Open ${esc(i.name)} on ${esc(hostOf(safeUrl(i.link)))}" title="Open on ${esc(hostOf(safeUrl(i.link)))}">${EXT}</a>` : `<span class="go-sp" aria-hidden="true"></span>`}
        </div>`).join("")}</div>`
      : `<div class="plan-items"><div class="plan-empty">Nothing added yet.</div></div>`}
      <footer class="plan-foot">
        <button type="button" class="btn btn-ghost" data-act="add-item">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>Add item</button>
        <button type="button" class="link-danger" data-act="remove-plan">Remove</button>
        <button type="button" class="btn btn-primary" data-act="ordered"${p.items.length ? "" : " disabled"}>Mark as ordered</button>
      </footer>
    </article>`).join("");
}

// ---- item sheet
let itemCtx = null, iBy = null, iPhotoData = null;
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
function renderItemPeople() {
  $("#iPeople").innerHTML = Object.keys(PEOPLE).map(p =>
    `<button type="button" class="person" data-p="${p}" aria-pressed="${iBy === p}" aria-label="${p}" title="${p}">${avatar(p)}</button>`).join("");
  $("#iByName").textContent = "· " + iBy;
}
function openItem(planIdArg, itemIdArg) {
  const plan = plans.find(p => p.id === planIdArg);
  const item = itemIdArg ? plan.items.find(i => i.id === itemIdArg) : null;
  itemCtx = { plan, item };
  $("#itemTitle").textContent = item ? "Edit Item" : `Add to ${plan.store}`;
  $("#iSave").textContent = item ? "Save" : "Add to List";
  $("#iDelete").hidden = !item;
  $("#iName").value = item?.name || ""; $("#iDetails").value = item?.details || "";
  $("#iPrice").value = item?.price ? item.price.toFixed(2) : ""; $("#iLink").value = item?.link || "";
  $("#iPhoto").value = ""; iPhotoData = item?.photo || null; iBy = item?.by || defaultPerson();
  $("#iError").textContent = ""; $("#iHint").textContent = ""; unfurlFor = safeUrl(item?.link); clearTimeout(unfurlTimer);
  renderPhoto(); renderItemPeople(); renderOpenLink(); renderItemBudget();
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
  const body = { name, details: $("#iDetails").value.trim(), price, link: safeUrl(rawLink) || rawLink, by: iBy };
  const existing = /^\/api\/photos\/(\d+)$/.exec(iPhotoData || "");
  if (iPhotoData && iPhotoData.startsWith("data:")) body.photoData = iPhotoData;
  else body.photoId = existing ? Number(existing[1]) : null;
  const btn = $("#iSave"); btn.disabled = true;
  try {
    if (item) await api("PATCH", `/api/items/${item.id}`, body);
    else await api("POST", `/api/plans/${plan.id}/items`, body);
  } catch (err) { $("#iError").textContent = err.message; return; }
  finally { btn.disabled = false; }
  if (!item) rememberPerson(iBy);
  closeItem(); await refresh();
  toast(item ? `${name} updated` : `${name} added to ${plan.store}`);
}
function shrinkImage(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = reject;
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 800, k = Math.min(1, max / Math.max(img.width, img.height));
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
  const plan = plans.find(p => sameStore(p.store, budgetStore)), v = parseMoney($("#bAmount").value);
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

// ---- new list
function openPlan() {
  $("#pStore").value = ""; $("#pBudget").value = ""; $("#pError").textContent = "";
  $("#storeList").innerHTML = allStores().map(s => `<option value="${esc(s)}">`).join("");
  $("#planBackdrop").classList.add("open");
  setTimeout(() => $("#pStore").focus(), 60);
}
function closePlan() { $("#planBackdrop").classList.remove("open"); }
async function savePlan(e) {
  e.preventDefault();
  const store = $("#pStore").value.trim().replace(/\s+/g, " ");
  if (!store) { $("#pError").textContent = "Pick a store."; $("#pStore").focus(); return; }
  let created;
  try { created = await api("POST", "/api/plans", { store }); }
  catch (err) { $("#pError").textContent = err.message; return; }
  const pb = parseMoney($("#pBudget").value);
  if (pb > 0) await api("PUT", "/api/budgets", { store: created.store, amount: pb }).catch(err => toast(err.message, "error"));
  closePlan(); await refresh();
  openItem(created.id);
}

/* ---------------- Sheet ---------------- */
let editing = null, fStatus = "ordered", fBy = null;

// Store suggestions: only stores on the store list. Any other name can still be typed in;
// it just doesn't get added to the suggestions.
function allStores() {
  return CATEGORIES.flatMap(([, s]) => s).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
}

let fRating = 0;
let fHadExchange = false; // show the exchange date for this order (it was, or is being, exchanged)
let fromPlan = null;
function openSheet(id, presetStore, preset = {}) {
  fromPlan = preset.planId || null;
  editing = id ? orders.find(o => o.id === id) : null;
  const o = editing;
  $("#sheetTitle").textContent = o ? "Edit Order" : "New Order";
  $("#saveBtn").textContent = o ? "Save" : "Add Order";
  $("#deleteBtn").hidden = !o;
  $("#fAmount").value = o ? o.amount.toFixed(2) : (preset.amount ? preset.amount.toFixed(2) : "");
  $("#fStore").value = o ? o.store : (presetStore || "");
  $("#fDate").value = o ? o.date : TODAY;
  $("#fResolved").value = o?.resolved || TODAY;
  $("#fExchanged").value = o?.exchanged || "";
  fHadExchange = !!o?.exchanged;
  fStatus = o ? o.status : "ordered";
  fBy = o ? o.by : defaultPerson();
  fRating = o?.rating || 0;

  $("#storeList").innerHTML = allStores().map(s => `<option value="${esc(s)}">`).join("");

  renderSheetControls(); sizeAmount();
  $("#backdrop").classList.add("open");
  setTimeout(() => (o ? $("#fStore") : $("#fAmount")).focus(), 60);
}

function renderSheetControls() {
  $("#people").innerHTML = Object.keys(PEOPLE).map(p =>
    `<button type="button" class="person" data-p="${p}" aria-pressed="${fBy === p}" aria-label="${p}" title="${p}">${avatar(p)}</button>`
  ).join("");
  $("#byName").textContent = "· " + fBy;
  const step = TRACK.indexOf(fStatus);
  const btn = (s, cls) => `<button type="button" class="${cls}" data-st="${s}" aria-pressed="${fStatus === s}">${LABEL[s]}</button>`;
  $("#fStatus").innerHTML =
    `<div class="track">${TRACK.map((s, i) => btn(s, "step" + (step >= 0 && i <= step ? " done" : ""))).join("")}</div>
     <div class="issues"><span>Problem?</span>${ISSUES.map(s => btn(s, "issue")).join("")}</div>`;
  renderResolve();
}

function renderRating() {
  $("#fRate").innerHTML = [1, 2, 3, 4, 5].map(i =>
    `<button type="button" class="${i <= fRating ? "on" : ""}" data-r="${i}" role="radio" aria-checked="${i === fRating}" aria-label="${i} star${i > 1 ? "s" : ""}">${STAR}</button>`
  ).join("");
}

function renderResolve() {
  const isEx = fStatus === "exchange", done = RESOLVED.includes(fStatus);
  const showEx = isEx || (done && fHadExchange);
  const open = isEx || done;
  $("#resolveRow").hidden = !done;
  $("#rateRow").hidden = !RATED.includes(fStatus);
  $("#exRow").hidden = !showEx;
  renderRating();
  $("#resolveWrap").classList.toggle("open", open);
  $("#fResolved").tabIndex = done ? 0 : -1;
  $("#fExchanged").tabIndex = showEx ? 0 : -1;
  if (!open) return;
  $("#resolveLabel").textContent = `${LABEL[fStatus]} on`;
  $("#exLabel").textContent = isEx ? "Exchange started" : "Exchanged on";
  const from = $("#fDate").value || TODAY, ex = showEx ? $("#fExchanged").value : "", to = isEx ? ex : $("#fResolved").value;
  const hint = $("#resolveHint");
  hint.className = "resolve-hint";
  if (!to) { hint.textContent = isEx ? "Pick the day the exchange started" : "Pick the date it happened"; return; }
  const d = days(from, to);
  if (d < 0) { hint.className = "resolve-hint bad"; hint.textContent = "This date is before the order date"; return; }
  if (ex && !isEx && to < ex) { hint.className = "resolve-hint bad"; hint.textContent = "This date is before the exchange started"; return; }
  const when = d === 0 ? "Same day as the order" : `${d} day${d === 1 ? "" : "s"} after ordering`;
  hint.innerHTML = `<b class="dur" data-s="${fStatus}">${d}d</b>${isEx ? `${when} · on the way until the new items arrive` : when}`;
}

function sizeAmount() { const v = $("#fAmount").value; $("#fAmount").style.width = Math.max(4, v.length) + 0.3 + "ch"; }

function closeSheet() { $("#backdrop").classList.remove("open"); editing = null; fromPlan = null; }

async function save(e) {
  e.preventDefault();
  const amount = parseFloat($("#fAmount").value.replace(/[^0-9.]/g, ""));
  const store = $("#fStore").value.trim();
  const date = $("#fDate").value || TODAY;
  if (!store || !(amount > 0)) {
    const s = $("#sheet"); s.classList.remove("shake"); void s.offsetWidth; s.classList.add("shake");
    (!(amount > 0) ? $("#fAmount") : $("#fStore")).focus();
    return;
  }
  const resolved = RESOLVED.includes(fStatus) ? ($("#fResolved").value || TODAY) : undefined;
  const showEx = fStatus === "exchange" || (RESOLVED.includes(fStatus) && fHadExchange);
  const exchanged = showEx ? ($("#fExchanged").value || (fStatus === "exchange" ? TODAY : undefined)) : undefined;
  const badDate = (resolved && resolved < date) ? "#fResolved" : (exchanged && exchanged < date) ? "#fExchanged"
    : (resolved && exchanged && resolved < exchanged) ? "#fResolved" : null;
  if (badDate) {
    const s = $("#sheet"); s.classList.remove("shake"); void s.offsetWidth; s.classList.add("shake");
    $(badDate).focus();
    return;
  }
  const rating = RATED.includes(fStatus) && fRating ? fRating : undefined;
  const body = { store, amount, date, status: fStatus, by: fBy, resolved, exchanged, rating };
  const btn = $("#saveBtn"); btn.disabled = true;
  try {
    let msg;
    if (editing) { await run(() => api("PATCH", `/api/orders/${editing.id}`, body)); msg = `${store} updated`; }
    else if (fromPlan) { await run(() => api("POST", `/api/plans/${fromPlan}/complete`, body)); msg = `${store} list moved to Orders`; }
    else { await run(() => api("POST", "/api/orders", body)); msg = `${store} · ${money.format(amount)} added`; }
    if (!editing) rememberPerson(fBy);
    closeSheet(); await refresh(); toast(msg);
  } catch (err) { /* reason already shown */ }
  finally { btn.disabled = false; }
}

let toastTimer;
function toast(msg, kind) {
  $("#toastText").textContent = msg;
  $("#toast").classList.toggle("error", kind === "error");
  $("#toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("#toast").classList.remove("show"), kind === "error" ? 4500 : 2200);
}

/* ---------------- Wiring ---------------- */
function setView(v) {
  state.view = v;
  if (state.activeCat) { state.activeCat = null; renderStores(); } // leaving clears the highlighted category
  document.querySelectorAll(".bar nav button").forEach(b => b.setAttribute("aria-pressed", b.dataset.view === v));
  ["orders", "stores", "next"].forEach(k => $("#view-" + k).hidden = v !== k);
  window.scrollTo({ top: 0 });
}

function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  $("#themeBtn").setAttribute("aria-label", t === "dark" ? "Switch to light mode" : "Switch to dark mode");
}
let savedTheme = "dark";
try { savedTheme = localStorage.getItem("theme-v2") || "dark"; } catch (e) {}
applyTheme(savedTheme);
$("#themeBtn").addEventListener("click", () => {
  const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(t);
  try { localStorage.setItem("theme-v2", t); } catch (e) {}
});

function renderAll() { renderStats(); renderFilters(); renderList(); renderStores(); renderDrawer(); renderPlans(); }

$("#today").textContent = today.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

document.querySelector(".bar nav").addEventListener("click", e => { const b = e.target.closest("button"); if (b) setView(b.dataset.view); });
$("#filters").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; state.filter = b.dataset.f; renderFilters(); renderList(); });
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
$("#newPlanBtn").addEventListener("click", openPlan);
$("#planClose").addEventListener("click", closePlan);
$("#planBackdrop").addEventListener("mousedown", e => { if (e.target.id === "planBackdrop") closePlan(); });
$("#planSheet").addEventListener("submit", savePlan);
$("#pStore").addEventListener("input", () => { $("#pError").textContent = ""; });
$("#itemClose").addEventListener("click", closeItem);
$("#itemBackdrop").addEventListener("mousedown", e => { if (e.target.id === "itemBackdrop") closeItem(); });
$("#itemSheet").addEventListener("submit", saveItem);
$("#iName").addEventListener("input", () => { $("#iError").textContent = ""; });
$("#iPeople").addEventListener("click", e => { const b = e.target.closest("button"); if (b) { iBy = b.dataset.p; renderItemPeople(); } });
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
$("#plans").addEventListener("click", e => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  const plan = plans.find(p => p.id === +b.closest(".plan").dataset.plan);
  const itemEl = b.closest(".item");
  const item = itemEl && plan.items.find(i => i.id === +itemEl.dataset.item);
  switch (b.dataset.act) {
    case "add-item": openItem(plan.id); break;
    case "edit-item": openItem(plan.id, item.id); break;
    case "budget": openBudget(plan.store); break;
    case "ordered": openSheet(null, plan.store, { amount: planTotal(plan), planId: plan.id }); break;
    case "remove-plan":
      askConfirm({ store: plan.store, title: `Remove the ${plan.store} list?`,
        html: plan.items.length ? `Its ${plan.items.length} item${plan.items.length === 1 ? "" : "s"} will be removed too.` : "It has no items.", ok: "Remove",
        onOk: () => run(async () => { await api("DELETE", `/api/plans/${plan.id}`); await refresh(); toast(`${plan.store} list removed`); }).catch(() => {}) });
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
  const t = e.target.closest(".mono"); if (!t) return;
  e.stopPropagation(); openStore(orders.find(o => o.id === +t.closest(".row").dataset.id).store);
}, true);
$("#dClose").addEventListener("click", closeStore);
$("#drawerBg").addEventListener("click", closeStore);
$("#dList").addEventListener("click", e => { const r = e.target.closest(".drow"); if (r) openSheet(+r.dataset.id); });
$("#dNew").addEventListener("click", () => openSheet(null, drawerStore));
$("#dAddSite").addEventListener("click", () => {
  const name = drawerStore; closeStore(); openStores();
  storeFind = name; $("#sFind").value = name; editingStore = name; renderStoreManager();
  setTimeout(() => $("#eDomain")?.focus(), 80);
});
$("#fRate").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  const r = +b.dataset.r; fRating = fRating === r ? 0 : r; renderRating();
});

$("#newBtn").addEventListener("click", () => openSheet());
$("#closeBtn").addEventListener("click", closeSheet);
$("#backdrop").addEventListener("mousedown", e => { if (e.target.id === "backdrop") closeSheet(); });
$("#sheet").addEventListener("submit", save);
$("#fAmount").addEventListener("input", sizeAmount);
$("#people").addEventListener("click", e => { const b = e.target.closest("button"); if (b) { fBy = b.dataset.p; renderSheetControls(); } });
$("#fStatus").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  fStatus = b.dataset.st;
  if (fStatus === "exchange") { fHadExchange = true; if (!$("#fExchanged").value) $("#fExchanged").value = TODAY; }
  renderSheetControls();
});
$("#fResolved").addEventListener("input", renderResolve);
$("#fExchanged").addEventListener("input", renderResolve);
$("#fDate").addEventListener("input", renderResolve);
let pendingConfirm = null, confirmReturn = null;
function askConfirm({ store, title, html, ok, onOk }) {
  pendingConfirm = onOk; confirmReturn = document.activeElement;
  $("#cTile").innerHTML = tile(store);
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
    html: `<span class="c-order">${esc(o.store)} · ${money.format(o.amount)} · ${md(o.date)}</span><br>This can't be undone.`,
    onOk: () => run(async () => { await api("DELETE", `/api/orders/${o.id}`); closeSheet(); await refresh(); toast(`${o.store} order deleted`); }).catch(() => {}),
  });
});
$("#cCancel").addEventListener("click", closeConfirm);
$("#confirmBg").addEventListener("mousedown", e => { if (e.target.id === "confirmBg") closeConfirm(); });
$("#cDelete").addEventListener("click", () => { const fn = pendingConfirm; confirmReturn = null; closeConfirm(); fn?.(); });

document.addEventListener("keydown", e => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
  if (e.key === "Escape" && $("#confirmBg").classList.contains("open")) closeConfirm();
  else if (e.key === "Escape" && $("#newBackdrop").classList.contains("open")) closeNewStores();
  else if (e.key === "Escape" && $("#budgetBackdrop").classList.contains("open")) closeBudget();
  else if (e.key === "Escape" && $("#itemBackdrop").classList.contains("open")) closeItem();
  else if (e.key === "Escape" && $("#planBackdrop").classList.contains("open")) closePlan();
  else if (e.key === "Escape" && editingStore && $("#storeBackdrop").classList.contains("open")) { editingStore = null; renderStoreManager(); }
  else if (e.key === "Escape" && $("#storeBackdrop").classList.contains("open")) closeStores();
  else if (e.key === "Escape" && $("#backdrop").classList.contains("open")) closeSheet();
  else if (e.key === "Escape" && drawerStore) closeStore();
  else if (!typing && !e.metaKey && !e.ctrlKey && (e.key === "n" || e.key === "N") && !document.querySelector(".backdrop.open, .confirm-bg.open")) { e.preventDefault(); openSheet(); }
  else if (!typing && e.key === "/") { e.preventDefault(); (state.view === "orders" ? $("#q") : $("#sq")).focus(); }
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

/* ---------------- Start-up and live updates ---------------- */
const busy = () => document.querySelector(".backdrop.open, .confirm-bg.open");
setInterval(() => { if (document.visibilityState === "visible" && !busy()) refresh().catch(() => {}); }, 20000);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && !busy()) refresh().catch(() => {}); });

(async function start() {
  try { await load(); }
  catch (err) {
    $("#list").innerHTML = `<div class="empty"><strong>Couldn't load your orders</strong>${esc(err.message)}</div>`;
    return;
  }
  renderAll();
})();

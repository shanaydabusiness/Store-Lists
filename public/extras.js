/* Store Lists · Extras (Settings › Extras, EXTRAS.md): packages, tags and return deadlines, each on until a person switches it off.

   - Loaded after app.js and uses its data and helpers. With an extra off, its hooks return nothing, so the pages are
     exactly what they are without it (the server doesn't send its data either).
   - Tags: chips in the order sheet, a chip on the order's row, and a section in the Status filter.
   - Packages: a button by the Orders title opens the list; an order's sheet has its own; tapping one opens it.
   - Return deadlines: days left in the order sheet and on its row (server/returns.js).
   - Everything saves as it's tapped. Alerts are the server's (server/packages.js). */
window.Extras = (() => {
  const $ = s => document.querySelector(s);
  const svg = (d, n) => `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const BOX = n => svg('<path d="M21 8 12 3 3 8v8l9 5 9-5V8Z"/><path d="m3 8 9 5 9-5M12 13v8"/>', n);
  const BACK = n => svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>', n);
  const X = n => svg('<path d="M6 6l12 12M18 6 6 18"/>', n);
  const CH = '<svg class="chev" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
  const REMIND = [3, 7, 14, 21, 30], SHOWN = 2, STUCK = 5;
  let st = { packages: false, tags: false, returns: false }, pkgs = [], tagList = [], byOrder = new Map(), onOrder = new Map(), returnOf = new Map(), windowOf = new Map();

  function load(state) {
    const e = state.extras || {};
    st = { packages: !!e.packages, tags: !!e.tags, returns: !!e.returns, live: !!e.live };
    pkgs = e.pkgs || [];
    tagList = e.tagList || [];
    byOrder = new Map(); onOrder = new Map(); returnOf = new Map((e.returnBy || []).map(r => [r.order, r])); windowOf = new Map((e.returnWindows || []).map(w => [w.order, w]));
    for (const t of e.tagged || []) { const tag = tagList.find(x => x.id === t.tag); if (tag) (byOrder.get(t.order) || byOrder.set(t.order, []).get(t.order)).push({ ...tag, at: t.at }); }
    for (const p of pkgs) if (p.order) (onOrder.get(p.order) || onOrder.set(p.order, []).get(p.order)).push(p);
  }

  /* ---------------- what a package says ---------------- */
  const plus = (d, n) => { const x = parse(d); x.setDate(x.getDate() + n); return iso(x); };
  const at = t => { const [h, m] = t.split(":").map(Number); return `${h % 12 || 12}${m ? ":" + String(m).padStart(2, "0") : ""} ${h < 12 ? "AM" : "PM"}`; };
  const remindOn = p => p.remind && p.delivered ? plus(p.delivered, p.remind) : null;
  // Done with: it came a couple of days ago and no reminder is still to come
  const finished = p => !!p.delivered && [p.delivered, remindOn(p) || ""].sort().at(-1) < plus(TODAY, -1);
  const lastScan = p => p.events[0]?.at.slice(0, 10);
  const quiet = p => days(lastScan(p) || iso(new Date(p.added)), TODAY);
  // Added in the last day and the tracking service has nothing yet, even if the carrier does
  const fresh = p => !p.events.length && Date.now() - p.added < 864e5;
  // The same rules as the alert (server/packages.js trouble())
  function trouble(p) {
    if (p.delivered || p.checking || p.problem || !st.live) return "";
    return p.state === "problem" ? "problem" : p.eta && p.eta < TODAY ? "late" : quiet(p) >= STUCK ? "stuck" : "";
  }
  const relDay = d => d === TODAY ? "Today" : d === plus(TODAY, 1) ? "Tomorrow" : longDate(d);
  const orderOf = p => p.order ? orderById(p.order) : null;
  const nameOf = p => orderOf(p)?.store || p.note || `${p.carrier || "Package"} …${p.n.slice(-4)}`;
  const color = p => trouble(p) ? "var(--t-exchange)" : p.delivered ? "var(--s-delivered)" : "var(--t-shipped)";
  const icon = (p, n) => (p.dir === "out" ? BACK : BOX)(n);
  const stage = p => ({ label: 1, moving: 2, out: 3, attempt: 3, pickup: 3, problem: 2, delivered: 4 }[p.state] || 0);
  const pic = p => orderOf(p) ? tile(orderOf(p).store) + `<span class="pk-by" role="img" aria-label="Ordered by ${esc(orderOf(p).by)}" title="${esc(orderOf(p).by)}">${avatar(orderOf(p).by)}</span>` : `<span class="pk-ic">${icon(p, 18)}</span>`;
  // [big, small, class]: the short answer to "where is it?"
  function says(p) {
    const t = trouble(p);
    if (p.delivered) return ["Delivered", short(p.delivered), "ok-t"];
    if (t === "problem") return ["Problem", "check the carrier", "warn-t"];
    if (t === "late") return ["Late", `was due ${short(p.eta)}`, "warn-t"];
    if (t === "stuck") return ["Stuck", `no scans for ${quiet(p)} days`, "warn-t"];
    if (p.state === "pickup") return ["Pick up", "it's ready", ""];
    if (p.state === "attempt") return ["Tried", "delivery missed", "warn-t"];
    if (p.eta) return [relDay(p.eta), p.etaBy ? `by ${at(p.etaBy)}` : "expected", ""];
    if (p.state === "out") return ["Today", "out for delivery", ""];
    if (p.checking) return ["Looking…", "", ""];
    if (!st.live || p.problem) return ["Added", short(iso(new Date(p.added))), ""];
    return [p.state === "moving" ? "Moving" : "Waiting", p.state === "moving" ? "no date yet" : p.state === "label" ? "for pickup" : fresh(p) ? "checking again soon" : "for a scan", ""];
  }
  const rank = p => ["problem", "stuck", "late"].includes(trouble(p)) ? 0 : p.delivered ? 2 : 1;
  const sorted = l => [...l].sort((a, b) => rank(a) - rank(b) || (a.eta || "9").localeCompare(b.eta || "9") || b.id - a.id);
  function chip(p) {
    const t = trouble(p), d = p.delivered;
    if (d) return ["ok", `${p.dir === "out" ? "Returned" : "Arrived"} ${short(d)}`];
    if (t) return ["warn", { problem: "Carrier problem", late: `Late, was due ${p.eta && short(p.eta)}`, stuck: `No scans for ${quiet(p)} days` }[t]];
    if (p.state === "pickup") return ["", "Ready to pick up"];
    if (p.state === "attempt") return ["warn", "Delivery missed"];
    if (p.state === "out") return ["", "Out for delivery"];
    if (p.eta) return ["", `Arrives ${relDay(p.eta).replace(/^To/, "to")}`];
    return ["", p.dir === "out" ? (p.state === "moving" ? "Return on its way" : "Return added") : (p.state === "moving" ? "On its way" : "Package added")];
  }

  /* ---------------- Orders ---------------- */
  const tagDays = t => Math.max(0, days(iso(new Date(t.at)), TODAY));
  // Still counting down: not sent back, not over, and the order is one you could return
  const CAL = n => svg('<rect x="4" y="5" width="16" height="16" rx="3"/><path d="M4 10h16M8 3v4M16 3v4"/>', n);
  const RETURN = [14, 30, 45, 60, 90], SOON = 3;
  const left = r => days(TODAY, r.day);
  const counting = (o, r) => !!r && !r.sent && left(r) >= 0 && ["delivered", "exchange"].includes(o.status);
  function returnChip(r) {
    const n = left(r), words = n === 0 ? "Last day to return" : n <= SOON ? `Return by ${parse(r.day).toLocaleDateString("en-US", { weekday: "short" })} · ${n}d left` : `Return by ${short(r.day)} · ${n}d`;
    return `<span class="pw-t ${n <= SOON ? "warn" : "quiet"}">${CAL(12)}${words}</span>`;
  }
  // Goes in an order's row: "" for nothing to show
  function row(o) {
    const open = st.packages ? sorted((onOrder.get(o.id) || []).filter(p => !finished(p))) : [], tags = byOrder.get(o.id) || [];
    const r = returnOf.get(o.id), back = counting(o, r);
    if (!open.length && !tags.length && !back) return "";
    const p = open[0], [cls, words] = p ? chip(p) : [];
    const more = (n) => n > 0 ? ` +${n}` : "";
    return `<span class="pw${o.rating ? "" : " mid"}">${p || back ? `<span class="pw-pk">${p ? `<span class="pw-t ${cls}">${icon(p, 13)}${words}${more(open.length - 1)}</span>` : ""}${back ? returnChip(r) : ""}</span>` : ""}${tags.length ? `<span class="pw-tags">${tags.slice(0, SHOWN).map((t, i) =>
      `<span class="pw-t" style="--c:${t.color}"><i></i>${esc(t.name)}${tagDays(t) ? ` · ${tagDays(t)}d` : ""}${i === SHOWN - 1 ? more(tags.length - SHOWN) : ""}</span>`).join("")}</span>` : ""}</span>`;
  }
  const KEY = /^tag-(\d+)$/;
  const filterKeys = () => tagList.map(t => `tag-${t.id}`);
  const hasTag = (o, v) => (byOrder.get(o.id) || []).some(t => `tag-${t.id}` === v);
  const matches = (o, set) => byOrder.size > 0 && [...set].some(v => KEY.test(v) && hasTag(o, v));
  const tagLabel = v => { const t = tagList.find(x => `tag-${x.id}` === v); return t ? `<i class="fdot" style="--g:${t.color}"></i>${esc(t.name)}` : ""; };
  const filterItems = (count, on) => tagList.length ? [{ sep: "Tags" }, ...tagList.map(t => { const v = `tag-${t.id}`; return { v, label: tagLabel(v), n: count(o => hasTag(o, v)), on: on.has(v), mine: t.mine }; }).filter(x => x.mine || x.n || x.on)] : [];

  function render() {
    let b = $("#pkPill");
    if (!st.packages) { b?.remove(); if (stack.length) closeAll(); return; }
    if (!b) {
      $(".hero-pills").insertAdjacentHTML("beforeend", `<button type="button" class="fu-pill pk-pill" id="pkPill"></button>`);
      b = $("#pkPill"); b.addEventListener("click", () => open({ kind: "list" }));
    }
    const n = pkgs.filter(p => !finished(p)).length;
    b.innerHTML = `${BOX(16)}<span class="lbl">Packages</span>${n ? `<span class="fu-pill-n">${n}</span>` : ""}`;
    b.setAttribute("aria-label", `Packages${n ? `: ${n} on the go` : ""}`);
  }

  /* ---------------- the order sheet ---------------- */
  // Still on its way: the tags and the return window are each one small button until it's tapped
  const coming = o => ["ordered", "shipped"].includes(o.status);
  let sheetOrder = null, tagsOpen = false, windowOpen = false;
  function order(o) { sheetOrder = o ? o.id : null; tagsOpen = windowOpen = false; drawOrder(); }
  function drawOrder() {
    const box = $("#exOrder"), o = sheetOrder && orderById(sheetOrder);
    const small = o && st.tags && coming(o) && !tagsOpen, chip = o && st.returns ? windowChip(o) : "";
    const ret = o && st.returns ? returnHtml(o) + (chip && !small ? `<div class="tags ex-line">${chip}</div>` : "") : "";
    box.hidden = !o || !(st.packages || st.tags || ret);
    if (box.hidden) { box.innerHTML = ""; return; }
    const mine = byOrder.get(o.id) || [];
    const tags = tagList.filter(t => (t.mine && !small) || mine.some(x => x.id === t.id)).map(t => {
      const on = mine.find(x => x.id === t.id), n = on && tagDays(on);
      return `<button type="button" class="tg${on ? " on" : ""}" style="--c:${t.color}" data-tag="${t.id}" aria-pressed="${!!on}"><i></i>${esc(t.name)}${on ? `<small>${n ? dlabel(n) : "today"}</small>` : ""}</button>`;
    }).join("");
    const list = sorted(onOrder.get(o.id) || []).map(p => {
      const back = p.dir === "out", [a, b] = says(p), r = remindOn(p);
      return `<button type="button" class="frow pk-row" style="--c:${color(p)}" data-pk="${p.id}"><span class="pk-ic">${icon(p, 17)}</span>
        <span class="pk-x"><b>${back ? "Return" : "To you"} · ${p.delivered ? `delivered ${short(p.delivered)}` : esc(a.toLowerCase().replace(/^(mon|tue|wed|thu|fri|sat|sun), .*/, () => a))}</b><small>${[esc(p.carrier || p.n), !p.delivered && b, r && r >= TODAY && `reminder ${longDate(r)}`].filter(Boolean).join(" · ")}</small></span>${CH}</button>`; }).join("");
    box.innerHTML = ret + (small ? `${tags ? `<div class="flabel">Tags</div>` : ""}<div class="tags${tags ? "" : " ex-line"}" role="group" aria-label="Tags">${tags}<button type="button" class="tg new" data-tagsopen>+ Add tag</button>${chip}</div>`
      : st.tags ? `<div class="flabel">Tags</div><div class="tags" role="group" aria-label="Tags">${tags}<button type="button" class="tg new" data-tagedit>Edit tags</button></div>` : "")
      + (st.packages ? `<div class="flabel">Packages</div><div class="fgroup">${list}<button type="button" class="frow pk-row pk-add slim" data-pkadd>+ Add tracking number</button></div>` : "");
  }
  // Before it arrives: pick the window early, or see the one it will start with
  function windowChip(o) {
    if (!coming(o) || windowOpen || returnOf.get(o.id)?.sent) return "";
    const w = windowOf.get(o.id), r = returnOf.get(o.id), n = w?.days || r?.days;
    return n ? `<button type="button" class="tg rw" data-retopen>${CAL(14)}${n} days to return</button>` : `<button type="button" class="tg new" data-retopen>+ Return window</button>`;
  }
  function windowHtml(o) {
    const w = windowOf.get(o.id), n = w?.days || returnOf.get(o.id)?.days;
    return `<div class="flabel">Return window</div>
      <div class="fu-days">${RETURN.map(x => `<button type="button" data-ret="${x}" aria-pressed="${x === n}"><b>${x}</b><small>days</small></button>`).join("")}</div>
      <p class="push-hint">The countdown starts when it's delivered. Your next ${esc(o.store)} order starts with the same one.${n ? ` <button type="button" class="linkbtn" data-retoff>Remove</button>` : ""}</p>`;
  }
  // Return by: pick how long the store gives, then the days left. Only once it has arrived.
  function returnHtml(o) {
    const r = returnOf.get(o.id), own = !remember("me") || r?.by === remember("me");
    if (coming(o)) return windowOpen ? windowHtml(o) : "";
    if (!r) return o.status !== "delivered" ? "" : `<div class="flabel">Return by</div>
      <div class="fu-days">${RETURN.map(n => `<button type="button" data-ret="${n}" aria-pressed="false"><b>${n}</b><small>days</small></button>`).join("")}</div>
      <div class="fgroup" style="margin-top:10px"><label class="frow"><span>Or pick the last day</span><input type="date" id="retDay" min="${TODAY}"></label></div>
      <p class="push-hint">Counted from the day it was delivered. Your next ${esc(o.store)} order starts with the same one.</p>`;
    if (!["delivered", "exchange"].includes(o.status)) return "";
    const n = left(r), gives = r.days ? ` · ${esc(o.store)} gives ${r.days} days` : "";
    const btn = (on, w) => `<button type="button" class="rd-sent" data-retsent="${on}">${w}</button>`;
    const big = r.sent ? `<span class="rd-n" style="--c:var(--s-delivered)">${svg('<path d="m5 12 5 5 9-10"/>', 28)}</span><span><b>Sent back</b><small>${longDate(r.sent)}</small></span>${btn(false, "Undo")}`
      : n < 0 ? `<span class="rd-n" style="--c:var(--text-3)">${CAL(28)}</span><span><b>The last day has passed</b><small>${longDate(r.day)}${gives}</small></span>${btn(true, "Sent back")}`
      : `<span class="rd-n num"${n <= SOON ? ` style="--c:var(--t-exchange)"` : ""}>${n}</span><span><b>${n === 1 ? "day left" : "days left"}</b><small>${n ? longDate(r.day) : "Today"}${gives}</small></span>${btn(true, "Sent back")}`;
    return `<div class="flabel">Return by</div><div class="rd-big">${big}</div>${r.sent ? "" : `
      <div class="fgroup" style="margin-top:10px"><label class="frow"><span>Last day</span><input type="date" id="retDay" value="${r.day}"></label>${n < 0 ? "" : `<div class="frow"><span>Remind ${own ? "me" : esc(r.by)}</span><span class="pk-val">7 and 2 days before</span></div>`}</div>`}
      <p class="push-hint"><button type="button" class="linkbtn" data-retoff>Remove countdown</button></p>`;
  }
  $("#exOrder").addEventListener("change", e => {
    // While a year is being typed the date is briefly something like 0002: wait for a real one
    if (e.target.id !== "retDay" || (e.target.value && e.target.value < "2020")) return;
    const o = sheetOrder, day = e.target.value;
    if (day) change(() => api("PUT", `/api/orders/${o}/return`, { day, tz: DEVICE_TZ })); else drawOrder();
  });
  // One at a time, in the order tapped; then the row and the sheet show what the server has
  let line = Promise.resolve();
  const change = fn => line = line.then(async () => {
    try { await fn(); await refresh(); } catch (err) { toast(err.message, "error"); }
    drawOrder();
  });
  $("#exOrder").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    const d = b.dataset, o = sheetOrder;
    if (d.tag) change(() => api(b.getAttribute("aria-pressed") === "true" ? "DELETE" : "PUT", `/api/orders/${o}/tags/${d.tag}`)).then(() => $(`#exOrder [data-tag="${d.tag}"]`)?.focus({ preventScroll: true }));
    else if ("tagsopen" in d) { tagsOpen = true; drawOrder(); $("#exOrder .tg[data-tag]:not(.on), #exOrder [data-tagedit]")?.focus({ preventScroll: true }); }
    else if ("retopen" in d) { windowOpen = true; drawOrder(); $("#exOrder [data-ret]")?.focus({ preventScroll: true }); }
    else if ("tagedit" in d) open({ kind: "tags" });
    // Picked early: the window folds back into its button, now with the days on it
    else if (d.ret) change(async () => { await api("PUT", `/api/orders/${o}/return`, { days: +d.ret, tz: DEVICE_TZ }); windowOpen = false; }).then(() => $("#exOrder [data-retopen]")?.focus({ preventScroll: true }));
    else if (d.retsent) change(() => api("PUT", `/api/orders/${o}/return`, { sent: d.retsent === "true", tz: DEVICE_TZ }));
    else if ("retoff" in d) change(async () => { await api("DELETE", `/api/orders/${o}/return`); windowOpen = false; });
    else if (d.pk) open({ kind: "one", id: +d.pk });
    else if ("pkadd" in d) openAdd("", o);
  });
  // Enter in the date must not save the order
  $("#exOrder").addEventListener("keydown", e => { if (e.target.id === "retDay" && e.key === "Enter") e.preventDefault(); });

  /* ---------------- the packages and tags sheets ---------------- */
  // One backdrop with a stack: the list, then one package or the add form on top. Closing goes one step back.
  const stack = []; let bg = null, wait = 0, returnTo = null;
  function backdrop() {
    if (bg) return bg;
    bg = document.createElement("div"); bg.className = "backdrop"; bg.id = "exBackdrop";
    bg.innerHTML = `<div class="sheet pk-sheet" role="dialog" aria-modal="true" aria-labelledby="exTitle"></div>`;
    document.body.append(bg);
    bg.addEventListener("mousedown", e => { if (e.target === bg) back(); });
    bg.addEventListener("click", onClick); bg.addEventListener("change", onChange); bg.addEventListener("input", onInput);
    bg.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.id === "etNew") newTag(); else if (e.key === "Enter" && e.target.matches("#pkNew")) openAdd(e.target.value); else if (e.key === "Enter" && e.target.matches("#pkNum, #pkNoteNew")) add(); else if (e.key === "Enter" && e.target.matches("#pkNote")) e.target.blur(); });
    return bg;
  }
  const top = () => stack.at(-1), sheetEl = () => backdrop().firstElementChild;
  function open(s) { if (!stack.length) returnTo = document.activeElement; stack.push(s); backdrop().getBoundingClientRect(); draw(true); bg.classList.add("open"); watch(); setTimeout(() => (sheetEl().querySelector("[data-focus]") || sheetEl().querySelector("[data-x]"))?.focus({ preventScroll: true }), 60); }
  async function back() { await flushNote(); stack.pop(); if (stack.length) draw(true); else closeAll(); drawOrder(); }
  function closeAll() { stack.length = 0; clearTimeout(wait); bg?.classList.remove("open"); returnTo?.isConnected && returnTo.focus?.({ preventScroll: true }); returnTo = null; }
  // While a new one is being looked up, keep asking for a couple of minutes
  function watch(n = 0) {
    clearTimeout(wait);
    if (!stack.length || n > 30 || !pkgs.some(p => p.checking)) return;
    wait = setTimeout(async () => { try { if (await loadState()) { renderAll(); drawOrder(); if (top() && top().kind !== "add" && document.activeElement?.id !== "pkNote" && !["pkNew", "etNew"].includes(document.activeElement?.id)) draw(); } } catch (e) {} watch(n + 1); }, 4000);
  }

  const head = (t, s) => `<div class="sheet-head"><div><h3 id="exTitle">${t}</h3><p class="sheet-sub">${s}</p></div><button type="button" class="icon-btn" data-x aria-label="${stack.length > 1 ? "Back" : "Close"}">${svg('<path d="M6 6l12 12M18 6 6 18" stroke-width="3"/>', 12)}</button></div>`;
  const sw = (t, on, d, h = "") => `<label class="frow ex-row"><span>${t}${h ? `<small>${h}</small>` : ""}</span><input type="checkbox" class="switch" role="switch" ${d} ${on ? "checked" : ""}></label>`;
  const dayBtns = on => `<div class="fu-days">${REMIND.map(n => `<button type="button" data-days="${n}" aria-pressed="${n === on}"><b>${n}</b><small>days</small></button>`).join("")}</div>`;
  const noPush = () => push.on ? "" : `<p class="push-hint">Notifications are off on this device. Turn them on in Settings (tap the logo) to get these.</p>`;

  function draw(fresh) {
    const s = top(), el = sheetEl(), y = el.scrollTop;
    el.innerHTML = s.kind === "list" ? listHtml(s) : s.kind === "add" ? addHtml(s) : s.kind === "tags" ? tagsHtml() : oneHtml(s);
    el.scrollTop = fresh ? 0 : y;
  }
  const pkRow = p => {
    const [a, b, cls] = says(p), place = p.events[0]?.p, r = remindOn(p), n = r && days(TODAY, r);
    const l1 = r && n >= 0 ? (n ? `Reminder in ${dlabel(n)}` : "Reminder today") : p.state === "out" ? "Out for delivery" : p.delivered ? "" : place ? (trouble(p) ? `Last seen ${place}` : place) : "";
    return `<button type="button" class="pk" style="--c:${color(p)}" data-pk="${p.id}">${pic(p)}<span><b>${esc(nameOf(p))}</b><small>${esc([l1, p.carrier || p.n].filter(Boolean).join(" · "))}</small><span class="bar4" aria-hidden="true">${[0, 1, 2, 3].map(i => `<i class="${i < stage(p) ? "d" : ""}"></i>`).join("")}</span></span><span class="${cls}">${esc(a)}<small>${esc(b)}</small></span></button>`;
  };
  function listHtml(s) {
    const on = sorted(pkgs.filter(p => !finished(p))), inn = on.filter(p => p.dir === "in"), out = on.filter(p => p.dir === "out"), done = pkgs.filter(finished).sort((a, b) => b.delivered.localeCompare(a.delivered) || b.id - a.id);
    const group = (t, l) => l.length ? `<div class="flabel">${t}</div><div class="pk-list">${l.map(pkRow).join("")}</div>` : "";
    return head("Packages", [inn.length && `${inn.length} coming`, out.length && `${out.length} going back`].filter(Boolean).join(" · ") || "Nothing on the go")
      + `<div class="pk-in"><input id="pkNew" placeholder="Paste a tracking number" aria-label="Tracking number" maxlength="500" autocomplete="off" autocapitalize="characters" spellcheck="false"><button type="button" class="btn btn-primary" data-new>Add</button></div>`
      + group("Coming", inn) + group("Going back", out)
      + (pkgs.length ? "" : `<div class="pk-none"><b>No packages yet</b>Paste a tracking number to follow it, coming or going back.</div>`)
      + (done.length ? `<div class="flabel">Finished</div>${s.done ? `<div class="pk-list">` : `<div class="fgroup">`}<button type="button" class="frow pk-row slim" data-done aria-expanded="${!!s.done}"><span class="pk-x">${done.length} package${done.length === 1 ? "" : "s"}</span>${CH}</button>${s.done ? done.map(pkRow).join("") : ""}</div>` : "")
      + (st.live ? "" : `<p class="push-hint">Live tracking isn't set up yet, so these don't update by themselves. Open one to mark it delivered.</p>`);
  }

  /* your own list of tags */
  function tagsHtml() {
    const yours = tagList.filter(t => t.mine), more = tagList.filter(t => !t.mine), me = remember("me");
    const row = (t, end) => `<div class="et" style="--c:${t.color}"><i></i><span>${esc(t.name)}${!t.mine && t.by && t.by !== me ? `<small>made by ${esc(t.by)}</small>` : ""}</span>${end}</div>`;
    return head("Edit tags", "Only changes your own list")
      + `<div class="pk-in"><input id="etNew" placeholder="New tag" aria-label="New tag" maxlength="24" autocomplete="off" enterkeyhint="done"><button type="button" class="btn btn-primary" data-etnew>Add</button></div><p class="add-error" id="etError" role="alert"></p>`
      + (yours.length ? `<div class="flabel">Your tags</div><div class="pk-list">${yours.map(t => row(t, `<button type="button" class="et-x" data-etoff="${t.id}" aria-label="Remove ${esc(t.name)}">${X(14)}</button>`)).join("")}</div>` : "")
      + (more.length ? `<div class="flabel">Add to yours</div><div class="pk-list">${more.map(t => row(t, `<button type="button" class="et-a" data-eton="${t.id}" aria-label="Add ${esc(t.name)}">Add</button>`)).join("")}</div>` : "")
      + `<p class="push-hint">Removing a tag only takes it off your list. Orders that already have it keep it.</p>`;
  }
  // What's typed stays through a change; at: which button to land on, so a keyboard keeps its place
  async function tagChange(fn, at) {
    let bad = "";
    await (line = line.then(async () => { try { await fn(); } catch (e) { bad = e.message; } await refresh().catch(() => {}); }));
    drawOrder(); if (top()?.kind !== "tags") return !bad;
    const typed = $("#etNew").value; draw(); $("#etNew").value = typed; $("#etError").textContent = bad;
    if (at) { const l = sheetEl().querySelectorAll("[data-etoff], [data-eton]"); l[Math.min(at.i, l.length - 1)]?.focus({ preventScroll: true }); }
    return !bad;
  }
  async function newTag() {
    const name = $("#etNew").value.trim(); if (!name) return $("#etNew").focus();
    const ok = await tagChange(() => api("POST", "/api/tags", { name }));
    const el = $("#etNew"); if (el) { if (ok) el.value = ""; el.focus({ preventScroll: true }); }
  }

  /* add one */
  function openAdd(number = "", orderId = null) {
    const o = orderId && orderById(orderId), dir = o && !["ordered", "shipped"].includes(o.status) ? "out" : "in";
    open({ kind: "add", number: Carriers.find(number) || number.trim(), order: o ? o.id : null, dir, note: "", alerts: { delivered: true, late: true, out: false }, remind: dir === "out" ? 7 : null });
  }
  const badge = v => { const c = Carriers.carrier(Carriers.find(v)); return c ? `<b class="pw-t ok">${svg('<path d="m5 12 5 5 9-10"/>', 13)}${c}</b>` : ""; };
  function addHtml(s) {
    const o = s.order && orderById(s.order);
    const recent = [...orders].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id).slice(0, 150);
    if (o && !recent.includes(o)) recent.unshift(o);
    return head("Add a package", "The carrier fills itself in")
      + `<div class="pk-in"><input id="pkNum" class="num" value="${esc(s.number)}" placeholder="Tracking number" aria-label="Tracking number" maxlength="500" autocomplete="off" autocapitalize="characters" spellcheck="false" ${s.number ? "" : "data-focus"}><span id="pkBadge" style="display:contents">${badge(s.number)}</span></div>
      <div class="seg pk-seg" role="group" aria-label="Which way"><button type="button" data-dir="in" aria-pressed="${s.dir === "in"}">Coming to me</button><button type="button" data-dir="out" aria-pressed="${s.dir === "out"}">Going back</button></div>
      <div class="fgroup" style="margin-top:14px"><label class="frow pk-sel"><span>For order</span><span class="pk-val">${o ? `${tile(o.store)}<span class="pk-o">${esc(o.store)} · ${money.format(o.amount)}</span>` : "None"} ${CH}</span>
        <select id="pkOrder" aria-label="For order"><option value="">None</option>${recent.map(x => `<option value="${x.id}"${x.id === s.order ? " selected" : ""}>${esc(x.store)} · ${money.format(x.amount)} · ${short(x.date)} · ${esc(x.by)}</option>`).join("")}</select></label>
        <label class="frow"><span>Note</span><input id="pkNoteNew" maxlength="120" placeholder="Optional" value="${esc(s.note)}"></label></div>
      <p class="push-hint">No order? Leave it blank and the package stands on its own. Only you see it then.</p>
      <div class="flabel">Tell me when it's</div><div class="fgroup">${sw("Delivered", s.alerts.delivered, 'data-new-al="delivered"')}${sw("Late or stuck", s.alerts.late, 'data-new-al="late"')}${sw("Out for delivery", s.alerts.out, 'data-new-al="out"')}</div>
      <div class="flabel">Remind me after it's delivered</div>${dayBtns(s.remind)}${noPush()}
      <p class="add-error" id="pkError" role="alert"></p>
      <div class="sheet-foot" style="margin-top:12px"><button type="button" class="btn btn-primary" data-add>Add package</button></div>`;
  }
  async function add() {
    const s = top(), err = $("#pkError"), b = sheetEl().querySelector("[data-add]");
    if (!Carriers.find(s.number)) { err.textContent = s.number ? "That doesn't look like a tracking number." : "Paste the tracking number first."; $("#pkNum").focus(); return; }
    if (b.disabled) return; b.disabled = true;
    try { await api("POST", "/api/packages", { number: s.number, order: s.order, dir: s.dir, note: s.note, alerts: s.alerts, remind: s.remind, tz: DEVICE_TZ }); }
    catch (e) { err.textContent = e.message; b.disabled = false; return; }
    stack.pop();
    await refresh().catch(() => {});
    drawOrder();
    if (stack.length) { draw(true); watch(); } else { closeAll(); watchQuietly(); }
    toast("Package added");
  }
  // Added straight from an order: its line there fills in too
  function watchQuietly(n = 0) {
    if (n > 20 || stack.length || !pkgs.some(p => p.checking)) return;
    setTimeout(async () => { try { if (await loadState()) { renderAll(); drawOrder(); } } catch (e) {} watchQuietly(n + 1); }, 4000);
  }

  /* one package */
  const PROBLEM = { quota: "This month's live tracking is used up. It picks up again when the new month starts, or mark it delivered yourself.", key: "Live tracking isn't working right now. You can still mark it delivered yourself.", number: "The tracking service doesn't recognise this number. Check it, or mark it delivered yourself." };
  const whenScan = v => { const d = v.slice(0, 10); return `${d === TODAY ? "Today" : d === plus(TODAY, -1) ? "Yesterday" : short(d)}${v.length > 10 ? `, ${at(v.slice(11)).replace(/^(\d+) /, "$1:00 ")}` : ""}`; };
  function oneHtml(s) {
    const p = pkgs.find(x => x.id === s.id);
    if (!p) return head("Package", "") + `<div class="pk-none"><b>It isn't there any more</b>Someone removed it.</div>`;
    const back = p.dir === "out", o = orderOf(p), [a, b] = says(p), t = trouble(p), full = d => parse(d).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
    const unseen = !p.delivered && (!st.live || p.problem);
    const big = p.delivered ? ["Delivered", `${full(p.delivered)}${p.deliveredAt ? ` at ${at(p.deliveredAt)}` : ""} · ${p.delivered === TODAY ? "today" : `${dlabel(days(p.delivered, TODAY))} ago`}${p.manual ? " · marked by hand" : ""}`, "ok-t"]
      : t ? [a, b[0].toUpperCase() + b.slice(1), "warn-t"]
      : p.eta ? [p.eta === TODAY || p.eta === plus(TODAY, 1) ? relDay(p.eta) : full(p.eta), `Estimated arrival${p.etaBy ? `, by ${at(p.etaBy)}` : ""}`, ""]
      : p.checking ? ["Looking it up…", "The first look can take a minute", ""]
      : unseen ? ["Not tracked live", PROBLEM[p.problem] || "Live tracking isn't set up yet. You can mark it delivered yourself.", ""]
      : p.state === "pending" && fresh(p) ? ["Waiting", "No tracking details yet. They can take a while to come through, so it keeps checking.", ""]
      : [a, b[0].toUpperCase() + b.slice(1), ""];
    const n = stage(p), when = d => d ? short(d) : "—", rOn = remindOn(p);
    const steps = [["Label", p.steps.label], ["Moving", p.steps.moving], ["Out", p.steps.out], ["Delivered", p.delivered]];
    const track = unseen || p.manual ? "" : `<div class="htrk"><div class="htrk-in" style="--n:4" role="list"><i class="ht-rail" style="left:12.5%;right:12.5%"></i>${steps.map(([w, d], i) =>
      `<div class="ht-step${i === n - 1 ? " now" : i >= n ? " todo" : ""}" role="listitem" data-s="${p.delivered ? "delivered" : t ? "exchange" : "shipped"}"><i class="ht-dot"></i><b>${w}</b><small>${when(d)}</small></div>`).join("")}</div></div>`;
    const scans = p.events.length ? `<div class="flabel">Latest</div><div class="fgroup scans">${(s.all ? p.events : p.events.slice(0, 3)).map(e => `<div><span>${esc(e.t)}${e.p ? `<br><small>${esc(e.p)}</small>` : ""}</span><small>${whenScan(e.at)}</small></div>`).join("")}</div>` : "";
    const mine = !remember("me") || p.by === remember("me");
    const remind = `<div class="flabel">Remind ${mine ? "me" : esc(p.by)} after it's delivered</div>${dayBtns(p.remind)}
      <div class="fgroup" style="margin-top:10px">${rOn ? `<div class="frow"><span>Remind on</span><span class="pk-val">${rOn < TODAY ? `Sent ${longDate(rOn)}` : `${longDate(rOn)} at 9 AM`}</span></div>` : ""}<label class="frow"><span>Note</span><input id="pkNote" maxlength="120" placeholder="${back ? "Check the refund came" : "Optional"}" value="${esc(p.note)}"></label></div>`;
    const alerts = p.delivered ? "" : `<div class="flabel">Alerts</div><div class="fgroup">${sw("Out for delivery", p.alerts.out, 'data-al="out"')}${sw("Delivered", p.alerts.delivered, 'data-al="delivered"')}${sw("Late or stuck", p.alerts.late, 'data-al="late"', "No scans for 5 days, or past its date")}</div>`;
    const site = Carriers.onSite(p.carrier);
    return head(`${esc(nameOf(p))}${back && (o || !p.note) ? " return" : ""}`, `${p.carrier ? esc(p.carrier) + " · " : ""}<span class="num">${esc(p.n)}</span>`)
      + `<div class="eta"><b class="${big[2]}">${esc(big[0])}</b><small>${esc(big[1])}</small></div>${track}`
      + (unseen || p.manual ? `<div class="fgroup"><label class="frow"><span>Delivered on</span><input type="date" id="pkDate" max="${TODAY}" value="${p.delivered || ""}"></label></div>` : "")
      + (p.delivered ? remind + scans : scans + alerts + remind)
      + (mine ? noPush() : `<p class="push-hint">${esc(p.by)} added this, so alerts and the reminder go to them.</p>`)
      + `<div class="sheet-foot"><button type="button" class="btn btn-danger" data-rm>Remove</button>${p.delivered ? `<button type="button" class="btn btn-primary" data-x>Done</button>`
        : `<a class="btn btn-ghost" href="${esc(Carriers.link(p.carrier, p.n))}" target="_blank" rel="noopener noreferrer">${site ? `Open on ${site}` : "Look it up"}</a>`}</div>`;
  }
  async function patch(body) {
    const id = top()?.id; if (!id) return;
    try { await api("PATCH", `/api/packages/${id}`, { ...body, tz: DEVICE_TZ }); } catch (e) { toast(e.message, "error"); }
    await refresh().catch(() => {});
    drawOrder(); if (top()?.id === id) draw();
  }
  async function flushNote() { const s = top(), i = $("#pkNote"), p = s?.kind === "one" && pkgs.find(x => x.id === s.id); if (p && i && i.value.trim() !== p.note) { const v = i.value.trim(); p.note = v; await patch({ note: v }); } }

  function onInput(e) {
    const s = top();
    if (e.target.id === "pkNum") { const n = /https?:/i.test(e.target.value) && Carriers.find(e.target.value); if (n) e.target.value = n; s.number = e.target.value; $("#pkBadge").innerHTML = badge(s.number); $("#pkError").textContent = ""; }
    if (e.target.id === "pkNoteNew") s.note = e.target.value;
  }
  function onChange(e) {
    const s = top(), t = e.target;
    if (t.id === "pkOrder") { s.order = +t.value || null; draw(); $("#pkOrder").focus({ preventScroll: true }); }
    else if (t.dataset.newAl) s.alerts[t.dataset.newAl] = t.checked;
    else if (t.dataset.al) patch({ alerts: { [t.dataset.al]: t.checked } });
    else if (t.id === "pkNote") flushNote();
    else if (t.id === "pkDate") patch({ delivered: t.value || null });
  }
  function onClick(e) {
    const b = e.target.closest("button"); if (!b) return;
    const s = top(), d = b.dataset;
    if ("x" in d) back();
    else if ("new" in d) openAdd($("#pkNew").value);
    else if ("etnew" in d) newTag();
    else if (d.etoff || d.eton) { const at = { i: [...sheetEl().querySelectorAll("[data-etoff], [data-eton]")].indexOf(b) }; tagChange(() => api(d.etoff ? "DELETE" : "PUT", `/api/tags/${d.etoff || d.eton}`), at); }
    else if (d.pk) open({ kind: "one", id: +d.pk });
    else if ("done" in d) { s.done = !s.done; draw(); sheetEl().querySelector("[data-done]").focus({ preventScroll: true }); }
    else if (d.dir) { if (s.remind === (s.dir === "out" ? 7 : null)) s.remind = d.dir === "out" ? 7 : null; s.dir = d.dir; draw(); }
    else if (d.days) { const n = +d.days; if (s.kind === "add") { s.remind = s.remind === n ? null : n; draw(); } else patch({ remind: b.getAttribute("aria-pressed") === "true" ? null : n }); }
    else if ("add" in d) add();
    else if ("rm" in d) {
      const p = pkgs.find(x => x.id === s.id), o = orderOf(p);
      askConfirm({ store: o?.store, title: "Remove this package?", ok: "Remove", html: `Its tracking, alerts and reminder go with it.${o ? " The order stays." : ""}`,
        onOk: async () => { try { await api("DELETE", `/api/packages/${p.id}`); } catch (err) { return toast(err.message, "error"); } stack.pop(); await refresh().catch(() => {}); drawOrder(); stack.length ? draw(true) : closeAll(); toast("Package removed"); } });
    }
  }
  document.addEventListener("keydown", e => { if (e.key === "Escape" && stack.length && !document.querySelector(".confirm-bg.open, #whoBg.open")) { e.stopImmediatePropagation(); back(); } }, true);

  // From a notification (?package=12)
  function openLink(id) {
    if (!st.packages || !pkgs.some(p => p.id === id)) return false;
    closeAll(); setView("orders"); open({ kind: "one", id }); return true;
  }

  /* ---------------- Settings ---------------- */
  function settings() {
    $("#extrasBody").innerHTML = `<div class="flabel">Extras</div><div class="fgroup">${sw("Packages", st.packages, 'data-ex="packages"', "Track shipments and returns by tracking number")}${sw("Tags", st.tags, 'data-ex="tags"', "Note where an order stands, like Contacted or In limbo")}${sw("Return deadlines", st.returns, 'data-ex="returns"', "A countdown to the last day you can send something back")}</div><p class="push-hint">Only changes what you see. Turning one off hides it and keeps what you saved.</p>`;
  }
  // (app.js calls settings() again when someone else is picked for this device)
  $("#extrasBody").addEventListener("change", async e => {
    const k = e.target.dataset.ex; if (!k) return;
    try { await api("PUT", "/api/extras", { [k]: e.target.checked }); await refresh(); } catch (err) { toast(err.message, "error"); }
    settings();
  });

  return { load, render, row, order, settings, matches, filterKeys, filterItems, tagLabel, openLink };
})();

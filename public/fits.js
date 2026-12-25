/* Store Lists · Fits: outfits saved in Up Next, with where to buy each piece (server/fits.js, FITS.md).

   - Loaded after app.js and uses its data and helpers. app.js calls load() and render() with everything else.
   - Up Next has a Lists | Fits switch. An opened fit is a page with its own history entry (#next/fit-3), so Back works.
   - Each piece shows its main pick, two alternatives, and "+n more" for all of them. Swapping saves for everyone,
     like the lists.
   - New Fit: a photo or link → the pieces it found (leave some out, add one) → saved, and each piece fills in as it's
     found. Nothing is lost if the page closes meanwhile. */
window.Fits = (() => {
  const $ = s => document.querySelector(s);
  const I = (d, s = 15) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICON = { check: I('<path d="m5 12.5 4.5 4.5L19 7.5"/>'), x: I('<path d="M6 6l12 12M18 6 6 18"/>', 12), back: I('<path d="m15 5-7 7 7 7"/>') };
  const m = n => moneyB(Math.round(n * 100) / 100);
  let list = [], canFind = false, tab = remember("nextTab") === "fits" ? "fits" : "lists";
  let open = null, fit = null, timer = 0;       // the opened fit's id, its details once loaded, the wait for its pieces
  let sheet = null;                             // { kind: "new" | "piece" | "edit", … }
  let first = +(location.hash.match(/^#next\/fit-(\d+)$/)?.[1] || 0); // a reload on an opened fit opens it again

  const tabOpen = () => tab === "fits";
  const closeBtn = `<button type="button" class="icon-btn" data-f="close" aria-label="Close">${ICON.x}</button>`;
  const picked = p => p.options.find(o => o.id === p.pick);
  const total = f => f.pieces.reduce((t, p) => t + (picked(p)?.price || 0), 0);
  const nPieces = n => `${n} piece${n === 1 ? "" : "s"}`;
  // The product's picture; if the shop's copy is gone, a shirt
  const pic = o => `<span class="ft-th">${SHIRT}${o?.image ? `<img src="${esc(o.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ""}</span>`;
  const TAG = { exact: "Exact", close: "Close", similar: "Similar" };
  const tag = o => { const t = TAG[o.match] || "Close"; return `<span class="ft-tag" data-t="${t}">${t}</span>`; };
  // Who in the squad has bought from a store: their order was delivered or kept (stored as "credited")
  const doneBy = store => [...new Set(orders.filter(o => o.store === store && (o.status === "delivered" || o.status === "credited")).map(o => o.by))];
  const known = (o, people) => {
    const who = doneBy(o.store);
    if (!who.length) return o.listed ? `<span class="ft-k"><span>In our stores</span></span>` : "";
    const names = esc("Ordered here: " + who.join(", "));
    return `<span class="ft-k done" title="${names}">${people ? `<i role="img" aria-label="${names}">${who.slice(0, 3).map(avatar).join("")}</i>` : ICON.check}<span>Done before</span></span>`;
  };
  document.addEventListener("error", e => { if (e.target.matches?.(".ft-th img")) e.target.remove(); }, true);

  /* ---------------- Up Next: the switch and the cards ---------------- */
  function load(st) { list = st.fits || []; canFind = !!st.fitFinder; }
  function render() {
    document.querySelectorAll("#nextTabs [data-tab]").forEach(b => b.setAttribute("aria-pressed", b.dataset.tab === tab));
    $("#nextLists").hidden = tabOpen(); $("#nextFits").hidden = !tabOpen();
    $("#fitNew").hidden = !tabOpen() || !canFind; $("#fitNew").innerHTML = `${PLUS}New fit`;
    if (tabOpen()) {
      $("#nextSummary").textContent = list.length ? `${list.length} fit${list.length === 1 ? "" : "s"} saved` : "No fits yet";
      $("#nextFits").innerHTML = list.length ? `<div class="ft-grid">${list.map(f => `
        <button type="button" class="ft-card" data-fit="${f.id}"><span class="ft-ph"><img src="${f.photo}" alt="" loading="lazy">${f.by ? avatar(f.by) : ""}</span>
          <b>${esc(f.name)}</b><small class="num">${f.finding ? "Finding pieces…" : `${nPieces(f.n)} · ${m(f.total)}`}</small></button>`).join("")}</div>
        <p class="foot">Everyone can see every fit</p>`
        : `<div class="ps-empty"><span class="thumb" style="--h:210">${SHIRT}</span><strong>No fits yet</strong><p>${canFind ? "Add a screenshot of an outfit and get where to buy each piece." : "Saved outfits show up here."}</p></div>`;
    }
    if (first) { const id = first; first = 0; if (list.some(f => f.id === id)) { tab = "fits"; render(); show(id);
      setTimeout(() => { if (open === id) history.replaceState({ sl: 1, v: "next", p: null, fit: id }, "", "#next/fit-" + id); }, 0); } } // after squad.js's start()
  }
  $("#nextTabs").addEventListener("click", e => {
    const b = e.target.closest("[data-tab]");
    if (b && b.dataset.tab !== tab) { tab = b.dataset.tab; remember("nextTab", tab); render(); renderPlans(); }
    if (e.target.closest("#fitNew")) openNew();
  });
  $("#nextFits").addEventListener("click", e => { const b = e.target.closest("[data-fit]"); if (b) openFit(+b.dataset.fit); });

  /* ---------------- an opened fit ---------------- */
  let homeY = 0;
  function openFit(id) {
    homeY = scrollY; show(id);
    history.pushState({ sl: 1, v: "next", p: null, fit: id, pushed: true }, "", "#next/fit-" + id);
  }
  function show(id) {
    open = id; fit = null; clearTimeout(timer);
    $("#nextHome").hidden = true; $("#fitPage").hidden = false;
    renderFit(); scrollTo({ top: 0 }); get();
  }
  function hide() {
    if (!open) return false;
    open = fit = null; clearTimeout(timer); closeSheetF();
    $("#fitPage").hidden = true; $("#fitPage").innerHTML = ""; $("#nextHome").hidden = false; render();
    return true;
  }
  function close() {
    if (!open) return false;
    if (history.state?.pushed && history.state.fit) history.back();
    else { hide(); history.replaceState({ sl: 1, v: "next", p: null }, "", "#next"); }
    return true;
  }
  addEventListener("popstate", e => {
    const id = e.state?.fit;
    if (id && id !== open) { tab = "fits"; render(); show(id); }
    else if (!id && hide()) scrollTo({ top: homeY });
  });
  document.addEventListener("appview", e => { if (e.detail !== "next") hide(); });

  // Its details; while pieces are being found, again every 2 seconds
  async function get() {
    const id = open; clearTimeout(timer);
    try {
      const f = await api("GET", "/api/fits/" + id);
      if (id !== open) return;
      const was = fit; fit = f;
      if (JSON.stringify(was) !== JSON.stringify(f)) { renderFit(); if (sheet?.kind === "piece") renderSheet(); }
      const waiting = f.pieces.some(p => p.state === "finding");
      if (waiting) timer = setTimeout(get, 2000);
      else if (was?.pieces.some(p => p.state === "finding")) refresh().catch(() => {});
    } catch (err) {
      if (id !== open) return;
      if (/no longer exists/.test(err.message)) { toast(err.message, "error"); close(); return refresh().catch(() => {}); }
      if (fit) timer = setTimeout(get, 5000); else { $("#fitPage").querySelector(".ft-wait").textContent = err.message; }
    }
  }

  // The two alternatives under the main pick: the best from our stores (or the next best, when the main pick is from one),
  // then the cheapest good one
  function alts(p) {
    const main = picked(p), rest = p.options.filter(o => o !== main);
    const a = (main?.listed ? rest.find(o => o.store !== main.store) : rest.find(o => o.listed)) || rest[0];
    const others = rest.filter(o => o !== a), cheap = others.filter(o => o.match !== "similar").sort((x, y) => x.price - y.price);
    return [a, cheap.find(o => o.store !== a.store) || cheap[0] || others[0]].filter(Boolean);
  }
  function pieceHtml(p, i) {
    const o = picked(p), num = `<i>${i + 1}</i>`;
    if (!o) {
      const msg = p.state === "finding" ? "Finding where to buy it…" : p.state === "failed" ? "The search didn't finish" : "Nothing found for this one";
      return `<section class="ft-piece" data-piece="${p.id}"><div class="ft-row${p.state === "finding" ? " wait" : ""}"><span class="ft-th">${SHIRT}${num}</span>
        <span class="ft-i"><span class="ft-n">${esc(p.label)}</span><span class="ft-m">${msg}</span></span>
        ${p.state !== "finding" && canFind ? `<button type="button" class="ft-chip" data-f="again">Try again</button>` : ""}</div></section>`;
    }
    const two = alts(p), more = p.options.length - 1 - two.length;
    return `<section class="ft-piece" data-piece="${p.id}" aria-label="${esc(p.label)}">
      <div class="ft-row"><button type="button" class="ft-main" data-f="all" aria-label="${esc(p.label)}: ${esc(o.name)}, ${esc(o.store)}, ${m(o.price)}. See every option">
          ${pic(o).replace("</span>", num + "</span>")}<span class="ft-i"><span class="ft-n">${esc(o.name)}</span><span class="ft-m">${tile(o.store)}<span>${esc(o.store)}</span></span>${known(o, true)}</span>
          <span class="ft-r num"><b>${m(o.price)}</b>${tag(o)}</span></button>
        <a class="ft-ic" href="${esc(safeUrl(o.link))}" target="_blank" rel="noopener noreferrer" aria-label="Open ${esc(o.name)} at ${esc(o.store)}">${EXT}</a></div>
      ${two.length ? `<div class="ft-alts">${two.map(a => `<button type="button" class="ft-alt" data-f="swap" data-o="${esc(a.id)}" aria-label="Swap for ${esc(a.name)}, ${esc(a.store)}, ${m(a.price)}">${pic(a)}<span><span>${esc(a.store)}</span><b class="num">${m(a.price)}</b>${known(a)}</span></button>`).join("")}
        ${more > 0 ? `<button type="button" class="ft-more" data-f="all" aria-label="See ${more} more for ${esc(p.label)}">+${more}<span> more</span></button>` : ""}</div>` : ""}
    </section>`;
  }
  function renderFit() {
    const card = list.find(f => f.id === open), f = fit || card; if (!open) return;
    if (!f) { $("#fitPage").innerHTML = `<p class="ft-wait">Loading…</p>`; return; }
    const mine = fit && (!fit.starter || ME?.role === "owner");
    const top = `<div class="ft-top"><button type="button" class="sq-back" data-f="back">${ICON.back}<span>Fits</span></button>${mine ? `<button type="button" class="btn btn-ghost" data-f="edit">Edit</button>` : ""}</div>`;
    const src = fit && safeUrl(fit.link), ready = fit?.pieces.filter(picked).length || 0, finding = fit?.pieces.some(p => p.state === "finding");
    const when = fit?.pieces.map(p => p.checked).filter(Boolean).sort()[0];
    $("#fitPage").innerHTML = `<div class="ft-page">${top}
      <div class="ft-hero"><span class="ft-ph"><img src="${f.photo}" alt="${esc(f.name)}">${(fit?.pieces || []).map((p, i) => p.x == null ? "" : `<button type="button" class="ft-dot" data-piece="${p.id}" data-f="all" style="left:${p.x}%;top:${p.y}%" aria-label="${esc(p.label)}">${i + 1}</button>`).join("")}</span>
        <div><div><h1>${esc(f.name)}</h1>${f.by || src ? `<p class="ft-by">${f.by ? avatar(f.by) + esc(f.by) : ""}${f.by && src ? " · " : ""}${src ? `<a class="ft-src" href="${esc(src)}" target="_blank" rel="noopener noreferrer">${esc(hostOf(src))}</a>` : ""}</p>` : ""}</div>
          <p class="ft-tot num">${fit && !total(fit) && fit.pieces.some(p => p.state === "finding") ? "…" : m(fit ? total(fit) : card.total)}</p><p class="ft-note">${nPieces(fit ? fit.pieces.length : card.n)}</p></div></div>
      ${fit ? `<div class="ft-list-w">${fit.pieces.map(pieceHtml).join("")}
        <div class="ft-acts"><button type="button" class="btn btn-primary" data-f="add" ${ready && !finding ? "" : "disabled"}>${finding ? "Finding the rest…" : "Add all to Up Next"}</button></div>
        ${when ? `<p class="ft-cap">Prices from ${new Date(when).toLocaleDateString("en-US", { month: "short", day: "numeric" })}; check the store before you buy.${canFind && !finding ? ` <button type="button" class="ft-text-btn" data-f="recheck">Check again</button>` : ""}</p>` : ""}</div>` : `<p class="ft-wait">Loading…</p>`}</div>`;
  }
  const pieceAt = el => fit?.pieces.find(p => p.id === +el.closest("[data-piece]")?.dataset.piece);
  $("#fitPage").addEventListener("click", e => {
    const b = e.target.closest("[data-f]"); if (!b || b.disabled) return;
    const p = pieceAt(b);
    switch (b.dataset.f) {
      case "back": close(); break;
      case "all": if (p?.options.length) openSheet_({ kind: "piece", id: p.id }); else b.closest(".ft-dot") && document.querySelector(`.ft-piece[data-piece="${p.id}"]`)?.scrollIntoView({ block: "center" }); break;
      case "swap": pick(p, b.dataset.o); break;
      case "again": lookAgain(`/api/fit-pieces/${p.id}/again`, {}); break;
      case "recheck": lookAgain(`/api/fits/${open}/again`, {}); break;
      case "add": add(b); break;
      case "edit": openSheet_({ kind: "edit" }); break;
    }
  });
  async function pick(p, id) {
    const was = p.pick; if (was === id) return;
    p.pick = id; renderFit(); if (sheet?.kind === "piece") renderSheet();
    try { await api("PATCH", `/api/fit-pieces/${p.id}`, { pick: id }); const c = list.find(f => f.id === open); if (c && fit) c.total = total(fit); }
    catch (err) { p.pick = was; renderFit(); if (sheet?.kind === "piece") renderSheet(); toast(err.message, "error"); }
  }
  async function lookAgain(url, body) {
    try { await api("POST", url, body); await get(); return true; } catch (err) { toast(err.message, "error"); return false; }
  }
  // To the Up Next of whoever is using this device
  async function add(btn, ids) {
    btn.disabled = true;
    try {
      if (!ME && !remember("me")) await askWho();
      const who = ME?.name || remember("me");
      const r = await api("POST", `/api/fits/${open}/add`, { person: who, pieces: ids });
      r.plans.forEach(id => planJustAdded.add(id));
      await refresh();
      const n = r.items.length;
      if (!n) toast("Already in your Up Next");
      else toast(`${nPieces(n)} added to your Up Next`, "", { label: "Undo", fn: () => run(async () => {
        for (const id of r.items) await api("DELETE", `/api/items/${id}`);
        for (const id of r.plans) if (!plans.find(p => p.id === id)?.items.some(i => !r.items.includes(i.id))) await api("DELETE", `/api/plans/${id}`);
        await refresh();
      }).catch(() => {}) });
    } catch (err) { toast(err.message, "error"); }
    if (btn.isConnected) btn.disabled = false;
  }

  /* ---------------- sheets ---------------- */
  let back = null;
  function openSheet_(s) { back = document.activeElement; sheet = s; renderSheet(); $("#fitBackdrop").classList.add("open"); $("#fitSheet").scrollTop = 0; setTimeout(() => $("#fitSheet .icon-btn")?.focus({ preventScroll: true }), 50); }
  function closeSheetF() { sheet = null; $("#fitBackdrop").classList.remove("open"); back?.isConnected && back.focus?.({ preventScroll: true }); back = null; }
  $("#fitBackdrop").addEventListener("mousedown", e => { if (e.target.id === "fitBackdrop" && !(sheet?.kind === "new" && sheet.photo)) closeSheetF(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && sheet && !document.querySelector(".confirm-bg.open, #whoBg.open")) { e.stopImmediatePropagation(); closeSheetF(); } }, true);
  const renderSheet = () => ({ new: sheetNew, piece: sheetPiece, edit: sheetEdit })[sheet.kind]();

  // Every option for one piece
  function sheetPiece() {
    const p = fit?.pieces.find(x => x.id === sheet.id); if (!p) return closeSheetF();
    const sel = picked(p), hint = $("#ftHint")?.value || "", focused = document.activeElement?.id === "ftHint", y = $("#fitSheet").scrollTop;
    const row = o => `<div class="ft-row"><button type="button" class="ft-main" data-f="pick" data-o="${esc(o.id)}" aria-pressed="${o === sel}">${pic(o)}<span class="ft-i"><span class="ft-n">${esc(o.name)}</span><span class="ft-m">${tile(o.store)}<span>${esc(o.store)}${o.color ? ` · ${esc(o.color)}` : ""}</span></span>${known(o, true)}</span>
        <span class="ft-r num"><b>${m(o.price)}</b>${tag(o)}</span><span class="ft-ic ${o === sel ? "on" : "off"}">${o === sel ? ICON.check : ""}</span></button></div>`;
    const shows = [["all", "All", p.options], ["ours", "Our stores", p.options.filter(o => o.listed)], ["done", "Done before", p.options.filter(o => doneBy(o.store).length)]].filter(([, , l]) => l.length);
    const [show, , shown] = shows.find(([k]) => k === sheet.show) || shows[0];
    const busy = p.state === "finding";
    $("#fitSheet").innerHTML = `<div class="ft-mh"><div><h3 id="fitSheetTitle">${esc(p.label)}</h3><p>${esc(p.details)}</p></div>${closeBtn}</div>
      ${shows.length > 1 ? `<div class="ft-only" role="group" aria-label="Which stores">${shows.map(([k, t, l]) => `<button type="button" class="ft-chip${k === show ? " on" : ""}" data-f="only" data-show="${k}" aria-pressed="${k === show}">${t} <span class="num">${l.length}</span></button>`).join("")}</div>` : ""}
      <div class="ft-list">${shown.map(row).join("")}</div>
      ${canFind ? `<form class="ft-again" id="ftAgain"><input id="ftHint" maxlength="120" placeholder="Not right? Describe it" aria-label="Describe this piece to search again" enterkeyhint="search" autocomplete="off"><button class="btn btn-ghost" ${busy ? "disabled" : ""}>${busy ? "Searching…" : "Search again"}</button></form>` : ""}
      <div class="ft-acts">${sel ? `<a class="btn btn-ghost" href="${esc(safeUrl(sel.link))}" target="_blank" rel="noopener noreferrer">Open ${esc(sel.store)}</a><button type="button" class="btn btn-primary" data-f="add1">Add to Up Next</button>` : ""}</div>`;
    const h = $("#ftHint"); if (h) { h.value = hint; if (focused) h.focus({ preventScroll: true }); }
    $("#fitSheet").scrollTop = y;
  }
  function sheetEdit() {
    $("#fitSheet").innerHTML = `<div class="sheet-head"><h3 id="fitSheetTitle">Edit fit</h3>${closeBtn}</div>
      <form id="ftEdit"><div class="fgroup"><label class="frow"><span>Name</span><input id="ftName" maxlength="60" value="${esc(fit.name)}"></label></div>
      ${fit.pieces.length > 1 ? `<p class="ft-sec">Pieces</p><div class="fgroup">${fit.pieces.map(p => `<div class="frow" data-piece="${p.id}"><span>${esc(p.label)}</span><button type="button" class="budget-edit" data-f="remove">Remove</button></div>`).join("")}</div>` : ""}
      <p class="add-error" id="ftError" role="alert"></p>
      <div class="sheet-foot">${ME?.role === "owner" ? `<button type="button" class="btn btn-danger" data-f="delete">Delete fit</button>` : ""}<button class="btn btn-primary">Save</button></div></form>`;
  }

  /* ---------------- New Fit ---------------- */
  function openNew() { openSheet_({ kind: "new", photo: null, small: null, link: "", pieces: null, name: "", off: new Set(), busy: false, error: "" }); }
  function sheetNew() {
    const s = sheet, typed = $("#ftNewName")?.value; if (typed != null) s.name = typed;
    const head = `<div class="sheet-head"><h3 id="fitSheetTitle">New fit</h3>${closeBtn}</div>`;
    const err = `<p class="add-error" id="ftError" role="alert">${esc(s.error)}</p>`;
    if (!s.pieces) {
      $("#fitSheet").innerHTML = head + `<label class="photo-pick ft-pick"><input type="file" accept="image/*" class="sr-only" id="ftPhoto" ${s.busy ? "disabled" : ""}><span>${s.photo ? `<img src="${s.photo}" alt="">` : `<span class="ph">${I('<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="12" cy="12" r="3.2"/>', 26)}Add a screenshot<small>One clear outfit works best</small></span>`}</span></label>
        ${s.busy ? `<p class="ft-looking" role="status">Looking at the outfit…</p>` : `<form id="ftLinkForm"><div class="fgroup"><label class="frow"><span>Link</span><input id="ftLink" type="text" inputmode="url" autocapitalize="off" spellcheck="false" placeholder="Or paste a TikTok or post link" value="${esc(s.link)}"></label></div>
        ${err}<button class="btn btn-primary ft-wide">${s.photo ? "Try again" : "Find the pieces"}</button></form>`}`;
      return;
    }
    const on = s.pieces.length - s.off.size;
    $("#fitSheet").innerHTML = head + `<div class="ft-found"><span class="ft-ph"><img src="${s.small}" alt=""></span><div><h4>${nPieces(s.pieces.length)} found</h4><p>Tap one to leave it out.</p>
      <div class="ft-chips">${s.pieces.map((p, i) => `<button type="button" class="ft-chip ${s.off.has(i) ? "no" : "on"}" data-f="toggle" data-i="${i}" aria-pressed="${!s.off.has(i)}">${s.off.has(i) ? "" : ICON.check}${esc(p.label)}</button>`).join("")}</div></div></div>
      <form id="ftSave"><div class="fgroup"><label class="frow"><span>Name</span><input id="ftNewName" maxlength="60" placeholder="Name this fit" value="${esc(s.name)}"></label>
      ${s.pieces.length < 10 ? `<div class="frow"><span>Missed one?</span><input id="ftMissed" maxlength="40" placeholder="Like “silver chain”" aria-label="Add a piece it missed" enterkeyhint="done"><button type="button" class="budget-edit" data-f="missed">Add</button></div>` : ""}</div>
      ${err}<button class="btn btn-primary ft-wide" ${on && !s.busy ? "" : "disabled"}>${s.busy ? "Saving…" : on ? `Find where to buy ${on === 1 ? "it" : "them"}` : "Pick at least one"}</button></form>`;
  }
  async function gotPhoto(file) {
    const s = sheet; if (s?.kind !== "new" || s.busy || s.pieces || !file?.type.startsWith("image/")) return;
    try { s.photo = await shrinkImage(file, 1600); s.small = await shrinkImage(file, 1000); }
    catch { s.error = "That image couldn't be read. Try a JPG or PNG."; return renderSheet(); }
    readIt(s, { photoData: s.photo });
  }
  async function readIt(s, body) {
    s.busy = true; s.error = ""; renderSheet();
    try {
      const r = await api("POST", "/api/fits/read", body);
      if (r.photo) { const blob = await (await fetch(r.photo)).blob(); s.photo = await shrinkImage(blob, 1600); s.small = await shrinkImage(blob, 1000); }
      s.pieces = r.pieces; s.name = r.name || "";
    } catch (err) { s.error = err.message; }
    s.busy = false; if (sheet === s) renderSheet();
  }
  function addMissed() {
    const v = $("#ftMissed").value.trim().replace(/\s+/g, " "); if (!v) return;
    sheet.name = $("#ftNewName").value; // drawn again below
    sheet.pieces.push({ label: v[0].toUpperCase() + v.slice(1), details: "", search: v, brand: null, model: null, gender: sheet.pieces[0]?.gender || "unisex" });
    renderSheet(); $("#ftMissed")?.focus();
  }

  $("#fitSheet").addEventListener("click", async e => {
    const b = e.target.closest("[data-f]"); if (!b || !sheet) return;
    const p = sheet.kind === "piece" ? fit?.pieces.find(x => x.id === sheet.id) : null;
    switch (b.dataset.f) {
      case "close": closeSheetF(); break;
      case "pick": pick(p, b.dataset.o); break;
      case "add1": await add(b, [p.id]); if (sheet) closeSheetF(); break;
      case "only": sheet.show = b.dataset.show; renderSheet(); $(`[data-show="${sheet.show}"]`)?.focus({ preventScroll: true }); break;
      case "toggle": { const i = +b.dataset.i; sheet.off.has(i) ? sheet.off.delete(i) : sheet.off.add(i); renderSheet(); break; }
      case "missed": addMissed(); break;
      case "remove": { const id = +b.closest("[data-piece]").dataset.piece, name = $("#ftName").value;
        try { await api("DELETE", `/api/fit-pieces/${id}`); fit.pieces = fit.pieces.filter(x => x.id !== id); renderFit(); renderSheet(); $("#ftName").value = name; refresh().catch(() => {}); } catch (err) { toast(err.message, "error"); } break; }
      case "delete": { const id = open; askConfirm({ title: `Delete ${fit.name}?`, html: "Anything already in Up Next stays there.", ok: "Delete",
        onOk: () => run(async () => { await api("DELETE", `/api/fits/${id}`); close(); await refresh(); toast("Fit deleted"); }).catch(() => {}) }); break; }
    }
  });
  $("#fitSheet").addEventListener("change", e => { if (e.target.id === "ftPhoto") gotPhoto(e.target.files[0]); });
  $("#fitSheet").addEventListener("keydown", e => { if (e.key === "Enter" && e.target.id === "ftMissed") { e.preventDefault(); addMissed(); } });
  document.addEventListener("paste", e => { if (sheet?.kind !== "new") return; const f = [...(e.clipboardData?.files || [])][0]; if (f) { e.preventDefault(); gotPhoto(f); } });
  $("#fitSheet").addEventListener("submit", async e => {
    e.preventDefault(); const s = sheet;
    if (e.target.id === "ftAgain") { const hint = $("#ftHint").value; if (await lookAgain(`/api/fit-pieces/${s.id}/again`, { hint }) && sheet === s) { $("#ftHint").value = ""; renderSheet(); } }
    else if (e.target.id === "ftLinkForm") {
      s.link = $("#ftLink").value.trim();
      if (s.photo) return readIt(s, { photoData: s.photo });
      if (!s.link) { s.error = "Add a screenshot or a link."; return renderSheet(); }
      readIt(s, { url: s.link });
    } else if (e.target.id === "ftEdit") {
      try { await api("PATCH", `/api/fits/${open}`, { name: $("#ftName").value }); closeSheetF(); await get(); await refresh(); } catch (err) { $("#ftError").textContent = err.message; }
    } else if (e.target.id === "ftSave") {
      if (s.busy) return;
      s.name = $("#ftNewName").value.trim();
      if (!s.name) { s.error = "Give it a name."; return renderSheet(); }
      s.busy = true; s.error = ""; renderSheet();
      try {
        if (!ME && !remember("me")) await askWho();
        const r = await api("POST", "/api/fits", { name: s.name, link: s.link, photoData: s.small, person: ME?.name || remember("me"), pieces: s.pieces.filter((_, i) => !s.off.has(i)) });
        closeSheetF(); await refresh(); openFit(r.id);
      } catch (err) { s.busy = false; s.error = err.message; if (sheet === s) renderSheet(); }
    }
  });
  return { load, render, tabOpen, close };
})();

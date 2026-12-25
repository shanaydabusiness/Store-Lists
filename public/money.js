// "Where's my money?" (the card at the top of Up Next, and its sheets). The owner, signed in on this device, sees
// everyone and gets the buttons; a member gets only their own balance, and nobody else gets anything (the server decides:
// server/money.js). Uses app.js's helpers.
{
  let data = { to: "", loans: [] };
  // The open sheets, one on top of the other: closing one goes back to the one before it
  let stack = [], saving = false;
  const top = () => stack[stack.length - 1];

  const mine = () => ME?.role === "owner";
  const sum = (l, kind) => Math.round(l.entries.filter(e => e.kind === kind).reduce((t, e) => t + e.amount * 100, 0)) / 100;
  const stats = l => { const owed = sum(l, "owed"), paid = sum(l, "paid"); return { owed, paid, left: Math.round((owed - paid) * 100) / 100 }; };
  const loan = id => data.loans.find(l => l.id === id);
  const open = () => data.loans.filter(l => !l.cleared).sort((a, b) => stats(b).left - stats(a).left);
  const lastDay = l => l.entries.reduce((d, e) => e.on > d ? e.on : d, "");
  const cleared = () => data.loans.filter(l => l.cleared).sort((a, b) => lastDay(b).localeCompare(lastDay(a)) || b.id - a.id);
  const total = () => open().reduce((t, l) => t + Math.round(stats(l).left * 100), 0) / 100;
  const amountOf = v => { const s = String(v).replace(/[$,\s]/g, ""); return /^(\d+\.?\d{0,2}|\.\d{1,2})$/.test(s) ? Number(s) : 0; };
  const people = n => `${n} ${n === 1 ? "person" : "people"}`;
  const owes = n => mine() ? (n ? `${people(n)} owe${n === 1 ? "s" : ""} you` : data.loans.length ? "Everyone's paid up" : "Nobody owes you anything")
    : n ? `You owe ${data.to}` : "You're all paid up";

  const X = `<button type="button" class="icon-btn" data-mo="close" aria-label="Close"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>`;
  const BACK = `<button type="button" class="mo-back" data-mo="back"><svg width="10" height="16" viewBox="0 0 10 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2 2 8l6 6"/></svg>Back</button>`;
  const TICK = n => `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
  const bar = (s, big) => `<div class="mo-bar${big ? " big" : ""}" aria-hidden="true"><i style="width:${s.owed ? s.paid / s.owed * 100 : 0}%"></i></div>`;
  const paidLine = s => s.paid ? `${moneyB(s.paid)} of ${moneyB(s.owed)} paid` : "Nothing paid yet";
  const head = (l, sub) => `<div class="sheet-head"><div class="mo-who">${avatar(l.person)}<div><h3 id="moTitle">${esc(l.person)}</h3><p class="sheet-sub">${sub}</p></div></div>${X}</div>`;

  /* ---------- the card ---------- */
  function render() {
    data = moneyData || { to: "", loans: [] }; // nothing sent: signed out, or not on it
    if (!moneyData && stack.length) { stack = []; draw(); }
    const n = open().length;
    // Nothing in it: only the owner gets the card
    $("#money").innerHTML = !data.loans.length && !mine() ? "" : `
      <button type="button" class="wm" data-mo="list">
        <span class="wm-top">Where's my money?${CHEV}</span>
        <span class="wm-row"><span><span class="wm-big num">${moneyB(total())}</span><span class="wm-sub">${esc(owes(n))}</span></span>
        <span class="wm-avs" aria-hidden="true">${open().slice(0, 4).map(l => avatar(l.person)).join("")}${n > 4 ? `<span class="av more">+${n - 4}</span>` : ""}</span></span>
      </button>`;
    if (stack.length) draw();
  }

  /* ---------- the sheets ---------- */
  const views = {
    list() {
      const o = open(), c = cleared(), v = top();
      return `<div class="sheet-head"><div><h3 id="moTitle">Where's my money?</h3><p class="sheet-sub">${mine() ? "Each person only sees their own" : `Only you and ${esc(data.to)} can see this`}</p></div>${X}</div>
        <div class="mo-tot"><div><div class="wm-big num">${moneyB(total())}</div><div class="wm-sub">${esc(owes(o.length))}</div></div>
          ${mine() ? `<button type="button" class="btn btn-primary" data-mo="add">${PLUS}Add</button>` : ""}</div>
        ${o.length ? `<div class="fgroup">${o.map(l => { const s = stats(l); return `
          <button type="button" class="mo-p" data-mo="person" data-id="${l.id}">${avatar(l.person)}<b>${esc(l.person)}</b><span class="amt num">${moneyB(s.left)}</span>${CHEV}
            <span class="pr">${bar(s)}<small>${paidLine(s)}</small></span></button>`; }).join("")}</div>` : ""}
        ${c.length ? `<button type="button" class="mo-cl" data-mo="cleared-list" aria-expanded="${!!v.more}">${TICK(15)}Cleared<span>${c.length}</span>${CHEV}</button>
          ${v.more ? `<div class="fgroup">${c.map(l => `<button type="button" class="mo-h" data-mo="person" data-id="${l.id}"><span><strong>${esc(l.person)}</strong><small>Cleared ${short(lastDay(l))}</small></span><em class="num">${moneyB(stats(l).owed)}</em></button>`).join("")}</div>` : ""}` : ""}`;
    },
    person() {
      const l = loan(top().id), s = stats(l), first = l.entries[0].on;
      const rows = [...l.entries].reverse().map(e => {
        const paid = e.kind === "paid", name = e.note || (paid ? "Payment" : "Amount");
        const inner = `<span><strong>${esc(name)}</strong><small>${paid && e.note ? "Payment · " : ""}${short(e.on)}</small></span><em class="num${paid ? " g" : ""}">${paid ? "−" : "+"}${moneyB(e.amount)}</em>`;
        return mine() ? `<button type="button" class="mo-h" data-mo="entry" data-id="${e.id}" aria-label="Remove ${esc(name)}, ${moneyB(e.amount)}">${inner}</button>` : `<div class="mo-h">${inner}</div>`;
      }).join("");
      return head(l, l.cleared ? `Cleared ${short(lastDay(l))}` : `Since ${short(first)}`) + `${mine() ? "" : `<p class="mo-hint">Only you and ${esc(data.to)} can see this.</p>`}
        <div class="mo-left"><div class="wm-big num">${moneyB(l.cleared ? s.owed : s.left)}</div><p>${l.cleared ? "all paid back" : "left to pay"}</p></div>
        ${bar(s, true)}<div class="mo-cap"><b>${moneyB(s.paid)} paid</b><span>of ${moneyB(s.owed)}</span></div>
        ${mine() && !l.cleared ? `<div class="mo-btns"><button type="button" class="btn btn-ghost" data-mo="more">Add amount</button><button type="button" class="btn btn-primary" data-mo="pay">Add payment</button></div>` : ""}
        <p class="flabel">History</p><div class="fgroup">${rows}</div>
        ${mine() ? `<p class="mo-hint">Tap something in the history to remove it.</p><button type="button" class="btn btn-danger" data-mo="delete">Delete all of this</button>` : ""}`;
    },
    add() {
      const v = top(), names = Object.keys(PEOPLE).filter(n => n !== data.to);
      const who = v.other ? v.name.trim() : v.who;
      return `<div class="sheet-head"><h3 id="moTitle">Who owes you?</h3>${X}</div>
        <form id="moForm" autocomplete="off">
        <div class="people mo-people">${names.map(n => `<button type="button" class="person" data-mo="who" data-name="${esc(n)}" aria-pressed="${!v.other && v.who === n}" aria-label="${esc(n)}" title="${esc(n)}">${avatar(n)}</button>`).join("")}
          <button type="button" class="person" data-mo="other" aria-pressed="${!!v.other}" aria-label="Someone else" title="Someone else"><span class="av more">+</span></button></div>
        ${v.other ? `<div class="fgroup mo-other"><label class="frow"><span>Name</span><input id="moName" maxlength="24" placeholder="Someone outside the squad" autocapitalize="words" value="${esc(v.name)}"></label></div>` : ""}
        <p class="flabel" id="moWhat">${esc(who ? `What ${who} owes` : "What they owe")}</p>
        <div class="fgroup">${v.rows.map((r, i) => `<div class="mo-ent"><input data-row="${i}" data-f="note" maxlength="60" placeholder="What for? (optional)" aria-label="What for" value="${esc(r.note)}"><span class="mo-amt">$<input data-row="${i}" data-f="amount" inputmode="decimal" placeholder="0" aria-label="Amount" value="${esc(r.amount)}"></span></div>`).join("")}
          ${v.rows.length < 25 ? `<button type="button" class="mo-ent mo-more" data-mo="row">${PLUS}Add another amount</button>` : ""}</div>
        <div class="fgroup mo-date"><label class="frow"><span>Date</span><input type="date" id="moDate" max="${iso(new Date())}" value="${v.date}"></label></div>
        <div class="ps-total"><span>Total</span><b class="num" id="moTotal"></b></div>
        <p class="add-error" id="moError" role="alert"></p>
        <button type="submit" class="btn btn-primary mo-wide" id="moSave">Save</button></form>`;
    },
    pay() {
      const v = top(), l = loan(v.id), s = stats(l);
      const quick = [[20, "$20"], [Math.round(s.left * 50) / 100, "Half"]].filter(([a]) => a > 0 && a < s.left).concat([[s.left, "Paid in full"]]);
      return head(l, `${moneyB(s.left)} left of ${moneyB(s.owed)}`) + `
        <form id="moForm" autocomplete="off">
        <label class="amount-input"><span>$</span><input id="moAmount" inputmode="decimal" placeholder="0" aria-label="Payment amount" value="${esc(v.amount)}"></label>
        <div class="mo-quick">${quick.map(([a, t]) => `<button type="button" data-mo="quick" data-v="${a}">${t}</button>`).join("")}</div>
        <div class="fgroup"><label class="frow"><span>Date</span><input type="date" id="moDate" max="${iso(new Date())}" value="${v.date}"></label>
          <label class="frow"><span>Note</span><input id="moNote" maxlength="60" placeholder="Optional" value="${esc(v.note)}"></label></div>
        <div class="mo-cap after"><span>Left after this</span><b id="moAfter"></b></div>
        <p class="add-error" id="moError" role="alert"></p>
        <button type="submit" class="btn btn-primary mo-wide" id="moSave">Add payment</button></form>`;
    },
    done() {
      const l = loan(top().id), s = stats(l), n = l.entries.filter(e => e.kind === "paid").length, d = Math.max(0, days(l.entries[0].on, lastDay(l)));
      return `<div class="mo-done"><div class="ring">${avatar(l.person)}<span class="tick">${TICK(20)}</span></div><h2 id="moTitle">Loan cleared</h2><p>${esc(l.person)} paid you back all ${moneyB(s.owed)}.</p></div>
        <div class="fgroup"><div class="frow"><span>Took</span><span class="mo-v">${d ? `${d} day${d === 1 ? "" : "s"}` : "Less than a day"}</span></div>
          <div class="frow"><span>Payments</span><span class="mo-v">${n}</span></div><div class="frow"><span>Still owed to you</span><b class="num">${moneyB(total())}</b></div></div>
        <button type="button" class="btn btn-primary mo-wide" data-mo="back">Done</button>
        <button type="button" class="btn btn-ghost mo-wide second" data-mo="undo">Undo payment</button>`;
    },
  };
  function draw() {
    // Something shown here may have gone meanwhile (its last amount removed)
    while (stack.length && top().id && !loan(top().id)) stack.pop();
    const bg = $("#moBackdrop"), was = bg.classList.contains("open");
    bg.classList.toggle("open", !!stack.length);
    if (!stack.length) return;
    $("#moBody").innerHTML = (stack.length > 1 && top().view !== "done" ? BACK : "") + views[top().view](); // Back: one screen; X: all of them
    if (top().view === "add") addTotal();
    if (top().view === "pay") payAfter();
    if (!was) $("#moSheet").focus({ preventScroll: true });
  }
  // (a message still showing, like Undo, would cover the next sheet's Save button on a phone)
  const push = v => { hideToast(); stack.push(v); draw(); $("#moSheet").scrollTop = 0; };
  const back = () => { stack.pop(); draw(); };

  // Live numbers in the forms (without redrawing, so typing isn't interrupted)
  function addTotal() {
    $("#moTotal").textContent = moneyB(top().rows.reduce((t, r) => t + Math.round(amountOf(r.amount) * 100), 0) / 100);
  }
  function payAfter() {
    const v = top(), left = stats(loan(v.id)).left, a = amountOf(v.amount), after = Math.round((left - a) * 100) / 100, el = $("#moAfter");
    el.textContent = after < 0 ? `${moneyB(-after)} too much` : after === 0 ? "$0 · cleared" : moneyB(after);
    el.className = after < 0 ? "bad" : after === 0 ? "g" : "";
    $("#moAmount").style.width = Math.max(1, v.amount.length) + .4 + "ch";
    document.querySelectorAll(".mo-quick button").forEach(b => b.setAttribute("aria-pressed", a > 0 && Number(b.dataset.v) === a));
  }

  async function save() {
    const v = top(), err = t => { $("#moError").textContent = t; };
    if (saving) return;
    let job;
    if (v.view === "add") {
      const person = v.other ? v.name.trim() : v.who;
      const rows = v.rows.filter(r => r.amount.trim() || r.note.trim());
      if (!person) return err("Pick who owes you.");
      if (!rows.length || rows.some(r => !amountOf(r.amount))) return err("Enter an amount, like 1800 or 49.99.");
      job = async () => {
        const r = await api("POST", "/api/money", { person, date: v.date, amounts: rows.map(r => ({ amount: amountOf(r.amount), note: r.note })) });
        stack.pop(); await refresh();
        if (top()?.view !== "person") push({ view: "person", id: r.id });
        toast(`Added to what ${person} owes`);
      };
    } else {
      const l = loan(v.id), a = amountOf(v.amount);
      if (!a) return err("Enter an amount, like 200 or 49.99.");
      if (a > stats(l).left) return err(`That's more than the ${moneyB(stats(l).left)} ${l.person} has left.`);
      job = async () => {
        const r = await api("POST", `/api/money/${l.id}/payments`, { amount: a, date: v.date, note: v.note });
        stack.pop(); await refresh();
        if (!r.left) { if (top()?.view === "person") stack.pop(); push({ view: "done", id: l.id, entry: r.id }); }
        else toast(`${moneyB(a)} from ${l.person}`, null, { label: "Undo", fn: () => removeEntry(r.id) });
      };
    }
    saving = true; $("#moSave").disabled = true;
    try { await job(); } catch (e) { if ($("#moError")) err(e.message); else toast(e.message, "error"); }
    finally { saving = false; if ($("#moSave")) $("#moSave").disabled = false; }
  }
  async function removeEntry(id) {
    try { await api("DELETE", `/api/money/entries/${id}`); await refresh(); toast("Removed"); return true; }
    catch (e) { toast(e.message, "error"); return false; }
  }
  const newRow = () => ({ note: "", amount: "" });
  const addSheet = who => ({ view: "add", who, other: false, name: "", rows: [newRow()], date: iso(new Date()) });

  document.addEventListener("click", async e => {
    const b = e.target.closest("[data-mo]"); if (!b) return;
    const v = top(), id = Number(b.dataset.id);
    switch (b.dataset.mo) {
      case "list": // someone with just their one balance goes right to it
        push(!mine() && data.loans.length === 1 ? { view: "person", id: data.loans[0].id } : { view: "list" }); break;
      case "back": back(); break;
      case "close": stack = []; draw(); break;
      case "cleared-list": v.more = !v.more; draw(); break;
      case "person": push({ view: "person", id }); break;
      case "add": push(addSheet(null)); break;
      case "more": {
        const l = loan(v.id), known = !!PEOPLE[l.person];
        push({ ...addSheet(known ? l.person : null), other: !known, name: known ? "" : l.person }); break;
      }
      case "who": v.who = b.dataset.name; v.other = false; draw(); break;
      case "other": v.other = true; draw(); $("#moName").focus(); break;
      case "row": v.rows.push(newRow()); draw(); document.querySelector(`#moBody [data-row="${v.rows.length - 1}"]`).focus(); break;
      case "pay": push({ view: "pay", id: v.id, amount: "", note: "", date: iso(new Date()) }); break;
      case "quick": v.amount = Number(b.dataset.v) % 1 ? Number(b.dataset.v).toFixed(2) : b.dataset.v; $("#moAmount").value = v.amount; $("#moError").textContent = ""; payAfter(); break;
      case "undo": b.disabled = true; if (await removeEntry(v.entry)) { stack.pop(); push({ view: "person", id: v.id }); } else b.disabled = false; break;
      case "entry": {
        const x = loan(v.id).entries.find(x => x.id === id), name = x.note || (x.kind === "paid" ? "payment" : "amount");
        askConfirm({ title: `Remove this ${x.kind === "paid" ? "payment" : "amount"}?`, html: `${esc(name)}, <b>${moneyB(x.amount)}</b> on ${short(x.on)}.`, ok: "Remove", onOk: () => removeEntry(id) }); break;
      }
      case "delete": {
        const l = loan(v.id);
        askConfirm({ title: `Delete all of ${l.person}'s?`, html: "Every amount and payment here goes for good.", ok: "Delete",
          onOk: async () => { try { await api("DELETE", `/api/money/${l.id}`); await refresh(); toast("Deleted"); } catch (e) { toast(e.message, "error"); } } }); break;
      }
    }
  });
  $("#moBackdrop").addEventListener("mousedown", e => { if (e.target.id === "moBackdrop") back(); });
  $("#moBody").addEventListener("submit", e => { e.preventDefault(); save(); });
  $("#moBody").addEventListener("input", e => {
    const v = top(), t = e.target; if (!v) return;
    if ($("#moError")) $("#moError").textContent = "";
    if (t.dataset.f) { v.rows[t.dataset.row][t.dataset.f] = t.value; addTotal(); }
    else if (t.id === "moName") { v.name = t.value; $("#moWhat").textContent = t.value.trim() ? `What ${t.value.trim()} owes` : "What they owe"; }
    else if (t.id === "moDate") v.date = t.value;
    else if (t.id === "moNote") v.note = t.value;
    else if (t.id === "moAmount") { v.amount = t.value; payAfter(); }
  });
  // Before app.js's own Escape: one step back, unless a confirmation is on top
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape" || !stack.length || document.querySelector(".confirm-bg.open")) return;
    e.stopImmediatePropagation(); back();
  }, true);

  window.Money = { render };
  if (moneyData) render(); // app.js finished loading first
}

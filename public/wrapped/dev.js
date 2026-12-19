/* Store Wrapped: the developer preview. Loaded only after the server accepted the key typed at /?wrapped-dev, for this tab.
   It never sends a notification and never changes anything on the server: everything here is pretend, on this page.
   - Whose Wrapped, which slide, replay, reduced motion, sharing (the real export).
   - Data: the live tracker, or made-up samples (a busy year; edge cases: no orders, one order, ties), or the live
     tracker with an extra pretend order (to see a December order count and a January order not count).
   - A pretend date: before the start, any day of the event, the moment it ends (watch everything disappear).
   - Device flags: forget "opened it", to see the banner again (the preview's own flag, not the real one).
   - Check the numbers: Wrapped's count and value per person and for the group, next to the site's own sums.
   The sample orders are made up and say so; they're written for 2026 and moved to the config's year. */
(function () {
  const H = window.WR_HOST, cfg = H.cfg;
  const Y = cfg.year;
  const moveYear = (d) => d.map((o) => ({ ...o, date: o.date.replace(/^2026-/, Y + "-"), resolved: o.resolved && o.resolved.replace(/^2026-/, Y + "-") }));
  function samples(T) {

  let seed = 20260101;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = (list) => { const w = list.reduce((a, x) => a + (x[1] ?? 1), 0); let r = rnd() * w; for (const x of list) { r -= x[1] ?? 1; if (r <= 0) return x[0]; } return list[0][0]; };
  const pad = (n) => String(n).padStart(2, "0");
  const dim = (m) => new Date(Date.UTC(2026, m, 0)).getUTCDate();
  const iso = (m, d) => `2026-${pad(m)}-${pad(d)}`;
  const wd = (s) => new Date(s + "T12:00:00Z").getUTCDay();
  const addDays = (s, n) => { const d = new Date(s + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

  function year(persona) {
    const out = [];
    for (let i = 0; i < persona.n; i++) {
      const m = pick(persona.months.map((w, k) => [k + 1, w]));
      let date = iso(m, 1 + Math.floor(rnd() * dim(m)));
      if (persona.weekday && rnd() < persona.weekday[1]) { let g = 0; while (!persona.weekday[0].includes(wd(date)) && g++ < 7) date = addDays(date, 1); if (date > "2026-12-31") date = "2026-12-31"; }
      const store = pick(persona.stores);
      const amount = Math.round((persona.amt[0] + rnd() ** persona.amt[2] * (persona.amt[1] - persona.amt[0])) * 100) / 100;
      let status = date >= "2026-12-10" ? pick([["ordered", 3], ["shipped", 2], ["delivered", 1]]) : pick([["credited", 14], ["delivered", 3], ["failed", persona.fail ?? 0.6], ["exchange", 0.5]]);
      const resolved = ["credited", "delivered", "failed"].includes(status) ? addDays(date, 3 + Math.floor(rnd() * 12)) : undefined;
      out.push({ store, amount, date, status, by: persona.name, resolved: resolved && resolved > "2026-12-31" ? "2026-12-31" : resolved });
    }
    return out;
  }
  const flat = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
  const personas = [
    { name: "Preston", n: 46, months: [2, 2, 3, 3, 4, 5, 3, 4, 5, 3, 6, 5], amt: [60, 900, 2.2], fail: 1.2, weekday: [[5], 0.25],
      stores: [["Uniqlo", 6], ["Nike", 3], ["Lululemon", 3], ["FragranceNet", 2], ["Sonos", 1], ["Keychron", 1], ["J.Crew", 2], ["Bombas", 2], ["Aesop", 1], ["Oura", 1], ["Patagonia", 1], ["Zara", 1], ["Nectar Sleep", 0.5], ["Sephora", 1], ["Adidas", 1], ["Amazon", 2], ["Target", 1]] },
    { name: "Jaxon", n: 27, months: [1, 1, 1, 1, 1, 1, 1, 1, 2, 3, 8, 7], amt: [40, 420, 1.4], weekday: [[2], 0.7],
      stores: [["J.Crew", 1], ["Lululemon", 1], ["Gymshark", 1], ["Staples", 1], ["Urban Outfitters", 1], ["Levi's", 1], ["New Balance", 1], ["Abercrombie & Fitch", 1], ["H&M", 1], ["Zara", 1], ["Skims", 1], ["Adidas", 1], ["Nike", 1], ["The North Face", 1], ["Alo Yoga", 1], ["Elwood", 1], ["Gap", 1], ["Banana Republic", 1], ["Oakley", 1], ["Peter Millar", 1], ["Olukai", 1]] },
    { name: "Alex", n: 13, months: [0, 1, 1, 2, 3, 1, 0, 1, 2, 2, 2, 1], amt: [180, 1100, 1.1], weekday: [[5, 6], 0.4],
      stores: [["Arc'teryx", 4], ["Patagonia", 3], ["The North Face", 2], ["Uniqlo", 1], ["FragranceNet", 1], ["Bombas", 1], ["Dick's Sporting Goods", 1]] },
    { name: "Abram", n: 9, months: [1, 0, 1, 1, 0, 1, 2, 1, 0, 1, 2, 2], amt: [120, 520, 1.3], weekday: [[0, 6], 0.75],
      stores: [["Ralph Lauren", 5], ["FragranceNet", 1], ["Peter Millar", 1], ["J.Crew", 1]] },
    { name: "Isaac", n: 6, months: [0, 0, 0, 0, 1, 3, 1, 0, 0, 0, 1, 1], amt: [90, 380, 1.5], weekday: [[0, 6], 0.8],
      stores: [["Nike", 3], ["Skims", 2], ["Gymshark", 1]] },
  ];
  const full = personas.flatMap(year).sort((a, b) => a.date.localeCompare(b.date)).map((o, i) => ({ ...o, id: i + 1 }));

  // Edge cases: someone with no orders, someone with one, exact ties on total value and on a favorite store.
  const edge = [
    ["Uniqlo", 120, "2026-03-07", "credited", "Preston", "2026-03-15"], ["Uniqlo", 98.5, "2026-05-02", "credited", "Preston", "2026-05-09"],
    ["Nike", 140, "2026-05-16", "credited", "Preston", "2026-05-22"], ["Nike", 210, "2026-08-01", "failed", "Preston", "2026-08-12"],
    ["Sonos", 449, "2026-09-12", "delivered", "Preston", "2026-09-17"], ["Aesop", 62, "2026-11-28", "credited", "Preston", "2026-12-04"],
    ["Bombas", 54, "2026-12-15", "shipped", "Preston"],
    ["Lululemon", 250, "2026-11-03", "credited", "Jaxon", "2026-11-09"], ["Gymshark", 150, "2026-11-17", "credited", "Jaxon", "2026-11-21"], ["Zara", 100, "2026-12-01", "ordered", "Jaxon"],
    ["Patagonia", 300, "2026-06-20", "credited", "Alex", "2026-06-29"], ["Arc'teryx", 150, "2026-10-10", "exchange", "Alex"], ["FragranceNet", 50, "2026-12-12", "ordered", "Alex"],
    ["Skims", 88, "2026-07-04", "credited", "Isaac", "2026-07-10"],
  ].map(([store, amount, date, status, by, resolved], i) => ({ id: i + 1, store, amount, date, status, by, resolved }));

  return {
    full: { label: "Sample: a busy full year", people: T.people, categories: T.categories, orders: full,
      upNext: { Preston: ["Nike", "Aesop"], Jaxon: ["Gymshark"], Alex: ["Patagonia", "Oura"], Isaac: ["Skims"] } },
    edge: { label: "Sample: edge cases (no orders, one order, ties)", people: T.people, categories: T.categories, orders: edge, upNext: {} },
  };
  }
  const st = { data: "live", who: null, today: null, sim: null, rm: false, extra: null };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  function data() {
    const live = H.data();
    if (st.data === "live") return live;
    if (st.data === "dec" || st.data === "jan") {
      const who = st.who || H.people()[0];
      const o = { id: 1e9, store: "Pretend Store", amount: 123.45, date: st.data === "dec" ? `${Y}-12-20` : `${Y + 1}-01-02`, status: "ordered", by: who, steps: [] };
      return { ...live, orders: [o, ...live.orders] };
    }
    const S = samples({ people: live.people, categories: live.categories })[st.data];
    return { people: live.people, categories: live.categories, upNext: S.upNext, orders: moveYear(S.orders.map((o, i) => ({ id: i + 1, ...o }))) };
  }
  const date = (ms) => new Date(ms).toLocaleString("en-US", { timeZone: "America/Indiana/Indianapolis", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const SIMS = [["", "Real time (preview ignores the dates)"], [cfg.activates - 36e5, "1 hour before it starts"], [cfg.activates + 36e5 * 10, "Start day"],
    [Date.parse(`${Y}-12-25T23:59:00-05:00`), "Dec 25, 11:59 PM (last minute)"], [cfg.expires, "The moment it ends"]];

  const el = document.createElement("div");
  el.id = "wrDev";
  el.innerHTML = `<style>
    #wrDev{position:fixed;z-index:2147483600;right:12px;bottom:12px;width:300px;max-height:80vh;overflow:auto;background:#111;color:#eee;border:1px solid #333;border-radius:14px;padding:12px;font:12px/1.4 ui-monospace,Menlo,monospace;box-shadow:0 10px 40px rgba(0,0,0,.5)}
    #wrDev.min{width:auto;height:auto;padding:6px 10px} #wrDev.min .b{display:none}
    #wrDev h4{margin:0 0 8px;color:#e3ff17;font-size:12px;letter-spacing:.08em;cursor:pointer} #wrDev label{display:block;margin:8px 0 3px;color:#999}
    #wrDev select,#wrDev button{font:inherit;width:100%;background:#1c1c20;color:#eee;border:1px solid #333;border-radius:8px;padding:6px}
    #wrDev .r{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:6px} #wrDev .n{color:#999;margin-top:8px}
    #wrDev .ck{border-collapse:collapse;margin:4px 0 6px;font-size:11px}#wrDev .ck td,#wrDev .ck th{padding:2px 5px;border-bottom:1px solid #333;text-align:left;font-weight:500}#wrDev .tag{display:inline-block;background:#fa5020;color:#fff;padding:2px 6px;border-radius:4px}</style>
    <h4 title="Hide or show">WRAPPED PREVIEW ▾</h4><div class="b">
    <div class="n">Pretend only: no notifications, no changes on the server. Ends ${esc(date(cfg.expires))} (Indianapolis).</div>
    <label>Data</label><select id="wdData"><option value="live">Live tracker</option><option value="full">SAMPLE: busy full year</option><option value="edge">SAMPLE: edge cases</option><option value="dec">Live + pretend Dec 20 order</option><option value="jan">Live + pretend Jan 2 (next year) order</option></select>
    <label>Whose Wrapped</label><select id="wdWho"></select>
    <label>Jump to slide</label><select id="wdSlide"><option value="">(open from the start)</option></select>
    <div class="r"><button id="wdOpen">Open</button><button id="wdShare">Share this slide</button></div>
    <label><input type="checkbox" id="wdRm"> Reduced motion</label>
    <label>Pretend date</label><select id="wdSim">${SIMS.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join("")}</select>
    <label>This device</label><div class="r"><button id="wdBanner">Show banner again</button><button id="wdCheck">Check the numbers</button></div>
    <div class="r"><button id="wdNotif">Notification text</button><button id="wdEnd">End it now (pretend)</button></div>
    <div class="n" id="wdMsg"></div></div>`;
  document.body.append(el);
  const $ = (s) => el.querySelector(s);
  const msg = (t) => ($("#wdMsg").textContent = t);
  $("h4").onclick = () => el.classList.toggle("min");
  $("#wdWho").innerHTML = H.people().map((n) => `<option>${esc(n)}</option>`).join("");
  st.who = $("#wdWho").value;
  const slides = () => { const W = window.Wrapped; return W && W.state ? W.state.deck.map((s, i) => `<option value="${esc(s.id)}">${i + 1}. ${esc(s.name)}</option>`) : cfg.slides.map((s) => `<option value="${s}">${s}</option>`); };
  const fill = () => { $("#wdSlide").innerHTML = `<option value="">(open from the start)</option>` + slides().join(""); };
  fill();
  const open = async (slide) => {
    await H.open(st.who, { data: data(), slide, reducedMotion: st.rm, onShow: fill });
    msg(st.data === "live" ? "Live tracker data." : st.data === "dec" || st.data === "jan" ? "Live data plus one PRETEND order (not saved)." : "SAMPLE DATA: made up, not real orders.");
  };
  $("#wdData").onchange = (e) => { st.data = e.target.value; if (window.Wrapped?.isOpen()) window.Wrapped.rebuild({ data: data() }); };
  $("#wdWho").onchange = (e) => { st.who = e.target.value; if (window.Wrapped?.isOpen()) window.Wrapped.watch(st.who); };
  $("#wdSlide").onchange = (e) => { const id = e.target.value; if (!id) return; if (window.Wrapped?.isOpen()) { const i = window.Wrapped.state.deck.findIndex((s) => s.id === id); window.Wrapped.show(i); } else open(id); };
  $("#wdOpen").onclick = () => open($("#wdSlide").value || undefined);
  $("#wdShare").onclick = () => { if (window.Wrapped?.isOpen()) window.Wrapped.share(window.Wrapped.state.idx); else msg("Open Wrapped first."); };
  $("#wdRm").onchange = (e) => { st.rm = e.target.checked; window.Wrapped?.setReducedMotion(st.rm); };
  $("#wdSim").onchange = (e) => { const v = e.target.value; H.sim(v === "" ? null : +v); msg(v === "" ? "Real time." : `Pretending it's ${date(+v)}.` + (+v >= cfg.expires ? " Wrapped has ended: everything is gone. Reload to get the preview back." : "")); };
  $("#wdBanner").onclick = () => { try { localStorage.removeItem(H.key("viewed")); } catch (e) {} document.getElementById("wrIcon")?.remove(); H.render(); msg("Banner back (this device only)."); };
  // Wrapped's numbers next to the site's own, on the data chosen above
  $("#wdCheck").onclick = async () => {
    msg("Checking…");
    try {
      const r = await H.check(data()), m = (v) => "$" + v.toFixed(2);
      const rows = r.people.map((p) => `<tr><td>${esc(p.name)}</td><td>${p.orders} / ${p.wrOrders}</td><td>${m(p.value)} / ${m(p.wrValue)}</td><td>${p.failed}</td><td>${p.december}</td><td>${p.ok ? "✓" : "✗"}</td></tr>`).join("");
      $("#wdMsg").innerHTML = `<table class="ck"><tr><th></th><th>Orders site / Wrapped</th><th>Value site / Wrapped</th><th>Failed</th><th>Dec</th><th></th></tr>${rows}
        <tr><td><b>Group</b></td><td>${r.group.orders} / ${r.group.wrOrders}</td><td>${m(r.group.value)} / ${m(r.group.wrValue)}</td><td></td><td></td><td>${r.group.ok ? "✓" : "✗"}</td></tr></table>
        <div>${r.people.every((p) => p.ok) && r.group.ok ? "Everything matches." : "MISMATCH: see ✗."} People add up to ${r.group.sumOfPeople}${r.group.unassigned ? ` + ${r.group.unassigned} with no person` : ""}. ${r.otherYears} order(s) from other years left out. ${r.awards} group awards.</div>
        <div>${r.people.map((p) => `${esc(p.name)}: ${esc(p.personality || "no personality (no orders)")}, ${p.badges} badges${p.awards.length ? ", " + p.awards.map(esc).join(" + ") : ""}`).join("<br>")}</div>`;
    } catch (e) { msg("Couldn't check: " + e.message); }
  };
  $("#wdNotif").onclick = () => msg("The one release notification (not sent from here): \"Your " + Y + " Wrapped is here 🎉\" / Your orders, biggest moments and shopping personality are ready. See how you stack up against the group.");
  $("#wdEnd").onclick = () => { H.sim(cfg.expires); msg("Ended (pretend). Reload to get the preview back."); };
})();

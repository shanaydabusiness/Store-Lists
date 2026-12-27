// Runs inside the real page: draws the proposed parts with made-up packages and tags.
(() => {
  const $ = s => document.querySelector(s), CH = '<svg class="chev" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="color:var(--text-3);flex:none"><path d="m9 6 6 6-6 6"/></svg>';
  const svg = (p, n = 17) => `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const BOX = n => svg('<path d="M21 8 12 3 3 8v8l9 5 9-5V8Z"/><path d="m3 8 9 5 9-5M12 13v8"/>', n);
  const BACK = n => svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>', n);
  const TAGS = { "Contacted": "#409cff", "Following up": "#ff6fa0", "Awaiting reply": "#ffb340", "In limbo": "#b48cff", "Refund pending": "#30d158" };
  // by order id
  const TAG = { 2: ["Awaiting reply", "3d"], 5: ["In limbo", "12d"], 7: ["Contacted", "1d"] };
  const PK = { 3: ["", BOX, "Arrives Tue, Dec 29"], 2: ["ok", BACK, "Returned Dec 22"], 5: ["warn", BOX, "No scans for 9 days"] };
  const closeX = '<button type="button" class="icon-btn" aria-label="Close"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>';
  const sheet = html => { document.querySelectorAll(".backdrop.open").forEach(b => b.classList.remove("open"));
    const d = document.createElement("div"); d.className = "backdrop open"; d.innerHTML = `<div class="sheet">${html}</div>`; document.body.append(d); };
  const head = (t, s) => `<div class="sheet-head"><div><h3>${t}</h3><p class="sheet-sub">${s}</p></div>${closeX}</div>`;
  const sw = (t, on, h = "") => `<label class="frow ex-row"><span>${t}${h ? `<small>${h}</small>` : ""}</span><input type="checkbox" class="switch" ${on ? "checked" : ""}></label>`;
  const track = (st, now, s, late) => `<div class="htrk"><div class="htrk-in" style="--n:4"><i class="ht-rail" style="left:12.5%;right:12.5%"></i>${st.map(([b, d], i) =>
    `<div class="ht-step${i === now ? " now" : i > now ? " todo" : ""}" data-s="${s}"><i class="ht-dot"></i><b>${b}</b><small>${d}</small></div>`).join("")}</div></div>`;
  const scans = l => `<div class="fgroup scans">${l.map(([a, b, c]) => `<div><span>${a}<br><small>${b}</small></span><small>${c}</small></div>`).join("")}</div>`;
  const days = (on, l) => `<div class="fu-days">${[3, 7, 14, 21, 30].map(n => `<button type="button" aria-pressed="${n === on}"><b>${n}</b><small>days</small></button>`).join("")}</div>`;
  const pk = (store, n, c, l1, r1, r2, cls = "") => `<div class="pk" style="--c:${c}">${tile(store)}<span><b>${store}</b><small>${l1}</small><span class="bar4">${[0, 1, 2, 3].map(i => `<i class="${i < n ? "d" : ""}"></i>`).join("")}</span></span><span class="${cls}">${r1}<small>${r2}</small></span></div>`;
  window.PW = {
    rows() {
      document.querySelectorAll("#list .row").forEach(r => { const id = +r.dataset.id, p = PK[id], t = TAG[id]; if (!p && !t) return;
        r.insertAdjacentHTML("beforeend", `<span class="pw">${p ? `<span class="pw-t ${p[0]}">${p[1](13)}${p[2]}</span>` : ""}${t ? `<span class="pw-t" style="--c:${TAGS[t[0]]}"><i></i>${t[0]} · ${t[1]}</span>` : ""}</span>`);
        const m = r.querySelector(".mono"); r.querySelector(".row-by").style.top = m.offsetTop + m.offsetHeight / 2 + "px"; }); // the picture stays on the logo
      $(".hero-pills").insertAdjacentHTML("beforeend", `<button type="button" class="fu-pill pk-pill">${BOX(16)}<span class="lbl">Packages</span><span class="fu-pill-n">4</span></button>`);
    },
    settings() {
      $("#acctError").insertAdjacentHTML("beforebegin", `<div class="flabel">Extras</div><div class="fgroup">${sw("Packages", false, "Track shipments and returns by tracking number")}${sw("Tags", false, "Note where an order stands, like Contacted or In limbo")}</div><p class="push-hint">Only changes what you see. Turning one off hides it and keeps what you saved.</p>`);
    },
    order() {
      $("#trkWrap").insertAdjacentHTML("afterend", `<div class="flabel">Tags</div><div class="tags">${Object.entries(TAGS).map(([t, c]) => `<button type="button" class="tg${t === "Awaiting reply" ? " on" : ""}" style="--c:${c}"><i></i>${t}${t === "Awaiting reply" ? "<small>3 days</small>" : ""}</button>`).join("")}<button type="button" class="tg new">+ New tag</button></div>
        <div class="flabel">Packages</div><div class="fgroup">
        <button type="button" class="frow pk-row" style="--c:var(--s-delivered)"><span class="pk-ic">${BACK(17)}</span><span class="pk-x"><b>Return · delivered Dec 22</b><small>UPS · reminder Tue, Dec 29</small></span>${CH}</button>
        <button type="button" class="frow pk-row" style="--c:var(--t-shipped)"><span class="pk-ic">${BOX(17)}</span><span class="pk-x"><b>To you · delivered Dec 11</b><small>USPS</small></span>${CH}</button>
        <button type="button" class="frow pk-row pk-add">+ Add tracking number</button></div>`);
      $("#sheet").scrollTop = 1e4;
    },
    list() {
      sheet(head("Packages", "2 coming · 2 going back") + `<div class="pk-in"><span>Paste a tracking number</span><button type="button" class="btn btn-primary">Add</button></div>
        <div class="flabel">Coming</div><div class="pk-list">${pk("Zara", 2, "var(--t-shipped)", "Louisville, KY · UPS", "Tue, Dec 29", "by 8 PM")}${pk("Gap", 2, "var(--t-exchange)", "Last seen Memphis, TN · FedEx", "Stuck", "no scans for 9 days", "warn-t")}</div>
        <div class="flabel">Going back</div><div class="pk-list">${pk("Skims", 4, "var(--s-delivered)", "Refund check in 2 days · UPS", "Delivered", "Dec 22", "ok-t")}${pk("Nike", 3, "var(--t-shipped)", "Out for delivery · USPS", "Today", "by 6 PM")}</div>
        <div class="flabel">Finished</div><div class="fgroup"><button type="button" class="frow pk-row" style="min-height:48px"><span class="pk-x">6 packages</span>${CH}</button></div>`);
    },
    add() {
      sheet(head("Add a package", "The carrier fills itself in") + `<div class="pk-in full"><span class="num">1Z 999 AA1 01 9876 5432</span><b class="pw-t ok" style="margin-right:8px">${svg('<path d="m5 12 5 5 9-10"/>', 13)}UPS</b></div>
        <div class="seg wide"><button type="button" aria-pressed="false">Coming to me</button><button type="button" aria-pressed="true">Going back</button></div>
        <div class="fgroup" style="margin-top:14px"><div class="frow"><span>For order</span><span class="pk-val">${tile("Skims")}Skims · $253.45 ${CH}</span></div><div class="frow"><span>Note</span><span class="pk-val" style="color:var(--text-3)">Optional</span></div></div>
        <p class="push-hint">No order? Leave it blank and the package stands on its own.</p>
        <div class="flabel">Tell me when it's</div><div class="fgroup">${sw("Delivered", true)}${sw("Late or stuck", true)}${sw("Out for delivery", false)}</div>
        <div class="flabel">Remind me after it's delivered</div>${days(7)}
        <div class="sheet-foot"><button type="button" class="btn btn-primary">Add package</button></div>`);
    },
    coming() {
      sheet(head("Zara", "UPS · 1Z999AA10123456784") + `<div class="eta"><b>Tuesday, Dec 29</b><small>Estimated arrival, by 8 PM</small></div>
        ${track([["Label", "Dec 23"], ["Moving", "Dec 24"], ["Out", "—"], ["Delivered", "—"]], 1, "shipped")}
        <div class="flabel">Latest</div>${scans([["Left the facility", "Louisville, KY", "Today, 4:12 AM"], ["Arrived at the facility", "Louisville, KY", "Yesterday, 9:40 PM"], ["Picked up", "Edison, NJ", "Dec 24, 5:03 PM"]])}
        <div class="flabel">Alerts</div><div class="fgroup">${sw("Out for delivery", true)}${sw("Delivered", true)}${sw("Late or stuck", true, "No scans for 5 days, or past its date")}</div>
        <div class="sheet-foot"><button type="button" class="btn btn-danger">Remove</button><button type="button" class="btn btn-ghost">Open on UPS</button></div>`);
    },
    back() {
      sheet(head("Skims return", "UPS · 1Z999AA10198765432") + `<div class="eta"><b class="ok-t">Delivered</b><small>Tuesday, Dec 22 at 11:26 AM · 5 days ago</small></div>
        ${track([["Label", "Dec 16"], ["Moving", "Dec 18"], ["Out", "Dec 22"], ["Delivered", "Dec 22"]], 3, "delivered")}
        <div class="flabel">Remind me after it's delivered</div>${days(7)}
        <div class="fgroup" style="margin-top:10px"><div class="frow"><span>Remind on</span><span class="pk-val">Tue, Dec 29 at 9 AM</span></div><div class="frow"><span>Note</span><span class="pk-val" style="color:var(--text)">Check the refund came</span></div></div>
        <div class="flabel">Latest</div>${scans([["Delivered, received at dock", "Carson, CA", "Dec 22, 11:26 AM"], ["Out for delivery", "Carson, CA", "Dec 22, 8:02 AM"]])}
        <div class="sheet-foot"><button type="button" class="btn btn-danger">Remove</button><button type="button" class="btn btn-primary">Done</button></div>`);
    },
    filter() {
      const sep = [...document.querySelectorAll("#fmenu .fsep")].at(-1), n = { "Contacted": 1, "Awaiting reply": 1, "In limbo": 1 };
      sep.insertAdjacentHTML("beforebegin", `<div class="fsep">Tags</div>${Object.entries(TAGS).map(([t, c]) => `<button type="button" class="fitem${n[t] ? "" : " zero"}"><span class="fcheck"></span><span class="fi-label"><i class="fdot" style="--g:${c}"></i>${t}</span><span class="fn num">${n[t] || 0}</span></button>`).join("")}`);
      $("#fmenu").style.maxHeight = "none"; if (innerWidth <= 640) $("#fmenu").style.top = "auto";
    },
  };
})();

// Store Lists 2.0 mockup: the review page around the phones (controls, device frames, notes)
(function () {
  const ST = window.ST, D = window.DATA;
  const $ = (s) => document.querySelector(s);

  const DEVICES = {
    320: { w: 320, h: 568, kind: "se", label: "320 · iPhone SE (1st gen)", sat: 20, sab: 0 },
    375: { w: 375, h: 667, kind: "se", label: "375 · iPhone SE", sat: 20, sab: 0 },
    390: { w: 390, h: 844, kind: "x", label: "390 · iPhone 16", sat: 47, sab: 34 },
    430: { w: 430, h: 932, kind: "x", label: "430 · iPhone 16 Pro Max", sat: 59, sab: 34 },
    tab: { w: 820, h: 1180, kind: "tab", label: "820 · iPad Air", sat: 24, sab: 20 },
    desk: { w: 1280, h: 800, kind: "desk", label: "1280 · Desktop", sat: 0, sab: 0 },
  };
  const C = { concept: "B", layout: "single", device: "390", mode: "pwa", guides: false };
  if (innerWidth < 560) C.device = innerWidth < 380 ? "375" : "390";

  const CONCEPTS = {
    A: { name: "Classic Expanded", line: "Today's top bar with a fourth tab. Least disruptive: nothing moves, Squad joins the row.", try: "Tap Squad in the top tabs, then a member card. The logo opens Settings, as in Phase 1B." },
    B: { name: "Native Mobile", line: "A fixed bottom tab bar with New Order raised in the middle. The header keeps the logo, the page title and Updates.", try: "Scroll Orders: the bar stays put and the last order clears it. Tap a search field to see the bar step aside for the keyboard." },
    C: { name: "Floating Dock", line: "The same five places in a floating, slightly translucent dock that tucks smaller while you scroll down.", try: "Scroll down and back up to see it tuck and return. Open any sheet: it sits above the dock." },
  };

  /* ---------------- Controls ---------------- */
  const seg = (key, opts, val, dis) => `<div class="lab-seg" role="group" data-k="${key}">${opts.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${String(val) === String(v)}"${dis ? " disabled style='opacity:.4;cursor:default'" : ""}>${l}</button>`).join("")}</div>`;
  const grp = (label, html) => `<div class="lab-g"><span>${label}</span>${html}</div>`;
  const tg = (id, label, on) => `<label class="lab-tg"><input type="checkbox" data-t="${id}"${on ? " checked" : ""}>${label}</label>`;
  function controls() {
    const phoneDev = DEVICES[C.device].w < 700;
    $("#controls").innerHTML = [
      grp("Concept", seg("concept", [["A", "<b>A</b>Classic"], ["B", "<b>B</b>Native"], ["C", "<b>C</b>Dock"]], C.concept, C.layout === "compare")),
      grp("Layout", seg("layout", [["single", "Single"], ["compare", "Compare A · B · C"], ["pair", "Phone + Desktop"]], C.layout)),
      grp("Screen", seg("device", [["320", "320"], ["375", "375"], ["390", "390"], ["430", "430"], ["tab", "Tablet"], ["desk", "Desktop"]], C.device)),
      grp("Signed in as", `<select data-k="viewer" aria-label="Signed in as">${D.MEMBERS.map((m) => `<option${m.name === ST.viewer ? " selected" : ""}>${m.name}</option>`).join("")}</select>`),
      grp("Sample data", seg("scn", [["light", "Light"], ["active", "Highly active"], ["fresh", "New &amp; zero"]], ST.scn)),
      grp("XP preview", seg("xp", [["off", "Off"], ["on", "On"]], ST.xp ? "on" : "off")),
      grp("Phone runs as", seg("mode", [["pwa", "Home Screen app"], ["safari", "Safari"]], C.mode, !phoneDev && C.layout === "single")),
      grp("Simulate", `<div class="lab-tgs">${tg("kb", "Keyboard", ST.kb)}${tg("guides", "Safe areas", C.guides)}${tg("rm", "Reduced motion", ST.rm)}${tg("slow", "Slow network", ST.slow)}</div>`),
    ].join("");
  }
  $("#controls").addEventListener("click", (e) => {
    const b = e.target.closest(".lab-seg button"); if (!b || b.disabled) return;
    const k = b.parentElement.dataset.k, v = b.dataset.v;
    if (k === "scn") { ST.scn = v; controls(); return ST.invalidate(); }
    if (k === "xp") { ST.xp = v === "on"; controls(); return ST.invalidate(); }
    C[k] = v; controls(); build();
  });
  $("#controls").addEventListener("change", (e) => {
    const t = e.target;
    if (t.dataset.k === "viewer") { ST.viewer = t.value; return ST.invalidate(); }
    const id = t.dataset.t; if (!id) return;
    if (id === "kb") { ST.kb = t.checked; if (!t.checked) ST.apps.forEach((a) => a.root.classList.remove("kbo")); }
    if (id === "guides") { C.guides = t.checked; document.querySelectorAll(".guide").forEach((g) => g.hidden = !t.checked); }
    if (id === "rm") { ST.rm = t.checked; ST.apps.forEach((a) => a.setRM()); }
    if (id === "slow") { ST.slow = t.checked; ST.apps.forEach((a) => a.seen.clear()); }
  });

  /* ---------------- Device frames ---------------- */
  const STATUS = (dark) => `<span style="font-weight:600">9:41</span><span style="display:flex;gap:5px;align-items:center"><svg width="17" height="11" viewBox="0 0 17 11" fill="currentColor"><rect x="0" y="7" width="3" height="4" rx="1"/><rect x="4.5" y="5" width="3" height="6" rx="1"/><rect x="9" y="2.5" width="3" height="8.5" rx="1"/><rect x="13.5" y="0" width="3" height="11" rx="1"/></svg><svg width="25" height="12" viewBox="0 0 25 12"><rect x=".5" y=".5" width="21" height="11" rx="3.5" fill="none" stroke="currentColor" opacity=".4"/><rect x="2" y="2" width="16" height="8" rx="2" fill="currentColor"/><path d="M23 4v4a2 2 0 0 0 0-4z" fill="currentColor" opacity=".4"/></svg></span>`;
  function frame(devKey, concept, group, mode) {
    const d = DEVICES[devKey], phone = d.w < 700, safari = phone && mode === "safari";
    const kind = d.kind;
    // In Safari the page sits between the status bar and Safari's toolbar, so it gets no insets.
    const topStrip = safari ? d.sat : 0, botBar = safari ? (kind === "se" ? 44 : 56 + d.sab) : 0;
    const scrH = d.h - topStrip - botBar;
    const pad = kind === "se" ? [58, 12, 62, 12] : kind === "tab" ? [18, 18, 18, 18] : kind === "desk" ? [38, 0, 0, 0] : [12, 12, 12, 12];
    const W = d.w + pad[1] + pad[3], H = d.h + pad[0] + pad[2];
    const box = document.createElement("div"); box.className = "dev-box";
    const sat = safari ? 0 : d.sat, sab = safari ? 0 : d.sab;
    box.innerHTML = `<div class="dev ${kind === "x" ? "" : kind}" style="width:${W}px;height:${H}px">
      ${kind === "desk" ? `<div class="desk-chrome"><i></i><i></i><i></i><span>thesquiggas.store</span></div>` : ""}
      <div class="glass" style="width:${d.w}px;height:${d.h}px">
        ${topStrip ? `<div class="statusbar" style="height:${topStrip}px;justify-content:space-between;padding:0 ${kind === "se" ? 8 : 28}px">${STATUS()}</div>` : ""}
        <div class="scr" style="width:${d.w}px;height:${scrH}px"></div>
        ${botBar ? `<div class="saf" style="height:${botBar}px"><div class="saf-pill" style="${kind === "se" ? "height:30px;margin-top:6px" : ""}"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>thesquiggas.store</div></div>` : ""}
        ${!safari && phone && sat ? `<div style="position:absolute;top:0;left:0;right:0;height:${sat}px;display:flex;align-items:center;justify-content:space-between;padding:${kind === "se" ? "0 8px" : "4px 30px 0 34px"};font-size:${kind === "se" ? 11 : 15}px;color:#f5f5f7;z-index:199;pointer-events:none">${STATUS()}</div>` : ""}
        ${kind === "x" ? `<div class="island"></div>` : ""}
        ${kind === "x" && !safari ? `<div class="homebar"></div>` : ""}
        ${kind === "x" && safari ? `<div class="homebar" style="bottom:8px"></div>` : ""}
        ${phone || kind === "tab" ? `<div class="guide t" style="height:${sat || topStrip}px"${C.guides ? "" : " hidden"}>${sat ? "safe area" : "status bar"}</div><div class="guide b" style="height:${sab || (safari ? botBar : 0)}px"${C.guides ? "" : " hidden"}>${safari ? "Safari toolbar" : "home indicator"}</div>` : ""}
      </div></div>`;
    const cfg = { id: Math.random().toString(36).slice(2, 7), concept, group, w: d.w, h: scrH, sat, sab, W, H };
    return { box, cfg, dev: box.firstElementChild, scr: box.querySelector(".scr") };
  }
  function unit(devKey, concept, group, title, sub, tryText, mode = C.mode) {
    const f = frame(devKey, concept, group, mode);
    const u = document.createElement("div"); u.className = "unit";
    u.innerHTML = `<div class="unit-h">${title}</div>`;
    u.appendChild(f.box);
    if (tryText) { const t = document.createElement("div"); t.className = "try"; t.innerHTML = tryText; u.appendChild(t); }
    f.unit = u; return f;
  }

  /* ---------------- Build the stage ---------------- */
  let units = [];
  function build() {
    const prev = ST.apps[0] && { tab: ST.apps[0].tab, stack: ST.apps[0].stack.map((x) => ({ ...x })), squad: ST.apps[0].squad, lb: { ...ST.apps[0].lb } };
    ST.apps.slice().forEach((a) => a.destroy());
    const stage = $("#stage"); stage.innerHTML = "";
    const d = DEVICES[C.device], phone = d.w < 700;
    let cap = "", list = [];
    if (C.layout === "single") {
      const c = CONCEPTS[C.concept];
      cap = phone ? `<h2>Concept ${C.concept} · ${c.name}</h2><p>${c.line}</p>` : `<h2>${d.label.split(" · ")[1]} · every concept</h2><p>From 700px up, all three concepts share the refined top navigation with Squad added and your avatar on the right. A bottom bar is never forced onto a big screen.</p>`;
      list = [unit(C.device, C.concept, "g", `<i>${phone ? C.concept : "◻"}</i><b>${d.label}</b>`, "", phone ? c.try : "Try Squad, then a member, then Achievements. Esc closes sheets and goes back.")];
    } else if (C.layout === "compare") {
      const dk = phone ? C.device : "390";
      cap = `<h2>A, B and C side by side</h2><p>All three move together: tap anything in one and the others follow, so you can compare the same screen.${phone ? "" : " (Shown at 390: the concepts only differ on phones.)"}</p>`;
      list = ["A", "B", "C"].map((k) => unit(dk, k, "cmp", `<i>${k}</i><b>${CONCEPTS[k].name}</b>`, "", ""));
    } else {
      const dk = phone ? C.device : "390";
      cap = `<h2>Concept ${C.concept} on a phone and on a desktop</h2><p>The same app at two sizes. The phone gets the concept's navigation; the desktop keeps the top bar. They stay in step as you tap.</p>`;
      list = [unit(dk, C.concept, "pair", `<i>${C.concept}</i><b>${DEVICES[dk].label}</b>`, "", CONCEPTS[C.concept].try), unit("desk", C.concept, "pair", `<i>◻</i><b>1280 · Desktop</b>`, "", "")];
    }
    stage.innerHTML = `<div class="cap">${cap}<div class="sample"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>Sample data: every order, amount, ranking and achievement is made up</div></div><div class="stage-inner"></div>`;
    const inner = stage.querySelector(".stage-inner");
    list.forEach((u) => inner.appendChild(u.unit));
    units = list;
    fit();
    list.forEach((u) => {
      const app = new window.App(u.scr, u.cfg);
      if (prev) { app.tab = prev.tab; app.stack = prev.stack.map((x) => ({ ...x })); app.squad = prev.squad; app.lb = { ...prev.lb }; prev.stack.forEach((s) => app.seen.add("p:" + s.who)); app.seen.add("squad"); app.chrome(); app.render(null); }
    });
  }
  function fit() {
    const stageW = $("#stage").clientWidth - 8;
    const n = units.length, gap = 28;
    const labH = $(".lab").offsetHeight;
    const totalW = units.reduce((t, u) => t + u.cfg.W, 0) + gap * (n - 1);
    let s = Math.min(1, stageW / totalW);
    // Keep a phone on screen when the window allows; never smaller than 62%
    const maxH = Math.max(...units.map((u) => u.cfg.H));
    const capH = ($(".cap") || { offsetHeight: 120 }).offsetHeight;
    const vh = innerHeight - labH - capH - 110;
    if (innerWidth > 700) s = Math.min(s, Math.max(.62, vh / maxH));
    if (n > 1 && stageW / totalW < .55 && innerWidth > 700) s = Math.min(1, (stageW - gap) / Math.max(...units.map((u) => u.cfg.W))); // wrap rather than shrink too far
    units.forEach((u) => {
      u.box.style.width = Math.round(u.cfg.W * s) + "px"; u.box.style.height = Math.round(u.cfg.H * s) + "px";
      u.dev.style.transform = `scale(${s})`; u.cfg.scale = s;
      u.unit.querySelector(".try") && (u.unit.querySelector(".try").style.maxWidth = Math.max(260, u.cfg.W * s) + "px");
    });
  }
  let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { fit(); ST.apps.forEach((a) => a.placeHL()); }, 120); });

  $("#playUnlock").addEventListener("click", () => ST.apps.forEach((a) => a.demoUnlock()));

  /* ---------------- Recommendations ---------------- */
  const notes = $("#notes"), bg = $("#notesBg");
  notes.innerHTML = `
    <div class="notes-h"><div><h2 id="notesTitle">Recommendations</h2><p>What I'd build, what I'd skip, and in what order.</p></div><button type="button" class="notes-x" data-close aria-label="Close"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
    <div class="verdict">
      <div><span>Navigation</span><b>Concept B, Native Mobile, on phones. The refined top bar on desktop and tablet.</b></div>
      <div><span>Profile</span><b>Banner, overlapping avatar, then four tabs: Overview, Achievements, Statistics, Orders.</b></div>
      <div><span>XP</span><b>Leave it out of the first release. Achievements already do the job.</b></div>
      <div><span>Achievements</span><b>About 25 permanent ones in five rarities, a few hidden, plus a Limited Edition shelf.</b></div>
      <div><span>Leaderboards</span><b>Six boards to start, each with only the time filters that make sense.</b></div>
    </div>

    <h3>1. Navigation: B</h3>
    <p><b>B wins on the problem you asked about.</b> Squad, and with it every profile, is one thumb tap from anywhere, and so is New Order. Nothing else needs to change on Orders. Being a standard iOS pattern, it needs no explaining.</p>
    <p><b>A</b> is the safe fallback. It works down to 320px, but at that width four tabs squeeze to 12.5px and the New Order button drops to an icon, and everything stays at the top of the screen, which is the hardest place to reach one-handed.</p>
    <p><b>C</b> looks the most premium, but costs the most for the least gain. It needs a blur that gets expensive on long lists, the tucking dock adds a little motion every time you scroll, and its floating edge makes it harder to keep the last order and sheet buttons clear. If you love the look, keep B's layout and borrow C's raised button and press feedback.</p>
    <p>Whichever you pick, the desktop and tablet top bar stays the same (Squad added, avatar on the right). One New Order button per screen size: the header button on desktop, the centre tab on phones.</p>

    <h3>2. Profiles</h3>
    <p>Keep the header from the prototype: banner, overlapping round picture, name, title chip, one line of bio and a quiet meta row. Then the four tabs. <b>Overview</b> carries the personality (featured badges, favourite stores, records, placements, highlights); <b>Statistics</b> holds the existing breakdowns with group comparisons; <b>Orders</b> reuses the real list and sheet, so nothing needs rebuilding.</p>
    <p>Show "Joined" only where it is really recorded (the four added on 21 December). Everyone else gets "Founding member".</p>
    <p>Display names should change how a person appears in Squad and on profiles. Orders, Updates and history keep the account name, so nobody is ever unsure who placed an order.</p>

    <h3>3. XP and levels: not yet</h3>
    <div class="cmpbar"><span>Without XP</span><u><s style="width:85%"></s></u><b>85</b></div>
    <div class="cmpbar"><span>With XP</span><u><s style="width:60%;background:#ff9f0a"></s></u><b>60</b></div>
    <p style="font-size:13px;color:#8e8e93">My rough score for clarity and fit with nine friends. Flip "XP preview" to compare.</p>
    <p>For nine friends, levels mostly repeat what achievements already say, with a second number to explain. They also go stale: once everyone reaches level 12, the bar stops meaning anything. Every fair XP source (months active, new stores, ratings) is already an achievement or could be one.</p>
    <p>Frames and titles work better earned from achievements. The prototype does this when XP is off: a Rare badge unlocks the Sapphire frame, and so on. If you want XP later, the preview shows a safe version: it is earned only from achievements and participation, never from amounts, with no streaks, no dailies and nothing that can be lost.</p>

    <h3>4. Achievements and collectibles</h3>
    <ul>
      <li><b>Five rarities</b>, each with its own shape and colour: Common is a silver circle, Uncommon a green shield, Rare a blue hexagon, Epic a purple star and Legendary a gold medal with laurels. You can tell them apart in grey too.</li>
      <li><b>Around 25 permanent achievements</b>, spread over milestones, exploration, loyalty, records, group and special, plus 3 hidden ones. That is enough to fill a cabinet without turning it into a checklist.</li>
      <li><b>Limited Edition</b> is a separate shelf: a ticket-stub medallion with the year on it, coloured per season. After an event the shelf only shows what you collected. Expired seasons are never advertised or switched back on.</li>
      <li>Rules should use only data you already have (orders, stores, statuses, dates, ratings), worked out the way Wrapped works out its badges, so the two can share code.</li>
      <li>Record unlocks once and keep them, so an edited old order never takes a badge away.</li>
    </ul>

    <h3>5. Leaderboards</h3>
    <p><b>Launch with six:</b> Most orders, Total order value, Most unique stores, Most active days, Biggest single order and Most achievements. <b>Leave out for now:</b> Average order value (it needs a minimum-order rule to be fair, as the prototype shows), Rarest collectibles (confusing until the cabinet has filled up) and Highest level (no XP).</p>
    <p>Default to <b>This month</b> rather than All time, so newer members have a real chance. Ties share a place, nobody with zero is ranked (they are listed as "No orders this month"), and the podium only appears once three people qualify.</p>
    <p>Consider keeping money boards one tap away rather than the default. It keeps the hub about participation, not spending.</p>

    <h3>6. Usability issues to watch</h3>
    <ul>
      <li><b>The keyboard and the bottom bar.</b> In Safari the bar must hide while typing, and the sheet must rise with the keyboard. Use the visualViewport API; don't rely on 100vh.</li>
      <li><b>Safe areas.</b> The bar needs env(safe-area-inset-bottom) padding, plus enough page padding that the last order clears it (try Safari mode and the safe-area guides).</li>
      <li><b>Back navigation.</b> Profiles should push a real history entry, so the iOS back swipe and the Android back button return to where you were, with scroll position kept (the prototype keeps scroll per screen).</li>
      <li><b>Long names.</b> Display names need a limit (around 24 characters) and ellipsis everywhere; see "Highly active" data.</li>
      <li><b>Taps on avatars inside order rows</b> now open profiles. Keep the target at 44px or more and stop it also opening the order.</li>
      <li><b>Sheets over the tab bar.</b> Sheets and menus must sit above the bar, and the bar shouldn't react while one is open.</li>
    </ul>

    <h3>7. Production phases</h3>
    <div class="phase"><i>1</i><p><b>Navigation and Squad shell.</b> The bottom bar (B) on phones, the Squad tab on desktop, Members grid and a read-only profile built from today's statistics. No new tables.</p></div>
    <div class="phase"><i>2</i><p><b>Profiles 2.0.</b> A profiles table, the editor (picture upload and crop, banner, accent, bio, display name), and the Statistics and Orders tabs.</p></div>
    <div class="phase"><i>3</i><p><b>Achievements.</b> Rules computed on the server from orders, an unlocks table so badges are permanent, the cabinet, featured badges, frames and titles, and the unlock moment.</p></div>
    <div class="phase"><i>4</i><p><b>Leaderboards</b> (six boards), the Squad home previews, then <b>Activity with reactions</b>. Activity stays silent: no push notifications for it at launch.</p></div>
    <div class="phase"><i>5</i><p><b>Limited editions</b>, added per season using the same date-gated config pattern as Christmas and Wrapped: they never switch themselves on.</p></div>

    <h3>8. Changes to the Phase 1B identity system</h3>
    <ul>
      <li>A <b>profiles</b> table keyed on <b>people.id</b>: display_name, nickname, bio, accent, banner, avatar, frame, title and featured achievement ids. Keep people.name as the account name.</li>
      <li>Image storage for pictures and banners. Resize on upload (256px avatars, 1200×400 banners). The editor already crops on the device, so the server only receives small files.</li>
      <li>Authorisation: you can edit only your own profile. The owner can reset someone's picture or name, logged in admin_log.</li>
      <li><b>achievement_unlocks</b> (person_id, achievement_id, unlocked_at) and <b>reactions</b> (person_id, activity_key, kind). Both are small.</li>
      <li>joined_at is filled only where it is genuinely known; leave created_at empty for the original five, as Phase 1B already does.</li>
    </ul>

    <h3>9. What I'd simplify or remove</h3>
    <ul>
      <li>XP, levels, level titles and the banner sheen (see 3).</li>
      <li>Three leaderboards (see 5), and the Week filter everywhere except Orders and Value.</li>
      <li>Nicknames: display names already cover it. Keep one name field.</li>
      <li>Reactions: five is plenty. Don't add comments.</li>
      <li>Custom colour picking: the 13 preset accents look good on the dark theme. A free picker allows unreadable choices.</li>
    </ul>

    <h3>10. Ideas worth considering</h3>
    <ul>
      <li><b>"Ordered by" opens profiles everywhere.</b> Order sheets, Updates and the top-shopper tile become doorways into Squad. The prototype already does this.</li>
      <li><b>First to a store.</b> Show who found each store first on the store's chip in Stores. It's free data and a nice bit of bragging.</li>
      <li><b>Share card.</b> A one-tap image of your profile or a new badge for the group chat, reusing Wrapped's share-card code.</li>
      <li><b>Welcome card for new members</b> on their first visit to Squad, pointing at Edit Profile, plus a "Founding Member" style badge for whoever joins in each batch.</li>
      <li><b>Quiet mode.</b> Let people hide themselves from money leaderboards while still appearing on the others.</li>
    </ul>
    <p style="margin-top:24px;font-size:13px;color:#8e8e93">Prototype only. Nothing here reads from or writes to the live site. Pictures you upload in the editor stay in this page's memory.</p>`;
  const openNotes = (on) => { notes.classList.toggle("open", on); bg.classList.toggle("open", on); if (on) notes.focus(); else $("#openNotes").focus(); };
  $("#openNotes").addEventListener("click", () => openNotes(true));
  bg.addEventListener("click", () => openNotes(false));
  notes.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) openNotes(false); });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && notes.classList.contains("open")) openNotes(false); });

  controls();
  build();
})();

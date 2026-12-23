/* Manage Store: the owner's sheet (logo › Manage Store). Loaded by app.js the first time it's opened, and uses its
   helpers ($, esc, avatar, api, toast, askConfirm, refresh…). Every action is checked again on the server
   (server/access-routes.js): this only draws it. */
(() => {
  const TABS = [["members", "Members"], ["invites", "Invitations"], ["devices", "Devices"], ["deleted", "Deleted"], ["activity", "Activity"], ["access", "Access"]];
  const M = { tab: "members", data: null, deleted: null, log: null, logMore: false, open: null, adding: false, link: null, busy: false };
  const day = t => new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const when = t => new Date(t).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const MORE = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>`;
  // The link of an invitation made on this device (only a hash is kept on the server, so it can't be shown again)
  const savedLink = id => { try { const v = JSON.parse(localStorage.getItem("invite-link:" + id)); return v && v.until > Date.now() ? v.link : null; } catch { return null; } };
  const saveLink = inv => { try { localStorage.setItem("invite-link:" + inv.id, JSON.stringify({ link: inv.link, until: inv.expiresAt })); } catch {} };
  const av = m => `<span class="av" style="background:${esc(m.bg)};color:${esc(m.fg)}">${esc(personMark(m.name))}</span>`;

  async function load(part) {
    if (!part || part === "overview") M.data = await api("GET", "/api/admin/overview");
    if (part === "deleted" || (!part && M.tab === "deleted")) M.deleted = (await api("GET", "/api/orders/deleted")).orders;
    if (part === "activity" || (!part && M.tab === "activity")) { const r = await api("GET", "/api/admin/activity"); M.log = r.entries; M.logMore = r.entries.length === 50; }
  }
  const byId = id => M.data.members.find(m => m.id === id);
  const devicesOf = id => M.data.devices.filter(d => d.person === id);
  const pendingOf = id => M.data.invites.filter(i => i.person === id && i.state === "pending");
  // the newest invitation that ran out unused, if nothing newer is waiting
  const expiredOf = id => pendingOf(id).length ? null : M.data.invites.filter(i => i.person === id && i.state === "expired").sort((a, b) => b.expires - a.expires)[0];
  const joined = m => devicesOf(m.id).length > 0;

  function status(m) {
    if (m.suspended) return `<span class="mg-st paused">Paused</span>`;
    const devs = devicesOf(m.id), inv = pendingOf(m.id)[0];
    if (devs.length) return `<span class="mg-st on">Signed in</span> · ${plural(devs.length, "device")} · active ${seenAgo(Math.max(...devs.map(d => d.seen)))}`;
    if (inv) return `<span class="mg-st wait">Invited</span> · link expires ${day(inv.expires)}`;
    const ex = expiredOf(m.id);
    if (ex) return `<span class="mg-st late">Invitation expired</span> · ${day(ex.expires)}`;
    return `<span class="mg-st">Not invited yet</span>`;
  }

  function members() {
    const ms = M.data.members, active = ms.filter(m => !m.suspended), inCount = active.filter(joined).length;
    const waiting = M.data.invites.filter(i => i.state === "pending").length, lapsed = active.filter(m => !joined(m) && expiredOf(m.id)).length;
    const link = M.link ? `
      <div class="push-note mg-link"><strong>Invitation for ${esc(M.link.person)}</strong>
        <p>Send this to ${esc(M.link.person)} (a text is fine). It works once, until ${day(M.link.expiresAt)}. Opening it doesn't use it: only tapping Join does.</p>
        <div class="mg-url">${esc(M.link.link)}</div>
        <div class="acct-actions"><button type="button" class="btn btn-primary" data-act="copy">Copy link</button>
          ${navigator.share ? `<button type="button" class="btn btn-ghost" data-act="share">Share…</button>` : ""}
          <button type="button" class="btn btn-ghost" data-act="dismiss">Done</button></div></div>` : "";
    const add = M.adding ? `
      <form class="fgroup mg-add" id="mgAdd" autocomplete="off">
        <label class="frow"><span>Name</span><input id="mgName" maxlength="20" placeholder="First name" autocapitalize="words"></label>
        <div class="mg-swatches" role="radiogroup" aria-label="Colour">${M.data.palette.map((c, i) =>
          `<button type="button" class="mg-sw" role="radio" aria-checked="${i === 0}" data-bg="${esc(c.bg)}" style="background:${esc(c.bg)}" aria-label="Colour ${i + 1}"></button>`).join("")}</div>
        <div class="acct-actions"><button type="button" class="btn btn-ghost" data-act="add-cancel">Cancel</button><button class="btn btn-primary">Add member</button></div>
      </form>` : `<button type="button" class="btn btn-ghost mg-addbtn" data-act="add">+ Add a member</button>`;
    return link + `
      <p class="mg-summary">${inCount} of ${plural(active.length, "member")} joined${waiting ? ` · ${plural(waiting, "invitation")} waiting` : ""}${lapsed ? ` · ${lapsed} expired` : ""}</p>
      ${[["Joined", active.filter(joined)], ["Not joined yet", active.filter(m => !joined(m))], ["Paused", ms.filter(m => m.suspended)]]
        .filter(([, g]) => g.length).map(([label, g]) => `<div class="flabel">${label} · ${g.length}</div>
      <div class="fgroup mg-list">${g.map(m => {
        const open = M.open === m.id, devs = devicesOf(m.id), inv = pendingOf(m.id);
        return `
        <div class="mg-row${open ? " open" : ""}${m.suspended ? " paused" : ""}" data-id="${m.id}">
          <div class="mg-line">${av(m)}<span class="mg-main"><span class="mg-name"><b>${esc(m.name)}</b>${m.role === "owner" ? `<i class="acct-tag">Owner</i>` : ""}</span><small>${status(m)}</small></span>
            ${m.suspended ? "" : `<button type="button" class="btn btn-ghost mg-mini" data-act="invite">${inv.length || devs.length ? "New link" : "Invite"}</button>`}
            <button type="button" class="icon-btn mg-more" data-act="more" aria-expanded="${open}" aria-label="More for ${esc(m.name)}">${MORE}</button></div>
          ${open ? `<div class="mg-detail">
            <p>${plural(m.orders, "order")} · ${m.notifications ? `notifications on ${plural(m.notifications, "signed-in device")}` : "no notifications on a signed-in device"}${m.oldNotifications ? ` · ${m.oldNotifications} from before sign-in` : ""}${m.added ? ` · added ${day(m.added)}` : ""}</p>
            <div class="acct-actions">
              ${devs.length ? `<button type="button" class="btn btn-ghost" data-act="signout-all">Sign out ${devs.length > 1 ? `all ${devs.length} devices` : "their device"}</button>` : ""}
              ${m.role === "owner" ? "" : m.suspended ? `<button type="button" class="btn btn-primary" data-act="reactivate">Reactivate</button>`
                : `<button type="button" class="btn btn-danger" data-act="suspend">Pause access</button>`}
            </div></div>` : ""}
        </div>`;
      }).join("")}</div>`).join("")}` + add +
      `<p class="push-hint">Nobody is deleted here, so everyone's orders and history stay. Pausing stops someone's devices until you reactivate them.</p>`;
  }

  function invites() {
    const list = M.data.invites, pending = list.filter(i => i.state === "pending"), past = list.filter(i => i.state !== "pending");
    const row = i => { const m = byId(i.person); return `
      <div class="mg-row" data-inv="${i.id}" data-id="${i.person}"><div class="mg-line">${av(m)}<span class="mg-main"><b>${esc(m.name)}</b>
        <small>${i.state === "pending" ? `Expires ${day(i.expires)} · made ${day(i.created)}` : i.state === "used" ? `Used ${day(i.usedAt)}` : i.state === "expired" ? `Expired ${day(i.expires)}` : `Cancelled · made ${day(i.created)}`}</small></span>
        </div>${i.state === "pending" ? `<div class="mg-detail"><div class="acct-actions">${savedLink(i.id) ? `<button type="button" class="btn btn-ghost mg-mini" data-act="copy-inv">Copy link</button>` : ""}
          <button type="button" class="btn btn-ghost mg-mini" data-act="replace">Replace</button>
          <button type="button" class="btn btn-ghost mg-mini danger" data-act="revoke">Revoke</button></div></div>` : ""}</div>`; };
    const expired = past.filter(i => i.state === "expired").length;
    return `<p class="mg-summary">${plural(pending.length, "invitation")} waiting${expired ? ` · ${expired} expired` : ""}. Each link is for one person and one device, and works once for 7 days. Copy is only on the device that made it; elsewhere, Replace makes a new one.</p>
      <div class="fgroup mg-list">${pending.length ? pending.map(row).join("") : `<div class="fu-empty">No invitations waiting. Invite someone from Members.</div>`}</div>
      ${past.length ? `<div class="flabel">Last 30 days</div><div class="fgroup mg-list past">${past.map(row).join("")}</div>` : ""}`;
  }

  function devices() {
    const ms = M.data.members, with_ = ms.filter(m => devicesOf(m.id).length), without = ms.filter(m => !devicesOf(m.id).length);
    return with_.map(m => `
      <div class="flabel mg-group">${av(m)}${esc(m.name)}<button type="button" class="linkbtn" data-act="signout-all" data-id="${m.id}">Sign out all</button></div>
      <div class="fgroup mg-list">${devicesOf(m.id).map(d => `
        <div class="frow acct-dev"><span><b>${esc(d.label)}</b>${d.current ? `<i class="acct-tag">This device</i>` : ""}
          <small>Added ${day(d.added)} with ${{ invite: "an invitation", code: "a code", recovery: "owner recovery" }[d.via] || d.via} · active ${seenAgo(d.seen)}</small></span>
          <button type="button" class="btn btn-ghost acct-so" data-act="revoke-dev" data-dev="${d.id}">Sign out</button></div>`).join("")}</div>`).join("")
      + (without.length ? `<p class="push-hint">Not signed in anywhere: ${without.map(m => esc(m.name)).join(", ")}.</p>` : "")
      + (M.data.unlinkedNotifications ? `<p class="push-hint">${plural(M.data.unlinkedNotifications, "notification subscription")} from before sign-in ${M.data.unlinkedNotifications === 1 ? "isn't" : "aren't"} linked to a device yet. Each links itself when its device signs in and opens the site. ${M.data.access.private ? "While sign-in is required they get nothing." : "Once sign-in is required, any still unlinked get nothing."}</p>` : "");
  }

  function deleted() {
    if (!M.deleted) return `<div class="fu-empty">Loading…</div>`;
    return `<div class="fu-list in-sheet mg-trash">${M.deleted.length ? M.deleted.map(o => `
      <div class="tr-row" data-oid="${o.id}" data-store="${esc(o.store)}">
        ${tile(o.store)}
        <span class="tr-info"><span class="tr-name">${esc(o.store)}</span>
          <span class="tr-meta">${money.format(o.amount)} · ${md(o.date)} · ${esc(o.by)}</span>
          <span class="tr-left">Deleted ${new Date(o.deletedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}${o.deletedBy ? ` by ${esc(o.deletedBy)}` : ""} · ${leftLabel(o.until)}</span></span>
        <span class="mg-trash-acts"><button type="button" class="btn btn-ghost mg-mini" data-act="restore">Restore</button>
          <button type="button" class="btn btn-ghost mg-mini danger" data-act="purge">Delete now</button></span>
      </div>`).join("") : `<div class="fu-empty">No deleted orders.</div>`}</div>
      <p class="push-hint">Deleted orders are removed for good after 30 days. Delete now does it straight away, and can't be undone.</p>`;
  }

  const ACT = {
    "invite.create": e => `${who(e)} made an invitation for ${e.person}`,
    "invite.replace": e => `${who(e)} replaced ${e.person}'s invitation`,
    "invite.revoke": e => `${who(e)} cancelled ${e.person}'s invitation`,
    "invite.accept": e => `${e.person} joined with an invitation${e.detail ? ` (${e.detail})` : ""}`,
    "device.add": e => `${e.person} added a device with a code${e.detail ? ` (${e.detail})` : ""}`,
    "device.revoke": e => e.detail === "their own device" ? `${who(e)} signed out one of their devices` : `${who(e)} signed out ${e.person}'s ${e.detail || "device"}`,
    "device.revoke.all": e => `${who(e)} signed out all of ${e.person}'s devices (${e.detail})`,
    "signout": e => `${who(e)} signed out on a device`,
    "signout.others": e => `${who(e)} signed out their other devices (${e.detail})`,
    "signout.all": e => `${who(e)} signed out everywhere (${e.detail})`,
    "member.add": e => `${who(e)} added ${e.person} as a member`,
    "member.suspend": e => `${who(e)} paused ${e.person}'s access`,
    "member.reactivate": e => `${who(e)} reactivated ${e.person}`,
    "order.create": e => `${who(e)} added ${e.detail}`,
    "order.edit": e => `${who(e)} edited ${e.detail}`,
    "order.delete": e => `${who(e)} deleted ${e.detail || "an order"}`,
    "order.restore": e => `${who(e)} restored ${e.detail || "an order"}`,
    "order.purge": e => `${who(e)} deleted ${e.detail || "an order"} for good`,
    "access.require": e => `${who(e)} turned on Require Sign-In`,
    "access.open": e => `${who(e)} turned off Require Sign-In`,
    "owner.recover": e => `${e.person} signed in with owner recovery${e.detail ? ` (${e.detail})` : ""}`,
  };
  const who = e => e.actor || "Someone not signed in";
  function activity() {
    if (!M.log) return `<div class="fu-empty">Loading…</div>`;
    return `<div class="fgroup mg-log">${M.log.length ? M.log.map(e => `
      <div class="mg-ev"><span>${esc((ACT[e.action] || (x => `${who(x)}: ${x.action}`))(e))}</span>
        <small>${when(e.at)}${e.device && e.actor ? ` · ${esc(e.device)}` : ""}</small></div>`).join("") : `<div class="fu-empty">Nothing yet.</div>`}</div>
      ${M.logMore ? `<button type="button" class="btn btn-ghost mg-addbtn" data-act="more-log">Earlier</button>` : ""}
      <p class="push-hint">Sign-ins, devices, members, access and order changes, kept for a year. Actions from before sign-in existed aren't here, and nobody's name is guessed for them.</p>`;
  }

  function access() {
    const a = M.data.access, ms = M.data.members, notYet = ms.filter(m => !m.suspended && !devicesOf(m.id).length);
    return `
      <div class="push-note mg-access ${a.private ? "on" : "off"}"><strong>${a.private ? "Sign-in is required" : "Sign-in is optional"}</strong>
        <p>${a.private ? "Only signed-in members can see or change anything. Everyone else sees the private page."
          : "Anyone with the site's address can still see and change everything, as before. Signing in only adds who did what."}</p></div>
      ${a.forcedOpen ? `<p class="add-error">PRIVATE_ACCESS=off is set in Railway, which keeps the site open whatever this says.</p>` : ""}
      <div class="flabel">Who's signed in</div>
      <div class="fgroup mg-list">${ms.map(m => `<div class="frow mg-onb">${av(m)}<span>${esc(m.name)}</span><small>${m.suspended ? "Paused" : devicesOf(m.id).length ? `✓ ${plural(devicesOf(m.id).length, "device")}` : pendingOf(m.id).length ? "Invited" : "Not yet"}</small></div>`).join("")}</div>
      <div class="acct-actions mg-access-btn">${a.private
        ? `<button type="button" class="btn btn-ghost" data-act="open-site">Stop requiring sign-in…</button>`
        : `<button type="button" class="btn btn-primary" data-act="require" ${a.forcedOpen ? "disabled" : ""}>Require sign-in…</button>`}</div>
      ${notYet.length && !a.private ? `<p class="push-hint">${notYet.map(m => esc(m.name)).join(", ")} ${notYet.length === 1 ? "hasn't" : "haven't"} signed in yet. Once sign-in is required, they'll need their invitation to get in.</p>` : ""}
      <div class="flabel">Owner recovery</div>
      <div class="push-note"><strong>${a.recovery ? "Recovery key is set in Railway" : "No recovery key set"}</strong>
        <p>If you lose every signed-in device: in Railway, set <b>OWNER_RECOVERY_KEY</b> to a new long phrase (it redeploys), then open <b>/join#recover</b> and enter it. Each key works once. Keep at least two devices signed in (Add a device) so you rarely need this. Steps are in ACCESS.md.</p></div>`;
  }

  function render() {
    $("#mgTabs").innerHTML = TABS.map(([k, l]) => `<button type="button" role="tab" aria-selected="${M.tab === k}" data-tab="${k}">${l}</button>`).join("");
    if (!M.data) { $("#mgBody").innerHTML = `<div class="fu-empty">Loading…</div>`; return; }
    $("#mgBody").innerHTML = { members, invites, devices, deleted, activity, access }[M.tab]() + `<p class="add-error" id="mgError" role="alert"></p>`;
  }
  const err = e => { const el = $("#mgError"); if (el) el.textContent = e.message || e; };
  async function act(fn) {
    if (M.busy) return; M.busy = true;
    try { await fn(); } catch (e) { err(e); } finally { M.busy = false; }
  }
  const reload = async (part) => { await load(part); render(); };
  async function invite(m, replace) {
    const inv = await api("POST", `/api/admin/members/${m.id}/invites`, { replace: !!replace });
    saveLink(inv); M.link = inv; M.tab = "members"; await reload(); $("#mgBody").scrollTop = 0;
  }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); toast("Link copied"); }
    catch { const r = document.createRange(), el = $(".mg-url"); if (el) { r.selectNodeContents(el); getSelection().removeAllRanges(); getSelection().addRange(r); } toast("Select the link and copy it", "error"); }
  }
  function confirmThen(title, html, ok, fn) {
    askConfirm({ store: "", title, html, ok, onOk: () => act(fn) });
  }

  $("#mgTabs").addEventListener("click", e => {
    const t = e.target.closest("[data-tab]"); if (!t) return;
    M.tab = t.dataset.tab; M.open = null; render();
    if (M.tab === "deleted" || M.tab === "activity") act(() => reload(M.tab));
  });
  $("#mgBody").addEventListener("click", e => {
    const b = e.target.closest("[data-act]"); if (!b) return;
    const rowEl = b.closest("[data-id]"), m = rowEl ? byId(+rowEl.dataset.id) : (b.dataset.id ? byId(+b.dataset.id) : null);
    const a = b.dataset.act;
    if (a === "more") { M.open = M.open === m.id ? null : m.id; return render(); }
    if (a === "add") { M.adding = true; render(); return setTimeout(() => $("#mgName")?.focus(), 30); }
    if (a === "add-cancel") { M.adding = false; return render(); }
    if (a === "copy") return copy(M.link.link);
    if (a === "share") return navigator.share({ title: "Store Lists", text: `Your Store Lists invitation`, url: M.link.link }).catch(() => {});
    if (a === "dismiss") { M.link = null; return render(); }
    if (a === "invite") return act(() => invite(m, false));
    if (a === "replace") return act(() => invite(m, true));
    if (a === "copy-inv") return copy(savedLink(+b.closest("[data-inv]").dataset.inv));
    if (a === "revoke") return act(async () => { await api("DELETE", `/api/admin/invites/${b.closest("[data-inv]").dataset.inv}`); toast("Invitation revoked"); await reload(); });
    if (a === "suspend") return confirmThen(`Pause ${m.name}'s access?`, `${esc(m.name)}'s devices stop working and get no notifications until you reactivate them. Their orders and history stay, and others can still add orders for them.`, "Pause",
      async () => { await api("POST", `/api/admin/members/${m.id}/suspend`); toast(`${m.name} is paused`); await reload(); });
    if (a === "reactivate") return act(async () => { await api("POST", `/api/admin/members/${m.id}/reactivate`); toast(`${m.name} is back`); await reload(); });
    if (a === "signout-all") return confirmThen(`Sign out all of ${m.name}'s devices?`, `They'll need a new invitation (or a code from a device still signed in) to get back in.`, "Sign out",
      async () => { await api("POST", `/api/admin/members/${m.id}/signout`); toast("Signed out"); await reload(); });
    if (a === "revoke-dev") {
      const d = M.data.devices.find(x => x.id === +b.dataset.dev);
      return confirmThen(`Sign out ${byId(d.person).name}'s ${d.label}?`, d.current ? "That's this device: you'll be signed out here." : "That device stops working at once and gets no more notifications.", "Sign out",
        async () => { await api("POST", `/api/admin/devices/${d.id}/revoke`); if (d.current) return location.replace("/join"); toast("Signed out"); await reload(); });
    }
    if (a === "restore") {
      const r = b.closest("[data-oid]");
      return act(async () => { await restoreOrder(+r.dataset.oid, r.dataset.store); await reload("deleted"); });
    }
    if (a === "purge") {
      const r = b.closest("[data-oid]"), o = M.deleted.find(x => x.id === +r.dataset.oid);
      return askConfirm({ store: o.store, title: "Delete for good?", ok: "Delete for good",
        html: `<span class="c-order">${esc(o.store)} · ${money.format(o.amount)} · ${md(o.date)} · ${esc(o.by)}</span><br>This can't be undone. Its steps, rating, follow-up and updates go too.`,
        onOk: () => act(async () => { await api("DELETE", `/api/admin/orders/${o.id}`, { confirm: o.id }); toast(`${o.store} order deleted for good`); await reload("deleted"); await refresh(); }) });
    }
    if (a === "more-log") return act(async () => { const r = await api("GET", `/api/admin/activity?before=${M.log[M.log.length - 1].id}`); M.log.push(...r.entries); M.logMore = r.entries.length === 50; render(); });
    if (a === "require") {
      const notYet = M.data.members.filter(m => !m.suspended && !devicesOf(m.id).length);
      return confirmThen("Require sign-in?", `Only signed-in members will see Store Lists. Everyone else, and any device that isn't signed in, sees only the private page.${notYet.length ? `<br><br><b>Not signed in yet: ${notYet.map(m => esc(m.name)).join(", ")}.</b>` : ""}<br><br>You can turn this off again here.`, "Require it",
        async () => { await api("PUT", "/api/admin/access", { private: true, confirm: "require" }); toast("Sign-in is now required"); await reload(); await refresh(); });
    }
    if (a === "open-site") return confirmThen("Stop requiring sign-in?", "Anyone with the site's address will be able to see and change everything again.", "Open the site",
      async () => { await api("PUT", "/api/admin/access", { private: false, confirm: "open" }); toast("Sign-in is optional again"); await reload(); await refresh(); });
  });
  $("#mgBody").addEventListener("click", e => {
    const sw = e.target.closest(".mg-sw"); if (!sw) return;
    document.querySelectorAll(".mg-sw").forEach(x => x.setAttribute("aria-checked", x === sw));
  });
  $("#mgBody").addEventListener("submit", e => {
    if (e.target.id !== "mgAdd") return;
    e.preventDefault();
    const name = $("#mgName").value, bg = document.querySelector(".mg-sw[aria-checked=true]")?.dataset.bg;
    act(async () => { await api("POST", "/api/admin/members", { name, bg }); M.adding = false; toast(`${name.trim()} added`); await refresh(); await reload(); });
  });
  const close = () => { $("#mgBackdrop").classList.remove("open"); M.link = null; };
  $("#mgClose").addEventListener("click", close);
  $("#mgBackdrop").addEventListener("mousedown", e => { if (e.target.id === "mgBackdrop") close(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && $("#mgBackdrop").classList.contains("open") && !$("#confirmBg").classList.contains("open")) close(); });

  window.Manage = {
    async open(tab) {
      if (tab) M.tab = tab;
      M.data = null; M.open = null; M.adding = false; render();
      $("#mgBackdrop").classList.add("open");
      try { await load(); render(); } catch (e) { $("#mgBody").innerHTML = `<p class="add-error">${esc(e.message)}</p>`; }
    },
  };
})();

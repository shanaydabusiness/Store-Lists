// The sign-in page (join.html). Three ways in, all explained in ACCESS.md:
//   /join#i=…        an invitation: shows who it's for; only the Join button uses it up
//   a 6-digit code   from Store Lists on a device already signed in (logo › Add a device)
//   /join#recover    owner recovery, with the OWNER_RECOVERY_KEY set in Railway
(() => {
  const $ = (s) => document.querySelector(s);
  const view = $("#view");
  const APP = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  async function post(url, body) {
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body || {}) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || "Couldn't reach Store Lists. Check your connection and try again."), { reason: data.reason });
    return data;
  }
  const open = () => location.replace("/");

  // The invitation's secret is read from the address and taken out of it straight away (kept for this tab only),
  // so it isn't left in the history or copied on by accident.
  const hash = location.hash.slice(1);
  let token = null;
  if (hash.startsWith("i=")) { token = hash.slice(2); try { sessionStorage.setItem("invite", token); } catch {} }
  else if (!hash) { try { token = sessionStorage.getItem("invite"); } catch {} }
  const recovering = hash === "recover";
  if (hash) history.replaceState(null, "", location.pathname);
  // Another link opened in this same tab only changes the part after #, which doesn't load the page again by itself:
  // without this it would keep showing (and join as) the first link's person.
  addEventListener("hashchange", () => { if (location.hash.length > 1) location.reload(); });

  const codeCard = (title = "Signed in on another device?") => `
    <form class="card" id="codeForm" autocomplete="off">
      <h2>${title}</h2>
      <p>On that device, tap the Store Lists logo, then <b>Add a device</b>. Enter the 6-digit code it shows.</p>
      <div class="row"><input id="code" inputmode="numeric" pattern="[0-9 ]*" maxlength="7" placeholder="000000" aria-label="6-digit code" autocomplete="one-time-code">
        <button class="btn" id="codeGo">Sign in</button></div>
      <p class="err" id="codeErr" role="alert"></p>
    </form>`;
  function wireCode() {
    const f = $("#codeForm"); if (!f) return;
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const b = $("#codeGo"); b.disabled = true; $("#codeErr").textContent = "";
      try { const r = await post("/api/auth/code/redeem", { code: $("#code").value, app: APP }); welcome(r.name); }
      catch (err) { $("#codeErr").textContent = err.message; b.disabled = false; }
    });
  }

  function privatePage(note) {
    view.innerHTML = `
      <h1>This store is private.</h1>
      <p>Open your invitation or contact the store owner to join.</p>
      ${note ? `<p class="err">${esc(note)}</p>` : ""}
      ${codeCard()}
      <button type="button" class="link" id="toRecover">Store owner? Recover access</button>`;
    wireCode();
    $("#toRecover").addEventListener("click", recoverPage);
  }

  function recoverPage() {
    view.innerHTML = `
      <h1>Owner recovery</h1>
      <p>For the store owner's first sign-in, or when every signed-in device is lost. Enter the recovery key set as
        <b>OWNER_RECOVERY_KEY</b> in Railway.</p>
      <form class="card" id="recForm" autocomplete="off">
        <div class="row" style="margin-top:0"><input class="key" id="key" type="password" placeholder="Recovery key" aria-label="Recovery key" autocomplete="off"></div>
        <button class="btn" id="recGo">Sign in as owner</button>
        <p class="err" id="recErr" role="alert"></p>
      </form>
      <button type="button" class="link" id="back">Back</button>`;
    $("#back").addEventListener("click", () => privatePage());
    $("#recForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const b = $("#recGo"); b.disabled = true; $("#recErr").textContent = "";
      try { const r = await post("/api/auth/recover", { key: $("#key").value, app: APP }); welcome(r.name); }
      catch (err) { $("#recErr").textContent = err.message; b.disabled = false; }
    });
    setTimeout(() => $("#key")?.focus(), 50);
    // say so up front, instead of costing one of the five tries
    fetch("/api/auth/status", { cache: "no-store" }).then(r => r.json()).then(st => {
      if (st.recovery === "missing") $("#recErr").textContent = "Owner recovery isn't set up yet. Add OWNER_RECOVERY_KEY in Railway first (see ACCESS.md).";
      else if (st.recovery === "used") $("#recErr").textContent = "This recovery key was already used. To use recovery again, set a new OWNER_RECOVERY_KEY in Railway.";
    }).catch(() => {});
  }

  function avatar(p) {
    return `<div class="av" style="background:${esc(p.bg)};color:${esc(p.fg)}" aria-hidden="true">${esc(p.name[0].toUpperCase())}</div>`;
  }

  async function invitePage() {
    let p;
    try { p = await post("/api/auth/invite", { token }); }
    catch (err) {
      try { sessionStorage.removeItem("invite"); } catch {}
      view.innerHTML = `<h1>This invitation can't be used.</h1><p>${esc(err.message)}</p>${codeCard("Already signed in on another device?")}`;
      wireCode();
      return;
    }
    if (p.already) {
      try { sessionStorage.removeItem("invite"); } catch {}
      view.innerHTML = `${avatar(p)}<h1>You're already signed in, ${esc(p.name)}.</h1>
        <p>This device is signed in as you, so this invitation wasn't used. It still works on another device until it expires.</p>
        <button class="btn" id="go">Open Store Lists</button>`;
      $("#go").addEventListener("click", open);
      return;
    }
    view.innerHTML = `${avatar(p)}<h1>You're invited, ${esc(p.name)}.</h1>
      <p>Join Store Lists on this ${APP ? "app" : "device"}. It stays signed in: no password, no account.</p>
      <button class="btn" id="join">Join as ${esc(p.name)}</button>
      <p class="err" id="joinErr" role="alert"></p>
      <p class="small">Not ${esc(p.name)}? Don't join. Let the store owner know.</p>`;
    $("#join").addEventListener("click", async () => {
      const b = $("#join"); b.disabled = true; $("#joinErr").textContent = "";
      try { const r = await post("/api/auth/invite/accept", { token, app: APP }); try { sessionStorage.removeItem("invite"); } catch {} welcome(r.name, true); }
      catch (err) { $("#joinErr").textContent = err.message; if (err.reason) b.hidden = true; else b.disabled = false; }
    });
  }

  // Signed in. On an iPhone or iPad in Safari, the Home Screen app keeps its own sign-in: offer a code for it.
  async function welcome(name, fromInvite) {
    view.innerHTML = `<h1>You're in, ${esc(name)}.</h1><p>This ${APP ? "app" : "device"} stays signed in.</p>
      <div id="appCode"></div>
      <button class="btn" id="go">Open Store Lists</button>`;
    $("#go").addEventListener("click", open);
    if (!(fromInvite && IOS && !APP)) return;
    try {
      const c = await post("/api/auth/code");
      $("#appCode").innerHTML = `<div class="card"><h2>Using the Home Screen app?</h2>
        <p>It signs in separately. Open Store Lists from your Home Screen and enter this code:</p>
        <div class="code">${esc(c.code.slice(0, 3))} ${esc(c.code.slice(3))}</div>
        <p>Works once, for 10 minutes. Later, get a new one from the logo › Add a device.</p></div>`;
    } catch {}
  }

  (async () => {
    if (recovering) return recoverPage();
    if (token) return invitePage();
    let st = {};
    try { st = await (await fetch("/api/auth/status", { cache: "no-store" })).json(); } catch {}
    if (st.signedIn) {
      view.innerHTML = `<h1>You're signed in, ${esc(st.me.name)}.</h1><p>This device is signed in to Store Lists.</p>
        <button class="btn" id="go">Open Store Lists</button>`;
      $("#go").addEventListener("click", open);
      return;
    }
    privatePage(st.state === "revoked" ? "This device was signed out." : st.state === "suspended" ? "Your access is paused. Contact the store owner." : "");
  })();
})();

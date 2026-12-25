/* Profiles 2.0 (Squad Phase 2) · Edit profile: a live preview, then About, Picture, Banner, Frame and Colour.

   - Only your own profile, signed in on this device (Profiles.canEdit; the server checks it again from the sign-in).
     The owner gets "Owner tools" on someone else's profile instead, to remove a picture, banner, name or bio that
     isn't OK (each asks first, and is kept in Manage Store › Activity).
   - Photos are cropped and shrunk on this device (picture 512 × 512, banner 1500 × 500, WebP or else JPEG, at most
     300 / 600 KB), so what's sent is small whatever the phone took; drawing it again also leaves out the photo's
     metadata, such as where it was taken. The server checks it all again (server/images.js).
   - Unsaved changes are protected: Cancel, Escape and Back all ask first. A save that fails (no connection, a photo
     the server refuses, a change made on another device) keeps everything you changed, so you can try again. */
const ProfileEdit = (() => {
  const q = (s, r = document) => r.querySelector(s), qa = (s, r = document) => [...r.querySelectorAll(s)];
  const P = Profiles, C = Cosmetics, T = Themes;
  const SECTIONS = [["about", "About"], ["pic", "Picture"], ["banner", "Banner"], ["frame", "Frame"], ["colour", "Colour"]];
  const ICON = {
    cam: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4Z"/><circle cx="12" cy="13" r="3.5"/></svg>`,
    img: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/></svg>`,
    move: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/></svg>`,
    trash: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>`,
    check: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>`,
  };
  let pageY = 0, busy = false, err = "", base = 0, orig = {}; // base: the version of the profile this edit started from
  let name = null, draft = null, saved = "", src = { pic: null, banner: null }, info = { pic: "", banner: "" }, pushed = false, closing = false, prevTab = "profile", compare = false, lastFocus = null;
  const dirty = () => !!draft && JSON.stringify(clean(draft)) !== saved;
  const clean = d => Object.fromEntries(Object.entries(d).filter(([k, v]) => k in P.DEFAULT && v !== P.DEFAULT[k] && v !== "" && v != null));

  /* ---------------- the editor ---------------- */
  const el = document.createElement("div");
  el.className = "pe-bg"; el.id = "pe"; el.hidden = true;
  el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-labelledby", "peTitle");
  document.body.append(el);

  function open(who) {
    if (!P.canEdit(who)) return;
    if (!el.hidden && name) return;
    name = who; draft = { ...P.view(who) }; base = P.versionOf(who); orig = { pic: draft.pic, banner: draft.banner }; delete draft.v; saved = JSON.stringify(clean(draft)); busy = false; err = "";
    src = { pic: null, banner: null }; info = { pic: "", banner: "" }; prevTab = "profile"; compare = false;
    lastFocus = document.activeElement;
    el.innerHTML = shell(); el.hidden = false;
    pageY = scrollY; // the page behind can't scroll while the editor is open; it's put back where it was after
    document.documentElement.classList.add("pe-open");
    requestAnimationFrame(() => el.classList.add("open"));
    drawAll();
    const pv = q(".pe-prev", el), ro = new ResizeObserver(() => el.style.setProperty("--prevh", pv.offsetHeight + "px")); ro.observe(pv);
    history.pushState({ ...history.state, pe: 1 }, ""); pushed = true; // Back closes the editor (asking first if needed)
    setTimeout(() => q("#peTitle")?.focus({ preventScroll: true }), 60); // not a field: no keyboard popping up on a phone
  }
  function close(force) {
    if (busy) return;
    if (!force && dirty()) return confirmDiscard();
    el.classList.remove("open"); document.documentElement.classList.remove("pe-open");
    scrollTo(0, pageY);
    setTimeout(() => { if (!el.classList.contains("open")) { el.hidden = true; el.innerHTML = ""; } }, 220);
    if (pushed) { pushed = false; closing = true; history.back(); }
    name = null; draft = null;
    lastFocus?.focus?.({ preventScroll: true });
  }
  addEventListener("popstate", () => {
    if (closing) { closing = false; requestAnimationFrame(() => scrollTo(0, pageY)); return; }
    if (!name) return;
    if (dirty() || busy) { history.pushState({ ...history.state, pe: 1 }, ""); if (!busy) confirmDiscard(); return; } // stay, and ask
    pushed = false; close(true);
  });
  addEventListener("resize", () => { if (name) drawPrev(); });
  addEventListener("beforeunload", e => { if (dirty()) { e.preventDefault(); e.returnValue = ""; } });

  const shell = () => `
    <div class="pe">
      <header class="pe-bar">
        <button type="button" class="pe-x" data-act="cancel">Cancel</button>
        <h2 id="peTitle" tabindex="-1">Edit profile</h2>
        <button type="button" class="btn btn-primary pe-save" data-act="save" disabled>Save</button>
      </header>
      <p class="pe-err" id="peErr" role="alert" hidden></p>
      <div class="pe-body">
        <aside class="pe-prev" aria-label="Preview">
          <div class="pe-prev-h">
            <div class="pe-seg" role="tablist" aria-label="Preview">${[["profile", "Profile"], ["card", "Squad card"]].map(([k, l]) => `<button type="button" role="tab" data-prev="${k}" aria-selected="${k === "profile"}">${l}</button>`).join("")}</div>
            <button type="button" class="pe-cmp" data-act="compare" aria-pressed="false" hidden>Hold to compare</button>
          </div>
          <div class="pe-stage" id="peStage"></div>
          <p class="pe-hint">Tap the picture or banner to change it</p>
        </aside>
        <div class="pe-ctrl">
          <nav class="pe-nav" aria-label="Sections">${SECTIONS.map(([k, l]) => `<button type="button" data-jump="${k}">${l}</button>`).join("")}</nav>
          <section class="pe-sec" id="pe-about" aria-labelledby="peAboutH">
            <h3 id="peAboutH">About</h3>
            <label class="pe-field"><span class="pe-lab">Display name <i class="pe-count num" id="peDisplayN"></i></span>
              <input id="peDisplay" maxlength="${P.LIMITS.display}" autocomplete="off" autocapitalize="words" enterkeyhint="next" placeholder="${esc(name)}">
              <small class="pe-help" id="peDisplayHelp"></small></label>
            <label class="pe-field"><span class="pe-lab">Pronouns <em>Optional</em> <i class="pe-count num" id="pePronounsN"></i></span>
              <input id="pePronouns" maxlength="${P.LIMITS.pronouns}" autocomplete="off" autocapitalize="none" enterkeyhint="next" placeholder="Leave empty, or e.g. they/them"></label>
            <label class="pe-field"><span class="pe-lab">Bio <i class="pe-count num" id="peBioN"></i></span>
              <textarea id="peBio" rows="3" maxlength="${P.LIMITS.bio}" enterkeyhint="done" placeholder="A line about you, your shopping or your favourite store"></textarea></label>
            <p class="pe-acct">Account name <b>${esc(name)}</b>. Orders, filters, Updates and Manage Store always show this.</p>
          </section>
          <section class="pe-sec" id="pe-pic" aria-labelledby="pePicH"><h3 id="pePicH">Picture</h3><div id="pePic"></div></section>
          <section class="pe-sec" id="pe-banner" aria-labelledby="peBanH"><h3 id="peBanH">Banner</h3><div id="peBanner"></div></section>
          <section class="pe-sec" id="pe-frame" aria-labelledby="peFrH"><h3 id="peFrH">Frame</h3><div class="pe-frames" id="peFrames" role="radiogroup" aria-labelledby="peFrH"></div></section>
          <section class="pe-sec" id="pe-colour" aria-labelledby="peColH"><h3 id="peColH">Colour</h3>
            <p class="pe-sub">Tints your profile, tabs and Squad card.</p><div class="pe-sw" id="peSw" role="radiogroup" aria-labelledby="peColH"></div></section>
          <section class="pe-sec pe-end">
            <button type="button" class="btn btn-ghost pe-reset" data-act="reset">Reset to default</button>
            <p class="pe-sub">Goes back to your colours and initials. Nothing changes until you save.</p>
          </section>
        </div>
      </div>
      <input type="file" id="peFile" accept="image/*,.heic,.heif" hidden>
    </div>`;

  /* ---------------- drawing ---------------- */
  function drawAll() { fillFields(); drawPrev(); drawPic(); drawBanner(); drawFrames(); drawSw(); drawErr(); syncSave(); }
  function drawErr() { const e = q("#peErr"); if (e) { e.textContent = err; e.hidden = !err; } }
  function fillFields() {
    q("#peDisplay").value = draft.display || ""; q("#pePronouns").value = draft.pronouns || ""; q("#peBio").value = draft.bio || "";
    counts();
  }
  function counts() {
    [["display", "#peDisplayN"], ["pronouns", "#pePronounsN"], ["bio", "#peBioN"]].forEach(([k, id]) => {
      const n = (draft[k] || "").length, max = P.LIMITS[k];
      q(id).textContent = n ? `${n}/${max}` : ""; q(id).classList.toggle("near", n > max * .85);
    });
    const err = nameProblem(draft.display);
    const help = q("#peDisplayHelp");
    help.textContent = err || (draft.display?.trim() && draft.display.trim() !== name ? `Squad and your profile show “${draft.display.trim()}”. Orders keep “${name}”.` : "Empty = your account name.");
    help.classList.toggle("bad", !!err); q("#peDisplay").setAttribute("aria-invalid", err ? "true" : "false");
  }
  // A display name can't be someone else's name (so nobody can pass as another member). The server checks the same,
  // ignoring case, spaces, dots and lookalike letters (cosmetics.js nameKey).
  function nameProblem(v) {
    const t = (v || "").trim(); if (!t) return "";
    const k = C.nameKey(t); if (!k) return "Use some letters or numbers.";
    const acct = Object.keys(PEOPLE).find(p => p !== name && C.nameKey(p) === k);
    if (acct) return `That's ${acct}'s name. Pick something only you use.`;
    const other = Object.keys(PEOPLE).find(p => p !== name && P.view(p).display && C.nameKey(P.view(p).display) === k);
    return other ? `${other} already goes by that name. Pick something only you use.` : "";
  }
  function syncSave() {
    const ok = dirty() && !nameProblem(draft.display) && !busy;
    q(".pe-save", el).disabled = !ok;
    q(".pe-cmp", el).hidden = !dirty();
  }
  function drawPrev() {
    const d = compare ? JSON.parse(saved || "{}") : draft, view = { ...P.DEFAULT, ...d };
    const dn = P.displayName(name, view), st = P.style(name, view);
    const acct = [dn !== name ? esc(name) : "", view.pronouns ? esc(view.pronouns) : ""].filter(Boolean).join(" · ");
    const n = orders.filter(o => o.by === name).length;
    const wide = matchMedia("(min-width: 900px)").matches; // a computer: the profile and the card, both at once
    const card = `
      <div class="pe-cards">
        <div class="sq-card pe-card" style="${st}"><span class="sq-card-banner pe-tap" data-tap="banner" role="button" tabindex="0" aria-label="Change banner"></span>
          <span class="pe-tap pe-tap-av" data-tap="pic" role="button" tabindex="0" aria-label="Change picture">${P.framed(name, "sq-card-av", view)}</span>
          <span class="sq-card-name">${esc(dn)}<i class="sq-you">You</i></span><span class="sq-card-n num">${n ? nOrders(n) : "&nbsp;"}</span><span class="sq-card-sub">As everyone sees it in Squad</span></div>
      </div>`;
    const hero = `
      <div class="sq-hero pe-hero" style="${st}">
        <div class="sq-banner pe-tap" data-tap="banner" role="button" tabindex="0" aria-label="Change banner"><span class="pe-cam">${ICON.cam}</span></div>
        <div class="sq-hero-row"><span class="pe-tap pe-tap-av" data-tap="pic" role="button" tabindex="0" aria-label="Change picture">${P.framed(name, "sq-pf-av", view)}<span class="pe-cam pe-cam-av">${ICON.cam}</span></span></div>
        <div class="sq-id"><h2>${esc(dn)}<i class="sq-you">You</i></h2>${acct ? `<p class="sq-acct">${acct}</p>` : ""}${view.bio ? `<p class="sq-bio">${esc(view.bio)}</p>` : ""}
          <p>${n ? `${nOrders(n)} so far` : "No orders yet"}</p></div>
      </div>`;
    q("#peStage").innerHTML = wide ? `${hero}<p class="pe-prev-l">In Squad</p>${card}` : prevTab === "card" ? card : hero;
    q(".pe-stage", el).classList.toggle("comparing", compare);
  }
  function drawPic() {
    q("#pePic").innerHTML = `
      <div class="pe-pic">
        ${P.framed(name, "pe-pic-av", { ...P.DEFAULT, ...draft })}
        <div class="pe-pic-t">
          <div class="pe-btns">
            <button type="button" class="btn btn-ghost" data-act="pick-pic">${ICON.img}${draft.pic ? "Replace" : "Choose photo"}</button>
            ${draft.pic ? `<button type="button" class="btn btn-ghost" data-act="crop-pic">${ICON.move}Move and scale</button>
              <button type="button" class="btn btn-ghost pe-danger" data-act="rm-pic">${ICON.trash}Remove</button>` : ""}
          </div>
          <small class="pe-help">${info.pic || (draft.pic ? "Shown on Squad, your profile, the order sheet and Top Shopper." : "Without one, your initials in your colours.")}</small>
        </div>
      </div>`;
  }
  function drawBanner() {
    const cur = draft.banner ? "upload" : draft.theme || "default";
    const [c1, c2] = P.colours(name);
    const esc1 = u => String(u).replace(/["\\\n]/g, encodeURIComponent);
    const tile = (id, label, sub, url, extra = "") => `
      <button type="button" class="pe-th" role="radio" aria-checked="${cur === id}" data-theme="${id}" ${extra}>
        <span class="pe-th-art" style="background-image:url(&quot;${esc1(url)}&quot;)">${cur === id ? `<i class="pe-on">${ICON.check}</i>` : ""}</span>
        <span class="pe-th-t"><b>${label}</b><small>${sub}</small></span>
      </button>`;
    q("#peBanner").innerHTML = `
      <div class="pe-btns pe-ban-btns">
        <button type="button" class="btn btn-ghost" data-act="pick-banner">${ICON.img}${draft.banner ? "Replace photo" : "Upload a banner"}</button>
        ${draft.banner ? `<button type="button" class="btn btn-ghost" data-act="crop-banner">${ICON.move}Move and scale</button><button type="button" class="btn btn-ghost pe-danger" data-act="rm-banner">${ICON.trash}Remove</button>` : ""}
      </div>
      ${info.banner ? `<small class="pe-help">${info.banner}</small>` : `<small class="pe-help">Or pick a theme: each one sets the banner and a colour that goes with it.</small>`}
      <div class="pe-themes" role="radiogroup" aria-label="Themes">
        ${draft.banner ? tile("upload", "Your photo", "Uploaded", draft.banner) : ""}
        ${tile("default", "Your colours", "The default", T.defaultBannerURL(c1, c2 || c1))}
        ${C.THEMES.filter(t => C.mayUse(t)).map(t => tile(t.id, t.name, t.line, T.themeURL(t.id))).join("")}
      </div>`;
  }
  function drawFrames() {
    const v = { ...P.DEFAULT, ...draft };
    q("#peFrames").innerHTML = C.FRAMES.filter(f => C.mayUse(f)).map(f => `
      <button type="button" class="pe-fr" role="radio" aria-checked="${v.frame === f.id}" data-frame="${f.id}">
        ${P.framed(name, "pe-fr-av", { ...v, frame: f.id })}<span>${f.name}</span></button>`).join("");
  }
  function drawSw() {
    const th = !draft.banner && C.theme(draft.theme), auto = th ? th.accent : P.colours(name)[1] || P.colours(name)[0];
    q("#peSw").innerHTML = `
      <button type="button" class="pe-swb pe-auto" role="radio" aria-checked="${!draft.accent}" data-acc="" style="--c:${auto}" aria-label="${th ? `Match the ${th.name} theme` : "Match your colours"}"><i></i><span>${th ? "Theme" : "Yours"}</span></button>
      ${C.ACCENTS.filter(a => C.mayUse(a)).map(a => `<button type="button" class="pe-swb" role="radio" aria-checked="${draft.accent === a.id}" data-acc="${a.id}" style="--c:${a.hex}" aria-label="${a.name}"><i></i><span>${a.name}</span></button>`).join("")}`;
  }
  const change = (k, v, redraw = []) => { if (busy) return; draft[k] = v; drawPrev(); redraw.forEach(f => f()); syncSave(); };

  /* ---------------- input ---------------- */
  el.addEventListener("input", e => {
    const t = e.target, map = { peDisplay: "display", pePronouns: "pronouns", peBio: "bio" };
    if (!map[t.id]) return;
    let v = t.value.replace(/\s+/g, " ").replace(/^\s/, "");
    if (t.id === "peBio") v = t.value.replace(/[\r\n]+/g, " ");
    draft[map[t.id]] = v; counts(); drawPrev(); syncSave();
  });
  el.addEventListener("click", e => {
    const t = e.target;
    const act = t.closest("[data-act]")?.dataset.act;
    if (act && act !== "compare") return run(act);
    const jump = t.closest("[data-jump]"); if (jump) return q(`#pe-${jump.dataset.jump}`).scrollIntoView({ block: "start", behavior: reduced() ? "auto" : "smooth" });
    const pv = t.closest("[data-prev]");
    if (pv) { prevTab = pv.dataset.prev; qa("[data-prev]", el).forEach(b => b.setAttribute("aria-selected", b === pv)); return drawPrev(); }
    const tap = t.closest("[data-tap]"); if (tap) return tapMenu(tap.dataset.tap, tap);
    const th = t.closest("[data-theme]");
    if (th) {
      const id = th.dataset.theme; if (id === "upload") return;
      src.banner = null; info.banner = "";
      draft.banner = null; draft.theme = id === "default" ? null : id;
      return change("theme", draft.theme, [drawBanner, drawSw, drawFrames]);
    }
    const fr = t.closest("[data-frame]"); if (fr) return change("frame", fr.dataset.frame, [drawFrames]);
    const sw = t.closest("[data-acc]"); if (sw) return change("accent", sw.dataset.acc || null, [drawSw, drawFrames]);
  });
  function run(act) {
    if (act === "cancel") return close();
    if (act === "save") return save();
    if (act === "reset") return confirmReset();
    if (act.startsWith("jump-")) return q(`#pe-${act.slice(5)}`).scrollIntoView({ block: "start", behavior: reduced() ? "auto" : "smooth" });
    if (act === "pick-pic" || act === "pick-banner") return pick(act.slice(5));
    if (act === "crop-pic" || act === "crop-banner") return recrop(act.slice(5));
    if (act === "rm-pic") { src.pic = null; info.pic = ""; return change("pic", null, [drawPic, drawFrames]); }
    if (act === "rm-banner") { src.banner = null; info.banner = ""; draft.banner = null; return change("banner", null, [drawBanner, drawSw]); }
  }
  // Hold to compare: the saved profile while held
  const cmpOn = e => { if (!e.target.closest?.("[data-act=compare]")) return; e.preventDefault(); compare = true; drawPrev(); };
  const cmpOff = () => { if (!compare) return; compare = false; drawPrev(); };
  el.addEventListener("pointerdown", cmpOn); el.addEventListener("pointerup", cmpOff); el.addEventListener("pointercancel", cmpOff); el.addEventListener("pointerleave", cmpOff, true);
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && name && !el.hidden && !q(".pe-dlg-bg.open") && Cropper.closed) { e.preventDefault(); close(); }
  });
  el.addEventListener("keydown", e => {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches("[data-tap]")) { e.preventDefault(); tapMenu(e.target.dataset.tap, e.target); }
    if (e.key === "Enter" && e.target.id === "peBio") e.preventDefault(); // one paragraph
    if (e.key === "Tab") trap(e, el);
  });
  // Typing on a phone: the preview stops floating, so it can't cover the field. It comes back only once a tap that
  // ended the typing is over, so that tap lands where it was aimed (the page would otherwise move under the finger).
  let down = false, later = false;
  const typing = () => {
    if (down) { later = true; return; }
    later = false;
    el.classList.toggle("typing", !!document.activeElement?.matches?.(".pe input:not([type=file]), .pe textarea"));
  };
  el.addEventListener("pointerdown", () => { down = true; }, true);
  addEventListener("pointerup", () => { down = false; if (later) setTimeout(typing, 60); }, true);
  addEventListener("pointercancel", () => { down = false; if (later) setTimeout(typing, 60); }, true);
  el.addEventListener("focusin", typing);
  el.addEventListener("focusout", () => setTimeout(typing, 0));
  el.addEventListener("change", e => { if (e.target.id !== "peFile") return; gotFile(e.target.files[0]); e.target.value = ""; }); // the same photo can be picked again

  async function save() {
    if (!dirty() || nameProblem(draft.display) || busy) return;
    const who = name;
    // a data: URL = a new one; null = remove the one there was; left out = keep (whatever is saved now)
    const img = (now, was) => (now && now.startsWith("data:") ? now : !now && was ? null : undefined);
    const body = {
      display: (draft.display || "").trim(), pronouns: (draft.pronouns || "").trim(), bio: (draft.bio || "").trim(),
      theme: draft.banner ? null : draft.theme || null, accent: draft.accent || null, frame: draft.frame || C.DEFAULT_FRAME,
      picture: img(draft.pic, orig.pic), banner: img(draft.banner, orig.banner), version: base,
    };
    const sending = [body.picture, body.banner].some(v => typeof v === "string");
    const b = q(".pe-save", el);
    busy = true; err = ""; drawErr(); syncSave(); el.classList.add("busy");
    b.textContent = sending ? "Uploading…" : "Saving…";
    try {
      await P.save(who, body, sending ? f => { b.textContent = f < 1 ? `Uploading ${Math.round(f * 100)}%` : "Saving…"; } : null);
      busy = false; el.classList.remove("busy");
      close(true);
      if (typeof renderAll === "function") renderAll();
      toast("Profile saved");
    } catch (e) {
      busy = false; el.classList.remove("busy"); b.textContent = "Save";
      if (e.status === 409) { // saved on another device meanwhile: get theirs, keep these edits, and let Save replace it
        await (typeof refresh === "function" ? refresh() : null)?.catch?.(() => {});
        base = P.versionOf(who);
        err = "Your profile was just changed on another device. Your edits are still here: Save again to use them.";
      } else err = e.message || "Couldn't save. Your changes are still here; try again.";
      if (name === who) { drawErr(); syncSave(); } // shown at the top of the editor (a toast would cover the choices)
    }
  }

  /* ---------------- photos ---------------- */
  let picking = "pic";
  function pick(kind) { picking = kind; q("#peFile").click(); }
  const HEIC = /\.(heic|heif)$/i;
  async function gotFile(f, kind = picking) {
    if (!f || busy) return;
    if (!/^image\//.test(f.type) && !HEIC.test(f.name)) return say(kind, "That isn't a photo. Try a JPEG, PNG, HEIC or WebP.");
    if (f.size > C.IMAGES.sourceMaxBytes) return say(kind, `That photo is ${fmtBytes(f.size)}. Pick one under 25 MB.`);
    say(kind, "Opening the photo…");
    let url;
    try { url = await prepare(f); } catch (e) {
      return say(kind, HEIC.test(f.name) || /hei[cf]/i.test(f.type)
        ? "This browser can't open HEIC photos. On an iPhone, choose it from Photos in Safari (it's converted for you), or save it as a JPEG first."
        : "That photo couldn't be opened. Try another one.");
    }
    if (src[kind]?.url) URL.revokeObjectURL(src[kind].url);
    src[kind] = { url, bytes: f.size, crop: null };
    say(kind, "");
    crop(kind, url, null, f.size);
  }
  // Open it, and make very large photos (over 16 megapixels) smaller first: phones limit how big a picture can be drawn
  async function prepare(f) {
    const url = URL.createObjectURL(f), im = new Image();
    im.decoding = "async"; im.src = url;
    try { await im.decode(); } catch (e) { URL.revokeObjectURL(url); throw e; }
    const px = im.naturalWidth * im.naturalHeight, MAX = 16e6;
    if (!px) { URL.revokeObjectURL(url); throw new Error("empty"); }
    if (px <= MAX) return url;
    const k = Math.sqrt(MAX / px), c = document.createElement("canvas");
    c.width = Math.floor(im.naturalWidth * k); c.height = Math.floor(im.naturalHeight * k);
    c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    const blob = await new Promise(r => c.toBlob(r, "image/jpeg", .92));
    c.width = c.height = 0;
    if (!blob) throw new Error("couldn't shrink");
    return URL.createObjectURL(blob);
  }
  function say(kind, text) { info[kind] = text; kind === "pic" ? drawPic() : drawBanner(); }
  function recrop(kind) {
    const s = src[kind];
    if (s) return crop(kind, s.url, s.crop, s.bytes);
    crop(kind, kind === "pic" ? draft.pic : draft.banner, null, 0); // a saved one: only what was kept
  }
  async function crop(kind, url, start, bytes) {
    const r = await Cropper.open({ url, kind, start, who: name, view: { ...P.DEFAULT, ...draft } });
    if (!r) return;
    if (r.error) return say(kind, r.error);
    if (src[kind]) src[kind].crop = r.crop;
    const kb = Math.max(1, Math.round(r.bytes / 1024));
    info[kind] = `Ready to save: ${r.w} × ${r.h} ${r.type}, ${kb} KB${bytes ? ` (the photo was ${fmtBytes(bytes)})` : ""}.`;
    if (kind === "pic") change("pic", r.data, [drawPic, drawFrames]);
    else { draft.theme = null; change("banner", r.data, [drawBanner, drawSw]); }
  }
  const fmtBytes = n => n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`;

  /* ---------------- tap the preview ---------------- */
  function tapMenu(kind, anchor) {
    const has = kind === "pic" ? draft.pic : draft.banner;
    const items = kind === "pic" ? [
      ["pick-pic", has ? "Replace photo" : "Choose photo", ICON.img], has ? ["crop-pic", "Move and scale", ICON.move] : null,
      ["jump-frame", "Change frame", ICON.move], has ? ["rm-pic", "Remove photo", ICON.trash] : null,
    ] : [
      ["pick-banner", has ? "Replace photo" : "Upload a banner", ICON.img], has ? ["crop-banner", "Move and scale", ICON.move] : null,
      ["jump-banner", "Choose a theme", ICON.img], has ? ["rm-banner", "Remove photo", ICON.trash] : null,
    ];
    dialog({
      title: kind === "pic" ? "Profile picture" : "Banner", text: "",
      actions: items.filter(Boolean).map(([a, l, ic]) => ({ label: `${ic}<span>${l}</span>`, cls: a.startsWith("rm") ? "pe-danger" : "", run: () => run(a) })), list: true, cancel: "Close", back: anchor,
    });
  }

  /* ---------------- dialogs (in the page, styled like the app's own) ---------------- */
  const dlg = document.createElement("div");
  dlg.className = "confirm-bg pe-dlg-bg"; document.body.append(dlg);
  function dialog({ title, text, actions, cancel = "Cancel", list = false, back }) {
    dlg.innerHTML = `<div class="confirm pe-dlg${list ? " list" : ""}" role="alertdialog" aria-modal="true" aria-labelledby="peDlgT"${text ? ` aria-describedby="peDlgP"` : ""}>
      <h3 id="peDlgT">${title}</h3>${text ? `<p id="peDlgP">${text}</p>` : ""}
      <div class="${list ? "pe-dlg-list" : "c-actions"}">${list ? "" : `<button type="button" class="btn btn-ghost" data-i="-1">${cancel}</button>`}${actions.map((a, i) => `<button type="button" class="btn ${list ? "btn-ghost " : ""}${a.cls || (list ? "" : "btn-primary")}" data-i="${i}">${a.label}</button>`).join("")}
      ${list ? `<button type="button" class="btn btn-ghost pe-dlg-close" data-i="-1">${cancel}</button>` : ""}</div></div>`;
    dlg.classList.add("open");
    const done = i => {
      dlg.classList.remove("open"); dlg.onclick = dlg.onkeydown = null;
      const to = [back, q(".pe-save:not([disabled])", el), q("#peTitle", el)].find(x => x?.isConnected);
      to?.focus?.({ preventScroll: true });
      if (i >= 0) actions[i].run();
    };
    dlg.onclick = e => { const b = e.target.closest("[data-i]"); if (b) done(+b.dataset.i); else if (e.target === dlg) done(-1); };
    dlg.onkeydown = e => { if (e.key === "Escape") { e.stopPropagation(); done(-1); } if (e.key === "Tab") trap(e, dlg); };
    setTimeout(() => q("[data-i]:not([data-i='-1'])", dlg)?.focus(), 30);
  }
  const confirmDiscard = () => dialog({ title: "Discard your changes?", text: "Your profile stays as it was.", cancel: "Keep editing", actions: [{ label: "Discard", cls: "c-delete", run: () => close(true) }] });
  const confirmReset = () => dialog({ title: "Reset to the default look?", text: "Your picture, banner, theme, frame, colour, display name, pronouns and bio go back to the default. Nothing changes until you save.", actions: [{ label: "Reset", cls: "c-delete", run: () => {
    draft = { ...P.DEFAULT }; src = { pic: null, banner: null }; info = { pic: "", banner: "" }; err = ""; drawAll();
  } }] });

  /* ---------------- owner tools: someone else's profile ---------------- */
  function moderate(who) {
    if (!P.canModerate(who)) return;
    const v = P.view(who), dn = P.displayName(who);
    const items = [v.pic && ["picture", "Remove their picture"], v.banner && ["banner", "Remove their banner"], v.display && ["display", `Reset their name to ${who}`],
      v.bio && ["bio", "Clear their bio"], v.pronouns && ["pronouns", "Clear their pronouns"]].filter(Boolean);
    dialog({
      title: `Owner tools: ${esc(dn)}`, text: "For anything that isn't OK. Their orders aren't touched. Each reset is kept in Manage Store › Activity.", list: true, cancel: "Close",
      actions: [...items, ["all", "Reset everything"]].map(([f, l]) => ({ label: `<span>${esc(l)}</span>`, cls: "pe-danger", run: () => setTimeout(() => dialog({
        title: f === "all" ? `Reset ${esc(who)}'s whole profile?` : `${esc(l)}?`,
        text: f === "all" ? `${esc(who)}'s picture, banner, theme, frame, colour, display name, pronouns and bio go back to the default.` : `${esc(who)} can set it again later.`,
        actions: [{ label: f === "all" ? "Reset" : "Remove", cls: "c-delete", run: async () => {
          try { await P.reset(who, [f]); await refresh(); toast(f === "all" ? `Reset ${who}'s profile` : `Done: ${l.toLowerCase()}`); }
          catch (e) { toast(e.message, "warn"); }
        } }],
      }), 0) })),
    });
  }

  /* ---------------- small things ---------------- */
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  function trap(e, root) {
    const f = qa("button:not([disabled]):not([hidden]), input:not([type=file]), textarea, [tabindex='0']", root).filter(x => x.offsetParent !== null);
    if (!f.length) return;
    const i = f.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
  }
  return { open, close, moderate, get open_() { return !!name; }, dialog };
})();

/* ---------------- the cropper: move, pinch, zoom; saves a small image ---------------- */
const Cropper = (() => {
  const OUT = { pic: [512, 512], banner: [1500, 500] };
  const DESK = 3 / 4.3; // a computer's profile banner is wider than 3:1: it shows the middle 70%, between the lines
  const el = document.createElement("div");
  el.className = "cr-bg"; el.hidden = true; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-labelledby", "crT");
  document.body.append(el);
  let img, kind, st, resolve, fw, fh, who, view;

  function open(o) {
    return new Promise(async res => {
      resolve = res; kind = o.kind; who = o.who; view = o.view;
      img = new Image(); img.decoding = "async"; img.src = o.url;
      try { await img.decode(); } catch (e) { return res({ error: "That photo couldn't be opened. Try another one." }); }
      el.innerHTML = `
        <div class="cr">
          <header class="pe-bar"><button type="button" class="pe-x" data-c="cancel">Cancel</button><h2 id="crT">Move and scale</h2><button type="button" class="btn btn-primary" data-c="done">Done</button></header>
          <div class="cr-stage" id="crStage">
            <div class="cr-img" id="crImg" style="background-image:url('${o.url}')"></div>
            <div class="cr-frame ${kind}" id="crFrame">${kind === "banner" ? `<i class="cr-desk"></i><i class="cr-desk b"></i>` : ""}</div>
          </div>
          <p class="cr-tip">${kind === "banner" ? "Drag to move, pinch or use the slider to zoom. Phones show all of it; computers show between the dashed lines." : "Drag to move, pinch or use the slider to zoom."}</p>
          <div class="cr-zoom"><button type="button" class="cr-zb" data-c="out" aria-label="Zoom out">−</button>
            <input type="range" id="crZ" min="1" max="4" step=".01" value="1" aria-label="Zoom"><button type="button" class="cr-zb" data-c="in" aria-label="Zoom in">+</button>
            <button type="button" class="btn btn-ghost cr-reset" data-c="reset">Reset</button></div>
          <div class="cr-prev" id="crPrev"></div>
        </div>`;
      el.hidden = false; requestAnimationFrame(() => el.classList.add("open"));
      layout(o.start);
      el.querySelector("#crZ").focus({ preventScroll: true });
    });
  }
  function layout(start) {
    const stage = el.querySelector("#crStage"), W = stage.clientWidth, H = stage.clientHeight;
    if (kind === "pic") { fw = fh = Math.min(W - 48, H - 32, 340); } else { fw = Math.min(W - 32, 720); fh = fw / 3; }
    const f = el.querySelector("#crFrame"); f.style.width = fw + "px"; f.style.height = fh + "px";
    const s0 = Math.max(fw / img.naturalWidth, fh / img.naturalHeight);
    st = start ? { ...start, s0 } : { z: 1, s0, x: (fw - img.naturalWidth * s0) / 2, y: (fh - img.naturalHeight * s0) / 2 };
    if (start) { st.x *= s0 / start.s0; st.y *= s0 / start.s0; }
    apply();
  }
  function clamp() {
    const s = st.s0 * st.z, w = img.naturalWidth * s, h = img.naturalHeight * s;
    st.x = Math.min(0, Math.max(fw - w, st.x)); st.y = Math.min(0, Math.max(fh - h, st.y));
  }
  function zoomTo(z, cx = fw / 2, cy = fh / 2) { // keep the point under the fingers (or the middle) still
    z = Math.min(4, Math.max(1, z)); const k = z / st.z;
    st.x = cx - (cx - st.x) * k; st.y = cy - (cy - st.y) * k; st.z = z; apply();
  }
  function apply() {
    clamp();
    const s = st.s0 * st.z, stage = el.querySelector("#crStage"), f = el.querySelector("#crFrame");
    const fx = (stage.clientWidth - fw) / 2, fy = (stage.clientHeight - fh) / 2;
    f.style.left = fx + "px"; f.style.top = fy + "px";
    const i = el.querySelector("#crImg");
    i.style.width = img.naturalWidth * s + "px"; i.style.height = img.naturalHeight * s + "px";
    i.style.transform = `translate3d(${fx + st.x}px, ${fy + st.y}px, 0)`;
    el.querySelector("#crZ").value = st.z;
    preview();
  }
  // Live previews: where this picture or banner shows, at its real sizes
  let raf = 0;
  function preview() {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const s = st.s0 * st.z;
      const bg = (w, h) => { const k = w / fw; return `background-image:url('${img.src}');background-size:${img.naturalWidth * s * k}px ${img.naturalHeight * s * k}px;background-position:${st.x * k}px ${st.y * k}px`; };
      const box = el.querySelector("#crPrev");
      if (kind === "pic") {
        box.innerHTML = [[96, "Profile"], [60, "Squad card"], [24, "Order sheet"]].map(([n, l]) =>
          `<figure><span class="pfa fr-${view.frame || "default"} cr-pv" style="--acc:${Profiles.accentOf(who, view)};width:${n + (view.frame === "none" ? 0 : 8)}px;height:${n + (view.frame === "none" ? 0 : 8)}px"><span class="av pic" style="${bg(n, n)}"></span></span><figcaption>${l}</figcaption></figure>`).join("");
      } else {
        const avail = Math.max(200, box.clientWidth - 32), stack = avail < 760;
        box.classList.toggle("stack", stack);
        const ph = stack ? Math.min(avail, 260) : 300, dk = stack ? Math.min(avail, 340) : 430;
        box.innerHTML = `
          <figure class="cr-b"><span class="cr-bp" style="width:${ph}px;height:${ph / 3}px;${bg(ph, ph / 3)}"></span><figcaption>Phone</figcaption></figure>
          <figure class="cr-b"><span class="cr-bp" style="width:${dk}px;height:${dk / 4.3}px;${bg(dk, dk / 3).replace(/background-position:([-\d.]+)px ([-\d.]+)px/, (m, x, y) => `background-position:${x}px ${+y - (dk / 3 - dk / 4.3) / 2}px`)}"></span><figcaption>Computer</figcaption></figure>`;
      }
    });
  }
  // dragging and pinching
  const pts = new Map(); let last = null;
  el.addEventListener("pointerdown", e => {
    if (!e.target.closest("#crStage")) return;
    e.target.closest("#crStage").setPointerCapture(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); last = gesture();
  });
  el.addEventListener("pointermove", e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture(); if (!g || !last) return;
    st.x += g.cx - last.cx; st.y += g.cy - last.cy;
    if (g.d && last.d) { const r = el.querySelector("#crFrame").getBoundingClientRect(); zoomTo(st.z * g.d / last.d, g.cx - r.left, g.cy - r.top); } else apply();
    last = g;
  });
  const up = e => { pts.delete(e.pointerId); last = gesture(); };
  el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  function gesture() {
    const p = [...pts.values()]; if (!p.length) return null;
    const cx = p.reduce((a, b) => a + b.x, 0) / p.length, cy = p.reduce((a, b) => a + b.y, 0) / p.length;
    return { cx, cy, d: p.length > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0 };
  }
  el.addEventListener("wheel", e => {
    if (!e.target.closest("#crStage")) return;
    e.preventDefault(); const r = el.querySelector("#crFrame").getBoundingClientRect();
    zoomTo(st.z * Math.exp(-e.deltaY / 400), e.clientX - r.left, e.clientY - r.top);
  }, { passive: false });
  el.addEventListener("input", e => { if (e.target.id === "crZ") zoomTo(+e.target.value); });
  el.addEventListener("keydown", e => {
    const k = { ArrowLeft: [10, 0], ArrowRight: [-10, 0], ArrowUp: [0, 10], ArrowDown: [0, -10] }[e.key];
    if (k && e.target.id !== "crZ") { e.preventDefault(); st.x += k[0]; st.y += k[1]; apply(); }
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); finish(false); }
  });
  el.addEventListener("click", e => {
    const c = e.target.closest("[data-c]")?.dataset.c;
    if (c === "cancel") finish(false); if (c === "done") finish(true);
    if (c === "in") zoomTo(st.z + .25); if (c === "out") zoomTo(st.z - .25);
    if (c === "reset") { st.z = 1; st.x = (fw - img.naturalWidth * st.s0) / 2; st.y = (fh - img.naturalHeight * st.s0) / 2; apply(); }
  });
  addEventListener("resize", () => { if (!el.hidden && img) { const keep = { ...st }; layout(keep); } });
  function finish(ok) {
    el.classList.remove("open"); setTimeout(() => { el.hidden = true; el.innerHTML = ""; }, 200);
    if (!ok) return resolve(null);
    // the crop, drawn at its saved size and compressed (WebP where the browser can make it, else JPEG)
    const [w, h] = OUT[kind], s = st.s0 * st.z, c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d"); g.imageSmoothingQuality = "high";
    g.drawImage(img, -st.x / s, -st.y / s, fw / s, fh / s, 0, 0, w, h);
    // Smaller until it fits (a very detailed photo can need a lower quality); WebP where the browser makes it, else JPEG
    const max = Cosmetics.IMAGES[kind === "pic" ? "picture" : "banner"].maxBytes, size = d => Math.round((d.length - d.indexOf(",") - 1) * .75);
    let data = "", type = "WebP";
    const webp = c.toDataURL("image/webp", .5).startsWith("data:image/webp");
    for (const qy of [.82, .72, .62, .5, .4]) { data = webp ? c.toDataURL("image/webp", qy) : c.toDataURL("image/jpeg", qy + .03); if (size(data) <= max) break; }
    if (!webp) type = "JPEG";
    c.width = c.height = 0;
    if (size(data) > max) return resolve({ error: "That photo is too detailed to save small enough. Try another one." });
    resolve({ data, w, h, type, bytes: size(data), crop: { x: st.x, y: st.y, z: st.z, s0: st.s0 } });
  }
  return { open, get closed() { return el.hidden; } };
})();

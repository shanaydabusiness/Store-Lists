/* Profiles 2.0 (Squad Phase 2): everyone's look in the app, from /api/state's `profiles` (server/profiles.js).

   - The account name (PEOPLE's key) never changes: orders, filters, the order sheet, Updates and Manage Store keep
     using it. The display name is only for Squad and profiles (squad.js).
   - Nothing set = the default look: the person's own two colours as a banner, their initials, the Default frame.
   - Editing: only someone signed in on this device, only their own (the server decides that from the sign-in; this
     only hides what they can't use). The owner can reset what someone else set (profile-edit.js, Owner tools).
   - What can be picked: cosmetics.js. Theme artwork: themes.js. */
const Profiles = (() => {
  const C = window.Cosmetics, T = window.Themes;
  const DEFAULT = { display: "", bio: "", pronouns: "", theme: null, banner: null, accent: null, frame: C.DEFAULT_FRAME, pic: null };
  let data = {}, ids = {}, paused = false;

  // From /api/state (app.js load())
  function load(st) {
    ids = Object.fromEntries((st.people || []).map(p => [p.name, p.id]));
    paused = !!st.access?.paused;
    data = {};
    for (const r of st.profiles || []) data[r.person] = {
      display: r.display || "", bio: r.bio || "", pronouns: r.pronouns || "",
      theme: C.theme(r.theme) ? r.theme : null, accent: C.accent(r.accent) ? r.accent : null,
      frame: C.frame(r.frame) ? r.frame : C.DEFAULT_FRAME, pic: r.picture || null, banner: r.banner || null, v: r.v,
    };
  }
  const view = name => ({ ...DEFAULT, ...(data[name] || {}) });
  const versionOf = name => data[name]?.v || 0;
  const colours = name => String(PEOPLE[name]?.[0] || "").match(/#[0-9a-f]{6}\b/gi) || ["#3a3a3f", "#5a5a60"];

  // The colour their profile is tinted with: chosen, else their theme's, else their own
  const accentOf = (name, p = view(name)) => C.accent(p.accent)?.hex || C.theme(p.theme)?.accent || colours(name)[1] || colours(name)[0];
  const bannerURL = (name, p = view(name)) => p.banner || (p.theme && T.themeURL(p.theme)) || T.defaultBannerURL(colours(name)[0], colours(name)[1] || colours(name)[0]);
  const cssUrl = u => String(u).replace(/["\\\n]/g, encodeURIComponent); // inside url("…"); our URLs never have these anyway
  // style="" for anything that shows their banner and accent (the values are ours: catalog colours and our own URLs)
  const style = (name, p = view(name)) => `--acc:${accentOf(name, p)};--bn:url(&quot;${cssUrl(bannerURL(name, p))}&quot;)`;
  const displayName = (name, p = view(name)) => (p.display || "").trim() || name;

  // Their picture in place of the initials (app.js's avatar() asks here first). Already cropped and small.
  const picture = (name, p = view(name)) => p.pic
    ? `<span class="av pic" role="img" aria-label="${esc(name)}" style="background-image:url(&quot;${cssUrl(p.pic)}&quot;)"></span>` : null;
  const plain = name => { const c = PEOPLE[name]; return `<span class="av" style="${c ? `background:${c[0]};color:${c[1]}` : `--h:${hue(name)}`}">${personMark(name)}</span>`; };
  // A picture in its frame, for the big places (Squad cards, profiles, the editor). Small avatars stay unframed.
  const framed = (name, cls = "", p = view(name)) => `<span class="pfa fr-${C.frame(p.frame) ? p.frame : C.DEFAULT_FRAME} ${cls}" style="--acc:${accentOf(name, p)}">${picture(name, p) || plain(name)}</span>`;

  const viewer = () => (typeof ME !== "undefined" && ME?.name) || null;   // signed in on this device
  const canEdit = name => !!name && viewer() === name && !paused;          // only your own
  const canModerate = name => ME?.role === "owner" && !!name && name !== ME.name;
  const isCustom = name => !!data[name];

  // Save your own. body: the fields that changed, plus picture/banner as a data: URL (new), null (remove) or left out
  // (keep). onProgress(0..1) while it uploads. Resolves with the saved profile; rejects with { status, message }.
  function save(name, body, onProgress) {
    return new Promise((resolve, reject) => {
      const x = new XMLHttpRequest();
      x.open("PUT", "/api/profile");
      x.setRequestHeader("content-type", "application/json");
      x.timeout = 90000;
      x.responseType = "json";
      if (onProgress) x.upload.onprogress = e => e.lengthComputable && onProgress(e.loaded / e.total);
      x.onload = () => {
        const d = x.response || {};
        if (x.status === 401 && d.signin) { signedOut(); return reject({ status: 401, message: d.error }); }
        if (x.status >= 200 && x.status < 300) {
          const r = d.profile; data[name] = { display: r.display || "", bio: r.bio || "", pronouns: r.pronouns || "", theme: r.theme, accent: r.accent, frame: r.frame || C.DEFAULT_FRAME, pic: r.picture, banner: r.banner, v: r.v };
          return resolve(r);
        }
        reject({ status: x.status, message: d.error || (x.status === 413 ? "Those photos are too large to send. Try smaller ones." : "Couldn't save. Try again.") });
      };
      x.onerror = () => reject({ status: 0, message: "Couldn't reach the server. Check your connection; your changes are still here." });
      x.ontimeout = () => reject({ status: 0, message: "That took too long. Check your connection; your changes are still here." });
      x.send(JSON.stringify({ version: versionOf(name), ...body }));
    });
  }
  // The owner: remove what someone set. fields: picture, banner, display, pronouns, bio, or ["all"]
  const reset = (name, fields) => api("POST", `/api/admin/profiles/${ids[name]}/reset`, { confirm: ids[name], fields });

  return { DEFAULT, LIMITS: C.LIMITS, load, view, versionOf, accentOf, bannerURL, style, displayName, picture, plain, framed,
    viewer, canEdit, canModerate, isCustom, save, reset, colours, get paused() { return paused; } };
})();

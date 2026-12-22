/* Squad Phase 2 prototype · Profiles 2.0: everyone's customization, its defaults, and how pictures, banners and
   frames are drawn.

   - The account name (PEOPLE's key) never changes: orders, filters, the order sheet, Updates and Manage Store keep
     using it. The display name is only for Squad and profiles.
   - Nothing set = an attractive default: the person's own two colours as a banner, their initials, the Default frame.
   - In production this is one `profiles` row per people.id (see the Phase 2 notes). In this prototype it lives in the
     page that holds the preview (window.parent.P2), so every preview frame shows the same changes; nothing leaves the
     browser. ?look=before shows Phase 1 exactly as approved (no customization at all). */
const Profiles = (() => {
  const params = new URLSearchParams(location.search);
  const off = params.get("look") === "before";
  document.documentElement.classList.toggle("p2", !off);
  const OWNER = "Preston"; // Phase 1B: people.role = 'owner'
  const LIMITS = { display: 24, bio: 120, pronouns: 16 };
  const DEFAULT = { display: "", bio: "", pronouns: "", theme: null, banner: null, accent: null, frame: "default", pic: null };
  const S = (() => {
    try { if (parent !== window && parent.P2) return parent.P2; } catch (e) {}
    const s = { data: window.P2SAMPLE ? P2SAMPLE() : {}, me: "Preston", subs: new Set() };
    s.notify = () => s.subs.forEach(f => { try { f(); } catch (e) {} });
    return s;
  })();
  const view = name => ({ ...DEFAULT, ...(off ? {} : S.data[name] || {}) });
  const colours = name => String(PEOPLE[name]?.[0] || "").match(/#[0-9a-f]{6}\b/gi) || ["#3a3a3f", "#5a5a60"];
  const theme = p => p.theme && ART.theme(p.theme);

  // The colour their profile is tinted with: chosen, else their theme's, else their own
  const accentOf = (name, p = view(name)) => p.accent || theme(p)?.accent || colours(name)[1] || colours(name)[0];
  const bannerURL = (name, p = view(name)) => p.banner || (theme(p) ? ART.themeURL(p.theme) : ART.defaultBannerURL(colours(name)[0], colours(name)[1] || colours(name)[0]));
  // style="" for anything that shows their banner and accent
  const style = (name, p = view(name)) => `--acc:${accentOf(name, p)};--bn:url('${bannerURL(name, p)}')`;
  const displayName = (name, p = view(name)) => (p.display || "").trim() || name;

  // Their picture in place of the initials (app.js's avatar() asks here first). Already cropped and small.
  const picture = (name, p = view(name)) => !off && p.pic ? `<span class="av pic" role="img" aria-label="${esc(name)}" style="background-image:url('${p.pic}')"></span>` : null;
  const plain = name => { const c = PEOPLE[name]; return `<span class="av" style="${c ? `background:${c[0]};color:${c[1]}` : ""}">${personMark(name)}</span>`; };
  // A picture in its frame, for the big places (Squad cards, profiles, the editor). Small avatars stay unframed.
  const framed = (name, cls = "", p = view(name)) => `<span class="pfa fr-${p.frame || "default"} ${cls}" style="--acc:${accentOf(name, p)}">${picture(name, p) || plain(name)}</span>`;

  const viewer = () => S.me || null;
  const canEdit = name => !off && viewer() === name;                     // only your own, signed in
  const canModerate = name => !off && viewer() === OWNER && name !== OWNER; // the owner can reset someone's content
  const isCustom = name => !off && Object.keys(S.data[name] || {}).length > 0;

  function save(name, p) {
    const clean = {};
    for (const [k, v] of Object.entries(p)) if (k in DEFAULT && v !== DEFAULT[k] && v !== "" && v != null) clean[k] = v;
    if (p.bannerNote && clean.banner) clean.bannerNote = p.bannerNote;
    S.data[name] = clean; S.notify();
  }
  function reset(name, fields) { // the owner: remove a picture, banner, bio or name someone set
    const d = { ...(S.data[name] || {}) };
    fields.forEach(f => { delete d[f]; if (f === "banner") delete d.bannerNote; });
    S.data[name] = d; S.notify();
  }
  const subscribe = f => { S.subs.add(f); addEventListener("pagehide", () => S.subs.delete(f)); };

  return { off, OWNER, LIMITS, DEFAULT, view, accentOf, bannerURL, style, displayName, picture, plain, framed, viewer, canEdit, canModerate, isCustom, save, reset, subscribe, colours, get shared() { return S; } };
})();
// Who's signed in on this device (Phase 1B's ME): the preview's "Signed in as" switch
ME = Profiles.viewer() ? { name: Profiles.viewer() } : null;

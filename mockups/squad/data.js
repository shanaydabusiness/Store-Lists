// Store Lists 2.0 mockup: SAMPLE DATA ONLY. Every order, amount, ranking and achievement here is made up and
// generated from a fixed seed. The nine names and colours are the members' real names and existing avatar colours;
// nothing else about them is real (no orders, emails, photos or production data).
(function () {
  const TODAY = "2026-12-22"; // the sample data is "as of" this day
  const D = {};
  D.TODAY = TODAY;

  /* ---------------- Members ---------------- */
  // Colours: the existing avatar gradients from server/seed-data.js. joined: only where it is genuinely known
  // (the four added on 21 December 2026). The original five have no recorded join date, so none is shown.
  D.MEMBERS = [
    { name: "Preston", bg: "linear-gradient(135deg, #0a84ff, #40c8e0)", fg: "#fff", owner: true, founding: true },
    { name: "Abram", bg: "linear-gradient(135deg, #7d5cff, #bf5af2)", fg: "#fff", founding: true },
    { name: "Alex", bg: "linear-gradient(135deg, #12a150, #2fc79a)", fg: "#fff", founding: true },
    { name: "Isaac", bg: "linear-gradient(135deg, #e8740c, #ffad33)", fg: "#fff", founding: true },
    { name: "Jaxon", bg: "linear-gradient(135deg, #e6335a, #ff6b8b)", fg: "#fff", founding: true },
    { name: "Caleb", bg: "linear-gradient(135deg, #c99a06, #f2cc4f)", fg: "#1c1c1e", joined: "2026-12-21" },
    { name: "Kadyn", bg: "linear-gradient(135deg, #b8139f, #ee5fd0)", fg: "#fff", joined: "2026-12-21" },
    { name: "Simon", bg: "linear-gradient(135deg, #55606e, #a3adba)", fg: "#fff", joined: "2026-12-21" },
    { name: "Logan", bg: "linear-gradient(135deg, #4f8a10, #a6d94a)", fg: "#1c1c1e", joined: "2026-12-21" },
  ];
  // Sample personalisation (what each person might pick in the editor). Some keep the plain initials avatar.
  D.PROFILE = {
    Preston: { display: "Preston", nick: "Pres", bio: "Keeps the tracker honest. Will remind you about that exchange.", accent: "#0a84ff", banner: "tide", avatar: { kind: "face", skin: "#f1c7a5", hair: "#4a2f1f", style: 0, bg: "#163a63", shirt: "#0a84ff" }, frame: "gilded", title: "founding" },
    Abram: { display: "Abram", nick: "", bio: "Fragrance first, questions later.", accent: "#bf5af2", banner: "aurora", avatar: { kind: "initials" }, frame: "amethyst", title: "regular" },
    Alex: { display: "Alex", nick: "Al", bio: "Basics, but the good ones.", accent: "#2fc79a", banner: "topo", avatar: { kind: "face", skin: "#e8b48f", hair: "#1d1b1a", style: 1, bg: "#103d2f", shirt: "#2fc79a" }, frame: "verdant", title: "explorer" },
    Isaac: { display: "Isaac", nick: "", bio: "Quietly ordering. Loudly reviewing.", accent: "#ffad33", banner: "dunes", avatar: { kind: "initials" }, frame: "accent", title: "" },
    Jaxon: { display: "Jaxon", nick: "Jax", bio: "If it's on sale, it's on the way.", accent: "#ff6b8b", banner: "burst", avatar: { kind: "face", skin: "#c98c62", hair: "#1d1b1a", style: 2, bg: "#4a1422", shirt: "#ff375f", glasses: true }, frame: "sapphire", title: "flyer" },
    Caleb: { display: "Caleb", nick: "", bio: "", accent: "#f2cc4f", banner: "skyline", avatar: { kind: "face", skin: "#f6d3b3", hair: "#d9a441", style: 4, bg: "#3d3410", shirt: "#c99a06" }, frame: "none", title: "" },
    Kadyn: { display: "Kadyn", nick: "", bio: "New here. Already have opinions about shipping times.", accent: "#ee5fd0", banner: "confetti", avatar: { kind: "face", skin: "#9c6644", hair: "#1d1b1a", style: 3, bg: "#3f0f37", shirt: "#b8139f" }, frame: "accent", title: "" },
    Simon: { display: "Simon", nick: "", bio: "", accent: "#a3adba", banner: "mono", avatar: { kind: "initials" }, frame: "none", title: "" },
    Logan: { display: "Logan", nick: "", bio: "", accent: "#a6d94a", banner: "bloom", avatar: { kind: "initials" }, frame: "none", title: "" },
  };
  D.ACCENTS = ["#0a84ff", "#5ac8fa", "#2fc79a", "#30d158", "#a6d94a", "#f2cc4f", "#ffad33", "#ff6b3d", "#ff6b8b", "#ee5fd0", "#bf5af2", "#7d5cff", "#a3adba"];

  /* ---------------- Stores (public store names from The List; categories as on the site) ---------------- */
  D.STORES = {
    "Clothing": ["Uniqlo", "J.Crew", "Zara", "Abercrombie & Fitch", "Banana Republic", "Skims", "True Classic", "Levi's", "Ralph Lauren", "Gap", "Buck Mason", "H&M"],
    "Shoes & Accessories": ["Nike", "New Balance", "Adidas", "Bombas", "Allbirds", "Asics", "Coach"],
    "Electronics & Tech": ["Keychron", "Logitech", "Sonos", "Corsair", "Govee", "B&H Photo"],
    "Outdoor & Activewear": ["Lululemon", "Arc'teryx", "Patagonia", "The North Face", "Gymshark", "Alo Yoga"],
    "Beauty & Wellness": ["FragranceNet", "Sephora", "Aesop", "iHerb"],
    "Sports & Golf": ["Titleist", "Callaway"],
    "Home & Office": ["Brooklinen", "Staples"],
    "Marketplaces": ["Amazon", "eBay"],
  };
  D.ALL_STORES = Object.values(D.STORES).flat();
  D.catOf = (s) => Object.keys(D.STORES).find((c) => D.STORES[c].includes(s)) || "Other";

  /* ---------------- Scenarios ---------------- */
  // n: total orders; dec: of those, in December 2026; wk: of the December ones, in the last 7 days.
  // months: how far back their history goes; avg: typical order; favs: stores they come back to; loyal: how often.
  const PLAN = {
    light: {
      Preston: { n: 34, dec: 4, wk: 2, months: 20, avg: 120, favs: ["Uniqlo", "Nike", "Keychron", "Amazon"], loyal: .55, rated: .7 },
      Abram: { n: 22, dec: 2, wk: 1, months: 18, avg: 165, favs: ["FragranceNet", "Sephora", "Zara"], loyal: .6, rated: .4 },
      Alex: { n: 18, dec: 3, wk: 1, months: 16, avg: 90, favs: ["Uniqlo", "True Classic"], loyal: .3, rated: .5 },
      Isaac: { n: 11, dec: 3, wk: 1, months: 14, avg: 110, favs: ["Titleist", "Nike"], loyal: .45, rated: .9 },
      Jaxon: { n: 27, dec: 5, wk: 3, months: 20, avg: 150, favs: ["J.Crew", "Lululemon", "FragranceNet", "The North Face"], loyal: .55, rated: .3, big: 742.18 },
      Caleb: { n: 2, dec: 2, wk: 1, months: 0, avg: 70, favs: ["Nike"], loyal: .5, rated: 0 },
      Kadyn: { n: 1, dec: 1, wk: 1, months: 0, avg: 55, favs: ["Skims"], loyal: 1, rated: 0 },
      Simon: { n: 0 }, Logan: { n: 0 },
    },
    active: {
      Preston: { n: 164, dec: 11, wk: 4, months: 30, avg: 210, favs: ["Uniqlo", "Nike", "Keychron", "Amazon", "Sonos"], loyal: .5, rated: .7 },
      Abram: { n: 118, dec: 9, wk: 4, months: 30, avg: 260, favs: ["FragranceNet", "Sephora", "Zara", "Aesop"], loyal: .55, rated: .5 },
      Alex: { n: 96, dec: 9, wk: 4, months: 28, avg: 140, favs: ["Uniqlo", "True Classic", "Patagonia"], loyal: .3, rated: .6 },
      Isaac: { n: 64, dec: 6, wk: 2, months: 26, avg: 230, favs: ["Titleist", "Callaway", "Nike"], loyal: .5, rated: .9 },
      Jaxon: { n: 182, dec: 14, wk: 6, months: 30, avg: 640, favs: ["J.Crew", "Lululemon", "FragranceNet", "The North Face", "Arc'teryx"], loyal: .55, rated: .3, big: 9842.1 },
      Caleb: { n: 41, dec: 5, wk: 2, months: 12, avg: 120, favs: ["Nike", "Corsair"], loyal: .45, rated: .4 },
      Kadyn: { n: 37, dec: 6, wk: 4, months: 10, avg: 95, favs: ["Skims", "Alo Yoga", "Sephora"], loyal: .5, rated: .5 },
      Simon: { n: 22, dec: 2, wk: 0, months: 9, avg: 180, favs: ["B&H Photo", "Logitech"], loyal: .4, rated: .3 },
      Logan: { n: 12, dec: 1, wk: 0, months: 6, avg: 75, favs: ["Gymshark"], loyal: .5, rated: .2 },
    },
    fresh: {
      Preston: { n: 3, dec: 3, wk: 3, months: 0, avg: 85, favs: ["Uniqlo"], loyal: .3, rated: 0 },
      Abram: { n: 1, dec: 0, wk: 0, months: 1, avg: 120, favs: ["Zara"], loyal: 1, rated: 0 },
      Caleb: { n: 1, dec: 1, wk: 1, months: 0, avg: 64, favs: ["Nike"], loyal: 1, rated: 0 },
      Alex: { n: 0 }, Isaac: { n: 0 }, Jaxon: { n: 0 }, Kadyn: { n: 0 }, Simon: { n: 0 }, Logan: { n: 0 },
    },
  };
  D.SCENARIOS = [["light", "Light"], ["active", "Highly active"], ["fresh", "New & zero"]];
  // Long display name in the busy scenario, to show how names that don't fit are handled
  const LONG = { active: { Kadyn: "Kadyn the Unstoppable Checkout Machine" } };

  const rng = (seed) => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pad = (n) => String(n).padStart(2, "0");
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const days = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
  D.parse = parse; D.iso = iso; D.addDays = addDays; D.days = days;

  function genOrders(scn) {
    const R = rng({ light: 101, active: 202, fresh: 303 }[scn]);
    const pick = (a) => a[Math.floor(R() * a.length)];
    const out = [];
    let id = 1;
    for (const m of D.MEMBERS) {
      const p = PLAN[scn][m.name];
      if (!p || !p.n) continue;
      const dates = [];
      for (let i = 0; i < p.wk; i++) dates.push(addDays(TODAY, -Math.floor(R() * 7)));
      for (let i = 0; i < p.dec - p.wk; i++) dates.push(`2026-12-${pad(1 + Math.floor(R() * 15))}`);
      for (let i = 0; i < p.n - p.dec; i++) {
        const back = 1 + Math.floor(Math.pow(R(), 1.35) * Math.max(1, p.months)); // recent months a little busier
        const d = new Date(2026, 11 - back, 1 + Math.floor(R() * 28));
        dates.push(iso(d));
      }
      dates.sort();
      dates.forEach((date, i) => {
        const store = R() < p.loyal ? p.favs[Math.min(p.favs.length - 1, Math.floor(Math.pow(R(), 1.6) * p.favs.length))] : pick(D.ALL_STORES);
        let amount = Math.max(12, p.avg * Math.exp((R() - .5) * 1.3));
        if (p.big && i === Math.floor(dates.length * .62)) amount = p.big;
        amount = Math.round(amount * 100) / 100;
        const ago = days(date, TODAY);
        let status, resolved = null;
        if (ago <= 3) status = "ordered";
        else if (ago <= 8) status = R() < .55 ? "shipped" : "delivered";
        else { const r = R(); status = r < .74 ? "credited" : r < .86 ? "delivered" : r < .93 ? "exchange" : "failed"; }
        if (status === "credited" || status === "failed" || status === "delivered") resolved = addDays(date, Math.min(ago, 2 + Math.floor(R() * 11)));
        const rating = status === "credited" && R() < p.rated ? 3 + Math.floor(R() * 3) : null;
        out.push({ id: id++, store, amount, date, status, by: m.name, resolved, rating, forFriend: R() < .06 });
      });
    }
    return out;
  }

  /* ---------------- Statistics (the same rules Store Wrapped uses: every order counts, ties kept) ---------------- */
  const sum = (a) => Math.round(a.reduce((t, o) => t + o.amount * 100, 0)) / 100;
  D.sum = sum;
  function statsOf(name, orders) {
    const list = orders.filter((o) => o.by === name).sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
    const by = new Map();
    list.forEach((o) => { if (!by.has(o.store)) by.set(o.store, []); by.get(o.store).push(o); });
    const stores = [...by].map(([s, l]) => ({ store: s, n: l.length, amt: sum(l), last: l[l.length - 1].date })).sort((a, b) => b.n - a.n || b.amt - a.amt);
    const months = new Map();
    list.forEach((o) => { const k = o.date.slice(0, 7); months.set(k, (months.get(k) || []).concat(o)); });
    const cats = new Map();
    list.forEach((o) => { const c = D.catOf(o.store); cats.set(c, (cats.get(c) || 0) + 1); });
    const ful = list.filter((o) => o.status === "credited" && o.resolved);
    const biggest = [...list].sort((a, b) => b.amount - a.amount)[0] || null;
    const busiest = [...months].sort((a, b) => b[1].length - a[1].length || b[0].localeCompare(a[0]))[0];
    const daysSet = new Set(list.map((o) => o.date));
    // longest run of consecutive months with an order
    const mk = [...months.keys()].sort(); let run = 0, best = 0, prev = null;
    mk.forEach((k) => { const [y, m] = k.split("-").map(Number); const idx = y * 12 + m; run = prev !== null && idx === prev + 1 ? run + 1 : 1; best = Math.max(best, run); prev = idx; });
    // best week (7-day window)
    let bestWeek = 0; for (let i = 0; i < list.length; i++) { let j = i; while (j < list.length && days(list[i].date, list[j].date) < 7) j++; bestWeek = Math.max(bestWeek, j - i); }
    return {
      name, list, n: list.length, value: sum(list), avg: list.length ? sum(list) / list.length : 0, biggest,
      stores, unique: stores.length, fav: stores[0] && stores[0].n >= 2 ? stores[0] : null,
      months, busiest: busiest && busiest[1].length >= 2 ? { k: busiest[0], n: busiest[1].length } : null,
      cats: [...cats].sort((a, b) => b[1] - a[1]), favCat: [...cats].sort((a, b) => b[1] - a[1])[0] || null,
      fulfill: ful.length ? ful.reduce((t, o) => t + days(o.date, o.resolved), 0) / ful.length : null, nFul: ful.length,
      fastest: ful.length ? Math.min(...ful.map((o) => days(o.date, o.resolved))) : null,
      slowest: ful.length ? Math.max(...ful.map((o) => days(o.date, o.resolved))) : null,
      activeDays: daysSet.size, monthStreak: best, bestWeek,
      rated: list.filter((o) => o.rating).length, failed: list.filter((o) => o.status === "failed").length,
      exchanged: list.filter((o) => o.status === "exchange").length,
      first: list[0] || null, last: list[list.length - 1] || null,
      sameDayTwice: list.some((o, i) => list.some((x, j) => j !== i && x.date === o.date && x.store === o.store)),
      forFriend: list.filter((o) => o.forFriend).length,
    };
  }
  D.statsOf = statsOf;

  /* ---------------- Achievements ---------------- */
  // XP: by rarity only (so a big order is never worth more than a small one). Titles come from some achievements.
  D.XP_FOR = { common: 50, uncommon: 100, rare: 250, epic: 500, legendary: 1000, limited: 150 };
  const nth = (list, k) => (list[k - 1] ? list[k - 1].date : null);
  const nthStore = (list, k) => { const seen = new Set(); for (const o of list) { seen.add(o.store); if (seen.size === k) return o.date; } return null; };
  const atStore = (P, k) => { if (!P.stores[0] || P.stores[0].n < k) return null; const l = P.list.filter((o) => o.store === P.stores[0].store); return l[k - 1].date; };
  // [id, name, description, rarity, category, glyph, rule(P, G) -> { have, target, date }, title?, hidden?, series?]
  D.CATS = [
    ["milestones", "Order milestones"], ["explore", "Store exploration"], ["loyalty", "Store loyalty"], ["records", "Personal records"],
    ["group", "Group participation"], ["seasonal", "Seasonal collection"], ["special", "Special"], ["hidden", "Hidden"],
  ];
  D.ACH = [
    ["first-order", "First Order", "Log your first order on the tracker.", "common", "milestones", "box", (P) => ({ have: P.n, target: 1, date: nth(P.list, 1) })],
    ["double-digits", "Double Digits", "Reach 10 orders.", "uncommon", "milestones", "n10", (P) => ({ have: P.n, target: 10, date: nth(P.list, 10) })],
    ["quarter", "Quarter Century", "Reach 25 orders.", "rare", "milestones", "n25", (P) => ({ have: P.n, target: 25, date: nth(P.list, 25) })],
    ["half", "Half Century", "Reach 50 orders.", "epic", "milestones", "n50", (P) => ({ have: P.n, target: 50, date: nth(P.list, 50) })],
    ["century", "Century Club", "Reach 100 orders. Very few ever get here.", "legendary", "milestones", "n100", (P) => ({ have: P.n, target: 100, date: nth(P.list, 100) }), "Centurion"],
    ["frequent-flyer", "Frequent Flyer", "Order in 6 months in a row.", "rare", "milestones", "plane", (P) => ({ have: P.monthStreak, target: 6, date: P.monthStreak >= 6 ? P.last.date : null }), "Frequent Flyer"],
    ["window-shopper", "Window Shopper", "Order from 3 different stores.", "common", "explore", "awning", (P) => ({ have: P.unique, target: 3, date: nthStore(P.list, 3) })],
    ["store-explorer", "Store Explorer", "Order from 10 different stores.", "uncommon", "explore", "compass", (P) => ({ have: P.unique, target: 10, date: nthStore(P.list, 10) }), "Explorer"],
    ["globetrotter", "Globetrotter", "Order from 20 different stores.", "epic", "explore", "globe", (P) => ({ have: P.unique, target: 20, date: nthStore(P.list, 20) }), "Globetrotter"],
    ["collector", "Category Collector", "Order from 5 store categories.", "rare", "explore", "grid4", (P) => ({ have: P.cats.length, target: 5, date: P.cats.length >= 5 ? P.last.date : null })],
    ["regular", "Certified Regular", "Place 5 orders at the same store.", "uncommon", "loyalty", "punch", (P) => ({ have: P.stores[0] ? P.stores[0].n : 0, target: 5, date: atStore(P, 5) }), "Certified Regular"],
    ["loyalist", "Brand Loyalist", "Place 10 orders at the same store.", "rare", "loyalty", "hearttag", (P) => ({ have: P.stores[0] ? P.stores[0].n : 0, target: 10, date: atStore(P, 10) }), "Brand Loyalist"],
    ["speed-run", "Speed Run", "Have an order fulfilled within 3 days.", "uncommon", "records", "bolt", (P) => ({ have: P.fastest !== null && P.fastest <= 3 ? 1 : 0, target: 1, date: P.fastest !== null && P.fastest <= 3 ? P.list.find((o) => o.status === "credited" && days(o.date, o.resolved) <= 3).resolved : null })],
    ["hat-trick", "Hat Trick", "Place 3 orders within one week.", "uncommon", "records", "stack", (P) => ({ have: Math.min(P.bestWeek, 3), target: 3, date: P.bestWeek >= 3 ? P.last.date : null })],
    ["patience", "The Long Wait", "See an order through that took 12+ days to fulfill.", "rare", "records", "hourglass", (P) => ({ have: P.slowest !== null && P.slowest >= 12 ? 1 : 0, target: 1, date: P.slowest >= 12 ? P.last.date : null })],
    ["survivor", "Survivor", "Have an order fail, then order again.", "uncommon", "records", "rise", (P) => { const f = P.list.findIndex((o) => o.status === "failed"); const ok = f >= 0 && f < P.list.length - 1; return { have: ok ? 1 : 0, target: 1, date: ok ? P.list[f + 1].date : null }; }],
    ["trendsetter", "Trendsetter", "Be first to a store that two friends order from later.", "epic", "group", "megaphone", (P, G) => { const s = P.stores.find((x) => G.firstAt[x.store] && G.firstAt[x.store].by === P.name && G.firstAt[x.store].later >= 2); return { have: s ? 1 : 0, target: 1, date: s ? G.firstAt[s.store].date : null }; }, "Trendsetter"],
    ["helping-hand", "Helping Hand", "Log an order for a friend.", "common", "group", "gift", (P) => ({ have: P.forFriend ? 1 : 0, target: 1, date: P.forFriend ? P.list.find((o) => o.forFriend).date : null })],
    ["reviewer", "Reviewer", "Rate 10 orders.", "uncommon", "group", "star", (P) => ({ have: P.rated, target: 10, date: P.rated >= 10 ? P.last.date : null })],
    ["planner", "Planner", "Plan 5 stores in Up Next.", "common", "group", "checklist", (P, G) => ({ have: G.upNext[P.name] || 0, target: 5, date: (G.upNext[P.name] || 0) >= 5 ? "2026-11-30" : null })],
    ["xmas26", "Christmas 2026", "Ordered during the Christmas 2026 season.", "limited", "seasonal", "snow", (P) => { const o = P.list.find((x) => x.date >= "2026-12-01" && x.date <= "2026-12-25"); return { have: o ? 1 : 0, target: 1, date: o ? o.date : null }; }, "Holiday Hauler '26", false, "xmas26"],
    ["wrapped26", "Store Wrapped 2026", "Opened Store Wrapped 2026.", "limited", "seasonal", "ribbon", (P) => { const ok = P.list.some((o) => o.date.startsWith("2026")) && !/Simon|Logan/.test(P.name); return { have: ok ? 1 : 0, target: 1, date: ok ? "2026-12-19" : null }; }, "", false, "wrapped26"],
    ["bf26", "Black Friday 2026", "Ordered on Black Friday 2026.", "limited", "seasonal", "tagbf", (P) => { const ok = P.list.some((o) => o.date === "2026-11-27"); return { have: ok ? 1 : 0, target: 1, date: ok ? "2026-11-27" : null }; }, "", false, "bf26"],
    ["gm27", "Grand Midnight 2027", "Celebrate the New Year with the squad. Preview artwork: nobody can have it yet.", "limited", "seasonal", "moon", () => ({ have: 0, target: 1, date: null, preview: true }), "", false, "gm27"],
    ["founding", "Founding Member", "On the tracker from the very beginning.", "legendary", "special", "crown", (P, G, m) => ({ have: m.founding ? 1 : 0, target: 1, date: null }), "Founding Member"],
    ["opening-act", "Opening Act", "Placed the squad's first ever order.", "epic", "special", "flag", (P, G) => ({ have: G.first && G.first.by === P.name ? 1 : 0, target: 1, date: G.first && G.first.by === P.name ? G.first.date : null })],
    ["universe-no", "The Universe Said No", "Two orders failed. You kept going.", "rare", "hidden", "cloud", (P) => ({ have: Math.min(P.failed, 2), target: 2, date: P.failed >= 2 ? P.last.date : null }), "", true],
    ["deja-vu", "Déjà Vu", "Two orders, same store, same day.", "uncommon", "hidden", "dejavu", (P) => ({ have: P.sameDayTwice ? 1 : 0, target: 1, date: P.sameDayTwice ? P.last.date : null }), "", true],
    ["boomerang", "Boomerang", "Exchanged three times.", "rare", "hidden", "boomerang", (P) => ({ have: Math.min(P.exchanged, 3), target: 3, date: P.exchanged >= 3 ? P.last.date : null }), "", true],
  ].map(([id, name, desc, rarity, cat, glyph, rule, title, hidden, series]) => ({ id, name, desc, rarity, cat, glyph, rule, title: title || "", hidden: !!hidden, series }));
  D.achById = Object.fromEntries(D.ACH.map((a) => [a.id, a]));

  // Avatar frames: unlocked by an achievement of that rarity (or, with XP on, by level as well)
  D.FRAMES = [
    ["none", "No frame", null, 0], ["accent", "Accent ring", null, 0],
    ["silver", "Silver", "common", 3], ["verdant", "Verdant", "uncommon", 6], ["sapphire", "Sapphire", "rare", 10],
    ["amethyst", "Amethyst", "epic", 14], ["gilded", "Gilded laurel", "legendary", 18],
    ["frost", "Frost", "xmas26", null], ["midnight", "Midnight", "gm27", null],
  ].map(([id, name, need, level]) => ({ id, name, need, level }));
  // Titles that come from levels (XP on only)
  D.LEVEL_TITLES = [[5, "Regular Face"], [10, "Seasoned"], [15, "Veteran"], [20, "Legend of the List"]];

  /* ---------------- XP (exploration) ---------------- */
  // Earned for participation, milestones and exploration. Never for amounts.
  D.XP_RULES = [
    ["Achievements", "50 to 1,000 by rarity"], ["A month with at least one order", "+20 (once a month)"],
    ["A store you've never ordered from", "+15"], ["Rating an order", "+5 (up to 100 in all)"],
  ];
  D.levelFor = (xp) => { let L = 1; while (50 * (L + 1) * L <= xp) L++; return L; };
  D.xpAt = (L) => 50 * L * (L - 1);

  /* ---------------- Build a whole scenario ---------------- */
  D.build = function (scn, extraOrders = [], overrides = {}) {
    const orders = genOrders(scn).concat(extraOrders);
    const stats = Object.fromEntries(D.MEMBERS.map((m) => [m.name, statsOf(m.name, orders)]));
    const sorted = [...orders].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
    const firstAt = {};
    sorted.forEach((o) => { if (!firstAt[o.store]) firstAt[o.store] = { by: o.by, date: o.date, later: new Set() }; else if (o.by !== firstAt[o.store].by) firstAt[o.store].later.add(o.by); });
    Object.values(firstAt).forEach((f) => f.later = f.later.size);
    const upR = rng(77);
    const upNext = Object.fromEntries(D.MEMBERS.map((m) => [m.name, stats[m.name].n ? Math.floor(upR() * 9) : 0]));
    const G = { firstAt, first: sorted[0] || null, upNext };
    const ach = {};
    D.MEMBERS.forEach((m) => {
      const P = stats[m.name];
      ach[m.name] = D.ACH.map((a) => { const r = a.rule(P, G, m); return { id: a.id, have: r.have, target: r.target, on: r.have >= r.target, date: r.date, preview: !!r.preview }; });
    });
    // how many people have each one (rarity within the squad)
    const owners = Object.fromEntries(D.ACH.map((a) => [a.id, D.MEMBERS.filter((m) => ach[m.name].find((x) => x.id === a.id).on).length]));
    // XP
    const xp = {};
    D.MEMBERS.forEach((m) => {
      const P = stats[m.name];
      const fromAch = ach[m.name].filter((x) => x.on).reduce((t, x) => t + D.XP_FOR[D.achById[x.id].rarity], 0);
      const total = fromAch + P.months.size * 20 + P.unique * 15 + Math.min(100, P.rated * 5);
      xp[m.name] = { total, fromAch, months: P.months.size * 20, stores: P.unique * 15, rated: Math.min(100, P.rated * 5), level: D.levelFor(total) };
    });
    const profile = {};
    D.MEMBERS.forEach((m) => {
      const base = { ...D.PROFILE[m.name] };
      if (LONG[scn] && LONG[scn][m.name]) base.display = LONG[scn][m.name];
      // New members in the light / new scenarios haven't customised anything yet
      if (scn === "fresh" && m.name !== "Preston") Object.assign(base, { bio: "", frame: "none", title: "", avatar: { kind: "initials" }, nick: "" });
      const unlocked = ach[m.name].filter((x) => x.on).map((x) => x.id);
      const rank = { legendary: 0, limited: 1, epic: 2, rare: 3, uncommon: 4, common: 5 };
      base.featured = unlocked.sort((a, b) => rank[D.achById[a].rarity] - rank[D.achById[b].rarity] || owners[a] - owners[b]).slice(0, 3);
      // keep a picked title / frame only if it is actually earned
      if (base.title && !unlocked.includes(base.title)) base.title = unlocked.find((id) => D.achById[id].title) || "";
      Object.assign(base, overrides[m.name] || {});
      profile[m.name] = base;
    });
    // Activity: things worth celebrating (never order updates; those stay in Updates)
    const feed = [];
    D.MEMBERS.forEach((m) => {
      ach[m.name].forEach((x) => { if (x.on && x.date && days(x.date, TODAY) <= 45) feed.push({ k: "ach", who: m.name, id: x.id, date: x.date }); });
      const P = stats[m.name];
      if (P.busiest && days(P.busiest.k + "-01", TODAY) <= 40 && P.busiest.n >= 3) feed.push({ k: "record", who: m.name, text: `New personal record: ${P.busiest.n} orders in ${parse(P.busiest.k + "-01").toLocaleDateString("en-US", { month: "long" })}`, date: P.list.filter((o) => o.date.startsWith(P.busiest.k)).at(-1).date });
      if (m.joined) feed.push({ k: "join", who: m.name, date: m.joined });
    });
    // group milestones: every 100 orders (or 25 when the squad is small)
    const step = sorted.length >= 300 ? 250 : sorted.length >= 100 ? 100 : 25;
    for (let k = step; k <= sorted.length; k += step) { const o = sorted[k - 1]; if (days(o.date, TODAY) <= 60) feed.push({ k: "group", who: o.by, n: k, date: o.date }); }
    feed.sort((a, b) => b.date.localeCompare(a.date) || (a.k === "group" ? -1 : 1));
    const reactR = rng(5);
    feed.forEach((f, i) => { f.key = f.k + ":" + f.who + ":" + (f.id || f.n || f.date) + ":" + i; f.reacts = {}; ART.REACT.forEach(([r]) => { if (reactR() < .35) f.reacts[r] = 1 + Math.floor(reactR() * 4); }); });
    return { scn, orders, stats, ach, owners, xp, profile, feed: feed.slice(0, 40), G };
  };

  /* ---------------- Leaderboards ---------------- */
  // Each category says which time filters make sense for it.
  D.BOARDS = [
    { id: "value", name: "Total order value", short: "Order value", periods: ["week", "month", "year", "all"], money: true },
    { id: "orders", name: "Most orders", short: "Orders", periods: ["week", "month", "year", "all"] },
    { id: "stores", name: "Most unique stores", short: "Unique stores", periods: ["month", "year", "all"] },
    { id: "biggest", name: "Biggest single order", short: "Biggest order", periods: ["month", "year", "all"], money: true },
    { id: "avg", name: "Average order value", short: "Avg order", periods: ["year", "all"], money: true, min: 3 },
    { id: "days", name: "Most active ordering days", short: "Active days", periods: ["month", "year", "all"] },
    { id: "ach", name: "Most achievements", short: "Achievements", periods: ["all"] },
    { id: "rare", name: "Rarest collectibles", short: "Rare finds", periods: ["all"] },
    { id: "level", name: "Highest level", short: "Level", periods: ["all"], xp: true },
  ];
  D.PERIODS = { week: "This week", month: "This month", year: "This year", all: "All time" };
  D.inPeriod = (date, p) => p === "all" ? true : p === "year" ? date.startsWith(TODAY.slice(0, 4)) : p === "month" ? date.startsWith(TODAY.slice(0, 7)) : days(date, TODAY) < 7 && days(date, TODAY) >= 0;
  D.board = function (S, id, period) {
    const b = D.BOARDS.find((x) => x.id === id);
    const rows = D.MEMBERS.map((m) => {
      const l = S.stats[m.name].list.filter((o) => D.inPeriod(o.date, period));
      let v = 0, sub = "";
      if (id === "value") { v = sum(l); sub = `${l.length} order${l.length === 1 ? "" : "s"}`; }
      if (id === "orders") { v = l.length; sub = l.length ? `${new Set(l.map((o) => o.store)).size} stores` : ""; }
      if (id === "stores") { v = new Set(l.map((o) => o.store)).size; sub = l.length ? `${l.length} orders` : ""; }
      if (id === "biggest") { const t = [...l].sort((a, b) => b.amount - a.amount)[0]; v = t ? t.amount : 0; sub = t ? t.store : ""; }
      if (id === "avg") { v = l.length >= (b.min || 1) ? sum(l) / l.length : 0; sub = l.length ? `${l.length} orders` : ""; if (l.length && l.length < b.min) sub = `Needs ${b.min} orders (has ${l.length})`; }
      if (id === "days") { v = new Set(l.map((o) => o.date)).size; sub = l.length ? `${l.length} orders` : ""; }
      if (id === "ach") { v = S.ach[m.name].filter((x) => x.on).length; sub = `of ${D.ACH.length - 1}`; }
      if (id === "rare") { v = S.ach[m.name].filter((x) => x.on && S.owners[x.id] <= 2).length; sub = "held by 2 or fewer"; }
      if (id === "level") { v = S.xp[m.name].level; sub = `${S.xp[m.name].total.toLocaleString()} XP`; }
      return { name: m.name, v, sub, n: l.length };
    });
    const qual = rows.filter((r) => r.v > 0).sort((a, b) => b.v - a.v || a.name.localeCompare(b.name));
    qual.forEach((r, i) => { r.rank = i && Math.abs(qual[i - 1].v - r.v) < 0.005 ? qual[i - 1].rank : i + 1; });
    qual.forEach((r) => r.tied = qual.filter((x) => x.rank === r.rank).length > 1);
    const out = rows.filter((r) => r.v <= 0);
    return { board: b, rows: qual, out };
  };

  window.DATA = D;
})();

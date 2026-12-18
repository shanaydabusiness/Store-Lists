/* Store Wrapped: the numbers. Pure functions, no DOM, so the same file runs in the browser, on the server and in tests.
   Method (matches the site's Total value): every recorded order counts, whatever its status (Failed included);
   value = the sum of the amounts, added in cents so it's exact; a year = orders whose order date is in that year
   (Jan 1 – Dec 31), so a 2027 order never touches 2026. Ties are kept (co-winners), never broken silently.
   Wording never assumes anything about orders that weren't recorded.

   WrappedStats.compute({ people, orders, categories, upNext }, year, { today }) -> { byName, group, awards, … }
   Built to be reused (profile achievements, monthly recaps): give it any list of orders and it describes them. */
(function (root) {
  const DAY = 864e5;
  const t = (s) => Date.parse(s + "T12:00:00Z");              // dates are plain dates: noon UTC never shifts a day
  const weekday = (s) => new Date(t(s)).getUTCDay();
  const daysBetween = (a, b) => Math.round((t(b) - t(a)) / DAY);
  const key = (s) => s.trim().toLowerCase();
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const sum = (l, f) => l.reduce((a, x) => a + f(x), 0);
  const round2 = (v) => Math.round(v * 100) / 100;
  const cents = (v) => Math.round(v * 100);
  const total = (l) => sum(l, (o) => cents(o.amount)) / 100;
  const and = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} & ${l[l.length - 1]}`);
  // the best entries of a list by a value, ties kept
  const best = (list, f, dir = 1) => { if (!list.length) return []; const top = Math.max(...list.map((x) => dir * f(x))); return list.filter((x) => dir * f(x) === top); };
  // shared ranks, like Top shopper: equal values share a rank (1, 1, 3)
  const rank = (rows, f) => {
    const s = [...rows].sort((a, b) => f(b) - f(a) || a.name.localeCompare(b.name));
    s.forEach((r, i) => (r.rank = i && f(s[i - 1]) === f(r) ? s[i - 1].rank : i + 1));
    return s;
  };
  const thanksgiving = (y) => { const d = new Date(Date.UTC(y, 10, 1)); const first = (4 - d.getUTCDay() + 7) % 7 + 1; return `${y}-11-${String(first + 21).padStart(2, "0")}`; };
  const addDays = (s, n) => new Date(t(s) + n * DAY).toISOString().slice(0, 10);

  function person(name, list, ctx) {
    const orders = [...list].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
    const n = orders.length, value = total(orders);
    const P = { name, orders, n, value, avg: n ? round2(value / n) : 0 };
    if (!n) return P;
    P.first = orders[0]; P.last = orders[n - 1];
    P.biggest = best(orders, (o) => o.amount);
    P.smallest = n >= 3 ? best(orders, (o) => -o.amount) : null;

    // stores (by lower-case name, like the site), favorite by orders then spend
    const st = new Map();
    for (const o of orders) { const k = key(o.store); if (!st.has(k)) st.set(k, { key: k, name: o.store, n: 0, value: 0, first: o.date }); const s = st.get(k); s.n++; s.value = round2(s.value + o.amount); s.name = o.store; }
    // a renamed store keeps its newest spelling; a store since deleted from the list still counts (its orders do)
    P.stores = [...st.values()].sort((a, b) => b.n - a.n || b.value - a.value || a.name.localeCompare(b.name));
    const favN = P.stores[0].n;
    P.favorite = favN >= 2 ? { stores: P.stores.filter((s) => s.n === favN && s.value === P.stores[0].value).length > 1 ? P.stores.filter((s) => s.n === favN && s.value === P.stores[0].value) : [P.stores[0]], n: favN, share: favN / n, tiedOnCount: P.stores.filter((s) => s.n === favN).length } : null;
    P.top5 = P.stores.slice(0, 5);
    P.repeatStores = P.stores.filter((s) => s.n > 1).length;
    P.oneAndDone = P.stores.filter((s) => s.n === 1).length;
    P.loyalty = n >= 3 ? sum(P.stores.filter((s) => s.n > 1), (s) => s.n) / n : null;
    P.neverTwice = P.stores.length === n;

    // months, streaks, gaps
    P.months = Array.from({ length: 12 }, () => ({ n: 0, v: 0 }));
    for (const o of orders) { const m = +o.date.slice(5, 7) - 1; P.months[m].n++; P.months[m].v = round2(P.months[m].v + o.amount); }
    P.monthsActive = P.months.filter((m) => m.n).length;
    const peak = Math.max(...P.months.map((m) => m.n));
    P.busiest = n >= 3 && peak >= 2 ? { months: P.months.map((m, i) => (m.n === peak ? i : -1)).filter((i) => i >= 0), n: peak } : null;
    if (P.busiest) P.busiest.v = round2(sum(P.busiest.months, (i) => P.months[i].v));
    let run = 0, bestRun = { len: 0, end: -1 };
    P.months.forEach((m, i) => { run = m.n ? run + 1 : 0; if (run > bestRun.len) bestRun = { len: run, end: i }; });
    P.streak = { len: bestRun.len, from: bestRun.end - bestRun.len + 1, to: bestRun.end };
    if (n >= 3) {
      let g = { days: -1 };
      for (let i = 1; i < n; i++) { const d = daysBetween(orders[i - 1].date, orders[i].date); if (d > g.days) g = { days: d, from: orders[i - 1].date, to: orders[i].date, after: n - i }; }
      P.gap = g;
    } else P.gap = null;

    // weekdays and weeks
    P.weekdays = [0, 0, 0, 0, 0, 0, 0];
    for (const o of orders) P.weekdays[weekday(o.date)]++;
    const wPeak = Math.max(...P.weekdays);
    P.favWeekday = n >= 4 ? { days: P.weekdays.map((c, i) => (c === wPeak ? i : -1)).filter((i) => i >= 0), n: wPeak, share: wPeak / n } : null;
    P.weekend = { n: P.weekdays[0] + P.weekdays[6], share: (P.weekdays[0] + P.weekdays[6]) / n };
    const perDay = new Map(); for (const o of orders) perDay.set(o.date, (perDay.get(o.date) || 0) + 1);
    P.doubleDip = [...perDay.values()].filter((c) => c > 1).length;
    P.bestDay = best([...perDay].map(([date, c]) => ({ date, c })), (x) => x.c);
    let week = { n: 0 }, month30 = { n: 0 };
    for (let i = 0; i < n; i++) {
      let j = i; while (j + 1 < n && daysBetween(orders[i].date, orders[j + 1].date) < 7) j++;
      if (j - i + 1 > week.n) week = { n: j - i + 1, from: orders[i].date, to: orders[j].date };
      let k = i; while (k + 1 < n && daysBetween(orders[i].date, orders[k + 1].date) < 30) k++;
      if (k - i + 1 > month30.n) month30 = { n: k - i + 1, from: orders[i].date, to: orders[k].date };
    }
    P.bestWeek = week; P.best30 = month30;

    // categories (current mapping; stores not on the list count as Other, like the app)
    const cats = new Map();
    for (const o of orders) { const c = ctx.categories[key(o.store)] || "Other"; cats.set(c, (cats.get(c) || 0) + 1); }
    P.categories = [...cats].map(([name, c]) => ({ name, n: c })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
    P.topCategory = n >= 3 ? { list: P.categories.filter((c) => c.n === P.categories[0].n), n: P.categories[0].n, share: P.categories[0].n / n } : null;

    // outcomes and speed (the site's method: days from the order date to its Fulfilled / Delivered date)
    P.status = {}; for (const o of orders) P.status[o.status] = (P.status[o.status] || 0) + 1;
    const speed = (st) => { const l = orders.filter((o) => o.status === st && o.resolved).map((o) => daysBetween(o.date, o.resolved)); return l.length ? { avg: sum(l, (x) => x) / l.length, n: l.length, max: Math.max(...l) } : null; };
    P.fulfill = speed("credited"); P.deliver = speed("delivered");
    const waits = orders.filter((o) => o.resolved && o.status !== "failed").map((o) => ({ o, d: daysBetween(o.date, o.resolved) }));
    P.longestWait = waits.length ? best(waits, (w) => w.d)[0] : null;

    // special days
    const tg = thanksgiving(ctx.year);
    P.days = { blackFriday: orders.some((o) => o.date === addDays(tg, 1)), cyberMonday: orders.some((o) => o.date === addDays(tg, 4)),
      holiday: orders.some((o) => o.date >= `${ctx.year}-12-01` && o.date <= `${ctx.year}-12-24`) };
    P.seasons = new Set(orders.map((o) => [0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 0][+o.date.slice(5, 7) - 1])).size;
    P.survivor = orders.some((o) => o.status === "failed" && orders.some((x) => x.date > o.date));
    P.upNext = ctx.upNext[name] || [];
    return P;
  }

  // Trendsetter / copycat / soulmate need everyone's orders
  function social(all, byName) {
    const byStore = new Map();
    for (const o of all) { const k = key(o.store); if (!byStore.has(k)) byStore.set(k, []); byStore.get(k).push(o); }
    for (const P of Object.values(byName)) { P.trend = []; P.copies = []; }
    for (const [k, list] of byStore) {
      list.sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
      const firsts = new Map(); for (const o of list) if (!firsts.has(o.by)) firsts.set(o.by, o);
      const opener = list[0];
      const followers = [...firsts.values()].filter((o) => o.by !== opener.by && o.date > opener.date);
      if (followers.length) byName[opener.by].trend.push({ store: opener.store, date: opener.date, followers: followers.map((f) => ({ name: f.by, date: f.date })) });
      for (const o of firsts.values()) {
        const before = list.find((x) => x.by !== o.by && x.date < o.date && daysBetween(x.date, o.date) <= 14);
        if (before) byName[o.by].copies.push({ store: o.store, date: o.date, after: before.by, days: daysBetween(before.date, o.date) });
      }
    }
    const names = Object.keys(byName).filter((n) => byName[n].n);
    for (const a of names) {
      const A = new Set(byName[a].stores.map((s) => s.key));
      const options = names.filter((b) => b !== a).map((b) => {
        const B = new Set(byName[b].stores.map((s) => s.key));
        const shared = [...A].filter((x) => B.has(x));
        return { name: b, shared: shared.map((k) => byName[a].stores.find((s) => s.key === k).name), score: shared.length / new Set([...A, ...B]).size };
      }).filter((x) => x.shared.length >= 2);
      const top = best(options, (x) => x.score);
      byName[a].soulmate = top.length ? best(top, (x) => x.shared.length).sort((x, y) => x.name.localeCompare(y.name))[0] : null;
    }
  }

  function group(all, byName, people, ctx) {
    const active = people.map((p) => byName[p.name]).filter((P) => P.n);
    const G = { n: all.length, value: total(all), people: active.length, everyone: people.length };
    G.avg = G.n ? round2(G.value / G.n) : 0;
    const st = new Map();
    for (const o of all) { const k = key(o.store); if (!st.has(k)) st.set(k, { key: k, name: o.store, n: 0, value: 0, who: new Set() }); const s = st.get(k); s.n++; s.value = round2(s.value + o.amount); s.who.add(o.by); }
    G.stores = [...st.values()].sort((a, b) => b.n - a.n || b.value - a.value || a.name.localeCompare(b.name));
    G.favorite = best(G.stores, (s) => s.n);
    G.shared = best(G.stores, (s) => s.who.size).filter((s) => s.who.size > 1);
    G.categories = new Set(all.map((o) => ctx.categories[key(o.store)] || "Other")).size;
    const months = Array.from({ length: 12 }, () => ({ n: 0, v: 0 }));
    for (const o of all) { const m = +o.date.slice(5, 7) - 1; months[m].n++; months[m].v = round2(months[m].v + o.amount); }
    G.months = months;
    G.busiestMonth = best(months.map((m, i) => ({ ...m, i })), (m) => m.n);
    const perDay = new Map(); for (const o of all) perDay.set(o.date, (perDay.get(o.date) || 0) + 1);
    G.busiestDay = best([...perDay].map(([date, c]) => ({ date, c })), (x) => x.c);
    G.biggest = best(all, (o) => o.amount);
    G.ranks = {
      orders: rank(active.map((P) => ({ name: P.name, v: P.n })), (r) => r.v),
      value: rank(active.map((P) => ({ name: P.name, v: P.value })), (r) => r.v),
      stores: rank(active.map((P) => ({ name: P.name, v: P.stores.length })), (r) => r.v),
    };
    const median = (l) => { const s = [...l].sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : 0; };
    G.medianOrders = median(active.map((P) => P.n));
    return G;
  }

  /* ---------------- badges ---------------- */
  // fam: badges in the same family show only the highest one earned. pri: how interesting it is (higher shows first).
  const BADGES = [
    ["first-order", "First Order", "bronze", "count", 0, (P) => P.n >= 1, (P) => `First tracked order: ${P.first.store}`],
    ["double-digits", "Double Digits", "silver", "count", 1, (P) => P.n >= 10, (P) => `${P.n} orders`],
    ["quarter-century", "Quarter Century", "gold", "count", 2, (P) => P.n >= 25, (P) => `${P.n} orders`],
    ["half-century", "Half Century", "legendary", "count", 3, (P) => P.n >= 50, (P) => `${P.n} orders`],
    ["four-figures", "Four Figures", "bronze", "value", 1, (P) => P.value >= 1000, () => "$1,000+ in orders"],
    ["high-five", "High Five", "gold", "value", 2, (P) => P.value >= 5000, () => "$5,000+ in orders"],
    ["ten-grand", "Ten Grand Club", "legendary", "value", 3, (P) => P.value >= 10000, () => "$10,000+ in orders"],
    ["heavy-hitter", "Heavy Hitter", "silver", "single", 2, (P) => P.biggest[0].amount >= 500, (P) => `One order of ${money(P.biggest[0].amount)}`],
    ["whale", "The Whale", "gold", "single", 3, (P) => P.biggest[0].amount >= 1000, (P) => `${P.biggest[0].store}, ${money(P.biggest[0].amount)}`],
    ["regular", "Regular", "bronze", "loyal", 2, (P) => P.stores[0].n >= 3, (P) => `${P.stores[0].n} orders at ${P.stores[0].name}`],
    ["vip", "VIP", "gold", "loyal", 3, (P) => P.stores[0].n >= 5, (P) => `${P.stores[0].n} orders at ${P.stores[0].name}`],
    ["store-hopper", "Store Hopper", "bronze", "stores", 1, (P) => P.stores.length >= 5, (P) => `${P.stores.length} stores`],
    ["globetrotter", "Globetrotter", "gold", "stores", 2, (P) => P.stores.length >= 15, (P) => `${P.stores.length} stores`],
    ["never-twice", "Never Twice", "gold", "never", 4, (P) => P.n >= 6 && P.neverTwice, (P) => `${P.n} orders, ${P.n} stores`],
    ["category-collector", "Category Collector", "silver", "cats", 2, (P) => P.categories.length >= 4, (P) => `${P.categories.length} categories`],
    ["six-months", "Six Months Strong", "silver", "months", 2, (P) => P.monthsActive >= 6, (P) => `Orders in ${P.monthsActive} months`],
    ["hat-trick", "Hat Trick", "silver", "burst", 3, (P) => P.bestWeek.n >= 3, (P) => `${P.bestWeek.n} orders in one week`],
    ["double-dip", "Double Dip", "bronze", "burst", 1, (P) => P.doubleDip >= 1, (P) => `${P.doubleDip} day${P.doubleDip > 1 ? "s" : ""} with 2+ orders`],
    ["monthly-habit", "Monthly Habit", "silver", "months", 3, (P) => P.streak.len >= 3, (P) => `${P.streak.len} months in a row`],
    ["all-seasons", "All Seasons", "gold", "seasons", 2, (P) => P.seasons >= 4, () => "Orders in every season"],
    ["weekend-warrior", "Weekend Warrior", "bronze", "weekend", 2, (P) => P.weekend.n >= 5, (P) => `${P.weekend.n} weekend orders`],
    ["black-friday", "Black Friday", "silver", "day-bf", 4, (P) => P.days.blackFriday, () => "Ordered on Black Friday"],
    ["cyber-monday", "Cyber Monday", "silver", "day-cm", 4, (P) => P.days.cyberMonday, () => "Ordered on Cyber Monday"],
    ["holiday-rush", "Holiday Rush", "bronze", "day-h", 2, (P) => P.days.holiday, () => "Ordered Dec 1–24"],
    ["survivor", "Survivor", "silver", "survivor", 3, (P) => P.survivor, (P) => `${P.status.failed} failed, kept going`],
    ["trendsetter", "Trendsetter", "silver", "trend", 4, (P) => P.trend.length >= 1, (P) => `First at ${P.trend[0].store}; ${and(P.trend[0].followers.map((f) => f.name))} ordered there later`],
    ["only-you", "Only You", "bronze", "only", 2, (P, G) => P.stores.some((s) => G.stores.find((g) => g.key === s.key).who.size === 1), (P, G) => { const k = P.stores.filter((s) => G.stores.find((g) => g.key === s.key).who.size === 1).length; return `${k} store${k > 1 ? "s" : ""} nobody else ordered from`; }],
    ["opening-act", "Opening Act", "gold", "open", 4, (P, G, all) => all[0].by === P.name, (P) => `The group's first order: ${P.first.store}`],
    ["closing-time", "Closing Time", "gold", "close", 4, (P, G, all) => G.final && all[all.length - 1].by === P.name, (P) => `The group's last order: ${P.last.store}`],
  ].map(([id, name, tier, fam, pri, test, detail]) => ({ id, name, tier, fam, pri, test, detail }));
  const TIER = { bronze: 1, silver: 2, gold: 3, legendary: 4 };
  const money = (v) => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function badges(byName, G, all) {
    const active = Object.values(byName).filter((P) => P.n);
    const earned = new Map(active.map((P) => [P.name, BADGES.filter((b) => !OFF.badges.includes(b.id) && b.test(P, G, all))]));
    const count = (id) => active.filter((P) => earned.get(P.name).some((b) => b.id === id)).length;
    for (const P of active) {
      const mine = earned.get(P.name).map((b) => ({ id: b.id, name: b.name, tier: b.tier, fam: b.fam, detail: b.detail(P, G, all), holders: count(b.id), of: active.length }));
      // one per family (the highest), then the most interesting and rarest first; at most 6 shown
      const top = new Map();
      for (const b of mine) { const cur = top.get(b.fam); if (!cur || TIER[b.tier] > TIER[cur.tier]) top.set(b.fam, b); }
      const pri = (b) => BADGES.find((x) => x.id === b.id).pri;
      P.badges = { all: mine, shown: [...top.values()].sort((a, b) => (TIER[b.tier] + pri(b) + (1 - b.holders / b.of) * 3) - (TIER[a.tier] + pri(a) + (1 - a.holders / a.of) * 3) || a.name.localeCompare(b.name)).slice(0, 6) };
    }
  }

  /* ---------------- personalities ---------------- */
  // ok: qualifies; s: strength (>= 1 when it qualifies; bigger = fits better). Assigned so people get different ones where possible.
  const PERSONALITIES = [
    { id: "big-spender", title: "The Big Spender", line: "Average order energy: premium.", color: "#111111", ink: "#f4c542", art: "tag",
      ok: (P, G) => P.n >= 3 && P.avg >= 1.25 * G.avg, s: (P, G) => P.avg / (1.25 * G.avg), why: (P, G) => `Your average order was ${money(P.avg)}. The group's: ${money(G.avg)}.` },
    { id: "loyalist", title: "The Loyalist", line: "You found your store and you committed.", color: "#f73929", ink: "#fff6e2", art: "heart",
      ok: (P) => P.favorite && P.favorite.n >= 3 && P.favorite.share >= 0.35, s: (P) => P.favorite.share / 0.35, why: (P) => `${Math.round(P.favorite.share * 100)}% of your orders were at ${P.favorite.stores[0].name}.` },
    { id: "never-twice", title: "Never The Same Store Twice", line: "Commitment issues, but make it retail.", color: "#ff639b", ink: "#111111", art: "logos",
      ok: (P) => P.n >= 6 && P.neverTwice, s: (P) => 1.3 + P.n / 20, why: (P) => `${P.n} orders. ${P.n} different stores.` },
    { id: "explorer", title: "The Explorer", line: "Every checkout is a new adventure.", color: "#33169d", ink: "#e3ff17", art: "map",
      ok: (P) => P.stores.length >= 5 && P.stores.length / P.n >= 0.8, s: (P) => (P.stores.length / P.n) / 0.8, why: (P) => `${P.stores.length} stores across ${P.n} orders.` },
    { id: "frequent-flyer", title: "The Frequent Flyer", line: "Your delivery driver knows your name.", color: "#123ffe", ink: "#e3ff17", art: "boxes",
      ok: (P, G) => G.people >= 3 && P.n >= 1.5 * G.medianOrders && P.monthsActive >= 6, s: (P, G) => P.n / (1.5 * G.medianOrders), why: (P, G) => `${P.n} orders in ${P.monthsActive} different months.` },
    { id: "consistent", title: "The Consistent One", line: "Steady. Reliable. Always something on the way.", color: "#004936", ink: "#e3ff17", art: "punch",
      ok: (P) => P.monthsActive >= 8 && P.streak.len >= 4, s: (P) => P.monthsActive / 8, why: (P) => `Orders in ${P.monthsActive} months, ${P.streak.len} in a row.` },
    { id: "binger", title: "The Binger", line: "When you go, you go all in.", color: "#fa5020", ink: "#fff6e2", art: "boxes",
      ok: (P) => P.n >= 5 && P.best30.n / P.n >= 0.5, s: (P) => (P.best30.n / P.n) / 0.5, why: (P) => `${P.best30.n} of your ${P.n} orders landed within 30 days.` },
    { id: "weekend-warrior", title: "The Weekend Warrior", line: "Saturday is for the cart.", color: "#e3ff17", ink: "#111111", art: "star",
      ok: (P) => P.n >= 4 && P.weekend.share >= 0.6, s: (P) => P.weekend.share / 0.6, why: (P) => `${Math.round(P.weekend.share * 100)}% of your orders were on a weekend.` },
    { id: "specialist", title: "The Specialist", line: "You know exactly what you like.", color: "#740aec", ink: "#fff6e2", art: "bags",
      ok: (P) => P.n >= 4 && P.topCategory && P.topCategory.share >= 0.7, s: (P) => P.topCategory.share / 0.7, why: (P) => `${Math.round(P.topCategory.share * 100)}% ${P.topCategory.list[0].name}.` },
    { id: "trendsetter", title: "The Trendsetter", line: "You found it first. Just saying.", color: "#fff6e2", ink: "#f73929", art: "megaphone",
      ok: (P, G, by) => P.trend.length >= 2 && P.trend.length === Math.max(...Object.values(by).map((Q) => (Q.trend || []).length)), s: (P) => P.trend.length / 2, why: (P) => `First to ${P.trend.length} stores that friends ordered from later.` },
    { id: "copycat", title: "The Copycat", line: "Imitation is the sincerest form of checkout.", color: "#ff639b", ink: "#123ffe", art: "copy",
      ok: (P, G, by) => P.copies.length >= 2 && P.copies.length === Math.max(...Object.values(by).map((Q) => (Q.copies || []).length)), s: (P) => P.copies.length / 2, why: (P) => `${P.copies.length} stores within two weeks of a friend.` },
    { id: "comeback", title: "The Comeback Kid", line: "Quiet on the tracker. Then: back with a bang.", color: "#33169d", ink: "#ff639b", art: "rocket",
      ok: (P) => P.gap && P.gap.days >= 60 && P.gap.after >= 3, s: (P) => P.gap.days / 60, why: (P) => `${P.gap.days} days between tracked orders, then ${P.gap.after} more.` },
    { id: "sniper", title: "The Sniper", line: "Few shots. All of them count.", color: "#111111", ink: "#e3ff17", art: "target",
      ok: (P, G) => P.n <= 5 && P.avg >= G.avg, s: (P, G) => P.avg / G.avg, why: (P, G) => `${P.n} order${P.n > 1 ? "s" : ""}, averaging ${money(P.avg)} (group: ${money(G.avg)}).` },
    { id: "minimalist", title: "The Minimalist", line: "Quality over quantity.", color: "#fff6e2", ink: "#111111", art: "box",
      ok: (P) => P.n <= 3, s: () => 1, why: (P) => `${P.n} order${P.n > 1 ? "s" : ""} on the tracker. Each one deliberate.` },
    { id: "wildcard", title: "The Wildcard", line: "Impossible to categorize. We tried.", color: "#123ffe", ink: "#fff6e2", art: "star",
      ok: () => true, s: () => 0, why: (P) => `${P.n} orders, ${P.stores.length} stores, zero predictable patterns.` },
  ];
  function personalities(byName, G) {
    const active = Object.values(byName).filter((P) => P.n);
    const pairs = [];
    for (const P of active) for (const [i, d] of PERSONALITIES.entries()) if ((d.id === "wildcard" || !OFF.personalities.includes(d.id)) && d.ok(P, G, byName)) pairs.push({ P, d, s: d.s(P, G), i });
    pairs.sort((a, b) => b.s - a.s || a.i - b.i || a.P.name.localeCompare(b.P.name));
    const taken = new Set(), done = new Set();
    for (const x of pairs) if (!done.has(x.P.name) && !taken.has(x.d.id) && x.d.id !== "wildcard") { done.add(x.P.name); taken.add(x.d.id); x.P.personality = pack(x, G); }
    // still without one: an unused one that fits (the Wildcard counts), else share the best fit
    for (const P of active) if (!P.personality) { const x = pairs.find((y) => y.P === P && !taken.has(y.d.id)) || pairs.find((y) => y.P === P && y.d.id !== "wildcard") || pairs.find((y) => y.P === P); taken.add(x.d.id); P.personality = pack(x, G); }
    function pack(x, G) { return { id: x.d.id, title: x.d.title, line: x.d.line, color: x.d.color, ink: x.d.ink, art: x.d.art, why: x.d.why(x.P, G) }; }
  }

  /* ---------------- group awards ---------------- */
  // v: the value compared (higher wins); ok: enough data; proof: the line that proves it. money: hidden with Hide amounts.
  const AWARDS = [
    { id: "still-in-business", title: "The Reason We're Still in Business", kind: "money", pri: 9, money: true, v: (P) => P.value, proof: (P) => `${money(P.value)} across ${P.n} orders` },
    { id: "economy", title: "The Economy Stimulator", kind: "boxes", pri: 8, v: (P) => P.n, proof: (P, G) => `${P.n} orders, ${Math.round(P.n / G.n * 100)}% of the group's` },
    { id: "menace", title: "The Financial Menace", kind: "money", pri: 9, money: true, v: (P) => P.biggest[0].amount, proof: (P) => `${P.biggest[0].store}: ${money(P.biggest[0].amount)} in one go` },
    { id: "heavy-hitter", title: "The Heavy Hitter", kind: "money", pri: 6, money: true, ok: (P) => P.n >= 3, v: (P) => P.avg, proof: (P) => `${money(P.avg)} per order, on average` },
    { id: "penny", title: "The Responsible One", kind: "calm", pri: 5, money: true, ok: (P) => P.n >= 3, v: (P) => -P.avg, proof: (P) => `Lowest average order: ${money(P.avg)}` },
    { id: "habit", title: "Creature of Habit", kind: "store", pri: 7, ok: (P) => P.n >= 4 && P.favorite, v: (P) => P.favorite.share, proof: (P) => `${P.favorite.n} of ${P.n} orders at ${P.favorite.stores[0].name}` },
    { id: "explorer", title: "The Store Explorer", kind: "map", pri: 6, v: (P) => P.stores.length, proof: (P) => `${P.stores.length} different stores` },
    { id: "never-twice", title: "Never The Same Store Twice", kind: "store", pri: 8, threshold: true, ok: (P) => P.n >= 6 && P.neverTwice, v: () => 1, proof: (P) => `${P.n} orders. ${P.n} stores.` },
    { id: "ghost", title: "The Ghost", kind: "calendar", pri: 7, ok: (P) => P.gap && P.gap.days >= 30, v: (P) => P.gap.days, proof: (P) => `${P.gap.days} days between tracked orders` },
    { id: "double-trouble", title: "Double Trouble", kind: "chaos", pri: 7, ok: (P) => P.doubleDip >= 2, v: (P) => P.doubleDip, proof: (P) => `${P.doubleDip} days with two or more orders` },
    { id: "weekend", title: "The Weekend Warrior", kind: "calendar", pri: 5, ok: (P) => P.n >= 4 && P.weekend.share >= 0.5, v: (P) => P.weekend.share, proof: (P) => `${P.weekend.n} of ${P.n} orders on a weekend` },
    { id: "weekday", title: (P) => `${WEEKDAYS[P.favWeekday.days[0]]}'s Problem`, kind: "calendar", pri: 8, ok: (P) => P.favWeekday && P.favWeekday.days.length === 1 && P.favWeekday.share >= 0.5 && P.n >= 6, v: (P) => P.favWeekday.share, proof: (P) => `${P.favWeekday.n} of ${P.n} orders on a ${WEEKDAYS[P.favWeekday.days[0]]}` },
    { id: "binge", title: (P) => `${MONTHS[P.busiest.months[0]]}'s Problem`, kind: "calendar", pri: 7, ok: (P) => P.busiest && P.busiest.months.length === 1 && P.busiest.n / P.n >= 0.5 && P.n >= 5, v: (P) => P.busiest.n / P.n, proof: (P) => `${P.busiest.n} of ${P.n} orders in ${MONTHS[P.busiest.months[0]]}` },
    { id: "trendsetter", title: "The Trendsetter", kind: "megaphone", pri: 8, ok: (P) => P.trend.length >= 1, v: (P) => P.trend.length, proof: (P) => `First to ${P.trend.length} store${P.trend.length > 1 ? "s" : ""} friends ordered from later, like ${P.trend[0].store}` },
    { id: "copycat", title: "The Copycat", kind: "copy", pri: 8, ok: (P) => P.copies.length >= 1, v: (P) => P.copies.length, proof: (P) => `${P.copies[0].store}, ${P.copies[0].days} day${P.copies[0].days === 1 ? "" : "s"} after ${P.copies[0].after}` },
    { id: "universe-no", title: "The Universe Said No", kind: "chaos", pri: 7, ok: (P) => (P.status.failed || 0) >= 1, v: (P) => P.status.failed, proof: (P) => `${P.status.failed} failed order${P.status.failed > 1 ? "s" : ""}${P.survivor ? ". Kept going." : ""}` },
    { id: "speedrunner", title: "Speedrunner", kind: "calm", pri: 5, ok: (P) => P.fulfill && P.fulfill.n >= 3, v: (P) => -P.fulfill.avg, proof: (P) => `Fulfilled in ${Math.round(P.fulfill.avg * 10) / 10} days on average` },
    { id: "patient", title: "The Patient One", kind: "calendar", pri: 5, ok: (P) => P.longestWait && P.longestWait.d >= 10, v: (P) => P.longestWait.d, proof: (P) => `Waited ${P.longestWait.d} days for ${P.longestWait.o.store}` },
    { id: "opening-act", title: "Opening Act", kind: "megaphone", pri: 6, threshold: true, ok: (P, G, all) => all[0].by === P.name, v: () => 1, proof: (P) => `First order of ${P.first.date.slice(0, 4)}: ${P.first.store}, ${short(P.first.date)}` },
    { id: "mvp", title: "Group MVP", kind: "money", pri: 6, ok: (P, G) => G.people >= 3, v: (P, G) => -(["orders", "value", "stores"].reduce((a, k) => a + G.ranks[k].find((r) => r.name === P.name).rank, 0)), proof: (P, G) => `#${G.ranks.orders.find((r) => r.name === P.name).rank} orders · #${G.ranks.value.find((r) => r.name === P.name).rank} value · #${G.ranks.stores.find((r) => r.name === P.name).rank} stores` },
  ];
  const short = (s) => new Date(t(s)).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

  function awards(byName, G, all) {
    const active = Object.values(byName).filter((P) => P.n);
    const out = [];
    if (active.length < 2) return out;
    for (const a of AWARDS) {
      if (OFF.awards.includes(a.id)) continue;
      const ok = active.filter((P) => (a.ok ? a.ok(P, G, all) : true));
      if (!ok.length) continue;
      const winners = a.threshold ? ok : best(ok, (P) => a.v(P, G));
      if (!a.threshold && (winners.length > 2 || (winners.length === active.length && active.length > 1))) continue; // a crowd isn't an award
      const P0 = winners[0];
      out.push({ id: a.id, title: typeof a.title === "function" ? a.title(P0) : a.title, kind: a.kind, pri: a.pri, money: !!a.money,
        winners: winners.map((P) => P.name), proof: winners.length === 1 ? a.proof(P0, G) : winners.map((P) => `${P.name}: ${a.proof(P, G)}`).join(" · ") });
    }
    // Everyone with orders gets at least one true award: if someone has none, the store where nobody out-ordered them.
    for (const P of active) {
      if (out.some((a) => a.winners.includes(P.name))) continue;
      const mine = P.stores.find((s) => { const g = G.stores.find((x) => x.key === s.key); return active.every((Q) => Q === P || (Q.stores.find((q) => q.key === s.key)?.n || 0) < s.n); });
      if (mine && mine.n >= 2 && !OFF.awards.includes("ambassador")) out.push({ id: "ambassador-" + mine.key, title: `The ${mine.name} Ambassador`, kind: "store", pri: 6, money: false, winners: [P.name], store: mine.name,
        proof: `Nobody ordered from ${mine.name} more (${mine.n} order${mine.n > 1 ? "s" : ""})` });
    }
    return out;
  }
  // A person's own award slides: at most two. The most personal first (fewest co-winners), then the funniest
  // (pri), and the second of a different kind where there is one. Nobody gets an award just to fill a slot.
  function awardsFor(name, list) {
    const own = list.filter((a) => a.winners.includes(name)).sort((a, b) => (a.winners.length - b.winners.length) || b.pri - a.pri || a.title.localeCompare(b.title));
    const pick = own.slice(0, 1);
    const second = own.find((a) => !pick.includes(a) && a.kind !== pick[0].kind) || own[1];
    if (second) pick.push(second);
    return pick;
  }

  let OFF = { badges: [], personalities: [], awards: [] };
  function compute(data, year, opt = {}) {
    OFF = { badges: [], personalities: [], awards: [], ...(opt.off || {}) };
    const today = opt.today || new Date().toISOString().slice(0, 10);
    const ctx = { year, categories: data.categories || {}, upNext: data.upNext || {} };
    const all = data.orders.filter((o) => o.date.startsWith(year + "-")).sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
    const byName = {};
    for (const p of data.people) byName[p.name] = person(p.name, all.filter((o) => o.by === p.name), ctx);
    social(all, byName);
    const G = group(all, byName, data.people, ctx);
    G.final = today > `${year}-12-31`;   // the year is over: "last order of the year" can be said
    for (const P of Object.values(byName)) if (P.n) { P.shareN = P.n / G.n; P.shareV = G.value ? P.value / G.value : 0; }
    badges(byName, G, all);
    personalities(byName, G);
    const list = awards(byName, G, all);
    for (const P of Object.values(byName)) P.awards = awardsFor(P.name, list);
    return { year, today, final: G.final, byName, group: G, awards: list, people: data.people.map((p) => p.name) };
  }

  root.WrappedStats = { compute, BADGES, PERSONALITIES, AWARDS, MONTHS, WEEKDAYS };
})(typeof window !== "undefined" ? window : globalThis);

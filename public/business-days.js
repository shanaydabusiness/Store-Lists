// Business days for follow-up reminders: weekends and the main US holidays (when most stores' support is closed)
// don't count. Loaded by the web app (as a plain script) and by the server (imported), so both agree on every date.
// Dates are "YYYY-MM-DD" strings, worked out in UTC so they never shift with time zones.
(function () {
  const pad = (n) => String(n).padStart(2, "0");
  const toIso = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  const fromIso = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const addDays = (s, n) => { const d = fromIso(s); d.setUTCDate(d.getUTCDate() + n); return toIso(d); };

  // nth weekday of a month (n = -1 for the last one); weekday 0 = Sunday
  function nthWeekday(year, month, weekday, n) {
    if (n > 0) {
      const first = new Date(Date.UTC(year, month, 1));
      return toIso(new Date(Date.UTC(year, month, 1 + ((weekday - first.getUTCDay() + 7) % 7) + (n - 1) * 7)));
    }
    const last = new Date(Date.UTC(year, month + 1, 0));
    return toIso(new Date(Date.UTC(year, month, last.getUTCDate() - ((last.getUTCDay() - weekday + 7) % 7))));
  }
  // A fixed-date holiday on a Saturday is observed the Friday before; on a Sunday, the Monday after.
  function observed(year, month, day) {
    const d = new Date(Date.UTC(year, month, day)), wd = d.getUTCDay();
    if (wd === 6) d.setUTCDate(day - 1);
    if (wd === 0) d.setUTCDate(day + 1);
    return toIso(d);
  }
  const cache = {};
  function holidays(year) {
    return (cache[year] ||= new Set([
      observed(year, 0, 1),          // New Year's Day
      nthWeekday(year, 4, 1, -1),    // Memorial Day
      observed(year, 6, 4),          // Independence Day
      nthWeekday(year, 8, 1, 1),     // Labor Day
      nthWeekday(year, 10, 4, 4),    // Thanksgiving
      observed(year, 11, 25),        // Christmas
      observed(year + 1, 0, 1),      // next New Year's, when it's observed on Dec 31
    ]));
  }

  const isBusinessDay = (s) => { const wd = fromIso(s).getUTCDay(); return wd !== 0 && wd !== 6 && !holidays(+s.slice(0, 4)).has(s); };
  function addBusinessDays(s, n) { let d = s; while (n > 0) { d = addDays(d, 1); if (isBusinessDay(d)) n--; } return d; }
  const nextBusinessDay = (s) => addBusinessDays(s, 1);
  // Business days from a (exclusive) to b (inclusive): Wed -> next Mon = 3
  function businessDaysBetween(a, b) { let n = 0; for (let d = a; d < b; ) { d = addDays(d, 1); if (isBusinessDay(d)) n++; } return n; }

  globalThis.BusinessDays = { isBusinessDay, addBusinessDays, nextBusinessDay, businessDaysBetween, holidays };
})();

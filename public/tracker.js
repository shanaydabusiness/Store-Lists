// Order history rules, loaded by the web app (as a plain script) and by the server (imported), so both agree on
// what saving a status does to an order's steps. A step is { s: status, at: when it was saved, in ms }.
(function () {
  const TRACK = ["ordered", "shipped", "delivered"];
  const UNDO_MS = 10 * 60 * 1000;

  // Saving status `to`: keep steps[0..keep], then add a new step if `add`. Normally that's every step plus a new one.
  // Two cases are fixes rather than new steps:
  // - changing back to the step before within 10 minutes (a mis-tap)
  // - stepping back along Ordered → Shipped → Delivered (things don't un-ship), unless an Exchange or other
  //   outcome happened in between
  // The same status again keeps every step (its date or rating may change).
  function plan(steps, to, now) {
    const n = steps.length, last = steps[n - 1];
    if (!last) return { keep: -1, add: true };
    if (last.s === to) return { keep: n - 1, add: false };
    if (n >= 2 && steps[n - 2].s === to && now - last.at < UNDO_MS) return { keep: n - 2, add: false };
    const ti = TRACK.indexOf(to);
    if (ti >= 0 && TRACK.indexOf(last.s) > ti) {
      for (let i = n - 1; i >= 0; i--) {
        const si = TRACK.indexOf(steps[i].s);
        if (si < 0) break;
        if (si === ti) return { keep: i, add: false };
        if (si < ti) return { keep: i, add: true };
      }
    }
    return { keep: n - 1, add: true };
  }

  globalThis.Tracker = { plan, TRACK };
})();

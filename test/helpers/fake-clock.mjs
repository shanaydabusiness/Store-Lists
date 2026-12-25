// For tests and local previews only: makes this Node process believe it is FAKE_NOW (an ISO time), with the clock
// still running from there. Loaded with  node --import ./test/helpers/fake-clock.mjs server/index.js
// Never used by the live site (Railway starts `node server/index.js` without it).
const at = Date.parse(process.env.FAKE_NOW || "");
if (Number.isFinite(at)) {
  const Real = Date, off = at - Real.now();
  class FakeDate extends Real {
    constructor(...a) { if (a.length) super(...a); else super(Real.now() + off); }
    static now() { return Real.now() + off; }
  }
  globalThis.Date = FakeDate;
}

// SEASONS_ON=1: both themes and Store Wrapped switched on, whatever their config files say, so their code stays tested while they're off
// on the site. Only here: the server itself never reads it.
if (process.env.SEASONS_ON === "1") {
  const { SEASONS } = await import("../../server/season-config.js");
  const { WRAPPED } = await import("../../server/wrapped-config.js");
  WRAPPED.enabled = true;
  SEASONS.christmas.enabled = SEASONS.newyear.enabled = true;
}

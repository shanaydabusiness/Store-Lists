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

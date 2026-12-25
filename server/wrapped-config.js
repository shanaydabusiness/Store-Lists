// Store Wrapped: the one place that says whether it's on, for which year, and until when. See WRAPPED.md.
//
// Wrapped is a limited-time event. Outside [activates, expires) the site behaves as if it never existed: the page
// lists none of its files, shows no banner, card or profile row, ignores ?wrapped= links, and the server sends no
// notification. Pages already open close it and remove every trace at the moment it expires (on the server's clock).
// Nothing turns it on again by itself: a new edition needs new dates here, reviewed and deployed on purpose.
export const WRAPPED = {
  enabled: false,              // false: off now, whatever the dates (the quick way to end it early; needs a deploy)
  year: 2026,                  // which year's orders it describes (order dates Jan 1 – Dec 31 of this year)

  // ISO times with their UTC offset. America/Indiana/Indianapolis is UTC-5 in December (Eastern Standard Time).
  activates: "2026-12-01T00:00:00-05:00",   // already passed: on as soon as this is deployed
  expires: "2026-12-26T00:00:00-05:00",     // midnight starting Dec 26 in Indianapolis: all of Dec 25 is included
  timeZone: "America/Indiana/Indianapolis", // used for the notification's hours (and checked against the dates in tests)

  // The one release notification: once per edition, to every device with notifications on.
  notification: {
    enabled: true,
    title: "Your {year} Wrapped is here 🎉",
    body: "Your orders, biggest moments and shopping personality are ready. See how you stack up against the group.",
    fromHour: 10,              // only between these hours (in timeZone), so a late deploy waits for the morning
    untilHour: 21,
    round: 2,                  // each number is sent once; 2026 sent a second one on Dec 19. Back to 1 next year.
    sendNow: true,             // 2026: sent straight away at launch, whatever the hour. Set back to false for next year.
  },

  // Bump when artwork, fonts or the grain texture change, so phones fetch the new files.
  artVersion: "2026.1",

  // The slides, in order. Remove an id to drop that slide for everyone. A slide also skips itself when a person's
  // data can't support it (it's never padded).
  slides: ["intro", "empty", "orders", "receipt", "favorite", "biggest", "punch", "habits", "explorer", "soulmate",
    "badges", "personality", "podium", "awards", "ceremony", "squad", "group", "ondeck", "summary", "closing"],

  // Achievements, personalities and awards to leave out this edition (ids from public/wrapped/stats.js).
  off: { badges: [], personalities: [], awards: [] },
};

const at = (s) => Date.parse(s);

// Is Wrapped on at this moment? (now: a Date or ms)
export function active(now = Date.now(), cfg = WRAPPED) {
  const t = +now;
  return !!cfg.enabled && t >= at(cfg.activates) && t < at(cfg.expires);
}

// What the page needs to know, only while it's on (nothing at all otherwise).
export function forPage(cfg = WRAPPED) {
  return { year: cfg.year, activates: at(cfg.activates), expires: at(cfg.expires), art: cfg.artVersion, slides: cfg.slides, off: cfg.off };
}

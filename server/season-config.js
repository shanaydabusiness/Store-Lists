// Seasonal themes: the one place that says when each theme is on, which edition it is, and when its notifications go
// out. See SEASONS.md.
//
// Every time is decided by the server's clock in America/Indiana/Indianapolis, not by each phone's: the page is told
// these windows (and the server's time), and an open page switches by itself at each boundary. Nothing turns a
// theme on again by itself after it expires: a new edition needs new dates here, reviewed and deployed on purpose.
// (Store Wrapped keeps its own file, wrapped-config.js, and ends at the same moment as Christmas.)
export const SEASONS = {
  timeZone: "America/Indiana/Indianapolis", // UTC-5 for the whole of December and January (no daylight saving change)

  // Christmas: North Pole After Dark (public/xmas/, CHRISTMAS.md).
  christmas: {
    enabled: false,              // false: off now for everyone, whatever a device was set to (needs a deploy)
    activates: "2026-12-01T00:00:00-05:00",
    expires: "2026-12-26T00:00:00-05:00",   // all of Dec 25 included; Wrapped ends at the same moment
  },

  // New Year's: Grand Midnight (public/newyear/).
  newyear: {
    enabled: false,              // false: off now for everyone (needs a deploy)
    year: 2027,                  // the year being counted down to: the countdown, "2027" artwork and greetings say it
    activates: "2026-12-26T00:00:00-05:00",  // the moment Christmas and Wrapped end
    eve: "2026-12-31T00:00:00-05:00",        // from here the date line counts hours, minutes and seconds
    midnight: "2027-01-01T00:00:00-05:00",   // the celebration; then "Happy New Year!"
    welcome: "2027-01-02T00:00:00-05:00",    // then "Welcome to 2027"
    expires: "2027-01-05T00:00:00-05:00",    // back to the regular app; Christmas does not come back

    // Two notifications, to every device with notifications on (whatever kinds it chose). Each is sent at most once
    // to each device, from `at` until the end of that day in Indianapolis (`until`), and never outside it.
    notifications: [
      {
        id: "countdown",
        at: "2026-12-27T10:00:00-05:00",      // a day after the theme starts: it was switched on late on Dec 26
        until: "2026-12-28T00:00:00-05:00",
        title: "🥂 The countdown begins!",
        body: "Christmas is over, but the celebrations aren't. Check out our new look as we count down to 2027.",
        url: "/",
      },
      {
        id: "happy",
        at: "2027-01-01T10:00:00-05:00",
        until: "2027-01-02T00:00:00-05:00",
        title: "🎉 Happy New Year, Squiggas!",
        body: "New year, same questionable financial decisions. Here's to 2027.",
        url: "/?newyear=2027",    // opens the site; plays the celebration only if this device hasn't seen it
      },
    ],
  },
};

const at = (s) => Date.parse(s);

// A short fingerprint of what pages decide by (switches, dates, edition), sent with every /api/state. It changes only
// when this file's seasonal settings change in a deploy, never with the time: an open page whose copy differs reloads
// once, quietly, when nobody is in the middle of anything (so turning a theme off early reaches open pages too).
export function fingerprint(cfg = SEASONS) {
  const pick = (s, keys) => (s ? keys.map((k) => s[k]) : null);
  const text = JSON.stringify([2, cfg.timeZone, pick(cfg.christmas, ["enabled", "activates", "expires"]),
    pick(cfg.newyear, ["enabled", "year", "activates", "eve", "midnight", "welcome", "expires"])]);
  let h = 0x811c9dc5; // FNV-1a
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36);
}

// Is this season on at this moment, by its dates? (now: a Date or ms)
export function inWindow(name, now = Date.now(), cfg = SEASONS) {
  const s = cfg[name], t = +now;
  return !!s?.enabled && t >= at(s.activates) && t < at(s.expires);
}

// Which theme everyone gets right now: New Year's wins over Christmas, so the two never overlap.
export function current(now = Date.now(), cfg = SEASONS) {
  if (inWindow("newyear", now, cfg)) return "newyear";
  if (inWindow("christmas", now, cfg)) return "christmas";
  return null;
}

// What the page needs: the server's time and every window that hasn't ended yet (so an open page can switch on its
// own at the next boundary). Nothing of a season that has expired or is switched off.
export function forPage(now = Date.now(), assets = {}, cfg = SEASONS) {
  const t = +now, out = { now: t, tz: cfg.timeZone, v: fingerprint(cfg) };
  const c = cfg.christmas;
  if (c?.enabled && t < at(c.expires)) out.christmas = { from: at(c.activates), until: at(c.expires) };
  // switched off: off for every device, whatever it chose before (season.js)
  if (c && !c.enabled) out.christmasOff = true;
  // Christmas preferences saved before this moment (e.g. "On all year") no longer count once it has passed
  if (c) out.christmasEnded = at(c.expires);
  const n = cfg.newyear;
  if (n?.enabled && t < at(n.expires)) {
    out.newyear = {
      year: n.year, from: at(n.activates), eve: at(n.eve), midnight: at(n.midnight), welcome: at(n.welcome), until: at(n.expires),
      assets: assets.newyear || {},
    };
  }
  return out;
}

export function pageTag(now, assets, cfg = SEASONS) {
  return `<script type="application/json" id="seasonConfig">${JSON.stringify(forPage(now, assets, cfg)).replace(/</g, "\\u003c")}</script>`;
}

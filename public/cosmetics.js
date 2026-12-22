// Profile cosmetics (Squad Phase 2): the themes, frames and accent colours anyone can pick. Loaded by the web app (as
// a plain script) and by the server (imported), so both agree on what's allowed.
//
// - ids are permanent: they're what a profile row stores. Rename an item's name freely; never change or reuse an id.
// - `from` says who may use an item. Everything today is "everyone". Later additions (an achievement's frame, a
//   limited-edition banner, a seasonal set) get their own `from`, such as "achievement:century-club" or
//   "limited:christmas-2026", and the server's mayUse() is where those rules go. Items nobody may use yet aren't
//   listed anywhere in the app: there are no locked or greyed-out items.
// - Theme artwork is drawn in public/themes.js, keyed by these ids.
(function () {
  const EVERYONE = "everyone";
  const THEMES = [
    ["midnight", "Midnight", "Deep navy and a quiet sky", "#8fb0ff"],
    ["carbon", "Carbon", "Black, graphite and machined edges", "#d4d4d8"],
    ["aurora", "Aurora", "Northern lights over still mountains", "#3ee6c1"],
    ["sunset", "Sunset", "Orange, pink and violet hills", "#ff8a5b"],
    ["ocean", "Ocean", "Sunlight through deep blue water", "#38bdf8"],
    ["emerald", "Emerald", "Cut green facets with gold edges", "#34d399"],
    ["royal", "Royal", "Violet light on an ornate hall", "#b18cff"],
    ["crimson", "Crimson", "Dark red, black and rising embers", "#ff4d5e"],
    ["glacier", "Glacier", "Ice blue shards and silver light", "#a8dcff"],
    ["monochrome", "Monochrome", "Minimal black and white", "#f5f5f5"],
    ["champagne", "Champagne", "Black with metallic gold deco", "#e6c27a"],
    ["cyber", "Cyber", "Electric blue grid and neon", "#22d3ee"],
  ].map(([id, name, line, accent]) => ({ id, name, line, accent, from: EVERYONE }));
  const FRAMES = [
    ["none", "No frame"], ["default", "Default"], ["silver", "Minimal silver"], ["gold", "Metallic gold"], ["neon", "Neon"],
    ["chrome", "Chrome"], ["carbon", "Carbon"], ["aurora", "Aurora"], ["holo", "Holographic"],
  ].map(([id, name]) => ({ id, name, from: EVERYONE }));
  const ACCENTS = [
    ["blue", "Blue", "#0a84ff"], ["sky", "Sky", "#40c8e0"], ["teal", "Teal", "#30d5c8"], ["green", "Green", "#30d158"],
    ["yellow", "Yellow", "#ffd60a"], ["orange", "Orange", "#ff9f0a"], ["red", "Red", "#ff453a"], ["pink", "Pink", "#ff375f"],
    ["purple", "Purple", "#bf5af2"], ["indigo", "Indigo", "#7d5cff"], ["silver", "Silver", "#c7c7cc"], ["gold", "Gold", "#e6c27a"],
  ].map(([id, name, hex]) => ({ id, name, hex, from: EVERYONE }));

  const LIMITS = { display: 24, pronouns: 16, bio: 120 };
  // Saved images: cropped and shrunk on the device first; the server checks all of this again.
  const IMAGES = {
    picture: { w: 512, h: 512, maxBytes: 300 * 1024 },
    banner: { w: 1500, h: 500, maxBytes: 600 * 1024 },
    sourceMaxBytes: 25 * 1024 * 1024, // the photo picked on the phone, before it's cropped
  };
  const DEFAULT_FRAME = "default";

  const byId = (list) => Object.fromEntries(list.map((x) => [x.id, x]));
  const T = byId(THEMES), F = byId(FRAMES), A = byId(ACCENTS);
  // Who may use an item. Only "everyone" exists today; new kinds of `from` are decided here (and on the server).
  const mayUse = (item /* , person */) => !!item && item.from === EVERYONE;

  // Display names: a name nobody else is called. The comparison ignores case, spaces, dots and lookalike letters,
  // so "Ab ram", "ABRAM" and "Аbram" (with a Cyrillic А) all count as Abram.
  const LOOKALIKE = { "а": "a", "е": "e", "о": "o", "р": "p", "с": "c", "у": "y", "х": "x", "і": "i", "ј": "j", "ѕ": "s", "ԁ": "d", "ɡ": "g", "ⅼ": "l", "ı": "i", "0": "o", "1": "l" };
  const nameKey = (s) => String(s || "").normalize("NFKC").toLowerCase().replace(/[\s\p{P}\p{S}\p{M}\p{C}]/gu, "")
    .replace(/./gu, (c) => LOOKALIKE[c] || c);
  // Typed text: one line, no control or invisible characters, single spaces, trimmed, at most `max` characters
  const clean = (s, max) => [...String(s ?? "").normalize("NFC").replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/g, " ")
    .replace(/\s+/g, " ").trim()].slice(0, max).join("").trim();

  const api = { THEMES, FRAMES, ACCENTS, LIMITS, IMAGES, DEFAULT_FRAME, theme: (id) => T[id] || null, frame: (id) => F[id] || null,
    accent: (id) => A[id] || null, mayUse, nameKey, clean };
  if (typeof module === "object" && module.exports) module.exports = api;
  globalThis.Cosmetics = api;
})();

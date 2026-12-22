// One-time announcements: a notification about something new in the app, sent once to every device with
// notifications on. Separate from the seasonal notifications (season-config.js): own keys, own switch, own log line.
// See RELEASE-2.0.md.
//
// Nothing here goes out by itself. An announcement is sent only when all of these are true:
//   - `enabled: true` here, deployed on purpose;
//   - it's the live site (Railway's production environment), and ANNOUNCE_PUSH isn't "off";
//   - it's between `at` and `until` (Indianapolis time), and never outside that window.
// Each device gets it at most once (push_deliveries, key "announce:<id>"), whatever restarts or redeploys happen.
export const ANNOUNCEMENTS = {
  timeZone: "America/Indiana/Indianapolis",
  list: [
    {
      id: "store_lists_2_0",
      enabled: false,                         // prepared for review: NOT scheduled. Turn on only once 2.0 is live.
      at: "2026-12-30T18:00:00-05:00",        // proposed: 6 PM on release day, after the release has been checked
      until: "2026-12-31T00:00:00-05:00",     // that evening only; a device that turns notifications on later doesn't get it
      title: "Store Lists 2.0 is here 🎉",
      body: "Meet the Squad. Customize your profile, choose a banner, equip a frame and explore everyone's new profiles.",
      url: "/?view=squad",                    // opens the Squad page
    },
  ],
};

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
      // Approved wording. Stays false in the 2.0 release itself. It's switched on by a separate one-line change
      // only once 2.0 is approved, deployed and checked (RELEASE-2.0.md). If 2.0 slips past Dec 30, the window
      // has passed and it never goes out, so it can't advertise something that isn't there.
      enabled: false,
      at: "2026-12-30T18:00:00-05:00",        // 6 PM on release day
      until: "2026-12-31T00:00:00-05:00",     // that evening only; a device that turns notifications on later doesn't get it
      title: "Store Lists 2.0 is here 🎉",
      body: "The biggest update yet. Meet the Squad, customize your profile, choose your banner and make it yours.",
      url: "/?view=squad",                    // opens the Squad page
    },
  ],
};

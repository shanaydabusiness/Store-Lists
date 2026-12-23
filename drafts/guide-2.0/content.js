/* ============================================================================================
   THE SQUIGGAS: GETTING STARTED — all guide content lives in this file.
   To update the guide, edit the lists below (see MAINTAINING.md). Nothing else needs to change.

   A step:  { s: "screenshot name", h: [indexes of highlighted areas], t: "one short instruction" }
            h[0] is the thing to tap (tapping it in the guide goes to the next step).
            n: true numbers every highlight (1, 2, 3...) instead of pointing at one.
            il: "illustration name" instead of s, for phone screens we can't screenshot (iPhone menus).
            crop: [top%, bottom%] to show only part of a tall screenshot (otherwise automatic).
   A topic: { id, cat, title, sum (one line), k (extra search words), mode, steps, after (optional note) }
            mode: "current" = only the guide for today's site, "invite" = only the invitation-only preview,
            left out = both.
   live: false keeps a topic, tip or category out of the guide entirely (for features not released yet).
   ============================================================================================ */
window.GUIDE = {
  updated: "December 30, 2026",
  storeUrl: "https://www.thesquiggas.store",
  changelogUrl: "https://claude.ai/artifact/9mLZkTaL1DJCMs4NrJztEJ",
  guideUrl: "https://claude.ai/artifact/88tGJqYKGkAZCKPcM3saLb",  // used by "Copy link to this guide"

  // PREVIEW: true shows the switch between the two guides below. Set false before sharing.
  // LIVE_MODE: which guide people get. "invite" from December 27, 2026 on: editing a profile needs a sign-in.
  PREVIEW: false,
  LIVE_MODE: "invite",

  cats: [
    { id: "start", title: "Getting started", sum: "Install it, tell it who you are, get notifications", icon: "spark", g: "#0a84ff,#7d5cff" },
    { id: "access", title: "Your invitation and sign-in", sum: "Joining, remembered devices and signing out", icon: "key", g: "#7d5cff,#ec5f8f", mode: "invite" },
    { id: "orders", title: "Orders", sum: "Add, update, follow up and delete orders", icon: "bag", g: "#0a84ff,#5ac8fa" },
    { id: "stores", title: "Stores", sum: "Browse, search and add stores", icon: "store", g: "#30d158,#0a84ff" },
    { id: "next", title: "Up Next", sum: "Plan what you're ordering next", icon: "list", g: "#ff9f0a,#ff375f" },
    { id: "squad", title: "Squad and profiles", sum: "Everyone's profiles, and making yours your own", icon: "person", g: "#bf5af2,#0a84ff" },
    { id: "people", title: "Stats", sum: "Top shopper, totals and the group's numbers", icon: "spark", g: "#bf5af2,#ff375f" },
    { id: "find", title: "Search, filters and getting around", sum: "Find any order, fast", icon: "search", g: "#5e5ce6,#0a84ff" },
    // Hidden until each one is released (live: false). Fill in topics with cat: "<id>" and flip to true.
    { id: "achievements", title: "Achievements", sum: "", icon: "spark", g: "#ffd60a,#ff9f0a", live: false },
    { id: "reactions", title: "Order reactions", sum: "", icon: "spark", g: "#ff375f,#ff9f0a", live: false },
    { id: "milestones", title: "Group milestones", sum: "", icon: "spark", g: "#30d158,#ffd60a", live: false },
    { id: "recaps", title: "Monthly recaps", sum: "", icon: "spark", g: "#0a84ff,#30d158", live: false },
    { id: "social", title: "More social features", sum: "", icon: "person", g: "#ec5f8f,#7d5cff", live: false },
  ],

  topics: [
    /* ---------------- Getting started ---------------- */
    { id: "open-site", cat: "start", title: "Opening the website", sum: "Where it lives and what you'll see first", k: "url link address browser safari",
      steps: [
        { s: "home-me", h: [], t: "Go to thesquiggas.store in Safari (or any browser). There's no app to download and no account to make." },
        { s: "home-me", h: [1], t: "You land on Orders. On a phone, Orders, Stores, Up Next and Squad are in the dock at the bottom. On a computer they're along the top." },
        { s: "home-me", h: [5], t: "The cards up top are the group's totals. Everyone's orders are listed under them, newest first." },
      ] },
    { id: "install-iphone", cat: "start", title: "Add it to your iPhone Home Screen", sum: "Makes it a real app icon. Needed for notifications", k: "install home screen app icon pwa web app safari share",
      steps: [
        { il: "ios-bar", h: [0, 1], t: "Open thesquiggas.store in Safari. Tap Share. Don't see it? Tap ••• next to the address bar first." },
        { il: "ios-menu", h: [0], t: "Tap Share." },
        { il: "ios-sheet", h: [0], t: "Scroll down and tap Add to Home Screen. If it's not listed, tap View More." },
        { il: "ios-add", h: [0, 1], t: "Leave Open as Web App on and tap Add." },
        { il: "ios-home", h: [0], t: "Open Store Lists from the new icon. Use this icon from now on." },
      ],
      after: "Your iPhone needs iOS 16.4 or newer for notifications, and they only work from the Home Screen icon." },
    { id: "install-other", cat: "start", title: "Installing on Android or a computer", sum: "Optional: it works fine in the browser", k: "android chrome install desktop mac windows edge",
      steps: [
        { il: "android", h: [0], t: "Android: open the site in Chrome, tap ⋮ (top right), then Install app or Add to Home screen." },
        { s: "home-me", h: [], t: "Computer: just use it in Chrome, Safari or Edge. Chrome and Edge can also install it from the icon at the end of the address bar." },
      ],
      after: "On Android and computers, notifications work straight from the browser. No install needed." },
    { id: "logo-menu", cat: "start", title: "The logo opens your settings", sum: "Who you are and your notifications live here", k: "settings menu logo top left",
      steps: [
        { s: "home-me", h: [0], t: "Tap the logo in the top left any time." },
        { s: "settings", h: [0], t: "The top shows who this device belongs to." },
        { s: "settings", h: [1], t: "Choose what you want to hear about, then turn notifications on." },
      ] },
    { id: "who-am-i", cat: "start", title: "Tell it who you are", sum: "One tap, once per device", k: "name identity who is using this device pick yourself", mode: "current",
      steps: [
        { s: "who-ask", h: [1], t: "The first time you save something, it asks who's using this device. Tap your name." },
        { s: "settings", h: [0], t: "Picked the wrong one? Tap the logo and tap yourself." },
      ],
      after: "This way your own changes don't show up in your Updates or send you notifications. The Home Screen app asks once more, since it keeps its own memory." },
    { id: "notifications", cat: "start", title: "Turn on notifications", sum: "Hear about new orders and status changes", k: "notifications alerts push bell turn on allow",
      steps: [
        { s: "home", h: [5], t: "On your phone, a card on Orders asks to turn them on. Tap Turn on. (Or tap the logo any time.)" },
        { s: "settings", h: [1], t: "Pick what you want. Shipped and Delivered start off, so you're not buzzed for every package." },
        { s: "settings-on", h: [2], t: "Tap Turn on notifications." },
        { il: "ios-allow", h: [0], t: "Your phone asks for permission. Tap Allow." },
      ],
      after: "Then tap Send a test in the same place to check it works. Your own changes never notify you, and each one waits about a minute in case of a quick fix." },
    { id: "notification-permissions", cat: "start", title: "Notification permissions, explained", sum: "Why your phone might say no", k: "blocked denied permission not allowed",
      steps: [
        { s: "settings-ios", h: [1], t: "On iPhone in Safari, it tells you to add it to your Home Screen first. iPhones only allow notifications from Home Screen apps." },
        { s: "settings-blocked", h: [0], t: "Tapped Don't Allow? Go to your iPhone's Settings › Notifications › Store Lists and turn on Allow Notifications." },
        { s: "settings", h: [1], t: "Each phone or computer has its own switches. Set them up on every device you use." },
      ] },
    { id: "navigation", cat: "start", title: "Getting around", sum: "The dock, and the buttons up top", k: "navigation tabs menu sections plus dock bottom bar squad",
      steps: [
        { s: "q-dock", h: [0, 1, 2, 3, 4], n: true, t: "On a phone, the dock at the bottom has 1 Orders, 2 Stores, 3 + for a new order, 4 Up Next and 5 Squad. Tap to switch." },
        { s: "q-dock", h: [5], t: "It stays put while you scroll, and steps aside while you type." },
        { s: "home-me", h: [3], t: "This shows what everyone else changed since you last looked." },
        { s: "home-me", h: [4], t: "Follow up shows reminders you've set to chase a store." },
      ],
      after: "On a computer or iPad the same sections sit along the top, with New Order on the right. Switching back to a section keeps your place in it." },
    { id: "changelog", cat: "start", title: "See what's new", sum: "Every update, with pictures", k: "changelog updates release notes new features",
      steps: [
        { il: "changelog", h: [0], t: "New features get a short What's New page with pictures. Open it from the link below, or from this guide's home page." },
      ],
      link: "changelog" },

    /* ---------------- Invitation and sign-in (Phase 1B preview) ---------------- */
    { id: "invite-get", cat: "access", mode: "invite", title: "Your personal invitation", sum: "A link made just for you", k: "invite link join",
      steps: [
        { s: "b-invite", h: [2], t: "Preston sends you a link (in Messages, Discord or wherever). Open it. It should say your name." },
      ],
      after: "It's only for you. It works once and lasts 7 days. Don't forward it." },
    { id: "invite-join", cat: "access", mode: "invite", title: "Join as yourself", sum: "One tap, no password", k: "join accept sign in",
      steps: [
        { s: "b-invite", h: [0], t: "Check it's your name, then tap Join as (your name)." },
        { s: "b-invite", h: [3], t: "Not your name? Don't tap Join. Let Preston know." },
        { s: "b-welcome", h: [0], t: "You're in. This phone stays signed in: no password, no account." },
      ] },
    { id: "remembered", cat: "access", mode: "invite", title: "Remembered devices", sum: "Why you never have to log in", k: "stay signed in cookie remembered",
      steps: [
        { s: "b-settings", h: [0], t: "Tap the logo to see who you're signed in as on this device." },
        { s: "b-devices", h: [1], t: "Your devices lists every phone and computer you're signed in on, and when each was last used." },
      ],
      after: "A device stays signed in as long as you keep using it. Clearing Safari's website data, Private Browsing or a new phone means signing in again." },
    { id: "invite-homescreen", cat: "access", mode: "invite", title: "Signing in the iPhone Home Screen app", sum: "It needs a 6-digit code", k: "home screen app code pair iphone",
      steps: [
        { s: "b-welcome", h: [2], t: "Joined in Safari on an iPhone? You'll see a 6-digit code for the Home Screen app." },
        { il: "ios-home", h: [0], t: "Add the site to your Home Screen if you haven't, then open the new icon." },
        { s: "b-private", h: [2, 3], t: "Type the code and tap Sign in. It works once, for 10 minutes." },
      ],
      after: "The Home Screen app keeps its own sign-in, separate from Safari. That's why it needs the code." },
    { id: "add-device", cat: "access", mode: "invite", title: "Signing in on another device", sum: "Use a code from a phone that's already in", k: "pair code another device computer laptop",
      steps: [
        { s: "b-settings", h: [1], t: "On a device where you're signed in, tap the logo, then Add a device." },
        { s: "b-code", h: [2], t: "It shows a 6-digit code. It works once, for 10 minutes." },
        { s: "b-private", h: [2, 3], t: "On the new device, open the site, type the code and tap Sign in." },
      ] },
    { id: "my-devices", cat: "access", mode: "invite", title: "Managing your devices", sum: "See and sign out your own devices", k: "devices list manage sign out",
      steps: [
        { s: "b-settings", h: [2], t: "Tap the logo, then Your devices." },
        { s: "b-devices", h: [2], t: "Tap Sign out next to any device you don't use any more. Its notifications stop too." },
      ] },
    { id: "sign-out", cat: "access", mode: "invite", title: "Signing out", sum: "One device, or everywhere", k: "log out sign out everywhere",
      steps: [
        { s: "b-devices", h: [2], t: "Sign out just one device here." },
        { s: "b-devices", h: [3], t: "Sign out everywhere signs out every device, this one too. To get back in, you'll need a new invitation." },
      ],
      after: "With more than one device you'll also see Sign out everywhere else, which keeps this one signed in." },
    { id: "invite-expired", cat: "access", mode: "invite", title: "Expired or used invitations", sum: "What it says and what to do", k: "expired used cancelled link not working",
      steps: [
        { s: "b-used", h: [0], t: "An old, used or cancelled link says it can't be used, and why." },
        { s: "b-used", h: [1], t: "Already signed in on another device? Use a code from it instead." },
      ],
      after: "Expired links say: This invitation has expired. Ask the store owner for a new one." },
    { id: "invite-replace", cat: "access", mode: "invite", title: "Getting a new invitation", sum: "Just ask Preston", k: "replacement new link resend",
      steps: [
        { s: "b-invite", h: [0], t: "Ask Preston for a new link. It works the same way: open it and tap Join." },
      ] },
    { id: "new-phone", cat: "access", mode: "invite", title: "Got a new phone?", sum: "Two easy ways back in", k: "new phone lost phone upgrade switch",
      steps: [
        { s: "b-code", h: [2], t: "Still have the old phone (or a signed-in computer)? Tap the logo › Add a device there and type the code on the new phone." },
        { s: "b-devices", h: [2], t: "Lost the old one? Sign it out from another of your devices, or ask Preston to. Then ask for a new invitation." },
      ],
      after: "Your orders live on the site, not your phone, so nothing is lost." },
    { id: "private-mode", cat: "access", mode: "invite", title: "When the site goes private", sum: "What changes for you", k: "private require sign in locked",
      steps: [
        { s: "b-private", h: [0], t: "Anyone who isn't signed in only sees This store is private." },
        { s: "home-me", h: [], t: "Signed in? Nothing changes. Everything works exactly like before, and notifications keep coming to your signed-in devices." },
      ],
      after: "This isn't switched on yet. Until it is, the site works for everyone just like today, so join whenever it suits you." },

    /* ---------------- Orders ---------------- */
    { id: "new-order", cat: "orders", title: "Add a new order", sum: "Takes about ten seconds", k: "create add log order plus new",
      steps: [
        { s: "home-me", h: [2], t: "Tap + (in the middle of the dock on a phone, top right on a computer)." },
        { s: "new-empty", h: [0], t: "Type how much it was." },
        { s: "new-filled", h: [1], t: "Type the store. Store names pop up as you type." },
        { s: "new-filled", h: [3], t: "Check it's under the right person." },
        { s: "new-filled", h: [4], t: "Pick where it's at. Usually Ordered." },
        { s: "new-filled", h: [5], t: "Tap Add Order. That's it." },
      ] },
    { id: "order-fields", cat: "orders", title: "What each field means", sum: "Amount, store, date, person, status", k: "fields form amount store date ordered by status",
      steps: [
        { s: "new-filled", h: [0, 1, 2, 3, 4], n: true, t: "1 Amount: the total you paid. 2 Store: any name works, even ones not on the list. 3 Date: when you ordered (today unless you change it). 4 Ordered by: whose order it is. 5 Status: where it's at." },
      ] },
    { id: "for-someone", cat: "orders", title: "Add an order for someone else", sum: "Pick their name in Ordered by", k: "someone else friend another person on behalf",
      steps: [
        { s: "new-filled", h: [3], t: "In a new order, tap Ordered by." },
        { s: "new-by", h: [2], t: "Pick who it's for." },
        { s: "new-by-picked", h: [1], t: "Save. It counts toward their totals and profile, not yours." },
      ] },
    { id: "edit-order", cat: "orders", title: "Edit an order", sum: "Fix the amount, store, date or person", k: "edit change fix mistake",
      steps: [
        { s: "rows", h: [4], t: "Tap any order to open it." },
        { s: "edit", h: [6], t: "Change whatever you need and tap Save." },
      ] },
    { id: "update-status", cat: "orders", title: "Update an order's status", sum: "Shipped, Delivered and more", k: "status update shipped delivered progress",
      steps: [
        { s: "rows", h: [4], t: "Tap the order." },
        { s: "edit", h: [1], t: "Tap the next step. Here it's Shipped, so tap Delivered." },
        { s: "edit-delivered", h: [1], t: "It asks which day it happened. Today, unless you change it." },
        { s: "edit-delivered", h: [3], t: "Tap Save." },
      ] },
    { id: "statuses", cat: "orders", title: "What each status means", sum: "Ordered to Fulfilled", k: "status meaning ordered shipped delivered exchange fulfilled failed",
      steps: [
        { s: "edit", h: [1, 2], n: true, t: "1 The usual path: Ordered (placed), Shipped (on its way), Delivered (it arrived). 2 Everything else: Exchange (sent back for something different), Fulfilled (all sorted, done), Failed (didn't work out)." },
      ],
      after: "Ordered, Shipped and Exchange count as still waiting. If one sits for 7 days with no change, its owner gets a nudge." },
    { id: "timeline", cat: "orders", title: "The order timeline", sum: "How many days each step took", k: "tracker timeline days bubbles history steps",
      steps: [
        { s: "tracker", h: [0], t: "Open an order to see its tracker: each step, its date, and the days between them." },
        { s: "rows", h: [3], t: "On the list, the bubbles say the same thing: 1d 2d means 1 day to ship, then 2 more to arrive." },
      ],
      after: "A ⇄ mark means it was exchanged at some point. Tapped the wrong status? Going back a step, or changing it again within 10 minutes, counts as a fix, not a new step." },
    { id: "dates", cat: "orders", title: "Recording dates", sum: "Order date, plus a date for each step", k: "date when day calendar",
      steps: [
        { s: "new-filled", h: [2], t: "Date is when you ordered. It starts as today." },
        { s: "edit-delivered", h: [1], t: "Every status after Ordered gets its own date, like Delivered on. It can't be before the step before it." },
      ] },
    { id: "ratings", cat: "orders", title: "Rate how it went", sum: "Stars for Exchange, Fulfilled and Failed", k: "rating stars review",
      steps: [
        { s: "edit-rated", h: [0], t: "Set an order to Exchange, Fulfilled or Failed." },
        { s: "edit-rated", h: [2], t: "Tap the stars: how well did the store handle it? Tap the same star again to clear it." },
      ],
      after: "Ratings show on the order and add up to each store's average rating." },
    { id: "follow-up", cat: "orders", title: "Follow-ups and reminders", sum: "Get reminded to chase a store", k: "follow up reminder remind alarm clock chase",
      steps: [
        { s: "fu-button", h: [0], t: "Open an order and tap the clock next to Save." },
        { s: "fu-sheet", h: [0], t: "Pick how many business days to wait (weekends and holidays are skipped)." },
        { s: "fu-sheet", h: [1], t: "It reminds you at 9 AM. Add up to 4 times a day if you want." },
        { s: "fu-sheet", h: [3], t: "Say what it's about." },
        { s: "fu-sheet", h: [4], t: "Pick who gets reminded. Only their phone buzzes." },
        { s: "fu-sheet", h: [5], t: "Tap Set reminder." },
        { s: "fu-list", h: [1], t: "Follow up on Orders lists them all. Tap ✓ once you've reached out." },
      ],
      after: "The clock only shows on saved orders that are Ordered, Shipped or Delivered. If it's not marked done, there's one more nudge the next business day. Overdue ones turn into a red strip on Orders." },
    { id: "exchanges", cat: "orders", title: "Exchanges", sum: "Sent something back for something else", k: "exchange swap return size",
      steps: [
        { s: "edit", h: [2], t: "Sending it back for a different size or item? Set the order to Exchange." },
        { s: "filter-menu", h: [2], t: "Ever exchanged finds every order that was exchanged at some point, whatever it says now." },
      ],
      after: "After it's sorted, set it to Fulfilled. The ⇄ mark stays so you can tell it was exchanged." },
    { id: "delete-order", cat: "orders", title: "Delete an order", sum: "And undo it straight away", k: "delete remove trash undo",
      steps: [
        { s: "delete-btn", h: [0], t: "Open the order and tap Delete." },
        { s: "delete-confirm", h: [0], t: "Tap Delete again to confirm." },
        { s: "undo", h: [1], t: "Changed your mind? Tap Undo. You've got 10 seconds." },
      ] },
    { id: "restore-order", cat: "orders", title: "Bring back a deleted order", sum: "Recently Deleted keeps them 30 days", k: "restore recently deleted trash recover undo",
      steps: [
        { s: "trash-link", h: [0], t: "Scroll to the very bottom of Orders and tap Recently Deleted." },
        { s: "trash", h: [1], t: "Tap Restore. It comes back with its steps, rating and follow-up." },
      ],
      after: "Nobody gets a notification when you restore. After 30 days a deleted order is gone for good." },

    /* ---------------- Stores ---------------- */
    { id: "browse-stores", cat: "stores", title: "Browse the stores", sum: "Every store, by category", k: "stores list browse where to shop",
      steps: [
        { s: "stores", h: [0], t: "Tap Stores (in the dock on a phone)." },
        { s: "stores", h: [5], t: "Stores are grouped by category, most-ordered first. Tap Show all for the rest." },
        { s: "stores", h: [4], t: "A colored ring means someone ordered there in the last 30 days." },
      ] },
    { id: "search-stores", cat: "stores", title: "Search for a store", sum: "Type part of a name", k: "find store search",
      steps: [
        { s: "stores-search", h: [0], t: "Type part of a name in Find a store." },
      ] },
    { id: "store-category", cat: "stores", title: "Jump to a category", sum: "Clothing, shoes, tech...", k: "category filter type",
      steps: [
        { s: "stores", h: [1], t: "Tap a category." },
        { s: "stores-cat", h: [0], t: "It jumps right to it." },
      ] },
    { id: "store-website", cat: "stores", title: "Open a store's website", sum: "Straight from its page", k: "website link shop online",
      steps: [
        { s: "stores-search", h: [1], t: "Tap a store." },
        { s: "store-tnf", h: [3], t: "Tap the website button to open their site." },
      ] },
    { id: "add-store", cat: "stores", title: "Add a store", sum: "Anyone can add one", k: "add new store category website",
      steps: [
        { s: "stores", h: [3], t: "On Stores, tap the Stores button." },
        { s: "store-manager", h: [1], t: "Type the store's name." },
        { s: "store-manager", h: [2], t: "Pick its category." },
        { s: "store-manager", h: [3], t: "Add its website, like gap.com. That's where the logo comes from." },
        { s: "store-manager", h: [4], t: "Tap Add." },
      ],
      after: "Tap any store in that same list to rename it, move it or fix its website." },
    { id: "store-logo", cat: "stores", title: "Tap a store logo on an order", sum: "Opens that store's page", k: "logo icon store page tap",
      steps: [
        { s: "rows", h: [0], t: "Tap the store's logo on any order." },
        { s: "store", h: [2], t: "You get every order from that store. Tap one to open it." },
        { s: "store", h: [3], t: "New order starts one with the store already filled in." },
      ] },
    { id: "store-stats", cat: "stores", title: "Store stats", sum: "Total, speed and rating per store", k: "store statistics resolution rating total",
      steps: [
        { s: "store", h: [1], t: "Total value: everything ordered from it, and by how many people. Avg. resolution: days from ordering to done. Avg. rating: the stars it's earned." },
      ] },
    { id: "budgets", cat: "stores", title: "Store budgets", sum: "Set a spending cap for a store", k: "budget limit cap spend",
      steps: [
        { s: "plan", h: [2], t: "Budgets live on Up Next. Open a store on a list and tap Edit (or Set budget)." },
        { s: "budget", h: [0], t: "Type the amount and tap Save. The bar shows what's left." },
      ],
      after: "A budget belongs to the store, so it shows on everyone's list for that store." },

    /* ---------------- Up Next ---------------- */
    { id: "upnext-what", cat: "next", title: "What Up Next is for", sum: "The group's \"about to order\" lists", k: "up next plan wishlist planned",
      steps: [
        { s: "upnext", h: [0], t: "Tap Up Next (in the dock on a phone)." },
        { s: "upnext", h: [1], t: "Everyone gets a card with the stores they're planning to order from. Everyone can see every list." },
      ] },
    { id: "plan-order", cat: "next", title: "Plan an order", sum: "Add stores to your list", k: "plan add store list",
      steps: [
        { s: "upnext", h: [3], t: "Type a store under your name and press return. Commas add several at once." },
        { s: "upnext-typing", h: [1], t: "Matching stores pop up as you type. Tap one." },
      ] },
    { id: "plan-items", cat: "next", title: "Add items, links, prices and photos", sum: "All optional", k: "items product link price photo screenshot details",
      steps: [
        { s: "upnext", h: [2], t: "Tap a store on a list." },
        { s: "plan", h: [5], t: "Tap Add item." },
        { s: "item", h: [1], t: "Paste a product link. It tries to fill in the name, price and photo for you." },
        { s: "item", h: [0], t: "Or add a photo or paste a screenshot." },
        { s: "item", h: [2, 3, 4], n: true, t: "1 What it is. 2 Size or color. 3 Price." },
        { s: "item", h: [5], t: "Tap Add to List." },
      ] },
    { id: "shared-plans", cat: "next", title: "Shared plans", sum: "Add to a friend's list too", k: "shared friends together group",
      steps: [
        { s: "upnext", h: [1], t: "Every card has its own Add stores box, so you can add to a friend's list too." },
      ],
      after: "Additions show up in everyone's Updates." },
    { id: "manage-plan", cat: "next", title: "Edit and manage a plan", sum: "Change items, open links, remove stores", k: "edit manage remove item",
      steps: [
        { s: "plan", h: [3], t: "Tap an item to change or delete it." },
        { s: "plan", h: [4], t: "Tap the arrow to open the product page." },
        { s: "plan", h: [7], t: "Remove takes the store (and its items) off the list." },
      ] },
    { id: "plan-to-order", cat: "next", title: "Turn a plan into an order", sum: "Mark as ordered", k: "convert ordered mark move to orders",
      steps: [
        { s: "plan", h: [6], t: "Ordered it? Tap Mark as ordered." },
        { s: "plan-ordered", h: [0], t: "The amount starts as your items' total. Change it to what you actually paid." },
        { s: "plan-ordered", h: [3], t: "Tap Add Order. It moves from Up Next to Orders." },
      ] },

    /* ---------------- Squad and profiles ---------------- */
    { id: "squad-home", cat: "squad", title: "The Squad page", sum: "Everyone in one place", k: "squad members friends group people page dock",
      steps: [
        { s: "q-squad", h: [0], t: "Tap Squad in the dock (on a computer, Squad is up top)." },
        { s: "q-squad", h: [1], t: "Your own card is first, with Edit and View profile." },
        { s: "q-members", h: [1], t: "Then everyone else, with their banner, picture and how many orders they've added." },
      ] },
    { id: "open-profile", cat: "squad", title: "Open someone's profile", sum: "Tap their card, or their name", k: "profile avatar person friend open view",
      steps: [
        { s: "q-members", h: [0], t: "On Squad, tap anyone's card." },
        { s: "q-profile", h: [1], t: "Their profile opens: banner, picture, name, pronouns if they added them, and bio." },
        { s: "q-profile", h: [0], t: "Tap ‹ Squad, or swipe back, to return to where you were." },
      ],
      after: "You can also tap someone's name in an open order, on Top shopper or on their Up Next card. Other people's profiles are look-only: only they can change theirs." },
    { id: "personal-stats", cat: "squad", title: "What a profile shows", sum: "Rankings, records and stats", k: "stats statistics spent average deliver fulfill rank records favorite stores exchanges failed",
      steps: [
        { s: "q-profile", h: [2], t: "Their rank this month and all time, and where they shop most." },
        { s: "q-profile", h: [4], t: "Overview: their records (biggest order, busiest month, stores, last order), favorite stores and latest orders." },
        { s: "q-stats", h: [0], t: "Statistics: total spent, orders, days to deliver and to fulfill (compared with everyone), exchanges and failed orders." },
      ],
      after: "Someone with no orders yet gets a fresh profile that fills in as they add them." },
    { id: "order-history", cat: "squad", title: "See someone's orders", sum: "Every order, month by month", k: "history my orders personal search",
      steps: [
        { s: "q-orders", h: [0], t: "Tap Orders on a profile for everything they've ordered, by month." },
        { s: "q-orders", h: [1], t: "Search their orders, or tap Filter in Orders to see them in the full list with all its filters." },
        { s: "q-orders", h: [2], t: "Tap an order to open it, just like on Orders." },
      ] },
    { id: "edit-profile", cat: "squad", title: "Edit your profile", sum: "See it before you save it", k: "edit customize personalize name bio pronouns display name",
      steps: [
        { s: "q-squad", h: [2], t: "On Squad, tap Edit on your card (or Edit profile on your own profile)." },
        { s: "q-edit", h: [3], t: "The top shows exactly how it'll look. Squad card shows your card on Squad instead." },
        { s: "q-edit", h: [4], t: "Jump to About, Picture, Banner, Frame or Colour." },
        { s: "q-about", h: [0], t: "Display name: what Squad and your profile call you. Leave it empty to use your account name." },
        { s: "q-about", h: [1, 2], n: true, t: "1 Pronouns, if you want them. 2 A short bio." },
        { s: "q-about", h: [3], t: "Tap Save. Everyone sees it on their next visit." },
      ],
      after: "Orders, Updates and filters always keep your account name. Hold Hold to compare to see your profile as it was." },
    { id: "profile-picture", cat: "squad", title: "Your profile picture", sum: "Use your own photo", k: "photo picture avatar upload crop zoom camera remove initials",
      steps: [
        { s: "q-edit", h: [5], t: "In Edit profile, tap your picture." },
        { s: "q-crop", h: [0], t: "Pick a photo, then drag to move it and pinch to zoom." },
        { s: "q-crop", h: [1], t: "Or zoom with the slider. Previews show it on your profile, your Squad card and the order sheet." },
        { s: "q-crop", h: [2], t: "Tap Done, then Save." },
      ],
      after: "Photos up to 25 MB work. It's shrunk on your phone before it's sent, and its location details are removed. Tap your picture again to move it, replace it, or remove it and go back to your initials." },
    { id: "profile-banner", cat: "squad", title: "Your banner", sum: "Your own photo, or a theme", k: "banner header cover background photo upload crop",
      steps: [
        { s: "q-edit", h: [6], t: "In Edit profile, tap the banner." },
        { s: "q-themes", h: [0], t: "Upload a banner to use your own photo. Drag and zoom it the same way." },
      ],
      after: "Phones show the whole banner. Computers show the strip between the dashed lines, so keep the important part there." },
    { id: "themes", cat: "squad", title: "Themes", sum: "12 ready-made banners", k: "theme banner midnight carbon aurora sunset ocean emerald royal crimson glacier monochrome champagne cyber",
      steps: [
        { s: "q-themes", h: [1], t: "Or pick a theme. Each sets a banner and a colour that goes with it." },
        { s: "q-themes", h: [2], t: "Tap one to try it. Nothing changes for anyone else until you Save." },
      ],
      after: "Every theme, frame and colour is free for everyone." },
    { id: "frames", cat: "squad", title: "Frames", sum: "A ring around your picture", k: "frame border ring avatar gold silver neon chrome carbon aurora holographic",
      steps: [
        { s: "q-frames", h: [0], t: "Under Frame, pick one of 8 frames." },
        { s: "q-frames", h: [2], t: "Or No frame." },
      ] },
    { id: "colours", cat: "squad", title: "Your colour", sum: "Tints your profile and card", k: "colour color accent tint match theme",
      steps: [
        { s: "q-colours", h: [0], t: "Your colour tints your profile, its tabs and your Squad card." },
        { s: "q-colours", h: [1], t: "Theme matches it to your theme." },
      ],
      after: "Reset to default, under the colours, takes everything back to your colours and initials. Nothing changes until you Save." },
    { id: "unsaved", cat: "squad", title: "Leaving without saving", sum: "It asks first", k: "cancel discard unsaved changes back",
      steps: [
        { s: "q-discard", h: [0], t: "Cancel, or going back, with changes you haven't saved asks first." },
        { s: "q-discard", h: [2], t: "Keep editing to stay, or Discard to leave your profile as it was." },
      ],
      after: "If saving fails (say, a weak signal), it tells you and keeps your changes, so you can try again." },
    { id: "profile-guest", cat: "squad", mode: "invite", title: "Editing needs a sign-in", sum: "Everyone can look; you edit yours", k: "sign in edit profile not signed in guest locked paused",
      steps: [
        { s: "q-guest", h: [0], t: "On a device that isn't signed in, you can see everyone, but not edit." },
        { s: "b-invite", h: [0], t: "Sign in once with the invitation link from Preston, or with a code from a device that's signed in." },
      ],
      after: "Only you can change your profile. Preston can remove a picture, banner or bio if it ever needs it." },

    /* ---------------- Stats ---------------- */
    { id: "stat-cards", cat: "people", title: "The four cards on Orders", sum: "The group's numbers at a glance", k: "cards stats total on the way top shopper fulfill",
      steps: [
        { s: "home-me", h: [6, 7, 8, 9], n: true, t: "1 Total value: every order added up, plus this month. 2 On the way: orders still waiting. 3 Top shopper: who's spent most this month. 4 Avg time to fulfill: days from ordered to Fulfilled." },
      ] },
    { id: "tap-cards", cat: "people", title: "Tap a card for more", sum: "Every card opens a breakdown", k: "tap card details breakdown",
      steps: [
        { s: "home-me", h: [6], t: "Tap any of the four cards." },
        { s: "stat-total", h: [0], t: "Total value shows every month. Tap a month..." },
        { s: "stat-total-month", h: [1], t: "...to see who spent what that month." },
      ] },
    { id: "monthly-alltime", cat: "people", title: "This month vs. all time", sum: "Step through months", k: "month all time compare arrows",
      steps: [
        { s: "stat-top", h: [3], t: "In Top shopper, the arrows step through months. All time shows everything." },
      ] },
    { id: "top-shopper", cat: "people", title: "Top Shopper", sum: "Who's spent the most", k: "top shopper ranking leaderboard",
      steps: [
        { s: "home-me", h: [8], t: "Tap the Top shopper card." },
        { s: "stat-top", h: [2], t: "Everyone's ranked by what they spent. Tap a name to see their orders." },
        { s: "stat-top", h: [4], t: "View profile opens their full profile." },
      ],
      after: "Early in a month, before anyone's ordered, it shows all time instead." },
    { id: "total-value", cat: "people", title: "Total Value", sum: "Everything, added up", k: "total value money spent sum",
      steps: [
        { s: "home-me", h: [6], t: "The big number is every order ever added. Underneath: just this month." },
        { s: "stat-total", h: [0], t: "Tap it for a month-by-month list." },
      ] },
    { id: "speed-stats", cat: "people", title: "Delivery and fulfillment stats", sum: "What's waiting and what's slow", k: "delivery speed fulfill waiting on the way slowest",
      steps: [
        { s: "stat-open", h: [1], t: "On the way lists orders still waiting, longest wait first, with the days so far." },
        { s: "stat-fulfill", h: [5], t: "Avg time to fulfill shows each store's average, slowest first. Tap a store to open it." },
      ] },

    /* ---------------- Search, filters, navigation ---------------- */
    { id: "find-order", cat: "find", title: "Find an older order", sum: "Search, filter or scroll", k: "find old order previous search",
      steps: [
        { s: "toolbar", h: [6], t: "Type a store or a person in the search box on Orders." },
        { s: "search", h: [1], t: "It shows how many orders match, and their total." },
      ],
      after: "Orders are grouped by month, newest first, so you can also just scroll." },
    { id: "search-store-person", cat: "find", title: "Search by store or person", sum: "One box does both", k: "search name person store",
      steps: [
        { s: "search", h: [0], t: "Type a store name..." },
        { s: "search-person", h: [0], t: "...or someone's name." },
      ] },
    { id: "filters", cat: "find", title: "Use filters", sum: "Status, person, category and date", k: "filter status person category date",
      steps: [
        { s: "toolbar", h: [1, 2, 3, 4], n: true, t: "Filter by 1 status, 2 person, 3 store category or 4 date." },
        { s: "filter-menu", h: [1], t: "Pick one. Open it again to add more." },
        { s: "filter-on", h: [1], t: "You'll see how many orders match." },
      ] },
    { id: "sort", cat: "find", title: "Sort orders", sum: "Newest, oldest, highest or lowest", k: "sort order highest lowest oldest",
      steps: [
        { s: "toolbar", h: [5], t: "Tap Newest." },
        { s: "sort-menu", h: [1], t: "Pick how to sort. Highest and lowest show one list instead of months." },
      ] },
    { id: "clear-filters", cat: "find", title: "Clear filters", sum: "Back to everything", k: "clear reset filters",
      steps: [
        { s: "filter-on", h: [2], t: "Tap Clear filters." },
      ],
      after: "Filters also reset when you switch to Stores or Up Next." },
    { id: "updates", cat: "find", title: "Updates", sum: "What everyone else changed", k: "updates activity feed new pulse indicator",
      steps: [
        { s: "pills", h: [0], t: "This button shows up when there's something new, with a count." },
        { s: "updates", h: [0], t: "New orders, status changes, new stores and Up Next additions. Tap one to jump to it." },
      ],
      after: "Closing it marks everything as seen. Your own changes never show here." },
    { id: "find-settings", cat: "find", title: "Find the settings", sum: "It's the logo", k: "settings preferences options",
      steps: [
        { s: "home-me", h: [0], t: "Tap the logo in the top left." },
      ] },
  ],

  // "Things you might not know": every one checked against the app
  tips: [
    { title: "Tap a store's logo", t: "Tap the logo on any order to see every order from that store.", s: "rows", h: [0], go: "store-logo" },
    { title: "Tap a name", t: "Tap someone's name in an open order, Top shopper or their Up Next card to open their profile.", s: "q-members", h: [0], go: "open-profile" },
    { title: "Hold to compare", t: "In Edit profile, hold Hold to compare to see your profile before your changes.", s: "q-edit", h: [3], go: "edit-profile" },
    { title: "Every card opens", t: "Tap any of the four cards on Orders for the full breakdown.", s: "home-me", h: [5], go: "tap-cards" },
    { title: "Months are tappable", t: "In Total value, tap a month to see who spent what.", s: "stat-total", h: [0], go: "tap-cards" },
    { title: "Profiles go month by month", t: "Orders on a profile lists theirs by month, with its own search.", s: "q-orders", h: [0], go: "order-history" },
    { title: "Day bubbles", t: "1d 2d on an order means 1 day to ship, then 2 to arrive.", s: "rows", h: [3], go: "timeline" },
    { title: "Ever exchanged", t: "The Status filter can find every order that was exchanged at some point.", s: "filter-menu", h: [2], go: "exchanges" },
    { title: "Commas add several", t: "On Up Next, type Nike, Zara, Gap and press return to add all three.", s: "upnext-typing", h: [0], go: "plan-order" },
    { title: "Paste a link", t: "Paste a product link into an item and it fills in the name, price and photo.", s: "item", h: [1], go: "plan-items" },
    { title: "Plans become orders", t: "Mark as ordered moves a plan to Orders with the total filled in.", s: "plan", h: [6], go: "plan-to-order" },
    { title: "Undo for 10 seconds", t: "Deleted something by accident? Tap Undo right away.", s: "undo", h: [1], go: "delete-order" },
    { title: "30-day safety net", t: "Recently Deleted, at the very bottom of Orders, keeps deleted orders for 30 days.", s: "trash-link", h: [0], go: "restore-order" },
    { title: "What's newly added", t: "The New chip on Stores lists stores added in the last 30 days.", s: "stores", h: [1], go: "browse-stores" },
    { title: "Shortcuts from a store", t: "A store's page has New order with the store already filled in.", s: "store", h: [3], go: "store-logo" },
    { title: "Tap the star to clear it", t: "Tap the same star again to remove a rating.", s: "edit-rated", h: [2], go: "ratings" },
    { title: "Notifications open the order", t: "Tapping a notification takes you straight to that order or store.", s: "settings", h: [1], go: "notifications" },
    { title: "Keyboard shortcuts", t: "On a computer, press N for a new order and / to search.", s: "toolbar", h: [6], go: "find-order" },
    { title: "Oops, wrong status", t: "Going back a step, or changing it within 10 minutes, counts as a fix, not a new step.", s: "tracker", h: [0], go: "timeline" },
  ],

  faq: [
    { q: "How do I install the app?", a: "On iPhone: open the site in Safari, tap Share (or ••• then Share), then Add to Home Screen. On Android: Chrome's ⋮ menu, then Install app.", go: "install-iphone" },
    { q: "Why am I not getting notifications?", a: "Check these: on iPhone, open it from the Home Screen icon (iOS 16.4 or newer). Tap the logo and make sure they're on for this device and the right switches are on. Check your phone's Settings › Notifications › Store Lists. Your own changes never notify you. Then tap Send a test.", go: "notification-permissions" },
    { q: "Why doesn't it know who I am?", mode: "current", a: "There's no sign-in yet: each device just remembers the name you picked. The Home Screen app and Safari remember separately, and clearing Safari's data forgets it. Tap the logo and tap yourself.", go: "who-am-i" },
    { q: "Why doesn't it know who I am?", mode: "invite", a: "This device isn't signed in. Open your invitation link, or get a 6-digit code from a device that's signed in (logo › Add a device). The Home Screen app signs in separately from Safari.", go: "add-device" },
    { q: "How do I switch to a new phone?", mode: "current", a: "Your orders are on the site, not your phone. On the new phone, open the site, add it to your Home Screen, tap the logo, pick yourself and turn notifications back on.", go: "logo-menu" },
    { q: "How do I switch to a new phone?", mode: "invite", a: "Old phone still signed in? Tap the logo › Add a device there and enter the code on the new one. Otherwise ask Preston for a new invitation.", go: "new-phone" },
    { q: "How do I find an older order?", a: "Search for the store or person on Orders, use the filters, or just scroll: orders are grouped by month.", go: "find-order" },
    { q: "What happens if I delete an order?", a: "It disappears everywhere right away, but you can Undo for 10 seconds, and it stays in Recently Deleted (bottom of Orders) for 30 days.", go: "restore-order" },
    { q: "Why is a store's logo missing?", a: "Logos come from the store's website. With no website saved, or a site without a good icon, you get a letter instead. Add the website: Stores › Stores button › tap the store. (A store's page also has Add website.)", go: "add-store" },
    { q: "Can I add an order for someone else?", a: "Yes. Tap Ordered by in the order and pick their name. It counts toward their totals.", go: "for-someone" },
    { q: "Who can see my orders?", a: "Everyone in the group. All orders, stores and Up Next lists are shared." },
    { q: "Why can't I edit my profile?", mode: "invite", a: "This device isn't signed in. Open your invitation link, or get a 6-digit code from a device that's signed in (logo › Add a device). A paused account can't edit until it's turned back on.", go: "profile-guest" },
    { q: "Will my orders show my new name?", a: "No. Orders, Updates and filters always use your account name. Your display name is for Squad and your profile.", go: "edit-profile" },
    { q: "What's a stuck order?", a: "One still Ordered, Shipped or Exchange after 7 days with no change. Its owner gets a notification (turn it off under Stuck orders in the logo menu).", go: "statuses" },
    { q: "What do I do if something isn't working?", a: "Close the app and open it again, and check your connection. Still broken? Screenshot it and send it to Preston with what you were doing." },
  ],

  // The recommended two-minute sequence. A step: { title, t, s/il, h, go (topic for "Show me more") }
  quick: {
    current: [
      { title: "Welcome to The Squiggas", t: "This is where we log every order, check out stores and plan what's next. Here's the two-minute tour.", s: "home-me", h: [] },
      { title: "Tell it who you are", t: "The first time you save something, tap your name. (Or tap the logo any time.)", s: "who-ask", h: [1], go: "who-am-i" },
      { title: "Add it to your Home Screen", t: "In Safari, tap Share, then Add to Home Screen. Then open it from the new icon.", il: "ios-sheet", h: [0], go: "install-iphone" },
      { title: "Turn on notifications", t: "Tap the logo, pick what you want, then tap Turn on notifications and Allow.", s: "settings-on", h: [2], go: "notifications" },
      { title: "Add an order", t: "Tap +, type the amount and store, and tap Add Order.", s: "new-filled", h: [5], go: "new-order" },
      { title: "Update an order", t: "Tap an order, tap its new status, and Save.", s: "edit", h: [1], go: "update-status" },
      { title: "Stores", t: "Tap a store's logo on any order to see every order from it.", s: "rows", h: [0], go: "store-logo" },
      { title: "Meet the Squad", t: "Tap Squad in the dock to see everyone's profiles. Tap Edit on yours to make it your own.", s: "q-squad", h: [0], go: "squad-home" },
      { title: "You're ready to go", t: "That's everything you need. Come back here any time you're stuck.", done: true },
    ],
    invite: [
      { title: "Welcome to The Squiggas", t: "This is where we log every order, check out stores and plan what's next. Here's the two-minute tour.", s: "home-me", h: [] },
      { title: "Accept your invitation", t: "Open the link Preston sent you, check it's your name, and tap Join.", s: "b-invite", h: [0], go: "invite-join" },
      { title: "Add it to your Home Screen", t: "In Safari, tap Share, then Add to Home Screen. Open the new icon and enter the 6-digit code.", s: "b-welcome", h: [2], go: "invite-homescreen" },
      { title: "Turn on notifications", t: "Tap the logo, pick what you want, then tap Turn on notifications and Allow.", s: "settings-on", h: [2], go: "notifications" },
      { title: "Add an order", t: "Tap +, type the amount and store, and tap Add Order.", s: "new-filled", h: [5], go: "new-order" },
      { title: "Update an order", t: "Tap an order, tap its new status, and Save.", s: "edit", h: [1], go: "update-status" },
      { title: "Stores", t: "Tap a store's logo on any order to see every order from it.", s: "rows", h: [0], go: "store-logo" },
      { title: "Meet the Squad", t: "Tap Squad in the dock to see everyone's profiles. Tap Edit on yours to make it your own.", s: "q-squad", h: [0], go: "squad-home" },
      { title: "You're ready to go", t: "That's everything you need. Come back here any time you're stuck.", done: true },
    ],
  },
};

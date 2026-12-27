// Store Lists service worker: shows push notifications and opens the app when one is tapped.
// It doesn't cache anything, so the app always loads fresh from the server.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || "Store Lists", {
    body: d.body || "",
    icon: d.icon || "/icon-192.png",
    tag: d.tag,
    renotify: Boolean(d.tag),
    data: { url: d.url || "/" },
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || "/", self.location.origin).href;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const win = wins.find((w) => new URL(w.url).origin === self.location.origin);
    if (win) { await win.focus(); win.postMessage({ type: "open", url }); }
    else await self.clients.openWindow(url);
  })());
});

// The browser replaced this device's subscription: make a new one and keep the same choices.
self.addEventListener("pushsubscriptionchange", (e) => {
  e.waitUntil((async () => {
    const { key } = await (await fetch("/api/push/key")).json();
    const raw = atob(key.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - key.length % 4) % 4));
    const sub = await self.registration.pushManager.subscribe({
      userVisibleOnly: true, applicationServerKey: Uint8Array.from(raw, (c) => c.charCodeAt(0)),
    });
    const old = e.oldSubscription?.endpoint;
    const prefs = old ? await (await fetch("/api/push/subscription/find", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: old }),
    })).json() : {};
    await fetch("/api/push/subscription", {
      method: "PUT", headers: { "content-type": "application/json" },
      body: JSON.stringify({ subscription: sub.toJSON(), oldEndpoint: old, person: prefs.person, events: prefs.events }),
    });
  })());
});

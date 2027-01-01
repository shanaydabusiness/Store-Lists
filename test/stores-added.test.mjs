// Notifications for stores added in a batch (server/push.js). Throwaway database; the push service is a stand-in, so
// nothing is really sent.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import webpush from "web-push";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-stores-"));
process.env.PGLITE_DIR = dir; process.env.SEED = "demo";
delete process.env.DATABASE_URL;
const { query, migrate, close } = await import("../server/db.js");
const push = await import("../server/push.js");
const sent = [];
webpush.sendNotification = async (s, body) => { sent.push({ to: s.endpoint.split("/").pop(), ...JSON.parse(body) }); return { statusCode: 201 }; };
after(async () => { await close?.(); fs.rmSync(dir, { recursive: true, force: true }); });

before(async () => {
  await migrate();
  for (const [who, events] of [["wants", "{store}"], ["other", "{failed}"]]) {
    await query("insert into push_subs (endpoint, p256dh, auth, events) values ($1, 'k', 'a', $2)", [`https://fcm.googleapis.com/fcm/send/${who}`, events]);
  }
});
const stores = [{ id: 901, name: "Rhode", category: "Beauty & Wellness" }, { id: 902, name: "Anker", category: "Electronics & Tech" }];

test("a batch sends one notification for all of them, to devices that want new stores", async () => {
  sent.length = 0; push.storesAdded(stores, null); await push.flush();
  assert.deepEqual(sent.map((m) => [m.to, m.title]), [["wants", "✨ 2 new stores"]]);
});

test("with each: one notification per store, to every device", async () => {
  sent.length = 0; push.storesAdded(stores, null, { each: true }); await push.flush();
  assert.deepEqual(sent.map((m) => `${m.to} ${m.title}`).sort(),
    ["other ✨ New store: Anker", "other ✨ New store: Rhode", "wants ✨ New store: Anker", "wants ✨ New store: Rhode"]);
  assert.equal(new Set(sent.map((m) => m.tag)).size, 2, "separate tags, so they don't replace each other");
});

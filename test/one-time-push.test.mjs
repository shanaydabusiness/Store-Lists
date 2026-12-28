// The one-time line on the owner's North Face "Failed" notification (server/push.js). Throwaway database; the push
// service is a stand-in, so nothing is really sent.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import webpush from "web-push";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-onetime-"));
process.env.PGLITE_DIR = dir; process.env.SEED = "demo";
delete process.env.DATABASE_URL;
const { query, migrate, close } = await import("../server/db.js");
const push = await import("../server/push.js");
const sent = [];
webpush.sendNotification = async (s, body) => { sent.push({ to: s.endpoint.split("/").pop(), ...JSON.parse(body) }); return { statusCode: 201 }; };
after(async () => { await close?.(); fs.rmSync(dir, { recursive: true, force: true }); });

const order = (o) => ({ id: 12, store: "The North Face", amount: 397.89, status: "failed", person: "Maya", ...o });
const change = async (o, from = "delivered") => { sent.length = 0; push.orderChanged({ status: from }, order(o), "Maya"); await push.flush(); return sent; };

before(async () => {
  await migrate();
  const { rows } = await query("select name from people where role = 'owner'");
  if (rows[0]?.name !== "Maya") { await query("update people set role = 'member'"); await query("insert into people (name, bg, fg, role) values ('Maya', 'x', 'x', 'owner') on conflict (name) do update set role = 'owner'"); }
  for (const [who, events] of [["Maya", "{failed}"], ["Theo", "{failed}"], ["Jules", "{new}"]])
    await query("insert into push_subs (endpoint, p256dh, auth, person, events) values ($1, 'k', 'a', $2, $3)", [`https://fcm.googleapis.com/${who}`, who, events]);
});

test("only the owner's North Face order going to Failed uses it", async () => {
  for (const o of [{ person: "Theo" }, { store: "Zara" }, { status: "credited" }]) {
    for (const m of await change(o)) assert.doesNotMatch(m.body, /400/);
  }
  assert.equal(await push.oneTimeLine({ type: "status", order: order() }, Date.parse("2027-01-05T00:00:00-05:00")), null, "not after its window");
});

test("it goes to everyone but the owner's own devices, once, and later ones are back to normal", { skip: Date.now() >= Date.parse("2027-01-05T00:00:00-05:00") }, async () => {
  const first = await change({});
  assert.deepEqual(first.map((m) => m.to).sort(), ["Jules", "Theo"]);
  for (const m of first) { assert.equal(m.title, "❌ The North Face: Failed"); assert.equal(m.body, "Maya's order · $397.89\nshouldn't be over $400"); }
  const second = await change({ id: 13 });
  assert.deepEqual(second.map((m) => m.to), ["Theo"]);
  assert.equal(second[0].body, "Maya's order · $397.89");
});

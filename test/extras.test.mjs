// Extras through the real server: on until switched off, per person; nothing about them reaches anyone who has them off;
// a package on its own is only its owner's; tags are shared. Throwaway database with made-up people (SEED=demo).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-extras-"));
let p, base, carrier, asked = [];
const call = async (who, method, url, body) => {
  const r = await fetch(base + url, { method, headers: { ...(who ? { "x-person": who } : {}), ...(body ? { "content-type": "application/json" } : {}) }, body: body && JSON.stringify(body) });
  return { status: r.status, json: await r.json() };
};
const state = async (who) => (await call(who, "GET", "/api/state")).json;
const extras = async (who) => (await state(who)).extras;

before(async () => {
  carrier = http.createServer((q, r) => { let b = ""; q.on("data", (c) => (b += c)).on("end", () => {
    asked.push([q.method, q.url, b, q.headers.authorization]); r.setHeader("content-type", "application/json");
    if (b.includes("QUOTA")) { r.statusCode = 403; return r.end(JSON.stringify({ errors: [{ code: "quota_limit_reached", message: "No" }] })); }
    r.end(JSON.stringify({ data: { trackings: [{ tracker: { trackerId: "t" }, shipment: { statusMilestone: "in_transit" }, events: [{ status: "Picked up", occurrenceDatetime: "2026-12-20T10:00:00", statusMilestone: "in_transit", courierCode: "ups" }] }] } }));
  }); });
  await new Promise((ok) => carrier.listen(0, "127.0.0.1", ok));
  const port = await new Promise((ok, no) => { const s = net.createServer().once("error", no).listen(0, "127.0.0.1", () => { const n = s.address().port; s.close(() => ok(n)); }); });
  base = `http://127.0.0.1:${port}`;
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== "DATABASE_URL" && k !== "PRIVATE_ACCESS" && !k.startsWith("RAILWAY_")));
  p = spawn(process.execPath, ["server/index.js"], { cwd: root, stdio: ["ignore", "pipe", "pipe"],
    env: { ...env, PGLITE_DIR: dir, PORT: String(port), SEED: "demo", SEASON_PUSH: "off", WRAPPED_PUSH: "off", SHIP24_API_KEY: "test-key", TRACKING_URL: `http://127.0.0.1:${carrier.address().port}` } });
  let log = "";
  await new Promise((ok, no) => {
    const t = setTimeout(() => no(new Error("server didn't start:\n" + log)), 60000);
    const on = (d) => { log += d; if (log.includes("running on")) { clearTimeout(t); ok(); } };
    p.stdout.on("data", on); p.stderr.on("data", on);
    p.once("exit", (c) => { clearTimeout(t); no(new Error(`server exited (${c}):\n` + log)); });
  });
});
after(async () => {
  if (p && p.exitCode === null) { const gone = new Promise((r) => p.once("exit", r)); p.kill("SIGKILL"); await gone; }
  carrier?.close(); fs.rmSync(dir, { recursive: true, force: true });
});

test("on for everyone to begin with, off only for the person who switches it off", async () => {
  const off = { packages: false, tags: false, returns: false };
  const which = async (who) => { const { packages, tags, returns } = await extras(who); return { packages, tags, returns }; }, all = { packages: true, tags: true, returns: true };
  assert.deepEqual(await which("Maya"), all); assert.deepEqual(await which("Theo"), all);
  assert.deepEqual(await extras(null), off, "a device where nobody is picked yet: nothing");
  assert.deepEqual((await call("Maya", "PUT", "/api/extras", { returns: false })).json, { ...all, returns: false });
  assert.deepEqual(await which("Theo"), all);
  // the checks below start from both having everything off
  for (const who of ["Maya", "Theo"]) await call(who, "PUT", "/api/extras", off);
  assert.deepEqual(await extras("Maya"), off);
  assert.deepEqual((await call("Maya", "PUT", "/api/extras", { tags: true })).json, { ...off, tags: true });
  assert.deepEqual((await call("Maya", "PUT", "/api/extras", { packages: true })).json, { ...off, packages: true, tags: true });
  assert.deepEqual(await extras("Theo"), off);
  assert.equal((await call(null, "PUT", "/api/extras", { tags: true })).status, 400);
  assert.equal((await call("Nobody", "PUT", "/api/extras", { tags: true })).status, 400);
});

test("tags: shared by everyone who has them on, invisible to the rest", async () => {
  const before = await state("Theo");
  const { tagList } = await extras("Maya");
  assert.deepEqual(tagList.map((t) => t.name), ["Contacted", "Following up", "Awaiting reply", "In limbo", "Refund pending"]);
  const order = before.orders[0].id;
  assert.equal((await call("Maya", "PUT", `/api/orders/${order}/tags/${tagList[3].id}`)).status, 200);
  assert.equal((await call("Maya", "PUT", `/api/orders/${order}/tags/${tagList[3].id}`)).status, 200, "twice is fine");
  assert.equal((await call("Maya", "PUT", `/api/orders/999999/tags/${tagList[3].id}`)).status, 404);
  assert.deepEqual(await state("Theo"), before, "someone without Tags gets exactly what they got before");
  await call("Theo", "PUT", "/api/extras", { tags: true });
  assert.deepEqual((await extras("Theo")).tagged.map((t) => [t.order, t.tag]), [[order, tagList[3].id]]);
  await call("Maya", "DELETE", `/api/orders/${order}`); assert.equal((await extras("Maya")).tagged.length, 0, "a deleted order's tags hide with it");
  await call("Maya", "POST", `/api/orders/${order}/restore`); assert.equal((await extras("Maya")).tagged.length, 1);
});

test("return deadlines: counted from delivery, remembered for the store, and only for people who have them on", async () => {
  await call("Maya", "PUT", "/api/extras", { returns: true });
  const make = async (status, on, store = "Example Outfitters") => (await call("Maya", "POST", "/api/orders", { store, amount: 20, date: "2026-12-01", status, on, by: "Jules" })).json.id;
  const save = (oid, status, on) => call("Maya", "PATCH", `/api/orders/${oid}`, { store: "Example Outfitters", amount: 20, date: "2026-12-01", status, on, by: "Jules" });
  const of = async (oid, who = "Maya") => (await extras(who)).returnBy?.find((r) => r.order === oid);
  const put = (oid, b) => call("Maya", "PUT", `/api/orders/${oid}/return`, b);
  const a = await make("delivered", "2026-12-10"), b = await make("shipped", "2026-12-05");
  assert.equal(await of(a), undefined);
  assert.equal((await put(a, { days: 31 })).status, 400);
  assert.equal((await put(a, { days: 30 })).status, 200);
  assert.deepEqual(await of(a), { order: a, by: "Maya", day: "2027-01-09", days: 30 });
  assert.equal((await extras("Theo")).returnBy, undefined);
  await save(a, "delivered", "2026-12-12"); assert.equal((await of(a)).day, "2027-01-11", "follows a corrected delivery day");
  await save(b, "delivered", "2026-12-15"); assert.deepEqual(await of(b), { order: b, by: "Jules", day: "2027-01-14", days: 30 }, "the store's next order starts with the same one");
  await put(b, { day: "2027-01-20" }); assert.deepEqual(await of(b), { order: b, by: "Jules", day: "2027-01-20" });
  await save(b, "delivered", "2026-12-16"); assert.equal((await of(b)).day, "2027-01-20", "a day picked by hand stays");
  assert.equal((await put(b, { day: "2026-11-01" })).status, 400);
  await put(b, { sent: true }); assert.match((await of(b)).sent, /^\d{4}-/); await put(b, { sent: false }); assert.equal((await of(b)).sent, undefined);
  assert.equal((await call("Maya", "DELETE", `/api/orders/${a}/return`)).status, 200); assert.equal(await of(a), undefined);
  assert.equal(await of(await make("delivered", "2026-12-18")), undefined, "removed: not started for the next one");
});

test("return window picked before it arrives: the countdown starts on delivery, for who picked it", async () => {
  const store = "Early Goods", make = async (status, on) => (await call("Maya", "POST", "/api/orders", { store, amount: 20, date: "2026-12-01", status, on, by: "Jules" })).json.id;
  const save = (oid, status, on) => call("Maya", "PATCH", `/api/orders/${oid}`, { store, amount: 20, date: "2026-12-01", status, on, by: "Jules" });
  const put = (oid, b) => call("Maya", "PUT", `/api/orders/${oid}/return`, b), off = (oid) => call("Maya", "DELETE", `/api/orders/${oid}/return`);
  const win = async (oid) => (await extras("Maya")).returnWindows.find((w) => w.order === oid), by = async (oid) => (await extras("Maya")).returnBy.find((r) => r.order === oid);
  const a = await make("ordered"), b = await make("shipped", "2026-12-05");
  assert.equal(await win(a), undefined); assert.equal((await put(a, { days: 31 })).status, 400);
  assert.equal((await put(a, { days: 45 })).status, 200); assert.deepEqual(await win(a), { order: a, days: 45, by: "Maya" });
  assert.deepEqual(await win(b), { order: b, days: 45 }, "the store's other order shows what it will start with");
  assert.equal(await by(a), undefined, "no countdown before it arrives");
  await put(a, { days: 14 }); await save(a, "shipped", "2026-12-04"); assert.equal((await win(a)).days, 14);
  await put(b, { days: 60 });
  await save(a, "delivered", "2026-12-10"); assert.deepEqual(await by(a), { order: a, by: "Maya", day: "2026-12-24", days: 14 }, "its own window wins over the store's");
  assert.equal(await win(a), undefined);
  await save(a, "shipped", "2026-12-04"); assert.equal((await put(a, { days: 30 })).status, 200);
  assert.equal(await by(a), undefined); await save(a, "delivered", "2026-12-11"); assert.equal((await by(a)).day, "2027-01-10", "moved back, changed, delivered again");
  assert.equal((await off(b)).status, 200); assert.equal(await win(b), undefined);
  await save(b, "delivered", "2026-12-12"); assert.equal(await by(b), undefined, "removed: nothing starts");
  assert.equal((await put(await make("failed", "2026-12-12"), { days: 30 })).status, 400);
  // Orders from before delivery dates were kept have none until they're saved again
  const old = (await state("Maya")).orders.find((o) => o.status === "delivered" && !o.resolved), undated = await put(old.id, { days: 30 });
  assert.equal(undated.status, 400); assert.match(undated.json.error, /Delivered on date and tap Save/);
  assert.equal((await extras("Theo")).returnWindows, undefined);
});

test("packages: only the number is sent to the tracking service; one on its own is private", async () => {
  await call("Theo", "PUT", "/api/extras", { packages: true });
  const order = (await state("Maya")).orders[0].id;
  const add = (who, b) => call(who, "POST", "/api/packages", b);
  const a = await add("Maya", { number: "1Z999AA10123456784", order, dir: "out", remind: 7, note: "Boots" });
  const b = await add("Maya", { number: "9400 1159 0104 7177 5982 06" });
  assert.deepEqual([a.status, b.status], [201, 201]);
  assert.equal((await add("Theo", { number: "1Z999AA10123456784" })).status, 409);
  assert.equal((await add("Maya", { number: "hello" })).status, 400); assert.equal((await add("Maya", { number: "1Z999AA10123456799", remind: 5 })).status, 400);
  for (let i = 0; i < 50 && (await extras("Maya")).pkgs.some((x) => x.checking); i++) await new Promise((r) => setTimeout(r, 100));
  const seen = (await extras("Maya")).pkgs;
  assert.deepEqual(seen.map((x) => [x.id, x.state, x.dir, x.carrier]), [[b.json.id, "moving", "in", "UPS"], [a.json.id, "moving", "out", "UPS"]]);
  assert.deepEqual(asked.map((x) => x[2]).sort(), ['{"trackingNumber":"1Z999AA10123456784"}', '{"trackingNumber":"9400115901047177598206"}']);
  assert.ok(asked.every((x) => x[3] === "Bearer test-key" && x[1] === "/public/v1/trackers/track"));
  assert.deepEqual((await extras("Theo")).pkgs.map((x) => x.id), [a.json.id]);
  assert.equal((await call("Theo", "PATCH", `/api/packages/${b.json.id}`, { note: "x" })).status, 404);
  assert.equal((await call("Theo", "DELETE", `/api/packages/${b.json.id}`)).status, 404);
  assert.equal((await call("Maya", "PATCH", `/api/packages/${a.json.id}`, { alerts: { out: true }, remind: null })).status, 200);
  const x = (await extras("Maya")).pkgs.find((y) => y.id === a.json.id);
  assert.deepEqual([x.alerts, x.remind, x.note], [{ out: true, delivered: true, late: true }, undefined, "Boots"]);
});

test("the month's packages used up: it says so, and can be marked delivered by hand and back", async () => {
  const { json: { id } } = await call("Maya", "POST", "/api/packages", { number: "QUOTA12345678" });
  const get = async () => (await extras("Maya")).pkgs.find((x) => x.id === id);
  for (let i = 0; i < 50 && !(await get()).problem; i++) await new Promise((r) => setTimeout(r, 100));
  assert.equal((await get()).problem, "quota");
  await call("Maya", "PATCH", `/api/packages/${id}`, { delivered: "2026-12-20" });
  assert.deepEqual([(await get()).delivered, (await get()).manual, (await get()).state], ["2026-12-20", true, "delivered"]);
  assert.equal((await call("Maya", "PATCH", `/api/packages/${id}`, { delivered: "2999-01-01" })).status, 400);
  await call("Maya", "PATCH", `/api/packages/${id}`, { delivered: null }); assert.equal((await get()).delivered, undefined);
  assert.equal((await call("Maya", "DELETE", `/api/packages/${id}`)).status, 200); assert.equal(await get(), undefined);
});

test("each person's list of tags is their own; a tag on an order still shows for everyone", async () => {
  for (const p of ["Maya", "Theo"]) await call(p, "PUT", "/api/extras", { tags: true });
  const list = async (who) => (await extras(who)).tagList.filter((t) => t.mine).map((t) => t.name), five = await list("Maya");
  const order = (await state("Maya")).orders[1].id, add = (who, name) => call(who, "POST", "/api/tags", { name });
  const made = await add("Theo", "Completed"), id = made.json.id; assert.equal(made.status, 201);
  assert.deepEqual([await list("Theo"), await list("Maya")], [[...five, "Completed"], five]);
  await call("Theo", "PUT", `/api/orders/${order}/tags/${id}`);
  const maya = await extras("Maya"); assert.ok(maya.tagged.some((t) => t.order === order && t.tag === id));
  assert.deepEqual(maya.tagList.filter((t) => !t.mine).map((t) => [t.name, t.by]), [["Completed", "Theo"]]);
  // a starting tag can go too, for that person only, and come back
  const first = maya.tagList[0].id;
  await call("Maya", "DELETE", `/api/tags/${first}`); assert.deepEqual(await list("Maya"), five.slice(1)); assert.ok((await list("Theo")).includes(five[0]));
  await call("Maya", "PUT", `/api/tags/${first}`); assert.deepEqual(await list("Maya"), five);
  // the same name is the same tag
  assert.equal((await add("Maya", "completed")).json.id, id); assert.equal((await add("Maya", "COMPLETED")).status, 409);
  await call("Theo", "DELETE", `/api/tags/${id}`); assert.ok((await list("Maya")).includes("Completed")); assert.ok(!(await list("Theo")).includes("Completed"));
  await call("Maya", "DELETE", `/api/tags/${id}`);
  const all = async () => (await extras("Maya")).tagList.length;
  assert.equal(await all(), 6, "still on an order, so it's kept"); assert.ok((await extras("Theo")).tagged.some((t) => t.tag === id));
  await call("Theo", "DELETE", `/api/orders/${order}/tags/${id}`);
  await add("Theo", "Oops"); assert.equal(await all(), 7); const oops = (await extras("Theo")).tagList.at(-1).id;
  await call("Theo", "DELETE", `/api/tags/${oops}`); assert.equal(await all(), 6, "on nobody's list and no order: gone for good");
  assert.equal((await call("Maya", "PUT", "/api/tags/999999")).status, 404);
});

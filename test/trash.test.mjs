// Deleting and restoring orders, through the real server (throwaway database, made-up data: SEED=demo; nothing can
// be sent: no notification devices exist, SEASON_PUSH and WRAPPED_PUSH are off, and Railway's variables are removed).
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
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-trash-"));
let p, port;

const call = (method, url, body, headers = {}) => new Promise((resolve, reject) => {
  const data = body ? JSON.stringify(body) : null;
  const req = http.request({ host: "127.0.0.1", port, path: url, method,
    headers: { ...(data ? { "content-type": "application/json", "content-length": Buffer.byteLength(data) } : {}), "x-person": "Maya", ...headers } }, (res) => {
    let text = ""; res.setEncoding("utf8");
    res.on("data", (c) => (text += c)).on("end", () => { let json; try { json = JSON.parse(text); } catch (e) {} resolve({ status: res.statusCode, json, text }); });
  });
  req.on("error", reject); if (data) req.write(data); req.end();
});
const state = async () => (await call("GET", "/api/state")).json;
const total = (st) => Math.round(st.orders.reduce((t, o) => t + o.amount * 100, 0));

before(async () => {
  port = await new Promise((resolve, reject) => {
    const s = net.createServer().once("error", reject).listen(0, "127.0.0.1", () => { const n = s.address().port; s.close(() => resolve(n)); });
  });
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== "DATABASE_URL" && !k.startsWith("RAILWAY_")));
  p = spawn(process.execPath, ["server/index.js"], {
    cwd: root, env: { ...env, PGLITE_DIR: dir, PORT: String(port), SEED: "demo", SEASON_PUSH: "off", WRAPPED_PUSH: "off" }, stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("server didn't start:\n" + log)), 60000);
    const on = (d) => { log += d; if (log.includes("running on")) { clearTimeout(t); resolve(); } };
    p.stdout.on("data", on); p.stderr.on("data", on);
    p.once("exit", (c) => { clearTimeout(t); reject(new Error(`server exited (${c}):\n` + log)); });
  });
});
after(async () => {
  if (p && p.exitCode === null) {
    const gone = new Promise((r) => p.once("exit", r));
    p.kill("SIGTERM");
    await Promise.race([gone, new Promise((r) => setTimeout(r, 7000))]);
    if (p.exitCode === null) p.kill("SIGKILL");
  }
  fs.rmSync(dir, { recursive: true, force: true });
});

// A fresh order with two steps, a rating and a follow-up.
async function order(store = "Test Store", amount = 123.45) {
  const { json: { id } } = await call("POST", "/api/orders", { store, amount, date: "2026-12-01", status: "ordered", by: "Theo" });
  assert.equal((await call("PATCH", `/api/orders/${id}`, { store, amount, date: "2026-12-01", status: "shipped", by: "Theo", on: "2026-12-03" })).status, 200);
  assert.equal((await call("PUT", `/api/orders/${id}/follow-up`, { due: "2026-12-30", note: "Ask about it", by: "Theo", tz: "America/Indiana/Indianapolis" })).status, 200);
  return id;
}

test("the made-up starting data is used (SEED=demo), not the real one", async () => {
  const st = await state();
  assert.deepEqual(st.people.map((x) => x.name), ["Maya", "Theo", "Jules", "Rory", "Nina"]);
  assert.equal(st.deleted, 0);
});

test("deleting hides the order everywhere, keeps it, and restoring brings all of it back", async () => {
  const before = await state();
  const id = await order("Delete Me", 200);
  const withIt = await state();
  const o = withIt.orders.find((x) => x.id === id);
  assert.equal(total(withIt) - total(before), 20000);
  assert.equal(o.steps.length, 2);
  assert.ok(withIt.followUps.some((f) => f.order === id));
  assert.ok(withIt.activity.some((a) => a.order === id));

  const del = await call("DELETE", `/api/orders/${id}`);
  assert.equal(del.status, 200);
  assert.deepEqual(del.json, { ok: true, deleted: true, keepDays: 30 });

  const gone = await state();
  assert.ok(!gone.orders.some((x) => x.id === id), "not in the list");
  assert.equal(total(gone), total(before), "Total Value (and every statistic, worked out from the list) leaves it out");
  assert.ok(!gone.followUps.some((f) => f.order === id), "its follow-up is paused");
  assert.ok(!gone.activity.some((a) => a.order === id), "its updates are hidden");
  assert.equal(gone.deleted, 1);

  const bin = (await call("GET", "/api/orders/deleted")).json;
  assert.equal(bin.keepDays, 30);
  const row = bin.orders.find((x) => x.id === id);
  assert.equal(row.store, "Delete Me");
  assert.equal(row.steps, 2);
  assert.equal(row.followUp, true);
  assert.equal(row.deletedBy, "Maya");
  assert.equal(row.until - row.deletedAt, 30 * 864e5);

  const res = await call("POST", `/api/orders/${id}/restore`);
  assert.deepEqual(res.json, { ok: true, restored: true });
  const back = await state();
  assert.deepEqual(back.orders.find((x) => x.id === id), o, "exactly as it was, steps and all");
  assert.deepEqual(back.followUps.find((f) => f.order === id), withIt.followUps.find((f) => f.order === id));
  assert.deepEqual(back.activity.filter((a) => a.order === id), withIt.activity.filter((a) => a.order === id));
  assert.equal(total(back), total(withIt));
  assert.equal(back.deleted, 0);
});

test("deleting twice and restoring twice are harmless", async () => {
  const id = await order();
  const [a, b] = await Promise.all([call("DELETE", `/api/orders/${id}`), call("DELETE", `/api/orders/${id}`)]);
  assert.deepEqual([a.status, b.status], [200, 200]);
  assert.deepEqual([a.json.deleted, b.json.deleted].sort(), [false, true], "only one of two phones deletes it");
  const [r1, r2] = await Promise.all([call("POST", `/api/orders/${id}/restore`), call("POST", `/api/orders/${id}/restore`)]);
  assert.deepEqual([r1.json.restored, r2.json.restored].sort(), [false, true], "and only one restores it");
  assert.equal((await state()).orders.filter((x) => x.id === id).length, 1);
  assert.deepEqual((await call("POST", `/api/orders/${id}/restore`)).json, { ok: true, restored: false }, "restoring an order that isn't deleted");
});

test("a phone still showing a deleted order can't change it or bring it back by saving", async () => {
  const id = await order("Stale Phone", 50);
  await call("DELETE", `/api/orders/${id}`);
  const edit = await call("PATCH", `/api/orders/${id}`, { store: "Stale Phone", amount: 60, date: "2026-12-01", status: "delivered", by: "Theo", on: "2026-12-05" });
  assert.equal(edit.status, 409);
  assert.match(edit.json.error, /deleted.*Recently Deleted/);
  const fu = await call("PUT", `/api/orders/${id}/follow-up`, { due: "2026-12-31", by: "Theo", tz: "America/Indiana/Indianapolis" });
  assert.equal(fu.status, 409);
  await call("POST", `/api/orders/${id}/restore`);
  const o = (await state()).orders.find((x) => x.id === id);
  assert.equal(o.amount, 50, "the stale save changed nothing");
  assert.equal(o.status, "shipped");
});

test("Recently Deleted is newest first, and an order that doesn't exist is reported as gone", async () => {
  const a = await order("First"), b = await order("Second");
  await call("DELETE", `/api/orders/${a}`);
  await new Promise((r) => setTimeout(r, 20));
  await call("DELETE", `/api/orders/${b}`);
  const list = (await call("GET", "/api/orders/deleted")).json.orders.map((x) => x.store);
  assert.deepEqual(list.slice(0, 2), ["Second", "First"]);
  assert.equal((await call("DELETE", "/api/orders/999999")).json.deleted, false);
  const r = await call("POST", "/api/orders/999999/restore");
  assert.equal(r.status, 404);
  assert.match(r.json.error, /removed for good/);
  assert.equal((await call("PATCH", "/api/orders/999999", { store: "X", amount: 1, date: "2026-12-01", status: "ordered", by: "Theo" })).status, 404);
  await call("POST", `/api/orders/${a}/restore`); await call("POST", `/api/orders/${b}/restore`);
});

test("there is no 'delete forever' and no other way in yet (that waits for sign-in, Phase 1B)", async () => {
  for (const [m, u] of [["DELETE", "/api/orders/1/forever"], ["POST", "/api/orders/1/purge"], ["POST", "/api/orders/deleted/purge"], ["DELETE", "/api/orders/deleted"]]) {
    assert.ok([404, 405].includes((await call(m, u)).status), `${m} ${u}`);
  }
});

test("an order's note: saved with its line breaks, kept when it isn't sent, back after a restore, removed when emptied", async () => {
  const body = { store: "Noted", amount: 10, date: "2026-12-01", status: "ordered", by: "Theo" };
  const { json: { id } } = await call("POST", "/api/orders", { ...body, note: "  Runs small\nAsk for Dana  " });
  const note = async () => (await state()).orders.find((o) => o.id === id)?.note;
  assert.equal(await note(), "Runs small\nAsk for Dana");
  await call("PATCH", `/api/orders/${id}`, { ...body, status: "shipped", on: "2026-12-03" });
  assert.equal(await note(), "Runs small\nAsk for Dana", "a page from before notes doesn't wipe it");
  await call("DELETE", `/api/orders/${id}`); await call("POST", `/api/orders/${id}/restore`);
  assert.equal(await note(), "Runs small\nAsk for Dana");
  assert.equal((await call("PATCH", `/api/orders/${id}`, { ...body, note: "x".repeat(501) })).status, 400);
  await call("PATCH", `/api/orders/${id}`, { ...body, note: " " });
  assert.equal(await note(), undefined);
  await call("DELETE", `/api/orders/${id}`);
});

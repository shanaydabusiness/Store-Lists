// Follow-ups on every status, through the real server: any order can have one, ordinary edits keep it, and moving to
// Exchange, Kept or Failed clears it unless the save came from the Follow up button. Throwaway database.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-fu-status-"));
const port = 20000 + Math.floor(Math.random() * 20000), url = `http://127.0.0.1:${port}`;
let server, by;
const api = async (method, p, body) => {
  const r = await fetch(url + p, { method, headers: { "content-type": "application/json" }, body: body && JSON.stringify(body) });
  const data = await r.json();
  assert.ok(r.ok, `${method} ${p}: ${JSON.stringify(data)}`);
  return data;
};
const order = (status, more = {}) => ({ store: "Example Outfitters", amount: 42, date: "2026-12-01", status, by,
  ...(status === "ordered" ? {} : { on: "2026-12-10" }), ...(["ordered", "shipped"].includes(status) ? {} : { resolved: "2026-12-10" }), ...more });
const followUp = async (id) => (await api("GET", "/api/state")).followUps.find((f) => f.order === id);
const set = (id) => api("PUT", `/api/orders/${id}/follow-up`, { due: "2099-01-05", note: "Refund?", by, tz: "UTC" });

before(async () => {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== "DATABASE_URL" && !k.startsWith("RAILWAY_")));
  server = spawn(process.execPath, ["server/index.js"], { cwd: root, stdio: "ignore",
    env: { ...env, SEED: "demo", PGLITE_DIR: dir, PORT: String(port), PRIVATE_ACCESS: "off" } });
  for (let i = 0; i < 150; i++) {
    try { if ((await fetch(url + "/api/state")).ok) break; } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  by = (await api("GET", "/api/state")).orders[0].by;
});
after(async () => {
  if (server.exitCode === null) { const gone = new Promise((r) => server.once("exit", r)); server.kill("SIGKILL"); await gone; }
  fs.rmSync(dir, { recursive: true, force: true });
});

for (const status of ["ordered", "shipped", "delivered", "exchange", "credited", "failed"]) {
  test(`${status}: can have a follow-up, and editing the order keeps it`, async () => {
    const { id } = await api("POST", "/api/orders", order(status));
    await set(id);
    await api("PATCH", `/api/orders/${id}`, order(status, { amount: 43 }));
    assert.equal((await followUp(id))?.note, "Refund?");
  });
}
for (const status of ["exchange", "credited", "failed"]) {
  test(`moving to ${status} clears it, except from the Follow up button`, async () => {
    const { id } = await api("POST", "/api/orders", order("shipped"));
    await set(id);
    await api("PATCH", `/api/orders/${id}`, order(status));
    assert.equal(await followUp(id), undefined);
    const { id: other } = await api("POST", "/api/orders", order("shipped"));
    await set(other);
    await api("PATCH", `/api/orders/${other}`, order(status, { keepFollowUp: true }));
    assert.ok(await followUp(other));
  });
}

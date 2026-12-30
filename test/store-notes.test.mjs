// Store notes through the real server: everyone sees them, only the writer changes them, and they follow a renamed store.
// Throwaway database with made-up people (SEED=demo; Maya is the owner).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-store-notes-"));
const KEY = "test-recovery-key-0123456789";
let p, base, cookie = "";
const call = async (method, url, body, headers = {}) => {
  const r = await fetch(base + url, { method, headers: { ...(body ? { "content-type": "application/json" } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, json: await r.json().catch(() => null), set: r.headers.getSetCookie() };
};
const own = (method, url, body) => call(method, url, body, { cookie });
const join = async (name) => {
  const who = (await own("GET", "/api/state")).json.people.find((x) => x.name === name);
  const inv = await own("POST", `/api/admin/members/${who.id}/invites`, { replace: true });
  const r = await call("POST", "/api/auth/invite/accept", { token: inv.json.link.split("#i=")[1] });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  return r.set.map((x) => x.split(";")[0]).join("; ");
};

before(async () => {
  const port = await new Promise((ok, no) => { const s = net.createServer().once("error", no).listen(0, "127.0.0.1", () => { const n = s.address().port; s.close(() => ok(n)); }); });
  base = `http://127.0.0.1:${port}`;
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== "DATABASE_URL" && k !== "PRIVATE_ACCESS" && !k.startsWith("RAILWAY_")));
  p = spawn(process.execPath, ["server/index.js"], { cwd: root, stdio: ["ignore", "pipe", "pipe"],
    env: { ...env, PGLITE_DIR: dir, PORT: String(port), SEED: "demo", SEASON_PUSH: "off", WRAPPED_PUSH: "off", OWNER_RECOVERY_KEY: KEY } });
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
  fs.rmSync(dir, { recursive: true, force: true });
});

const as = (name) => ({ "x-person": name });
const notes = async (h = {}) => (await call("GET", "/api/state", null, h)).json.storeNotes;
const add = (note, h, store = "Gap") => call("POST", "/api/store-notes", { store, note }, h);

test("anyone on the list can add one, and everyone sees it", async () => {
  assert.equal((await add("Runs small.\nSize up.", as("Theo"), "  GAP ")).status, 201);
  const [n] = await notes(as("Jules"));
  assert.deepEqual([n.store, n.by, n.note, n.mine], ["gap", "Theo", "Runs small.\nSize up.", undefined]);
  assert.equal((await notes(as("Theo")))[0].mine, true);
});

test("empty, too long or unsigned notes are refused", async () => {
  assert.equal((await add("  ", as("Theo"))).status, 400);
  assert.equal((await add("x".repeat(501), as("Theo"))).status, 400);
  assert.equal((await add("Hi", {})).status, 400);
  assert.equal((await add("Hi", as("Stranger"))).status, 400);
  assert.equal((await notes()).length, 1);
});

test("only the writer can change or delete it", async () => {
  const [{ id }] = await notes();
  assert.equal((await call("PATCH", `/api/store-notes/${id}`, { note: "No" }, as("Jules"))).status, 403);
  assert.equal((await call("DELETE", `/api/store-notes/${id}`, null, as("Jules"))).status, 403);
  assert.equal((await call("PATCH", `/api/store-notes/${id}`, { note: "Runs big." }, as("Theo"))).status, 200);
  assert.equal((await notes())[0].note, "Runs big.");
});

test("a note written while signed in can't be changed by claiming that name", async () => {
  const r = await call("POST", "/api/auth/recover", { key: KEY });
  cookie = r.set.map((c) => c.split(";")[0]).join("; ");
  const { json: { id } } = await own("POST", "/api/store-notes", { store: "Zara", note: "Price matches." });
  assert.equal((await call("DELETE", `/api/store-notes/${id}`, null, as("Maya"))).status, 403);
  assert.equal((await notes(as("Maya"))).find((n) => n.id === id).mine, undefined);
  assert.equal((await notes({ cookie: await join("Theo") })).find((n) => n.id === id).mine, undefined);
  assert.equal((await notes({ cookie })).find((n) => n.id === id).mine, true);
  assert.equal((await own("DELETE", `/api/store-notes/${id}`)).status, 200);
  assert.equal((await own("DELETE", `/api/store-notes/${id}`)).status, 200); // twice is fine
  assert.equal((await own("PATCH", `/api/store-notes/${id}`, { note: "Back?" })).status, 404);
});

test("a renamed store keeps its notes", async () => {
  const st = (await own("GET", "/api/state")).json;
  const cat = st.categories.find((c) => c.stores.some((s) => s.name === "Gap")), gap = cat.stores.find((s) => s.name === "Gap");
  assert.equal((await own("PATCH", `/api/stores/${gap.id}`, { name: "Gap Factory", category: cat.name })).status, 200);
  assert.deepEqual((await notes()).map((n) => n.store), ["gap factory"]);
});

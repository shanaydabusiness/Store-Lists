// Where's my money? through the real server: the owner sees everyone, a member only their own, nobody else anything; only the
// owner changes it, and the balances add up. Throwaway database with made-up people (SEED=demo; Maya is the owner).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-money-"));
const KEY = "test-recovery-key-0123456789";
let p, base, cookie = "";
const call = async (method, url, body, headers = {}) => {
  const r = await fetch(base + url, { method, headers: { ...(body ? { "content-type": "application/json" } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, json: await r.json().catch(() => null), set: r.headers.getSetCookie() };
};
const own = (method, url, body) => call(method, url, body, { cookie });
const moneyFor = async (c) => (await call("GET", "/api/state", null, c ? { cookie: c } : {})).json.money;
const money = () => moneyFor(cookie);
const join = async (name) => {
  const who = (await own("GET", "/api/state")).json.people.find((x) => x.name === name);
  const inv = await own("POST", `/api/admin/members/${who.id}/invites`, { replace: true });
  const r = await call("POST", "/api/auth/invite/accept", { token: inv.json.link.split("#i=")[1] });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  return r.set.map((x) => x.split(";")[0]).join("; ");
};
const loanOf = async (name) => (await money()).loans.filter((l) => l.person === name).at(-1);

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

test("someone not signed in gets nothing and can't change it, even by claiming the owner's name", async () => {
  assert.equal(await moneyFor(), null);
  const h = { "x-person": "Maya" }, amounts = [{ amount: 5 }];
  assert.equal((await call("POST", "/api/money", { person: "Theo", amounts }, h)).status, 403);
  assert.equal((await call("POST", "/api/money/1/payments", { amount: 5 }, h)).status, 403);
  assert.equal((await call("DELETE", "/api/money/entries/1", null, h)).status, 403);
  assert.equal((await call("DELETE", "/api/money/1", null, h)).status, 403);
  const r = await call("POST", "/api/auth/recover", { key: KEY });
  assert.equal(r.status, 200);
  cookie = r.set.map((c) => c.split(";")[0]).join("; ");
});

test("a signed-in member who isn't the owner can't change it", async () => {
  const theo = (await call("GET", "/api/state")).json.people.find((x) => x.name === "Theo");
  const inv = await own("POST", `/api/admin/members/${theo.id}/invites`, {});
  assert.equal(inv.status, 201);
  const r = await call("POST", "/api/auth/invite/accept", { token: inv.json.link.split("#i=")[1] });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  const c = r.set.map((x) => x.split(";")[0]).join("; ");
  assert.equal((await call("POST", "/api/money", { person: "Theo", amounts: [{ amount: 1 }] }, { cookie: c })).status, 403);
});

test("amounts add up on one balance; payments bring it down; paying it all clears it", async () => {
  const a = await own("POST", "/api/money", { person: "theo", date: "2026-10-04", amounts: [{ amount: 1800, note: "Loan" }, { amount: 899.99 }] });
  assert.equal(a.status, 201, JSON.stringify(a.json));
  const b = await own("POST", "/api/money", { person: "Theo", date: "2026-11-01", amounts: [{ amount: 0.01, note: "A penny" }] });
  assert.equal(b.json.id, a.json.id, "same open loan");
  const id = a.json.id;
  assert.equal((await own("POST", `/api/money/${id}/payments`, { amount: 600, date: "2026-12-01" })).json.left, 2100);
  const over = await own("POST", `/api/money/${id}/payments`, { amount: 2100.01 });
  assert.equal(over.status, 400); assert.match(over.json.error, /\$2,100 Theo has left/);
  const last = await own("POST", `/api/money/${id}/payments`, { amount: 2100, date: "2026-12-20" });
  assert.equal(last.json.left, 0);
  assert.equal((await loanOf("Theo")).cleared, true);
  assert.equal((await own("POST", `/api/money/${id}/payments`, { amount: 1 })).status, 400);
  // Undo reopens it
  assert.equal((await own("DELETE", `/api/money/entries/${last.json.id}`)).status, 200);
  assert.equal((await loanOf("Theo")).cleared, false);
  await own("POST", `/api/money/${id}/payments`, { amount: 2100, date: "2026-12-20" });
});

test("owing again after clearing starts a new loan, and the old one can't reopen under it", async () => {
  const old = await loanOf("Theo");
  const n = await own("POST", "/api/money", { person: "Theo", amounts: [{ amount: 50 }] });
  assert.notEqual(n.json.id, old.id);
  assert.equal((await own("DELETE", `/api/money/entries/${old.entries.at(-1).id}`)).status, 409);
  assert.equal((await money()).loans.find((l) => l.id === old.id).entries.length, old.entries.length, "nothing was removed");
});

test("two payments of everything at once: only one counts", async () => {
  const { json: { id } } = await own("POST", "/api/money", { person: "Dre (gym)", amounts: [{ amount: 80 }] });
  const r = await Promise.all([1, 2].map(() => own("POST", `/api/money/${id}/payments`, { amount: 80 })));
  assert.deepEqual(r.map((x) => x.status).sort(), [201, 400]);
});

test("removing amounts: not below what's been paid; the last one takes the loan with it", async () => {
  const { json: { id } } = await own("POST", "/api/money", { person: "Nina", amounts: [{ amount: 100 }] });
  await own("POST", `/api/money/${id}/payments`, { amount: 40 });
  const l = await loanOf("Nina"), owed = l.entries.find((e) => e.kind === "owed"), paid = l.entries.find((e) => e.kind === "paid");
  assert.equal((await own("DELETE", `/api/money/entries/${owed.id}`)).status, 400);
  await own("DELETE", `/api/money/entries/${paid.id}`);
  assert.equal((await own("DELETE", `/api/money/entries/${owed.id}`)).status, 200);
  assert.equal(await loanOf("Nina"), undefined);
});

test("bad input is refused", async () => {
  for (const b of [{ person: "", amounts: [{ amount: 1 }] }, { person: "Maya", amounts: [{ amount: 1 }] }, { person: "Theo", amounts: [] },
    { person: "Theo", amounts: [{ amount: 0 }] }, { person: "Theo", amounts: [{ amount: -5 }] }, { person: "Theo", amounts: [{ amount: "x" }] }, { person: "Theo", date: "soon", amounts: [{ amount: 1 }] }])
    assert.equal((await own("POST", "/api/money", b)).status, 400, JSON.stringify(b));
  assert.equal((await own("POST", "/api/money/99999/payments", { amount: 1 })).status, 404);
});

test("a member is sent only their own balance; not on it, or not signed in: nothing at all", async () => {
  await own("POST", "/api/money", { person: "Rory", amounts: [{ amount: 71.23, note: "Rory only" }] });
  await own("POST", "/api/money", { person: "Nina", amounts: [{ amount: 64.19, note: "Nina only" }] });
  await own("POST", "/api/money", { person: "Outside Friend", amounts: [{ amount: 9 }] });
  const [rory, nina, jules] = [await join("Rory"), await join("Nina"), await join("Jules")];
  const whole = async (c, h = {}) => JSON.stringify((await call("GET", "/api/state", null, { ...(c ? { cookie: c } : {}), ...h })).json);
  assert.deepEqual([...new Set((await moneyFor(rory)).loans.map((l) => l.person))], ["Rory"]);
  assert.deepEqual([...new Set((await moneyFor(nina)).loans.map((l) => l.person))], ["Nina"]);
  assert.equal(await moneyFor(jules), null);
  assert.equal(await moneyFor(), null);
  assert.match(await whole(rory), /71\.23/); assert.doesNotMatch(await whole(rory), /64\.19|Nina only|Outside Friend/);
  assert.doesNotMatch(await whole(jules), /71\.23|64\.19|only"/);
  assert.doesNotMatch(await whole(jules, { "x-person": "Rory" }), /71\.23/); // the picked name proves nothing
  assert.doesNotMatch(await whole(null, { "x-person": "Maya" }), /71\.23|64\.19/);
  assert.ok((await money()).loans.some((l) => l.person === "Outside Friend"));
});

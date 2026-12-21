// Backups: a backup of a database with everything in it (photos, logos, steps, follow-ups, deleted orders,
// notification devices and deliveries, settings) restores into a new database exactly, row for row; damaged files,
// wrong passphrases and non-empty targets are refused. Throwaway databases, made-up data.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-backup-"));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const PASS = "correct horse battery staple";
const env = (extra) => ({ ...Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== "DATABASE_URL" && !k.startsWith("RAILWAY_"))), SEED: "demo", ...extra });
const node = (args, extra) => spawnSync(process.execPath, args, { cwd: root, env: env(extra), encoding: "utf8" });

// The source: made-up starting data plus one of everything, made in a child process (each database is its own process)
const SRC = path.join(tmp, "src");
const fill = `
  const { query, migrate, close } = await import("./server/db.js");
  const trash = await import("./server/trash.js");
  await migrate();
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 1, 2, 255, 0, 10]);
  const { rows: [ph] } = await query("insert into photos (data, mime) values ($1, 'image/png') returning id", [png]);
  const { rows: [pl] } = await query("insert into plans (store, person) values ('Uniqlo', 'Maya') returning id");
  await query("insert into plan_items (plan_id, name, price_cents, person, photo_id) values ($1, 'Fleece', 4990, 'Maya', $2)", [pl.id, ph.id]);
  await query("insert into logos (domain, data, mime, ok) values ('example.com', $1, 'image/png', true), ('none.example', null, null, false)", [png]);
  const { rows: [o] } = await query("select id from orders order by id limit 1");
  await query("insert into follow_ups (order_id, person, note, due_on, tz, times) values ($1, 'Maya', 'quote''s \\"and\\" ünïcode ✓', '2026-12-30', 'America/New_York', '[\\"09:00\\",\\"14:30\\"]')", [o.id]);
  await query("insert into push_subs (endpoint, p256dh, auth, person, events) values ('https://push.example/abc', 'k', 'a', 'Theo', array['order','stale'])");
  await query("insert into push_deliveries (key, sub_id, state, payload, until_at) values ('season:x', 1, 'accepted', '{}', now())");
  await query("insert into budgets (store_key, cents) values ('uniqlo', 20000)");
  const { rows: [d] } = await query("select id from orders order by id desc limit 1");
  await trash.remove(d.id, "Nina");
  await close();`;
const r0 = node(["--input-type=module", "-e", fill], { PGLITE_DIR: SRC });
assert.equal(r0.status, 0, r0.stderr);

test("backup, then restore into a new database: every table, every row, exactly; new ids carry on", () => {
  const out = path.join(tmp, "backups");
  const b = node(["scripts/backup.mjs", "--out", out], { PGLITE_DIR: SRC, BACKUP_PASSPHRASE: PASS });
  assert.equal(b.status, 0, b.stderr);
  const [file] = fs.readdirSync(out);
  assert.match(file, /^store-lists-\d{4}-\d\d-\d\dT\d\d-\d\d-\d\dZ\.slbk$/);
  const bytes = fs.readFileSync(path.join(out, file));
  assert.equal(bytes.subarray(0, 6).toString(), "SLBK1\n", "encrypted");
  assert.ok(!bytes.includes(Buffer.from("Maya")) && !bytes.includes(Buffer.from("push.example")), "nothing readable without the passphrase");
  assert.equal((fs.statSync(path.join(out, file)).mode & 0o777), 0o600, "only the owner can read it");
  for (const t of ["orders", "order_events", "photos", "plan_items", "follow_ups", "push_subs", "push_deliveries", "meta", "people", "stores"]) {
    assert.match(b.stdout, new RegExp(`\\b${t}\\b`), `${t} is in the backup`);
  }

  const DST = path.join(tmp, "dst");
  const r = node(["scripts/restore.mjs", path.join(out, file)], { PGLITE_DIR: DST, BACKUP_PASSPHRASE: PASS });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /every table matches the backup/);
  assert.doesNotMatch(r.stdout, /BAD/);

  // compare the two databases directly, table by table, and check the restored one works as the app's database
  const cmp = `
    const B = await import("./server/backup.js");
    const db = await import("./server/db.js");
    const snap = await B.snapshot(db.query);
    const { rows: [o] } = await db.query("insert into orders (store, amount_cents, ordered_on, status, person) values ('After', 1, '2026-12-21', 'ordered', 'Maya') returning id");
    const { rows: [m] } = await db.query("select max(id) as m from orders where store <> 'After'");
    const ph = (await db.query("select data from photos order by id limit 1")).rows[0].data;
    const deleted = (await db.query("select count(*)::int n from orders where deleted_at is not null")).rows[0].n;
    console.log(JSON.stringify({ tables: snap.tables.map((t) => [t.name, t.count, t.sha256]), next: o.id > m.m, photo: [...ph], deleted, seeded: (await db.query("select 1 from meta where key='seeded'")).rows.length }));
    await db.close();`;
  const a = JSON.parse(node(["--input-type=module", "-e", cmp], { PGLITE_DIR: SRC }).stdout);
  const c = JSON.parse(node(["--input-type=module", "-e", cmp], { PGLITE_DIR: DST }).stdout);
  assert.deepEqual(c.tables, a.tables, "every table identical (names, row counts, checksums of every row)");
  assert.equal(c.next, true, "new orders get new ids after the restored ones");
  assert.deepEqual(c.photo, [0x89, 0x50, 0x4e, 0x47, 0, 1, 2, 255, 0, 10], "photo bytes exactly");
  assert.equal(c.deleted, 1, "Recently Deleted comes back too");
  assert.equal(c.seeded, 1, "the app won't load starting data over it");

  // the app starts on the restored database
  const st = node(["--input-type=module", "-e", `const { migrate, close } = await import("./server/db.js"); console.log(await migrate()); await close();`], { PGLITE_DIR: DST });
  assert.equal(st.stdout.trim(), "false", "no starting data loaded");
});

test("restoring never writes over data", () => {
  const out = path.join(tmp, "backups");
  const [file] = fs.readdirSync(out);
  const r = node(["scripts/restore.mjs", path.join(out, file)], { PGLITE_DIR: SRC, BACKUP_PASSPHRASE: PASS });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /isn't empty/);
});

test("a wrong passphrase, a damaged file and a missing passphrase are refused", () => {
  const out = path.join(tmp, "backups");
  const file = path.join(out, fs.readdirSync(out)[0]);
  const wrong = node(["scripts/backup.mjs", "--check", file], { BACKUP_PASSPHRASE: "not the passphrase" });
  assert.notEqual(wrong.status, 0); assert.match(wrong.stderr, /wrong passphrase/);
  const bad = Buffer.from(fs.readFileSync(file)); bad[bad.length - 5] ^= 1;
  fs.writeFileSync(path.join(tmp, "bad.slbk"), bad);
  const dmg = node(["scripts/backup.mjs", "--check", path.join(tmp, "bad.slbk")], { BACKUP_PASSPHRASE: PASS });
  assert.notEqual(dmg.status, 0); assert.match(dmg.stderr, /wrong passphrase, or the file is damaged/);
  const none = node(["scripts/backup.mjs", "--check", file], {});
  assert.notEqual(none.status, 0); assert.match(none.stderr, /encrypted/);
  const ok = node(["scripts/backup.mjs", "--check", file], { BACKUP_PASSPHRASE: PASS });
  assert.equal(ok.status, 0, ok.stderr); assert.match(ok.stdout, /checksum matches/);
});

test("an unencrypted backup's damaged table is caught", async () => {
  const B = await import("../server/backup.js");
  const zlib = await import("node:zlib");
  const snap = { format: B.FORMAT, version: 1, createdAt: "x", tables: [{ name: "t", count: 1, sha256: "", rows: ['{"a":1}'] }] };
  snap.tables[0].sha256 = (await import("node:crypto")).createHash("sha256").update('{"a":1}').digest("hex");
  const good = B.encode(snap, null);
  assert.equal(B.decode(good).tables[0].rows[0], '{"a":1}');
  const text = zlib.gunzipSync(good).toString().replace('\\"a\\":1', '\\"a\\":2');
  assert.ok(text.includes('\\"a\\":2'), "the row really was changed");
  assert.throws(() => B.decode(zlib.gzipSync(text)), /damaged/);
});

test("it won't write a backup inside the project, or unencrypted without --plain", () => {
  const inside = node(["scripts/backup.mjs", "--out", path.join(root, "public", "b")], { PGLITE_DIR: SRC, BACKUP_PASSPHRASE: PASS });
  assert.equal(inside.status, 1); assert.match(inside.stderr, /inside the project folder/);
  assert.ok(!fs.existsSync(path.join(root, "public", "b")));
  const nopass = node(["scripts/backup.mjs", "--out", path.join(tmp, "x")], { PGLITE_DIR: SRC });
  assert.equal(nopass.status, 1); assert.match(nopass.stderr, /BACKUP_PASSPHRASE/);
});

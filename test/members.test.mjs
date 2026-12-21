// Caleb, Kadyn, Simon and Logan (server/schema.sql): added once to the store's own list, with no orders, never twice.
// Throwaway databases only.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PEOPLE } from "../server/seed-data.js";

const schema = fs.readFileSync(new URL("../server/schema.sql", import.meta.url), "utf8");
const NEW = ["Caleb", "Kadyn", "Simon", "Logan"];

// A database shaped like the live one before this change: the original five, with some orders.
async function liveShaped() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-members-"));
  const db = new PGlite(dir);
  await db.exec(`create table people (name text primary key, bg text not null, fg text not null, position int not null default 0);
    create table meta (key text primary key, value text);`);
  await db.exec(schema);
  await db.exec(`insert into people (name, bg, fg, position) values
    ('Abram', 'linear-gradient(135deg, #7d5cff, #bf5af2)', '#ffffff', 0), ('Alex', 'linear-gradient(135deg, #12a150, #2fc79a)', '#ffffff', 1),
    ('Jaxon', 'linear-gradient(135deg, #e6335a, #ff6b8b)', '#ffffff', 2), ('Preston', 'linear-gradient(135deg, #0a84ff, #40c8e0)', '#ffffff', 3),
    ('Isaac', 'linear-gradient(135deg, #e8740c, #ffad33)', '#ffffff', 4);
    delete from meta where key = 'people_2027_01';
    insert into orders (store, amount_cents, ordered_on, status, person) values ('Test Store', 1000, '2026-12-01', 'ordered', 'Alex');`);
  return { db, done: async () => { await db.close(); fs.rmSync(dir, { recursive: true, force: true }); } };
}
const people = async (db) => (await db.query("select name, bg, fg, position from people order by position, name")).rows;

test("the next start adds the four after everyone else, with their own colours and no orders", async () => {
  const { db, done } = await liveShaped();
  const before = (await db.query("select * from orders order by id")).rows;
  await db.exec(schema);
  const ps = await people(db);
  assert.deepEqual(ps.map((p) => p.name), ["Abram", "Alex", "Jaxon", "Preston", "Isaac", ...NEW]);
  assert.deepEqual(ps.map((p) => p.position), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(new Set(ps.map((p) => p.bg)).size, 9, "nine different colours");
  assert.equal(new Set(ps.map((p) => p.name[0])).size, 8, "only Abram and Alex share an initial, as before");
  assert.equal((await db.query("select count(*)::int as n from orders where person = any($1)", [NEW])).rows[0].n, 0);
  assert.deepEqual((await db.query("select * from orders order by id")).rows, before, "existing orders untouched");
  await done();
});

test("restarts and redeploys never add anyone twice, or bring back someone removed", async () => {
  const { db, done } = await liveShaped();
  for (let i = 0; i < 4; i++) await db.exec(schema);
  assert.equal((await people(db)).length, 9);
  await db.exec("delete from people where name = 'Logan'");
  await db.exec(schema);
  assert.equal((await people(db)).length, 8);
  await done();
});

test("a differently capitalised existing name isn't duplicated", async () => {
  const { db, done } = await liveShaped();
  await db.exec("insert into people (name, bg, fg, position) values ('caleb', '#000', '#fff', 9)");
  await db.exec(schema);
  assert.deepEqual((await people(db)).filter((p) => p.name.toLowerCase() === "caleb").map((p) => p.name), ["caleb"]);
  await done();
});

test("a list without Preston (the made-up demo) gets nobody added", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-members-"));
  const db = new PGlite(dir);
  await db.exec(`create table people (name text primary key, bg text not null, fg text not null, position int not null default 0);
    create table meta (key text primary key, value text);
    insert into people values ('Maya', '#111', '#fff', 0), ('Theo', '#222', '#fff', 1);`);
  await db.exec(schema); await db.exec(schema);
  assert.deepEqual((await people(db)).map((p) => p.name), ["Maya", "Theo"]);
  await db.close(); fs.rmSync(dir, { recursive: true, force: true });
});

test("a brand-new database starts with all nine, once, in the same colours", async () => {
  assert.deepEqual(PEOPLE.map((p) => p.name), ["Abram", "Alex", "Jaxon", "Preston", "Isaac", ...NEW]);
  const { db, done } = await liveShaped();
  await db.exec(schema);
  const viaMigration = Object.fromEntries((await people(db)).map((p) => [p.name, [p.bg, p.fg]]));
  for (const p of PEOPLE.slice(5)) assert.deepEqual(viaMigration[p.name], [p.bg, p.fg], p.name);
  await done();
});

test("a brand-new database, started twice, has each of the nine once", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-members-fresh-"));
  process.env.PGLITE_DIR = dir; delete process.env.DATABASE_URL; delete process.env.SEED;
  const { migrate, query, close } = await import("../server/db.js");
  await migrate(); await migrate();
  const { rows } = await query("select name from people order by position");
  assert.deepEqual(rows.map((r) => r.name), ["Abram", "Alex", "Jaxon", "Preston", "Isaac", ...NEW]);
  assert.equal((await query("select count(*)::int as n from orders where person = any($1)", [NEW])).rows[0].n, 0);
  await close?.(); fs.rmSync(dir, { recursive: true, force: true });
});

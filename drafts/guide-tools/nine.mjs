// Test-only: turns a SEED=demo database into the nine member names with made-up orders (nothing real).
import { PGlite } from "/home/user/Store-Lists/node_modules/@electric-sql/pglite/dist/index.js";
const db = new PGlite(process.argv[2]);
const ren = { Maya: "Abram", Theo: "Alex", Jules: "Jaxon", Rory: "Preston", Nina: "Isaac" };
const cols = (await db.query(`select table_name, column_name from information_schema.columns where table_schema='public' and data_type='text' and column_name in ('person','actor','name','deleted_by','added_by')`)).rows;
for (const [a, b] of Object.entries(ren)) for (const c of cols) {
  if (c.column_name === "name" && c.table_name !== "people") continue;
  await db.query(`update ${c.table_name} set ${c.column_name} = $2 where ${c.column_name} = $1`, [a, b]);
}
const add = [["Caleb", "linear-gradient(135deg, #c99a06, #f2cc4f)", 5], ["Kadyn", "linear-gradient(135deg, #b8139f, #ee5fd0)", 6], ["Simon", "linear-gradient(135deg, #55606e, #a3adba)", 7], ["Logan", "linear-gradient(135deg, #4f8a10, #a6d94a)", 8]];
for (const [n, bg, i] of add) await db.query("insert into people (name, bg, fg, position) values ($1,$2,'#ffffff',$3) on conflict do nothing", [n, bg, i]);
const O = [["Nike", 129.99, "2026-12-03", "shipped", "Caleb", null], ["Amazon", 42.5, "2026-11-18", "delivered", "Caleb", "2026-11-21"], ["Amazon", 18.25, "2026-10-02", "credited", "Caleb", "2026-10-09"], ["Uniqlo", 64, "2026-12-15", "ordered", "Caleb", null], ["Target", 27.4, "2026-12-19", "ordered", "Kadyn", null]];
for (const [s, a, d, st, p, r] of O) await db.query("insert into orders (store, amount_cents, ordered_on, status, person, resolved_on) values ($1,$2,$3,$4,$5,$6)", [s, Math.round(a * 100), d, st, p, r]);
console.log((await db.query("select person, count(*) from orders group by person")).rows);
await db.close();

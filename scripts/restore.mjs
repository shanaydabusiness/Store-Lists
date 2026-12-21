// Put a backup into a NEW, empty database (see BACKUPS.md). It never writes over data: if the database already has
// orders, people, stores or photos it stops without changing anything.
//
//   BACKUP_PASSPHRASE='…' DATABASE_URL='<the NEW database's URL>' node scripts/restore.mjs FILE
//   BACKUP_PASSPHRASE='…' PGLITE_DIR=/tmp/restore-test node scripts/restore.mjs FILE    (a throwaway local copy)
//
// It makes the app's tables, loads every row in one transaction (all or nothing), sets the id counters, then checks
// every table's row count and checksum against the backup's.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const file = process.argv[2];
if (!file) { console.error("Usage: node scripts/restore.mjs FILE"); process.exit(1); }
const B = await import("../server/backup.js");
const snap = B.decode(fs.readFileSync(file), process.env.BACKUP_PASSPHRASE);
const db = await import("../server/db.js");
console.log(`Restoring ${file} (made ${snap.createdAt}) into ${process.env.DATABASE_URL ? "the database in DATABASE_URL" : db.kind}…`);
await db.exec(fs.readFileSync(path.join(here, "..", "server", "schema.sql"), "utf8"));
try {
  const r = await B.restore(db, snap);
  for (const t of r.tables) console.log(`  ${t.match ? "ok " : "BAD"} ${t.name.padEnd(16)} ${String(t.found).padStart(6)} of ${t.expected}`);
  console.log(r.ok ? "Restored, and every table matches the backup." : "Restored, but some tables don't match: don't use this copy.");
  process.exitCode = r.ok ? 0 : 1;
} catch (e) { console.error(e.message); process.exitCode = 1; }
finally { await db.close(); }

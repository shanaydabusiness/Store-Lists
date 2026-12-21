// Make a backup of the whole database (see BACKUPS.md).
//
//   BACKUP_PASSPHRASE='…' DATABASE_URL='<the database's public URL>' node scripts/backup.mjs --out ~/store-lists-backups
//
// Writes store-lists-YYYY-MM-DDTHH-MM-SSZ.slbk (encrypted) into --out, then reads it back and checks it.
// --plain writes an unencrypted .json.gz instead (it holds notification keys: keep it as carefully as the database).
// --check FILE only checks an existing backup (and prints what's in it).
// It refuses to write inside this project folder, so a backup can't end up in Git or on the website.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const pass = process.env.BACKUP_PASSPHRASE;
const B = await import("../server/backup.js");

const summary = (snap) => snap.tables.map((t) => `  ${t.name.padEnd(16)} ${String(t.count).padStart(6)} rows`).join("\n");

if (args.includes("--check")) {
  const file = opt("--check");
  const snap = B.decode(fs.readFileSync(file), pass);
  console.log(`${file}\nmade ${snap.createdAt} (Postgres ${snap.postgres}); every table's checksum matches:\n${summary(snap)}`);
  process.exit(0);
}

const out = path.resolve((opt("--out") || path.join(os.homedir(), "store-lists-backups")).replace(/^~(?=$|\/)/, os.homedir()));
if (out === root || out.startsWith(root + path.sep)) {
  console.error(`Refusing to write a backup inside the project folder (${root}): it could end up in Git or on the website.`);
  process.exit(1);
}
const plain = args.includes("--plain");
if (!plain && (!pass || pass.length < 12)) {
  console.error("Set BACKUP_PASSPHRASE (12 characters or more) to encrypt the backup, or pass --plain for an unencrypted one.");
  process.exit(1);
}
if (!process.env.DATABASE_URL) console.warn("DATABASE_URL isn't set: backing up this computer's local database (.data), not the live one.");

const { query, close } = await import("../server/db.js");
const snap = await B.snapshot(query);
await close();
const file = path.join(out, `store-lists-${snap.createdAt.replace(/[:.]/g, "-").replace(/-\d{3}Z$/, "Z")}${plain ? ".json.gz" : ".slbk"}`);
fs.mkdirSync(out, { recursive: true, mode: 0o700 });
fs.writeFileSync(file, B.encode(snap, plain ? null : pass), { mode: 0o600 });
B.decode(fs.readFileSync(file), plain ? null : pass); // read it back: throws if anything is off
console.log(`Backup written and checked: ${file} (${(fs.statSync(file).size / 1024).toFixed(0)} KB)\n${summary(snap)}`);

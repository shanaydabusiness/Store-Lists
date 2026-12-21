// Whole-database backups the app can make and read back itself, with no extra tools: every table in the database
// (found when the backup is made, so a table added later is included without changing this), every row, exactly.
// Photos and logos are included (their bytes, as hex). See BACKUPS.md for when and how to use it.
//
// A backup file is gzip-compressed JSON, and normally encrypted (AES-256-GCM, with a key made from a passphrase by
// scrypt). It holds notification devices' addresses and keys, so an unencrypted copy must be kept as carefully as the
// database itself.
//
// Restoring only goes into an empty database (a new one), never over data: see restore() below.
import crypto from "node:crypto";
import zlib from "node:zlib";

export const FORMAT = "store-lists-backup";
const VERSION = 1;
const MAGIC = Buffer.from("SLBK1\n");

const ident = (name) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error(`Unexpected table name: ${name}`);
  return `"${name}"`;
};

// The app's tables, parents before children (a table that references another comes after it).
export async function tables(query) {
  const { rows } = await query(`select table_name as name from information_schema.tables
    where table_schema = 'public' and table_type = 'BASE TABLE' order by table_name`);
  const { rows: refs } = await query(`
    select c.relname as child, p.relname as parent from pg_constraint k
    join pg_class c on c.oid = k.conrelid join pg_class p on p.oid = k.confrelid
    join pg_namespace n on n.oid = c.relnamespace
    where k.contype = 'f' and n.nspname = 'public' and c.relname <> p.relname`);
  const names = rows.map((r) => r.name), out = [], seen = new Set();
  const visit = (t, path = []) => {
    if (seen.has(t)) return;
    if (path.includes(t)) throw new Error(`Tables reference each other in a loop: ${[...path, t].join(" > ")}`);
    for (const r of refs) if (r.child === t && names.includes(r.parent)) visit(r.parent, [...path, t]);
    seen.add(t); out.push(t);
  };
  names.forEach((t) => visit(t));
  return out;
}

// Each row as Postgres's own JSON text, in a fixed order, so the same data always gives the same checksum.
async function rowsOf(query, table) {
  const { rows } = await query(`select row_to_json(t)::text as j from ${ident(table)} t order by 1`);
  return rows.map((r) => r.j);
}
const sha = (lines) => crypto.createHash("sha256").update(lines.join("\n")).digest("hex");

// Everything, as one object.
export async function snapshot(query, now = new Date()) {
  const out = { format: FORMAT, version: VERSION, createdAt: now.toISOString(), tables: [] };
  const { rows: [v] } = await query("select current_setting('server_version') as v");
  out.postgres = v.v;
  for (const name of await tables(query)) {
    const rows = await rowsOf(query, name);
    out.tables.push({ name, count: rows.length, sha256: sha(rows), rows });
  }
  return out;
}

// One table per line keeps a large file readable in parts; the first line says what the file is.
export function encode(snap, passphrase) {
  const { tables: list, ...head } = snap;
  const text = [JSON.stringify({ ...head, tables: list.map(({ name, count, sha256 }) => ({ name, count, sha256 })) }),
    ...list.map((t) => JSON.stringify({ name: t.name, rows: t.rows }))].join("\n") + "\n";
  const gz = zlib.gzipSync(text, { level: 9 });
  if (!passphrase) return gz;
  const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12);
  const key = crypto.scryptSync(passphrase, salt, 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  const c = crypto.createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([c.update(gz), c.final()]);
  return Buffer.concat([MAGIC, salt, iv, c.getAuthTag(), body]);
}

export const isEncrypted = (buf) => buf.subarray(0, MAGIC.length).equals(MAGIC);

// Reads a backup file back, checking every table's row count and checksum. Throws if anything is off.
export function decode(buf, passphrase) {
  let gz = buf;
  if (isEncrypted(buf)) {
    if (!passphrase) throw new Error("This backup is encrypted: set BACKUP_PASSPHRASE.");
    let o = MAGIC.length;
    const salt = buf.subarray(o, (o += 16)), iv = buf.subarray(o, (o += 12)), tag = buf.subarray(o, (o += 16));
    const key = crypto.scryptSync(passphrase, salt, 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
    const d = crypto.createDecipheriv("aes-256-gcm", key, iv); d.setAuthTag(tag);
    try { gz = Buffer.concat([d.update(buf.subarray(o)), d.final()]); }
    catch (e) { throw new Error("Couldn't decrypt this backup: wrong passphrase, or the file is damaged."); }
  }
  const lines = zlib.gunzipSync(gz).toString("utf8").split("\n").filter(Boolean);
  const head = JSON.parse(lines[0]);
  if (head.format !== FORMAT) throw new Error("This isn't a Store Lists backup.");
  if (head.version > VERSION) throw new Error(`This backup is from a newer version (${head.version}) of this tool.`);
  const body = new Map(lines.slice(1).map((l) => { const t = JSON.parse(l); return [t.name, t.rows]; }));
  const tablesOut = head.tables.map((t) => {
    const rows = body.get(t.name);
    if (!rows || rows.length !== t.count || sha(rows) !== t.sha256) throw new Error(`The backup's ${t.name} table is incomplete or damaged.`);
    return { ...t, rows };
  });
  return { ...head, tables: tablesOut };
}

// Puts a backup into an EMPTY database (one with the app's tables but no orders, people, stores or photos yet).
// All or nothing, in one transaction; afterwards each table's count and checksum must match the backup's.
// exec(schema.sql) must have run first (it makes the tables, and adds one meta row, which is replaced here).
export async function restore({ query, tx }, snap) {
  const have = new Set(await tables(query));
  const missing = snap.tables.filter((t) => !have.has(t.name)).map((t) => t.name);
  if (missing.length) throw new Error(`This database has no ${missing.join(", ")} table: is it the same app version?`);
  for (const t of ["orders", "people", "categories", "stores", "photos", "plans", "push_subs"]) {
    if (!have.has(t)) continue;
    const { rows } = await query(`select count(*)::int as n from ${ident(t)}`);
    if (rows[0].n) throw new Error(`The database to restore into isn't empty (${t} has ${rows[0].n} rows). Restore into a new database.`);
  }
  const order = (await tables(query)).filter((t) => snap.tables.some((s) => s.name === t));
  await tx(async (q) => {
    for (const t of [...order].reverse()) await q(`delete from ${ident(t)}`); // only what schema.sql just added (meta)
    for (const name of order) {
      const { rows } = snap.tables.find((t) => t.name === name);
      for (let i = 0; i < rows.length; i += 500) {
        await q(`insert into ${ident(name)} select * from json_populate_recordset(null::${ident(name)}, $1::json)`,
          [`[${rows.slice(i, i + 500).join(",")}]`]);
      }
      // serial ids carry on after the highest restored one
      const { rows: cols } = await q(`select column_name as c, pg_get_serial_sequence($1, column_name) as s
        from information_schema.columns where table_schema = 'public' and table_name = $2`, [ident(name), name]);
      for (const { c, s } of cols) {
        if (s) await q(`select setval($1, coalesce((select max(${ident(c)}) from ${ident(name)}), 0) + 1, false)`, [s]);
      }
    }
  });
  return verify(query, snap);
}

// Does this database hold exactly what the backup holds? { ok, tables: [{ name, expected, found, match }] }
export async function verify(query, snap) {
  const out = [];
  for (const t of snap.tables) {
    const rows = await rowsOf(query, t.name);
    out.push({ name: t.name, expected: t.count, found: rows.length, match: rows.length === t.count && sha(rows) === t.sha256 });
  }
  return { ok: out.every((t) => t.match), tables: out };
}

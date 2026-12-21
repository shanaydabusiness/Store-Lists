# Backups and restoring

Everything the app keeps is in one Postgres database on Railway: orders, their steps and ratings, follow-ups,
Recently Deleted, people, stores and categories, Up Next lists and their photos, budgets, Updates, notification
devices and what was sent to them, cached logos, and settings (`meta`). A backup of that database is a backup of the
whole app. The code is in Git; the data never is.

**Never put a backup in this repository, in `public/`, or anywhere the website serves.** A backup holds every order
and each notification device's address and keys. `scripts/backup.mjs` refuses to write inside the project folder,
encrypts by default, and creates files only you can read.

## What protects the data

| Layer | What it covers | Kept | Cost | Status |
| --- | --- | --- | --- | --- |
| Railway volume backups (Postgres service › Backups) | the whole database volume, restored in place | daily ~6 days, weekly ~4 weeks, monthly ~3 months (Railway's schedule) | Pro plan; backup storage billed like the volume ($0.15/GB-month) | **check**: needs the screenshots below |
| Railway point-in-time recovery | any moment in the last ~4 weeks | 4 full backups + changes | Pro plan; bucket storage | optional; only covers time after it's turned on |
| `scripts/backup.mjs` (this repo) | every table, every row, checked | as long as you keep the file | none | ready: use before every migration |
| Scheduled off-Railway copy (proposed, not built) | a daily encrypted copy outside the Railway project | 30 days | a few cents a month | needs your approval |

Railway's own backups live inside the same Railway project: deleting or wiping the Postgres volume deletes them too,
and a restore can only go back into the same project. A copy outside Railway is what protects against that.

## Before any database change (every deploy that touches `server/schema.sql`)

1. In Railway, open the **Postgres** service › **Variables**, and copy `DATABASE_PUBLIC_URL` (not `DATABASE_URL`,
   which only works inside Railway).
2. On your computer, in this project folder:

   ```bash
   BACKUP_PASSPHRASE='a long passphrase you keep in your password manager' DATABASE_URL='paste it here' node scripts/backup.mjs --out ~/store-lists-backups
   ```

   It prints each table and its row count, then reads the file back and checks every table's checksum. If Railway
   refuses the connection, add `?sslmode=no-verify` to the end of the address.
3. Keep the `.slbk` file somewhere besides this computer too (a personal cloud drive is fine: it's encrypted).
   Without the passphrase it can't be opened, by anyone, including you.

Check an existing backup any time with `BACKUP_PASSPHRASE='…' node scripts/backup.mjs --check FILE`.

Reading the whole database once is a few MB of Railway network traffic (egress), a fraction of a cent.

## Restoring

Restoring never writes over the live database. It always goes into a **new, empty** database, which you check before
switching the app to it, so the old one stays as it was until you decide.

### From a Railway backup (Pro plan)

Postgres service › **Backups** › pick one › **Restore**. Railway mounts the restored copy as the service's volume and
keeps the current one, unmounted, in case you need it; backups newer than the one restored are removed. Then
redeploy the app (or wait for its next request) and check the site.

### From a backup file

1. In Railway: **+ New › Database › PostgreSQL** (a second, empty database in the same project).
2. Copy the new database's `DATABASE_PUBLIC_URL`, then on your computer:

   ```bash
   BACKUP_PASSPHRASE='…' DATABASE_URL='the NEW database URL' node scripts/restore.mjs ~/store-lists-backups/FILE.slbk
   ```

   It creates the app's tables, loads every row in one transaction (all or nothing), sets the id counters, and checks
   every table's row count and checksum against the backup. It stops without changing anything if the database
   already has orders, people, stores or photos.
3. When it says **every table matches the backup**: app service › **Variables** › set `DATABASE_URL` to
   `${{NewPostgresName.DATABASE_URL}}`. Railway redeploys the app on the restored copy.
4. Keep the old Postgres service until you're sure, then remove it.

### Trying a restore without touching anything

```bash
BACKUP_PASSPHRASE='…' PGLITE_DIR=/tmp/restore-test node scripts/restore.mjs ~/store-lists-backups/FILE.slbk
PGLITE_DIR=/tmp/restore-test PORT=3999 SEASON_PUSH=off WRAPPED_PUSH=off node server/index.js   # look at http://localhost:3999
```

Remove `/tmp/restore-test` afterwards. (It holds the real data.) Don't open it on a phone with notifications on:
the copy holds the notification devices, though `SEASON_PUSH=off` and running away from Railway keep its scheduled
seasonal notifications from going out.

`npm test` runs the same backup › restore › compare cycle on made-up data (`test/backup.test.mjs`).

## What I need to see in Railway (screenshots)

1. **Workspace › Settings › Plan** (or Billing): Hobby or Pro. This decides whether Railway backups exist at all.
2. **Postgres service › Backups** tab: whether it's there, and any schedules or backups listed.
3. **Postgres service › Settings**, the **Volume** section: its size and how much is used.
4. **Workspace › Usage**, this month: the cost split between the app, Postgres and network.

## The proposed daily copy outside Railway (not built)

A tiny Railway **cron service** (Railway's own recommendation for off-site copies) that once a day runs
`scripts/backup.mjs` and uploads the encrypted file to a storage bucket, keeping 30 days. It runs for a few seconds a
day and is billed only for that; a few MB a day for 30 days in a bucket is about a cent a month. It needs:
a bucket (a Railway bucket, or Cloudflare R2 outside Railway), a `BACKUP_PASSPHRASE` kept in Railway's variables and
in your password manager, and your go-ahead, since it's a new Railway service.

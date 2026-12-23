#!/bin/bash
# Phase 2 production build: a demo server on ${PORT:-3330} with the nine names and made-up orders (fresh DB with FRESH=1)
S=${SCRATCH:-$(mktemp -d)}; P=${PORT:-3330}; D=$S/pgprod$P
[ -f $S/prod$P.pid ] && kill $(cat $S/prod$P.pid) 2>/dev/null; sleep 0.8
cd ${ROOT:-/home/user/Store-Lists}
start() { env -u DATABASE_URL -u PRIVATE_ACCESS PGLITE_DIR=$D PORT=$P SEED=demo SEASON_PUSH=off WRAPPED_PUSH=off OWNER_RECOVERY_KEY=demo-recovery-key-0123456789 nohup node server/index.js > $S/prod$P.log 2>&1 & echo $! > $S/prod$P.pid; for i in $(seq 40); do grep -q "running on" $S/prod$P.log && break; sleep 0.5; done; }
if [ -n "$FRESH" ]; then
  rm -rf $D $S/cookies-$P.json; start; kill $(cat $S/prod$P.pid); sleep 1.5
  node $S/nine.mjs $D >/dev/null
  node -e '
    const { PGlite } = await import("/home/user/Store-Lists/node_modules/@electric-sql/pglite/dist/index.js");
    const db = new PGlite(process.argv[1]);
    await db.query("update people set role = $1 where role = $2", ["member", "owner"]);
    await db.query("update people set role = $1 where name = $2", ["owner", "Preston"]);
    await db.query("update people set created_at = now() - interval \x271 day\x27 where created_at is null");
    await db.close();' --input-type=module $D
fi
start; tail -1 $S/prod$P.log

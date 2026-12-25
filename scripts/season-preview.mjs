// Try the seasonal themes at any moment, on this computer, with throwaway data and a pretend server clock.
//
//   npm run preview:season -- 2026-12-31T23:59:30-05:00      (any ISO time; Indianapolis is -05:00 in winter)
//
// - The server believes it is that moment (and its clock keeps running), so Christmas, Store Wrapped and New Year's
//   all switch exactly as they will on the day: leave the page open across a boundary to watch it happen.
// - A brand-new database in a temporary folder, filled with made-up data (server/seed-demo.js). DATABASE_URL and Railway's
//   variables are removed first, so the real database is never used, and no notification is ever sent from here.
// - In a tab, ?season-at=2027-01-01T00:00:05-05:00 moves only that tab's seasonal clock instead (see SEASONS.md).
// Ctrl+C stops it and deletes the temporary data.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const when = process.argv[2] || "";
if (when && !Number.isFinite(Date.parse(when))) { console.error(`Not a time: ${when}. Example: 2026-12-31T23:59:30-05:00`); process.exit(1); }
const port = Number(process.env.PREVIEW_PORT || 3301);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-season-"));
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== "DATABASE_URL" && !k.startsWith("RAILWAY_")));
const server = spawn(process.execPath, ["--import", "./test/helpers/fake-clock.mjs", "server/index.js"], {
  cwd: root, env: { ...env, SEED: env.SEED || "demo", PGLITE_DIR: dir, PORT: String(port), FAKE_NOW: when, SEASONS_ON: "1", SEASON_PUSH: "off", WRAPPED_PUSH: "off" }, stdio: ["ignore", "pipe", "inherit"],
});
server.stdout.on("data", (d) => {
  const s = String(d);
  if (!s.includes("running on")) return process.stdout.write(s);
  console.log(`\nStore Lists seasonal preview (throwaway data${when ? `, server clock at ${when}` : ""}): http://localhost:${port}/`);
  console.log("Ctrl+C to stop (the throwaway data is deleted).\n");
});
let stopping = false;
const stop = () => { if (stopping) return; stopping = true; server.kill("SIGTERM"); setTimeout(() => { if (server.exitCode === null) server.kill("SIGKILL"); }, 5000).unref(); };
server.on("exit", (code) => { fs.rmSync(dir, { recursive: true, force: true }); process.exit(stopping ? 0 : code ?? 1); });
process.on("SIGINT", stop);
process.on("SIGTERM", stop);

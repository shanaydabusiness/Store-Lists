// Try the app on your phone over your own Wi-Fi, with throwaway data.
//
//   npm run preview:phone            (then open the address it prints on your phone, on the same Wi-Fi)
//
// - Starts the app with a brand-new database in a temporary folder, filled with made-up data (server/seed-demo.js;
//   SEED=real npm run preview:phone uses the real starting data, server/seed-data.js, instead).
//   Nothing you do in the preview reaches the real database: DATABASE_URL and Railway's variables are removed first.
// - Only your own network can reach it (no tunnel, nothing public). Ctrl+C stops it and deletes the temporary data.
// - ?xmas=on in the address turns the Christmas theme on in that tab even outside December; ?xmas=off shows the regular app.
// - Notifications can't be tested this way (phones only allow them on https).
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const port = Number(process.env.PREVIEW_PORT || 3300);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-lists-preview-"));

const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== "DATABASE_URL" && !k.startsWith("RAILWAY_")));
const server = spawn(process.execPath, ["server/index.js"], { cwd: root, env: { ...env, SEED: env.SEED || "demo", PGLITE_DIR: dir, PORT: String(port) }, stdio: ["ignore", "pipe", "inherit"] });

// this computer's addresses on the local network (Wi-Fi / Ethernet), IPv4 only
const lan = Object.values(os.networkInterfaces()).flat()
  .filter((a) => a && a.family === "IPv4" && !a.internal && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address))
  .map((a) => a.address);

server.stdout.on("data", (d) => {
  const s = String(d);
  if (!s.includes("running on")) return process.stdout.write(s);
  console.log("\nStore Lists preview, with throwaway data (your real data is not used or changed).\n");
  if (lan.length) {
    console.log("On your phone (same Wi-Fi as this computer), open:");
    lan.forEach((ip) => console.log(`  http://${ip}:${port}/?xmas=on`));
  } else console.log("No Wi-Fi address found for this computer: connect it to the same Wi-Fi as your phone and run this again.");
  console.log(`\nOn this computer: http://localhost:${port}/?xmas=on`);
  console.log("If your computer asks whether to accept incoming connections for node, choose Allow.");
  console.log("Ctrl+C to stop (the throwaway data is deleted).\n");
});

let stopping = false;
const stop = () => {
  if (stopping) return; stopping = true;
  server.kill("SIGTERM");
  setTimeout(() => { if (server.exitCode === null) server.kill("SIGKILL"); }, 5000).unref();
};
server.on("exit", (code) => { fs.rmSync(dir, { recursive: true, force: true }); process.exit(stopping ? 0 : code ?? 1); });
process.on("SIGINT", stop);
process.on("SIGTERM", stop);

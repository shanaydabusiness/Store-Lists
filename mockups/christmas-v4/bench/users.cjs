// Several friends at once, against a LOCAL copy only: N clients fetch /api/state together, 10 rounds.
// Reports latency and the server's CPU time per request and memory (Linux /proc).  APP_URL=http://localhost:3123 node users.cjs
const http = require("http"), fs = require("fs"), { execSync } = require("child_process");
const APP = (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
if (/railway/.test(APP)) process.exit(1);
const pid = +process.env.SERVER_PID || +(execSync("ps -eo pid,args").toString().split("\n").find((x) => /node .*server\/index\.js/.test(x)) || "0").trim().split(" ")[0];
const proc = () => { const st = fs.readFileSync(`/proc/${pid}/stat`, "utf8").split(") ")[1].split(" "); return { cpuS: (+st[11] + +st[12]) / 100, rssMB: Math.round(+/VmRSS:\s+(\d+)/.exec(fs.readFileSync(`/proc/${pid}/status`, "utf8"))[1] / 1024) }; };
const get = (p, h = {}) => new Promise((res) => { const t = Date.now(); http.get(APP + p, { headers: h }, (r) => { let n = 0; r.on("data", (c) => (n += c.length)); r.on("end", () => res({ ms: Date.now() - t, bytes: n, status: r.statusCode })); }); });
(async () => {
  const idle0 = proc(); await new Promise((r) => setTimeout(r, 60000)); const idle1 = proc();
  console.log(JSON.stringify({ serverIdle: { rssMB: idle1.rssMB, cpuMsPerMinuteIdle: Math.round((idle1.cpuS - idle0.cpuS) * 1000) } }));
  for (const n of [1, 5, 10, 25, 50]) {
    const a = proc(), lat = []; let bytes = 0;
    for (let r = 0; r < 10; r++) (await Promise.all(Array.from({ length: n }, () => get("/api/state")))).forEach((x) => { lat.push(x.ms); bytes = x.bytes; });
    const b = proc(); lat.sort((x, y) => x - y);
    console.log(JSON.stringify({ users: n, requests: n * 10, p50ms: lat[lat.length >> 1], p95ms: lat[Math.floor(lat.length * 0.95)], cpuMsPerRequest: +(((b.cpuS - a.cpuS) * 1000) / (n * 10)).toFixed(1), rssMB: b.rssMB, bytes }));
  }
  const s = await get("/app.js"), g = await get("/app.js", { "accept-encoding": "gzip, br" });
  console.log(JSON.stringify({ appJsBytes: s.bytes, appJsBytesWhenGzipAsked: g.bytes }));
})();

// Test helpers for the Phase 2 production build (demo server, made-up data)
const { chromium } = require("playwright");
const BASE = process.env.BASE || "http://localhost:3330";
const KEY = "demo-recovery-key-0123456789";
let ownerCookie = null;
async function cookieFor(browser, name) {
  const ctx = await browser.newContext();
  const r = ctx.request;
  if (!ownerCookie) {
    const a = await r.post(BASE + "/api/auth/recover", { data: { key: KEY }, headers: { origin: BASE } });
    if (!a.ok()) throw new Error("recover: " + (await a.text()));
    ownerCookie = (await ctx.cookies()).find(c => c.name === "sl_device");
  }
  if (name === "Preston") { await ctx.close(); return ownerCookie; }
  const oc = await browser.newContext(); await oc.addCookies([ownerCookie]);
  const st = await (await oc.request.get(BASE + "/api/state")).json();
  const id = st.people.find(p => p.name === name).id;
  const inv = await (await oc.request.post(`${BASE}/api/admin/members/${id}/invites`, { data: {}, headers: { origin: BASE } })).json();
  await oc.close(); await ctx.close();
  const jc = await browser.newContext(), r2 = jc.request;
  const j = await r2.post(BASE + "/api/auth/invite/accept", { data: { token: inv.link.split("#i=")[1] }, headers: { origin: BASE } });
  if (!j.ok()) throw new Error("join: " + (await j.text()));
  const c = (await jc.cookies()).find(c => c.name === "sl_device"); await jc.close(); return c;
}
const fs = require("fs"), CF = __dirname + "/cookies-" + new URL(BASE).port + ".json";
const cookies = fs.existsSync(CF) ? JSON.parse(fs.readFileSync(CF, "utf8")) : {};
if (cookies.Preston) ownerCookie = cookies.Preston;
async function as(browser, name, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, ...opts });
  if (name) { if (!cookies[name]) { cookies[name] = await cookieFor(browser, name); cookies.Preston ||= ownerCookie; fs.writeFileSync(CF, JSON.stringify(cookies)); } await ctx.addCookies([cookies[name]]); }
  const page = await ctx.newPage();
  page.errors = [];
  page.on("pageerror", e => page.errors.push(String(e)));
  page.on("console", m => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) page.errors.push(m.text()); });
  page.on("response", r => { if (r.status() >= 400 && !/\/api\/logo/.test(r.url())) page.errors.push(r.status() + " " + r.url()); });
  return page;
}
// A real photo-like JPEG made in the browser (gradient + shapes), w×h
async function photo(page, w, h, type = "image/jpeg") {
  const b64 = await page.evaluate(async ([w, h, type]) => {
    const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d");
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, "#1b2a6b"); gr.addColorStop(.6, "#c2577a"); gr.addColorStop(1, "#ffb26b");
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++) { g.fillStyle = `hsla(${i * 37 % 360},70%,60%,.5)`; g.beginPath(); g.arc((i * 997) % w, (i * 613) % h, 5 + (i % 40), 0, 7); g.fill(); }
    const blob = await new Promise(r => c.toBlob(r, type, .92));
    const buf = new Uint8Array(await blob.arrayBuffer()); let s = ""; for (const x of buf) s += String.fromCharCode(x); return btoa(s);
  }, [w, h, type]);
  return Buffer.from(b64, "base64");
}
module.exports = { BASE, as, photo, chromium };

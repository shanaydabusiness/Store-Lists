// Mockup: the tab and notification icons in New Year's gold, beside today's. Run: node mockups/gold-icons/make.cjs
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const BAG = c => `<g fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 22h28l-2.5 26h-23L18 22Z"/><path d="M25 22a7 7 0 0 1 14 0"/></g>`;
const grad = (id, a, b, c) => `<linearGradient id="${id}" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
const svg = s => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${s}</svg>`;
fs.writeFileSync(path.join(__dirname, "a.svg"), svg(`<defs>${grad("g", "#f9e7b4", "#d3a452", "#94672a")}</defs><rect width="64" height="64" rx="16" fill="url(#g)"/>${BAG("#1c1407")}`));
fs.writeFileSync(path.join(__dirname, "b.svg"), svg(`<defs>${grad("g", "#fff0c2", "#e6bb62", "#b07d30")}</defs><rect width="64" height="64" rx="16" fill="#14100a"/><rect x="1.500" y="1.500" width="61" height="61" rx="14.500" fill="none" stroke="#c99a4a" stroke-width="3"/>${BAG("url(#g)")}`));
const uri = f => `data:image/svg+xml;base64,${fs.readFileSync(f).toString("base64")}`;
const I = { now: uri(path.join(__dirname, "../../public/icon.svg")), a: uri(path.join(__dirname, "a.svg")), b: uri(path.join(__dirname, "b.svg")) };
const tab = (i, dark) => `<div class="tabs ${dark ? "dk" : ""}"><span class="tab"><img src="${i}" width="16" height="16">Store Lists<em>×</em></span><span class="off">New tab</span></div>`;
const note = (i, t, b) => `<div class="note"><div><small>Store Lists · now</small><b>${t}</b><p>${b}</p></div><img src="${i}" width="44" height="44"></div>`;
const col = (k, t, s) => `<section><h2>${t}</h2><p class="s">${s}</p><img src="${I[k]}" width="104" height="104"><h3>Browser tab</h3>${tab(I[k], 1)}${tab(I[k], 0)}<h3>Notification</h3>${note(I[k], "🎉 Happy New Year, Squiggas!", "New year, same questionable financial decisions. Here's to 2027.")}${note(I[k], "📦 Zara package was delivered", "Louisville, KY · 2:14 PM")}</section>`;
(async () => {
  const br = await chromium.launch(), p = await br.newPage({ viewport: { width: 1200, height: 660 }, deviceScaleFactor: 2 });
  await p.setContent(`<style>*{box-sizing:border-box}body{margin:0;background:#0f0f11;color:#f5f5f7;font-family:Inter,sans-serif;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px;padding:28px}
    section{background:#1c1c1e;border-radius:22px;padding:22px}h2{font-size:21px;margin:0}.s{color:#a1a1a6;font-size:14px;margin:4px 0 18px}h3{font-size:13px;font-weight:500;color:#a1a1a6;margin:20px 0 8px}
    .tabs{display:flex;align-items:end;gap:10px;background:#dee1e6;padding:7px 8px 0;border-radius:10px;font-size:12px;color:#333;margin-bottom:8px;overflow:hidden}.tab{display:flex;align-items:center;gap:8px;background:#fff;padding:8px 10px;border-radius:9px 9px 0 0;width:190px}.tab em{margin-left:auto;font-style:normal;color:#777}.off{padding:8px 4px;color:#666}
    .dk{background:#202124;color:#e8eaed}.dk .tab{background:#35363a}.dk .off,.dk em{color:#9aa0a6!important}
    .note{display:flex;gap:12px;align-items:center;justify-content:space-between;background:#2b2b2f;border-radius:18px;padding:13px 14px;margin-bottom:8px;font-size:13px}.note b{display:block;font-size:14px;margin:3px 0}.note p{margin:0;color:#c7c7cc;line-height:1.35}.note small{color:#98989d;font-size:12px}.note img{flex:none}</style>
    ${col("now", "Now", "What everyone sees today")}${col("a", "A. Gold", "Matches the logo in the app right now")}${col("b", "B. Black and gold", "Matches the page behind it")}`);
  await p.waitForTimeout(300); await p.screenshot({ path: path.join(__dirname, "options.png"), fullPage: true }); await br.close();
})();

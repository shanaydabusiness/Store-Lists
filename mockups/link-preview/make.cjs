// The picture people see when the changelog link is shared (1200x630). Run: node mockups/link-preview/make.cjs
// Words to change for the next update are in CARDS. Screens are the real app with made-up data.
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const img = f => `data:image/png;base64,${fs.readFileSync(path.join(__dirname, f)).toString("base64")}`;
const BAG = `<svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M5.500 8h13l-1 12h-11z"/><path d="M9 8V7a3 3 0 0 1 6 0v1"/></svg>`;
const CARDS = {
  gold: { a: "Where's my", b: "package?", sub: "Now you'll know. Plus order tags, return countdowns and gold everywhere.", shot: "src-gold.png",
    css: `body{background:radial-gradient(760px 520px at 88% 8%,#5a431880,transparent),radial-gradient(620px 420px at 0 100%,#4a34104d,transparent),#0b0906}
      .b{background-image:linear-gradient(170deg,#fff0bf 10%,#e2b557 50%,#a8742a)} .logo{background:linear-gradient(150deg,#f3d58b,#a8742a);color:#1a1206} .shot{background-color:#16120c;box-shadow:0 40px 90px #000c,0 0 0 1.5px #8a6a2e80,0 0 110px #d9a44133}` },
  color: { a: "Where's my", b: "package?", sub: "Now you'll know. Plus order tags and return countdowns.", shot: "../changelog/s-packages.png",
    css: `body{background:radial-gradient(800px 560px at 96% 0,#4b3aa59c,transparent),radial-gradient(640px 460px at 0 100%,#0a5fb866,transparent),radial-gradient(600px 420px at 100% 100%,#a83a5e66,transparent),#131316}
      .b{background-image:linear-gradient(95deg,#1a8cff,#7d5cff 50%,#ff5f86)} .logo{background:linear-gradient(140deg,#1a8cff,#7d5cff 55%,#ff5f86);color:#fff} .shot{background-color:#1f1f21;box-shadow:0 40px 90px #000b,0 0 0 1.5px #ffffff1c,0 0 120px #7d5cff40}` },
  // December 28, 2026: order notes. at: where the picture sits, when it isn't the usual place
  note: { a: "Which size", b: "was it?", sub: "Now you can write it down.", shot: "src-note.png", gold: true, at: "top:64px;height:452px;background-position:0 100%" },
};
let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const confetti = () => Array.from({ length: 46 }, () => { const x = R() * 1200, y = R() * 630; if (x < 640 && y > 170 && y < 600) return ""; const s = 5 + R() * 9;
  return `<i style="left:${x}px;top:${y}px;width:${s}px;height:${s * (R() > .5 ? .45 : 1)}px;transform:rotate(${R() * 180}deg);opacity:${.25 + R() * .6};background:${["#f6dc98", "#d9a441", "#fff4d0"][Math.floor(R() * 3)]}"></i>`; }).join("");
(async () => {
  for (const c of Object.values(CARDS)) if (c.gold) c.css = CARDS.gold.css;
  const br = await chromium.launch(), p = await br.newPage({ viewport: { width: 1200, height: 630 } });
  for (const [n, c] of Object.entries(CARDS)) {
    await p.setContent(`<style>*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;overflow:hidden;position:relative;font-family:Inter,sans-serif;color:#f7f3ea}
      .say{position:absolute;left:64px;top:62px;width:600px} .top{display:flex;align-items:center;gap:18px;font-size:32px;font-weight:600} .logo{width:64px;height:64px;border-radius:17px;display:grid;place-items:center}
      h1{font-family:"Inter Display",Inter;font-weight:800;font-size:108px;line-height:1;letter-spacing:-.045em;margin:52px 0 30px} .b{display:block;padding-bottom:16px;-webkit-background-clip:text;background-clip:text;color:transparent}
      p{margin:0;font-size:32px;line-height:1.32;color:#c9c3b6;font-weight:500;width:540px} .conf i{position:absolute;border-radius:2px}
      .shot{position:absolute;left:676px;top:52px;width:484px;height:660px;border-radius:38px;transform:rotate(-4deg);background:url(${img(c.shot)}) 0 -222px/484px auto no-repeat} ${c.css} .shot{${c.at || ""}}</style>
      ${n === "gold" || c.gold ? `<div class="conf">${confetti()}</div>` : ""}<div class="shot"></div><div class="say"><div class="top"><span class="logo">${BAG}</span>What's new</div><h1>${c.a}<span class="b">${c.b}</span></h1><p>${c.sub}</p></div>`);
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200);
    await p.screenshot({ path: path.join(__dirname, `${n}.png`) });
  }
  // side by side, at the size a chat app shows them
  const q = await br.newPage({ viewport: { width: 1140, height: 420 }, deviceScaleFactor: 2 });
  await q.setContent(`<style>body{margin:0;background:#313338;font-family:Inter,sans-serif;color:#dbdee1;display:grid;grid-template-columns:1fr 1fr;gap:28px;padding:28px}h2{font-size:17px;margin:0 0 12px}.e{background:#2b2d31;border-left:4px solid #45474d;border-radius:5px;padding:14px 16px 16px}b{color:#5aa9f7;font-size:16px}p{font-size:14px;margin:8px 0 14px}img{width:100%;border-radius:5px;display:block}</style>
    ${[["A. New Year's gold", "gold"], ["B. Your site's colors", "color"]].map(([t, f]) => `<div><h2>${t}</h2><div class="e"><b>What's new in Store Lists</b><p>Try out Artifacts created by Claude users</p><img src="${img(f + ".png")}"></div></div>`).join("")}`);
  await q.waitForTimeout(300); await q.screenshot({ path: path.join(__dirname, "options.png") });
  await br.close();
})();

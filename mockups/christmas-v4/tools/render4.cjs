// APP_URL=http://localhost:3000/ node render4.cjs <name> [views=orders,stores,next] [devices=desk,phone] [scale] [outdir] [full]
// <name> only names the files. Env: CANDY=control|classic|glossy|snow|frost, EXPLORE=1 (open the village), GO=station|friend:f1|...
// devices: desk (1280), desk1024, desk1440, phone (390), phone360, phone430
const { chromium } = require('playwright'); const fs = require('fs');
const T = require('path').join(__dirname, '../themes/');
const APP = process.env.APP_URL || 'http://localhost:3000/';
const [v, views = 'orders,stores,next', devs = 'desk,phone', scale = '1', out = '.', full = ''] = process.argv.slice(2);
const VP = { desk: [1280, 900], desk1024: [1024, 800], desk1440: [1440, 900], phone: [390, 844], phone360: [360, 760], phone430: [430, 932] };
(async () => {
  const b = await chromium.launch();
  for (const dev of devs.split(',')) for (const view of views.split(',')) {
    const [w, h] = VP[dev];
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: +scale });
    const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !m.text().includes('404') && errs.push(m.text()));
    await p.goto(APP); await p.waitForTimeout(1400);
    if (view !== 'orders') { await p.click(`.seg button[data-view="${view}"]`); await p.waitForTimeout(700); }
    for (const f of (process.env.CSS||'kit.css,npad.css,npad4.css,village.css').split(',')) await p.addStyleTag({ content: fs.readFileSync(T + f, 'utf8') });
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
    for (const f of (process.env.JS||'kit.js,npad-art.js,npad4-art.js,npad.js,candy.js,village-art.js,village.js').split(',')) await p.addScriptTag({ content: fs.readFileSync(T + f, 'utf8') });
    await p.evaluate(({ v, view, w }) => XK.apply(document.body, (v.startsWith('npad') ? v : 'npad-' + v), { view, phone: w <= 640 }), { v, view, w });
    if (process.env.CANDY) await p.evaluate((c) => XK.candy(document.body, c), process.env.CANDY);
    await p.waitForTimeout(900);
    if (process.env.EXPLORE) { await p.evaluate(()=>XK.village.open(document.body,{from:'button'})); await p.waitForTimeout(+process.env.EXPLORE||2600); if (process.env.GO) { await p.evaluate((g)=>document.querySelector(`.xv-places [data-go="${g}"]`).click(), process.env.GO); await p.waitForTimeout(1400); } }
    await p.screenshot({ path: `${out}/${v}-${view}-${dev}${process.env.CANDY ? '-' + process.env.CANDY : ''}${process.env.EXPLORE ? '-xv' + (process.env.GO ? '-' + process.env.GO.replace(':','') : '') : ''}.png`, fullPage: !!full });
    if (errs.length) console.log('ERR', view, dev, errs.join(' | '));
    await p.close();
  }
  await b.close();
})();

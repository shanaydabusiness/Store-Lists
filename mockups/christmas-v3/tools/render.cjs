// node render.cjs <variant a|b|c> [views=orders,stores,next] [devices=desk,phone] [scale] [outdir]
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
    for (const f of ['kit.css', 'npad.css']) await p.addStyleTag({ content: fs.readFileSync(T + f, 'utf8') });
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
    for (const f of ['kit.js', 'npad-art.js', 'npad.js']) await p.addScriptTag({ content: fs.readFileSync(T + f, 'utf8') });
    await p.evaluate(({ v, view, w }) => XK.apply(document.body, 'npad-' + v, { view, phone: w <= 640 }), { v, view, w });
    await p.waitForTimeout(900);
    await p.screenshot({ path: `${out}/${v}-${view}-${dev}.png`, fullPage: !!full });
    if (errs.length) console.log('ERR', view, dev, errs.join(' | '));
    await p.close();
  }
  await b.close();
})();

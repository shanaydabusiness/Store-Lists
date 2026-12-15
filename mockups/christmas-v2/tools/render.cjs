// node render.cjs <theme> [views=orders,stores,next] [devices=desk,phone] [scale]
const { chromium } = require('playwright'); const fs = require('fs');
const T = require('path').join(__dirname, '../themes/');
const APP = process.env.APP_URL || 'http://localhost:3000/';
const [theme, views = 'orders,stores,next', devs = 'desk,phone', scale = '1'] = process.argv.slice(2);
const VP = { desk: { width: 1280, height: 900 }, phone: { width: 390, height: 844 } };
(async () => {
  const b = await chromium.launch();
  for (const dev of devs.split(',')) for (const view of views.split(',')) {
    const p = await b.newPage({ viewport: VP[dev], deviceScaleFactor: +scale });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(APP); await p.waitForTimeout(1400);
    if (view !== 'orders') { await p.click(`.seg button[data-view="${view}"]`); await p.waitForTimeout(700); }
    for (const f of ['kit.css', theme + '.css']) await p.addStyleTag({ content: fs.readFileSync(T + f, 'utf8') });
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
    for (const f of ['kit.js', theme + '.js']) await p.addScriptTag({ content: fs.readFileSync(T + f, 'utf8') });
    await p.evaluate(({ theme, view, dev }) => XK.apply(document.body, theme, { view, phone: dev === 'phone' }), { theme, view, dev });
    await p.waitForTimeout(900);
    await p.screenshot({ path: `${theme}-${view}-${dev}.png` });
    if (errs.length) console.log('ERR', view, dev, errs.join(' | '));
    await p.close();
  }
  await b.close();
})();

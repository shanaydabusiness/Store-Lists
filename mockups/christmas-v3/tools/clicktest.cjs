// node clicktest.cjs <variant> [device] : taps every target in the scene and reports what changed
const { chromium } = require('playwright'); const fs = require('fs');
const T = require('path').join(__dirname, '../themes/');
const APP = process.env.APP_URL || 'http://localhost:3000/';
const [v = 'b', dev = 'desk', out = '.'] = process.argv.slice(2);
const VP = { desk: [1280, 900], phone: [390, 844] };
(async () => {
  const b = await chromium.launch();
  const [w, h] = VP[dev];
  const p = await b.newPage({ viewport: { width: w, height: h } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(APP); await p.waitForTimeout(1400);
  for (const f of ['kit.css', 'npad.css']) await p.addStyleTag({ content: fs.readFileSync(T + f, 'utf8') });
  for (const f of ['kit.js', 'npad-art.js', 'npad.js']) await p.addScriptTag({ content: fs.readFileSync(T + f, 'utf8') });
  await p.evaluate(({ v, w }) => XK.apply(document.body, 'npad-' + v, { view: 'orders', phone: w <= 640 }), { v, w });
  await p.waitForTimeout(600);
  const hots = await p.evaluate(() => [...document.querySelectorAll('[data-hot]')].map(e => { const r = e.getBoundingClientRect(); return { key: e.dataset.hot, mode: e.dataset.mode, x: r.left + r.width / 2, y: r.top + r.height / 2 + scrollY, w: Math.round(r.width), h: Math.round(r.height) }; }));
  console.log('targets', hots.map(t => `${t.key}:${t.mode}(${t.w}x${t.h})`).join(' '));
  // outline them for a picture
  await p.addStyleTag({ content: '.xk-hot, .xk-capbtn { outline: 2px solid #3cf !important; }' });
  await p.screenshot({ path: `${out}/hot-${v}-${dev}.png` });
  for (const t of hots) {
    await p.mouse.click(t.x, t.y - await p.evaluate(() => scrollY));
    await p.waitForTimeout(250);
  }
  const cls = await p.evaluate(() => [...document.body.classList].filter(c => c.startsWith('fx-')).join(' '));
  const hub = await p.evaluate(() => document.querySelector('.xk-hubn')?.textContent);
  const sheet = await p.evaluate(() => !!document.querySelector('#statBackdrop.open, #backdrop.open'));
  console.log('after taps:', cls, '| presents found:', hub, '| a sheet opened by mistake:', sheet);
  await p.waitForTimeout(500);
  await p.screenshot({ path: `${out}/tapped-${v}-${dev}.png` });
  if (errs.length) console.log('ERR', errs.join(' | '));
  await b.close();
})();

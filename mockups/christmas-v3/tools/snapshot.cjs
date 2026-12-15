// Snapshot each variant/view/device into markup for the design canvas.
// APP_URL=http://localhost:3000/ node snapshot.cjs [a,b,c] [outdir]
// Taps become onClick holes, the root class gains {{fxCls}}, the clock hands read {{clockH}}/{{clockM}}.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const T = path.join(__dirname, '../themes/');
const APP = process.env.APP_URL || 'http://localhost:3000/';
const VARS = (process.argv[2] || 'a,b,c').split(',');
const OUT = process.argv[3] || 'snap';
fs.mkdirSync(OUT, { recursive: true });
const VP = { desk: { width: 1280, height: 900 }, phone: { width: 390, height: 844 } };
const jobs = [];
for (const v of VARS) for (const [view, dev] of [['orders', 'desk'], ['stores', 'desk'], ['next', 'desk'], ['orders', 'phone'], ['stores', 'phone'], ['next', 'phone']]) jobs.push([v, view, dev]);

(async () => {
  const b = await chromium.launch();
  for (const [v, view, dev] of jobs) {
    const p = await b.newPage({ viewport: VP[dev] });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(APP); await p.waitForTimeout(1400);
    if (view !== 'orders') { await p.click(`.seg button[data-view="${view}"]`); await p.waitForTimeout(800); }
    for (const f of ['kit.css', 'npad.css']) await p.addStyleTag({ content: fs.readFileSync(T + f, 'utf8') });
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
    const phone = dev === 'phone';
    // trim to a frame's worth of content before the theme measures anything
    await p.evaluate(({ phone }) => {
      const list = document.querySelector('#list');
      if (list) { [...list.children].slice(2).forEach(e => e.remove()); const g = list.querySelector('.group'); if (g) [...g.children].slice(phone ? 5 : 7).forEach(e => e.remove()); }
      const cards = document.querySelector('#cards');
      if (cards) { [...cards.children].slice(1).forEach(e => e.remove()); cards.querySelectorAll('.chips').forEach(c => [...c.children].slice(phone ? 10 : 15).forEach(e => e.remove())); }
      const plans = document.querySelector('#plans');
      if (plans) [...plans.children].slice(phone ? 3 : 6).forEach(e => e.remove());
    }, { phone });
    for (const f of ['kit.js', 'npad-art.js', 'npad.js']) await p.addScriptTag({ content: fs.readFileSync(T + f, 'utf8') });
    await p.evaluate(({ v, view, phone }) => XK.apply(document.body, 'npad-' + v, { view, phone }), { v, view, phone });
    await p.waitForTimeout(500);
    if (phone && view === 'orders') {
      await p.click('.stat .stat-label, .stat', { position: { x: 30, y: 60 } }).catch(() => p.evaluate(() => document.querySelector('.stat').click()));
      await p.waitForTimeout(500);
      await p.evaluate(() => { window.__statClone = document.querySelector('#statBackdrop').cloneNode(true); document.querySelector('#statClose').click(); });
      await p.waitForTimeout(400);
      await p.evaluate(() => document.querySelector('#newBtn').click()); await p.waitForTimeout(500);
      await p.evaluate(() => { window.__newClone = document.querySelector('#backdrop').cloneNode(true); document.querySelector('#closeBtn').click(); });
      await p.waitForTimeout(400);
    }
    const out = await p.evaluate(({ phone, view }) => {
      if (phone) {
        document.querySelectorAll('.seg button[data-view]').forEach(bn => bn.setAttribute('data-dc-click', { orders: 'goOrders', stores: 'goStores', next: 'goNext' }[bn.dataset.view]));
        const nb = document.querySelector('#newBtn'); if (nb) nb.setAttribute('data-dc-click', 'openNew');
        document.querySelectorAll('.stat').forEach(s => s.setAttribute('data-dc-click', 'openStat'));
      }
      document.querySelectorAll('[data-hot]').forEach(h => h.setAttribute('data-dc-click', 'tap' + h.getAttribute('data-hot')));
      const fixVars = (root) => root.querySelectorAll('[style*="--"]').forEach(el => {
        const cs = getComputedStyle(el.isConnected ? el : document.body);
        const keep = ['background-color', 'background-image', 'color', 'border-color'].map(k => `${k}: ${cs.getPropertyValue(k)}`).join('; ');
        const rest = el.getAttribute('style').split(';').filter(d => d.trim() && !d.trim().startsWith('--')).join(';');
        el.setAttribute('style', (rest ? rest + '; ' : '') + keep);
      });
      fixVars(document);
      const logos = new Set();
      const VOID = new Set(['input', 'img', 'br', 'hr', 'meta', 'link', 'source', 'wbr', 'area', 'col', 'embed']);
      const DROP = new Set(['autocomplete', 'data-id', 'data-logo', 'title', 'tabindex', 'loading', 'decoding', 'spellcheck', 'autocapitalize', 'inputmode', 'list', 'role']);
      const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\{\{/g, '{&#123;');
      const escA = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/\{\{/g, '{&#123;');
      function ser(n) {
        if (n.nodeType === 3) return esc(n.data.replace(/\s+/g, ' '));
        if (n.nodeType !== 1) return '';
        let tag = n.localName;
        if (['script', 'template', 'datalist', 'style', 'noscript'].includes(tag)) return '';
        if (n.hasAttribute('hidden')) return '';
        if (tag === 'img') {
          if (!n.complete || !n.naturalWidth) return '';
          const m = (n.getAttribute('src') || '').match(/name=([^&]+)/); if (m) { const nm = decodeURIComponent(m[1]); logos.add(nm); n.setAttribute('src', `__LOGO:${nm}__`); }
        }
        const cls = n.getAttribute('class') || '';
        // the scene's tap targets are real buttons on the canvas
        if (tag === 'span' && /\bxk-(hot|capbtn)\b/.test(cls)) tag = 'button';
        let a = tag === 'button' && !n.hasAttribute('type') ? ' type="button"' : '';
        if (/\bxk-capbtn\b/.test(cls) && !n.hasAttribute('aria-label')) a += ' aria-label="Knock the snow off"';
        for (const at of n.attributes) {
          if (DROP.has(at.name) || at.name.startsWith('on')) continue;
          if (at.name === 'data-dc-click') { a += ` onClick="__H:${at.value}__"`; continue; }
          let val = at.value;
          if (tag === 'button' && at.name === 'type' && val === 'submit') val = 'button';
          if (tag === 'input' && at.name === 'value') continue;
          if (at.name === 'style' && n.hasAttribute('data-clock')) val = val.replace(/rotate\([^)]*\)/, `rotate(__H:clock${n.getAttribute('data-clock').toUpperCase()}__deg)`);
          a += ` ${at.name}="${escA(val)}"`;
        }
        if (VOID.has(tag)) return `<${tag}${a}>`;
        if (/\bxk-hubn\b/.test(cls)) return `<${tag}${a}>__H:hubN__</${tag}>`;
        if (/\bxk-toast\b/.test(cls)) return `<${tag}${a.replace(/class="xk-toast"/, 'class="xk-toast __H:toastCls__"')}>__H:toastTxt__</${tag}>`;
        return `<${tag}${a}>${[...n.childNodes].map(c => ser(c)).join('')}</${tag}>`;
      }
      document.querySelectorAll('main > section').forEach(s => { if (s.hidden) s.remove(); });
      const KEEP = '.n-scene, .n-flight, .n-lanes, .n-front, .n-bank, .n-margin, header.bar, main, .xk-snow, .xk-hots';
      const parts = [...document.body.children].filter(e => e.matches(KEEP)).map(e => [e.className.baseVal ?? e.className, ser(e)]);
      const sheets = {};
      if (window.__statClone) {
        const close = (c, id) => { const x = c.querySelector(id); if (x) x.setAttribute('data-dc-click', 'closeSheet'); };
        const s = window.__statClone; s.classList.add('open'); close(s, '#statClose'); fixVars(s); sheets.stat = ser(s);
        const nw = window.__newClone; nw.classList.add('open'); close(nw, '#closeBtn'); const sv = nw.querySelector('#saveBtn'); if (sv) sv.setAttribute('data-dc-click', 'closeSheet'); fixVars(nw); sheets.newOrder = ser(nw);
      }
      const hots = {}; document.querySelectorAll('[data-hot]').forEach(h => { hots[h.getAttribute('data-hot')] = h.getAttribute('data-mode'); });
      const sc = document.querySelector('.n-scene');
      const stats = document.querySelector('#stats');
      const sr = stats && stats.getBoundingClientRect();
      return { parts, sheets, hots, logos: [...logos], height: Math.ceil(document.body.scrollHeight), sceneH: sc ? Math.ceil(sc.getBoundingClientRect().height) : 0,
        stats: sr ? [sr.top + scrollY, sr.height] : null, cls: document.body.className.replace(/\s+/g, ' ').trim() };
    }, { phone, view });
    fs.writeFileSync(`${OUT}/${v}-${view}-${dev}.json`, JSON.stringify(out));
    console.log(v, view, dev, Math.round(out.parts.reduce((n, x) => n + x[1].length, 0) / 1024) + 'K', out.height, Object.keys(out.hots).join(','), errs.length ? 'ERR ' + errs.join(' | ') : '', out.sheets.stat ? 'sheets' : '');
    await p.close();
  }
  await b.close();
})();

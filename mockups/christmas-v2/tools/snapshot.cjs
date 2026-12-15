// Snapshot each theme/view/device into serializable markup for the design canvas.
// node snap2.cjs [themes]
const { chromium } = require('playwright'); const fs = require('fs');
const T = require('path').join(__dirname, '../themes/');
const APP = process.env.APP_URL || 'http://localhost:3000/';
const THEMES = (process.argv[2] || 'after-dark,old-money,north-pole,northern-lights').split(',');
const VP = { desk: { width: 1280, height: 900 }, phone: { width: 390, height: 844 } };
const jobs = [];
for (const t of THEMES) for (const [view, dev] of [['orders', 'desk'], ['stores', 'desk'], ['next', 'desk'], ['orders', 'phone'], ['stores', 'phone'], ['next', 'phone']]) jobs.push([t, view, dev]);

(async () => {
  const b = await chromium.launch();
  for (const [theme, view, dev] of jobs) {
    const p = await b.newPage({ viewport: VP[dev] });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(APP); await p.waitForTimeout(1400);
    if (view !== 'orders') { await p.click(`.seg button[data-view="${view}"]`); await p.waitForTimeout(800); }
    for (const f of ['kit.css', theme + '.css']) await p.addStyleTag({ content: fs.readFileSync(T + f, 'utf8') });
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
    const proto = dev === 'phone';
    // trim to a frame's worth of content before the theme measures anything
    await p.evaluate(({ view, dev }) => {
      const list = document.querySelector('#list');
      if (list) { [...list.children].slice(2).forEach(e => e.remove()); const g = list.querySelector('.group'); if (g) [...g.children].slice(dev === 'phone' ? 5 : 6).forEach(e => e.remove()); }
      const cards = document.querySelector('#cards');
      if (cards) { [...cards.children].slice(1).forEach(e => e.remove()); cards.querySelectorAll('.chips').forEach(c => [...c.children].slice(dev === 'phone' ? 10 : 15).forEach(e => e.remove())); }
    }, { view, dev });
    for (const f of ['kit.js', theme + '.js']) await p.addScriptTag({ content: fs.readFileSync(T + f, 'utf8') });
    await p.evaluate(({ theme, view, dev }) => XK.apply(document.body, theme, { view, phone: dev === 'phone' }), { theme, view, dev });
    await p.waitForTimeout(500);
    // sheets for the phone prototype: the stat breakdown and New Order, opened by the app itself
    const sheets = {};
    if (proto && view === 'orders') {
      await p.click('.stat'); await p.waitForTimeout(500);
      sheets.stat = await p.evaluate(() => { const e = document.querySelector('#statBackdrop'); e.setAttribute('data-keep', '1'); return 1; });
      await p.evaluate(() => { window.__statClone = document.querySelector('#statBackdrop').cloneNode(true); document.querySelector('#statClose').click(); });
      await p.waitForTimeout(400);
      await p.click('#newBtn'); await p.waitForTimeout(500);
      await p.evaluate(() => { window.__newClone = document.querySelector('#backdrop').cloneNode(true); document.querySelector('#closeBtn').click(); });
      await p.waitForTimeout(400);
    }
    const out = await p.evaluate(({ proto, view, dev }) => {
      // clicks the prototype wires up
      if (proto) {
        document.querySelectorAll('.seg button[data-view]').forEach(bn => bn.setAttribute('data-dc-click', { orders: 'goOrders', stores: 'goStores', next: 'goNext' }[bn.dataset.view]));
        const nb = document.querySelector('#newBtn'); if (nb) nb.setAttribute('data-dc-click', 'openNew');
        document.querySelectorAll('.stat').forEach(s => s.setAttribute('data-dc-click', 'openStat'));
      }
      // Northern Lights: today's gift, before and after claiming
      let claim = null;
      const node = document.querySelector('[data-nl-claim]');
      if (node) {
        const before = node.cloneNode(true);
        node.click();
        claim = { before, after: node.cloneNode(true) };
        const ph = document.createElement('x-claim'); node.replaceWith(ph);
      }
      const fixVars = (root) => root.querySelectorAll('[style*="--"]').forEach(el => {
        const cs = getComputedStyle(el.isConnected ? el : document.body);
        const keep = ['background-color', 'background-image', 'color', 'border-color'].map(k => `${k}: ${cs.getPropertyValue(k)}`).join('; ');
        const rest = el.getAttribute('style').split(';').filter(d => d.trim() && !d.trim().startsWith('--')).join(';');
        el.setAttribute('style', (rest ? rest + '; ' : '') + keep);
      });
      fixVars(document);
      const logos = new Set();
      const VOID = new Set(['input', 'img', 'br', 'hr', 'meta', 'link', 'source', 'wbr', 'area', 'col', 'embed']);
      const DROP = new Set(['autocomplete', 'data-id', 'data-logo', 'title', 'tabindex', 'loading', 'decoding', 'spellcheck', 'autocapitalize', 'inputmode', 'list', 'data-keep', 'data-nl-claim']);
      const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\{\{/g, '{&#123;');
      const escA = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/\{\{/g, '{&#123;');
      function ser(n, inSvg) {
        if (n.nodeType === 3) return esc(n.data.replace(/\s+/g, ' '));
        if (n.nodeType !== 1) return '';
        const tag = n.localName;
        if (tag === 'x-claim') return `<sc-if value="{{notClaimed}}" hint-placeholder-val="{{ true }}">${ser(claim.before).replace('<li ', '<li onClick="{{claim}}" ')}</sc-if><sc-if value="{{claimed}}" hint-placeholder-val="{{ false }}">${ser(claim.after)}</sc-if>`;
        if (['script', 'template', 'datalist', 'style', 'noscript'].includes(tag)) return '';
        if (n.hasAttribute('hidden')) return '';
        if (tag === 'img') {
          if (!n.complete || !n.naturalWidth) return '';
          const m = (n.getAttribute('src') || '').match(/name=([^&]+)/); if (m) { const nm = decodeURIComponent(m[1]); logos.add(nm); n.setAttribute('src', `__LOGO:${nm}__`); }
        }
        let a = '';
        for (const at of n.attributes) {
          if (DROP.has(at.name) || at.name.startsWith('on')) continue;
          if (at.name === 'data-dc-click') { a += ` onClick="{{${at.value}}}"`; continue; }
          let v = at.value;
          if (tag === 'button' && at.name === 'type' && v === 'submit') v = 'button';
          if (tag === 'input' && at.name === 'value') continue;
          a += ` ${at.name}="${escA(v)}"`;
        }
        if (VOID.has(tag)) return `<${tag}${a}>`;
        return `<${tag}${a}>${[...n.childNodes].map(c => ser(c)).join('')}</${tag}>`;
      }
      document.querySelectorAll('main > section').forEach(s => { if (s.hidden) s.remove(); });
      const KEEP = 'header.bar, main, .xk-snow, .xk-scene, .xk-flight, .np-scene, .np-lanes, .nl-sky, .om-room, .om-swag';
      const parts = [...document.body.children].filter(e => e.matches(KEEP));
      const html = parts.map(e => ser(e)).join('\n');
      const sheets = {};
      if (window.__statClone) {
        const close = (c, id) => { const x = c.querySelector(id); if (x) x.setAttribute('data-dc-click', 'closeSheet'); };
        const s = window.__statClone; s.classList.add('open'); close(s, '#statClose'); fixVars(s); sheets.stat = ser(s);
        const nw = window.__newClone; nw.classList.add('open'); close(nw, '#closeBtn'); const sv = nw.querySelector('#saveBtn'); if (sv) sv.setAttribute('data-dc-click', 'closeSheet'); fixVars(nw); sheets.newOrder = ser(nw);
      }
      // close-up: the stat cards (and the event banner)
      let closeup = null;
      if (!proto && view === 'orders') {
        const ev = document.querySelector('.nl-event');
        closeup = (ev ? ser(ev) : '') + ser(document.querySelector('#stats'));
      }
      return { html, sheets, closeup, logos: [...logos], height: Math.ceil(document.body.scrollHeight), cls: document.body.className };
    }, { proto, view, dev });
    fs.writeFileSync(`snap/${theme}-${view}-${dev}.json`, JSON.stringify(out));
    console.log(theme, view, dev, Math.round(out.html.length / 1024) + 'K', out.height, out.cls, errs.length ? 'ERR ' + errs.join(' | ') : '', out.sheets.stat ? 'sheets' : '', out.closeup ? 'closeup ' + Math.round(out.closeup.length / 1024) + 'K' : '');
    await p.close();
  }
  await b.close();
})();

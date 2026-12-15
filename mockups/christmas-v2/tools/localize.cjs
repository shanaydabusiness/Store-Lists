// render each canvas board locally with uploads mapped to files; report content height; screenshot
const { chromium } = require('playwright'); const fs = require('fs');
const ids = JSON.parse(fs.readFileSync('ids.json')); const lg = JSON.parse(fs.readFileSync('logos.json'));
const map = {}; for (const [k, i] of Object.entries(ids.css)) map[i] = 'up/' + k + '.css'; for (const [k, i] of Object.entries(ids.thumb)) map[i] = 'up/thumb-' + k + '.jpg'; for (const [k, i] of Object.entries(ids.logo)) map[i] = lg[k];
const which = process.argv[2].split(','); const W = +(process.argv[3] || 1280);
fs.mkdirSync('loc', { recursive: true });
(async () => {
  const b = await chromium.launch();
  for (const f of which) {
    let s = fs.readFileSync('canvas/project/' + f + '.dc.html', 'utf8');
    s = s.replace(/\/_blob\/([0-9a-f]+)/g, (m, i) => '../' + map[i]).replace('<script src="./support.js"></script>', '').replace(/<script type="text\/x-dc"[\s\S]*?<\/script>/, '').replace(/<\/?(x-dc|helmet)>/g, '').replace(/<sc-if[^>]*>/g, '<div class="scif">').replace(/<\/sc-if>/g, '</div>');
    fs.writeFileSync('loc/' + f + '.html', s);
    const p = await b.newPage({ viewport: { width: W, height: 900 } });
    await p.goto('file://' + process.cwd() + '/loc/' + f + '.html'); await p.waitForTimeout(1500);
    const h = await p.evaluate(() => { const r = document.querySelector('body > div'); return [r.scrollHeight, r.getBoundingClientRect().height, r.scrollWidth]; });
    await p.screenshot({ path: 'loc/' + f + '.png', fullPage: true });
    console.log(f, h); await p.close();
  }
  await b.close();
})();

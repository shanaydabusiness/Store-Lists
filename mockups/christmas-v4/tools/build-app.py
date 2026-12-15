"""Make a self-contained copy of the app, themed with North Pole After Dark V4, for the prototype page.

    python3 mockups/christmas-v4/tools/build-app.py <out-dir> [app-url]

It copies public/, points store logos at local files, turns off push and the service worker, and adds a small
shim that answers /api/state from a snapshot taken from the running app (app-url, default http://localhost:3000).
Writes are refused with a friendly message, so nothing can change. The theme files and boot.js go in after app.js.
"""
import json, os, re, shutil, sys, urllib.parse, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
PUB, THEMES = os.path.join(REPO, 'public'), os.path.join(HERE, '..', 'themes')
OUT = os.path.join(sys.argv[1], 'app')
APP = (sys.argv[2] if len(sys.argv) > 2 else 'http://localhost:3000').rstrip('/')
CSS = ['kit.css', 'npad.css', 'npad4.css', 'village.css', 'gifts.css', 'quality.css']
JS = ['kit.js', 'npad-art.js', 'npad4-art.js', 'npad.js', 'candy.js', 'village-art.js', 'village.js', 'gifts.js', 'quality.js', 'snowcanvas.js', 'boot.js']
slug = lambda s: re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')

os.makedirs(os.path.join(OUT, 'theme'), exist_ok=True)
os.makedirs(os.path.join(OUT, 'logos'), exist_ok=True)
for f in ['styles.css', 'business-days.js', 'tracker.js', 'icon.svg']:
    shutil.copy(os.path.join(PUB, f), OUT)
shutil.copy(os.path.join(HERE, '..', 'lab', 'gifts-lab.html'), OUT)
for f in CSS + JS:
    shutil.copy(os.path.join(THEMES, f), os.path.join(OUT, 'theme'))

# the app's script: logos from files, no push or service worker
js = open(os.path.join(PUB, 'app.js')).read()
old_logo = 'const logoSrc = s => `/api/logo?name=${encodeURIComponent(s)}`;'
assert old_logo in js
js = js.replace(old_logo, 'const logoSrc = s => "logos/" + s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") + ".png";')
js = re.sub(r'const PUSH_OK = [^;]+;', 'const PUSH_OK = false; // prototype: no push', js, count=1)
open(os.path.join(OUT, 'app.js'), 'w').write(js)

# the page: relative paths, no manifest or social tags, the shim first and the theme last
html = open(os.path.join(PUB, 'index.html')).read()
html = re.sub(r'\s*<link rel="(manifest|apple-touch-icon)"[^>]*>', '', html)
html = re.sub(r'\s*<meta (property|name)="(og|twitter):[^>]*>', '', html)
html = html.replace('href="/icon.svg"', 'href="icon.svg"').replace('href="/styles.css"', 'href="styles.css"')
html = html.replace('<script src="/business-days.js"></script>', '<script src="shim.js"></script><script src="business-days.js"></script>')
html = html.replace('src="/tracker.js"', 'src="tracker.js"').replace('src="/app.js"', 'src="app.js"')
html = html.replace('</head>', ''.join(f'<link rel="stylesheet" href="theme/{f}">' for f in CSS) + '</head>', 1)
html = html.replace('</body>', ''.join(f'<script src="theme/{f}"></script>' for f in JS) + '</body>', 1)
assert 'shim.js' in html and 'theme/boot.js' in html
open(os.path.join(OUT, 'index.html'), 'w').write(html)

open(os.path.join(OUT, 'shim.js'), 'w').write('''// Prototype data: answers the app's reads from a snapshot and politely refuses writes.
// The real data has no Shipped, Exchange or Delivered orders right now, so unless the page asks for demo=0 a few of the
// newest open orders are shown as Shipped and Exchange (labelled as a demo on the prototype page).
// window.__xkDemo.deliver() turns one open order Delivered and redraws, the way the app's 20-second update would.
(() => {
  const real = window.fetch.bind(window);
  const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  const demo = !/(^|[#&?])demo=0/.test(location.hash + location.search);
  let state = null;
  const load = () => state ? Promise.resolve(state) : real("state.json").then((r) => r.json()).then((s) => {
    state = s;
    if (demo) {
      const open = s.orders.filter((o) => o.status === "ordered").sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
      [[1, "shipped"], [3, "shipped"], [4, "exchange"], [6, "shipped"]].forEach(([i, st]) => {
        const o = open[i]; if (!o) return;
        o.status = st; o.steps = [...(o.steps || [{ s: "ordered", on: o.date }]), { s: st, on: o.date }];
      });
    }
    return s;
  });
  window.__xkDemo = {
    deliver(id) {
      return load().then((s) => {
        const o = id ? s.orders.find((x) => String(x.id) === String(id)) : s.orders.filter((x) => ["ordered", "shipped", "exchange"].includes(x.status)).sort((a, b) => b.date.localeCompare(a.date))[0];
        if (!o) return null;
        o.status = "delivered"; o.resolved = o.date; o.steps = [...(o.steps || []), { s: "delivered", on: o.date }];
        return typeof refresh === "function" ? refresh().then(() => o.id) : o.id;
      });
    },
  };
  window.fetch = (url, opt = {}) => {
    const u = new URL(url, location.href), m = (opt.method || "GET").toUpperCase();
    if (!u.pathname.includes("/api/")) return real(url, opt);
    if (m === "GET" && u.pathname.endsWith("/api/state")) return load().then((s) => json(s));
    if (m === "GET") return Promise.resolve(json({}));
    return Promise.resolve(json({ error: "This is a prototype, so changes aren't saved." }, 400));
  };
})();
''')


# data and logos from the running app
state = json.load(urllib.request.urlopen(APP + '/api/state'))
json.dump(state, open(os.path.join(OUT, 'state.json'), 'w'), separators=(',', ':'))
names = sorted({s['name'] for c in state['categories'] for s in c['stores']} | {o['store'] for o in state['orders']})
got = 0
for n in names:
    try:
        r = urllib.request.urlopen(APP + '/api/logo?name=' + urllib.parse.quote(n))
        if r.status == 200 and 'image/png' in r.headers.get('content-type', ''):
            open(os.path.join(OUT, 'logos', slug(n) + '.png'), 'wb').write(r.read()); got += 1
    except Exception:
        pass
print(f'app copied to {OUT}: {len(state["orders"])} orders, {got} of {len(names)} logos')

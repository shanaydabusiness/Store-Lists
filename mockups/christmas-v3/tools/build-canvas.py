"""Build the North Pole After Dark design canvas from snapshot.cjs output.
Run in a folder holding snap/, ids.json (uploaded asset ids) and closeh.json (optional measured heights).
CANVAS_OUT=canvas python3 build-canvas.py"""
import json, os, re, html, datetime
ROOT = os.environ.get('CANVAS_OUT', 'canvas')
P = ROOT + '/project'
os.makedirs(P, exist_ok=True)
ids = json.load(open('ids.json'))
MEAS = json.load(open('closeh.json')) if os.path.exists('closeh.json') else {}
B = lambda i: '/_blob/' + i
FONTS = 'Inter:wght@400;500;600;700&family=Fredoka:wght@500;600;700'
VARS = [
    ('a', 'A', 'V3A · Cinematic', '70% After Dark · 30% North Pole',
     'A far-off village on a moonlit hill. Restrained, atmospheric, the dashboard leads.'),
    ('b', 'B', 'V3B · Balanced', '50% After Dark · 50% North Pole',
     'The village fills the header: workshop, station, elves at work, the train between tunnels.'),
    ('c', 'C', 'V3C · Immersive', '30% After Dark · 70% North Pole',
     'A deep village with a terrace behind and a pond, skater and sled in front.'),
]
TRY = [
    ('train', 'Blow the whistle', 'The engine lets off steam and toots'),
    ('tree', 'Change the tree lights', 'Chase, warm white, breathe, then back'),
    ('cab', 'Switch on the cabin', 'Its windows light the snow'),
    ('snowman', 'Say hello to the snowman', 'He tips his hat and waves'),
    ('deer', 'Startle the reindeer', 'He shakes the snow off his back'),
    ('mail', 'Check the mailbox', 'The flag goes up, a letter pops out'),
    ('moon', 'Wish on the moon', 'A shooting star crosses the sky'),
]


def logic(hots, total, extra=''):
    H = json.dumps(hots, separators=(',', ':'))
    return f"""class Component extends DCLogic {{
constructor(props) {{ super(props); this.state = {{ view: 'orders', sheet: '', fx: {{}}, found: [], toast: 0, now: Date.now() }}; }}
componentDidMount() {{ this.tick = setInterval(() => this.setState({{ now: Date.now() }}), 20000); }}
componentWillUnmount() {{ clearInterval(this.tick); }}
fire(e, k, m) {{
if (e && e.stopPropagation) e.stopPropagation();
const fx = Object.assign({{}}, this.state.fx);
if (m === 'once') {{ if (this.state.found.indexOf(k) < 0) this.setState({{ found: this.state.found.concat([k]), toast: this.state.toast + 1 }}); return; }}
if (m === 'pulse') fx[k] = fx[k] === 'a' ? 'b' : 'a';
else if (m === 'toggle') fx[k] = fx[k] ? '' : 'on';
else if (m === 'cycle4') fx[k] = ((fx[k] || 0) + 1) % 4;
this.setState({{ fx: fx }});
}}
renderVals() {{
const s = this.state, H = {H}, TOTAL = {total}, v = {{}}, cls = [];
Object.keys(s.fx).forEach((k) => {{ const x = s.fx[k]; if (!x) return; cls.push(H[k] === 'cycle4' ? 'fx-' + k + '-p' + x : 'fx-' + k + '-' + x); }});
s.found.forEach((k) => cls.push('fx-' + k));
Object.keys(H).forEach((k) => {{ v['tap' + k] = (e) => this.fire(e, k, H[k]); }});
const d = new Date(s.now), mm = d.getMinutes() + d.getSeconds() / 60, hh = (d.getHours() % 12) + mm / 60;
const n = s.found.length, go = (w) => () => this.setState({{ view: w, sheet: '' }});
const tree = ['Classic', 'Chase', 'Warm white', 'Breathe'][s.fx.tree || 0];
return Object.assign(v, {{
fxCls: cls.join(' '), hubN: n, clockH: (hh * 30).toFixed(1), clockM: (mm * 6).toFixed(1),
toastTxt: n === TOTAL ? 'All ' + TOTAL + ' presents found. Merry Christmas!' : 'You found a present · ' + n + ' of ' + TOTAL,
toastCls: s.toast ? (s.toast % 2 ? 'show' : 'show2') : '',
foundTxt: n + ' of ' + TOTAL + ' found', treeTxt: 'Now: ' + tree, cabTxt: s.fx.cab ? 'Lights on' : 'Lights off',
isOrders: s.view === 'orders', isStores: s.view === 'stores', isNext: s.view === 'next',
isStat: s.sheet === 'stat', isNew: s.sheet === 'new',
goOrders: go('orders'), goStores: go('stores'), goNext: go('next'),
openNew: () => this.setState({{ sheet: 'new' }}), openStat: () => this.setState({{ sheet: 'stat' }}),
closeSheet: () => this.setState({{ sheet: '' }}){extra}
}});
}}
}}"""


def fill(s):
    s = re.sub(r'__LOGO:(.+?)__', lambda m: B(ids['logo'][html.unescape(m.group(1))]), s)
    return re.sub(r'__H:([A-Za-z0-9]+)__', r'{{\1}}', s)


def page(title, body, w, h, code, css=True):
    links = ''.join(f'<link rel="stylesheet" href="{B(ids["css"][k])}">\n' for k in (['app', 'kit', 'npad', 'canvas'] if css else ['canvas']))
    props = json.dumps({"$preview": {"width": w, "height": h}})
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{html.escape(title)}</title>
<script src="./support.js"></script>
{links}</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family={FONTS}&amp;display=swap">
<style>
body{{margin:0;background:#05070d}}
</style>
</helmet>
{body}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{props}'>
{code}
</script>
</body>
</html>
'''


def snap(v, view, dev): return json.load(open(f'snap/{v}-{view}-{dev}.json'))
def total(hots): return sum(1 for m in hots.values() if m == 'once')
def joined(s, keep=None): return '\n'.join(h for c, h in s['parts'] if keep is None or (c.split() or ['main'])[0] in keep)


def element(src, marker):
    """the whole element whose start tag holds marker"""
    i = src.index(marker); i = src.rindex('<', 0, i)
    tag = re.match(r'<([a-z0-9-]+)', src[i:]).group(1)
    depth, j = 0, i
    for m in re.finditer(rf'<(/?){tag}\b[^>]*>', src[i:]):
        depth += -1 if m.group(1) else 1
        if depth == 0: return src[i:i + m.end()]
    raise ValueError(marker)


def hotboxes(s):
    out = {}
    for m in re.finditer(r'data-hot="([a-z0-9]+)"[^>]*?style="left:(-?\d+)px;top:(-?\d+)px;width:(\d+)px;height:(\d+)px"', joined(s, {'xk-hots'})):
        out[m.group(1)] = tuple(int(x) for x in m.groups()[1:])
    return out


boards, order, notes = {}, [], {}
pages = [{"id": "overview", "name": "Compare"}]
def add(name, src, entry):
    open(f'{P}/{name}', 'w').write(src); boards[name] = entry; order.append(name)

for v, ab, name, ratio, tag in VARS:
    pid = 'v3' + v
    pages.append({"id": pid, "name": name})
    x = 0; rowh = 0
    for view, label in [('orders', 'Orders'), ('stores', 'Stores'), ('next', 'Up Next')]:
        s = snap(v, view, 'desk'); h = s['height']
        body = f'<div class="xk-root {s["cls"]} {{{{fxCls}}}}" style="min-height:{h}px">\n{fill(joined(s))}\n</div>'
        fn = f'{ab}-{"UpNext" if view == "next" else view.capitalize()}.dc.html'
        add(fn, page(f'{name}: {label}, desktop', body, 1280, h, logic(s['hots'], total(s['hots']))),
            {"x": x, "y": 0, "w": 1280, "h": h, "title": f'{label} · desktop · tap the scene', "page": pid, "is_interactive": True})
        x += 1280 + 80; rowh = max(rowh, h)
    notes[f'{ab}-t1'] = {"x": 0, "y": -300, "text": f'{name} · {ratio}', "kind": "title1", "maxW": 4000, "page": pid}
    y2 = rowh + 120 + 300
    notes[f'{ab}-t2'] = {"x": 0, "y": y2 - 300, "text": 'Phone, village close-up and stat cards', "kind": "title1", "maxW": 3800, "page": pid}

    # phone prototype: three views, two sheets, one shared state
    views, hots = '', {}
    for view, flag in [('orders', 'isOrders'), ('stores', 'isStores'), ('next', 'isNext')]:
        s = snap(v, view, 'phone'); hots.update(s['hots'])
        views += f'<sc-if value="{{{{{flag}}}}}" hint-placeholder-val="{{{{ {"true" if view == "orders" else "false"} }}}}"><div class="xk-root {s["cls"]} {{{{fxCls}}}}" style="min-height:844px">\n{fill(joined(s))}\n</div></sc-if>\n'
    so = snap(v, 'orders', 'phone'); lc = so['cls'].replace('xk-view-orders', 'xk-layer')
    sheets = (f'<sc-if value="{{{{isStat}}}}" hint-placeholder-val="{{{{ false }}}}"><div class="xk-root {lc}">{fill(so["sheets"]["stat"])}</div></sc-if>\n'
              f'<sc-if value="{{{{isNew}}}}" hint-placeholder-val="{{{{ false }}}}"><div class="xk-root {lc}">{fill(so["sheets"]["newOrder"])}</div></sc-if>')
    body = f'<div class="xk-device"><div class="xk-scroll">\n{views}</div>\n{sheets}\n</div>'
    add(f'{ab}-Phone.dc.html', page(f'{name}: phone prototype', body, 390, 844, logic(hots, total(hots))),
        {"x": 0, "y": y2, "w": 390, "h": 844, "title": 'Phone · tabs, stats, + and the scene all work', "page": pid, "is_interactive": True})

    # village close-up with a panel of things to try
    d = snap(v, 'orders', 'desk'); hb = hotboxes(d)
    keys = [k for k in hb if k not in ('moon',) and not k.startswith('cap') and hb[k][1] < d['sceneH'] and 40 < hb[k][0] < 1240]
    x0 = min(hb[k][0] for k in keys); x1 = max(hb[k][0] + hb[k][2] for k in keys if k != 'train')
    y0 = min(hb[k][1] for k in keys if k != 'train') - 70; y1 = max(hb[k][1] + hb[k][3] for k in keys) + 26
    if 'train' in hb: x0 = min(x0, max(0, hb['train'][0] - 40))
    FW, FH = 1400, 800
    z = {'a': min(FW / (x1 - x0 + 80), FH / (y1 - y0), 2.6), 'b': 1.9, 'c': 1.75}[v]
    core = [k for k in ('tree', 'snowman', 'cab', 'mail', 'deer') if k in hb]
    cx = (x0 + x1) / 2 if v == 'a' else (min(hb[k][0] for k in core) + max(hb[k][0] + hb[k][2] for k in core)) / 2
    cy = (y0 + y1) / 2 if v == 'a' else (min(hb[k][1] for k in core) + (hb['train'][1] + 70 if 'train' in hb else y1)) / 2
    left = max(0, min(1280 - FW / z, cx - FW / z / 2)); top = max(0, min(d['sceneH'] - FH / z, cy - FH / z / 2 - (45 if v == 'a' else 0)))
    scene = fill(joined(d, {'n-scene', 'n-flight', 'n-lanes', 'n-front', 'xk-hots', 'xk-snow'}))
    btns = ''
    for k, t, sub in TRY:
        if k not in d['hots']: continue
        state = {'tree': '{{treeTxt}}', 'cab': '{{cabTxt}}'}.get(k, sub)
        btns += f'<button type="button" class="xk-try" onClick="{{{{tap{k}}}}}"><span><b>{t}</b><small>{state}</small></span></button>\n'
    gifts = total(d['hots'])
    events = ['Santa waves from the workshop door', 'An elf peeks out of a lit window', 'A dark window wakes up', 'Santa looks out of a cabin', 'The reindeer shakes off snow', 'The sleigh crosses the moon', 'Shooting stars, now and then']
    if v != 'a': events = ['The train stops at the station to load presents', 'An elf drops a package and picks it up'] + events
    panel = f'''<div class="xk-vpanel" style="width:360px;box-sizing:border-box;padding:28px 24px;background:#0b1326;color:#eef1f7;font-family:Inter,system-ui,sans-serif;height:{FH}px;overflow:auto">
<p style="margin:0;font:600 12px/1 Inter,system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#e6cf9c">Tap the village</p>
<h2 style="margin:4px 0 8px;font:600 24px/1.2 Inter,system-ui,sans-serif;letter-spacing:-.01em">Things to try</h2>
{btns}<div style="margin-top:6px;padding:12px 14px;border-radius:12px;background:rgba(230,207,156,.08);font:500 14px/1.4 Inter,system-ui,sans-serif;color:#eef1f7"><b style="font-weight:600">Hidden presents:</b> {{{{foundTxt}}}}<br><span style="color:#9eabc4">Find them in the snow, by the tunnels and along the edges of the page.</span></div>
<p style="margin:10px 0 0;font:600 13px/1.3 Inter,system-ui,sans-serif;color:#e6cf9c">On their own, at random</p>
<p style="margin:0;font:400 13px/1.5 Inter,system-ui,sans-serif;color:#b6c0d4">{' · '.join(events)}</p>
</div>'''
    body = f'''<div style="display:flex;width:{FW + 360}px;height:{FH}px;background:#05070d">
<div class="xk-vframe" style="width:{FW}px;height:{FH}px;flex:none"><div class="xk-root {d["cls"]} {{{{fxCls}}}}" style="width:1280px;height:{d["sceneH"]}px;zoom:{z:.3f};left:-{left:.0f}px;top:-{top:.0f}px">
{scene}
</div></div>
{panel}
</div>'''
    add(f'{ab}-Village.dc.html', page(f'{name}: village close-up', body, FW + 360, FH, logic(d['hots'], gifts)),
        {"x": 470, "y": y2, "w": FW + 360, "h": FH, "title": f'Village close-up · {z:.1f}× · tap anything that glows', "page": pid, "is_interactive": True})

    # stat cards close-up
    stats = element(joined(d, {'main'}), 'id="stats"')
    ch = MEAS.get(v, 400)
    body = f'<div class="xk-root {d["cls"]} xk-close {{{{fxCls}}}}" style="width:1640px;min-height:{ch}px;box-sizing:border-box"><main><section id="view-orders" class="wrap">{fill(stats)}</section></main>{fill(joined(d, {"xk-snow"}))}</div>'
    add(f'{ab}-StatCards.dc.html', page(f'{name}: stat cards close-up', body, 1640, ch, logic({k: m for k, m in d['hots'].items() if k.startswith('cap')}, 0)),
        {"x": 470, "y": y2 + FH + 120, "w": 1640, "h": ch, "title": 'Stat cards · close-up · hover them, tap the snow', "page": pid, "is_interactive": True})

# compare page
cards = ''
for v, ab, name, ratio, tag in VARS:
    cards += f'''<div style="display:flex;flex-direction:column;gap:16px;min-width:0">
<a href="{ab}-Orders.dc.html" style="display:flex;gap:12px;text-decoration:none;align-items:flex-end">
<img src="{B(ids['thumb'][v])}" alt="{html.escape(name)}, Orders on desktop" style="flex:1;min-width:0;aspect-ratio:8 / 5;object-fit:cover;border-radius:12px;box-shadow:0 0 0 1px rgba(255,255,255,.08),0 20px 50px rgba(0,0,0,.5)">
<img src="{B(ids['thumbp'][v])}" alt="{html.escape(name)}, Orders on a phone" style="width:96px;aspect-ratio:390 / 844;object-fit:cover;border-radius:14px;box-shadow:0 0 0 1px rgba(255,255,255,.1),0 16px 40px rgba(0,0,0,.5)">
</a>
<div style="display:flex;flex-direction:column;gap:6px">
<span style="font:600 24px/1.2 Inter,system-ui,sans-serif;color:#f4f1ea">{html.escape(name)}</span>
<span style="font:600 13px/1.2 Inter,system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#e6cf9c">{html.escape(ratio)}</span>
<span style="font:400 16px/1.5 Inter,system-ui,sans-serif;color:#b6c0d4">{html.escape(tag)}</span>
</div>
</div>
'''
diff = [
    ('Village', 'Far away on a hill, small and quiet', 'Fills the header, at eye level', 'Two rows deep, with a foreground'),
    ('Train', 'Runs behind the village, mountain line', 'Between two tunnels, stops at the station', 'Bigger, stops at the station, passes the pond'),
    ('Characters', 'Snowman, reindeer, Santa in the windows', 'Three elves at work, Santa, an elf peeking over a card', 'Four elves, a skater, Santa, peeking elves'),
    ('Margins', 'Dark pines and one hidden present', 'Pine rows and presents', 'Deep pine forest, lamps, a reindeer peeking'),
    ('Dashboard space', 'Most: the cards start highest', 'Cards start lower', 'Cards start lowest'),
]
rows = ''.join(f'''<div style="display:grid;grid-template-columns:180px repeat(3, minmax(0, 1fr));gap:40px;padding:14px 0;border-top:1px solid rgba(255,255,255,.08)">
<span style="font:600 15px/1.4 Inter,system-ui,sans-serif;color:#e6cf9c">{a}</span><span style="font:400 15px/1.45 Inter,system-ui,sans-serif;color:#d6dbe6">{b}</span><span style="font:400 15px/1.45 Inter,system-ui,sans-serif;color:#d6dbe6">{c}</span><span style="font:400 15px/1.45 Inter,system-ui,sans-serif;color:#d6dbe6">{d}</span>
</div>''' for a, b, c, d in diff)
main = f'''<div style="width:1640px;box-sizing:border-box;padding:72px 80px 80px;background:radial-gradient(1000px 420px at 50% 0,#101b33,transparent 70%),#05070d;color:#f4f1ea;font-family:Inter,system-ui,sans-serif;display:flex;flex-direction:column;gap:44px">
<div style="display:flex;flex-direction:column;gap:12px">
<p style="margin:0;font:600 13px/1 Inter,system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#e6cf9c">Store Lists · Christmas 2026 · V3</p>
<h1 style="margin:0;font:700 60px/1.05 Inter,system-ui,sans-serif;letter-spacing:-.03em">North Pole After Dark</h1>
<p style="margin:0;max-width:820px;font:400 18px/1.55 Inter,system-ui,sans-serif;color:#b6c0d4">The living North Pole village at midnight, relit for the After Dark palette. Three mixes of the same world, from restrained to fully immersive. Every board is live: open a variation to see Orders, Stores and Up Next, a working phone, a village close-up to play with, and the stat cards up close.</p>
</div>
<div style="display:grid;grid-template-columns:repeat(3, minmax(0, 1fr));gap:48px">
{cards}</div>
<div style="display:flex;flex-direction:column">
<div style="display:grid;grid-template-columns:180px repeat(3, minmax(0, 1fr));gap:40px;padding:0 0 12px">
<span></span><span style="font:600 15px/1.2 Inter,system-ui,sans-serif">Cinematic</span><span style="font:600 15px/1.2 Inter,system-ui,sans-serif">Balanced</span><span style="font:600 15px/1.2 Inter,system-ui,sans-serif">Immersive</span>
</div>
{rows}
</div>
</div>'''
MAIN_H = MEAS.get('main', 1180)
add_main = page('North Pole After Dark: compare', main, 1640, MAIN_H, 'class Component extends DCLogic {\nrenderVals() { return {}; }\n}', css=False)
open(f'{P}/Main.dc.html', 'w').write(add_main)
boards = {"Main.dc.html": {"x": 0, "y": 0, "w": 1640, "h": MAIN_H, "title": 'Compare the three', "page": "overview"}, **boards}
order = ["Main.dc.html"] + order
canvas = {"v": 3, "createdOnFiles": {"v": 1, "at": datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')},
          "title": "North Pole After Dark", "launch": {"view": "canvas", "page": "overview"},
          "pages": pages, "boards": boards, "order": order, "notes": notes, "designSystems": []}
json.dump(canvas, open(f'{P}/canvas.json', 'w'), indent=1)
for f in order: print(f, os.path.getsize(f'{P}/{f}') // 1024, 'K', boards[f]['h'])

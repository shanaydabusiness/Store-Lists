import json, os, re, html, datetime
ROOT = os.environ.get('CANVAS_OUT', 'canvas')
P = ROOT + '/project'
os.makedirs(P, exist_ok=True)
ids = json.load(open('ids.json'))
B = lambda i: '/_blob/' + i
THEMES = [
 ('after-dark', 'AD', 'Christmas After Dark', 'Inter:wght@400;500;600;700', 'Moonlit village, cranberry and champagne'),
 ('old-money', 'OM', 'Old Money Christmas', 'Inter:wght@400;500;600;700&family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500;1,600;1,700', 'Evergreen, oxblood, brass and tartan'),
 ('north-pole', 'NP', 'North Pole Village', 'Inter:wght@400;500;600;700&family=Fredoka:wght@500;600;700', 'A living storybook village'),
 ('northern-lights', 'NL', 'Northern Lights', 'Inter:wght@400;500;600;700&family=Chakra+Petch:wght@500;600;700', 'A limited-time season event'),
]
LOGIC = """class Component extends DCLogic {
constructor(props) { super(props); this.state = { view: 'orders', sheet: '', claimed: false }; }
renderVals() {
const s = this.state;
const go = (v) => () => this.setState({ view: v, sheet: '' });
return {
isOrders: s.view === 'orders', isStores: s.view === 'stores', isNext: s.view === 'next',
isStat: s.sheet === 'stat', isNew: s.sheet === 'new',
claimed: s.claimed, notClaimed: !s.claimed,
goOrders: go('orders'), goStores: go('stores'), goNext: go('next'),
openNew: () => this.setState({ sheet: 'new' }), openStat: () => this.setState({ sheet: 'stat' }),
closeSheet: () => this.setState({ sheet: '' }), claim: () => this.setState({ claimed: true })
};
}
}"""

def logos(s):
    return re.sub(r'__LOGO:(.+?)__', lambda m: B(ids['logo'][html.unescape(m.group(1))]), s)

def page(title, theme, fonts, body, w, h, interactive=True):
    links = ''.join(f'<link rel="stylesheet" href="{B(ids["css"][k])}">\n' for k in (['app', 'kit', theme, 'canvas'] if theme else []))
    fl = f'<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family={fonts}&amp;display=swap">\n' if fonts else ''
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
{fl}<style>
body{{margin:0;background:#05070d}}
</style>
</helmet>
{body}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{props}'>
{LOGIC}
</script>
</body>
</html>
'''

def snap(t, v, d): return json.load(open(f'snap/{t}-{v}-{d}.json'))

boards, order, notes, pages = {}, [], {}, [{"id": "overview", "name": "Overview"}]
files = []
def add(name, src, entry):
    open(f'{P}/{name}', 'w').write(src); boards[name] = entry; order.append(name); files.append(name)

def closeup(t, desk_orders):
    parts = desk_orders['html'].split('\n<'); parts = [parts[0]] + ['<' + p for p in parts[1:]]
    keep = [p for p in parts if 'class="om-room"' in p[:60] or 'class="xk-snow' in p[:60]]
    cls = desk_orders['cls'].replace('xk-view-orders', 'xk-view-orders xk-close')
    return f'<div class="xk-root {cls}" style="width:1640px;min-height:100%">{keep[0] if "om-room" in keep[0][:60] else ""}<main><section id="view-orders" class="wrap">{desk_orders["closeup"]}</section></main>{keep[-1]}</div>'

CLOSE_H = json.load(open('closeh.json')) if os.path.exists('closeh.json') else {'after-dark': 360, 'old-money': 370, 'north-pole': 360, 'northern-lights': 660}
for t, ab, name, fonts, tag in THEMES:
    pages.append({"id": t, "name": name})
    x = 0; rowh = 0
    for v, label in [('orders', 'Orders'), ('stores', 'Stores'), ('next', 'Up Next')]:
        s = snap(t, v, 'desk'); h = s['height']
        body = f'<div class="xk-root {s["cls"]}" style="min-height:{h}px">\n{logos(s["html"])}\n</div>'
        fn = f'{ab}-{v.capitalize() if v != "next" else "UpNext"}.dc.html'
        add(fn, page(f'{name}: {label}, desktop', t, fonts, body, 1280, h),
            {"x": x, "y": 0, "w": 1280, "h": h, "title": f'{label} · desktop', "page": t, "expand": "fill", "is_interactive": t == 'northern-lights' and v == 'orders'})
        x += 1280 + 80; rowh = max(rowh, h)
    notes[f'{ab}-t1'] = {"x": 0, "y": -300, "text": f'{name} · {tag}', "kind": "title1", "maxW": 3990, "page": t}
    y2 = rowh + 120 + 300
    notes[f'{ab}-t2'] = {"x": 0, "y": y2 - 300, "text": 'Phone prototype and stat cards close-up', "kind": "title1", "maxW": 2110, "page": t}
    # phone prototype
    views = ''
    for v, flag in [('orders', 'isOrders'), ('stores', 'isStores'), ('next', 'isNext')]:
        s = snap(t, v, 'phone')
        views += f'<sc-if value="{{{{{flag}}}}}" hint-placeholder-val="{{{{ {"true" if v == "orders" else "false"} }}}}"><div class="xk-root {s["cls"]}" style="min-height:844px">\n{logos(s["html"])}\n</div></sc-if>\n'
    so = snap(t, 'orders', 'phone'); lc = so['cls'].replace('xk-view-orders', 'xk-layer')
    sheets = (f'<sc-if value="{{{{isStat}}}}" hint-placeholder-val="{{{{ false }}}}"><div class="xk-root {lc}">{logos(so["sheets"]["stat"])}</div></sc-if>\n'
              f'<sc-if value="{{{{isNew}}}}" hint-placeholder-val="{{{{ false }}}}"><div class="xk-root {lc}">{logos(so["sheets"]["newOrder"])}</div></sc-if>')
    body = f'<div class="xk-device"><div class="xk-scroll">\n{views}</div>\n{sheets}\n</div>'
    add(f'{ab}-Phone.dc.html', page(f'{name}: phone prototype', t, fonts, body, 390, 844),
        {"x": 0, "y": y2, "w": 390, "h": 844, "title": 'Phone prototype', "page": t, "is_interactive": True})
    d = snap(t, 'orders', 'desk')
    add(f'{ab}-StatCards.dc.html', page(f'{name}: stat cards close-up', t, fonts, logos(closeup(t, d)), 1640, CLOSE_H[t]),
        {"x": 470, "y": y2, "w": 1640, "h": CLOSE_H[t], "title": 'Stat cards · close-up, hover them' + (' · claim today\'s gift' if t == 'northern-lights' else ''), "page": t, "is_interactive": t == 'northern-lights'})

# overview (Main)
tiles = ''
for t, ab, name, fonts, tag in THEMES:
    tiles += f'''<a href="{ab}-Orders.dc.html" style="display:flex;flex-direction:column;gap:14px;text-decoration:none;color:#f4f1ea">
<img src="{B(ids['thumb'][t])}" alt="{html.escape(name)}, Orders page" style="width:100%;aspect-ratio:8 / 5;object-fit:cover;border-radius:14px;box-shadow:0 0 0 1px rgba(255,255,255,.08),0 20px 50px rgba(0,0,0,.5)">
<span style="font:600 22px/1.2 Inter,system-ui,sans-serif">{html.escape(name)}</span>
<span style="font:400 15px/1.4 Inter,system-ui,sans-serif;color:#a8b2c6">{html.escape(tag)}</span>
</a>
'''
main = f'''<div style="width:1440px;box-sizing:border-box;padding:72px 80px 88px;background:radial-gradient(900px 400px at 50% 0,#101b33,transparent 70%),#05070d;color:#f4f1ea;font-family:Inter,system-ui,sans-serif;display:flex;flex-direction:column;gap:44px">
<div style="display:flex;flex-direction:column;gap:12px">
<p style="margin:0;font:600 13px/1 Inter,system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#e6cf9c">Store Lists · Christmas 2026</p>
<h1 style="margin:0;font:700 56px/1.05 Inter,system-ui,sans-serif;letter-spacing:-.03em">Four directions for the holiday update</h1>
<p style="margin:0;max-width:760px;font:400 18px/1.5 Inter,system-ui,sans-serif;color:#a8b2c6">Each one is built on the real app: the same layout, data and status colors, dressed for the season. Open a direction to see Orders, Stores and Up Next on desktop, a working phone prototype and a close-up of the stat cards.</p>
</div>
<div style="display:grid;grid-template-columns:repeat(2, minmax(0, 1fr));gap:48px 56px">
{tiles}</div>
</div>'''
open(f'{P}/Main.dc.html', 'w').write(page('Christmas directions: overview', None, 'Inter:wght@400;500;600;700', main, 1440, 1360))
boards = {"Main.dc.html": {"x": 0, "y": 0, "w": 1440, "h": 1360, "title": 'Overview', "page": "overview"}, **boards}
order = ["Main.dc.html"] + order; files = ["Main.dc.html"] + files
canvas = {"v": 3, "createdOnFiles": {"v": 1, "at": datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')},
          "title": "Store Lists Christmas: four directions", "launch": {"view": "canvas", "page": "overview"},
          "pages": pages, "boards": boards, "order": order, "notes": notes, "designSystems": []}
json.dump(canvas, open(f'{P}/canvas.json', 'w'), indent=1)
for f in files: print(f, os.path.getsize(f'{P}/{f}') // 1024, 'K')

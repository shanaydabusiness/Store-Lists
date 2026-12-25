import json, sys, os
from PIL import Image, ImageDraw, ImageFont
d = sys.argv[1]; out = sys.argv[2]; names = sys.argv[3].split(",") if len(sys.argv) > 3 and sys.argv[3] else None
S = json.load(open(os.path.join(d, "shots.json")))
names = names or sorted(S)
W, H, cols = 260, 563, 8
rows = (len(names) + cols - 1) // cols
im = Image.new("RGB", (cols * W, rows * (H + 22)), "white"); dr = ImageDraw.Draw(im)
for i, n in enumerate(names):
    x, y = (i % cols) * W, (i // cols) * (H + 22)
    try: s = Image.open(os.path.join(d, n + ".png")).convert("RGB").resize((W, H))
    except Exception: continue
    g = ImageDraw.Draw(s)
    for j, r in enumerate(S.get(n, {}).get("r", [])):
        if not r: continue
        bx = (r["x"] * W / 100, r["y"] * H / 100, (r["x"] + r["w"]) * W / 100, (r["y"] + r["h"]) * H / 100)
        g.rectangle(bx, outline=(255, 60, 60), width=2); g.text((bx[0] + 2, bx[1] + 1), str(j), fill=(255, 255, 0))
    im.paste(s, (x, y + 22)); dr.text((x + 4, y + 4), n, fill="black")
im.save(out)

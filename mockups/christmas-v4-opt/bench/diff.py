# Pixel difference between two screenshots + a side-by-side composite (A | B | diff).
#   python3 diff.py a.png b.png composite.png [threshold]
# A pixel counts as different when any channel differs by more than threshold (default 24 of 255).
# Images of different sizes are compared on the padded union; the padding counts as different.
import json, sys
from PIL import Image, ImageChops

a_path, b_path, out_path = sys.argv[1:4]
thr = int(sys.argv[4]) if len(sys.argv) > 4 else 24
a, b = Image.open(a_path).convert("RGB"), Image.open(b_path).convert("RGB")
w, h = max(a.width, b.width), max(a.height, b.height)
pa, pb = Image.new("RGB", (w, h), (255, 0, 255)), Image.new("RGB", (w, h), (255, 0, 255))
pa.paste(a, (0, 0)); pb.paste(b, (0, 0))
d = ImageChops.difference(pa, pb)
r, g, bl = d.split()
mx = ImageChops.lighter(ImageChops.lighter(r, g), bl)
mask = mx.point(lambda v: 255 if v > thr else 0)
hist = mask.histogram()
diff_px = hist[255]
pct = 100.0 * diff_px / (w * h)
# diff panel: B dimmed to grey, differing pixels in red
base = pb.convert("L").point(lambda v: 60 + v // 3).convert("RGB")
red = Image.new("RGB", (w, h), (255, 30, 30))
panel = Image.composite(red, base, mask)
gap = 12
comp = Image.new("RGB", (w * 3 + gap * 2, h), (24, 24, 24))
comp.paste(pa, (0, 0)); comp.paste(pb, (w + gap, 0)); comp.paste(panel, (2 * (w + gap), 0))
comp.save(out_path, optimize=False)
print(json.dumps({"diffPct": round(pct, 2), "diffPx": diff_px, "sizeA": [a.width, a.height], "sizeB": [b.width, b.height], "threshold": thr}))

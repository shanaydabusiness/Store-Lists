import json, os, sys, shutil, re
from PIL import Image
src, dst, base_shots_js, keep = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4].split(",") if sys.argv[4] else []
os.makedirs(dst + "/shots", exist_ok=True)
S = json.load(open(src + "/shots.json"))
old = {}
if base_shots_js:
    t = open(base_shots_js).read(); old = json.loads(t[t.index("{"):t.rindex("}") + 1])
out = {}
for n, v in S.items():
    Image.open(f"{src}/{n}.png").convert("RGB").save(f"{dst}/shots/{n}.webp", "WEBP", quality=72, method=6)
    out[n] = {"w": v["w"], "h": v["h"], "r": [r if r else {"x": 0, "y": 0, "w": 0, "h": 0} for r in v["r"]]}
for n in keep:
    out[n] = old[n]
open(dst + "/shots.js", "w").write("window.SHOTS=" + json.dumps(out, separators=(",", ":")) + ";\n")
print(len(out), "shots", sum(os.path.getsize(f"{dst}/shots/{f}") for f in os.listdir(dst + "/shots")) // 1024, "KB")

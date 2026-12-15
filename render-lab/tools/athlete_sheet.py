"""STUDIO RENDER LAB — before-and-after pictures of the athlete: the Tripo model as delivered against the lab's
upgraded athlete, front, side, rear (as made) and joints (bent, mid-squat), in the same light and camera.

python3 render-lab/tools/athlete_sheet.py <stills dir> <out dir>
"""
import os
import sys

from PIL import Image, ImageDraw, ImageFont

src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
font = None
for f in ("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf"):
    if os.path.exists(f):
        font = ImageFont.truetype(f, 40); small = ImageFont.truetype(f, 30)
        break
if font is None:
    font = small = ImageFont.load_default()
VIEWS = [("front", "Front"), ("side", "Side"), ("rear", "Rear"), ("joints", "Joints (mid-squat)")]
LOOKS = [("original", "Original Tripo athlete"), ("studio", "Upgraded athlete")]
rows = []
for v, vname in VIEWS:
    ims = []
    for look, lname in LOOKS:
        f = os.path.join(src, f"sheet_{look}_{v}.png")
        im = Image.open(f).convert("RGB") if os.path.exists(f) else Image.new("RGB", (1080, 1080), (40, 0, 0))
        d = ImageDraw.Draw(im)
        d.rectangle([0, 0, im.width, 64], fill=(12, 13, 16))
        d.text((24, 10), f"{lname} · {vname}", fill=(238, 241, 246), font=font)
        ims.append(im)
    pair = Image.new("RGB", (ims[0].width * 2 + 12, ims[0].height), (30, 32, 38))
    pair.paste(ims[0], (0, 0)); pair.paste(ims[1], (ims[0].width + 12, 0))
    pair.save(os.path.join(out, f"compare-{v}.jpg"), quality=92)
    rows.append(pair)
w = 1600
grid = Image.new("RGB", (w, sum(int(r.height * w / r.width) for r in rows) + 8 * len(rows)), (30, 32, 38))
y = 0
for r in rows:
    rr = r.resize((w, int(r.height * w / r.width)), Image.LANCZOS)
    grid.paste(rr, (0, y)); y += rr.height + 8
grid.save(os.path.join(out, "compare-all.jpg"), quality=90)
print("before-and-after pictures in", out)

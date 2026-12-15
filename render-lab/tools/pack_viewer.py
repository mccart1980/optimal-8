"""STUDIO RENDER LAB — packs the live 3D viewer into a folder that works on its own (a phone page, an artifact).

python3 render-lab/tools/pack_viewer.py <out dir> <id>.glb [<id>.glb ...]

Writes <out dir>/index.html (viewer/index.html with the gym, its surface pictures at phone size, and the list of
exercises inside it) and one ex-<id>.js per exercise (its .glb, which the page opens only when that exercise is
picked, so a phone loads one exercise at a time).
"""
import base64
import io
import json
import os
import struct
import sys

from PIL import Image

LAB = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(LAB, "assets")
LABELS = {"bench": "Bench", "squat": "Squat", "trap_bar": "Deadlift", "pull_up": "Pull-up", "rdl": "RDL", "cs_row": "Row"}


def glb_extras(path):
    raw = open(path, "rb").read()
    n, _ = struct.unpack("<I4s", raw[12:20])
    return json.loads(raw[20:20 + n]).get("extras", {})


def small_picture(name, size=512):
    im = Image.open(os.path.join(ASSETS, name + ".jpg"))
    im = im.convert("L" if name.endswith("_rough") else "RGB").resize((size, size), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=88 if not name.endswith("_normal") else 92)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()


def main():
    out, glbs = sys.argv[1], sys.argv[2:]
    os.makedirs(out, exist_ok=True)
    gym = json.load(open(os.path.join(ASSETS, "gym.json")))
    gym["textures"] = {n: small_picture(n) for n in ("gym_floor_color", "gym_floor_normal", "gym_floor_rough", "gym_wall_color", "gym_wall_normal")}
    exercises = []
    for g in glbs:
        eid = os.path.splitext(os.path.basename(g))[0]
        ex = glb_extras(g)
        exercises.append({"id": eid, "label": LABELS.get(eid, ex.get("name", eid))})
        b64 = base64.b64encode(open(g, "rb").read()).decode()
        open(os.path.join(out, f"ex-{eid}.js"), "w").write(f'window.__GLB = window.__GLB || {{}}; window.__GLB["{eid}"] = "{b64}";\n')
    page = open(os.path.join(LAB, "viewer", "index.html")).read()
    data = (f'<script type="application/json" id="exercises">{json.dumps(exercises)}</script>\n'
            f'<script type="application/json" id="gym">{json.dumps(gym, separators=(",", ":"))}</script>\n')
    page = page.replace('<script type="module">', data + '<script type="module">', 1)
    open(os.path.join(out, "index.html"), "w").write(page)
    sizes = {f: os.path.getsize(os.path.join(out, f)) for f in os.listdir(out)}
    print(json.dumps({"exercises": exercises, "bytes": sizes}, indent=1))


if __name__ == "__main__":
    main()

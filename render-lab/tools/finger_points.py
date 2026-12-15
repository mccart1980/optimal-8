"""STUDIO RENDER LAB — the skin of each finger bone, for closing the fingers round a bar.

python3 render-lab/tools/finger_points.py

For every finger and thumb bone of both hands: up to 40 points of the skin that bone moves (its weight at
least 0.35), spread over the bone, relative to the bone's joint in the model as made (Blender's axes, the
athlete's scale). blender/retarget.py bends each bone until these points meet the bar's surface, so it's the
athlete's real finger skin that touches the bar, not a guess at its thickness. Writes assets/finger_points.json.
"""
import json
import os
import sys

import numpy as np

LAB = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(LAB, "blender"))
from skinning import Skin  # noqa: E402

ath = json.load(open(os.path.join(LAB, "assets", "athlete.json")))
rest = json.load(open(sys.argv[1]))["rest"] if len(sys.argv) > 1 else None
if rest is None:
    import subprocess, tempfile
    tmp = tempfile.mkdtemp()
    subprocess.run(["node", os.path.join(LAB, "tools", "export_motion.mjs"), tmp, "squat"], check=True, stdout=subprocess.DEVNULL)
    rest = json.load(open(os.path.join(tmp, "squat.json")))["rest"]
sk = Skin(os.path.join(LAB, "assets", ath["file"]), ath["scale"], rest)
h = sk.athlete.h
out = {}
rng = np.random.default_rng(3)
for side in ("Right", "Left"):
    for f in ("Index", "Middle", "Ring", "Pinky", "Thumb"):
        for i in (1, 2, 3):
            b = f"{side}Hand{f}{i}"
            j = sk.names.index(b)
            pts = sk.bind[sk.dense[:, j] >= 0.35]
            if len(pts) > 40:                                  # spread over the bone: farthest-point picking
                pick = [int(rng.integers(len(pts)))]
                d = np.linalg.norm(pts - pts[pick[0]], axis=1)
                while len(pick) < 40:
                    k = int(d.argmax()); pick.append(k); d = np.minimum(d, np.linalg.norm(pts - pts[k], axis=1))
                pts = pts[pick]
            out[b] = np.round(pts - h[b], 5).tolist()
json.dump({"_about": "tools/finger_points.py: finger skin points relative to each bone's joint, as made", "points": out},
          open(os.path.join(LAB, "assets", "finger_points.json"), "w"))
print(f"{len(out)} finger bones, {sum(len(v) for v in out.values())} points")

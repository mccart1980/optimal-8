"""Make the app's files from a checked Google clip: app_export.py <clip.mp4> <exercise id> <out folder>

The clip's camera segments (prompts.json "views", one a segment) become the app's fixed views, one short looping clip
each, named by what the camera does: front, quarter (three-quarter front, from his right or alone), quarter_l (from his
left when both sides are filmed), side, above, close. The real cut is found within six frames of the planned one (the
biggest picture change there), and a few frames are trimmed off both sides of it so no clip starts on a blend.
Each view: <view>.mp4 (H.264, 960 wide, no sound, quick to start) and <view>.jpg (its first frame, the poster).
Prints the views in order, for src/studio-library.js.
"""
import json, os, re, subprocess, sys
import cv2, numpy as np

LAB = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
clip, eid, out = sys.argv[1], sys.argv[2], sys.argv[3]
P = json.load(open(os.path.join(LAB, "omni", "prompts.json")))
views = P["moves"][eid]["views"]
os.makedirs(out, exist_ok=True)
cap = cv2.VideoCapture(clip); fps = cap.get(cv2.CAP_PROP_FPS); g = []
while True:
    ok, f = cap.read()
    if not ok:
        break
    g.append(cv2.cvtColor(cv2.resize(f, (320, 180)), cv2.COLOR_BGR2GRAY).astype(np.float32))
N = len(g); step = [float(np.abs(g[i + 1] - g[i]).mean()) for i in range(N - 1)]
plan = [round(i * N / len(views)) for i in range(1, len(views))]
cuts = []
for c in plan:
    lo, hi = max(1, c - 6), min(N - 2, c + 6)
    cuts.append(max(range(lo, hi + 1), key=lambda i: step[i - 1]))   # the cut is between frame i-1 and frame i


def name(text, taken):
    t = text.lower()
    if re.search(r"(directly above|view from above|from above,|from above\.)", t):
        v = "above"
    elif "head end" in t:
        v = "head"
    elif "feet end" in t:
        v = "feet"
    elif "higher" in t or "high view" in t:
        v = "high"
    elif "closer" in t or "close" in t:
        v = "close"
    elif "three-quarter" in t:
        v = "quarter_l" if "from his left" in t else "quarter"
    elif "side view" in t:
        v = "side"
    else:
        v = "front"
    base, n = v, 2
    while v in taken:
        v = f"{base}{n}"; n += 1
    return v


names, bounds = [], [0] + cuts + [N]
for k, text in enumerate(views):
    v = name(re.sub(r"^\[[^\]]*\]\s*(cut to )?", "", text), names); names.append(v)
    a, b = bounds[k] + (3 if k else 0), bounds[k + 1] - (3 if k < len(views) - 1 else 0)
    t0, dur = a / fps, (b - a) / fps
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{t0:.3f}", "-i", clip, "-t", f"{dur:.3f}", "-an",
                    "-vf", "scale=960:-2", "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p",
                    "-movflags", "+faststart", os.path.join(out, v + ".mp4")], check=True)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{t0 + 0.05:.3f}", "-i", clip, "-frames:v", "1",
                    "-vf", "scale=960:-2", "-q:v", "4", os.path.join(out, v + ".jpg")], check=True)
print(json.dumps({"exercise": eid, "views": names, "cuts": cuts, "seconds": [round((bounds[k + 1] - bounds[k]) / fps, 2) for k in range(len(views))]}))

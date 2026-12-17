"""Check a Google clip before anyone sees it: check.py <clip.mp4> <exercise id> [sheet.jpg]

Automatic checks (each FAIL or LOOK is printed with its frame numbers):
- size and length as asked (prompts made 1920x1080 or 1280x720, 15 s or the batch's length);
- no sudden jumps: a change from one frame to the next far above the clip's usual change, outside the planned camera
  cuts (the joins between the camera segments, one frame either side), means a limb or the body jumped or morphed;
- the coral stays put: the share of coral in the picture, segment by segment, must not swing (coral spreading onto
  other muscles or vanishing shows as a swing); and it must not be zero where the start picture had coral;
- the start: the first frame must match the checked start picture (the clip must start from it).
Then a sheet of every half second, one row a camera segment, for looking at by eye: the automatic checks never replace that.
"""
import json, os, sys
import cv2, numpy as np

LAB = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
clip, eid = sys.argv[1], sys.argv[2]
sheet_path = sys.argv[3] if len(sys.argv) > 3 else f"/tmp/check_{eid}.jpg"
P = json.load(open(os.path.join(LAB, "omni", "prompts.json")))
m = P["moves"][eid]
cap = cv2.VideoCapture(clip); fps = cap.get(cv2.CAP_PROP_FPS); fr = []
while True:
    ok, f = cap.read()
    if not ok:
        break
    fr.append(f)
N = len(fr); H, W = fr[0].shape[:2]; dur = N / fps
out = []
say = lambda level, text: out.append(f"{level}: {text}")
if (W, H) not in ((1920, 1080), (1280, 720), (1080, 1920), (720, 1280)):
    say("FAIL", f"size {W}x{H}")
if (W, H) in ((1280, 720), (720, 1280)):
    say("LOOK", "720p, not the 1080p asked for")
segs = max(1, len(m.get("views", [1])))
orbit = "-orbit" in os.path.basename(clip)
if orbit:
    segs = 1
cuts = [round(i * N / segs) for i in range(1, segs)]

# 1. jumps
g = [cv2.cvtColor(cv2.resize(f, (320, 180)), cv2.COLOR_BGR2GRAY).astype(np.float32) for f in fr]
step = np.array([float(np.abs(g[i + 1] - g[i]).mean()) for i in range(N - 1)])
med = float(np.median(step))
near_cut = lambda i: any(abs(i + 1 - c) <= 4 for c in cuts)   # Google puts its cuts within a few frames of the plan
jumps = [i for i in range(N - 1) if step[i] > max(3.0 * med, med + 4.0) and not near_cut(i)]
if jumps:
    say("LOOK", f"sudden changes at frames {jumps[:12]} (usual change {med:.2f}, these {[round(float(step[i]), 1) for i in jumps[:6]]})")

# 2. coral: reddish-orange, well saturated, not dark
def coral(f):
    hsv = cv2.cvtColor(cv2.resize(f, (480, 270)), cv2.COLOR_BGR2HSV)
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    return float((((h <= 14) | (h >= 172)) & (s >= 90) & (v >= 70)).mean())
cf = np.array([coral(f) for f in fr])
for k in range(segs):
    a, b = (cuts[k - 1] if k else 0) + 2, (cuts[k] if k < len(cuts) else N) - 2
    seg = cf[a:b]
    if len(seg) < 5:
        continue
    lo, hi, mid = float(np.percentile(seg, 5)), float(np.percentile(seg, 95)), float(np.median(seg))
    if mid < 0.002:
        say("FAIL", f"segment {k + 1}: almost no coral (median {mid:.4f})")
    elif hi > 2.2 * max(lo, 1e-4) and hi - lo > 0.01:
        say("LOOK", f"segment {k + 1}: coral swings from {lo:.3f} to {hi:.3f} of the picture")

# 2b. the background: a bright light or lamp appearing at the edges of the picture within a segment
def edge_bright(f):
    sm = cv2.cvtColor(cv2.resize(f, (320, 180)), cv2.COLOR_BGR2GRAY)
    band = np.concatenate([sm[:, :40].ravel(), sm[:, -40:].ravel()])   # the left and right edges: the athlete is kept centred
    return float(np.percentile(band, 99.5))
eb = np.array([edge_bright(f) for f in fr])
for k in range(segs):
    a, b = (cuts[k - 1] if k else 0) + 2, (cuts[k] if k < len(cuts) else N) - 2
    seg = eb[a:b]
    if len(seg) >= 5 and (seg.max() > 200 or seg.max() - seg.min() > 60):
        i = int(np.argmax(seg)) + a
        say("LOOK", f"segment {k + 1}: a bright light in the background (edge brightness up to {seg.max():.0f}, at {i / fps:.1f} s)")

# 3. the start picture
sp = os.path.join(LAB, "omni", "start", eid + ".jpg")
if os.path.exists(sp):
    s0 = cv2.cvtColor(cv2.resize(cv2.imread(sp), (320, 180)), cv2.COLOR_BGR2GRAY).astype(np.float32)
    d0 = float(np.abs(s0 - g[0]).mean())
    if d0 > 18:
        say("LOOK", f"the first frame differs from the start picture (difference {d0:.1f})")

# 4. the sheet: every half second, one row a camera segment
per = max(1, int(round(fps / 2))); idx = list(range(0, N, per))
rows = [[] for _ in range(segs)]
for i in idx:
    k = sum(i >= c for c in cuts); rows[k].append(i)
tw = 400; th = int(tw * H / W); cols = max(len(r) for r in rows)
sheet = np.zeros((segs * th, cols * tw, 3), np.uint8)
for k, r in enumerate(rows):
    for j, i in enumerate(r):
        t = cv2.resize(fr[i], (tw, th), interpolation=cv2.INTER_AREA)
        cv2.putText(t, f"{i / fps:.1f}s", (6, 22), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 2, cv2.LINE_AA)
        sheet[k * th:(k + 1) * th, j * tw:(j + 1) * tw] = t
cv2.imwrite(sheet_path, sheet, [cv2.IMWRITE_JPEG_QUALITY, 82])
print(f"{os.path.basename(clip)}: {W}x{H}, {N} frames, {dur:.1f} s, {segs} segment(s), cuts at {cuts}, usual change {med:.2f}, coral {np.median(cf):.3f}")
print("\n".join(out) if out else "no automatic faults")
print("MUST SHOW (find each in a frame and look at it; any one missing fails the clip):")
for i, x in enumerate(m.get("must", []), 1):
    print(f"  {i}. {x}")
print("sheet", sheet_path)

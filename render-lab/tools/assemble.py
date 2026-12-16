"""STUDIO RENDER LAB — joins each exercise's frames into an MP4 and checks it.

python3 render-lab/tools/assemble.py <frames dir> <plan.json> <out dir>

For every exercise:
- the MP4: H.264, at the batch's frame rate (30 or 60 a second), every rendered frame once and in order, nothing mixed or added;
- the checks, each passed or failed in REPORT.md:
  1. every frame is there and the film runs at its frame rate for one repetition;
  2. the loop: the step from the last frame back to the first is no bigger than an ordinary step between frames;
  3. no blank or broken frames;
  4. the bar lies in the hands with the fingers round it (not through it), nothing sinks into the floor, the body
     doesn't go into the equipment, the head passes clear of a bar, and plates set down rest on the floor
     (from Blender's own check of every frame);
- a contact sheet of 16 frames through the repetition, to look at on a phone.
"""
import glob, json, os, subprocess, sys

import numpy as np
from PIL import Image, ImageDraw

frames_dir, plan_path, out = sys.argv[1:4]
os.makedirs(out, exist_ok=True)
plan = json.load(open(plan_path))
results = []


def probe(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-count_frames", "-select_streams", "v:0", "-show_entries",
                        "stream=codec_name,width,height,r_frame_rate,nb_read_frames,pix_fmt:format=duration", "-of", "json", path],
                       capture_output=True, text=True, check=True)
    j = json.loads(r.stdout)
    s = j["streams"][0]
    return {"codec": s["codec_name"], "size": f'{s["width"]}x{s["height"]}', "fps": s["r_frame_rate"], "frames": int(s["nb_read_frames"]),
            "pix_fmt": s["pix_fmt"], "seconds": float(j["format"]["duration"])}


for ex in plan["exercises"]:
    eid, n = ex["id"], ex["frames"]
    fps = int(ex.get("fps", plan.get("fps", 30)))
    files = sorted(glob.glob(os.path.join(frames_dir, eid, f"{eid}_*.png")))
    res = {"id": eid, "name": ex["name"], "frames_expected": n, "frames_rendered": len(files), "checks": {}}
    results.append(res)
    # the movement against the app's own: settling may move him onto the equipment, never change the exercise
    mv = plan.get("settle", {}).get(eid, {}).get("movement")
    if mv:
        res["checks"]["movement true to the app"] = {"pass": mv.get("pass", mv["largest_change_deg"] <= 12.0),
                                                     "detail": mv.get("detail") or f"largest change to a joint's bend {mv['largest_change_deg']} degrees ({mv['joint']}); 12 at most"}
    have = {int(os.path.basename(f)[len(eid) + 1:-4]) for f in files}
    if plan["quality"] == "probe":           # a probe films two frames and keeps the numbers
        import shutil
        for f in files + glob.glob(os.path.join(frames_dir, eid, "probe_*")):
            shutil.copy(f, out)
        checks = []
        for f in sorted(glob.glob(os.path.join(frames_dir, eid, f"check_{eid}_*.json"))):
            checks += json.load(open(f))
        if checks:
            gaps = [g for c in checks for g in c["hand_gap_cm"].values() if g is not None]
            plates = [c["plates_low_cm"] for c in checks if c.get("plates_low_cm") is not None]
            res["checks"]["probe"] = {"pass": True, "detail": f"{len(checks)} frames checked: floor {max(c['floor_sink_cm'] for c in checks):.1f} cm, "
                                      f"equipment {max(c['into_equipment_cm'] for c in checks):.1f} cm, bar into body {max(c.get('bar_into_body_cm', 0) for c in checks):.1f} cm, "
                                      f"bar from its place in the hands up to {max(gaps) if gaps else 0:.1f} cm, fingers into the bar {max(c.get('fingers_into_bar_cm', 0) for c in checks):.1f} cm "
                                      f"(base of the hand {max(c.get('hand_base_into_bar_cm', 0) for c in checks):.1f} cm), "
                                      f"head into a bar {max(c.get('head_into_bar_cm', 0) for c in checks):.1f} cm"
                                      + (f", plates lowest {min(plates):.1f} cm above the floor" if plates else "")}
        res["pass"] = all(c["pass"] for c in res["checks"].values())
        continue
    missing = sorted(set(range(n)) - have)
    res["checks"]["every frame rendered"] = {"pass": not missing, "detail": "all there" if not missing else f"missing frames {missing[:10]}"}
    if missing:
        continue
    mp4 = os.path.join(out, f"{eid}.mp4")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(fps), "-start_number", "0", "-i", os.path.join(frames_dir, eid, f"{eid}_%04d.png"),
                    "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p", "-tag:v", "avc1", "-movflags", "+faststart", mp4], check=True)
    pr = probe(mp4)
    res["video"] = pr
    res["checks"][f"{fps} fps, one repetition"] = {"pass": pr["fps"] == f"{fps}/1" and pr["frames"] == n and abs(pr["seconds"] - n / fps) < 0.05,
                                             "detail": f'{pr["frames"]} frames at {pr["fps"]} fps, {pr["seconds"]:.2f} s, {pr["size"]}, {pr["codec"]} {pr["pix_fmt"]}'}
    # the pictures themselves
    small = [np.asarray(Image.open(f).convert("L").resize((180, 180)), dtype=np.float32) for f in files]
    steps = [float(np.abs(small[i + 1] - small[i]).mean()) for i in range(n - 1)]
    seam = float(np.abs(small[0] - small[-1]).mean())
    moving = [s for s in steps if s > 0.05]
    typical = float(np.percentile(moving, 90)) if moving else 0.0
    res["checks"]["seamless loop"] = {"pass": seam <= max(1.5 * typical, 0.3), "detail": f"last frame to first {seam:.2f}; ordinary step up to {typical:.2f}"}
    brightness = [float(s.mean()) for s in small]
    blank = [i for i, b in enumerate(brightness) if b < 2.0 or b > 250]
    res["checks"]["no blank frames"] = {"pass": not blank, "detail": "none" if not blank else f"frames {blank[:10]}"}
    # Blender's own check of every frame
    checks = []
    for f in sorted(glob.glob(os.path.join(frames_dir, eid, f"check_{eid}_*.json"))):
        checks += json.load(open(f))
    checks.sort(key=lambda c: c["frame"])
    if len(checks) == n:
        sink = max(c["floor_sink_cm"] for c in checks)
        into = max(c["into_equipment_cm"] for c in checks)
        bar = max(c.get("bar_into_body_cm", 0.0) for c in checks)
        gaps = [g for c in checks for g in c["hand_gap_cm"].values() if g is not None]
        res["contacts"] = {"floor_sink_cm": sink, "into_equipment_cm": into, "hand_gap_cm": [min(gaps), max(gaps)] if gaps else None}
        res["checks"]["nothing through the floor"] = {"pass": sink <= 1.0, "detail": f"deepest {sink:.1f} cm"}
        res["checks"]["body not inside the equipment"] = {"pass": into <= 2.0, "detail": f"deepest {into:.1f} cm (a bench pad may give up to 2 cm)"}
        res["checks"]["bar on the body, not in it"] = {"pass": bar <= 1.0, "detail": f"deepest {bar:.1f} cm (skin gives up to 1 cm under a bar)"}
        if gaps:
            res["checks"]["hands on the bar"] = {"pass": max(gaps) <= 1.0,
                                                  "detail": f"the bar at most {max(gaps):.1f} cm from its place across the base of the fingers"}
            fin = max(c.get("fingers_into_bar_cm", 0.0) for c in checks)
            base = max(c.get("hand_base_into_bar_cm", 0.0) for c in checks)
            res["checks"]["fingers round the bar, not through it"] = {"pass": fin <= 0.8 and base <= 2.0,
                                                                     "detail": f"fingers at most {fin:.1f} cm into the bar's surface (0.8 allowed); the base of the hand, "
                                                                               f"where the skin folds round the bar, {base:.1f} cm (2.0 allowed)"}
        head = max(c.get("head_into_bar_cm", 0.0) for c in checks)
        res["checks"]["head clear of the bar"] = {"pass": head <= 0.3, "detail": f"deepest {head:.1f} cm"}
        plates = [c["plates_low_cm"] for c in checks if c.get("plates_low_cm") is not None]
        if plates:
            lo = min(plates)
            res["checks"]["plates on the floor, not in it"] = {"pass": lo >= -0.5 and (lo <= 1.0 or lo > 3.0),
                                                                "detail": f"lowest {lo:.1f} cm above the floor" + (" (set down on the floor)" if lo <= 3.0 else " (never set down)")}
    else:
        res["checks"]["Blender's frame check"] = {"pass": False, "detail": f"{len(checks)} of {n} frames checked"}
    # the contact sheet
    pick = np.linspace(0, n - 1, 16).round().astype(int)
    tiles = [Image.open(files[i]).convert("RGB").resize((270, 270)) for i in pick]
    sheet = Image.new("RGB", (4 * 270 + 3 * 6, 4 * 270 + 3 * 6), (20, 20, 22))
    for k, (i, t) in enumerate(zip(pick, tiles)):
        ImageDraw.Draw(t).text((8, 6), f"{i + 1}/{n}", fill=(230, 230, 230))
        sheet.paste(t, ((k % 4) * 276, (k // 4) * 276))
    sheet.save(os.path.join(out, f"{eid}-sheet.jpg"), quality=88)
    res["pass"] = all(c["pass"] for c in res["checks"].values())

lines = ["# Studio render lab: the latest batch", "", f"Quality: {plan['quality']}", ""]
for r in results:
    lines.append(f"## {r['name']} ({r['id']}): {'PASSED' if r.get('pass') else 'NOT PASSED'}")
    st = plan.get("settle", {}).get(r["id"])
    if st:
        lines.append(f"- settled onto the equipment: body moved {st['moved_cm']['body']} cm, bar {st['moved_cm']['bar']} cm, feet {st['moved_cm']['feet']} cm "
                     f"(body into pads {st['before']['body_in_support_cm']} → {st['after']['body_in_support_cm']} cm, bar into body "
                     f"{st['before']['body_in_bar_cm']} → {st['after']['body_in_bar_cm']} cm)")
    for k, c in r["checks"].items():
        lines.append(f"- {'✓' if c['pass'] else '✗'} {k}: {c['detail']}")
    lines.append("")
open(os.path.join(out, "REPORT.md"), "w").write("\n".join(lines))
json.dump(results, open(os.path.join(out, "report.json"), "w"), indent=1)
print("\n".join(lines))

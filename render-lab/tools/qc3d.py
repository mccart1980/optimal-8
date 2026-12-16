"""STUDIO RENDER LAB — every 3D exercise against the checks a film has to pass (tools/assemble.py), with no filming.

python3 render-lab/tools/qc3d.py <3d dir> <checks dir> <library.json> <out dir>

<3d dir>: <id>.glb and <id>-check.json (tools/make_3d.py), settle-report-<n>.json and summary-<n>.json (tools/settle.py).
<checks dir>: <id>/check_<id>_0000.json, Blender's measure of every frame on the real skin (blender/render.py, probe),
and the two pictures it drew. Writes <out dir>/<id>-qc.json, stills/<id>-a.jpg and -b.jpg, SUMMARY.md and summary.json.
The limits are a film's, unchanged: nothing through the floor (1 cm), the body not in the equipment (2 cm, a pad's
give), the bar not in the body (1 cm), the hands on the bar (1 cm), the fingers round it (0.8 cm; 2 cm at the base of
the hand), the head clear of a bar (0.3 cm), plates on the floor and not in it, every joint within 12 degrees of the app.
"""
import glob
import json
import os
import sys

from PIL import Image

d3, checks_dir, lib_path, out = sys.argv[1:5]
os.makedirs(os.path.join(out, "stills"), exist_ok=True)
lib = json.load(open(lib_path))
settled, frames_of = {}, {}
for f in glob.glob(os.path.join(d3, "settle-report-*.json")):
    settled.update(json.load(open(f)))
for f in glob.glob(os.path.join(d3, "summary-*.json")):
    for m in json.load(open(f)):
        frames_of[m["id"]] = m["frames"]


def qc(eid):
    res = {"id": eid, "checks": {}}
    c = res["checks"]
    glb = os.path.join(d3, eid + ".glb")
    gck = os.path.join(d3, eid + "-check.json")
    if not os.path.exists(glb) or not os.path.exists(gck):
        c["3D file made"] = {"pass": False, "detail": "no 3D file"}
        return res
    g = json.load(open(gck))
    c["3D file sound"] = {"pass": bool(g.get("pass")), "detail": "; ".join(f"{k}: {v.get('detail', '')}" for k, v in g.get("checks", {}).items() if not v.get("pass")) or "every check passed"}
    st = settled.get(eid)
    if st and st.get("movement"):
        mv = st["movement"]
        c["movement true to the app"] = {"pass": mv.get("pass", mv["largest_change_deg"] <= 12.0), "detail": mv.get("detail") or f"largest change to a joint's bend {mv['largest_change_deg']} degrees ({mv['joint']}); 12 at most"}
    else:
        c["movement true to the app"] = {"pass": False, "detail": "no settle report"}
    ck = os.path.join(checks_dir, eid, f"check_{eid}_0000.json")
    if not os.path.exists(ck):
        c["every frame checked on the skin"] = {"pass": False, "detail": "Blender's check didn't finish"}
        return res
    rows = json.load(open(ck))
    n = frames_of.get(eid)
    c["every frame checked on the skin"] = {"pass": n is not None and len(rows) == n, "detail": f"{len(rows)} of {n} frames"}
    sink = max(r["floor_sink_cm"] for r in rows)
    into = max(r["into_equipment_cm"] for r in rows)
    bar = max(r.get("bar_into_body_cm", 0.0) for r in rows)
    c["nothing through the floor"] = {"pass": sink <= 1.0, "detail": f"deepest {sink:.1f} cm"}
    c["body not inside the equipment"] = {"pass": into <= 2.0, "detail": f"deepest {into:.1f} cm (a bench pad may give up to 2 cm)"}
    c["bar on the body, not in it"] = {"pass": bar <= 1.0, "detail": f"deepest {bar:.1f} cm (skin gives up to 1 cm under a bar)"}
    gaps = [v for r in rows for v in r["hand_gap_cm"].values() if v is not None]
    if gaps:
        c["hands on the bar"] = {"pass": max(gaps) <= 1.0, "detail": f"the bar at most {max(gaps):.1f} cm from its place across the base of the fingers"}
        fin = max(r.get("fingers_into_bar_cm", 0.0) for r in rows)
        base = max(r.get("hand_base_into_bar_cm", 0.0) for r in rows)
        c["fingers round the bar, not through it"] = {"pass": fin <= 0.8 and base <= 2.0, "detail": f"fingers {fin:.1f} cm into the bar (0.8 allowed), base of the hand {base:.1f} cm (2.0 allowed)"}
    head = max(r.get("head_into_bar_cm", 0.0) for r in rows)
    c["head clear of the bar"] = {"pass": head <= 0.3, "detail": f"deepest {head:.1f} cm"}
    plates = [r["plates_low_cm"] for r in rows if r.get("plates_low_cm") is not None]
    if plates:
        lo = min(plates)
        c["plates on the floor, not in it"] = {"pass": lo >= -0.5 and (lo <= 1.0 or lo > 3.0), "detail": f"lowest {lo:.1f} cm above the floor"}
    pics = sorted(glob.glob(os.path.join(checks_dir, eid, f"{eid}_*.png")))
    for tag, p in zip("ab", pics):
        im = Image.open(p).convert("RGB"); im.thumbnail((540, 540))
        im.save(os.path.join(out, "stills", f"{eid}-{tag}.jpg"), "JPEG", quality=85)
    c["two pictures drawn"] = {"pass": len(pics) >= 2, "detail": f"{len(pics)} drawn"}
    return res


results = []
for e in lib["exercises"]:
    r = qc(e["id"]); r["name"] = e["name"]
    r["pass"] = bool(r["checks"]) and all(v["pass"] for v in r["checks"].values())
    json.dump(r, open(os.path.join(out, e["id"] + "-qc.json"), "w"), indent=1)
    results.append(r)
ok = sum(r["pass"] for r in results)
lines = [f"# The 3D versions: {ok} of {len(results)} passed every check", ""]
for r in results:
    bad = [f"{k} ({v['detail']})" for k, v in r["checks"].items() if not v["pass"]]
    lines.append(f"- {r['name']} ({r['id']}): " + ("PASSED" if r["pass"] else "NOT PASSED: " + "; ".join(bad)))
open(os.path.join(out, "SUMMARY.md"), "w").write("\n".join(lines) + "\n")
json.dump([{"id": r["id"], "name": r["name"], "pass": r["pass"]} for r in results], open(os.path.join(out, "summary.json"), "w"), indent=1)
print("\n".join(lines))

"""STUDIO RENDER LAB — the rotatable 3D version of every exercise in a batch, checked, beside its film.

python3 render-lab/tools/make_3d.py <motion dir> <plan.json> <out dir> [<report.md to add to>]

For each exercise: <out dir>/<id>.glb (tools/make_glb.py) and <id>-check.json (tools/check_glb.py). Adds a
section per exercise to the batch's REPORT.md. Costs nothing: it runs in seconds on any machine.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import check_glb  # noqa: E402
import make_glb  # noqa: E402

motion_dir, plan_path, out = sys.argv[1:4]
report = sys.argv[4] if len(sys.argv) > 4 else None
os.makedirs(out, exist_ok=True)
plan = json.load(open(plan_path))
lines = ["", "# The rotatable 3D versions", ""]
for ex in plan["exercises"]:
    eid = ex["id"]
    mpath = os.path.join(motion_dir, eid + ".json")
    gpath = os.path.join(out, eid + ".glb")
    try:
        make_glb.make(mpath, gpath)
        r = check_glb.check(gpath, mpath)
    except Exception as e:                      # one broken exercise never stops the rest
        r = {"pass": False, "checks": {"made": {"pass": False, "detail": f"{type(e).__name__}: {e}"}}}
    json.dump(r, open(os.path.join(out, eid + "-check.json"), "w"), indent=1)
    lines.append(f"## {ex['name']} ({eid}.glb): {'PASSED' if r['pass'] else 'NOT PASSED'}")
    for k, c in r["checks"].items():
        lines.append(f"- {'✓' if c['pass'] else '✗'} {k}: {c['detail']}")
    lines.append("")
    print(f"{eid}: 3D {'passed' if r['pass'] else 'NOT PASSED'}")
if report:
    with open(report, "a") as f:
        f.write("\n".join(lines))

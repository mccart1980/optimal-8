"""STUDIO RENDER LAB — keeps a checked fit, so every machine films exactly the movement that was checked.

python3 render-lab/tools/store_settled.py <settled dir> <id> [<id> ...]

<settled dir> is what tools/settle.py wrote (settle.json, settle_report.json, <id>.json). For each exercise this writes
render-lab/settled/<id>.json: the settings the fit arrived at (how far the body, each foot, each hand, the head and so on
are moved, frame by frame) and its report. tools/plan.py uses them when every exercise of a batch has one: the exporter
makes the same movement again from the settings in seconds, instead of each machine measuring and correcting it afresh
(minutes an exercise), and the film is the movement that was looked at, not a second run of the fit.
Before it is kept, the movement is made again from the settings and compared with the checked one: the two must agree
to a hundredth of a millimetre.
"""
import json, os, subprocess, sys, tempfile, hashlib

LAB = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src, ids = sys.argv[1], sys.argv[2:]
tracks = json.load(open(os.path.join(src, "settle.json")))
reports = json.load(open(os.path.join(src, "settle_report.json")))
os.makedirs(os.path.join(LAB, "settled"), exist_ok=True)
code = hashlib.sha1(b"".join(open(os.path.join(LAB, p), "rb").read() for p in ("tools/export_motion.mjs", "exercises.json", "../src/moves.js", "../src/figure.js"))).hexdigest()[:12]
with tempfile.TemporaryDirectory() as tmp:
    sj = os.path.join(tmp, "settle.json")
    json.dump({i: tracks[i] for i in ids}, open(sj, "w"))
    env = dict(os.environ); env.setdefault("LAB_FPS", "30")
    subprocess.run(["node", os.path.join(LAB, "tools", "export_motion.mjs"), "--settle", sj, tmp, *ids], check=True, stdout=subprocess.DEVNULL, env=env)
    for i in ids:
        a, b = json.load(open(os.path.join(src, i + ".json"))), json.load(open(os.path.join(tmp, i + ".json")))
        if len(a["data"]) != len(b["data"]):
            sys.exit(f"{i}: made again it has {len(b['data'])} frames, the checked one {len(a['data'])}")
        worst = max(abs(x - y) for fa, fb in zip(a["data"], b["data"]) for k in fa["joints"] for x, y in zip(fa["joints"][k], fb["joints"][k]))
        if worst > 1e-5:
            sys.exit(f"{i}: made again from its settings it differs from the checked movement by {worst * 1000:.3f} mm: not kept")
        fp = hashlib.sha1(json.dumps([[round(v, 4) for k in sorted(f["joints"]) for v in f["joints"][k]] for f in a["data"]]).encode()).hexdigest()[:16]
        json.dump({"id": i, "frames": len(a["data"]), "fps": a.get("fps"), "code": code, "fingerprint": fp, "tracks": tracks[i], "report": reports[i]},
                  open(os.path.join(LAB, "settled", i + ".json"), "w"), separators=(",", ":"))
        print(f"{i}: kept ({len(a['data'])} frames; made again within {worst * 1000:.4f} mm)")

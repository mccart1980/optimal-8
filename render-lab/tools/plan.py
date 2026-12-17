"""STUDIO RENDER LAB — plans a batch: checks render-lab/batch.json, exports every exercise's motion,
and splits the frames into jobs that render side by side (at most 20 exercises a batch).

python3 render-lab/tools/plan.py            (in GitHub Actions it also writes the job list for the next step)
"""
import json, math, os, subprocess, sys

LAB = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
batch = json.load(open(os.path.join(LAB, "batch.json")))
quality = batch.get("quality", "preview")
fps = int(batch.get("fps", 30))
if fps not in (30, 60):
    sys.exit(f"batch.json: fps must be 30 or 60, not {fps}")
os.environ["LAB_FPS"] = str(fps)          # the exporter (run by settle.py) times every frame at this rate
ex = batch.get("exercises", [])
library = None
if isinstance(ex, str) and ex.startswith("library:"):           # batch N of the whole library (tools/library.py)
    lib = json.load(open(os.path.join(LAB, "library.json")))
    n = int(ex.split(":")[1])
    if not 1 <= n <= len(lib["batches"]):
        sys.exit(f"batch.json: the library has batches 1 to {len(lib['batches'])}, not {n}")
    ex = lib["batches"][n - 1]
    library = {"batch": n, "of": len(lib["batches"])}
ids = [i.strip() for i in ex if i.strip()]
if quality not in ("probe", "preview", "final"):
    sys.exit(f"batch.json: quality must be probe, preview or final, not {quality!r}")
if not ids:
    sys.exit("batch.json: no exercises listed")
if len(ids) > 20:
    sys.exit(f"batch.json: {len(ids)} exercises listed; a batch is at most 20")
if len(set(ids)) != len(ids):
    sys.exit("batch.json: an exercise is listed twice")
out = os.path.join(LAB, "build", "motion")
if os.environ.get("LAB_COUNT_ONLY"):
    # only how many frames each exercise has (tools/gpu_pod.py, to share them out and cost them before any machine is
    # rented): the export alone says that in seconds; settling 18 exercises first took the runner over 20 minutes
    subprocess.run(["node", os.path.join(LAB, "tools", "export_motion.mjs"), out, *ids], check=True, stdout=subprocess.DEVNULL)
    summary = json.load(open(os.path.join(out, "summary.json")))
    json.dump({"quality": quality, "fps": fps, "library": library, "exercises": summary, "jobs": [], "settle": {}}, open(os.path.join(LAB, "build", "plan.json"), "w"), indent=1)
    print(f"{len(summary)} exercises, {sum(m['frames'] for m in summary)} frames at {fps} fps (counted only)")
    sys.exit(0)
# a fit that has been checked and kept (tools/store_settled.py, render-lab/settled/<id>.json) is used as it is: the
# exporter makes the same movement again from its settings in seconds, so the film is the movement that was looked at.
# Only when an exercise of the batch has none is the batch settled afresh here (tools/settle.py runs the exporter itself)
kept = {i: os.path.join(LAB, "settled", i + ".json") for i in ids}
if all(os.path.exists(p) for p in kept.values()):
    os.makedirs(out, exist_ok=True)
    stored = {i: json.load(open(p)) for i, p in kept.items()}
    json.dump({i: s["tracks"] for i, s in stored.items()}, open(os.path.join(out, "settle.json"), "w"))
    subprocess.run(["node", os.path.join(LAB, "tools", "export_motion.mjs"), "--settle", os.path.join(out, "settle.json"), out, *ids], check=True)
    json.dump({i: s["report"] for i, s in stored.items()}, open(os.path.join(out, "settle_report.json"), "w"), indent=1)
    import hashlib
    for i, s in stored.items():
        mo = json.load(open(os.path.join(out, i + ".json")))
        n = len(mo["data"])
        if n != s["frames"]:
            sys.exit(f"{i}: the kept fit is for {s['frames']} frames, the movement now has {n}: settle it again and keep the new fit")
        # the movement made here must be the one that was checked, to a tenth of a millimetre: if the app's movement or the
        # exporter has changed since, the kept fit no longer describes it and nothing is filmed
        if s.get("fingerprint"):
            fp = hashlib.sha1(json.dumps([[round(v, 4) for k in sorted(f["joints"]) for v in f["joints"][k]] for f in mo["data"]]).encode()).hexdigest()[:16]
            if fp != s["fingerprint"]:
                sys.exit(f"{i}: the movement made from the kept fit is not the one that was checked (the code has changed since): settle it again")
    print(f"{len(ids)} checked fits used as kept")
else:
    subprocess.run([sys.executable, os.path.join(LAB, "tools", "settle.py"), out, *ids], check=True)
summary = json.load(open(os.path.join(out, "summary.json")))
# frames a job: final frames take minutes each, so a repetition is shared out between several machines
# a probe checks every frame but films only two; a final batch is shared out over the 20 machines GitHub runs at once
total = sum(m["frames"] for m in summary)
per_job = {"probe": 10_000, "preview": 45, "final": max(8, math.ceil(total / 20))}[quality]
# how many jobs each exercise gets: for a final batch, the 20 machines shared out by frame count (never more than 20 jobs,
# so none waits for a machine); otherwise by the frames a job takes
if quality == "final":
    share = [max(1, int(20 * m["frames"] / total)) for m in summary]
    while sum(share) < min(20, total // 8):
        rest = [20 * m["frames"] / total - k for m, k in zip(summary, share)]
        share[rest.index(max(rest))] += 1
    # and no job longer than GitHub allows (6 hours; 80 frames is about 4.5): a big batch then queues for free machines
    share = [max(k, math.ceil(m["frames"] / 80)) for m, k in zip(summary, share)]
else:
    share = [max(1, math.ceil(m["frames"] / per_job)) for m in summary]
jobs = []
for m, k in zip(summary, share):
    n = m["frames"]
    step = math.ceil(n / k)
    for j in range(k):
        a, b = j * step, min(n, (j + 1) * step) - 1
        if a <= b:
            jobs.append({"id": m["id"], "first": a, "last": b})
plan = {"quality": quality, "fps": fps, "library": library, "auto_next": bool(batch.get("auto_next")), "exercises": summary, "jobs": jobs, "settle": json.load(open(os.path.join(out, "settle_report.json")))}
json.dump(plan, open(os.path.join(LAB, "build", "plan.json"), "w"), indent=1)
print(f"{len(summary)} exercises, {sum(m['frames'] for m in summary)} frames at {fps} fps, {len(jobs)} jobs, quality {quality}")
gh = os.environ.get("GITHUB_OUTPUT")
if gh:
    with open(gh, "a") as f:
        f.write("matrix=" + json.dumps({"include": jobs}) + "\n")
        f.write("quality=" + quality + "\n")

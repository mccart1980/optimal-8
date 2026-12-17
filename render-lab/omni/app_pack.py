"""Pack the passed Google clips for the app: app_pack.py <app checkout> [tag]

For each clip in omni/passed.json: its views (app_export.py) into <app>/public/google/<id>-<tag>/, and
<app>/src/studio-google.js (STUDIO_GOOGLE: folder, defaultView, views, muscles) and src/studio-google-sha.json
(every file's SHA256, which the app's test checks byte for byte). The tag goes in every folder name, so a phone that
kept an older clip for offline use takes the new one.
"""
import hashlib, json, os, shutil, subprocess, sys
LAB = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
app, tag = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else "g1")
P = json.load(open(os.path.join(LAB, "omni", "prompts.json")))
passed = {k: v for k, v in json.load(open(os.path.join(LAB, "omni", "passed.json"))).items() if not k.startswith("_")}
root = os.path.join(app, "public", "google")
shutil.rmtree(root, ignore_errors=True); os.makedirs(root)
SHORT = {"chest": "CHEST", "front_delts": "FRONT DELTS", "side_delts": "SIDE DELTS", "rear_delts": "REAR DELTS", "traps": "TRAPS",
         "lats": "LATS", "biceps": "BICEPS", "triceps": "TRICEPS", "forearms": "FOREARMS", "abs": "ABS", "obliques": "OBLIQUES",
         "lower_back": "LOWER BACK", "glutes": "GLUTES", "hip_flexors": "HIP FLEXORS", "quads": "QUADS", "hamstrings": "HAMSTRINGS",
         "adductors": "INNER THIGHS", "calves": "CALVES", "shins": "SHINS"}
lib, sha = {}, {}
for eid, rel in passed.items():
    folder = f"google/{eid}-{tag}"
    out = json.loads(subprocess.run([sys.executable, os.path.join(LAB, "omni", "app_export.py"), os.path.join(LAB, "output", "omni", rel), eid,
                                     os.path.join(app, "public", folder)], check=True, capture_output=True, text=True).stdout)
    lib[eid] = {"folder": folder, "defaultView": out["views"][0], "views": out["views"], "muscles": " / ".join(SHORT[g] for g in P["moves"][eid]["red"]),
                # the clip's own words (the app's instructions): the card's short note can speak of the drawing's red hand and foot
                "note": "; ".join(w[0].lower() + w[1:] if i else w for i, w in enumerate(P["moves"][eid]["words"]))}
    for f in sorted(os.listdir(os.path.join(app, "public", folder))):
        sha[f"{folder}/{f}"] = hashlib.sha256(open(os.path.join(app, "public", folder, f), "rb").read()).hexdigest()
js = ("/* ================================================================\n   GOOGLE STUDIO CLIPS (brief 75): the athlete filmed by Google's video\n"
      "   model, each clip checked frame by frame against its card before it\n   was packed (render-lab/omni/app_pack.py writes this file).\n"
      "   Every view is a short loop; the files' SHA256 are in\n   studio-google-sha.json and the test checks them byte for byte.\n"
      "   ================================================================ */\nexport const STUDIO_GOOGLE = Object.freeze(" + json.dumps(lib, indent=2) + ");\n")
open(os.path.join(app, "src", "studio-google.js"), "w").write(js)
json.dump(sha, open(os.path.join(app, "src", "studio-google-sha.json"), "w"), indent=1)
print(json.dumps({k: v["views"] for k, v in lib.items()}), sum(os.path.getsize(os.path.join(app, "public", p)) for p in sha) // 1024, "KB")

"""STUDIO RENDER LAB — narrows render-lab/library.json to some exercises (a re-check of the ones just fixed), in
batches of 20, so the 3D workflow runs only those. Used inside a workflow's checkout; never committed.
python3 render-lab/tools/subset_library.py "id1,id2,..." """
import json
import os
import sys

LAB = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
path = os.path.join(LAB, "library.json")
lib = json.load(open(path))
want = [i.strip() for i in sys.argv[1].replace(" ", ",").split(",") if i.strip()]
byid = {e["id"]: e for e in lib["exercises"]}
missing = [i for i in want if i not in byid]
if missing:
    sys.exit("not in the library: " + ", ".join(missing))
lib["exercises"] = [byid[i] for i in want]
lib["batches"] = [want[k:k + 20] for k in range(0, len(want), 20)]
lib["total"] = {"exercises": len(want), "seconds": round(sum(byid[i]["seconds"] for i in want), 1),
                "frames_30": sum(byid[i]["frames_30"] for i in want)}
json.dump(lib, open(path, "w"), indent=1)
print(f"library narrowed to {len(want)} exercises in {len(lib['batches'])} batches")

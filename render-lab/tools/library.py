"""STUDIO RENDER LAB — the whole exercise library, in batches of 20.

python3 render-lab/tools/library.py

Lists every exercise in the app that's done on the spot (src/moves.js; the ones that travel across the floor are
left for later), with its length and frame count at 30 frames a second, and splits them into batches of 20 in the
app's own order. Writes render-lab/library.json. A batch is filmed by setting batch.json "exercises" to
"library:N" (N from 1). Each exercise is checked on its own (tools/assemble.py): one that fails is reported and
left out of the kept films; the rest of its batch isn't held up.
"""
import json
import math
import os
import subprocess

LAB = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JS = """
const m = await import(process.argv[1]);
const out = [];
for (const [id, mv] of Object.entries(m.MOVES)) if (!mv.travel) out.push({ id, name: mv.name || id, seconds: +mv.dur.toFixed(3) });
console.log(JSON.stringify(out));
"""
moves = json.loads(subprocess.run(["node", "--input-type=module", "-e", JS, os.path.join(LAB, "..", "src", "moves.js")],
                                  capture_output=True, text=True, check=True).stdout)
for m in moves:
    m["frames_30"] = max(2, round(m["seconds"] * 30))
batches = [[m["id"] for m in moves[i:i + 20]] for i in range(0, len(moves), 20)]
json.dump({"_about": "Every on-the-spot exercise in the app, in batches of 20 (tools/library.py writes this). Film batch N with "
                     "batch.json \"exercises\": \"library:N\".",
           "exercises": moves, "batches": batches,
           "total": {"exercises": len(moves), "seconds": round(sum(m["seconds"] for m in moves), 1), "frames_30": sum(m["frames_30"] for m in moves)}},
          open(os.path.join(LAB, "library.json"), "w"), indent=1)
print(f"{len(moves)} exercises, {sum(m['frames_30'] for m in moves)} frames at 30 fps, {len(batches)} batches of up to 20")

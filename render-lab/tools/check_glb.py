"""STUDIO RENDER LAB — checks an exercise's rotatable 3D file before it's offered to the app.

python3 render-lab/tools/check_glb.py <exercise.glb> <motion.json>     (prints a JSON report; exit 1 if anything fails)

Reads the .glb back the way a phone's viewer does and checks:
- it's a well-formed glTF 2.0 binary with one skinned athlete, his equipment and one animation;
- the animation has every frame of the repetition at the motion's frame rate, and ends where it starts (a seamless loop);
- skinned frame by frame, the athlete's skin lands exactly where the films put it (the same settled pose), within 1 mm;
- the working muscles are coloured, nothing in the file is broken (no NaN, every index in range);
- it's small enough for phones (under 8 MB).
"""
import json
import os
import sys

import numpy as np

LAB = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(LAB, "blender"))
import retarget as RT  # noqa: E402
from skinning import Skin, read_glb  # noqa: E402


def check(glb_path, motion_path):
    G, BIN = read_glb(glb_path)
    M = json.load(open(motion_path))
    res = {"file": os.path.basename(glb_path), "bytes": os.path.getsize(glb_path), "checks": {}}
    ok = res["checks"]

    def acc(i):
        a = G["accessors"][i]; bv = G["bufferViews"][a["bufferView"]]
        dt = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5122: np.int16, 5121: np.uint8, 5120: np.int8}[a["componentType"]]
        n = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}[a["type"]]
        size = np.dtype(dt).itemsize
        stride = bv.get("byteStride", n * size)
        off = bv.get("byteOffset", 0) + a.get("byteOffset", 0)
        raw = np.frombuffer(BIN, np.uint8, (a["count"] - 1) * stride + n * size, off)
        x = np.lib.stride_tricks.as_strided(raw, (a["count"], n * size), (stride, 1)).copy().view(dt).reshape(a["count"], n).astype(float)
        if a.get("normalized"):
            x = np.maximum(x / np.iinfo(dt).max, -1.0)
        return x

    finite = all(np.isfinite(acc(i)).all() for i in range(len(G["accessors"])))
    ok["well formed"] = {"pass": G["asset"]["version"] == "2.0" and len(G.get("skins", [])) == 1 and len(G.get("animations", [])) == 1 and finite,
                         "detail": f"glTF {G['asset']['version']}, {len(G['meshes'])} meshes, {len(G['nodes'])} nodes, {len(G.get('skins', []))} skin, "
                                   f"{len(G.get('animations', []))} animation, numbers all finite: {finite}"}
    anim = G["animations"][0]
    times = acc(anim["samplers"][0]["input"]).ravel()
    n, fps = len(M["data"]), M.get("fps", 30)
    steps = np.diff(times)
    ok["every frame, at its frame rate"] = {"pass": len(times) == n + 1 and np.allclose(steps, 1 / fps, atol=1e-4),
                                            "detail": f"{len(times) - 1} frames at {1 / steps.mean():.1f} a second ({n} expected at {fps}), {times[-1]:.2f} s a repetition"}
    seam = 0.0
    for ch in anim["channels"]:
        v = acc(anim["samplers"][ch["sampler"]]["output"])
        d = float(np.abs(v[-1] - v[0]).max())
        if ch["target"]["path"] == "rotation":       # a turn and its negative are the same turn (a bone that has wound once round ends on the other sign)
            d = min(d, float(np.abs(v[-1] + v[0]).max()))
        seam = max(seam, d)
    ok["seamless loop"] = {"pass": seam < 1e-5, "detail": f"last sample to first: {seam:.2e}"}
    # skin it as a viewer would
    vals = {(ch["target"]["node"], ch["target"]["path"]): acc(anim["samplers"][ch["sampler"]]["output"]) for ch in anim["channels"]}
    par = {}
    for i, nd in enumerate(G["nodes"]):
        for c in nd.get("children", []):
            par[c] = i

    def qmat(q):
        x, y, z, w = q
        return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                         [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])

    def local(i, k):
        nd = G["nodes"][i]
        t = vals[(i, "translation")][k] if (i, "translation") in vals else nd.get("translation", [0, 0, 0])
        q = vals[(i, "rotation")][k] if (i, "rotation") in vals else nd.get("rotation", [0, 0, 0, 1])
        L = np.eye(4); L[:3, :3] = qmat(q) * np.array(nd.get("scale", [1, 1, 1])); L[:3, 3] = t
        return L

    def world(i, k):
        W = local(i, k)
        while i in par:
            i = par[i]; W = local(i, k) @ W
        return W
    mesh_node = next(i for i, nd in enumerate(G["nodes"]) if "skin" in nd)
    sk = G["skins"][0]
    prim = G["meshes"][G["nodes"][mesh_node]["mesh"]]["primitives"][0]
    pos = acc(prim["attributes"]["POSITION"]); J = acc(prim["attributes"]["JOINTS_0"]).astype(int); W4 = acc(prim["attributes"]["WEIGHTS_0"])
    idx = acc(prim["indices"]).astype(int)
    ibm = acc(sk["inverseBindMatrices"]).reshape(-1, 4, 4).transpose(0, 2, 1)
    ath = json.load(open(os.path.join(LAB, "assets", "athlete.json")))
    ref = Skin(os.path.join(LAB, "assets", ath["file"]), ath["scale"], M["rest"])
    names = [G["nodes"][j]["name"] for j in sk["joints"]]
    C = RT.A2B.T
    S = float(ath["scale"])
    worst, low = 0.0, 9.0

    def lbs(mats):
        V = np.zeros((len(pos), 3))
        for c in range(4):
            m = mats[J[:, c]]
            V += W4[:, c:c + 1] * (np.einsum("nij,nj->ni", m[:, :3, :3], pos) + m[:, :3, 3])
        return V
    for k in sorted(set(np.linspace(0, n - 1, 9).round().astype(int))):
        mats = np.array([world(j, k) @ ibm[c] for c, j in enumerate(sk["joints"])])
        # the films' own deformation of every bone this frame (retarget.py, settled), in the app's axes
        P = ref.athlete.pose(M["data"][k])
        refm = []
        for nm in names:
            R_, h = P[nm]
            D = np.eye(4); D[:3, :3] = C @ R_ @ C.T * S; D[:3, 3] = C @ (h - R_ @ ref.athlete.h[nm])
            refm.append(D)
        V = lbs(mats)
        worst = max(worst, float(np.linalg.norm(V - lbs(np.array(refm)), axis=1).max()))
        low = min(low, float(V[:, 1].min()))
    ok["same movement as the films"] = {"pass": worst < 0.001, "detail": f"skin within {worst * 1000:.2f} mm of the films' settled pose on 9 frames; lowest point {low * 100:.1f} cm off the floor"}
    if "_MUSCLES" in prim["attributes"]:
        reds = int((acc(prim["attributes"]["_MUSCLES"])[:, 0] > 0.62).sum())
    else:
        col = acc(prim["attributes"]["COLOR_0"])[:, :3] if "COLOR_0" in prim["attributes"] else np.zeros((len(pos), 3))
        reds = int(((col[:, 0] > 0.6) & (col[:, 1] < 0.25)).sum())
    # a small working muscle (the rotator cuff) colours about 50 points; 30 is still plainly coloured, an empty map is 0
    ok["working muscles coloured"] = {"pass": reds >= 30 or not M.get("main"), "detail": f"{reds} points of skin red for {', '.join(M.get('main') or [])}"}
    ok["nothing broken"] = {"pass": idx.max() < len(pos) and J.max() < len(sk["joints"]) and np.allclose(W4.sum(1), 1, atol=5e-3),
                            "detail": f"{len(idx) // 3} triangles, weights sum to 1, every index in range"}
    ok["small enough for phones"] = {"pass": res["bytes"] < 8e6, "detail": f"{res['bytes'] / 1e6:.2f} MB"}
    res["pass"] = all(c["pass"] for c in ok.values())
    return res


if __name__ == "__main__":
    r = check(sys.argv[1], sys.argv[2])
    print(json.dumps(r, indent=1))
    sys.exit(0 if r["pass"] else 1)

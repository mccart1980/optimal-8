"""STUDIO RENDER LAB — the rotatable 3D version of an exercise, for the app.

python3 render-lab/tools/make_glb.py <motion.json> <out.glb>

From the same settled motion the films are made from (tools/settle.py), writes one animated .glb that a phone
draws live (three.js), so the athlete can be turned all the way round, zoomed, paused and slowed while he moves:

- the athlete: his own skin, skeleton and pictures from assets/athlete.glb, the heels handed to the feet as in
  the films; silver-grey, the working muscles red and the helping ones a darker rose (colours on the skin's
  points), the pictures' black gaps filled and the pictures brought to 2048 for phones;
- his movement: every joint's turn and position, sampled at the motion's own frame rate (60 a second for a
  60 fps batch), with the first frame repeated at the end so the loop has no jump;
- the equipment: the app's pieces for the exercise as real shapes (rounded steel, upholstered pads, turned
  plates with steel hubs, a bar with sleeves); what the hands hold moves with the hands exactly as in the films.

Plain numpy and Pillow. The floor, the lights and the backdrop belong to the viewer, not the file.
"""
import io
import json
import math
import os
import struct
import sys

import numpy as np
from PIL import Image

LAB = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(LAB, "blender"))
import retarget as RT  # noqa: E402
import texfill  # noqa: E402
from skinning import Skin, read_glb  # noqa: E402
from subdivide import smooth_normals, subdivide, tangents  # noqa: E402

C = RT.A2B.T                      # Blender's axes -> the app's / glTF's (x forward, y up, z right)
SILVER = np.array([0.264, 0.270, 0.280])      # times the pictures' grey (brought up 2.5 times): the films' satin silver-grey
RED = np.array([0.980, 0.144, 0.096])         # the working muscles
ROSE = np.array([0.560, 0.200, 0.180])        # the helping muscles: a darker, quieter red
BRIGHTEN = 2.5


# ------------------------------------------------------------------ writing a .glb
class GLB:
    def __init__(self):
        self.bin = bytearray()
        self.views, self.accessors = [], []

    def view(self, data, target=None, stride=None):
        while len(self.bin) % 4:
            self.bin.append(0)
        v = {"buffer": 0, "byteOffset": len(self.bin), "byteLength": len(data)}
        if target:
            v["target"] = target
        if stride:
            v["byteStride"] = stride
        self.bin += data
        self.views.append(v)
        return len(self.views) - 1

    def accessor(self, arr, kind, comp=5126, normalized=False, target=None, minmax=False):
        dt = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5122: np.int16, 5121: np.uint8, 5120: np.int8}[comp]
        a = np.ascontiguousarray(arr, dtype=dt)
        raw, stride = a, None
        if target == 34962 and a.ndim == 2 and (a.shape[1] * a.itemsize) % 4:      # vertex data must step in fours: pad each point
            per = -(-a.shape[1] * a.itemsize // 4) * 4 // a.itemsize
            raw = np.zeros((a.shape[0], per), dtype=dt); raw[:, :a.shape[1]] = a
            stride = per * a.itemsize
        acc = {"bufferView": self.view(np.ascontiguousarray(raw).tobytes(), target, stride), "componentType": comp, "count": int(a.shape[0]), "type": kind}
        if normalized:
            acc["normalized"] = True
        if minmax:
            flat = a.reshape(a.shape[0], -1)
            acc["min"] = [float(x) for x in flat.min(0)]
            acc["max"] = [float(x) for x in flat.max(0)]
        self.accessors.append(acc)
        return len(self.accessors) - 1

    def write(self, gltf, path):
        gltf["bufferViews"], gltf["accessors"] = self.views, self.accessors
        while len(self.bin) % 4:
            self.bin.append(0)
        gltf["buffers"] = [{"byteLength": len(self.bin)}]
        js = json.dumps(gltf, separators=(",", ":")).encode()
        js += b" " * ((4 - len(js) % 4) % 4)
        total = 12 + 8 + len(js) + 8 + len(self.bin)
        with open(path, "wb") as f:
            f.write(struct.pack("<III", 0x46546C67, 2, total))
            f.write(struct.pack("<I4s", len(js), b"JSON")); f.write(js)
            f.write(struct.pack("<I4s", len(self.bin), b"BIN\x00")); f.write(self.bin)


def quat(R):
    """a turn as a glTF quaternion (x, y, z, w)"""
    t = np.trace(R)
    if t > 0:
        s = math.sqrt(t + 1.0) * 2
        q = [(R[2, 1] - R[1, 2]) / s, (R[0, 2] - R[2, 0]) / s, (R[1, 0] - R[0, 1]) / s, 0.25 * s]
    elif R[0, 0] > R[1, 1] and R[0, 0] > R[2, 2]:
        s = math.sqrt(1.0 + R[0, 0] - R[1, 1] - R[2, 2]) * 2
        q = [0.25 * s, (R[0, 1] + R[1, 0]) / s, (R[0, 2] + R[2, 0]) / s, (R[2, 1] - R[1, 2]) / s]
    elif R[1, 1] > R[2, 2]:
        s = math.sqrt(1.0 + R[1, 1] - R[0, 0] - R[2, 2]) * 2
        q = [(R[0, 1] + R[1, 0]) / s, 0.25 * s, (R[1, 2] + R[2, 1]) / s, (R[0, 2] - R[2, 0]) / s]
    else:
        s = math.sqrt(1.0 + R[2, 2] - R[0, 0] - R[1, 1]) * 2
        q = [(R[0, 2] + R[2, 0]) / s, (R[1, 2] + R[2, 1]) / s, 0.25 * s, (R[1, 0] - R[0, 1]) / s]
    q = np.array(q)
    return q / np.linalg.norm(q)


def continuous(qs):
    qs = np.array(qs)
    for i in range(1, len(qs)):
        if np.dot(qs[i], qs[i - 1]) < 0:
            qs[i] = -qs[i]
    return qs


# ------------------------------------------------------------------ the equipment's shapes (in each piece's own axes, as render.py builds them)
def grain_maps(size=256, seed=8):
    """small repeating normal pictures: leather's pebbled grain, a bar's diamond knurling, powder coat's fine texture"""
    rng = np.random.default_rng(seed)
    fy, fx = np.meshgrid(np.fft.fftfreq(size), np.fft.fftfreq(size), indexing="ij")
    f = np.hypot(fx, fy)

    def band(lo, hi, power):
        spec = np.fft.fft2(rng.standard_normal((size, size))) * ((f > lo) & (f < hi)) / np.maximum(f, 1e-3) ** power
        h = np.real(np.fft.ifft2(spec))
        return (h - h.mean()) / (h.std() + 1e-9)

    def to_normal(h, strength):
        gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5 * strength
        gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5 * strength
        n = np.stack([-gx, -gy, np.ones_like(h)], 2)
        n /= np.linalg.norm(n, axis=2, keepdims=True)
        return ((n * 0.5 + 0.5) * 255 + 0.5).astype(np.uint8)
    leather = np.tanh(band(0.02, 0.12, 0.6) * 1.4) + 0.25 * band(0.1, 0.45, 0.2)
    y, x = np.mgrid[0:size, 0:size] / size
    k = 8
    knurl = (1 - np.abs(np.sin(np.pi * k * (x + y)))) * (1 - np.abs(np.sin(np.pi * k * (x - y))))
    powder = band(0.15, 0.5, 0.0)
    return {"leather": to_normal(leather, 0.9), "knurl": to_normal(knurl * 3.0, 3.0), "powder": to_normal(powder, 0.5)}


TILE = {"black leather": 0.06, "knurled bar": 0.012, "black powder-coated steel": 0.04}


def rounded_box(size, r, n=4, tile=0.05):
    """a box of the given full size with every edge rounded to radius r: points, normals, triangles, texture places"""
    h = np.array(size, float) / 2
    r = float(min(r, 0.49 * h.min()))
    ang = np.linspace(0, math.pi / 2, n + 1)
    def axis_samples(hh):
        lo = -hh + r - r * np.cos(ang)          # the rounded edge, from the face's rim inwards
        return np.unique(np.concatenate([lo, [0.0], -lo]))
    P, N, T, UV = [], [], [], []
    for ax in range(3):
        for sgn in (-1, 1):
            u, v = [a for a in range(3) if a != ax]
            us, vs = axis_samples(h[u]), axis_samples(h[v])
            base = len(P)
            for b in vs:
                for a in us:
                    p = np.zeros(3); p[ax] = sgn * h[ax]; p[u] = a; p[v] = b
                    inner = np.clip(p, -(h - r), h - r)
                    d = p - inner
                    nrm = d / np.linalg.norm(d) if np.linalg.norm(d) > 1e-12 else np.eye(3)[ax] * sgn
                    P.append(inner + nrm * r if r > 0 else p); N.append(nrm); UV.append((p[u] / tile, p[v] / tile))
            nu = len(us)
            for j in range(len(vs) - 1):
                for i in range(nu - 1):
                    a0 = base + j * nu + i
                    quad = (a0, a0 + 1, a0 + nu + 1, a0 + nu)
                    tri = [(quad[0], quad[1], quad[2]), (quad[0], quad[2], quad[3])]
                    # face outwards
                    for t in tri:
                        e = np.cross(np.array(P[t[1]]) - P[t[0]], np.array(P[t[2]]) - P[t[0]])
                        T.append(t if np.dot(e, N[t[0]] + N[t[1]] + N[t[2]]) >= 0 else (t[0], t[2], t[1]))
    return np.array(P), np.array(N), np.array(T), np.array(UV)


def lathe(profile, seg=64):
    """a shape turned about its own z axis from a (radius, height) outline, with flat-ish faces kept crisp"""
    n = len(profile)
    P, N, T, M = [], [], [], []
    for i in range(n):                     # each outline segment its own strip, so its normals are its own
        (r0, z0), (r1, z1) = profile[i], profile[(i + 1) % n]
        dr, dz = r1 - r0, z1 - z0
        L = math.hypot(dr, dz) or 1.0
        nr, nz = dz / L, -dr / L           # outline runs anticlockwise in (r, z): the outside is to its right
        base = len(P)
        for j in range(seg + 1):
            a = 2 * math.pi * j / seg
            c, s = math.cos(a), math.sin(a)
            for (rr, zz) in ((r0, z0), (r1, z1)):
                P.append((rr * c, rr * s, zz)); N.append((nr * c, nr * s, nz))
        for j in range(seg):
            a0 = base + 2 * j
            T += [(a0, a0 + 2, a0 + 3), (a0, a0 + 3, a0 + 1)]
            M += [1 if max(r0, r1) < 0.25 else 0] * 2
    P, N, T = np.array(P), np.array(N), np.array(T)
    # outward check on the whole: flip any triangle whose winding disagrees with its normals
    e = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    flip = (e * (N[T[:, 0]] + N[T[:, 1]] + N[T[:, 2]])).sum(1) < 0
    T[flip] = T[flip][:, [0, 2, 1]]
    return P, N, T, np.array(M)


def tube(r, L, seg=48, tile=0.05):
    """radius r along z from 0 to L, smooth sides, flat ends"""
    P, N, T, UV = [], [], [], []
    for j in range(seg + 1):
        a = 2 * math.pi * j / seg
        c, s = math.cos(a), math.sin(a)
        P += [(r * c, r * s, 0.0), (r * c, r * s, L)]; N += [(c, s, 0), (c, s, 0)]
        UV += [(a * r / tile, 0.0), (a * r / tile, L / tile)]
    for j in range(seg):
        a0 = 2 * j
        T += [(a0, a0 + 2, a0 + 3), (a0, a0 + 3, a0 + 1)]
    for z, nz in ((0.0, -1.0), (L, 1.0)):
        c0 = len(P); P.append((0, 0, z)); N.append((0, 0, nz))
        ring = len(P)
        UV.append((0.0, 0.0))
        for j in range(seg):
            a = 2 * math.pi * j / seg
            P.append((r * math.cos(a), r * math.sin(a), z)); N.append((0, 0, nz)); UV.append((r * math.cos(a) / tile, r * math.sin(a) / tile))
        for j in range(seg):
            t = (c0, ring + j, ring + (j + 1) % seg)
            T.append(t if nz > 0 else (t[0], t[2], t[1]))
    return np.array(P), np.array(N), np.array(T), np.array(UV)


def sphere(r, seg=32, rings=16):
    P, N, T = [], [], []
    for i in range(rings + 1):
        th = math.pi * i / rings
        for j in range(seg + 1):
            ph = 2 * math.pi * j / seg
            n = (math.sin(th) * math.cos(ph), math.sin(th) * math.sin(ph), math.cos(th))
            P.append(tuple(r * x for x in n)); N.append(n)
    for i in range(rings):
        for j in range(seg):
            a = i * (seg + 1) + j
            T += [(a, a + seg + 1, a + seg + 2), (a, a + seg + 2, a + 1)]
    return np.array(P), np.array(N), np.array(T)


PLATE = [(0.105, 0.0), (0.235, 0.0), (0.265, 0.16), (0.83, 0.16), (0.87, 0.02), (0.90, 0.0), (0.975, 0.0), (1.0, 0.07), (1.0, 0.93), (0.975, 1.0),
         (0.90, 1.0), (0.87, 0.98), (0.83, 0.84), (0.265, 0.84), (0.235, 1.0), (0.105, 1.0)]

MATERIALS = [
    {"name": "athlete"},
    {"name": "black powder-coated steel", "pbrMetallicRoughness": {"baseColorFactor": [0.02, 0.02, 0.022, 1], "metallicFactor": 0.55, "roughnessFactor": 0.42}},
    {"name": "knurled bar", "pbrMetallicRoughness": {"baseColorFactor": [0.62, 0.62, 0.64, 1], "metallicFactor": 1.0, "roughnessFactor": 0.32}},
    {"name": "chrome", "pbrMetallicRoughness": {"baseColorFactor": [0.80, 0.80, 0.82, 1], "metallicFactor": 1.0, "roughnessFactor": 0.14}},
    {"name": "plate rubber", "pbrMetallicRoughness": {"baseColorFactor": [0.016, 0.016, 0.017, 1], "metallicFactor": 0.0, "roughnessFactor": 0.6}},
    {"name": "plate hub steel", "pbrMetallicRoughness": {"baseColorFactor": [0.55, 0.55, 0.57, 1], "metallicFactor": 1.0, "roughnessFactor": 0.22}},
    {"name": "black leather", "pbrMetallicRoughness": {"baseColorFactor": [0.014, 0.014, 0.015, 1], "metallicFactor": 0.0, "roughnessFactor": 0.42},
     "extensions": {"KHR_materials_clearcoat": {"clearcoatFactor": 0.35, "clearcoatRoughnessFactor": 0.3}}},
    {"name": "wood", "pbrMetallicRoughness": {"baseColorFactor": [0.22, 0.13, 0.07, 1], "metallicFactor": 0.0, "roughnessFactor": 0.6}},
    {"name": "towel", "pbrMetallicRoughness": {"baseColorFactor": [0.65, 0.63, 0.58, 1], "metallicFactor": 0.0, "roughnessFactor": 0.9}},
]
MAT = {m["name"]: i for i, m in enumerate(MATERIALS)}


def material_for(pr):
    ink = pr.get("ink", "prop")
    if ink == "plate":
        return MAT["plate rubber"]
    if ink == "soft":
        return MAT["black leather"]
    if ink in ("wood", "towel"):
        return MAT[ink]
    if ink == "steel" and (pr.get("tube") or pr.get("cone")):
        t = pr.get("tube") or pr.get("cone")
        d = np.array(t[3:6]) - np.array(t[:3])
        if pr.get("r", 0.05) <= 0.03 and abs(d[1]) < 0.35 * np.linalg.norm(d):
            return MAT["knurled bar"] if pr.get("r", 0.05) <= 0.016 else MAT["chrome"]
    return MAT["black powder-coated steel"]


def B(v):
    return RT.A2B @ np.array(v, float)


def rot_between(a, b):
    a, b = RT.nrm(np.array(a, float)), RT.nrm(np.array(b, float))
    v = np.cross(a, b); c = float(np.dot(a, b))
    if np.linalg.norm(v) < 1e-9:
        if c > 0:
            return np.eye(3)
        ax = RT.nrm(np.cross(a, [1.0, 0, 0] if abs(a[0]) < 0.9 else [0, 1.0, 0]))
        return RT.axis_angle(ax, math.pi)
    return RT.axis_angle(v, math.atan2(np.linalg.norm(v), c))


def prop_pose(pr):
    """a piece as (shape, turn and place in Blender's axes, size): the same as render.py's prop_matrix"""
    if "box" in pr:
        b = pr["box"]; yaw = pr.get("yaw", 0.0)
        Rz = np.array([[math.cos(yaw), -math.sin(yaw), 0], [math.sin(yaw), math.cos(yaw), 0], [0, 0, 1.0]])
        return "box", Rz, B(b[:3]), (b[3], b[5], b[4])
    if "ball" in pr:
        return "ball", np.eye(3), B(pr["ball"]), (pr["r"],) * 3
    t = pr.get("tube") or pr.get("cone")
    a, z = B(t[:3]), B(t[3:6]); L = float(np.linalg.norm(z - a))
    kind = "tube" if "tube" in pr else "cone"
    if kind == "tube" and pr.get("ink") == "plate" and pr["r"] > 2.5 * L and pr["r"] > 0.06:
        kind = "plate"
    return kind, rot_between([0, 0, 1.0], z - a), a, (pr["r"], pr["r"], L)


# the app's muscle names as the cards print them
LABELS = {"chest": "CHEST", "triceps": "TRICEPS", "frontDelt": "FRONT DELTS", "sideDelt": "SIDE DELTS", "rearDelt": "REAR DELTS", "biceps": "BICEPS",
          "forearms": "FOREARMS", "lats": "LATS", "traps": "TRAPS", "quads": "QUADS", "glutes": "GLUTES", "hamstrings": "HAMSTRINGS",
          "adductors": "ADDUCTORS", "erectors": "LOWER BACK", "abs": "ABS", "obliques": "OBLIQUES", "calves": "CALVES", "serratus": "SERRATUS",
          "cuff": "ROTATOR CUFF", "neck": "NECK", "hipFlexors": "HIP FLEXORS", "tibialis": "SHINS"}


def label(keys):
    import re
    return " / ".join(LABELS.get(k, re.sub(r"(?<!^)([A-Z])", r" \1", k).upper()) for k in (keys or []))


# ------------------------------------------------------------------ the whole file
def make(motion_path, out_path):
    M = json.load(open(motion_path))
    cfg = json.load(open(os.path.join(LAB, "exercises.json"))).get(M["id"], {})
    ath = json.load(open(os.path.join(LAB, "assets", "athlete.json")))
    glb_path = os.path.join(LAB, "assets", ath["file"])
    S = float(ath["scale"])
    sk = Skin(glb_path, S, M["rest"])
    G0, BIN0 = read_glb(glb_path)
    prim0 = G0["meshes"][0]["primitives"][0]

    def acc0(i):
        a = G0["accessors"][i]; bv = G0["bufferViews"][a["bufferView"]]
        dt = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}[a["componentType"]]
        n = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}[a["type"]]
        return np.frombuffer(BIN0, dt, a["count"] * n, bv.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(a["count"], n)

    pos, nor, uv = acc0(prim0["attributes"]["POSITION"]), acc0(prim0["attributes"]["NORMAL"]), acc0(prim0["attributes"]["TEXCOORD_0"])
    idx = acc0(prim0["indices"]).reshape(-1)
    nv = len(pos)
    sk0 = G0["skins"][0]
    names = [G0["nodes"][k]["name"].split(":")[-1] for k in sk0["joints"]]
    a = G0["accessors"][sk0["inverseBindMatrices"]]; bv = G0["bufferViews"][a["bufferView"]]
    ibm = np.frombuffer(BIN0, np.float32, a["count"] * 16, bv.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, 4, 4).transpose(0, 2, 1)
    bindW = np.linalg.inv(ibm.astype(float))
    # the joint tree, joints only
    parent_node = {}
    for i, nd in enumerate(G0["nodes"]):
        for c in nd.get("children", []):
            parent_node[c] = i
    jindex = {k: j for j, k in enumerate(sk0["joints"])}
    jparent = [jindex.get(parent_node.get(k)) for k in sk0["joints"]]

    dense = sk.dense            # weights as the films have them (heels on the feet)

    # the muscles' colours on the skin's points, smoothed across the texture seams
    labels = np.fromfile(os.path.join(LAB, "assets", "athlete_muscles.bin"), dtype=np.uint8).astype(int)
    work = np.array(M["work"], float)
    wk = np.where(labels < len(work), work[np.minimum(labels, len(work) - 1)], 0.0)
    red, rose = (wk >= 1.5).astype(float), ((wk >= 0.5) & (wk < 1.5)).astype(float)
    key = np.round(pos.astype(float), 6)
    _, weld = np.unique(key, axis=0, return_inverse=True)
    weld = weld.reshape(-1)
    tri = idx.reshape(-1, 3)
    ev = np.vstack([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]])
    ev = np.unique(np.sort(weld[ev], 1), axis=0)
    nw = weld.max() + 1
    deg = np.bincount(ev.ravel(), minlength=nw).astype(float)
    for arr_name in ("red", "rose"):
        arr = red if arr_name == "red" else rose
        f = np.zeros(nw); np.maximum.at(f, weld, arr)
        for _ in range(3):
            acc = np.zeros(nw)
            np.add.at(acc, ev[:, 0], f[ev[:, 1]]); np.add.at(acc, ev[:, 1], f[ev[:, 0]])
            f = 0.5 * f + 0.5 * acc / np.maximum(deg, 1)
        arr[:] = f[weld]            # the smoothed amount; sharpened to a clean edge where it's drawn

    # one level of smoothing for the skin (as the films have), seams kept; texture, weights and muscles carried
    from skinning import cavity
    crease, crown = cavity(sk.bind, idx.reshape(-1, 3).astype(np.int64))
    P2, T2, A2 = subdivide(pos, idx.reshape(-1, 3), {"uv": uv, "w": dense, "m": np.stack([red, rose, crease, crown], 1)})
    pos, tri2, uv = P2.astype(np.float32), T2, np.clip(A2["uv"], 0, 1)
    nor = smooth_normals(P2, T2)
    tan = tangents(P2, nor, uv, T2)
    nv = len(pos)
    d2 = A2["w"]
    top = np.argsort(-d2, axis=1)[:, :4]
    w = np.take_along_axis(d2, top, 1)
    w = w / np.maximum(w.sum(1, keepdims=True), 1e-9)
    wq = np.round(w * 255).astype(int)
    wq[np.arange(nv), wq.argmax(1)] += 255 - wq.sum(1)                 # whole bytes that add to exactly 255
    top[wq <= 0] = 0
    mus = np.clip(A2["m"], 0, 1)
    sharp = np.clip((mus[:, :2] - 0.30) / 0.32, 0, 1); sharp = sharp * sharp * (3 - 2 * sharp)
    col = SILVER[None] * (1 - sharp[:, 1:2] * 0.85) + ROSE[None] * sharp[:, 1:2] * 0.85
    col = col * (1 - sharp[:, 0:1]) + RED[None] * sharp[:, 0:1]

    # the pictures: gaps filled, the colour brought up so the point colours can tint it, 2048 for phones
    def image(slot):
        t = G0["textures"][slot["index"]]
        im = G0["images"][t["source"]]; b = G0["bufferViews"][im["bufferView"]]
        return Image.open(io.BytesIO(BIN0[b.get("byteOffset", 0):b.get("byteOffset", 0) + b["byteLength"]])).convert("RGB")
    mat0 = G0["materials"][prim0.get("material", 0)]
    base = np.asarray(image(mat0["pbrMetallicRoughness"]["baseColorTexture"]), dtype=np.float32) / 255
    mask = texfill.islands(base)
    base = texfill.push_pull(base, mask)
    lin = np.where(base <= 0.04045, base / 12.92, ((base + 0.055) / 1.055) ** 2.4)
    lin = np.repeat((lin @ np.array([0.2126, 0.7152, 0.0722]))[..., None], 3, axis=2) * BRIGHTEN    # grey, as the films grade it
    lin = np.clip(lin, 0, 1)
    srgb = np.where(lin <= 0.0031308, lin * 12.92, 1.055 * lin ** (1 / 2.4) - 0.055)
    base_img = Image.fromarray((srgb * 255 + 0.5).astype(np.uint8)).resize((2048, 2048), Image.LANCZOS)
    nimg = np.asarray(image(mat0["normalTexture"]), dtype=np.float32) / 255
    nimg = texfill.push_pull(nimg, texfill.resize_mask(mask, nimg.shape[:2]))
    normal_img = Image.fromarray((nimg * 255 + 0.5).astype(np.uint8)).resize((2048, 2048), Image.LANCZOS)
    # occlusion (baked once, bake/bake_ao.py), roughness (the model's own, set to the films' range) and metal (a silver
    # sheen on the skin, none on the shorts), packed as glTF wants them: red, green, blue
    rm = np.asarray(image(mat0["pbrMetallicRoughness"]["metallicRoughnessTexture"]).resize((2048, 2048), Image.LANCZOS), dtype=np.float32) / 255
    rough = 0.30 + 0.22 * rm[..., 1]
    skin2 = np.asarray(Image.fromarray((texfill.resize_mask(mask, (2048, 2048)) * 255).astype(np.uint8)).resize((2048, 2048)), dtype=np.float32) / 255
    bw = np.asarray(base_img.convert("L"), dtype=np.float32) / 255
    skinmask = np.clip((bw - 0.30) / 0.25, 0, 1)                       # the brightened skin; the shorts stay dark
    metal = 0.0 * skinmask                      # satin skin, not metal
    ao_path = os.path.join(LAB, "assets", "athlete_ao.png")
    if os.path.exists(ao_path):
        ao = np.asarray(Image.open(ao_path).convert("L").resize((2048, 2048), Image.LANCZOS), dtype=np.float32) / 255
        ao = texfill.push_pull(ao[..., None], texfill.resize_mask(mask, (2048, 2048)))[..., 0]
        ao = np.clip(ao, 0.15, 1.0)
    else:
        ao = np.ones((2048, 2048), np.float32)
    orm_img = Image.fromarray((np.stack([ao, rough, metal], 2) * 255 + 0.5).astype(np.uint8))

    def webp(img, q, lossless=False):
        b = io.BytesIO(); img.save(b, "WEBP", quality=q, method=6, lossless=lossless); return b.getvalue()

    out = GLB()
    gltf = {"asset": {"version": "2.0", "generator": "Optimal 8 studio render lab (make_glb.py)"},
            "extensionsUsed": ["KHR_materials_clearcoat", "KHR_materials_sheen", "KHR_mesh_quantization", "EXT_texture_webp"],
            "extensionsRequired": ["KHR_mesh_quantization", "EXT_texture_webp"],
            "scene": 0, "scenes": [{"name": M["name"], "nodes": []}], "nodes": [], "meshes": [],
            "materials": [json.loads(json.dumps(m)) for m in MATERIALS], "textures": [], "images": [],
            "samplers": [{"magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071}, {"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497}],
            "skins": [], "animations": []}

    def texture(data, name, sampler=0):
        gltf["images"].append({"bufferView": out.view(data), "mimeType": "image/webp", "name": name})
        gltf["textures"].append({"sampler": sampler, "extensions": {"EXT_texture_webp": {"source": len(gltf["images"]) - 1}}})
        return len(gltf["textures"]) - 1
    t_base = texture(webp(base_img, 92), "athlete colour")
    t_norm = texture(webp(normal_img, 95), "athlete normals")
    t_orm = texture(webp(orm_img, 94), "athlete occlusion, roughness, metal")
    gltf["materials"][0] = {"name": "athlete silver-grey satin", "doubleSided": True,
                            "pbrMetallicRoughness": {"baseColorTexture": {"index": t_base}, "metallicRoughnessTexture": {"index": t_orm}, "metallicFactor": 1.0, "roughnessFactor": 1.0},
                            "normalTexture": {"index": t_norm, "scale": 1.6}, "occlusionTexture": {"index": t_orm, "strength": 1.0},
                            "extensions": {"KHR_materials_clearcoat": {"clearcoatFactor": 0.14, "clearcoatRoughnessFactor": 0.32},
                                           "KHR_materials_sheen": {"sheenColorFactor": [0.36, 0.37, 0.39], "sheenRoughnessFactor": 0.45}}}
    # fine surface grain for the equipment: leather, knurling, powder coat (small repeating normal pictures)
    grain = {k: texture(webp(Image.fromarray(v), 95), k + " grain", sampler=1) for k, v in grain_maps().items()}
    for mi, (gk, scale) in {MAT["black leather"]: ("leather", 0.8), MAT["knurled bar"]: ("knurl", 1.0), MAT["black powder-coated steel"]: ("powder", 0.35)}.items():
        gltf["materials"][mi]["normalTexture"] = {"index": grain[gk], "scale": scale}
    root = 0
    gltf["nodes"].append({"name": "Optimal 8 " + M["name"], "children": []})
    gltf["scenes"][0]["nodes"] = [root]

    # every frame's joints, and the loop closed with the first frame again
    frames = M["data"]
    n = len(frames)
    fps = M.get("fps", 30)
    times = np.arange(n + 1, dtype=np.float64) / fps
    JW = np.zeros((n, len(names), 4, 4))
    Ps = []
    for i, fr in enumerate(frames):
        P = sk.athlete.pose(fr)
        Ps.append(P)
        for j, nm in enumerate(names):
            R, h = P[nm]
            Rg = C @ R @ C.T
            tg = C @ (h - R @ sk.athlete.h[nm])
            D = np.eye(4); D[:3, :3] = Rg; D[:3, 3] = tg
            Sm = np.diag([S, S, S, 1.0])
            JW[i, j] = D @ Sm @ bindW[j]
    # joint nodes
    first = len(gltf["nodes"])
    jnode = [first + j for j in range(len(names))]
    T_all, R_all, S_all = [], [], []
    for j, nm in enumerate(names):
        Ts, Rs = [], []
        for i in range(n):
            L = JW[i, j] if jparent[j] is None else np.linalg.inv(JW[i, jparent[j]]) @ JW[i, j]
            s = np.cbrt(np.linalg.det(L[:3, :3]))
            Ts.append(L[:3, 3]); Rs.append(quat(L[:3, :3] / s))
        Rs = continuous(Rs + [Rs[0]]); Ts = np.array(Ts + [Ts[0]])
        sc = float(np.cbrt(np.linalg.det(JW[0, j][:3, :3]))) if jparent[j] is None else 1.0
        T_all.append(Ts); R_all.append(Rs); S_all.append(sc)
        nd = {"name": nm, "translation": Ts[0].tolist(), "rotation": Rs[0].tolist()}
        if abs(sc - 1) > 1e-6:
            nd["scale"] = [sc, sc, sc]
        gltf["nodes"].append(nd)
    for j in range(len(names)):
        kids = [jnode[c] for c in range(len(names)) if jparent[c] == j]
        if kids:
            gltf["nodes"][jnode[j]]["children"] = kids
    roots = [jnode[j] for j in range(len(names)) if jparent[j] is None]
    gltf["nodes"][root]["children"] += roots
    gltf["skins"].append({"name": "athlete", "joints": jnode, "skeleton": roots[0],
                          "inverseBindMatrices": out.accessor(ibm.transpose(0, 2, 1).reshape(-1, 16), "MAT4")})
    # compact: directions as signed bytes, texture places as shorts, weights and colours as bytes (KHR_mesh_quantization)
    q8 = lambda a: np.clip(np.round(a * 127), -127, 127)
    prim = {"attributes": {"POSITION": out.accessor(pos, "VEC3", target=34962, minmax=True),
                           "NORMAL": out.accessor(q8(nor), "VEC3", comp=5120, normalized=True, target=34962),
                           "TANGENT": out.accessor(q8(tan), "VEC4", comp=5120, normalized=True, target=34962),
                           "TEXCOORD_0": out.accessor(np.round(uv * 65535), "VEC2", comp=5123, normalized=True, target=34962),
                           "JOINTS_0": out.accessor(top, "VEC4", comp=5121 if len(names) < 256 else 5123, target=34962),
                           "WEIGHTS_0": out.accessor(wq, "VEC4", comp=5121, normalized=True, target=34962),
                           "COLOR_0": out.accessor(np.round(np.hstack([col, np.ones((nv, 1))]) * 255), "VEC4", comp=5121, normalized=True, target=34962),
                           "_MUSCLES": out.accessor(np.round(mus * 255), "VEC4", comp=5121, normalized=True, target=34962)},
            "indices": out.accessor(tri2.reshape(-1).astype(np.uint16 if nv < 65536 else np.uint32), "SCALAR", comp=5123 if nv < 65536 else 5125, target=34963), "material": 0}
    gltf["meshes"].append({"name": "athlete", "primitives": [prim]})
    gltf["nodes"].append({"name": "athlete skin", "mesh": 0, "skin": 0})
    gltf["nodes"][root]["children"].append(len(gltf["nodes"]) - 1)

    # the equipment
    np0 = len(frames[0]["props"])
    same = all(len(f["props"]) == np0 for f in frames)
    moving = [same and any(json.dumps(f["props"][k]) != json.dumps(frames[0]["props"][k]) for f in frames) for k in range(np0)]
    hold = cfg.get("hold", "both")
    mesh_cache = {}

    def add_mesh(name, parts):
        """parts: [(points, normals, triangles, material)]"""
        prims = []
        for part in parts:
            P_, N_, T_, m_ = part[:4]
            UV_ = part[4] if len(part) > 4 else None
            T_ = np.array(T_)
            e = np.cross(P_[T_[:, 1]] - P_[T_[:, 0]], P_[T_[:, 2]] - P_[T_[:, 0]])
            flip = (e * (N_[T_[:, 0]] + N_[T_[:, 1]] + N_[T_[:, 2]])).sum(1) < 0     # every face outwards
            T_[flip] = T_[flip][:, [0, 2, 1]]
            att = {"POSITION": out.accessor(P_, "VEC3", target=34962, minmax=True), "NORMAL": out.accessor(N_, "VEC3", target=34962)}
            if UV_ is not None:
                att["TEXCOORD_0"] = out.accessor(UV_, "VEC2", target=34962)
            prims.append({"attributes": att, "indices": out.accessor(T_.reshape(-1).astype(np.uint32), "SCALAR", comp=5125, target=34963), "material": int(m_)})
        gltf["meshes"].append({"name": name, "primitives": prims})
        return len(gltf["meshes"]) - 1

    def shape_mesh(kind, size, pr):
        mat = material_for(pr)
        keyc = (kind, tuple(np.round(size, 5)), mat, pr.get("ink") == "soft")
        if keyc in mesh_cache:
            return mesh_cache[keyc]
        tile = TILE.get(MATERIALS[mat]["name"], 0.05)
        if kind == "box":
            soft = pr.get("ink") == "soft"
            P_, N_, T_, UV_ = rounded_box(size, min(0.03, 0.3 * min(size)) if soft else min(0.005, 0.3 * min(size)), n=6 if soft else 3, tile=tile)
            parts = [(P_, N_, T_, mat, UV_)]
        elif kind == "plate":
            P_, N_, T_, Mi = lathe(PLATE)
            P_ = P_ * np.array([size[0], size[1], size[2]])
            parts = [(P_, N_, T_[Mi == 0], MAT["plate rubber"]), (P_, N_, T_[Mi == 1], MAT["plate hub steel"])]
        elif kind == "ball":
            P_, N_, T_ = sphere(size[0]); parts = [(P_, N_, T_, mat)]
        else:
            P_, N_, T_, UV_ = tube(size[0], size[2], tile=tile); parts = [(P_, N_, T_, mat, UV_)]
        mi = add_mesh(f"{kind} {pr.get('ink', '')}", parts)
        mesh_cache[keyc] = mi
        return mi

    def place(R_b, t_b):
        return C @ R_b, C @ t_b          # a piece's own axes -> the app's world

    def held_shift(fr, P, pos_b):
        return sk.athlete.held_shift(P, fr, pos_b, hold)        # the bar lying in his hands, as in the films

    # rows of soft rolls become one upholstered pad (as in the films)
    rolls = [i for i, pr in enumerate(frames[0]["props"]) if pr.get("ink") == "soft" and "tube" in pr and not moving[i]]
    groups = []
    for i in rolls:
        t = np.array(frames[0]["props"][i]["tube"], float)
        for g in groups:
            tg_ = np.array(frames[0]["props"][g[0]]["tube"], float)
            if np.allclose(t[3:6] - t[:3], tg_[3:6] - tg_[:3], atol=1e-3) and abs(frames[0]["props"][i]["r"] - frames[0]["props"][g[0]]["r"]) < 1e-3:
                g.append(i); break
        else:
            groups.append([i])
    done = set()
    for g in groups:
        if len(g) < 2:
            continue
        prs = [frames[0]["props"][i] for i in g]
        r_ = prs[0]["r"]
        a0 = [B(p["tube"][:3]) for p in prs]; z0 = [B(p["tube"][3:6]) for p in prs]
        u = RT.nrm(z0[0] - a0[0]); Lp = float(np.linalg.norm(z0[0] - a0[0]))
        mids = np.array([(aa + zz) / 2 for aa, zz in zip(a0, z0)])
        v = RT.nrm(mids[-1] - mids[0]); v = RT.nrm(v - u * np.dot(v, u)); wv = np.cross(u, v)
        if wv[2] < 0:
            wv, v = -wv, -v
        span = float((mids @ v).max() - (mids @ v).min()) + 2 * r_
        P_, N_, T_, UV_ = rounded_box((Lp + 0.02, span, 2 * r_), 0.9 * r_, n=6, tile=TILE["black leather"])
        mi = add_mesh("upholstered pad", [(P_, N_, T_, MAT["black leather"], UV_)])
        Rw, tw = place(np.stack([u, v, wv], 1), mids.mean(0))
        gltf["nodes"].append({"name": "pad", "mesh": mi, "rotation": quat(Rw).tolist(), "translation": tw.tolist()})
        gltf["nodes"][root]["children"].append(len(gltf["nodes"]) - 1)
        done |= set(g)
    anim_nodes = []
    for k, pr in enumerate(frames[0]["props"]):
        if k in done or pr.get("ink") == "hot" or "ring" in pr:
            continue
        kind, Rb, tb, size = prop_pose(pr)
        mi = shape_mesh(kind, size, pr)
        if moving[k]:
            Ts, Rs = [], []
            for i, fr in enumerate(frames):
                kind_i, Rb_i, tb_i, _ = prop_pose(fr["props"][k])
                Rw, tw = place(Rb_i, tb_i + held_shift(fr, Ps[i], tb_i))
                Ts.append(tw); Rs.append(quat(Rw))
            Ts = np.array(Ts + [Ts[0]]); Rs = continuous(Rs + [Rs[0]])
            gltf["nodes"].append({"name": f"held {kind}", "mesh": mi, "rotation": Rs[0].tolist(), "translation": Ts[0].tolist()})
            anim_nodes.append((len(gltf["nodes"]) - 1, Ts, Rs))
        else:
            Rw, tw = place(Rb, tb)
            gltf["nodes"].append({"name": kind, "mesh": mi, "rotation": quat(Rw).tolist(), "translation": tw.tolist()})
        gltf["nodes"][root]["children"].append(len(gltf["nodes"]) - 1)

    # the animation: one repetition, every frame, looping without a jump
    t_acc = out.accessor(times.reshape(-1, 1), "SCALAR", minmax=True)
    samplers, channels = [], []

    def channel(node, path, values, kind):
        samplers.append({"input": t_acc, "output": out.accessor(values, kind), "interpolation": "LINEAR"})
        channels.append({"sampler": len(samplers) - 1, "target": {"node": node, "path": path}})
    for j in range(len(names)):
        channel(jnode[j], "rotation", R_all[j], "VEC4")
        if jparent[j] is None or np.ptp(T_all[j], axis=0).max() > 1e-6:
            channel(jnode[j], "translation", T_all[j], "VEC3")
    for node, Ts, Rs in anim_nodes:
        channel(node, "translation", Ts, "VEC3")
        if np.ptp(Rs, axis=0).max() > 1e-6:
            channel(node, "rotation", Rs, "VEC4")
    gltf["animations"].append({"name": M["name"], "samplers": samplers, "channels": channels})
    gltf["extras"] = {"exercise": M["id"], "name": M["name"], "note": M.get("note", ""), "fps": fps, "seconds": n / fps,
                      "muscles": {"main": M.get("main"), "also": M.get("also"), "main_label": label(M.get("main")), "also_label": label(M.get("also"))},
                      "camera": {"az": dict(M.get("view", {}), **cfg.get("camera", {})).get("az", 0.7), "el": dict(M.get("view", {}), **cfg.get("camera", {})).get("el", 0.12)}}
    # a move that travels: how far he has gone at each frame (metres forward, metres to his right) and over the whole loop, so
    # the viewer slides the floor back under him by as much (he stays in the middle of the picture)
    if M.get("travels"):
        gltf["extras"]["travel"] = {"loop": [M["travels"][0], M["travels"][2]],
                                    "at": [[round(fr["travel"][0], 4), round(fr["travel"][2], 4)] for fr in frames]}
    out.write(gltf, out_path)
    return {"frames": n, "fps": fps, "bytes": os.path.getsize(out_path), "JW": JW, "skin": sk, "names": names, "ibm": ibm}


if __name__ == "__main__":
    info = make(sys.argv[1], sys.argv[2])
    print(f"{sys.argv[2]}: {info['frames']} frames at {info['fps']} fps, {info['bytes'] / 1e6:.2f} MB")

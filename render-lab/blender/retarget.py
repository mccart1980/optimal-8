"""STUDIO RENDER LAB — turning the app's movement onto the athlete's skeleton.

Plain numpy, so it runs (and is tested) outside Blender as well as inside it.

The app gives, for every frame, where the body's 16 parts sit as frames (an origin and three axes), solved
for the athlete's own limb lengths (tools/export_motion.mjs). The athlete is a Mixamo-style skeleton
(Hips, Spine, Spine1, Spine2, Neck, Head, the shoulders, arms, hands and fingers, legs, feet, toes).

For each of the athlete's bones this works out how it moves from where it stands in the model as made (its
bind pose): a turn about its own joint, then where that joint goes. A bone's turn is the one that lays the
line it runs along (joint to the next joint) onto the app's line for that part, with the app's twist. Every
joint after the first follows from its parent, so the athlete's own proportions are kept; only the pelvis
is placed. The fingers curl about the knuckles by the app's grip (0 open, 1 a fist).

Coordinates: everything here is Blender's world (z up, x forward, -y the body's right). The app's are
x forward, y up, z right; A2B turns one into the other.
"""
import json
import os

import numpy as np

A2B = np.array([[1.0, 0, 0], [0, 0, -1.0], [0, 1.0, 0]])
UP = np.array([0.0, 0.0, 1.0])
FWD = np.array([1.0, 0.0, 0.0])

# the app's 16 parts, in the order anatomy.js bones() gives them
PELVIS, WAIST, CHEST, HEAD = 0, 1, 2, 3
PART = {"uaR": 4, "faR": 5, "hdR": 6, "thR": 7, "snR": 8, "ftR": 9, "uaL": 10, "faL": 11, "hdL": 12, "thL": 13, "snL": 14, "ftL": 15}

# athlete bone: (app part, or two to share between, or "toeR"/"toeL"; the joint it starts at; the joint its line runs to)
MAP = {
    "Hips": (PELVIS, "Hips", "Spine1"),
    "Spine": (WAIST, "Spine", "Spine2"),
    "Spine1": ((WAIST, CHEST), "Spine1", "Neck"),
    "Spine2": (CHEST, "Spine2", "Neck"),
    "Neck": ((CHEST, HEAD), "Neck", "Head"),
    "Head": (HEAD, "Head", "+up"),
}
for S, side in (("R", "Right"), ("L", "Left")):
    MAP.update({
        side + "Arm": (PART["ua" + S], side + "Arm", side + "ForeArm"),
        side + "ForeArm": (PART["fa" + S], side + "ForeArm", side + "Hand"),
        side + "Hand": (PART["hd" + S], side + "Hand", side + "HandMiddle1"),
        side + "UpLeg": (PART["th" + S], side + "UpLeg", side + "Leg"),
        side + "Leg": (PART["sn" + S], side + "Leg", side + "Foot"),
        side + "Foot": (PART["ft" + S], side + "Foot", side + "ToeBase"),
        side + "ToeBase": (PART["ft" + S], side + "ToeBase", "+fwd"),
    })
# bones turned by how the app's part turns from its own rest pose, rather than laid along the app's line: the feet.
# The athlete's foot (ankle to the ball of the foot) slopes more steeply than the app's, so laying it along the
# app's line would lift the toes off the floor; turning it as the app's foot turns keeps the sole flat
FROM_REST = {"LeftFoot", "RightFoot", "LeftToeBase", "RightToeBase"}
# the athlete's soles as modelled slope from heel to ball (heels a few centimetres up); the feet are turned flat by this much
try:
    FOOT_PITCH = np.radians(json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "athlete.json"))).get("foot_pitch_deg", 0.0))
except (OSError, ValueError):
    FOOT_PITCH = 0.0
# bones that move with another as one piece
RIGID = {"LeftShoulder": "Spine2", "RightShoulder": "Spine2"}
CURL = {1: 75.0, 2: 95.0, 3: 65.0}           # degrees each finger joint bends in a full fist
THUMB = {1: 12.0, 2: 32.0, 3: 38.0}


def nrm(v):
    n = np.linalg.norm(v)
    return v / n if n > 1e-9 else v


def orth(v, axis):
    r = v - axis * np.dot(v, axis)
    if np.linalg.norm(r) < 1e-6:
        r = np.cross(axis, UP if abs(axis[2]) < 0.9 else FWD)
    return nrm(r)


def frame3(X, Y):
    """three axes as the columns of a turn: Y along the line, X square to it, Z = X x Y"""
    Y = nrm(Y)
    X = orth(X, Y)
    return np.stack([X, Y, np.cross(X, Y)], 1)


def axis_angle(axis, ang):
    a = nrm(axis)
    c, s = np.cos(ang), np.sin(ang)
    K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + s * K + (1 - c) * (K @ K)


def slerp_rot(R1, R2, t):
    """half way (t) between two turns, through their quaternions"""
    def q_of(R):
        w = np.sqrt(max(0.0, 1 + R[0, 0] + R[1, 1] + R[2, 2])) / 2
        x = np.sqrt(max(0.0, 1 + R[0, 0] - R[1, 1] - R[2, 2])) / 2
        y = np.sqrt(max(0.0, 1 - R[0, 0] + R[1, 1] - R[2, 2])) / 2
        z = np.sqrt(max(0.0, 1 - R[0, 0] - R[1, 1] + R[2, 2])) / 2
        x = np.copysign(x, R[2, 1] - R[1, 2]); y = np.copysign(y, R[0, 2] - R[2, 0]); z = np.copysign(z, R[1, 0] - R[0, 1])
        return np.array([w, x, y, z])
    a, b = q_of(R1), q_of(R2)
    if np.dot(a, b) < 0:
        b = -b
    q = nrm(a * (1 - t) + b * t)
    w, x, y, z = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                     [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


def app_frame(f):
    """an exported app frame (o, X, Y, Z in the app's axes) as Blender axes"""
    return np.stack([A2B @ np.array(f["X"]), A2B @ np.array(f["Y"]), A2B @ np.array(f["Z"])], 1)


class Athlete:
    """the athlete's skeleton as made: heads[name] (Blender world, at the athlete's scale), parent[name], order (parents first)"""

    def __init__(self, heads, parent, order, rest_frames):
        self.h, self.parent, self.order = heads, parent, order
        self.rest = [app_frame(f) for f in rest_frames]
        hipL, hipR = self.h["LeftUpLeg"], self.h["RightUpLeg"]
        self.p_bind = (hipL + hipR) / 2 + UP * 0.03           # the app's pelvis point: 3 cm above the hip joints
        self.G = {}
        for b, (part, a, z) in MAP.items():
            if b not in self.h:
                continue
            parts = part if isinstance(part, tuple) else (part,)
            Gs = []
            for k in parts:
                if b in FROM_REST:
                    Gs.append(self.rest[k])
                    continue
                Xref = self._rest_X(k)
                Gs.append(frame3(Xref, self._line(a, z)))
            self.G[b] = (parts, Gs)
        # finger curl axes and signs, from the knuckles as made; the palms face the thighs
        self.curl = {}
        for side, palm in (("Right", np.array([0.0, 1.0, 0.0])), ("Left", np.array([0.0, -1.0, 0.0]))):
            knuckles = nrm(self.h[side + "HandIndex1"] - self.h[side + "HandPinky1"])
            for f in ("Index", "Middle", "Ring", "Pinky", "Thumb"):
                for i in (1, 2, 3):
                    b = f"{side}Hand{f}{i}"
                    if b not in self.h:
                        continue
                    nxt = self.h.get(f"{side}Hand{f}{i + 1}")
                    d = (nxt - self.h[b]) if nxt is not None else (self.h[b] - self.h[f"{side}Hand{f}{i - 1}"])
                    ax = knuckles if f != "Thumb" else nrm(np.cross(palm, nrm(d)))
                    s = 1.0 if np.dot(np.cross(ax, d), palm) > 0 else -1.0
                    deg = (THUMB if f == "Thumb" else CURL)[i]
                    self.curl[b] = (ax, s * np.radians(deg), 0 if side == "Right" else 1)

    def _rest_X(self, k):
        if isinstance(k, str):      # a toe: its foot's
            return self.rest[PART["ft" + k[-1]]][:, 0]
        return self.rest[k][:, 0]

    def _line(self, a, z):
        if z == "+up":
            return UP
        if z == "+fwd":
            return FWD
        return self.h[z] - self.h[a]

    def pose(self, fr):
        """one frame of the export -> {bone: (R, head)}: the bone's turn from as made, and where its joint is now"""
        F = [app_frame(b) for b in fr["bones"]]
        toe = {S: frame3(A2B @ np.array(fr["toe"][S]["y"]), A2B @ np.array(fr["toe"][S]["x"])) for S in ("R", "L")}
        out = {}
        for b in self.order:
            par = self.parent.get(b)
            if b in self.G:
                parts, Gs = self.G[b]
                Rs = []
                for k, G in zip(parts, Gs):
                    Fk = toe[k[-1]] if isinstance(k, str) else F[k]
                    Rs.append(Fk @ G.T)
                R = Rs[0] if len(Rs) == 1 else slerp_rot(Rs[0], Rs[1], 0.5)
                if b in ("LeftFoot", "RightFoot") and FOOT_PITCH:
                    R = R @ axis_angle(np.array([0.0, 1.0, 0.0]), -FOOT_PITCH)     # toes up about the ankle: the sole flat
            elif b in RIGID:
                R = out[RIGID[b]][0]
            elif b in self.curl and par in out:
                ax, full, s = self.curl[b]
                g = fr["grip"][s]
                R = out[par][0] @ axis_angle(ax, full * g)
            elif par in out:
                R = out[par][0]
            else:
                R = np.eye(3)
            if b in ("Neck", "Head") and fr.get("headPitch"):
                # resting the head on a bench (tools/settle.py): tipped about the line through the ears, half at the neck, half at the head
                ear = F[CHEST][:, 2]
                R = axis_angle(ear, 0.5 * fr["headPitch"] * (1 if b == "Neck" else 2)) @ R
            if par is None or par not in out:
                p = A2B @ np.array(fr["joints"]["p"])
                head = p + R @ (self.h[b] - self.p_bind)
            else:
                Rp, hp = out[par]
                head = hp + Rp @ (self.h[b] - self.h[par])
            if b in ("LeftToeBase", "RightToeBase") and head[2] < 0.08:
                # toes bend at the ball of the foot and never go into the floor: up on the balls of the feet, they lie flat
                d = R @ FWD
                if d[2] < 0:
                    flat = nrm(np.array([d[0], d[1], 0.0]))
                    ax = np.cross(d, flat)
                    if np.linalg.norm(ax) > 1e-9:
                        R = axis_angle(ax, np.arccos(np.clip(np.dot(d, flat), -1, 1))) @ R
            out[b] = (R, head)
        return out


def from_glb(path, scale, rest_frames):
    """the skeleton straight from the .glb (for testing outside Blender): joint heads from the bind matrices"""
    import json, struct
    raw = open(path, "rb").read()
    o, ch = 12, []
    while o < len(raw):
        cl, ct = struct.unpack("<I4s", raw[o:o + 8]); ch.append(raw[o + 8:o + 8 + cl]); o += 8 + cl
    G, B = json.loads(ch[0]), ch[1]
    sk = G["skins"][0]
    a = G["accessors"][sk["inverseBindMatrices"]]; bv = G["bufferViews"][a["bufferView"]]
    ibm = np.frombuffer(B, dtype=np.float32, count=a["count"] * 16, offset=bv.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, 4, 4).transpose(0, 2, 1)
    names = [G["nodes"][k]["name"].split(":")[-1] for k in sk["joints"]]
    par = {}
    for i, nd in enumerate(G["nodes"]):
        for c in nd.get("children", []):
            par[c] = i
    heads, parent = {}, {}
    for j, k in enumerate(sk["joints"]):
        heads[names[j]] = A2B @ np.linalg.inv(ibm[j])[:3, 3].astype(float) * scale
        pk = par.get(k)
        pn = G["nodes"][pk]["name"].split(":")[-1] if pk is not None else None
        parent[names[j]] = pn if pn in names else None
    order = []
    def visit(n):
        order.append(n)
        for c in [m for m in names if parent[m] == n]:
            visit(c)
    for r in [n for n in names if parent[n] is None]:
        visit(r)
    return Athlete(heads, parent, order, rest_frames)

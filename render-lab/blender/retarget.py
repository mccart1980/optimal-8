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
    _ATH = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "athlete.json")))
except (OSError, ValueError):
    _ATH = {}
FOOT_PITCH = np.radians(_ATH.get("foot_pitch_deg", 0.0))
# each finger bone's length (the last: to the fingertip) and half its thickness, from the athlete's own skin
FINGER = _ATH.get("fingers", {})
FINGERS = ("Index", "Middle", "Ring", "Pinky", "Thumb")
# each finger bone's own skin, relative to its joint as made (tools/finger_points.py): what actually meets the bar
try:
    FINGER_PTS = {k: np.array(v, float) for k, v in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "finger_points.json")))["points"].items()}
except (OSError, ValueError, KeyError):
    FINGER_PTS = {}
# where a bar lies in the athlete's hand: across the base of the fingers (this far from the wrist to the knuckles), on the
# palm's skin (this far out from the hand's bones, a couple of millimetres pressed in); the palms face the thighs as made
GRIP_ALONG = 0.78
PALM_SKIN = _ATH.get("palm_skin_m", 0.006)
PALM = {"Right": np.array([0.0, 1.0, 0.0]), "Left": np.array([0.0, -1.0, 0.0])}
TWIST_SHARE = 0.5          # how much of the wrist's turn about the forearm the forearm itself takes (the radius rolling over the ulna)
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

        # each finger bone's line as made (to the next joint; the last, on to the fingertip), for wrapping round a bar
        self.seg = {}
        for side in ("Right", "Left"):
            for f in FINGERS:
                for i in (1, 2, 3):
                    b = f"{side}Hand{f}{i}"
                    if b not in self.h:
                        continue
                    nxt = self.h.get(f"{side}Hand{f}{i + 1}")
                    d = (nxt - self.h[b]) if nxt is not None else nrm(self.h[b] - self.h[f"{side}Hand{f}{i - 1}"]) * FINGER.get(f"{f}{i}", [0.025])[0]
                    self.seg[b] = (d, FINGER.get(f"{f}{i}", [0, 0.011])[1])

        # each finger bone with everything beyond it held straight, as made: a joint closes until any of that meets the
        # bar, so a fingertip can't end up inside the bar because the joint before it closed too far
        self.chain_pts = {}
        for side in ("Right", "Left"):
            for f in FINGERS:
                for i in (1, 2, 3):
                    b = f"{side}Hand{f}{i}"
                    if b not in FINGER_PTS or b not in self.h:
                        continue
                    parts = [FINGER_PTS[b]]
                    for j in range(i + 1, 4):
                        c = f"{side}Hand{f}{j}"
                        if c in FINGER_PTS and c in self.h:
                            parts.append(FINGER_PTS[c] + (self.h[c] - self.h[b]))
                    self.chain_pts[b] = np.vstack(parts)
        # each hand's long line as made (wrist to the middle of the knuckles), for swinging the thumb round a bar
        self.hand_axis = {}
        for side in ("Right", "Left"):
            if side + "Hand" in self.h and side + "HandIndex1" in self.h:
                kn = np.mean([self.h[f"{side}Hand{f}1"] for f in ("Index", "Middle", "Ring", "Pinky")], 0)
                self.hand_axis[side] = nrm(kn - self.h[side + "Hand"])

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

    def pose(self, fr, wrap=True):
        """one frame of the export -> {bone: (R, head)}: the bone's turn from as made, and where its joint is now
        (wrap=False leaves the fingers at the app's grip: quicker, and nothing but the fingers differs)"""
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
        self._twist(out)
        if wrap:
            self._wrap(out, fr)
        return out

    def _twist(self, out):
        """the forearm takes part of the hand's turn about the forearm's line, as the radius rolls over the ulna, so the
        skin turns along the whole forearm instead of wringing at the wrist. Only the forearm's turn about its own line
        changes: the wrist, the hand and everything after it stay exactly where they were."""
        for side in ("Right", "Left"):
            fa, hd = side + "ForeArm", side + "Hand"
            if fa not in out or hd not in out:
                continue
            Rf, Rh = out[fa][0], out[hd][0]
            u = nrm(self.h[hd] - self.h[fa])                       # the forearm's line, as made
            rel = Rf.T @ Rh                                        # the hand's turn against the forearm's, as made
            w = np.sqrt(max(0.0, 1 + np.trace(rel))) / 2
            v = np.array([rel[2, 1] - rel[1, 2], rel[0, 2] - rel[2, 0], rel[1, 0] - rel[0, 1]]) / (4 * max(w, 1e-9))
            tw = 2 * np.arctan2(np.dot(v, u), w)                   # its twist about the forearm's line (swing-twist)
            tw = (tw + np.pi) % (2 * np.pi) - np.pi
            out[fa] = (Rf @ axis_angle(u, TWIST_SHARE * tw), out[fa][1])

    def grip_point(self, out, side, r):
        """where the middle line of a bar of radius r lies in this hand: across the base of the fingers, on the palm"""
        Rh, w = out[side + "Hand"]
        kn = np.mean([out[f"{side}Hand{f}1"][1] for f in ("Index", "Middle", "Ring", "Pinky")], 0)
        u = nrm(kn - w)
        n = Rh @ PALM[side]
        n = nrm(n - u * np.dot(n, u))
        return w + (kn - w) * GRIP_ALONG + n * (PALM_SKIN + r)

    def hand_shifts(self, out, fr):
        """for each hand holding a bar: (how far the bar, as exported, is from lying in that hand, the hold, the bar)"""
        res = {}
        for side, w in zip(("Right", "Left"), fr.get("wrap") or []):
            k, mode = w
            if k is None or k < 0 or side + "Hand" not in out:
                continue
            pr = fr["props"][k]
            t = pr["tube"]
            a, z = A2B @ np.array(t[:3]), A2B @ np.array(t[3:6])
            g = self.grip_point(out, side, pr["r"])
            d = z - a
            tt = np.clip(np.dot(g - a, d) / max(np.dot(d, d), 1e-12), 0, 1)
            res[side] = (g - (a + d * tt), mode, k)
        return res

    WORN_GIVE = 0.003       # a strap pulled snug presses 3 mm into the skin

    def worn_shift(self, fr):
        """a strap the app puts round a foot or an ankle (a towel-cloth tube with a cable from its middle): the athlete's
        foot is bigger than the app's, so the strap as placed is partly inside it. The strap and its cable slide together
        along the cable, the way the cable pulls, until the strap sits on the skin (pressed in 3 mm). Sliding along its
        own line leaves the cable where it was drawn; its far end goes into the machine's column. Needs the skin
        (blender/skinning.py) set on the athlete as .skin; worked out once a frame"""
        if "_worn" in fr:
            return np.array(fr["_worn"])
        sh = np.zeros(3)
        sk = getattr(self, "skin", None)
        props = fr.get("props", [])
        straps = [p for p in props if "tube" in p and p.get("ink") == "towel"]
        if sk is not None and straps:
            pr = max(straps, key=lambda p: p["r"])
            t = pr["tube"]; a, z = A2B @ np.array(t[:3]), A2B @ np.array(t[3:6]); r = pr["r"]
            mid = (a + z) / 2
            cables = [p for p in props if "tube" in p and p is not pr and p["r"] <= 0.01]
            cab = min(cables, key=lambda p: np.linalg.norm(A2B @ np.array(p["tube"][:3]) - mid)) if cables else None
            if cab is not None and np.linalg.norm(A2B @ np.array(cab["tube"][:3]) - mid) < 0.03:
                u = A2B @ np.array(cab["tube"][3:6]) - A2B @ np.array(cab["tube"][:3]); u = u / max(np.linalg.norm(u), 1e-9)
                _, V = sk.pose(fr, wrap=False)
                V = V[np.linalg.norm(V - mid, axis=1) < np.linalg.norm(z - a) / 2 + r + 0.2]
                d = z - a; L = float(np.linalg.norm(d)); d = d / L

                def depth(s_):
                    rel = V - (a + s_ * u); along = rel @ d
                    rad = np.linalg.norm(rel - np.outer(along, d), axis=1)
                    inside = (along > 0) & (along < L) & (rad < r)
                    return float((r - rad[inside]).max()) if inside.any() else 0.0
                # the first place along the cable where it sits on the skin (a scan, so a strap leaving one ankle
                # stops there instead of running on into the other foot)
                for s_ in np.arange(0.0, 0.15, 0.002):
                    if depth(s_) <= self.WORN_GIVE:
                        sh = s_ * u
                        break
        fr["_worn"] = sh.tolist()
        return sh

    def held_shift(self, out, fr, pos, hold="both"):
        """how far a piece of equipment the hands hold moves this frame so the bar lies in the athlete's hands: one
        move for a bar in both hands (the middle of the two), each hand's own for dumbbells (the piece nearest it)"""
        if hold == "none":  # worn, not held (a dip belt, a neck harness, an ankle strap): placed on the athlete as the app has it
            return np.zeros(3)
        if hold == "worn":  # a strap on the foot or ankle, pulled by a cable: it sits on his skin, not inside it
            return self.worn_shift(fr)
        hs = {s: v for s, (v, mode, _) in self.hand_shifts(out, fr).items() if mode != "fixed"}
        if not hs:          # nothing recognised in the hands: keep the app's wrist-to-equipment spacing
            hs = {s: out[s + "Hand"][1] - A2B @ np.array(fr["joints"]["wr" + s[0]]) for s in ("Right", "Left")}
        if hold == "each":
            near = min(hs, key=lambda s_: np.linalg.norm(pos - out[s_ + "Hand"][1]))
            return hs[near]
        return np.mean(list(hs.values()), 0)

    def _wrap(self, out, fr):
        """each finger closes round the bar the hand holds: joint by joint from the knuckle, a finger bends until its
        skin meets the bar, so the fingers lie round it instead of making a fist beside it. The bar is where the film
        puts it (render.py held_shift): moved with the athlete's hands if it is held, or where it stands if it is fixed."""
        info = fr.get("wrap")
        if not info or not self.seg:
            return
        hs = self.hand_shifts(out, fr)
        for side, (k, mode) in zip(("Right", "Left"), info):
            if k is None or k < 0 or side + "Hand" not in out:
                continue
            t = fr["props"][k]["tube"]
            a0 = A2B @ np.array(t[:3])
            sh = np.zeros(3) if mode in ("fixed", "none") else (hs[side][0] if mode == "each" else self.held_shift(out, fr, a0, "both"))
            a, z, r = a0 + sh, A2B @ np.array(t[3:6]) + sh, fr["props"][k]["r"]
            for f in FINGERS:
                parent = side + "Hand"
                for i in (1, 2, 3):
                    b = f"{side}Hand{f}{i}"
                    if b not in self.seg or b not in self.curl:
                        break
                    Rp, hp = out[parent]
                    head = hp + Rp @ (self.h[b] - self.h[parent])
                    ax, full, s = self.curl[b]
                    if f == "Thumb" and i == 1 and b in self.chain_pts:
                        # the thumb swings out from beside the palm (about the hand's long line) just far enough to
                        # clear the bar, then closes round it from the other side, as a hand wraps a bar
                        Rp = Rp @ axis_angle(self.hand_axis[side], thumb_swing(Rp, head, self.hand_axis[side], self.chain_pts[b], a, z, r))
                    ang = contact_angle(Rp, head, ax, full, self.seg[b], a, z, r, fr["grip"][s], self.chain_pts.get(b))
                    out[b] = (Rp @ axis_angle(ax, ang), head)
                    parent = b


def _bar_dist(pts, a, z):
    d = z - a
    tt = np.clip((pts - a) @ d / max(np.dot(d, d), 1e-12), 0, 1)
    return np.linalg.norm(a + np.outer(tt, d) - pts, axis=1)


def thumb_swing(Rp, head, axis, skin, a, z, r):
    """the smallest swing of the thumb about the hand's long line (either way, up to 70 degrees) that keeps its skin
    off the bar; none if it's already clear, the clearest found if nothing is"""
    def gap(al):
        return float(_bar_dist(head + skin @ (Rp @ axis_angle(axis, al)).T, a, z).min() - r)
    if gap(0.0) >= 0:
        return 0.0
    best, bg = 0.0, gap(0.0)
    for deg in range(5, 75, 5):
        for sg in (1.0, -1.0):
            g = gap(sg * np.radians(deg))
            if g >= 0:
                return sg * np.radians(deg)
            if g > bg:
                best, bg = sg * np.radians(deg), g
    return best


def contact_angle(Rp, head, ax, full, seg, a, z, r, grip, skin=None):
    """how far one finger bone bends (towards the palm, the way a fist closes) until its skin first meets the bar:
    the bone's own skin points (tools/finger_points.py), or failing those its line and thickness. It may open up to
    20 degrees if the bar sits right in the knuckle; if it never meets the bar, the app's grip."""
    d, thick = seg
    sgn = 1.0 if full >= 0 else -1.0
    lim = abs(full) * 1.25
    S = np.array([0.33, 0.66, 1.0])

    def gap(th):
        R = Rp @ axis_angle(ax, sgn * th)
        if skin is not None and len(skin):
            return float(_bar_dist(head + skin @ R.T, a, z).min() - r)
        pts = head + np.outer(S, R @ d)
        return float(_bar_dist(pts, a, z).min() - (r + thick))
    lo = -np.radians(20)
    if gap(lo) <= 0:
        return sgn * lo
    step = np.radians(4)
    th = lo
    while th < lim:
        nxt = min(th + step, lim)
        if gap(nxt) <= 0:
            a_, b_ = th, nxt
            for _ in range(8):
                m = (a_ + b_) / 2
                if gap(m) <= 0:
                    b_ = m
                else:
                    a_ = m
            return sgn * a_
        th = nxt
    return full * grip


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

"""STUDIO RENDER LAB — settles the athlete onto the equipment before anything is filmed.

The app's figure is slimmer than the athlete, so the app's poses put the athlete's back a few centimetres
into the bench, his chest into a row pad, and the bar into his chest or traps. This works out, for every
frame, how far to move him so that he rests on what he lies on instead of sinking into it:

  - body:  the trunk (pelvis and chest, the arms with them) lifts off a pad or bench along its surface;
  - held:  a bar held in both hands moves clear of the body (the hands go with it);
  - feet:  each sole meets the floor (or the box it stands on) instead of floating or sinking.

The feet stay planted while the trunk moves: the app's own leg solver bends the knees to suit. It runs the
exporter, poses the athlete's real skin (blender/skinning.py) on every frame, measures, and runs the exporter
again with the corrections, six times (damped after the first), so what's left is a millimetre or two.

python3 render-lab/tools/settle.py <motion out dir> <id> [<id> ...]
"""
import json
import math
import os
import subprocess
import sys

import numpy as np

LAB = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(LAB, "blender"))
import retarget as RT  # noqa: E402
from skinning import Skin  # noqa: E402

GIVE = {"soft": 0.008, "held": 0.004}     # a pad gives a little under the body; a bar presses in a little
PASSES = 8                                 # measure and correct this many times; after the first, the seat and back move
DEBUG = [int(x) for x in os.environ.get("SETTLE_DEBUG", "").split(",") if x]
KNEE_DOWN = 0.10                           # the app's knee joint this near the floor: that knee (or that leg) is down on it
KNEE_LYING = 0.135                         # sitting or lying, a straight leg along the floor has its knee joint up to here
SEAT_DOWN = 0.145                          # the app's pelvis joint this near the floor: he is sitting or lying on it
LYING_DOWN = 0.20                          # the app's chest joint this near the floor: he is lying on it
ELBOW_DOWN = 0.08                          # the app's elbow joint this near the floor: the forearm is down on it
HAND_GIVE = 0.004                          # how far a palm may press into the floor
HEAD_DOWN = 0.135                          # lying, the app's head joint this near the floor: the head rests on it
TURN_MIN = 0.04                            # a leg whose knee moves this much (m per unit turn) or more is set down by turning it
CALF_GIVE = 0.008                          # how far a calf lying on the floor may press into it (the check allows 1 cm)
FLOOR_GIVE = 0.006                         # how far a sole may press into the rubber floor (the check allows 1 cm)
MOVE_LIMIT = 12.0                          # degrees a joint's bend may differ from the app's after settling
LEG_ON_FLOOR = 20.0                        # hips and knees, when the body is lifted out of the floor onto it
DAMP = 0.6                                 # by 0.6 of what's measured (the thighs, seat and back pull on each other on a bench)
SELF_GIVE = 0.006                          # how far a hand may press into his own skin where it rests on him


def B(v):
    return RT.A2B @ np.array(v, dtype=float)


def toapp(v):
    return RT.A2B.T @ v


def export(out, ids, settle_path=None):
    cmd = ["node", os.path.join(LAB, "tools", "export_motion.mjs"), out, *ids]
    if settle_path:
        cmd += ["--settle", settle_path]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL)


def box_of(pr):
    b = pr["box"]
    yaw = pr.get("yaw", 0.0)
    Rz = np.array([[np.cos(yaw), -np.sin(yaw), 0], [np.sin(yaw), np.cos(yaw), 0], [0, 0, 1.0]])
    return B(b[:3]), Rz, np.array([b[3], b[5], b[4]]) / 2


def edge_radius(pr):
    """how round a box's edges are drawn (render.py, make_glb.py): pads well rounded, steel barely"""
    b = pr["box"]
    return min(0.03, 0.3 * min(b[3], b[4], b[5])) if pr.get("ink") == "soft" else min(0.005, 0.3 * min(b[3], b[4], b[5]))


def box_depth(loc, half, r):
    """how deep each point is inside a box with rounded edges (positive inside), and its way out"""
    q = np.abs(loc) - (half - r)
    out = np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
    return -out


def box_push(V, pr):
    """the deepest point inside a box (its edges rounded as drawn), and the way out through its nearest face"""
    c, Rz, half = box_of(pr)
    loc = (V - c) @ Rz
    dep = box_depth(loc, half, edge_radius(pr))
    if not (dep > 0).any():
        return 0.0, None
    k = int(dep.argmax())
    room = half - np.abs(loc[k])
    ax = room.argmin()
    d = np.zeros(3); d[ax] = np.sign(loc[k, ax]) or 1.0
    return float(dep[k]), Rz @ d


def tube_push(V, pr):
    """the deepest point inside a tube, and the way out (straight out from its middle line)"""
    t = pr.get("tube") or pr.get("cone")
    a, z = B(t[:3]), B(t[3:6])
    L = np.linalg.norm(z - a)
    u = (z - a) / L
    rel = V - a
    s = rel @ u
    radial = rel - np.outer(s, u)
    rad = np.linalg.norm(radial, axis=1)
    inside = (s > 0) & (s < L) & (rad < pr["r"])
    if not inside.any():
        return 0.0, None
    idx = np.where(inside)[0]
    k = idx[rad[idx].argmin()]
    return float(pr["r"] - rad[k]), radial[k] / max(rad[k], 1e-9)


def vertex_normals(V, tri):
    """the way out of the skin at each point of it (the faces round the point, averaged)"""
    fn = np.cross(V[tri[:, 1]] - V[tri[:, 0]], V[tri[:, 2]] - V[tri[:, 0]])
    vn = np.zeros_like(V)
    for k in range(3):
        np.add.at(vn, tri[:, k], fn)
    return vn / np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-12)


TRUNK_BONES = ("Hips", "Spine", "Spine1", "Spine2", "Neck", "RightShoulder", "LeftShoulder")
NEXT_BONE = {"UpLeg": "Leg", "Leg": "Foot", "Foot": "ToeBase", "Arm": "ForeArm", "ForeArm": "Hand"}


def away_from(P, V, bone, c, head_pts):
    """the way out of a part of him for something at c: straight away from the part's middle line (a limb's bone, the trunk's
    spine; beyond an end of it, away from that end), or from the middle of his head. None when c is on the line itself"""
    if bone == "Head":
        d = c - V[head_pts].mean(0)
    else:
        if bone in TRUNK_BONES:
            a, b = P["Hips"][1], P["Neck"][1]
        else:
            side = "Right" if bone.startswith("Right") else "Left"
            part = bone[len(side):]
            if part == "ToeBase":
                a, b = P[side + "Foot"][1], P[side + "ToeBase"][1]
            elif part in NEXT_BONE:
                a, b = P[bone][1], P[side + NEXT_BONE[part]][1]
            else:
                return None
        L = float(np.linalg.norm(b - a)); u = (b - a) / max(L, 1e-9)
        d = c - (a + float(np.clip((c - a) @ u, 0.0, L)) * u)
    n_ = float(np.linalg.norm(d))
    return d / n_ if n_ > 0.015 else None


def out_towards(P, bone, at, towards):
    """the way out of a limb for a hand that is in it at `at`: round the limb's middle line to the side `towards` is on (his own
    elbow: the side his arm comes from, so a hand sunk right through a thigh comes back out of the top, where the arm is)"""
    side = "Right" if bone.startswith("Right") else "Left"
    part = bone[len(side):]
    if part == "ToeBase":
        a, b = P[side + "Foot"][1], P[side + "ToeBase"][1]
    elif part in NEXT_BONE:
        a, b = P[bone][1], P[side + NEXT_BONE[part]][1]
    else:
        return None
    L = float(np.linalg.norm(b - a)); u = (b - a) / max(L, 1e-9)
    q = a + float(np.clip((at - a) @ u, 0.0, L)) * u
    d = (towards - q) - ((towards - q) @ u) * u
    n_ = float(np.linalg.norm(d))
    return d / n_ if n_ > 0.03 else None


def inside_depth(Pp, V, cand, Nn, window):
    """how far each point of Pp is inside the skin at the nearest of the points cand (0 if none is within the window)"""
    Vc = V[cand]
    D2 = (Pp ** 2).sum(1)[:, None] + (Vc ** 2).sum(1)[None, :] - 2.0 * Pp @ Vc.T
    jn = D2.argmin(1); near = cand[jn]
    dn = np.sqrt(np.maximum(D2[np.arange(len(Pp)), jn], 0.0))
    return np.where(dn < window, -np.einsum("ij,ij->i", Pp - V[near], Nn[near]), 0.0), near


def circular_mean(vs, half=4):
    """a gentle running mean round the loop"""
    n = len(vs)
    return np.array([vs[[(i + k) % n for k in range(-half, half + 1)]].mean(0) for i in range(n)])


HEAD0 = {}        # exercise id -> how far off the floor his head lies with no tilt (he is thick across the back), from the first pass


def gauss(vs, sigma=2.0):
    """a track of corrections made smooth in time (round the loop), so nothing it moves jumps from one frame to the next"""
    vs = np.asarray(vs, float)
    r = int(math.ceil(3 * sigma)); k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2); k /= k.sum()
    n = len(vs)
    idx = (np.arange(n)[:, None] + np.arange(-r, r + 1)[None, :]) % n
    return np.tensordot(vs[idx], k, axes=([1], [0])) if vs.ndim > 1 else (vs[idx] * k).sum(1)


def steady(flags, half=3):
    """a yes/no read frame by frame, with one-frame flickers taken out (the majority of the frames around it; the loop wraps)"""
    return circular_mean(np.asarray(flags, float)[:, None], half)[:, 0] > 0.5


def circular_hold(vs, half=4):
    """keep each frame clear for its neighbours too (the biggest push nearby), then ease it (a running mean); the loop wraps"""
    n = len(vs)
    mags = np.linalg.norm(vs, axis=1) if vs.ndim == 2 else np.abs(vs)
    big = np.array([vs[max(((i + k) % n for k in range(-half, half + 1)), key=lambda j: mags[j])] for i in range(n)])
    return np.array([big[[(i + k) % n for k in range(-half, half + 1)]].mean(0) for i in range(n)])


def measure(M, sk, cfg):
    frames = M["data"]
    n = len(frames)
    np0 = len(frames[0]["props"])
    same = all(len(f["props"]) == np0 for f in frames)
    moving = [same and any(json.dumps(f["props"][k]) != json.dumps(frames[0]["props"][k]) for f in frames) for k in range(np0)]
    hold = cfg.get("hold", "both")
    feet = {"R": sk.points_of("RightFoot", "RightToeBase"), "L": sk.points_of("LeftFoot", "LeftToeBase")}
    # sitting with the legs along the floor: the calves, with the heels, lie on it (a big calf lifts the heel a touch),
    # so each leg is set on the floor by its lowest point, calf or heel, and the body rests on the seat it sits on
    legs_rest = bool(cfg.get("legs_rest"))
    share_feet = bool(cfg.get("share_feet"))
    floor_contacts = bool(cfg.get("floor_contacts"))
    knees = {"R": sk.points_of("RightUpLeg") & (np.linalg.norm(sk.bind - sk.athlete.h["RightLeg"], axis=1) < 0.08),
             "L": sk.points_of("LeftUpLeg") & (np.linalg.norm(sk.bind - sk.athlete.h["LeftLeg"], axis=1) < 0.08)}
    hands_of = {"R": np.char.find(sk.main_bone.astype(str), "RightHand") >= 0, "L": np.char.find(sk.main_bone.astype(str), "LeftHand") >= 0}
    seat = sk.points_of("Hips", "RightUpLeg", "LeftUpLeg")
    forearms = {"R": sk.points_of("RightForeArm"), "L": sk.points_of("LeftForeArm")}
    clear_box = bool(cfg.get("clear_box"))
    box_lift = np.zeros((n, 2))       # a foot in the air over a box (stepping off it) kept out of it
    shins = {"R": sk.points_of("RightLeg"), "L": sk.points_of("LeftLeg")}
    legs_all = shins["R"] | shins["L"] | sk.points_of("RightUpLeg") | sk.points_of("LeftUpLeg")
    hb = sk.athlete.h
    def along(a, b):        # 0 at joint a, 1 at joint b, for every point of the skin as it stands at rest
        d = hb[b] - hb[a]
        return ((sk.bind - hb[a]) @ d) / max(float(d @ d), 1e-9)
    shin_low = {"R": shins["R"] & (along("RightLeg", "RightFoot") > 0.5), "L": shins["L"] & (along("LeftLeg", "LeftFoot") > 0.5)}
    kneezone = {"R": (np.linalg.norm(sk.bind - hb["RightLeg"], axis=1) < 0.10) & (shins["R"] | sk.points_of("RightUpLeg")),
                "L": (np.linalg.norm(sk.bind - hb["LeftLeg"], axis=1) < 0.10) & (shins["L"] | sk.points_of("LeftUpLeg"))}
    arm_len = float(np.linalg.norm(hb["RightForeArm"] - hb["RightArm"]) + np.linalg.norm(hb["RightHand"] - hb["RightForeArm"]))
    fore_el = {"R": forearms["R"] & (along("RightForeArm", "RightHand") < 0.5), "L": forearms["L"] & (along("LeftForeArm", "LeftHand") < 0.5)}
    trace = {k_: np.full((n, 2), np.nan) for k_ in ("knee", "elbow", "hand", "foot", "sens")}
    trace.update({k_: np.full(n, np.nan) for k_ in ("head", "chest", "seat", "low", "pen")})
    trace["penbone"] = [""] * n
    trace["state"] = [""] * n
    sho = np.zeros((n, 2))            # a forearm he is propped on: the shoulder over it comes down (or up) so the elbow rests
    down = np.zeros(n)                # the body let down onto the floor it kneels, sits or lies on (metres, negative)
    knee = np.zeros((n, 2))           # a folded leg turned about its hip-to-ankle line so the knee rests on the floor
    rest = {"hands": [0.0, 0.0], "knees": [0.0, 0.0], "seat": [0.0, 0.0], "elbows": [0.0, 0.0], "head": [0.0, 0.0], "chest": [0.0, 0.0]}     # each resting part: [most above the floor, most in it] cm
    hand_pts = np.char.find(sk.main_bone.astype(str), "Hand") >= 0          # hands and fingers grip; they don't push
    # his hands against his own body (below): each hand and forearm, and the rest of him it can run into. Not its own
    # arm and shoulder, and not the other hand and forearm (hands held together are set together by the exporter)
    mbs_ = sk.main_bone.astype(str)
    own_arm = {S_: np.isin(mbs_, [n_ + "Arm", n_ + "ForeArm", n_ + "Shoulder"]) | (np.char.find(mbs_, n_ + "Hand") >= 0) for S_, n_ in (("R", "Right"), ("L", "Left"))}
    self_probe = {S_: hands_of[S_] | forearms[S_] for S_ in ("R", "L")}
    self_body = {"R": ~own_arm["R"] & ~hands_of["L"] & ~forearms["L"], "L": ~own_arm["L"] & ~hands_of["R"] & ~forearms["R"]}
    self_push = np.zeros(n)
    self_dir = {S_: np.zeros((n, 3)) for S_ in ("R", "L")}; self_amt = {S_: np.zeros(n) for S_ in ("R", "L")}; self_flat = {S_: np.zeros(n, bool) for S_ in ("R", "L")}
    # his feet against his other leg (below): each foot, and the other leg and foot
    leg_of = {S_: np.isin(mbs_, [n_ + "UpLeg", n_ + "Leg", n_ + "Foot", n_ + "ToeBase"]) for S_, n_ in (("R", "Right"), ("L", "Left"))}
    footfix = np.zeros((n, 2, 3)); footneed = np.zeros((n, 2))
    free = np.zeros((n, 2), bool)
    body = np.zeros((n, 3)); held = np.zeros((n, 3)); foot = np.zeros((n, 2)); chest = np.zeros((n, 3)); head = np.zeros(n); reach = np.zeros(n)
    handfix = {"R": np.zeros((n, 3)), "L": np.zeros((n, 3))}     # each hand onto a bar it can't reach by the bar moving alone
    regions = {"pelvis": sk.points_of("Hips", "Spine"), "upper back": sk.points_of("Spine1", "Spine2", "LeftShoulder", "RightShoulder"),
               "head": sk.points_of("Head"), "thighs": sk.points_of("LeftUpLeg", "RightUpLeg")}
    worst = {"body_in_support_cm": 0.0, "body_in_bar_cm": 0.0, "feet_off_floor_cm": 0.0, "hand_gap_cm": []}
    worst.update({"pelvis_gap_cm": None, "upper_back_gap_cm": None, "head_gap_cm": None})
    # hanging from a fixed bar (pull-ups, chin-ups): both hands hold a bar that doesn't move and the feet are well off the floor
    hang = bool(cfg.get("hang")) or all(all(w[0] >= 0 and w[1] == "fixed" for w in fr.get("wrap", [[-1, ""]] * 2)) and
                                        min(fr["joints"]["anR"][1], fr["joints"]["anL"][1]) > 0.2 for fr in frames)
    worst["hang"] = hang
    worst["plates_off_floor_cm"] = None
    # each of the app's feet (the lower of the ankle and the ball of the foot, so a heel lifting in a calf raise or a
    # pivot still counts as standing on the ball): how far above its own lowest, and how fast it moves (metres a second)
    fps = float(M.get("fps") or 30)
    ankle_low, ankle_speed, app_down = {}, {}, {}
    for S in ("R", "L"):
        # (the app's own foot, fr["app"], not his as it stands this pass: his is moved by the very settings read from this)
        j_ = 0 if S == "R" else 1
        ah = np.array([min(f["app"]["an"][j_], f["app"]["bl"][j_]) if f.get("app") else min(f["joints"]["an" + S][1], f["joints"]["bl" + S][1]) for f in frames], float)
        ankle_low[S] = ah - ah.min()
        # the app's foot is on the floor when its ankle joint is no higher than a foot standing or lying on its heel has it
        # (8.5 cm), or its ball is down with the heel up (4.5 cm). Read as heights off the floor itself, not off the foot's
        # own lowest moment: a foot resting on its heel with the toes up (a leg lying out in front of him, a Cossack's
        # straight leg) is down, though the same foot stands lower, on its ball, elsewhere in the movement
        app_down[S] = np.array([(f["app"]["an"][j_] <= 0.085 or f["app"]["bl"][j_] <= 0.045) if f.get("app") else False for f in frames]) if all(f.get("app") for f in frames) else (ankle_low[S] < 0.015)
        ankle_speed[S] = np.abs(np.roll(ah, -1) - np.roll(ah, 1)) / 2 * fps
    plate_low = np.full(n, np.nan)        # the lowest point of the held plates, as the app has them and as filmed
    app_low = np.full(n, np.nan)
    # what the app's own figure has down on the floor, read once for the whole movement so nothing flickers from frame to frame
    apps = [fr_.get("app") for fr_ in frames]
    have_app = all(apps)
    floor_up = np.zeros(n)            # the body up out of the floor (eased over a few frames only: nothing nearby is held up for it)
    if have_app:
        Ap, Ac, Ah = (np.array([a_[k_] for a_ in apps], float) for k_ in ("p", "c", "head"))
        KN, AN, EL = (np.array([a_[k_] for a_ in apps], float) for k_ in ("kn", "an", "el"))
        seated_a = steady(Ap < SEAT_DOWN)
        # lying: the trunk low and level (kneeling folded over his knees, a child's pose, his hips are well above his knees)
        lying_a = steady((Ac < 0.22) & (Ap < 0.26) & (Ap - KN.min(1) < 0.127))
        # a leg is down on the floor: its knee joint near it; or, up on his knees, the shin lying along the floor with the knee
        # a little off it (the app's figure lifts a knee as its hips rise, a man's stays down); or the leg lying under him
        # (a knee is knelt on only when it is bent: a straight leg with its knee near the floor, lying on his side or in
        # a low plank, is a leg lying along the floor, and its knee is nothing to set down)
        bent_a = np.stack([steady(np.array([np.linalg.norm(np.array(f_["joints"]["hp" + S]) - np.array(f_["joints"]["an" + S])) /
                                            (np.linalg.norm(np.array(f_["joints"]["hp" + S]) - np.array(f_["joints"]["kn" + S])) +
                                             np.linalg.norm(np.array(f_["joints"]["kn" + S]) - np.array(f_["joints"]["an" + S]))) for f_ in frames]) < 0.975)
                           for S in ("R", "L")], 1)
        flat_a = np.stack([steady((KN[:, j] < 0.17) & (AN[:, j] < 0.11) & (Ap - KN[:, j] > 0.2)) for j in range(2)], 1) & bent_a
        low_a = seated_a | lying_a
        rest_a = np.stack([steady((~low_a & (KN[:, j] < KNEE_DOWN) & bent_a[:, j]) | flat_a[:, j] | (low_a & (KN[:, j] < KNEE_LYING) & (AN[:, j] < 0.09))) for j in range(2)], 1) & (not legs_rest) & (not cfg.get("hover_knees"))   # ("hover_knees": a crawl with the knees an inch off the floor: never knelt on)
        # a knee the app brings down to the floor and lifts again (a get-up, a lunge to the floor) is on the floor at the
        # app's lowest and comes up off it as the app's does; held down while the app's lifts, the hips would be dragged
        # down after it. (Up on his knees with the shins along the floor, or the leg lying under him, it stays down)
        knmin = KN.min(0)
        # (up on his knees the app's knee joints sit anywhere up to 10 cm off the floor and are down all the same; over
        # that, one is being lifted to swing the leg across, and his comes up by as much)
        kn_want = np.where(low_a[:, None], 0.0, np.where(flat_a, np.maximum(0.0, KN - KNEE_DOWN), np.maximum(0.0, KN - knmin[None, :])))
        # how far each knee moves up (+) or down as its leg turns about the line from hip to ankle, in metres a radian
        # (nothing at the bottom of that turn: a knee straight under the hip). The more it moves, the more of the job of
        # setting the knee on the floor goes to turning the leg (wt 1), the less to raising or lowering the hips (wt 0)
        dz_a = np.zeros((n, 2)); ratio = np.zeros((n, 2))
        for i_, fr_ in enumerate(frames):
            for j, S in enumerate(("R", "L")):
                hp_, kn_, an_ = (np.array(fr_["joints"][k_ + S], float) for k_ in ("hp", "kn", "an"))
                ax = (an_ - hp_) / max(float(np.linalg.norm(an_ - hp_)), 1e-9)
                r_ = (kn_ - hp_) - ax * np.dot(kn_ - hp_, ax)
                dz_a[i_, j] = float(np.cross(ax, r_)[1])
                rho_ = float(np.linalg.norm(r_))
                # (a straight leg has no knee out to the side to turn: under 6 cm out, the turn is given nothing to do)
                ratio[i_, j] = abs(dz_a[i_, j]) / max(rho_, 1e-6) * float(np.clip((rho_ - 0.06) / 0.06, 0, 1))
        # (a turn that mostly swings the knee sideways is no way to set it down: under 0.3 m up for each metre swung the
        # hips do the job, over 0.5 the turn does, between the two they share it)
        rs_ = circular_mean(ratio, 4)
        u_ = np.clip((rs_ - 0.3) / 0.2, 0, 1)
        wt_a = u_ * u_ * (3 - 2 * u_) * rest_a
        # (what the hips can't do, because the other knee is already down, the turn does, down to a weak 0.1)
        u_ = np.clip((rs_ - 0.1) / 0.2, 0, 1)
        wk_a = u_ * u_ * (3 - 2 * u_) * rest_a
        pmin = float(Ap[seated_a | lying_a].min()) if (seated_a | lying_a).any() else 0.0
        cmin = float(Ac[lying_a].min()) if lying_a.any() else 0.0
        hmin = float(Ah.min()); head_floor = hmin < HEAD_DOWN         # he lies with his head on the floor at some point
        elmin = EL.min(0)                                                # each elbow's lowest: under 6 cm, he props on that forearm
    head0 = []
    for i, fr in enumerate(frames):
        P, V = sk.pose(fr, wrap=False)        # the hands are left out of every measure here, so the fingers needn't close
        grip = {s: (P[s + "Hand"][1] + P[s + "HandMiddle1"][1]) / 2 for s in ("Right", "Left")}
        hands = hand_pts.copy()
        for g in grip.values():
            hands |= np.linalg.norm(V - g, axis=1) < 0.06
        trunk = ~hands & ~feet["R"] & ~feet["L"]
        props = fr["props"] if same else []
        # held pieces sit where Blender puts them: the bar lying in the athlete's hands (retarget.py held_shift)
        def shifted(pr):
            t = pr.get("tube") or pr.get("cone")
            pos = B(t[:3]) if t else B((pr["box"] if "box" in pr else pr["ball"])[:3])     # a medicine ball moves too
            d = RT.A2B.T @ sk.athlete.held_shift(P, fr, pos, hold)
            q = json.loads(json.dumps(pr))
            for key in ("tube", "cone", "box", "ball"):
                if key in q:
                    q[key][:3] = (np.array(q[key][:3]) + d).tolist()
                    if key in ("tube", "cone"):
                        q[key][3:6] = (np.array(q[key][3:6]) + d).tolist()
            return q
        lows = [min(pr["tube"][1], pr["tube"][4]) - pr["r"] for k, pr in enumerate(props) if moving[k] and "tube" in pr and pr.get("ink") == "plate"]
        props = [shifted(pr) if moving[k] else pr for k, pr in enumerate(props)]
        if lows:
            app_low[i] = min(lows) - fr["handShift"][1]
            plate_low[i] = min(min(pr["tube"][1], pr["tube"][4]) - pr["r"] for k, pr in enumerate(props) if moving[k] and "tube" in pr and pr.get("ink") == "plate")
        # the body on what it lies on: pads, benches (anything that doesn't move), pushed out through their upper faces only
        best = (0.0, None)
        for k, pr in enumerate(props):
            if moving[k] or pr.get("ink") in ("hot",) or "ring" in pr or "ball" in pr:
                continue
            dep, d = box_push(V[trunk], pr) if "box" in pr else tube_push(V[trunk], pr)
            if d is None:
                continue
            worst["body_in_support_cm"] = max(worst["body_in_support_cm"], dep * 100)
            give = GIVE["soft"] if pr.get("ink") == "soft" else 0.0
            if d[2] >= 0.3 and dep - give > best[0]:
                best = (dep - give, d)
        if best[1] is not None:
            body[i] = best[1] * best[0]
        # lying on a bench: the seat and the upper back each rest on its top (the athlete is thicker than the app's figure,
        # and his back is shaped differently, so one lift can't do both), and the back of the head rests on it too
        gaps = {}
        # only lying face up: face down on a pad (a chest-supported row, a back extension) the plain push above is right
        Jn = {k_: np.array(v_, float) for k_, v_ in fr["joints"].items()}
        face_up = -np.cross(Jn["shR"] - Jn["shL"], Jn["c"] - Jn["p"])[1] > 0.5 * np.linalg.norm(Jn["shR"] - Jn["shL"]) * np.linalg.norm(Jn["c"] - Jn["p"])
        for k, pr in enumerate(props if face_up else []):
            if moving[k] or "box" not in pr or pr.get("ink") == "hot":
                continue
            c_, Rz, half = box_of(pr)
            loc = (V - c_) @ Rz
            over = (np.abs(loc[:, 0]) < half[0] - 0.01) & (np.abs(loc[:, 1]) < half[1] - 0.01)
            th = regions["thighs"]
            if th.any():
                gaps["thigh_depth"] = max(gaps.get("thigh_depth", 0.0), float(box_depth(loc[th], half, edge_radius(pr)).max()))
            for name, m in regions.items():
                if name == "thighs":
                    continue
                sel = m & over
                if sel.sum() > 5:
                    g = float(loc[sel, 2].min() - half[2])
                    if -0.05 < g < (0.15 if name == "head" else 0.08):
                        target = -GIVE["soft"] / 2 if pr.get("ink") == "soft" else 0.0
                        gaps[name] = (g, target)
        if "pelvis" in gaps and "upper back" in gaps:
            gp, tp = gaps["pelvis"]; gu, tu = gaps["upper back"]
            seat = tp - gp
            extra = gaps.get("thigh_depth", 0.0) - 0.015          # the backs of the thighs may sink 1.5 cm into the pad's end, no more
            if extra > 0:
                seat += extra
            body[i] = np.array([0, 0, seat])                      # the seat onto the bench (replaces the push above)
            chest[i] = np.array([0, 0, (tu - gu) - seat])         # then the upper back down (or up) onto it
            worst["pelvis_gap_cm"] = max(worst["pelvis_gap_cm"] or -9, gp * 100)
            worst["upper_back_gap_cm"] = max(worst["upper_back_gap_cm"] or -9, gu * 100)
        if "head" in gaps:
            gh, th = gaps["head"]
            worst["head_gap_cm"] = max(worst["head_gap_cm"] or -9, gh * 100)
            if abs(gh - th) > 0.003:
                head[i] = head_turn(sk, fr, regions["head"], gh - th)
        # the head clear of any bar it passes. Hanging (the face passing a pull-up bar): the body hangs a little further back
        # from the bar, the arms reaching forward to it, as a lifter's does; otherwise (a bar overhead) the head tips back a little
        for k, pr in enumerate(props):
            if "tube" not in pr or pr["r"] > 0.035 or pr.get("ink") == "plate":
                continue
            clear = float(tube_clear(V[regions["head"]], pr).min())
            worst["head_into_bar_cm"] = max(worst.get("head_into_bar_cm", 0.0), max(0.0, -clear) * 100)
            if clear < HEAD_CLEAR:
                if hang:
                    reach[i] = max(reach[i], HEAD_CLEAR - clear + 0.003)
                else:
                    head[i] = head_clear_turn(sk, fr, regions["head"], pr)
        # a bar in both hands: clear of the chest, the traps, the thighs
        if hold == "both":
            core = P["Spine2"][1]
            bestb = (0.0, None)
            for k, pr in enumerate(props):
                if not moving[k] or "tube" not in pr:
                    continue
                dep, d = tube_push(V[trunk], pr)
                if d is None:
                    continue
                worst["body_in_bar_cm"] = max(worst["body_in_bar_cm"], dep * 100)
                # away from the body: from the upper back / chest's middle out through the bar, square to the bar
                t = pr["tube"]; a, z = B(t[:3]), B(t[3:6]); u = (z - a) / np.linalg.norm(z - a)
                e = (a - core) - u * np.dot(a - core, u); e /= max(np.linalg.norm(e), 1e-9)
                rel = V[trunk] - a; w = rel - np.outer(rel @ u, u); s_ = rel @ u
                inside = (s_ > 0) & (s_ < np.linalg.norm(z - a)) & (np.linalg.norm(w, axis=1) < pr["r"])
                we = w[inside] @ e
                need = float((we + np.sqrt(np.maximum(pr["r"] ** 2 - (w[inside] ** 2).sum(1) + we ** 2, 0))).max())
                if need - GIVE["held"] > bestb[0]:
                    bestb = (need - GIVE["held"], e)
            if bestb[1] is not None:
                held[i] = bestb[1] * bestb[0]
        # hands on what they hold: how far the bar (where it's filmed) is from its place in each hand. A bar in both hands
        # moves as one piece, so if the athlete's hands are closer together or wider than the bar allows (a trap bar's
        # handles), each hand goes the rest of the way to it (the arms find their own angle)
        hs = sk.athlete.hand_shifts(P, fr)
        if hs:
            common = (np.mean([v for v, _, _ in hs.values()], 0) if hang else None)
            for s, (v, mode, k) in hs.items():
                if mode == "fixed" and not hang:
                    continue
                sh = common if hang else sk.athlete.held_shift(P, fr, B(fr["props"][k]["tube"][:3]), hold)
                if hold == "both" and len(hs) == 2:
                    handfix[s[0]][i] = -(v - sh)
                if not hang:
                    worst["hand_gap_cm"].append(float(np.linalg.norm(v - sh)) * 100)
        # dumbbells, one in each hand (or one hand only): each hand takes its own piece clear of the body (a thigh, the
        # hip), as far as the piece is in, less the skin's give; the arm finds its own angle
        if hold == "each":
            hand_at = {S_: P[("Right" if S_ == "R" else "Left") + "Hand"][1] for S_ in ("R", "L")}
            outs = {"R": (0.0, None), "L": (0.0, None)}
            lift_need = {}
            for k, pr in enumerate(props):
                if not moving[k] or "tube" not in pr:
                    continue
                t_ = pr["tube"]; a_, z_ = B(t_[:3]), B(t_[3:6]); mid = (a_ + z_) / 2
                S_ = min(hand_at, key=lambda q: np.linalg.norm(hand_at[q] - mid))
                if cfg.get("on_thigh"):
                    # a weight resting on his thigh ("on_thigh" in exercises.json): the app's thin figure has the fist on its
                    # thigh line, which is the middle of his. It comes straight up until every piece of it sits on top of
                    # the leg under it (the skin gives 4 mm), the hand with it. Read from the leg's skin over the piece's
                    # whole footprint, so a piece buried right inside the thigh is seen too (no skin is inside the piece then)
                    u_ = (z_ - a_) / np.linalg.norm(z_ - a_); Ln = float(np.linalg.norm(z_ - a_))
                    rel = V[legs_all] - a_; s__ = rel @ u_
                    w_ = rel - np.outer(s__, u_)
                    wh = np.hypot(w_[:, 0], w_[:, 1]) if abs(u_[2]) > 0.7 else np.linalg.norm(w_ - np.outer(w_[:, 2], [0, 0, 1.0]), axis=1)
                    r_ = max(pr["r"], 0.033)      # (the handle in his fist: his fingers go round under it, 2 cm of them)
                    over = (s__ > -0.004) & (s__ < Ln + 0.004) & (wh < r_) & (w_[:, 2] > -0.16)
                    if over.any():
                        need = float((w_[over, 2] + np.sqrt(np.maximum(r_ ** 2 - wh[over] ** 2, 0))).max())
                        worst["body_in_bar_cm"] = max(worst["body_in_bar_cm"], need * 100)
                        lift_need[S_] = max(lift_need[S_], need - GIVE["held"]) if S_ in lift_need else need - GIVE["held"]
                    continue
                dep, d = tube_push(V[trunk], pr)
                if d is None:
                    continue
                worst["body_in_bar_cm"] = max(worst["body_in_bar_cm"], dep * 100)
                if dep - GIVE["held"] > outs[S_][0]:
                    outs[S_] = (dep - GIVE["held"], -d)                     # straight out, the way it went in
            for S_, (amt, d) in outs.items():
                if d is not None:
                    handfix[S_][i] = handfix[S_][i] + d * amt
            for S_, need in lift_need.items():       # (up when it is in the leg, and back down onto it when it has come too far)
                if abs(need) > 0.002:
                    handfix[S_][i] = handfix[S_][i] + np.array([0, 0, need])
        # HIS HANDS AGAINST HIS OWN BODY. The app's figure is thin: a hand it rests on a thigh, a hip or its chest, or
        # swings past its back or its head, is inside a thicker man's. Each hand (and forearm) comes out of the part it
        # is in, straight away from that part's middle line (so a hand deep in a thigh comes out of the side it is on,
        # not the nearest side), until it rests on him (the skin gives 6 mm). A point on the forearm moves less than
        # the hand does, so the hand goes further for it. A hand planted on the floor slides along it; a hand on a bar
        # in both hands or on a post stays where that puts it. Read on his own skin, every frame, every pass
        Nn_ = None
        if not hang and not cfg.get("hands_through"):
            fixed_ = {s_[0] for s_ in (hs or {})} if hold == "both" else set()
            sup_ = fr.get("sup") or [[0, 0], [0, 0]]
            post_ = fr.get("post") or [0, 0]
            for j_, S_ in enumerate(("R", "L")):
                if S_ in fixed_ or post_[j_] > 0.5:
                    continue
                pm_ = self_probe[S_]
                Pp = V[pm_]; is_hand_ = hands_of[S_][pm_]
                c_ = Pp.mean(0); rad_ = float(np.linalg.norm(Pp - c_, axis=1).max())
                cand = np.where(self_body[S_] & (np.linalg.norm(V - c_, axis=1) < rad_ + 0.12))[0]
                if not len(cand):
                    continue
                if Nn_ is None:
                    Nn_ = vertex_normals(V, sk.tri)
                dep_, near_ = inside_depth(Pp, V, cand, Nn_, 0.12)
                if dep_.max() > worst.get("hand_in_body_cm", 0.0) / 100:
                    worst["hand_in_body_cm"] = float(dep_.max()) * 100
                dep_ = dep_ - SELF_GIVE
                if dep_.max() <= 0:
                    continue
                side_ = "Right" if S_ == "R" else "Left"
                wr_, el_ = P[side_ + "Hand"][1], P[side_ + "ForeArm"][1]
                ax_ = wr_ - el_
                frac_ = np.where(is_hand_, 1.0, np.clip(((Pp - el_) @ ax_) / max(float(ax_ @ ax_), 1e-9), 0.35, 1.0))
                need_ = dep_ / frac_
                k_ = int(need_.argmax())
                bone_ = mbs_[near_[k_]]
                ref_ = Pp[is_hand_ == is_hand_[k_]].mean(0)
                d_ = None
                if is_hand_[k_] and bone_ not in TRUNK_BONES and bone_ != "Head" and sup_[j_][0] <= 0.5:
                    d_ = out_towards(P, bone_, ref_, el_)          # a hand in a leg, a foot or his other arm: out of the side his arm comes from
                if d_ is None:
                    d_ = away_from(P, V, bone_, ref_, regions["head"])   # his trunk or head (or a forearm): straight away from its middle
                if d_ is None:
                    d_ = Nn_[near_[k_]]
                self_dir[S_][i] = d_; self_amt[S_][i] = float(need_[k_]); self_flat[S_][i] = sup_[j_][0] > 0.5
                self_push[i] = max(self_push[i], float(need_[k_]))
        # HIS FEET AGAINST HIS OTHER LEG. His feet are bigger than the app figure's: two feet the app sets close together
        # (a pivot, feet passing as he changes sides) run into each other, or a foot into the other shin. Each foot moves
        # away from the other leg's middle line, half the way each when it is foot against foot; a foot on the floor
        # slides along it (and by one amount for the whole time it stands, set after the frames are read: it never skates)
        # (sitting or lying, a foot tucked under the other thigh or lying against the other shin is where it belongs: the
        # legs rest on each other there, and the rule is for feet he stands or steps on)
        if not hang and not cfg.get("feet_through") and not (have_app and (seated_a[i] or lying_a[i])):
            for j_, S_ in enumerate(("R", "L")):
                O_ = "L" if S_ == "R" else "R"
                Pf = V[feet[S_]]
                c_ = Pf.mean(0); rad_ = float(np.linalg.norm(Pf - c_, axis=1).max())
                cand = np.where(leg_of[O_] & (np.linalg.norm(V - c_, axis=1) < rad_ + 0.08))[0]
                if not len(cand):
                    continue
                if Nn_ is None:
                    Nn_ = vertex_normals(V, sk.tri)
                dep_, near_ = inside_depth(Pf, V, cand, Nn_, 0.08)
                if dep_.max() > worst.get("foot_in_leg_cm", 0.0) / 100:
                    worst["foot_in_leg_cm"] = float(dep_.max()) * 100
                dep_ = dep_ - 0.008
                if dep_.max() <= 0:
                    continue
                k_ = int(dep_.argmax())
                bone_ = mbs_[near_[k_]]
                # apart sideways, along the line through his hips: the way a stance widens. Each foot to the side of the
                # other leg it is already on (its own side when one is right on top of the other)
                flat_ = np.array([1.0, 1.0, 0.0]) if (app_down[S_][i] or (have_app and bool(rest_a[i, j_]))) else np.ones(3)
                foot2_ = "Foot" in bone_ or "ToeBase" in bone_
                # apart along the line from the other foot's middle (or the point of the shin it is in) to this foot's middle;
                # one right on top of the other: sideways, along the line through his hips, each to its own side
                lat_ = (c_ - (V[feet[O_]].mean(0) if foot2_ else V[near_[k_]])) * flat_
                if np.linalg.norm(lat_) < 0.02:
                    lat_ = (P["RightUpLeg"][1] - P["LeftUpLeg"][1]) * flat_ * (1.0 if S_ == "R" else -1.0)
                if np.linalg.norm(lat_) < 0.02:
                    continue
                lat_ = lat_ / np.linalg.norm(lat_)
                amt_ = float(dep_[k_]) * (0.5 if foot2_ else 1.0)
                footfix[i, j_] = 0.8 * lat_ * amt_
                footneed[i, j_] = amt_
        # THE FLOOR. What rests on it is read from the app's own figure (fr["app"]: how high its joints are; fr["sup"]:
        # which hands are down), and each part of him answers to its own control, so one part's fit never lifts another off:
        #   a kneeling leg         the knee and the upper half of the shin: the body (up or down); the lower half and the foot: that foot
        #   a leg lying on the floor (sitting or lying): the lower leg and its foot: that foot (a calf gives 8 mm);
        #                          a bent knee out to the side: the leg turned about its hip-to-ankle line; the seat: the body
        #   a hand down            that hand (export_motion.mjs keeps it at the app's height and brings the shoulder down over it)
        #   everything else        the body comes up out of the floor
        rests = best[1] is not None or "pelvis" in gaps or hang      # held up by something else: a pad, a bench, a bar
        app = fr.get("app") or None
        sup = fr.get("sup") or [[0, 0], [0, 0]]
        seated, lying = (bool(seated_a[i]), bool(lying_a[i])) if have_app else (False, False)
        leg_rest = [bool(rest_a[i, j]) for j in range(2)] if have_app else [False, False]
        # a roll ("roll" in exercises.json): with neither foot down he is on his back, somewhere between his seat and his
        # shoulder blades, and whatever part of him is lowest rests on the floor (below). Nothing is sat, lain or knelt on
        rolling = bool(cfg.get("roll")) and have_app and not rests and not (app_down["R"][i] or app_down["L"][i])
        if rolling:
            seated = lying = False
            leg_rest = [False, False]
        kneeling = [leg_rest[j] and not seated and not lying for j in range(2)]
        wt = [float(wt_a[i, j]) for j in range(2)] if have_app else [0.0, 0.0]
        wk = [float(wk_a[i, j]) for j in range(2)] if have_app else [0.0, 0.0]
        dz = [float(dz_a[i, j]) for j in range(2)] if have_app else [0.0, 0.0]
        propped = [have_app and sup[j][0] > 0.5 and elmin[j] < 0.06 and app["el"][j] < elmin[j] + 0.05 for j in range(2)]
        head_rests = bool(app) and (lying or seated) and not rests
        footreg, managed = {}, np.zeros(len(V), bool)
        for j, S in enumerate(("R", "L")):
            m = feet[S] | shin_low[S]          # the ankle end of a shin goes where its foot goes, always
            if (leg_rest[j] and not kneeling[j]) or seated or lying:
                m = m | (shins[S] & ~kneezone[S])      # (sitting or lying, a leg lifting off the floor or landing on it too)
            if leg_rest[j]:
                managed |= kneezone[S]             # a knee that is down is set there by its own rule (below)
            footreg[S] = m
            managed |= m
            managed |= hands_of[S]                 # a hand never lifts the body: it comes up out of the floor itself (below)
            if propped[j]:
                managed |= forearms[S]
        if head_rests:
            managed |= regions["head"]             # the head never lifts the body either: it tips (below)
        upper = regions["upper back"]
        wc = float(np.clip(1.0 - (app["c"] - cmin - 0.005) / 0.03, 0, 1)) if (lying and not rests) else 0.0    # lying flat: 1; the chest coming up off the floor: 0
        if wc > 0:
            managed |= upper                       # lying flat: the hips set the body's height, the chest comes down (or up) by itself
        not_feet = ~feet["R"] & ~feet["L"]
        worst["body_in_floor_cm"] = max(worst.get("body_in_floor_cm", 0.0), max(0.0, -(float(V[not_feet, 2].min()) + body[i][2])) * 100)
        low_body = float(V[not_feet if legs_rest else ~managed, 2].min()) + body[i][2]
        if legs_rest:   # the lower legs are set on the floor with the feet (below); the body sits on the rest of him
            low_body = float(V[not_feet & ~shins["R"] & ~shins["L"], 2].min()) + body[i][2]
            if low_body > 0.002:        # sitting, not hovering: the seat comes down onto the floor
                body[i] = body[i] + np.array([0, 0, -low_body])
                low_body = 0.0
        body_rests = (seated or lying) and not legs_rest
        floor_rests = body_rests or (any(kneeling) and not legs_rest)
        if rolling:
            g_ = float(V[:, 2].min()) + body[i][2]
            if abs(g_) > 0.002:
                down[i] = -g_
            low_body = 0.0
        elif low_body < 0 and not rests:
            floor_up[i] = -low_body
            low_body = 0.0
        elif body_rests and not rests:
            # sitting or lying: the seat on the floor, and off it by as much as the app's hips are off theirs
            # (lying, he is simply on the floor: on his side his hips' middle is higher than on his back, and nothing has lifted)
            g_ = low_body - (0.0 if lying else max(0.0, app["p"] - pmin))
            if abs(g_) > 0.002:
                down[i] = -g_
            low_body = 0.0
        # kneeling: each knee that can't be set down by turning its leg is set down by the hips, up or down
        kn_gap = {j: float(V[kneezone[S], 2].min()) + body[i][2] - float(kn_want[i, j]) for j, S in enumerate(("R", "L")) if kneeling[j]}
        if kn_gap and not rests and not legs_rest:
            # (the knee in the floor the most comes up out of it; with none in it, the hips come down until the nearest touches)
            up_ = max((1.0 - wt[j]) * (-kn_gap[j] - FLOOR_GIVE) for j in kn_gap)
            # (a knee that can be turned is turned back up out of the floor as the hips come down for one that can't)
            dn_ = max((1.0 - wt[j]) * kn_gap[j] for j in kn_gap)
            if up_ > 0:
                floor_up[i] = max(floor_up[i], up_)
            elif dn_ > 0.002 and floor_up[i] == 0.0:
                down[i] = -dn_
        moved = float(body[i][2] + down[i] + floor_up[i])         # how far the body goes up or down this pass
        trace["state"][i] = ("S" if seated else "") + ("L" if lying else "") + "".join("K" if kneeling[j] else ("r" if leg_rest[j] else "-") for j in range(2)) + "".join(str(int(round(wt[j] * 9))) for j in range(2))
        trace["low"][i] = low_body; trace["sens"][i] = dz
        k_ = int(V[not_feet, 2].argmin()); trace["pen"][i] = float(V[not_feet, 2].min()) + moved
        trace["penbone"][i] = str(sk.main_bone[np.where(not_feet)[0][k_]])
        trace["seat"][i] = float(V[seat, 2].min()) + moved
        if lying and not rests:
            gu = float(V[upper, 2].min()) + moved
            trace["chest"][i] = gu
            if app["c"] - cmin < 0.005:
                rest["chest"] = [max(rest["chest"][0], gu * 100), max(rest["chest"][1], -gu * 100)]
            if wc > 0 and (gu > 0.004 or gu < -0.004):
                chest[i] = chest[i] + np.array([0, 0, -gu * wc])
        if head_rests:
            gh = float(V[regions["head"], 2].min()) + moved
            trace["head"][i] = gh
            lift = app["head"] - hmin
            if head_floor and lift < 0.003:
                rest["head"] = [max(rest["head"][0], gh * 100), max(rest["head"][1], -gh * 100)]
                head0.append(gh)
            # his head rests where the app's does, and comes up off the floor as the app's does. Lying flat it sits
            # higher than the app figure's (he is thick across the back), so it tips back to rest; that tip eases out
            # over the first 12 cm the head rises, by which time it is carried as the app carries it
            g0 = HEAD0.get(M.get("id"), 0.0)
            want = lift * (1.0 + g0 / 0.12) if (head_floor and lift < 0.12) else None
            if want is not None and abs(gh - want) > 0.004:
                head[i] = head_turn(sk, fr, regions["head"], gh - want)
            elif want is None and gh < -0.004:
                head[i] = head_turn(sk, fr, regions["head"], gh)
        if DEBUG and i in DEBUG:
            print("frame", i, "seated", seated, "lying", lying, "leg_rest", leg_rest, "kneeling", kneeling, "sup", sup, "rests", rests, "low_body", round(low_body, 4),
                  "lowest unmanaged", sk.main_bone[np.where(~managed)[0][V[~managed, 2].argmin()]], "down", round(down[i], 4), "body", body[i].round(4).tolist(), "app", app)
        if body_rests and not rests:
            gs_ = (float(V[~managed & seat, 2].min()) if seated else float(V[~managed, 2].min())) + moved - (0.0 if lying else max(0.0, app["p"] - pmin))
            rest["seat"] = [max(rest["seat"][0], gs_ * 100), max(rest["seat"][1], -gs_ * 100)]
        # each sole on the ground it stands on: the floor, or the top of a box under it. The feet are where the app's leg
        # solver reaches for, so each foot is set on the ground by itself. When every foot on the ground floats (the app's
        # feet sit a little high for the athlete) and nothing else holds him up, the body comes down by the smallest gap
        # too, so the legs keep the app's bend instead of straightening (or bending) to suit. A foot is on the ground when
        # it is near it and the app has it standing: at its lowest, or still; a foot swinging past the floor is left alone
        planted = {}
        free_now = free[i]
        for j, S in enumerate(("R", "L")):
            pts = V[feet[S]]
            low = pts[:, 2].min()
            if legs_rest:   # a calf is soft: it may press 8 mm into the floor (the check allows 10) so the heel comes down too
                low = min(low, float(V[shins[S], 2].min()) + CALF_GIVE)
            else:   # the foot is set by the lowest of the foot and the shin that goes with it (a calf lying on the floor gives 8 mm)
                low = min(low, float(V[footreg[S] & shins[S], 2].min()) + (CALF_GIVE if (leg_rest[j] and not kneeling[j]) else 0.0))
            ground = 0.0
            xy = pts[pts[:, 2].argmin()]
            for k, pr in enumerate(props):
                if moving[k] or "box" not in pr:
                    continue
                c, Rz, half = box_of(pr)
                loc = (xy - c) @ Rz
                top = c[2] + half[2]
                if abs(loc[0]) < half[0] and abs(loc[1]) < half[1] and abs(low - top) < 0.06:
                    ground = top
            # (standing is read from the app's foot, never from where his own has been put: a foot the app holds still
            # in the air, its toes hanging near the floor, is in the air; on a box, still is standing; a landing foot never goes in)
            standing = bool(app_down[S][i]) or (ground > 0 and ankle_speed[S][i] < 0.06) or low < ground - 0.003
            if DEBUG and i in DEBUG:
                print("frame", i, "foot", S, "low", round(float(low), 4), "ground", ground, "ankle_low", round(float(ankle_low[S][i]), 4), "speed", round(float(ankle_speed[S][i]), 3), "standing", bool(standing), "leg_rest", leg_rest[j])
            if (abs(low - ground) < 0.04 and standing) or (leg_rest[j] and abs(low - ground) < 0.2):
                worst["feet_off_floor_cm"] = max(worst["feet_off_floor_cm"], abs(low - ground) * 100)
                planted[j] = low - ground
        drop = 0.0
        if planted and not rests and not floor_rests:
            gs = list(planted.values())
            if all(g > 0 for g in gs):
                drop = min(min(gs), max(low_body, 0.0))                # never down into the floor
                if share_feet and len(gs) == 2:
                    # both feet high by different amounts (a throw's stance): the body comes down by their average, so
                    # each leg makes up half the difference instead of one leg straightening for all of it
                    drop = min(float(np.mean(gs)), max(low_body, 0.0))
            elif all(g < 0 for g in gs):
                drop = max(gs)                                          # every foot sinking (a landing): the body comes up
        for j in range(2):
            free_now[j] = j not in planted
            if j in planted:
                trace["foot"][i, j] = planted[j]
        if clear_box:
            # stepping off a box, the trailing foot drops while its heel is still over the box: it comes up out of the
            # box's top instead of going into it (a foot in the air only; a foot standing on the box is set on it above)
            for j, S in enumerate(("R", "L")):
                if j in planted:
                    continue
                pts = V[feet[S]]
                for k, pr in enumerate(props):
                    if moving[k] or "box" not in pr:
                        continue
                    c, Rz, half = box_of(pr)
                    loc = (pts - c) @ Rz
                    ins = (np.abs(loc) < half).all(1)
                    if ins.any():
                        # the box's top is held to the floor's standard: a sole may be up to 8 mm in (the check allows 10)
                        box_lift[i, j] = max(box_lift[i, j], float((c[2] + half[2] - pts[ins, 2]).max()) - 0.008)
        for j, g in planted.items():
            # a sole may press 6 mm into the rubber floor (the check allows 10): a sinking foot comes up only past that
            foot[i, j] = -g if (g > 0 or legs_rest) else -min(0.0, g + FLOOR_GIVE)
        if abs(drop) > 0.001:
            body[i] = body[i] + np.array([0, 0, -drop])
        # a hand the app has down on the floor (or a box): its skin onto it. What's measured here is what the fit leaves
        # (the thickness of his hand); at full reach the hand can't come down by itself, so the body comes down to it
        reach_down = 0.0
        for j, S in enumerate(("R", "L")):
            wf = sup[j][0]
            if wf < 0.5:
                # a hand the app doesn't have down, passing through the floor: it comes up out of it (never the body for it)
                lowh = float(V[hands_of[S], 2].min())
                if lowh < -HAND_GIVE and not legs_rest:
                    handfix[S][i] = handfix[S][i] + np.array([0, 0, -(lowh + HAND_GIVE)])
                continue
            m = hands_of[S] | (forearms[S] & ~fore_el[S]) if propped[j] else hands_of[S]
            if propped[j]:
                # propped on a forearm: the elbow's end of it rests too, by the shoulder over it coming down (or up); as
                # the app's elbow comes up off the floor, his comes up by as much
                want = app["el"][j] - elmin[j]
                ge = float(V[fore_el[S], 2].min()) + moved - want
                trace["elbow"][i, j] = ge
                if want < 0.003:
                    rest["elbows"] = [max(rest["elbows"][0], ge * 100), max(rest["elbows"][1], -ge * 100)]
                if ge > 0.004 or ge < -0.004:
                    sho[i, j] = ge * float(np.clip(sup[j][1] / 0.6, 0, 1))     # (the shoulder only answers as far as the arm holds him up)
            pts = V[m]
            lowh = float(pts[:, 2].min()); ground = 0.0
            xy = pts[pts[:, 2].argmin()]
            for k, pr in enumerate(props):
                if moving[k] or "box" not in pr:
                    continue
                c, Rz, half = box_of(pr)
                loc = (xy - c) @ Rz
                top = c[2] + half[2]
                if abs(loc[0]) < half[0] + 0.03 and abs(loc[1]) < half[1] + 0.03 and abs(lowh - top) < 0.12:
                    ground = top
            g = lowh - ground
            trace["hand"][i, j] = g
            if wf > 0.9:
                rest["hands"] = [max(rest["hands"][0], g * 100), max(rest["hands"][1], -g * 100)]
            S_ = "Right" if S == "R" else "Left"
            reach_now = float(np.linalg.norm(P[S_ + "Hand"][1] - P[S_ + "Arm"][1]))
            at_reach = reach_now > arm_len * 0.992
            if g > 0.003 and at_reach and not rests and not floor_rests and sup[j][1] < 0.5:
                reach_down = max(reach_down, g)
            elif sup[j][1] >= 0.5 or not (g > 0 and at_reach):     # (an arm that holds him up: the shoulder comes down with the hand)
                handfix[S][i] = handfix[S][i] + np.array([0, 0, wf * (-g if g > 0 else -min(0.0, g + HAND_GIVE))])
        # (a hand landing or lifting: between down and not down the same rule, by how firmly it is down, so nothing steps)
        for j, S in enumerate(("R", "L")):
            wf = sup[j][0]
            if 0.05 < wf < 0.5:
                lowh = float(V[hands_of[S], 2].min())
                if lowh > 0.003:
                    u_ = (wf - 0.05) / 0.45
                    handfix[S][i] = handfix[S][i] + np.array([0, 0, -lowh * wf * u_ * u_ * (3 - 2 * u_)])
        if reach_down > 0:
            down[i] = min(down[i], -reach_down)
        # a bent leg lying on the floor with its knee out to the side (90/90, cross-legged, a get-up): the leg turns about the
        # line from hip to ankle until the knee rests on the floor instead of hanging over it or sinking into it
        for j, S in enumerate(("R", "L")):
            if not leg_rest[j]:
                continue
            g = float(V[kneezone[S], 2].min()) + moved - float(kn_want[i, j])
            trace["knee"][i, j] = g
            if kn_want[i, j] < 0.003 and (kneeling[j] or wk[j] > 0.5):      # (a straight leg lying on the floor: the back of the knee is a hollow, off the floor)
                rest["knees"] = [max(rest["knees"][0], g * 100), max(rest["knees"][1], -g * 100)]
            if wk[j] > 0 and abs(dz[j]) > 0.02 and (g > 0.003 or g < -FLOOR_GIVE):
                knee[i, j] = float(np.clip(-(g if g > 0 else g + FLOOR_GIVE) / dz[j], -0.3, 0.3)) * wk[j]
        # hanging: the body goes wherever puts the athlete's hands on the bar as the app's hands are (the bar stays put)
        if hang:
            hs = sk.athlete.hand_shifts(P, fr)
            if hs:
                gap = np.mean([v for v, _, _ in hs.values()], 0)
                body[i] = -gap
                worst["hand_gap_cm"].append(float(max(np.linalg.norm(v) for v, _, _ in hs.values())) * 100)
    # plates lifted from the floor (deadlifts): where the app sets them down they rest on the floor, the difference easing out
    # over the lift; they never go into it. The body goes down (or up) with them, the feet staying planted
    if not np.isnan(app_low).all():
        amin = np.nanmin(app_low)
        set_down = np.where(app_low - amin < 0.005)[0]
        if amin < 0.03 and len(set_down):
            # one shift for the whole set-down (so the body is still while the bar rests), easing out smoothly over the lift
            e = float(np.mean(plate_low[set_down]))
            worst["plates_off_floor_cm"] = round(float(np.abs(plate_low[set_down]).max()) * 100, 2)
            for i in range(n):
                if np.isnan(plate_low[i]):
                    continue
                x = float(np.clip(1 - (app_low[i] - amin) / max(np.nanmax(app_low) - amin, 0.05), 0, 1))
                body[i] = body[i] + np.array([0, 0, -e * x * x * (3 - 2 * x)])
        for i in range(n):
            if not np.isnan(plate_low[i]) and plate_low[i] < -0.002:
                worst["plates_into_floor_cm"] = max(worst.get("plates_into_floor_cm", 0.0), -plate_low[i] * 100)
    measure.free = free          # which feet are off the ground, each frame (main() moves them with the body)
    measure.down, measure.knee, measure.sho = down + floor_up, knee, sho
    # a hand passing through a part of him (an arm swung past his neck or his back as he turns over): frame by frame the way
    # out flips from one side to the other as it goes through the middle, and the two cancel. Over such a run the hand goes
    # round one way: from the way out as it goes in to the way out as it leaves, over the top when those are opposite
    for S_ in ("R", "L"):
        amt_, dir_ = self_amt[S_], self_dir[S_]
        i_ = 0
        while i_ < n:
            if amt_[i_] <= 0:
                i_ += 1; continue
            e_ = i_
            while e_ + 1 < n and amt_[e_ + 1] > 0:
                e_ += 1
            if e_ > i_ and min(float(dir_[k_] @ dir_[k_ + 1]) for k_ in range(i_, e_)) < 0.3:
                da_, db_ = dir_[i_].copy(), dir_[e_].copy()
                over_ = np.zeros(3)
                if float(da_ @ db_) < -0.2:
                    ax_ = (db_ - da_) / max(float(np.linalg.norm(db_ - da_)), 1e-9)
                    over_ = np.array([0, 0, 1.0]) - ax_[2] * ax_
                    over_ = over_ / max(float(np.linalg.norm(over_)), 1e-9)
                for k_ in range(i_, e_ + 1):
                    u_ = (k_ - i_) / (e_ - i_)
                    v_ = (1 - u_) * da_ + u_ * db_ + 4 * u_ * (1 - u_) * over_
                    dir_[k_] = v_ / max(float(np.linalg.norm(v_)), 1e-9)
            i_ = e_ + 1
        push_ = dir_ * amt_[:, None]
        push_[self_flat[S_], 2] = 0.0
        # the corrections are made smooth in time afterwards, which would shave the top off a short one (a hand brushing
        # past his head for a few frames) and leave it part way in: each frame takes the biggest push within 3 frames of
        # it, so the hand starts to give way before it touches and is fully clear at the worst moment
        if np.abs(push_).max() > 0:
            mag_ = np.linalg.norm(push_, axis=1)
            idx_ = (np.arange(n)[:, None] + np.arange(-3, 4)[None, :]) % n
            push_ = push_[idx_[np.arange(n), mag_[idx_].argmax(1)]]
        handfix[S_] = handfix[S_] + 0.8 * push_
    measure.self_push = self_push
    measure.footfix = footfix
    measure.footneed = footneed
    measure.stands = np.stack([np.asarray(app_down["R"], bool), np.asarray(app_down["L"], bool)], 1)
    measure.floor_move = bool(have_app and (seated_a.any() or lying_a.any() or rest_a.any()))     # he is down on the floor at some point
    if head0 and M.get("id") not in HEAD0:
        HEAD0[M.get("id")] = float(np.median(head0))
    measure.trace = {k_: (v_ if isinstance(v_, list) else np.round(v_ * 100, 1).tolist()) for k_, v_ in trace.items()}
    worst["rest_cm"] = {k: [round(v[0], 1), round(v[1], 1)] for k, v in rest.items()}
    measure.box_lift = box_lift  # and how far a foot in the air must come up out of a box it passes over
    return body, held, foot, worst, chest, head, reach, handfix


HEAD_CLEAR = 0.01          # the head passes a bar with a centimetre to spare


def tube_clear(pts, pr):
    """how far each point is outside a tube's surface (negative inside)"""
    t = pr["tube"]
    a, z = B(t[:3]), B(t[3:6])
    d = z - a
    tt = np.clip((pts - a) @ d / max(np.dot(d, d), 1e-12), 0, 1)
    return np.linalg.norm(a + np.outer(tt, d) - pts, axis=1) - pr["r"]


def head_clear_turn(sk, fr, head_pts, pr):
    """the smallest tip of the head (either way, about the ears) that keeps it a centimetre clear of the bar"""
    base = fr.get("headPitch", 0.0)
    for deg in range(2, 16, 2):          # no more than 14 degrees: further than that looks forced
        for sign in (1.0, -1.0):
            f2 = dict(fr); f2["headPitch"] = base + sign * math.radians(deg)
            if tube_clear(sk.pose_points(f2, head_pts), pr).min() >= HEAD_CLEAR:
                return sign * math.radians(deg)
    return 0.0


def head_turn(sk, fr, head_pts, drop):
    """how far to tip the head back (about the line through both ears) so its lowest point comes down by drop"""
    base = fr.get("headPitch", 0.0)
    low0 = sk.pose_points(fr, head_pts)[:, 2].min()
    best, err = 0.0, abs(drop)
    for sign in (1.0, -1.0):
        for deg in range(2, 46, 2):
            if abs(base + sign * math.radians(deg)) > math.radians(40):      # no further than a neck goes
                continue
            f2 = dict(fr); f2["headPitch"] = base + sign * math.radians(deg)
            low = sk.pose_points(f2, head_pts)[:, 2].min()
            e = abs((low0 - low) - drop)
            if e < err:
                best, err = sign * math.radians(deg), e
    # (lying on his side the head turns about the ears and gets no nearer the floor: a tip that closes under a third of
    # the gap is no answer, so it isn't made)
    return best if err < abs(drop) * 0.67 else 0.0


def joint_angles(M):
    """the main joints' bends every frame, in degrees (from the exported joints, the app's own skeleton at the
    athlete's lengths): knees, hips (trunk to thigh), elbows, shoulders (trunk to upper arm)"""
    def ang(a, b):
        a, b = np.asarray(a, float), np.asarray(b, float)
        return math.degrees(math.acos(float(np.clip(np.dot(a, b) / max(np.linalg.norm(a) * np.linalg.norm(b), 1e-9), -1, 1))))
    out = []
    for fr in M["data"]:
        J = {k: np.array(v) for k, v in fr["joints"].items()}
        trunk = J["c"] - J["p"]
        row = {}
        for S in ("R", "L"):
            row["knee " + S] = ang(J["hp" + S] - J["kn" + S], J["an" + S] - J["kn" + S])
            row["hip " + S] = ang(trunk, J["kn" + S] - J["hp" + S])
            row["elbow " + S] = ang(J["sh" + S] - J["el" + S], J["wr" + S] - J["el" + S])
            row["shoulder " + S] = ang(trunk, J["el" + S] - J["sh" + S])
        out.append(row)
    return out


def main():
    out, ids = sys.argv[1], sys.argv[2:]
    cfg_all = json.load(open(os.path.join(LAB, "exercises.json")))
    ath = json.load(open(os.path.join(LAB, "assets", "athlete.json")))
    path = os.path.join(out, "settle.json")
    os.makedirs(out, exist_ok=True)
    export(out, ids)
    app_angles = {eid: joint_angles(json.load(open(os.path.join(out, eid + ".json")))) for eid in ids}     # the app's movement, before settling
    totals, report, skins = {}, {}, {}
    for it in range(PASSES):
        for eid in ids:
            M = json.load(open(os.path.join(out, eid + ".json")))
            if eid not in skins:
                skins[eid] = Skin(os.path.join(LAB, "assets", ath["file"]), ath["scale"], M["rest"])
            body, held, foot, worst, chest, head, reach, handfix = measure(M, skins[eid], cfg_all.get(eid, {}))
            if it == 0:
                report[eid] = {"before": worst}
            n = len(M["data"])
            T = totals.setdefault(eid, {"body": np.zeros((n, 3)), "held": np.zeros((n, 3)), "foot": np.zeros((n, 2)), "chest": np.zeros((n, 3)), "head": np.zeros(n), "reach": np.zeros(n),
                                         "hands": {"R": np.zeros((n, 3)), "L": np.zeros((n, 3))}, "knee": np.zeros((n, 2)), "sho": np.zeros((n, 2)), "slide": np.zeros((n, 2, 3))})
            g = 1.0 if it == 0 or worst["hang"] else DAMP
            T["chest"] = T["chest"] + g * circular_mean(chest)
            T["head"] = T["head"] + circular_mean(head[:, None])[:, 0]
            dr = circular_hold(reach, 6)
            T["reach"] = T["reach"] + dr
            T["body"] = T["body"] + (circular_mean(body, 2) if worst["hang"] else g * circular_hold(body))
            if worst["hang"]:
                T["body"][:, 0] -= dr          # the hands reach forward to the bar by as much as the body hangs back
            else:
                T["body"][:, 2] += circular_mean(measure.down[:, None], 2)[:, 0]      # down onto the floor he rests on
                T["body"] = gauss(T["body"], 1.5)
            T["knee"] = np.clip(gauss(T["knee"] + 0.8 * circular_mean(measure.knee, 2)), -0.8, 0.8)
            T["sho"] = gauss(T["sho"] + 0.8 * circular_mean(measure.sho, 2))
            T["head"] = gauss(T["head"]); T["chest"] = gauss(T["chest"])
            T["hang"] = worst["hang"]
            T["held"] = T["held"] + circular_hold(held)
            for s_ in ("R", "L"):
                T["hands"][s_] = T["hands"][s_] + (g if cfg_all.get(eid, {}).get("hold") == "each" else 1.0) * circular_mean(handfix[s_], 2)
                T["self"] = T.get("self", False) or float(measure.self_push.max()) > 0.003
                if not worst["hang"] and (cfg_all.get(eid, {}).get("hold") == "each" or T["self"] or any(f_.get("sup") and max(f_["sup"][0][0], f_["sup"][1][0]) > 0.9 for f_ in M["data"])):
                    # (hands on the floor: eased, so a landing hand doesn't snap; a weight held against the body, a dumbbell
                    # resting on a thigh, a hand brought out of his own body onto his skin: eased too, or the hand shakes
                    # as it is kept out frame by frame)
                    T["hands"][s_] = gauss(T["hands"][s_], float(cfg_all.get(eid, {}).get("hands_ease") or (2.0 if (cfg_all.get(eid, {}).get("hold") == "each" or T["self"]) else 1.5)))
            T["foot"] = T["foot"] + foot
            # a foot kept out of the other leg: while it stands it has one setting (the most it needs while standing there,
            # so it never skates), and it eases to and from that as it lifts and lands
            if np.abs(measure.footfix).max() > 0.001 or np.abs(T["slide"]).max() > 0:
                for j_ in range(2):
                    st_ = measure.stands[:, j_]
                    add_ = measure.footfix[:, j_].copy()
                    i_ = 0
                    while i_ < n:
                        if not st_[i_]:
                            i_ += 1; continue
                        e_ = i_
                        while e_ + 1 < n and st_[e_ + 1]:
                            e_ += 1
                        k_ = i_ + int(measure.footneed[i_:e_ + 1, j_].argmax()); add_[i_:e_ + 1] = measure.footfix[k_, j_]
                        i_ = e_ + 1
                    T["slide"][:, j_] = gauss(T["slide"][:, j_] + add_, 2.0)
                    big_ = np.linalg.norm(T["slide"][:, j_], axis=1)
                    T["slide"][:, j_] = T["slide"][:, j_] * np.minimum(1.0, 0.10 / np.maximum(big_, 1e-9))[:, None]      # (never more than 10 cm)
            # a foot off the ground (a leg held up, a foot in the air) goes wherever the body goes, so lifting or lowering
            # the body never bends that leg (hanging, the exporter already moves the feet with the body)
            if not worst["hang"]:
                fr_ = measure.free
                for j_ in range(2):
                    fj = fr_[:, j_]
                    if fj.all():                      # never on the ground: it goes with the body
                        T["foot"][:, j_] = T["body"][:, 2]
                    elif fj.any():
                        # a foot that leaves the ground and comes back keeps its own setting through the air, eased from
                        # where it left to where it lands, so a heel lifted 5 cm is lifted 5 cm (the loop wraps)
                        on = np.where(~fj)[0]
                        T["foot"][fj, j_] = np.interp(np.where(fj)[0], np.concatenate([on - n, on, on + n]), np.tile(T["foot"][on, j_], 3))
                T["box_lift"] = T.get("box_lift", np.zeros((n, 2))) + measure.box_lift
                T["foot"][fr_] = T["foot"][fr_] + T["box_lift"][fr_]
            report[eid]["after"] = worst
        json.dump({eid: {"body": [toapp(v).round(5).tolist() for v in T["body"]], "held": [toapp(v).round(5).tolist() for v in T["held"]],
                         "feet": T["foot"].round(5).tolist(), "chest": [toapp(v).round(5).tolist() for v in T["chest"]],
                         "head": T["head"].round(5).tolist(), "reach": T["reach"].round(5).tolist(), "hang": T["hang"],
                         "hands": {s_: [toapp(v).round(5).tolist() for v in T["hands"][s_]] for s_ in ("R", "L")},
                         "knee": T["knee"].round(5).tolist(), "sho": T["sho"].round(5).tolist(),
                         **({"slide": [[toapp(v).round(5).tolist() for v in fr_] for fr_ in T["slide"]]} if np.abs(T["slide"]).max() > 0 else {})} for eid, T in totals.items()}, open(path, "w"))
        export(out, ids, path)
    # what's left after the last pass
    for eid in ids:
        M = json.load(open(os.path.join(out, eid + ".json")))
        _, _, _, worst, _, _, _, _ = measure(M, skins[eid], cfg_all.get(eid, {}))
        T = totals[eid]
        json.dump(measure.trace, open(os.path.join(out, eid + "-trace.json"), "w"))
        g = worst.pop("hand_gap_cm")
        worst["hand_gap_cm"] = [round(min(g), 1), round(max(g), 1)] if g else None
        before = report[eid]["before"]; bg = before.pop("hand_gap_cm")
        before["hand_gap_cm"] = [round(min(bg), 1), round(max(bg), 1)] if bg else None
        report[eid] = {"before": {k: (round(v, 1) if isinstance(v, float) else v) for k, v in before.items()},
                       "after": {k: (round(v, 1) if isinstance(v, float) else v) for k, v in worst.items()},
                       "moved_cm": {"body": round(float(np.linalg.norm(T["body"], axis=1).max()) * 100, 1),
                                    "upper_back": round(float(np.abs(T["chest"][:, 2]).max()) * 100, 1),
                                    "head_tilt_deg": round(float(np.degrees(np.abs(T["head"]).max())), 1),
                                    "hang_back": round(float(T["reach"].max()) * 100, 1),
                                    "hands_to_bar": round(float(max(np.linalg.norm(T["hands"][s_], axis=1).max() for s_ in ("R", "L"))) * 100, 1),
                                    "bar": round(float(np.linalg.norm(T["held"], axis=1).max()) * 100, 1),
                                    "feet": round(float(np.abs(T["foot"]).max()) * 100, 1)}}
        # the movement against the app's: how far settling changed each main joint's bend, at worst
        now = joint_angles(M)
        diff = {k: round(max(abs(a[k] - b[k]) for a, b in zip(app_angles[eid], now)), 1) for k in now[0]}
        worst_k = max(diff, key=diff.get)
        # the limit: 12 degrees for every joint. Where the app has him sitting or lying in the floor (he is bigger than the
        # app's figure, so resting on the floor lifts his hips while his feet stay down), his hips and knees may bend up
        # to 20 degrees more or less than the app's, as a bigger body's must; his arms still 12
        on_floor = (before.get("body_in_floor_cm") or 0.0) >= 1.0 or bool(cfg_all.get(eid, {}).get("floor_contacts"))   # kneeling or sitting set down onto the floor counts too
        # the same for a body set onto a pad or bench it lies, sits or leans on (a back extension, a preacher bench): the
        # bigger body is lifted off it at the hips and thighs while the feet stay hooked or planted
        on_pad = not on_floor and (before.get("body_in_support_cm") or 0.0) >= 1.0
        on_hands = bool(cfg_all.get(eid, {}).get("on_thigh")) or (before.get("hand_in_body_cm") or 0.0) >= 2.0 or any((f.get("sup") and max(f["sup"][0][0], f["sup"][1][0]) > 0.5) or (f.get("post") and max(f["post"]) > 0.9) for f in M["data"])   # (or holding a post where his own arm reaches)
        # down on the floor or on his hands, he is fitted to the floor with his own lengths, not the app figure's: an arm
        # that holds him up is straight where the app's is half bent (so the arms aren't held to the app's bend at all),
        # and his hips and knees may differ by up to 35 degrees. What keeps the movement right there is the floor itself:
        # every part the app has down is down (rest_cm), nothing jumps (pops.py), and it is looked at from every side
        floor_move = bool(getattr(measure, "floor_move", False))
        def lim_of(k):
            part = k.split()[0]
            if on_hands and part in ("elbow", "shoulder"):
                return 180.0
            if (floor_move or on_hands) and part in ("hip", "knee"):
                return 35.0
            return LEG_ON_FLOOR if ((on_floor or on_pad) and part in ("hip", "knee")) else MOVE_LIMIT
        limit = {k: lim_of(k) for k in diff}
        over = {k: v for k, v in diff.items() if v > limit[k]}
        report[eid]["movement"] = {"largest_change_deg": diff[worst_k], "joint": worst_k, "by_joint": diff, "pass": not over,
                                   "detail": (f"largest change to a joint's bend {diff[worst_k]} degrees ({worst_k}); " +
                                              ("on the floor or on his hands he is fitted with his own lengths: 35 at most for the hips and knees" if (floor_move or on_hands) else
                                               f"12 at most for the arms, {LEG_ON_FLOOR:.0f} for the hips and knees as he rests on the floor" if on_floor else
                                               f"12 at most for the arms, {LEG_ON_FLOOR:.0f} for the hips and knees as he rests on the pad" if on_pad else "12 at most") +
                                              (f"; over: {', '.join(f'{k} {v}' for k, v in over.items())}" if over else ""))}
        print(eid, json.dumps(report[eid]))
    json.dump(report, open(os.path.join(out, "settle_report.json"), "w"), indent=1)


if __name__ == "__main__":
    main()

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
PASSES = 6                                 # measure and correct this many times; after the first, the seat and back move
CALF_GIVE = 0.008                          # how far a calf lying on the floor may press into it (the check allows 1 cm)
FLOOR_GIVE = 0.006                         # how far a sole may press into the rubber floor (the check allows 1 cm)
MOVE_LIMIT = 12.0                          # degrees a joint's bend may differ from the app's after settling
LEG_ON_FLOOR = 20.0                        # hips and knees, when the body is lifted out of the floor onto it
DAMP = 0.6                                 # by 0.6 of what's measured (the thighs, seat and back pull on each other on a bench)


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


def circular_mean(vs, half=4):
    """a gentle running mean round the loop"""
    n = len(vs)
    return np.array([vs[[(i + k) % n for k in range(-half, half + 1)]].mean(0) for i in range(n)])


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
    hand_pts = np.char.find(sk.main_bone.astype(str), "Hand") >= 0          # hands and fingers grip; they don't push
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
    ankle_low, ankle_speed = {}, {}
    for S in ("R", "L"):
        ah = np.array([min(f["joints"]["an" + S][1], f["joints"]["bl" + S][1]) for f in frames], float)
        ankle_low[S] = ah - ah.min()
        ankle_speed[S] = np.abs(np.roll(ah, -1) - np.roll(ah, 1)) / 2 * fps
    plate_low = np.full(n, np.nan)        # the lowest point of the held plates, as the app has them and as filmed
    app_low = np.full(n, np.nan)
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
            for k, pr in enumerate(props):
                if not moving[k] or "tube" not in pr:
                    continue
                t_ = pr["tube"]; a_, z_ = B(t_[:3]), B(t_[3:6]); mid = (a_ + z_) / 2
                S_ = min(hand_at, key=lambda q: np.linalg.norm(hand_at[q] - mid))
                dep, d = tube_push(V[trunk], pr)
                if d is None:
                    continue
                worst["body_in_bar_cm"] = max(worst["body_in_bar_cm"], dep * 100)
                if dep - GIVE["held"] > outs[S_][0]:
                    outs[S_] = (dep - GIVE["held"], -d)                     # straight out, the way it went in
            for S_, (amt, d) in outs.items():
                if d is not None:
                    handfix[S_][i] = handfix[S_][i] + d * amt
        # the body on the floor it lies, sits, kneels or leans on: the athlete is thicker than the app's figure, so where
        # the app's figure touches the floor his skin would go into it. The body comes up by as much, so he rests on the
        # floor instead of sinking into it (the feet stay where they stand: the app's leg solver bends the legs to suit)
        rests = best[1] is not None or "pelvis" in gaps or hang      # held up by something else: a pad, a bench, a bar
        not_feet = ~feet["R"] & ~feet["L"]
        low_body = float(V[not_feet, 2].min()) + body[i][2]
        worst["body_in_floor_cm"] = max(worst.get("body_in_floor_cm", 0.0), max(0.0, -low_body) * 100)
        if legs_rest:   # the lower legs are set on the floor with the feet (below); the body sits on the rest of him
            low_body = float(V[not_feet & ~shins["R"] & ~shins["L"], 2].min()) + body[i][2]
            if low_body > 0.002:        # sitting, not hovering: the seat comes down onto the floor
                body[i] = body[i] + np.array([0, 0, -low_body])
                low_body = 0.0
        if low_body < 0 and not rests:
            body[i] = body[i] + np.array([0, 0, -low_body])
            low_body = 0.0
        if floor_contacts and not rests:
            # kneeling, sitting or on his hands on the floor: where the app has a knee, the seat, a hand or a forearm down on the
            # floor, he rests on it instead of hovering over it (the app's pose can hold his bigger knee a few cm up).
            # The body comes down until the nearest of them touches, never past anything else; the feet stay planted
            j_ = fr["joints"]
            down = []
            for side in ("R", "L"):
                if j_["kn" + side][1] < 0.16:
                    down.append(shins[side] | knees[side])
                if j_["wr" + side][1] < 0.08:
                    down.append(hands_of[side])
                if j_["el" + side][1] < 0.08:      # on a forearm (a side plank on the elbow)
                    down.append(forearms[side])
            if j_["p"][1] < 0.18:
                down.append(seat)
            if down:
                d_ = min(float(V[m, 2].min()) for m in down) + body[i][2]
                d_ = min(d_, low_body)
                if d_ > 0.003:
                    body[i] = body[i] + np.array([0, 0, -d_])
                    low_body -= d_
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
            standing = ankle_low[S][i] < 0.015 or ankle_speed[S][i] < 0.06 or low < ground - 0.003   # (a landing foot never goes in)
            if abs(low - ground) < 0.04 and standing:
                worst["feet_off_floor_cm"] = max(worst["feet_off_floor_cm"], abs(low - ground) * 100)
                planted[j] = low - ground
        drop = 0.0
        if planted and not rests:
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
        down = np.where(app_low - amin < 0.005)[0]
        if amin < 0.03 and len(down):
            # one shift for the whole set-down (so the body is still while the bar rests), easing out smoothly over the lift
            e = float(np.mean(plate_low[down]))
            worst["plates_off_floor_cm"] = round(float(np.abs(plate_low[down]).max()) * 100, 2)
            for i in range(n):
                if np.isnan(plate_low[i]):
                    continue
                x = float(np.clip(1 - (app_low[i] - amin) / max(np.nanmax(app_low) - amin, 0.05), 0, 1))
                body[i] = body[i] + np.array([0, 0, -e * x * x * (3 - 2 * x)])
        for i in range(n):
            if not np.isnan(plate_low[i]) and plate_low[i] < -0.002:
                worst["plates_into_floor_cm"] = max(worst.get("plates_into_floor_cm", 0.0), -plate_low[i] * 100)
    measure.free = free          # which feet are off the ground, each frame (main() moves them with the body)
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
            f2 = dict(fr); f2["headPitch"] = base + sign * math.radians(deg)
            low = sk.pose_points(f2, head_pts)[:, 2].min()
            e = abs((low0 - low) - drop)
            if e < err:
                best, err = sign * math.radians(deg), e
    return best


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
                                         "hands": {"R": np.zeros((n, 3)), "L": np.zeros((n, 3))}})
            g = 1.0 if it == 0 or worst["hang"] else DAMP
            T["chest"] = T["chest"] + g * circular_mean(chest)
            T["head"] = T["head"] + circular_mean(head[:, None])[:, 0]
            dr = circular_hold(reach, 6)
            T["reach"] = T["reach"] + dr
            T["body"] = T["body"] + (circular_mean(body, 2) if worst["hang"] else g * circular_hold(body))
            if worst["hang"]:
                T["body"][:, 0] -= dr          # the hands reach forward to the bar by as much as the body hangs back
            T["hang"] = worst["hang"]
            T["held"] = T["held"] + circular_hold(held)
            for s_ in ("R", "L"):
                T["hands"][s_] = T["hands"][s_] + (g if cfg_all.get(eid, {}).get("hold") == "each" else 1.0) * circular_mean(handfix[s_], 2)
            T["foot"] = T["foot"] + foot
            # a foot off the ground (a leg held up, a foot in the air) goes wherever the body goes, so lifting or lowering
            # the body never bends that leg (hanging, the exporter already moves the feet with the body)
            if not worst["hang"]:
                fr_ = measure.free
                T["foot"][fr_[:, 0], 0] = T["body"][fr_[:, 0], 2]
                T["foot"][fr_[:, 1], 1] = T["body"][fr_[:, 1], 2]
                T["box_lift"] = T.get("box_lift", np.zeros((n, 2))) + measure.box_lift
                T["foot"][fr_] = T["foot"][fr_] + T["box_lift"][fr_]
            report[eid]["after"] = worst
        json.dump({eid: {"body": [toapp(v).round(5).tolist() for v in T["body"]], "held": [toapp(v).round(5).tolist() for v in T["held"]],
                         "feet": T["foot"].round(5).tolist(), "chest": [toapp(v).round(5).tolist() for v in T["chest"]],
                         "head": T["head"].round(5).tolist(), "reach": T["reach"].round(5).tolist(), "hang": T["hang"],
                         "hands": {s_: [toapp(v).round(5).tolist() for v in T["hands"][s_]] for s_ in ("R", "L")}} for eid, T in totals.items()}, open(path, "w"))
        export(out, ids, path)
    # what's left after the last pass
    for eid in ids:
        M = json.load(open(os.path.join(out, eid + ".json")))
        _, _, _, worst, _, _, _, _ = measure(M, skins[eid], cfg_all.get(eid, {}))
        T = totals[eid]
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
        limit = {k: (LEG_ON_FLOOR if (on_floor or on_pad) and k.split()[0] in ("hip", "knee") else MOVE_LIMIT) for k in diff}
        over = {k: v for k, v in diff.items() if v > limit[k]}
        report[eid]["movement"] = {"largest_change_deg": diff[worst_k], "joint": worst_k, "by_joint": diff, "pass": not over,
                                   "detail": (f"largest change to a joint's bend {diff[worst_k]} degrees ({worst_k}); " +
                                              (f"12 at most for the arms, {LEG_ON_FLOOR:.0f} for the hips and knees as he rests on the floor" if on_floor else
                                               f"12 at most for the arms, {LEG_ON_FLOOR:.0f} for the hips and knees as he rests on the pad" if on_pad else "12 at most") +
                                              (f"; over: {', '.join(f'{k} {v}' for k, v in over.items())}" if over else ""))}
        print(eid, json.dumps(report[eid]))
    json.dump(report, open(os.path.join(out, "settle_report.json"), "w"), indent=1)


if __name__ == "__main__":
    main()

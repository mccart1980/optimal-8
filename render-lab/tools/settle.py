"""STUDIO RENDER LAB — settles the athlete onto the equipment before anything is filmed.

The app's figure is slimmer than the athlete, so the app's poses put the athlete's back a few centimetres
into the bench, his chest into a row pad, and the bar into his chest or traps. This works out, for every
frame, how far to move him so that he rests on what he lies on instead of sinking into it:

  - body:  the trunk (pelvis and chest, the arms with them) lifts off a pad or bench along its surface;
  - held:  a bar held in both hands moves clear of the body (the hands go with it);
  - feet:  each sole meets the floor (or the box it stands on) instead of floating or sinking.

The feet stay planted while the trunk moves: the app's own leg solver bends the knees to suit. It runs the
exporter, poses the athlete's real skin (blender/skinning.py) on every frame, measures, and runs the exporter
again with the corrections, three times, so what's left is a millimetre or two.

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
    hand_pts = np.char.find(sk.main_bone.astype(str), "Hand") >= 0          # hands and fingers grip; they don't push
    body = np.zeros((n, 3)); held = np.zeros((n, 3)); foot = np.zeros((n, 2)); chest = np.zeros((n, 3)); head = np.zeros(n)
    regions = {"pelvis": sk.points_of("Hips", "Spine"), "upper back": sk.points_of("Spine1", "Spine2", "LeftShoulder", "RightShoulder"),
               "head": sk.points_of("Head"), "thighs": sk.points_of("LeftUpLeg", "RightUpLeg")}
    worst = {"body_in_support_cm": 0.0, "body_in_bar_cm": 0.0, "feet_off_floor_cm": 0.0, "hand_gap_cm": []}
    worst.update({"pelvis_gap_cm": None, "upper_back_gap_cm": None, "head_gap_cm": None})
    for i, fr in enumerate(frames):
        P, V = sk.pose(fr)
        grip = {s: (P[s + "Hand"][1] + P[s + "HandMiddle1"][1]) / 2 for s in ("Right", "Left")}
        hands = hand_pts.copy()
        for g in grip.values():
            hands |= np.linalg.norm(V - g, axis=1) < 0.06
        trunk = ~hands & ~feet["R"] & ~feet["L"]
        props = fr["props"] if same else []
        # held pieces sit where Blender puts them: following the athlete's actual hands (render.py held_shift)
        wr = {"Right": B(fr["joints"]["wrR"]), "Left": B(fr["joints"]["wrL"])}
        delta = {s_: P[s_ + "Hand"][1] - wr[s_] for s_ in wr}

        def shifted(pr):
            t = pr.get("tube") or pr.get("cone")
            if hold == "each":
                pos = B(t[:3]) if t else B(pr["box"][:3])
                d = delta[min(delta, key=lambda s_: np.linalg.norm(pos - P[s_ + "Hand"][1]))]
            else:
                d = (delta["Right"] + delta["Left"]) / 2
            d = RT.A2B.T @ d
            q = json.loads(json.dumps(pr))
            for key in ("tube", "cone", "box", "ball"):
                if key in q:
                    q[key][:3] = (np.array(q[key][:3]) + d).tolist()
                    if key in ("tube", "cone"):
                        q[key][3:6] = (np.array(q[key][3:6]) + d).tolist()
            return q
        props = [shifted(pr) if moving[k] else pr for k, pr in enumerate(props)]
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
        for k, pr in enumerate(props):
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
        # hands on what they hold
        for s, g in grip.items():
            gaps = []
            for k, pr in enumerate(props):
                if moving[k] and "tube" in pr:
                    t = pr["tube"]; a, z = B(t[:3]), B(t[3:6]); d = z - a
                    tt = np.clip(np.dot(g - a, d) / max(np.dot(d, d), 1e-12), 0, 1)
                    gaps.append(np.linalg.norm(a + d * tt - g) - pr["r"])
            if gaps:
                worst["hand_gap_cm"].append(min(gaps) * 100)
        # each sole on the ground it stands on: the floor, or the top of a box under it. A foot that can't reach the
        # ground (the leg already straight: the athlete's legs are a touch shorter than the app's) brings the body down instead
        drop = 0.0
        for j, S in enumerate(("R", "L")):
            pts = V[feet[S]]
            low = pts[:, 2].min()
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
            if abs(low - ground) < 0.04:
                worst["feet_off_floor_cm"] = max(worst["feet_off_floor_cm"], abs(low - ground) * 100)
                hip, kn, an = P[S.replace("R", "Right").replace("L", "Left") + "UpLeg"][1], P[("Right" if S == "R" else "Left") + "Leg"][1], P[("Right" if S == "R" else "Left") + "Foot"][1]
                straight = np.linalg.norm(an - hip) > 0.985 * (np.linalg.norm(kn - hip) + np.linalg.norm(an - kn))
                if low > ground and straight:
                    drop = max(drop, low - ground)
                else:
                    foot[i, j] = ground - low
        if drop > 0.001:
            body[i] = body[i] + np.array([0, 0, -drop])
    return body, held, foot, worst, chest, head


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


def main():
    out, ids = sys.argv[1], sys.argv[2:]
    cfg_all = json.load(open(os.path.join(LAB, "exercises.json")))
    ath = json.load(open(os.path.join(LAB, "assets", "athlete.json")))
    path = os.path.join(out, "settle.json")
    os.makedirs(out, exist_ok=True)
    export(out, ids)
    totals, report, skins = {}, {}, {}
    for it in range(3):
        for eid in ids:
            M = json.load(open(os.path.join(out, eid + ".json")))
            if eid not in skins:
                skins[eid] = Skin(os.path.join(LAB, "assets", ath["file"]), ath["scale"], M["rest"])
            body, held, foot, worst, chest, head = measure(M, skins[eid], cfg_all.get(eid, {}))
            if it == 0:
                report[eid] = {"before": worst}
            n = len(M["data"])
            T = totals.setdefault(eid, {"body": np.zeros((n, 3)), "held": np.zeros((n, 3)), "foot": np.zeros((n, 2)), "chest": np.zeros((n, 3)), "head": np.zeros(n)})
            T["chest"] = T["chest"] + circular_mean(chest)
            T["head"] = T["head"] + circular_mean(head[:, None])[:, 0]
            T["body"] = T["body"] + circular_hold(body)
            T["held"] = T["held"] + circular_hold(held)
            T["foot"] = T["foot"] + foot
            report[eid]["after"] = worst
        json.dump({eid: {"body": [toapp(v).round(5).tolist() for v in T["body"]], "held": [toapp(v).round(5).tolist() for v in T["held"]],
                         "feet": T["foot"].round(5).tolist(), "chest": [toapp(v).round(5).tolist() for v in T["chest"]],
                         "head": T["head"].round(5).tolist()} for eid, T in totals.items()}, open(path, "w"))
        export(out, ids, path)
    # what's left after the last pass
    for eid in ids:
        M = json.load(open(os.path.join(out, eid + ".json")))
        _, _, _, worst, _, _ = measure(M, skins[eid], cfg_all.get(eid, {}))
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
                                    "bar": round(float(np.linalg.norm(T["held"], axis=1).max()) * 100, 1),
                                    "feet": round(float(np.abs(T["foot"]).max()) * 100, 1)}}
        print(eid, json.dumps(report[eid]))
    json.dump(report, open(os.path.join(out, "settle_report.json"), "w"), indent=1)


if __name__ == "__main__":
    main()

"""STUDIO RENDER LAB — the athlete's skin, posed outside Blender.

Plain numpy. Reads the athlete's .glb (points, which bones move each point and by how much) and bends the skin
the way Blender's armature does (each point follows its bones, blended by weight), for the pose that
retarget.py gives. tools/settle.py uses it to find where the skin meets the bench, the pad, the bar and the
floor before anything is filmed.
"""
import json
import struct

import numpy as np

import retarget as RT

_TYPES = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}
_WIDTH = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


def read_glb(path):
    raw = open(path, "rb").read()
    o, ch = 12, []
    while o < len(raw):
        cl, _ = struct.unpack("<I4s", raw[o:o + 8])
        ch.append(raw[o + 8:o + 8 + cl])
        o += 8 + cl
    return json.loads(ch[0]), ch[1]


class Skin:
    def __init__(self, glb_path, scale, rest_frames):
        G, BIN = read_glb(glb_path)

        def acc(i):
            a = G["accessors"][i]
            bv = G["bufferViews"][a["bufferView"]]
            dt, n = _TYPES[a["componentType"]], _WIDTH[a["type"]]
            st = bv.get("byteStride")
            if st and st != n * np.dtype(dt).itemsize:
                raise ValueError("interleaved data in the .glb is not handled")
            x = np.frombuffer(BIN, dtype=dt, count=a["count"] * n, offset=bv.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(a["count"], n)
            if a.get("normalized"):
                x = x.astype(float) / np.iinfo(dt).max
            return x

        prim = G["meshes"][0]["primitives"][0]
        self.bind = (acc(prim["attributes"]["POSITION"]).astype(float) @ RT.A2B.T) * scale
        self.joint = acc(prim["attributes"]["JOINTS_0"]).astype(int)
        w = acc(prim["attributes"]["WEIGHTS_0"]).astype(float)
        self.weight = w / np.maximum(w.sum(1, keepdims=True), 1e-9)
        sk = G["skins"][0]
        self.names = [G["nodes"][k]["name"].split(":")[-1] for k in sk["joints"]]
        self.athlete = RT.from_glb(glb_path, scale, rest_frames)
        self.athlete.skin = self        # a worn strap is set on the skin (retarget.py worn_shift)
        dense = np.zeros((len(self.bind), len(self.names)))
        for k in range(self.joint.shape[1]):
            np.add.at(dense, (np.arange(len(self.bind)), self.joint[:, k]), self.weight[:, k])
        self.dense, self.changed = heel_to_foot(dense, self.names, self.bind, self.athlete.h)
        self.tri = acc(prim["indices"]).reshape(-1, 3).astype(np.int64)
        self.dense, smoothed = smooth_joints(self.dense, self.bind, self.tri, self.athlete.h)
        self.changed |= smoothed
        self.main_bone = np.array(self.names)[self.dense.argmax(1)]          # the bone that moves each point most

    def pose(self, fr, wrap=True):
        """(bone pose from retarget.py, posed skin points in Blender's world)"""
        P = self.athlete.pose(fr, wrap)
        M = np.zeros((len(self.names), 3, 4))
        for j, n in enumerate(self.names):
            R, h = P[n]
            M[j, :, :3] = R
            M[j, :, 3] = h - R @ self.athlete.h[n]
        moved = np.einsum("jik,nk->nji", M[:, :, :3], self.bind) + M[:, :, 3][None]       # every point by every bone
        return P, np.einsum("nj,nji->ni", self.dense, moved)

    def pose_points(self, fr, mask, wrap=False):
        """the posed skin for some points only (quicker, for searches)"""
        P = self.athlete.pose(fr, wrap)
        idx = np.where(mask)[0]
        M = np.zeros((len(self.names), 3, 4))
        for j, n in enumerate(self.names):
            R, h = P[n]
            M[j, :, :3] = R
            M[j, :, 3] = h - R @ self.athlete.h[n]
        d = self.dense[idx]
        use = np.where(d.any(0))[0]
        moved = np.einsum("jik,nk->nji", M[use, :, :3], self.bind[idx]) + M[use, :, 3][None]
        return np.einsum("nj,nji->ni", d[:, use], moved)

    def points_of(self, *bones):
        return np.isin(self.main_bone, bones)


def heel_to_foot(dense, names, bind, heads):
    """The athlete's heels are weighted to the shins, so they'd lift whenever the shin leans (a squat, a lunge).
    Skin below the ankle belongs to the foot: hand it over, fully from 3 cm below the ankle, none above it.
    Returns the new weights and the points changed (Blender's armature gets the same weights, render.py)."""
    dense = dense.copy()
    changed = np.zeros(len(bind), bool)
    for side in ("Right", "Left"):
        leg, foot = names.index(side + "Leg"), names.index(side + "Foot")
        ank = heads[side + "Foot"]
        near = (np.abs(bind[:, 1] - ank[1]) < 0.09) & (dense[:, leg] > 0)
        f = np.clip((ank[2] + 0.005 - bind[:, 2]) / 0.035, 0.0, 1.0) * near
        moving = f > 0
        dense[moving, foot] += dense[moving, leg] * f[moving]
        dense[moving, leg] *= 1.0 - f[moving]
        changed |= moving
    return dense, changed


JOINTS = ["LeftArm", "RightArm", "LeftForeArm", "RightForeArm", "LeftHand", "RightHand", "LeftUpLeg", "RightUpLeg", "LeftLeg", "RightLeg", "Neck"]


def welded_edges(pos, tri):
    _, wid = np.unique(np.round(pos, 6), axis=0, return_inverse=True)
    wid = wid.reshape(-1)
    e = np.vstack([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]])
    return wid, np.unique(np.sort(wid[e], 1), axis=0)


def smooth_joints(dense, pos, tri, heads, radius=0.07, passes=3):
    """The model's weights change sharply across the elbows, knees, shoulders and hips, which creases the skin when
    they bend. Round each joint (within 7 cm), the weights are eased into their neighbours' a few times, on the
    joined skin, so the bend spreads over the joint like real tissue. Weights away from the joints are untouched."""
    wid, ev = welded_edges(pos, tri)
    nw = wid.max() + 1
    wpos = np.zeros((nw, 3)); wpos[wid] = pos
    W = np.zeros((nw, dense.shape[1])); W[wid] = dense
    near = np.zeros(nw, bool)
    for j in JOINTS:
        if j in heads:
            near |= np.linalg.norm(wpos - heads[j], axis=1) < radius
    deg = np.bincount(ev.ravel(), minlength=nw).astype(float)
    for _ in range(passes):
        acc = np.zeros_like(W)
        np.add.at(acc, ev[:, 0], W[ev[:, 1]]); np.add.at(acc, ev[:, 1], W[ev[:, 0]])
        avg = acc / np.maximum(deg, 1)[:, None]
        W[near] = 0.5 * W[near] + 0.5 * avg[near]
    W[W < 0.01] = 0
    W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
    out = dense.copy()
    out[near[wid]] = W[wid][near[wid]]
    return out, near[wid]


def cavity(pos, tri, passes=1):
    """the creases between muscles (and the crowns of them), from the shape of the skin itself: how far each point sits
    below (+) or above (-) the average of its neighbours, along its normal, against the local spacing. Returns
    (crease 0..1, crown 0..1) per point, the same either side of a texture seam."""
    wid, ev = welded_edges(pos, tri)
    nw = wid.max() + 1
    wpos = np.zeros((nw, 3)); wpos[wid] = pos
    f = np.cross(pos[tri[:, 1]] - pos[tri[:, 0]], pos[tri[:, 2]] - pos[tri[:, 0]])
    n = np.zeros((nw, 3))
    for k in range(3):
        np.add.at(n, wid[tri[:, k]], f)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    acc = np.zeros((nw, 3)); deg = np.zeros(nw); el = np.zeros(nw)
    np.add.at(acc, ev[:, 0], wpos[ev[:, 1]]); np.add.at(acc, ev[:, 1], wpos[ev[:, 0]])
    np.add.at(deg, ev[:, 0], 1); np.add.at(deg, ev[:, 1], 1)
    L = np.linalg.norm(wpos[ev[:, 0]] - wpos[ev[:, 1]], axis=1)
    np.add.at(el, ev[:, 0], L); np.add.at(el, ev[:, 1], L)
    lap = acc / np.maximum(deg, 1)[:, None] - wpos
    c = (lap * n).sum(1) / np.maximum(el / np.maximum(deg, 1), 1e-9)
    for _ in range(passes):
        a2 = np.zeros(nw)
        np.add.at(a2, ev[:, 0], c[ev[:, 1]]); np.add.at(a2, ev[:, 1], c[ev[:, 0]])
        c = 0.5 * c + 0.5 * a2 / np.maximum(deg, 1)
    s = np.percentile(np.abs(c), 95) + 1e-9
    crease = np.clip(c / s, 0, 1) ** 0.8
    crown = np.clip(-c / s, 0, 1) ** 0.8
    return crease[wid], crown[wid]

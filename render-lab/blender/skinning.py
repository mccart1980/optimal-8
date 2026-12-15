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
        dense = np.zeros((len(self.bind), len(self.names)))
        for k in range(self.joint.shape[1]):
            np.add.at(dense, (np.arange(len(self.bind)), self.joint[:, k]), self.weight[:, k])
        self.dense, self.changed = heel_to_foot(dense, self.names, self.bind, self.athlete.h)
        self.main_bone = np.array(self.names)[self.dense.argmax(1)]          # the bone that moves each point most

    def pose(self, fr):
        """(bone pose from retarget.py, posed skin points in Blender's world)"""
        P = self.athlete.pose(fr)
        M = np.zeros((len(self.names), 3, 4))
        for j, n in enumerate(self.names):
            R, h = P[n]
            M[j, :, :3] = R
            M[j, :, 3] = h - R @ self.athlete.h[n]
        moved = np.einsum("jik,nk->nji", M[:, :, :3], self.bind) + M[:, :, 3][None]       # every point by every bone
        return P, np.einsum("nj,nji->ni", self.dense, moved)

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

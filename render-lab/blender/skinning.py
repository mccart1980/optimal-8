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
        top = self.joint[np.arange(len(self.joint)), self.weight.argmax(1)]
        self.main_bone = np.array(self.names)[top]          # the bone that moves each point most

    def pose(self, fr):
        """(bone pose from retarget.py, posed skin points in Blender's world)"""
        P = self.athlete.pose(fr)
        M = np.zeros((len(self.names), 3, 4))
        for j, n in enumerate(self.names):
            R, h = P[n]
            M[j, :, :3] = R
            M[j, :, 3] = h - R @ self.athlete.h[n]
        V = np.zeros_like(self.bind)
        for k in range(4):
            Mk = M[self.joint[:, k]]
            V += self.weight[:, k:k + 1] * (np.einsum("nij,nj->ni", Mk[:, :, :3], self.bind) + Mk[:, :, 3])
        return P, V

    def points_of(self, *bones):
        return np.isin(self.main_bone, bones)

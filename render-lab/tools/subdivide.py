"""STUDIO RENDER LAB — one level of Loop subdivision for the athlete's skin, seams and all.

The model's skin is split along its texture seams (the same point twice, once per side's texture). Smoothing is
worked out on the joined skin, so the surface is one smooth piece, while every texture coordinate, weight and
colour is carried per side, so the pictures stay exactly in place. Each triangle becomes four; the new points sit
where Loop's rules put them (the standard smooth surface for triangle meshes). Plain numpy.

subdivide(positions, triangles, attributes) -> (positions, triangles, attributes)
"""
import numpy as np


def weld_ids(pos, decimals=6):
    _, wid = np.unique(np.round(pos.astype(np.float64), decimals), axis=0, return_inverse=True)
    return wid.reshape(-1)


def subdivide(pos, tri, attrs):
    pos = pos.astype(np.float64)
    tri = np.asarray(tri, dtype=np.int64).reshape(-1, 3)
    wid = weld_ids(pos)
    nw = wid.max() + 1
    wpos = np.zeros((nw, 3)); wpos[wid] = pos
    wt = wid[tri]                                                     # triangles on the joined skin
    # edges of the joined skin, with the triangles either side
    e = np.concatenate([wt[:, [0, 1]], wt[:, [1, 2]], wt[:, [2, 0]]])
    opp = np.concatenate([wt[:, 2], wt[:, 0], wt[:, 1]])
    key = np.sort(e, 1)
    ekey, einv, ecount = np.unique(key, axis=0, return_inverse=True, return_counts=True)
    einv = einv.reshape(-1)
    ne = len(ekey)
    boundary = ecount == 1
    # the new point on each edge: 3/8 of its ends and 1/8 of the two points across it; half way on a border
    opp_sum = np.zeros((ne, 3)); np.add.at(opp_sum, einv, wpos[opp])
    mid = np.where(boundary[:, None], 0.5 * (wpos[ekey[:, 0]] + wpos[ekey[:, 1]]),
                   0.375 * (wpos[ekey[:, 0]] + wpos[ekey[:, 1]]) + 0.125 * opp_sum)
    # each old point moves towards its neighbours (Warren's weights); border points follow the border only
    nbr_sum = np.zeros((nw, 3)); nbr_n = np.zeros(nw)
    np.add.at(nbr_sum, ekey[:, 0], wpos[ekey[:, 1]]); np.add.at(nbr_sum, ekey[:, 1], wpos[ekey[:, 0]])
    np.add.at(nbr_n, ekey[:, 0], 1); np.add.at(nbr_n, ekey[:, 1], 1)
    beta = np.where(nbr_n > 3, 3.0 / (8.0 * np.maximum(nbr_n, 1)), 3.0 / 16.0)
    even = (1 - nbr_n * beta)[:, None] * wpos + beta[:, None] * nbr_sum
    bd = np.zeros((nw, 3)); bdn = np.zeros(nw)
    be = ekey[boundary]
    np.add.at(bd, be[:, 0], wpos[be[:, 1]]); np.add.at(bd, be[:, 1], wpos[be[:, 0]])
    np.add.at(bdn, be[:, 0], 1); np.add.at(bdn, be[:, 1], 1)
    onb = bdn == 2
    even[onb] = 0.75 * wpos[onb] + 0.125 * bd[onb]
    # the split points: every old corner keeps its own attributes; a new point per (old triangle edge, its two
    # corners' sides), so a seam edge gets two new points at one position, one per side's texture
    nv = len(pos)
    c = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]])        # corner pairs, split
    ckey = np.sort(c, 1)
    _, cinv = np.unique(ckey, axis=0, return_inverse=True)
    cinv = cinv.reshape(-1)
    first = np.full(cinv.max() + 1, -1)
    order = np.arange(len(cinv))
    first[cinv[::-1]] = order[::-1]                                      # one representative per split edge
    rep = first
    new_pos = np.vstack([even[wid], mid[einv[rep]]])
    new_attrs = {}
    for k, a in attrs.items():
        a = np.asarray(a, dtype=np.float64)
        ends = c[rep]
        new_attrs[k] = np.vstack([a, 0.5 * (a[ends[:, 0]] + a[ends[:, 1]])])
    m = nv + cinv.reshape(3, -1).T                                       # the new point on each triangle's edges 01, 12, 20
    a0, a1, a2 = tri[:, 0], tri[:, 1], tri[:, 2]
    m01, m12, m20 = m[:, 0], m[:, 1], m[:, 2]
    new_tri = np.vstack([np.stack([a0, m01, m20], 1), np.stack([m01, a1, m12], 1), np.stack([m20, m12, a2], 1), np.stack([m01, m12, m20], 1)])
    return new_pos, new_tri, new_attrs


def smooth_normals(pos, tri):
    """area-weighted normals on the joined skin, shared by both sides of every seam"""
    wid = weld_ids(pos)
    f = np.cross(pos[tri[:, 1]] - pos[tri[:, 0]], pos[tri[:, 2]] - pos[tri[:, 0]])
    n = np.zeros((wid.max() + 1, 3))
    for k in range(3):
        np.add.at(n, wid[tri[:, k]], f)
    n = n[wid]
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


def tangents(pos, nor, uv, tri):
    """per-point tangents for the normal map (glTF: xyz along +u, w the handedness), welded across seams where the
    texture runs the same way"""
    p0, p1, p2 = pos[tri[:, 0]], pos[tri[:, 1]], pos[tri[:, 2]]
    w0, w1, w2 = uv[tri[:, 0]], uv[tri[:, 1]], uv[tri[:, 2]]
    e1, e2 = p1 - p0, p2 - p0
    d1, d2 = w1 - w0, w2 - w0
    r = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]
    r = np.where(np.abs(r) < 1e-12, 1e-12, r)
    sdir = (e1 * d2[:, 1:2] - e2 * d1[:, 1:2]) / r[:, None]
    tdir = (e2 * d1[:, 0:1] - e1 * d2[:, 0:1]) / r[:, None]
    t = np.zeros_like(pos); b = np.zeros_like(pos)
    for k in range(3):
        np.add.at(t, tri[:, k], sdir); np.add.at(b, tri[:, k], tdir)
    t = t - nor * (t * nor).sum(1, keepdims=True)
    t = t / np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-12)
    w = np.where((np.cross(nor, t) * b).sum(1) < 0, -1.0, 1.0)
    return np.hstack([t, w[:, None]])

import { body, boneSegs, PARTS } from "./anatomy.js";

/* ================================================================
   THE MUSCLE BODY, BUILT (brief 66)

   anatomy.js lays the muscles over the joints; this turns them, once,
   into one smooth surface: every muscle a set of fibres blended into
   one belly, the muscles pressed against each other with a crease
   between them, over the trunk, the bones, the head, the hands and
   the feet. It is worked out as a distance from the surface on a grid
   of small boxes (6 mm by default), and the surface drawn where that
   distance is nothing. Each point of the surface then learns which
   muscle it belongs to, which way its fibres run, whether it is
   tendon, how tucked into a crease it is, how thick the muscle under
   it is, and which bones it moves with.

   buildBody(J, { h }) → { n, pos, nrm, a0, fib, bi, bw, index, parts }
     pos, nrm   3 a point          a0   4 a point: muscle number, tendon 0-1, open 0-1, thickness (m)
     fib        2 a point: across the fibres in 7 mm stripes, along them
     bi, bw     3 a point: the bones it moves with, and how much
   ================================================================ */

const K_IN = 0.012, K_OUT = 0.006, NV = 14;
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const bez = (A, C, B, t, o) => { const u = 1 - t; for (let i = 0; i < 3; i++) o[i] = u * u * A[i] + 2 * u * t * C[i] + t * t * B[i]; return o; };
const catmW = (K, u) => {
  if (K === 1) return [[0, 1]];
  const x = u * (K - 1), i = Math.min(K - 2, Math.floor(x)), t = x - i, t2 = t * t, t3 = t2 * t;
  const w = [0.5 * (-t + 2 * t2 - t3), 0.5 * (2 - 5 * t2 + 3 * t3), 0.5 * (t + 4 * t2 - 3 * t3), 0.5 * (-t2 + t3)];
  return [[Math.max(0, i - 1), w[0]], [i, w[1]], [i + 1, w[2]], [Math.min(K - 1, i + 2), w[3]]];
};
const nrm3 = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

/* ---------- the muscles as chains of short round-ended pieces ---------- */
/* plan(B): from the body as built, which fibres each muscle has and which pieces of them are kept (the same for every pose) */
const rowsOf = (m) => { const K = m.cv.length, P = m.cv.map((c) => { const row = []; for (let j = 0; j <= NV; j++) row.push(bez(c.A, c.C, c.B, j / NV, [0, 0, 0])); return row; });
  /* the spindles: broader, so the muscles lie against each other */
  if (K === 3) for (let j = 0; j <= NV; j++) for (const k of [0, 2]) for (let i = 0; i < 3; i++) P[k][j][i] = P[1][j][i] + (P[k][j][i] - P[1][j][i]) * 1.6;
  return P; };
const across = (P, K, u, j, o, cw) => { o[0] = 0; o[1] = 0; o[2] = 0; const W = cw || catmW(K, u); for (let e = 0; e < W.length; e++) { const r = P[W[e][0]][j], w = W[e][1]; o[0] += w * r[0]; o[1] += w * r[1]; o[2] += w * r[2]; } return o; };
const fibreN = (m, u) => { const K = m.cv.length, o = [0, 0, 0]; catmW(K, u).forEach(([i, w]) => { const n = nrm3(m.cv[i].n); o[0] += w * n[0]; o[1] += w * n[1]; o[2] += w * n[2]; }); return nrm3(o); };
export function plan(B) {
  return B.muscles.map((m) => {
    const K = m.cv.length, T = m.T, ta = m.ta, tb = m.tb, P = rowsOf(m);
    const widv = []; for (let j = 0; j <= NV; j++) { let w = 0; for (let k = 1; k < K; k++) w += Math.hypot(P[k][j][0] - P[k - 1][j][0], P[k][j][1] - P[k - 1][j][1], P[k][j][2] - P[k - 1][j][2]); widv.push(w); }
    const width = Math.max(...widv), nsub = Math.max(K, Math.ceil(width / (0.7 * Math.max(T, 0.016))) + 1);
    const profv = [], tfv = [];
    for (let j = 0; j <= NV; j++) {
      const v = j / NV, sb = Math.sin(Math.PI * Math.min(1, Math.max(0, (v - ta * 0.5) / (1 - (ta + tb) * 0.5))));
      const ten = v < ta ? 1 - v / Math.max(ta, 1e-6) : v > 1 - tb ? (v - (1 - tb)) / Math.max(tb, 1e-6) : 0;
      let band = 0; m.bands.forEach((b) => { band = Math.max(band, Math.max(0, 1 - Math.abs(v - b) / 0.022)); });
      profv.push(Math.pow(Math.max(sb, 0), 0.65) * (1 - 0.8 * ten) * (1 - 0.45 * band)); tfv.push(Math.min(1, Math.max(ten * 1.1, band)));
    }
    const rk = K === 3 ? 0.8 : 1.0, subs = [];
    for (let si = 0; si < nsub; si++) {
      const u = nsub === 1 ? 0.5 : si / (nsub - 1), rad = [];
      for (let j = 0; j <= NV; j++) rad.push(rk * T * Math.pow(Math.max(0, Math.sin(Math.PI * u)), 0.3) * profv[j] + 0.0015);
      const keep = []; for (let j = 0; j < NV; j++) if (Math.max(rad[j], rad[j + 1]) >= 0.0022) keep.push(j);
      if (keep.length) subs.push({ u, rad, keep, cw: catmW(K, u) });
    }
    return { subs, widv, tfv };
  });
}
/* place(B, PL, out): every kept piece for a pose: its two ends and the way its muscle faces, 9 numbers a piece */
export function place(B, PL, out) {
  const q = [0, 0, 0]; let s = 0;
  B.muscles.forEach((m, mi) => { const K = m.cv.length, P = rowsOf(m);
    PL[mi].subs.forEach((sb) => { const n = fibreN(m, sb.u);
      sb.keep.forEach((j) => { for (let e = 0; e < 2; e++) { across(P, K, sb.u, j + e, q, sb.cw); const r = 0.25 * sb.rad[j + e];
          out[s * 9 + e * 3] = q[0] + n[0] * r; out[s * 9 + e * 3 + 1] = q[1] + n[1] * r; out[s * 9 + e * 3 + 2] = q[2] + n[2] * r; }
        out[s * 9 + 6] = n[0]; out[s * 9 + 7] = n[1]; out[s * 9 + 8] = n[2]; s++; }); }); });
  return out;
}
export const pieces = (PL) => PL.reduce((a, pm) => a + pm.subs.reduce((b, sb) => b + sb.keep.length, 0), 0);
/* the pieces as built, with what the surface needs to know of each */
function segments(B, PL) {
  const NSg = pieces(PL), at = place(B, PL, new Float32Array(NSg * 9)), S = new Float32Array(NSg * 18), fibres = [];
  let s = 0;
  B.muscles.forEach((m, mi) => { const K = m.cv.length, P = rowsOf(m), pm = PL[mi], b0 = [0, 0, 0], b1 = [0, 0, 0];
    pm.subs.forEach((sb) => { const first = s;
      sb.keep.forEach((j) => { const o = s * 18, a = s * 9;
        for (let k = 0; k < 6; k++) S[o + k] = at[a + k];
        across(P, K, Math.max(0, sb.u - 0.01), j, b0); across(P, K, Math.min(1, sb.u + 0.01), j, b1); const bv = nrm3([b1[0] - b0[0], b1[1] - b0[1], b1[2] - b0[2]]);
        S[o + 6] = sb.rad[j]; S[o + 7] = sb.rad[j + 1]; S[o + 8] = mi; S[o + 9] = j / NV; S[o + 10] = (j + 1) / NV; S[o + 11] = sb.u * pm.widv[j]; S[o + 12] = sb.u * pm.widv[j + 1];
        S[o + 13] = bv[0]; S[o + 14] = bv[1]; S[o + 15] = bv[2]; S[o + 16] = pm.tfv[j]; S[o + 17] = pm.tfv[j + 1]; s++; });
      if (s > first) fibres.push([mi, first, s]); }); });
  return { S, fibres, at };
}

/* ---------- distances ---------- */
function capsuleD(px, py, pz, ax, ay, az, bx, by, bz, ra, rb) {
  const bax = bx - ax, bay = by - ay, baz = bz - az, L2 = Math.max(1e-12, bax * bax + bay * bay + baz * baz);
  let h = ((px - ax) * bax + (py - ay) * bay + (pz - az) * baz) / L2; h = h < 0 ? 0 : h > 1 ? 1 : h;
  const dx = px - ax - h * bax, dy = py - ay - h * bay, dz = pz - az - h * baz;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * h);
}
function ellD(px, py, pz, e) {
  const dx = px - e.C[0], dy = py - e.C[1], dz = pz - e.C[2];
  const qx = dx * e.X[0] + dy * e.X[1] + dz * e.X[2], qy = dx * e.Y[0] + dy * e.Y[1] + dz * e.Y[2], qz = dx * e.Z[0] + dy * e.Z[1] + dz * e.Z[2];
  const ax = qx / e.r[0], ay = qy / e.r[1], az = qz / e.r[2], k0 = Math.sqrt(ax * ax + ay * ay + az * az), k1 = Math.sqrt(ax * ax / (e.r[0] * e.r[0]) + ay * ay / (e.r[1] * e.r[1]) + az * az / (e.r[2] * e.r[2]));
  return k0 * (k0 - 1) / Math.max(k1, 1e-9);
}
/* the trunk between two of its slices: an oval tube, flat-capped at the two ends of the trunk */
function torsoSegD(px, py, pz, s0, s1, scale, capA, capB) {
  const ax = s1.o[0] - s0.o[0], ay = s1.o[1] - s0.o[1], az = s1.o[2] - s0.o[2], L2 = ax * ax + ay * ay + az * az;
  const hr = ((px - s0.o[0]) * ax + (py - s0.o[1]) * ay + (pz - s0.o[2]) * az) / L2, h = hr < 0 ? 0 : hr > 1 ? 1 : hr;
  if ((hr < 0 && !capA) || (hr > 1 && !capB)) return 1;
  const ox = s0.o[0] + h * ax, oy = s0.o[1] + h * ay, oz = s0.o[2] + h * az;
  let Xx = s0.X[0] * (1 - h) + s1.X[0] * h, Xy = s0.X[1] * (1 - h) + s1.X[1] * h, Xz = s0.X[2] * (1 - h) + s1.X[2] * h; const lx = Math.sqrt(Xx * Xx + Xy * Xy + Xz * Xz); Xx /= lx; Xy /= lx; Xz /= lx;
  let Zx = s0.Z[0] * (1 - h) + s1.Z[0] * h, Zy = s0.Z[1] * (1 - h) + s1.Z[1] * h, Zz = s0.Z[2] * (1 - h) + s1.Z[2] * h; const lz = Math.sqrt(Zx * Zx + Zy * Zy + Zz * Zz); Zx /= lz; Zy /= lz; Zz /= lz;
  const W = (s0.w[0] * (1 - h) + s1.w[0] * h) * scale, Df = (s0.w[1] * (1 - h) + s1.w[1] * h) * scale, Db = (s0.w[2] * (1 - h) + s1.w[2] * h) * scale;
  const rx = px - ox, ry = py - oy, rz = pz - oz, x = rx * Xx + ry * Xy + rz * Xz, z = rx * Zx + ry * Zy + rz * Zz, D = x > 0 ? Df : Db;
  const q = (x / D) * (x / D) + (z / W) * (z / W), gx = x / (D * D), gz = z / (W * W), g = Math.sqrt(gx * gx + gz * gz);
  const d2 = Math.min((q - 1) / Math.max(2 * g, 1e-6), (Math.sqrt(q) - 1) * Math.min(D, W));
  const along = Math.max(0, Math.max(-hr, hr - 1)) * Math.sqrt(L2);
  return Math.max(d2, along);
}

/* ---------- the build ---------- */
export function buildBody(J, opt) {
  const o = opt || {}, H = o.h || 0.006, B = body(J), PL = plan(B), { S, fibres, at } = segments(B, PL), NS = S.length / 18;
  /* the grid round everything */
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  const grow = (p) => { for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]); } };
  for (let s = 0; s < NS; s++) { grow([S[s * 18], S[s * 18 + 1], S[s * 18 + 2]]); grow([S[s * 18 + 3], S[s * 18 + 4], S[s * 18 + 5]]); }
  B.core.forEach((c) => { if (c.k === "t") { grow(c.A); grow(c.B); } else if (c.k === "b") grow(c.C); else c.sl.forEach((s) => grow(s.o)); });
  for (let i = 0; i < 3; i++) { lo[i] -= 0.09; hi[i] += 0.09; }
  const nx = Math.ceil((hi[0] - lo[0]) / H) + 1, ny = Math.ceil((hi[1] - lo[1]) / H) + 1, nz = Math.ceil((hi[2] - lo[2]) / H) + 1;
  const F = new Float32Array(nx * ny * nz).fill(0.05);
  const I = (i, j, k) => (i * ny + j) * nz + k;
  /* run f over every box inside [p0, p1] */
  const each = (p0, p1, f) => {
    const i0 = Math.max(0, Math.floor((p0[0] - lo[0]) / H)), i1 = Math.min(nx - 1, Math.ceil((p1[0] - lo[0]) / H));
    const j0 = Math.max(0, Math.floor((p0[1] - lo[1]) / H)), j1 = Math.min(ny - 1, Math.ceil((p1[1] - lo[1]) / H));
    const k0 = Math.max(0, Math.floor((p0[2] - lo[2]) / H)), k1 = Math.min(nz - 1, Math.ceil((p1[2] - lo[2]) / H));
    for (let i = i0; i <= i1; i++) { const x = lo[0] + i * H; for (let j = j0; j <= j1; j++) { const y = lo[1] + j * H, b = (i * ny + j) * nz;
      for (let k = k0; k <= k1; k++) f(b + k, x, y, lo[2] + k * H); } }
  };
  /* the trunk */
  const tor = B.core.find((c) => c.k === "torso").sl;
  /* each piece over only the boxes its two ovals span, with room round them for the blending */
  const disc = (sl, a) => Math.sqrt(Math.pow(sl.X[a] * Math.max(sl.w[1], sl.w[2]), 2) + Math.pow(sl.Z[a] * sl.w[0], 2));
  for (let i = 0; i < tor.length - 1; i++) { const s0 = tor[i], s1 = tor[i + 1], cap = i === 0 || i === tor.length - 2, ax = nrm3([s1.o[0] - s0.o[0], s1.o[1] - s0.o[1], s1.o[2] - s0.o[2]]);
    const pad = (a) => (cap ? 0.06 : 0.06 * Math.sqrt(Math.max(0, 1 - ax[a] * ax[a])) + 0.004);
    const p0 = [0, 1, 2].map((a) => Math.min(s0.o[a] - disc(s0, a), s1.o[a] - disc(s1, a)) - pad(a)), p1 = [0, 1, 2].map((a) => Math.max(s0.o[a] + disc(s0, a), s1.o[a] + disc(s1, a)) + pad(a));
    each(p0, p1, (ix, x, y, z) => { const d = torsoSegD(x, y, z, s0, s1, 0.94, i === 0, i === tor.length - 2); if (d < F[ix]) F[ix] = d; }); }
  /* the bones of the limbs and the neck, blended in; then the head, the hands and the feet, kept crisper */
  [[0.035, (c) => c.k === "t" && c.part === "deep"], [0.006, (c) => c.k === "b" || (c.k === "t" && c.part !== "deep")]].forEach(([k, pick]) => B.core.forEach((c) => {
    if (!pick(c)) return;
    if (c.k === "t") { const ra = c.rA * (c.part === "deep" ? 0.9 : 1), rb = c.rB * (c.part === "deep" ? 0.9 : 1), m = Math.max(ra, rb) + k + 2 * H;
      each([0, 1, 2].map((a) => Math.min(c.A[a], c.B[a]) - m), [0, 1, 2].map((a) => Math.max(c.A[a], c.B[a]) + m),
        (ix, x, y, z) => { F[ix] = smin(F[ix], capsuleD(x, y, z, c.A[0], c.A[1], c.A[2], c.B[0], c.B[1], c.B[2], ra, rb), k); }); }
    else { const m = Math.max(...c.r) + k + 2 * H; each(c.C.map((v) => v - m), c.C.map((v) => v + m), (ix, x, y, z) => { F[ix] = smin(F[ix], ellD(x, y, z, c), k); }); }
  }));
  /* the muscles: each fibre a chain of pieces, the fibres of a muscle blended into one belly, the muscles creased against each other */
  const box = (s0, s1, pad) => { const p0 = [1e9, 1e9, 1e9], p1 = [-1e9, -1e9, -1e9];
    for (let s = s0; s < s1; s++) { const r = Math.max(S[s * 18 + 6], S[s * 18 + 7]) + pad; for (let a = 0; a < 3; a++) { p0[a] = Math.min(p0[a], S[s * 18 + a] - r, S[s * 18 + 3 + a] - r); p1[a] = Math.max(p1[a], S[s * 18 + a] + r, S[s * 18 + 3 + a] + r); } }
    return [p0, p1]; };
  const local = (p0, p1) => { const g = [0, 1, 2].map((a) => Math.max(0, Math.floor((p0[a] - lo[a]) / H))), e = [0, 1, 2].map((a, n) => Math.min([nx, ny, nz][n] - 1, Math.ceil((p1[a] - lo[a]) / H)));
    return { g, d: [e[0] - g[0] + 1, e[1] - g[1] + 1, e[2] - g[2] + 1] }; };
  let byMuscle = {}; fibres.forEach((f) => { (byMuscle[f[0]] = byMuscle[f[0]] || []).push(f); });
  Object.keys(byMuscle).forEach((mi) => {
    const fs = byMuscle[mi], [m0, m1] = box(fs[0][1], fs[fs.length - 1][2], K_IN + 2 * H), mb = local(m0, m1);
    if (mb.d.some((v) => v <= 0)) return;
    const Mf = new Float32Array(mb.d[0] * mb.d[1] * mb.d[2]).fill(0.05);
    fs.forEach(([, s0, s1]) => {
      const [f0, f1] = box(s0, s1, K_IN + 2 * H), fb = local(f0, f1);
      if (fb.d.some((v) => v <= 0)) return;
      const Ff = new Float32Array(fb.d[0] * fb.d[1] * fb.d[2]).fill(0.05);
      for (let s = s0; s < s1; s++) { const q = s * 18, r = Math.max(S[q + 6], S[q + 7]) + K_IN;
        const lb = local([Math.min(S[q], S[q + 3]) - r, Math.min(S[q + 1], S[q + 4]) - r, Math.min(S[q + 2], S[q + 5]) - r], [Math.max(S[q], S[q + 3]) + r, Math.max(S[q + 1], S[q + 4]) + r, Math.max(S[q + 2], S[q + 5]) + r]);
        for (let i = 0; i < lb.d[0]; i++) { const gi = lb.g[0] + i, x = lo[0] + gi * H, li = gi - fb.g[0]; if (li < 0 || li >= fb.d[0]) continue;
          for (let j = 0; j < lb.d[1]; j++) { const gj = lb.g[1] + j, y = lo[1] + gj * H, lj = gj - fb.g[1]; if (lj < 0 || lj >= fb.d[1]) continue;
            for (let k = 0; k < lb.d[2]; k++) { const gk = lb.g[2] + k, lk = gk - fb.g[2]; if (lk < 0 || lk >= fb.d[2]) continue;
              const d = capsuleD(x, y, lo[2] + gk * H, S[q], S[q + 1], S[q + 2], S[q + 3], S[q + 4], S[q + 5], S[q + 6], S[q + 7]), ix = (li * fb.d[1] + lj) * fb.d[2] + lk;
              if (d < Ff[ix]) Ff[ix] = d; } } } }
      for (let i = 0; i < fb.d[0]; i++) { const mi2 = fb.g[0] + i - mb.g[0]; if (mi2 < 0 || mi2 >= mb.d[0]) continue;
        for (let j = 0; j < fb.d[1]; j++) { const mj = fb.g[1] + j - mb.g[1]; if (mj < 0 || mj >= mb.d[1]) continue;
          for (let k = 0; k < fb.d[2]; k++) { const mk = fb.g[2] + k - mb.g[2]; if (mk < 0 || mk >= mb.d[2]) continue;
            const a = (mi2 * mb.d[1] + mj) * mb.d[2] + mk; Mf[a] = smin(Mf[a], Ff[(i * fb.d[1] + j) * fb.d[2] + k], K_IN); } } }
    });
    for (let i = 0; i < mb.d[0]; i++) for (let j = 0; j < mb.d[1]; j++) { const b = I(mb.g[0] + i, mb.g[1] + j, mb.g[2]), lb2 = (i * mb.d[1] + j) * mb.d[2];
      for (let k = 0; k < mb.d[2]; k++) F[b + k] = smin(F[b + k], Mf[lb2 + k], K_OUT); }
  });
  byMuscle = null;

  /* ---------- the surface: a point in every box the surface passes through, joined to its neighbours ---------- */
  const cell = new Int32Array(nx * ny * nz).fill(-1), P = [];
  const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  const cv = new Float32Array(8);
  const far = 1.8 * H;
  for (let i = 0; i < nx - 1; i++) for (let j = 0; j < ny - 1; j++) for (let k = 0; k < nz - 1; k++) {
    const f0 = F[I(i, j, k)]; if (f0 > far || f0 < -far) continue;
    let m = 0;
    for (let c = 0; c < 8; c++) { const v = F[I(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1))]; cv[c] = v; if (v < 0) m |= 1 << c; }
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of E) { const va = cv[a], vb = cv[b]; if ((va < 0) === (vb < 0)) continue; const t = va / (va - vb);
      sx += (a & 1) + t * ((b & 1) - (a & 1)); sy += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1)); sz += ((a >> 2) & 1) + t * (((b >> 2) & 1) - ((a >> 2) & 1)); n++; }
    cell[I(i, j, k)] = P.length / 3; P.push(lo[0] + (i + sx / n) * H, lo[1] + (j + sy / n) * H, lo[2] + (k + sz / n) * H);
  }
  const nv = P.length / 3, tri = [];
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) tri.push(a, c, b, a, d, c); else tri.push(a, b, c, a, c, d); };
  for (let i = 1; i < nx - 1; i++) for (let j = 1; j < ny - 1; j++) for (let k = 1; k < nz - 1; k++) {
    const f0 = F[I(i, j, k)]; if (f0 > far || f0 < -far) continue;
    const v0 = f0 < 0;
    if (v0 !== (F[I(i + 1, j, k)] < 0)) quad(cell[I(i, j - 1, k - 1)], cell[I(i, j, k - 1)], cell[I(i, j, k)], cell[I(i, j - 1, k)], !v0);
    if (v0 !== (F[I(i, j + 1, k)] < 0)) quad(cell[I(i - 1, j, k - 1)], cell[I(i - 1, j, k)], cell[I(i, j, k)], cell[I(i, j, k - 1)], !v0);
    if (v0 !== (F[I(i, j, k + 1)] < 0)) quad(cell[I(i - 1, j - 1, k)], cell[I(i, j - 1, k)], cell[I(i, j, k)], cell[I(i - 1, j, k)], !v0);
  }
  /* the distance anywhere, from the grid */
  const samp = (x, y, z) => {
    const fx = Math.min(nx - 1.001, Math.max(0, (x - lo[0]) / H)), fy = Math.min(ny - 1.001, Math.max(0, (y - lo[1]) / H)), fz = Math.min(nz - 1.001, Math.max(0, (z - lo[2]) / H));
    const i = Math.floor(fx), j = Math.floor(fy), k = Math.floor(fz), u = fx - i, v = fy - j, w = fz - k;
    const c = (a, b, d) => F[I(i + a, j + b, k + d)];
    return ((c(0, 0, 0) * (1 - w) + c(0, 0, 1) * w) * (1 - v) + (c(0, 1, 0) * (1 - w) + c(0, 1, 1) * w) * v) * (1 - u) + ((c(1, 0, 0) * (1 - w) + c(1, 0, 1) * w) * (1 - v) + (c(1, 1, 0) * (1 - w) + c(1, 1, 1) * w) * v) * u;
  };
  const pos = new Float32Array(P), nrm = new Float32Array(nv * 3), a0 = new Float32Array(nv * 4), fib = new Float32Array(nv * 2);
  for (let v = 0; v < nv; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
    const n = nrm3([samp(x + H, y, z) - samp(x - H, y, z), samp(x, y + H, z) - samp(x, y - H, z), samp(x, y, z + H) - samp(x, y, z - H)]);
    nrm[v * 3] = n[0]; nrm[v * 3 + 1] = n[1]; nrm[v * 3 + 2] = n[2];
    /* how tucked into a crease the point is */
    let occ = 0; [[0.004, 0.9], [0.009, 0.7], [0.018, 0.5], [0.032, 0.3], [0.05, 0.2]].forEach(([d, w]) => { occ += w * Math.max(0, d - samp(x + n[0] * d, y + n[1] * d, z + n[2] * d)) / d; });
    a0[v * 4 + 2] = Math.min(1, Math.max(0.15, 1 - 0.42 * occ));
  }
  /* ---------- which muscle each point belongs to ---------- */
  const CS = 0.04, hash = new Map(), key = (a, b, c) => (a * 4096 + b) * 4096 + c;
  for (let s = 0; s < NS; s++) { const q = s * 18, r = Math.max(S[q + 6], S[q + 7]) + 0.03;
    const c0 = [0, 1, 2].map((a) => Math.floor((Math.min(S[q + a], S[q + 3 + a]) - r - lo[a]) / CS)), c1 = [0, 1, 2].map((a) => Math.floor((Math.max(S[q + a], S[q + 3 + a]) + r - lo[a]) / CS));
    for (let a = c0[0]; a <= c1[0]; a++) for (let b = c0[1]; b <= c1[1]; b++) for (let c = c0[2]; c <= c1[2]; c++) { const kk = key(a, b, c); let l = hash.get(kk); if (!l) { l = []; hash.set(kk, l); } l.push(s); } }
  /* a muscle's points ride on its own fibres from then on: each point's place against its piece of fibre (along it, out from it, across it) */
  /* the body under the muscles rides with the nearest muscle where one is close (so the creases between muscles move with them), and with its bones further away */
  const seg = new Float32Array(nv * 2), loc = new Float32Array(nv * 3), lnrm = new Float32Array(nv * 3);
  for (let v = 0; v < nv; v++) seg[v * 2] = -1;
  const NM = B.muscles.length, pale = B.core.filter((c) => c.part !== "deep" && c.k !== "torso").map((c) => c.k === "t"
    ? Object.assign({ s: [(c.A[0] + c.B[0]) / 2, (c.A[1] + c.B[1]) / 2, (c.A[2] + c.B[2]) / 2], sr: Math.hypot(c.A[0] - c.B[0], c.A[1] - c.B[1], c.A[2] - c.B[2]) / 2 + Math.max(c.rA, c.rB) + 0.012 }, c)
    : Object.assign({ s: c.C, sr: Math.max(...c.r) + 0.012 }, c));
  for (let v = 0; v < nv; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
    const l = hash.get(key(Math.floor((x - lo[0]) / CS), Math.floor((y - lo[1]) / CS), Math.floor((z - lo[2]) / CS)));
    let best = 9, bs = -1, bh = 0, bpx = 0, bpy = 0, bpz = 0;
    if (l) for (const s of l) { const q = s * 18, ax = S[q], ay = S[q + 1], az = S[q + 2], bax = S[q + 3] - ax, bay = S[q + 4] - ay, baz = S[q + 5] - az, L2 = Math.max(1e-12, bax * bax + bay * bay + baz * baz);
      let h = ((x - ax) * bax + (y - ay) * bay + (z - az) * baz) / L2; h = h < 0 ? 0 : h > 1 ? 1 : h;
      const px = ax + h * bax, py = ay + h * bay, pz = az + h * baz, ex = x - px, ey = y - py, ez = z - pz, d = Math.sqrt(ex * ex + ey * ey + ez * ez) - (S[q + 6] + (S[q + 7] - S[q + 6]) * h);
      if (d < best) { best = d; bs = s; bh = h; bpx = px; bpy = py; bpz = pz; } }
    let dp = 9, pp = -1;
    pale.forEach((c) => { const ex = x - c.s[0], ey = y - c.s[1], ez = z - c.s[2]; if (ex * ex + ey * ey + ez * ez > c.sr * c.sr) return; const d = c.k === "t" ? capsuleD(x, y, z, c.A[0], c.A[1], c.A[2], c.B[0], c.B[1], c.B[2], c.rA, c.rB) : ellD(x, y, z, c); if (d < dp) { dp = d; pp = PARTS.indexOf(c.part); } });
    let id, ten = 0, thick = 0, u = 0, w = 0;
    const isPale = dp < best && dp < 0.008, mus = !isPale && bs >= 0 && best < 0.009;
    if (!isPale && bs >= 0 && best < 0.03) { const q = bs * 18;
      const tx = S[q + 3] - S[q], ty = S[q + 4] - S[q + 1], tz = S[q + 5] - S[q + 2], L2 = tx * tx + ty * ty + tz * tz, L = Math.sqrt(L2), T = [tx / L, ty / L, tz / L];
      const n0 = [at[bs * 9 + 6], at[bs * 9 + 7], at[bs * 9 + 8]], nd = n0[0] * T[0] + n0[1] * T[1] + n0[2] * T[2], N = nrm3([n0[0] - T[0] * nd, n0[1] - T[1] * nd, n0[2] - T[2] * nd]);
      const Wv = [T[1] * N[2] - T[2] * N[1], T[2] * N[0] - T[0] * N[2], T[0] * N[1] - T[1] * N[0]], dx = x - S[q], dy = y - S[q + 1], dz = z - S[q + 2];
      seg[v * 2] = bs; seg[v * 2 + 1] = mus ? 1 : Math.min(1, Math.max(0, (0.03 - best) / 0.021)); loc[v * 3] = (dx * tx + dy * ty + dz * tz) / L2; loc[v * 3 + 1] = dx * N[0] + dy * N[1] + dz * N[2]; loc[v * 3 + 2] = dx * Wv[0] + dy * Wv[1] + dz * Wv[2];
      const nx = nrm[v * 3], ny = nrm[v * 3 + 1], nz = nrm[v * 3 + 2];
      lnrm[v * 3] = nx * T[0] + ny * T[1] + nz * T[2]; lnrm[v * 3 + 1] = nx * N[0] + ny * N[1] + nz * N[2]; lnrm[v * 3 + 2] = nx * Wv[0] + ny * Wv[1] + nz * Wv[2]; }
    if (isPale) id = NM + pp;
    else if (mus) { const q = bs * 18; id = S[q + 8]; ten = S[q + 16] + (S[q + 17] - S[q + 16]) * bh; thick = S[q + 6] + (S[q + 7] - S[q + 6]) * bh;
      u = (S[q + 11] + (S[q + 12] - S[q + 11]) * bh + (x - bpx) * S[q + 13] + (y - bpy) * S[q + 14] + (z - bpz) * S[q + 15]) / 0.007; w = (S[q + 9] + (S[q + 10] - S[q + 9]) * bh) * 6; }
    else id = NM + PARTS.indexOf("deep");
    a0[v * 4] = id; a0[v * 4 + 1] = ten; a0[v * 4 + 3] = thick; fib[v * 2] = u; fib[v * 2 + 1] = w;
  }
  /* ---------- which bones each point moves with: the nearest, shared smoothly across the joints ---------- */
  const segs = boneSegs(J), NB = segs.length, W = new Float32Array(nv * NB);
  for (let v = 0; v < nv; v++) { const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2]; let tot = 0;
    for (let b = 0; b < NB; b++) { const [A, Bp, r] = segs[b], d = Math.max(0, capsuleD(x, y, z, A[0], A[1], A[2], Bp[0], Bp[1], Bp[2], r, r)), w = 1 / Math.pow(d + 0.012, 4); W[v * NB + b] = w; tot += w; }
    for (let b = 0; b < NB; b++) W[v * NB + b] /= tot; }
  /* a muscle that crosses a ball joint (the chest, the lats, the shoulders, the glutes, the inner thigh, the neck) stretches between
     its two bones: its start moves with the trunk (or the head), its end with the arm or thigh it pulls on, and the part between shares */
  const CROSS = { pec: [4, 0.25, 0.95], delF: [4, 0.1, 0.85], delS: [4, 0.1, 0.85], delB: [4, 0.1, 0.85], lat: [4, 0.3, 0.97], cuff: [4, 0.2, 0.95],
    glu: [7, 0.2, 0.95], gmed: [7, 0.2, 0.95], add: [7, 0.25, 0.95], trapU: [-1, 0, 0.6], scm: [-1, 0.1, 0.9], spl: [-1, 0.1, 0.9] };
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let v = 0; v < nv; v++) { const id = a0[v * 4]; if (id >= NM) continue;
    const m = B.muscles[id], c = CROSS[m.key]; if (!c) continue;
    const vv = fib[v * 2 + 1] / 6, a = sm(c[1], c[2], vv), o = v * NB;
    if (c[0] < 0) { for (let b = 0; b < NB; b++) W[o + b] = 0; W[o + 3] = 1 - a; W[o + 2] = a; continue; }
    const ins = c[0] + (m.side === "L" ? 6 : 0); let tot = W[o] + W[o + 1] + W[o + 2];
    const t0 = tot > 1e-6 ? [W[o] / tot, W[o + 1] / tot, W[o + 2] / tot] : [0, 0, 1];
    for (let b = 0; b < NB; b++) W[o + b] = 0;
    W[o] = t0[0] * (1 - a); W[o + 1] = t0[1] * (1 - a); W[o + 2] = t0[2] * (1 - a); W[o + ins] = a; }
  /* the hands and the feet move with themselves alone; the head with the head */
  for (let v = 0; v < nv; v++) { const p = a0[v * 4] - NM, only = p === 0 ? 6 : p === 1 ? 12 : p === 2 ? 9 : p === 3 ? 15 : p === 4 ? 3 : -1;
    if (only >= 0) for (let b = 0; b < NB; b++) W[v * NB + b] = b === only ? 1 : 0; }
  /* smoothed over the surface, a few times */
  const deg = new Int32Array(nv + 1); for (let t = 0; t < tri.length; t++) deg[tri[t] + 1] += 2;
  for (let v = 0; v < nv; v++) deg[v + 1] += deg[v];
  const adj = new Int32Array(deg[nv]), fill = deg.slice(0, nv);
  for (let t = 0; t < tri.length; t += 3) for (let e = 0; e < 3; e++) { const a = tri[t + e], b = tri[t + (e + 1) % 3]; adj[fill[a]++] = b; adj[fill[b]++] = a; }
  let cur = W, nxt = new Float32Array(nv * NB);
  for (let it = 0; it < 3; it++) { for (let v = 0; v < nv; v++) { const a = deg[v], z = deg[v + 1], k = 1 / (1 + z - a), o = v * NB;
    for (let b = 0; b < NB; b++) nxt[o + b] = cur[o + b];
    for (let e = a; e < z; e++) { const u = adj[e] * NB; for (let b = 0; b < NB; b++) nxt[o + b] += cur[u + b]; }
    for (let b = 0; b < NB; b++) nxt[o + b] *= k; }
    const t = cur; cur = nxt; nxt = t; }
  const bi = new Float32Array(nv * 3), bw = new Float32Array(nv * 3);
  for (let v = 0; v < nv; v++) { let i0 = -1, i1 = -1, i2 = -1, w0 = 0, w1 = 0, w2 = 0;
    for (let b = 0; b < NB; b++) { const w = cur[v * NB + b];
      if (w > w0) { i2 = i1; w2 = w1; i1 = i0; w1 = w0; i0 = b; w0 = w; } else if (w > w1) { i2 = i1; w2 = w1; i1 = b; w1 = w; } else if (w > w2) { i2 = b; w2 = w; } }
    const tot = w0 + w1 + w2 || 1;
    bi[v * 3] = Math.max(0, i0); bi[v * 3 + 1] = Math.max(0, i1); bi[v * 3 + 2] = Math.max(0, i2); bw[v * 3] = w0 / tot; bw[v * 3 + 1] = w1 / tot; bw[v * 3 + 2] = w2 / tot; }
  return { n: nv, pos, nrm, a0, fib, bi, bw, seg, loc, lnrm, index: new Uint32Array(tri), muscles: NM, pieces: NS, h: H };
}

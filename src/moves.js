import { DIM, add, sub, mul, norm, seq, both, mirror, mix, solve } from "./figure.js";
import { WORK } from "./movework.js";

/* ================================================================
   THE MOVES (brief 52) — what SHOW ME plays

   Each move is the figure's poses in time (figure.js), with the view
   it opens on, the parts it colours and anything it needs in the room.
   Metres; x forward, y up, z to the figure's right.
   ================================================================ */
const PI = Math.PI;
/* a hand flat on the floor at (x, z), fingers pointing along `a` radians from forward */
const palm = (k, x, z, a) => ({ [k + "h"]: [x, 0.032, z], [k + "hd"]: [Math.cos(a || 0), 0, Math.sin(a || 0)], [k + "hn"]: [0, 1, 0] });
/* a foot on its toes, the ball of it at (x, z), `up` off the floor */
const tip = (k, x, z, up, a) => { const cs = Math.cos(a || 0), sn = Math.sin(a || 0); return { [k + "f"]: [x - 0.07 * cs, 0.147 + (up || 0), z - 0.07 * sn], [k + "fd"]: [0.07 * cs, -0.115, 0.07 * sn] }; };
/* a foot flat on the floor, the ankle over (x, z), toes along `a` */
const sole = (k, x, z, a) => ({ [k + "f"]: [x, DIM.ANK, z], [k + "fd"]: [0.94 * Math.cos(a || 0), -0.34, 0.94 * Math.sin(a || 0)], [k + "fn"]: [0, 1, 0] });
const P = (...parts) => Object.assign({}, ...parts);

/* ---------- the bear line ---------- */
const STEP = 0.22, SWING = 0.4;
const stride = (p) => { const u = ((p % 1) + 1) % 1; if (u < SWING) { const k = u / SWING; return [-STEP / 2 + STEP * k * k * (3 - 2 * k), Math.sin(PI * k)]; } return [STEP / 2 - STEP * (u - SWING) / (1 - SWING), 0]; };
function bearWalk(T) {
  return {
    dur: T, rings: true,
    travel: (t) => [STEP / ((1 - SWING) * T) * t, 0],
    at: (t) => {
      const ph = t / T, A = stride(ph), B = stride(ph + 0.5), bob = 0.006 * Math.cos(4 * PI * ph), tw = (A[0] - B[0]) / STEP;
      const hand = (k, g, z) => { const a = 0.5 * g[1]; return { [k + "h"]: [0.27 + g[0], 0.032 + 0.07 * g[1], z], [k + "hd"]: [Math.cos(a), -Math.sin(a), 0], [k + "hn"]: [Math.sin(a), Math.cos(a), 0] }; };
      return P({ p: [-0.25, 0.65 + bob, 0], c: [0.25, 0.555 + bob, 0], pl: [Math.sin(-0.07 * tw), 0, Math.cos(0.07 * tw)], cl: [Math.sin(0.09 * tw), 0, Math.cos(0.09 * tw)],
        hd: norm([1, 0.06, 0]), re: [-1, 0.1, 0.45], le: [-1, 0.1, -0.45], rk: [1, -0.3, 0.2], lk: [1, -0.3, -0.2] },
        hand("r", A, 0.195), hand("l", B, -0.195), tip("l", -0.5 + A[0], -0.105, 0.055 * A[1]), tip("r", -0.5 + B[0], 0.105, 0.055 * B[1]));
    },
  };
}

/* ---------- standing, lying and sitting, to build on ---------- */
const STAND = { p: [0, 0.943, 0], c: [0, 1.443, 0] };
/* on the back, head towards -x, the figure's right at +z */
const SUPINE = { p: [0, 0.105, 0], c: [-0.5, 0.112, 0], pl: [0, 0, 1], cl: [0, 0, 1] };
/* a leg lying along the floor, toes up */
const lying = (k, x, z) => ({ [k + "f"]: [x, 0.06, z], [k + "fd"]: [0.2, 1, 0], [k + "fn"]: [-1, 0.2, 0] });

/* ---------- RANGE ---------- */
const m9090 = (() => {
  const base = P({ p: [0, 0.125, 0], c: [0.1, 0.612, 0], cl: [0, 0, 1],
    rf: [0.44, 0.05, -0.28], rk: [1, 0.1, 1], rfd: [0.1, -0.05, -1], rfn: [1, 0.3, 0],
    lf: [-0.31, 0.05, -0.56], lk: [1, 0.1, -0.7], lfd: [-1, -0.05, -0.1], lfn: [0, 1, 0],
    rh: [0.22, 0.15, 0.12], rhd: [1, -0.1, 0], rhn: [0, 1, 0], lh: [0.06, 0.15, -0.3], lhd: [0.3, -0.1, -1], lhn: [0, 1, 0] });
  return seq(base, [
    [0.01, null, { hold: 1 }],
    [2.4, P({ c: [0.37, 0.42, 0.02] }, palm("r", 0.66, 0.24, 0), palm("l", 0.66, -0.2, 0)), { hold: 2.6 }],
    [2.0, { c: [0.03, 0.622, 0], rh: [0.22, 0.15, 0.12], rhd: [1, -0.1, 0], lh: [0.06, 0.15, -0.3], lhd: [0.3, -0.1, -1] }],
    [2.0, { c: [0, 0.6, -0.1], cl: [0.82, 0, 0.57], rh: [0.1, 0.15, -0.28], rhd: [0, -0.2, -1], lh: [-0.2, 0.16, -0.3], lhd: [0, -1, 0], lhn: [0, 0, -1], hf: [0.5, 0, -0.87] }, { hold: 2.6 }],
    [1.8, base],
  ]);
})();
const SOFA = [{ box: [-0.48, 0.21, 0, 0.62, 0.42, 1.3], ink: "soft" }, { box: [-0.84, 0.56, 0, 0.16, 0.7, 1.3], ink: "soft" }, { box: [-0.02, 0.025, 0.1, 0.34, 0.05, 0.34], ink: "prop" }];
const mCouch = (() => {
  const base = P({ p: [0.0, 0.525, 0], c: [0.24, 0.965, 0], rf: [-0.16, 0.5, 0.1], rk: [0.3, -1, 0], rfd: [-1, 0.25, 0], rfn: [0, -1, 0],
    lk: [1, 0.5, 0], rh: [0.36, 0.6, -0.02], rhd: [1, -0.3, -0.3], rhn: [0, 1, 0], lh: [0.4, 0.6, -0.2], lhd: [1, -0.3, 0], lhn: [0, 1, 0], re: [-0.3, -0.5, 1], le: [-0.3, -0.5, -1] }, sole("l", 0.5, -0.12, 0));
  return seq(base, [
    [0.01, null, { hold: 1 }],
    [2.4, { p: [0.07, 0.53, 0], c: [0.06, 1.03, 0], rh: [0.13, 0.63, 0.2], rhd: [0.6, -0.8, -0.2], rhn: [0.3, 0.2, 1], lh: [0.13, 0.63, -0.2], lhd: [0.6, -0.8, 0.2], lhn: [0.3, 0.2, -1], re: [-1, 0, 0.6], le: [-1, 0, -0.6] }, { hold: 3.2 }],
    [2.0, base],
  ]);
})();
const mHam = (() => {
  const arms = P({ rh: [-0.18, 0.04, 0.33], rhd: [1, 0, 0.1], rhn: [0, 1, 0], lh: [-0.18, 0.04, -0.33], lhd: [1, 0, -0.1], lhn: [0, 1, 0], re: [0, 0.25, 1], le: [0, 0.25, -1] });
  const base = P(SUPINE, { p: [-0.26, 0.105, 0], c: [-0.76, 0.112, 0], rf: [0.07, 0.74, 0.1], rk: [-1, 1, 0], rfd: [-1, 0.2, 0], rfn: [0.2, -1, 0] }, lying("l", 0.615, -0.1), arms,
    { rh: [-0.44, 0.04, 0.33], lh: [-0.44, 0.04, -0.33] });
  return seq(base, [
    [0.01, null, { hold: 1 }],
    [2.6, P({ p: [0, 0.105, 0], c: [-0.5, 0.112, 0], rf: [0.06, 0.935, 0.1] }, lying("l", 0.875, -0.1), arms), { hold: 3.4 }],
    [2.2, base],
  ]);
})();
const DOOR = [{ box: [0.16, 1.0, 0.12, 0.1, 2.0, 0.16], ink: "wood" }, { box: [0.16, 1.0, -0.78, 0.1, 2.0, 0.16], ink: "wood" }];
const mFrog = (() => {
  const legs = { rf: [-0.42, 0.05, 0.5], lf: [-0.42, 0.05, -0.5], rk: [0.6, -0.3, 1], lk: [0.6, -0.3, -1], rfd: [-0.2, -0.1, 1], rfn: [-1, 0.3, 0], lfd: [-0.2, -0.1, -1], lfn: [-1, 0.3, 0] };
  const arms = P(palm("r", 0.8, 0.17, 0), palm("l", 0.8, -0.17, 0), { re: [-1, -1, 0.15], le: [-1, -1, -0.15] });
  const fwd = P({ p: [0.03, 0.25, 0], c: [0.53, 0.325, 0] }, legs, arms), back = { p: [-0.16, 0.135, 0], c: [0.335, 0.262, 0] };
  return seq(fwd, [[1.6, back], [1.6, fwd], [1.6, back], [1.6, fwd], [1.8, { p: [-0.19, 0.125, 0], c: [0.305, 0.25, 0] }, { hold: 3 }], [1.8, fwd]]);
})();
const mLowBack = (() => {
  const base = P(SUPINE, { rf: [0.42, 0.075, 0.1], lf: [0.42, 0.075, -0.1], rk: [0, 1, 0], lk: [0, 1, 0], rfd: [0.94, -0.34, 0], lfd: [0.94, -0.34, 0], rfn: [0, 1, 0], lfn: [0, 1, 0],
    rh: [-0.5, 0.04, 0.72], rhd: [0, 0, 1], rhn: [0, -1, 0], lh: [-0.5, 0.04, -0.72], lhd: [0, 0, -1], lhn: [0, -1, 0], hf: [0, 1, 0] });
  return seq(base, [
    [0.01, null, { hold: 0.8 }],
    [2.6, { p: [0, 0.13, 0.02], pl: [0, -0.85, 0.53], rf: [0.44, 0.055, 0.12], lf: [0.46, 0.15, 0.02], rk: [0, 0.12, 1], lk: [0, 0.3, 1], rfd: [0.94, -0.1, 0.3], lfd: [0.94, -0.1, 0.3], rfn: [0, 0.3, 1], lfn: [0, 0.3, 1], hf: [0, 0.5, -0.87] }, { hold: 3 }],
    [2.2, base],
  ]);
})();
const BAR = [{ tube: [0, 2.05, -0.62, 0, 2.05, 0.62], r: 0.016, ink: "steel" }, { tube: [0, 0, -0.62, 0, 2.05, -0.62], r: 0.026, ink: "steel" }, { tube: [0, 0, 0.62, 0, 2.05, 0.62], r: 0.026, ink: "steel" }];
const mHang = (() => {
  const grip = { rh: [0, 2.035, 0.27], lh: [0, 2.035, -0.27], rhd: [0, 1, 0], lhd: [0, 1, 0], rhn: [-1, 0, 0], lhn: [-1, 0, 0] };
  const feet = { rf: [-0.03, 0.15, 0.1], lf: [-0.03, 0.15, -0.1], rfd: [0.45, -1, 0], lfd: [0.45, -1, 0], rfn: [1, 0.45, 0], lfn: [1, 0.45, 0] };
  const base = P({ p: [-0.02, 1.0, 0], c: [0, 1.5, 0], hd: [0.12, 1, 0] }, grip, feet);
  return seq(base, [[2.4, { p: [-0.035, 0.988, 0], c: [0, 1.488, 0] }, { hold: 1.2 }], [2.4, base, { hold: 0.6 }]]);
})();

const mCross = (() => {
  const base = P(SUPINE, lying("r", 0.875, 0.1), lying("l", 0.875, -0.1), { rh: [-0.2, 0.04, 0.34], rhd: [1, 0, 0], rhn: [0, 1, 0], re: [0, 0.3, 1], lh: [-0.2, 0.04, -0.34], lhd: [1, 0, 0], lhn: [0, 1, 0], le: [0, 0.3, -1] });
  const across = { rh: [-0.5, 0.275, -0.27], rhd: [0, 0, -1], rhn: [0, 1, 0], re: [0, 1, 0.2], lh: [-0.47, 0.33, -0.03], lhd: [-0.2, -0.3, 1], lhn: [0.3, 1, 0], le: [0.2, 0.4, -1] };
  return seq(base, [
    [0.01, null, { hold: 0.8 }], [2.2, across, { hold: 1.6 }],
    [1.4, { rh: [-0.52, 0.25, -0.33], lh: [-0.49, 0.3, -0.08] }, { hold: 3 }], [2, base],
  ]);
})();
const mTowel = (() => {
  const base = P(STAND, { rh: [-0.15, 1.5, 0.08], re: [0.1, 1, 0.25], rhd: [-0.2, -1, -0.2], rhn: [-1, 0.2, 0], lh: [-0.165, 1.1, -0.04], le: [-0.7, -0.3, -1], lhd: [0.1, 1, 0.3], lhn: [-1, 0, 0] });
  return seq(base, [
    [0.01, null, { hold: 1 }], [1.8, { rh: [-0.15, 1.545, 0.08], lh: [-0.165, 1.16, -0.02] }, { hold: 2 }],
    [1.8, { rh: [-0.15, 1.585, 0.08], lh: [-0.165, 1.215, 0] }, { hold: 2.6 }], [2, base],
  ]);
})();
const mNeck = (() => {
  const base = P(STAND, { hd: [0, 1, 0], hf: [1, 0, 0] }), mid = { hd: [0, 1, 0], hf: [1, 0, 0] };
  return seq(base, [
    [0.01, null, { hold: 0.6 }],
    [1.8, { hf: [0.2, 0, 0.98] }, { hold: 1.6 }], [1.4, mid], [1.8, { hf: [0.2, 0, -0.98] }, { hold: 1.6 }], [1.4, mid],
    [1.6, { hd: [0, 0.82, 0.57] }, { hold: 1.6 }], [1.3, mid], [1.6, { hd: [0, 0.82, -0.57] }, { hold: 1.6 }], [1.3, mid],
    [1.6, { hd: [0.6, 0.8, 0], hf: [0.8, -0.6, 0] }, { hold: 1.6 }], [1.4, mid],
  ]);
})();
const fold = (z) => ({ rh: [0.2, 1.21, z - 0.1], rhd: [0.2, 0.1, -1], rhn: [1, 0, 0], re: [0.3, -1, 0.6], lh: [0.21, 1.25, z + 0.1], lhd: [0.2, 0.1, 1], lhn: [1, 0, 0], le: [0.3, -1, -0.6] });
const mBalance = (() => {
  const two = P(STAND, sole("r", 0, 0.1, 0), sole("l", 0, -0.1, 0), fold(0));
  const up = (z) => P({ p: [0, 0.943, 0.05 + z], c: [0, 1.443, 0.055 + z], lf: [-0.13, 0.3, -0.08], lfd: [0.5, -1, 0], lfn: [1, 0.5, 0], lk: [1, 0, -0.1] }, fold(0.055 + z));
  return seq(two, [[0.01, null, { hold: 0.7 }], [1.4, up(0)], [1.5, up(0.012)], [1.5, up(-0.01)], [1.5, up(0.008)], [1.5, up(0)], [1.4, two]]);
})();
const mReach = (() => {
  const hips = (p) => ({ rh: [p[0] + 0.04, p[1] + 0.05, p[2] + 0.2], rhd: [0.6, -0.7, -0.4], rhn: [0.3, 0.3, 1], re: [-0.6, 0, 1], lh: [p[0] + 0.04, p[1] + 0.05, p[2] - 0.2], lhd: [0.6, -0.7, 0.4], lhn: [0.3, 0.3, -1], le: [-0.6, 0, -1] });
  const up = P({ p: [0, 0.905, 0.05], c: [0.02, 1.405, 0.05], lf: [0.02, 0.22, -0.06], lfd: [0.7, -0.7, 0], lfn: [0.7, 0.7, 0], lk: [1, 0, -0.1], rk: [1, 0, 0.1] }, sole("r", 0, 0.1, 0), hips([0, 0.905, 0.05]));
  const dn = (c, f, fd) => P({ p: [-0.05, 0.82, 0.05], c, lf: f, lfd: fd, lfn: [0, 1, 0] }, hips([-0.05, 0.82, 0.05]));
  return seq(up, [
    [0.01, null, { hold: 0.5 }],
    [1.6, dn([-0.06, 1.315, 0.05], [0.38, 0.1, -0.05], [0.85, -0.5, 0]), { hold: 0.9 }], [1.3, up],
    [1.6, dn([0.13, 1.3, 0.05], [-0.38, 0.1, -0.38], [-0.5, -0.6, -0.6]), { hold: 0.9 }], [1.3, up],
    [1.6, dn([0.13, 1.3, 0.04], [-0.38, 0.1, 0.26], [-0.6, -0.6, 0.5]), { hold: 0.9 }], [1.3, up],
  ]);
})();
const mChild = (() => {
  const legs = { rf: [-0.35, 0.05, 0.06], lf: [-0.35, 0.05, -0.06], rfd: [-1, -0.05, 0], lfd: [-1, -0.05, 0], rfn: [0, -1, 0], lfn: [0, -1, 0], rk: [1, 0.02, 0.5], lk: [1, 0.02, -0.5] };
  const mid = P({ p: [-0.33, 0.2, 0], c: [0.12, 0.165, 0], cl: [0, 0, 1], hd: [1, -0.25, 0], hf: [0.25, -1, 0] }, legs, palm("r", 0.66, 0.17, 0), palm("l", 0.66, -0.17, 0), { re: [0, 0.3, 1], le: [0, 0.3, -1] });
  const side = (s) => P({ c: [0.11, 0.165, 0.07 * s], cl: [-0.36 * s, 0, 0.93], hd: [1, -0.25, 0.3 * s] }, palm("r", s > 0 ? 0.5 : 0.6, 0.17 + 0.27 * s, 0.4 * s), palm("l", s > 0 ? 0.6 : 0.5, -0.17 + 0.27 * s, 0.4 * s));
  return seq(mid, [[0.01, null, { hold: 2.4 }], [2, side(1), { hold: 2.4, lift: { rh: 0.03, lh: 0.03 } }], [2, mid, { hold: 0.8 }], [2, side(-1), { hold: 2.4 }], [2, mid]]);
})();

/* ---------- the primal practice ---------- */
const mWrist = (() => {
  const legs = { rf: [-0.69, 0.05, 0.1], lf: [-0.69, 0.05, -0.1], rfd: [-1, -0.05, 0], lfd: [-1, -0.05, 0], rfn: [0, -1, 0], lfn: [0, -1, 0], rk: [1, -0.3, 0], lk: [1, -0.3, 0] };
  const hands = (ang) => P(palm("r", 0.27, 0.19, ang), palm("l", 0.27, -0.19, -ang));
  const base = P({ p: [-0.25, 0.5, 0], c: [0.25, 0.55, 0], cl: [0, 0, 1], re: [-1, 0, 0.3], le: [-1, 0, -0.3] }, legs, hands(0));
  const fwd = { p: [-0.13, 0.49, 0], c: [0.37, 0.535, 0] }, back = { p: [-0.34, 0.49, 0], c: [0.16, 0.535, 0] }, home = { p: base.p, c: base.c };
  const up = { lift: { rh: 0.05, lh: 0.05 } }, tilt = norm([1, -0.5, 0]);
  const heel = { rh: [0.262, 0.094, 0.19], lh: [0.262, 0.094, -0.19], rhd: tilt, lhd: tilt }, flat = hands(0);
  return seq(base, [
    [0.01, null, { hold: 0.4 }], [1, fwd], [1.1, back], [1.1, fwd], [0.9, home],
    [0.6, hands(PI / 2), up], [0.6, hands(PI * 0.97), up], [1, back], [0.9, home], [1, back], [0.9, home],
    [0.6, hands(PI / 2), up], [0.6, flat, up],
    [0.5, heel, { hold: 0.25 }], [0.5, flat], [0.5, heel, { hold: 0.25 }], [0.5, flat], [0.5, heel, { hold: 0.25 }], [0.5, flat],
  ]);
})();
const mDog = (() => {
  const dog = P({ p: [-0.2, 0.83, 0], c: [0.121, 0.447, 0], cl: [0, 0, 1], bow: [-0.77, -0.64, 0], hd: [0.64, -0.77, 0], hf: [-0.77, -0.64, 0], rk: [1, 0.3, 0], lk: [1, 0.3, 0], re: [0, 0.3, 1], le: [0, 0.3, -1],
    rf: [-0.63, 0.1, 0.1], lf: [-0.63, 0.1, -0.1], rfd: [0.94, -0.34, 0], lfd: [0.94, -0.34, 0], rfn: [0.34, 0.94, 0], lfn: [0.34, 0.94, 0] }, palm("r", 0.47, 0.19, 0), palm("l", 0.47, -0.19, 0));
  const cobra = { p: [0.2, 0.2, 0], c: [0.45, 0.575, 0], bow: [0.8, -0.6, 0], hd: [0.3, 1, 0], hf: [1, -0.1, 0], rk: [0, -1, 0], lk: [0, -1, 0], re: [-1, 0, 0.4], le: [-1, 0, -0.4],
    rf: [-0.62, 0.13, 0.1], lf: [-0.62, 0.13, -0.1], rfd: [0.3, -0.95, 0], lfd: [0.3, -0.95, 0], rfn: [0.95, 0.3, 0], lfn: [0.95, 0.3, 0] };
  return seq(dog, [[0.01, null, { hold: 2.6 }], [2.2, cobra, { hold: 2.6 }], [2.2, dog]]);
})();
/* a bear walk with other numbers: o = { T, step, p, c, hx, hz, fx, fz, heel } */
function bearGait(o) {
  const st = (ph) => { const g = stride(ph); return [g[0] * o.step / STEP, g[1]]; };
  return {
    dur: o.T, rings: true,
    travel: (t) => [o.step / ((1 - SWING) * o.T) * t, 0],
    at: (t) => {
      const ph = t / o.T, A = st(ph), B = st(ph + 0.5), bob = 0.006 * Math.cos(4 * PI * ph), tw = (A[0] - B[0]) / o.step;
      const hand = (k, g, z) => { const a = 0.5 * g[1]; return { [k + "h"]: [o.hx + g[0], 0.032 + 0.07 * g[1], z], [k + "hd"]: [Math.cos(a), -Math.sin(a), 0], [k + "hn"]: [Math.sin(a), Math.cos(a), 0] }; };
      const foot = (k, g, z) => ({ [k + "f"]: [o.fx + g[0], o.heel + 0.05 * g[1], z], [k + "fd"]: [0.81, -0.584, 0], [k + "fn"]: [0.584, 0.81, 0] });
      return P({ p: [o.p[0], o.p[1] + bob, 0], c: [o.c[0], o.c[1] + bob, 0], pl: [Math.sin(-0.07 * tw), 0, Math.cos(0.07 * tw)], cl: [Math.sin(0.08 * tw), 0, Math.cos(0.08 * tw)],
        bow: [-0.77, -0.64, 0], hd: [0.64, -0.77, 0], hf: [-0.77, -0.64, 0], re: [0, 0.3, 1], le: [0, 0.3, -1], rk: [1, 0.3, 0.1], lk: [1, 0.3, -0.1] },
        hand("r", A, o.hz), hand("l", B, -o.hz), foot("l", A, -o.fz), foot("r", B, o.fz));
    },
  };
}
const mHighBear = bearGait({ T: 2.8, step: 0.16, p: [-0.2, 0.8], c: [0.12, 0.42], hx: 0.4, hz: 0.19, fx: -0.6, fz: 0.105, heel: 0.11 });
const mGorilla = (() => {
  const S = 0.24;
  const body = (z, lean) => ({ p: [-0.15, 0.27, z + 0.3 * lean], c: [0.26, 0.555, z + 0.62 * lean], cl: [0, 0, 1], hd: [0.75, 0.66, 0], hf: [0.9, -0.4, 0] });
  const hands = (z) => P(palm("r", 0.36, z + 0.17, 0), palm("l", 0.36, z - 0.17, 0));
  const fr = (z) => sole("r", 0, z + 0.3, 0.4), fl = (z) => sole("l", 0, z - 0.3, -0.4);
  const base = P(body(0, 0), hands(0), fr(0), fl(0), { rk: [1, 0.5, 0.8], lk: [1, 0.5, -0.8], re: [-0.3, 0, 1], le: [-0.3, 0, -1] });
  const hop = { lift: { rh: 0.07, lh: 0.07 } }, steps = [[0.01, null, { hold: 0.5 }]];
  const go = (z0, dir) => {
    const z1 = z0 + dir * S, lead = dir > 0 ? fr : fl, trail = dir > 0 ? fl : fr, lk = dir > 0 ? "rf" : "lf", tk = dir > 0 ? "lf" : "rf";
    steps.push([0.55, P(hands(z1), body(z0, dir * S)), hop]);
    steps.push([0.45, P(lead(z1), body(z0 + dir * S * 0.5, dir * S * 0.5)), { lift: { [lk]: 0.05 } }]);
    steps.push([0.45, P(trail(z1), body(z1, 0)), { lift: { [tk]: 0.05 }, hold: 0.25 }]);
  };
  go(0, 1); go(S, 1); go(2 * S, -1); go(S, -1);
  return seq(base, steps);
})();
const mSwitch = (() => {
  /* the crab lands turned: head along A, right side along R, on the floor plane */
  const A = [0.736, -0.677], R = [-0.677, -0.736];
  const bear = P({ p: [-0.25, 0.65, 0], c: [0.25, 0.555, 0], pl: [0, 0, 1], cl: [0, 0, 1], hd: norm([1, 0.06, 0]), hf: [0, -1, 0], re: [-1, 0.1, 0.45], le: [-1, 0.1, -0.45], rk: [1, -0.3, 0.2], lk: [1, -0.3, -0.2],
    rfn: [0.85, 0.52, 0], lfn: [0.85, 0.52, 0] }, palm("r", 0.27, 0.195, 0), palm("l", 0.27, -0.195, 0), tip("r", -0.5, 0.105), tip("l", -0.5, -0.105));
  /* (the free hand is well clear of its own shoulder at the top, a forearm's length up, not beside the neck; and the foot
     that steps through passes in front of the planted foot's toes, not through the foot. A man's shoulders and feet are
     thick where the diagram's are lines) */
  const mid = P({ p: [-0.22, 0.5, 0], c: [0.24, 0.66, -0.13], pl: [-0.15, 1, 0.1], cl: [-0.25, 1, -0.1], hd: [1, 0.25, -0.2], hf: [0, 0, 1], rh: [0.19, 1.17, -0.34], rhd: [-0.2, 1, -0.3], rhn: [0, 0, -1], re: [-1, 0, 0],
    lf: [-0.2, 0.14, 0.12], lfd: [-0.3, -0.5, 0.8], lfn: [-0.5, 0.6, 0.6], lk: [0.6, 0.2, 1], rk: [0.4, 0.3, 1] }, tip("r", -0.5, 0.105, 0, 1.2), { rfn: [0.3, 0.52, 0.8] });
  const crab = P({ p: [-0.182, 0.23, -0.038], c: [0.127, 0.5, -0.322], pl: [R[0], 0, R[1]], cl: [R[0], 0, R[1]], hd: [0.45, 0.85, -0.4], hf: [-0.55, 0.6, 0.5], re: [A[0], 0, A[1]], le: [A[0], 0, A[1]],
    rh: [0.02, 0.032, -0.48], rhd: [0.08, 0, -1], rhn: [0, 1, 0], rk: [0, 1, 0], lk: [0, 1, 0] }, sole("r", -0.5, 0.1, 2.398), sole("l", -0.412, 0.303, 2.398));
  const home = P(bear), back = P(mid);
  /* the free hand never goes straight from the floor under his chest to above his shoulder (that line runs through his
     chest): as the chest turns open the hand swings out in front of it, and on the way down to the floor behind him it
     swings out behind his back */
  const open = { rh: [0.07, 0, 0.6], soft: true }, round = { rh: [-0.2, 0, -0.28], soft: true };
  /* (the last of the hand's way back down to the floor is slowed: it is over its place, a hand's breadth up, an eighth
     before the end, and sets down from there, so the arm takes his weight over a few frames and not in one) */
  const nearly = P(mix(back, home, 0.88), { rh: [home.rh[0], home.rh[1] + 0.07, home.rh[2]] });
  return both(bear, [[0.01, null, { hold: 0.9 }], [1.25, mid, { lin: true, lift: open }], [1.25, crab, { lin: true, hold: 1.3, lift: round }], [1.25, back, { lin: true, lift: round }],
    [1.05, nearly, { lin: true, lift: open }], [0.2, home, { lin: true, hold: 0.4 }]], 0.01);
})();
const mRoll = (() => {
  const W = 0.36, long = (z) => P({ rh: [-1.04, 0.05, z + 0.2], lh: [-1.04, 0.05, z - 0.2], rhd: [-1, 0, 0], lhd: [-1, 0, 0], rhn: [0, 1, 0], lhn: [0, 1, 0], re: [0, 1, 0.3], le: [0, 1, -0.3] });
  const sup = P(SUPINE, long(0), lying("r", 0.875, 0.1), lying("l", 0.875, -0.1), { hf: [0, 1, 0], rk: [0, 1, 0], lk: [0, 1, 0] });
  const reach = { rh: [-0.72, 0.2, -0.3], rhd: [-0.6, 0, -0.8], rhn: [0, 1, 0], re: [0, 1, 0], hf: [0, 0.4, -0.9], c: [-0.5, 0.16, -0.04], cl: [0, 0.55, 0.83] };
  const side = { c: [-0.5, 0.2, -0.14], cl: [0, 1, 0.05], p: [0, 0.13, -0.05], pl: [0, 0.6, 0.8], hf: [0, -0.2, -1], rh: [-0.85, 0.08, -0.4], rf: [0.875, 0.1, 0.03], rfd: [0.3, 0.6, -0.5], lfd: [0.3, 0.7, -0.5] };
  const most = { c: [-0.5, 0.14, -0.3], cl: [0, 0.3, -0.95], p: [0, 0.19, -0.2], pl: [0, 1, -0.1], hf: [0, -0.9, -0.4], rh: [-1.0, 0.05, -0.5], rhd: [-1, 0, 0], rhn: [0, 1, 0], lh: [-1.04, 0.05, -0.18],
    rf: [0.855, 0.14, -0.2], lf: [0.865, 0.06, -0.14], rfd: [0.6, 0, -0.8], lfd: [0.6, 0, -0.8], rfn: [0, 0, 1], lfn: [0, 0, 1], rk: [0, 0, -1], lk: [0, 0, -1] };
  const prone = { p: [0, 0.115, -W], c: [-0.5, 0.125, -W], pl: [0, 0, -1], cl: [0, 0, -1], hf: [0, -1, 0], rh: [-1.04, 0.04, -W - 0.2], lh: [-1.04, 0.04, -W + 0.2], re: [0, 1, -0.3], le: [0, 1, 0.3],
    rf: [0.875, 0.06, -W - 0.1], lf: [0.875, 0.06, -W + 0.1], rfd: [1, -0.2, 0], lfd: [1, -0.2, 0], rfn: [0, -1, 0], lfn: [0, -1, 0], rk: [0, -1, 0], lk: [0, -1, 0] };
  const pick = (q, base) => { const o = {}; Object.keys(q).forEach((k) => { o[k] = base[k]; }); return o; };
  const all = P(reach, side, most, prone), home = pick(all, sup);
  return both(sup, [[0.01, null, { hold: 0.8 }], [1.1, reach], [1.1, side, { lin: true }], [1.1, most, { lin: true }], [1.0, prone, { hold: 1.2 }],
    [1.0, P(pick(all, P(sup, reach, side, most)), most), { lin: true }], [1.1, P(pick(all, P(sup, reach, side)), side, { rh: [-0.75, 0.75, 0.15], rhd: [-0.5, 0.6, 0.6] }), { lin: true }], [1.1, P(pick(all, P(sup, reach)), reach, { rh: [-0.95, 0.2, 0.35], rhd: [-1, 0, 0.3] }), { lin: true }], [1.1, home, { hold: 0.5 }]], 0.01);
})();

/* the crab walk, feet first: head towards -x, travelling +x */
function crabGait(T, step) {
  const st = (ph) => { const g = stride(ph); return [g[0] * step / STEP, g[1]]; };
  return {
    dur: T, rings: true,
    travel: (t) => [step / ((1 - SWING) * T) * t, 0],
    at: (t) => {
      const ph = t / T, A = st(ph), B = st(ph + 0.5), bob = 0.005 * Math.cos(4 * PI * ph);
      const hand = (k, g, z) => ({ [k + "h"]: [-0.45 + g[0], 0.032 + 0.06 * g[1], z], [k + "hd"]: [0, -0.3 * g[1], z > 0 ? 1 : -1], [k + "hn"]: [0, 1, 0] });
      const foot = (k, g, z) => ({ [k + "f"]: [0.34 + g[0], DIM.ANK + 0.05 * g[1], z], [k + "fd"]: [0.94, -0.34, 0], [k + "fn"]: [0.34, 0.94, 0] });
      return P({ p: [0, 0.2 + bob, 0], c: [-0.42, 0.47 + bob, 0], pl: [0, 0, 1], cl: [0, 0, 1], hd: [-0.84, 0.54, 0], hf: [0.54, 0.84, 0], re: [-1, 0, 0.3], le: [-1, 0, -0.3], rk: [0, 1, 0.1], lk: [0, 1, -0.1] },
        hand("r", A, 0.21), hand("l", B, -0.21), foot("l", A, -0.1), foot("r", B, 0.1));
    },
  };
}
/* Flow A and Flow B's own: the cat-camel, the frog on the hands, the hang with the feet off the floor */
const mCat = (() => {
  const legs = { rf: [-0.69, 0.05, 0.1], lf: [-0.69, 0.05, -0.1], rfd: [-1, -0.05, 0], lfd: [-1, -0.05, 0], rfn: [0, -1, 0], lfn: [0, -1, 0], rk: [1, -0.3, 0], lk: [1, -0.3, 0] };
  const flat = P({ p: [-0.25, 0.5, 0], c: [0.25, 0.55, 0], cl: [0, 0, 1], bow: [0, 1, 0], hd: [1, 0, 0], hf: [0, -1, 0], re: [-1, 0, 0.3], le: [-1, 0, -0.3] }, legs, palm("r", 0.27, 0.19, 0), palm("l", 0.27, -0.19, 0));
  const cat = { p: [-0.235, 0.5, 0], c: [0.235, 0.555, 0], bow: [0, 1, 0], hd: [0.55, -0.83, 0], hf: [-0.83, -0.55, 0] };
  const camel = { p: [-0.235, 0.5, 0], c: [0.235, 0.54, 0], bow: [0, -1, 0], hd: [0.75, 0.66, 0], hf: [0.66, -0.75, 0] };
  const mid = { p: flat.p, c: flat.c, hd: flat.hd, hf: flat.hf };
  return seq(flat, [[0.01, null, { hold: 0.5 }], [1.6, cat, { hold: 1.2 }], [1.1, P(mid, { bow: [0, 1, 0] })], [0.01, { bow: [0, -1, 0] }], [1.1, camel, { hold: 1.2 }], [1.1, P(mid, { bow: [0, -1, 0] })], [0.01, { bow: [0, 1, 0] }]]);
})();
const mFrogRocks = (() => {
  const legs = { rf: [-0.42, 0.05, 0.5], lf: [-0.42, 0.05, -0.5], rk: [0.6, -0.3, 1], lk: [0.6, -0.3, -1], rfd: [-0.2, -0.1, 1], rfn: [-1, 0.3, 0], lfd: [-0.2, -0.1, -1], lfn: [-1, 0.3, 0] };
  const fwd = P({ p: [0.03, 0.25, 0], c: [0.45, 0.52, 0], cl: [0, 0, 1], re: [-1, 0, 0.3], le: [-1, 0, -0.3] }, legs, palm("r", 0.5, 0.19, 0), palm("l", 0.5, -0.19, 0));
  const back = { p: [-0.16, 0.135, 0], c: [0.25, 0.43, 0] }, home = { p: fwd.p, c: fwd.c };
  return seq(fwd, [[0.01, null, { hold: 0.4 }], [1.6, back], [1.6, home], [1.6, back], [1.6, home], [1.6, back, { hold: 3 }], [1.6, home]]);
})();
const mDeadHang = (() => {
  const H = 2.3, grip = { rh: [0, H - 0.015, 0.27], lh: [0, H - 0.015, -0.27], rhd: [0, 1, 0], lhd: [0, 1, 0], rhn: [-1, 0, 0], lhn: [-1, 0, 0] };
  const feet = (x) => ({ rf: [x, 0.42, 0.1], lf: [x, 0.42, -0.1], rfd: [0.45, -1, 0], lfd: [0.45, -1, 0], rfn: [1, 0.45, 0], lfn: [1, 0.45, 0] });
  const base = P({ p: [-0.01, H - 1.045, 0], c: [0, H - 0.545, 0], hd: [0.1, 1, 0] }, grip, feet(0.02));
  return seq(base, [[2.2, P({ p: [0.012, H - 1.045, 0] }, feet(0.05)), { hold: 0.3 }], [2.2, base, { hold: 0.3 }]]);
})();
const BAR_HIGH = [{ tube: [0, 2.3, -0.62, 0, 2.3, 0.62], r: 0.016, ink: "steel" }, { tube: [0, 0, -0.62, 0, 2.3, -0.62], r: 0.026, ink: "steel" }, { tube: [0, 0, 0.62, 0, 2.3, 0.62], r: 0.026, ink: "steel" }];
/* a pose turned about the upright axis and moved along the floor, for the flows that change direction */
const POS = ["p", "c", "rh", "lh", "rf", "lf"];
const place = (q, cs, sn, dx, dz) => { const o = {}; Object.keys(q).forEach((k) => { const v = q[k], x = v[0] * cs - v[2] * sn, z = v[0] * sn + v[2] * cs; o[k] = POS.indexOf(k) >= 0 ? [x + dx, v[1], z + dz] : [x, v[1], z]; }); return o; };
/* Flow 1: four steps of the bear, switch, four steps of the crab, switch back; then the same again mirrored */
export const FLOW_CRAB_STEP = 0.19022;
const FLOW = (() => {
  const TB = 2.2, TC = 2.4, SW = 1.15, CS = -0.736, SN = 0.677, bear = bearWalk(TB), crab = crabGait(TC, FLOW_CRAB_STEP);
  const fullB = (q) => P({ hf: [0, -1, 0], rfn: [0.85, 0.52, 0], lfn: [0.85, 0.52, 0] }, q);
  const bw = (t) => { const o = bear.travel(t); return place(fullB(bear.at(t)), 1, 0, o[0], 0); };
  const cw = (t) => { const o = crab.travel(t); return place(crab.at(t + TC / 2), 1, 0, o[0], 0); };
  /* the turn-over pose, set off the hand and the ball of the foot that stay down */
  const over = (lh, ball) => { const dx = lh[0] - 0.27, dz = lh[2] + 0.195; return P({ p: [-0.22 + dx, 0.5, dz], c: [0.24 + dx, 0.66, -0.13 + dz], pl: [-0.15, 1, 0.1], cl: [-0.25, 1, -0.1], hd: [1, 0.25, -0.2], hf: [0, 0, 1],
    rh: [0.14 + dx, 1.2, -0.4 + dz], rhd: [-0.2, 1, -0.3], rhn: [0, 0, -1], re: [-1, 0, 0], lf: [ball[0] + 0.3, 0.14, ball[1] + 0.015], lfd: [-0.3, -0.5, 0.8], lfn: [-0.5, 0.6, 0.6], lk: [0.6, 0.2, 1], rk: [0.4, 0.3, 1] },
    tip("r", ball[0], ball[1], 0, 1.2), { rfn: [0.3, 0.52, 0.8] }); };
  const b1 = bw(2 * TB), r0 = place(cw(0), CS, SN, 0, 0), T1 = [b1.lh[0] - r0.lh[0], b1.lh[2] - r0.lh[2]];
  const cwW = (t) => place(cw(t), CS, SN, T1[0], T1[1]), c0 = cwW(0), c1 = cwW(2 * TC);
  const half = fullB(bear.at(TB / 2)), T2 = [c1.lh[0] - half.lh[0], c1.lh[2] - half.lh[2]], b2 = place(half, 1, 0, T2[0], T2[1]);
  /* (as in the bear to crab: the foot that steps through passes in front of the planted foot's toes, and the free hand
     swings out in front of his chest on the way up and out behind his back on the way down, never through him) */
  const open = { rh: [0.07, 0, 0.6], lf: [0.15, 0.05, -0.05], soft: true }, behind = { rh: [-0.2, 0, -0.28], lf: [0.15, 0.05, -0.05], soft: true };
  const inn = seq(b1, [[SW, over(b1.lh, [b1.rf[0] + 0.07, b1.rf[2]]), { lin: true, lift: open }], [SW, c0, { lin: true, lift: behind }]]);
  const out = seq(c1, [[SW, over(c1.lh, [c1.rf[0] + 0.129 * CS, c1.rf[2] + 0.129 * SN]), { lin: true, lift: behind }], [SW, b2, { lin: true, lift: open }]]);
  const R1 = 2 * TB + 2 * SW + 2 * TC + 2 * SW;
  const round = (t) => (t < 2 * TB ? bw(t) : t < 2 * TB + 2 * SW ? inn.at(t - 2 * TB) : t < 2 * TB + 2 * SW + 2 * TC ? cwW(t - 2 * TB - 2 * SW) : out.at(t - 2 * TB - 2 * SW - 2 * TC));
  const world = (t) => (t < R1 ? round(t) : place(mirror(round(t - R1)), 1, 0, T2[0], T2[1]));
  const net = 2 * T2[0], dur = 2 * R1;
  return { flow1: { dur, net, travel: (t) => [net * t / dur, 0], at: (t) => { const tt = Math.max(0, Math.min(dur - 1e-6, t)); return place(world(tt), 1, 0, -net * tt / dur, 0); } },
    TB, bear, fullB, bw, b1, b2, inn, round, R1, T2 };
})();
const mFlow = FLOW.flow1;
export const FLOW_NET = mFlow.net;
/* the height of the chin-up bar, for the tests */
export const CHIN_BAR = 2.3;

/* ================================================================
   THE GYM AND THE HOME PUSHES (brief 53)
   ================================================================ */
const DEG = PI / 180;
/* a scalar that moves in time: prof(steps).at(t) is 0 to 1, eased */
const prof = (steps) => { const s = seq({ u: [0, 0, 0] }, steps.map(([d, u, hold]) => [d, { u: [u, 0, 0] }, hold ? { hold } : undefined])); return { dur: s.dur, at: (t) => s.at(t).u[0] }; };
/* a fist closed round a bar or handle at `at`: hx where the knuckles point, hy the back of the hand */
const grip = (k, at, hx, hy) => { const x = norm(hx), y = norm(hy); return { [k + "h"]: [at[0] - 0.05 * x[0] + 0.022 * y[0], at[1] - 0.05 * x[1] + 0.022 * y[1], at[2] - 0.05 * x[2] + 0.022 * y[2]], [k + "hd"]: x, [k + "hn"]: y, [k + "g"]: [1, 0, 0] }; };
/* a barbell along z through (x, y): the bar, its sleeves, a plate each side */
const barbell = (x, y) => [{ tube: [x, y, -0.98, x, y, 0.98], r: 0.014, ink: "steel" },
  { tube: [x, y, 0.66, x, y, 0.98], r: 0.025, ink: "steel" }, { tube: [x, y, -0.98, x, y, -0.66], r: 0.025, ink: "steel" },
  { tube: [x, y, 0.67, x, y, 0.71], r: 0.17, ink: "plate" }, { tube: [x, y, -0.71, x, y, -0.67], r: 0.17, ink: "plate" }];
const upright = (x, z, h) => ({ box: [x, h / 2, z, 0.06, h, 0.06], ink: "steel" });

/* ---------- back squat ---------- */
const squatPose = (u) => {
  const th = (4 + 38 * u) * DEG, sn = Math.sin(th), cs = Math.cos(th), py = 0.94 - 0.49 * u, px = 0.04 - 0.535 * sn + 0.085 * cs;
  const c = [px + 0.5 * sn, py + 0.5 * cs, 0], bar = [0.04, c[1] + 0.035 * cs + 0.085 * sn, 0], up = [sn, cs, 0], backOf = [-cs, sn, 0];
  return P({ p: [px, py, 0], c, pl: [0, 0, 1], cl: [0, 0, 1], hd: norm([sn * 0.45, 1, 0]), hf: norm([1, -0.12 * u, 0]), rk: [1, 0.2, 0.42], lk: [1, 0.2, -0.42], re: [-0.5, -1, 0.5], le: [-0.5, -1, -0.5] },
    sole("r", 0, 0.2, 0.26), sole("l", 0, -0.2, -0.26), grip("r", [bar[0], bar[1], 0.36], up, backOf), grip("l", [bar[0], bar[1], -0.36], up, backOf), { bar });
};
const mSquat = (() => { const f = prof([[0.01, 0, 0.7], [1.7, 1, 0.25], [1.0, 0, 0.5]]); return { dur: f.dur, at: (t) => squatPose(f.at(t)) }; })();
/* a half rack behind the lifter, its two safety arms just under the bar's lowest point */
const RACK = [upright(-0.4, 0.58, 1.9), upright(-0.4, -0.58, 1.9), { tube: [-0.4, 1.87, -0.58, -0.4, 1.87, 0.58], r: 0.02, ink: "steel" },
  { tube: [-0.4, 0.84, 0.58, 0.5, 0.84, 0.58], r: 0.022, ink: "steel" }, { tube: [-0.4, 0.84, -0.58, 0.5, 0.84, -0.58], r: 0.022, ink: "steel" }];

/* ---------- trap bar deadlift ---------- */
const trapPose = (u) => {
  const h = 0.24 + 0.63 * u, th = (50 - 48 * u) * DEG, sn = Math.sin(th), cs = Math.cos(th), cy = h + 0.05 + 0.53, cx = 0.05;
  return P({ p: [cx - 0.5 * sn, cy - 0.5 * cs, 0], c: [cx, cy, 0], pl: [0, 0, 1], cl: [0, 0, 1], hd: norm([sn * 0.4, 1, 0]), hf: norm([1, -0.25 * (1 - u), 0]), rk: [1, 0, 0.25], lk: [1, 0, -0.25], re: [-1, 0, 0.3], le: [-1, 0, -0.3] },
    sole("r", 0, 0.15, 0.12), sole("l", 0, -0.15, -0.12), grip("r", [cx, h, 0.312], [0, -1, 0], [0, 0, 1]), grip("l", [cx, h, -0.312], [0, -1, 0], [0, 0, -1]), { bar: [cx, h, 0] });
};
const mTrap = (() => { const f = prof([[0.01, 0, 0.8], [1.3, 1, 0.7], [1.5, 0, 0.3]]); return { dur: f.dur, at: (t) => trapPose(f.at(t)) }; })();
const trapBar = (x, y) => { const V = [[x, 0.62], [x + 0.3, 0.312], [x + 0.3, -0.312], [x, -0.62], [x - 0.3, -0.312], [x - 0.3, 0.312]], out = [];
  V.forEach((a, i) => { const b = V[(i + 1) % 6]; out.push({ tube: [a[0], y, a[1], b[0], y, b[1]], r: 0.015, ink: "steel" }); });
  [1, -1].forEach((s) => out.push({ tube: [x - 0.3, y, 0.312 * s, x + 0.3, y, 0.312 * s], r: 0.015, ink: "steel" }, { tube: [x, y, 0.62 * s, x, y, 1.02 * s], r: 0.025, ink: "steel" },
    { tube: [x, y, 0.66 * s, x, y, 0.71 * s], r: 0.225, ink: "plate" }));
  return out; };

/* ---------- bench press ---------- */
const benchPose = (u) => {
  const bar = [-0.5 + 0.1 * u, 1.145 - 0.445 * u, 0], hx = [-0.29, 0.957, 0], hy = [-0.957, -0.29, 0];
  return P({ p: [0, 0.545, 0], c: [-0.495, 0.585, 0], bow: [0, 1, 0], pl: [0, 0, 1], cl: [0, 0, 1], hd: [-1, -0.12, 0], hf: [0, 1, 0], rk: [0.6, 1, 0.25], lk: [0.6, 1, -0.25],
    re: [0.35, -0.6, 0.75], le: [0.35, -0.6, -0.75] }, sole("r", 0.42, 0.27, 0.2), sole("l", 0.42, -0.27, -0.2),
    grip("r", [bar[0], bar[1], 0.38], hx, hy), grip("l", [bar[0], bar[1], -0.38], hx, hy), { bar });
};
const mBench = (() => { const f = prof([[0.01, 0, 0.7], [1.6, 1, 0.75], [0.95, 0, 0.4]]); return { dur: f.dur, at: (t) => benchPose(f.at(t)) }; })();
const BENCH = [{ box: [-0.32, 0.4, 0, 1.2, 0.08, 0.3], ink: "soft" }, { box: [-0.82, 0.18, 0, 0.06, 0.36, 0.3], ink: "steel" }, { box: [0.18, 0.18, 0, 0.06, 0.36, 0.3], ink: "steel" },
  upright(-0.72, 0.56, 1.25), upright(-0.72, -0.56, 1.25), { tube: [-0.72, 0.63, 0.56, -0.02, 0.63, 0.56], r: 0.02, ink: "steel" }, { tube: [-0.72, 0.63, -0.56, -0.02, 0.63, -0.56], r: 0.02, ink: "steel" }];

/* ---------- weighted chin-up: palms toward you, or palms away and wider ---------- */
const CHIN_H = CHIN_BAR;
const chinPose = (u, over) => {
  const gz = over ? 0.31 : 0.2, a = 9 * u * DEG, cy = CHIN_H - 0.05 - 0.54 + 0.505 * u, cx = -0.02 - 0.1 * u, s = over ? -1 : 1;
  const p = [cx + 0.5 * Math.sin(a), cy - 0.5 * Math.cos(a), 0];
  return P({ p, c: [cx, cy, 0], pl: [0, 0, 1], cl: [0, 0, 1], hd: norm([-0.2 * u, 1, 0]), hf: norm([1, 0.25 * u, 0]),
    re: over ? [-0.15, -1, 1.3] : [0.45, -1, 0.25], le: over ? [-0.15, -1, -1.3] : [0.45, -1, -0.25],
    rf: [p[0] + 0.07, p[1] - 0.865, 0.1], lf: [p[0] + 0.07, p[1] - 0.865, -0.1], rfd: [0.5, -1, 0], lfd: [0.5, -1, 0], rfn: [1, 0.5, 0], lfn: [1, 0.5, 0], rk: [1, 0, 0.1], lk: [1, 0, -0.1] },
    grip("r", [0, CHIN_H, gz], [0, 1, 0], [s, 0, 0]), grip("l", [0, CHIN_H, -gz], [0, 1, 0], [s, 0, 0]));
};
const chin = (over) => { const f = prof([[0.01, 0, 0.7], [1.3, 1, 0.45], [1.9, 0, 0.3]]); return { dur: f.dur, at: (t) => chinPose(f.at(t), over) }; };
/* the belt, its chain and the plate hanging in front of the thighs */
const beltOn = (J) => { const p = J.p; return BAR_HIGH.concat([{ box: [p[0], p[1] + 0.06, p[2], 0.25, 0.055, 0.37], ink: "prop" },
  { tube: [p[0] + 0.1, p[1] + 0.05, 0.1, p[0] + 0.135, p[1] - 0.2, 0], r: 0.006, ink: "steel" }, { tube: [p[0] + 0.1, p[1] + 0.05, -0.1, p[0] + 0.135, p[1] - 0.2, 0], r: 0.006, ink: "steel" },
  { tube: [p[0] + 0.135, p[1] - 0.34, -0.02, p[0] + 0.135, p[1] - 0.34, 0.02], r: 0.15, ink: "plate" }]); };

/* ---------- the forearm five: dumbbells ---------- */
/* a dumbbell in a fist, its handle across the palm: the bells start `lo` and `hi` metres from the middle of the fist, towards the thumb */
const dumbbell = (J, S, lo, hi) => { const h = J["h" + S], c = add(J["wr" + S], sub(mul(h.x, 0.05), mul(h.y, 0.022))), t = mul(h.z, S === "R" ? -1 : 1);
  const at = (k) => add(c, mul(t, k)), tube = (a, b, r, ink) => ({ tube: a.concat(b), r, ink });
  return [tube(at(lo), at(hi), 0.013, "steel"), tube(at(lo - 0.04), at(lo), 0.038, "plate"), tube(at(hi), at(hi + 0.04), 0.038, "plate")]; };
const bells = (lo, hi) => (J) => dumbbell(J, "R", lo, hi).concat(dumbbell(J, "L", lo, hi));
/* both hands the same: the right hand's keys, and their mirror image for the left */
const twoHands = (r) => P(r, mirror(r));
const END_BENCH = [{ box: [-0.38, 0.39, 0, 0.98, 0.08, 0.3], ink: "soft" }, { box: [-0.8, 0.175, 0, 0.06, 0.35, 0.3], ink: "steel" }, { box: [0.04, 0.175, 0, 0.06, 0.35, 0.3], ink: "steel" }];
/* sitting on the end of a bench, leaning forward, forearms along the thighs, wrists just past the knees */
const SEATED = P({ p: [0, 0.555, 0], c: [0.395, 0.86, 0], pl: [0, 0, 1], cl: [0, 0, 1], hd: norm([0.45, 1, 0]), hf: norm([1, -0.7, 0]), rk: [0, 1, 0.1], lk: [0, 1, -0.1], re: [-1, -0.3, 0.1], le: [-1, -0.3, -0.1] },
  sole("r", 0.4, 0.17, 0.1), sole("l", 0.4, -0.17, -0.1));
const WR = [0.485, 0.605, 0.17];
/* the wrist bent `a` degrees up from level, palm down or palm up */
const wristAt = (a, palmUp) => { const cs = Math.cos(a * DEG), sn = Math.sin(a * DEG); return twoHands({ rh: WR, rhd: [cs, sn, 0], rhn: palmUp ? [sn, -cs, 0] : [-sn, cs, 0], rg: [1, 0, 0] }); };
const wristMove = (lo, hi, palmUp) => { const f = prof([[0.01, 0, 0.5], [1.7, 1, 1.3], [1.7, 0, 0.2]]); return { dur: f.dur, at: (t) => P(SEATED, wristAt(lo + (hi - lo) * f.at(t), palmUp)) }; };
/* standing, arms straight down, the dumbbell out in front of the hand or behind it: the wrist cocked `a` degrees towards the thumb */
const leverAt = (a) => { const cs = Math.cos(a * DEG), sn = Math.sin(a * DEG); return P(STAND, sole("r", 0, 0.12, 0.08), sole("l", 0, -0.12, -0.08), twoHands({ rh: [0.03, 0.9, 0.265], rhd: [sn, -cs, 0], rhn: [0, 0, 1], rg: [1, 0, 0], re: [-1, 0, 0.2] })); };
const leverMove = (lo, hi) => { const f = prof([[0.01, 0, 0.5], [1.7, 1, 1.3], [1.7, 0, 0.2]]); return { dur: f.dur, at: (t) => leverAt(lo + (hi - lo) * f.at(t)) }; };
/* forearms on the thighs, thumbs up: the forearm turned `b` degrees inward (palm turning down) or, below zero, outward */
const turnAt = (b) => { const cs = Math.cos(b * DEG), sn = Math.sin(b * DEG); return twoHands({ rh: WR, rhd: [1, 0, 0], rhn: [0, sn, cs], rg: [1, 0, 0] }); };
const mTurns = (() => { const s = seq({ u: [0, 0, 0] }, [[0.01, null, { hold: 0.5 }], [1.5, { u: [75, 0, 0] }, { hold: 0.7 }], [1.5, { u: [0, 0, 0] }, { hold: 0.4 }], [1.5, { u: [-75, 0, 0] }, { hold: 0.7 }], [1.5, { u: [0, 0, 0] }]]);
  return { dur: s.dur, at: (t) => P(SEATED, turnAt(s.at(t).u[0])) }; })();

/* ---------- the home pushes for the forearms: nothing moves, so arrows show the push ---------- */
/* an arrow from a towards b, grown to k of its length: for a push against something that doesn't move */
const arrow = (a, b, k) => { if (!(k > 0.08)) return []; const u = norm(sub(b, a)), tip = add(a, mul(sub(b, a), k)), neck = sub(tip, mul(u, 0.06));
  return [{ tube: a.concat(neck), r: 0.012, ink: "hot" }, { cone: neck.concat(tip), r: 0.032, ink: "hot" }]; };
/* an arrow bent round an axis through c: from angle a0 to a1 (degrees, from `up` towards `out`), grown to k */
const arc = (c, axis, up, out, r, a0, a1, k) => { if (!(k > 0.08)) return []; const e1 = norm(sub(up, mul(axis, up[0] * axis[0] + up[1] * axis[1] + up[2] * axis[2]))), e2 = norm(sub(out, mul(axis, out[0] * axis[0] + out[1] * axis[1] + out[2] * axis[2])));
  const at = (d) => add(c, add(mul(e1, r * Math.cos(d * DEG)), mul(e2, r * Math.sin(d * DEG)))), end = a0 + (a1 - a0) * k, n = 6, o = [];
  for (let i = 0; i < n; i++) o.push({ tube: at(a0 + (end - a0) * i / n).concat(at(a0 + (end - a0) * (i + 1) / n)), r: 0.011, ink: "hot" });
  const tip = at(end + (a1 > a0 ? 26 : -26)); o.push({ cone: at(end).concat(tip), r: 0.03, ink: "hot" }); return o; };
const pushSteps = (key) => [[0.01, null, { hold: 0.7 }], [0.45, { [key]: [1, 0, 0] }, { hold: 2.1 }], [0.45, { [key]: [0, 0, 0] }, { hold: 0.8 }], [0.45, { [key]: [1, 0, 0] }, { hold: 2.1 }], [0.45, { [key]: [0, 0, 0] }, { hold: 0.4 }]];
const HOME = P(STAND, sole("r", 0, 0.12, 0.08), sole("l", 0, -0.12, -0.08), { pu: [0, 0, 0], pd: [0, 0, 0], hd: norm([0.2, 1, 0]), hf: norm([1, -0.45, 0]) });
/* the fist the right hand makes in front of the stomach, and where the hands go to change over */
const FIST = [0.25, 1.08, 0.02];
const mWristPush = (() => {
  const base = P(HOME, grip("r", FIST, [0.75, 0, -0.66], [0, 1, 0]), { lh: [FIST[0] - 0.037, FIST[1] + 0.07, FIST[2] - 0.033], lhd: norm([0.75, 0, 0.66]), lhn: [0, 1, 0], lg: [0, 0, 0] });
  const apart = P(grip("r", [0.25, 1.1, 0.17], [0.9, 0, -0.4], [0, 1, 0]), { lh: [0.2, 1.1, -0.2], lhd: norm([0.9, 0, 0.4]), lhn: [0, 1, 0] });
  return both(base, pushSteps("pu").concat([[0.7, apart]]), 0.8);
})();
const mLeverPush = (() => {
  const top = [FIST[0], FIST[1] + 0.096, 0];
  const base = P(HOME, grip("r", [FIST[0], FIST[1], 0], [0.86, 0, -0.5], [0.5, 0, 0.86]), grip("l", top, [0.86, 0, 0.5], [0.5, 0, -0.86]));
  const apart = P(grip("r", [0.25, 1.1, 0.16], [1, 0, -0.2], [0.2, 0, 1]), grip("l", [0.25, 1.1, -0.16], [1, 0, 0.2], [0.2, 0, -1]));
  return both(base, pushSteps("pu").concat([[0.7, apart]]), 0.8);
})();
const mTurnPush = (() => {
  const base = P(HOME, { rh: [0.22, 1.3, 0.07], rhd: norm([0.7, 0, -0.7]), rhn: norm([0.7, 0, 0.7]), lh: [0.22, 1.3, -0.07], lhd: norm([0.7, 0, 0.7]), lhn: norm([0.7, 0, -0.7]), re: [-0.2, -0.45, 1], le: [-0.2, -0.45, -1] });
  return seq(base, pushSteps("pu").concat(pushSteps("pd").slice(1)));
})();
/* where a fist is: the middle of it */
const fistAt = (J, S) => add(J["wr" + S], sub(mul(J["h" + S].x, 0.05), mul(J["h" + S].y, 0.022)));
const stackArrows = (gapLo, gapHi) => (J, q) => { const k = q.pu[0], lo = J.wrR[1] < J.wrL[1] ? "R" : "L", hi = lo === "R" ? "L" : "R", a = fistAt(J, lo), b = fistAt(J, hi);
  return arrow([a[0], a[1] - gapLo - 0.16, a[2]], [a[0], a[1] - gapLo, a[2]], k).concat(arrow([b[0], b[1] + gapHi + 0.16, b[2]], [b[0], b[1] + gapHi, b[2]], k)); };
const turnArrows = (J, q) => { const o = [];
  [["R", 1], ["L", -1]].forEach(([S, s]) => { const el = J["el" + S], wr = J["wr" + S], ax = norm(sub(wr, el)), c = add(el, mul(sub(wr, el), 0.5));
    o.push(...arc(c, ax, [0, 1, 0], [0, 0, s], 0.12, -30, 80, q.pu[0]), ...arc(c, ax, [0, 1, 0], [0, 0, s], 0.12, 30, -80, q.pd[0])); });
  return o; };

/* ================================================================
   THE FLOW EVENINGS' OWN CARDS, THE MORNING BLOCKS AND THE OTHER HOME PUSHES (brief 54)
   ================================================================ */
/* sitting cross-legged, tall */
const CROSS = { p: [0, 0.13, 0], c: [0.03, 0.628, 0], pl: [0, 0, 1], cl: [0, 0, 1],
  rf: [0.3, 0.07, -0.07], rk: [0.5, 0.35, 1], rfd: [0.2, -0.2, -1], rfn: [0.6, 0.6, 0.3],
  lf: [0.21, 0.07, 0.09], lk: [0.5, 0.35, -1], lfd: [0.2, -0.2, 1], lfn: [0.6, 0.6, -0.3] };
/* ---------- Flow B ---------- */
const mSeatedTurn = (() => {
  const s = seq({ u: [0, 0, 0] }, [[0.01, null, { hold: 0.6 }], [1.5, { u: [42, 0, 0] }, { hold: 1.3 }], [0.8, { u: [52, 0, 0] }, { hold: 1.3 }], [1.5, { u: [0, 0, 0] }, { hold: 0.4 }],
    [1.5, { u: [-42, 0, 0] }, { hold: 1.3 }], [0.8, { u: [-52, 0, 0] }, { hold: 1.3 }], [1.5, { u: [0, 0, 0] }]]);
  const at = (t) => { const a = s.at(t).u[0] * DEG, cl = [-Math.sin(a), 0, Math.cos(a)], f = [Math.cos(a), 0, Math.sin(a)], S = [CROSS.c[0] - 0.085 * f[0], CROSS.c[1] + 0.05, CROSS.c[2] - 0.085 * f[2]];
    return P(CROSS, { cl, stick: S, re: [0, -1, 0.2], le: [0, -1, -0.2] }, grip("r", add(S, mul(cl, 0.4)), f, [0, 1, 0]), grip("l", add(S, mul(cl, -0.4)), f, [0, 1, 0])); };
  return { dur: s.dur, at };
})();
const mSeatedReach = (() => {
  const legs = P(lying("r", 0.845, 0.055), lying("l", 0.845, -0.055), { rk: [0, 1, 0], lk: [0, 1, 0] });
  const hands = (x, y) => twoHands({ rh: [x, y, 0.09], rhd: norm([1, -0.2, 0]), rhn: norm([0.2, 1, 0]), re: [0, 0.3, 1] });
  const tall = P({ p: [0, 0.125, 0], c: [0.02, 0.624, 0], pl: [0, 0, 1], cl: [0, 0, 1] }, legs, hands(0.3, 0.2));
  return seq(tall, [[0.01, null, { hold: 0.8 }], [2.4, P({ p: [0.02, 0.125, 0], c: [0.385, 0.467, 0] }, hands(0.72, 0.17)), { hold: 2.2 }], [0.8, null, { hold: 1.2 }], [1.6, P({ c: [0.425, 0.418, 0] }, hands(0.81, 0.15)), { hold: 2.4 }], [2.2, tall]]);
})();
const STEP_BENCH = [{ box: [-0.6, 0.2, 0, 0.45, 0.4, 0.9], ink: "soft" }];
const mBehind = (() => {
  const hands = twoHands({ rh: [-0.45, 0.432, 0.21], rhd: [-1, 0, 0], rhn: [0, 1, 0], re: [-1, 0.3, 0.2] });
  const feet = P(sole("r", 0.62, 0.11, 0), sole("l", 0.62, -0.11, 0), { rk: [0, 1, 0], lk: [0, 1, 0] });
  const base = P({ p: [-0.12, 0.125, 0], c: [-0.2, 0.615, 0], pl: [0, 0, 1], cl: [0, 0, 1], hd: [0, 1, 0], hf: [1, 0, 0] }, hands, feet);
  return seq(base, [[0.01, null, { hold: 0.8 }], [2.6, { p: [0.1, 0.125, 0], c: [-0.04, 0.6, 0], hd: norm([-0.25, 1, 0]), hf: norm([1, 0.25, 0]) }, { hold: 3 }], [2.2, base]]);
})();
/* half-kneeling at a wall, the right foot forward: the knee driven forward over the toes */
const kneeWall = (weight) => {
  const f = prof([[0.01, 0, 0.8], [2.2, 1, 2.6], [2.0, 0, 0.3]]);
  const at = (t) => { const u = f.at(t), px = -0.02 + 0.14 * u, py = 0.52 - 0.02 * u, kx = 0.41 + 0.14 * u, ky = 0.49 - 0.045 * u;
    return P({ p: [px, py, 0], c: [px + 0.03, py + 0.499, 0], pl: [0, 0, 1], cl: [0, 0, 1], rk: [1, 0.4, 0], lk: [1, -0.3, 0],
      lf: [-0.44, 0.05, -0.1], lfd: [-1, -0.05, 0], lfn: [0, -1, 0], lh: [px + 0.02, py + 0.06, -0.2], lhd: norm([0.6, -0.7, 0.3]), lhn: norm([0.2, 0.2, -1]), le: [-0.6, 0, -1],
      rh: [kx - 0.2, ky + 0.095, 0.1], rhd: norm([1, -0.12, 0]), rhn: norm([0.12, 1, 0]), rg: [weight ? 1 : 0, 0, 0], re: [-0.3, -0.2, 1] }, sole("r", 0.35, 0.1, 0)); };
  return { dur: f.dur, at };
};
const WALL = [{ box: [0.635, 0.7, 0, 0.06, 1.4, 1.0], ink: "soft" }];
const mCrabReach = (() => {
  const feet = P(sole("r", 0.34, 0.12, 0.1), sole("l", 0.34, -0.12, -0.1), { rk: [0.2, 1, 0.1], lk: [0.2, 1, -0.1] });
  const handR = { rh: [-0.45, 0.032, 0.22], rhd: norm([-0.2, 0, 1]), rhn: [0, 1, 0], re: [-1, 0, 0.3] }, handL = mirror(handR);
  const sit = P({ p: [0, 0.2, 0], c: [-0.42, 0.47, 0], bow: [0, 1, 0], pl: [0, 0, 1], cl: [0, 0, 1], hd: norm([-0.84, 0.54, 0]), hf: norm([0.54, 0.84, 0]) }, feet, handR, handL);
  const up = { p: [-0.07, 0.53, 0], c: [-0.55, 0.555, 0], hd: norm([-1, 0.1, 0]), hf: [0, 1, 0] };
  const reach = { p: [-0.06, 0.55, -0.01], c: [-0.53, 0.64, -0.02], cl: norm([0, 0.72, 0.69]), hd: norm([-1, 0, -0.3]), hf: norm([-0.2, -0.75, -0.6]), rh: [-0.5, 1.02, -0.32], rhd: norm([-0.2, 0.5, -1]), rhn: norm([0, 1, 0.5]), re: [-1, 0.3, 0] };
  return both(sit, [[0.01, null, { hold: 0.6 }], [1.4, up, { hold: 0.4 }], [1.6, reach, { hold: 2 }], [1.6, P(up, handR, { cl: [0, 0, 1] })], [1.4, sit, { hold: 0.3 }]], 0.01);
})();
const mNeckPush = (() => {
  const hc = (hd) => add(add(CROSS.c, [0, 0.06, 0]), mul(norm(hd), 0.16));
  /* the right hand flat against the head on the side `t`, fingers along `up` */
  const on = (hd, t, up) => { const n = norm(t), c0 = add(hc(hd), mul(n, 0.118)), f = norm(up); return { rh: sub(c0, mul(f, 0.05)), rhd: f, rhn: n }; };
  const rest = twoHands({ rh: [0.2, 0.3, 0.2], rhd: norm([1, -0.3, 0]), rhn: norm([0.3, 1, 0]), re: [-0.3, -0.3, 1] });
  const base = P(CROSS, rest, { hd: [0, 1, 0], hf: [1, 0, 0], pu: [0, 0, 0] });
  const turnL = { hd: [0, 1, 0], hf: norm([0.34, 0, -0.94]) }, tiltL = { hd: norm([0, 0.8, -0.6]), hf: [1, 0, 0] }, chin = { hd: norm([0.6, 0.8, 0]), hf: norm([0.8, -0.6, 0]) };
  const push = [[0.5, { pu: [1, 0, 0] }, { hold: 2 }], [0.5, { pu: [0, 0, 0] }]], R = { rh: rest.rh, rhd: rest.rhd, rhn: rest.rhn };
  return seq(base, [[0.01, null, { hold: 0.5 }],
    [1.6, turnL], [0.9, on(turnL.hd, [0.9, 0, -0.42], [0, 1, 0])], ...push, [1.0, P(R, { hf: norm([0.2, 0, -0.98]) }), { hold: 1.2 }], [1.2, { hf: [1, 0, 0] }],
    [1.6, tiltL], [0.9, on(tiltL.hd, [0, 0.6, 0.8], [0, 0.8, -0.6])], ...push, [1.0, P(R, { hd: norm([0, 0.72, -0.69]) }), { hold: 1.2 }], [1.2, { hd: [0, 1, 0] }],
    [1.6, chin], [0.9, on(chin.hd, [-0.8, 0.6, 0], [0.6, 0.8, 0])], ...push, [1.0, P(R, { hd: norm([0.68, 0.73, 0]), hf: norm([0.73, -0.68, 0]) }), { hold: 1.2 }], [1.4, base]]);
})();
/* the head pushing into the hand: an arrow out of the back of the hand */
const headArrow = (J, q) => { const n = J.hR.y, a = add(add(J.wrR, mul(J.hR.x, 0.05)), mul(n, 0.03)); return arrow(a, add(a, mul(n, 0.17)), q.pu[0]); };

/* ---------- Flow A ---------- */
const hipMarch = (lv) => {
  const hands = lv === 1 ? twoHands({ rh: [-0.02, 0.1, 0.25], rhd: [0, -1, 0], rhn: [1, 0, 0], re: [-1, 0, 0.3] })
    : lv === 2 ? twoHands({ rh: [0.4, 0.14, 0.24], rhd: norm([0.1, -1, 0]), rhn: norm([1, 0.1, 0]), re: [-1, 0, 0.3] })
      : twoHands({ rh: [0.3, 0.3, 0.24], rhd: norm([1, -0.1, 0]), rhn: norm([0.1, 1, 0]), re: [-1, 0, 0.3] });
  const base = P({ p: [0, 0.125, 0], c: lv === 2 ? [0.15, 0.6, 0] : [0.02, 0.624, 0], pl: [0, 0, 1], cl: [0, 0, 1], rk: [0, 1, 0], lk: [0, 1, 0] }, lying("r", 0.845, 0.1), lying("l", 0.845, -0.1), hands);
  return both(base, [[0.01, null, { hold: 0.6 }], [0.9, { rf: [0.84, 0.112, 0.1] }, { hold: 2 }], [0.9, { rf: [0.845, 0.06, 0.1] }, { hold: 0.5 }]], 0.01);
};
const mHipHam = (() => {
  const back = { lf: [-0.62, 0.05, -0.1], lfd: [-1, -0.05, 0], lfn: [0, -1, 0], lk: [1, -0.3, 0], rk: [0.3, 1, 0] };
  const A = P({ p: [0.03, 0.45, 0], c: [0.03, 0.95, 0], pl: [0, 0, 1], cl: [0, 0, 1] }, back, sole("r", 0.32, 0.1, 0),
    twoHands({ rh: [0.08, 0.5, 0.21], rhd: norm([0.6, -0.7, -0.3]), rhn: norm([0.2, 0.2, 1]), re: [-0.6, 0, 1] }));
  const M = { p: [-0.2, 0.52, 0], c: [-0.02, 0.98, 0] };
  const B = P({ p: [-0.43, 0.44, 0], c: [0.005, 0.69, 0], rf: [0.32, 0.06, 0.1], rfd: norm([0.3, 1, 0]), rfn: norm([-1, 0.3, 0]) },
    twoHands({ rh: [0.2, 0.2, 0.22], rhd: norm([0.5, -1, 0]), rhn: norm([1, 0.5, 0]), re: [-0.3, 0, 1] }));
  return seq(A, [[0.01, null, { hold: 2.2 }], [1.0, M, { lin: true }], [1.4, B, { hold: 2.4 }], [1.2, P(M, { rf: A.rf, rfd: A.rfd, rfn: A.rfn, rh: A.rh, rhd: A.rhd, rhn: A.rhn, lh: A.lh, lhd: A.lhd, lhn: A.lhn }), { lin: true }], [1.2, A]]);
})();
const mPigeon = (() => {
  const legs = { rf: [0.32, 0.06, -0.12], rk: [0.5, 0.1, 1], rfd: norm([0.2, -0.1, -1]), rfn: norm([1, 0.3, 0]), lf: [-0.855, 0.05, -0.1], lfd: [-1, -0.05, 0], lfn: [0, -1, 0], lk: [0, -1, 0] };
  const up = P({ p: [0, 0.17, 0], c: [0.25, 0.56, 0], pl: [0, 0, 1], cl: [0, 0, 1] }, legs, palm("r", 0.36, 0.26, 0), palm("l", 0.36, -0.26, 0), { re: [-0.3, 0, 1], le: [-0.3, 0, -1] });
  const arms = (x) => P(palm("r", x, 0.2, 0), palm("l", x, -0.2, 0), { re: [-0.2, 0.15, 1], le: [-0.2, 0.15, -1] });
  return seq(up, [[0.01, null, { hold: 1 }], [2.4, P({ c: [0.42, 0.3, 0] }, arms(0.75)), { hold: 2.4 }], [0.8, null, { hold: 1 }], [1.4, P({ c: [0.45, 0.26, 0] }, arms(0.8)), { hold: 2.4 }], [2.2, up]]);
})();
/* the bottom of a squat, held: level 1 holding a post, 2 hands free, 3 both arms overhead at the end */
const POST = [{ box: [0.52, 0.75, 0, 0.06, 1.5, 0.06], ink: "wood" }];
const deepSquat = (lv) => {
  const body = (z) => ({ p: [-0.15, 0.25, z * 1.2], c: [0.07, 0.698, z] });
  const rDown = lv === 1 ? grip("r", [0.49, 0.82, 0.03], [0, 1, 0], [0, 0, 1]) : { rh: [0.3, 0.62, 0.05], rhd: norm([0.5, 1, -0.2]), rhn: [0, 0, 1], rg: [0, 0, 0] };
  const lDown = lv === 1 ? grip("l", [0.49, 0.7, -0.03], [0, 1, 0], [0, 0, -1]) : { lh: [0.3, 0.62, -0.05], lhd: norm([0.5, 1, 0.2]), lhn: [0, 0, -1], lg: [0, 0, 0] };
  const rUp = { rh: [0.12, 1.235, 0.2], rhd: [0, 1, 0], rhn: [0, 0, 1], rg: [0, 0, 0] }, lUp = { lh: [0.12, 1.235, -0.2], lhd: [0, 1, 0], lhn: [0, 0, -1], lg: [0, 0, 0] };
  const base = P(body(0), { pl: [0, 0, 1], cl: [0, 0, 1], rk: [1, 0.4, 0.8], lk: [1, 0.4, -0.8], re: [0, -1, 0.4], le: [0, -1, -0.4] }, sole("r", 0, 0.2, 0.35), sole("l", 0, -0.2, -0.35), rDown, lDown);
  const steps = [[0.01, null, { hold: 0.6 }], [1.2, body(0.06)], [1.8, body(-0.06)], [1.2, body(0), { hold: 0.3 }],
    [1.3, rUp, { hold: 1.3 }], [1.1, rDown], [1.3, lUp, { hold: 1.3 }], [1.1, lDown]];
  if (lv === 3) steps.push([1.3, P(rUp, lUp), { hold: 2 }], [1.2, P(rDown, lDown)]);
  return seq(base, steps);
};
const mFloorHip = (() => {
  const S = P({ p: [-0.13, 0.2, 0], c: [-0.34, 0.56, 0], pl: [0, 0, 1], cl: [0, 0, 1], hd: norm([-0.3, 1, 0]), hf: norm([1, 0.2, 0]), rk: [1, 0.5, 0.5], lk: [1, 0.5, -0.5], re: [-1, 0.2, 0.3], le: [-1, 0.2, -0.3] },
    sole("r", 0, 0.18, 0.3), sole("l", 0, -0.18, -0.3), palm("r", -0.38, 0.2, PI), palm("l", -0.38, -0.2, PI));
  const E = { p: [0.05, 0.3, 0], c: [-0.383, 0.55, 0], hd: norm([-0.7, 0.7, 0]), hf: norm([0.5, 0.85, 0]), rk: [1, -0.6, 0.2], lk: [1, -0.6, -0.2],
    rf: [0.03, 0.12, 0.18], rfd: norm([0.6, -0.8, 0]), rfn: norm([0.8, 0.6, 0]), lf: [0.03, 0.12, -0.18], lfd: norm([0.6, -0.8, 0]), lfn: norm([0.8, 0.6, 0]) };
  return seq(S, [[0.01, null, { hold: 0.8 }], [2.2, E, { hold: 1.3 }], [2.2, S]]);
})();
const mLowWalk = (() => { const T = 2.4, step = 0.2, st = (ph) => { const g = stride(ph); return [g[0] * step / STEP, g[1]]; };
  return { dur: T, rings: true, travel: (t) => [step / ((1 - SWING) * T) * t, 0],
    at: (t) => { const ph = t / T, A = st(ph), B = st(ph + 0.5);
      const foot = (k, g, z) => ({ [k + "f"]: [0.3 + g[0], DIM.ANK + 0.06 * g[1], z], [k + "fd"]: [0.94, -0.34, 0], [k + "fn"]: [0.34, 0.94, 0] });
      return P({ p: [0, 0.53, 0], c: [0.12, 1.015, 0], pl: [0, 0, 1], cl: [0, 0, 1], hd: [0, 1, 0], hf: [1, 0, 0], rk: [1, 0.5, 0.15], lk: [1, 0.5, -0.15] },
        foot("r", A, 0.11), foot("l", B, -0.11), twoHands({ rh: [0.3, 0.98, 0.05], rhd: norm([0.3, 1, -0.3]), rhn: norm([0.3, 0, 1]), re: [0, -1, 0.5] })); } }; })();

/* ---------- Flow A's two get-ups ---------- */
/* the 90/90, the right shin across in front; and kneeling up out of it, both knees where they were */
const S90 = { p: [0, 0.125, 0], c: [0.1, 0.612, 0], pl: [0, 0, 1], cl: [0, 0, 1], hd: [0, 1, 0], hf: [1, 0, 0],
  rf: [0.44, 0.05, -0.28], rk: [1, 0.1, 1], rfd: [0.1, -0.05, -1], rfn: [1, 0.3, 0], lf: [-0.31, 0.05, -0.56], lk: [1, 0.1, -0.7], lfd: [-1, -0.05, -0.1], lfn: [0, 1, 0] };
const RISE90 = { p: [0.26, 0.455, -0.18], c: [0.3, 0.953, -0.18], rk: [0.3, -0.57, 1.28], lk: [1.2, -1.29, -0.87] };
const chestHands = (c) => ({ rh: [c[0] + 0.18, c[1] - 0.035, c[2] + 0.05], rhd: norm([0.3, 1, -0.3]), rhn: norm([0.3, 0, 1]), lh: [c[0] + 0.18, c[1] - 0.035, c[2] - 0.05], lhd: norm([0.3, 1, 0.3]), lhn: norm([0.3, 0, -1]), re: [0, -1, 0.5], le: [0, -1, -0.5] });
const sideHands = (c) => ({ rh: [c[0] + 0.03, c[1] - 0.52, c[2] + 0.25], rhd: [0, -1, 0], rhn: [0, 0, 1], lh: [c[0] + 0.03, c[1] - 0.52, c[2] - 0.25], lhd: [0, -1, 0], lhn: [0, 0, -1], re: [-0.5, 0, 1], le: [-0.5, 0, -1] });
const kneel = (lv) => {
  const sit = lv === 1 ? P(S90, { c: [0.3, 0.525, 0], re: [-0.5, 0, 1], le: [-0.5, 0, -1] }, palm("r", 0.25, 0.38, 0), palm("l", 0.3, -0.3, 0)) : P(S90, chestHands(S90.c));
  const up = P(sit, RISE90, lv === 1 ? sideHands(RISE90.c) : chestHands(RISE90.c));
  const top = lv === 3 ? 3 : 0.7;
  /* (changing sides his thighs swing out under his hands: hands that hang at his sides come forward and up over them) */
  const over = lv === 1 ? { rh: [0.13, 0.2, 0], lh: [0.13, 0.2, 0], soft: true } : undefined;
  return seq(sit, [[0.01, null, { hold: 0.8 }], [1.8, up, { hold: top }], [1.6, mirror(up), { hold: 0.3, lift: over }], [1.8, mirror(sit), { hold: 0.8 }],
    [1.8, mirror(up), { hold: top }], [1.6, up, { hold: 0.3, lift: over }], [1.8, sit]]);
};
const floorStand = (lv) => {
  /* (the hands rest on top of the knees: a man's thighs are thick, so they sit higher than the drawn figure's) */
  const rest = twoHands({ rh: [0.31, 0.37, 0.22], rhd: norm([1, -0.3, 0]), rhn: norm([0.3, 1, 0]), re: [-0.3, -0.3, 1] });
  const hands = (c) => (lv === 1 ? null : chestHands(c));
  const S = P(CROSS, { hd: [0, 1, 0], hf: [1, 0, 0] }, lv === 1 ? rest : chestHands(CROSS.c));
  const feet = P(sole("r", 0.3, -0.07, -0.3), sole("l", 0.21, 0.09, 0.3));
  const F = P({ p: [0.03, 0.17, 0], c: [0.36, 0.545, 0] }, feet, hands([0.36, 0.545, 0]), lv === 1 ? P(palm("r", 0.28, 0.34, 0), { lh: [0.62, 0.42, -0.16], lhd: [1, 0, 0], lhn: [0, 1, 0] }) : null);
  const L = P({ p: [0.2, 0.36, 0], c: [0.48, 0.774, 0], rk: [0.6, 0.3, 1], lk: [0.6, 0.3, -1] }, hands([0.48, 0.774, 0]), lv === 1 ? twoHands({ rh: [0.78, 0.7, 0.14], rhd: [1, 0, 0], rhn: [0, 1, 0] }) : null);
  const U = P({ p: [0.26, 0.925, 0], c: [0.26, 1.425, 0], rk: [1, 0, 0.3], lk: [1, 0, -0.3] }, lv === 1 ? sideHands([0.26, 1.425, 0]) : chestHands([0.26, 1.425, 0]));
  const back = { rf: S.rf, rfd: S.rfd, rfn: S.rfn, lf: S.lf, lfd: S.lfd, lfn: S.lfn, rk: S.rk, lk: S.lk, p: S.p, c: S.c, rh: S.rh, rhd: S.rhd, rhn: S.rhn, lh: S.lh, lhd: S.lhd, lhn: S.lhn, re: S.re, le: S.le };
  return both(S, [[0.01, null, { hold: 0.8 }], [1.0, F], [1.1, L], [1.6, U, { hold: 1 }], [1.6, L], [1.1, F], [1.0, back, { hold: 0.4 }]], 0.8);
};

/* ---------- the other home pushes: nothing moves, the arrows show the push ---------- */
const mShoulderTurn = (() => {
  const apart = P(grip("r", [0.3, 1.15, 0.1], [1, 0, 0], [0, 0, 1]), grip("l", [0.3, 1.15, -0.1], [1, 0, 0], [0, 0, -1]));
  const close = P(grip("r", [0.3, 1.15, 0.042], [1, 0, 0], [0, 0, 1]), grip("l", [0.3, 1.15, -0.042], [1, 0, 0], [0, 0, -1]));
  const base = P(HOME, apart, { re: [-0.2, -1, 0.2], le: [-0.2, -1, -0.2] });
  return seq(base, pushSteps("pu").concat([[0.7, close]], pushSteps("pd").slice(1), [[0.7, apart]]));
})();
const shoulderTurnProps = (J, q) => { const a = fistAt(J, "R"), b = fistAt(J, "L"), z = (v, d) => [v[0], v[1], v[2] + d];
  return [{ tube: z(b, -0.07).concat(z(a, 0.07)), r: 0.016, ink: "towel" }]
    .concat(arrow(z(a, 0.09), z(a, 0.27), q.pu[0]), arrow(z(b, -0.09), z(b, -0.27), q.pu[0]), arrow(z(a, 0.3), z(a, 0.1), q.pd[0]), arrow(z(b, -0.3), z(b, -0.1), q.pd[0])); };
const DOORWAY = [{ box: [0.1, 1.0, 0.42, 0.08, 2.0, 0.06], ink: "wood" }, { box: [0.1, 1.0, -0.42, 0.08, 2.0, 0.06], ink: "wood" }, { box: [0.1, 2.03, 0, 0.08, 0.06, 0.9], ink: "wood" }];
const mRaisePush = seq(P(HOME, twoHands({ rh: [0.1, 0.935, 0.35], rhd: norm([0.15, -1, 0.3]), rhn: norm([0, 0.3, 1]), re: [-1, 0, 0.3] })), pushSteps("pu"));
const raiseProps = (J, q) => DOORWAY.concat(arrow([0.25, 0.97, 0.3], [0.25, 0.97, 0.62], q.pu[0]), arrow([0.25, 0.97, -0.3], [0.25, 0.97, -0.62], q.pu[0]));
/* sitting tall on a chair, feet flat, knees at right angles */
const CHAIR = [{ box: [-0.02, 0.38, 0, 0.46, 0.04, 0.46], ink: "wood" }, { box: [-0.235, 0.64, 0, 0.035, 0.5, 0.46], ink: "wood" }]
  .concat([[-0.22, 0.2], [-0.22, -0.2], [0.18, 0.2], [0.18, -0.2]].map((v) => ({ box: [v[0], 0.18, v[1], 0.035, 0.36, 0.035], ink: "wood" })));
const SIT = P({ p: [0, 0.525, 0], c: [0.02, 1.0246, 0], pl: [0, 0, 1], cl: [0, 0, 1], hd: norm([0.25, 1, 0]), hf: norm([1, -0.5, 0]), rk: [0, 1, 0.05], lk: [0, 1, -0.05], pu: [0, 0, 0], pd: [0, 0, 0] },
  sole("r", 0.43, 0.1, 0), sole("l", 0.43, -0.1, 0), twoHands({ rh: [0.22, 0.6, 0.13], rhd: norm([1, -0.15, 0]), rhn: norm([0.15, 1, 0]), re: [-1, -0.2, 0.4] }));
const upSide = (J) => (J.anR[1] > J.anL[1] ? "R" : "L");
const mCalfPush = both(P(SIT, { rf: [0.43, 0.1, 0.1], rfd: norm([0.9, -0.44, 0]), rfn: norm([0.44, 0.9, 0]) }), pushSteps("pu"), 0.9);
const calfProps = (J, q) => { const S = upSide(J), an = J["an" + S], kn = J["kn" + S], bx = an[0] + 0.1, z = an[2];
  return CHAIR.concat([{ tube: [bx + 0.02, 0.012, z, kn[0] + 0.02, kn[1] + 0.075, z], r: 0.011, ink: "towel" }, { tube: [bx - 0.03, 0.012, z, kn[0] - 0.05, kn[1] + 0.075, z], r: 0.011, ink: "towel" },
    { box: [kn[0] - 0.015, kn[1] + 0.07, z, 0.12, 0.02, 0.1], ink: "towel" }], arrow([bx + 0.09, 0.26, z], [bx + 0.09, 0.05, z], q.pu[0])); };
const mKneePush = both(P(SIT, { rf: [0.64, 0.136, 0.1], rfd: norm([0.984, 0.176, 0]), rfn: norm([-0.5, 0.866, 0]) }), pushSteps("pu"), 0.9);
const kneeProps = (J, q) => { const S = upSide(J), an = J["an" + S], z = an[2], lz = S === "R" ? 0.2 : -0.2;
  return CHAIR.concat([{ tube: [-0.22, 0.13, lz, an[0] + 0.05, an[1] + 0.01, z + 0.035], r: 0.011, ink: "towel" }, { tube: [-0.22, 0.13, lz, an[0] + 0.05, an[1] + 0.01, z - 0.035], r: 0.011, ink: "towel" },
    { tube: [an[0] + 0.05, an[1] + 0.01, z - 0.035, an[0] + 0.05, an[1] + 0.01, z + 0.035], r: 0.011, ink: "towel" }], arrow([an[0] + 0.1, an[1] + 0.05, z], [an[0] + 0.27, an[1] + 0.15, z], q.pu[0])); };
const mAnklePush = (() => { const wide = P(sole("r", 0.43, 0.09, 0.1), sole("l", 0.43, -0.09, -0.1)), close = P(sole("r", 0.43, 0.052, 0), sole("l", 0.43, -0.052, 0));
  return seq(P(SIT, wide), pushSteps("pu").concat([[0.7, close]], pushSteps("pd").slice(1), [[0.7, wide]])); })();
const ankleProps = (J, q) => { const x = J.anR[0] + 0.085, w = Math.abs(J.anR[2]) + 0.055, y = 0.082;
  return CHAIR.concat([{ tube: [x, y, -w, x, y, w], r: 0.011, ink: "towel" }, { tube: [x, y, w, x, 0.012, w], r: 0.011, ink: "towel" }, { tube: [x, y, -w, x, 0.012, -w], r: 0.011, ink: "towel" }],
    arrow([x + 0.03, 0.05, w + 0.03], [x + 0.03, 0.05, w + 0.2], q.pu[0]), arrow([x + 0.03, 0.05, -w - 0.03], [x + 0.03, 0.05, -w - 0.2], q.pu[0]),
    arrow([x + 0.03, 0.05, w + 0.22], [x + 0.03, 0.05, w + 0.04], q.pd[0]), arrow([x + 0.03, 0.05, -w - 0.22], [x + 0.03, 0.05, -w - 0.04], q.pd[0])); };
const mToePull = both(P(SIT, sole("r", 0.43, 0.08, 0), { lf: [0.575, 0.155, 0.07], lfd: norm([0.8, 0.5, 0]), lfn: norm([-0.5, 0.8, 0]) }), pushSteps("pu"), 0.9);
const toeProps = (J, q) => { const S = J.anR[1] < J.anL[1] ? "R" : "L", an = J["an" + S], z = an[2] + (S === "R" ? 0.11 : -0.11);
  return CHAIR.concat(arrow([an[0] + 0.1, 0.04, z], [an[0] + 0.1, 0.24, z], q.pu[0])); };

/* ---------- the morning movement blocks ---------- */
const mWristRocks = (() => {
  const legs = { rf: [-0.69, 0.05, 0.1], lf: [-0.69, 0.05, -0.1], rfd: [-1, -0.05, 0], lfd: [-1, -0.05, 0], rfn: [0, -1, 0], lfn: [0, -1, 0], rk: [1, -0.3, 0], lk: [1, -0.3, 0] };
  const hands = (ang) => P(palm("r", 0.27, 0.19, ang), palm("l", 0.27, -0.19, -ang)), up = { lift: { rh: 0.05, lh: 0.05 } };
  const base = P({ p: [-0.25, 0.5, 0], c: [0.25, 0.55, 0], cl: [0, 0, 1], re: [-1, 0, 0.3], le: [-1, 0, -0.3] }, legs, hands(0));
  const fwd = { p: [-0.13, 0.49, 0], c: [0.37, 0.535, 0] }, back = { p: [-0.34, 0.49, 0], c: [0.16, 0.535, 0] }, home = { p: base.p, c: base.c };
  return seq(base, [[0.01, null, { hold: 0.4 }], [1, fwd], [1.1, back], [1.1, fwd], [0.9, home], [0.6, hands(PI / 2), up], [0.6, hands(PI * 0.97), up],
    [1, back], [0.9, home], [1, back], [0.9, home], [0.6, hands(PI / 2), up], [0.6, hands(0), up]]);
})();
const mLegSwings = (() => {
  const foot = (a) => ({ rfd: [0.94 * Math.cos(a) + 0.34 * Math.sin(a), 0.94 * Math.sin(a) - 0.34 * Math.cos(a), 0], rfn: [-Math.sin(a), Math.cos(a), 0] });
  const base = P({ p: [0, 0.943, -0.03], c: [0, 1.443, -0.04], pl: [0, 0, 1], cl: [0, 0, 1], rk: [1, 0.15, 0], lk: [1, 0, 0], re: [-0.6, 0, 1], le: [-0.3, -0.5, -1],
    rf: [0.02, 0.13, 0.1], rh: [0.08, 0.98, 0.26], rhd: norm([0.5, -0.6, -0.3]), rhn: [0, 0, 1] }, foot(0), sole("l", 0, -0.1, 0), grip("l", [0.05, 1.05, -0.5], [0, 1, 0], [0, 0, 1]));
  const f = P({ rf: [0.56, 0.44, 0.1] }, foot(0.87)), b = P({ rf: [-0.48, 0.36, 0.1] }, foot(-0.7)), down = P({ rf: base.rf }, foot(0));
  const x = P({ rf: [0.16, 0.3, -0.26] }, foot(0.2)), o = P({ rf: [0.05, 0.4, 0.6] }, foot(0));
  return seq(base, [[0.01, null, { hold: 0.4 }], [0.5, f], [0.7, b], [0.7, f], [0.7, b], [0.7, f], [0.5, down, { hold: 0.3 }], [0.5, x], [0.7, o], [0.7, x], [0.7, o], [0.7, x], [0.5, down]]);
})();
const SWING_POST = [{ box: [0.05, 0.75, -0.53, 0.06, 1.5, 0.06], ink: "wood" }];
const mWorlds = (() => {
  const legs = P(sole("r", 0.55, 0.12, 0), { lf: [-0.75, 0.11, -0.1], lfd: norm([0.6, -0.8, 0]), lfn: norm([0.8, 0.6, 0]), rk: [0.3, 1, 0], lk: [1, -0.4, 0] });
  const base = P({ p: [0.05, 0.42, 0], c: [0.543, 0.5, 0], pl: [0, 0, 1], cl: [0, 0, 1], hd: norm([1, 0.2, 0]), hf: norm([0.3, -0.95, 0]), re: [-0.2, 0.2, 1], le: [-0.2, 0.2, -1] }, legs, palm("r", 0.56, -0.03, 0), palm("l", 0.55, -0.27, 0));
  const elbow = { c: [0.545, 0.4, 0], rh: [0.72, 0.11, 0.0], rhd: norm([1, -0.1, 0]), rhn: [0, 1, 0], re: [-0.2, -1, 0] };
  const sky = { c: [0.543, 0.5, 0], cl: norm([0, 0.85, 0.5]), rh: [0.49, 1.19, 0.23], rhd: norm([-0.1, 1, 0.25]), rhn: norm([1, 0, 0]), re: [-1, 0, 0.3], hf: norm([0, 0.5, 0.85]) };
  return seq(base, [[0.01, null, { hold: 0.6 }], [1.3, elbow, { hold: 1.2 }], [1.7, sky, { hold: 1.6 }], [1.5, base]]);
})();
/* the Cossack squat: level 1 holding a rack upright, level 2 with no support */
const cossack = (lv) => {
  const UPR = [0.3, 0, 0];
  const top = P({ p: [0, 0.82, 0], c: [0.02, 1.3196, 0], pl: [0, 0, 1], cl: [0, 0, 1], rk: [1, 0.2, 0.4], lk: [1, 0.2, -0.4], re: [0, -1, 0.5], le: [0, -1, -0.5] }, sole("r", 0, 0.51, 0.35), sole("l", 0, -0.51, -0.35),
    lv === 1 ? P(grip("r", [UPR[0], 1.06, 0.03], [0, 1, 0], [0, 0, 1]), grip("l", [UPR[0], 0.95, -0.03], [0, 1, 0], [0, 0, -1])) : P(chestHands([0.02, 1.3196, 0]), lv === 3 ? { rg: [1, 0, 0], lg: [1, 0, 0] } : null));
  const reach = { rh: [0.63, 0.79, 0.5], rhd: [1, 0, 0], rhn: [0, 1, 0], rg: [0, 0, 0], re: [0, -1, 0.3] };
  const low = P({ p: [-0.12, 0.3, 0.4], c: [0.1, 0.748, 0.37], rk: [1, 0.3, 0.3], lk: [0.4, 1, 0], lf: [0, 0.07, -0.51], lfd: norm([0.15, 0.95, -0.25]), lfn: norm([0, 0.25, 1]) },
    lv === 1 ? P(reach, grip("l", [UPR[0], 0.84, 0.03], [0, 1, 0], [0, 0, -1])) : lv === 3 ? chestHands([0.1, 0.748, 0.37]) : P(reach, { lh: [0.63, 0.79, 0.24], lhd: [1, 0, 0], lhn: [0, 1, 0], le: [0, -1, -0.3] }));
  const up = { p: top.p, c: top.c, rk: top.rk, lk: top.lk, lf: top.lf, lfd: top.lfd, lfn: top.lfn, rh: top.rh, rhd: top.rhd, rhn: top.rhn, lh: top.lh, lhd: top.lhd, lhn: top.lhn };
  if (lv === 1) { up.rg = [1, 0, 0]; }
  return both(top, [[0.01, null, { hold: 0.5 }], [1.8, low, { hold: 2.2 }], [1.6, up, { hold: 0.2 }]], 0.4);
};
const UPRIGHT1 = [{ box: [0.335, 0.95, 0, 0.06, 1.9, 0.06], ink: "steel" }];
const mCableTurn = (() => {
  const f = prof([[0.01, 0, 0.6], [1.3, 1, 2.0], [1.8, 0, 0.3]]), E = [0, 1.443, 0.48];
  const at = (t) => { const a = f.at(t) * PI / 2, d = [Math.cos(a), Math.sin(a), 0], w = [E[0] + 0.26 * d[0], E[1] + 0.26 * d[1], E[2]];
    return P(STAND, sole("r", 0, 0.14, 0.1), sole("l", 0, -0.14, -0.1), { pl: [0, 0, 1], cl: [0, 0, 1], rh: w, rhd: d, rhn: [-d[1], d[0], 0], rg: [1, 0, 0], re: [0, 0, 1],
      lh: [0.08, 0.98, -0.26], lhd: norm([0.5, -0.6, 0.3]), lhn: [0, 0, -1], le: [-0.6, 0, -1] }); };
  return { dur: f.dur, at };
})();
const cableProps = (J) => [{ box: [1.16, 0.9, 0.48, 0.09, 1.8, 0.09], ink: "steel" }, { tube: fistAt(J, "R").concat([1.115, 1.443, 0.48]), r: 0.005, ink: "steel" }];
const mSuitcase = (() => { const T = 2.2, step = 0.46, st = (ph) => { const g = stride(ph); return [g[0] * step / STEP, g[1]]; };
  return { dur: T, rings: true, travel: (t) => [step / ((1 - SWING) * T) * t, 0],
    at: (t) => { const ph = t / T, A = st(ph), B = st(ph + 0.5), sw = Math.sin(2 * PI * ph);
      const foot = (k, g, z) => ({ [k + "f"]: [0.02 + g[0], DIM.ANK + 0.07 * g[1], z], [k + "fd"]: [0.94, -0.34, 0], [k + "fn"]: [0.34, 0.94, 0] });
      return P({ p: [0, 0.925, 0], c: [0.015, 1.4248, 0], pl: [0, 0, 1], cl: [0, 0, 1], hd: [0, 1, 0], hf: [1, 0, 0], rk: [1, 0.1, 0], lk: [1, 0.1, 0], re: [-1, 0, 0.2], le: [-1, 0, -0.3] },
        foot("r", A, 0.09), foot("l", B, -0.09), grip("r", [0.03, 0.84, 0.3], [0, -1, 0], [0, 0, 1]),
        { lh: [0.03 + 0.14 * sw, 0.93 + 0.03 * Math.abs(sw), -0.27], lhd: norm([0.2 * sw, -1, 0]), lhn: [0, 0, -1] }); } }; })();
const kettle = (J, S) => { const c = fistAt(J, S), t = (a, b) => ({ tube: [c[0] + a[0], c[1] + a[1], c[2], c[0] + b[0], c[1] + b[1], c[2]], r: 0.012, ink: "plate" });
  return [{ ball: [c[0], c[1] - 0.15, c[2]], r: 0.105, ink: "plate" }, t([-0.055, 0], [0.055, 0]), t([-0.055, 0], [-0.05, -0.09]), t([0.055, 0], [0.05, -0.09])]; };
const mSkips = (() => {
  const base = P({ p: [0, 0.93, 0], c: [0.03, 1.4291, 0], pl: [0, 0, 1], cl: [0, 0, 1], hd: [0, 1, 0], hf: [1, 0, 0], rk: [1, 0.1, 0], lk: [1, 0.1, 0], re: [-1, -0.2, 0.3], le: [-1, -0.2, -0.3] },
    sole("l", 0.06, -0.09, 0), { rf: [-0.12, 0.14, 0.09], rfd: norm([0.8, -0.6, 0]), rfn: norm([0.6, 0.8, 0]) },
    { rh: [0.14, 1.02, 0.25], rhd: norm([0.7, -0.7, 0]), rhn: [0, 0, 1], lh: [0.14, 1.02, -0.25], lhd: norm([0.7, -0.7, 0]), lhn: [0, 0, -1] });
  const drive = { p: [0, 0.97, 0], c: [0.03, 1.4691, 0], rf: [0.37, 0.52, 0.09], rfd: norm([0.98, 0.2, 0]), rfn: norm([-0.2, 0.98, 0]),
    lf: [0, 0.115, -0.09], lfd: norm([0.75, -0.66, 0]), lfn: norm([0.66, 0.75, 0]),
    lh: [0.27, 1.3, -0.2], lhd: norm([0.3, 1, 0]), lhn: [0, 0, -1], rh: [-0.2, 1.0, 0.25], rhd: norm([-0.6, -0.8, 0]), rhn: [0, 0, 1] };
  const m = both(base, [[0.5, drive, { hold: 0.14 }]], 0.46);
  return { dur: m.dur, at: m.at, rings: true, travel: (t) => [0.28 * t, 0] };
})();

/* ================================================================
   THE REST OF THE GYM (brief 55)
   ================================================================ */
const rot2 = (v, a) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a), 0];
/* a foot pitched about its toes at T: a > 0 lifts the heel */
const onToes = (k, T, a, z) => { const fd = rot2([0.94, -0.34], -a); return { [k + "f"]: [T[0] - DIM.FT * fd[0], T[1] - DIM.FT * fd[1], z], [k + "fd"]: fd, [k + "fn"]: rot2([0, 1], -a) }; };
const tube = (a, b, r, ink) => ({ tube: a.concat(b), r, ink });
const slow = (hold) => prof([[0.01, 0, 0.5], [1.8, 1, hold || 1.0], [1.8, 0, 0.4]]);
/* ---------- the tendon cards: calf, knee, ankle, shoulder ---------- */
const STEP_BOX = [{ box: [0.19, 0.06, 0, 0.3, 0.12, 0.6], ink: "prop" }];
const SMITH = (x) => [tube([x, 0, 0.9], [x, 2.05, 0.9], 0.02, "steel"), tube([x, 0, -0.9], [x, 2.05, -0.9], 0.02, "steel"), tube([x, 2.05, -0.9], [x, 2.05, 0.9], 0.02, "steel")];
/* the single-leg calf raise on the Smith machine: to the top (slow) or to heel-level (the hold) */
const calfSmith = (top) => { const f = slow(top < 0.1 ? 2.2 : 1.0);
  return { dur: f.dur, at: (t) => { const a = (-15 + (top ? 43 : 15) * f.at(t)) * DEG, F = onToes("r", [0.1, 0.148], a, 0.1), an = F.rf, px = an[0], py = an[1] + 0.875, c = [px + 0.02, py + 0.4996, 0], bar = [c[0] - 0.085, c[1] + 0.04, 0];
    return P({ p: [px, py, 0], c, pl: [0, 0, 1], cl: [0, 0, 1], hd: [0, 1, 0], hf: [1, 0, 0], rk: [1, 0, 0], lk: [1, 0, 0], re: [-0.5, -1, 0.5], le: [-0.5, -1, -0.5], bar,
      lf: [px - 0.27, an[1] + 0.3, -0.1], lfd: norm([0.3, -0.95, 0]), lfn: norm([0.95, 0.3, 0]) }, F, grip("r", [bar[0], bar[1], 0.36], [0, 1, 0], [-1, 0, 0]), grip("l", [bar[0], bar[1], -0.36], [0, 1, 0], [-1, 0, 0])); } }; };
/* the single-leg leg extension: to straight (slow) or a third of the way (the hold) */
const legExt = (top) => { const f = slow(top < 60 ? 2.2 : 0.8), H = solve({ p: [0, 0.675, 0], c: [-0.12, 1.16, 0], pl: [0, 0, 1], cl: [0, 0, 1] }).hpR, K = [H[0] + DIM.TH, H[1]];
  const leg = (k, a, z) => ({ [k + "f"]: [K[0] + 0.42 * Math.sin(a), K[1] - 0.42 * Math.cos(a), z], [k + "fd"]: rot2([0.94, -0.34], a), [k + "fn"]: rot2([0, 1], a) });
  return { dur: f.dur, at: (t) => P({ p: [0, 0.675, 0], c: [-0.12, 1.16, 0], pl: [0, 0, 1], cl: [0, 0, 1], hd: [0, 1, 0], hf: [1, 0, 0], rk: [0, 1, 0], lk: [0, 1, 0], re: [-1, 0, 0.4], le: [-1, 0, -0.4] },
    leg("r", top * f.at(t) * DEG, 0.1), leg("l", 0, -0.1), grip("r", [0.05, 0.6, 0.27], [0, -1, 0], [0, 0, 1]), grip("l", [0.05, 0.6, -0.27], [0, -1, 0], [0, 0, -1])) }; };
const legExtProps = (J) => { const d = norm(sub(J.anR, J.knR)), n = [-d[1], d[0], 0], pad = add(J.anR, add(mul(n, 0.085), mul(d, -0.05)));
  return [{ box: [-0.02, 0.5, 0, 0.5, 0.1, 0.46], ink: "soft" }, { box: [-0.3, 0.9, 0, 0.08, 0.7, 0.4], ink: "soft" }, { box: [-0.02, 0.225, 0, 0.14, 0.45, 0.3], ink: "steel" },
    tube([J.knR[0], J.knR[1], 0.25], [pad[0], pad[1], 0.25], 0.016, "steel"), tube([pad[0], pad[1], 0.0], [pad[0], pad[1], 0.25], 0.04, "soft")]; };
/* the single-leg seated calf raise */
const seatedCalf = (top) => { const f = slow(top ? 1.0 : 2.2);
  return { dur: f.dur, at: (t) => { const a = (-15 + (top ? 43 : 15) * f.at(t)) * DEG;
    return P({ p: [0, 0.575, 0], c: [0.06, 1.0714, 0], pl: [0, 0, 1], cl: [0, 0, 1], hd: norm([0.2, 1, 0]), hf: norm([1, -0.4, 0]), rk: [0, 1, 0.05], lk: [0, 1, -0.05], re: [-1, -0.2, 0.4], le: [-1, -0.2, -0.4] },
      onToes("r", [0.535, 0.148], a, 0.1), sole("l", 0.3, -0.13, 0), { rh: [0.2, 0.69, 0.13], rhd: norm([1, 0.15, 0]), rhn: norm([-0.15, 1, 0]), lh: [0.2, 0.64, -0.13], lhd: norm([1, -0.1, 0]), lhn: norm([0.1, 1, 0]) }); } }; };
const seatedCalfProps = (J) => { const k = J.knR, pad = [k[0] - 0.07, k[1] + 0.1, k[2]];
  return [{ box: [-0.05, 0.41, 0, 0.5, 0.08, 0.4], ink: "soft" }, { box: [-0.05, 0.185, 0, 0.1, 0.37, 0.3], ink: "steel" }, { box: [0.62, 0.06, 0.1, 0.3, 0.12, 0.22], ink: "prop" },
    { box: [pad[0], pad[1], pad[2], 0.16, 0.05, 0.15], ink: "soft" }, tube([pad[0], pad[1], 0.2], [0.85, pad[1] - 0.06, 0.2], 0.016, "steel"), { box: [0.87, 0.34, 0.2, 0.06, 0.68, 0.06], ink: "steel" }]; };
/* the towel calf raise: the standing machine, both feet, a rolled towel under the toes */
const mTowelCalf = (() => { const f = prof([[0.01, 0, 0.6], [1.8, 1, 1.0], [1.8, 0, 1.0]]);
  return { dur: f.dur, at: (t) => { const a = (-15 + 43 * f.at(t)) * DEG, R = onToes("r", [0.1, 0.168], a, 0.1), L = onToes("l", [0.1, 0.168], a, -0.1), px = R.rf[0], py = R.rf[1] + 0.875, c = [px + 0.02, py + 0.4996, 0];
    return P({ p: [px, py, 0], c, pl: [0, 0, 1], cl: [0, 0, 1], hd: [0, 1, 0], hf: [1, 0, 0], rk: [1, 0, 0], lk: [1, 0, 0], re: [0, -1, 0.5], le: [0, -1, -0.5] }, R, L,
      grip("r", [c[0] + 0.13, c[1] + 0.08, 0.2], [0, 1, 0], [1, 0, 0]), grip("l", [c[0] + 0.13, c[1] + 0.08, -0.2], [0, 1, 0], [1, 0, 0])); } }; })();
const towelCalfProps = (J) => { const y = J.c[1] + 0.115, x = J.c[0];
  return STEP_BOX.concat([tube([0.085, 0.14, -0.22], [0.085, 0.14, 0.22], 0.022, "towel"), { box: [x, y, 0.2, 0.22, 0.06, 0.14], ink: "soft" }, { box: [x, y, -0.2, 0.22, 0.06, 0.14], ink: "soft" },
    tube([x, y, 0.2], [-0.62, y + 0.02, 0.2], 0.016, "steel"), tube([x, y, -0.2], [-0.62, y + 0.02, -0.2], 0.016, "steel"), tube([x + 0.11, y - 0.035, 0.2], [x + 0.15, y - 0.035, 0.2], 0.012, "steel"), tube([x + 0.11, y - 0.035, -0.2], [x + 0.15, y - 0.035, -0.2], 0.012, "steel"),
    { box: [-0.66, 0.95, 0, 0.1, 1.9, 0.5], ink: "steel" }]); };
/* the ankle turn-out and turn-in: sitting along a bench, a low cable on the left, the strap round the middle of the foot */
const LONG_BENCH = [{ box: [0.2, 0.39, 0, 1.2, 0.08, 0.3], ink: "soft" }, { box: [-0.3, 0.175, 0, 0.06, 0.35, 0.3], ink: "steel" }, { box: [0.7, 0.175, 0, 0.06, 0.35, 0.3], ink: "steel" }];
const ankleCable = (out) => { const f = slow(1.2), k = out ? "r" : "l", z = out ? 0.09 : -0.09;
  const foot = (kk, b, zz) => ({ [kk + "f"]: [0.845, 0.49, zz], [kk + "fd"]: norm([0.15, Math.cos(b), Math.sin(b)]), [kk + "fn"]: norm([-1, 0.15 * Math.cos(b), 0.15 * Math.sin(b)]) });
  return { dur: f.dur, at: (t) => { const b = (out ? -18 + 50 * f.at(t) : -28 + 50 * f.at(t)) * DEG;
    return P({ p: [0, 0.555, 0], c: [-0.09, 1.0468, 0], pl: [0, 0, 1], cl: [0, 0, 1], hd: norm([0.25, 1, 0]), hf: norm([1, -0.45, 0]), rk: [0, 1, 0], lk: [0, 1, 0], re: [-1, 0, 0.4], le: [-1, 0, -0.4] },
      foot("r", out ? b : 0, 0.09), foot("l", out ? 0 : b, -0.09), foot(k, b, z), grip("r", [-0.16, 0.45, 0.17], [0, -1, 0], [0, 0, 1]), grip("l", [-0.16, 0.45, -0.17], [0, -1, 0], [0, 0, -1])); } }; };
const ankleCableProps = (S) => (J, q) => { const an = J["an" + S], fd = q[(S === "R" ? "r" : "l") + "fd"], m = add(an, mul(fd, 0.07));
  return LONG_BENCH.concat([{ box: [0.85, 0.9, -1.3, 0.1, 1.8, 0.1], ink: "steel" }, tube(m, [0.85, 0.12, -1.25], 0.005, "steel"), tube(add(m, [0, 0, -0.05]), add(m, [0, 0, 0.05]), 0.03, "towel")]); };
/* the toe pull: sitting on the floor facing a low cable, the strap over the top of the foot near the toes */
const mToeCable = (() => { const f = slow(1.2);
  return { dur: f.dur, at: (t) => { const g = (38 - 55 * f.at(t)) * DEG;
    return P({ p: [0, 0.125, 0], c: [-0.25, 0.558, 0], pl: [0, 0, 1], cl: [0, 0, 1], hd: norm([0.45, 1, 0]), hf: norm([1, -0.3, 0]), rk: [0, 1, 0], lk: [0, 1, 0], re: [-1, 0.2, 0.3], le: [-1, 0.2, -0.3] },
      lying("l", 0.845, -0.1), { rf: [0.845, 0.06, 0.1], rfd: [Math.sin(g), Math.cos(g), 0], rfn: [-Math.cos(g), Math.sin(g), 0] }, palm("r", -0.36, 0.24, PI), palm("l", -0.36, -0.24, PI)); } }; })();
const toeCableProps = (J, q) => { const m = add(add(J.anR, mul(q.rfd, 0.1)), mul(q.rfn, -0.035));
  return [{ box: [1.75, 0.9, 0.1, 0.1, 1.8, 0.1], ink: "steel" }, tube(m, [1.7, 0.12, 0.1], 0.005, "steel"), tube(add(m, [0, 0, -0.05]), add(m, [0, 0, 0.05]), 0.028, "towel")]; };
/* the cable turn-out and turn-in for the shoulder: side-on to a cable at elbow height on the left, the elbow on a towel at the ribs */
const cableTurn = (out) => { const f = slow(1.2), k = out ? "r" : "l", s = out ? 1 : -1, E = [0, 1.1537, 0.21 * s];
  return { dur: f.dur, at: (t) => { const ph = (out ? -72 + 105 * f.at(t) : 58 - 132 * f.at(t)) * DEG, d = [Math.cos(ph), 0, s * Math.sin(ph)];
    const rest = out ? { lh: [0.06, 0.93, -0.25], lhd: [0, -1, 0], lhn: [0, 0, -1], le: [-1, 0, -0.3] } : { rh: [0.06, 0.93, 0.25], rhd: [0, -1, 0], rhn: [0, 0, 1], re: [-1, 0, 0.3] };
    return P(STAND, sole("r", 0, 0.14, 0.08), sole("l", 0, -0.14, -0.08), { pl: [0, 0, 1], cl: [0, 0, 1], hd: norm([0.15, 1, 0]), hf: [1, 0, 0], [k + "e"]: [0, E[1] - 1.443, 0.02 * s] }, rest,
      { [k + "h"]: [E[0] + 0.26 * d[0], E[1], E[2] + 0.26 * d[2]], [k + "hd"]: d, [k + "hn"]: [-Math.sin(ph), 0, s * Math.cos(ph)], [k + "g"]: [1, 0, 0] }); } }; };
const cableTurnProps = (S) => (J) => { const e = J["el" + S], z = S === "R" ? 1 : -1;
  return [{ box: [0.15, 0.9, -1.3, 0.1, 1.8, 0.1], ink: "steel" }, tube(fistAt(J, S), [0.15, 1.155, -1.25], 0.005, "steel"), { box: [e[0], e[1] + 0.03, e[2] - 0.055 * z, 0.1, 0.09, 0.05], ink: "towel" }]; };
/* the thumbs-up raise: both straight arms up in a V to shoulder height, a dumbbell in each hand */
const mThumbsRaise = (() => { const f = slow(1.3), S = [0, 1.443, 0.19];
  return { dur: f.dur, at: (t) => { const th = (4 + 86 * f.at(t)) * DEG, d = [Math.sin(th) * 0.7071, -Math.cos(th), Math.sin(th) * 0.7071];
    return P(STAND, sole("r", 0, 0.12, 0.08), sole("l", 0, -0.12, -0.08), { pl: [0, 0, 1], cl: [0, 0, 1], hd: [0, 1, 0], hf: [1, 0, 0] },
      twoHands({ rh: [S[0] + 0.54 * d[0], S[1] + 0.54 * d[1], S[2] + 0.54 * d[2]], rhd: d, rhn: [-0.7071, 0, 0.7071], rg: [1, 0, 0], re: [-0.7, 0, 0.7] })); } }; })();

/* ---------- the lifts ---------- */
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const mNordic = (() => {
  const s = seq({ u: [0, 0, 0] }, [[0.01, null, { hold: 0.5 }], [2.8, { u: [56, 0, 0] }, { lin: true }], [0.45, { u: [75, 0, 0] }, { hold: 0.35 }], [1.0, { u: [30, 0, 0] }], [0.9, { u: [0, 0, 0] }, { hold: 0.3 }]]);
  const at = (t) => { const deg = s.at(t).u[0], th = deg * DEG, up = [Math.sin(th), Math.cos(th), 0], fwd = [Math.cos(th), -Math.sin(th), 0];
    const pp = [0.46 * up[0], 0.06 + 0.46 * up[1], 0], c = add(pp, mul(up, 0.5)), w0 = clamp01((deg - 40) / 22), w = w0 * w0 * (3 - 2 * w0);
    const hand = (z) => lerp3(add(c, [0.2 * fwd[0] - 0.08 * up[0], 0.2 * fwd[1] - 0.08 * up[1], z * 0.17]), [1.0, 0.032, z * 0.27], w);
    return P({ p: pp, c, pl: [0, 0, 1], cl: [0, 0, 1], hd: up, hf: fwd, rk: [1, -1, 0], lk: [1, -1, 0], re: [-0.3, 0.3, 1], le: [-0.3, 0.3, -1],
      rf: [-0.42, 0.06, 0.1], lf: [-0.42, 0.06, -0.1], rfd: [-1, -0.05, 0], lfd: [-1, -0.05, 0], rfn: [0, -1, 0], lfn: [0, -1, 0],
      rh: hand(1), lh: hand(-1), rhd: lerp3(up, [1, 0, 0], w), lhd: lerp3(up, [1, 0, 0], w), rhn: lerp3(mul(fwd, -1), [0, 1, 0], w), lhn: lerp3(mul(fwd, -1), [0, 1, 0], w) }); };
  return { dur: s.dur, at };
})();
const NORDIC = [{ box: [0.05, 0.012, 0, 0.5, 0.024, 0.55], ink: "soft" }, tube([-0.42, 0.17, -0.27], [-0.42, 0.17, 0.27], 0.045, "soft"), { box: [-0.42, 0.085, 0.3, 0.05, 0.17, 0.05], ink: "steel" }, { box: [-0.42, 0.085, -0.3, 0.05, 0.17, 0.05], ink: "steel" }];
const rdlPose = (u) => { const th = (3 + 82 * u) * DEG, sn = Math.sin(th), cs = Math.cos(th), cx = 0.046 + 0.114 * u, py = 0.935 - 0.135 * u, c = [cx, py + 0.5 * cs, 0], bar = [0.1 - 0.01 * u, c[1] - 0.575, 0];
  return P({ p: [cx - 0.5 * sn, py, 0], c, pl: [0, 0, 1], cl: [0, 0, 1], hd: norm([sn * 0.75, cs * 0.75 + 0.25, 0]), hf: norm([cs, -sn * 0.8, 0]), rk: [1, 0, 0.15], lk: [1, 0, -0.15], re: [-1, 0, 0.3], le: [-1, 0, -0.3] },
    sole("r", 0, 0.12, 0.08), sole("l", 0, -0.12, -0.08), grip("r", [bar[0], bar[1], 0.27], [0, -1, 0], [1, 0, 0]), grip("l", [bar[0], bar[1], -0.27], [0, -1, 0], [1, 0, 0]), { bar }); };
const mRdl = (() => { const f = prof([[0.01, 0, 0.6], [1.9, 1, 0.4], [1.4, 0, 0.5]]); return { dur: f.dur, at: (t) => rdlPose(f.at(t)) }; })();
const mBulgarian = (() => { const f = prof([[0.01, 0, 0.6], [1.6, 1, 0.3], [1.2, 0, 0.5]]);
  return { dur: f.dur, at: (t) => { const u = f.at(t), th = (8 + 7 * u) * DEG, pp = [-0.02 * u, 0.88 - 0.42 * u, 0], c = [pp[0] + 0.5 * Math.sin(th), pp[1] + 0.5 * Math.cos(th), 0];
    return P({ p: pp, c, pl: [0, 0, 1], cl: [0, 0, 1], hd: [0, 1, 0], hf: [1, 0, 0], rk: [1, 0.5, 0], lk: [0.3, -1, 0], re: [-1, 0, 0.3], le: [-1, 0, -0.3],
      lf: [-0.55, 0.5, -0.1], lfd: norm([-0.9, -0.4, 0]), lfn: norm([0.4, -0.9, 0]) }, sole("r", 0.25, 0.1, 0),
      twoHands({ rh: [c[0] + 0.02, c[1] - 0.535, 0.27], rhd: [0, -1, 0], rhn: [0, 0, 1], rg: [1, 0, 0] })); } }; })();
const BACK_BENCH = [{ box: [-0.64, 0.39, -0.1, 0.3, 0.08, 1.0], ink: "soft" }, { box: [-0.64, 0.175, 0.3, 0.06, 0.35, 0.06], ink: "steel" }, { box: [-0.64, 0.175, -0.5, 0.06, 0.35, 0.06], ink: "steel" }];
/* the landmine: one end of the bar on the floor at A, the other end E in the hands, always the bar's length from A */
const landBar = (A, E) => { const b = norm(sub(E, A)); return [tube(A, add(E, mul(b, 0.1)), 0.014, "steel"), tube(add(E, mul(b, -0.34)), add(E, mul(b, -0.3)), 0.15, "plate"), { box: [A[0], 0.04, A[2], 0.16, 0.08, 0.16], ink: "steel" }]; };
const mLandPress = (() => {
  const s = seq({ d: [0, 0, 0], u: [0, 0, 0] }, [[0.01, null, { hold: 0.6 }], [0.22, { d: [1, 0, 0] }], [0.3, { d: [0, 0, 0], u: [1, 0, 0] }, { hold: 0.7 }], [1.1, { u: [0, 0, 0] }, { hold: 0.3 }]]);
  const A = [2.04, 0.05, 0.2], L = 2.28;
  const at = (t) => { const q = s.at(t), u = q.u[0], d = q.d[0], ph = (36.3 + 14.6 * u) * DEG, E = [A[0] - L * Math.cos(ph), A[1] + L * Math.sin(ph), 0.2];
    const th = (8 + 5 * u) * DEG, pp = [0.07 * u, 0.9 - 0.08 * d + 0.02 * u, 0], c = [pp[0] + 0.5 * Math.sin(th), pp[1] + 0.5 * Math.cos(th), 0], S = [c[0], c[1], 0.19];
    const b = norm(sub(E, A)), fa = norm(lerp3([0, 1, 0], norm(sub(E, S)), u)), k = fa[0] * b[0] + fa[1] * b[1] + fa[2] * b[2], hx = norm(sub(fa, mul(b, k)));
    return P({ p: pp, c, pl: [0, 0, 1], cl: [0, 0, 1], hd: norm([0.1, 1, 0]), hf: norm([1, 0.25 * u, 0]), rk: [1, 0, 0.1], lk: [1, 0.2, -0.1], re: [0, -1, 0.3], le: [-1, 0, -0.3], bar: E,
      lh: [c[0] + 0.02, c[1] - 0.45, -0.27], lhd: [0, -1, 0], lhn: [0, 0, -1] }, sole("l", 0.28, -0.12, 0), onToes("r", [-0.25, 0.028], (22 + 18 * u) * DEG, 0.14), grip("r", E, hx, [0, 0, 1])); };
  return { dur: s.dur, at, A };
})();
const mLandRot = (() => {
  const s = seq({ u: [0, 0, 0] }, [[0.01, null, { hold: 0.5 }], [1.1, { u: [1, 0, 0] }, { hold: 0.3 }], [1.7, { u: [-1, 0, 0] }, { hold: 0.3 }], [1.1, { u: [0, 0, 0] }]]);
  const A = [2.0, 0.05, 0], L = 2.02;
  const at = (t) => { const v = s.at(t).u[0], m = Math.abs(v), k = m * m * (3 - 2 * m), sg = v < 0 ? -1 : 1, raw = lerp3([0.4975, 1.4, 0], [0.22, 0.9, 0.42 * sg], k), E = add(A, mul(norm(sub(raw, A)), L));
    const psi = 55 * DEG * k * sg, cl = [-Math.sin(psi), 0, Math.cos(psi)], pp = [0, 0.9 - 0.1 * k, 0.08 * k * sg], c = add(pp, mul(norm([0.06 + 0.04 * k, 1, 0.24 * k * sg]), 0.5));
    const b = norm(sub(E, A)), mid = add(c, [0, 0, 0]), a = norm(sub(E, mid)), hy = norm([a[2] * b[1] - a[1] * b[2], a[0] * b[2] - a[2] * b[0], a[1] * b[0] - a[0] * b[1]]);
    return P({ p: pp, c, pl: cl, cl, hd: [0, 1, 0], hf: norm([Math.cos(psi * 0.6), -0.2 * k, Math.sin(psi * 0.6)]), rk: [1, 0.1, 0.3], lk: [1, 0.1, -0.3], re: [0, -1, 0.4], le: [0, -1, -0.4], bar: E },
      sole("r", 0, 0.3, 0.3 + (sg < 0 ? psi * 0.9 : 0)), sole("l", 0, -0.3, -0.3 + (sg > 0 ? psi * 0.9 : 0)),
      { rh: add(add(E, mul(b, 0.05)), mul(a, -0.05)), rhd: a, rhn: hy, rg: [1, 0, 0], lh: add(add(E, mul(b, -0.05)), mul(a, -0.05)), lhd: a, lhn: mul(hy, -1), lg: [1, 0, 0] }); };
  return { dur: s.dur, at, A };
})();
/* lying chest-down on a bench set at an angle: the pad under the chest, feet on the floor behind */
const proneOn = (deg) => { const a = deg * DEG, sp = [Math.cos(a), Math.sin(a), 0], f = [Math.sin(a), -Math.cos(a), 0], pp = [0, 0.62, 0], c = add(pp, mul(sp, 0.5));
  const base = { p: pp, c, pl: [0, 0, 1], cl: [0, 0, 1], hd: norm(add(sp, [0, 0.25, 0])), hf: norm([0.6, -0.8, 0]), rk: [0.3, -1, 0], lk: [0.3, -1, 0],
    rf: [-0.68, 0.135, 0.2], lf: [-0.68, 0.135, -0.2], rfd: norm([0.5, -0.85, 0]), lfd: norm([0.5, -0.85, 0]), rfn: norm([0.85, 0.5, 0]), lfn: norm([0.85, 0.5, 0]) };
  const A0 = add(add(pp, mul(sp, 0.12)), mul(f, 0.125)), B0 = add(add(c, mul(sp, 0.1)), mul(f, 0.125));
  const props = [-0.1, 0, 0.1].map((z) => tube([A0[0], A0[1], z], [B0[0], B0[1], z], 0.05, "soft")).concat([{ box: [B0[0] - 0.05, (B0[1] - 0.05) / 2, 0, 0.06, B0[1] - 0.05, 0.2], ink: "steel" }, { box: [A0[0] + 0.02, (A0[1] - 0.05) / 2, 0, 0.06, A0[1] - 0.05, 0.2], ink: "steel" }]);
  return { base, c, f, props }; };
const mCsRow = (() => { const B = proneOn(30), f = prof([[0.01, 0, 0.5], [1.1, 1, 0.5], [1.5, 0, 0.4]]);
  return { dur: f.dur, pad: B.props, at: (t) => { const u = f.at(t), S = [B.c[0], B.c[1], 0.19];
    return P(B.base, { re: [-1, 1, 0.3], le: [-1, 1, -0.3] }, twoHands({ rh: add(S, lerp3([0, -0.5, 0.03], [-0.17, -0.2, 0.06], u)), rhd: norm(lerp3([0, -1, 0], [0.5, -0.87, 0], u)), rhn: [0, 0, 1], rg: [1, 0, 0] })); } }; })();
const mCsShrug = (() => { const B = proneOn(45), f = prof([[0.01, 0, 0.5], [0.9, 1, 1.0], [1.4, 0, 0.4]]);
  return { dur: f.dur, pad: B.props, at: (t) => { const u = f.at(t), back = mul(B.f, -0.055 * u), S = add([B.c[0], B.c[1], 0.19], back);
    return P(B.base, { sho: [0, 0.055 * u, 0], re: [-1, 0, 0.3], le: [-1, 0, -0.3] }, twoHands({ rh: add(S, [0, -0.5, 0.03]), rhd: [0, -1, 0], rhn: [0, 0, 1], rg: [1, 0, 0] })); } }; })();
const DIP_BARS = [tube([-0.5, 1.2, 0.28], [0.5, 1.2, 0.28], 0.02, "steel"), tube([-0.5, 1.2, -0.28], [0.5, 1.2, -0.28], 0.02, "steel"), upright(-0.5, 0.28, 1.2), upright(-0.5, -0.28, 1.2)];
const mDip = (() => { const f = prof([[0.01, 0, 0.5], [1.4, 1, 0.3], [1.0, 0, 0.4]]);
  return { dur: f.dur, at: (t) => { const u = f.at(t), th = (12 + 8 * u) * DEG, c = [0.04 + 0.12 * u, 1.775 - 0.305 * u, 0], pp = [c[0] - 0.5 * Math.sin(th), c[1] - 0.5 * Math.cos(th), 0];
    return P({ p: pp, c, pl: [0, 0, 1], cl: [0, 0, 1], hd: norm([0.1, 1, 0]), hf: norm([1, -0.2, 0]), re: [-1, 0.1, 0.25], le: [-1, 0.1, -0.25], rk: [1, 0, 0.1], lk: [1, 0, -0.1],
      rf: [pp[0] - 0.22, pp[1] - 0.72, 0.1], lf: [pp[0] - 0.22, pp[1] - 0.72, -0.1], rfd: norm([0.3, -1, 0]), lfd: norm([0.3, -1, 0]), rfn: norm([1, 0.3, 0]), lfn: norm([1, 0.3, 0]) },
      grip("r", [0, 1.2, 0.28], [0, -1, 0], [0, 0, 1]), grip("l", [0, 1.2, -0.28], [0, -1, 0], [0, 0, -1])); } }; })();
const mLatRaise = (() => { const f = slow(0.6), S = [0, 1.443, 0.19];
  return { dur: f.dur, at: (t) => { const th = (6 + 84 * f.at(t)) * DEG, sn = Math.sin(th), cs = Math.cos(th), d = norm([0.17 * sn, -cs, 0.985 * sn]);
    return P(STAND, sole("r", 0, 0.12, 0.08), sole("l", 0, -0.12, -0.08), { pl: [0, 0, 1], cl: [0, 0, 1], hd: [0, 1, 0], hf: [1, 0, 0] },
      twoHands({ rh: add(S, mul(d, 0.54)), rhd: d, rhn: [0, sn, cs], rg: [1, 0, 0], re: [-0.5, 0.5, 0.5] })); } }; })();
const mTbShrug = (() => { const f = prof([[0.01, 0, 0.5], [0.9, 1, 1.3], [1.6, 0, 0.4]]);
  return { dur: f.dur, at: (t) => { const u = f.at(t), h = 0.87 + 0.055 * u; return P(trapPose(1), grip("r", [0.05, h, 0.312], [0, -1, 0], [0, 0, 1]), grip("l", [0.05, h, -0.312], [0, -1, 0], [0, 0, -1]), { bar: [0.05, h, 0], sho: [0.055 * u, 0, 0] }); } }; })();
const mPreacher = (() => { const f = prof([[0.01, 0, 0.5], [2.0, 1, 0.2], [1.2, 0, 0.5]]), c = [0.1, 1.065, 0], d = [0.766, -0.643, 0], E = [c[0] + 0.29 * d[0], c[1] + 0.29 * d[1]];
  return { dur: f.dur, at: (t) => { const a = (90 - 115 * f.at(t)) * DEG, fd = [Math.cos(a), Math.sin(a), 0];
    return P({ p: [0, 0.575, 0], c, pl: [0, 0, 1], cl: [0, 0, 1], hd: norm([0.15, 1, 0]), hf: norm([1, -0.35, 0]), rk: [0, 1, 0.1], lk: [0, 1, -0.1], re: [0.5, -1, 0.1], le: [0.5, -1, -0.1] },
      sole("r", 0.36, 0.16, 0.15), sole("l", 0.36, -0.16, -0.15), twoHands({ rh: [E[0] + 0.26 * fd[0], E[1] + 0.26 * fd[1], 0.16], rhd: fd, rhn: [fd[1], -fd[0], 0], rg: [1, 0, 0] })); } }; })();
const preacherProps = (J) => { const c = [0.1, 1.065], d = [0.766, -0.643], n = [0.643, 0.766], A0 = [c[0] + 0.2 * d[0] - 0.095 * n[0], c[1] + 0.2 * d[1] - 0.095 * n[1]], B0 = [c[0] + 0.42 * d[0] - 0.095 * n[0], c[1] + 0.42 * d[1] - 0.095 * n[1]];
  const a = fistAt(J, "R"), b = fistAt(J, "L"), y = (a[1] + b[1]) / 2, x = (a[0] + b[0]) / 2;
  return [-0.21, -0.07, 0.07, 0.21].map((z) => tube([A0[0], A0[1], z], [B0[0], B0[1], z], 0.05, "soft")).concat([{ box: [0.3, 0.33, 0, 0.08, 0.66, 0.12], ink: "steel" }, { box: [-0.05, 0.41, 0, 0.34, 0.08, 0.34], ink: "soft" }, { box: [-0.05, 0.185, 0, 0.08, 0.37, 0.2], ink: "steel" },
    tube([x, y, -0.6], [x, y, 0.6], 0.013, "steel"), tube([x, y, 0.48], [x, y, 0.52], 0.11, "plate"), tube([x, y, -0.52], [x, y, -0.48], 0.11, "plate")]); };
const mOhTri = (() => { const f = prof([[0.01, 0, 0.5], [1.1, 1, 0.5], [1.6, 0, 0.4]]), c = [0.13, 1.413, 0], ua = norm([0.3, 0.95, -0.14]), E = [c[0] + 0.29 * ua[0], c[1] + 0.29 * ua[1], 0.19 + 0.29 * ua[2]];
  return { dur: f.dur, at: (t) => { const a = (212.5 - 136 * f.at(t)) * DEG, fd = [Math.cos(a), Math.sin(a), 0];
    return P({ p: [0, 0.93, 0], c, pl: [0, 0, 1], cl: [0, 0, 1], hd: norm([0.2, 1, 0]), hf: norm([1, -0.1, 0]), rk: [1, 0, 0.1], lk: [1, 0.2, -0.1], re: ua, le: [ua[0], ua[1], -ua[2]] },
      sole("l", 0.22, -0.11, 0), onToes("r", [-0.2, 0.028], 20 * DEG, 0.12), twoHands({ rh: [E[0] + 0.26 * fd[0], E[1] + 0.26 * fd[1], E[2]], rhd: fd, rhn: [0, 0, 1], rg: [1, 0, 0] })); } }; })();
const ohTriProps = (J) => { const a = fistAt(J, "R"), b = fistAt(J, "L"), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0];
  return [{ box: [-1.1, 1.05, 0, 0.1, 2.1, 0.1], ink: "steel" }, tube(m, [-1.05, 2.05, 0], 0.005, "steel"), tube(a, m, 0.012, "towel"), tube(b, m, 0.012, "towel")]; };
const mSideBend = (() => { const s = seq({ u: [0, 0, 0] }, [[0.01, null, { hold: 0.5 }], [1.4, { u: [34, 0, 0] }, { hold: 0.3 }], [1.7, { u: [-10, 0, 0] }, { hold: 0.4 }], [0.7, { u: [0, 0, 0] }]]);
  /* the bend is in the spine above the hips: the pelvis and the legs stay as they were */
  return { dur: s.dur, at: (t) => { const g = s.at(t).u[0] * DEG, up = [0, Math.cos(g), Math.sin(g)], cl = [0, -Math.sin(g), Math.cos(g)], c = [0, 0.943 + 0.25 * (1 + Math.cos(g)), 0.25 * Math.sin(g)], S = add(c, mul(cl, 0.19)), sg = g < 0 ? -1 : 1;
    return P({ p: [0, 0.943, 0], c, bow: [0, sg * Math.sin(g / 2), -sg * Math.cos(g / 2)], pl: [0, 0, 1], cl, hd: up, hf: [1, 0, 0], re: [-1, 0, 0.3], le: [0, 0.25, -1] }, sole("r", 0, 0.14, 0.1), sole("l", 0, -0.14, -0.1),
      { rh: add(S, [0.03, -0.535, 0.02]), rhd: [0, -1, 0], rhn: [0, 0, 1], rg: [1, 0, 0], lh: add(add(c, mul(up, 0.31)), mul(cl, -0.075)), lhd: cl, lhn: up }); } }; })();
/* the 45-degree back extension: hips on the pad, ankles under the rollers, arms crossed */
const backExt = (lo, top) => { const f = prof([[0.01, 0, 0.8], [2.2, 1, 0.3], [1.8, 0, top]]), s45 = [0.7071, 0.7071, 0], AN = [-0.55, 0.25], pp = [AN[0] + 0.587 + 0.0212, AN[1] + 0.587 + 0.0212, 0];
  return { dur: f.dur, at: (t) => { const u = f.at(t), a = (45 - (45 - lo) * u) * DEG, sp = [Math.cos(a), Math.sin(a), 0], fr = [Math.sin(a), -Math.cos(a), 0], c = add(pp, mul(sp, 0.5 - (lo < 0 ? 0.035 * u : 0)));
    const hand = (z) => add(add(c, mul(fr, 0.115)), add(mul(sp, -0.08), [0, 0, z]));
    return P({ p: pp, c, pl: [0, 0, 1], cl: [0, 0, 1], hd: norm(add(sp, mul(fr, 0.15))), hf: norm(add(fr, mul(sp, 0.3))), rk: [0.7, -0.7, 0], lk: [0.7, -0.7, 0], re: add(fr, mul(sp, -0.5)), le: add(fr, mul(sp, -0.5)),
      rf: [AN[0], AN[1], 0.1], lf: [AN[0], AN[1], -0.1], rfd: [0.424, -0.905, 0], lfd: [0.424, -0.905, 0], rfn: s45, lfn: s45,
      rh: hand(-0.08), rhd: [0, 0, -1], rhn: fr, lh: hand(0.08), lhd: [0, 0, 1], lhn: fr }); } }; };
const BACK_EXT = [tube([0.118, 0.777, -0.22], [0.118, 0.777, 0.22], 0.07, "soft"), tube([-0.603, 0.303, -0.2], [-0.603, 0.303, 0.2], 0.04, "soft"), tube([-0.78, 0.03, 0], [0.118, 0.72, 0], 0.025, "steel"),
  tube([-0.85, 0.03, 0], [0.35, 0.03, 0], 0.025, "steel"), tube([0.118, 0.03, 0], [0.118, 0.72, 0], 0.025, "steel"), tube([-0.52, 0.12, -0.2], [-0.42, 0.22, -0.2], 0.03, "steel"), tube([-0.52, 0.12, 0.2], [-0.42, 0.22, 0.2], 0.03, "steel")];
const mBenchThrow = (() => {
  const s = seq({ u: [0, 0, 0], e: [0, 0, 0] }, [[0.01, null, { hold: 0.5 }], [0.9, { u: [0.95, 0, 0] }, { hold: 0.35 }], [0.24, { u: [0, 0, 0] }], [0.2, { e: [1, 0, 0] }], [0.2, { e: [0, 0, 0] }, { hold: 0.7 }]]);
  return { dur: s.dur, at: (t) => { const q = s.at(t), open = q.e[0] > 0.05 ? [0, 0, 0] : [1, 0, 0]; return P(benchPose(q.u[0]), { e: q.e, u: q.u, rg: open, lg: open }); } };
})();
const benchThrowProps = (J, q) => BENCH.slice(0, 3).concat(SMITH(q.bar[0]), barbell(q.bar[0], q.bar[1] + 0.13 * q.e[0]),
  [tube([q.bar[0] - 0.06, 0.715, 0.9], [q.bar[0] + 0.06, 0.715, 0.9], 0.02, "steel"), tube([q.bar[0] - 0.06, 0.715, -0.9], [q.bar[0] + 0.06, 0.715, -0.9], 0.02, "steel")]);

/* ---------- the trunk ---------- */
const mCableCrunch = (() => { const f = prof([[0.01, 0, 0.5], [1.3, 1, 0.5], [1.7, 0, 0.4]]), pp = [-0.05, 0.5, 0];
  return { dur: f.dur, at: (t) => { const u = f.at(t), a = (20 + 42 * u) * DEG, up = [Math.sin(a), Math.cos(a), 0], c = add(pp, mul(up, 0.5 - 0.06 * u)), hand = (z) => [c[0] + 0.24 * up[0] + 0.07 * up[1], c[1] + 0.24 * up[1] - 0.07 * up[0], z];
    return P({ p: pp, c, pl: [0, 0, 1], cl: [0, 0, 1], hd: norm([Math.sin(a + 0.25), Math.cos(a + 0.25), 0]), hf: norm([Math.cos(a + 0.25), -Math.sin(a + 0.25), 0]), rk: [1, -1, 0], lk: [1, -1, 0], re: [0.6, -0.6, 0.6], le: [0.6, -0.6, -0.6],
      rf: [-0.42, 0.06, 0.1], lf: [-0.42, 0.06, -0.1], rfd: [-1, -0.05, 0], lfd: [-1, -0.05, 0], rfn: [0, -1, 0], lfn: [0, -1, 0] },
      twoHands({ rh: hand(0.12), rhd: up, rhn: [0, 0, 1], rg: [1, 0, 0] })); } }; })();
const crunchProps = (J) => { const a = fistAt(J, "R"), b = fistAt(J, "L"), m = [(a[0] + b[0]) / 2 + 0.03, (a[1] + b[1]) / 2 + 0.1, 0];
  return [{ box: [1.0, 1.05, 0, 0.1, 2.1, 0.1], ink: "steel" }, tube(m, [0.95, 2.05, 0], 0.005, "steel"), tube(a, m, 0.012, "towel"), tube(b, m, 0.012, "towel"), { box: [-0.15, 0.012, 0, 0.7, 0.024, 0.5], ink: "soft" }]; };
const mDeadBug = (() => {
  const leg = (k, z) => ({ [k + "f"]: [0.44, 0.53, z], [k + "fd"]: [0.2, 1, 0], [k + "fn"]: [-1, 0.2, 0], [k + "k"]: [0, 1, 0] });
  const arm = (k, z) => ({ [k + "h"]: [-0.5, 0.632, z], [k + "hd"]: [0, 1, 0], [k + "hn"]: [-1, 0, 0], [k + "e"]: [-0.3, 0, z] });
  const base = P(SUPINE, { hd: [-1, 0, 0], hf: [0, 1, 0] }, leg("r", 0.1), leg("l", -0.1), arm("r", 0.19), arm("l", -0.19));
  const out = { rh: [-1.02, 0.15, 0.19], rhd: [-1, 0, 0], rhn: [0, -1, 0], lf: [0.86, 0.14, -0.1] };
  return both(base, [[0.01, null, { hold: 0.5 }], [1.8, out, { hold: 0.5 }], [1.6, { rh: base.rh, rhd: base.rhd, rhn: base.rhn, lf: base.lf }, { hold: 0.2 }]], 0.01);
})();
const mDecline = (() => { const f = prof([[0.01, 0, 0.6], [1.6, 1, 0.4], [2.0, 0, 0.3]]), pp = [0, 0.55, 0];
  return { dur: f.dur, at: (t) => { const u = f.at(t), b = (205 - 125 * u) * DEG, sp = [Math.cos(b), Math.sin(b), 0], fr = [sp[1], -sp[0], 0], c = add(pp, mul(sp, 0.5 - 0.035 * Math.sin(PI * u)));
    const hand = (z) => add(add(c, mul(fr, 0.15)), [0, 0, z]);
    return P({ p: pp, c, pl: [0, 0, 1], cl: [0, 0, 1], hd: norm(add(sp, mul(fr, 0.2))), hf: fr, rk: [0, 1, 0.1], lk: [0, 1, -0.1], re: add(mul(sp, -1), [0, 0, 0.8]), le: add(mul(sp, -1), [0, 0, -0.8]), disc: add(c, mul(fr, 0.125)), fr,
      rf: [0.52, 0.5, 0.11], lf: [0.52, 0.5, -0.11], rfd: norm([0.8, 0.6, 0]), lfd: norm([0.8, 0.6, 0]), rfn: norm([-0.6, 0.8, 0]), lfn: norm([-0.6, 0.8, 0]),
      rh: hand(0.1), rhd: [0, 0, -1], rhn: fr, lh: hand(-0.1), lhd: [0, 0, 1], lhn: fr }); } }; })();
const declineProps = (J, q) => [-0.1, 0, 0.1].map((z) => tube([0.12, 0.43, z], [-0.72, 0.04, z], 0.045, "soft")).concat([tube([0.52, 0.585, -0.22], [0.52, 0.585, 0.22], 0.04, "soft"), tube([0.27, 0.72, -0.2], [0.27, 0.72, 0.2], 0.04, "soft"),
  { box: [0.4, 0.3, 0, 0.06, 0.6, 0.06], ink: "steel" }, tube([0.4, 0.58, 0], [0.52, 0.585, 0], 0.02, "steel"), tube(q.disc, add(q.disc, mul(q.fr, 0.03)), 0.15, "plate")]);
const mHangRaise = (() => { const f = prof([[0.01, 0, 0.6], [1.3, 1, 0.6], [1.8, 0, 0.3]]);
  return { dur: f.dur, at: (t) => { const u = f.at(t), c = [-0.02, CHIN_H - 0.59, 0], pp = [-0.02 + 0.1 * u, c[1] - 0.5 + 0.045 * u, 0], foot = (z) => lerp3([pp[0] + 0.07, pp[1] - 0.865, z], [0.4, pp[1] - 0.27, z], u);
    return P({ p: pp, c, pl: [0, 0, 1], cl: [0, 0, 1], hd: [0, 1, 0], hf: [1, 0, 0], re: [-0.15, -1, 1.3], le: [-0.15, -1, -1.3], rk: [1, 0.3, 0.1], lk: [1, 0.3, -0.1],
      rf: foot(0.1), lf: foot(-0.1), rfd: norm([0.5, -1, 0]), lfd: norm([0.5, -1, 0]), rfn: norm([1, 0.5, 0]), lfn: norm([1, 0.5, 0]) },
      grip("r", [0, CHIN_H, 0.31], [0, 1, 0], [-1, 0, 0]), grip("l", [0, CHIN_H, -0.31], [0, 1, 0], [-1, 0, 0])); } }; })();
const mAbWheel = (() => { const f = prof([[0.01, 0, 0.5], [2.0, 1, 0.4], [1.6, 0, 0.3]]);
  return { dur: f.dur, at: (t) => { const u = f.at(t), ph = (92 - 52 * u) * DEG, hip = [0.43 * Math.cos(ph), 0.06 + 0.43 * Math.sin(ph)], sg = (15 - 21 * u) * DEG, sp = [Math.cos(sg), Math.sin(sg), 0];
    const pp = [hip[0] + 0.03 * sp[0], hip[1] + 0.03 * sp[1], 0], c = add(pp, mul(sp, 0.5)), W = [0.46 + 0.9 * u, 0.09], a = norm([W[0] - c[0], W[1] - c[1], 0]);
    return P({ p: pp, c, pl: [0, 0, 1], cl: [0, 0, 1], hd: norm(add(sp, [0, 0.2, 0])), hf: norm([0.5, -0.85, 0]), rk: [1, -1, 0], lk: [1, -1, 0], re: [0, 1, 0.4], le: [0, 1, -0.4], bar: [W[0], W[1], 0],
      rf: [-0.42, 0.06, 0.1], lf: [-0.42, 0.06, -0.1], rfd: [-1, -0.05, 0], lfd: [-1, -0.05, 0], rfn: [0, -1, 0], lfn: [0, -1, 0] },
      grip("r", [W[0], W[1], 0.13], a, [-a[1], a[0], 0]), grip("l", [W[0], W[1], -0.13], a, [-a[1], a[0], 0])); } }; })();
const wheelProps = (J, q) => [tube([q.bar[0], q.bar[1], -0.02], [q.bar[0], q.bar[1], 0.02], 0.09, "prop"), tube([q.bar[0], q.bar[1], -0.18], [q.bar[0], q.bar[1], 0.18], 0.012, "steel"), { box: [-0.15, 0.012, 0, 0.7, 0.024, 0.5], ink: "soft" }];
/* the cable woodchop, the cable on the left: high to low, from above the near shoulder to outside the far knee */
const chopPose = (u) => { const H = add(lerp3([0.22, 1.72, -0.36], [0.36, 0.66, 0.4], u), [0.2 * Math.sin(PI * u), 0, 0]), psi = (-35 + 95 * u) * DEG, cl = [-Math.sin(psi), 0, Math.cos(psi)];
  const pp = [0, 0.895 - 0.195 * u, -0.05 + 0.13 * u], c = add(pp, mul(norm([0.05 + 0.55 * u, 1, -0.1 + 0.4 * u]), 0.5)), a = norm(sub(H, c)), hy = norm([a[2] * cl[1] - a[1] * cl[2], a[0] * cl[2] - a[2] * cl[0], a[1] * cl[0] - a[0] * cl[1]]);
  return P({ p: pp, c, pl: cl, cl, hd: norm([0.1 * u, 1, 0]), hf: norm([Math.cos(psi * 0.7), -0.3 * u, Math.sin(psi * 0.7)]), rk: [1, 0.1, 0.3], lk: [1, 0.1, -0.3], re: [0, -1, 0.4], le: [0, -1, -0.4], bar: H },
    sole("r", 0, 0.3, 0.25), sole("l", 0, -0.3, -0.25 + psi * 0.8),
    { rh: add(add(H, mul(cl, 0.045)), mul(a, -0.05)), rhd: a, rhn: hy, rg: [1, 0, 0], lh: add(add(H, mul(cl, -0.045)), mul(a, -0.05)), lhd: a, lhn: mul(hy, -1), lg: [1, 0, 0] }); };
const mChopHi = (() => { const f = prof([[0.01, 0, 0.6], [1.0, 1, 0.4], [1.6, 0, 0.3]]); return { dur: f.dur, at: (t) => chopPose(f.at(t)) }; })();
const mChopLo = (() => { const f = prof([[0.01, 0, 0.6], [1.0, 1, 0.4], [1.6, 0, 0.3]]); return { dur: f.dur, at: (t) => mirror(chopPose(1 - f.at(t))) }; })();
const chopProps = (y) => (J, q) => [{ box: [0.1, 1.05, -1.3, 0.1, 2.1, 0.1], ink: "steel" }, tube(q.bar, [0.1, y, -1.25], 0.005, "steel")];
const mDrops = (() => {
  const hands = (y) => twoHands({ rh: [-0.2, y, 0.125], rhd: norm([0.5, 0.85, 0]), rhn: [0, 0, 1], re: [0, 0, 1] });
  const base = P(SUPINE, { hd: [-1, 0.1, 0], hf: [0.1, 1, 0], rk: [0, 1, 0], lk: [0, 1, 0], b: [0.6, 0, 0] }, sole("r", 0.5, 0.1, 0), sole("l", 0.5, -0.1, 0), hands(0.56));
  return seq(base, [[0.01, null, { hold: 0.7 }], [0.26, P({ b: [0.315, 0, 0] }, hands(0.5)), { lin: true }], [0.08, null], [0.18, P({ b: [0.47, 0, 0] }, hands(0.44)), { hold: 0.35 }], [0.7, P({ b: [0.6, 0, 0] }, hands(0.56))]]);
})();
/* ---------- the neck, on a bench with the head off its end ---------- */
const NECK_BENCH = (x0, x1) => [{ box: [(x0 + x1) / 2, 0.39, 0, x1 - x0, 0.08, 0.3], ink: "soft" }, { box: [x0 + 0.12, 0.175, 0, 0.06, 0.35, 0.3], ink: "steel" }, { box: [x1 - 0.12, 0.175, 0, 0.06, 0.35, 0.3], ink: "steel" }];
const nod = (lo, hi, base) => { const f = prof([[0.01, 0, 0.5], [1.6, 1, 0.3], [1.6, 0, 0.3]]); return { dur: f.dur, at: (t) => base((lo + (hi - lo) * f.at(t)) * DEG) }; };
const mSideNeck = nod(-28, 32, (a) => P({ p: [0, 0.6, 0], c: [-0.495, 0.67, 0], pl: [0, -1, 0], cl: [0, -1, 0], hd: [-Math.cos(a), Math.sin(a), 0], hf: [0, 0, 1], rk: [0, 0, 1], lk: [0, 0, 1], re: [0, -0.3, 1], le: [0.5, 1, 0.3],
  rf: [0.72, 0.5, 0.1], lf: [0.76, 0.66, 0.02], rfd: [1, 0, 0.2], lfd: [1, 0, 0.2], rfn: [0, 0, 1], lfn: [0, 0, 1], rh: [-0.33, 0.45, 0.17], rhd: [0, -1, 0], rhn: [0, 0, 1], lh: [-0.02, 0.8, 0.05], lhd: [1, 0, 0], lhn: [0, 1, 0] }));
const neckLie = (prone) => { const s = prone ? -1 : 1, cy = prone ? 0.56 : 0.585;
  return (a) => { const hd = [-Math.cos(a), Math.sin(a), 0], hf = prone ? [-Math.sin(a), -Math.cos(a), 0] : [Math.sin(a), Math.cos(a), 0], head = add([-0.555, cy, 0], mul(hd, 0.16)), pl8 = add(head, mul(hf, prone ? -0.135 : 0.135));
    const legs = prone ? { rf: [0.84, 0.5, -0.1], lf: [0.84, 0.5, 0.1], rfd: norm([0.3, -1, 0]), lfd: norm([0.3, -1, 0]), rfn: norm([1, 0.3, 0]), lfn: norm([1, 0.3, 0]), rk: [0, -1, 0], lk: [0, -1, 0] }
      : P(sole("r", 0.42, 0.27, 0.2), sole("l", 0.42, -0.27, -0.2), { rk: [0.6, 1, 0.25], lk: [0.6, 1, -0.25] });
    return P({ p: [0, 0.545, 0], c: [-0.495, cy, 0], bow: [0, 1, 0], pl: [0, 0, s], cl: [0, 0, s], hd, hf, disc: pl8, fr: mul(hf, prone ? -1 : 1), re: [-0.3, prone ? -0.4 : 0.3, s], le: [-0.3, prone ? -0.4 : 0.3, -s] }, legs,
      { rh: add(pl8, [0, 0, 0.11 * s]), rhd: hd, rhn: [0, 0, s], lh: add(pl8, [0, 0, -0.11 * s]), lhd: hd, lhn: [0, 0, -s] }); }; };
const neckProps = (x0, x1) => (J, q) => NECK_BENCH(x0, x1).concat([tube(q.disc, add(q.disc, mul(q.fr, 0.025)), 0.1, "plate"), tube(add(q.disc, mul(q.fr, -0.02)), q.disc, 0.085, "towel")]);

/* ---------- jumps ---------- */
/* both feet at (x, y), pitched: a > 0 points the toes down */
const feet2 = (x, y, a, z) => { const fd = rot2([0.94, -0.34], -(a || 0)), fn = rot2([0, 1], -(a || 0)), w = z || 0.12; return { rf: [x, y, w], lf: [x, y, -w], rfd: fd, lfd: fd, rfn: fn, lfn: fn }; };
const arms2 = (x, y, z) => ({ rh: [x, y, z], lh: [x, y, -z] });
/* the trunk: the pelvis at (x, y), leaning `deg` forward */
const trunk = (x, y, deg) => ({ p: [x, y, 0], c: [x + 0.5 * Math.sin(deg * DEG), y + 0.5 * Math.cos(deg * DEG), 0] });
const JUMP0 = { pl: [0, 0, 1], cl: [0, 0, 1], hd: [0, 1, 0], hf: [1, 0, 0], rk: [1, 0.2, 0.15], lk: [1, 0.2, -0.15], re: [-1, -0.3, 0.3], le: [-1, -0.3, -0.3] };
const mBoxJump = (() => { const top = 0.6 + DIM.ANK;
  const S = P(JUMP0, trunk(0, 0.925, 2), feet2(0, DIM.ANK, 0), arms2(0.05, 0.9, 0.26));
  return seq(S, [[0.01, null, { hold: 0.5 }], [0.38, P(trunk(-0.06, 0.72, 30), arms2(-0.2, 0.85, 0.28))], [0.16, P(trunk(0.08, 0.99, 7), feet2(0.03, 0.135, 0.8), arms2(0.42, 1.72, 0.2)), { lin: true }],
    [0.22, P(trunk(0.42, 1.27, 12), feet2(0.5, 0.86, 0.4), arms2(0.85, 1.65, 0.2)), { lin: true }], [0.2, P(trunk(0.62, 1.38, 20), feet2(0.72, top, 0), arms2(1.1, 1.62, 0.22)), { hold: 0.25 }],
    [0.5, P(trunk(0.7, 1.525, 2), arms2(0.75, 1.5, 0.26)), { hold: 0.5 }],
    [0.7, P(trunk(0.45, 0.93, 14), { rf: [0.28, DIM.ANK, 0.12], lf: [0.62, top, -0.12] }, arms2(0.5, 0.95, 0.28))], [0.6, S]]); })();
const BOX60 = [{ box: [0.82, 0.3, 0, 0.6, 0.6, 0.7], ink: "prop" }];
const mKneelBox = (() => { const top = 0.5 + DIM.ANK;
  const tuck = { rf: [-0.4, 0.135, 0.12], lf: [-0.4, 0.135, -0.12], rfd: norm([-0.5, -0.87, 0]), lfd: norm([-0.5, -0.87, 0]), rfn: norm([0.87, -0.5, 0]), lfn: norm([0.87, -0.5, 0]) };
  const K = P(JUMP0, { rk: [1, -0.5, 0.15], lk: [1, -0.5, -0.15] }, trunk(0, 0.51, 2), tuck, arms2(0.05, 0.5, 0.26));
  return seq(K, [[0.01, null, { hold: 0.7 }], [0.4, P(trunk(-0.1, 0.45, 20), arms2(-0.26, 0.56, 0.3))], [0.16, P(trunk(0.06, 0.64, 8), { rf: [-0.14, 0.2, 0.12], lf: [-0.14, 0.2, -0.12] }, arms2(0.5, 1.25, 0.22)), { lin: true }],
    [0.16, P(trunk(0, 0.6, 35), feet2(0.1, DIM.ANK, 0), { rk: [1, 0.2, 0.15], lk: [1, 0.2, -0.15] }, arms2(0.05, 0.72, 0.3)), { hold: 0.06 }],
    [0.16, P(trunk(0.2, 0.98, 8), feet2(0.14, 0.135, 0.8), arms2(0.55, 1.72, 0.2)), { lin: true }], [0.22, P(trunk(0.62, 1.2, 12), feet2(0.72, 0.78, 0.4), arms2(1.05, 1.6, 0.2)), { lin: true }],
    [0.2, P(trunk(0.87, 1.27, 20), feet2(0.96, top, 0), arms2(1.33, 1.5, 0.22)), { hold: 0.25 }], [0.5, P(trunk(0.94, 1.425, 2), arms2(0.99, 1.4, 0.26)), { hold: 0.9 }], [0.01, K]]); })();
const BOX50 = [{ box: [1.07, 0.25, 0, 0.6, 0.5, 0.7], ink: "prop" }, { box: [-0.15, 0.012, 0, 0.7, 0.024, 0.5], ink: "soft" }];
const mDepthJump = (() => { const top = 0.35 + DIM.ANK;
  const S = P(JUMP0, trunk(-0.15, 0.925 + 0.35, 2), feet2(-0.15, top, 0), arms2(-0.1, 1.25, 0.26));
  return seq(S, [[0.01, null, { hold: 0.6 }], [0.4, P(trunk(-0.02, 1.26, 4), { rf: [0.17, top - 0.02, 0.12] })], [0.24, P(trunk(0.2, 1.02, 6), feet2(0.24, 0.2, 0.3), arms2(0.2, 1.02, 0.3)), { lin: true }],
    [0.08, P(trunk(0.2, 0.8, 22), feet2(0.25, DIM.ANK, 0), arms2(0.2, 0.78, 0.3)), { hold: 0.04, lin: true }], [0.12, P(trunk(0.25, 1.0, 3), feet2(0.22, 0.135, 0.8), arms2(0.45, 1.8, 0.2)), { lin: true }],
    [0.22, P(trunk(0.25, 1.42, 1), feet2(0.25, 0.6, 0.7), arms2(0.33, 2.38, 0.2))], [0.22, P(trunk(0.25, 1.0, 3), feet2(0.22, 0.135, 0.8), arms2(0.4, 1.5, 0.24)), { lin: true }],
    [0.2, P(trunk(0.2, 0.74, 28), feet2(0.25, DIM.ANK, 0), arms2(0.5, 0.9, 0.28)), { hold: 0.2 }], [0.5, P(trunk(0.25, 0.925, 2), arms2(0.3, 0.9, 0.26)), { hold: 0.5 }], [0.01, S]]); })();
const BOX35 = [{ box: [-0.33, 0.175, 0, 0.56, 0.35, 0.7], ink: "prop" }];
const mBroadJump = (() => {
  const S = P(JUMP0, trunk(0, 0.925, 2), feet2(0, DIM.ANK, 0), arms2(0.05, 0.9, 0.26));
  return seq(S, [[0.01, null, { hold: 0.5 }], [0.3, P(trunk(0.02, 0.95, 4), arms2(0.25, 1.9, 0.22))], [0.4, P(trunk(-0.05, 0.68, 48), arms2(-0.15, 1.05, 0.28))],
    [0.18, P(trunk(0.42, 0.87, 38), feet2(0.06, 0.135, 0.9), arms2(1.1, 1.55, 0.2)), { lin: true }], [0.26, P(trunk(1.0, 1.05, 12), feet2(1.25, 0.62, 0.2), arms2(1.5, 1.45, 0.2)), { lin: true }],
    [0.22, P(trunk(1.55, 0.52, 42), feet2(1.75, DIM.ANK, 0), arms2(2.3, 0.85, 0.24)), { hold: 0.9, lin: true }], [0.6, P(trunk(1.72, 0.925, 2), arms2(1.77, 0.9, 0.26)), { hold: 0.5 }], [0.01, S]]); })();
const mTbJump = (() => {
  const s = seq({ u: [1, 0, 0], h: [0, 0, 0] }, [[0.01, null, { hold: 0.6 }], [0.4, { u: [0.72, 0, 0] }], [0.14, { u: [1, 0, 0], h: [0.04, 0, 0] }, { lin: true }], [0.2, { h: [0.27, 0, 0] }], [0.2, { h: [0.03, 0, 0] }, { lin: true }], [0.14, { u: [0.8, 0, 0], h: [0, 0, 0] }], [0.5, { u: [1, 0, 0] }]]);
  return { dur: s.dur, at: (t) => { const v = s.at(t), h = v.h[0], q = trapPose(v.u[0]), up = (k) => [k[0], k[1] + h, k[2]], a = Math.min(1, h / 0.05) * 0.85, y = DIM.ANK + h + 0.05 * Math.min(1, h / 0.05);
    return P(q, { p: up(q.p), c: up(q.c), rh: up(q.rh), lh: up(q.lh), bar: up(q.bar) }, feet2(0, y, a, 0.15)); } }; })();
/* ---------- throws at a wall: the ball's own path is the channel b ---------- */
const yawed = (psi) => ({ pl: [-Math.sin(psi), 0, Math.cos(psi)], cl: [-Math.sin(psi), 0, Math.cos(psi)] });
/* a throwing stance: the wall along +x, the left foot nearer it; the trunk turned psi from facing the wall */
const stance = (deg, pp, lean, B, opt) => { const psi = deg * DEG, f = [Math.cos(psi), 0, Math.sin(psi)], y = yawed(psi), c = add(pp, mul(norm([f[0] * lean, 1, f[2] * lean]), 0.5)), o = opt || {};
  const back = o.toes ? onToes("r", [-0.2, 0.03], 0.65, 0.03) : sole("r", -0.32, 0, (o.backYaw != null ? o.backYaw : 95) * DEG);
  const hands = o.hands || { rh: add(B, mul(y.cl, 0.11)), lh: add(B, mul(y.cl, -0.11)) };
  return P({ p: pp, c, hd: [0, 1, 0], hf: norm([Math.cos(psi * 0.5), 0, Math.sin(psi * 0.5)]), rk: add(f, [0, 0.2, 0]), lk: add(f, [0, 0.2, 0]), re: [0, -1, 0.3], le: [0, -1, -0.3], b: B }, y, back, sole("l", 0.3, 0, (o.leadYaw != null ? o.leadYaw : 80) * DEG), hands); };
const throwSeq = (S, R, steps) => seq(S, [[0.01, null, { hold: 0.7 }], [0.3, R, { lin: true }]].concat(steps));
const WALL_X = 1.6, THROW_WALL = [{ box: [WALL_X + 0.06, 1.2, 0, 0.1, 2.4, 2.2], ink: "soft" }];
const ballOf = (J, q) => [{ ball: q.b, r: 0.1, ink: "prop" }];
const mScoop = (() => { const S = stance(105, [-0.12, 0.78, 0], 0.25, [-0.24, 0.76, 0.2]), R = stance(15, [0.12, 0.9, 0], 0.1, [0.56, 1.08, 0.02], { toes: true, leadYaw: 30 });
  return throwSeq(S, R, [[0.16, { b: [WALL_X - 0.1, 1.25, 0] }, { lin: true }], [0.3, P(stance(15, [0.1, 0.88, 0], 0.1, [0.5, 1.02, 0.02], { toes: true, leadYaw: 30 })), { hold: 0.25, lin: true }], [0.7, S]]); })();
const mHookThrow = (() => { const S = stance(100, [-0.06, 0.86, 0], 0.1, [-0.121, 1.307, 0.345]), R = stance(15, [0.1, 0.9, 0], 0.1, [0.467, 1.347, 0.098], { toes: true, leadYaw: 20 });
  return throwSeq(S, R, [[0.14, { b: [WALL_X - 0.1, 1.36, 0.08] }, { lin: true }], [0.3, P(stance(15, [0.1, 0.9, 0], 0.1, [0.44, 1.25, 0.09], { toes: true, leadYaw: 20 })), { hold: 0.25, lin: true }], [0.7, S]]); })();
/* the ball at the rear shoulder, put flat: at a wall, or out across the floor for distance */
const shotPut = (far) => { const Bs = [-0.324, 1.357, 0.174], S = stance(100, [-0.1, 0.84, 0], 0.1, Bs, { hands: { rh: [-0.424, 1.357, 0.174], lh: [-0.234, 1.357, 0.224] } });
  const R = stance(5, [0.14, 0.9, 0], 0.15, [0.82, 1.42, 0.14], { toes: true, leadYaw: 20, hands: { rh: [0.722, 1.42, 0.142], lh: [0.32, 1.28, -0.2] } });
  const two = stance(5, [0.12, 0.9, 0], 0.1, [0.5, 1.15, 0.02], { toes: true, leadYaw: 20 });
  return throwSeq(S, R, far ? [[0.4, { b: [2.7, 1.8, 0.1] }, { lin: true }], [0.45, { b: [4.6, 0.1, 0.06] }, { lin: true, hold: 0.6 }], [0.01, S]]
    : [[0.12, { b: [WALL_X - 0.1, 1.42, 0.1] }, { lin: true }], [0.32, two, { hold: 0.25, lin: true }], [0.7, S]]); };
const mChestPass = (() => { const sq = (px, B) => P({ p: [px, 0.9, 0], c: [px + 0.03, 1.399, 0], pl: [0, 0, 1], cl: [0, 0, 1], hd: [0, 1, 0], hf: [1, 0, 0], rk: [1, 0.1, 0.1], lk: [1, 0.1, -0.1], re: [-0.3, -1, 0.6], le: [-0.3, -1, -0.6], b: B },
    sole("r", -0.12, 0.14, 0), sole("l", 0.16, -0.14, 0), { rh: add(B, [-0.02, 0, 0.11]), lh: add(B, [-0.02, 0, -0.11]) });
  const S = sq(0, [0.28, 1.3, 0]), R = sq(0.06, [0.6, 1.32, 0]);
  return seq(S, [[0.01, null, { hold: 0.8 }], [0.2, R, { lin: true }], [0.14, { b: [WALL_X - 0.1, 1.32, 0] }, { lin: true }], [0.26, sq(0.04, [0.5, 1.3, 0]), { lin: true }], [0.3, S, { hold: 0.4 }]]); })();
/* ---------- the sled ---------- */
const mSled = (() => { const T = 2.2, st = (ph) => { const g = stride(ph); return [g[0] * 0.6 / STEP, g[1]]; }, fd = rot2([0.94, -0.34], -0.6), fn = rot2([0, 1], -0.6);
  return { dur: T, rings: true, travel: (t) => [0.6 / ((1 - SWING) * T) * t, 0],
    at: (t) => { const ph = t / T, A = st(ph), B = st(ph + 0.5), foot = (k, g, z) => ({ [k + "f"]: [-0.3 + g[0], 0.125 + 0.22 * g[1], z], [k + "fd"]: fd, [k + "fn"]: fn });
      return P({ p: [0, 0.72, 0], c: [0.383, 1.041, 0], pl: [0, 0, 1], cl: [0, 0, 1], hd: norm([0.6, 0.8, 0]), hf: norm([0.9, -0.3, 0]), rk: [1, 0.3, 0.1], lk: [1, 0.3, -0.1], re: [0, -1, 0.3], le: [0, -1, -0.3] },
        foot("r", A, 0.12), foot("l", B, -0.12), grip("r", [0.93, 1.02, 0.2], [0, 1, 0], [-1, 0, 0]), grip("l", [0.93, 1.02, -0.2], [0, 1, 0], [-1, 0, 0])); } }; })();
const SLED = [{ box: [1.25, 0.06, 0, 0.9, 0.06, 0.55], ink: "steel" }, upright(0.93, 0.2, 1.12), upright(0.93, -0.2, 1.12), { box: [1.4, 0.24, 0, 0.3, 0.3, 0.3], ink: "plate" }];

/* ---------- the hip pair: lying on the right side, facing the viewer, head towards -x ---------- */
const SIDE = { pl: [0, -1, 0], cl: [0, -1, 0], hd: norm([-1, 0.15, 0]), hf: [0, 0, 1], re: [0, -1, 0], le: [0.3, 1, 0.5], rk: [0, 0, 1], lk: [0, 0, 1] };
const sideFoot = (k, x, y, z) => ({ [k + "f"]: [x, y, z], [k + "fd"]: norm([0.2, 0, 0.98]), [k + "fn"]: norm([-1, 0, 0.2]) });
const forearmDown = (x) => ({ rh: [x + 0.03, 0.035, 0.26], rhd: [0, 0, 1], rhn: [0, 1, 0] });
const hipHand = (pp) => ({ lh: [pp[0] + 0.02, pp[1] + 0.2, 0.06], lhd: [1, 0, 0], lhn: [0, 1, 0] });
/* a pad running along the body's line, from x0 to x1: the short-lever Copenhagen's bench, knee and shin on it */
const longPad = (x0, x1) => [{ box: [(x0 + x1) / 2, 0.38, 0.05, x1 - x0, 0.04, 0.4], ink: "soft" }].concat([[x0 + 0.05, -0.1], [x1 - 0.05, -0.1], [x0 + 0.05, 0.2], [x1 - 0.05, 0.2]].map((v) => ({ box: [v[0], 0.18, v[1], 0.04, 0.36, 0.04], ink: "steel" })));
const sidePad = (x) => [{ box: [x, 0.38, 0.1, 0.36, 0.04, 0.95], ink: "soft" }].concat([[x - 0.15, -0.34], [x + 0.15, -0.34], [x - 0.15, 0.54], [x + 0.15, 0.54]].map((v) => ({ box: [v[0], 0.18, v[1], 0.04, 0.36, 0.04], ink: "steel" })));
/* the body in one line from the shoulders, sloping down towards the feet by `deg`; its solved hips are where the legs start */
const sideLine = (deg, cx, cy) => { const a = deg * DEG, d = [Math.cos(a), -Math.sin(a), 0], c = [cx, cy, 0], pp = add(c, mul(d, 0.5)), J = solve(P(SIDE, { p: pp, c })); return { p: pp, c, d, hpL: J.hpL, hpR: J.hpR, shR: J.shR, shL: J.shL }; };
const reachX = (h, y, len) => h[0] + Math.sqrt(Math.max(0, len * len - (y - h[1]) * (y - h[1])));
/* the slope at which the top leg, resting on the bench at `len` from the hip, carries the body's line on */
const lineOnto = (len) => { let lo = 2, hi = 30; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2, B = sideLine(m, -0.497, 0.51); if (Math.asin((B.hpL[1] - 0.45) / len) / DEG > m) lo = m; else hi = m; } return (lo + hi) / 2; };
const copen = (lv) => { const f = prof([[0.01, 0, 0.6], [1.0, 1, 2.2], [2.4, 0, 0.4]]), top = lineOnto(lv === 1 ? DIM.TH : 0.845);
  return { dur: f.dur, at: (t) => { const u = f.at(t), B = sideLine(43 - (43 - top) * u, -0.497, 0.5 + 0.01 * u);
    /* level 1: the knee on the bench and the shin lying along it, the foot on the pad beyond the knee (a straight leg
       through the knee would lift the foot into the air as the hips come down) */
    let T; if (lv === 1) { const K = [reachX(B.hpL, 0.45, DIM.TH), 0.45, 0]; T = [K[0] + DIM.SN, 0.45]; } else T = [reachX(B.hpL, 0.45, 0.845), 0.45];
    const floorY = 0.07 + (lv === 3 ? 0.24 * u : 0), F = [reachX(B.hpR, floorY, 0.84), floorY];
    const q = P(SIDE, { p: B.p, c: B.c }, sideFoot("l", T[0], T[1], 0), sideFoot("r", F[0], F[1], 0.03), forearmDown(-0.49), hipHand(B.p));
    if (lv !== 1) return q;
    /* the knee exactly on the pad: from the hip as solved, the thigh's length to the pad, the shin along it; the knee bends
       towards the pad (up when the hip is below it, down when above), so it never leaves it */
    const H = solve(q).hpL, K = [reachX(H, 0.45, DIM.TH), 0.45];
    const s = Math.max(-1, Math.min(1, (0.45 - H[1]) / 0.04));      /* (eased through the straight-leg moment, so the knee never flips) */
    return P(q, sideFoot("l", K[0] + DIM.SN, 0.45, 0), { lk: norm([0, s, 0.35]) }); } }; };
const star = (lv) => { const f = prof([[0.01, 0, 0.6], [1.0, 1, 2.2], [2.4, 0, 0.4]]), B = lv === 1 ? sideLine(22.15, -0.497, 0.51) : lv === 2 ? sideLine(15.1, -0.497, 0.51) : sideLine(26.1, -0.38, 0.7506);
  const K = add([B.hpR[0], B.hpR[1], 0], mul(B.d, DIM.TH)), bottom = lv === 1 ? { rf: [K[0] + 0.05, 0.07, -0.41], rfd: norm([0.1, 0, -1]), rfn: [0, 1, 0], rk: [B.d[0], B.d[1], 0.15] } : sideFoot("r", B.hpR[0] + 0.845 * B.d[0], B.hpR[1] + 0.845 * B.d[1], 0);
  const arms = lv === 3 ? P(palm("r", B.shR[0], 0, PI / 2), { lh: [B.shL[0], B.shL[1] + 0.53, 0], lhd: [0, 1, 0], lhn: [-1, 0, 0], le: [-1, 0, 0] }) : P(forearmDown(B.shR[0] - 0.02), hipHand(B.p));
  const rest = -Math.atan2(B.d[1] * -1, B.d[0]) - 4 * DEG, lift = Math.asin(0.3 / 0.845);
  return { dur: f.dur, at: (t) => { const a = rest + lift * f.at(t); return P(SIDE, { p: B.p, c: B.c }, bottom, sideFoot("l", B.hpL[0] + 0.845 * Math.cos(a), B.hpL[1] + 0.845 * Math.sin(a), 0), arms); } }; };
/* ---------- the Turkish get-up: the weight in the right hand, pointing at the ceiling all the way ---------- */
const getUp = () => {
  /* a keyframe: the trunk as given, the right fist straight above the solved right shoulder */
  const kf = (q) => { const J = solve(q), S = J.shR; return P(q, { rh: [S[0], S[1] + 0.53, S[2]], rhd: [0, 1, 0], rhn: [-1, 0, 0], rg: [1, 0, 0], re: [-0.3, 0, 1] }); };
  const L0 = P(sole("r", 0.42, 0.2, 0), lying("l", 0.845, -0.2), { rk: [0, 1, 0.2], lk: [0, 1, 0] }), cl1 = norm([0.1, 0.45, 0.9]), cl4 = norm([0.1, 0.8, 0.6]);
  const flat = { lh: [-0.25, 0.035, -0.5], lhd: norm([0.6, 0, -0.8]), lhn: [0, 1, 0] };
  const G0 = kf(P(SUPINE, L0, flat, { hd: [-1, 0, 0], hf: [0, 1, 0.2], le: [-1, 0.15, -0.3] }));
  const G1 = kf(P(G0, { c: [-0.34, 0.4, -0.1], cl: cl1, hd: norm([-0.6, 0.8, 0]), hf: norm([0.5, 0.8, 0.3]), lh: [-0.2, 0.035, -0.52], le: [0, -1, 0] }));
  const G2 = kf(P(G1, { c: [-0.24, 0.525, -0.12], hd: norm([-0.45, 0.9, 0]) }, palm("l", -0.3, -0.58, -2.2)));
  const G3 = kf(P(G2, { p: [0.02, 0.33, -0.02], c: [-0.33, 0.61, -0.2] }));
  /* the straight leg swept back under the hips, on its way to the knee */
  const GS = kf(P(G3, { p: [0.01, 0.44, -0.02], c: [-0.25, 0.67, -0.35], cl: norm([0.1, 0.65, 0.75]), lf: [0.2, 0.13, -0.36], lfd: norm([0.3, -0.9, -0.3]), lfn: norm([0.9, 0.3, 0]), lk: [1, 0.3, -0.5] }));
  const G4 = kf(P(GS, { p: [0, 0.52, -0.02], c: [-0.15, 0.695, -0.464], cl: cl4, hd: norm([-0.3, 0.75, -0.6]), hf: norm([0.5, 0.75, 0.45]), lk: [0.2, -1, 0.1] }, onToes("l", [-0.3, 0.03], 1.2, -0.4)));
  const G5 = kf(P(G4, { p: [0.05, 0.51, 0], c: [0.07, 1.01, 0], cl: [0, 0, 1], hd: norm([-0.35, 1, 0]), hf: norm([1, 0.5, 0.3]), lk: [1, -0.3, 0], le: [-1, 0, -0.3], lh: [0.1, 0.5, -0.27], lhd: [0, -1, 0], lhn: [0, 0, -1] }, sole("r", 0.42, 0.12, 0), onToes("l", [-0.37, 0.03], 1.2, -0.1)));
  /* off the back knee before the back foot comes through */
  const GM = kf(P(G5, { p: [0.2, 0.74, 0], c: [0.25, 1.2375, 0], lk: [1, -0.2, 0], lh: [0.28, 0.72, -0.27] }, onToes("l", [-0.22, 0.03], 0.7, -0.1)));
  const G6 = kf(P(GM, { p: [0.4, 0.93, 0], c: [0.41, 1.43, 0], lk: [1, 0, -0.1], rk: [1, 0, 0.1], lh: [0.44, 0.9, -0.26] }, sole("l", 0.38, -0.1, 0)));
  const base = P(G0, { cl: [0, 0, 1] }), st = (g, h) => [0.9, g, { hold: h == null ? 0.6 : h }];
  return seq(base, [[0.01, null, { hold: 0.7 }], st(G1), st(G2), st(G3), [0.5, GS], [0.5, G4, { hold: 0.6 }], st(G5), [0.6, GM], [0.6, G6, { hold: 0.9 }], [0.6, GM], [0.6, G5, { hold: 0.6 }], st(G4), [0.5, GS], [0.5, G3, { hold: 0.6 }], st(G2), st(G1), [0.9, base]]); };
const shoe = (J) => { const c = fistAt(J, "R"); return [{ box: [c[0], c[1] + 0.085, c[2], 0.26, 0.09, 0.1], ink: "prop" }]; };
const bellUp = (J) => { const c = fistAt(J, "R"); return [{ ball: [c[0] - 0.09, c[1] - 0.1, c[2]], r: 0.1, ink: "plate" }, tube([c[0] - 0.05, c[1] - 0.04, c[2]], [c[0], c[1], c[2] - 0.05], 0.012, "plate"), tube([c[0] - 0.05, c[1] - 0.04, c[2]], [c[0], c[1], c[2] + 0.05], 0.012, "plate")]; };
/* ---------- the ring support hold ---------- */
const mRings = (() => { const f = prof([[0.01, 0, 0.5], [0.9, 1, 3.0], [0.9, 0, 0.3]]);
  return { dur: f.dur, at: (t) => { const u = f.at(t), s = 0.04 - 0.06 * u, cy = 1.775 - s;
    return P({ p: [0, cy - 0.5, 0], c: [0.02, cy, 0], pl: [0, 0, 1], cl: [0, 0, 1], hd: [0, 1, 0], hf: [1, 0, 0], sho: [s, 0, 0], re: [-1, 0, 0.2], le: [-1, 0, -0.2], rk: [1, 0, 0.1], lk: [1, 0, -0.1],
      rf: [0.12, cy - 0.5 - 0.86, 0.08], lf: [0.12, cy - 0.5 - 0.86, -0.08], rfd: norm([0.6, -0.8, 0]), lfd: norm([0.6, -0.8, 0]), rfn: norm([0.8, 0.6, 0]), lfn: norm([0.8, 0.6, 0]) },
      grip("r", [0.02, 1.2, 0.26], [0, -1, 0], [0, 0, 1]), grip("l", [0.02, 1.2, -0.26], [0, -1, 0], [0, 0, -1])); } }; })();
const RINGS = [1, -1].reduce((o, s) => { const z = 0.26 * s, n = 10; o.push(tube([0.02, 2.7, z], [0.02, 1.31, z], 0.008, "towel"));
  for (let i = 0; i < n; i++) { const a = 2 * PI * i / n, b = 2 * PI * (i + 1) / n; o.push(tube([0.02 + 0.1 * Math.sin(a), 1.21 + 0.1 * Math.cos(a), z], [0.02 + 0.1 * Math.sin(b), 1.21 + 0.1 * Math.cos(b), z], 0.014, "wood")); } return o; }, []);

/* ================================================================
   THE LADDERS' LEVELS 2 AND 3 (brief 56)
   ================================================================ */
/* a walk on hands and feet: where the hips and the chest ride, where the hands and feet fall, and whether a hand goes with
   the opposite foot or (ipsi) the same-side one. heel: the ankle's height with the foot flat-ish; without it, on the toes */
function quadGait(o) {
  const st = (ph) => { const g = stride(ph); return [g[0] * o.step / STEP, g[1]]; };
  return { dur: o.T, rings: true, travel: (t) => [o.step / ((1 - SWING) * o.T) * t, 0],
    at: (t) => { const ph = t / o.T, A = st(ph), B = st(ph + 0.5), a = (o.twist || 0) * (A[0] - B[0]) / o.step, sw = (o.sway || 0) * (A[0] - B[0]) / o.step, fd = o.fd || [0.81, -0.584, 0];
      const hand = (k, g, z) => { const b = 0.5 * g[1]; return { [k + "h"]: [o.hx + g[0], 0.032 + 0.07 * g[1], z], [k + "hd"]: [Math.cos(b), -Math.sin(b), 0], [k + "hn"]: [Math.sin(b), Math.cos(b), 0] }; };
      const foot = (k, g, z) => (o.heel ? { [k + "f"]: [o.fx + g[0], o.heel + 0.05 * g[1], z], [k + "fd"]: fd, [k + "fn"]: [-fd[1], fd[0], 0] } : P(tip(k, o.fx + g[0], z, 0.055 * g[1]), { [k + "fn"]: [0.85, 0.52, 0] }));
      return P({ p: [o.p[0], o.p[1], 0], c: [o.c[0], o.c[1], sw], pl: [-Math.sin(a), 0, Math.cos(a)], cl: [0, 0, 1], hd: o.hd, hf: o.hf, re: o.re, le: [o.re[0], o.re[1], -o.re[2]], rk: o.rk, lk: [o.rk[0], o.rk[1], -o.rk[2]] },
        o.bow ? { bow: o.bow } : null, hand("r", A, o.hz), hand("l", B, -o.hz), foot(o.ipsi ? "r" : "l", A, (o.ipsi ? 1 : -1) * o.fz), foot(o.ipsi ? "l" : "r", B, (o.ipsi ? -1 : 1) * o.fz)); } };
}
const TIGER = { T: 2.6, step: 0.14, p: [-0.25, 0.495], c: [0.25, 0.495], hx: 0.27, hz: 0.195, fx: -0.47, fz: 0.105, hd: norm([1, 0.06, 0]), hf: [0, -1, 0], re: [-1, 0.1, 0.45], rk: [1, -1, 0.2] };
const mElephant = quadGait({ T: 3.6, step: 0.07, ipsi: true, twist: -0.37, sway: -0.05, p: [-0.2, 0.83], c: [0.12, 0.47], bow: [-0.77, -0.64, 0], hx: 0.435, hz: 0.19, fx: -0.525, fz: 0.105, heel: 0.085, fd: [0.92, -0.392, 0],
  hd: [0.64, -0.77, 0], hf: [-0.77, -0.64, 0], re: [0, 0.3, 1], rk: [1, 0.3, 0.1] });
/* the crab walk with the hips where you put them: head towards -x, travelling +x, feet first */
function crabAt(o) {
  const st = (ph) => { const g = stride(ph); return [g[0] * o.step / STEP, g[1]]; };
  return { dur: o.T, rings: true, travel: (t) => [o.step / ((1 - SWING) * o.T) * t, 0],
    at: (t) => { const ph = t / o.T, A = st(ph), B = st(ph + 0.5);
      const hand = (k, g, z) => ({ [k + "h"]: [o.hx + g[0], 0.032 + 0.06 * g[1], z], [k + "hd"]: [0, -0.3 * g[1], z > 0 ? 1 : -1], [k + "hn"]: [0, 1, 0] });
      const foot = (k, g, z) => ({ [k + "f"]: [o.fx + g[0], DIM.ANK + 0.05 * g[1], z], [k + "fd"]: [0.94, -0.34, 0], [k + "fn"]: [0.34, 0.94, 0] });
      return P({ p: [0, o.py, 0], c: [o.cx, o.cy, 0], pl: [0, 0, 1], cl: [0, 0, 1], hd: o.hd, hf: o.hf, re: [-1, 0, 0.3], le: [-1, 0, -0.3], rk: [0, 1, 0.1], lk: [0, 1, -0.1] },
        hand("r", A, 0.21), hand("l", B, -0.21), foot("l", A, -0.1), foot("r", B, 0.1)); } };
}
const TABLE = { T: 2.8, step: 0.18, py: 0.52, cx: -0.5, cy: 0.55, hx: -0.5, fx: 0.43, hd: norm([-1, 0.25, 0]), hf: norm([0.25, 1, 0]) };
/* walking in a squat, hands at the chest: how deep, how wide, and how far in the swinging foot sweeps on its way past */
const squatWalk = (o) => { const st = (ph) => { const g = stride(ph); return [g[0] * o.step / STEP, g[1]]; };
  return { dur: o.T, rings: true, travel: (t) => [o.step / ((1 - SWING) * o.T) * t, 0],
    at: (t) => { const ph = t / o.T, A = st(ph), B = st(ph + 0.5);
      const foot = (k, g, s) => ({ [k + "f"]: [o.fx + g[0], DIM.ANK + o.lift * g[1], s * (o.fz - o.sweep * g[1])], [k + "fd"]: [0.94 * Math.cos(s * o.yaw), -0.34, 0.94 * Math.sin(s * o.yaw)], [k + "fn"]: [0, 1, 0] });
      return P({ p: o.p, c: o.c, pl: [0, 0, 1], cl: [0, 0, 1], hd: [0, 1, 0], hf: [1, 0, 0], rk: [1, 0.4, o.kz], lk: [1, 0.4, -o.kz] }, foot("r", A, 1), foot("l", B, -1), chestHands(o.c)); } }; };
const mHorse = squatWalk({ T: 3.2, step: 0.3, p: [0, 0.47, 0], c: [0.05, 0.9675, 0], fx: 0.02, fz: 0.32, sweep: 0.2, lift: 0.03, yaw: 0.35, kz: 1 });
const mDuck = squatWalk({ T: 2.8, step: 0.2, p: [-0.1, 0.27, 0], c: [0.1, 0.7283, 0], fx: 0.05, fz: 0.2, sweep: 0.03, lift: 0.04, yaw: 0.3, kz: 0.6 });
/* the bear walk forward, then backward, then sideways each way: back where it started */
const mBearAll = (() => { const T = 2.2, BL = 0.45, bear = bearWalk(T), v = STEP / ((1 - SWING) * T);
  const side = (ph, dir) => { const A = stride(ph), B = stride(ph + 0.5), hand = (k, g, z) => ({ [k + "h"]: [0.27, 0.032 + 0.07 * g[1], z + dir * g[0]], [k + "hd"]: [1, 0, 0], [k + "hn"]: [0, 1, 0] });
    return P({ p: [-0.25, 0.65, 0], c: [0.25, 0.555, 0], pl: [0, 0, 1], cl: [0, 0, 1], hd: norm([1, 0.06, 0]), re: [-1, 0.1, 0.45], le: [-1, 0.1, -0.45], rk: [1, -0.3, 0.2], lk: [1, -0.3, -0.2] },
      hand("r", A, 0.195), hand("l", B, -0.195), tip("l", -0.5, -0.105 + dir * A[0], 0.055 * A[1]), tip("r", -0.5, 0.105 + dir * B[0], 0.055 * B[1])); };
  const W = 2 * T, legs = [{ at: (u) => bear.at(u), off: (u) => [v * u, 0] }, { at: (u) => bear.at(W - u), off: (u) => [v * (W - u), 0] }, { at: (u) => side(u / T, 1), off: (u) => [0, v * u] }, { at: (u) => side(u / T, -1), off: (u) => [0, v * (W - u)] }];
  const find = (t) => { const tt = ((t % (4 * (W + BL))) + 4 * (W + BL)) % (4 * (W + BL)), i = Math.floor(tt / (W + BL)), u = tt - i * (W + BL); return { i, u }; };
  return { dur: 4 * (W + BL), rings: true, travel: (t) => { const { i, u } = find(t); return u < W ? legs[i].off(u) : legs[(i + 1) % 4].off(0); },
    at: (t) => { const { i, u } = find(t); if (u < W) return legs[i].at(u); const k = (u - W) / BL; return mix(legs[i].at(W), legs[(i + 1) % 4].at(0), k * k * (3 - 2 * k)); } }; })();
/* the table crab walk: three steps, stop, one hand and the opposite foot touched together above; three more, the other pair */
const mCrabTouch = (() => { const crab = crabAt(TABLE), T = TABLE.T, W = 1.5 * T, D = 2.2, v = TABLE.step / ((1 - SWING) * T);
  const touch = (q, h, f) => { const s = h === "r" ? 1 : -1, back = { [h + "h"]: q[h + "h"], [h + "hd"]: q[h + "hd"], [h + "hn"]: q[h + "hn"], [f + "f"]: q[f + "f"], [f + "fd"]: q[f + "fd"], [f + "fn"]: q[f + "fn"], [f + "k"]: q[f + "k"] };
    return seq(q, [[0.8, { [h + "h"]: [-0.36, 1.02, 0.07 * s], [h + "hd"]: norm([0.3, 1, -0.3 * s]), [h + "hn"]: [-1, 0, 0], [f + "f"]: [-0.27, 0.98, 0], [f + "fd"]: norm([-0.3, 1, 0]), [f + "fn"]: norm([-1, -0.3, 0]), [f + "k"]: [0.5, 1, 0] }, { hold: 0.6 }], [0.8, back]]); };
  const t1 = touch(crab.at(W), "r", "l"), t2 = touch(crab.at(2 * W), "l", "r");
  return { dur: 2 * (W + D), rings: true, travel: (t) => [v * (t < W ? t : t < W + D ? W : t < 2 * W + D ? t - D : 2 * W), 0],
    at: (t) => (t < W ? crab.at(t) : t < W + D ? t1.at(t - W) : t < 2 * W + D ? crab.at(t - D) : t2.at(Math.min(D - 1e-6, t - 2 * W - D))) }; })();
/* a figure that ends further on than it began: the same poses, seen from a frame that drifts at a steady pace, so the loop has no jump */
const drifting = (m, net) => ({ dur: m.dur, rings: true, travel: (t) => [net * t / m.dur, 0], at: (t) => { const tt = Math.max(0, Math.min(m.dur - 1e-6, t)); return place(m.at(tt), 1, 0, -net * tt / m.dur, 0); } });
const mWalkOut = (() => {
  const U = { pl: [0, 0, 1], cl: [0, 0, 1] };
  const stand = (x) => P(U, { p: [x, 0.925, 0], c: [x + 0.02, 1.425, 0], hd: [0, 1, 0], hf: [1, 0, 0], rk: [1, 0, 0.1], lk: [1, 0, -0.1], re: [-1, -0.2, 0.3], le: [-1, -0.2, -0.3],
    rh: [x + 0.05, 0.9, 0.26], lh: [x + 0.05, 0.9, -0.26], rhd: [0, -1, 0], lhd: [0, -1, 0], rhn: [0, 0, 1], lhn: [0, 0, -1] }, sole("r", x, 0.1, 0), sole("l", x, -0.1, 0));
  const fold = (x) => P({ p: [x - 0.12, 0.84, 0], c: [x + 0.2, 0.47, 0], hd: norm([0.6, -0.8, 0]), hf: norm([-0.8, -0.6, 0]), rk: [1, 0.2, 0.1], lk: [1, 0.2, -0.1], re: [0, 0.3, 1], le: [0, 0.3, -1] }, palm("r", x + 0.36, 0.17, 0), palm("l", x + 0.36, -0.17, 0));
  const plank = { p: [0.766, 0.406, 0], c: [1.243, 0.554, 0], hd: norm([1, 0.2, 0]), hf: [0, -1, 0], rk: [0.3, -1, 0], lk: [0.3, -1, 0] };
  const toes = P(tip("r", 0, 0.1), tip("l", 0, -0.1), { rfn: [0.85, 0.52, 0], lfn: [0.85, 0.52, 0] });
  const body = (a, b, k) => ({ p: lerp3(a.p, b.p, k), c: lerp3(a.c, b.c, k) }), F0 = fold(0), F9 = fold(0.9), pike = { p: [0.505, 0.757, 0], c: [0.863, 0.41, 0], hd: [0.64, -0.77, 0], hf: [-0.77, -0.64, 0], rk: [1, 0.3, 0.1], lk: [1, 0.3, -0.1] };
  const hop = (k) => ({ lift: { [k]: 0.06 } });
  const m = seq(stand(0), [[0.01, null, { hold: 0.5 }], [1.0, F0],
    [0.45, P(body(F0, plank, 0.3), palm("r", 0.65, 0.17, 0)), hop("rh")], [0.45, P(body(F0, plank, 0.55), palm("l", 0.85, -0.17, 0), toes), hop("lh")],
    [0.45, P(body(F0, plank, 0.8), palm("r", 1.1, 0.17, 0)), hop("rh")], [0.45, P(body(F0, plank, 1), palm("l", 1.25, -0.17, 0), { hd: plank.hd, hf: plank.hf, rk: plank.rk, lk: plank.lk }), hop("lh")], [0.35, palm("r", 1.25, 0.17, 0), hop("rh")],
    [1.0, { p: [0.78, 0.2, 0], c: [1.2, 0.47, 0], hd: norm([0.3, 1, 0]), hf: [1, 0, 0] }, { hold: 0.7 }], [1.1, P(pike, sole("r", 0, 0.1, 0), sole("l", 0, -0.1, 0)), { hold: 0.5 }],
    [0.45, sole("r", 0.3, 0.1, 0), hop("rf")], [0.45, P(body(pike, F9, 0.3), sole("l", 0.5, -0.1, 0)), hop("lf")], [0.45, P(body(pike, F9, 0.65), sole("r", 0.75, 0.1, 0)), hop("rf")],
    [0.45, P(body(pike, F9, 1), sole("l", 0.9, -0.1, 0), { hd: F9.hd, hf: F9.hf, rk: F9.rk, lk: F9.lk }), hop("lf")], [0.35, sole("r", 0.9, 0.1, 0), hop("rf")], [1.1, stand(0.9), { hold: 0.3 }]]);
  return drifting(m, 0.9); })();
/* the deep squat, feet wide, hands on the floor in front: the ape line's home */
const apeSquat = (x, z, fw) => P({ p: [x - 0.15, 0.27, z], c: [x + 0.26, 0.555, z], pl: [0, 0, 1], cl: [0, 0, 1], hd: [0.75, 0.66, 0], hf: [0.9, -0.4, 0], rk: [1, 0.5, 0.8], lk: [1, 0.5, -0.8], re: [-0.3, 0, 1], le: [-0.3, 0, -1] },
  sole("r", x, z + fw, 0.4), sole("l", x, z - fw, -0.4));
/* one hop of the travelling ape, sideways from z0: both hands down to that side, the feet hopped across, the hands set square again */
/* (the feet land 8 cm further back than the drawn figure's: a man's feet and arms are thick, and landing level with
   the hands puts a foot against the arm) */
const APE_X = -0.08;
const APE_S = 0.5, apeHands = (z) => P(palm("r", 0.36, z + 0.17, 0), palm("l", 0.36, z - 0.17, 0));
const apeHop = (steps, z0, dir) => { const z1 = z0 + dir * APE_S, far = dir > 0 ? "r" : "l", near = dir > 0 ? "l" : "r";
  steps.push([0.55, P(palm(far, 0.3, z0 + dir * 0.58, 0), palm(near, 0.3, z0 + dir * 0.22, 0), { p: [-0.15, 0.27, z0 + dir * 0.2], c: [0.24, 0.53, z0 + dir * 0.3] }), { lift: { rh: 0.07, lh: 0.07 } }]);
  steps.push([0.45, apeSquat(APE_X, z1, 0.22), { lift: { rf: 0.16, lf: 0.16, p: 0.2 } }]);
  steps.push([0.35, P(apeHands(z1), { c: [0.26, 0.555, z1] }), { lift: { rh: 0.04, lh: 0.04 }, hold: 0.3 }]); };
const mApe = (() => { const S = APE_S, steps = [[0.01, null, { hold: 0.5 }]];
  [0, S, 2 * S].forEach((z) => apeHop(steps, z, 1)); [3 * S, 2 * S, S].forEach((z) => apeHop(steps, z, -1));
  /* the frame goes with it, at a steady pace out and a steady pace back, so the figure stays in the middle */
  const m = seq(P(apeSquat(APE_X, 0, 0.22), apeHands(0)), steps), half = m.dur / 2, zc = (t) => { const tt = ((t % m.dur) + m.dur) % m.dur; return 3 * S * (tt < half ? tt / half : 2 - tt / half); };
  return { dur: m.dur, rings: true, travel: (t) => [0, zc(t)], at: (t) => { const tt = Math.max(0, Math.min(m.dur - 1e-6, t)); return place(m.at(tt), 1, 0, 0, -zc(tt)); } }; })();
const mGorillaWalk = (() => { const S = 0.58, steps = [[0.01, null, { hold: 0.4 }]], base = P(apeSquat(0, 0, 0.3), palm("r", 0.1, 0.15, 0), palm("l", 0.1, -0.15, 0));
  const go = (x) => { steps.push([0.55, P(palm("r", x + 0.68, 0.15, 0), palm("l", x + 0.68, -0.15, 0), { p: [x - 0.05, 0.33, 0], c: [x + 0.42, 0.5, 0] }), { lift: { rh: 0.09, lh: 0.09 } }]);
    steps.push([0.45, apeSquat(x + S, 0, 0.3), { lift: { rf: 0.18, lf: 0.18, p: 0.2 }, hold: 0.35 }]); };
  go(0); go(S);
  return drifting(seq(base, steps), 2 * S); })();
/* the switches from the bear: its hands and toes, the turn-over half way, and the crab it lands in (as the bear to crab's own) */
const SW_BEAR = P({ p: [-0.25, 0.65, 0], c: [0.25, 0.555, 0], pl: [0, 0, 1], cl: [0, 0, 1], hd: norm([1, 0.06, 0]), hf: [0, -1, 0], re: [-1, 0.1, 0.45], le: [-1, 0.1, -0.45], rk: [1, -0.3, 0.2], lk: [1, -0.3, -0.2],
  rfn: [0.85, 0.52, 0], lfn: [0.85, 0.52, 0] }, palm("r", 0.27, 0.195, 0), palm("l", 0.27, -0.195, 0), tip("r", -0.5, 0.105), tip("l", -0.5, -0.105));
const SW_MID = P({ p: [-0.22, 0.5, 0], c: [0.24, 0.66, -0.13], pl: [-0.15, 1, 0.1], cl: [-0.25, 1, -0.1], hd: [1, 0.25, -0.2], hf: [0, 0, 1], rh: [0.19, 1.17, -0.34], rhd: [-0.2, 1, -0.3], rhn: [0, 0, -1], re: [-1, 0, 0],
  lf: [-0.2, 0.14, 0.12], lfd: [-0.3, -0.5, 0.8], lfn: [-0.5, 0.6, 0.6], lk: [0.6, 0.2, 1], rk: [0.4, 0.3, 1] }, tip("r", -0.5, 0.105, 0, 1.2), { rfn: [0.3, 0.52, 0.8] });
const SW_CRAB = P({ p: [-0.182, 0.23, -0.038], c: [0.127, 0.5, -0.322], pl: [-0.677, 0, -0.736], cl: [-0.677, 0, -0.736], hd: [0.45, 0.85, -0.4], hf: [-0.55, 0.6, 0.5], re: [0.736, 0, -0.677], le: [0.736, 0, -0.677],
  rh: [0.02, 0.032, -0.48], rhd: [0.08, 0, -1], rhn: [0, 1, 0], rk: [0, 1, 0], lk: [0, 1, 0] }, sole("r", -0.5, 0.1, 2.398), sole("l", -0.412, 0.303, 2.398));
const mSideKick = (() => {
  const K = P({ p: [-0.15, 0.42, 0], c: [0.22, 0.68, -0.14], pl: [-0.15, 1, 0.1], cl: [-0.25, 1, -0.1], hd: norm([1, 0.3, 0.3]), hf: norm([-0.3, 0, 1]), rh: [0.2, 0.72, 0.03], rhd: norm([0.3, 0.5, -0.8]), rhn: [0, 0, 1], re: [-0.6, -1, 0.2],
    lf: [0.05, 0.1, 0.78], lfd: norm([0, 0.35, 1]), lfn: norm([0, 1, -0.35]), lk: [0, 1, 0], rk: [0.4, 0.3, 1] }, tip("r", -0.5, 0.105, 0, 1.2), { rfn: [0.3, 0.52, 0.8] });
  return both(SW_BEAR, [[0.01, null, { hold: 0.8 }], [1.1, K, { lin: true, hold: 1.0 }], [1.1, P(SW_BEAR), { lin: true, hold: 0.4 }]], 0.01); })();
const mFrontKick = (() => { const hp = solve(SW_CRAB).hpL, L = Math.sqrt(0.84 * 0.84 - (hp[1] - 0.13) * (hp[1] - 0.13));
  const K = P(SW_CRAB, { lf: [hp[0] - 0.736 * L, 0.13, hp[2] + 0.677 * L], lfd: norm([-0.15, 0.95, 0.14]), lfn: norm([0.736, 0.2, -0.677]) });
  const open = { rh: [0.07, 0, 0.6], lf: [0.15, 0.05, -0.05], soft: true }, behind = { rh: [-0.2, 0, -0.28], lf: [0.15, 0.05, -0.05], soft: true };      /* (the free hand round his chest and his back, as in the bear to crab) */
  return both(SW_BEAR, [[0.01, null, { hold: 0.8 }], [1.25, SW_MID, { lin: true, lift: open }], [1.25, K, { lin: true, hold: 1.1, lift: behind }], [1.25, P(SW_MID), { lin: true, lift: behind }], [1.25, P(SW_BEAR), { lin: true, hold: 0.4, lift: open }]], 0.01); })();
/* the rolls: in a ball, back onto the shoulder blades, forward onto the feet */
const mRollSwitch = (() => {
  const U = { pl: [0, 0, 1], cl: [0, 0, 1] };
  const ball = P(U, { p: [0, 0.13, 0], c: [0.12, 0.575, 0], hd: norm([0.5, 0.85, 0]), hf: norm([0.85, -0.5, 0]), rk: [0, 1, 0.1], lk: [0, 1, -0.1], re: [0, -1, 0.4], le: [0, -1, -0.4],
    rh: [0.36, 0.3, 0.15], lh: [0.36, 0.3, -0.15] }, sole("r", 0.33, 0.1, 0), sole("l", 0.33, -0.1, 0));
  const back = P(U, { p: [-0.2, 0.52, 0], c: [-0.45, 0.14, 0], hd: norm([-0.9, 0.45, 0]), hf: norm([0.45, 0.9, 0]), rk: [-1, -0.2, 0.1], lk: [-1, -0.2, -0.1], rh: [-0.45, 0.6, 0.15], lh: [-0.45, 0.6, -0.15],
    rf: [-0.42, 0.72, 0.1], lf: [-0.42, 0.72, -0.1], rfd: norm([-0.3, 1, 0]), lfd: norm([-0.3, 1, 0]), rfn: norm([-1, -0.3, 0]), lfn: norm([-1, -0.3, 0]) });
  const sq0 = P(U, { p: [-0.15, 0.27, 0], c: [0.07, 0.719, 0], hd: [0, 1, 0], hf: [1, 0, 0], rk: [1, 0.4, 0.8], lk: [1, 0.4, -0.8], re: [0, -1, 0.4], le: [0, -1, -0.4], rh: [0.45, 0.72, 0.15], lh: [0.45, 0.72, -0.15] }, sole("r", 0, 0.2, 0.3), sole("l", 0, -0.2, -0.3));
  /* A roll is the body turning over on the floor, never a straight blend from sitting to upside down (half way through
     that he is a metre long knot in the air). Each position on the way is the shape half way between the two, turned as
     far as his trunk has turned: his seat on the floor until he is flat, his hips rising over his shoulder blades after.
     Rocking forward he lands on his seat with his feet already where the squat has them, and stands up out of that
     without stopping; the second time he turns a quarter of a circle on his back as he comes, to land sideways. */
  const ang = (q) => Math.atan2(q.c[1] - q.p[1], q.c[0] - q.p[0]);
  const tilt = (v, a) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a), v[2]];
  const own = (q) => { const a = -ang(q), o = {}; Object.keys(q).forEach((k) => { o[k] = tilt(POS.indexOf(k) >= 0 ? sub(q[k], q.p) : q[k], a); }); return o; };
  const roller = (A, B) => { const a0 = ang(A), LA = own(A), LB = own(B); let a1 = ang(B); while (a1 < a0) a1 += 2 * PI;
    return (u) => { const a = a0 + (a1 - a0) * u, S = mix(LA, LB, u), o = {};
      const pp = [A.p[0] + (B.p[0] - A.p[0]) * u, Math.max(A.p[1], B.c[1] - tilt(S.c, a)[1]), A.p[2] + (B.p[2] - A.p[2]) * u];
      Object.keys(S).forEach((k) => { const v = tilt(S[k], a); o[k] = POS.indexOf(k) >= 0 ? add(pp, v) : v; }); return o; }; };
  const ease = (u) => u * u * u * (10 - 15 * u + 6 * u * u);
  const upside = P(ball, back), wide = P(ball, sole("r", 0.33, 0.2, 0.3), sole("l", 0.33, -0.2, -0.3)), squat = P(upside, place(sq0, 1, 0, 0.33, 0));
  const goBack = roller(ball, upside), comeUp = roller(wide, upside), L = { lin: true };
  /* back: gathering speed from still and slowing to the top; up: quickening all the way down onto his seat, then slowing as he stands */
  const rollBack = (n, T) => Array.from({ length: n }, (_, i) => [T / n, goBack(ease((i + 1) / n)), L]);
  const rockUp = (yaw, n1, T1, n2, T2, hold) => { const at = (q, w) => place(q, Math.cos(yaw * w), Math.sin(yaw * w), 0, 0);
    const down = Array.from({ length: n1 }, (_, i) => { const x = (i + 1) / n1, u = 1 - x * x; return [T1 / n1, at(comeUp(u), 1 - u), L]; });
    const up = Array.from({ length: n2 }, (_, i) => { const x = (i + 1) / n2, v = 1 - (1 - x) * (1 - x); return [T2 / n2, at(mix(wide, squat, v), 1), i === n2 - 1 ? { lin: true, hold } : L]; });
    return down.concat(up); };
  return seq(ball, [[0.01, null, { hold: 0.6 }]].concat(rollBack(18, 0.9), rockUp(0, 12, 0.55, 6, 0.5, 0.6), [[0.9, ball, { hold: 0.2 }]], rollBack(18, 0.9), rockUp(PI / 2, 12, 0.55, 6, 0.5, 0.9), [[0.01, ball]])); })();
const mSideFall = (() => {
  const SQ = P({ p: [-0.15, 0.25, 0], c: [0.07, 0.698, 0], pl: [0, 0, 1], cl: [0, 0, 1], hd: [0, 1, 0], hf: [1, 0, 0], rk: [1, 0.4, 0.8], lk: [1, 0.4, -0.8], re: [0, -1, 0.4], le: [0, -1, -0.4],
    rh: [0.3, 0.62, 0.08], lh: [0.3, 0.62, -0.08], rhd: [1, 0, 0], lhd: [1, 0, 0], rhn: [0, 1, 0], lhn: [0, 1, 0] }, sole("r", 0, 0.2, 0.35), sole("l", 0, -0.2, -0.35));
  const F1 = { p: [-0.2, 0.14, -0.06], c: [-0.42, 0.56, 0.02], pl: norm([0, -0.5, 0.87]), cl: norm([0, -0.3, 0.95]), hd: norm([-0.2, 1, 0]), hf: norm([1, 0.2, 0]), rf: [0.42, 0.08, -0.12], rfd: norm([0.9, 0.1, -0.4]), rfn: norm([0.2, 0.6, 0.77]),
    rk: [0.3, 0.6, 1], lk: [0.3, 1, -0.2], rh: [0.0, 0.5, 0.3], lh: [0.0, 0.55, -0.15] };
  const F2 = { p: [-0.3, 0.3, -0.02], c: [-0.68, 0.185, 0.12], pl: norm([0, -0.4, 0.92]), cl: norm([0, -0.55, 0.83]), hd: norm([-0.7, 0.7, 0]), hf: norm([0.6, 0.75, -0.2]), rf: [-0.25, 0.75, 0.05], rfd: norm([-0.3, 1, 0]), rfn: norm([-1, -0.3, 0]),
    lf: [-0.3, 0.7, -0.2], lfd: norm([-0.3, 1, 0]), lfn: norm([-1, -0.3, 0]), rk: [-1, 0, 0.1], lk: [-1, 0, -0.1], rh: [-0.5, 0.04, 0.75], rhd: norm([0.3, 0, 1]), rhn: [0, 1, 0], re: [0, 1, 0], lh: [-0.5, 0.45, 0.0] };
  const B1 = P(F1, { lf: SQ.lf, lfd: SQ.lfd, lfn: SQ.lfn, rhd: SQ.rhd, rhn: SQ.rhn });
  return both(SQ, [[0.01, null, { hold: 0.6 }], [0.9, F1], [0.8, F2, { lin: true, hold: 0.3 }], [0.8, B1, { lin: true }], [0.9, P(SQ), { hold: 0.4 }]], 0.3); })();
/* a run of pieces, one after another */
const chain = (parts) => { const T = []; let a = 0; parts.forEach((m) => { T.push(a); a += m.dur; });
  return { dur: a, at: (t) => { let i = parts.length - 1; while (i > 0 && t < T[i]) i -= 1; return parts[i].at(Math.max(0, Math.min(parts[i].dur - 1e-6, t - T[i]))); } }; };
/* a flow that ends a little further on than it began, seen from a frame that goes with it at a steady pace */
const flowing = (m, net) => ({ dur: m.dur, net, travel: (t) => [net[0] * t / m.dur, net[1] * t / m.dur], at: (t) => { const tt = Math.max(0, Math.min(m.dur - 1e-6, t)); return place(m.at(tt), 1, 0, -net[0] * tt / m.dur, -net[1] * tt / m.dur); } });
/* the deep squat with the hands down, set where a bear's hands are: its feet a little behind them; and the hop that gets there */
const flowSquat = (ox, oz) => place(P(apeSquat(0, 0, 0.22), apeHands(0)), 1, 0, ox - 0.05, oz);
const hopTo = (hold) => ({ hold, lift: { rf: 0.16, lf: 0.16, p: 0.12 } });
/* Flow 2: Flow 1's round, then the feet hopped up to the hands, stood tall, squatted, hands down, hopped back to the bear */
const mFlow2 = (() => { const F = FLOW, ox = F.T2[0], oz = F.T2[1], sq = flowSquat(ox, oz), x = ox - 0.05;
  const tall = { p: [x, 0.9, oz], c: [x + 0.02, 1.4, oz], hd: [0, 1, 0], hf: [1, 0, 0], rk: [1, 0, 0.1], lk: [1, 0, -0.1], re: [-1, -0.2, 0.3], le: [-1, -0.2, -0.3],
    rh: [x + 0.05, 0.88, oz + 0.26], lh: [x + 0.05, 0.88, oz - 0.26], rhd: [0, -1, 0], lhd: [0, -1, 0], rhn: [0, 0, 1], lhn: [0, 0, -1] };
  const down = {}; Object.keys(tall).forEach((k) => { down[k] = sq[k]; });
  const tail = seq(F.b2, [[0.55, sq, hopTo(0.3)], [1.0, tall, { hold: 0.6 }], [1.0, down, { hold: 0.25 }], [0.55, place(F.fullB(F.bear.at(0)), 1, 0, ox, oz), hopTo(0.2)]]);
  return flowing(chain([{ dur: F.R1, at: F.round }, tail]), [ox, oz]); })();
/* Flow 3: four steps of the bear, the switch to the crab and straight back, the hop up, the travelling ape twice each way, the hop back */
const mFlow3 = (() => { const F = FLOW, S = APE_S, ox = F.bear.travel(2 * F.TB)[0], sq = flowSquat(ox, 0), steps = [];
  const back = { dur: F.inn.dur, at: (t) => F.inn.at(Math.max(1e-6, Math.min(F.inn.dur - 1e-6, F.inn.dur - t))) };
  apeHop(steps, 0, 1); apeHop(steps, S, 1); apeHop(steps, 2 * S, -1); apeHop(steps, S, -1);
  const ape0 = seq(P(apeSquat(0, 0, 0.22), apeHands(0)), steps), ape = { dur: ape0.dur, at: (t) => place(ape0.at(t), 1, 0, ox - 0.05, 0) };
  return flowing(chain([{ dur: 2 * F.TB, at: F.bw }, F.inn, back, seq(F.b1, [[0.55, sq, hopTo(0.3)]]), ape, seq(sq, [[0.55, place(F.fullB(F.bear.at(0)), 1, 0, ox, 0), hopTo(0.2)]])]), [ox, 0]); })();
/* the weight held at the chest in both fists */
const goblet = (J) => { const a = fistAt(J, "R"), b = fistAt(J, "L"), m = [(a[0] + b[0]) / 2 + 0.03, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; return [{ ball: [m[0], m[1] - 0.05, m[2]], r: 0.095, ink: "plate" }, tube(a, b, 0.012, "plate")]; };

export const MOVES = {
  bear_walk: Object.assign(bearWalk(2.6), { name: "Bear walk", tags: ["Shoulders", "Wrists", "Trunk"], hot: ["faR", "hdR", "snL", "ftL"], note: "The red hand and foot step together", view: { d: 3, ty: 0.33, tx: -0.04 } }),
  s9090: Object.assign(m9090, { name: "90/90", tags: ["Hips"], hot: ["thR", "thL"], note: "Fold over the front shin, then sit tall and turn to the back leg", view: { d: 3.3, ty: 0.3, tx: 0.1 } }),
  couch: Object.assign(mCouch, { name: "Couch stretch", tags: ["Front of the hip", "Thigh"], hot: ["thR"], props: SOFA, note: "Squeeze the back leg's buttock and lift your chest tall", view: { d: 3.9, ty: 0.55, tx: 0 } }),
  hamstring: Object.assign(mHam, { name: "Hamstring stretch", tags: ["Back of the thigh"], hot: ["thR"], props: DOOR, note: "Shuffle closer until the leg is straight up the frame", view: { d: 4.1, ty: 0.5, fix: [0, 0] } }),
  frog: Object.assign(mFrog, { name: "Frog", tags: ["Inner thighs"], hot: ["thR", "thL"], note: "Rock back and forward five times, then sit back and stay", view: { d: 3.7, ty: 0.25 } }),
  low_back: Object.assign(mLowBack, { name: "Lower back rotation", tags: ["Lower back"], hot: ["waist"], note: "Both shoulders stay down; the head turns the other way", view: { d: 3.6, ty: 0.25, tx: 0 } }),
  hang: Object.assign(mHang, { name: "Hang", tags: ["Shoulders", "Sides of the back"], hot: ["chest"], props: BAR, note: "Shoulders relaxed up by your ears, feet as light as you need", view: { d: 5.0, ty: 1.06, az: 1.15, el: 0.12 } }),
  cross_body: Object.assign(mCross, { name: "Cross-body stretch", tags: ["Back of the shoulder"], hot: ["uaR"], note: "Pull the arm across by the elbow, at shoulder height", view: { d: 3.6, ty: 0.25, az: -0.6, el: 0.45, fix: [0.05, 0] } }),
  towel: Object.assign(mTowel, { name: "Towel stretch", tags: ["Shoulders"], hot: ["uaR", "uaL"], props: (J) => [{ tube: [J.wrR[0] - 0.035, J.wrR[1] + 0.03, J.wrR[2], J.wrL[0] - 0.035, J.wrL[1] - 0.12, J.wrL[2]], r: 0.021, ink: "towel" }], note: "The top hand pulls the bottom hand higher up your back", view: { d: 4.4, ty: 0.9, az: -1.25, el: 0.14 } }),
  neck_turns: Object.assign(mNeck, { name: "Neck turns", tags: ["Neck"], hot: ["neck"], note: "Turn, then ear to shoulder, then chin to chest; never forced", view: { d: 2.7, ty: 1.42, az: 1.15, el: 0.1 } }),
  balance: Object.assign(mBalance, { name: "One-leg balance", tags: ["Ankle", "Balance"], hot: ["snR", "ftR"], note: "Arms folded, standing still on one leg", view: { d: 4.4, ty: 0.9, az: 1.0, el: 0.12 } }),
  leg_reach: Object.assign(mReach, { name: "One-leg reach", tags: ["Ankle", "Hip", "Balance"], hot: ["snR", "ftR"], note: "Touch forward, out behind, then behind and across; the standing heel stays down", view: { d: 4.6, ty: 0.82, az: 0.75, el: 0.3 } }),
  wrist_prep: Object.assign(mWrist, { name: "Wrist prep", tags: ["Wrists", "Forearms"], hot: ["faR", "faL", "hdR", "hdL"], note: "Fingers forward, then turned back to your knees, then palm lifts", view: { d: 3.3, ty: 0.3, az: 0.75, el: 0.3 } }),
  dog_cobra: Object.assign(mDog, { name: "Down dog and cobra", tags: ["Calves", "Shoulders", "Front of the hips"], hot: ["snR", "snL", "waist"], note: "Three slow breaths in each, one to the other", view: { d: 4.2, ty: 0.42, az: 0.5, el: 0.16, fix: [0, 0] } }),
  high_bear: Object.assign(mHighBear, { name: "High bear walk", tags: ["Shoulders", "Calves", "Back of the thighs"], hot: ["faR", "hdR", "snL", "ftL"], note: "Hips high, short steps, the red hand and foot together", view: { d: 3.9, ty: 0.42, tx: -0.05 } }),
  gorilla: Object.assign(mGorilla, { name: "Gorilla shuffle", tags: ["Hips", "Ankles", "Shoulders"], hot: ["hdR", "hdL", "faR", "faL"], note: "Hands move first, then the feet one at a time, staying low", view: { d: 3.9, ty: 0.33, az: 1.2, el: 0.24, fix: [0, 0.24] } }),
  bear_crab: Object.assign(mSwitch, { name: "Bear to crab", tags: ["Shoulders", "Hips", "Trunk"], hot: ["faL", "hdL", "snR", "ftR"], swap: true, note: "The red hand and foot stay down; the other foot steps through", view: { d: 4.1, ty: 0.36, az: 0.5, el: 0.34, fix: [-0.1, 0] } }),
  reach_roll: Object.assign(mRoll, { name: "Reaching roll", tags: ["Trunk", "Shoulders"], hot: ["uaR", "faR", "hdR"], swap: true, note: "The red arm leads; head, shoulder, ribs and hips follow in turn", view: { d: 4.6, ty: 0.15, az: 0.75, el: 0.5, fix: [-0.1, 0] } }),
  crab_walk: Object.assign(crabGait(2.6, 0.2), { name: "Crab walk", tags: ["Shoulders", "Wrists", "Hips"], hot: ["faR", "hdR", "snL", "ftL"], note: "Feet first, the red hand and foot together; then back, hands first", view: { d: 3.4, ty: 0.3, tx: 0.02 } }),
  flow_1: Object.assign(mFlow, { name: "Flow 1, bear and crab", tags: ["Whole body"], hot: [], note: "Four steps of the bear, switch, four of the crab, switch back; then the other way", view: { d: 4.6, ty: 0.34, az: 0.66, el: 0.3 } }),
  cat_camel: Object.assign(mCat, { name: "Cat-camel", tags: ["Spine"], hot: ["waist", "chest"], note: "Round the whole back up, then let it sink and look up; slow, no forcing", view: { d: 3.3, ty: 0.3, az: 0.35, el: 0.14 } }),
  frog_rocks: Object.assign(mFrogRocks, { name: "Frog rocks", tags: ["Inner thighs"], hot: ["thR", "thL"], note: "Rock back to your heels and forward, slowly; stay back on the last one", view: { d: 3.7, ty: 0.28 } }),
  dead_hang: Object.assign(mDeadHang, { name: "Dead hang", tags: ["Grip", "Shoulders"], hot: ["faR", "faL", "hdR", "hdL"], props: BAR_HIGH, note: "Arms straight, feet off the floor, as few goes as you can", view: { d: 5.9, ty: 1.2, az: 1.15, el: 0.1 } }),
  squat: Object.assign(mSquat, { name: "Back squat", tags: ["Thighs", "Hips"], hot: ["thR", "thL", "pelvis"], props: (J, q) => RACK.concat(barbell(q.bar[0], q.bar[1])), note: "Sit down between your heels until your hip crease is below your knee, then drive up fast", view: { d: 5.3, ty: 0.92, az: 0.9, el: 0.16, fix: [0, 0] } }),
  trap_bar: Object.assign(mTrap, { name: "Trap bar deadlift", tags: ["Thighs", "Hips"], hot: ["thR", "thL", "pelvis"], props: (J, q) => trapBar(q.bar[0], q.bar[1]), note: "Push the floor away until hips and knees lock out together; no leaning back", view: { d: 5.0, ty: 0.75, az: 0.8, el: 0.2, fix: [0, 0] } }),
  bench: Object.assign(mBench, { name: "Bench press", tags: ["Chest", "Shoulders", "Arms"], hot: ["chest", "uaR", "uaL"], props: (J, q) => BENCH.concat(barbell(q.bar[0], q.bar[1])), note: "Lower to your lower chest, pause for a one-count, then press", view: { d: 4.6, ty: 0.7, az: 0.6, el: 0.32, fix: [-0.25, 0] } }),
  chin_under: Object.assign(chin(false), { name: "Weighted chin-up, palms toward you", tags: ["Pulling", "Arms"], hot: ["chest", "uaR", "uaL"], props: beltOn, note: "From a dead hang, pull until your chin clears the bar, then lower all the way", view: { d: 5.7, ty: 1.32, az: 1.0, el: 0.1, fix: [0, 0] } }),
  chin_over: Object.assign(chin(true), { name: "Weighted chin-up", tags: ["Pulling", "Arms"], hot: ["chest", "uaR", "uaL"], props: beltOn, note: "Palms away. From a dead hang, chin over the bar, then lower slowly", view: { d: 5.7, ty: 1.32, az: 1.0, el: 0.1, fix: [0, 0] } }),
  wrist_ext: Object.assign(wristMove(-38, 50, false), { name: "Wrist extension", tags: ["Forearms", "Wrists"], hot: ["faR", "faL", "hdR", "hdL"], props: (J) => END_BENCH.concat(bells(-0.056, 0.056)(J)), note: "Palms down. Lift the backs of your hands as high as they go; forearms stay on your thighs", view: { d: 2.3, ty: 0.6, az: 0.88, el: 0.3, fix: [0.34, 0] } }),
  wrist_curl: Object.assign(wristMove(-42, 55, true), { name: "Wrist curl", tags: ["Forearms", "Wrists"], hot: ["faR", "faL", "hdR", "hdL"], props: (J) => END_BENCH.concat(bells(-0.056, 0.056)(J)), note: "Palms up. Curl your hands up as high as they go; forearms stay on your thighs", view: { d: 2.3, ty: 0.6, az: 0.88, el: 0.3, fix: [0.34, 0] } }),
  lever_thumb: Object.assign(leverMove(-32, 22), { name: "Thumb-side lever", tags: ["Forearms", "Wrists"], hot: ["faR", "faL", "hdR", "hdL"], props: bells(-0.05, 0.13), note: "Arms straight. Lift the front end by cocking your wrists up towards your thumbs", view: { d: 2.3, ty: 0.9, az: 0.45, el: 0.14, fix: [0.05, 0.1] } }),
  lever_little: Object.assign(leverMove(20, -36), { name: "Little-finger-side lever", tags: ["Forearms", "Wrists"], hot: ["faR", "faL", "hdR", "hdL"], props: bells(-0.13, 0.05), note: "Arms straight. Lift the back end by cocking your wrists back towards your little fingers", view: { d: 2.3, ty: 0.9, az: 0.45, el: 0.14, fix: [0.05, 0.1] } }),
  forearm_turns: Object.assign(mTurns, { name: "Forearm turns", tags: ["Forearms"], hot: ["faR", "faL", "hdR", "hdL"], props: (J) => END_BENCH.concat(bells(-0.05, 0.13)(J)), note: "Tip it in, palm turning down, and back up; then out, palm turning up, and back up", view: { d: 2.7, ty: 0.64, az: 1.1, el: 0.32, fix: [0.3, 0] } }),
  wrist_push: Object.assign(mWristPush, { name: "Wrist pushes", tags: ["Forearms", "Wrists"], hot: ["faR", "hdR"], swap: true, props: stackArrows(0.05, 0.06), note: "The fist pushes up, the top hand presses down just as hard; nothing moves", view: { d: 2.5, ty: 1.16, az: 1.05, el: 0.16, fix: [0.1, 0] } }),
  lever_push: Object.assign(mLeverPush, { name: "Lever pushes", tags: ["Forearms", "Wrists"], hot: ["faR", "hdR", "faL", "hdL"], props: stackArrows(0.065, 0.065), note: "Thumbs on top. The bottom fist pushes up, the top fist presses down; wrists straight", view: { d: 2.5, ty: 1.16, az: 1.05, el: 0.16, fix: [0.1, 0] } }),
  turn_push: Object.assign(mTurnPush, { name: "Turn pushes", tags: ["Forearms"], hot: ["faR", "faL", "hdR", "hdL"], props: turnArrows, note: "Try to turn both palms up, each hand stopping the other; then both palms down", view: { d: 2.5, ty: 1.26, az: 1.2, el: 0.26, fix: [0.1, 0] } }),
  seated_turn: Object.assign(mSeatedTurn, { name: "Seated turn", tags: ["Mid-back"], hot: ["waist", "chest"], props: (J, q) => [{ tube: add(q.stick, mul(q.cl, -0.6)).concat(add(q.stick, mul(q.cl, 0.6))), r: 0.012, ink: "wood" }], note: "Turn as far as you can and hold; then a little further with no help from your arms", view: { d: 3.2, ty: 0.5, az: 1.15, el: 0.3, fix: [0.1, 0] } }),
  seated_reach: Object.assign(mSeatedReach, { name: "Seated reach", tags: ["Back of the thighs"], hot: ["thR", "thL"], note: "Sit tall, then reach down your legs, chest leading; press your heels down, relax, reach further", view: { d: 3.4, ty: 0.3, az: 0.35, el: 0.16, fix: [0.4, 0] } }),
  behind_back: Object.assign(mBehind, { name: "Behind-the-back shoulder stretch", tags: ["Front of the shoulders"], hot: ["uaR", "uaL"], props: STEP_BENCH, note: "Hands on the bench behind you, fingers back; slide your hips forward and let your chest lift", view: { d: 3.6, ty: 0.38, az: 0.4, el: 0.16, fix: [0, 0] } }),
  knee_wall: Object.assign(kneeWall(false), { name: "Loaded knee to wall", tags: ["Ankle", "Calf"], hot: ["snR", "ftR"], props: WALL, note: "Drive the front knee forward over your toes to the wall; the heel stays down", view: { d: 3.6, ty: 0.5, az: 0.3, el: 0.14, fix: [0.1, 0] } }),
  knee_wall_w: Object.assign(kneeWall(true), { name: "Loaded knee to wall", tags: ["Ankle", "Calf"], hot: ["snR", "ftR"], props: (J) => WALL.concat(dumbbell(J, "R", -0.056, 0.056)), note: "The weight on your thigh just above the knee; drive the knee forward, heel down", view: { d: 3.6, ty: 0.5, az: 0.3, el: 0.14, fix: [0.1, 0] } }),
  crab_reach: Object.assign(mCrabReach, { name: "Crab reach", tags: ["Shoulders", "Hips", "Mid-back"], hot: ["uaR", "faR", "hdR"], swap: true, note: "Hips as high as they go, then reach up and over, looking down past your hand", view: { d: 3.8, ty: 0.5, az: 0.6, el: 0.3, fix: [-0.15, 0] } }),
  neck_push: Object.assign(mNeckPush, { name: "Neck range with pushes", tags: ["Neck"], hot: ["neck"], props: headArrow, note: "Push your head into your hand, nothing moving; relax, then go a little further. The same to the right", view: { d: 2.6, ty: 0.68, az: 1.2, el: 0.14, fix: [0.05, 0] } }),
  hip_march_1: Object.assign(hipMarch(1), { name: "Seated hip march", tags: ["Front of the hip"], hot: ["thR"], swap: true, note: "Lift one heel 5 cm without leaning back, hold 2 seconds; hands beside your hips", view: { d: 3.4, ty: 0.3, az: 0.5, el: 0.2, fix: [0.4, 0] } }),
  hip_march_2: Object.assign(hipMarch(2), { name: "Seated hip march", tags: ["Front of the hip"], hot: ["thR"], swap: true, note: "Lift one heel 5 cm without leaning back, hold 2 seconds; hands beside your knees", view: { d: 3.4, ty: 0.3, az: 0.5, el: 0.2, fix: [0.4, 0] } }),
  hip_march_3: Object.assign(hipMarch(3), { name: "Seated hip march", tags: ["Front of the hip"], hot: ["thR"], swap: true, note: "Lift one heel 5 cm without leaning back, hold 2 seconds; hands off the floor", view: { d: 3.4, ty: 0.3, az: 0.5, el: 0.2, fix: [0.4, 0] } }),
  hip_ham: Object.assign(mHipHam, { name: "Hip flexor and hamstring", tags: ["Front of the hip", "Back of the thigh"], hot: ["thL", "thR"], note: "Sink forward, chest tall; then sit back, front leg straight, and fold over it", view: { d: 3.9, ty: 0.42, az: 0.3, el: 0.14, fix: [-0.1, 0] } }),
  pigeon: Object.assign(mPigeon, { name: "Pigeon", tags: ["Hip"], hot: ["thR", "pelvis"], note: "Front shin across, back leg straight behind; fold your chest down over the shin", view: { d: 3.8, ty: 0.25, az: 0.7, el: 0.3, fix: [0, 0] } }),
  deep_squat_1: Object.assign(deepSquat(1), { name: "Deep squat", tags: ["Hips", "Knees", "Ankles"], hot: ["thR", "thL"], props: POST, note: "Holding a post: heels down, chest up; shift side to side, then reach one arm up, then the other", view: { d: 3.9, ty: 0.6, az: 0.75, el: 0.2, fix: [0.05, 0] } }),
  deep_squat_2: Object.assign(deepSquat(2), { name: "Deep squat", tags: ["Hips", "Knees", "Ankles"], hot: ["thR", "thL"], note: "Hands free: heels down, chest up; shift side to side, then reach one arm up, then the other", view: { d: 3.9, ty: 0.6, az: 0.75, el: 0.2, fix: [0.05, 0] } }),
  deep_squat_3: Object.assign(deepSquat(3), { name: "Deep squat", tags: ["Hips", "Knees", "Ankles"], hot: ["thR", "thL"], note: "Hands free; both arms overhead for the last 30 seconds", view: { d: 3.9, ty: 0.6, az: 0.75, el: 0.2, fix: [0.05, 0] } }),
  floor_hip: Object.assign(mFloorHip, { name: "Floor hip extension", tags: ["Front of the hips"], hot: ["pelvis", "thR", "thL"], note: "Hands behind you; push your hips forward and up until they're straight, knees down on the mat", view: { d: 3.6, ty: 0.3, az: 0.4, el: 0.16, fix: [-0.1, 0] } }),
  low_walk: Object.assign(mLowWalk, { name: "Low walk", tags: ["Thighs", "Hips"], hot: ["thR", "thL"], note: "Thighs level with the floor, short steps, chest up; your head never bobs", view: { d: 4.2, ty: 0.6, tx: 0.05 } }),
  kneel_1: Object.assign(kneel(1), { name: "90/90 to kneeling", tags: ["Hips"], hot: ["thR", "thL", "pelvis"], note: "Hands down to help: rise up onto both knees, then sit down to the other side", view: { d: 3.9, ty: 0.5, az: 1.0, el: 0.26, fix: [0.15, 0] } }),
  kneel_2: Object.assign(kneel(2), { name: "90/90 to kneeling", tags: ["Hips"], hot: ["thR", "thL", "pelvis"], note: "No hands: rise up onto both knees, then sit down to the other side", view: { d: 3.9, ty: 0.5, az: 1.0, el: 0.26, fix: [0.15, 0] } }),
  kneel_3: Object.assign(kneel(3), { name: "90/90 to kneeling", tags: ["Hips"], hot: ["thR", "thL", "pelvis"], note: "No hands, and hold 3 seconds kneeling tall before you sit to the other side", view: { d: 3.9, ty: 0.5, az: 1.0, el: 0.26, fix: [0.15, 0] } }),
  floor_stand_1: Object.assign(floorStand(1), { name: "Floor to standing", tags: ["Hips", "Legs"], hot: ["thR", "thL"], note: "From cross-legged, one hand on the floor to help: stand up slowly and sit back down the same way", view: { d: 4.6, ty: 0.75, az: 0.8, el: 0.18, fix: [0.15, 0] } }),
  floor_stand_2: Object.assign(floorStand(2), { name: "Floor to standing", tags: ["Hips", "Legs"], hot: ["thR", "thL"], note: "From cross-legged, no hands: stand up slowly and sit back down the same way", view: { d: 4.6, ty: 0.75, az: 0.8, el: 0.18, fix: [0.15, 0] } }),
  shoulder_turn: Object.assign(mShoulderTurn, { name: "Turn-out push, then turn-in push", tags: ["Shoulders"], hot: ["uaR", "uaL"], props: shoulderTurnProps, note: "Elbows on your ribs. Pull the towel apart; then fists together and squeeze them in. Nothing moves", view: { d: 2.7, ty: 1.2, az: 1.2, el: 0.26, fix: [0.1, 0] } }),
  raise_push: Object.assign(mRaisePush, { name: "Thumbs-up raise push", tags: ["Shoulders"], hot: ["uaR", "uaL"], props: raiseProps, note: "Backs of your wrists against the door frame, thumbs forward; push both arms outward", view: { d: 4.6, ty: 1.05, az: 1.2, el: 0.12, fix: [0.1, 0] } }),
  calf_push: Object.assign(mCalfPush, { name: "Calf push", tags: ["Calf", "Achilles"], hot: ["snR", "ftR"], swap: true, props: calfProps, note: "The strap under the ball of your foot and over your knee; push the ball of the foot down", view: { d: 3.4, ty: 0.55, az: 0.55, el: 0.2, fix: [0.2, 0] } }),
  knee_push: Object.assign(mKneePush, { name: "Knee push", tags: ["Knee", "Front of the thigh"], hot: ["thR"], swap: true, props: kneeProps, note: "The strap from the chair's back leg to the front of your ankle; push the shin forward and up", view: { d: 3.4, ty: 0.55, az: 0.55, el: 0.2, fix: [0.2, 0] } }),
  ankle_push: Object.assign(mAnklePush, { name: "Ankle turn-out push, then turn-in push", tags: ["Ankles"], hot: ["ftR", "ftL", "snR", "snL"], props: ankleProps, note: "Heels still. Push the fronts of your feet out into the strap; then feet together and press them in", view: { d: 3.0, ty: 0.45, az: 1.05, el: 0.4, fix: [0.25, 0] } }),
  toe_pull: Object.assign(mToePull, { name: "Toe pull push", tags: ["Shin", "Ankle"], hot: ["snR", "ftR"], swap: true, props: toeProps, note: "The top heel holds the toes down; the bottom foot pulls its toes up towards the shin", view: { d: 3.2, ty: 0.5, az: 0.7, el: 0.3, fix: [0.25, 0] } }),
  wrist_rocks: Object.assign(mWristRocks, { name: "Wrist rocks", tags: ["Wrists"], hot: ["faR", "faL", "hdR", "hdL"], note: "Rock your shoulders over your hands and back: fingers forward, then turned back to your knees", view: { d: 3.3, ty: 0.3, az: 0.75, el: 0.3 } }),
  leg_swings: Object.assign(mLegSwings, { name: "Leg swings", tags: ["Hips"], hot: ["thR"], props: SWING_POST, note: "Hold a support. Swing forward and back, then across your body and out; relaxed, getting bigger", view: { d: 4.8, ty: 0.9, az: 0.75, el: 0.14, fix: [0, 0] } }),
  worlds: Object.assign(mWorlds, { name: "World's greatest stretch", tags: ["Hips", "Mid-back"], hot: ["thL", "chest"], note: "A long lunge: the same-side elbow down inside the front foot, then that arm up to the ceiling", view: { d: 4.2, ty: 0.5, az: 0.5, el: 0.2, fix: [0, 0] } }),
  cossack_1: Object.assign(cossack(1), { name: "Cossack squat", tags: ["Hips", "Groin"], hot: ["thR", "thL"], props: UPRIGHT1, note: "Holding the upright: sit all the way down over one leg, the other straight, toes up; pause 3 seconds", view: { d: 4.8, ty: 0.7, az: 0.9, el: 0.2, fix: [0, 0] } }),
  cossack_2: Object.assign(cossack(2), { name: "Cossack squat", tags: ["Hips", "Groin"], hot: ["thR", "thL"], note: "No support: sit all the way down over one leg, the other straight, toes up; pause 3 seconds", view: { d: 4.8, ty: 0.7, az: 1.25, el: 0.2, fix: [0, 0] } }),
  cable_turn: Object.assign(mCableTurn, { name: "Cable external rotation", tags: ["Back of the shoulder"], hot: ["uaR"], props: cableProps, note: "Upper arm out at shoulder height; turn the forearm up to the ceiling, hold 2 seconds, lower slowly", view: { d: 3.9, ty: 1.1, az: 0.45, el: 0.16, fix: [0.45, 0.2] } }),
  suitcase: Object.assign(mSuitcase, { name: "Suitcase carry", tags: ["Trunk", "Grip"], hot: ["waist"], props: (J) => kettle(J, "R"), note: "Walk tall with the weight in one hand; don't lean towards it or away from it", view: { d: 4.6, ty: 0.9, az: 0.9, el: 0.12 } }),
  a_skips: Object.assign(mSkips, { name: "A-skips", tags: ["Hips", "Calves"], hot: ["thR"], swap: true, note: "Drive one knee up to hip height as the other foot paws down and back under you; tall and light", view: { d: 4.6, ty: 0.9, tx: 0.05 } }),
  calf_smith: Object.assign(calfSmith(1), { name: "Single-leg calf raise", tags: ["Calf", "Achilles"], hot: ["snR"], props: (J, q) => STEP_BOX.concat(SMITH(q.bar[0]), barbell(q.bar[0], q.bar[1])), note: "The ball of the foot on the edge: rise as high as you can onto your toes, then lower the heel below the edge", view: { d: 4.6, ty: 1.0, az: 0.5, el: 0.12, fix: [0, 0] } }),
  calf_smith_hold: Object.assign(calfSmith(0), { name: "Single-leg calf hold", tags: ["Calf", "Achilles"], hot: ["snR"], props: (J, q) => STEP_BOX.concat(SMITH(q.bar[0]), barbell(q.bar[0], q.bar[1])), note: "Push up until your heel is level with the edge and hold it there; then lower the heel below the edge", view: { d: 4.6, ty: 1.0, az: 0.5, el: 0.12, fix: [0, 0] } }),
  leg_ext: Object.assign(legExt(90), { name: "Single-leg leg extension", tags: ["Knee", "Front of the thigh"], hot: ["thR"], props: legExtProps, note: "One leg, the pad on the front of your ankle: lift until the leg is straight, then lower all the way down", view: { d: 3.8, ty: 0.75, az: 0.5, el: 0.16, fix: [0.2, 0] } }),
  leg_ext_hold: Object.assign(legExt(30), { name: "Single-leg knee hold", tags: ["Knee", "Front of the thigh"], hot: ["thR"], props: legExtProps, note: "One leg: lift until your shin is a third of the way up and hold it there; then lower until the weight just touches", view: { d: 3.8, ty: 0.75, az: 0.5, el: 0.16, fix: [0.2, 0] } }),
  seated_calf: Object.assign(seatedCalf(1), { name: "Single-leg seated calf raise", tags: ["Deep calf", "Achilles"], hot: ["snR"], props: seatedCalfProps, note: "The pad on your thigh just above the knee: rise as high as you can, then lower the heel as low as it goes", view: { d: 3.6, ty: 0.6, az: 0.45, el: 0.16, fix: [0.3, 0] } }),
  seated_calf_hold: Object.assign(seatedCalf(0), { name: "Single-leg seated calf hold", tags: ["Deep calf", "Achilles"], hot: ["snR"], props: seatedCalfProps, note: "Push up until your heel is level with the platform and hold it there; then lower the heel below it", view: { d: 3.6, ty: 0.6, az: 0.45, el: 0.16, fix: [0.3, 0] } }),
  towel_calf: Object.assign(mTowelCalf, { name: "Towel calf raise", tags: ["Calves", "Sole of the foot"], hot: ["snR", "snL"], props: towelCalfProps, note: "A rolled towel under your toes: 3 seconds up, 2 at the top, 3 down, 2 in the bottom stretch", view: { d: 4.6, ty: 1.0, az: 0.55, el: 0.12, fix: [-0.1, 0] } }),
  ankle_out: Object.assign(ankleCable(true), { name: "Ankle turn-out", tags: ["Outside of the ankle"], hot: ["ftR", "snR"], props: ankleCableProps("R"), note: "The foot further from the cable: turn the sole outward, away from the cable; only the foot turns", view: { d: 3.9, ty: 0.6, az: 1.2, el: 0.32, fix: [0.45, -0.35] } }),
  ankle_in: Object.assign(ankleCable(false), { name: "Ankle turn-in", tags: ["Inside of the ankle"], hot: ["ftL", "snL"], props: ankleCableProps("L"), note: "The foot nearer the cable: turn the sole inward, away from the cable; only the foot turns", view: { d: 3.9, ty: 0.6, az: 1.2, el: 0.32, fix: [0.45, -0.35] } }),
  toe_cable: Object.assign(mToeCable, { name: "Toe pull", tags: ["Shin"], hot: ["snR", "ftR"], props: toeCableProps, note: "The strap over the top of your foot near the toes: pull your toes up towards your shin, the heel on the floor", view: { d: 3.9, ty: 0.4, az: 0.45, el: 0.2, fix: [0.7, 0] } }),
  cable_out: Object.assign(cableTurn(true), { name: "Cable turn-out", tags: ["Back of the shoulder"], hot: ["uaR"], props: cableTurnProps("R"), note: "The hand further from the machine, elbow on the towel at your ribs: turn the forearm outward; only the forearm moves", view: { d: 3.9, ty: 1.1, az: 1.3, el: 0.36, fix: [0.1, -0.45] } }),
  cable_in: Object.assign(cableTurn(false), { name: "Cable turn-in", tags: ["Front of the shoulder"], hot: ["uaL"], props: cableTurnProps("L"), note: "The hand nearer the machine, elbow on the towel at your ribs: turn the forearm in until your hand reaches your stomach", view: { d: 3.9, ty: 1.1, az: 1.3, el: 0.36, fix: [0.1, -0.45] } }),
  thumbs_raise: Object.assign(mThumbsRaise, { name: "Thumbs-up raise", tags: ["Top of the shoulder"], hot: ["uaR", "uaL"], props: bells(-0.06, 0.06), note: "Straight arms up in a V, halfway between ahead and out to the sides, thumbs up, to shoulder height and no higher", view: { d: 4.2, ty: 1.1, az: 1.15, el: 0.2, fix: [0.1, 0] } }),
  nordic: Object.assign(mNordic, { name: "Nordic curl", tags: ["Back of the thighs"], hot: ["thR", "thL"], props: NORDIC, note: "Straight from knees to head: lower as slowly as you can, catch yourself with your hands, push back up", view: { d: 4.2, ty: 0.6, az: 0.3, el: 0.14, fix: [0.35, 0] } }),
  rdl: Object.assign(mRdl, { name: "Romanian deadlift", tags: ["Back of the thighs", "Hips"], hot: ["thR", "thL"], props: (J, q) => barbell(q.bar[0], q.bar[1]), note: "Knees soft, back flat: push your hips back, the bar close to your legs, to about mid-shin; then drive your hips forward", view: { d: 4.6, ty: 0.85, az: 0.5, el: 0.12, fix: [0, 0] } }),
  bulgarian: Object.assign(mBulgarian, { name: "Bulgarian split squat", tags: ["Thighs", "Hips"], hot: ["thR"], props: (J) => BACK_BENCH.concat(bells(-0.06, 0.06)(J)), note: "Back foot up on the bench: drop straight down until the back knee nearly touches the floor, then drive up through the front heel", view: { d: 4.6, ty: 0.8, az: 0.4, el: 0.12, fix: [-0.15, 0] } }),
  landmine_press: Object.assign(mLandPress, { name: "One-arm landmine push press", tags: ["Shoulders", "Legs"], hot: ["uaR", "faR"], props: (J, q) => landBar(mLandPress.A, q.bar), note: "Opposite foot forward: a quick dip of the knees, then drive with the legs and punch the bar up and forward to a straight arm", view: { d: 5.4, ty: 1.0, az: 0.45, el: 0.12, fix: [0.7, 0] } }),
  landmine_rot: Object.assign(mLandRot, { name: "Landmine rotation", tags: ["Trunk", "Hips"], hot: ["waist"], props: (J, q) => landBar(mLandRot.A, q.bar), note: "Arms straight: swing the bar down to one hip by turning your hips and pivoting the back foot, then across to the other", view: { d: 5.6, ty: 0.9, az: 1.0, el: 0.2, fix: [0.7, 0] } }),
  cs_row: Object.assign(mCsRow, { name: "Chest-supported dumbbell row", tags: ["Upper back"], hot: ["chest", "uaR", "uaL"], props: (J) => mCsRow.pad.concat(bells(-0.06, 0.06)(J)), note: "Chest on the bench: row your elbows back towards your hips, squeeze, then lower to a full stretch", view: { d: 4.2, ty: 0.6, az: 0.45, el: 0.16, fix: [0, 0] } }),
  cs_shrug: Object.assign(mCsShrug, { name: "Chest-supported shrug", tags: ["Middle of the traps"], hot: ["chest"], props: (J) => mCsShrug.pad.concat(bells(-0.06, 0.06)(J)), note: "Arms straight the whole time: squeeze your shoulder blades together behind you, hold, then let them spread apart", view: { d: 4.2, ty: 0.65, az: 0.45, el: 0.16, fix: [0, 0] } }),
  dip: Object.assign(mDip, { name: "Weighted dip", tags: ["Chest", "Triceps"], hot: ["chest", "uaR", "uaL"], props: (J) => DIP_BARS.concat(beltOn(J).slice(BAR_HIGH.length)), note: "Lower until your shoulders are level with your elbows, chest slightly forward, then press back up to locked arms", view: { d: 4.8, ty: 1.2, az: 0.55, el: 0.12, fix: [0, 0] } }),
  dip_bw: Object.assign({ dur: mDip.dur, at: mDip.at }, { name: "Dip", tags: ["Chest", "Triceps"], hot: ["chest", "uaR", "uaL"], props: DIP_BARS, note: "Lower until your shoulders are level with your elbows, chest slightly forward, then press back up to locked arms", view: { d: 4.8, ty: 1.2, az: 0.55, el: 0.12, fix: [0, 0] } }),
  lat_raise: Object.assign(mLatRaise, { name: "Dumbbell lateral raise", tags: ["Side of the shoulders"], hot: ["uaR", "uaL"], props: bells(-0.06, 0.06), note: "Out to shoulder height, elbows leading, hands flat with your thumbs level with your little fingers; lower slowly", view: { d: 4.4, ty: 1.1, az: 1.25, el: 0.16, fix: [0, 0] } }),
  tb_shrug: Object.assign(mTbShrug, { name: "Trap bar shrug", tags: ["Top of the traps"], hot: ["neck", "chest"], props: (J, q) => trapBar(q.bar[0], q.bar[1]), note: "Arms straight: shrug your shoulders straight up towards your ears, hold, lower slowly; don't roll them", view: { d: 3.8, ty: 1.15, az: 1.15, el: 0.14, fix: [0.05, 0] } }),
  preacher: Object.assign(mPreacher, { name: "Preacher curl", tags: ["Biceps"], hot: ["uaR", "uaL"], props: preacherProps, note: "Upper arms flat on the pad: two seconds down until your arms are nearly straight, then curl until your forearms are upright", view: { d: 3.6, ty: 0.85, az: 0.6, el: 0.2, fix: [0.2, 0] } }),
  oh_tri: Object.assign(mOhTri, { name: "Overhead cable triceps extension", tags: ["Triceps"], hot: ["uaR", "uaL"], props: ohTriProps, note: "Back to the cable, elbows pointing at the ceiling and still: lower behind your head to a full stretch, then straighten your arms", view: { d: 4.8, ty: 1.15, az: 0.4, el: 0.12, fix: [-0.3, 0] } }),
  side_bend: Object.assign(mSideBend, { name: "Dumbbell side bend", tags: ["Side of the waist"], hot: ["waist"], props: (J) => dumbbell(J, "R", -0.07, 0.07), note: "Bend straight sideways towards the dumbbell as far as you can, then pull back up past upright; no twisting", view: { d: 4.4, ty: 0.95, az: 1.35, el: 0.12, fix: [0, 0.1] } }),
  back_ext: Object.assign(backExt(-35, 2.0), { name: "Back extension", tags: ["Back of the body"], hot: ["waist", "pelvis"], props: BACK_EXT, note: "A straight line from head to heels; from week 5 curl down slowly, then rise back up to the line and no further", view: { d: 4.2, ty: 0.75, az: 0.3, el: 0.12, fix: [0, 0] } }),
  back_hold: Object.assign(backExt(22, 4.0), { name: "The back hold", tags: ["Back of the body"], hot: ["waist", "pelvis"], props: BACK_EXT, note: "Arms crossed: come up to a straight line from head to heels and hold it there", view: { d: 4.2, ty: 0.75, az: 0.3, el: 0.12, fix: [0, 0] } }),
  bench_throw: Object.assign(mBenchThrow, { name: "Bench throw", tags: ["Chest", "Triceps"], hot: ["chest", "uaR", "uaL"], props: benchThrowProps, note: "Lower the bar to the stops, throw it so hard it leaves your hands, catch it with soft elbows", view: { d: 4.4, ty: 0.75, az: 0.6, el: 0.2, fix: [-0.3, 0] } }),
  pull_up: Object.assign(chin(true), { name: "Pull-up", tags: ["Upper back", "Arms"], hot: ["uaR", "uaL", "chest"], props: BAR_HIGH, note: "Palms away, hands just outside shoulder width: from a dead hang until your chin is over the bar, then all the way down", view: { d: 5.0, ty: 1.35, az: 0.6, el: 0.1, fix: [0, 0] } }),
  cable_crunch: Object.assign(mCableCrunch, { name: "Cable crunch", tags: ["Abs"], hot: ["waist"], props: crunchProps, note: "The rope either side of your head: curl your ribs down towards your hips so your back rounds; your hips stay still", view: { d: 4.4, ty: 0.9, az: 0.4, el: 0.12, fix: [0.3, 0] } }),
  dead_bug: Object.assign(mDeadBug, { name: "Dead bug", tags: ["Abs"], hot: ["waist"], note: "Lower back pressed into the floor: slowly lower one arm and the opposite leg to just above the floor, then the other pair", view: { d: 4.2, ty: 0.3, az: 0.55, el: 0.3, fix: [-0.1, 0] } }),
  decline_situp: Object.assign(mDecline, { name: "Weighted decline sit-up", tags: ["Abs"], hot: ["waist"], props: declineProps, note: "A plate on your chest: curl up one bit of your spine at a time until your chest faces your knees, then lower slowly", view: { d: 4.2, ty: 0.55, az: 0.45, el: 0.16, fix: [-0.1, 0] } }),
  hang_raise: Object.assign(mHangRaise, { name: "Hanging leg raise", tags: ["Abs", "Front of the hips"], hot: ["waist"], props: BAR_HIGH, note: "No swinging: lift your legs to hip height or above, curl your hips up towards your ribs at the top, lower slowly", view: { d: 5.0, ty: 1.35, az: 0.5, el: 0.1, fix: [0, 0] } }),
  ab_wheel: Object.assign(mAbWheel, { name: "Ab wheel rollout", tags: ["Abs"], hot: ["waist"], props: wheelProps, note: "On your knees: roll the wheel forward only as far as your lower back stays flat, then pull it back", view: { d: 4.4, ty: 0.35, az: 0.4, el: 0.18, fix: [0.5, 0] } }),
  woodchop_hi: Object.assign(mChopHi, { name: "Cable woodchop, high to low", tags: ["Trunk", "Hips"], hot: ["waist"], props: chopProps(2.02), note: "Arms long: pull down and across to outside your far knee by turning hips and shoulders together, the back foot pivoting", view: { d: 5.0, ty: 1.0, az: 1.25, el: 0.2, fix: [0.1, -0.45] } }),
  woodchop_lo: Object.assign(mChopLo, { name: "Cable woodchop, low to high", tags: ["Trunk", "Hips"], hot: ["waist"], props: chopProps(0.12), note: "Arms long: pull up and across from outside your near knee to above your far shoulder, hips and shoulders turning together", view: { d: 5.0, ty: 1.0, az: 1.25, el: 0.2, fix: [0.1, -0.45] } }),
  mb_drops: Object.assign(mDrops, { name: "Medicine-ball drops", tags: ["Abs"], hot: ["waist"], props: (J, q) => [{ ball: [-0.18, q.b[0], 0], r: 0.1, ink: "prop" }], note: "Let the ball go and breathe out hard as you brace; it lands just above your belly button; catch it on the bounce", view: { d: 3.8, ty: 0.35, az: 0.6, el: 0.26, fix: [-0.1, 0] } }),
  side_neck: Object.assign(mSideNeck, { name: "Side neck raise", tags: ["Side of the neck"], hot: ["neck"], props: NECK_BENCH(-0.62, 0.9), note: "On your side, head off the end: lower your ear slowly towards the floor, then lift it towards the ceiling", view: { d: 3.8, ty: 0.6, az: 0.15, el: 0.14, fix: [-0.1, 0] } }),
  neck_curl: Object.assign(nod(-38, 56, neckLie(false)), { name: "Lying neck curl", tags: ["Front of the neck"], hot: ["neck"], props: neckProps(-0.6, 0.3), note: "Face up, head off the end, the plate on your forehead: let your head go back slowly, then curl your chin to your chest", view: { d: 3.8, ty: 0.55, az: 0.4, el: 0.16, fix: [-0.2, 0] } }),
  neck_ext: Object.assign(nod(-50, 48, neckLie(true)), { name: "Lying neck extension", tags: ["Back of the neck"], hot: ["neck"], props: neckProps(-0.58, 0.95), note: "Face down, head off the end, the plate on the back of your head: chin towards your chest, then lift until you're looking ahead", view: { d: 3.8, ty: 0.55, az: 0.4, el: 0.16, fix: [0.1, 0] } }),
  box_jump: Object.assign(mBoxJump, { fast: 9.5,  name: "Box jump", tags: ["Legs", "Hips"], hot: ["thR", "thL"], props: BOX60, note: "Quick dip, jump onto the box, land softly in a quarter squat, stand up, step down; never jump down", view: { d: 5.6, ty: 1.0, az: 0.35, el: 0.12, fix: [0.4, 0] } }),
  kneel_box: Object.assign(mKneelBox, { fast: 9.5, cut: true,  name: "Kneeling jump into box jump", tags: ["Hips", "Legs"], hot: ["thR", "thL", "pelvis"], props: BOX50, note: "From kneeling, throw your arms forward and snap your hips through onto your feet; straight away, jump onto the box", view: { d: 5.8, ty: 0.95, az: 0.35, el: 0.12, fix: [0.5, 0] } }),
  depth_jump: Object.assign(mDepthJump, { fast: 9.5, cut: true,  name: "Depth jump", tags: ["Legs", "Calves"], hot: ["snR", "snL", "thR", "thL"], props: BOX35, note: "Step off, don't jump off; the instant your feet touch, jump straight up as high as you can", view: { d: 5.8, ty: 1.15, az: 0.3, el: 0.1, fix: [0, 0] } }),
  broad_jump: Object.assign(mBroadJump, { fast: 9.5, cut: true,  name: "Broad jump", tags: ["Hips", "Legs"], hot: ["thR", "thL"], note: "Swing your arms and jump forward off both feet as far as you can; land soft and hold the landing still", view: { d: 6.4, ty: 0.9, az: 0.2, el: 0.12, fix: [0.9, 0] } }),
  tb_jump: Object.assign(mTbJump, { fast: 9.5,  name: "Trap bar jump", tags: ["Legs", "Hips"], hot: ["thR", "thL"], props: (J, q) => trapBar(q.bar[0], q.bar[1]), note: "Dip and jump as high as you can holding the bar, land soft, reset", view: { d: 4.9, ty: 0.95, az: 0.55, el: 0.14, fix: [0.05, 0] } }),
  scoop_throw: Object.assign(mScoop, { fast: 9.5,  name: "Rotational scoop throw", tags: ["Hips", "Trunk"], hot: ["waist", "pelvis"], props: (J, q) => THROW_WALL.concat(ballOf(J, q)), note: "Side-on, the ball low at your back hip: drive off the back foot, turn your hips through and throw it into the wall, arms long", view: { d: 5.6, ty: 1.0, az: 0.2, el: 0.14, fix: [0.6, 0] } }),
  shotput_throw: Object.assign(shotPut(false), { fast: 9.5,  name: "Rotational shot-put throw", tags: ["Hips", "Trunk", "Shoulder"], hot: ["waist", "uaR"], props: (J, q) => THROW_WALL.concat(ballOf(J, q)), note: "Side-on, the ball at your rear shoulder: drive off the back hip and put it into the wall hard and flat", view: { d: 5.6, ty: 1.0, az: 0.2, el: 0.14, fix: [0.6, 0] } }),
  hook_throw: Object.assign(mHookThrow, { fast: 9.5,  name: "Hook throw", tags: ["Hips", "Trunk"], hot: ["waist"], props: (J, q) => THROW_WALL.concat(ballOf(J, q)), note: "The ball at chest height in bent arms: pivot hard off your lead leg and sling it sideways into the wall", view: { d: 5.6, ty: 1.0, az: 0.2, el: 0.14, fix: [0.6, 0] } }),
  chest_pass: Object.assign(mChestPass, { fast: 9.5,  name: "Medicine-ball chest pass", tags: ["Chest", "Arms"], hot: ["chest", "uaR", "uaL"], props: (J, q) => THROW_WALL.concat(ballOf(J, q)), note: "The ball at your chest: throw it hard at the wall with both hands, catch it, repeat", view: { d: 5.2, ty: 1.0, az: 0.3, el: 0.14, fix: [0.7, 0] } }),
  far_throw: Object.assign(shotPut(true), { fast: 9.5, cut: true,  name: "Rotational throw for distance", tags: ["Hips", "Trunk", "Shoulder"], hot: ["waist", "uaR"], props: ballOf, note: "Open floor, the ball at your rear shoulder: drive off the back hip and throw it flat and as far as you can", view: { d: 8.0, ty: 1.0, az: 0.15, el: 0.14, fix: [1.4, 0] } }),
  sled: Object.assign(mSled, { name: "Heavy sled sprint", tags: ["Legs", "Hips"], hot: ["thR", "thL"], props: SLED, note: "Lean into it at about 45 degrees and sprint, driving through your whole foot", view: { d: 5.4, ty: 0.75, tx: 0.45 } }),
  copen_1: Object.assign(copen(1), { name: "Copenhagen lifts", tags: ["Inner thigh"], hot: ["thL"], props: longPad(0.2, 1.0), note: "Top knee on the bench or chair: lift your hips until your body is a straight line, hold 3 seconds, lower until your hip touches down", view: { d: 4.2, ty: 0.4, az: 0.12, el: 0.16, fix: [0.15, 0] } }),
  copen_2: Object.assign(copen(2), { name: "Copenhagen lifts", tags: ["Inner thigh"], hot: ["thL"], props: sidePad(0.84), note: "Top ankle on the bench or chair: lift your hips until your body is a straight line, hold 3 seconds, lower until your hip touches down", view: { d: 4.2, ty: 0.4, az: 0.12, el: 0.16, fix: [0.15, 0] } }),
  copen_3: Object.assign(copen(3), { name: "Copenhagen lifts", tags: ["Inner thigh"], hot: ["thL", "thR"], props: sidePad(0.84), note: "Top ankle on the bench or chair: lift your hips to a straight line and the bottom leg up to touch it; hold 3 seconds", view: { d: 4.2, ty: 0.4, az: 0.12, el: 0.16, fix: [0.15, 0] } }),
  star_1: Object.assign(star(1), { name: "Star side plank", tags: ["Outside of the hip"], hot: ["thL", "pelvis"], note: "From your bottom knee, hips up: lift the top leg straight up about 30 cm, toes forward, hold 3 seconds, lower slowly", view: { d: 4.2, ty: 0.4, az: 0.12, el: 0.16, fix: [0.15, 0] } }),
  star_2: Object.assign(star(2), { name: "Star side plank", tags: ["Outside of the hip"], hot: ["thL", "pelvis"], note: "From your feet, hips up: lift the top leg straight up about 30 cm, toes forward, hold 3 seconds, lower slowly", view: { d: 4.2, ty: 0.4, az: 0.12, el: 0.16, fix: [0.15, 0] } }),
  star_3: Object.assign(star(3), { name: "Star side plank", tags: ["Outside of the hip"], hot: ["thL", "pelvis"], note: "On your straight arm, the top arm to the ceiling: lift the top leg about 30 cm, toes forward, hold 3 seconds", view: { d: 4.6, ty: 0.6, az: 0.12, el: 0.14, fix: [0.2, 0] } }),
  getup_1: Object.assign(getUp(), { name: "Turkish get-up", tags: ["Whole body", "Shoulder"], hot: ["uaR", "faR"], props: shoe, note: "A shoe balanced on your fist: onto the elbow, the hand, hips up, sweep the leg back to kneel, stand; then back down the same way", view: { d: 5.2, ty: 0.8, az: 0.7, el: 0.22, fix: [0, -0.1] } }),
  getup_2: Object.assign(getUp(), { name: "Turkish get-up", tags: ["Whole body", "Shoulder"], hot: ["uaR", "faR"], props: bellUp, note: "The weight points at the ceiling all the way: onto the elbow, the hand, hips up, sweep the leg back to kneel, stand; then back down", view: { d: 5.2, ty: 0.8, az: 0.7, el: 0.22, fix: [0, -0.1] } }),
  ring_support: Object.assign(mRings, { name: "Ring support hold", tags: ["Shoulders", "Arms"], hot: ["uaR", "uaL", "chest"], props: RINGS, note: "Arms locked, the rings still by your hips, shoulders pushed down away from your ears, body straight", view: { d: 5.0, ty: 1.35, az: 0.9, el: 0.1, fix: [0, 0] } }),
  bear_3: Object.assign(quadGait(TIGER), { name: "Low tiger crawl", tags: ["Shoulders", "Trunk", "Thighs"], hot: ["faR", "hdR", "snL", "ftL"], note: "Knees an inch off the floor, hips level with your shoulders, back flat; short steps, nothing sways", view: { d: 3, ty: 0.3, tx: -0.04 } }),
  long_2: Object.assign(mElephant, { name: "Elephant walk", tags: ["Back of the thighs", "Calves", "Shoulders"], hot: ["faR", "hdR", "snR", "ftR"], note: "Legs and arms straight, heels pressing towards the floor; the same-side hand and foot move together, slowly", view: { d: 3.9, ty: 0.42, tx: -0.05 } }),
  crab_2: Object.assign(crabAt(TABLE), { name: "Table crab walk", tags: ["Shoulders", "Hips", "Back of the thighs"], hot: ["faR", "hdR", "snL", "ftL"], note: "Hips lifted level with your knees and shoulders, like a table top, the whole way", view: { d: 3.6, ty: 0.35, tx: 0.02 } }),
  squat_2: Object.assign(mHorse, { name: "Horse walk", tags: ["Thighs", "Hips"], hot: ["thR", "thL"], note: "Feet wide, sat between your knees; swing one foot round in a half circle past the other and set it down wide", view: { d: 4.4, ty: 0.6, tx: 0.05, az: 0.85, el: 0.2 } }),
  squat_3: Object.assign(mDuck, { name: "Duck walk", tags: ["Thighs", "Hips", "Ankles"], hot: ["thR", "thL"], note: "The walk in a deep squat: hips below your knees, heels down as far as they go, chest up", view: { d: 4.0, ty: 0.45, tx: 0.05, az: 0.6, el: 0.18 } }),
  cossack_3: Object.assign(cossack(3), { name: "Cossack squat", tags: ["Hips", "Groin"], hot: ["thR", "thL"], props: goblet, note: "The weight held at your chest: sit all the way down over one leg, the other straight, toes up; pause 3 seconds", view: { d: 4.8, ty: 0.7, az: 1.25, el: 0.2, fix: [0, 0] } }),
  bear_2: Object.assign(mBearAll, { name: "Bear walk, every direction", tags: ["Shoulders", "Wrists", "Trunk"], hot: ["faR", "hdR", "snL", "ftL"], note: "Forward, then backward, then sideways each way; the red hand and foot step together", view: { d: 3.3, ty: 0.33, az: 0.7, el: 0.32 } }),
  crab_3: Object.assign(mCrabTouch, { name: "Crab walk with toe touches", tags: ["Shoulders", "Hips", "Trunk"], hot: ["faR", "hdR", "snL", "ftL"], swap: true, note: "Every third step stop and touch one hand to the opposite foot above you; your hips stay up", view: { d: 3.8, ty: 0.5, tx: -0.05 } }),
  long_3: Object.assign(mWalkOut, { name: "Walk-out and through", tags: ["Shoulders", "Back of the thighs", "Trunk"], hot: ["waist", "chest"], note: "Walk your hands out to one straight line, let your hips sink, push them up high, then walk your feet to your hands", view: { d: 4.4, ty: 0.65, tx: 0.3 } }),
  ape_2: Object.assign(mApe, { name: "Travelling ape", tags: ["Hips", "Shoulders", "Ankles"], hot: ["hdR", "hdL", "faR", "faL"], note: "Both hands down to one side, lean onto them and hop both feet across to land softly beside them", view: { d: 3.6, ty: 0.36, az: 1.2, el: 0.26 } }),
  ape_3: Object.assign(mGorillaWalk, { name: "Gorilla walk", tags: ["Hips", "Shoulders", "Ankles"], hot: ["hdR", "hdL", "faR", "faL"], note: "Reach both hands forward, lean onto them and hop both feet up to land outside your hands", view: { d: 3.7, ty: 0.38, tx: 0.3, az: 0.6, el: 0.24 } }),
  switch_2: Object.assign(mSideKick, { name: "Side kick", tags: ["Shoulders", "Hips", "Trunk"], hot: ["faL", "hdL", "snR", "ftR"], swap: true, note: "Lift one hand and the opposite foot, turn and kick that leg straight out to the side, an inch off the floor", view: { d: 4.1, ty: 0.36, az: 0.5, el: 0.34, fix: [-0.1, 0.1] } }),
  switch_3: Object.assign(mFrontKick, { name: "Front kick", tags: ["Shoulders", "Hips", "Trunk"], hot: ["faL", "hdL", "snR", "ftR"], swap: true, note: "Turn right over as if to the crab and kick the travelling leg straight out in front, heel off the floor, hips low", view: { d: 4.3, ty: 0.36, az: 0.5, el: 0.34, fix: [-0.2, 0.1] } }),
  roll_2: Object.assign(mRollSwitch, { name: "Rolling switch", tags: ["Trunk", "Hips"], hot: ["waist", "chest"], cut: true, note: "Roll back onto your shoulder blades, never your neck, and rock up onto your feet; then again, landing sideways", view: { d: 4.2, ty: 0.4, az: 0.45, el: 0.2, fix: [0, 0] } }),
  roll_3: Object.assign(mSideFall, { name: "Side fall and roll", tags: ["Trunk", "Hips"], hot: ["waist", "chest"], note: "Sit softly onto the outside of one hip and roll back along that side, chin tucked; rock back up the same path", view: { d: 4.4, ty: 0.35, az: 0.6, el: 0.3, fix: [-0.2, 0] } }),
  flow_2: Object.assign(mFlow2, { name: "Flow 2, add the squat", tags: ["Whole body"], hot: [], note: "Flow 1, then hop your feet up to your hands into the deep squat and stand tall; squat, hands down, hop back to the bear", view: { d: 5.6, ty: 0.78, az: 0.66, el: 0.3 } }),
  flow_3: Object.assign(mFlow3, { name: "Flow 3, add the ape", tags: ["Whole body"], hot: [], note: "Four steps of the bear, switch to the crab and back, hop up into the squat, the ape twice each way, hop back to the bear", view: { d: 4.6, ty: 0.36, az: 0.66, el: 0.3 } }),
  child: Object.assign(mChild, { name: "Child's pose, arms long", tags: ["Sides of the back", "Shoulders"], hot: ["chest"], note: "Forward, then both hands walked to each side", view: { d: 3.3, ty: 0.22, az: 0.8, el: 0.4 } }),
};
/* (brief 66) what each move works: the red and the pink on SHOW ME's muscle body (movework.js) */
Object.keys(MOVES).forEach((k) => { MOVES[k].work = WORK[k]; });

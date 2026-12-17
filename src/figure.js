/* ================================================================
   THE FIGURE (brief 52) — the rig behind SHOW ME

   A jointed figure for showing a move: a pelvis and a chest joined by
   a spine that bends, a head, two arms and two legs that reach where
   they're told. Nothing here draws; figure-gl.js does that. A pose is a
   handful of points and directions, in metres, x forward, y up, z to
   the figure's right when it stands facing forward:

     p, c      the middle of the pelvis and of the chest (between the
               shoulders); closer together than the spine is long, and
               the back rounds towards `bow`
     pl, cl    left-to-right across the pelvis and across the chest
     hd, hf    where the head points from the neck, and where it faces
     rh, lh    the wrists;   re, le   which way the elbows point
     rg, lg    [1, 0, 0] for a fist, nothing for an open hand
     rhd, lhd  where the fingers point;  rhn, lhn  the back of the hand
     rf, lf    the ankles;   rk, lk   which way the knees point
     rfd, lfd  ankle to the ball of the foot;  rfn, lfn  the top of it

   Anything left out takes a sensible default. A move is poses joined
   in time (seq), or a function of time (a walk).
   ================================================================ */
export const DIM = { HW: 0.095, SW: 0.19, SP: 0.5, UA: 0.29, FA: 0.26, TH: 0.43, SN: 0.42, NK: 0.16, FT: 0.137, ANK: 0.075 };

export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => { const l = len(a); return l > 1e-9 ? mul(a, 1 / l) : [0, 1, 0]; };
export const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/* v with its part along `axis` taken out; `fb` when nothing is left */
export const orth = (v, axis, fb) => {
  let r = sub(v, mul(axis, dot(v, axis)));
  if (len(r) < 1e-4 && fb) r = sub(fb, mul(axis, dot(fb, axis)));
  if (len(r) < 1e-4) r = Math.abs(axis[1]) < 0.9 ? cross(axis, [0, 1, 0]) : cross(axis, [1, 0, 0]);
  return norm(r);
};
const flat = (v, fb) => { const h = [v[0], 0, v[2]]; return len(h) > 0.2 ? norm(h) : fb || [1, 0, 0]; };

/* the middle joint of a two-bone limb: root R, end T, bones a and b,
   bending towards `pole` */
export function ik(R, T, a, b, pole) {
  const d = sub(T, R), L = Math.max(Math.abs(a - b) + 0.002, Math.min(len(d), a + b - 0.002)), dir = norm(d);
  const p = orth(pole, dir);
  const c = (a * a + L * L - b * b) / (2 * a * L), s = Math.sqrt(Math.max(0, 1 - c * c));
  return add(R, add(mul(dir, a * c), mul(p, a * s)));
}

/* a pose worked out: every joint, and the frames the parts sit in */
export function solve(q) {
  const D = DIM, p = q.p, c = q.c, d = sub(c, p), dl = len(d), dir = norm(d);
  const plz = norm(q.pl || [0, 0, 1]);
  let m = add(p, mul(d, 0.5));
  if (dl < D.SP - 1e-4) {
    const dorsal = mul(cross(dir, orth(plz, dir)), -1);
    m = add(m, mul(orth(q.bow || dorsal, dir, dorsal), Math.sqrt(D.SP * D.SP / 4 - dl * dl / 4)));
  }
  const Yp = norm(sub(m, p)), Yc = norm(sub(c, m));
  const Zp = orth(plz, Yp, [0, 0, 1]), Zc = orth(q.cl || plz, Yc, Zp);
  const Xp = cross(Yp, Zp), Xc = cross(Yc, Zc);
  const Zm = orth(add(Zp, Zc), dir, Zp), Xm = cross(dir, Zm);
  const J = { p, m, c, Xp, Yp, Zp, Xm, Ym: dir, Zm, Xc, Yc, Zc };
  J.neck = add(c, mul(Yc, 0.06));
  J.hd = norm(q.hd || Yc); J.head = add(J.neck, mul(J.hd, D.NK)); J.hf = orth(q.hf || Xc, J.hd, Xc);
  [["R", 1, "r"], ["L", -1, "l"]].forEach(([S, s, k]) => {
    /* sho: both shoulders shrugged, [up towards the ears, back towards the spine, 0] in metres */
    const sh = add(add(c, mul(Zc, D.SW * s)), q.sho ? add(mul(Yc, q.sho[0]), mul(Xc, -q.sho[1])) : [0, 0, 0]), hip = sub(add(p, mul(Zp, D.HW * s)), mul(Yp, 0.03));
    const wr = q[k + "h"] || add(sub(sh, mul(Yc, D.UA + D.FA - 0.03)), add(mul(Zc, 0.05 * s), mul(Xc, 0.04)));
    const el = ik(sh, wr, D.UA, D.FA, q[k + "e"] || add(mul(Yc, -1), add(mul(Zc, 0.4 * s), mul(Xc, -0.3))));
    const fore = norm(sub(wr, el));
    const hx = norm(q[k + "hd"] || fore), hy = orth(q[k + "hn"] || mul(Zc, s), hx, Xc);
    const an = q[k + "f"] || add(sub(hip, mul(Yp, D.TH + D.SN - 0.012)), mul(Zp, 0.02 * s));
    const kn = ik(hip, an, D.TH, D.SN, q[k + "k"] || add(Xp, mul(Zp, 0.15 * s)));
    const shin = norm(sub(an, kn));
    let fx;
    if (q[k + "fd"]) fx = norm(q[k + "fd"]);
    else if (an[1] < 0.11) { const h = flat(Xp, flat(Yp)); fx = norm([h[0] * 0.94, -0.34, h[2] * 0.94]); }
    else fx = norm(add(mul(orth(Xp, shin, Yp), 0.95), mul(shin, 0.3)));
    const fy = orth(q[k + "fn"] || (an[1] < 0.11 ? [0, 1, 0] : mul(shin, -1)), fx, [0, 1, 0]);
    const ball = add(an, mul(fx, D.FT));
    const tx = ball[1] < 0.07 ? flat(fx, fx) : fx, ty = orth(ball[1] < 0.07 ? [0, 1, 0] : fy, tx, [0, 1, 0]);
    J["sh" + S] = sh; J["hp" + S] = hip; J["wr" + S] = wr; J["el" + S] = el; J["an" + S] = an; J["kn" + S] = kn; J["bl" + S] = ball;
    /* rg, lg: the hand closed into a fist, [1, 0, 0] for shut */
    J["g" + S] = q[k + "g"] ? q[k + "g"][0] : 0;
    J["h" + S] = { x: hx, y: hy, z: cross(hx, hy) }; J["f" + S] = { x: fx, y: fy, z: cross(fx, fy) }; J["t" + S] = { x: tx, y: ty, z: cross(tx, ty) };
  });
  return J;
}

/* ---------------- poses in time ---------------- */
const SWAP = { r: "l", l: "r" };
/* the same pose on the other side of the body */
export function mirror(q) {
  const o = {};
  Object.keys(q).forEach((k) => {
    const v = q[k], key = SWAP[k[0]] ? SWAP[k[0]] + k.slice(1) : k;
    o[key] = k === "pl" || k === "cl" ? [-v[0], -v[1], v[2]] : [v[0], v[1], -v[2]];
  });
  return o;
}
/* where a looping move is at clock time t: the time within the lap, how far the floor has run (the laps add up, so the floor
   never jumps back at a restart), and whether the lap is in its second half (a two-sided move shows its other side then) */
export const lapAt = (move, t) => { const n = Math.max(0, Math.floor(t / move.dur)), tl = t - n * move.dur, a = move.travel ? move.travel(tl) : [0, 0], e = move.travel && n ? move.travel(move.dur) : [0, 0];
  return { t: tl, off: [a[0] + n * e[0], a[1] + n * e[1]], second: tl >= move.dur / 2 }; };
export const mix = (a, b, u) => { const o = {}; Object.keys(b).forEach((k) => { o[k] = a[k] ? lerp(a[k], b[k], u) : b[k]; }); return o; };
/* the way a person moves from one position to the next: the minimum-jerk curve (speed rises and falls as a smooth bell, no jolt
   as a move starts or stops) */
const ease = (u) => u * u * u * (10 - 15 * u + 6 * u * u);

/* seq(base, steps): poses joined in time, each step a few seconds to
   the next pose (the last pose with a patch laid over it).
   step: [seconds, patch, { hold, lift: { rh: 0.07 }, lin }]
   The last step should come back to the base, so it loops. */
export function seq(base, steps) {
  const segs = []; let cur = Object.assign({}, base), t = 0;
  steps.forEach(([d, patch, o]) => {
    const nxt = Object.assign({}, cur, patch || {}), op = o || {};
    if (d > 0) { segs.push({ t0: t, d, a: cur, b: nxt, lift: op.lift, lin: op.lin }); t += d; }
    if (op.hold) { segs.push({ t0: t, d: op.hold, a: nxt, b: nxt }); t += op.hold; }
    cur = nxt;
  });
  /* a key first named later stands at that value from the start */
  const keys = {}; segs.forEach((s) => Object.keys(s.b).forEach((k) => { keys[k] = 1; }));
  Object.keys(keys).forEach((k) => { let first = null; segs.forEach((s) => { if (!first && s.b[k]) first = s.b[k]; });
    segs.forEach((s) => { if (!s.a[k]) s.a = Object.assign({}, s.a, { [k]: first }); if (!s.b[k]) s.b = Object.assign({}, s.b, { [k]: first }); }); });
  const raw = (time) => {
    const tt = ((time % t) + t) % t; let s = segs[segs.length - 1];
    for (let i = 0; i < segs.length; i++) if (tt < segs[i].t0 + segs[i].d) { s = segs[i]; break; }
    const u0 = Math.max(0, Math.min(1, (tt - s.t0) / s.d)), u = s.lin ? u0 : ease(u0), q = mix(s.a, s.b, u);
    /* a lift is a hump over the step; a soft one ("soft" beside it) starts and ends with no speed of its own, for a hand that
       swings wide on its way to the floor and must not arrive still moving sideways */
    if (s.lift) Object.keys(s.lift).forEach((k) => { if (k === "soft") return; const h = s.lift[k], w0 = Math.sin(Math.PI * u), w = s.lift.soft ? w0 * w0 : w0; q[k] = add(q[k], typeof h === "number" ? [0, h * w, 0] : mul(h, w)); });
    return q;
  };
  /* a straight-line join ("lin": one position flowing into the next without a stop) starts, ends and turns its corner all at
     once, which a body can't do: round and near those joins the movement is the average over a quarter of a second, so it
     gathers speed, flows through the corner and settles, as a person does */
  const H = 0.06, W = [1, 4, 6, 4, 1], lins = segs.filter((s) => s.lin);
  const at = (time) => {
    if (!lins.length) return raw(time);
    const tt = ((time % t) + t) % t;
    const near = lins.some((s) => [0, t, -t].some((o) => tt + o > s.t0 - 2 * H && tt + o < s.t0 + s.d + 2 * H));
    if (!near) return raw(tt);
    const qs = W.map((w, i) => raw(tt + (i - 2) * H)), o = {};
    Object.keys(qs[2]).forEach((k) => { const v = qs[2][k];
      if (Array.isArray(v)) o[k] = v.map((x, j) => qs.reduce((a, q, i) => a + W[i] * (q[k] ? q[k][j] : x), 0) / 16);
      else if (typeof v === "number") o[k] = qs.reduce((a, q, i) => a + W[i] * (typeof q[k] === "number" ? q[k] : v), 0) / 16;
      else o[k] = v; });
    return o;
  };
  return { dur: t, at, end: cur };
}
/* one side, then the other: the steps, across to the mirrored base, the
   mirrored steps, and back */
const liftMirror = (L) => { const o = {}; Object.keys(L).forEach((k) => { if (k === "soft") { o.soft = L.soft; return; } const key = SWAP[k[0]] ? SWAP[k[0]] + k.slice(1) : k, v = L[k]; o[key] = typeof v === "number" ? v : [v[0], v[1], -v[2]]; }); return o; };
export function both(base, steps, turn) {
  const other = steps.map(([d, patch, o]) => [d, patch ? mirror(patch) : patch, o && o.lift ? Object.assign({}, o, { lift: liftMirror(o.lift) }) : o]);
  return seq(base, steps.concat([[turn || 0.9, mirror(base)]], other, [[turn || 0.9, base]]));
}

/* ---------------- checks, for the tests ---------------- */
/* how far a solved pose is from a body that could do it: bones kept to
   length, nothing through the floor */
export function strain(J) {
  const D = DIM, e = [];
  [["R"], ["L"]].forEach(([S]) => {
    e.push(["arm" + S, len(sub(J["wr" + S], J["el" + S])) - D.FA]); e.push(["leg" + S, len(sub(J["an" + S], J["kn" + S])) - D.SN]);
  });
  const low = Math.min(...["head", "p", "c", "wrR", "wrL", "elR", "elL", "knR", "knL", "anR", "anL", "blR", "blL"].map((k) => J[k][1]));
  return { bones: Math.max(...e.map((x) => Math.abs(x[1]))), low };
}

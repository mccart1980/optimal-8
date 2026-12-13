import { add, sub, mul, dot, cross, len, norm, lerp, solve } from "./figure.js";

/* ================================================================
   THE MUSCLE BODY (brief 66) — what SHOW ME's figure is made of

   The same joints figure.js works out, with the main muscles laid over
   them, each one a set of fibres from where it starts to where it ends,
   over the body underneath (the trunk, the bones of the limbs, the
   head, the hands and feet). Nothing here draws: body-build.js turns
   it into one smooth surface, once, standing; figure-gl.js bends that
   surface to every pose by its bones, thickens a muscle as it
   shortens, and colours the muscles each move works.

   A move says what it works in movework.js, with the names below: a
   muscle's own key ("rf") or its group ("quads"), with R or L on the
   end for one side only ("quadsR").
   ================================================================ */

const orthTo = (v, a, fb) => { const o = sub(v, mul(a, dot(v, a))); return len(o) > 1e-4 ? norm(o) : fb; };
const bez = (a, c, b, t) => add(add(mul(a, (1 - t) * (1 - t)), mul(c, 2 * (1 - t) * t)), mul(b, t * t));
const bezD = (a, c, b, t) => add(mul(sub(c, a), 2 * (1 - t)), mul(sub(b, c), 2 * t));
const smooth = (x) => x * x * (3 - 2 * x);

/* ---------- the trunk, as a surface to lay muscles on ---------- */
/* t: 0 at the hips to 1 at the shoulders; th: 0 the front, +90° the figure's right, 180° the back */
const PROF = [ // t, half-width, front, back
  [0.00, 0.150, 0.085, 0.100], [0.15, 0.145, 0.090, 0.090], [0.35, 0.128, 0.095, 0.080], [0.55, 0.138, 0.104, 0.086],
  [0.72, 0.152, 0.114, 0.094], [0.88, 0.158, 0.110, 0.094], [1.00, 0.146, 0.082, 0.086], [1.06, 0.090, 0.060, 0.070]];
export const prof = (t) => { let i = 0; while (i < PROF.length - 2 && t > PROF[i + 1][0]) i++;
  const a = PROF[i], b = PROF[i + 1], k = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))), s = smooth(k);
  return [a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s, a[3] + (b[3] - a[3]) * s]; };
export function torsoFrame(J, t) {
  const tt = Math.min(1, t), o0 = bez(J.p, J.m, J.c, tt);
  const Y = norm(bezD(J.p, J.m, J.c, Math.max(0.001, Math.min(0.999, tt))));
  const Z = orthTo(lerp(J.Zp, J.Zc, smooth(tt)), Y, J.Zc), X = cross(Y, Z);
  const o = t > 1 ? add(o0, mul(Y, (t - 1) * 0.5)) : o0;
  return { o, X, Y, Z };
}
export function torsoPt(J, t, thDeg, out) {
  const f = torsoFrame(J, t), [W, Df, Db] = prof(t), th = thDeg * Math.PI / 180;
  const c = Math.cos(th), s = Math.sin(th), D = c >= 0 ? Df : Db;
  const sc = Math.sign(c) * Math.pow(Math.abs(c), 0.85), ss = Math.sign(s) * Math.pow(Math.abs(s), 0.85);
  const n = norm(add(mul(f.X, c / D), mul(f.Z, s / W)));
  return { p: add(add(f.o, add(mul(f.X, sc * D), mul(f.Z, ss * W))), mul(n, out || 0)), n };
}
/* a spindle of a muscle (the biceps, a calf): three fibres side by side, apart in the middle */
const spindle = (A, B, n, side, wA, wM, wB, bow) => [-1, 0, 1].map((k) => ({ A: add(A, mul(side, k * wA)), B: add(B, mul(side, k * wB)), n,
  C: add(add(lerp(A, B, 0.5), mul(side, k * wM)), mul(norm(n), bow * (k === 0 ? 1 : 0.55))) }));

/* ---------- which way each limb faces ---------- */
/* The front of the upper arm and of the thigh: the way the limb bends once it is bent past about 15 degrees; when it's straight, the way it faced standing,
   carried round by the shortest turn from a middle reach (forward, a little down and out), so it never flips as the limb goes by. The
   forearm and the shin turn with their upper part by the shortest turn from standing (the elbow and the knee are hinges). */
const toL = (F, v) => [dot(v, F.X), dot(v, F.Y), dot(v, F.Z)];
const toW = (F, v) => add(add(mul(F.X, v[0]), mul(F.Y, v[1])), mul(F.Z, v[2]));
const turn = (a, b, v) => { const c = dot(a, b), k = cross(a, b); return add(add(mul(v, c), cross(k, v)), mul(k, dot(k, v) / Math.max(1e-6, 1 + c))); };
const ramp = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const fr3 = (X, Y) => { const y = norm(Y), x = orthTo(X, y, orthTo([1, 0, 0], y, [0, 0, 1])); return { X: x, Y: y, Z: cross(x, y) }; };
let LIMB0 = null;
function limbRest() {
  if (LIMB0) return LIMB0;
  const J = solve(REST_POSE), Fc = { X: J.Xc, Y: J.Yc, Z: J.Zc }, Fp = { X: J.Xp, Y: J.Yp, Z: J.Zp }, o = {};
  [["R", 1], ["L", -1]].forEach(([S, s]) => {
    const ua = norm(sub(J["el" + S], J["sh" + S])), fa = norm(sub(J["wr" + S], J["el" + S])), th = norm(sub(J["kn" + S], J["hp" + S])), sn = norm(sub(J["an" + S], J["kn" + S]));
    const Fua = fr3(J.Xc, ua), Fth = fr3(J.Xp, th), un = norm([0.55, -0.35, 0.75 * s]), tn = norm([0.45, -0.85, 0.2 * s]);
    o[S] = { un, xn: turn(toL(Fc, ua), un, toL(Fc, Fua.X)), fa0: toL(Fua, fa), xfa: toL(Fua, fr3(Fua.X, fa).X),
      tn, xt: turn(toL(Fp, th), tn, toL(Fp, Fth.X)), sn0: toL(Fth, sn), xsn: toL(Fth, fr3(Fth.X, sn).X) };
  });
  return (LIMB0 = o);
}
export function limbs(J) {
  const R = limbRest(), Fc = { X: J.Xc, Y: J.Yc, Z: J.Zc }, Fp = { X: J.Xp, Y: J.Yp, Z: J.Zp }, o = {};
  ["R", "L"].forEach((S) => { const r = R[S];
    const ua = norm(sub(J["el" + S], J["sh" + S])), fa = norm(sub(J["wr" + S], J["el" + S])), th = norm(sub(J["kn" + S], J["hp" + S])), sn = norm(sub(J["an" + S], J["kn" + S]));
    const bend = sub(fa, mul(ua, dot(fa, ua))), wa = len(bend) > 0.02 ? ramp(0.985, 0.88, dot(fa, ua)) : 0, xa = toW(Fc, turn(r.un, toL(Fc, ua), r.xn));
    const ua3 = fr3(wa > 0 ? add(mul(xa, 1 - wa), mul(norm(bend), wa)) : xa, ua);
    const fa3 = fr3(toW(ua3, turn(r.fa0, toL(ua3, fa), r.xfa)), fa);
    const knee = mul(sub(sn, mul(th, dot(sn, th))), -1), wk = len(knee) > 0.02 ? ramp(0.985, 0.88, dot(sn, th)) : 0, xt = toW(Fp, turn(r.tn, toL(Fp, th), r.xt));
    const th3 = fr3(wk > 0 ? add(mul(xt, 1 - wk), mul(norm(knee), wk)) : xt, th);
    const sn3 = fr3(toW(th3, turn(r.sn0, toL(th3, sn), r.xsn)), sn);
    o["ua" + S] = ua3; o["fa" + S] = fa3; o["th" + S] = th3; o["sn" + S] = sn3; });
  return o;
}

/* ---------- the groups a move can name ---------- */
export const GROUP = {
  pec: "chest", delF: "frontDelt", delS: "sideDelt", delB: "rearDelt", bi: "biceps", tri: "triceps", fl: "forearms", ex: "forearms", br: "forearms",
  lat: "lats", trapU: "upperTraps", trap: "traps", cuff: "cuff", ser: "serratus", obl: "obliques", abs: "abs", erec: "erectors", scm: "neck", spl: "neck",
  glu: "glutes", gmed: "gmed", rf: "quads", vl: "quads", vm: "quads", bf: "hamstrings", st: "hamstrings", add: "adductors",
  gaO: "calves", gaI: "calves", sol: "calves", tib: "shins", per: "peroneals",
};
/* the pale parts, coloured when a move works them */
export const PARTS = ["handR", "handL", "footR", "footL", "head", "deep"];
export const PART_GROUP = { handR: "hands", handL: "hands", footR: "feet", footL: "feet" };

/* ---------- the body for a pose ---------- */
/* → { muscles: [{ key, group, side, cv: [{ A, C, B, n }], T, ta, tb, bands }],
       core: [{ k: "torso", sl } | { k: "t", A, B, rA, rB, part } | { k: "b", C, X, Y, Z, r: [x, y, z], part }] }
   The muscles come in the same order for every pose: a muscle's place in the list is its number. */
export function body(J, lean) {
  /* lean: the muscles alone, for a frame of a move (the body under them moves by its bones) */
  const muscles = [], core = [];
  const M = (key, side, paths, o) => {
    const cv = paths.map((q) => { const n = norm(q.n); return { A: q.A, B: q.B, C: q.C || add(lerp(q.A, q.B, 0.5), mul(n, o.bow == null ? 0.02 : o.bow)), n }; });
    muscles.push({ key, group: GROUP[key], side, cv, T: o.t, ta: o.ta == null ? 0.06 : o.ta, tb: o.tb == null ? 0.12 : o.tb, bands: o.bands || [] });
  };
  const tube = (A, B, rA, rB, part) => { if (!lean) core.push({ k: "t", A, B, rA, rB, part }); };
  const blob = (C, X, Y, Z, rx, ry, rz, part) => { if (!lean) core.push({ k: "b", C, X: norm(X), Y: norm(Y), Z: norm(Z), r: [rx, ry, rz], part }); };
  if (!lean) { const sl = []; for (let i = 0; i <= 54; i++) { const t = -0.02 + 1.08 * i / 54, f = torsoFrame(J, t); sl.push({ t, o: f.o, X: f.X, Y: f.Y, Z: f.Z, w: prof(t) }); }
    core.push({ k: "torso", sl }); }
  const Tp = (t, th, out) => torsoPt(J, t, th, out == null ? 0.003 : out).p, Tn = (t, th) => torsoPt(J, t, th, 0).n;
  const side3 = cross(J.hd, J.hf), LB = limbs(J);

  /* the head and neck */
  tube(add(J.c, mul(J.Yc, 0.02)), add(J.neck, mul(J.hd, 0.05)), 0.055, 0.05, "deep");
  blob(add(J.head, mul(J.hd, 0.035)), J.hf, J.hd, side3, 0.076, 0.09, 0.066, "head");
  blob(add(add(J.head, mul(J.hd, -0.045)), mul(J.hf, 0.03)), J.hf, J.hd, side3, 0.05, 0.045, 0.055, "head");
  blob(add(J.head, mul(J.hf, 0.075)), J.hf, J.hd, side3, 0.012, 0.022, 0.012, "head");

  /* the abs: a sheet each side of the middle, crossed by its tendon lines */
  [["R", 1], ["L", -1]].forEach(([S, s]) => M("abs", S, [0.5, 4.5, 8.5, 12.5].map((th) => ({ A: Tp(0.68, s * th, 0.004), B: Tp(0.03, s * th * 0.8, 0.004), n: Tn(0.35, s * th) })),
    { t: 0.016, bow: 0.012, ta: 0.03, tb: 0.06, bands: [0.25, 0.46, 0.66] }));

  [["R", 1], ["L", -1]].forEach(([S, s]) => {
    const sh = J["sh" + S], el = J["el" + S], wr = J["wr" + S], hp = J["hp" + S], kn = J["kn" + S], an = J["an" + S], bl = J["bl" + S], H = J["h" + S], Ft = J["f" + S];
    const ua = norm(sub(el, sh)), fa = norm(sub(wr, el));
    const ant = LB["ua" + S].X, out = mul(LB["ua" + S].Z, -s), fold = ant;
    const UA = (v, dir, o) => add(lerp(sh, el, v), mul(dir, (0.04 - 0.008 * v) + (o || 0)));
    const palmIn = mul(H.y, -1), faSide = orthTo(H.z, fa, out);
    tube(sh, el, 0.04, 0.032, "deep"); tube(el, wr, 0.033, 0.021, "deep");
    const ta = norm(sub(kn, hp)), sa = norm(sub(an, kn));
    const post = mul(LB["th" + S].X, -1), lat = mul(LB["th" + S].Z, -s), calfB = mul(LB["sn" + S].X, -1), latS = mul(LB["sn" + S].Z, -s);
    tube(hp, kn, 0.064, 0.044, "deep"); tube(kn, an, 0.044, 0.027, "deep");
    /* the hand: the palm, four fingers and the thumb; the foot */
    blob(add(wr, mul(H.x, 0.04)), H.x, H.y, H.z, 0.045, 0.016, 0.04, "hand" + S);
    [-0.027, -0.009, 0.009, 0.027].forEach((z, i) => { const b0 = add(add(wr, mul(H.x, 0.075)), mul(H.z, z)); tube(b0, add(b0, add(mul(H.x, 0.075 - Math.abs(i - 1.5) * 0.01), mul(H.y, -0.012))), 0.0095, 0.008, "hand" + S); });
    { const t0 = add(add(wr, mul(H.x, 0.02)), mul(H.z, s * 0.04)); tube(t0, add(t0, add(mul(H.x, 0.05), mul(H.z, s * 0.02))), 0.011, 0.009, "hand" + S); }
    blob(lerp(an, add(bl, mul(Ft.x, 0.03)), 0.45), Ft.x, Ft.y, Ft.z, 0.1, 0.03, 0.038, "foot" + S);

    /* THE CHEST: a fan from the collarbone and the breastbone into the front of the arm */
    const pecIn = add(UA(0.17, ant, -0.006), mul(out, -0.012));
    const pecO = [add(add(J.c, mul(J.Xc, 0.07)), add(mul(J.Zc, s * 0.115), mul(J.Yc, 0.01))), add(add(J.c, mul(J.Xc, 0.077)), add(mul(J.Zc, s * 0.065), mul(J.Yc, 0.005))),
      Tp(0.95, s * 6), Tp(0.87, s * 5), Tp(0.79, s * 5), Tp(0.71, s * 6), Tp(0.64, s * 9)];
    M("pec", S, pecO.map((A, i) => ({ A, B: add(pecIn, mul(ua, -0.01 + 0.006 * i)), n: add(Tn(0.8, s * 32), mul(J.Yc, 0.15 - 0.06 * i)) })), { t: 0.02, bow: 0.014, ta: 0.03, tb: 0.15 });
    /* THE SHOULDER: front, side and back, over the joint into the arm */
    const delIns = add(UA(0.45, out, -0.004), mul(ant, 0.004));
    const over = (dir) => add(sh, mul(norm(dir), 0.06));
    const delt = (key, origins, dir) => M(key, S, origins.map((A) => ({ A, B: delIns, n: dir, C: add(lerp(over(dir), lerp(A, delIns, 0.5), 0.3), mul(norm(dir), 0.012)) })), { t: 0.02, ta: 0.04, tb: 0.2 });
    const cl = (x, z) => add(add(J.c, mul(J.Xc, x)), add(mul(J.Zc, s * z), mul(J.Yc, 0.025)));
    delt("delF", [cl(0.06, 0.12), cl(0.045, 0.15), cl(0.03, 0.17)], add(J.Xc, mul(J.Zc, s * 0.8)));
    delt("delS", [cl(0.02, 0.185), cl(-0.005, 0.195), cl(-0.025, 0.185)], add(mul(J.Zc, s), mul(J.Yc, 0.3)));
    delt("delB", [cl(-0.04, 0.17), cl(-0.06, 0.15), cl(-0.075, 0.12)], add(mul(J.Xc, -1), mul(J.Zc, s * 0.8)));
    /* BICEPS AND TRICEPS */
    const below = add(el, mul(fa, 0.035));
    M("bi", S, spindle(UA(0.1, ant, -0.008), add(below, mul(fold, 0.016)), ant, out, 0.012, 0.024, 0.006, 0.026), { t: 0.026, ta: 0.14, tb: 0.2 });
    const olec = add(el, mul(fold, -0.028));
    M("tri", S, spindle(UA(0.05, mul(ant, -1), -0.006), olec, mul(fold, -1), out, 0.018, 0.03, 0.008, 0.026), { t: 0.028, ta: 0.05, tb: 0.3 });
    /* THE FOREARM: the gripping side, the back of it, the thumb side */
    const medE = add(el, mul(out, -0.026)), latE = add(el, mul(out, 0.026));
    M("fl", S, spindle(add(medE, mul(palmIn, 0.008)), add(wr, mul(palmIn, 0.012)), palmIn, faSide, 0.01, 0.02, 0.012, 0.014), { t: 0.016, ta: 0.05, tb: 0.45 });
    M("ex", S, spindle(add(latE, mul(H.y, 0.008)), add(wr, mul(H.y, 0.011)), H.y, faSide, 0.01, 0.018, 0.012, 0.012), { t: 0.014, ta: 0.05, tb: 0.45 });
    M("br", S, spindle(add(UA(0.7, out, -0.004), mul(ant, 0.008)), add(wr, mul(faSide, 0.02)), add(out, ant), ua, 0.006, 0.012, 0.004, 0.016), { t: 0.016, ta: 0.04, tb: 0.5 });

    /* THE BACK: the lats from the spine round the side into the arm */
    const latIns = add(UA(0.13, mul(ant, -0.5), -0.006), mul(out, -0.012));
    M("lat", S, [[0.14, 177], [0.28, 174], [0.42, 169], [0.56, 163], [0.68, 157], [0.78, 150]].map(([t, th]) => ({ A: Tp(t, s * th), B: latIns,
      C: Tp(Math.min(0.86, t + 0.22), s * 118, 0.02 + 0.03 * (0.8 - t)), n: Tn(t + 0.12, s * 120) })), { t: 0.013, ta: 0.04, tb: 0.15 });
    /* THE TRAPS: the top from the skull and the neck to the shoulder; the middle and lower from the spine to the shoulder blade */
    const acr = add(add(sh, mul(J.Yc, 0.035)), mul(J.Xc, -0.025));
    const skull = add(add(J.head, mul(J.hf, -0.05)), mul(J.hd, -0.05));
    const t97 = { A: Tp(0.97, s * 179), B: add(add(J.c, mul(J.Xc, -0.08)), mul(J.Zc, s * 0.13)), n: Tn(0.97, s * 172) };
    /* the top of the traps hugs the side of the neck on its way down to the shoulder */
    M("trapU", S, [
      { A: add(skull, mul(J.Zc, s * 0.012)), B: acr, C: add(J.neck, add(mul(J.Zc, s * 0.05), add(mul(J.Xc, -0.045), mul(J.Yc, -0.01)))), n: add(J.Yc, mul(J.Xc, -0.5)) },
      { A: add(J.neck, add(mul(J.Xc, -0.05), mul(J.Zc, s * 0.01))), B: add(acr, mul(J.Zc, -s * 0.03)), C: add(J.neck, add(mul(J.Zc, s * 0.08), add(mul(J.Xc, -0.05), mul(J.Yc, -0.025)))), n: add(J.Yc, mul(J.Xc, -1)) }, t97], { t: 0.013, bow: 0.012, ta: 0.06, tb: 0.1 });
    M("trap", S, [t97,
      { A: Tp(0.86, s * 179), B: add(add(J.c, mul(J.Xc, -0.088)), mul(J.Zc, s * 0.1)), n: Tn(0.86, s * 172) },
      { A: Tp(0.74, s * 179), B: add(add(J.c, mul(J.Xc, -0.092)), mul(J.Zc, s * 0.075)), n: Tn(0.74, s * 172) },
      { A: Tp(0.62, s * 179), B: add(add(J.c, mul(J.Xc, -0.094)), mul(J.Zc, s * 0.06)), n: Tn(0.62, s * 172) }], { t: 0.013, bow: 0.012, ta: 0.06, tb: 0.1 });
    /* the shoulder blade's own muscles, from its inner edge to the back of the arm */
    const cuffIns = add(add(sh, mul(J.Xc, -0.035)), mul(J.Yc, 0.004));
    M("cuff", S, [[0.92, 172], [0.84, 170], [0.76, 166], [0.7, 160]].map(([t, th]) => ({ A: Tp(t, s * th), B: cuffIns, n: Tn(0.85, s * 155) })), { t: 0.014, bow: 0.012, ta: 0.05, tb: 0.25 });
    /* THE SIDE: the serratus fingers and the obliques */
    [0.56, 0.64, 0.72, 0.8].forEach((t) => M("ser", S, [{ A: Tp(t, s * 58), B: Tp(0.86, s * 100, 0.008), n: Tn(t, s * 75) }, { A: Tp(t + 0.035, s * 60), B: Tp(0.88, s * 102, 0.008), n: Tn(t, s * 75) }], { t: 0.008, bow: 0.008, ta: 0.06, tb: 0.06 }));
    M("obl", S, [[0.62, 80, 0.32, 24], [0.52, 88, 0.24, 26], [0.42, 93, 0.16, 28], [0.32, 97, 0.08, 34], [0.22, 100, 0.02, 44]].map(([t0, h0, t1, h1]) => ({ A: Tp(t0, s * h0), B: Tp(t1, s * h1), n: Tn((t0 + t1) / 2, s * ((h0 + h1) / 2)) })),
      { t: 0.012, bow: 0.01, ta: 0.04, tb: 0.16 });
    /* THE SPINE: the long muscles either side of it, from the pelvis up the back */
    M("erec", S, [168, 161, 154].map((th) => ({ A: Tp(0.0, s * th), B: Tp(0.86, s * (th + 4)), n: Tn(0.4, s * th) })), { t: 0.02, bow: 0.01, ta: 0.06, tb: 0.2 });
    /* THE NECK: the front strap, and the back of the neck under the traps */
    M("scm", S, spindle(add(add(J.head, mul(J.hd, -0.04)), add(mul(side3, s * 0.045), mul(J.hf, -0.01))), Tp(1.0, s * 6, 0.01), add(J.Xc, mul(J.Zc, s * 0.5)), J.Yc, 0.006, 0.01, 0.005, 0.006), { t: 0.012, ta: 0.08, tb: 0.12 });
    M("spl", S, spindle(add(skull, mul(side3, s * 0.025)), Tp(0.95, s * 172, 0), add(mul(J.hf, -1), mul(side3, s * 0.3)), side3, 0.008, 0.012, 0.008, 0.01), { t: 0.014, ta: 0.08, tb: 0.15 });

    /* THE HIPS: the glutes from the back of the pelvis into the thigh, the side of the hip */
    const gIns = add(add(lerp(hp, kn, 0.2), mul(post, 0.025)), mul(lat, 0.045));
    M("glu", S, [[0.2, 168], [0.14, 156], [0.08, 145], [0.02, 134], [-0.02, 124]].map(([t, th]) => ({ A: Tp(t, s * th, 0.004), B: gIns, n: add(Tn(t, s * th), mul(post, 0.6)) })), { t: 0.034, bow: 0.03, ta: 0.04, tb: 0.15 });
    M("gmed", S, [[0.22, 112], [0.24, 100], [0.22, 88]].map(([t, th]) => ({ A: Tp(t, s * th), B: add(hp, mul(lat, 0.07)), n: Tn(0.15, s * 100) })), { t: 0.016, bow: 0.02, ta: 0.04, tb: 0.15 });
    /* THE THIGH: the four at the front, the hamstrings behind, the inner thigh */
    const front = mul(post, -1), TH = (v, dir, o) => add(lerp(hp, kn, v), mul(dir, (0.062 - 0.018 * v) + (o || 0)));
    const pat = add(add(kn, mul(front, 0.035)), mul(ta, -0.015));
    M("rf", S, spindle(add(J.p, add(mul(J.Xp, 0.07), mul(J.Zp, s * 0.085))), pat, front, lat, 0.008, 0.022, 0.012, 0.05), { t: 0.026, ta: 0.06, tb: 0.14 });
    M("vl", S, spindle(TH(0.1, lat, -0.006), add(pat, mul(lat, 0.024)), add(lat, mul(front, 0.4)), front, 0.016, 0.03, 0.01, 0.04), { t: 0.03, ta: 0.05, tb: 0.12 });
    M("vm", S, spindle(TH(0.42, mul(lat, -1), -0.006), add(pat, mul(lat, -0.022)), add(mul(lat, -1), front), front, 0.014, 0.026, 0.01, 0.03), { t: 0.03, ta: 0.05, tb: 0.1 });
    const isch = add(J.p, add(mul(J.Xp, -0.05), add(mul(J.Zp, s * 0.055), mul(J.Yp, -0.05))));
    M("bf", S, spindle(isch, add(add(kn, mul(post, 0.02)), add(mul(lat, 0.035), mul(sa, 0.04))), add(post, mul(lat, 0.4)), lat, 0.01, 0.022, 0.006, 0.045), { t: 0.026, ta: 0.08, tb: 0.2 });
    M("st", S, spindle(add(isch, mul(J.Zp, -s * 0.014)), add(add(kn, mul(post, 0.02)), add(mul(lat, -0.035), mul(sa, 0.045))), add(post, mul(lat, -0.4)), lat, 0.01, 0.02, 0.006, 0.045), { t: 0.024, ta: 0.08, tb: 0.24 });
    const pub = add(J.p, add(mul(J.Xp, 0.05), add(mul(J.Zp, s * 0.03), mul(J.Yp, -0.06))));
    M("add", S, [0.25, 0.45, 0.65, 0.82].map((v) => ({ A: pub, B: TH(v, mul(lat, -1), -0.01), n: add(mul(lat, -1), mul(front, 0.3)) })), { t: 0.022, bow: 0.03, ta: 0.06, tb: 0.1 });
    /* THE LOWER LEG: the calf's two heads and the soleus into the Achilles, the shin's front, the outside of it */
    const heel = add(add(an, mul(calfB, 0.035)), mul(sa, 0.02));
    [[0.024, "gaO"], [-0.024, "gaI"]].forEach(([d, key]) => M(key, S, spindle(add(add(kn, mul(post, 0.028)), add(mul(latS, d), mul(ta, -0.04))), add(heel, mul(latS, d * 0.15)), add(calfB, mul(latS, d * 12)), latS, 0.01, 0.017, 0.004, 0.036), { t: 0.026, ta: 0.05, tb: 0.45 }));
    M("sol", S, spindle(add(add(kn, mul(calfB, 0.012)), mul(sa, 0.1)), heel, calfB, latS, 0.02, 0.03, 0.006, 0.016), { t: 0.013, ta: 0.05, tb: 0.35 });
    M("tib", S, spindle(add(add(kn, mul(calfB, -0.028)), add(mul(latS, 0.018), mul(sa, 0.05))), add(add(an, mul(calfB, -0.032)), mul(Ft.x, 0.05)), add(mul(calfB, -1), mul(latS, 0.4)), latS, 0.008, 0.014, 0.004, 0.012), { t: 0.016, ta: 0.04, tb: 0.38 });
    M("per", S, spindle(add(add(kn, mul(latS, 0.042)), mul(sa, 0.06)), add(add(an, mul(latS, 0.03)), add(mul(calfB, 0.01), mul(sa, -0.02))), latS, calfB, 0.006, 0.01, 0.004, 0.01), { t: 0.012, ta: 0.05, tb: 0.45 });
  });
  return { muscles, core };
}

/* how long each muscle is in a pose: the mean of its fibres */
export function lengths(J, B) {
  const ms = (B || body(J)).muscles, out = new Float32Array(ms.length);
  ms.forEach((m, i) => { let L = 0; m.cv.forEach((c) => { let prev = c.A; for (let k = 1; k <= 8; k++) { const q = bez(c.A, c.C, c.B, k / 8); L += len(sub(q, prev)); prev = q; } }); out[i] = L / m.cv.length; });
  return out;
}

/* ---------- the pose the body is built in ---------- */
/* standing tall, arms a little out from the sides with the palms in, feet a little apart, so that no part touches another */
const RS = Math.sin(0.5), RC = Math.cos(0.5);
export const REST_POSE = { p: [0, 0.943, 0], c: [0, 1.443, 0],
  rh: [0.02, 1.443 - 0.03 - 0.53 * RC, 0.19 + 0.53 * RS], rhd: [0.06, -RC, RS], rhn: [0, RS, RC], re: [-1, 0, 0.2],
  lh: [0.02, 1.443 - 0.03 - 0.53 * RC, -(0.19 + 0.53 * RS)], lhd: [0.06, -RC, -RS], lhn: [0, RS, -RC], le: [-1, 0, -0.2],
  rf: [0, 0.075, 0.15], lf: [0, 0.075, -0.15] };
export const restJ = () => solve(REST_POSE);

/* ---------- the bones the surface bends by ---------- */
/* 16 bones: the pelvis, the waist, the chest, the head, then for each side the upper arm, the forearm, the hand, the thigh, the shin and the foot.
   Each is a frame (o, X, Y, Z) that turns and moves with its part; a limb's is limbs(J)'s, so it never flips over. */
export const BONES = ["pelvis", "waist", "chest", "head", "uaR", "faR", "hdR", "thR", "snR", "ftR", "uaL", "faL", "hdL", "thL", "snL", "ftL"];
const frame = (o, X, Y) => { const y = norm(Y), x = orthTo(X, y, orthTo([1, 0, 0], y, [0, 0, 1])); return { o, X: x, Y: y, Z: cross(x, y) }; };
export function bones(J) {
  const out = [frame(J.p, J.Xp, J.Yp), frame(J.m, J.Xm, J.Ym), frame(J.c, J.Xc, J.Yc), frame(J.neck, J.hf, J.hd)];
  const LB = limbs(J), at = (o, f) => ({ o, X: f.X, Y: f.Y, Z: f.Z });
  ["R", "L"].forEach((S) => { const H = J["h" + S], F = J["f" + S];
    out.push(at(J["sh" + S], LB["ua" + S]), at(J["el" + S], LB["fa" + S]), frame(J["wr" + S], H.y, H.x), at(J["hp" + S], LB["th" + S]), at(J["kn" + S], LB["sn" + S]), frame(J["an" + S], F.y, F.x));
  });
  return out;
}
/* where each bone is, as a line with a thickness, for sharing the surface out between them */
export function boneSegs(J) {
  const s = [[sub(J.p, mul(J.Yp, 0.06)), lerp(J.p, J.m, 0.5), 0.12], [lerp(J.p, J.m, 0.5), lerp(J.m, J.c, 0.5), 0.11], [lerp(J.m, J.c, 0.5), J.neck, 0.12], [J.neck, add(J.head, mul(J.hd, 0.06)), 0.07]];
  ["R", "L"].forEach((S) => { const H = J["h" + S];
    s.push([J["sh" + S], J["el" + S], 0.035], [J["el" + S], J["wr" + S], 0.026], [J["wr" + S], add(J["wr" + S], mul(H.x, 0.11)), 0.02],
      [J["hp" + S], J["kn" + S], 0.055], [J["kn" + S], J["an" + S], 0.035], [J["an" + S], add(J["bl" + S], mul(J["f" + S].x, 0.04)), 0.028]); });
  return s;
}

/* ---------- what a move works ---------- */
/* tokens: ["quads", "gluR", "handsL"] → for each muscle, then each pale part: 2 worked, 1 helping, 0 not */
export function workOf(B, main, also) {
  const ms = B.muscles, n = ms.length + PARTS.length, out = new Float32Array(n);
  const hit = (tok, key, group, side) => { const sd = /.(R|L)$/.test(tok) ? tok.slice(-1) : "", name = sd ? tok.slice(0, -1) : tok;
    return (name === key || name === group) && (!sd || sd === side); };
  const mark = (list, v) => (list || []).forEach((tok) => {
    ms.forEach((m, i) => { if (hit(tok, m.key, m.group, m.side)) out[i] = Math.max(out[i], v); });
    PARTS.forEach((p, j) => { const g = PART_GROUP[p]; if (g && hit(tok, p.slice(0, -1), g, p.slice(-1))) out[ms.length + j] = Math.max(out[ms.length + j], v); });
  });
  mark(also, 1); mark(main, 2);
  return out;
}
/* every name a move may use */
export function workNames(B) {
  const set = {}; B.muscles.forEach((m) => { set[m.key] = 1; set[m.group] = 1; }); Object.values(PART_GROUP).forEach((g) => { set[g] = 1; }); set.hand = 1; set.foot = 1;
  return set;
}

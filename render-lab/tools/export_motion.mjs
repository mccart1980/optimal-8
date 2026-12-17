/* ================================================================
   STUDIO RENDER LAB — the motion exporter

   Runs the app's own movement code (src/moves.js, src/figure.js) for
   each exercise asked for, and writes what Blender needs to film it:

   - every frame of one repetition at 30 frames a second, timed exactly
     as the app times it, the last frame running straight into the first;
   - the body's joints and the frames its parts sit in, solved again for
     the athlete's own proportions (render-lab/assets/athlete.json):
     hands, feet and pelvis keep the app's contacts with the bar, the
     floor and the bench; the arms and the trunk keep their shape at the
     athlete's lengths; whatever the hands hold moves with them;
   - the equipment, as the app draws it (boxes, tubes, cones, balls);
   - the muscles the exercise works, red and pink, from src/movework.js;
   - the camera's direction from the exercise's own view in the app.

   node render-lab/tools/export_motion.mjs <out dir> <id> [<id> ...]
   ================================================================ */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.resolve(here, "../../src");
const athlete = JSON.parse(fs.readFileSync(path.resolve(here, "../assets/athlete.json"), "utf8"));
const FIG = await import(path.join(src, "figure.js"));
const { DIM, solve, add, sub, mul, len, norm, dot, cross } = FIG;
const { MOVES } = await import(path.join(src, "moves.js"));
const { WORK } = await import(path.join(src, "movework.js"));
const ANA = await import(path.join(src, "anatomy.js"));

const FPS = Number(process.env.LAB_FPS || 30);          /* frames a second: 30, or 60 (batch.json "fps") */
const APP = Object.assign({}, DIM);
const ATH = athlete.dims;
const withDims = (D, f) => { const keep = Object.assign({}, DIM); Object.assign(DIM, D); try { return f(); } finally { Object.assign(DIM, keep); } };

/* the keys of a pose that are the body's own; anything else (a bar, a ball) is equipment */
const BODY_KEYS = new Set(["p", "c", "pl", "cl", "bow", "hd", "hf", "sho", "rh", "lh", "re", "le", "rhd", "lhd", "rhn", "lhn", "rg", "lg",
  "rf", "lf", "rk", "lk", "rfd", "lfd", "rfn", "lfn"]);

/* the app's pose, made for the athlete: same pelvis, the trunk along the same line at the athlete's length, the hands where they
   sit relative to the shoulders at the athlete's arm length, the soles where the app's soles are */
function retarget(q, J, held, st) {
  const o = Object.assign({}, q);
  const kSp = ATH.SP / APP.SP, kArm = (ATH.UA + ATH.FA) / (APP.UA + APP.FA);
  /* settle (tools/settle.py): the trunk lifted onto what it lies on, a held bar moved clear of the body, each sole on the ground */
  const lift = st ? st.body : [0, 0, 0], clear = st ? st.held : [0, 0, 0], feet = st ? st.feet : [0, 0], chest = st && st.chest ? st.chest : [0, 0, 0];
  const hang = !!(st && st.hang);           /* hanging from a fixed bar: the feet go wherever the body goes */
  const reach = st && st.reach ? st.reach : 0;  /* hanging: the hands reach this far forward of the app's (the body hangs further back) */
  o.p = add(q.p, lift);
  o.c = add(add(add(q.p, mul(sub(q.c, q.p), kSp)), lift), chest);
  /* a hand the app has down on the floor (or on a box, or on a wheel on the floor) stays at that height: he is on his hands, not
     hanging over them. His arms are shorter than the app figure's, so the shoulder over a hand that holds him up comes down to
     keep the arm's shape (the arm's triangle is scaled about the hand, not about the shoulder), and the chest goes with it */
  const sup = st && st.sup ? st.sup : { R: [0, 0], L: [0, 0] };       /* [on the floor 0..1, holding the trunk up 0..1] */
  const softReach = !!(st && st.soft);
  const grip = st && st.grip ? st.grip : { R: null, L: null };        /* closed on a post: { off: where his hand sits less where the app's does, w: how firmly } */
  /* an arm that holds him up is straight unless the app bends it on purpose. The app's figure stands on its hands with the
     elbows 35 to 60 degrees bent, which reads as soft elbows on a diagram and as half a press-up on a man: up to 62 degrees
     the arm is taken as straight (10 degrees, an unlocked elbow), from 85 degrees it is kept as the app has it (a forearm
     on the floor, a press-up's bottom), easing between */
  const armRise = (S, k) => { const sh = J["sh" + S], el = J["el" + S], wr = J["wr" + S], h = q[k + "h"];
    const a = sub(el, sh), b = sub(wr, el), bend = Math.acos(Math.max(-1, Math.min(1, dot(a, b) / Math.max(len(a) * len(b), 1e-9)))) * 180 / Math.PI;
    const scaled = (sh[1] - h[1]) * kArm, u = Math.max(0, Math.min(1, (bend - 62) / 23)), keep = u * u * (3 - 2 * u);
    const want = (10 + (bend - 10) * keep) * Math.PI / 180, L2 = ATH.UA * ATH.UA + ATH.FA * ATH.FA + 2 * ATH.UA * ATH.FA * Math.cos(want);
    const hz = kArm * Math.hypot(h[0] - sh[0], h[2] - sh[2]);
    return L2 > hz * hz + 1e-6 && bend < 85 ? Math.sqrt(L2 - hz * hz) : scaled; };
  const spine0 = len(sub(o.c, o.p));
  for (let pass = 0; pass < 3; pass++) {
    let wsum = 0, dsum = 0, wmax = 0;
    [["R", "r", 1], ["L", "l", -1]].forEach(([S, k, s]) => {
      const w = sup[S][0] * sup[S][1];
      if (!(w > 0) || !q[k + "h"]) return;
      const sh = J["sh" + S], fix = st && st.hands ? st.hands[S] : [0, 0, 0];
      const now = sh[1] + (o.c[1] - q.c[1]) + J.Zc[1] * (ATH.SW - APP.SW) * s;
      const want = q[k + "h"][1] + fix[1] + armRise(S, k) - (st && st.sho ? st.sho[S === "R" ? 0 : 1] : 0);   /* settle: lower, so the elbow of a forearm he is propped on rests */
      wsum += w; dsum += w * (want - now); wmax = Math.max(wmax, w);
    });
    /* a hand on a post further off than his arm reaches: the shoulder goes towards it by what's missing */
    let pull = [0, 0, 0], np_ = 0;
    [["R", "r", 1], ["L", "l", -1]].forEach(([S, k, s]) => {
      if (!grip[S] || !q[k + "h"]) return;
      const shNow = add(add(J["sh" + S], sub(o.c, q.c)), mul(J.Zc, (ATH.SW - APP.SW) * s)), to = sub(add(q[k + "h"], grip[S].off), shNow), d = len(to), lim = (ATH.UA + ATH.FA) * 0.97;
      if (d > lim) { pull = add(pull, mul(to, grip[S].w * (d - lim) / d)); np_++; }
    });
    if (!(wsum > 0) && !np_) break;
    /* the chest goes to where the shoulders need to be, the trunk keeping its length (it turns about the hips) */
    if (wsum > 0) o.c = add(o.c, [0, wmax * dsum / wsum, 0]);
    if (np_) o.c = add(o.c, mul(pull, 1 / np_));
    o.c = add(o.p, mul(norm(sub(o.c, o.p)), spine0));
  }
  const cShift = sub(o.c, q.c);
  const hands = {};
  [["R", "r", 1], ["L", "l", -1]].forEach(([S, k, s]) => {
    const sh = J["sh" + S], shA = add(add(sh, cShift), mul(J.Zc, (ATH.SW - APP.SW) * s));
    const fix = st && st.hands ? st.hands[S] : [0, 0, 0];    /* settle: this hand onto the bar where the bar alone can't fit both */
    if (q[k + "h"]) { o[k + "h"] = add(add(add(add(shA, mul(sub(q[k + "h"], sh), kArm)), clear), [reach, 0, 0]), fix);
      const wf = sup[S][0]; if (wf > 0) o[k + "h"][1] = (1 - wf) * o[k + "h"][1] + wf * (q[k + "h"][1] + fix[1]);
      if (grip[S]) o[k + "h"] = add(mul(o[k + "h"], 1 - grip[S].w), mul(add(add(q[k + "h"], grip[S].off), fix), grip[S].w));
      hands[S] = sub(o[k + "h"], q[k + "h"]); }
    else hands[S] = null;
    /* settle: a foot kept out of his other leg (his feet are bigger than the app figure's): slid along the floor while it stands */
    const slide = st && st.slide ? st.slide[S === "R" ? 0 : 1] : [0, 0, 0];
    if (q[k + "f"]) o[k + "f"] = add(add(add(add(q[k + "f"], mul(J["f" + S].y, ATH.ANK - APP.ANK)), [0, feet[S === "R" ? 0 : 1], 0]), hang ? lift : [0, 0, 0]), slide);
    /* a straight leg stays straight. His legs are a little shorter than the app figure's, and settling moves his hips, so a leg
       the app holds straight (a plank, a side plank, a leg lying along the floor, a leg lifted) would have to bend to reach the
       app's foot. Instead the foot goes to where his own straight leg reaches: slid along the floor if it stands on it, along the
       leg's own line if it is in the air. A leg near upright is left alone (standing: the hips' height does that job) */
    if (q[k + "f"] && !hang) {
      const hipApp = J["hp" + S], anApp = J["an" + S], dApp = len(sub(anApp, hipApp)), r = dApp / (APP.TH + APP.SN);
      const hipA = add(hipApp, sub(o.p, q.p)), v = sub(o[k + "f"], hipA), dNow = len(v), dWant = r * (ATH.TH + ATH.SN);
      const u1 = Math.max(0, Math.min(1, (r - 0.97) / 0.02)), wS = u1 * u1 * (3 - 2 * u1);
      const u2 = Math.max(0, Math.min(1, (0.85 - Math.abs(v[1]) / Math.max(dNow, 1e-6)) / 0.25)), wL = u2 * u2 * (3 - 2 * u2);
      const w = wS * wL;
      if (w > 0 && dNow > 1e-6) {
        const onFloor = Math.min(anApp[1], J["bl" + S][1]) < 0.12;
        let t = null;
        if (onFloor) { const h2 = dWant * dWant - v[1] * v[1], hNow = Math.hypot(v[0], v[2]);
          if (h2 > 0 && hNow > 1e-6) { const kk = Math.sqrt(h2) / hNow; t = add(hipA, [v[0] * kk, v[1], v[2] * kk]); } }
        else t = add(hipA, mul(v, dWant / dNow));
        if (t) o[k + "f"] = add(mul(o[k + "f"], 1 - w), mul(t, w));
      }
    }
  });
  /* nothing is asked to reach further than it can. The app's solver lets a hand or a foot sit beyond the end of a straight limb
     (on a diagram nobody sees it); on the athlete that pulls the hand off the end of the forearm, and the arm looks too long.
     A hand that holds him up and can't quite reach the floor gets there the way a person's does, by pressing the shoulders
     down (up to 4 cm); after that every hand and foot is brought back to where the straight limb ends */
  {
    let JA = withDims(ATH, () => solve(o));
    const armL = (ATH.UA + ATH.FA) * 0.998, legL = (ATH.TH + ATH.SN) * 0.998;
    let need = 0;
    [["R", "r"], ["L", "l"]].forEach(([S, k]) => { if (!o[k + "h"] || !(sup[S][0] > 0)) return;
      const d = (len(sub(o[k + "h"], JA["sh" + S])) - armL) * sup[S][0]; if (d > 0) need = Math.max(need, d); });     /* (by how firmly the hand is down: no step as it lands) */
    if (need > 0) { o.sho = add(o.sho || [0, 0, 0], [-Math.min(need * 1.05, 0.04), 0, 0]); JA = withDims(ATH, () => solve(o)); }
    [["R", "r"], ["L", "l"]].forEach(([S, k]) => {
      if (o[k + "h"]) { const v = sub(o[k + "h"], JA["sh" + S]), d = len(v);
        /* exercises.json "soft_reach": a hand coming down onto the floor (a walk on the hands, a hop) meets it with the elbow
           a little soft. An arm that locks dead straight the instant it lands snaps at the elbow (the last few degrees of a
           straightening arm move the elbow a long way), so over the last 3% of its reach the arm eases to its end instead */
        let lim = armL;
        if (softReach && sup[S][0] > 0) { const L = ATH.UA + ATH.FA, da = 0.97 * L, span = L * 0.998 - da, ds = d <= da ? d : da + span * (1 - Math.exp(-(d - da) / span));
          lim = Math.min(armL, d * (1 - sup[S][0]) + ds * sup[S][0]); }
        if (d > lim) { o[k + "h"] = add(JA["sh" + S], mul(v, lim / d)); if (q[k + "h"]) hands[S] = sub(o[k + "h"], q[k + "h"]); } }
      if (o[k + "f"]) { const v = sub(o[k + "f"], JA["hp" + S]), d = len(v); if (d > legL) o[k + "f"] = add(JA["hp" + S], mul(v, legL / d)); }
    });
  }
  /* settle: a leg turned about its hip-to-ankle line (radians, the way a screw turns going from hip to ankle), so a knee the
     app has down rests on the floor */
  if (st && st.knee && (st.knee[0] || st.knee[1])) { const JK = withDims(ATH, () => solve(o));
    [["R", "r", 1, 0], ["L", "l", -1, 1]].forEach(([S, k, s, n]) => { const th = st.knee[n]; if (!th || !o[k + "f"]) return;
      const ax = norm(sub(JK["an" + S], JK["hp" + S])), r0 = sub(JK["kn" + S], JK["hp" + S]), u = norm(sub(r0, mul(ax, dot(r0, ax))));
      o[k + "k"] = add(mul(u, Math.cos(th)), mul(cross(ax, u), Math.sin(th))); }); }
  /* what the hands hold goes with them */
  const hs = [hands.R, hands.L].filter(Boolean);
  const dh = hs.length ? mul(hs.reduce((a, b) => add(a, b), [0, 0, 0]), 1 / hs.length) : [0, 0, 0];
  Object.keys(q).forEach((key) => { if (!BODY_KEYS.has(key) && held.includes(key) && Array.isArray(q[key]) && q[key].length === 3) o[key] = add(q[key], dh); });
  return { q: o, handShift: dh };
}

const v3 = (a) => a.map((x) => +x.toFixed(5));
const frameOf = (f) => ({ o: v3(f.o), X: v3(f.X), Y: v3(f.Y), Z: v3(f.Z) });
const JOINTS = ["p", "m", "c", "neck", "head", "shR", "elR", "wrR", "hpR", "knR", "anR", "blR", "shL", "elL", "wrL", "hpL", "knL", "anL", "blL"];

function exportMove(id, cfg, settle) {
  const mv = MOVES[id];
  if (!mv) throw new Error("no exercise called " + id);
  /* a move that travels (a bear walk, a carry) is filmed with the camera travelling beside him: he stays in the middle of the
     picture and the floor goes by under him (each frame says how far he has gone, "travel", for the floor's lines to slide) */
  /* a walk's loop is one stride (2.5 s): it is filmed three or so times over (6 s or more), and the floor's tiles are sized so
     the whole film's travel is a whole number of tiles, so the floor joins up when the film loops ("floor_tile") */
  const reps = mv.travel ? Math.max(1, Math.ceil(6 / mv.dur)) : 1;
  const n = Math.max(2, Math.round(mv.dur * FPS)) * reps, DUR = mv.dur * reps;
  const gone = mv.travel ? [mv.travel(DUR)[0], 0, mv.travel(DUR)[1]] : null;
  const floorTile = gone ? Math.hypot(gone[0], gone[2]) / Math.max(1, Math.round(Math.hypot(gone[0], gone[2]))) : null;
  /* what the hands carry: as set in exercises.json, or whichever of the app's carried things this exercise has */
  const q0 = mv.at(0);
  const held = cfg.held || ["bar", "stick", "b", "disc"].filter((k) => Array.isArray(q0[k]) && q0[k].length === 3);
  const frames = [];
  /* exercises.json "advance" (metres): his hips, trunk and hands travel this much further forward than the app figure's by the
     far end of the movement (in step with the hips' own travel). His thighs are shorter, so where the app's knee reaches a wall
     his stops short of it unless his hips come that much further over the foot */
  let pxMin = Infinity, pxMax = -Infinity;
  if (cfg.advance) for (let i = 0; i < n; i++) { const p = mv.at((i * DUR) / n).p; pxMin = Math.min(pxMin, p[0]); pxMax = Math.max(pxMax, p[0]); }
  const poseAt = (t) => { const q = mv.at(t); if (!cfg.advance || !(pxMax - pxMin > 1e-6)) return q;
    const d = [cfg.advance * (q.p[0] - pxMin) / (pxMax - pxMin), 0, 0], o = Object.assign({}, q);
    ["p", "c", "rh", "lh"].forEach((k) => { if (o[k]) o[k] = add(o[k], d); }); return o; };
  const propsOf = (J, q) => (typeof mv.props === "function" ? mv.props(J, q) : (mv.props || []));
  /* a hand closed on something that stands still (a rack's upright, a post): which piece, and how firmly (0..1: the fist closing
     as the hand arrives). He holds the post where his own arm puts his hand, not where the app figure's longer arm does: the
     post stands that much nearer him (one shift for the whole exercise, POST below), so his body keeps the app's shape */
  const postOf = (q, J, k, S) => { const h = q[k + "h"], g = J["g" + S] || 0; if (!h || !(g > 0.3)) return null;
    let best = null; propsOf(J, q).forEach((b, m) => { if (!b.box || b.ink === "hot" || b.yaw) return;
      if (!(b.box[4] > 0.5 && Math.max(b.box[3], b.box[5]) < 0.12)) return;
      const d = Math.hypot(Math.max(Math.abs(h[0] - b.box[0]) - b.box[3] / 2, 0), Math.max(Math.abs(h[1] - b.box[1]) - b.box[4] / 2, 0), Math.max(Math.abs(h[2] - b.box[2]) - b.box[5] / 2, 0));
      const ug = Math.min(1, (g - 0.3) / 0.7), ud = Math.max(0, Math.min(1, (0.12 - d) / 0.06)), w = ug * ug * (3 - 2 * ug) * ud * ud * (3 - 2 * ud);
      if (w > 0 && (!best || w > best.w)) best = { m, w }; });
    return best; };
  const supAt = (q, J) => {
    const fixedBoxes = propsOf(J, q).filter((b) => b.box && b.ink !== "hot" && !b.yaw);
    const supOf = (k, S) => { const h = q[k + "h"]; if (!h) return [0, 0];
      if (cfg.hands === "app") return [1, 1];                 /* e.g. the ab wheel: the hands ride the wheel, which rolls on the floor */
      let base = 0; fixedBoxes.forEach((b) => { const top = b.box[1] + b.box[4] / 2;
        if (Math.abs(h[0] - b.box[0]) < b.box[3] / 2 + 0.03 && Math.abs(h[2] - b.box[2]) < b.box[5] / 2 + 0.03 && h[1] - top > -0.03 && h[1] - top < 0.09) base = Math.max(base, top); });
      /* (the lowest of the wrist and the fingertips: a hand can stand on its fingers with the wrist 10 cm up) */
      const tipY = h[1] + J["h" + S].x[1] * 0.09, lowY = Math.min(h[1], tipY);
      const wf = Math.max(0, Math.min(1, (0.085 - (lowY - base)) / 0.045)), rise = J["sh" + S][1] - h[1], wv = Math.max(0, Math.min(1, (rise - 0.10) / 0.10));
      return [+wf.toFixed(4), +(wv * wv * (3 - 2 * wv)).toFixed(4)]; };
    return { R: supOf("r", "R"), L: supOf("l", "L") }; };
  /* how firmly each hand is down, frame by frame, eased in time (the loop wraps): a hand landing or lifting changes how the arm
     and chest are fitted, and that change is taken over a quarter of a second, as an arm takes weight, not in one frame */
  const SUP = [];
  { const raw = []; for (let i = 0; i < n; i++) { const q = poseAt((i * DUR) / n); raw.push(supAt(q, solve(q))); }
    const sg = 2.5, R = 7, K = []; let ks = 0; for (let d = -R; d <= R; d++) { const w = Math.exp(-0.5 * (d / sg) * (d / sg)); K.push(w); ks += w; }
    for (let i = 0; i < n; i++) { const o = { R: [0, 0], L: [0, 0] };
      ["R", "L"].forEach((S) => { for (let c = 0; c < 2; c++) { let a = 0; for (let d = -R; d <= R; d++) a += K[d + R] * raw[((i + d) % n + n) % n][S][c]; o[S][c] = +(a / ks).toFixed(4); } });
      SUP.push(o); } }
  const POST = {};       /* piece number -> where his hands sit on it, less where the app's do (the average while he holds it) */
  { const acc = {};
    for (let i = 0; i < n; i++) { const q = poseAt((i * DUR) / n), J = solve(q);
      const po = { R: postOf(q, J, "r", "R"), L: postOf(q, J, "l", "L") }; if (!po.R && !po.L) continue;
      const r0 = retarget(q, J, held, { body: [0, 0, 0], held: [0, 0, 0], feet: [0, 0], sup: SUP[i], grip: { R: null, L: null }, soft: !!cfg.soft_reach });
      [["R", "r"], ["L", "l"]].forEach(([S, k]) => { if (!po[S]) return; const a = acc[po[S].m] || (acc[po[S].m] = { v: [0, 0, 0], w: 0 });
        a.v = add(a.v, mul(sub(r0.q[k + "h"], q[k + "h"]), po[S].w)); a.w += po[S].w; }); }
    Object.keys(acc).forEach((m) => { if (acc[m].w > 0) POST[m] = mul(acc[m].v, 1 / acc[m].w); }); }
  const nudgeOf = (m) => { const a = (cfg.nudge && cfg.nudge[m]) || null, b = POST[m] ? [POST[m][0], 0, POST[m][2]] : null; return a && b ? add(a, b) : (a || b); };
  for (let i = 0; i < n; i++) {
    const t = (i * DUR) / n;
    const q = poseAt(t), J = solve(q);
    /* which hands the app has down: the palm within a few cm of the floor or of the top of a fixed box under it (1 = flat on it,
       easing to 0 as it lifts 8.5 cm clear); and whether the hand holds the trunk up (the shoulder well above it) or just lies there */
    const supNow = SUP[i];
    const gripNow = {}; [["R", "r"], ["L", "l"]].forEach(([S, k]) => { const po = postOf(q, J, k, S);
      gripNow[S] = po && POST[po.m] ? { off: add(POST[po.m], (cfg.nudge && cfg.nudge[po.m]) || [0, 0, 0]), w: po.w } : null; });
    const st = settle ? { body: settle.body[i], held: settle.held[i], feet: settle.feet[i], chest: settle.chest ? settle.chest[i] : null, hang: settle.hang, reach: settle.reach ? settle.reach[i] : 0,
      hands: settle.hands ? { R: settle.hands.R[i], L: settle.hands.L[i] } : null, slide: settle.slide ? settle.slide[i] : null, knee: settle.knee ? settle.knee[i] : null, sho: settle.sho ? settle.sho[i] : null, sup: supNow, grip: gripNow, soft: !!cfg.soft_reach } : { body: [0, 0, 0], held: [0, 0, 0], feet: [0, 0], sup: supNow, grip: gripNow, soft: !!cfg.soft_reach };
    const r = retarget(q, J, held, st);
    const JA = withDims(ATH, () => solve(r.q));
    const props0 = typeof mv.props === "function" ? mv.props(JA, r.q) : (mv.props || []);
    /* a fixed piece set where the lift needs it (exercises.json "nudge": piece number -> [x, y, z] metres): a rack's safety arms
       below the bar's lowest point, as a lifter sets them, so the bar never passes through them */
    const props = props0.map((p, k) => { const d = nudgeOf(k); if (!d) return p;
      const q = JSON.parse(JSON.stringify(p)); ["tube", "cone", "box", "ball"].forEach((key) => { if (q[key]) { q[key][0] += d[0]; q[key][1] += d[1]; q[key][2] += d[2];
        if (key === "tube" || key === "cone") { q[key][3] += d[0]; q[key][4] += d[1]; q[key][5] += d[2]; } } }); return q; });
    /* the app's red arrows (ink "hot": which way to push) are never filmed; left out here, the equipment that is filmed
       is the same in every frame even when the arrows come and go */
    const B = withDims(ATH, () => ANA.bones(JA));
    const joints = {}; JOINTS.forEach((k) => { joints[k] = v3(JA[k]); });
    frames.push({ t: +t.toFixed(5), joints, bones: B.map(frameOf), grip: [JA.gR || 0, JA.gL || 0],
      toe: { R: { x: v3(JA.tR.x), y: v3(JA.tR.y) }, L: { x: v3(JA.tL.x), y: v3(JA.tL.y) } }, props: props.filter((p) => p.ink !== "hot").map((p) => JSON.parse(JSON.stringify(p))), handShift: v3(r.handShift),
      headPitch: settle && settle.head ? +settle.head[i].toFixed(5) : 0, hands: { R: r.q.rh || null, L: r.q.lh || null }, appHands: { R: q.rh || null, L: q.lh || null },
      /* the app's own figure this frame: how high its joints are (what it has down on the floor), and its hands' support */
      app: { p: +J.p[1].toFixed(4), c: +J.c[1].toFixed(4), head: +J.head[1].toFixed(4), kn: [+J.knR[1].toFixed(4), +J.knL[1].toFixed(4)], an: [+J.anR[1].toFixed(4), +J.anL[1].toFixed(4)],
        bl: [+J.blR[1].toFixed(4), +J.blL[1].toFixed(4)], wr: [+J.wrR[1].toFixed(4), +J.wrL[1].toFixed(4)], el: [+J.elR[1].toFixed(4), +J.elL[1].toFixed(4)], sh: [+J.shR[1].toFixed(4), +J.shL[1].toFixed(4)] },
      travel: mv.travel ? v3([mv.travel(t)[0], 0, mv.travel(t)[1]]) : null,
      sup: [supNow.R, supNow.L], post: [gripNow.R ? +gripNow.R.w.toFixed(3) : 0, gripNow.L ? +gripNow.L.w.toFixed(3) : 0] });
  }
  /* which bar each hand holds, for the fingers to close round it (blender/retarget.py): the nearest bar or handle (not a plate)
     within 8 cm of the hand; whether it moves with the hands (held: the exercise's hold, both or each) or stands fixed */
  const np0 = frames[0].props.length, same = frames.every((f) => f.props.length === np0);
  const moving = frames[0].props.map((p, k) => same && frames.some((f) => JSON.stringify(f.props[k]) !== JSON.stringify(p)));
  const hold = cfg.hold || "both";
  const segDist = (pt, t) => { const a = t.slice(0, 3), b = t.slice(3, 6), d = sub(b, a), dd = dot(d, d);
    const u = dd > 1e-12 ? Math.max(0, Math.min(1, dot(sub(pt, a), d) / dd)) : 0; return len(sub(add(a, mul(d, u)), pt)); };
  frames.forEach((f) => {
    f.wrap = ["R", "L"].map((S) => {
      let best = [-1, "fixed"], bd = 0.08;
      f.props.forEach((p, k) => {
        /* a held bar moved with the athlete's hands: against his hands; a fixed bar: against the app's own hands on it */
        const pt = moving[k] ? f.hands[S] : f.appHands[S];
        if (!pt || !p.tube || p.r > 0.035 || p.ink === "plate") return;
        const g = segDist(pt, p.tube) - p.r;
        if (g < bd) { bd = g; best = [k, moving[k] ? hold : "fixed"]; }
      });
      return best;
    });
    delete f.hands; delete f.appHands;
  });
  /* the rest pose, solved at the athlete's proportions, for turning the app's frames onto the athlete's bones */
  const rest = withDims(ATH, () => ANA.bones(ANA.restJ())).map(frameOf);
  const B0 = ANA.body(ANA.restJ());
  const w = WORK[id] || { main: [], also: [] };
  const work = Array.from(ANA.workOf(B0, w.main, w.also)).slice(0, B0.muscles.length);
  return { id, name: mv.name, note: mv.note || "", fps: FPS, dur: DUR, frames: n, travels: gone ? v3(gone) : null, floor_tile: floorTile ? +floorTile.toFixed(5) : null, view: mv.view || {}, rest, work, main: w.main, also: w.also,
    muscles: B0.muscles.map((m) => ({ key: m.key, group: m.group, side: m.side })), dims: { app: APP, athlete: ATH }, data: frames };
}

const argv = process.argv.slice(2);
const si = argv.indexOf("--settle");
const settleAll = si >= 0 ? JSON.parse(fs.readFileSync(argv[si + 1], "utf8")) : {};
if (si >= 0) argv.splice(si, 2);
const [out, ...ids] = argv;
if (!out || !ids.length) { console.error("usage: export_motion.mjs <out dir> <id> [<id> ...]"); process.exit(2); }
const config = JSON.parse(fs.readFileSync(path.resolve(here, "../exercises.json"), "utf8"));
fs.mkdirSync(out, { recursive: true });
const summary = [];
for (const id of ids) {
  const m = exportMove(id, config[id] || {}, settleAll[id]);
  fs.writeFileSync(path.join(out, id + ".json"), JSON.stringify(m));
  summary.push({ id, name: m.name, frames: m.frames, fps: FPS, seconds: +m.dur.toFixed(3) });
  console.log(`${id}: ${m.name}, ${m.frames} frames (${m.dur.toFixed(2)} s at ${FPS} fps)`);
}
fs.writeFileSync(path.join(out, "summary.json"), JSON.stringify(summary, null, 1));

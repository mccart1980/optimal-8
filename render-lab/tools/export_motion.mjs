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
const { DIM, solve, add, sub, mul, len, norm, dot } = FIG;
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
  const cShift = sub(o.c, q.c);
  const hands = {};
  [["R", "r", 1], ["L", "l", -1]].forEach(([S, k, s]) => {
    const sh = J["sh" + S], shA = add(add(sh, cShift), mul(J.Zc, (ATH.SW - APP.SW) * s));
    const fix = st && st.hands ? st.hands[S] : [0, 0, 0];    /* settle: this hand onto the bar where the bar alone can't fit both */
    if (q[k + "h"]) { o[k + "h"] = add(add(add(add(shA, mul(sub(q[k + "h"], sh), kArm)), clear), [reach, 0, 0]), fix); hands[S] = sub(o[k + "h"], q[k + "h"]); }
    else hands[S] = null;
    if (q[k + "f"]) o[k + "f"] = add(add(add(q[k + "f"], mul(J["f" + S].y, ATH.ANK - APP.ANK)), [0, feet[S === "R" ? 0 : 1], 0]), hang ? lift : [0, 0, 0]);
  });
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
  if (mv.travel) throw new Error(id + " travels across the floor; the lab films exercises done on the spot for now");
  const n = Math.max(2, Math.round(mv.dur * FPS));
  /* what the hands carry: as set in exercises.json, or whichever of the app's carried things this exercise has */
  const q0 = mv.at(0);
  const held = cfg.held || ["bar", "stick", "b", "disc"].filter((k) => Array.isArray(q0[k]) && q0[k].length === 3);
  const frames = [];
  for (let i = 0; i < n; i++) {
    const t = (i * mv.dur) / n;
    const q = mv.at(t), J = solve(q);
    const st = settle ? { body: settle.body[i], held: settle.held[i], feet: settle.feet[i], chest: settle.chest ? settle.chest[i] : null, hang: settle.hang, reach: settle.reach ? settle.reach[i] : 0,
      hands: settle.hands ? { R: settle.hands.R[i], L: settle.hands.L[i] } : null } : null;
    const r = retarget(q, J, held, st);
    const JA = withDims(ATH, () => solve(r.q));
    const props0 = typeof mv.props === "function" ? mv.props(JA, r.q) : (mv.props || []);
    /* a fixed piece set where the lift needs it (exercises.json "nudge": piece number -> [x, y, z] metres): a rack's safety arms
       below the bar's lowest point, as a lifter sets them, so the bar never passes through them */
    const props = props0.map((p, k) => { const d = cfg.nudge && cfg.nudge[k]; if (!d) return p;
      const q = JSON.parse(JSON.stringify(p)); ["tube", "cone", "box", "ball"].forEach((key) => { if (q[key]) { q[key][0] += d[0]; q[key][1] += d[1]; q[key][2] += d[2];
        if (key === "tube" || key === "cone") { q[key][3] += d[0]; q[key][4] += d[1]; q[key][5] += d[2]; } } }); return q; });
    /* the app's red arrows (ink "hot": which way to push) are never filmed; left out here, the equipment that is filmed
       is the same in every frame even when the arrows come and go */
    const B = withDims(ATH, () => ANA.bones(JA));
    const joints = {}; JOINTS.forEach((k) => { joints[k] = v3(JA[k]); });
    frames.push({ t: +t.toFixed(5), joints, bones: B.map(frameOf), grip: [JA.gR || 0, JA.gL || 0],
      toe: { R: { x: v3(JA.tR.x), y: v3(JA.tR.y) }, L: { x: v3(JA.tL.x), y: v3(JA.tL.y) } }, props: props.filter((p) => p.ink !== "hot").map((p) => JSON.parse(JSON.stringify(p))), handShift: v3(r.handShift),
      headPitch: settle && settle.head ? +settle.head[i].toFixed(5) : 0, hands: { R: r.q.rh || null, L: r.q.lh || null }, appHands: { R: q.rh || null, L: q.lh || null } });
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
  return { id, name: mv.name, note: mv.note || "", fps: FPS, dur: mv.dur, frames: n, view: mv.view || {}, rest, work, main: w.main, also: w.also,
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

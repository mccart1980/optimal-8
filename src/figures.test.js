import { describe, it, expect } from "vitest";
import { DIM, solve, strain, mirror, seq, len, sub } from "./figure.js";
import { MOVES, FLOW_NET, CHIN_BAR } from "./moves.js";
import { VIEWS, layout } from "./figure-gl.js";
import { ONE, TWO, NEEDS, BY_LEVEL, GYM_IDS, GYM_NAMES, ROWS, ROW_LADDERS, LADDER_CARD, figureOf, figureOfGym, figureOfRow, levelOn } from "./showme.js";
import { OPROTO } from "./movex.js";
import { levelLine } from "./move.js";
import { homePushCards, UPPER_PUSH_CARDS } from "./routines.js";
import * as ROUTINES from "./routines.js";
import { primalCards } from "./routines.js";

/* ================================================================
   SHOW ME, THE FIGURES: `npm test` stops unless
   · the body keeps its shape: every bone its length within its reach
   · every figure can be done by a body: nothing stretched, nothing
     through the floor, and the loop joins up
   · every card's figure exists, and every figure has a card
   · the evening's primal practice and RANGE have a figure on every
     card, the left-side cards mirrored
   · no card of another routine picks up a figure that isn't its move
   · (brief 53) the lifts do what their cards say: the squat's hips
     below its knees, the chin over the bar, the trap bar locked out,
     the wrists still while the hands move, and nothing moving in a
     home push; and a gym card gets a figure only for its own exercise
   · (brief 54) the flow evenings have a figure on every card, the
     ladders' own for each level drawn so far; the shoulder, calf,
     knee and ankle pushes have theirs; a row of the morning block
     gets a figure only for its own move; and each new figure does
     what its card says
   ================================================================ */
const IDS = Object.keys(MOVES);
const PARTS = ["pelvis", "waist", "chest", "neck", "head", "uaR", "uaL", "faR", "faL", "hdR", "hdL", "thR", "thL", "snR", "snL", "ftR", "ftL"];
const d = (a, b) => len(sub(a, b));
const STAND = { p: [0, 0.943, 0], c: [0, 1.443, 0] };

describe("the body", () => {
  it("stands 1.7 m or so tall, feet on the floor, arms by its sides", () => {
    const J = solve(STAND);
    expect(J.head[1]).toBeGreaterThan(1.6); expect(J.head[1]).toBeLessThan(1.8);
    expect(J.anR[1]).toBeCloseTo(DIM.ANK, 2); expect(J.anL[1]).toBeCloseTo(DIM.ANK, 2);
    expect(J.wrR[2]).toBeGreaterThan(0.15); expect(J.wrL[2]).toBeLessThan(-0.15);
    expect(J.wrR[1]).toBeLessThan(J.shR[1] - 0.45);
  });
  it("keeps every bone its length when the hand or foot is within reach, and bends the right way", () => {
    const J = solve(Object.assign({}, STAND, { rh: [0.3, 1.2, 0.19], lf: [0.3, 0.4, -0.1] }));
    expect(d(J.shR, J.elR)).toBeCloseTo(DIM.UA, 6); expect(d(J.elR, J.wrR)).toBeCloseTo(DIM.FA, 6);
    expect(d(J.hpL, J.knL)).toBeCloseTo(DIM.TH, 6); expect(d(J.knL, J.anL)).toBeCloseTo(DIM.SN, 6);
    expect(J.wrR).toEqual([0.3, 1.2, 0.19]); expect(J.knL[0]).toBeGreaterThan(J.hpL[0]);
  });
  it("mirrors left for right and back again", () => {
    const q = MOVES.couch.at(3), back = mirror(mirror(q));
    Object.keys(q).forEach((k) => q[k].forEach((v, i) => expect(back[k][i]).toBeCloseTo(v, 9)));
    const A = solve(q), B = solve(mirror(q));
    expect(B.wrL[2]).toBeCloseTo(-A.wrR[2], 6); expect(B.knL[0]).toBeCloseTo(A.knR[0], 6); expect(B.anR[1]).toBeCloseTo(A.anL[1], 6);
  });
  it("a timeline starts on its first pose, holds where it's told, ends on its last and goes round again", () => {
    const s = seq({ p: [0, 1, 0] }, [[1, { p: [1, 1, 0] }, { hold: 2 }], [1, { p: [1, 2, 0] }]]);
    expect(s.dur).toBe(4); expect(s.at(0).p).toEqual([0, 1, 0]); expect(s.at(1.5).p).toEqual([1, 1, 0]); expect(s.at(3.999999).p[1]).toBeCloseTo(2, 4); expect(s.at(4).p).toEqual([0, 1, 0]);
    expect(s.at(0.5).p[0]).toBeCloseTo(0.5, 6);
  });
  it("draws every part of the body, each under a name a figure can colour", () => {
    const names = layout(solve(STAND)).map((x) => x[2]);
    PARTS.forEach((p) => expect(names, p).toContain(p));
  });
});

describe("every figure", () => {
  it("has its name, its note, its view and parts to colour that exist", () => {
    expect(IDS.length).toBeGreaterThanOrEqual(37);
    IDS.forEach((id) => { const m = MOVES[id];
      expect(typeof m.at, id).toBe("function"); expect(m.dur, id).toBeGreaterThan(2); expect(m.dur, id).toBeLessThan(30);
      expect(m.name.length, id).toBeGreaterThan(2); expect(m.note.length, id).toBeGreaterThan(10); expect(m.note, id).not.toMatch(/[.]$/);
      expect(m.view.d, id).toBeGreaterThan(2);
      (m.hot || []).forEach((h) => expect(PARTS, id + " " + h).toContain(h)); });
    expect(VIEWS.map((v) => v[0])).toEqual(["angle", "side", "front", "above"]);
  });
  it("can be done by a body: no limb stretched past its length, nothing through the floor", () => {
    IDS.forEach((id) => { const m = MOVES[id];
      for (let i = 0; i <= 240; i++) { const s = strain(solve(m.at(m.dur * i / 240)));
        expect(s.bones, id + " stretched at " + (m.dur * i / 240).toFixed(2) + " s").toBeLessThan(0.012);
        expect(s.low, id + " through the floor at " + (m.dur * i / 240).toFixed(2) + " s").toBeGreaterThan(-0.005); } });
  });
  it("joins up: the end of the loop is its start", () => {
    IDS.forEach((id) => { const m = MOVES[id], A = solve(m.at(0)), B = solve(m.at(m.dur - 1e-6));
      ["p", "c", "wrR", "wrL", "anR", "anL", "head"].forEach((k) => expect(d(A[k], B[k]), id + " " + k).toBeLessThan(0.02)); });
  });
  it("never jumps: no joint moves faster than a body can", () => {
    IDS.forEach((id) => { const m = MOVES[id]; let prev = null;
      for (let i = 0; i <= m.dur * 30; i++) { const t = i / 30, J = solve(m.at(t)), o = m.travel ? m.travel(t) : [0, 0];
        const now = {}; ["p", "c", "wrR", "wrL", "anR", "anL"].forEach((k) => { now[k] = [J[k][0] + o[0], J[k][1], J[k][2] + o[1]]; });
        if (prev) Object.keys(now).forEach((k) => expect(d(now[k], prev[k]) * 30, id + " " + k + " at " + t.toFixed(2) + " s").toBeLessThan(3.2));
        prev = now; } });
  });
  it("Flow 1 comes round to a whole number of floor squares, so the loop has no seam", () => {
    expect(Math.abs(FLOW_NET / 0.3 - Math.round(FLOW_NET / 0.3))).toBeLessThan(0.004);
    expect(MOVES.flow_1.travel(MOVES.flow_1.dur)[0]).toBeCloseTo(FLOW_NET, 9);
  });
  it("the bear walk steps the opposite hand and foot together, and the crab walk goes feet first", () => {
    const up = (m, k, t) => solve(m.at(t))[k][1] > 0.06;
    const b = MOVES.bear_walk; let both = 0, one = 0;
    for (let i = 0; i < 100; i++) { const t = b.dur * i / 100, h = up(b, "wrR", t), f = solve(b.at(t)).anL[1] > 0.16; if (h && f) both++; else if (h || f) one++; }
    expect(both).toBeGreaterThan(20); expect(one).toBeLessThan(12);
    const c = MOVES.crab_walk, J = solve(c.at(0));
    expect(c.travel(1)[0]).toBeGreaterThan(0); expect(J.anR[0]).toBeGreaterThan(J.p[0]); expect(J.head[0]).toBeLessThan(J.p[0]); expect(J.wrR[0]).toBeLessThan(J.p[0]);
  });
});

describe("which card shows which figure", () => {
  const used = Object.values(ONE).concat(Object.values(TWO), [].concat(...Object.values(BY_LEVEL)), Object.values(GYM_IDS), Object.values(GYM_NAMES), Object.values(ROWS));
  it("every card's figure exists and every figure has a card", () => {
    used.forEach((id) => expect(MOVES[id], id).toBeTruthy());
    IDS.forEach((id) => expect(used, id).toContain(id));
    Object.values(NEEDS).forEach((w) => expect(w.length).toBeGreaterThan(8));
  });
  it("reads a ladder card's level off its own line", () => {
    expect(levelOn({ level: "LEVEL 2 OF 6 — Lizard crawl" })).toBe(2); expect(levelOn({ level: "" })).toBe(0); expect(levelOn({})).toBe(0);
  });
  const fig = (c) => { const f = figureOf(c); return f ? f.id + (f.flip ? " flipped" : "") : ""; };
  it("the primal practice: a figure on every card at level 1", () => {
    expect(primalCards("practice", {}, {}).map((c) => c.n + " = " + fig(c))).toEqual([
      "WRIST PREP = wrist_prep", "DOWN DOG AND COBRA = dog_cobra", "THE LONG LINE = high_bear", "THE APE LINE = gorilla",
      "THE SWITCHES = bear_crab", "THE ROLLS = reach_roll", "THE FLOW = flow_1"]);
  });
  it("RANGE: a figure on every card, the left side mirrored", () => {
    expect(primalCards("range", {}, {}).map((c) => c.n + " = " + fig(c))).toEqual([
      "90/90 — RIGHT LEG IN FRONT = s9090", "90/90 — LEFT LEG IN FRONT = s9090 flipped",
      "COUCH STRETCH — RIGHT KNEE DOWN = couch", "COUCH STRETCH — LEFT KNEE DOWN = couch flipped",
      "HAMSTRING STRETCH — RIGHT LEG UP = hamstring", "HAMSTRING STRETCH — LEFT LEG UP = hamstring flipped",
      "FROG = frog", "LOWER BACK ROTATION — KNEES TO THE RIGHT = low_back", "LOWER BACK ROTATION — KNEES TO THE LEFT = low_back flipped",
      "HANG = hang", "CROSS-BODY STRETCH — RIGHT ARM = cross_body", "CROSS-BODY STRETCH — LEFT ARM = cross_body flipped",
      "TOWEL STRETCH — RIGHT HAND ON TOP = towel", "TOWEL STRETCH — LEFT HAND ON TOP = towel flipped", "NECK TURNS = neck_turns",
      "ONE-LEG BALANCE — RIGHT LEG = balance", "ONE-LEG BALANCE — LEFT LEG = balance flipped",
      "ONE-LEG REACH — STANDING ON THE RIGHT LEG = leg_reach", "ONE-LEG REACH — STANDING ON THE LEFT LEG = leg_reach flipped",
      "CHILD'S POSE, ARMS LONG = child"]);
  });
  it("the flow evenings (brief 54): a figure on every card at level 1, the left side mirrored", () => {
    const got = (w, lv) => primalCards(w, {}, lv || {}).map((c) => c.n + " = " + fig(c));
    const own = (w, lv) => got(w, lv).filter((x) => /= (deep_|floor_|low_walk|kneel_|hip_|pigeon|neck_push|crab_reach|seated_|behind_|knee_wall)/.test(x) || / = $/.test(x));
    expect(got("A").filter((x) => / = $/.test(x))).toEqual([]); expect(got("B").filter((x) => / = $/.test(x))).toEqual([]);
    expect(own("A")).toEqual(["DEEP SQUAT = deep_squat_1", "FLOOR HIP EXTENSION = floor_hip", "THE SQUAT LINE = low_walk", "90/90 TO KNEELING = kneel_1", "FLOOR TO STANDING = floor_stand_1",
      "SEATED HIP MARCH = hip_march_1", "HIP FLEXOR AND HAMSTRING — RIGHT FOOT FORWARD = hip_ham", "HIP FLEXOR AND HAMSTRING — LEFT FOOT FORWARD = hip_ham flipped",
      "PIGEON — RIGHT LEG IN FRONT = pigeon", "PIGEON — LEFT LEG IN FRONT = pigeon flipped"]);
    expect(own("B")).toEqual(["NECK RANGE WITH PUSHES = neck_push", "CRAB REACH = crab_reach", "SEATED TURN = seated_turn", "SEATED REACH = seated_reach",
      "BEHIND-THE-BACK SHOULDER STRETCH = behind_back", "LOADED KNEE TO WALL — RIGHT FOOT FORWARD = knee_wall", "LOADED KNEE TO WALL — LEFT FOOT FORWARD = knee_wall flipped"]);
    /* each ladder's own figure for its level; the squat line past its low walk has none yet */
    const up = { mv_squat: 3, mv_kneel: 3, mv_floor: 2, mv_slr: 2, mv_ktw: 2, pm_squat: 2 };
    expect(own("A", up)).toEqual(["DEEP SQUAT = deep_squat_3", "FLOOR HIP EXTENSION = floor_hip", "THE SQUAT LINE = ", "90/90 TO KNEELING = kneel_3", "FLOOR TO STANDING = floor_stand_2",
      "SEATED HIP MARCH = hip_march_2", "HIP FLEXOR AND HAMSTRING — RIGHT FOOT FORWARD = hip_ham", "HIP FLEXOR AND HAMSTRING — LEFT FOOT FORWARD = hip_ham flipped",
      "PIGEON — RIGHT LEG IN FRONT = pigeon", "PIGEON — LEFT LEG IN FRONT = pigeon flipped"]);
    expect(own("B", up).slice(5)).toEqual(["LOADED KNEE TO WALL — RIGHT FOOT FORWARD = knee_wall_w", "LOADED KNEE TO WALL — LEFT FOOT FORWARD = knee_wall_w flipped"]);
    expect(own("B", { mv_ktw: 3 }).slice(5)).toEqual(["LOADED KNEE TO WALL — RIGHT FOOT FORWARD = knee_wall_w", "LOADED KNEE TO WALL — LEFT FOOT FORWARD = knee_wall_w flipped"]);
    /* the hip march's ladder is shared with another routine's straight-leg lift-offs: only the hip march's own card */
    expect(LADDER_CARD).toEqual({ mv_slr: "SEATED HIP MARCH" });
    expect(figureOf({ n: "STRAIGHT-LEG LIFT-OFFS", lv: "mv_slr", level: "LEVEL 1 OF 3 — Hands beside your hips", words: "Words." })).toBe(null);
    expect(figureOf({ n: "SEATED HIP MARCH", lv: "mv_slr", level: "LEVEL 3 OF 3 — Hands off the floor", words: "Words." }).id).toBe("hip_march_3");
  });
  it("a ladder card past the figures made so far has no button, and a level-1 figure never shows for level 2", () => {
    const c = primalCards("practice", {}, {}).find((x) => x.lv === "pm_long");
    expect(figureOf(c).id).toBe("high_bear");
    expect(figureOf(Object.assign({}, c, { level: c.level.replace("LEVEL 1 OF", "LEVEL 2 OF") }))).toBe(null);
    expect(figureOf(Object.assign({}, c, { level: "" }))).toBe(null);
  });
  it("no card of any routine picks up a figure by sharing part of a name", () => {
    const lists = Object.keys(ROUTINES).filter((k) => Array.isArray(ROUTINES[k]) && ROUTINES[k].length && ROUTINES[k][0] && ROUTINES[k][0].n);
    expect(lists.length).toBeGreaterThan(5);
    lists.forEach((k) => ROUTINES[k].forEach((c) => { const f = figureOf(c);
      if (/LIFT YOUR|PUSH AND RELAX/.test(c.n)) expect(f, k + " " + c.n).toBe(null);
      if (f && f.id === "s9090") expect(c.words, k + " " + c.n).toContain("turn your chest round");
      if (f) expect(f.flip, k + " " + c.n).toBe(/ LEFT( |$)/.test(c.n)); }));
    expect(figureOf({ n: "90/90 — RIGHT LEG IN FRONT", words: "Fold your chest down over your right shin." })).toBe(null);
    expect(figureOf({ n: "COUCH STRETCH — RIGHT KNEE DOWN: PUSH AND RELAX", words: "Words." })).toBe(null);
    expect(figureOf({ n: "COUCH STRETCH", words: "Words." })).toBe(null); expect(figureOf({ n: "HANG — RIGHT ARM", words: "Words." })).toBe(null);
    expect(figureOf({ n: "SOMETHING ELSE" })).toBe(null); expect(figureOf(null)).toBe(null);
  });
});

/* ---------------- brief 53: the gym and the home pushes ---------------- */
describe("the lifts do what their cards say", () => {
  /* the pose where a joint is lowest or highest over one loop */
  const scan = (id, f) => { const m = MOVES[id]; let best = null; for (let i = 0; i <= 200; i++) { const q = m.at(m.dur * i / 200), J = solve(q), v = f(J, q); if (!best || v < best.v) best = { v, J, q }; } return best; };
  it("back squat: the hips go below the knees, the bar stays over the middle of the foot, and it stands up straight", () => {
    const low = scan("squat", (J) => J.hpR[1]);
    expect(low.J.hpR[1]).toBeLessThan(low.J.knR[1]); expect(low.J.hpL[1]).toBeLessThan(low.J.knL[1]);
    expect(low.J.knR[2]).toBeGreaterThan(low.J.hpR[2]);
    /* the bar on the upper back, a hand's width behind the top of the chest, the whole way down and up */
    const m = MOVES.squat; for (let i = 0; i <= 40; i++) { const q = m.at(m.dur * i / 40), J = solve(q); expect(q.bar[0]).toBeCloseTo(0.04, 6); expect(Math.abs(J.wrR[1] - q.bar[1])).toBeLessThan(0.07);
      expect(d([q.bar[0], q.bar[1], 0], J.c)).toBeLessThan(0.11); expect(q.bar[0]).toBeLessThan(J.c[0]); }
    const top = solve(m.at(0)); expect(d(top.hpR, top.anR)).toBeGreaterThan(0.83); expect(top.gR).toBe(1); expect(top.gL).toBe(1);
  });
  it("trap bar deadlift: from the floor to hips and knees locked out together, arms straight all the way", () => {
    const m = MOVES.trap_bar, lo = m.at(0), J0 = solve(lo), hi = scan("trap_bar", (J, q) => -q.bar[1]);
    expect(lo.bar[1]).toBeCloseTo(0.24, 6); expect(J0.c[1] - J0.p[1]).toBeLessThan(0.36);
    expect(d(hi.J.hpR, hi.J.anR)).toBeGreaterThan(0.84); expect(hi.J.c[1] - hi.J.p[1]).toBeGreaterThan(0.495); expect(Math.abs(hi.J.c[0] - hi.J.p[0])).toBeLessThan(0.03);
    for (let i = 0; i <= 40; i++) { const J = solve(m.at(m.dur * i / 40)); expect(d(J.shR, J.wrR)).toBeGreaterThan(0.54); expect(d(J.shL, J.wrL)).toBeGreaterThan(0.54); }
  });
  it("bench press: locked out over the shoulders, down to the lower chest, feet flat and hips on the bench", () => {
    const m = MOVES.bench, top = m.at(0), low = scan("bench", (J, q) => q.bar[1]);
    expect(d(solve(top).shR, solve(top).wrR)).toBeGreaterThan(0.53);
    expect(low.q.bar[1]).toBeLessThan(0.72); expect(low.q.bar[0]).toBeGreaterThan(low.J.c[0] + 0.05); expect(low.q.bar[0]).toBeLessThan(low.J.c[0] + 0.2);
    expect(low.J.elR[1]).toBeLessThan(low.q.bar[1]);
    for (let i = 0; i <= 20; i++) { const q = m.at(m.dur * i / 20), J = solve(q); expect(q.p).toEqual([0, 0.545, 0]); expect(J.anR[1]).toBeCloseTo(DIM.ANK, 6); expect(J.anL[1]).toBeCloseTo(DIM.ANK, 6); }
  });
  it("weighted chin-ups: from a dead hang to the chin over the bar; palms toward you narrow, palms away wider", () => {
    ["chin_under", "chin_over"].forEach((id) => { const m = MOVES[id], hang = solve(m.at(0)), top = scan(id, (J) => -J.head[1]);
      expect(d(hang.shR, hang.wrR), id).toBeGreaterThan(0.54); expect(top.J.head[1] - 0.1, id).toBeGreaterThan(CHIN_BAR);
      expect(top.J.anR[1], id).toBeGreaterThan(0.4); expect(Math.abs(hang.wrR[1] - (CHIN_BAR - 0.05)), id).toBeLessThan(0.001); });
    const u = solve(MOVES.chin_under.at(0)), o = solve(MOVES.chin_over.at(0));
    expect(o.wrR[2]).toBeGreaterThan(u.wrR[2] + 0.08); expect(u.hR.y[0]).toBeGreaterThan(0.9); expect(o.hR.y[0]).toBeLessThan(-0.9);
  });
  it("wrist extension and wrist curl: the forearms and wrists stay where they are and only the hands move, palms down or palms up", () => {
    [["wrist_ext", 1], ["wrist_curl", -1]].forEach(([id, palm]) => { const m = MOVES[id], a = solve(m.at(0.3)), b = scan(id, (J) => -J.hR.x[1]).J;
      expect(d(a.wrR, b.wrR), id).toBeLessThan(1e-9); expect(d(a.elR, b.elR), id).toBeLessThan(1e-9);
      expect(a.hR.x[1], id).toBeLessThan(-0.55); expect(b.hR.x[1], id).toBeGreaterThan(0.7);
      expect(Math.sign(a.hR.y[1] + b.hR.y[1]), id).toBe(palm); expect(b.hL.x[1], id).toBeCloseTo(b.hR.x[1], 9); expect(a.gR + a.gL, id).toBe(2); });
  });
  it("the levers: arms straight down, the thumb side cocked forward and up, the little-finger side back and up", () => {
    const fwd = (id) => scan(id, (J) => -J.hR.x[0]).J.hR.x[0], back = (id) => scan(id, (J) => J.hR.x[0]).J.hR.x[0];
    expect(fwd("lever_thumb")).toBeGreaterThan(0.3); expect(back("lever_thumb")).toBeLessThan(-0.45);
    expect(back("lever_little")).toBeLessThan(-0.5); expect(fwd("lever_little")).toBeGreaterThan(0.25);
    ["lever_thumb", "lever_little"].forEach((id) => { const m = MOVES[id]; for (let i = 0; i <= 20; i++) { const J = solve(m.at(m.dur * i / 20)); expect(d(J.shR, J.wrR), id).toBeGreaterThan(0.54); expect(J.wrR[1], id).toBeCloseTo(0.9, 6); } });
  });
  it("forearm turns: thumbs up, tipped in until the palm faces down, back up, then out", () => {
    const m = MOVES.forearm_turns, start = solve(m.at(0)), inn = scan("forearm_turns", (J) => -J.hR.y[1]).J, out = scan("forearm_turns", (J) => J.hR.y[1]).J;
    expect(Math.abs(start.hR.y[1])).toBeLessThan(1e-9); expect(inn.hR.y[1]).toBeGreaterThan(0.9); expect(out.hR.y[1]).toBeLessThan(-0.9);
    expect(d(inn.wrR, out.wrR)).toBeLessThan(1e-9); expect(inn.hL.y[1]).toBeCloseTo(inn.hR.y[1], 9);
  });
  it("the home pushes: nothing moves while the push is on, and each side takes its turn", () => {
    ["wrist_push", "lever_push", "turn_push"].forEach((id) => { const m = MOVES[id]; let on = 0, prev = null;
      for (let i = 0; i <= 600; i++) { const q = m.at(m.dur * i / 600), k = Math.max(q.pu[0], q.pd[0]);
        if (k > 0.05 && prev && Math.max(prev.pu[0], prev.pd[0]) > 0.05) { on++; ["rh", "lh", "p", "c"].forEach((key) => expect(d(q[key], prev[key]), id + " " + key).toBeLessThan(1e-9)); }
        prev = q; }
      expect(on, id).toBeGreaterThan(200);
      expect(typeof m.props, id).toBe("function"); const mid = m.at(1.6), P = m.props(solve(mid), mid); expect(P.length, id).toBeGreaterThanOrEqual(4); P.forEach((x) => expect(x.ink, id).toBe("hot")); expect(m.props(solve(m.at(0.2)), m.at(0.2)), id).toEqual([]); });
    const w = MOVES.wrist_push, a = solve(w.at(1.6)), b = solve(w.at(w.dur / 2 + 1.6 + 0.8));
    expect(a.gR).toBe(1); expect(a.gL).toBe(0); expect(a.wrL[1]).toBeGreaterThan(a.wrR[1]); expect(b.gL).toBe(1); expect(b.gR).toBe(0); expect(b.wrR[1]).toBeGreaterThan(b.wrL[1]);
    const lv = solve(MOVES.lever_push.at(1.6)); expect(lv.gR + lv.gL).toBe(2); expect(lv.wrL[1] - lv.wrR[1]).toBeCloseTo(0.096, 3);
    /* the orange arm changes sides with the fist */
    expect(MOVES.wrist_push.swap).toBe(true); expect(MOVES.wrist_push.hot).toEqual(["faR", "hdR"]);
  });
  it("a hand gripping something is drawn as a fist, an open hand as a hand", () => {
    const shapes = (q) => layout(solve(q)).map((x) => x[0]);
    expect(shapes(MOVES.squat.at(0))).toContain("fistR"); expect(shapes(MOVES.squat.at(0))).toContain("fistL"); expect(shapes(MOVES.squat.at(0))).not.toContain("handR");
    expect(shapes(STAND)).toContain("handR"); expect(shapes(STAND)).not.toContain("fistR");
    const w = shapes(MOVES.wrist_push.at(1.6)); expect(w).toContain("fistR"); expect(w).toContain("handL");
  });
});

describe("which gym card shows which figure", () => {
  const card = (n, kind, id) => ({ n, kind: kind || "lift", item: id ? { id } : null });
  it("a main lift by its card's whole name, whatever the capitals; a top triple and a working-weight check too", () => {
    expect(figureOfGym(card("Back Squat"))).toEqual({ id: "squat", flip: false }); expect(figureOfGym(card("Back squat — top triple", "top")).id).toBe("squat");
    expect(figureOfGym(card("Bench press")).id).toBe("bench"); expect(figureOfGym(card("Working-Weight Check — Bench Press", "out")).id).toBe("bench");
    expect(figureOfGym(card("Trap Bar Deadlift")).id).toBe("trap_bar"); expect(figureOfGym(card("Trap bar deadlift — the strength set")).id).toBe("trap_bar");
    expect(figureOfGym(card("Weighted chin-up, palms toward you")).id).toBe("chin_under"); expect(figureOfGym(card("Weighted chin-up, palms toward you — top triple", "out")).id).toBe("chin_under");
    expect(figureOfGym(card("Weighted chin-up")).id).toBe("chin_over"); expect(figureOfGym(card("Weighted Chin-Ups")).id).toBe("chin_over");
  });
  it("a forearm exercise by its own id, a hold block or a slow one", () => {
    expect(Object.keys(GYM_IDS).sort()).toEqual(["s_t_llittle_h", "s_t_llittle_l", "s_t_lthumb_h", "s_t_lthumb_l", "s_t_turns_h", "s_t_turns_l", "s_t_wcurl_h", "s_t_wcurl_l", "s_t_wext_h", "s_t_wext_l"]);
    expect(figureOfGym(card("Wrist extension hold", "lift", "s_t_wext_h")).id).toBe("wrist_ext"); expect(figureOfGym(card("Wrist curl, slow", "lift", "s_t_wcurl_l")).id).toBe("wrist_curl");
    expect(figureOfGym(card("Thumb-side lever hold", "lift", "s_t_lthumb_h")).id).toBe("lever_thumb"); expect(figureOfGym(card("Little-finger-side lever, slow", "lift", "s_t_llittle_l")).id).toBe("lever_little");
    expect(figureOfGym(card("Forearm Turns", "lift", "s_t_turns_h")).id).toBe("forearm_turns");
  });
  it("nothing for another exercise, a round, a circuit, a pair's own heading or a one-hand test", () => {
    ["Pause Squat", "Speed Squat", "Bulgarian Split Squat", "Bench press, touch and go", "Bench Throw", "Trap Bar Jump", "Romanian Deadlift", "Weighted Chin-Ups + The Muscle-Up Line", "Chin-up test", "Wrist extension hold"]
      .forEach((n) => expect(figureOfGym(card(n)), n).toBe(null));
    expect(figureOfGym(card("Back Squat", "round"))).toBe(null); expect(figureOfGym(card("Bench Press + Weighted Chin-Up", "pair"))).toBe(null);
    expect(figureOfGym(card("Back Squat", "warm"))).toBe(null); expect(figureOfGym(card("Wrist extension, heaviest 5", "out", "s_tn_wext"))).toBe(null);
    expect(figureOfGym(null)).toBe(null); expect(figureOfGym({})).toBe(null);
  });
  it("the home pushes for the forearms: all three cards; the older wrist push, arm out in front, has none", () => {
    const fig = (c) => { const f = figureOf(c); return f ? f.id + (f.flip ? " flipped" : "") : ""; };
    expect(homePushCards("forearm", "7 out of 10").map((c) => c.n + " = " + fig(c))).toEqual(["WRIST PUSHES = wrist_push", "LEVER PUSHES = lever_push", "TURN PUSHES = turn_push"]);
    const old = UPPER_PUSH_CARDS.find((c) => c.n === "WRIST PUSHES"); expect(old).toBeTruthy(); expect(figureOf(old)).toBe(null);
    homePushCards("hip", "7 out of 10").forEach((c) => expect(figureOf(c), c.n).toBe(null));
  });
  it("the home pushes for the shoulders, the calf, the knee and the ankles (brief 54): every card; the hip pair has none yet", () => {
    const fig = (c) => { const f = figureOf(c); return f ? f.id + (f.flip ? " flipped" : "") : ""; };
    const got = (a) => homePushCards(a, "7 out of 10").map((c) => c.n + " = " + fig(c));
    expect(got("shoulder")).toEqual(["TURN-OUT PUSH, THEN TURN-IN PUSH = shoulder_turn", "THUMBS-UP RAISE PUSH = raise_push"]);
    expect(got("leg")).toEqual(["CALF PUSH = calf_push", "KNEE PUSH = knee_push"]);
    expect(got("ankle")).toEqual(["ANKLE TURN-OUT PUSH, THEN TURN-IN PUSH = ankle_push", "TOE PULL PUSH = toe_pull"]);
    expect(got("hip")).toEqual(["COPENHAGEN LIFTS = ", "STAR SIDE PLANK = "]);
  });
});

/* ---------------- brief 54: the morning block's rows, and what the new figures do ---------------- */
describe("which row of the morning block shows which figure", () => {
  const row = (n, lv, level) => { const f = figureOfRow({ n, lv: lv || null }, lv ? levelLine({ [lv]: level || 1 }, lv) : ""); return f ? f.id : ""; };
  it("a row by its whole name, a ladder's row by its name and its ladder, for the level it shows", () => {
    expect(row("Wrist rocks")).toBe("wrist_rocks"); expect(row("Leg swings")).toBe("leg_swings"); expect(row("World's greatest stretch")).toBe("worlds");
    expect(row("A-skips")).toBe("a_skips"); expect(row("Suitcase carry")).toBe("suitcase"); expect(row("Cable external rotation at shoulder height")).toBe("cable_turn");
    expect(row("The bear line", "pm_bear")).toBe("bear_walk"); expect(row("The crab line", "pm_crab")).toBe("crab_walk"); expect(row("The squat line", "pm_squat")).toBe("low_walk");
    expect(row("Cossack squats", "mv_cossack")).toBe("cossack_1"); expect(row("Cossack squats", "mv_cossack", 2)).toBe("cossack_2");
    /* a level not drawn yet, a ladder under another name, a ladder's row with no ladder, and rows that are not these moves */
    expect(row("Cossack squats", "mv_cossack", 3)).toBe(""); expect(row("The bear line", "pm_bear", 2)).toBe(""); expect(row("The squat line", "pm_squat", 2)).toBe("");
    expect(row("The squat line", "pm_bear")).toBe(""); expect(row("Cossack squats")).toBe(""); expect(row("Turkish get-up", "mv_getup")).toBe("");
    ["Easy bike", "Leg swings, slow", "Skips", "Bar", "20 m @ 60%", "Ring support hold", "Bodyweight dips", "Broad jumps", "Bike sprints"].forEach((n) => expect(row(n), n).toBe(""));
    expect(figureOfRow(null, "")).toBe(null); expect(figureOfRow({}, "")).toBe(null);
    Object.keys(ROW_LADDERS).forEach((n) => expect(BY_LEVEL[ROW_LADDERS[n]], n).toBeTruthy());
  });
  it("the six mornings from 14 December: which rows have a figure at level 1, and which wait", () => {
    const got = (k) => OPROTO[k].i.filter((r) => r[1]).map((r) => r[0] + " = " + row(r[0], r[2]));
    expect(got("O_MV_THU_P")).toEqual(["Wrist rocks = wrist_rocks", "The bear line = bear_walk", "The crab line = crab_walk",
      "Cable external rotation at shoulder height = cable_turn", "Then two easy throws of each = "]);
    expect(got("O_MV_TUE_P")).toEqual(["Easy bike = ", "Leg swings = leg_swings", "Wrist rocks = wrist_rocks", "The bear line = bear_walk", "The squat line = low_walk",
      "World's greatest stretch = worlds", "A-skips = a_skips", "20 m @ 60% = ", "20 m @ 75% = ", "20 m @ 90% = "]);
    expect(got("O_MV_WED_P").slice(0, 5)).toEqual(["Easy bike = ", "Wrist rocks = wrist_rocks", "The bear line = bear_walk", "The squat line = low_walk", "Cossack squats = cossack_1"]);
    expect(got("O_MV_SUN_P").filter((x) => !/ = $/.test(x))).toEqual(["Wrist rocks = wrist_rocks", "The bear line = bear_walk", "The crab line = crab_walk", "Suitcase carry = suitcase"]);
  });
});

describe("the figures of brief 54 do what their cards say", () => {
  const each = (id, f, n) => { const m = MOVES[id]; for (let i = 0; i <= (n || 120); i++) { const q = m.at(m.dur * i / (n || 120)); f(solve(q), q, m.dur * i / (n || 120)); } };
  const most = (id, f) => { let v = -1e9; each(id, (J, q) => { v = Math.max(v, f(J, q)); }); return v; };
  it("deep squat: the hips stay below the knees with the heels down; both arms overhead only at level 3", () => {
    ["deep_squat_1", "deep_squat_2", "deep_squat_3"].forEach((id) => { each(id, (J) => { expect(J.hpR[1], id).toBeLessThan(J.knR[1]); expect(J.hpL[1], id).toBeLessThan(J.knL[1]); expect(J.anR[1], id).toBeCloseTo(DIM.ANK, 6); expect(J.anL[1], id).toBeCloseTo(DIM.ANK, 6); });
      expect(most(id, (J) => J.wrR[1] - J.head[1]), id).toBeGreaterThan(0.05); expect(most(id, (J) => J.wrL[1] - J.head[1]), id).toBeGreaterThan(0.05); });
    const bothUp = (id) => most(id, (J) => Math.min(J.wrR[1], J.wrL[1]) - J.head[1]);
    expect(bothUp("deep_squat_3")).toBeGreaterThan(0.05); expect(bothUp("deep_squat_1")).toBeLessThan(0); expect(bothUp("deep_squat_2")).toBeLessThan(0);
    expect(solve(MOVES.deep_squat_1.at(0)).gR).toBe(1); expect(solve(MOVES.deep_squat_2.at(0)).gR).toBe(0);
  });
  it("the low walk: thighs level with the floor and the head never bobs", () => {
    let lo = 9, hi = -9; each("low_walk", (J) => { expect(Math.abs(J.hpR[1] - J.knR[1])).toBeLessThan(0.07); expect(Math.abs(J.hpL[1] - J.knL[1])).toBeLessThan(0.07); lo = Math.min(lo, J.head[1]); hi = Math.max(hi, J.head[1]); });
    expect(hi - lo).toBeLessThan(1e-6);
  });
  it("90/90 to kneeling: up onto both knees, then down to the other side; a longer hold at level 3", () => {
    ["kneel_1", "kneel_2", "kneel_3"].forEach((id) => { const m = MOVES[id], top = solve(m.at(2.9)), a = solve(m.at(0.3)), half = id === "kneel_3" ? 8.61 : 6.31, b = solve(m.at(half + 0.3));
      expect(top.p[1], id).toBeGreaterThan(0.44); expect(top.knR[1], id).toBeLessThan(0.12); expect(top.knL[1], id).toBeLessThan(0.12); expect(a.p[1], id).toBeLessThan(0.14);
      /* sitting to the other side is the first sit mirrored */
      expect(d(b.anL, [a.anR[0], a.anR[1], -a.anR[2]]), id).toBeLessThan(1e-6); expect(d(b.anR, [a.anL[0], a.anL[1], -a.anL[2]]), id).toBeLessThan(1e-6); });
    expect(MOVES.kneel_3.dur - MOVES.kneel_2.dur).toBeCloseTo(4.6, 6);
    expect(solve(MOVES.kneel_1.at(0.3)).wrR[1]).toBeLessThan(0.04); expect(solve(MOVES.kneel_2.at(0.3)).wrR[1]).toBeGreaterThan(0.4);
  });
  it("floor to standing: from sitting cross-legged to standing with the legs still crossed, and the other leg in front the second time", () => {
    ["floor_stand_1", "floor_stand_2"].forEach((id) => { const m = MOVES[id], sit = solve(m.at(0.3)), up = solve(m.at(5)), sit2 = solve(m.at(m.dur / 2 + 0.3));
      expect(sit.p[1], id).toBeLessThan(0.14); expect(up.p[1], id).toBeGreaterThan(0.9); expect(up.anR[2], id).toBeLessThan(up.anL[2]);
      expect(sit.anR[0], id).toBeGreaterThan(sit.anL[0]); expect(sit2.anL[0], id).toBeGreaterThan(sit2.anR[0]); });
    expect(most("floor_stand_2", (J) => -Math.min(J.wrR[1], J.wrL[1]))).toBeLessThan(-0.3);
    let one = 9; each("floor_stand_1", (J) => { one = Math.min(one, J.wrR[1]); }); expect(one).toBeLessThan(0.04);
  });
  it("seated hip march: one heel lifts about 5 cm and nothing else moves; the hands where the level says", () => {
    ["hip_march_1", "hip_march_2", "hip_march_3"].forEach((id) => { const a = solve(MOVES[id].at(0.3)), b = solve(MOVES[id].at(2.5));
      expect(b.anR[1] - a.anR[1], id).toBeGreaterThan(0.04); expect(b.anR[1] - a.anR[1], id).toBeLessThan(0.07); expect(d(a.anL, b.anL), id).toBeLessThan(1e-9); expect(d(a.c, b.c), id).toBeLessThan(1e-9); });
    const h = (id) => solve(MOVES[id].at(0)).wrR; expect(h("hip_march_1")[0]).toBeLessThan(0.1); expect(h("hip_march_2")[0]).toBeGreaterThan(0.3); expect(h("hip_march_3")[1]).toBeGreaterThan(0.25);
  });
  it("seated turn, seated reach, pigeon, knee to wall: the part that should move does, the part that shouldn't stays", () => {
    let lo = 9, hi = -9; each("seated_turn", (J, q) => { const a = Math.atan2(-q.cl[0], q.cl[2]); lo = Math.min(lo, a); hi = Math.max(hi, a); expect(d(q.p, [0, 0.13, 0])).toBeLessThan(1e-9); });
    expect(hi).toBeGreaterThan(0.85); expect(lo).toBeLessThan(-0.85);
    each("seated_reach", (J) => { expect(J.knR[1]).toBeLessThan(0.16); expect(J.knL[1]).toBeLessThan(0.16); }); expect(most("seated_reach", (J) => J.wrR[0])).toBeGreaterThan(0.75);
    each("pigeon", (J) => { expect(J.anL[0]).toBeLessThan(-0.8); expect(J.knL[1]).toBeLessThan(0.1); });
    ["knee_wall", "knee_wall_w"].forEach((id) => { let k0 = 9, k1 = -9; each(id, (J) => { expect(J.anR[1], id).toBeCloseTo(DIM.ANK, 6); expect(J.knR[0], id).toBeLessThan(0.57); k0 = Math.min(k0, J.knR[0]); k1 = Math.max(k1, J.knR[0]); });
      expect(k1 - k0, id).toBeGreaterThan(0.1); });
    expect(solve(MOVES.knee_wall_w.at(0)).gR).toBe(1); expect(solve(MOVES.knee_wall.at(0)).gR).toBe(0); expect(typeof MOVES.knee_wall_w.props).toBe("function");
  });
  it("the home pushes: nothing moves while the push is on, the arrows show only then, and a one-leg push changes legs", () => {
    ["shoulder_turn", "raise_push", "calf_push", "knee_push", "ankle_push", "toe_pull", "neck_push"].forEach((id) => { const m = MOVES[id]; let on = 0, prev = null;
      for (let i = 0; i <= 600; i++) { const q = m.at(m.dur * i / 600), k = Math.max(q.pu[0], (q.pd || [0])[0]);
        if (k > 0.05 && prev && Math.max(prev.pu[0], (prev.pd || [0])[0]) > 0.05) { on++; ["rh", "lh", "rf", "lf", "p", "c", "hd"].forEach((key) => expect(d(q[key] || [0, 0, 0], prev[key] || [0, 0, 0]), id + " " + key).toBeLessThan(1e-9)); }
        prev = q; }
      expect(on, id).toBeGreaterThan(id === "neck_push" ? 100 : 150);
      const hot = (t) => m.props(solve(m.at(t)), m.at(t)).filter((x) => x.ink === "hot").length;
      if (id !== "neck_push") { expect(hot(1.6), id).toBeGreaterThanOrEqual(2); expect(hot(0.2), id).toBe(0); } });
    ["calf_push", "knee_push", "toe_pull"].forEach((id) => { const m = MOVES[id], a = solve(m.at(1.6)), b = solve(m.at(m.dur / 2 + 1.6)); expect(m.swap, id).toBe(true);
      expect(d(a.anR, [b.anL[0], b.anL[1], -b.anL[2]]), id).toBeLessThan(1e-6); expect(Math.abs(a.anR[1] - a.anL[1]), id).toBeGreaterThan(0.02); });
    /* the calf push: the heel an inch up; the knee push: the shin a third of the way to straight */
    const calf = solve(MOVES.calf_push.at(1.6)); expect(calf.anR[1] - calf.anL[1]).toBeCloseTo(0.025, 3);
    const knee = solve(MOVES.knee_push.at(1.6)), ang = Math.atan2(knee.anR[0] - knee.knR[0], knee.knR[1] - knee.anR[1]) * 180 / Math.PI; expect(ang).toBeGreaterThan(24); expect(ang).toBeLessThan(36);
    /* the shoulder push: elbows by the ribs, hands closer than the elbows, then fists together */
    const sh = solve(MOVES.shoulder_turn.at(1.6)), tog = solve(MOVES.shoulder_turn.at(10)); expect(sh.wrR[2]).toBeLessThan(sh.elR[2]); expect(sh.elR[2]).toBeLessThan(0.3); expect(sh.gR + sh.gL).toBe(2);
    expect(tog.wrR[2] - tog.wrL[2]).toBeLessThan(0.14); expect(sh.wrR[2] - sh.wrL[2]).toBeGreaterThan(0.2);
  });
  it("the morning block: the Cossack squat, the cable turn, the carry, the skips, the swings and the wrist rocks", () => {
    ["cossack_1", "cossack_2"].forEach((id) => { const low = solve(MOVES[id].at(3.5)), top = solve(MOVES[id].at(0.2));
      expect(low.hpR[1], id).toBeLessThan(low.knR[1]); expect(d(low.hpL, low.anL), id).toBeGreaterThan(0.83); expect(low.anR[1], id).toBeCloseTo(DIM.ANK, 6); expect(top.p[1], id).toBeGreaterThan(0.8);
      const other = solve(MOVES[id].at(MOVES[id].dur / 2 + 3.5)); expect(other.hpL[1], id).toBeLessThan(other.knL[1]); });
    expect(solve(MOVES.cossack_1.at(3.5)).gL).toBe(1); expect(solve(MOVES.cossack_2.at(3.5)).gL).toBe(0); expect(MOVES.cossack_1.props.length).toBe(1);
    /* level 1: at the bottom the inside hand is on the upright itself */
    const held = solve(MOVES.cossack_1.at(3.5)).wrL, post = MOVES.cossack_1.props[0].box; expect(Math.abs(held[0] - post[0])).toBeLessThan(0.06); expect(Math.abs(held[2] - post[2])).toBeLessThan(0.06);
    let e0 = null, lo = 9, hi = -9; each("cable_turn", (J) => { e0 = e0 || J.elR; expect(d(J.elR, e0)).toBeLessThan(0.012); expect(Math.abs(J.elR[1] - J.shR[1])).toBeLessThan(0.03); lo = Math.min(lo, J.wrR[1] - J.elR[1]); hi = Math.max(hi, J.wrR[1] - J.elR[1]); });
    expect(lo).toBeLessThan(0.01); expect(hi).toBeGreaterThan(0.25);
    each("suitcase", (J, q) => { expect(Math.abs(q.c[2] - q.p[2])).toBeLessThan(1e-9); expect(J.gR).toBe(1); expect(J.wrR[1]).toBeLessThan(0.95); }); expect(MOVES.suitcase.travel(1)[0]).toBeGreaterThan(0.2);
    expect(most("a_skips", (J) => J.knR[1] - J.hpR[1])).toBeGreaterThan(-0.03); expect(most("a_skips", (J) => J.knL[1] - J.hpL[1])).toBeGreaterThan(-0.03);
    expect(most("leg_swings", (J) => J.anR[0])).toBeGreaterThan(0.5); expect(most("leg_swings", (J) => -J.anR[0])).toBeGreaterThan(0.4); expect(most("leg_swings", (J) => J.anR[2])).toBeGreaterThan(0.5); expect(most("leg_swings", (J) => -J.anR[2])).toBeGreaterThan(0.2);
    each("leg_swings", (J) => expect(J.anL[1]).toBeCloseTo(DIM.ANK, 6));
    each("wrist_rocks", (J) => { expect(J.wrR[1]).toBeLessThan(0.09); expect(J.knR[1]).toBeLessThan(0.12); });
    expect(most("worlds", (J) => J.wrR[1])).toBeGreaterThan(1.1); each("worlds", (J) => expect(J.wrL[1]).toBeLessThan(0.04));
  });
});

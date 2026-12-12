import { describe, it, expect } from "vitest";
import { DIM, solve, strain, mirror, seq, len, sub, lapAt } from "./figure.js";
import { MOVES, FLOW_NET, CHIN_BAR } from "./moves.js";
import { VIEWS, layout } from "./figure-gl.js";
import { ONE, TWO, NEEDS, BY_LEVEL, GYM_IDS, GYM_NAMES, GYM_ID_NAMES, GYM_LADDERS, ROWS, ROW_LADDERS, LADDER_CARD, figureOf, figureOfGym, figureOfRow, levelOn } from "./showme.js";
import { OPROTO } from "./movex.js";
import { homeHipCards } from "./routines.js";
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
   · (brief 55) the rest of the gym: every exercise card of Strength,
     Power and Physique by its own item's id, a card that is only
     ticked never by its name; the hip pair and the Turkish get-up by
     level; and each new figure does what its card says
   · (brief 54) the flow evenings have a figure on every card, the
     ladders' own for each level drawn so far; the shoulder, calf,
     knee and ankle pushes have theirs; a row of the morning block
     gets a figure only for its own move; and each new figure does
     what its card says
   · (brief 56) levels 2 and 3 of the eight primal lines and the
     Cossack squat's weight at the chest each do what their level
     says; and the player starts a figure again every lap, the floor
     running on and a two-sided figure back on its first side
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
        /* a jump or a throw is fast, and says so (fast, in metres a second); one that ends somewhere else starts again with a cut, and says so */
        if (prev && !(m.cut && t > m.dur - 0.1)) Object.keys(now).forEach((k) => expect(d(now[k], prev[k]) * 30, id + " " + k + " at " + t.toFixed(2) + " s").toBeLessThan(m.fast || 3.2));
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
    const own = (w, lv) => got(w, lv).filter((x) => /= (deep_|floor_|low_walk|squat_|kneel_|hip_|pigeon|neck_push|crab_reach|seated_|behind_|knee_wall)/.test(x) || / = $/.test(x));
    expect(got("A").filter((x) => / = $/.test(x))).toEqual([]); expect(got("B").filter((x) => / = $/.test(x))).toEqual([]);
    expect(own("A")).toEqual(["DEEP SQUAT = deep_squat_1", "FLOOR HIP EXTENSION = floor_hip", "THE SQUAT LINE = low_walk", "90/90 TO KNEELING = kneel_1", "FLOOR TO STANDING = floor_stand_1",
      "SEATED HIP MARCH = hip_march_1", "HIP FLEXOR AND HAMSTRING — RIGHT FOOT FORWARD = hip_ham", "HIP FLEXOR AND HAMSTRING — LEFT FOOT FORWARD = hip_ham flipped",
      "PIGEON — RIGHT LEG IN FRONT = pigeon", "PIGEON — LEFT LEG IN FRONT = pigeon flipped"]);
    expect(own("B")).toEqual(["NECK RANGE WITH PUSHES = neck_push", "CRAB REACH = crab_reach", "SEATED TURN = seated_turn", "SEATED REACH = seated_reach",
      "BEHIND-THE-BACK SHOULDER STRETCH = behind_back", "LOADED KNEE TO WALL — RIGHT FOOT FORWARD = knee_wall", "LOADED KNEE TO WALL — LEFT FOOT FORWARD = knee_wall flipped"]);
    /* each ladder's own figure for its level; the squat line past its duck walk has none yet */
    const up = { mv_squat: 3, mv_kneel: 3, mv_floor: 2, mv_slr: 2, mv_ktw: 2, pm_squat: 2 };
    expect(own("A", { pm_squat: 3 })[2]).toBe("THE SQUAT LINE = squat_3"); expect(own("A", { pm_squat: 4 })[2]).toBe("THE SQUAT LINE = ");
    expect(own("A", up)).toEqual(["DEEP SQUAT = deep_squat_3", "FLOOR HIP EXTENSION = floor_hip", "THE SQUAT LINE = squat_2", "90/90 TO KNEELING = kneel_3", "FLOOR TO STANDING = floor_stand_2",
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
    expect(figureOf(Object.assign({}, c, { level: c.level.replace("LEVEL 1 OF", "LEVEL 2 OF") })).id).toBe("long_2");
    expect(figureOf(Object.assign({}, c, { level: c.level.replace("LEVEL 1 OF", "LEVEL 4 OF") }))).toBe(null);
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
    expect(Object.keys(GYM_IDS).filter((k) => /^s_t_(wext|wcurl|lthumb|llittle|turns)_/.test(k)).sort()).toEqual(["s_t_llittle_h", "s_t_llittle_l", "s_t_lthumb_h", "s_t_lthumb_l", "s_t_turns_h", "s_t_turns_l", "s_t_wcurl_h", "s_t_wcurl_l", "s_t_wext_h", "s_t_wext_l"]);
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
    /* brief 56: levels 2 and 3 of the lines; the Cossack squat's weight at the chest from level 3 */
    expect(row("The bear line", "pm_bear", 2)).toBe("bear_2"); expect(row("The bear line", "pm_bear", 3)).toBe("bear_3"); expect(row("The crab line", "pm_crab", 2)).toBe("crab_2"); expect(row("The crab line", "pm_crab", 3)).toBe("crab_3");
    expect(row("The squat line", "pm_squat", 2)).toBe("squat_2"); expect(row("The squat line", "pm_squat", 3)).toBe("squat_3");
    [3, 4, 5].forEach((n) => expect(row("Cossack squats", "mv_cossack", n)).toBe("cossack_3"));
    /* a level not drawn yet, a ladder under another name, a ladder's row with no ladder, and rows that are not these moves */
    expect(row("The bear line", "pm_bear", 4)).toBe(""); expect(row("The crab line", "pm_crab", 4)).toBe(""); expect(row("The squat line", "pm_squat", 4)).toBe("");
    expect(row("The squat line", "pm_bear")).toBe(""); expect(row("Cossack squats")).toBe(""); expect(row("Turkish get-up")).toBe("");
    ["Easy bike", "Leg swings, slow", "Skips", "Bar", "20 m @ 60%", "Bike sprints", "Practice throws", "Then two easy throws of each", "Push-up", "Dips", "Box jumps"].forEach((n) => expect(row(n), n).toBe(""));
    /* brief 55: the ring hold, the dips, the jumps and the passes; the Turkish get-up with a shoe at level 1 and the weight from level 2 */
    expect(row("Ring support hold")).toBe("ring_support"); expect(row("Bodyweight dips")).toBe("dip_bw"); expect(row("Broad jumps")).toBe("broad_jump");
    expect(row("Then three easy box jumps")).toBe("box_jump"); expect(row("Med-ball chest passes")).toBe("chest_pass");
    expect([1, 2, 3, 4, 5].map((n) => row("Turkish get-up", "mv_getup", n))).toEqual(["getup_1", "getup_2", "getup_2", "getup_2", "getup_2"]);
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
    expect(got("O_MV_SUN_P").filter((x) => !/ = $/.test(x))).toEqual(["Wrist rocks = wrist_rocks", "The bear line = bear_walk", "The crab line = crab_walk", "Turkish get-up = getup_1", "Suitcase carry = suitcase",
      "Broad jumps = broad_jump", "Med-ball chest passes = chest_pass"]);
    expect(got("O_MV_MON_P").filter((x) => /Ring|dips/.test(x))).toEqual(["Ring support hold = ring_support", "Bodyweight dips = dip_bw"]);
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

/* ---------------- brief 55: the rest of the gym ---------------- */
describe("which gym card shows which figure (brief 55)", () => {
  const card = (n, kind, id, lv) => ({ n, kind: kind || "lift", item: id ? { id, lv } : undefined });
  const fig = (n, kind, id, lv, line) => { const f = figureOfGym(card(n, kind, id, lv), line); return f ? f.id : ""; };
  it("every exercise by its own item's id: the tendon cards, the lifts, the trunk, the neck, the jumps, the throws and the sled", () => {
    const want = { s_t_calf_l: "calf_smith", s_t_calf_h: "calf_smith_hold", s_t_knee_l: "leg_ext", s_t_knee_h: "leg_ext_hold", s_tn_legext: "leg_ext", s_t_scalf_l: "seated_calf", s_t_scalf_h: "seated_calf_hold",
      s_calf: "towel_calf", s_tn_calf: "towel_calf", s_t_aout_l: "ankle_out", s_t_aout_h: "ankle_out", s_tn_aout: "ankle_out", s_t_ain_l: "ankle_in", s_t_ain_h: "ankle_in", s_t_toe_l: "toe_cable", s_t_toe_h: "toe_cable",
      s_t_ero_l: "cable_out", s_t_ero_h: "cable_out", s_tn_ero: "cable_out", s_t_eri_l: "cable_in", s_t_eri_h: "cable_in", s_t_scap_l: "thumbs_raise", s_t_scap_h: "thumbs_raise",
      nordic: "nordic", rdl: "rdl", s_lmpush: "landmine_press", s_ppspeed: "landmine_press", s_landrot: "landmine_rot", s_csrow: "cs_row", s_csshrug: "cs_shrug", s_dip: "dip", s_dblat: "lat_raise",
      s_tbshrug: "tb_shrug", s_preacher: "preacher", s_ohtri: "oh_tri", s_sidebend: "side_bend", s_bkext: "back_ext", mv11: "back_hold", throw: "bench_throw", s_pullup: "pull_up",
      s_crunch: "cable_crunch", s_deadbug: "dead_bug", s_situp: "decline_situp", hlr: "hang_raise", abwheel: "ab_wheel", s_chop_hi: "woodchop_hi", s_chop_lo: "woodchop_lo", s_drops: "mb_drops", s_drops_sun: "mb_drops",
      s_neckside: "side_neck", s_neckc: "neck_curl", s_necke: "neck_ext", s_kneelbox: "kneel_box", s_react: "depth_jump", s_bj: "broad_jump", s_tbjump: "tb_jump",
      s_scoop: "scoop_throw", s_scoop_thu: "scoop_throw", s_shotput: "shotput_throw", s_hookthrow: "hook_throw", s_chestpass: "chest_pass", s_rthrow: "far_throw" };
    Object.keys(want).forEach((id) => { expect(fig("Any name", "lift", id), id).toBe(want[id]); expect(fig("Any name", "chk", id), id).toBe(want[id]); expect(fig("Any name", "out", id), id).toBe(want[id]); });
    /* with the forearm five, the three ids kept to one name each and nothing else */
    const all = Object.assign({}, want, { rfess: "bulgarian", boxjump: "box_jump", sled: "sled", s_t_wext_h: "wrist_ext", s_t_wext_l: "wrist_ext", s_t_wcurl_h: "wrist_curl", s_t_wcurl_l: "wrist_curl", s_t_lthumb_h: "lever_thumb",
      s_t_lthumb_l: "lever_thumb", s_t_llittle_h: "lever_little", s_t_llittle_l: "lever_little", s_t_turns_h: "forearm_turns", s_t_turns_l: "forearm_turns" });
    expect(GYM_IDS).toEqual(all);
  });
  it("an id two programmes share is kept to the name it was drawn for; a card that is only ticked never gets a figure by its name", () => {
    expect(GYM_ID_NAMES).toEqual({ rfess: ["bulgarian split squat"], boxjump: ["box jumps"], sled: ["heavy sled sprint"] });
    expect(fig("Bulgarian Split Squat", "lift", "rfess")).toBe("bulgarian"); expect(fig("Split Squat, Rear Foot Elevated", "lift", "rfess")).toBe("");
    expect(fig("Box Jumps", "chk", "boxjump")).toBe("box_jump"); expect(fig("Box jump", "chk", "boxjump")).toBe("");
    expect(fig("Heavy Sled Sprint", "out", "sled")).toBe("sled"); expect(fig("Heavy Sled Sprints", "out", "sled")).toBe("");
    ["Back Squat", "Bench Press", "Trap Bar Deadlift", "Weighted Chin-Up"].forEach((n) => { expect(fig(n, "chk"), n).toBe(""); expect(fig(n, "chk", "s_none"), n).toBe(""); });
    expect(fig("Back Squat", "lift")).toBe("squat"); expect(fig("Flying Sprints, Outside", "chk", "s_sprint")).toBe(""); expect(fig("Wrist extension, heaviest 5", "out", "s_tn_wext")).toBe("");
    ["round", "pair", "warm", "eng", "review"].forEach((k) => expect(fig("Nordic Curls", k, "nordic"), k).toBe(""));
  });
  it("the hip pair in the gym and at home, and the get-up: the figure for the level", () => {
    expect(GYM_LADDERS).toEqual({ s_copenlift: "mv_copen", s_star: "mv_star" });
    const line = (id, n) => levelLine({ [id]: n }, id);
    expect([1, 2, 3].map((n) => fig("Copenhagen lifts", "chk", "s_copenlift", "mv_copen", line("mv_copen", n)))).toEqual(["copen_1", "copen_2", "copen_3"]);
    expect([1, 2, 3].map((n) => fig("Star side plank", "chk", "s_star", "mv_star", line("mv_star", n)))).toEqual(["star_1", "star_2", "star_3"]);
    /* no level line, or the item not on its ladder: nothing */
    expect(fig("Copenhagen lifts", "chk", "s_copenlift", "mv_copen", "")).toBe(""); expect(fig("Copenhagen lifts", "chk", "s_copenlift", "mv_star", line("mv_star", 1))).toBe(""); expect(fig("Copenhagen lifts", "chk", "s_copenlift")).toBe("");
    const home = (lv) => homeHipCards(lv).map((c) => { const f = figureOf(c); return c.n + " = " + (f ? f.id : ""); });
    expect(home({})).toEqual(["COPENHAGEN LIFTS = copen_1", "STAR SIDE PLANK = star_1"]); expect(home({ mv_copen: 3, mv_star: 2 })).toEqual(["COPENHAGEN LIFTS = copen_3", "STAR SIDE PLANK = star_2"]);
    expect(BY_LEVEL.mv_getup).toEqual(["getup_1", "getup_2", "getup_2", "getup_2", "getup_2"]);
  });
});

describe("the figures of brief 55 do what their cards say", () => {
  const each = (id, f, n) => { const m = MOVES[id]; for (let i = 0; i <= (n || 120); i++) { const t = m.dur * i / (n || 120), q = m.at(t); f(solve(q), q, t); } };
  const most = (id, f) => { let v = -1e9; each(id, (J, q, t) => { v = Math.max(v, f(J, q, t)); }); return v; };
  const least = (id, f) => -most(id, (J, q, t) => -f(J, q, t));
  const still = (id, keys, tol) => { let a = null; each(id, (J) => { a = a || J; keys.forEach((k) => expect(d(J[k], a[k]), id + " " + k).toBeLessThan(tol || 1e-6)); }); };
  const props = (id, t) => { const m = MOVES[id], q = m.at(t); return typeof m.props === "function" ? m.props(solve(q), q) : m.props || []; };
  const norm = (v) => { const l = len(v); return [v[0] / l, v[1] / l, v[2] / l]; };
  it("the calf, the knee and the seated calf: the slow lift goes all the way, the hold stops where the card says", () => {
    const heel = (id) => [least(id, (J) => J.anR[1]), most(id, (J) => J.anR[1])];
    const a = heel("calf_smith"), b = heel("calf_smith_hold"), level = 0.148 + 0.137 * 0.34;
    expect(a[0]).toBeLessThan(level - 0.025); expect(a[1]).toBeGreaterThan(level + 0.04); expect(b[0]).toBeLessThan(level - 0.025); expect(Math.abs(b[1] - level)).toBeLessThan(0.004);
    each("calf_smith", (J) => { expect(J.anL[1] - J.anR[1]).toBeGreaterThan(0.2); expect(d(J.hpR, J.anR)).toBeGreaterThan(0.84); expect(J.gR + J.gL).toBe(2); });
    const c = heel("seated_calf"), e = heel("seated_calf_hold"); expect(c[1] - c[0]).toBeGreaterThan(0.07); expect(e[1] - e[0]).toBeLessThan(0.045); expect(e[1] - e[0]).toBeGreaterThan(0.025);
    each("seated_calf", (J) => expect(J.anL[1]).toBeCloseTo(DIM.ANK, 6));
    const t = heel("towel_calf"); expect(t[1] - t[0]).toBeGreaterThan(0.07); each("towel_calf", (J) => expect(Math.abs(J.anR[1] - J.anL[1])).toBeLessThan(1e-9));
    const shin = (id) => most(id, (J) => Math.atan2(J.anR[0] - J.knR[0], J.knR[1] - J.anR[1]) * 180 / Math.PI);
    expect(shin("leg_ext")).toBeGreaterThan(84); expect(shin("leg_ext_hold")).toBeGreaterThan(27); expect(shin("leg_ext_hold")).toBeLessThan(33);
    still("leg_ext", ["anL", "p", "c"], 1e-6); still("leg_ext", ["knR"], 0.035); expect(props("leg_ext", 2).length).toBe(5);
  });
  it("the ankle turns, the toe pull, the cable turns and the thumbs-up raise: only the working part moves", () => {
    still("ankle_out", ["anR", "anL", "knR", "p", "c"], 1e-6); still("ankle_in", ["anR", "anL", "knL", "p", "c"], 1e-6); still("toe_cable", ["anR", "anL", "p", "c"], 1e-6);
    const turn = (id, k) => { const m = MOVES[id], a = m.at(0.2)[k], b = m.at(2.8)[k]; return Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) * 180 / Math.PI; };
    expect(turn("ankle_out", "rfd")).toBeGreaterThan(40); expect(turn("ankle_out", "lfd")).toBeLessThan(1e-6); expect(turn("ankle_in", "lfd")).toBeGreaterThan(40); expect(turn("ankle_in", "rfd")).toBeLessThan(1e-6);
    expect(MOVES.ankle_out.at(2.8).rfd[2]).toBeGreaterThan(MOVES.ankle_out.at(0.2).rfd[2]); expect(MOVES.ankle_in.at(2.8).lfd[2]).toBeGreaterThan(MOVES.ankle_in.at(0.2).lfd[2]);
    expect(turn("toe_cable", "rfd")).toBeGreaterThan(45); expect(MOVES.toe_cable.at(2.8).rfd[0]).toBeLessThan(0);
    still("cable_out", ["elR", "p", "c"], 0.02); still("cable_in", ["elL", "p", "c"], 0.02);
    const out0 = solve(MOVES.cable_out.at(0.2)), out1 = solve(MOVES.cable_out.at(2.8)); expect(out0.wrR[2]).toBeLessThan(0.02); expect(out1.wrR[2]).toBeGreaterThan(out1.elR[2]); expect(out0.gR).toBe(1);
    const in0 = solve(MOVES.cable_in.at(0.2)), in1 = solve(MOVES.cable_in.at(2.8)); expect(in0.wrL[2]).toBeLessThan(in0.elL[2]); expect(in1.wrL[2]).toBeGreaterThan(-0.02);
    each("thumbs_raise", (J) => { expect(J.wrR[1]).toBeLessThan(J.shR[1] + 0.02); expect(d(J.shR, J.wrR)).toBeGreaterThan(0.53); });
    const top = solve(MOVES.thumbs_raise.at(2.8)); expect(Math.abs(top.wrR[1] - top.shR[1])).toBeLessThan(0.03); expect(Math.abs((top.wrR[0] - top.shR[0]) - (top.wrR[2] - top.shR[2]))).toBeLessThan(0.02);
    const side = solve(MOVES.lat_raise.at(2.6)); expect(Math.abs(side.wrR[1] - side.shR[1])).toBeLessThan(0.03); expect(side.wrR[2] - side.shR[2]).toBeGreaterThan(0.5); expect(side.hR.y[1]).toBeGreaterThan(0.95);
  });
  it("the lifts: the Nordic curl, the Romanian deadlift, the split squat and the two landmine lifts", () => {
    still("nordic", ["knR", "knL", "anR"], 0.02);
    each("nordic", (J, q, t) => { if (t < 3.2) { const a = norm(sub(J.c, J.p)), b = norm(sub(J.hpR, J.knR)); expect(a[0] * b[0] + a[1] * b[1]).toBeGreaterThan(0.995); } });
    expect(least("nordic", (J) => J.wrR[1])).toBeLessThan(0.04); expect(most("nordic", (J) => J.c[0])).toBeGreaterThan(0.8);
    each("rdl", (J, q) => { expect(q.bar[0] - J.anR[0]).toBeLessThan(0.14); expect(d(J.hpR, J.anR)).toBeGreaterThan(0.78); expect(d(J.shR, J.wrR)).toBeGreaterThan(0.5); expect(J.anR[1]).toBeCloseTo(DIM.ANK, 6); });
    const lowBar = least("rdl", (J, q) => q.bar[1]); expect(lowBar).toBeGreaterThan(0.2); expect(lowBar).toBeLessThan(0.36); expect(most("rdl", (J, q) => q.bar[1])).toBeGreaterThan(0.8);
    each("bulgarian", (J) => { expect(J.anL[1]).toBeGreaterThan(0.45); expect(J.anR[1]).toBeCloseTo(DIM.ANK, 6); expect(J.gR + J.gL).toBe(2); });
    const knee = least("bulgarian", (J) => J.knL[1]); expect(knee).toBeLessThan(0.17); expect(knee).toBeGreaterThan(0.04);
    ["landmine_press", "landmine_rot"].forEach((id) => { const A = MOVES[id].A; let L = null; each(id, (J, q) => { L = L || d(q.bar, A); expect(d(q.bar, A), id).toBeCloseTo(L, 6); }); });
    const press = MOVES.landmine_press; expect(least("landmine_press", (J) => J.p[1])).toBeLessThan(solve(press.at(0)).p[1] - 0.06);
    expect(most("landmine_press", (J) => d(J.shR, J.wrR))).toBeGreaterThan(0.53); expect(d(solve(press.at(0.2)).shR, solve(press.at(0.2)).wrR)).toBeLessThan(0.25);
    each("landmine_press", (J) => expect(J.anL[0]).toBeGreaterThan(J.anR[0] + 0.4));
    expect(most("landmine_rot", (J, q) => q.bar[2])).toBeGreaterThan(0.35); expect(least("landmine_rot", (J, q) => q.bar[2])).toBeLessThan(-0.35);
    each("landmine_rot", (J) => { expect(J.gR + J.gL).toBe(2); expect(d(J.wrR, J.wrL)).toBeLessThan(0.16); });
  });
  it("the lifts: the rows, the shrugs, the dip, the curl, the triceps, the side bend, the back extension and the bench throw", () => {
    still("cs_row", ["p", "c", "anR"], 1e-6); expect(most("cs_row", (J) => J.elR[1] - J.shR[1])).toBeGreaterThan(-0.08); expect(least("cs_row", (J) => J.wrR[1] - J.shR[1])).toBeLessThan(-0.48);
    ["cs_shrug", "tb_shrug"].forEach((id) => { still(id, ["p", "c"], 1e-6); let lo = 9, hi = -9; each(id, (J) => { const v = id === "tb_shrug" ? J.shR[1] : J.shR[1] - J.shR[0]; lo = Math.min(lo, v); hi = Math.max(hi, v); expect(d(J.shR, J.wrR), id).toBeGreaterThan(0.5); });
      expect(hi - lo, id).toBeGreaterThan(0.04); });
    const dip0 = solve(MOVES.dip.at(0.2)), dip1 = solve(MOVES.dip.at(2.0)); expect(d(dip0.shR, dip0.wrR)).toBeGreaterThan(0.53); expect(Math.abs(dip1.shR[1] - dip1.elR[1])).toBeLessThan(0.07); expect(dip1.shR[0]).toBeGreaterThan(dip1.wrR[0] + 0.08);
    still("dip", ["wrR", "wrL"], 1e-6); expect(props("dip", 1).length).toBe(props("dip_bw", 1).length + 4); expect(MOVES.dip_bw.at(1)).toEqual(MOVES.dip.at(1));
    still("preacher", ["elR", "elL", "p", "c"], 0.02); const pr0 = solve(MOVES.preacher.at(0.2)), pr1 = solve(MOVES.preacher.at(2.6)); expect(Math.abs(pr0.wrR[0] - pr0.elR[0])).toBeLessThan(0.02); expect(pr0.wrR[1]).toBeGreaterThan(pr0.elR[1] + 0.24);
    expect(d(pr1.shR, pr1.wrR)).toBeGreaterThan(0.52); expect(d(pr1.shR, pr1.wrR)).toBeLessThan(0.548);
    still("oh_tri", ["p", "c"], 1e-6); still("oh_tri", ["elR", "elL"], 0.012); each("oh_tri", (J) => expect(J.elR[1]).toBeGreaterThan(J.shR[1] + 0.2)); expect(least("oh_tri", (J) => J.wrR[0] - J.head[0])).toBeLessThan(-0.1); expect(most("oh_tri", (J) => d(J.shR, J.wrR))).toBeGreaterThan(0.53);
    still("side_bend", ["p", "anR", "anL"], 1e-6); still("side_bend", ["hpR", "hpL"], 0.004); expect(most("side_bend", (J) => J.c[2])).toBeGreaterThan(0.12); expect(least("side_bend", (J) => J.c[2])).toBeLessThan(-0.035); each("side_bend", (J) => expect(Math.abs(J.c[0])).toBeLessThan(1e-9));
    ["back_ext", "back_hold"].forEach((id) => { still(id, ["anR", "anL", "p"], 1e-6); each(id, (J) => expect(Math.atan2(J.c[1] - J.p[1], J.c[0] - J.p[0]) * 180 / Math.PI, id).toBeLessThan(45.001)); });
    expect(least("back_ext", (J) => J.c[1] - J.p[1])).toBeLessThan(-0.2); expect(least("back_hold", (J) => J.c[1] - J.p[1])).toBeGreaterThan(0.15);
    const line = solve(MOVES.back_ext.at(0.3)), sp = norm(sub(line.c, line.p)), lg = norm(sub(line.hpR, line.anR)); expect(sp[0] * lg[0] + sp[1] * lg[1]).toBeGreaterThan(0.995);
    expect(most("bench_throw", (J, q) => q.e[0])).toBeGreaterThan(0.95); each("bench_throw", (J, q) => { if (q.e[0] > 0.05) { expect(J.gR).toBe(0); expect(q.u[0]).toBeLessThan(0.01); } expect(q.u[0]).toBeLessThan(0.951); });
    expect(MOVES.pull_up.props.length).toBeLessThan(props("chin_over", 1).length); expect(MOVES.pull_up.at(1.5)).toEqual(MOVES.chin_over.at(1.5));
  });
  it("the trunk: the crunch, the dead bug, the sit-up, the leg raise, the wheel, the woodchops and the ball drops", () => {
    still("cable_crunch", ["p", "knR", "anR"], 0.012); expect(most("cable_crunch", (J) => J.c[1]) - least("cable_crunch", (J) => J.c[1])).toBeGreaterThan(0.2);
    still("dead_bug", ["p", "c"], 1e-6); const bug = solve(MOVES.dead_bug.at(2.5)), bug2 = solve(MOVES.dead_bug.at(MOVES.dead_bug.dur / 2 + 2.5));
    expect(bug.wrR[1]).toBeLessThan(0.2); expect(bug.anL[1]).toBeLessThan(0.2); expect(bug.wrL[1]).toBeGreaterThan(0.6); expect(bug.anR[1]).toBeGreaterThan(0.5); expect(bug2.wrL[1]).toBeLessThan(0.2); expect(bug2.anR[1]).toBeLessThan(0.2);
    still("decline_situp", ["p", "anR", "anL"], 1e-6); expect(least("decline_situp", (J) => J.c[1] - J.p[1])).toBeLessThan(-0.15); expect(most("decline_situp", (J) => J.c[1] - J.p[1])).toBeGreaterThan(0.45);
    still("hang_raise", ["wrR", "wrL", "c"], 1e-6); expect(most("hang_raise", (J) => J.knR[1] - J.hpR[1])).toBeGreaterThan(0.05); expect(least("hang_raise", (J) => J.knR[1] - J.hpR[1])).toBeLessThan(-0.4);
    still("ab_wheel", ["knR", "knL", "anR"], 0.02); expect(most("ab_wheel", (J, q) => q.bar[0]) - least("ab_wheel", (J, q) => q.bar[0])).toBeGreaterThan(0.85);
    each("ab_wheel", (J, q) => { expect(Math.abs(J.wrR[0] - q.bar[0])).toBeLessThan(0.08); expect(J.wrR[1]).toBeLessThan(0.2); expect(J.c[1]).toBeGreaterThan(0.2); });
    const h0 = MOVES.woodchop_hi.at(0.2).bar, h1 = MOVES.woodchop_hi.at(1.8).bar, l0 = MOVES.woodchop_lo.at(0.2).bar, l1 = MOVES.woodchop_lo.at(1.8).bar;
    expect(h0[1]).toBeGreaterThan(1.6); expect(h0[2]).toBeLessThan(-0.3); expect(h1[1]).toBeLessThan(0.75); expect(h1[2]).toBeGreaterThan(0.3);
    expect(l0[1]).toBeLessThan(0.75); expect(l0[2]).toBeLessThan(-0.3); expect(l1[1]).toBeGreaterThan(1.6); expect(l1[2]).toBeGreaterThan(0.3);
    expect(props("woodchop_hi", 1)[1].tube[4]).toBeGreaterThan(1.9); expect(props("woodchop_lo", 1)[1].tube[4]).toBeLessThan(0.2);
    ["woodchop_hi", "woodchop_lo"].forEach((id) => each(id, (J) => { expect(J.gR + J.gL, id).toBe(2); expect(d(J.wrR, J.wrL), id).toBeLessThan(0.14); }));
    still("mb_drops", ["p", "c", "anR"], 1e-6); expect(least("mb_drops", (J, q) => q.b[0])).toBeLessThan(0.33); expect(least("mb_drops", (J, q) => q.b[0])).toBeGreaterThan(0.3);
    each("mb_drops", (J, q) => { if (q.b[0] < 0.4) expect(J.wrR[1] - q.b[0]).toBeGreaterThan(0.05); });
  });
  it("the neck: lying on a bench with the head off its end, only the head moves", () => {
    ["side_neck", "neck_curl", "neck_ext"].forEach((id) => { still(id, ["p", "c", "anR", "shR"], 1e-6); const bench = MOVES[id].props === undefined ? [] : (typeof MOVES[id].props === "function" ? props(id, 1) : MOVES[id].props);
      const pad = bench[0].box, end = pad[0] - pad[3] / 2; each(id, (J) => expect(J.head[0], id).toBeLessThan(end - 0.03));
      expect(most(id, (J) => J.head[1]) - least(id, (J) => J.head[1]), id).toBeGreaterThan(0.12); });
    each("neck_curl", (J, q) => expect(d(q.disc, J.head)).toBeLessThan(0.16)); each("neck_ext", (J, q) => expect(d(q.disc, J.head)).toBeLessThan(0.16));
    expect(MOVES.neck_curl.at(1).pl[2]).toBe(1); expect(MOVES.neck_ext.at(1).pl[2]).toBe(-1); expect(MOVES.side_neck.at(1).pl[1]).toBe(-1);
  });
  it("the jumps: onto the box, off it and up, forward and held, and with the trap bar", () => {
    const fast = Object.keys(MOVES).filter((id) => MOVES[id].fast).sort(), cut = Object.keys(MOVES).filter((id) => MOVES[id].cut).sort();
    expect(fast).toEqual(["box_jump", "broad_jump", "chest_pass", "depth_jump", "far_throw", "hook_throw", "kneel_box", "scoop_throw", "shotput_throw", "tb_jump"]); fast.forEach((id) => expect(MOVES[id].fast).toBe(9.5));
    expect(cut).toEqual(["broad_jump", "depth_jump", "far_throw", "kneel_box", "roll_2"]);
    expect(most("box_jump", (J) => J.anR[1])).toBeGreaterThan(0.8); const on = solve(MOVES.box_jump.at(2.2)); expect(on.anR[1]).toBeCloseTo(0.6 + DIM.ANK, 6); expect(on.p[1]).toBeGreaterThan(1.5);
    /* never jumps down: on the way back one foot is on the floor before the other leaves the box */
    const down = solve(MOVES.box_jump.at(3.42)); expect(down.anR[1]).toBeCloseTo(DIM.ANK, 2); expect(down.anL[1]).toBeGreaterThan(0.6);
    const k0 = solve(MOVES.kneel_box.at(0.3)); expect(k0.knR[1]).toBeLessThan(0.12); expect(k0.p[1]).toBeGreaterThan(0.45); expect(most("kneel_box", (J) => J.anR[1])).toBeGreaterThan(0.7);
    const feet = solve(MOVES.kneel_box.at(1.46)); expect(feet.anR[1]).toBeCloseTo(DIM.ANK, 2); expect(solve(MOVES.kneel_box.at(3.0)).anR[1]).toBeCloseTo(0.5 + DIM.ANK, 6);
    const d0 = solve(MOVES.depth_jump.at(0.2)); expect(d0.anR[1]).toBeCloseTo(0.35 + DIM.ANK, 6); expect(most("depth_jump", (J) => J.anR[1])).toBeGreaterThan(0.55); expect(most("depth_jump", (J) => J.wrR[1])).toBeGreaterThan(2.2);
    let floor = 0; each("depth_jump", (J, q, t) => { if (t > 1.2 && t < 1.6 && J.anR[1] < DIM.ANK + 0.01) floor++; }, 600); expect(floor).toBeLessThan(40);
    expect(most("broad_jump", (J) => J.anR[0])).toBeGreaterThan(1.7); let held = 0; each("broad_jump", (J) => { if (J.anR[0] > 1.74 && J.p[1] < 0.55) held++; }, 388); expect(held).toBeGreaterThan(80);
    expect(most("tb_jump", (J) => J.anR[1])).toBeGreaterThan(0.3); each("tb_jump", (J, q) => { expect(J.gR + J.gL).toBe(2); expect(Math.abs(q.bar[1] - J.wrR[1])).toBeLessThan(0.08); });
    expect(least("tb_jump", (J) => J.p[1])).toBeLessThan(solve(MOVES.tb_jump.at(0)).p[1] - 0.1);
  });
  it("the throws and the sled: the ball leaves the hands, reaches the wall and comes back; for distance it flies off", () => {
    ["scoop_throw", "shotput_throw", "hook_throw", "chest_pass"].forEach((id) => { expect(most(id, (J, q) => q.b[0]), id).toBeGreaterThan(1.45); expect(most(id, (J, q) => q.b[0]), id).toBeLessThan(1.6);
      const a = MOVES[id].at(0.2), J = solve(a); expect(d(a.b, J.wrR), id).toBeLessThan(0.2); expect(most(id, (J2, q) => d(q.b, J2.wrR)), id).toBeGreaterThan(0.7); expect(MOVES[id].props(J, a)[0].box[0], id).toBeGreaterThan(1.6); });
    expect(MOVES.scoop_throw.at(0.2).b[1]).toBeLessThan(0.8); expect(MOVES.shotput_throw.at(0.2).b[1]).toBeGreaterThan(1.3); const hk = MOVES.hook_throw.at(0.2).b[1]; expect(hk).toBeGreaterThan(1.2); expect(hk).toBeLessThan(1.4);
    /* side-on to start, turned to the wall at the release; the chest pass faces the wall all the way */
    ["scoop_throw", "shotput_throw", "hook_throw", "far_throw"].forEach((id) => { expect(MOVES[id].at(0.2).cl[0], id).toBeLessThan(-0.9); expect(MOVES[id].at(1.02).cl[2], id).toBeGreaterThan(0.9); });
    each("chest_pass", (J, q) => expect(q.cl[2]).toBe(1));
    expect(most("far_throw", (J, q) => q.b[0])).toBeGreaterThan(4.5); expect(MOVES.far_throw.props(solve(MOVES.far_throw.at(1)), MOVES.far_throw.at(1)).length).toBe(1);
    each("sled", (J) => { const a = Math.atan2(J.c[0] - J.p[0], J.c[1] - J.p[1]) * 180 / Math.PI; expect(a).toBeGreaterThan(40); expect(a).toBeLessThan(55); expect(J.gR + J.gL).toBe(2); expect(d(J.shR, J.wrR)).toBeGreaterThan(0.5); });
    still("sled", ["wrR", "wrL", "p", "c"], 1e-6); expect(MOVES.sled.travel(1)[0]).toBeGreaterThan(0.3); expect(MOVES.sled.props.length).toBe(4);
  });
  it("the hip pair: a straight line at the top, the hip down at the bottom; the star lifts the top leg 30 cm with the hips still", () => {
    ["copen_1", "copen_2", "copen_3"].forEach((id) => { const lo = solve(MOVES[id].at(0.3)), hi = solve(MOVES[id].at(2.6)); expect(lo.hpR[1], id).toBeLessThan(0.1); expect(hi.p[1] - lo.p[1], id).toBeGreaterThan(0.25);
      const sp = norm(sub(hi.p, hi.c)), lg = norm(sub(hi.anL, hi.hpL)); expect(sp[0] * lg[0] + sp[1] * lg[1], id).toBeGreaterThan(0.998);
      still(id, ["wrR"], 1e-6); each(id, (J) => expect(J.c[1], id).toBeGreaterThan(0.49)); });
    each("copen_1", (J) => expect(Math.abs(J.knL[1] - 0.45)).toBeLessThan(0.012)); each("copen_2", (J) => { expect(J.anL[1]).toBeCloseTo(0.45, 6); expect(J.anR[1]).toBeCloseTo(0.07, 6); });
    expect(solve(MOVES.copen_3.at(2.6)).anR[1]).toBeCloseTo(0.31, 6); expect(solve(MOVES.copen_3.at(0.3)).anR[1]).toBeCloseTo(0.07, 6);
    expect(MOVES.copen_1.props[0].box[0]).toBeLessThan(0.5); expect(MOVES.copen_2.props[0].box[0]).toBeGreaterThan(0.8);
    ["star_1", "star_2", "star_3"].forEach((id) => { still(id, ["p", "c", "hpL", "anR", "wrR"], 1e-6); const lo = solve(MOVES[id].at(0.3)), hi = solve(MOVES[id].at(2.6)); expect(hi.anL[1] - lo.anL[1], id).toBeGreaterThan(0.28); expect(hi.anL[1] - lo.anL[1], id).toBeLessThan(0.32);
      expect(d(hi.hpL, hi.anL), id).toBeGreaterThan(0.84); const sp = norm(sub(lo.p, lo.c)), lg = norm(sub(id === "star_1" ? lo.knR : lo.anR, lo.hpR)); expect(sp[0] * lg[0] + sp[1] * lg[1], id).toBeGreaterThan(0.995); });
    expect(solve(MOVES.star_1.at(1)).knR[1]).toBeLessThan(0.09); expect(solve(MOVES.star_2.at(1)).knR[1]).toBeGreaterThan(0.12);
    const s3 = solve(MOVES.star_3.at(1)); expect(d(s3.shR, s3.wrR)).toBeGreaterThan(0.53); expect(s3.wrR[1]).toBeLessThan(0.04); expect(s3.wrL[1]).toBeGreaterThan(s3.shL[1] + 0.5);
  });
  it("the Turkish get-up and the ring hold", () => {
    ["getup_1", "getup_2"].forEach((id) => { const m = MOVES[id]; each(id, (J) => { expect(J.wrR[1] - J.shR[1], id).toBeGreaterThan(0.5); expect(Math.hypot(J.wrR[0] - J.shR[0], J.wrR[2] - J.shR[2]), id).toBeLessThan(0.06); expect(J.gR, id).toBe(1); }, 400);
      const lie = solve(m.at(0.3)), up = solve(m.at(m.dur / 2)); expect(lie.c[1], id).toBeLessThan(0.2); expect(up.p[1], id).toBeGreaterThan(0.9); expect(up.anL[1], id).toBeCloseTo(DIM.ANK, 6);
      /* the way down is the way up, backwards */
      [[1.9, 18.0], [3.4, 16.5], [4.9, 15.0], [6.5, 13.4], [8.0, 11.9]].forEach(([t, u]) => { const a = solve(m.at(t)), b = solve(m.at(u)); ["p", "c", "wrL", "wrR", "anL", "anR", "knL"].forEach((k) => expect(d(a[k], b[k]), id + " " + k + " " + t).toBeLessThan(1e-6)); });
      /* on the elbow, then on the hand, then the hips up, then the knee down */
      const el = solve(m.at(2.0)), hand = solve(m.at(3.5)), hips = solve(m.at(5.0)), knee = solve(m.at(6.6)), half = solve(m.at(8.1));
      expect(el.elL[1], id).toBeLessThan(0.08); expect(hand.wrL[1], id).toBeLessThan(0.04); expect(d(hand.shL, hand.wrL), id).toBeGreaterThan(0.5); expect(hips.p[1] - hand.p[1], id).toBeGreaterThan(0.2);
      expect(knee.knL[1], id).toBeLessThan(0.1); expect(d(knee.wrL, hand.wrL), id).toBeLessThan(1e-6); expect(half.knL[1], id).toBeLessThan(0.1); expect(half.wrL[1], id).toBeGreaterThan(0.4); expect(half.anR[1], id).toBeCloseTo(DIM.ANK, 6); });
    expect(MOVES.getup_1.props(solve(MOVES.getup_1.at(1))).length).toBe(1); expect(MOVES.getup_2.props(solve(MOVES.getup_2.at(1)))[0].ball).toBeTruthy();
    still("ring_support", ["wrR", "wrL"], 1e-6); each("ring_support", (J) => { expect(d(J.shR, J.wrR)).toBeGreaterThan(0.53); expect(J.gR + J.gL).toBe(2); expect(Math.abs(J.c[0] - J.p[0])).toBeLessThan(0.03); });
    expect(MOVES.ring_support.at(0.2).sho[0]).toBeGreaterThan(0.03); expect(MOVES.ring_support.at(2.5).sho[0]).toBeLessThan(-0.015); expect(solve(MOVES.ring_support.at(2.5)).c[1]).toBeGreaterThan(solve(MOVES.ring_support.at(0.2)).c[1] + 0.05);
  });
});

describe("the player comes round (brief 56)", () => {
  it("after a lap the figure starts again, the floor keeps running on, and a two-sided figure shows its first side again", () => {
    IDS.forEach((id) => { const m = MOVES[id], a = lapAt(m, 1), b = lapAt(m, m.dur + 1), c = lapAt(m, 3 * m.dur + 1);
      expect(a.t, id).toBe(1); expect(b.t, id).toBeCloseTo(1, 9); expect(c.t, id).toBeCloseTo(1, 6);
      expect(lapAt(m, m.dur * 0.25).second, id).toBe(false); expect(lapAt(m, m.dur * 0.75).second, id).toBe(true);
      expect(lapAt(m, m.dur * 1.25).second, id).toBe(false); expect(lapAt(m, m.dur * 1.75).second, id).toBe(true);
      /* the floor never jumps back at the restart, and every lap adds the same run */
      const e0 = lapAt(m, m.dur - 1e-5).off, e1 = lapAt(m, m.dur + 1e-5).off; expect(Math.hypot(e1[0] - e0[0], e1[1] - e0[1]), id).toBeLessThan(0.001);
      const n = m.travel ? m.travel(m.dur) : [0, 0]; expect(c.off[0], id).toBeCloseTo(a.off[0] + 3 * n[0], 6); expect(c.off[1], id).toBeCloseTo(a.off[1] + 3 * n[1], 6); });
    /* Flow 1 used to stop after its first lap with the floor still running: a lap on, it is where it was */
    const f = MOVES.flow_1, on = lapAt(f, f.dur + 5);
    expect(d(solve(f.at(on.t)).p, solve(f.at(5)).p)).toBeLessThan(1e-9); expect(on.off[0]).toBeCloseTo(FLOW_NET + f.travel(5)[0], 9);
    expect(d(solve(f.at(f.dur + 5)).p, solve(f.at(5)).p)).toBeGreaterThan(0.05);
  });
});

describe("the figures of brief 56 do what their levels say", () => {
  const norm = (v) => { const l = len(v); return [v[0] / l, v[1] / l, v[2] / l]; };
  const scan = (id, fn, n) => { const m = MOVES[id], N = n || 240; let lo = Infinity, hi = -Infinity; for (let i = 0; i < N; i++) { const t = m.dur * i / N, v = fn(solve(m.at(t)), t, m); if (v == null) continue; lo = Math.min(lo, v); hi = Math.max(hi, v); } return [lo, hi]; };
  const LINES = { pm_long: ["high_bear", "long_2", "long_3"], pm_bear: ["bear_walk", "bear_2", "bear_3"], pm_crab: ["crab_walk", "crab_2", "crab_3"], pm_squat: ["low_walk", "squat_2", "squat_3"],
    pm_ape: ["gorilla", "ape_2", "ape_3"], pm_switch: ["bear_crab", "switch_2", "switch_3"], pm_roll: ["reach_roll", "roll_2", "roll_3"], pm_flow: ["flow_1", "flow_2", "flow_3"] };
  it("which level shows which figure: levels 1 to 3 of the eight primal lines, none yet at level 4; the Cossack squat's weight from level 3", () => {
    Object.keys(LINES).forEach((k) => expect(BY_LEVEL[k], k).toEqual(LINES[k]));
    expect(BY_LEVEL.mv_cossack).toEqual(["cossack_1", "cossack_2", "cossack_3", "cossack_3", "cossack_3"]);
    /* the cards themselves, at each level: the level line picks the figure */
    const at = (n) => { const lv = {}, got = {}; Object.keys(LINES).forEach((k) => { lv[k] = n; });
      ["practice", "A", "B"].forEach((w) => primalCards(w, {}, lv).forEach((c) => { if (LINES[c.lv]) { expect(levelOn(c), c.lv).toBe(n); got[c.lv] = (figureOf(c) || {}).id || ""; } })); return got; };
    [1, 2, 3].forEach((n) => { const got = at(n); Object.keys(LINES).forEach((k) => expect(got[k], k + " level " + n).toBe(LINES[k][n - 1])); });
    const four = at(4); Object.keys(LINES).forEach((k) => expect(four[k], k + " level 4").toBe(""));
    /* each has its own name, and a note that ends without a full stop */
    [].concat(...Object.values(LINES)).concat(["cossack_3"]).forEach((id) => { expect(MOVES[id].name.length, id).toBeGreaterThan(5); expect(MOVES[id].note.length, id).toBeLessThan(134); });
  });
  it("the bear line: every direction and back to where it began; the low tiger crawl with its knees an inch off the floor and its back flat", () => {
    const b = MOVES.bear_2, W = 4.4, L = W + 0.45, v = MOVES.bear_walk.travel(MOVES.bear_walk.dur)[0];
    expect(b.dur).toBeCloseTo(4 * L, 9);
    expect(b.travel(W - 0.01)[0]).toBeGreaterThan(2 * v - 0.01); expect(b.travel(W / 2)[1]).toBe(0); expect(b.travel(L + W - 0.01)[0]).toBeLessThan(0.01); expect(b.travel(L + W / 2)[0]).toBeCloseTo(v, 6);
    expect(b.travel(2 * L + W - 0.01)[1]).toBeGreaterThan(2 * v - 0.01); expect(b.travel(2 * L + W / 2)[0]).toBe(0); expect(b.travel(3 * L + W - 0.01)[1]).toBeLessThan(0.01); expect(b.travel(b.dur - 0.01)).toEqual([0, 0]);
    /* sideways the hands and feet step across, not along */
    const s0 = solve(b.at(2 * L + 0.3)), s1 = solve(b.at(2 * L + 1.2)); expect(Math.abs(s0.wrR[0] - s1.wrR[0])).toBeLessThan(1e-9); expect(Math.abs(s0.wrL[2] - s1.wrL[2]) + Math.abs(s0.wrR[2] - s1.wrR[2])).toBeGreaterThan(0.05);
    const kn = scan("bear_3", (J) => Math.min(J.knR[1], J.knL[1])), kx = scan("bear_3", (J) => Math.max(J.knR[1], J.knL[1]));
    expect(kn[0]).toBeGreaterThan(0.06); expect(kx[1]).toBeLessThan(0.14); expect(kx[1]).toBeLessThan(scan("bear_walk", (J) => Math.min(J.knR[1], J.knL[1]))[0] - 0.08);
    expect(scan("bear_3", (J) => Math.abs(J.p[1] - J.c[1]))[1]).toBeLessThan(0.001); expect(scan("bear_3", (J) => Math.abs(J.p[2]) + Math.abs(J.c[2]))[1]).toBe(0);
    expect(MOVES.bear_3.travel(MOVES.bear_3.dur)[0]).toBeLessThan(v);
  });
  it("the crab line: the hips level with the knees and shoulders like a table top; one hand and the opposite foot touched together above, the hips staying up", () => {
    expect(scan("crab_walk", (J) => J.p[1])[1]).toBeLessThan(0.25); expect(scan("crab_2", (J) => J.p[1])[0]).toBeGreaterThan(0.45);
    expect(scan("crab_2", (J) => Math.max(Math.abs(J.knR[1] - J.p[1]), Math.abs(J.knL[1] - J.p[1]), Math.abs(J.shR[1] - J.p[1])))[1]).toBeLessThan(0.06);
    expect(MOVES.crab_2.travel(1)[0]).toBeGreaterThan(0);
    const c = MOVES.crab_3, lap = MOVES.crab_2.travel(MOVES.crab_2.dur)[0], W = 1.5 * MOVES.crab_2.dur, t1 = W + 1.1, t2 = c.dur / 2 + t1;
    expect(c.swap).toBe(true); expect(c.travel(W)[0]).toBeCloseTo(1.5 * lap, 9); expect(c.travel(t1)[0]).toBeCloseTo(1.5 * lap, 9); expect(c.travel(c.dur)[0]).toBeCloseTo(3 * lap, 9);
    const a = solve(c.at(t1)), b = solve(c.at(t2));
    expect(d(a.wrR, a.anL)).toBeLessThan(0.2); expect(a.wrR[1]).toBeGreaterThan(0.9); expect(a.wrL[1]).toBeLessThan(0.05); expect(a.anR[1]).toBeLessThan(0.08);
    expect(d(b.wrL, b.anR)).toBeLessThan(0.2); expect(b.wrL[1]).toBeGreaterThan(0.9); expect(b.wrR[1]).toBeLessThan(0.05); expect(b.anL[1]).toBeLessThan(0.08);
    expect(scan("crab_3", (J) => J.p[1])[0]).toBeGreaterThan(0.45);
  });
  it("the squat line: the horse walk wide and level, the swinging foot coming round past the other; the duck walk with the hips below the knees and the heels down", () => {
    const down = (J) => J.anR[1] < 0.076 && J.anL[1] < 0.076;
    expect(scan("squat_2", (J) => (down(J) ? J.anR[2] - J.anL[2] : null))[0]).toBeGreaterThan(0.6); expect(scan("squat_2", (J) => J.anR[2])[0]).toBeLessThan(0.15);
    expect(scan("squat_2", (J) => (down(J) ? Math.max(J.hpR[1] - J.knR[1], J.hpL[1] - J.knL[1]) : null))[1]).toBeLessThan(0.12);
    expect(MOVES.squat_2.at(0).rfd[2]).toBeGreaterThan(0.2); expect(MOVES.squat_2.at(0).lfd[2]).toBeLessThan(-0.2);
    ["squat_2", "squat_3"].forEach((id) => { const h = scan(id, (J) => J.head[1]); expect(h[1] - h[0], id).toBeLessThan(1e-9); expect(MOVES[id].travel(1)[0], id).toBeGreaterThan(0.05);
      expect(scan(id, (J) => Math.min(J.anR[1], J.anL[1]))[1], id).toBeLessThan(0.08); expect(scan(id, (J) => Math.max(d(J.wrR, J.c), d(J.wrL, J.c)))[1], id).toBeLessThan(0.3); });
    expect(scan("squat_3", (J) => J.p[1] - Math.min(J.knR[1], J.knL[1]))[1]).toBeLessThan(-0.05); expect(scan("squat_2", (J) => J.p[1] - Math.max(J.knR[1], J.knL[1]))[0]).toBeGreaterThan(-0.05); expect(scan("squat_3", (J) => J.c[1] - J.p[1])[0]).toBeGreaterThan(0.4);
    expect(scan("squat_3", (J) => J.p[1])[1]).toBeLessThan(scan("squat_2", (J) => J.p[1])[0] - 0.15);
  });
  it("the long line: the elephant walk on straight arms and legs, the same-side hand and foot together; the walk-out through one straight line, hips sunk, hips high, feet walked to the hands", () => {
    const m = MOVES.long_2; let same = 0, cross = 0;
    for (let i = 0; i < 100; i++) { const J = solve(m.at(m.dur * i / 100)), h = J.wrR[1] > 0.06, fr = J.anR[1] > 0.1, fl = J.anL[1] > 0.1; if (h && fr) same++; if (h && fl) cross++; }
    expect(same).toBeGreaterThan(15); expect(cross).toBe(0);
    expect(scan("long_2", (J) => Math.min(J.wrR[1] < 0.036 ? d(J.shR, J.wrR) : 9, J.wrL[1] < 0.036 ? d(J.shL, J.wrL) : 9))[0]).toBeGreaterThan(0.525);
    expect(scan("long_2", (J) => Math.min(J.anR[1] < 0.088 ? d(J.hpR, J.anR) : 9, J.anL[1] < 0.088 ? d(J.hpL, J.anL) : 9))[0]).toBeGreaterThan(0.82);
    expect(scan("long_2", (J) => J.p[1])[0]).toBeGreaterThan(0.8); expect(scan("high_bear", (J) => Math.min(d(J.hpR, J.anR), d(J.hpL, J.anL)))[0]).toBeLessThan(0.8);
    const w = MOVES.long_3, J = (t) => solve(w.at(t)), X = (t, k) => J(t)[k][0] + w.travel(t)[0];
    expect(J(0.2).head[1]).toBeGreaterThan(1.6); expect(J(w.dur - 0.1).head[1]).toBeGreaterThan(1.6); expect(w.travel(w.dur)).toEqual([0.9, 0]);
    /* the straight line: seen from the side, the hips on the line from the chest to the ankles; both hands down */
    const p = J(3.66), a = [p.c[0] - p.anR[0], p.c[1] - p.anR[1]], h = [p.p[0] - p.anR[0], p.p[1] - p.anR[1]], away = Math.abs(a[0] * h[1] - a[1] * h[0]) / Math.hypot(a[0], a[1]);
    expect(away).toBeLessThan(0.02); expect(Math.abs(J(5.0).p[1] - J(3.66).p[1])).toBeGreaterThan(0.15); expect(p.wrR[1]).toBeLessThan(0.05); expect(p.wrL[1]).toBeLessThan(0.05); expect(X(3.66, "wrR") - X(3.66, "anR")).toBeGreaterThan(1.2);
    const sunk = J(5.0), high = J(6.7);
    expect(sunk.p[1]).toBeLessThan(0.25); expect(sunk.c[1] - sunk.p[1]).toBeGreaterThan(0.2); expect(high.p[1]).toBeGreaterThan(0.7); expect(high.c[1]).toBeLessThan(high.p[1] - 0.25);
    expect(high.wrR[1]).toBeLessThan(0.05); expect(high.anR[1]).toBeLessThan(0.08); expect(high.anL[1]).toBeLessThan(0.08);
    /* the hands stay where they walked to and the feet come up to them */
    expect(Math.abs(X(9.0, "wrR") - X(3.66, "wrR"))).toBeLessThan(0.01); expect(X(w.dur - 0.1, "anR") - X(3.66, "anR")).toBeGreaterThan(0.85);
  });
  it("the ape line: three hops one way and three back, hands down first; the gorilla walk forward, the feet landing outside the hands", () => {
    const a = MOVES.ape_2, Z = (t, k) => solve(a.at(t))[k][2] + a.travel(t)[1];
    [0, 0.5, 1, 1.5, 1, 0.5, 0].forEach((z, i) => expect(Z(Math.min(a.dur - 0.01, 0.2 + i * 1.65), "p"), "hop " + i).toBeCloseTo(z, 2));
    expect(scan("ape_2", (J) => Math.min(J.anR[1], J.anL[1]))[1]).toBeGreaterThan(0.2);
    expect((Z(1.06, "wrR") + Z(1.06, "wrL")) / 2 - (Z(1.06, "anR") + Z(1.06, "anL")) / 2).toBeGreaterThan(0.3); expect(solve(a.at(1.06)).anR[1]).toBeLessThan(0.08);
    const g = MOVES.ape_3, J = (t) => solve(g.at(t)), X = (t, k) => J(t)[k][0] + g.travel(t)[0];
    expect(g.travel(g.dur)[0]).toBeCloseTo(1.16, 9); expect(X(0.96, "wrR") - X(0.96, "anR")).toBeGreaterThan(0.6); expect(J(0.96).anR[1]).toBeLessThan(0.08);
    expect(scan("ape_3", (J2) => Math.min(J2.anR[1], J2.anL[1]))[1]).toBeGreaterThan(0.2);
    [1.6, 3.0].forEach((t) => { const q = J(t); expect(Math.abs(X(t, "wrR") - X(t, "anR")), "at " + t).toBeLessThan(0.15); expect(q.anR[2] - q.wrR[2]).toBeGreaterThan(0.1); expect(q.wrL[2] - q.anL[2]).toBeGreaterThan(0.1); expect(q.anR[1]).toBeLessThan(0.08); expect(q.wrR[1]).toBeLessThan(0.05); });
  });
  it("the switches: the side kick straight out to the side an inch off the floor, the free hand at the chest; the front kick straight out in front from the crab, heel off the floor, hips low; then the other side", () => {
    const side = (m, t, K, O) => { const J = solve(m.at(t)), leg = sub(J["an" + K], J["hp" + K]); return { J, leg, L: len(leg), free: d(J["wr" + O], J.c), hand: J["wr" + K][1], ball: J["bl" + O][1], an: J["an" + K][1] }; };
    const s = MOVES.switch_2; expect(s.swap).toBe(true);
    [[2.4, "L", "R", 1], [s.dur / 2 + 2.4, "R", "L", -1]].forEach(([t, K, O, sg]) => { const k = side(s, t, K, O);
      expect(k.L, K).toBeGreaterThan(0.83); expect(sg * k.leg[2] / k.L, K).toBeGreaterThan(0.85); expect(k.an).toBeGreaterThan(0.03); expect(k.an).toBeLessThan(0.15);
      expect(k.free).toBeLessThan(0.25); expect(k.hand).toBeLessThan(0.05); expect(k.ball).toBeLessThan(0.05); });
    const f = MOVES.switch_3; expect(f.swap).toBe(true);
    [[3.9, "L", "R"], [f.dur / 2 + 3.9, "R", "L"]].forEach(([t, K, O]) => { const k = side(f, t, K, O), J = k.J, front = norm([J.p[0] - J.c[0], 0, J.p[2] - J.c[2]]);
      expect(k.L, K).toBeGreaterThan(0.83); expect((k.leg[0] * front[0] + k.leg[2] * front[2]) / k.L, K).toBeGreaterThan(0.85); expect(k.an).toBeGreaterThan(0.1); expect(k.an).toBeLessThan(0.25);
      expect(J.p[1]).toBeLessThan(0.3); expect(J.c[1]).toBeGreaterThan(J.p[1] + 0.2); expect(J.wrR[1]).toBeLessThan(0.05); expect(J.wrL[1]).toBeLessThan(0.05); expect(J["an" + O][1]).toBeLessThan(0.08); });
    /* between the two sides each is back in the bear: both hands and the balls of both feet down, hips above the knees */
    [s, f].forEach((m) => [m.dur / 2 - 0.2, m.dur - 0.2].forEach((t) => { const J = solve(m.at(t)); ["wrR", "wrL"].forEach((k) => expect(J[k][1]).toBeLessThan(0.05)); ["blR", "blL"].forEach((k) => expect(J[k][1]).toBeLessThan(0.06)); expect(J.p[1]).toBeGreaterThan(0.6); }));
  });
  it("the rolls: back onto the shoulder blades and up onto the feet, the second time landing sideways; the side fall down one side with that arm long on the mat, the head never touching", () => {
    const r = MOVES.roll_2, J = (t) => solve(r.at(t)); expect(r.cut).toBe(true);
    expect(J(0.3).p[1]).toBeLessThan(0.2); expect(d(J(0.3).wrR, J(0.3).anR)).toBeLessThan(0.3);
    [1.5, 5.0].forEach((t) => { const q = J(t); expect(q.c[1]).toBeLessThan(0.2); expect(q.p[1]).toBeGreaterThan(q.c[1] + 0.3); expect(q.head[1]).toBeGreaterThan(0.15); expect(q.anR[1]).toBeGreaterThan(0.5); });
    const up = J(2.7), turned = J(6.2);
    [up, turned].forEach((q) => { expect(q.anR[1]).toBeLessThan(0.08); expect(q.anL[1]).toBeLessThan(0.08); expect(q.p[1]).toBeLessThan(0.35); expect(q.c[1]).toBeGreaterThan(q.p[1] + 0.4); });
    expect(up.c[0] - up.p[0]).toBeGreaterThan(0.15); expect(Math.abs(up.c[2] - up.p[2])).toBeLessThan(1e-9);
    expect(Math.abs(turned.c[2] - turned.p[2])).toBeGreaterThan(0.15); expect(Math.abs(turned.c[0] - turned.p[0])).toBeLessThan(1e-9);
    expect(scan("roll_2", (q) => q.head[1])[0]).toBeGreaterThan(0.15);
    const f = MOVES.roll_3, F = (t) => solve(f.at(t));
    expect(scan("roll_3", (q) => q.head[1])[0]).toBeGreaterThan(0.25);
    [[2.4, "R", 1], [f.dur / 2 + 2.4, "L", -1]].forEach(([t, K, sg]) => { const q = F(t); expect(q.c[1], K).toBeLessThan(0.2); expect(q["wr" + K][1]).toBeLessThan(0.06); expect(d(q["sh" + K], q["wr" + K])).toBeGreaterThan(0.45);
      expect(sg * q["wr" + K][2]).toBeGreaterThan(0.6); expect(q["sh" + K][1] - q["sh" + (K === "R" ? "L" : "R")][1]).toBeLessThan(-0.1); expect(q["sh" + K][1]).toBeGreaterThan(0.05); });
    [0.3, f.dur / 2 - 0.3, f.dur - 0.3].forEach((t) => { const q = F(t); expect(q.p[1]).toBeLessThan(0.3); expect(q.anR[1]).toBeLessThan(0.08); expect(q.anL[1]).toBeLessThan(0.08); expect(q.head[1]).toBeGreaterThan(0.85); });
  });
  it("the flows: Flow 2 is Flow 1's round, then the squat, stood tall, and the hop back; Flow 3 the bear, the switch there and back, the ape twice each way", () => {
    const one = MOVES.flow_1, two = MOVES.flow_2, three = MOVES.flow_3, W = (m, t, k) => { const q = solve(m.at(t)), o = m.travel(t); return [q[k][0] + o[0], q[k][1], q[k][2] + o[1]]; };
    [two, three].forEach((m) => { expect(m.dur).toBeLessThan(30); ["p", "wrR", "anL"].forEach((k) => expect(d(solve(m.at(m.dur - 1e-5))[k], solve(m.at(0))[k])).toBeLessThan(0.001)); });
    /* Flow 2 goes exactly as Flow 1 does for the whole of Flow 1's first round */
    [1, 3, 5.2, 7, 9.5, 12, 13.7].forEach((t) => ["p", "c", "wrL", "anR"].forEach((k) => expect(d(W(two, t, k), W(one, t, k)), t + " " + k).toBeLessThan(1e-9)));
    const tall = []; for (let i = 0; i < 400; i++) { const t = two.dur * i / 400; if (solve(two.at(t)).head[1] > 1.5) tall.push(t); }
    expect(tall[0]).toBeGreaterThan(one.dur / 2); expect(tall[tall.length - 1] - tall[0]).toBeGreaterThan(0.5); expect(two.travel(two.dur)[0]).toBeCloseTo(FLOW_NET / 2, 9);
    const sq = solve(two.at(one.dur / 2 + 0.75)); expect(sq.p[1]).toBeLessThan(0.3); expect(sq.wrR[1]).toBeLessThan(0.05); expect(sq.anR[1]).toBeLessThan(0.08); expect(sq.anL[1]).toBeLessThan(0.08);
    /* Flow 3: the bear's four steps as Flow 1's, never standing, two hops out to the side and two back */
    [1, 2.5, 4.3].forEach((t) => expect(d(W(three, t, "p"), W(one, t, "p"))).toBeLessThan(1e-9));
    expect(scan("flow_3", (q) => q.head[1], 400)[1]).toBeLessThan(1); expect(three.travel(three.dur)[0]).toBeCloseTo(2 * MOVES.bear_walk.travel(MOVES.bear_walk.dur)[0], 9); expect(three.travel(three.dur)[1]).toBe(0);
    const z = scan("flow_3", (q, t, m) => q.p[2] + m.travel(t)[1], 400); expect(z[1]).toBeGreaterThan(0.95); expect(z[1]).toBeLessThan(1.05); expect(z[0]).toBeGreaterThan(-0.05);
    /* the switch to the crab and straight back: chest up in the crab at its turn, then the bear again before the hop */
    const crab = solve(three.at(4.4 + 2.3)), bear = solve(three.at(4.4 + 4.6 - 0.01)); expect(crab.c[1]).toBeGreaterThan(crab.p[1] + 0.2); expect(crab.p[1]).toBeLessThan(0.3); expect(bear.p[1]).toBeGreaterThan(0.6); expect(bear.wrR[1]).toBeLessThan(0.05);
  });
  it("the Cossack squat from level 3: the weight held at the chest all the way down each side", () => {
    const m = MOVES.cossack_3; expect(typeof m.props).toBe("function"); expect(MOVES.cossack_2.props).toBeUndefined();
    for (let i = 0; i < 60; i++) { const t = m.dur * i / 60, q = m.at(t), J = solve(q), pr = m.props(J), ball = pr.find((x) => x.ball);
      expect(q.rg[0]).toBe(1); expect(q.lg[0]).toBe(1); expect(d(J.wrR, J.c)).toBeLessThan(0.25); expect(d(J.wrL, J.c)).toBeLessThan(0.25);
      expect(ball.ink).toBe("plate"); expect(d(ball.ball, J.c)).toBeLessThan(0.3); }
    const z = scan("cossack_3", (J) => (J.p[1] < 0.32 ? J.p[2] : null)); expect(z[0]).toBeLessThan(-0.3); expect(z[1]).toBeGreaterThan(0.3);
    expect(d(solve(m.at(3)).p, solve(MOVES.cossack_2.at(3)).p)).toBeLessThan(1e-9);
  });
});


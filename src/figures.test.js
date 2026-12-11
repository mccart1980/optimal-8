import { describe, it, expect } from "vitest";
import { DIM, solve, strain, mirror, seq, len, sub } from "./figure.js";
import { MOVES, FLOW_NET, CHIN_BAR } from "./moves.js";
import { VIEWS, layout } from "./figure-gl.js";
import { ONE, TWO, NEEDS, BY_LEVEL, GYM_IDS, GYM_NAMES, figureOf, figureOfGym, levelOn } from "./showme.js";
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
  const used = Object.values(ONE).concat(Object.values(TWO), [].concat(...Object.values(BY_LEVEL)), Object.values(GYM_IDS), Object.values(GYM_NAMES));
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
  it("the flow evenings: the cards that have a figure so far, and the ones still to come have no button", () => {
    const got = (w) => primalCards(w, {}, {}).filter((c) => !figureOf(c)).map((c) => c.n);
    expect(got("A")).toEqual(["DEEP SQUAT", "FLOOR HIP EXTENSION", "THE SQUAT LINE", "90/90 TO KNEELING", "FLOOR TO STANDING", "SEATED HIP MARCH",
      "HIP FLEXOR AND HAMSTRING — RIGHT FOOT FORWARD", "HIP FLEXOR AND HAMSTRING — LEFT FOOT FORWARD", "PIGEON — RIGHT LEG IN FRONT", "PIGEON — LEFT LEG IN FRONT"]);
    expect(got("B")).toEqual(["NECK RANGE WITH PUSHES", "CRAB REACH", "SEATED TURN", "SEATED REACH", "BEHIND-THE-BACK SHOULDER STRETCH",
      "LOADED KNEE TO WALL — RIGHT FOOT FORWARD", "LOADED KNEE TO WALL — LEFT FOOT FORWARD"]);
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
    ["shoulder", "leg", "ankle", "hip"].forEach((a) => homePushCards(a, "7 out of 10").forEach((c) => expect(figureOf(c), c.n).toBe(null)));
  });
});

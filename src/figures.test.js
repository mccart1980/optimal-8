import { describe, it, expect } from "vitest";
import { DIM, solve, strain, mirror, seq, len, sub } from "./figure.js";
import { MOVES, FLOW_NET } from "./moves.js";
import { VIEWS, layout } from "./figure-gl.js";
import { ONE, TWO, NEEDS, BY_LEVEL, figureOf, levelOn } from "./showme.js";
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
    expect(IDS.length).toBeGreaterThanOrEqual(24);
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
  const used = Object.values(ONE).concat(Object.values(TWO), [].concat(...Object.values(BY_LEVEL)));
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

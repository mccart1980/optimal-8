import { describe, it, expect } from "vitest";
import { sessionCatalog } from "./App.jsx";
import { partOf, sectionsOf, musclesOf, dayMuscles, MUSCLES, PARTS } from "./gymday.js";
import { FRONT, BACK } from "./bodyshapes.js";
import { MOVES } from "./moves.js";
import { stillOf } from "./still.js";
import { GYM_IDS, GYM_NAMES } from "./showme.js";

/* ================================================================
   BRIEF 61 — THE GYM PAGE'S READING OF A SESSION
   Every card of every programme has a part of the session and, unless
   it's the warm-up, the engine, the rounds, the settle or a check, the
   muscles it works; the body map draws every muscle; every figure a
   gym card can show has a still.
   ================================================================ */
const ALL = sessionCatalog();
const card = (x) => ({ n: x.n, kind: x.kind, subs: x.subs, parts: (x.rows || []).filter((r) => !r.move) });
const NO_MAP = ["warm", "engine", "rounds", "settle", "checks"];

describe("the parts of a session (brief 61)", () => {
  it("every card of every programme is a part, never MORE", () => {
    const left = [...new Set(ALL.filter((x) => partOf(card(x)) === "more").map((x) => x.kind + " | " + x.n))];
    expect(left).toEqual([]);
  });
  it("Monday of week 7, Strength, Power and Physique: the warm-up, the power, the knees and calves, the strength, the feet and ankles, then the pairs", () => {
    const mon = ALL.filter((x) => x.program === "spp" && x.set === "spp" && x.week === 7 && x.day === "mon");
    const day = mon.filter((x, i) => mon.findIndex((y) => y.i === x.i) === i).sort((a, b) => a.i - b.i);
    expect(sectionsOf(day.map(card)).map((s) => s.label)).toEqual(["WARM-UP", "POWER", "TENDONS · KNEES AND CALVES", "STRENGTH", "TENDONS · FEET AND ANKLES", "BACK TO BACK", "TRUNK"]);
    expect(sectionsOf(day.map(card)).map((s) => s.items.length)).toEqual([1, 1, 2, 3, 3, 1, 1]);
    const m = dayMuscles(day.map(card));
    expect(m.main).toEqual(expect.arrayContaining(["quads", "glutes", "hamstrings", "calves", "abs", "obliques", "shins"]));
    expect(m.main.indexOf("chest")).toBe(-1);
    m.also.forEach((x) => expect(m.main.indexOf(x)).toBe(-1));
  });
  it("a pair of two parts is BACK TO BACK; of one part, that part", () => {
    expect(PARTS[partOf({ n: "Towel Calf Raise + Hanging Leg Raise", kind: "pair", subs: [{ n: "Towel calf raise", kind: "lift" }, { n: "Hanging leg raise", kind: "lift" }] })]).toBe("BACK TO BACK");
    expect(PARTS[partOf({ n: "Dead Bug + Cable Woodchop", kind: "pair", subs: [{ n: "Dead bug", kind: "lift" }, { n: "Cable woodchop", kind: "lift" }] })]).toBe("TRUNK");
  });
});

describe("the muscles a card works (brief 61)", () => {
  it("every card works some muscle, unless it's the warm-up, the engine, the rounds, the settle or a check; and only muscles the map draws, main and also apart", () => {
    const bad = [];
    ALL.forEach((x) => { const c = card(x), k = partOf(c), m = musclesOf(c);
      if (NO_MAP.indexOf(k) >= 0) { if (m.main.length || m.also.length) bad.push("lit: " + x.n); return; }
      if (!m.main.length && !/load-velocity profiles — redrawn/i.test(x.n)) bad.push("none: " + x.kind + " | " + x.n);
      m.main.concat(m.also).forEach((g) => { if (MUSCLES.indexOf(g) < 0) bad.push("unknown " + g + ": " + x.n); });
      m.also.forEach((g) => { if (m.main.indexOf(g) >= 0) bad.push("twice " + g + ": " + x.n); }); });
    expect([...new Set(bad)]).toEqual([]);
  });
  it("the big lifts, read right", () => {
    const of = (n, kind) => musclesOf({ n, kind: kind || "lift" });
    expect(of("Back Squat").main).toEqual(["quads", "glutes"]);
    expect(of("Romanian Deadlift").main).toEqual(["hamstrings", "glutes"]);
    expect(of("Nordic Curls").main).toEqual(["hamstrings"]);
    expect(of("Bench Press").main).toEqual(["chest", "triceps"]);
    expect(of("Weighted chin-up").main).toEqual(["back", "biceps"]);
    expect(of("Trap Bar Deadlift").main).toEqual(["glutes", "quads", "hamstrings"]);
    expect(of("Medicine-Ball Drops", "chk").main).toEqual(["abs"]);
    expect(of("Ankle turn-out, slow").main).toEqual(["shins"]);
    expect(of("Load-Velocity Profiles — Squat, Bench, Push Press", "eng").main).toEqual(expect.arrayContaining(["quads", "chest", "shoulders"]));
    expect(of("The 4 × 4 Intervals", "eng")).toEqual({ main: [], also: [] });
  });
});

describe("the body map and the stills (brief 61)", () => {
  it("draws every muscle, front or back, each half and its mirror", () => {
    const drawn = new Set(FRONT.parts.concat(BACK.parts).map((p) => p[0]));
    expect([...drawn].sort()).toEqual(MUSCLES.slice().sort());
    [FRONT, BACK].forEach((v) => { expect(v.parts.length % 2).toBe(0); v.parts.forEach((p) => expect(p[1]).toMatch(/^M [\d.]+ [\d.]+ .*Z$/)); });
  });
  it("every figure a gym card can show has a still: finite, in a square box, the move's own parts hot", () => {
    const ids = [...new Set(Object.values(GYM_IDS).concat(Object.values(GYM_NAMES)))].filter((id) => MOVES[id]);
    expect(ids.length).toBeGreaterThan(40);
    ids.forEach((id) => { const st = stillOf(MOVES[id]);
      expect([id, st.segs.length >= 16]).toEqual([id, true]);
      expect([id, st.box[2] === st.box[3] && st.box[2] > 0]).toEqual([id, true]);
      st.segs.forEach((s) => expect([s.x1, s.y1, s.x2, s.y2, s.w].every(Number.isFinite)).toBe(true));
      if ((MOVES[id].hot || []).length) expect([id, st.segs.some((s) => s.kind === "hot")]).toEqual([id, true]); });
  });
});

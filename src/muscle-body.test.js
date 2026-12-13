import { describe, it, expect } from "vitest";
import { body, restJ, bones, workOf, workNames, lengths, PARTS, BONES, REST_POSE } from "./anatomy.js";
import { buildBody, plan, pieces } from "./body-build.js";
import { bodyPose, bodyWork, bendAt, INK } from "./figure-gl.js";
import { WORK, otherSide } from "./movework.js";
import { MOVES } from "./moves.js";
import { solve, len, sub, dot, cross } from "./figure.js";

/* BRIEF 66 · Show me's figure as a muscle body */

const J0 = restJ(), B0 = body(J0);
let built = null; const B = () => built || (built = buildBody(J0));
const fin = (v) => v.every((x) => Number.isFinite(x));

describe("the muscles over the joints", () => {
  it("the same 70 muscles, in the same order, in every pose of every move", () => {
    expect(B0.muscles.length).toBe(70);
    const keys = B0.muscles.map((m) => m.key + m.side);
    Object.keys(MOVES).forEach((id) => { const m = MOVES[id];
      [0, 0.37, 0.71].forEach((f) => { const b = body(solve(m.at(m.dur * f)), true);
        expect(b.muscles.map((x) => x.key + x.side), id).toEqual(keys);
        b.muscles.forEach((x) => x.cv.forEach((c) => expect(fin(c.A.concat(c.B, c.C, c.n)), id + " " + x.key).toBe(true))); }); });
  }, 60000);
  it("each muscle's length is real in every pose, and no muscle doubles or vanishes", () => {
    const L0 = lengths(J0, B0);
    Object.keys(MOVES).forEach((id) => { const m = MOVES[id], L = lengths(solve(m.at(m.dur * 0.5)));
      for (let i = 0; i < L.length; i++) { expect(L[i] / L0[i], id + " " + B0.muscles[i].key).toBeGreaterThan(0.35); expect(L[i] / L0[i], id + " " + B0.muscles[i].key).toBeLessThan(2.2); } });
  }, 60000);
  it("the body is built standing, arms a little out, feet a little apart", () => {
    expect(J0.wrR[2]).toBeGreaterThan(0.35); expect(J0.wrL[2]).toBeLessThan(-0.35); expect(J0.anR[2] - J0.anL[2]).toBeCloseTo(0.3, 2);
    expect(REST_POSE.p).toEqual([0, 0.943, 0]);
  }, 60000);
});

describe("the bones", () => {
  it("16 bones, each a true frame", () => {
    expect(BONES.length).toBe(16);
    bones(J0).forEach((f) => { expect(len(f.X)).toBeCloseTo(1, 6); expect(len(f.Y)).toBeCloseTo(1, 6); expect(dot(f.X, f.Y)).toBeCloseTo(0, 6); expect(len(sub(cross(f.X, f.Y), f.Z))).toBeLessThan(1e-6); });
  }, 60000);
  it("no bone flips over as a move plays: from one 600th of a lap to the next, no bone turns more than 100 degrees", () => {
    /* left out: the neck pushes, where the figure's own elbow swaps sides as the hand passes close to the shoulder, and the last
       steps of a lap, where a move that ends somewhere else starts again */
    Object.keys(MOVES).filter((id) => id !== "neck_push").forEach((id) => { const m = MOVES[id]; let prev = null;
      for (let k = 0; k < 598; k++) { const fr = bones(solve(m.at(m.dur * k / 600)));
        if (prev) fr.forEach((f, i) => { const c = Math.min(dot(f.X, prev[i].X), dot(f.Y, prev[i].Y));
          expect(c, id + " " + BONES[i] + " at " + k).toBeGreaterThan(Math.cos(100 * Math.PI / 180)); });
        prev = fr; } });
  }, 60000);
  it("standing as built, every bone stays where it is", () => {
    const bp = bodyPose(J0);
    for (let i = 0; i < 16; i++) { expect(Math.abs(bp.q[i * 8 + 3])).toBeCloseTo(1, 5); for (let k = 4; k < 8; k++) expect(Math.abs(bp.q[i * 8 + k])).toBeLessThan(1e-6); }
    for (let i = 0; i < 70; i++) expect(Math.abs(bp.bulge[i])).toBeLessThan(1e-6);
  }, 60000);
});

describe("the body, built", () => {
  it("one smooth surface of about a hundred thousand points, every point a muscle, a pale part or the body under them", () => {
    const b = B(), NM = b.muscles;
    expect(NM).toBe(70); expect(b.n).toBeGreaterThan(60000); expect(b.n).toBeLessThan(200000);
    expect(b.index.length % 3).toBe(0); for (let i = 0; i < b.index.length; i += 997) expect(b.index[i]).toBeLessThan(b.n);
    expect(fin(Array.from(b.pos))).toBe(true); expect(fin(Array.from(b.nrm))).toBe(true);
    const seen = new Set(); for (let v = 0; v < b.n; v++) { const id = b.a0[v * 4]; expect(Number.isInteger(id)).toBe(true); expect(id).toBeLessThan(NM + PARTS.length); seen.add(id); }
    for (let i = 0; i < NM + PARTS.length; i++) expect(seen.has(i), i < NM ? B0.muscles[i].key + B0.muscles[i].side : PARTS[i - NM]).toBe(true);
    /* the hands, the feet and the head are whole: about 1,200 points a hand, 1,400 a foot, 3,500 the head */
    const count = (p) => { let c = 0; for (let v = 0; v < b.n; v++) if (b.a0[v * 4] === NM + PARTS.indexOf(p)) c++; return c; };
    ["handR", "handL", "footR", "footL"].forEach((p) => expect(count(p), p).toBeGreaterThan(900)); expect(count("head")).toBeGreaterThan(2500);
  }, 60000);
  it("each point moves with at most three bones, its shares adding to one", () => {
    const b = B();
    for (let v = 0; v < b.n; v += 7) { const s = b.bw[v * 3] + b.bw[v * 3 + 1] + b.bw[v * 3 + 2]; expect(s).toBeCloseTo(1, 5);
      for (let e = 0; e < 3; e++) { expect(b.bi[v * 3 + e]).toBeGreaterThanOrEqual(0); expect(b.bi[v * 3 + e]).toBeLessThan(16); } }
  }, 60000);
  it("every muscle point rides on a piece of its own muscle's fibre", () => {
    const b = B(), PL = plan(B0), n = pieces(PL), owner = []; PL.forEach((pm, mi) => pm.subs.forEach((sb) => sb.keep.forEach(() => owner.push(mi))));
    expect(owner.length).toBe(n); expect(b.pieces).toBe(n);
    for (let v = 0; v < b.n; v++) { const id = b.a0[v * 4]; if (id >= b.muscles) continue;
      expect(b.seg[v * 2 + 1]).toBe(1); expect(owner[b.seg[v * 2]]).toBe(id); }
  }, 60000);
  it("standing as built, the bend puts every point back where it was built", () => {
    const b = B(), bp = bodyPose(J0); let worst = 0;
    for (let v = 0; v < b.n; v += 3) { const r = bendAt(b, bp, v); worst = Math.max(worst, Math.hypot(r[0] - b.pos[v * 3], r[1] - b.pos[v * 3 + 1], r[2] - b.pos[v * 3 + 2])); }
    expect(worst).toBeLessThan(1e-4);
  }, 60000);
  it("in every move the body stays whole: every point lands near its own bones", () => {
    const b = B();
    ["bench", "squat", "chin_over", "bear_walk", "child", "roll_2", "frog", "hang_raise", "copen_3", "getup_1"].forEach((id) => { const m = MOVES[id];
      [0.2, 0.6].forEach((f) => { const J = solve(m.at(m.dur * f)), bp = bodyPose(J), fr = bones(J);
        for (let v = 0; v < b.n; v += 101) { const r = bendAt(b, bp, v); expect(fin(r), id).toBe(true);
          const o = fr[Math.round(b.bi[v * 3])].o; expect(Math.hypot(r[0] - o[0], r[1] - o[1], r[2] - o[2]), id + " point " + v).toBeLessThan(0.75); } }); });
  }, 60000);
});

describe("what each move works", () => {
  it("every one of the 152 moves says what it works, in names the body knows", () => {
    expect(Object.keys(WORK).sort()).toEqual(Object.keys(MOVES).sort());
    const names = workNames(B0);
    Object.keys(WORK).forEach((id) => { const w = WORK[id]; expect(MOVES[id].work, id).toBe(w);
      w.main.concat(w.also).forEach((t) => expect(!!names[/.(R|L)$/.test(t) ? t.slice(0, -1) : t], id + " " + t).toBe(true));
      if (w.main.length) expect(Array.from(workOf(B0, w.main, w.also)).some((x) => x === 2), id).toBe(true); });
    expect(["flow_1", "flow_2", "flow_3"].every((id) => !WORK[id].main.length)).toBe(true);
  }, 60000);
  it("the bench press: the chest, the triceps and the front of the shoulders red, the serratus pink, nothing else", () => {
    const c = workOf(B0, WORK.bench.main, WORK.bench.also), on = (v) => B0.muscles.filter((m, i) => c[i] === v).map((m) => m.key + m.side).sort();
    expect(on(2)).toEqual(["delFL", "delFR", "pecL", "pecR", "triL", "triR"]);
    expect(on(1)).toEqual(["serL", "serL", "serL", "serL", "serR", "serR", "serR", "serR"]);
  }, 60000);
  it("chin-ups light the lats and biceps, not the chest", () => {
    const c = workOf(B0, WORK.chin_over.main, WORK.chin_over.also), on = B0.muscles.filter((m, i) => c[i] === 2).map((m) => m.key);
    expect(on.sort()).toEqual(["bi", "bi", "lat", "lat"]); expect(c[B0.muscles.findIndex((m) => m.key === "pec")]).toBe(0);
  }, 60000);
  it("one side only, and the other side half way through a two-sided move", () => {
    const c = workOf(B0, ["gluR"], []); expect(B0.muscles.filter((m, i) => c[i] === 2).map((m) => m.key + m.side)).toEqual(["gluR"]);
    expect(otherSide(WORK.bear_crab).main).toEqual(["forearmsR", "handsR", "calvesL", "shinsL", "feetL"]);
    const h = workOf(B0, ["handsL"], []); expect(c.length).toBe(B0.muscles.length + PARTS.length); expect(h[B0.muscles.length + PARTS.indexOf("handL")]).toBe(2); expect(h[B0.muscles.length + PARTS.indexOf("handR")]).toBe(0);
    expect(bodyWork(WORK.bench).length).toBe(80);
  }, 60000);
  it("the crawls' cues say red, the colour the hand and foot now are", () => {
    ["bear_walk", "high_bear", "bear_crab", "reach_roll", "crab_walk", "bear_2"].forEach((id) => { expect(MOVES[id].note, id).toMatch(/\bred\b/); expect(MOVES[id].note, id).not.toMatch(/orange/); });
    Object.keys(MOVES).forEach((id) => expect(MOVES[id].note, id).not.toMatch(/orange/));
    expect(INK.hot).toBe(0xf0443a); expect(INK.muscle).toBe(0xbd8061);
  }, 60000);
});

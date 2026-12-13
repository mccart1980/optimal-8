import { describe, it, expect } from "vitest";
import { setScore, bestSet } from "./metrics.js";
import { THEMES } from "./ui.jsx";
import { INK } from "./figure-gl.js";

/* BRIEF 65 · the body map and Show me's working parts in red, and the best set */

describe("red for the work", () => {
  it("the body map's main work red, what helps a dark red; Show me's working parts the same red", () => {
    expect(THEMES.dark.mapMain).toBe("#FF453A");
    expect(THEMES.dark.mapAlso).toBe("#7D2A26");
    expect(THEMES.dark.figHot).toBe("#F0443A");
    expect(INK.hot).toBe(0xf0443a);
    /* the light theme in red too, each its own */
    expect([THEMES.light.mapMain, THEMES.light.mapAlso, THEMES.light.figHot]).toEqual(["#D70F1E", "#EFA6A0", "#C2271D"]);
    /* red, and not the warning colours */
    const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    [THEMES.dark.mapMain, THEMES.dark.figHot, THEMES.light.mapMain, THEMES.light.figHot].forEach((h) => { const [r, g, b] = rgb(h); expect(r).toBeGreaterThan(190); expect(g).toBeLessThan(80); expect(b).toBeLessThan(70); });
    expect(THEMES.dark.mapMain).not.toBe(THEMES.dark.bad);
  });
});

describe("the best set", () => {
  it("a set's worth: weight × (1 + reps ÷ 30); with added weight, the body's weight too; no weight, the reps", () => {
    expect(setScore("70", "6")).toBeCloseTo(84, 6);
    expect(setScore(60, 8)).toBeCloseTo(76, 6);
    expect(setScore("10", "8", "add", 80)).toBeCloseTo(114, 6);
    expect(setScore("20", "4", "add", 80)).toBeCloseTo(113.333, 3);
    expect(setScore(null, "14", "bw")).toBe(14);
    expect(setScore("60", "")).toBe(null);
    expect(setScore("", "8")).toBe(null);
  });
  it("the best set before a day, from every session of that exercise; the first to reach it on a tie; ticked sets only", () => {
    const log = {
      "mSw1-mon-rdl": { d: "2026-11-02", sets: [{ ok: true, w: "60", r: "8" }, { ok: true, w: "60", r: "8" }] },
      "mSw1-sat-rdl": { d: "2026-11-07", sets: [{ ok: true, w: "70", r: "6" }, { ok: false, w: "90", r: "8" }] },
      "mSw2-mon-rdl": { d: "2026-11-09", sets: [{ ok: true, w: "80", r: "8" }] },
      "mSw2-sat-rdl": { d: "2026-11-14", sets: [{ ok: true, w: "70", r: "6" }] },
      "mSw1-mon-squat": { d: "2026-11-02", sets: [{ ok: true, w: "120", r: "6" }] },
    };
    expect(bestSet(log, "rdl", "2026-11-09")).toMatchObject({ d: "2026-11-07", w: 70, r: 6 });
    expect(bestSet(log, "rdl", "2026-11-20")).toMatchObject({ d: "2026-11-09", w: 80, r: 8 });
    expect(bestSet(log, "rdl", "2026-11-02")).toBe(null);
    /* a tie keeps the first */
    const tie = { "mSw1-mon-rdl": { d: "2026-11-02", sets: [{ ok: true, w: "70", r: "6" }] }, "mSw2-mon-rdl": { d: "2026-11-09", sets: [{ ok: true, w: "70", r: "6" }] } };
    expect(bestSet(tie, "rdl", "2026-12-01").d).toBe("2026-11-02");
    /* bodyweight: the most reps */
    const bw = { "mSw1-mon-hlr": { d: "2026-11-02", sets: [{ ok: true, r: "10" }, { ok: true, r: "12" }] } };
    expect(bestSet(bw, "hlr", "2026-12-01", null, "bw")).toMatchObject({ r: 12, w: null });
  });
});

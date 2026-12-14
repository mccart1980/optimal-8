import { describe, it, expect } from "vitest";
import { isoAdd, mondayOf, weekNumbers, weekAgainstLast, bestByWeek, trendSay } from "./progress.jsx";
import { weightTrend } from "./weight.js";
import { cleanNum, FS } from "./ui.jsx";

/* BRIEF 67 · the weight box, the smallest text, this week against last, the last four weeks' best sets, the seven-morning average on Progress */

const mode = (id) => (id === "chin" ? "add" : id === "dip_bw" ? "bw" : "kg");
const S = (w, r, ok) => ({ w: w == null ? undefined : String(w), r: String(r), ok: ok !== false });
let n = 0; const LOG = {};
const put = (d, id, sets, name) => { n++; LOG["mSw" + n + "-mon-" + id] = Object.assign({ sets }, d ? { d } : {}, name ? { n: name } : {}); };
put("2026-11-23", "bench", [S(80, 6)], "Bench press");
put("2026-12-01", "bench", [S(80, 6), S(82.5, 5)]);
put("2026-12-08", "bench", [S(82.5, 6)]);
put("2026-12-14", "bench", [S(85, 6), S(70, 10)]);
put("2026-12-16", "bench", [S(90, 5, false)]);
put("2026-12-09", "squat", [S(100, 5)], "Back squat");
put("2026-12-11", "squat", [S(105, 3)]);
put("2026-12-15", "squat", [S(100, 5)]);
put(null, "squat", [S(60, 8)]);                         // no date of its own: the day its week and day fall on
put("2026-12-08", "chin", [S(10, 5)], "Weighted chin-up");
put("2026-12-16", "chin", [S(12.5, 5)]);
put("2026-12-10", "dip_bw", [S(null, 10)], "Dip");
put("2026-12-15", "dip_bw", [S(null, 12)]);
const undated = Object.keys(LOG).find((k) => !LOG[k].d);
const isoOf = (p) => ("mSw" + p.week + "-" + p.day + "-" + p.id === undated ? "2026-12-15" : null);
const TODAY = "2026-12-16";

describe("dates", () => {
  it("a day on, a week's Monday, across the clocks going forward and the new year", () => {
    expect(isoAdd("2026-03-28", 2)).toBe("2026-03-30"); expect(isoAdd("2026-12-31", 1)).toBe("2027-01-01"); expect(isoAdd("2026-12-16", -7)).toBe("2026-12-09");
    expect(mondayOf("2026-12-16")).toBe("2026-12-14"); expect(mondayOf("2026-12-14")).toBe("2026-12-14"); expect(mondayOf("2026-12-20")).toBe("2026-12-14");
    expect(mondayOf("2026-03-29")).toBe("2026-03-23"); expect(mondayOf("2027-01-01")).toBe("2026-12-28");
  });
});

describe("the weight box", () => {
  it("a number typed with zeros in front keeps the number alone", () => {
    expect(["06", "006", "0.5", "0", "00", "05.5", "10", "0,5", "100"].map(cleanNum)).toEqual(["6", "6", "0.5", "0", "0", "5.5", "10", "0,5", "100"]);
  });
  it("nothing on a screen is smaller than 14", () => { expect([FS.micro, FS.cap]).toEqual([14, 14]); });
});

describe("this week against last", () => {
  it("Monday to today: the days with a set, the ticked sets, the kilos lifted; a set not ticked doesn't count; bodyweight reps lift no kilos", () => {
    const w = weekNumbers(LOG, isoOf, "2026-12-14", TODAY, mode, 80);
    expect([w.days, w.sets, w.kg]).toEqual([3, 6, 2253]);
    expect(w.lifts.bench.best).toMatchObject({ w: 85, r: 6 }); expect(w.lifts.dip_bw.best).toMatchObject({ w: null, r: 12 });
  });
  it("against last week only up to the same day (Wednesday): Friday's squat isn't in it", () => {
    const A = weekAgainstLast({ log: LOG, isoOf, today: TODAY, modeOf: mode, bw: 80 });
    expect(A.mon).toBe("2026-12-14");
    expect([A.now.days, A.now.sets, A.now.kg]).toEqual([3, 6, 2253]);
    expect([A.was.days, A.was.sets, A.was.kg]).toEqual([2, 3, 1045]);
  });
  it("the new bests: a set that beats every set before the week, weight and reps together; an equal one isn't", () => {
    const A = weekAgainstLast({ log: LOG, isoOf, today: TODAY, modeOf: mode, bw: 80 }), by = {};
    A.bests.forEach((b) => { by[b.id] = b; });
    expect(Object.keys(by).sort()).toEqual(["bench", "chin", "dip_bw"]);
    expect([by.bench.w, by.bench.r, by.bench.was.w, by.bench.was.r]).toEqual([85, 6, 82.5, 6]);
    expect([by.chin.w, by.chin.was.w]).toEqual([12.5, 10]);
    expect([by.dip_bw.r, by.dip_bw.was.r]).toEqual([12, 10]);
  });
  it("a bodyweight exercise lifts no kilos, even with a number typed in its weight", () => {
    const w = weekNumbers({ "mSw1-mon-dip_bw": { d: "2026-12-15", sets: [S(80, 8)] } }, isoOf, "2026-12-14", TODAY, mode, 80);
    expect([w.sets, w.kg, w.lifts.dip_bw.best.r]).toEqual([1, 0, 8]);
  });
  it("nothing logged: no days, no sets, no bests", () => {
    const A = weekAgainstLast({ log: {}, isoOf, today: TODAY, modeOf: mode, bw: 80 });
    expect([A.now.sets, A.was.sets, A.bests.length]).toEqual([0, 0, 0]);
  });
});

describe("the last four weeks' best sets", () => {
  it("four weeks, this one last; the lifts done in the most weeks first, bodyweight last", () => {
    const B = bestByWeek({ log: LOG, isoOf, today: TODAY, modeOf: mode, bw: 80 });
    expect(B.cols.map((c) => c.from)).toEqual(["2026-11-23", "2026-11-30", "2026-12-07", "2026-12-14"]);
    expect(B.cols[3].to).toBe(TODAY); expect(B.cols[2].to).toBe("2026-12-13");
    expect(B.lifts.map((L) => L.id)).toEqual(["bench", "squat", "chin", "dip_bw"]);
    expect(B.lifts[0].n).toBe("Bench press");
  });
  it("each week's best set, and a ★ where it beat every set before that week (not the first ever, not an equal)", () => {
    const B = bestByWeek({ log: LOG, isoOf, today: TODAY, modeOf: mode, bw: 80 }), L = {};
    B.lifts.forEach((x) => { L[x.id] = x; });
    expect(L.bench.cells.map((c) => c && [c.w, c.r, c.star])).toEqual([[80, 6, false], [82.5, 5, true], [82.5, 6, true], [85, 6, true]]);
    expect(L.squat.cells.map((c) => c && [c.w, c.r, c.star])).toEqual([null, null, [100, 5, false], [100, 5, false]]);
    expect(L.chin.cells.map((c) => c && c.star)).toEqual([null, null, false, true]);
  });
});

describe("the seven-morning average on Progress", () => {
  it("is TODAY's own (weightTrend): what to show, in plain words", () => {
    const ws = { "2026-12-08": 78.2, "2026-12-07": 78.0, "2026-12-06": 78.1, "2026-12-16": 77.8, "2026-12-15": 77.6, "2026-12-14": 77.7 };
    expect(trendSay(weightTrend(ws, "2026-12-16"))).toEqual({ value: "77.7 kg", words: "Down 0.4 kg in a week" });
    expect(trendSay(weightTrend({ "2026-12-16": 77.8, "2026-12-15": 77.6 }, "2026-12-16"))).toEqual({ value: null, words: "1 more morning to go" });
    expect(trendSay(weightTrend({ "2026-12-16": 77.8, "2026-12-15": 77.6, "2026-12-14": 77.7 }, "2026-12-16"))).toEqual({ value: "77.7 kg", words: "" });
    expect(trendSay(weightTrend({ "2026-12-16": 77.8, "2026-12-15": 77.6, "2026-12-14": 77.7, "2026-12-09": 77.8, "2026-12-08": 77.6, "2026-12-07": 77.8 }, "2026-12-16")).words).toBe("Holding: within 0.3 kg of the week before");
    expect(trendSay(weightTrend({}, "2026-12-16"))).toBeNull();
  });
});

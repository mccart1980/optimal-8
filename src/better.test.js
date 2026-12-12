import { describe, it, expect } from "vitest";
import { against, moveOf, verdictOf, maxRows, moveRows, weightVerdict, withNext, WORDS } from "./better.js";
import { stepWith, LEVELS } from "./move.js";

/* ================================================================
   AM I GETTING BETTER? (brief 58): `npm test` stops unless
   · a number is measured against the reading four weeks or more before
     it (by date or by programme week), or the one just before
   · a quality is better when what moved went the right way, back when
     it went the wrong way, mixed when both, holding when nothing moved
   · a working max corrected the same day is one reading, not a drop
   · the ladders count the levels gained in the last four weeks from the
     steps kept, and a step that changes nothing isn't kept
   · body weight at or under the limit (with its tolerance) is on it
   ================================================================ */
describe("against: what the latest is measured against", () => {
  it("by date: the last reading 27 days or more before, else the one before", () => {
    const r = [{ d: "2026-10-01", v: 1 }, { d: "2026-10-20", v: 2 }, { d: "2026-11-05", v: 3 }, { d: "2026-11-20", v: 4 }];
    expect(against(r).was.v).toBe(2);
    expect(against(r.slice(2)).was.v).toBe(3);
    expect(against(r.slice(3)).was).toBe(null);
    expect(against([]).last).toBe(null);
  });
  it("by programme week: four weeks or more back in the same block, else the one before", () => {
    const r = [{ macro: "S", week: 1, v: 1 }, { macro: "S", week: 4, v: 2 }, { macro: "S", week: 6, v: 3 }, { macro: "S", week: 8, v: 4 }];
    expect(against(r).was.v).toBe(2);
    expect(against(r.slice(1)).was.v).toBe(2);
    expect(against(r.slice(2)).was.v).toBe(3);
  });
});

describe("the verdict", () => {
  const m = (dir, a, b) => ({ n: "x", dir, rows: [{ d: "2026-10-01", v: a }, { d: "2026-11-01", v: b }] });
  it("one measure's move, either way round", () => {
    expect(moveOf(m("up", 1, 2)).move).toBe(1); expect(moveOf(m("up", 2, 1)).move).toBe(-1);
    expect(moveOf(m("down", 2, 1)).move).toBe(1); expect(moveOf(m("down", 1, 1)).move).toBe(0);
  });
  it("better, back, mixed, holding, one reading, nothing", () => {
    expect(verdictOf([m("up", 1, 2), m("down", 5, 4)]).key).toBe("up");
    expect(verdictOf([m("up", 2, 1)]).key).toBe("down");
    expect(verdictOf([m("up", 1, 2), m("up", 2, 1)]).key).toBe("mixed");
    expect(verdictOf([m("up", 1, 1)]).key).toBe("flat");
    expect(verdictOf([{ n: "x", dir: "up", rows: [{ d: "2026-11-01", v: 3 }] }]).key).toBe("one");
    expect(verdictOf([{ n: "x", dir: "up", rows: [] }]).key).toBe("none");
    /* a measure with one reading doesn't stop the one that moved deciding it */
    expect(verdictOf([m("up", 1, 2), { n: "y", dir: "up", rows: [{ d: "2026-11-01", v: 9 }] }]).key).toBe("up");
    expect(verdictOf([m("up", 1, 2)]).word).toBe(WORDS.up);
  });
});

describe("the working maxes over time", () => {
  it("a day's last entry stands: corrected the same day is one reading; the number in use ends it", () => {
    /* newest first, as the app keeps it: 95 typed, then put right to 85 */
    const hist = [{ d: "2026-11-01", lift: "bench", kg: 85 }, { d: "2026-11-01", lift: "bench", kg: 95 }, { d: "2026-10-01", lift: "bench", kg: 80 }, { d: "2026-11-01", lift: "squat", kg: 120 }];
    expect(maxRows({ bench: 85 }, hist, "bench")).toEqual([{ d: "2026-10-01", v: 80 }, { d: "2026-11-01", v: 85 }]);
    expect(verdictOf([{ n: "Bench", dir: "up", rows: maxRows({ bench: 85 }, hist, "bench") }]).key).toBe("up");
    expect(maxRows({ bench: 85 }, hist.slice(0, 2), "bench")).toEqual([{ d: "2026-11-01", v: 85 }]);
    /* a number with no history is one reading */
    expect(maxRows({ pp: 60 }, [], "pp")).toEqual([{ d: null, v: 60 }]);
    expect(maxRows({}, [], "pp")).toEqual([]);
  });
});

describe("the ladders", () => {
  it("a step is kept with its day and how far it moved; a step that changes nothing isn't", () => {
    let r = stepWith(undefined, "pm_bear", 1, "2026-12-01");
    expect(r.lv.pm_bear).toBe(2); expect(r.h).toEqual([{ d: "2026-12-01", id: "pm_bear", by: 1 }]);
    r = stepWith(r, "pm_bear", -1, "2026-12-02"); expect(r.lv.pm_bear).toBe(1); expect(r.h.length).toBe(2);
    r = stepWith(r, "pm_bear", -1, "2026-12-03"); expect(r.h.length).toBe(2);
    const top = LEVELS.pm_bear.l.length; const at = stepWith({ lv: { pm_bear: top } }, "pm_bear", 1, "2026-12-04"); expect(at.h).toEqual([]);
    expect(stepWith({ lv: {}, other: 1 }, "pm_crab", 1, "2026-12-05").other).toBe(1);
  });
  it("levels above the first now, and four weeks ago from the steps kept", () => {
    const rec = { lv: { pm_bear: 3, pm_crab: 2 }, h: [{ d: "2026-10-01", id: "pm_bear", by: 1 }, { d: "2026-12-01", id: "pm_bear", by: 1 }, { d: "2026-12-05", id: "pm_crab", by: 1 }] };
    expect(moveRows(rec, "2026-12-14")).toEqual([{ d: "2026-11-16", v: 1 }, { d: "2026-12-14", v: 3 }]);
    expect(verdictOf([{ n: "L", dir: "up", rows: moveRows(rec, "2026-12-14") }]).key).toBe("up");
    /* no steps kept yet: today's count alone */
    expect(moveRows({ lv: { pm_bear: 3 } }, "2026-12-14")).toEqual([{ d: "2026-12-14", v: 2 }]);
    expect(moveRows(undefined, "2026-12-14")).toEqual([{ d: "2026-12-14", v: 0 }]);
  });
});

describe("body weight against the limit", () => {
  const w = (a, b) => [{ d: "2026-10-01", kg: a }, { d: "2026-11-05", kg: b }];
  it("coming down above the limit is better; at or under it, with its tolerance, is on it", () => {
    expect(weightVerdict(w(84, 80), 76, "1").key).toBe("up");
    expect(weightVerdict(w(80, 84), 76, "1").key).toBe("down");
    expect(weightVerdict(w(80, 77), 76, "1").key).toBe("on");
    expect(weightVerdict(w(80, 77), 76, "").key).toBe("up");
    expect(weightVerdict([], 76, "1").key).toBe("none");
    expect(weightVerdict([{ d: "2026-11-05", kg: 80 }], 76, "1").key).toBe("one");
  });
});

describe("the next programme's working maxes", () => {
  const hist = [{ d: "2026-11-01", lift: "bench", kg: 100 }, { d: "2026-11-01", lift: "squat", kg: 140 }, { d: "2026-10-20", lift: "cw_bench", kg: 110 }, { d: "2026-11-20", lift: "cw_squat", kg: 150 }];
  it("missing: yours; older: yours; newer: its own; no dates to go by: its own; nothing else touched", () => {
    const m = { squat: 140, bench: 100, tbdl: 180, pp: 70, cw_bench: 110, cw_squat: 150, other: 1 };
    expect(withNext(m, hist)).toEqual({ squat: 140, bench: 100, tbdl: 180, pp: 70, cw_bench: 100, cw_squat: 150, cw_tbdl: 180, cw_pp: 70, other: 1 });
    expect(withNext({ bench: 100, cw_bench: 110 }, [])).toEqual({ bench: 100, cw_bench: 110 });
    expect(withNext({}, hist)).toEqual({});
    /* what it was given is left as it was */
    expect(m.cw_bench).toBe(110); expect(m.cw_tbdl).toBe(undefined);
  });
});


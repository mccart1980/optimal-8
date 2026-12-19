import { describe, it, expect } from "vitest";
import { rhrCheck, withRhr, hrvNote, morningFlag, RHR_OVER } from "./metrics.js";
import { workoutSummary, dayLifts, lastBest, heaviestBy, headline, setsSay, setSay } from "./summary.js";

/* ================================================================
   BRIEF 89 — the morning check's first question answered from the
   number, the HRV said every morning, and the workout summary. The
   dates, weights and numbers are made up.
   ================================================================ */
const week = (rhr, hrv) => { const m = {}; ["2027-02-09", "2027-02-10", "2027-02-11", "2027-02-12", "2027-02-13", "2027-02-14", "2027-02-15"].forEach((d) => { m[d] = { rhr: String(rhr), hrv: String(hrv) }; }); return m; };
const flagOn = (today, m) => { const all = Object.assign({}, m, { "2027-02-16": today }); return morningFlag(today, all, {}, "2027-02-16"); };

describe("the check's first question, answered from the morning's number", () => {
  it("five or more over the normal is a YES, under five a NO, and it says how", () => {
    const up = rhrCheck(flagOn({ rhr: "58", hrv: "60" }, week(52, 60)));
    expect(up.a).toBe("y");
    expect(up.line).toBe("From this morning's number: 58 against your normal of 52, 6 over.");
    expect(up.said).toBe("Resting heart rate 58 · your normal 52 · 6 over");
    const ok = rhrCheck(flagOn({ rhr: "56", hrv: "60" }, week(52, 60)));
    expect(ok.a).toBe("n");
    expect(ok.line).toBe("From this morning's number: 56 against your normal of 52, 4 over.");
    expect(rhrCheck(flagOn({ rhr: String(52 + RHR_OVER), hrv: "60" }, week(52, 60))).a).toBe("y");
    expect(rhrCheck(flagOn({ rhr: "50", hrv: "60" }, week(52, 60))).line).toBe("From this morning's number: 50 against your normal of 52, 2 under.");
    expect(rhrCheck(flagOn({ rhr: "52", hrv: "60" }, week(52, 60))).said).toBe("Resting heart rate 52 · your normal 52 · level with it");
  });
  it("nothing typed this morning: no answer, and the question stays a tap", () => {
    expect(rhrCheck(flagOn({ hrv: "60" }, week(52, 60)))).toBeNull();
    expect(rhrCheck(null)).toBeNull();
    expect(withRhr(["", "n"], null)).toEqual(["", "n"]);
  });
  it("the answer goes in first, and the other answers stay as they were", () => {
    const q = rhrCheck(flagOn({ rhr: "58", hrv: "60" }, week(52, 60)));
    expect(withRhr([], q)).toEqual(["y"]);
    expect(withRhr(["n", "y", "", "n", "n"], q)).toEqual(["y", "y", "", "n", "n"]);
  });
});

describe("the morning's HRV, said", () => {
  it("normal: the number, the seven-day average, and NORMAL", () => {
    const n = hrvNote(flagOn({ rhr: "52", hrv: "58" }, week(52, 60)), {});
    expect(n.level).toBe("ok");
    expect(n.line).toBe("HRV 58 · your seven-day average 60 · normal");
    expect(n.ask).toBe(false);
  });
  it("low with the heart rate up as well: illness is the thing to watch, and nothing is asked", () => {
    const n = hrvNote(flagOn({ rhr: "58", hrv: "50" }, week(52, 60)), { trained: true });
    expect(n.level).toBe("low");
    expect(n.line).toBe("HRV 50 · 17% under your seven-day average of 60 · LOW");
    expect(n.why).toMatch(/^Your resting heart rate is up as well\./);
    expect(n.ask).toBe(false);
  });
  it("low the morning after training: normal, and a yellow on its own", () => {
    const n = hrvNote(flagOn({ rhr: "53", hrv: "50" }, week(52, 60)), { trained: true });
    expect(n.why).toBe("You trained yesterday, and a low reading the morning after is normal. On its own it makes today yellow: train to the colour.");
    expect(n.ask).toBe(false);
  });
  it("low with nothing to explain it: the one question, and what each answer means", () => {
    const f = flagOn({ rhr: "53", hrv: "50" }, week(52, 60));
    expect(hrvNote(f, {}).ask).toBe(true);
    expect(hrvNote(f, {}).why).toBe("No training yesterday to explain it.");
    expect(hrvNote(f, { why: "y" }).why).toMatch(/^That explains it/);
    expect(hrvNote(f, { why: "n" }).why).toMatch(/^No reason you know of, so watch for an illness coming/);
  });
  it("the first morning: no average yet; nothing typed: nothing said", () => {
    const first = morningFlag({ rhr: "55", hrv: "61" }, { "2027-02-16": { rhr: "55", hrv: "61" } }, {}, "2027-02-16");
    expect(hrvNote(first, {}).line).toBe("HRV 61 · your seven-day average starts tomorrow");
    expect(hrvNote(flagOn({ rhr: "52" }, week(52, 60)), {})).toBeNull();
  });
});

/* six Tuesdays before today, then today */
const TUE = ["2027-01-05", "2027-01-12", "2027-01-19", "2027-01-26", "2027-02-02", "2027-02-09"];
const S = (w, r, n) => Array.from({ length: n || 3 }, () => ({ ok: true, w: w == null ? "" : String(w), r: String(r) }));
const MODE = { s_chin: "add", s_pull: "bw" };
const modeOf = (id) => MODE[id] || "kg";
function history() {
  const log = {};
  const bench = [80, 82.5, 85, 85, 87.5, 87.5], row = [28, 30, 30, 32, 32, 34];
  TUE.forEach((d, i) => { const w = i + 1;
    log["mSw" + w + "-tue-bench"] = { sets: S(bench[i], 3), n: "Bench press", d };
    log["mSw" + w + "-tue-s_csrow"] = { sets: S(row[i], 8), n: "Chest-supported dumbbell row", d };
    log["mSw" + w + "-tue-s_chin"] = { sets: S(5 + i, 4), n: "Weighted chin-up", d }; });
  return log;
}
const TODAY = "2027-02-16";
const today = (extra) => Object.assign(history(), {
  "mSw7-tue-bench": { sets: S(90, 3), n: "Bench press", d: TODAY, bs: "58" },
  "mSw7-tue-s_csrow": { sets: S(32, 8), n: "Chest-supported dumbbell row", d: TODAY },
  "mSw7-tue-s_chin": { sets: S(12.5, 4), n: "Weighted chin-up", d: TODAY },
  "mSw7-tue-abwheel": { sets: S(null, 10), n: "Ab wheel rollout", d: TODAY },
  "mSw7-tue-check": { a: ["n", "n", "n", "n", "n"] },
}, extra || {});
const PLAN = [{ id: "bench", n: "Bench Press", planned: 3, done: 3 }, { id: "s_chin", n: "Weighted Chin-Up", planned: 3, done: 3 },
  { id: "s_csrow", n: "Chest-Supported Row", planned: 3, done: 3 }, { id: "abwheel", n: "Ab Wheel Rollout", planned: 3, done: 3 }];
const sum = (log, more) => workoutSummary(Object.assign({ log, day: TODAY, modeOf, bw: 80, plan: PLAN, start: 4 * 60 + 30, end: 5 * 60 + 32,
  week: { done: 2, total: 6 }, nums: [{ label: "Peak heart rate", value: "182", unit: "bpm" }, { label: "Distance", value: "", unit: "" }] }, more || {}));

describe("the workout summary", () => {
  it("the day's sets, lift by lift, and the weight lifted: weight × reps, the weight added on a weighted lift", () => {
    const D = dayLifts(today(), TODAY, null, modeOf, 80);
    expect(D.sets).toBe(12);
    expect(D.kg).toBe(90 * 3 * 3 + 32 * 8 * 3 + 12.5 * 4 * 3);
    expect(D.lifts.bench.best).toEqual({ w: 90, r: 3, score: 90 * (1 + 3 / 30) });
    expect(D.lifts.abwheel.best).toBeNull();
  });
  it("the time, the sets against the plan, the weight lifted, a new best, and each lift against last time", () => {
    const s = sum(today());
    expect(s.mins).toBe(62);
    expect(s.sets).toEqual({ done: 12, planned: 12, all: 12 });
    expect(s.kg).toBe(1728);
    expect(s.records.map((x) => x.id)).toEqual(["bench", "s_chin"]);
    expect(setSay(s.records[0].prior, "kg")).toBe("87.5 kg × 3");
    expect(s.lifts.map((x) => x.id + ":" + x.vs)).toEqual(["bench:up", "s_chin:up", "s_csrow:down", "abwheel:"]);
    expect(setsSay(s.lifts[3])).toBe("3 sets · 10 reps each");
    expect(headline(s)).toBe("2 new best sets today.");
  });
  it("the achievements are only real ones: new bests, every set done, the most weight in a session, the whole week", () => {
    expect(sum(today()).achievements.map((a) => a.k)).toEqual(["best", "sets", "kg"]);
    expect(sum(today()).achievements.find((a) => a.k === "kg").line).toBe("1,728 kg, the best before 1,724 kg");
    expect(sum(today(), { week: { done: 6, total: 6 } }).achievements.map((a) => a.k)).toContain("week");
    /* a set short of the plan: no "every set done" */
    const short = sum(today(), { plan: PLAN.map((x, i) => (i ? x : Object.assign({}, x, { done: 2 }))) });
    expect(short.sets.done).toBe(11);
    expect(short.achievements.map((a) => a.k)).not.toContain("sets");
    /* a lighter day than the heaviest before: no "most weight" */
    const light = today({ "mSw7-tue-bench": { sets: S(60, 3), n: "Bench press", d: TODAY } });
    expect(sum(light).achievements.map((a) => a.k)).not.toContain("kg");
  });
  it("the bar speed typed, the numbers typed on the cards, and eight weeks of each weighted lift", () => {
    const s = sum(today());
    expect(s.speeds).toEqual([{ id: "bench", n: "Bench Press", v: 0.58 }]);
    expect(s.nums).toEqual([{ label: "Peak heart rate", value: "182", unit: "bpm" }]);
    expect(s.graphs.map((g) => g.id)).toEqual(["bench", "s_chin", "s_csrow"]);
    expect(s.graphs[0].data.map((r) => r[1])).toEqual([80, 82.5, 85, 85, 87.5, 87.5, 90]);
    expect(s.graphs[0].data[6][0]).toBe("16 Feb");
    expect(heaviestBy(today(), "bench", "2027-02-01", TODAY, null).map((r) => r[1])).toEqual([87.5, 87.5, 90]);
    expect(lastBest(today(), "bench", TODAY, null, "kg", 80).d).toBe("2027-02-09");
  });
  it("no end time, or a start time that makes no sense: no time; nothing logged: it says so", () => {
    expect(sum(today(), { end: null }).mins).toBeNull();
    expect(sum(today(), { start: 5 * 60 + 40 }).mins).toBeNull();
    const none = sum({}, { plan: [], nums: [] });
    expect(none.lifts).toEqual([]);
    expect(none.achievements).toEqual([]);
    expect(headline(none)).toBe("Nothing was logged in this session.");
  });
});

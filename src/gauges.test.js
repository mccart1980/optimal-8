import { describe, it, expect } from "vitest";
import { readSpeed, speedState, speedNote, SPEED_BAD, fitLine, targetFor, profileFault, verdictFor, powerRows } from "./velocity.js";
import { readiness, isIll, checkDone, CHECK_ILL_Q, barSpeeds, lastSession } from "./metrics.js";
import { weightTrend, TREND_BAND } from "./weight.js";
import { buildSeason, rowRx, rowOn, planStartFor, campComeback, comebackOffer, comebackResume, dayTicked } from "./builder.js";
import { sppRx, sppComeback, sppCards, sppPrRounds, sppArms, sppPowerTest, spp44Short, sppSled, sppSprints, sppAudit, SPPENG } from "./spp.js";
import { addDays } from "./ui.jsx";

/* ================================================================
   BRIEF 39 — THE GAUGES AND THE WAY BACK IN
   A bar speed typed without its point; a morning check that could be
   ticked without an answer, and had no question for illness; scales
   only when a weight limit was set; and no way back in after time
   off. The numbers here are made up.
   ================================================================ */

describe("a bar speed, as it's typed", () => {
  it("61 is 0.61: a number from 10 to 250 with no point in it is hundredths; a comma is a point", () => {
    expect([readSpeed("0.61"), readSpeed("61"), readSpeed(".61"), readSpeed("0,61"), readSpeed(" 58 "), readSpeed(61), readSpeed("105"), readSpeed("1.05"), readSpeed("1")])
      .toEqual([0.61, 0.61, 0.61, 0.61, 0.58, 0.61, 1.05, 1.05, 1]);
  });
  it("a number no bar moves at is refused: not used, and said so as it's typed", () => {
    ["7.5", "3.2", "0.04", "2.5", "251", "abc", "-0.5", "1e2", "0.6.1"].forEach((x) => { expect(readSpeed(x)).toBe(null); expect(speedState(x)).toBe("bad"); expect(speedNote(x)).toBe(SPEED_BAD); });
    expect([readSpeed(""), readSpeed(null), readSpeed(undefined)]).toEqual([null, null, null]);
  });
  it("says nothing on a first keystroke, says what it read when it moved the point, and nothing when it's right", () => {
    expect(["", "6", "0", "0.", "."].map(speedState)).toEqual(["", "", "", "", ""]);
    expect(speedState("61")).toBe("fixed"); expect(speedNote("61")).toBe("Read as 0.61 m/s.");
    expect(speedState("0.61")).toBe("ok"); expect(speedNote("0.61")).toBe("");
  });
  /* five loads, the third typed as 61 — and a whole profile typed without a point */
  const slip = { points: [{ load: 50, speed: "0.92" }, { load: 60, speed: "0.78" }, { load: 70, speed: "61" }, { load: 80, speed: "0.47" }, { load: 85, speed: "0.40" }] };
  const right = { points: slip.points.map((p) => Object.assign({}, p, { speed: p.load === 70 ? "0.61" : p.speed })) };
  const noPoints = { points: [{ load: 50, speed: "88" }, { load: 60, speed: "75" }, { load: 70, speed: "63" }, { load: 80, speed: "51" }, { load: 85, speed: "44" }] };
  it("a profile with the slip in it draws the line it was meant to, and the targets are your own", () => {
    expect(fitLine(slip.points).at(77.5)).toBeCloseTo(fitLine(right.points).at(77.5), 6);
    const t = targetFor({ squat: slip }, "squat", "accum", 77.5);
    expect(t.own).toBe(true); expect(t.v).toBe(targetFor({ squat: right }, "squat", "accum", 77.5).v); expect(t.bad).toBeUndefined();
    expect(targetFor({ tbdl: noPoints }, "tbdl", "accum", 77.5)).toMatchObject({ own: true, v: 0.54 });
    expect(profileFault(slip)).toBe(""); expect(profileFault(noPoints)).toBe("");
  });
  it("a profile that can't be used says why, and the target is the typical one", () => {
    const oneBad = { points: [{ load: 50, speed: "9" }, { load: 60, speed: "0.7" }] };
    expect(targetFor({ squat: oneBad }, "squat", "accum")).toMatchObject({ own: false, v: 0.7, bad: "1 of its speeds isn't a bar speed, and it needs three that are" });
    expect(profileFault({ points: [{ load: 50, speed: "0.9" }] })).toBe("it needs three speeds, and has one");
    expect(profileFault({ points: [{ load: 50, speed: "0.9" }, { load: 60, speed: "0.8" }] })).toBe("it needs three speeds, and has two");
    /* a line that rises with the load is no profile */
    const rising = { points: [{ load: 50, speed: "0.5" }, { load: 60, speed: "0.6" }, { load: 70, speed: "0.7" }] };
    expect(targetFor({ squat: rising }, "squat", "accum")).toMatchObject({ own: false, bad: "its speeds don't fall as the load goes up" });
    /* nothing typed is not a fault: the typical numbers, and nothing to say */
    expect(profileFault({ points: [] })).toBe(""); expect(profileFault(null)).toBe("");
    expect(targetFor({ squat: { points: [{ load: 50, speed: "" }] } }, "squat", "accum").bad).toBeUndefined();
    expect(targetFor(null, "squat", "accum")).toEqual({ v: 0.7, lo: 0.65, hi: 0.75, own: false, at: 72, adds: false });
  });
  it("the set's verdict, the power table and the chart read a speed the same way", () => {
    expect(verdictFor("61", 0.6, false).kind).toBe("stay");
    expect(verdictFor("7.5", 0.6, false)).toBe(null);
    expect(powerRows([{ load: 30, speed: "120" }], 100)[0]).toMatchObject({ speed: 1.2, power: 36 });
    const log = { "mSw2-mon-squat": { bs: "61", sets: [{ w: 100, r: 6, ok: 1 }] }, "mSw3-mon-squat": { bs: "900", sets: [{ w: 100, r: 6, ok: 1 }] } };
    const all = barSpeeds(log, "spp");
    expect(all.squat.map((r) => r.speed)).toEqual([0.61]);
  });
});

describe("the morning check: five taps", () => {
  const N4 = ["n", "n", "n", "n"];
  it("the fifth question is ill, and yes is no training today — red, whatever the other four say", () => {
    expect(CHECK_ILL_Q).toBe("Ill — a temperature, a bad chest, or aching all over?");
    expect(readiness(N4.concat(["y"]), null, [])).toMatchObject({ level: "R", ill: true, from: ["ill"] });
    expect(readiness(["", "", "", "", "y"], null, [])).toMatchObject({ level: "R", ill: true });
    expect(isIll(N4.concat(["y"]))).toBe(true); expect(isIll(N4.concat(["n"]))).toBe(false); expect(isIll(["y", "y", "y", "y"])).toBe(false);
  });
  it("the other four count as they did, and the fifth never counts as one of them", () => {
    expect(readiness(N4.concat(["n"]), null, []).level).toBe("G");
    expect(readiness(["y", "y", "n", "n", "n"], null, []).level).toBe("Y");
    expect(readiness(["y", "y", "y", "y", "n"], null, []).level).toBe("R");
    expect(readiness(["y", "y", "y", "n", "n"], null, []).level).toBe("Y");
    expect(readiness(["y", "y", "y", "y", "n"], null, []).ill).toBeFalsy();
    /* a day checked before the fifth was asked reads as it did */
    expect(readiness(N4, null, []).level).toBe("G"); expect(readiness(["y", "y", "y", "y"], null, []).level).toBe("R");
  });
  it("nothing is resolved, and the row isn't done, until every question is answered", () => {
    /* two answers in, three to go: nothing is called yet — not even green */
    expect(readiness(["y", "y", "", "", ""], null, []).level).toBe("");
    expect(readiness(["n", "", "", ""], null, []).level).toBe("");
    /* the morning's numbers speak for themselves, answers or none */
    expect(readiness([], { rhr: 70, base: { rhr: 62 } }, []).level).toBe("Y");
    expect(checkDone([])).toBe(false); expect(checkDone(["n", "n", "n", "n", ""])).toBe(false); expect(checkDone(["n", "n", "", "n", "n"])).toBe(false);
    expect(checkDone(["n", "y", "n", "n", "n"])).toBe(true); expect(checkDone(N4)).toBe(true); expect(checkDone(null)).toBe(false);
  });
});

describe("the scales, every morning: which way a week has gone", () => {
  const week = (from, kg) => { const o = {}; kg.forEach((v, i) => { if (v) o[addDays(from, i)] = v; }); return o; };
  it("needs three mornings for an average, and a week before it for a direction", () => {
    expect(weightTrend({}, "2027-01-10").line).toBe("SEVEN-MORNING AVERAGE — · 3 more mornings to go");
    expect(weightTrend(week("2027-01-09", [80, 80.2]), "2027-01-10").line).toBe("SEVEN-MORNING AVERAGE — · 1 more morning to go");
    expect(weightTrend(week("2027-01-04", [80, 80.2, 80.1, 0, 79.9]), "2027-01-10").line).toBe("SEVEN-MORNING AVERAGE 80.1 KG");
  });
  it("holding inside 0.3 kg, and up or down by the tenth outside it", () => {
    const a = week("2027-01-04", [80, 80, 80, 80, 80, 80, 80]);
    const say = (kg) => weightTrend(Object.assign({}, a, week("2027-01-11", kg)), "2027-01-17");
    expect(TREND_BAND).toBe(0.3);
    expect(say([80.2, 80.2, 80.2, 80.2, 80.2, 80.2, 80.2])).toMatchObject({ word: "holding", line: "SEVEN-MORNING AVERAGE 80.2 KG · HOLDING" });
    expect(say([79.6, 79.6, 79.6, 79.6, 79.6, 79.6, 79.6])).toMatchObject({ word: "down", d: -0.4, line: "SEVEN-MORNING AVERAGE 79.6 KG · DOWN 0.4 KG IN A WEEK" });
    expect(say([80.5, 80.5, 80.5, 0, 0, 0, 0]).line).toBe("SEVEN-MORNING AVERAGE 80.5 KG · UP 0.5 KG IN A WEEK");
  });
});

/* ---------------- the comeback week ---------------- */
const N = { booked: false, spp: true, fight: null, rounds: 6, mins: 2, rest: 60, weighIn: "before", fitness: "low", emphasis: "durability" };
const plan = (from, made, inputs) => ({ from, made, inputs: Object.assign({}, N, inputs) });
const cycle = [plan("2027-01-04", "2027-01-01", {})];            /* week 1 from Monday 4 January */
const DAYS6 = ["mon", "tue", "wed", "thu", "sat", "sun"];
/* every session ticked in the weeks up to a Monday */
const ticksTo = (season, lastMon) => { const done = {}; season.rows.filter((r) => r.mon <= lastMon).forEach((r) => DAYS6.forEach((d) => { done["m" + r.mac + "w" + r.kw + "-" + d] = ["A", "B"]; })); return done; };
const ids = (s, a, b) => s.rows.filter((r) => r.mon >= a && r.mon <= b).map((r) => r.id + (r.cbk ? "*" : ""));

describe("the comeback week: when the app offers it", () => {
  const s = buildSeason({ plans: cycle, today: "2027-02-15" });
  const done = ticksTo(s, "2027-02-01");                         /* trained to Sunday 7 February */
  it("seven days or more since the last ticked session, in training weeks", () => {
    expect(comebackOffer(s, done, {}, "2027-02-13")).toBe(null);                 /* six days */
    expect(comebackOffer(s, done, {}, "2027-02-14")).toEqual({ last: "2027-02-07", gap: 7, program: "spp" });
    expect(comebackOffer(s, done, {}, "2027-02-18")).toEqual({ last: "2027-02-07", gap: 11, program: "spp" });
  });
  it("not once today's session is ticked; a card ticked counts as a session; the ill day's own tick doesn't", () => {
    const row = rowOn(s, "2027-02-15"), k = "m" + row.mac + "w" + row.kw + "-mon";
    expect(comebackOffer(s, Object.assign({}, done, { [k]: ["A"] }), {}, "2027-02-15")).toBe(null);
    expect(comebackOffer(s, done, { [k + "-cards"]: { m: { x: true } } }, "2027-02-15")).toBe(null);
    expect(dayTicked(row, "2027-02-15", { [k]: ["ILL"] }, {})).toBe(false);
    expect(comebackOffer(s, Object.assign({}, done, { [k]: ["ILL"] }), {}, "2027-02-16")).toMatchObject({ gap: 9 });
  });
  it("never across a fight week or the easy weeks after it, and never with nothing ticked before", () => {
    const f = buildSeason({ plans: [plan("2027-01-04", "2027-01-01", { booked: true, fight: "2027-02-13" })], today: "2027-03-08", head: () => ({ a: "no" }) });
    const d2 = ticksTo(f, "2027-02-01");
    const firstBack = f.rows.find((r) => r.program === "spp" && r.mon > "2027-02-13");
    expect(firstBack).toBeTruthy();
    expect(comebackOffer(f, d2, {}, addDays(firstBack.mon, 1))).toBe(null);
    expect(comebackOffer(s, {}, {}, "2027-02-15")).toBe(null);
  });
});

describe("the comeback week in Strength, Power and Physique: the cycle picks up at the week you'd reached", () => {
  const base = buildSeason({ plans: cycle, today: "2027-02-15" });
  const done = ticksTo(base, "2027-02-01");                      /* week 5 finished; week 6 missed */
  const back = (today) => { const s = buildSeason({ plans: cycle, today }), offer = comebackOffer(s, done, {}, today), res = comebackResume(s, done, {}, today, offer);
    const from = planStartFor(today);
    return { offer, res, s: buildSeason({ plans: cycle.concat([plan(from, today, { resume: res.resume, resumeTwice: res.twice || undefined })]), today }) }; };
  it("back on a Monday after a week off: week 6 as the comeback week, week 6 in full, then on", () => {
    const b = back("2027-02-15");
    expect(b.res).toEqual({ resume: 6, twice: true });
    expect(ids(b.s, "2027-02-08", "2027-03-08")).toEqual(["S6", "S6*", "S6", "S7", "S8"]);
  });
  it("back mid-week: this week runs out at the comeback dose, and the cycle picks up at week 6 on Monday", () => {
    const b = back("2027-02-18");
    expect(b.res).toEqual({ resume: 6, twice: false });
    expect(ids(b.s, "2027-02-15", "2027-03-08")).toEqual(["S7", "S6", "S7", "S8"]);
  });
  it("two weeks or more off: the week before the one you'd reached", () => {
    const b = back("2027-02-22");
    expect(b.offer.gap).toBe(15);
    expect(b.res).toEqual({ resume: 5, twice: true });
    expect(ids(b.s, "2027-02-22", "2027-03-15")).toEqual(["S5*", "S5", "S6", "S7"]);
  });
  it("left part-way through a week: that week is the one you'd reached", () => {
    const part = Object.assign({}, done); const r6 = rowOn(base, "2027-02-08");
    part["m" + r6.mac + "w" + r6.kw + "-tue"] = ["A"];           /* trained Tuesday 9 February, then stopped */
    const s = buildSeason({ plans: cycle, today: "2027-02-22" }), offer = comebackOffer(s, part, {}, "2027-02-22");
    expect(offer).toEqual({ last: "2027-02-09", gap: 13, program: "spp" });
    expect(comebackResume(s, part, {}, "2027-02-22", offer)).toEqual({ resume: 6, twice: true });
  });
  it("never before the cycle's first week, never past the week the calendar is on", () => {
    const early = buildSeason({ plans: cycle, today: "2027-01-18" }), d1 = ticksTo(early, "2027-01-04");
    const o = comebackOffer(early, d1, {}, "2027-01-25");
    expect(o.gap).toBe(15);
    expect(comebackResume(early, d1, {}, "2027-01-25", o)).toEqual({ resume: 1, twice: true });
  });
  it("a plan made again in the comeback week's own first week keeps the week's full run", () => {
    const b = back("2027-02-15");
    const again = buildSeason({ plans: cycle.concat([plan("2027-02-15", "2027-02-15", { resume: 6, resumeTwice: true }), plan("2027-02-22", "2027-02-17", {})]), today: "2027-02-17" });
    expect(ids(again, "2027-02-15", "2027-03-08")).toEqual(ids(b.s, "2027-02-15", "2027-03-08"));
  });
  it("in front of a camp the same: the weeks before the camp's first Monday pick up where you left, and the camp doesn't move", () => {
    const fight = [plan("2027-01-04", "2027-01-01", { booked: true, fight: "2027-05-15" })];
    const s0 = buildSeason({ plans: fight, today: "2027-02-15" });
    const s1 = buildSeason({ plans: fight.concat([plan("2027-02-15", "2027-02-15", { booked: true, fight: "2027-05-15", resume: 6, resumeTwice: true })]), today: "2027-02-15" });
    expect(ids(s1, "2027-02-15", "2027-03-01")).toEqual(["S6*", "S6", "S7"]);
    expect(s1.rows.find((r) => r.program === "camp").mon).toBe(s0.rows.find((r) => r.program === "camp").mon);
  });
});

describe("the comeback dose in Strength, Power and Physique", () => {
  const cb = (doc, au) => sppComeback(au ? sppAudit(Object.assign({}, sppRx(doc), { doc, au: true })) : Object.assign({}, sppRx(doc), { doc }));
  it("the week you're on at half the sets: the main lifts, the sprints at 90%, box jumps only, two pressure rounds, three 4-minute efforts, four bursts", () => {
    const rx = cb(6);
    expect(rx.main).toEqual({ sets: 3, reps: 3, pct: 87.5 });      /* 5 × 3 → 3 × 3; the app takes 10% off the bar */
    expect([rx.half, rx.spr90, rx.jump, rx.contrast, rx.pushGate, rx.comeback]).toEqual([1, 1, null, 0, 1, 1]);
    expect([sppPrRounds(rx), spp44Short(rx), rx.bk, sppSled(rx), sppSprints(rx)]).toEqual([2, true, "sb4", 3, 2]);
    expect(cb(10).main).toEqual({ sets: 2, reps: 2, pct: 92.5 }); expect(cb(10).contrast).toBe(0); expect(cb(10).jump).toBe(null);
    expect(cb(1).main).toEqual({ sets: 2, reps: 6, pct: 75 });
  });
  it("a lighter week and test week borrow the sets of the last week that had them: no profiles, no top triples, no power tests", () => {
    const l = cb(8, true), t = cb(12, true);
    expect([l.profile, l.light, l.main]).toEqual([0, 0, { sets: 3, reps: 3, pct: 90 }]);
    expect([t.testWeek, t.main]).toEqual([0, { sets: 2, reps: 2, pct: 95 }]);
    expect(sppPowerTest(l)).toBe(false); expect(sppPowerTest(t)).toBe(false);
    /* from the audit's week the rounds keep their arms-only third minute: two of them, and no arms-only test */
    expect([l.pr, sppArms(l), sppPrRounds(l), l.e]).toEqual(["pa2", true, 2, "vts"]);
    expect(SPPENG.pa2.d).toMatch(/then 2 rounds of 3 minutes/);
    const tue = sppCards("tue", l).map((b) => b.n);
    expect(tue).not.toContain("The Arms-Only Test");
    /* the cards are the ordinary week's: the squat itself, not its profile or its top triple */
    const mon = sppCards("mon", Object.assign({}, l, { au: true })).map((b) => (typeof b.n === "function" ? b.n(l) : b.n));
    expect(mon.some((n) => /Profile|Top Triple/i.test(n))).toBe(false);
  });
  it("is applied once", () => { const rx = cb(6); expect(sppComeback(rx)).toBe(rx); });
});

describe("the comeback dose in a camp", () => {
  const F = { booked: true, spp: true, rounds: 6, mins: 2, rest: 60, weighIn: "before", fitness: "low", emphasis: "durability", fight: "2027-05-15" };
  const s = buildSeason({ plans: [{ from: "2027-01-04", made: "2027-01-01", inputs: F }], today: "2027-01-01" });
  const camp = s.rows.filter((r) => r.program === "camp");
  const wk = (id) => rowRx(camp.find((r) => r.id === id), false);
  it("a peak week at the two-thirds dose: sets and intervals down a third, 90% effort, sprints at 90%, no reactive jumps, the rounds at the fight's own number", () => {
    const was = wk("P2"), rx = campComeback(was);
    expect([rx.comeback, rx.twoThirds, rx.eff, rx.noJumps, rx.pushGate]).toEqual([1, 1, 90, 1, 1]);
    expect(rx.spr).toEqual({ n: 3, pct: 90 }); expect(was.spr).toEqual({ n: 5, pct: 100 });
    expect([rx.sled, rx.nor, rx.box, rx.js]).toEqual([3, [2, 5], [2, 3], [2, 4]]);
    expect(rx.sim).toEqual({ rounds: 6, mins: 2, rest: 90, scored: 0 }); expect(was.sim.rounds).toBe(7);
    expect(rx.ergR.rounds).toBe(6); expect(rx.edgeRounds).toBe(null);
    expect(rx.dose).toMatchObject({ vo2: 2, tempo: 6, rz: 2, lac: 2 });
    expect([rx.tb.sets, rx.sq.sets, rx.cr]).toEqual([1, 1, 1]);
    expect(rx.base).toBe(30);
    /* the week it's laid on is untouched */
    expect(was.twoThirds).toBeUndefined(); expect(was.spr.pct).toBe(100);
  });
  it("the two-thirds week isn't cut again; the sharpen week and fight week run as written", () => {
    const f1 = wk("F1"), c1 = campComeback(f1);
    expect([c1.tb.sets, c1.sled, c1.dose.vo2]).toEqual([f1.tb.sets, f1.sled, f1.dose.vo2]);
    expect([c1.comeback, c1.noJumps, c1.pushGate]).toEqual([1, 1, 1]);
    for (const id of ["S", "FW"]) { const w = wk(id), c = campComeback(w);
      const same = Object.assign({}, c); delete same.comeback; delete same.pushGate;
      expect(JSON.stringify(same)).toBe(JSON.stringify(w)); }
  });
  it("every week of the camp takes it without a number going missing", () => {
    camp.forEach((r) => { const rx = campComeback(rowRx(r, false));
      expect(JSON.stringify(rx)).not.toMatch(/NaN|null,"pct"/);
      ["sled", "bsets", "broad", "vec", "shot", "lm"].forEach((k) => { if (rx[k] != null) expect(rx[k]).toBeGreaterThanOrEqual(1); }); });
  });
});

describe("last time's sets: a comeback week's lighter ones aren't where the next week starts", () => {
  const key = (w) => "mSw" + w + "-wed-s_row";
  const set = (w) => [{ w, r: 10, ok: 1 }, { w, r: 10, ok: 1 }];
  const dateOf = (p) => addDays("2027-01-04", 7 * (p.week - 1) + 2);
  it("the full week before it is last time; the comeback week stands in only when there's nothing else", () => {
    const log = { [key(5)]: { sets: set(40) }, [key(6)]: { sets: set(36), cb: 1 } };
    expect(lastSession(log, "s_row", "2027-03-01", dateOf)).toMatchObject({ d: "2027-02-03", sets: [{ w: 40 }, { w: 40 }] });
    expect(lastSession({ [key(6)]: { sets: set(36), cb: 1 } }, "s_row", "2027-03-01", dateOf)).toMatchObject({ d: "2027-02-10", cb: 1 });
  });
});

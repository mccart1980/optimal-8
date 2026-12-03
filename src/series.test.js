import { describe, it, expect } from "vitest";
import builderMd from "../season-builder.md?raw";
import { buildSeason, rowRx, describeSeason, seriesOf, betweenLayout, liveSeason, CYCLE12 } from "./builder.js";
import { campSess, campBlank } from "./camp.js";

/* FIGHTS IN A SERIES (brief 37): up to three fights in one plan. A
   made-up season: Strength, Power and Physique from Monday 2 November
   2026; on Sunday 3 January three fights are entered — Saturday 1 May,
   Saturday 22 May (21 days on) and Wednesday 9 June (18 days on), all
   6 × 2 with a minute's rest. */
const P = (from, made, inputs) => ({ from, made, inputs });
const SPP = P("2026-11-02", "2026-11-01", { spp: true });
const F = (fight) => ({ fight, rounds: 6, mins: 2, rest: 60 });
const SERIES = Object.assign({ booked: true, spp: true, weighIn: "before", fitness: "moderate", emphasis: "durability" }, F("2027-05-01"), { more: [F("2027-05-22"), F("2027-06-09")] });
const season = (plans, o) => buildSeason(Object.assign({ plans, today: "2027-01-03", head: () => ({ a: "no" }) }, o || {}));
const all = (o) => season([SPP, P("2027-01-04", "2027-01-03", SERIES)], o);
const wk = (s, a, b) => s.rows.filter((r) => r.mon >= a && r.mon < b).map((r) => r.program + ":" + r.id);
const at = (s, mon) => s.rows.find((r) => r.mon === mon);

describe("fights in a series", () => {
  it("the list: in date order, two weeks apart at least, three at most", () => {
    expect(seriesOf(SERIES).map((f) => f.fight)).toEqual(["2027-05-01", "2027-05-22", "2027-06-09"]);
    const muddled = Object.assign({}, SERIES, F("2027-05-22"), { more: [F("2027-05-01"), F("2027-05-30"), F("2027-06-09"), F("2027-07-03")] });
    expect(seriesOf(muddled).map((f) => f.fight)).toEqual(["2027-05-01", "2027-05-22", "2027-06-09"]);
    expect(seriesOf(Object.assign({}, SERIES, { booked: false }))).toEqual([]);
  });
  it("the weeks between two fights, by the gap", () => {
    expect([1, 2, 3, 4, 5, 6].map((m) => betweenLayout(m, 12).join(" "))).toEqual(["T", "T E1", "T E1 S", "T E1 E2 S", "T B3 E1 E2 S", "T B2 B3 E1 E2 S"]);
    expect(betweenLayout(2, 9)).toEqual(["T", "S"]);
    expect(betweenLayout(0, 12)).toEqual([]);
  });
  it("three fights: the program you're on up to the camp, the camp, then the weeks between, then the program again", () => {
    const s = all();
    /* the cycle carries on in front of the camp: no Prep, no week before */
    expect(wk(s, "2027-01-04", "2027-02-22")).toEqual(["S10", "S11", "S12", "S1", "S2", "S3", "S4"].map((x) => "spp:" + x));
    expect(s.rows.some((r) => r.program === "prep" || r.program === "pre")).toBe(false);
    const camp = s.rows.filter((r) => r.program === "camp" && r.camp.fight === "2027-05-01");
    expect(camp.length).toBe(10);
    expect(camp[0].mon).toBe("2027-02-22");
    expect(camp[9]).toMatchObject({ id: "FW", mon: "2027-04-26" });
    /* 21 days: the easy week, the hard week, fight week */
    expect(wk(s, "2027-05-03", "2027-05-24")).toEqual(["transition:T", "camp:E1", "camp:FW"]);
    expect(at(s, "2027-05-10").camp).toMatchObject({ fight: "2027-05-22", between: 1, checks: null, weekOneTests: false, R: 6, mins: 2 });
    /* 18 days to a Wednesday: the easy week, the sharpen week, fight week */
    expect(wk(s, "2027-05-24", "2027-06-14")).toEqual(["transition:T", "camp:S", "camp:FW"]);
    expect(at(s, "2027-06-07").camp.fight).toBe("2027-06-09");
    /* after the last: two easy weeks for a 12-minute fight, then the twelve weeks from week 1 */
    expect(wk(s, "2027-06-14", "2027-07-12")).toEqual(["transition:T", "transition:T", "spp:S1", "spp:S2"]);
    /* with Prep picked, Prep after the fights instead */
    const prep = season([SPP, P("2027-01-04", "2027-01-03", Object.assign({}, SERIES, { spp: false }))]);
    expect(at(prep, "2027-06-28").program).toBe("prep");
  });
  it("the hard week before a Saturday fight: no new baseline, and its Sunday is the rehearsal", () => {
    const rx = rowRx(at(all(), "2027-05-10"), true);
    /* brief 40: between two fights it is the first week back */
    expect(rx.block).toBe("First week back");
    expect(rx.sim).toMatchObject({ rounds: 6, mins: 2, rehearsal: 1 });
    expect(rx.sim.scored).toBeFalsy();
    expect(rx.rehearsal).toBe("2027-05-16");
  });
  it("a Wednesday fight: the rehearsal on Thursday, then the easy 20 minutes, the speed session and nothing in the week before, each card named for its own day", () => {
    const s = all();
    const S = rowRx(at(s, "2027-05-31"), true), FW = rowRx(at(s, "2027-06-07"), true);
    expect(S.rehearsal).toBe("2027-06-03");
    expect(campSess("fri", S)).toMatchObject({ n: "FRIDAY", fwKey: "mon" });
    expect(campSess("sat", S)).toMatchObject({ n: "SATURDAY", fwKey: "tue" });
    expect(campSess("sun", S)).toBe(null);
    expect(campBlank("sun", S).h).toBe("NOTHING TODAY");
    expect(campSess("mon", FW)).toMatchObject({ n: "MONDAY", fwKey: "thu" });
    expect(campBlank("tue", FW).h).toBe("THE WEIGH-IN");
    expect(campSess("wed", FW).n).toBe("FIGHT DAY");
    expect(campBlank("thu", FW).h).toBe("AFTER THE FIGHT");
    expect(campSess("thu", FW)).toBe(null);
  });
  it("entered one at a time, the same weeks", () => {
    const one = season([SPP, P("2027-01-04", "2027-01-03", Object.assign({}, SERIES, { more: [] })),
      P("2027-05-03", "2027-05-02", Object.assign({}, SERIES, F("2027-05-22"), { more: [F("2027-06-09")] }))], { today: "2027-05-02" });
    expect(wk(one, "2027-05-03", "2027-07-05")).toEqual(wk(all(), "2027-05-03", "2027-07-05"));
  });
  it("a re-plan between fights keeps the weeks: the fight that has passed drops off the list", () => {
    const live = liveSeason(Object.assign({ limit: "76" }, SERIES), "2027-05-04");
    expect(live).toMatchObject({ fight: "2027-05-22", rounds: 6, mins: 2, limit: "" });
    expect(live.more.map((f) => f.fight)).toEqual(["2027-06-09"]);
    expect(liveSeason(SERIES, "2027-04-30")).toBe(SERIES);
    const again = season([SPP, P("2027-01-04", "2027-01-03", SERIES), P("2027-05-10", "2027-05-04", live)], { today: "2027-05-04" });
    expect(wk(again, "2027-05-03", "2027-07-05")).toEqual(wk(all(), "2027-05-03", "2027-07-05"));
  });
  it("no morning numbers: the easy weeks never run on into a booked fight", () => {
    const s = all({ today: "2027-06-02", strapBack: () => false });
    expect(wk(s, "2027-05-03", "2027-06-14")).toEqual(wk(all(), "2027-05-03", "2027-06-14"));
    /* nor when the next fight is a long way off and gets its own camp */
    const far = season([SPP, P("2027-01-04", "2027-01-03", Object.assign({}, SERIES, { more: [F("2027-07-24")] }))], { today: "2027-07-01", strapBack: () => false });
    expect(wk(far, "2027-05-03", "2027-05-17")).toEqual(["transition:T", "transition:T"]);
    expect(at(far, "2027-05-17").program).not.toBe("transition");
    expect(far.rows.filter((r) => r.program === "camp" && r.camp.fight === "2027-07-24").length).toBe(10);
  });
  it("more than seven weeks apart: the easy weeks, then a camp of its own", () => {
    const s = season([SPP, P("2027-01-04", "2027-01-03", Object.assign({}, SERIES, { more: [F("2027-07-03")] }))]);
    expect(wk(s, "2027-05-03", "2027-05-17")).toEqual(["transition:T", "transition:T"]);
    const next = s.rows.filter((r) => r.program === "camp" && r.camp.fight === "2027-07-03");
    expect(next[0].mon).toBe("2027-05-17");
    expect(next[0].camp.between).toBeFalsy();
    expect(next[next.length - 1]).toMatchObject({ id: "FW", mon: "2027-06-28" });
  });
  it("the head check holds the weeks after a fight, and the gap's layout shrinks to fit", () => {
    const s = all({ today: "2027-05-12", head: (f) => (f === "2027-05-01" ? { a: "yes" } : null) });
    expect(wk(s, "2027-05-03", "2027-05-24")).toEqual(["transition:HOLD", "transition:HOLD", "camp:FW"]);
  });
  it("the re-plan note names every fight", () => {
    const line = describeSeason(all(), "2027-01-04");
    expect(line).toMatch(/^7 weeks of Strength, Power and Physique \(S10 · S11 · S12 · S1 · S2 · S3 · S4\), then a 10-week camp from Mon,? 22 Feb/);
    expect(line).toMatch(/Then the fight on Sat,? 22 May, 6 × 2: the easy week, then E1 · FW\. Then the fight on Wed,? 9 Jun, 6 × 2: the easy week, then S · FW\.$/);
  });
  it("season-builder.md has the rules", () => {
    expect(builderMd).toMatch(/## FIGHTS IN A SERIES/);
    expect(builderMd).toMatch(/\*\*Up to three fights\.\*\*/);
    expect(CYCLE12.length).toBe(12);
  });
});

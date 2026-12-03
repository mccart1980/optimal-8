import { describe, it, expect } from "vitest";
import { buildSeason, rowRx, describeSeason, campLayout, campMoved, campRhythm, headOpenOn, CAMP_MG, CAMP_LOW, SHORT_MG, SHORT_LOW } from "./builder.js";
import { sppCards } from "./spp.js";
import { addDays } from "./ui.jsx";

/* ================================================================
   BRIEF 38 — A CAMP THAT IS RUNNING KEEPS ITS WEEKS
   A re-plan inside a camp used to lay the weeks left out again from
   the tables: the two-thirds week again, a new baseline, the tendon
   ramp from the start. Now the weeks left are the ones the camp had;
   a fight moved to another week is counted back from its new date;
   and a plan made in the week before a camp that follows Strength,
   Power and Physique leaves that week alone.
   The dates and answers here are made up.
   ================================================================ */
const F = { booked: true, spp: true, rounds: 6, mins: 2, rest: 60, weighIn: "before", fitness: "low", emphasis: "durability" };
const plan = (from, made, inputs) => ({ from, made, inputs: Object.assign({}, F, inputs) });
const FIGHT = "2027-05-15";                       /* a Saturday; its week starts Mon 10 May */
const first = plan("2027-01-04", "2027-01-01", { fight: FIGHT });
const CAMP1 = "2027-03-08";                        /* the ten-week camp's first Monday */
const LOW10 = ["F1", "F", "B2", "B3", "E", "P1", "P2", "P3", "S", "FW"];
const season = (plans, today) => buildSeason({ plans, today: today || plans[plans.length - 1].made });
const camp = (s) => s.rows.filter((r) => r.program === "camp");
const sig = (r) => [r.mon, r.program, r.id, r.idx, r.campStart, r.mac, r.kw].join("|");
const END = "2027-08-16";                          /* far enough on: the camp, the easy weeks, the cycle after */
const upTo = (s) => s.rows.filter((r) => r.mon <= END).map(sig);
/* week 1's own marks: the checks, the burst test, the nasal test outside the easy week, a new baseline */
const week1Marks = (r) => { const rx = rowRx(r, true);
  return !!rx.twoThirds || !!rx.checks || (rx.tests || {}).tue === "burst" || (!!rx.nasal && r.id !== "E") || !!rx.preCamp || !!(rx.sim && rx.sim.scored === "baseline"); };
const weekN = (n) => addDays(CAMP1, 7 * (n - 1));  /* the Monday of the camp's week n */

describe("the season the tests start from", () => {
  it("is Strength, Power and Physique to the camp's first Monday, then the ten-week camp from low fitness", () => {
    const s = season([first]);
    /* and the camp knows what came before it, for its first block's note — through a re-plan too */
    expect(camp(s).every((r) => rowRx(r, true).afterSpp === true)).toBe(true);
    expect(camp(season([first, plan(weekN(4), addDays(weekN(4), -2), { fight: FIGHT, rounds: 4 })])).every((r) => rowRx(r, true).afterSpp === true)).toBe(true);
    expect(camp(season([plan("2027-01-04", "2027-01-01", { fight: FIGHT, spp: false })])).some((r) => rowRx(r, true).afterSpp)).toBe(false);
    expect(s.rows.filter((r) => r.mon < CAMP1).every((r) => r.program === "spp")).toBe(true);
    expect(camp(s).map((r) => r.id)).toEqual(LOW10);
    expect(camp(s)[0].mon).toBe(CAMP1);
    expect(camp(s)[9].mon).toBe("2027-05-10");
  });
});

describe("a re-plan inside a running camp keeps the weeks it had", () => {
  const base = season([first]);
  it("on every Monday of the camp, made that day or any day of the week before: the same weeks, the same numbers", () => {
    for (let n = 2; n <= 10; n++) {
      for (const back of [0, 1, 4, 7]) {         /* made that Monday, and the Sunday, the Thursday and the Monday before */
        const from = weekN(n), made = addDays(from, -back);
        const s = season([first, plan(from, made, { fight: FIGHT })], made);
        expect(upTo(s)).toEqual(upTo(base));
        camp(s).filter((r) => r.mon >= from).forEach((r) => {
          const was = base.rows.find((x) => x.mon === r.mon);
          expect(JSON.stringify(rowRx(r, true))).toBe(JSON.stringify(rowRx(was, true)));
        });
      }
    }
  });
  it("never runs the two-thirds week, the checks, the week-1 tests or a new baseline again", () => {
    for (let n = 2; n <= 10; n++) {
      const s = season([first, plan(weekN(n), addDays(weekN(n), -3), { fight: FIGHT, emphasis: "power" })]);
      camp(s).filter((r) => r.mon >= weekN(n)).forEach((r) => { expect(r.id).not.toBe("F1"); expect(week1Marks(r)).toBe(false); });
    }
  });
  it("the weeks it lays keep their number in the camp, and their dates", () => {
    const s = season([first, plan(weekN(4), addDays(weekN(4), -2), { fight: FIGHT, rounds: 4 })]);
    const rows = camp(s);
    expect(rows.map((r) => r.idx)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(rows.every((r) => r.campStart === CAMP1)).toBe(true);
    rows.forEach((r) => { const rx = rowRx(r, true); expect(addDays(rx.campStart, 7 * (rx.cw - 1))).toBe(r.mon); expect(rx.n).toBe(10); });
  });
  it("what was typed changes from that Monday: the rounds, the rest, the emphasis", () => {
    const s = season([first, plan(weekN(4), addDays(weekN(4), -2), { fight: FIGHT, rounds: 4, mins: 3, rest: 45, emphasis: "power" })]);
    const rows = camp(s);
    expect(rows.map((r) => r.id)).toEqual(LOW10);
    rows.forEach((r, i) => { const rx = rowRx(r, true);
      expect([rx.R, rx.mins, rx.rest]).toEqual(i < 3 ? [6, 2, 60] : [4, 3, 45]);
      if (i < 8) expect(rx.emphasis).toBe(i < 3 ? "durability" : "power"); });
  });
  it("the line after the re-plan says the camp carries on", () => {
    const s = season([first, plan(weekN(4), addDays(weekN(4), -2), { fight: FIGHT, rounds: 4 })]);
    expect(describeSeason(s, weekN(4))).toBe("the camp you're on carries on: B3 · E · P1 · P2 · P3 · S · FW — 4 × 2, low fitness, durability, engine-first.");
  });
});

describe("the fitness answer inside a running camp", () => {
  it("corrected after the first week, the camp is laid again by the tables — the one re-plan that does", () => {
    const s = season([first, plan(weekN(2), addDays(weekN(2), -1), { fight: FIGHT, fitness: "moderate" })]);
    const rest = camp(s).filter((r) => r.mon >= weekN(2));
    expect(rest.map((r) => r.id)).toEqual(campLayout(9, "moderate").ids);
    expect(rest.map((r) => r.id)).toEqual(LOW10.slice(1));          /* the same weeks, as it happens */
    expect(rest[0].idx).toBe(1);
    expect(rowRx(rest[0], true).nasal).toBeFalsy();
    expect(rowRx(rest[0], true).afterSpp).toBe(true);
  });
  it("changed later, the weeks stay and the doses follow the answer", () => {
    const s = season([first, plan(weekN(4), addDays(weekN(4), -2), { fight: FIGHT, fitness: "good" })]);
    const rows = camp(s);
    expect(rows.map((r) => r.id)).toEqual(LOW10);
    expect(rows.map((r) => r.idx)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(rowRx(rows[2], true).ef).toBe(true); expect(rowRx(rows[2], true).fitness).toBe("low");
    expect(rowRx(rows[3], true).ef).toBe(false); expect(rowRx(rows[3], true).fitness).toBe("good");
    expect(rowRx(rows[3], true).edgeAllowed).toBe(true);
    /* and the other way: engine-first comes on, the Edge waits for the peak */
    const mg = plan("2027-01-04", "2027-01-01", { fight: FIGHT, fitness: "good" });
    const s2 = season([mg, plan(weekN(4), addDays(weekN(4), -2), { fight: FIGHT, fitness: "low" })]);
    const r2 = camp(s2);
    expect(r2.map((r) => r.id)).toEqual(["F", "B1", "B2", "B3", "E", "P1", "P2", "P3", "S", "FW"]);
    expect(rowRx(r2[2], true).ef).toBe(false);
    expect(rowRx(r2[3], true).ef).toBe(true);
    expect(rowRx(r2[3], true).edgeAllowed).toBe(false); expect(rowRx(r2[5], true).edgeAllowed).toBe(true);
  });
});

describe("a fight moved to another week, with the camp running", () => {
  const moved = (n, fight, extra) => { const s = season([first, plan(weekN(n), addDays(weekN(n), -2), Object.assign({ fight }, extra))]);
    return { s, rest: camp(s).filter((r) => r.mon >= weekN(n)) }; };
  it("a week sooner: the weeks left are the tail of the nine-week camp", () => {
    const { s, rest } = moved(4, "2027-05-08");
    expect(rest.map((r) => r.id)).toEqual(["E", "P1", "P2", "P3", "S", "FW"]);
    expect(rest.map((r) => r.idx)).toEqual([4, 5, 6, 7, 8, 9]);
    expect(rest[rest.length - 1].mon).toBe("2027-05-03");
    expect(rest.every((r) => r.campStart === CAMP1 && r.camp.fight === "2027-05-08" && r.camp.moved === 1)).toBe(true);
    expect(describeSeason(s, weekN(4))).toMatch(/^the camp you're on, counted back from the new date: E · P1 · P2 · P3 · S · FW — /);
    /* then the easy weeks after the fight, from its new week */
    expect(s.rows.find((r) => r.mon === "2027-05-10").program).toBe("transition");
  });
  it("a week later with the peak under way: the peak week again", () => {
    expect(moved(7, "2027-05-22").rest.map((r) => r.id)).toEqual(["P1", "P2", "P3", "S", "FW"]);
  });
  it("two weeks later with the peak under way: a peak week, an easy week, then the peak", () => {
    expect(moved(7, "2027-05-29").rest.map((r) => r.id)).toEqual(["P2", "E", "P2", "P3", "S", "FW"]);
  });
  it("four weeks later: back to the build, the easy week, and the whole peak again", () => {
    expect(moved(7, "2027-06-12").rest.map((r) => r.id)).toEqual(["B2", "B3", "E", "P1", "P2", "P3", "S", "FW"]);
  });
  it("into next week: fight week", () => {
    expect(moved(5, "2027-04-10").rest.map((r) => r.id)).toEqual(["FW"]);
  });
  it("from sharpen week, put back a week: the sharpen week again", () => {
    expect(moved(10, "2027-05-22").rest.map((r) => r.id)).toEqual(["S", "FW"]);
  });
  it("a moved fight never brings back the two-thirds week or week 1's tests, and the camp's weeks stay numbered on", () => {
    for (let n = 2; n <= 10; n++) for (const w of [-3, -2, -1, 1, 2, 3, 4]) {
      const fight = addDays(FIGHT, 7 * w);
      /* a fight that has gone, or one eleven weeks or more away (the next test), isn't this rule's */
      if (fight < addDays(weekN(n), 5) || 10 - (n - 1) + w > 10) continue;
      const { s, rest } = moved(n, fight);
      expect(rest[rest.length - 1].id).toBe("FW");
      expect(rest[rest.length - 1].mon).toBe(addDays("2027-05-10", 7 * w));
      expect(rest.map((r) => r.idx)).toEqual(rest.map((r, k) => n + k));
      rest.forEach((r) => { const rx = rowRx(r, true); expect(r.id).not.toBe("F1"); expect(week1Marks(r)).toBe(false);
        expect(addDays(rx.campStart, 7 * (rx.cw - 1))).toBe(r.mon); });
      /* one fight week, on the fight's own week, and no gap in the season */
      expect(camp(s).filter((r) => r.id === "FW").length).toBe(1);
      s.rows.forEach((r, i) => { if (i) expect(r.mon).toBe(addDays(s.rows[i - 1].mon, 7)); });
    }
  });
  it("ten weeks or more away again: Strength, Power and Physique comes back in front, and the camp is a new one", () => {
    const s = season([first, plan(weekN(3), addDays(weekN(3), -2), { fight: "2027-07-17" })]);
    const after = s.rows.filter((r) => r.mon >= weekN(3));
    expect(after[0].program).toBe("spp");
    expect(after.filter((r) => r.program === "camp").map((r) => r.id)).toEqual(LOW10);
  });
});

describe("the rule for a moved fight, over every camp the tables build", () => {
  const HARD = (x) => /^(B|P|E\d)/.test(x);
  const camps = [];
  [["low", [CAMP_LOW, SHORT_LOW]], ["moderate", [CAMP_MG, SHORT_MG]]].forEach(([fit, tabs]) => tabs.forEach((t) => Object.keys(t).forEach((n) => camps.push({ fit, ids: t[n] }))));
  it("every week done, every number of weeks to go: it ends sharpen and fight week, and keeps the camp's rhythm", () => {
    let n = 0, outside = 0;
    camps.forEach((c) => { for (let L = 1; L < c.ids.length; L++) for (let M = 1; M <= 10; M++) {
      if (M === c.ids.length - L) continue;
      const lived = c.ids.slice(0, L), r = campMoved(c.ids, L, M, c.fit); n++;
      expect(r.rest.length).toBe(M);
      expect(r.rest[M - 1]).toBe("FW");
      if (M >= 2) expect(r.rest[M - 2]).toBe("S");
      expect(r.rest.indexOf("F1")).toBe(-1);
      expect(r.rest.filter((x) => x === "FW").length).toBe(1);
      expect(r.rest.filter((x) => x === "S").length).toBe(M >= 2 ? 1 : 0);
      /* measured here, not by the planner's own check: hard weeks in a row, and the easy week's distance from the last */
      let run = 0, load = 0, worst = 0, soon = false;
      lived.concat(r.rest).forEach((x, i) => { if (HARD(x)) { run++; load++; if (i >= L) worst = Math.max(worst, run); return; }
        if (x === "E" && i >= L && load < 2) soon = true; run = 0; load = x === "E" || x === "S" ? 0 : load + 1; });
      expect(soon).toBe(false);
      expect(worst).toBeLessThanOrEqual(5);
      if (worst > 4) { outside++; expect(campRhythm(lived, r.rest)).toBe(false); expect(r.rest).toEqual(["P3", "S", "FW"]); }
    } });
    expect(n).toBe(810);
    /* the only five-in-a-row: every hard week done, the fight put back one week — the last hard week again */
    expect(outside).toBe(2);
  });
  it("the tables' own camps keep the rhythm it protects", () => {
    camps.forEach((c) => expect(campRhythm([], c.ids)).toBe(true));
  });
});

describe("the week before a camp that follows Strength, Power and Physique is left alone", () => {
  /* the plan is made again in the seven days before the camp's first Monday */
  const again = (made, inputs) => season([first, plan(CAMP1, made, Object.assign({ fight: FIGHT }, inputs))], made);
  it("no week before the camp is laid over it, whichever day of that week the plan is made", () => {
    for (let back = 1; back <= 7; back++) {
      const s = again(addDays(CAMP1, -back), { rounds: 4 });
      expect(s.rows.some((r) => r.program === "pre")).toBe(false);
      const wk = s.rows.find((r) => r.mon === addDays(CAMP1, -7));
      expect(wk.program).toBe("spp");
      expect(wk.id).toBe(season([first]).rows.find((r) => r.mon === addDays(CAMP1, -7)).id);
      expect(camp(s).map((r) => r.id)).toEqual(LOW10);
      /* the checks and the tests are in the camp's first week; the pre-camp
         check is where the first plan put it, in the week before, once */
      const rx = rowRx(camp(s)[0], true);
      expect(rx.checks).toBe(1); expect(rx.nasal).toBe(1); expect(rx.tests.tue).toBe("burst");
      expect(rx.preCamp).toBe(false);
      expect(rowRx(wk, true).preCamp).toBe(true);
      expect(rx.R).toBe(4);
    }
  });
  it("the last week of Strength, Power and Physique before a camp carries the pre-camp check on its Monday, as a card", () => {
    const s = season([first]);
    const wk = s.rows.find((r) => r.mon === addDays(CAMP1, -7)), before = s.rows.find((r) => r.mon === addDays(CAMP1, -14));
    const names = (r) => sppCards("mon", rowRx(r, true)).map((b) => b.n);
    expect(names(wk)[0]).toBe("The Pre-Camp Check");
    expect(names(before).indexOf("The Pre-Camp Check")).toBe(-1);
    /* and no week of the rolling cycle carries it with no camp ahead */
    const none = season([plan("2027-01-04", "2027-01-01", { booked: false, fight: null })]);
    none.rows.forEach((r) => expect(sppCards("mon", rowRx(r, true)).some((b) => b.n === "The Pre-Camp Check")).toBe(false));
  });
  it("a fight booked that late, with no camp planned before: the pre-camp check goes in week 1", () => {
    const none = plan("2027-01-04", "2027-01-01", { booked: false, fight: null });
    const s = season([none, plan(CAMP1, addDays(CAMP1, -3), { fight: FIGHT })]);
    expect(s.rows.some((r) => r.program === "pre")).toBe(false);
    expect(s.rows.find((r) => r.mon === addDays(CAMP1, -7)).program).toBe("spp");
    expect(rowRx(camp(s)[0], true).preCamp).toBe(true);
    expect(rowRx(camp(s)[0], true).checks).toBe(1);
  });
  it("with Prep picked, the week before the camp stays as it was built", () => {
    const p0 = plan("2027-01-04", "2027-01-01", { fight: FIGHT, spp: false });
    const s = season([p0, plan(CAMP1, addDays(CAMP1, -3), { fight: FIGHT, spp: false })]);
    expect(s.rows.some((r) => r.program === "pre")).toBe(true);
  });
});

describe("the head check and the next fight", () => {
  const three = plan("2027-01-04", "2027-01-01", { fight: FIGHT, more: [{ fight: "2027-06-05", rounds: 6, mins: 2, rest: 60 }] });
  const build = (head, today) => buildSeason({ plans: [three], today, head: (f) => head[f] || null });
  it("unanswered or yes with no all-clear: the weeks before the next fight are held, and its fight week says so", () => {
    for (const [head, state] of [[{}, "ask"], [{ [FIGHT]: { a: "yes", at: "2027-05-16" } }, "yes"]]) {
      const s = build(head, "2027-06-02");
      expect(s.rows.find((r) => r.mon === "2027-05-31").id).toBe("FW");
      expect(headOpenOn(s, head, "2027-06-02")).toEqual({ fight: FIGHT, state });
      /* not in the first fight's own week, and not in the held weeks, which say it themselves */
      expect(headOpenOn(s, head, "2027-05-16")).toBe(null);
      expect(headOpenOn(s, head, "2027-05-19")).toBe(null);
    }
  });
  it("answered no, or cleared by a doctor: nothing to say", () => {
    for (const head of [{ [FIGHT]: { a: "no", at: "2027-05-16" } }, { [FIGHT]: { a: "yes", at: "2027-05-16", cleared: "2027-05-20" } }]) {
      const s = build(head, "2027-06-02");
      expect(headOpenOn(s, head, "2027-06-02")).toBe(null);
      expect(headOpenOn(s, head, "2027-05-27")).toBe(null);
    }
  });
  it("before the first fight there is no check to be open", () => {
    const s = build({}, "2027-04-01");
    expect(headOpenOn(s, {}, "2027-04-01")).toBe(null);
    expect(headOpenOn(s, {}, FIGHT)).toBe(null);
  });
});

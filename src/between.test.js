import { describe, it, expect } from "vitest";
import builderMd from "../season-builder.md?raw";
import { buildSeason, rowRx, easyDayRx, BACK_LABEL } from "./builder.js";
import { campSess, campBlank, campRow, cengTimer, betweenNote, BACK_WEEK, BACK_SHARP, BETWEEN_SHARPEN, BETWEEN_ENGINE, BACK_SPRINT, BACK_JUMP, BACK_NORDIC } from "./camp.js";
import { transitionSess, TS, BETWEEN_INTRO, BETWEEN_RULES, BACK_IN_LINE, BACK_IN_EASY, TRANSITION_RULES } from "./prep.js";
import { withMove, OPROTO } from "./movex.js";
import { withCore } from "./core.js";
import { SPPROTO } from "./spp.js";
import { libFor } from "./library.js";

/* ================================================================
   BRIEF 40 — BETWEEN FIGHTS. The easy week between two fights gets
   one set of Nordic curls on its Thursday and a back-in session on
   its Saturday; the first week back keeps its engine sessions and
   cuts back the work that bites after a break; as the last week
   before fight week it takes the sharpen week's Saturday; the
   sharpen week between two fights has no retests.

   A made-up season: a ten-week camp from Monday 22 February 2027 to
   a fight on Saturday 1 May, then Saturday 22 May (21 days on) and
   Wednesday 9 June (18 days on), all 6 × 2 with a minute's rest.
   ================================================================ */
const P = (from, made, inputs) => ({ from, made, inputs });
const F = (fight) => ({ fight, rounds: 6, mins: 2, rest: 60 });
const BASE = { booked: true, weighIn: "before", fitness: "low", emphasis: "durability" };
const season = (first, more, o) => buildSeason(Object.assign({ plans: [P("2027-02-22", "2027-02-20", Object.assign({}, BASE, F(first), { more: more.map(F) }, o || {}))], today: "2027-02-20", head: () => ({ a: "no" }) }));
const THREE = season("2027-05-01", ["2027-05-22", "2027-06-09"]);
const at = (s, mon) => s.rows.find((r) => r.mon === mon);
/* the week's settings as the app builds them, MOVE and the audit's changes running */
const MOVE_ON = { mw: 20, tw: 19, au: true };
const rxOf = (row, edge) => Object.assign({}, rowRx(row, edge !== false), { kw: row.kw }, MOVE_ON);
const v = (x, rx) => (typeof x === "function" ? x(rx) : x);
const cards = (prog, day, S, rx) => { if (!S) return []; const od = S.ovDay || day; const pg = withCore(prog, od, withMove(prog, od, S)); return (pg.b || []).filter((x) => x.L && !(x.hide && x.hide(rx))); };
const names = (bs, rx) => bs.map((x) => v(x.n, rx));
const easyDay = (day, rx) => cards("trans", day, transitionSess(day, rx), rx);
const campDay = (day, rx) => cards("camp", day, campSess(day, rx), rx);
const item = (b, rx) => v(b.items, rx)[0];

describe("the easy week between two fights", () => {
  const T = at(THREE, "2027-05-03"), rx = rxOf(T);
  it("knows the next fight, and that Thursday and Saturday are a week or more clear of it", () => {
    expect(T).toMatchObject({ program: "transition", id: "T", between: 1, next: "2027-05-22" });
    expect(rx).toMatchObject({ trans: 1, w: 1, between: 1, nextFight: "2027-05-22", nor1: 1, backIn: 1 });
  });
  it("Monday to Wednesday are still the walk, Friday is still sleep, Sunday is still the easy hour", () => {
    ["mon", "tue", "wed"].forEach((d) => expect(names(easyDay(d, rx), rx)).toEqual(["Transition week"]));
    expect(transitionSess("fri", rx)).toBe(TS.fri);
    expect(transitionSess("sun", rx)).toBe(TS.sun);
  });
  it("Thursday: the easy 40 minutes, then one set of four Nordic curls, then the lower pushes", () => {
    const b = easyDay("thu", rx);
    expect(names(b, rx)).toEqual(["Base — easy, nose only", "Nordic Curls", "The Lower Pushes"]);
    expect(v(b[1].rxLine, rx)).toBe("1 × 4 · one set, as slow as you can");
    expect(item(b[1], rx)).toMatchObject({ id: "t_nordic", k: "wr", sets: 1, reps: 4 });
    expect(b[1].hard).toBe(1);                       /* a red morning takes it off */
    expect(b[1].painIf(rx)).toBe(true);              /* and it carries the pain stop */
    expect(v(b[2].rxLine, rx)).toMatch(/7 out of 10/);
    expect(transitionSess("thu", rx).t).toBe("Base, easy — then one set of Nordic curls");
  });
  it("Saturday is the back-in session: the warm-up with three build-up runs to 80%, box jumps, one round of the punch throws, the lifts at 75%, chin-ups, the lower pushes", () => {
    const S = transitionSess("sat", rx), b = easyDay("sat", rx);
    expect(S.t).toMatch(/^The back-in session — /);
    expect(names(b, rx)).toEqual(["Warm-up", "Box Jumps", "The Four Punch Throws", "Back Squat", "Trap Bar Deadlift", "Bench Press", "Weighted Chin-Ups", "The Lower Pushes"]);
    /* its warm-up: the back-in block, the primal one from 14 December (this season is 2027's) */
    expect([v(b[0].p, rx), v(b[0].p, Object.assign({}, rx, { tw: 3 }))]).toEqual(["O_MV_BACK_P", "O_MV_BACK"]);
    expect(OPROTO.O_MV_BACK_P.i.slice(-1)).toEqual(OPROTO.O_MV_BACK.i.slice(-1));
    expect(v(b[1].rxLine, rx)).toBe("3 × 3");
    expect([v(b[2].rxLine, rx), b[2].timer().opt.rounds]).toEqual(["1 round", 1]);
    [["Back Squat", "t_squat", "cw_squat"], ["Trap Bar Deadlift", "t_tbdl", "cw_tbdl"], ["Bench Press", "t_bench", "cw_bench"]].forEach(([n, id, mk], i) => {
      expect(v(b[3 + i].n, rx)).toBe(n);
      expect(v(b[3 + i].rxLine, rx)).toBe("2 × 3 @ 75% — fast");
      expect(item(b[3 + i], rx)).toMatchObject({ id, k: "wr", mk, pct: 75, sets: 2, reps: 3 });
    });
    /* each lift's warm-up sets ride on its own card: the bar, then half the working max */
    expect([3, 4, 5].map((i) => item(b[i], rx).ramp)).toEqual([[[0, 5], [50, 3]], [[50, 3]], [[0, 8], [50, 3]]]);
    expect(item(b[6], rx)).toMatchObject({ id: "t_chinup", k: "wr", sets: 2, reps: 5 });
    expect(v(b[7].rxLine, rx)).toMatch(/7 out of 10/);
    /* about 45 minutes by its own cards */
    const mins = b.reduce((a, x) => a + (Number(v(x.m, rx)) || 0), 0);
    expect(mins).toBeGreaterThanOrEqual(43); expect(mins).toBeLessThanOrEqual(48);
    expect(v(S.m, rx)).toBe(mins);
  });
  it("the warm-up is the sprint-day movement block with the build-up runs stopping at 80%", () => {
    const rows = OPROTO.O_MV_BACK.i.map((r) => r[0]);
    expect(rows).toEqual(SPPROTO.S_MV_THU.i.slice(0, 5).map((r) => r[0]).concat(["Build-up runs to 80%"]));
    expect(OPROTO.O_MV_BACK.i[5][1]).toBe("3 × 20 m · about 60%, 70%, then 80%");
    expect(JSON.stringify(OPROTO.O_MV_BACK)).not.toMatch(/90%/);
    expect(libFor("Build-up runs to 80%")[0].n).toBe("BUILD-UP RUNS TO 80%");
    /* every card of the session and the Nordic set has its library entry */
    ["Box Jumps", "Back Squat", "Trap Bar Deadlift", "Bench Press", "Weighted Chin-Ups", "Nordic Curls", "Rotational shot-put", "Downward diagonal throw", "Hook throw", "Landmine punch"]
      .forEach((n) => expect([n, !!libFor(n)]).toEqual([n, true]));
  });
  it("only on a green morning: a yellow or a red one keeps Saturday as the easy week has always had it", () => {
    ["Y", "R"].forEach((c) => {
      const e = easyDayRx(rx, "sat", c);
      expect(e).toMatchObject({ backIn: 0, backInOff: c, nor1: 1 });
      const S = transitionSess("sat", e);
      expect([S.n, S.t, S.b]).toEqual(["SATURDAY", "Easy today — the back-in session runs only on a green morning", TS.sat.b]);
      expect(transitionSess("sat", e)).toBe(S);                 /* the same object every time */
      expect(names(easyDay("sat", e), e)).toEqual(["Easy walk or ride"]);
    });
    ["G", "", null, undefined].forEach((c) => expect(easyDayRx(rx, "sat", c)).toBe(rx));
    /* the colour of any other day changes nothing, and nor does it in any other week */
    expect(easyDayRx(rx, "thu", "R")).toBe(rx);
    const plain = rowRx({ program: "transition", id: "T", idx: 1, tw: 2, fight: "2027-05-01", mon: "2027-05-03" }, true);
    expect(easyDayRx(plain, "sat", "Y")).toBe(plain);
    expect(BACK_IN_EASY).toMatch(/^Not a green morning, so the back-in session doesn't run/);
  });
  it("the easy weeks after the last fight are untouched", () => {
    const last = THREE.rows.filter((r) => r.program === "transition" && r.mon > "2027-06-09");
    expect(last.length).toBe(2);
    last.forEach((r) => { const x = rxOf(r);
      expect([x.between, x.nor1, x.backIn]).toEqual([undefined, undefined, undefined]);
      expect(transitionSess("sat", x)).toBe(TS.sat);
      expect(names(easyDay("thu", x), x)).toEqual(["Base — easy, nose only", "The Lower Pushes"]);
      expect(names(easyDay("sat", x), x)).toEqual(["Easy walk or ride"]); });
  });
  it("its page says what it runs", () => {
    expect(BETWEEN_RULES[0]).toBe(TRANSITION_RULES[0]);
    expect(BETWEEN_RULES.length).toBe(6);
    expect(BETWEEN_INTRO).toMatch(/^The easy week between two fights\. First, the head check\./);
    expect(BETWEEN_RULES[3]).toContain(BACK_IN_LINE);
    expect(BETWEEN_RULES.join(" ")).not.toMatch(/until the strap says/);
  });
});

describe("the Nordic set and the back-in session each need the next fight a week or more away", () => {
  const easy = (first, next) => { const s = season(first, [next]); const T = s.rows.find((r) => r.program === "transition" && r.between); return { T, rx: rxOf(T) }; };
  it("two Saturdays a fortnight apart: both run, a week after one fight and a week before the next", () => {
    const { T, rx } = easy("2027-05-01", "2027-05-15");
    expect([T.mon, rx.nor1, rx.backIn]).toEqual(["2027-05-03", 1, 1]);
    expect(THREE && transitionSess("sat", rx).t).toMatch(/^The back-in session/);
  });
  it("a Thursday fight a fortnight after a Thursday fight: the Nordic set runs, Saturday stays easy", () => {
    const { T, rx } = easy("2027-05-06", "2027-05-20");
    expect([T.mon, rx.nor1, rx.backIn]).toEqual(["2027-05-10", 1, 0]);
    expect(names(easyDay("thu", rx), rx)).toContain("Nordic Curls");
    expect(transitionSess("sat", rx)).toBe(TS.sat);
    expect(names(easyDay("sat", rx), rx)).toEqual(["Easy walk or ride"]);
  });
  it("a Friday fight sixteen days after a Wednesday fight: Saturday is six days out, so it stays easy", () => {
    const { T, rx } = easy("2027-05-05", "2027-05-21");
    expect([T.mon, rx.nor1, rx.backIn]).toEqual(["2027-05-10", 1, 0]);
    /* and one day more is enough */
    expect(easy("2027-05-05", "2027-05-22").rx).toMatchObject({ nor1: 1, backIn: 1 });
  });
  it("a Wednesday fight a fortnight after a Wednesday fight: neither runs", () => {
    const { T, rx } = easy("2027-05-05", "2027-05-19");
    expect([T.mon, rx.nor1, rx.backIn]).toEqual(["2027-05-10", 0, 0]);
    expect(names(easyDay("thu", rx), rx)).toEqual(["Base — easy, nose only", "The Lower Pushes"]);
    expect(names(easyDay("sat", rx), rx)).toEqual(["Easy walk or ride"]);
  });
  it("a week the head check holds has no session at all", () => {
    const held = buildSeason({ plans: [P("2027-02-22", "2027-02-20", Object.assign({}, BASE, F("2027-05-01"), { more: [F("2027-05-22")] }))], today: "2027-05-04", head: () => ({ a: "yes" }) });
    const H = at(held, "2027-05-03"), hx = rxOf(H);
    expect(hx.hold).toBeTruthy();
    ["thu", "sat"].forEach((d) => expect(transitionSess(d, hx)).toBe(null));
  });
});

describe("the first week back", () => {
  const row = at(THREE, "2027-05-10"), rx = rxOf(row);
  /* the same engine week in a camp at short notice, for what a first week back keeps */
  const SHORT = buildSeason({ plans: [P("2027-04-05", "2027-04-03", Object.assign({}, BASE, { fitness: "good" }, F("2027-05-01")))], today: "2027-04-03" });
  const e1 = rxOf(SHORT.rows.find((r) => r.program === "camp" && r.id === "E1"));
  it("is named for what it is", () => {
    expect([row.program, row.id, row.idx, rx.block, BACK_LABEL]).toEqual(["camp", "E1", 1, "First week back", "First week back"]);
    expect(rx).toMatchObject({ back: 1, between: 1 });
  });
  it("keeps both hard engine sessions in full and the lifts at two sets of three with 85%", () => {
    expect([rx.eng1, rx.eng2]).toEqual(["rz", "lac2"]);
    /* two sets of repeat bursts on Tuesday, 2 × 6 of the 40-second repeats on Thursday, at full effort */
    expect(cengTimer(rx.eng1, false, rx)).toMatchObject({ kind: "rz", opt: { sets: 2 }, title: "REPEAT BURSTS" });
    expect(cengTimer(rx.eng2, false, rx)).toMatchObject({ kind: "lac", opt: { blocks: 2, reps: 6 }, title: "40-SECOND REPEATS · 2 × 6" });
    expect(rx.twoThirds).toBeFalsy(); expect(rx.eff).toBeFalsy(); expect(rx.comeback).toBeFalsy();
    expect(rx.tb).toMatchObject({ sets: 2, reps: 3, pct: 85 });
    expect(rx.bench).toMatchObject({ sets: 2, reps: 3, pct: 85 });
    expect(names(campDay("tue", rx), rx)).toContain("REPEAT BURSTS");
    expect(names(campDay("thu", rx), rx)).toContain("40-SECOND REPEATS · 2 × 6");
  });
  it("cuts back the work that bites after a break: Nordic curls 2 × 4, three sled runs, no extra contacts", () => {
    expect(rx.nor).toEqual([2, 4]); expect(e1.nor).toEqual([4, 5]);
    expect(rx.sled).toBe(3); expect(e1.sled).toBe(5);
    expect(rx.noContacts).toBe(1);
    const wed = campDay("wed", rx);
    expect(names(wed, rx)).toEqual(expect.arrayContaining(["Heavy Sled", "Trap Bar Deadlift", "Bench Press", "Nordic Curls"]));
    const line = (n) => v(wed.find((x) => v(x.n, rx) === n).rxLine, rx);
    expect(line("Trap Bar Deadlift")).toBe("2 × 3 @ 85% — fast");
    expect(line("Nordic Curls")).toBe("2 × 4");
    expect(line("Heavy Sled")).toMatch(/^3 × 20 m/);
    expect(v(wed.find((x) => v(x.n, rx) === "Nordic Curls").why, rx)).toContain(BACK_NORDIC);
  });
  it("as the last week before fight week, Saturday is the sharpen week's Saturday and nothing else", () => {
    expect(rx).toMatchObject({ satSharp: 1, spr: { n: 3, pct: 90, micro: 1 }, sq: null, pp: null, neckSat: 0 });
    const sat = campDay("sat", rx);
    expect(names(sat, rx)).toEqual(["Warm-up", "THE SPEED MICRODOSE", "The Lower Tendons", "The Ankle Three", "The Hip Pair"]);
    /* the camp's own sharpen week, with its Saturday a week before the fight */
    const sharp = rxOf(THREE.rows.find((r) => r.program === "camp" && r.id === "S" && r.camp.fight === "2027-05-01"));
    expect(names(sat, rx)).toEqual(names(campDay("sat", sharp), sharp));
    expect(v(sat[1].why, rx)).toMatch(/^The last Saturday before fight week, with a fight just behind you/);
    expect(v(campDay("sat", sharp)[1].why, sharp)).toMatch(/^The sharpen week\. /);
    expect(campRow(rx).sat).toBe("SPEED MICRODOSE 25 min");
    /* the engine week it would have been */
    expect(names(campDay("sat", e1), e1)).toContain("Back Squat");
    expect(names(campDay("sat", e1), e1)).toContain("Flying Sprints");
  });
  it("and Sunday is the rehearsal, six days before a Saturday fight", () => {
    expect(rx.rehearsal).toBe("2027-05-16");
    expect(rx.sim).toMatchObject({ rounds: 6, mins: 2, rehearsal: 1 });
    expect(names(campDay("sun", rx), rx)).toContain("THE FIGHT-DAY REHEARSAL");
  });
  it("a Sunday fight puts the rehearsal on fight week's Monday: no rounds the day before it", () => {
    const s = season("2027-05-01", ["2027-05-23"]);
    const b = rxOf(at(s, "2027-05-10")), fw = rxOf(at(s, "2027-05-17"));
    expect(b).toMatchObject({ back: 1, satSharp: 1, sim: null });
    expect(campSess("sun", b)).toBe(null);
    expect(campBlank("sun", b)).toMatchObject({ h: "NO ROUNDS TODAY" });
    expect(campBlank("sun", b).l[0]).toBe("The rehearsal is six days before the fight: Monday 17 May.");
    expect(campRow(b).sun).toBe("—");
    expect(campSess("mon", fw).n).toBe("THE REHEARSAL");
    expect(names(campDay("sat", b), b)).toEqual(["Warm-up", "THE SPEED MICRODOSE", "The Lower Tendons", "The Ankle Three", "The Hip Pair"]);
  });
  it("with more weeks behind it, it keeps its Saturday — at three sprints at 90% and landings off a low box", () => {
    const s = season("2027-05-01", ["2027-05-29"]);              /* four weeks on: the easy week, E1, the sharpen week, fight week */
    expect(s.rows.filter((r) => r.mon >= "2027-05-03" && r.mon <= "2027-05-24").map((r) => r.id)).toEqual(["T", "E1", "S", "FW"]);
    const b = rxOf(at(s, "2027-05-10"));
    expect(b).toMatchObject({ back: 1, block: "First week back", spr: { n: 3, pct: 90 }, jump: "land", js: [3, 4], nor: [2, 4], sled: 3 });
    expect(b.satSharp).toBeUndefined(); expect(b.spr.micro).toBeUndefined();
    expect(b.sq).toMatchObject({ sets: 2, reps: 3, pct: 85 });
    const sat = campDay("sat", b);
    expect(names(sat, b)).toEqual(expect.arrayContaining(["Flying Sprints", "Drop Landings", "Back Squat"]));
    expect(names(sat, b)).not.toContain("THE SPEED MICRODOSE");
    const card = (n) => sat.find((x) => v(x.n, b) === n);
    expect(v(card("Flying Sprints").rxLine, b)).toBe("3 × 20 m @ 90%");
    expect(v(card("Flying Sprints").w, b)).toContain(BACK_SPRINT);
    expect(v(card("Drop Landings").rxLine, b)).toMatch(/^3 × 4/);
    expect(v(card("Drop Landings").why, b)).toContain(BACK_JUMP);
    /* its Sunday is the week's own rounds; the week after is not a first week back */
    expect(b.sim.rehearsal).toBeFalsy();
    const S = rxOf(at(s, "2027-05-17"));
    expect([S.id, S.back, S.between]).toEqual(["S", undefined, 1]);
  });
  it("a build week as the first week back: its own engine sessions, the lifts at the hold dose, no clusters", () => {
    const s = season("2027-05-01", ["2027-06-12"], { emphasis: "power", fitness: "good" });   /* six weeks on */
    expect(s.rows.filter((r) => r.mon >= "2027-05-03" && r.mon <= "2027-06-07").map((r) => r.id)).toEqual(["T", "B3", "E1", "E2", "S", "FW"]);
    [true, false].forEach((edge) => {
      const b = rxOf(at(s, "2027-05-10"), edge);
      expect(b).toMatchObject({ back: 1, block: "First week back", eng1: "rz", eng2: "erg", spr: { n: 3, pct: 90 }, jump: "land", js: [3, 4], nor: [2, 4], sled: 3, cr: null });
      ["tb", "sq", "bench"].forEach((k) => expect([k, b[k].sets, b[k].reps, b[k].pct, b[k].phase]).toEqual([k, 2, 3, 85, "fast"]));
      expect(b.cluster).toBeFalsy();
    });
    /* the week after it is the engine week as the camp writes it */
    const next = rxOf(at(s, "2027-05-17"));
    expect([next.id, next.back, next.block]).toEqual(["E1", undefined, "Engine"]);
    expect(next.spr).toMatchObject({ n: 5, pct: 100 });
    expect(next.sled).toBe(5);
  });
  it("a camp's own weeks are not first weeks back", () => {
    THREE.rows.filter((r) => r.program === "camp" && r.camp.fight === "2027-05-01").forEach((r) => { const x = rowRx(r, true);
      expect([r.id, x.back, x.between, x.satSharp]).toEqual([r.id, undefined, undefined, undefined]); });
    expect([e1.back, e1.between, e1.block]).toEqual([undefined, undefined, "Engine"]);
  });
});

describe("the sharpen week between two fights", () => {
  const S = rxOf(at(THREE, "2027-05-31"));
  const first = rxOf(THREE.rows.find((r) => r.program === "camp" && r.id === "S" && r.camp.fight === "2027-05-01"));
  it("has no retests; the camp's own sharpen week keeps them", () => {
    expect(S.tests).toBeUndefined();
    expect(first.tests).toMatchObject({ tue: "retest9" });
    expect(names(campDay("tue", S), S).some((n) => /RETEST/i.test(n))).toBe(false);
    expect(names(campDay("tue", first), first).some((n) => /RETEST/i.test(n))).toBe(true);
    expect(names(campDay("tue", S), S)).toContain("REPEAT BURSTS · ONE SET");
    expect(campRow(S).tue).not.toMatch(/RETEST/);
    expect(campRow(first).tue).toMatch(/^RETESTS, then /);
  });
  it("is otherwise the sharpen week", () => {
    ["tb", "spr", "nor", "sled", "eng1", "eng2", "tp", "sq", "pp"].forEach((k) => expect([k, S[k]]).toEqual([k, first[k]]));
    expect([S.back, S.satSharp, S.between]).toEqual([undefined, undefined, 1]);
  });
  it("a rehearsal off a Sunday is named for its own day and carries Sunday's movement work", () => {
    expect(S.rehearsal).toBe("2027-06-03");
    const thu = campSess("thu", S);
    expect([thu.n, thu.ovDay]).toEqual(["THURSDAY", "sun"]);
    expect(campSess("thu", S)).toBe(thu);                       /* the same object every time */
    const sunRx = rxOf(at(THREE, "2027-05-10"));
    expect([campSess("sun", sunRx).n, campSess("sun", sunRx).ovDay]).toEqual(["SUNDAY", undefined]);
    expect(names(campDay("thu", S), S)).toEqual(names(campDay("sun", sunRx), sunRx));
    expect(campBlank("sun", S).h).toBe("NOTHING TODAY");
  });
  it("a weekday rehearsal starts when a weekday's session does; a weekend one at the weekend's time", () => {
    expect(campSess("thu", S).free).toBe(0);
    expect(campSess("sun", rxOf(at(THREE, "2027-05-10"))).free).toBe(1);
    /* a Sunday fight: the rehearsal on fight week's Monday */
    const sunFight = season("2027-05-01", ["2027-05-23"]);
    const mon = campSess("mon", rxOf(at(sunFight, "2027-05-17")));
    expect([mon.n, mon.free]).toEqual(["THE REHEARSAL", 0]);
    expect(campSess("mon", rxOf(at(sunFight, "2027-05-17")))).toBe(mon);
    /* a Friday fight: the rehearsal on the Saturday before, in the sharpen week */
    const friFight = season("2027-05-01", ["2027-05-28"]);
    const sharp = rxOf(friFight.rows.find((r) => r.program === "camp" && r.id === "S" && r.camp.fight === "2027-05-28"));
    expect(sharp.rehearsal).toBe("2027-05-22");
    expect([campSess("sat", sharp).n, campSess("sat", sharp).free, campSess("sat", sharp).ovDay]).toEqual(["SATURDAY", 1, "sun"]);
  });
  it("a Saturday that is the speed microdose alone is titled as one", () => {
    const first = rxOf(THREE.rows.find((r) => r.program === "camp" && r.id === "S" && r.camp.fight === "2027-05-01"));
    const back = rxOf(at(THREE, "2027-05-10")), build = rxOf(THREE.rows.find((r) => r.program === "camp" && r.id === "B2"));
    [first, back].forEach((x) => { const pg = campSess("sat", x);
      expect([pg.n, pg.t, pg.ta]).toEqual(["SATURDAY", "SPEED MICRODOSE · 25 min — fast, nothing tired, done", "SPEED MICRODOSE · 25 min — fast, nothing tired, done"]);
      expect(campSess("sat", x)).toBe(pg); });
    expect(campSess("sat", build).t).toMatch(/^★ THE LONG SESSION/);
  });
});

describe("what each week says about itself", () => {
  it("the first week back, the sharpen week and an engine week between two fights; a camp's own weeks say nothing new", () => {
    const back = rowRx(at(THREE, "2027-05-10"), true);
    expect(betweenNote(back)).toBe(BACK_WEEK + " " + BACK_SHARP + " Sunday is the fight-day rehearsal.");
    expect(betweenNote(rowRx(at(THREE, "2027-05-31"), true))).toBe(BETWEEN_SHARPEN);
    const far = season("2027-05-01", ["2027-06-12"]);
    expect(betweenNote(rowRx(at(far, "2027-05-10"), true))).toBe(BACK_WEEK);
    expect(betweenNote(rowRx(at(far, "2027-05-17"), true))).toBe(BETWEEN_ENGINE);
    expect(betweenNote(rowRx(at(far, "2027-06-07"), true))).toBe(null);               /* fight week keeps its own */
    THREE.rows.filter((r) => r.program === "camp" && r.camp.fight === "2027-05-01").forEach((r) => expect(betweenNote(rowRx(r, true))).toBe(null));
    expect(betweenNote(null)).toBe(null);
  });
  it("the documents say what the app runs", () => {
    expect(builderMd).toContain("THE WEEKS BETWEEN TWO FIGHTS, DAY BY DAY");
    expect(builderMd).toContain(BACK_IN_LINE);
    expect(builderMd).toContain("three sprints at 90%, landings off a low box in place of jumps off it, Nordic curls 2 × 4, three sled runs");
    expect(builderMd).not.toContain("the movement session and calisthenics at half sets, then the lower pushes");
  });
});

import { describe, it, expect } from "vitest";
import moveMd from "../optimal-8-move.md?raw";
import sppMd from "../optimal-8-strength-power-physique.md?raw";
import prepMd from "../optimal-8-prep.md?raw";
import campMd from "../optimal-8-camp.md?raw";
import homeMd from "../home-routines.md?raw";
import guideMd from "../guide.md?raw";
import { PRIMAL_SINCE, primalOn } from "./primal.js";
import { LEVELS, PRIMAL_LINES, levelOf, levelLine, stepLevel, tendonWeekOf, moveWeekOf, MOVE_SINCE } from "./move.js";
import { SYSTEM_SINCE, sysOn, HOME_PUSH_DAYS, HOME_PUSH_AREAS, GYM_TENDON_DAYS, homePushAreas, homePushEffort, homePushGate } from "./tendons.js";
import { sppRx, sppAudit, sppCards, sppSess, sppOrder, SPPROTO, ABS_UP_SINCE, absUp } from "./spp.js";
import { prepSess, transitionSess } from "./prep.js";
import { campSess } from "./camp.js";
import { OPROTO, moveKey, withMove } from "./movex.js";
import { primalCards, PRIMAL_PRACTICE_CARDS, PRIMAL_RANGE_CARDS, PRIMAL_A_CARDS, PRIMAL_B_CARDS, HOME_PUSH_CARDS, HOME_PUSH_NAMES, homePushCards, homeHipCards,
  ROUTINE_MINS, levelIdOf, MOVE_RANGE_CARDS, SESSION_A_CARDS, SESSION_B_CARDS } from "./routines.js";
import { libFor } from "./library.js";
import { sessionCatalog } from "./App.jsx";

/* ================================================================
   BRIEF 47 — from Monday 14 December 2026.
   1. PRIMAL MOVEMENT: crawls and low walks in every movement block, the
      primal practice and a re-aimed RANGE on five evenings, primal flow A
      and primal flow B in Sessions A and B's place, seven ladders.
   2. THE THIRD TENDON SESSION: every area's, at home, on an evening with
      a clear day either side of its gym mornings.
   3. THE ABS, MOVED UP, AND THE PAIRS, in Strength, Power and Physique:
      the day's ab exercise off the end of Tuesday, Thursday and Saturday,
      and five pairs of exercises that share no muscle.
   Nothing on any page changes before that Monday.
   ================================================================ */
const vv = (x, rx) => (typeof x === "function" ? x(rx) : x);
/* an SPP week in the week before (tendon week 3) and from 14 December (tendon week 4 on) */
const sp = (w, tw, o) => sppAudit(Object.assign({}, sppRx(w), { w, kw: w, spp: 1, mon: "2026-12-14", mw: tw + 2, tw, eb: 1, au: 1, fit: 1, sw: 1 }, o));
const names = (d, rx) => sppCards(d, rx).map((b) => vv(b.n, rx));
const letters = (d, rx) => sppCards(d, rx).map((b) => b.L);
const blk = (d, L, rx) => sppCards(d, rx).find((b) => b.L === L);
const DAYS6 = ["mon", "tue", "wed", "thu", "sat", "sun"], WEEK = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
/* a routine's time on the app's own clocks: each hold, the 8-second get-set before it, and a count for each card of reps */
const clock = (cards, reps) => cards.reduce((a, c) => a + (c.kind === "hold" ? c.secs + 8 : reps(c)), 0) / 60;

describe("when it starts", () => {
  it("Monday 14 December: the tendon work's week 4 and MOVE's week 5, the day the tendon system starts", () => {
    expect([PRIMAL_SINCE, ABS_UP_SINCE, SYSTEM_SINCE]).toEqual(["2026-12-14", "2026-12-14", "2026-12-14"]);
    expect([tendonWeekOf("2026-12-07"), tendonWeekOf("2026-12-14"), moveWeekOf("2026-12-14", MOVE_SINCE)]).toEqual([3, 4, 5]);
  });
  it("primal movement runs wherever MOVE does, from that week; the abs and the pairs from the same week", () => {
    expect([primalOn({ mw: 4, tw: 3 }), primalOn({ mw: 5, tw: 4 }), primalOn({ mw: 30, tw: 29 }), primalOn({ tw: 4 }), primalOn({ mw: 5 }), primalOn({}), primalOn(null)]).toEqual([false, true, true, false, false, false, false]);
    expect([absUp({ tw: 3 }), absUp({ tw: 4 }), absUp({}), absUp(null)]).toEqual([false, true, false, false]);
    expect([3, 4, 9].map((tw) => sysOn({ tw }))).toEqual([false, true, true]);
  });
});

describe("the seven ladders", () => {
  it("the bear, the crab and the squat lines, the long line, the ape line, the switches and the flow: 5, 4, 6, 4, 4, 8 and 7 levels (brief 49 added the Cossack flow, the Hindu push-up and the shoulder roll's three stages)", () => {
    expect(PRIMAL_LINES).toEqual(["pm_bear", "pm_crab", "pm_squat", "pm_long", "pm_ape", "pm_switch", "pm_flow"]);
    expect(PRIMAL_LINES.map((id) => LEVELS[id].n)).toEqual(["The bear line", "The crab line", "The squat line", "The long line", "The ape line", "The switches", "The flow"]);
    expect(PRIMAL_LINES.map((id) => LEVELS[id].l.length)).toEqual([5, 4, 6, 4, 4, 8, 7]);
    expect(Object.keys(LEVELS).filter((id) => /^pm_/.test(id)).sort()).toEqual(PRIMAL_LINES.slice().sort());
  });
  it("a level is a move: its name, a colon, how to do it, in a whole sentence; no two levels of a ladder share a name", () => {
    PRIMAL_LINES.forEach((id) => {
      const moves = LEVELS[id].l.map((t) => t.split(": ")[0]);
      expect([id, new Set(moves).size]).toEqual([id, moves.length]);
      LEVELS[id].l.forEach((t) => { expect([id, t, /^[A-Z][^:]{2,60}: [a-z]/.test(t), /\.$/.test(t), t.length > 60]).toEqual([id, t, true, true, true]); });
    });
    expect(LEVELS.pm_bear.l.map((t) => t.split(": ")[0])).toEqual(["Bear walk", "Bear walk, every direction", "Low tiger crawl", "Gator crawl", "Lizard crawl"]);
    expect(LEVELS.pm_crab.l.map((t) => t.split(": ")[0])).toEqual(["Crab walk", "Table crab walk", "Crab walk with toe touches", "Crab walk, every direction"]);
    expect(LEVELS.pm_squat.l.map((t) => t.split(": ")[0])).toEqual(["Low walk", "Duck walk", "Duck walk, every direction", "Frog jump", "Duck walk with a knee drop", "Cossack flow"]);
    expect(LEVELS.pm_long.l.map((t) => t.split(": ")[0])).toEqual(["High bear walk", "Elephant walk", "Walk-out and through", "Hindu push-up"]);
    expect(LEVELS.pm_ape.l.map((t) => t.split(": ")[0])).toEqual(["Gorilla shuffle", "Travelling ape", "Gorilla walk", "Travelling ape, hips high"]);
    expect(LEVELS.pm_switch.l.map((t) => t.split(": ")[0])).toEqual(["Bear to crab", "Side kick", "Front kick", "Scorpion reach", "Rolling switch", "Shoulder roll from kneeling", "Shoulder roll from a crouch", "Shoulder roll from the bear"]);
    expect(LEVELS.pm_flow.l.map((t) => t.split(": ")[0])).toEqual(["Flow 1, bear and crab", "Flow 2, add the squat", "Flow 3, add the ape", "Flow 4, add the side kick", "Flow 5, add the front kick and the long line", "Flow 6, add the scorpion and the roll", "Free flow"]);
  });
  it("every line starts at level 1, a step stays inside its ladder, and the line says the level and the move", () => {
    PRIMAL_LINES.forEach((id) => {
      const top = LEVELS[id].l.length;
      expect([id, levelOf({}, id), levelOf({ [id]: 99 }, id), stepLevel({}, id, -1)[id], stepLevel({ [id]: top }, id, 1)[id], stepLevel({}, id, 1)[id]]).toEqual([id, 1, top, 1, top, 2]);
    });
    expect(levelLine({}, "pm_bear")).toMatch(/^LEVEL 1 OF 5 — Bear walk: on hands and feet, knees bent and off the floor/);
    expect(levelLine({ pm_flow: 7 }, "pm_flow")).toBe("LEVEL 7 OF 7 — Free flow: no script. Any order, every move you own, both sides, without stopping until the bell.");
  });
  it("a flow never asks for a move above the level of the switch it adds: flow 4 the side kick, flow 5 the front kick, flow 6 the scorpion and the roll", () => {
    const F = LEVELS.pm_flow.l;
    expect([/side kick/.test(F[0] + F[1] + F[2]), /side kick/.test(F[3])]).toEqual([false, true]);
    expect([/front kick/.test(F[0] + F[1] + F[2] + F[3]), /front kick/.test(F[4])]).toEqual([false, true]);
    expect([/scorpion|rolling/.test(F.slice(0, 5).join(" ")), /scorpion reach/.test(F[5]), /rolling switch/.test(F[5])]).toEqual([false, true, true]);
    expect([/ape/.test(F[0] + F[1]), /travelling ape/.test(F[2])]).toEqual([false, true]);
  });
  it("the document writes every ladder, level by level, in the app's own words; the library has every line and the wrist rocks", () => {
    PRIMAL_LINES.forEach((id) => LEVELS[id].l.forEach((t, i) => {
      const [name, how] = [t.slice(0, t.indexOf(": ")), t.slice(t.indexOf(": ") + 2)];
      expect([id, i, moveMd.includes((i + 1) + ". **" + name + "** — " + how)]).toEqual([id, i, true]);
    }));
    expect(["The bear line", "The crab line", "The squat line", "The long line", "The ape line", "The switches", "The flow", "Wrist rocks"].map((n) => (libFor(n) || []).map((e) => e.n)[0]))
      .toEqual(["THE BEAR LINE", "THE CRAB LINE", "THE SQUAT LINE", "THE LONG LINE", "THE APE LINE", "THE SWITCHES", "THE FLOW", "WRIST ROCKS"]);
    expect(libFor("Wrist rocks")[0].text).toMatch(/^On all fours, palms flat, arms straight\. Rock your shoulders forward over your hands and back again 10 times/);
  });
});

describe("the mornings: the movement block", () => {
  const KEY_BEFORE = { mon: "S_MV_MON_A", tue: "S_MV_TUE", wed: "S_MV_WED", thu: "S_MV_THU", sat: "S_MV_SAT_T", sun: "S_MV_SUN" };
  const rows = (k) => SPPROTO[k].i.map((r) => r[0]);
  it("the week before, each morning's block as it was; from 14 December its primal block, in the same place", () => {
    DAYS6.forEach((d) => {
      const a = blk(d, "A", sp(5, 3)), b = blk(d, "A", sp(5, 4));
      expect([d, vv(a.p, sp(5, 3)), vv(b.p, sp(5, 4))]).toEqual([d, KEY_BEFORE[d], "S_MV_" + d.toUpperCase() + "_P"]);
      expect([d, letters(d, sp(5, 4)).indexOf("A") <= (d === "sat" ? 2 : 0)]).toEqual([d, true]);
    });
  });
  it("the same minutes, Saturday's a minute more: 8, 8, 9, 12, 8 and 10", () => {
    expect(DAYS6.map((d) => vv(blk(d, "A", sp(5, 3)).m, sp(5, 3)))).toEqual([8, 8, 9, 12, 7, 10]);
    expect(DAYS6.map((d) => vv(blk(d, "A", sp(5, 4)).m, sp(5, 4)))).toEqual([8, 8, 9, 12, 8, 10]);
    DAYS6.forEach((d) => expect([d, parseInt(SPPROTO["S_MV_" + d.toUpperCase() + "_P"].s, 10)]).toEqual([d, vv(blk(d, "A", sp(5, 4)).m, sp(5, 4))]));
    expect(DAYS6.map((d) => vv(blk(d, "A", sp(5, 4)).rxLine, sp(5, 4)))).toEqual(["8 min · crawl and squat, then the hips", "8 min · crawl and crab, then the shoulders", "9 min · crawl, crab and squat",
      "12 min · crawl, squat and sprint prep", "8 min · crawl and crab, then the shoulders", "10 min · crawl, crab and the whole body"]);
  });
  it("each block, row by row: ten wrist rocks each way, then its lines, then the day's own preparation", () => {
    expect(rows("S_MV_MON_P")).toEqual(["Easy bike", "Wrist rocks", "The bear line", "The squat line", "Cossack squats", "Then three easy box jumps"]);
    expect(rows("S_MV_TUE_P")).toEqual(["Wrist rocks", "The bear line", "The crab line", "Cable external rotation at shoulder height", "Then two easy throws of each"]);
    expect(rows("S_MV_WED_P")).toEqual(["Wrist rocks", "The bear line", "The crab line", "The squat line", "Then a light set"]);
    expect(rows("S_MV_THU_P")).toEqual(["Easy bike", "Leg swings", "Wrist rocks", "The bear line", "The squat line", "World's greatest stretch", "A-skips", "SPRINT BUILD-UPS", "20 m @ 60%", "20 m @ 75%", "20 m @ 90%"]);
    expect(rows("S_MV_SAT_P")).toEqual(["Wrist rocks", "The bear line", "The crab line", "Cable external rotation at shoulder height", "Then two easy throws of each"]);
    expect(rows("S_MV_SUN_P")).toEqual(["Wrist rocks", "The bear line", "The crab line", "Turkish get-up", "Suitcase carry", "Then a light set"]);
  });
  it("the bear line every morning, the crab on the upper-body mornings, the squat on the leg mornings and Wednesday; the wrist rocks straight before the first line", () => {
    const has = (d, n) => rows("S_MV_" + d.toUpperCase() + "_P").indexOf(n) >= 0;
    expect(DAYS6.filter((d) => has(d, "The bear line"))).toEqual(DAYS6);
    expect(DAYS6.filter((d) => has(d, "The crab line"))).toEqual(["tue", "wed", "sat", "sun"]);
    expect(DAYS6.filter((d) => has(d, "The squat line"))).toEqual(["mon", "wed", "thu"]);
    DAYS6.forEach((d) => { const r = rows("S_MV_" + d.toUpperCase() + "_P"); expect([d, r.indexOf("The bear line") - r.indexOf("Wrist rocks")]).toEqual([d, 1]); });
  });
  it("two lengths of each line, three on Wednesday, one on Thursday; each line carries its ladder", () => {
    const line = (d) => SPPROTO["S_MV_" + d.toUpperCase() + "_P"].i.filter((r) => /^pm_/.test(r[2] || ""));
    expect(DAYS6.map((d) => [...new Set(line(d).map((r) => r[1]))])).toEqual([["2 × 10 m · or 30 s each"], ["2 × 10 m · or 30 s each"], ["3 × 10 m · or 30 s each"], ["1 × 10 m · or 30 s"], ["2 × 10 m · or 30 s each"], ["2 × 10 m · or 30 s each"]]);
    DAYS6.forEach((d) => line(d).forEach((r) => expect([d, r[0], r[2]]).toEqual([d, r[0], { "The bear line": "pm_bear", "The crab line": "pm_crab", "The squat line": "pm_squat" }[r[0]]])));
  });
  it("a morning never has a move that bends or twists the back: no long line, ape line, switch or flow in any block, in any program", () => {
    const EVE = ["pm_long", "pm_ape", "pm_switch", "pm_flow"];
    Object.keys(SPPROTO).filter((k) => /_P$/.test(k)).concat([]).forEach((k) => SPPROTO[k].i.forEach((r) => expect([k, r[0], EVE.indexOf(r[2])]).toEqual([k, r[0], -1])));
    Object.keys(OPROTO).filter((k) => /_P$/.test(k)).forEach((k) => OPROTO[k].i.forEach((r) => expect([k, r[0], EVE.indexOf(r[2])]).toEqual([k, r[0], -1])));
  });
  it("the day's own preparation is the block's as it was: the bike, the Cossacks, the cable rotation, the stretch and the build-ups, the get-up and the carry, and every last row", () => {
    const kept = (d, n) => { const was = SPPROTO[KEY_BEFORE[d]].i.find((r) => r[0] === n), is = SPPROTO["S_MV_" + d.toUpperCase() + "_P"].i.find((r) => r[0] === n); return [d, n, is && is[1], is && (is[2] || null)].concat([was && was[1], was && (was[2] || null)]); };
    [["mon", "Easy bike"], ["mon", "Cossack squats"], ["mon", "Then three easy box jumps"], ["tue", "Then two easy throws of each"], ["wed", "Then a light set"], ["thu", "Easy bike"], ["thu", "Leg swings"],
      ["thu", "World's greatest stretch"], ["thu", "A-skips"], ["thu", "20 m @ 90%"], ["sat", "Then two easy throws of each"], ["sun", "Turkish get-up"], ["sun", "Suitcase carry"], ["sun", "Then a light set"]]
      .forEach(([d, n]) => { const k = kept(d, n); expect([k[0], k[1], k[2], k[3]]).toEqual([k[0], k[1], k[4], k[5]]); });
    /* the cable rotation: Tuesday's dose and Saturday's, as each was */
    ["tue", "sat"].forEach((d) => { const n = "Cable external rotation at shoulder height"; const k = kept(d, n); expect([k[2], k[3]]).toEqual([k[4], k[5]]); });
  });
  it("every row that is a move has its words: a library entry under its own name or the one it names", () => {
    const NOT = /^(Then |SPRINT BUILD-UPS$|\d+\s*m\s*@|TRAP BAR WARM-UP SETS$|Bar$|\d+% of working$|PLUS$)/;
    const all = Object.keys(SPPROTO).filter((k) => /^S_MV_.*_P$/.test(k)).map((k) => SPPROTO[k]).concat(Object.keys(OPROTO).filter((k) => /_P$/.test(k)).map((k) => OPROTO[k]));
    expect(all.length).toBe(13);
    all.forEach((P) => P.i.filter((r) => !NOT.test(r[0])).forEach((r) => expect([r[0], (libFor(r[3] || r[0]) || []).length > 0]).toEqual([r[0], true])));
  });
  it("on the page: from 14 December every Strength, Power and Physique morning's movement block has the bear line, with its level", () => {
    const CAT = sessionCatalog(["spp"]).filter((c) => c.set === "spp" && c.edge == null && c.kind === "warm" && c.n === "The movement block");
    expect(CAT.length).toBeGreaterThan(60);
    CAT.forEach((c) => { const bear = c.rows.find((r) => r.n === "The bear line"); expect([c.week, c.day, !!bear, bear && bear.lv, bear && bear.lib[0].n]).toEqual([c.week, c.day, true, "pm_bear", "THE BEAR LINE"]); });
  });
});

describe("the mornings in Prep, the camp and the transition", () => {
  const KEYS = ["O_MV_MON", "O_MV_TUE", "O_MV_WED", "O_MV_THU", "O_MV_SAT", "O_MV_SUN", "O_MV_BACK"];
  const PAGE = { prep: (d) => prepSess(d), camp: (d) => campSess(d, {}) };
  it("every block has its primal twin at the same minutes, and the week picks it from 14 December", () => {
    KEYS.forEach((k) => {
      expect([k, !!OPROTO[k + "_P"], OPROTO[k + "_P"].n, parseInt(OPROTO[k + "_P"].s, 10)]).toEqual([k, true, "The movement block", parseInt(OPROTO[k].s, 10)]);
      expect([k, moveKey(k, { mw: 4, tw: 3 }), moveKey(k, { mw: 5, tw: 4 })]).toEqual([k, k, k + "_P"]);
    });
    expect(KEYS.map((k) => OPROTO[k + "_P"].area)).toEqual(["Crawl, crab and squat", "Crawl, squat and sprint prep", "Crawl and squat, then the hips", "Crawl and crab, then the shoulders",
      "Crawl, squat and sprint prep", "Crawl, crab and the whole body, then the power prep", "Crawl, squat and three build-up runs to 80%"]);
  });
  it("built from Strength, Power and Physique's primal blocks, each keeping its own last rows: the ring hold and dips, the trap bar sets, the primers, the build-ups to 80%", () => {
    const r = (k) => OPROTO[k].i.map((x) => x[0]);
    expect(r("O_MV_MON_P")).toEqual(["Wrist rocks", "The bear line", "The crab line", "The squat line", "Ring support hold", "Bodyweight dips"]);
    expect(r("O_MV_TUE_P")).toEqual(SPPROTO.S_MV_THU_P.i.map((x) => x[0]));
    expect(r("O_MV_SAT_P")).toEqual(r("O_MV_TUE_P"));
    expect(r("O_MV_WED_P")).toEqual(["Easy bike", "Wrist rocks", "The bear line", "The squat line", "Cossack squats", "TRAP BAR WARM-UP SETS", "Bar", "50% of working", "70% of working"]);
    expect(r("O_MV_THU_P")).toEqual(SPPROTO.S_MV_TUE_P.i.map((x) => x[0]));
    expect(r("O_MV_SUN_P").slice(0, 5)).toEqual(["Wrist rocks", "The bear line", "The crab line", "Turkish get-up", "Suitcase carry"]);
    expect(r("O_MV_SUN_P").slice(5)).toEqual(r("O_MV_SUN").slice(-5));
    expect(r("O_MV_BACK_P").slice(-1)).toEqual(["Build-up runs to 80%"]);
    expect(r("O_MV_BACK_P").filter((n) => /^(SPRINT BUILD-UPS$|\d+\s*m\s*@)/.test(n))).toEqual([]);
  });
  it("Prep's and the camp's pages: the warm-up's place, the same letter, the same minutes, the primal block from 14 December and never before", () => {
    for (const prog of ["prep", "camp"]) for (const d of DAYS6) {
      const S = withMove(prog, d, PAGE[prog](d));
      const before = { mw: 4, tw: 3 }, after = { mw: 5, tw: 4 };
      const mb = S.b.find((b) => b.n === "Warm-up" && b.since === "2026-11-16");
      expect([prog, d, !!mb]).toEqual([prog, d, true]);
      expect([prog, d, /_P$/.test(vv(mb.p, before)), /_P$/.test(vv(mb.p, after)), vv(mb.m, before), vv(mb.m, after)]).toEqual([prog, d, false, true, vv(mb.m, before), vv(mb.m, before)]);
      expect([prog, d, vv(mb.rxLine, after)]).toEqual([prog, d, vv(mb.m, after) + " min · " + OPROTO[vv(mb.p, after)].area.charAt(0).toLowerCase() + OPROTO[vv(mb.p, after)].area.slice(1)]);
    }
  });
});

describe("the evenings: the cards", () => {
  const reps = (c) => ({ "10 OF EACH": 60, "8": 40, "5 EACH SIDE": 60, "10": 70, "5 DIRECTIONS": 100, "6 EACH WAY": 96, "2 MINUTES IN TOTAL": 150 })[c.amt];
  it("primal practice: wrist prep, down dog and cobra, the long line, the ape line, the switches for a minute and a half, the flow for four; about 10 minutes", () => {
    expect(PRIMAL_PRACTICE_CARDS.map((c) => [c.n, c.kind, c.kind === "hold" ? c.secs : c.amt])).toEqual([["WRIST PREP", "reps", "10 OF EACH"], ["DOWN DOG AND COBRA", "hold", 45], ["THE LONG LINE", "hold", 45],
      ["THE APE LINE", "hold", 45], ["THE SWITCHES", "hold", 90], ["THE FLOW", "hold", 240]]);
    expect(ROUTINE_MINS.primal).toBe(10);
    const t = clock(PRIMAL_PRACTICE_CARDS, reps);
    expect(t).toBeGreaterThan(9); expect(t).toBeLessThanOrEqual(10);
  });
  it("RANGE from 14 December: fourteen holds — the 90/90, the couch and hamstring stretches at two minutes a side, the lower back rotation, the hang, the cross-body stretch, the balance, the child's pose; about 17 minutes", () => {
    expect(PRIMAL_RANGE_CARDS.map((c) => [c.n, c.secs])).toEqual([["90/90 — RIGHT LEG IN FRONT", 45], ["90/90 — LEFT LEG IN FRONT", 45], ["COUCH STRETCH — RIGHT KNEE DOWN", 120], ["COUCH STRETCH — LEFT KNEE DOWN", 120],
      ["HAMSTRING STRETCH — RIGHT LEG UP", 120], ["HAMSTRING STRETCH — LEFT LEG UP", 120], ["LOWER BACK ROTATION — KNEES TO THE RIGHT", 45], ["LOWER BACK ROTATION — KNEES TO THE LEFT", 45], ["HANG", 60],
      ["CROSS-BODY STRETCH — RIGHT ARM", 45], ["CROSS-BODY STRETCH — LEFT ARM", 45], ["ONE-LEG BALANCE — RIGHT LEG", 30], ["ONE-LEG BALANCE — LEFT LEG", 30], ["CHILD'S POSE, ARMS LONG", 60]]);
    expect(PRIMAL_RANGE_CARDS.every((c) => c.kind === "hold")).toBe(true);
    expect(ROUTINE_MINS.primalRange).toBe(17);
    const t = clock(PRIMAL_RANGE_CARDS, reps);
    expect(t).toBeGreaterThan(17); expect(t).toBeLessThan(17.5);
    /* the stretches that had a push-and-relax at halfway keep it */
    expect(PRIMAL_RANGE_CARDS.filter((c) => c.halfway).map((c) => c.n.split(" — ")[0])).toEqual(["90/90", "90/90", "COUCH STRETCH", "COUCH STRETCH", "HAMSTRING STRETCH", "HAMSTRING STRETCH", "CROSS-BODY STRETCH", "CROSS-BODY STRETCH"]);
  });
  it("the practice and RANGE together are shorter on the clock than the RANGE they replace", () => {
    const old = clock(MOVE_RANGE_CARDS, (c) => ({ "8": 40, "6 EACH SIDE": 60, "3": 45 })[c.amt]);
    const now = clock(PRIMAL_PRACTICE_CARDS, reps) + clock(PRIMAL_RANGE_CARDS, reps);
    expect(MOVE_RANGE_CARDS.length).toBe(26);
    expect(old).toBeGreaterThan(27);
    expect(now).toBeLessThan(old);
    expect(now).toBeLessThan(27.5);
  });
  it("primal flow A: twenty-two cards — the floor hip extension after the deep squat, every line, three minutes of switches, a five-minute flow, the seated hip march, then the hip stretches; about 34 minutes", () => {
    expect(PRIMAL_A_CARDS.map((c) => c.n)).toEqual(["WRIST PREP", "CAT-CAMEL", "DOWN DOG AND COBRA", "DEEP SQUAT", "FLOOR HIP EXTENSION", "THE LONG LINE", "THE BEAR LINE", "THE CRAB LINE", "THE SQUAT LINE", "THE APE LINE", "THE SWITCHES", "THE FLOW",
      "90/90 TO KNEELING", "SEATED HIP MARCH", "HIP FLEXOR AND HAMSTRING — RIGHT FOOT FORWARD", "HIP FLEXOR AND HAMSTRING — LEFT FOOT FORWARD", "FROG ROCKS", "PIGEON — RIGHT LEG IN FRONT", "PIGEON — LEFT LEG IN FRONT",
      "LOWER BACK ROTATION — KNEES TO THE RIGHT", "LOWER BACK ROTATION — KNEES TO THE LEFT", "CHILD'S POSE, ARMS LONG"]);
    expect(["FLOOR HIP EXTENSION", "SEATED HIP MARCH"].map((n) => [n, PRIMAL_A_CARDS.find((c) => c.n === n).kind, PRIMAL_A_CARDS.find((c) => c.n === n).amt])).toEqual([["FLOOR HIP EXTENSION", "reps", "8"], ["SEATED HIP MARCH", "reps", "2 × 8 EACH LEG"]]);
    const secs = (n) => PRIMAL_A_CARDS.find((c) => c.n === n).secs;
    expect(["THE LONG LINE", "THE BEAR LINE", "THE CRAB LINE", "THE SQUAT LINE", "THE APE LINE", "THE SWITCHES", "THE FLOW", "DEEP SQUAT"].map(secs)).toEqual([60, 60, 60, 60, 60, 180, 300, 120]);
    expect(ROUTINE_MINS.flowA).toBe(34);
    /* the two new cards: 8 slow reps, about 40 s; 2 × 8 each leg with a 2-second hold, about 2½ minutes */
    const t = clock(PRIMAL_A_CARDS, (c) => reps(c) || ({ "2 × 8 EACH LEG": 150 })[c.amt]);
    expect(t).toBeGreaterThan(33); expect(t).toBeLessThan(34.5);
  });
  it("primal flow B: seventeen cards — the neck, the lines, the crab reach, the switches, the week's longest flow at six minutes, then the shoulder, hamstring and ankle stretches; about 30 minutes", () => {
    expect(PRIMAL_B_CARDS.map((c) => c.n)).toEqual(["WRIST PREP", "NECK RANGE WITH PUSHES", "DOWN DOG AND COBRA", "THE LONG LINE", "THE BEAR LINE", "THE CRAB LINE", "CRAB REACH", "THE APE LINE", "THE SWITCHES", "THE FLOW",
      "SEATED TURN", "SEATED REACH", "DEAD HANG", "BEHIND-THE-BACK SHOULDER STRETCH", "LOADED KNEE TO WALL — RIGHT FOOT FORWARD", "LOADED KNEE TO WALL — LEFT FOOT FORWARD", "CHILD'S POSE, ARMS LONG"]);
    expect(PRIMAL_B_CARDS.find((c) => c.n === "THE FLOW").secs).toBe(360);
    expect(ROUTINE_MINS.flowB).toBe(30);
    const t = clock(PRIMAL_B_CARDS, reps);
    expect(t).toBeGreaterThan(28); expect(t).toBeLessThan(30.5);
  });
  it("every card says what to do in its own words; a right side is always followed by its left at the same length; no card's name is used twice in a routine", () => {
    [PRIMAL_PRACTICE_CARDS, PRIMAL_RANGE_CARDS, PRIMAL_A_CARDS, PRIMAL_B_CARDS].forEach((cs) => {
      expect(new Set(cs.map((c) => c.n)).size).toBe(cs.length);
      cs.forEach((c, i) => {
        /* a line's card is short: its level, shown under it, is the move and how to do it */
        expect([c.n, c.words.length > (levelIdOf(c.n) ? 40 : 60), /as (Session|the practice|above|before)/i.test(c.words)]).toEqual([c.n, true, false]);
        if (/RIGHT/.test(c.n)) { const l = cs[i + 1] || {}; expect([c.n, l.n, l.secs]).toEqual([c.n, c.n.replace("RIGHT", "LEFT"), c.secs]); }
      });
    });
  });
  it("a line's card shows the level you're on, and the cards with levels of their own keep them; in OWN the pigeon is two minutes with a push-and-relax", () => {
    expect(primalCards("practice", 5, {}).filter((c) => c.lv).map((c) => c.lv)).toEqual(["pm_long", "pm_ape", "pm_switch", "pm_flow"]);
    expect(primalCards("A", 5, {}).filter((c) => c.lv).map((c) => c.lv)).toEqual(["mv_squat", "pm_long", "pm_bear", "pm_crab", "pm_squat", "pm_ape", "pm_switch", "pm_flow", "mv_kneel", "mv_slr"]);
    expect(primalCards("B", 5, {}).filter((c) => c.lv).map((c) => c.lv)).toEqual(["pm_long", "pm_bear", "pm_crab", "pm_ape", "pm_switch", "pm_flow", "mv_ktw", "mv_ktw"]);
    expect(primalCards("range", 5, {}).filter((c) => c.lv).map((c) => c.lv)).toEqual(["mv_balance", "mv_balance"]);
    expect(primalCards("practice", 5, { pm_flow: 3 })[5].level).toMatch(/^LEVEL 3 OF 7 — Flow 3, add the ape: /);
    expect(primalCards("practice", 5, {})[2].level).toMatch(/^LEVEL 1 OF 4 — High bear walk: /);
    ["THE BEAR LINE", "THE CRAB LINE", "THE SQUAT LINE", "THE LONG LINE", "THE APE LINE", "THE SWITCHES", "THE FLOW"].forEach((n, i) => expect(levelIdOf(n)).toBe(PRIMAL_LINES[i]));
    const pg = (mw) => primalCards("A", mw, {}).filter((c) => /^PIGEON/.test(c.n)).map((c) => [c.secs, !!c.halfway]);
    expect([pg(5), pg(8), pg(9)]).toEqual([[[90, false], [90, false]], [[90, false], [90, false]], [[120, true], [120, true]]]);
  });
  it("the old cards are still there for the days before: RANGE FOR MOVE's 26, Session A's 16 and Session B's 15", () => {
    expect([MOVE_RANGE_CARDS.length, SESSION_A_CARDS.length, SESSION_B_CARDS.length]).toEqual([26, 16, 15]);
    expect(homeMd).toMatch(/Until Sunday 13 December\. From Monday 14 December the five evenings are PRIMAL PRACTICE and RANGE FROM 14 DECEMBER, below\./);
  });
});

describe("the third tendon session, at home", () => {
  const idx = (d) => WEEK.indexOf(d);
  it("five areas, each one evening a week in every program; the camp's are Prep's", () => {
    expect(HOME_PUSH_AREAS).toEqual(["shoulder", "leg", "ankle", "forearm", "hip"]);
    expect(HOME_PUSH_DAYS.spp).toEqual({ tue: ["shoulder", "hip"], wed: ["leg"], thu: ["ankle"], fri: ["forearm"] });
    expect(HOME_PUSH_DAYS.prep).toEqual({ mon: ["hip"], tue: ["shoulder"], thu: ["leg", "ankle"], sat: ["forearm"] });
    expect(HOME_PUSH_DAYS.camp).toBe(HOME_PUSH_DAYS.prep);
    ["spp", "prep", "camp"].forEach((p) => HOME_PUSH_AREAS.forEach((a) => expect([p, a, WEEK.filter((d) => homePushAreas(p, d).indexOf(a) >= 0).length]).toEqual([p, a, 1])));
    expect([homePushAreas("spp", "mon"), homePushAreas("trans", "tue"), homePushAreas("", "tue")]).toEqual([[], [], []]);
  });
  it("never on that area's gym day, nor the day before or after it: a clear day either side, in every program", () => {
    ["spp", "prep", "camp"].forEach((p) => HOME_PUSH_AREAS.forEach((a) => {
      const home = idx(WEEK.find((d) => homePushAreas(p, d).indexOf(a) >= 0));
      GYM_TENDON_DAYS[p][a].forEach((g) => { const gap = Math.min((home - idx(g) + 7) % 7, (idx(g) - home + 7) % 7); expect([p, a, g, gap >= 2]).toEqual([p, a, g, true]); });
      expect([p, a, GYM_TENDON_DAYS[p][a].length]).toEqual([p, a, 2]);
    }));
  });
  it("the gym days are the ones the pages run: Strength, Power and Physique's by its cards' letters, Prep's and the camp's by theirs", () => {
    const on = (L) => DAYS6.filter((d) => letters(d, sp(5, 5)).indexOf(L) >= 0);
    expect([on("TT"), on("TA"), on("TS"), on("FW")]).toEqual([GYM_TENDON_DAYS.spp.leg, GYM_TENDON_DAYS.spp.ankle, GYM_TENDON_DAYS.spp.shoulder, GYM_TENDON_DAYS.spp.forearm]);
    expect(DAYS6.filter((d) => names(d, sp(5, 5)).indexOf("The Hip Pair") >= 0)).toEqual(GYM_TENDON_DAYS.spp.hip);
    const PAGE = { prep: (d) => prepSess(d), camp: (d) => campSess(d, {}) };
    for (const prog of ["prep", "camp"]) {
      const has = (L) => DAYS6.filter((d) => withMove(prog, d, PAGE[prog](d)).b.some((b) => b.L === L));
      expect([prog, has("LT"), has("LA"), has("LS"), has("LFW"), has("HP")]).toEqual([prog, GYM_TENDON_DAYS[prog].leg, GYM_TENDON_DAYS[prog].ankle, GYM_TENDON_DAYS[prog].shoulder, GYM_TENDON_DAYS[prog].forearm, GYM_TENDON_DAYS[prog].hip]);
    }
  });
  it("the cards: the shoulder's two, the calf and knee's two, the ankle's two, the forearm's three, five sets of four pushes each; the hip pair's two, 2 × 4 each side", () => {
    const c = (a) => HOME_PUSH_CARDS[a].map((x) => [x.n, x.kind, x.amt]);
    expect(c("shoulder")).toEqual([["TURN-OUT PUSH, THEN TURN-IN PUSH", "reps", "5 × 4 OF EACH"], ["THUMBS-UP RAISE PUSH", "reps", "5 × 4"]]);
    expect(c("leg")).toEqual([["CALF PUSH", "reps", "5 × 4 EACH LEG"], ["KNEE PUSH", "reps", "5 × 4 EACH LEG"]]);
    expect(c("ankle")).toEqual([["ANKLE TURN-OUT PUSH, THEN TURN-IN PUSH", "reps", "5 × 4 OF EACH"], ["TOE PULL PUSH", "reps", "5 × 4 EACH FOOT"]]);
    expect(c("forearm")).toEqual([["WRIST PUSHES", "reps", "5 × 4 EACH WAY"], ["LEVER PUSHES", "reps", "5 × 4 EACH WAY"], ["TURN PUSHES", "reps", "5 × 4 EACH WAY"]]);
    expect(c("hip")).toEqual([["COPENHAGEN LIFTS", "reps", "2 × 4 EACH SIDE"], ["STAR SIDE PLANK", "reps", "2 × 4 EACH SIDE"]]);
    HOME_PUSH_AREAS.forEach((a) => HOME_PUSH_CARDS[a].forEach((x) => expect([a, x.n, x.words.length > 150, a === "hip" || /Four pushes/.test(x.words)]).toEqual([a, x.n, true, true])));
  });
  it("every tendon the gym's cards load gets its push at home: the Achilles and the knee; the ankle out, in and the shin; the cuff's back, front and top; the wrist both ways, both levers, both turns", () => {
    const words = (a) => HOME_PUSH_CARDS[a].map((x) => x.words).join(" ");
    expect([/as if rising onto your toes/.test(words("leg")), /as if straightening the leg/.test(words("leg"))]).toEqual([true, true]);
    expect([/as if turning your soles out/.test(words("ankle")), /as if turning your soles in/.test(words("ankle")), /up towards your shin/.test(words("ankle"))]).toEqual([true, true, true]);
    expect([/swinging your forearms outward/.test(words("shoulder")), /turning your forearms inward/.test(words("shoulder")), /as if lifting them out to shoulder height/.test(words("shoulder"))]).toEqual([true, true, true]);
    expect([/as if bending the wrist back/.test(words("forearm")), /thumb side/.test(words("forearm")) && /little-finger side/.test(words("forearm")), /palms up/.test(words("forearm")) && /palms down/.test(words("forearm"))]).toEqual([true, true, true]);
  });
  it("the minutes, by the clock: 9, 10, 10, 14 and 5 — 48 a week; a push is a second in, three on, three off", () => {
    expect(ROUTINE_MINS.push).toEqual({ shoulder: 9, leg: 10, ankle: 10, forearm: 14, hip: 5 });
    expect(Object.values(ROUTINE_MINS.push).reduce((a, b) => a + b, 0)).toBe(48);
    const set = 4 * 7;                                       // four pushes, 7 seconds each
    const turns = (n) => n * 10 * set / 60;                  // ten sets in turn (two sides, or two pushes), no other rest
    expect(Math.ceil(turns(1) + (5 * set + 4 * 20) / 60)).toBe(ROUTINE_MINS.push.shoulder);   // the pair in turn, then the raise with 20 s between sets
    expect(Math.ceil(turns(2))).toBe(ROUTINE_MINS.push.leg);
    expect(Math.ceil(turns(2))).toBe(ROUTINE_MINS.push.ankle);
    expect(Math.ceil(turns(3))).toBe(ROUTINE_MINS.push.forearm);
    expect(Math.ceil(2 * (2 * 2 * set + 20) / 60)).toBe(ROUTINE_MINS.push.hip);                // two cards: two sets a side, 20 s between the sets
  });
  it("how hard: the first two weeks 8 out of 10, then as hard as you can; a red day half effort; an area at 3 or more on Sunday's check 7 out of 10", () => {
    expect([4, 5, 6, 12].map((tw) => homePushEffort({ tw }, {}))).toEqual(["8 out of 10, the first two weeks", "8 out of 10, the first two weeks", "as hard as you can", "as hard as you can"]);
    expect([homePushEffort({ tw: 9 }, { red: true }), homePushEffort({ tw: 9 }, { gate: true }), homePushEffort({ tw: 9 }, { red: true, gate: true }), homePushEffort({ tw: 4 }, { gate: true })])
      .toEqual(["half effort, a red day", "7 out of 10, the tendon gate", "half effort, a red day", "7 out of 10, the tendon gate"]);
    const G = { pushGate: 1, shGate: 0, armGate: 0 };
    expect(HOME_PUSH_AREAS.map((a) => homePushGate(G, a))).toEqual([false, true, false, false, false]);
    expect(HOME_PUSH_AREAS.map((a) => homePushGate({ shGate: 1 }, a))).toEqual([true, false, false, false, false]);
    expect(HOME_PUSH_AREAS.map((a) => homePushGate({ armGate: 1 }, a))).toEqual([false, false, false, true, false]);
    expect(homePushGate(null, "leg")).toBe(false);
  });
  it("each push card says how hard, in capitals; the hip pair's cards say the level, the gym's own", () => {
    expect(homePushCards("leg", "as hard as you can").map((c) => c.level)).toEqual(["AS HARD AS YOU CAN", "AS HARD AS YOU CAN"]);
    expect(homeHipCards({}).map((c) => [c.lv, c.level])).toEqual([["mv_copen", "LEVEL 1 OF 3 — Knee on the bench"], ["mv_star", "LEVEL 1 OF 3 — From your bottom knee, the top leg straight"]]);
    expect(homeHipCards({ mv_copen: 2 })[0].level).toBe("LEVEL 2 OF 3 — Ankle on the bench");
    expect(HOME_PUSH_NAMES).toEqual({ shoulder: "The home pushes · shoulders", leg: "The home pushes · calves and knees", ankle: "The home pushes · ankles", forearm: "The home pushes · forearms", hip: "The hip pair at home" });
  });
});

/* BRIEF 49: five moves from the reels he sent — three ladders' new
   levels, and two cards in primal flow A */
describe("brief 49: the Cossack flow, the Hindu push-up, the shoulder roll, the floor hip extension and the seated hip march", () => {
  it("the squat line's level 6 is the Cossack flow: side lunge to side lunge through the deep squat, a knee down each side, never standing up", () => {
    const t = LEVELS.pm_squat.l[5];
    expect(levelLine({ pm_squat: 6 }, "pm_squat")).toBe("LEVEL 6 OF 6 — " + t);
    ["deep side lunge over your right foot", "Lower your right knee to the floor", "Shift through the deep squat, staying low", "side lunge over your left foot", "never standing up"].forEach((w) => expect([w, t.includes(w)]).toEqual([w, true]));
  });
  it("the long line's level 4 is the Hindu push-up: hips high, chest swooping down between the hands and up through the arms, then hips back up; the cards call it a move, not a walk", () => {
    const t = LEVELS.pm_long.l[3];
    ["hips high", "swoop your chest down and forward between your hands", "lift your chest up through them", "Push your hips back up high and go again"].forEach((w) => expect([w, t.includes(w)]).toEqual([w, true]));
    const words = [PRIMAL_PRACTICE_CARDS, PRIMAL_A_CARDS, PRIMAL_B_CARDS].map((cs) => cs.find((c) => c.n === "THE LONG LINE").words);
    words.forEach((w) => expect(w).toBe("Hands and feet on the floor, hips high. Your level says which move."));
    expect(PRIMAL_A_CARDS.find((c) => c.n === "THE SQUAT LINE").words).toBe("Low on your feet: walking, jumping or moving side to side. Your level says which.");
  });
  it("the switches' levels 6 to 8 are the shoulder roll in three stages — from kneeling, a crouch, the bear — each on a mat or grass, the head never on the floor, after the rolling switch", () => {
    const L = LEVELS.pm_switch.l;
    expect(L.slice(5).map((t) => t.split(": ")[0])).toEqual(["Shoulder roll from kneeling", "Shoulder roll from a crouch", "Shoulder roll from the bear"]);
    L.slice(5).forEach((t) => expect([t.slice(0, 30), /on a mat or grass/i.test(t)]).toEqual([t.slice(0, 30), true]));
    expect(L[5]).toMatch(/never a hard floor/);
    expect(L[5]).toMatch(/tuck your chin and turn your head to the left, away from it/);
    expect(L[5]).toMatch(/over the back of your right shoulder and diagonally across your back to your left hip/);
    expect(L[5]).toMatch(/Your head never touches the floor\./);
    /* no flow asks for a roll over the shoulder; the free flow is every move you own */
    expect(LEVELS.pm_flow.l.slice(0, 6).some((t) => /shoulder roll/i.test(t))).toBe(false);
  });
  it("primal flow A: the floor hip extension straight after the deep squat; the seated hip march straight after the 90/90 to kneeling, on the lift-offs' ladder, renamed, so a level earned in Session A carries over", () => {
    const n = PRIMAL_A_CARDS.map((c) => c.n);
    expect([n.indexOf("FLOOR HIP EXTENSION") - n.indexOf("DEEP SQUAT"), n.indexOf("SEATED HIP MARCH") - n.indexOf("90/90 TO KNEELING")]).toEqual([1, 1]);
    expect(PRIMAL_A_CARDS.find((c) => c.n === "FLOOR HIP EXTENSION").words).toMatch(/^From the deep squat, put your hands on the floor behind you, fingers pointing back\. Push your hips forward and up, letting your knees come down onto the mat/);
    expect(PRIMAL_A_CARDS.find((c) => c.n === "SEATED HIP MARCH").words).toMatch(/^Sit tall on the floor, legs straight out in front, toes up\. Lift one heel 5 cm off the floor without leaning back, hold 2 seconds, lower; then the other leg\./);
    expect([levelIdOf("SEATED HIP MARCH"), levelIdOf("STRAIGHT-LEG LIFT-OFFS"), LEVELS.mv_slr.n]).toEqual(["mv_slr", "mv_slr", "Seated hip march"]);
    expect(LEVELS.mv_slr.l).toEqual(["Hands beside your hips", "Hands beside your knees", "Hands off the floor"]);
    expect(primalCards("A", 5, { mv_slr: 3 }).find((c) => c.n === "SEATED HIP MARCH").level).toBe("LEVEL 3 OF 3 — Hands off the floor");
    /* Session A, until 13 December, keeps its card */
    expect(SESSION_A_CARDS.map((c) => c.n)).toContain("STRAIGHT-LEG LIFT-OFFS");
    expect(PRIMAL_B_CARDS.map((c) => c.n)).not.toContain("SEATED HIP MARCH");
  });
  it("the documents: the three ladders level by level, Wednesday's flow card by card at 34 minutes, the road and the library", () => {
    expect(moveMd).toMatch(/^6\. \*\*Cossack flow\*\* — feet wide/m);
    expect(moveMd).toMatch(/^4\. \*\*Hindu push-up\*\* — hands and feet on the floor/m);
    expect(moveMd).toMatch(/^6\. \*\*Shoulder roll from kneeling\*\* — on a mat or grass/m);
    expect(moveMd).toMatch(/^8\. \*\*Shoulder roll from the bear\*\* — from the bear/m);
    expect(moveMd).toMatch(/^5\. \*\*Floor hip extension\*\* — 8, slow both ways\./m);
    expect(moveMd).toMatch(/^10\. \*\*Seated hip march\*\* — 2 × 8 each leg, at your level: Session A's straight-leg lift-offs, under the name you know them by, and your level carries over\./m);
    expect(moveMd).not.toMatch(/the prone hip inward turn, the straight-leg lift-offs and the nerve sliders/);
    expect(moveMd).not.toMatch(/It doesn't give you hand balancing, cartwheels or rolls over the shoulder/);
    expect(moveMd).toMatch(/The shoulder roll is on the switches' ladder, learned in three stages, on a mat or grass\./);
    expect(moveMd).toMatch(/About 88 minutes a week of practice/);
    expect(moveMd).toMatch(/- \*\*Overall:\*\* about 38 minutes a week more than now: 48 more of tendon work at home, 3 more on Wednesday evening, 6 less in the gym/);
    expect(libFor("The squat line")[0].text).toMatch(/the duck walk with a knee drop, then the Cossack flow\./);
    expect(libFor("The long line")[0].text).toMatch(/the walk-out and through, then the Hindu push-up\./);
    expect(libFor("The switches")[0].text).toMatch(/the rolling switch, then the shoulder roll from kneeling, from a crouch and from the bear, on a mat or grass\./);
  });
});

/* BRIEF 48: the transition's home pushes, from its fourth day, at 7 out of
   10 — every area loaded, the shoulder's in the upper pushes' place */
describe("brief 48: the transition's home pushes", () => {
  it("the shoulder on Monday and Thursday evenings, the ankle and the hip pair on Friday's, the forearm on Saturday's; the Achilles and the knee keep the gym's lower pushes", () => {
    expect(HOME_PUSH_DAYS.trans).toEqual({ mon: ["shoulder"], thu: ["shoulder"], fri: ["ankle", "hip"], sat: ["forearm"] });
    const count = (a) => WEEK.filter((d) => homePushAreas("trans", d).indexOf(a) >= 0).length;
    expect(HOME_PUSH_AREAS.map((a) => [a, count(a)])).toEqual([["shoulder", 2], ["leg", 0], ["ankle", 1], ["forearm", 1], ["hip", 1]]);
    expect(GYM_TENDON_DAYS.trans).toEqual({ leg: ["mon", "thu", "sat"], ankle: [], shoulder: [], forearm: [], hip: [] });
    /* the gym's lower pushes are where the transition's pages put them: Monday from its second week, Thursday, and the back-in Saturday */
    const rx = { w: 2, tw: 20, mw: 21, backIn: 1 };
    const lp = WEEK.filter((d) => { const S = withMove("trans", d, transitionSess(d, rx)); return !!(S && S.b && S.b.some((b) => b.L === "LP" && !(b.hide && b.hide(rx)))); });
    expect(lp).toEqual(GYM_TENDON_DAYS.trans.leg);
    /* no home push on its first three days: those are Monday to Wednesday, and only the shoulder's Monday falls there, which the app skips in week 1 */
    expect(["tue", "wed"].map((d) => homePushAreas("trans", d))).toEqual([[], []]);
  });
  it("how hard: 7 out of 10, the transition; a red day still half effort; the gate changes nothing there", () => {
    expect([homePushEffort({ tw: 20 }, { trans: true }), homePushEffort({ tw: 4 }, { trans: true }), homePushEffort({ tw: 20 }, { trans: true, gate: true }), homePushEffort({ tw: 20 }, { trans: true, red: true })])
      .toEqual(["7 out of 10, the transition", "7 out of 10, the transition", "7 out of 10, the transition", "half effort, a red day"]);
  });
  it("the documents say where they run: Move's home pushes and its transition, the routines' own sections, the season builder", () => {
    expect(moveMd).toMatch(/\*\*In the transition\*\*, from its fourth day: the shoulder pushes on Monday \(from its second week\) and Thursday evenings, in the upper pushes' old place; the ankle pushes and the hip pair at home on Friday's; the forearm pushes on Saturday's\. About 47 minutes a week, 38 in its first\./);
    expect(moveMd).toMatch(/- \*\*The transition:\*\* 7 out of 10\./);
    expect(moveMd).toMatch(/\*\*Where they don't run:\*\* the camp's final week and the week before a camp, which keep the pushes they had; the transition's first three days; and a week the head check holds\./);
    expect(moveMd).toMatch(/A week the head check holds is RANGE alone every evening, and walking/);
    expect(moveMd).not.toMatch(/the evenings stay as they were before 14 December, RANGE and Sessions A and B/);
    expect(homeMd).toMatch(/In the transition, Monday \(from its second week\) and Thursday evenings, at 7 out of 10\./);
    expect(homeMd).toMatch(/Friday evening in the transition, at 7 out of 10/);
    expect(homeMd).toMatch(/Saturday evening in Prep, the camp and the transition \(at 7 out of 10 there\)/);
    expect(homeMd).toMatch(/Monday evening in Prep and the camp, Friday evening in the transition\./);
    expect(homeMd).toMatch(/## THE SKILL BLOCK · Monday to Thursday evenings · 5 minutes\n\nNot on the transition's first three days or in a week the head check holds: those evenings are RANGE alone\./);
    /* 47 a week: the shoulder twice, the ankle, the hip pair and the forearm once; 38 in its first week, from Thursday */
    const P = ROUTINE_MINS.push;
    expect([2 * P.shoulder + P.ankle + P.hip + P.forearm, P.shoulder + P.ankle + P.hip + P.forearm]).toEqual([47, 38]);
    /* about 30 more a week than the upper pushes they replace, twice a week at 8 */
    expect([2 * P.shoulder + P.ankle + P.hip + P.forearm - 2 * ROUTINE_MINS.upper, P.shoulder + P.ankle + P.hip + P.forearm - ROUTINE_MINS.upper]).toEqual([31, 30]);
    [campMd, prepMd].forEach((md) => expect(md).toMatch(/The transition has its own from its fourth day, at 7 out of 10: the shoulder pushes on Monday and Thursday evenings, the ankle pushes and the hip pair on Friday's, the forearm pushes on Saturday's\. A week the head check holds is RANGE alone every evening, until a doctor clears you\./));
  });
});

describe("Strength, Power and Physique: the abs moved up, and the pairs", () => {
  it("Tuesday: the ab wheel straight after the bike work, ahead of the rows and dips, every week; the week before, last", () => {
    expect(names("tue", sp(5, 3)).slice(-2)).toEqual(["Chest-Supported Row + Weighted Dip", "Ab Wheel Rollout"]);
    ALL.forEach((w) => {
      const n = names("tue", sp(w, 5)), i = n.indexOf("Ab Wheel Rollout");
      expect([w, n.slice(i), /^(Pressure Rounds|The Arms-Only Test)/.test(n[i - 1])]).toEqual([w, ["Ab Wheel Rollout", "Chest-Supported Row + Weighted Dip"], true]);
    });
    /* the card itself is the one it was: its log, its sets and its rest */
    const a = blk("tue", "G", sp(5, 3)), b = blk("tue", "G", sp(5, 5));
    expect(b).toBe(a);
    expect([b.items(sp(5, 5))[0].id, b.items(sp(5, 5))[0].s, b.rt, b.pair]).toEqual(["abwheel", "3 × 8–10", 60, undefined]);
  });
  it("the bike's cards keep their order and their place straight after the landmine rotation: nothing comes between them and it", () => {
    ALL.forEach((w) => { const L = letters("tue", sp(w, 5)); expect([w, L.slice(L.indexOf("J"), L.indexOf("G"))]).toEqual([w, [4, 8, 12].indexOf(w) >= 0 ? ["J", "H", "I", "Z"] : ["J", "H", "I"]]); });
  });
  it("of the cards that move in front of the same card, a late one goes in behind the rest", () => {
    const Z = { L: "Z" }, list = [{ L: "A" }, Z, { L: "B", goesBefore: () => "Z", late: 1 }, { L: "C", goesBefore: () => "Z" }, { L: "D", goesBefore: () => "Z" }];
    expect(sppOrder(list, {}).map((x) => x.L)).toEqual(["A", "C", "D", "B", "Z"]);
    expect(sppOrder([{ L: "A" }, Z, { L: "B", goesBefore: () => "Z", late: 1 }], {}).map((x) => x.L)).toEqual(["A", "B", "Z"]);
  });
  it("Thursday: the pause squat, the Nordics, then the shrug and the sit-up back to back, then the hip pair, which closes the session; the week before, the shrug after the deadlift and the sit-up last", () => {
    expect(names("thu", sp(5, 3)).slice(-6)).toEqual(["Trap Bar Deadlift", "Trap Bar Shrug", "Pause Squat", "Nordic Curls", "The Hip Pair", "Weighted Decline Sit-Up"]);
    ALL.forEach((w) => { const n = names("thu", sp(w, 5)); expect([w, n.slice(n.indexOf("Nordic Curls"))]).toEqual([w, ["Nordic Curls", "Trap Bar Shrug + Weighted Decline Sit-Up", "The Hip Pair"]]); });
    const rx = sp(5, 5), [sh, su] = blk("thu", "JS", rx).items(rx);
    /* the same exercises, sets, reps and logs as the two cards they were */
    const old = sp(5, 3), wasSh = blk("thu", "J", old).items(old)[0], wasSu = blk("thu", "DS", old).items(old)[0];
    expect([sh.id, sh.s, sh.cue, sh.sets, sh.reps]).toEqual([wasSh.id, wasSh.s, wasSh.cue, wasSh.sets, wasSh.reps]);
    expect([su.id, su.s, su.cue, su.sets, su.reps]).toEqual([wasSu.id, wasSu.s, wasSu.cue, wasSu.sets, wasSu.reps]);
    expect([sh.id, su.id, sh.rt, sh.rest, su.rt, su.rest]).toEqual(["s_tbshrug", "s_situp", 0, "straight into the sit-up", 75, "Rest 75 s"]);
    expect([blk("thu", "JS", rx).pair, vv(blk("thu", "JS", rx).rxLine, rx), blk("thu", "JS", rx).hard, blk("thu", "JS", rx).star]).toEqual([1, "back to back · 75 s after each pair", undefined, undefined]);
  });
  it("Saturday: the bench and pull-ups, the landmine rotation, then the lateral raise and the leg raise back to back, then the hip pair, which closes the session", () => {
    expect(names("sat", sp(5, 3)).slice(-5)).toEqual(["Bench Press, Touch and Go + Pull-Up", "Cable Lateral Raise", "The Hip Pair", "Landmine Rotation", "Hanging Leg Raise"]);
    ALL.forEach((w) => { const n = names("sat", sp(w, 5)); expect([w, n.slice(n.indexOf("Bench Press, Touch and Go + Pull-Up"))]).toEqual([w, ["Bench Press, Touch and Go + Pull-Up", "Landmine Rotation", "Cable Lateral Raise + Hanging Leg Raise", "The Hip Pair"]]); });
    const rx = sp(5, 5), old = sp(5, 3), [lr, hl] = blk("sat", "GL", rx).items(rx);
    const wasLr = blk("sat", "G", old).items(old)[0], wasHl = blk("sat", "HL", old).items(old)[0];
    expect([lr.id, lr.s, lr.cue, lr.sets, lr.reps]).toEqual([wasLr.id, wasLr.s, wasLr.cue, wasLr.sets, wasLr.reps]);
    expect([hl.id, hl.s, hl.cue, hl.sets, hl.reps]).toEqual([wasHl.id, wasHl.s, wasHl.cue, wasHl.sets, wasHl.reps]);
    expect([lr.id, hl.id, lr.rt, hl.rt, vv(blk("sat", "GL", rx).rxLine, rx)]).toEqual(["s_clat_sat", "hlr", 0, 60, "back to back · 60 s after each pair"]);
    /* the landmine rotation is the card it was */
    expect(blk("sat", "K", rx).items(rx)).toEqual(blk("sat", "K", old).items(old));
  });
  it("Monday is as it was: the ankle three ahead of the calf raise, the leg raises, the dead bug and the woodchop never last", () => {
    const strip = (L) => L.filter((x) => ["T", "TT", "TA"].indexOf(x) < 0);
    expect(strip(letters("mon", sp(5, 5)))).toEqual(strip(letters("mon", sp(5, 3))));
    const n = names("mon", sp(5, 5));
    expect(n.slice(n.indexOf("The Ankle Three"))).toEqual(["The Ankle Three", "Towel Calf Raise + Hanging Leg Raise", "Dead Bug + Cable Woodchop", "Chest-Supported Rear-Delt Raise"]);
  });
  it("Wednesday: the lateral raise back to back with the medicine-ball drops, the side neck raise with the woodchop; the same exercises, sets, reps and logs", () => {
    expect(names("wed", sp(5, 3)).slice(-4)).toEqual(["Dumbbell Lateral Raise", "Side Neck Raise + Medicine-Ball Drops", "Cable Woodchop", "The Nasal Run"]);
    ALL.forEach((w) => expect([w, names("wed", sp(w, 5)).slice(-4)]).toEqual([w, ["Reverse Pec-Deck + Cable Crunch", "Dumbbell Lateral Raise + Medicine-Ball Drops", "Side Neck Raise + Cable Woodchop", "The Nasal Run"]]));
    const rx = sp(5, 5), old = sp(5, 3);
    const [lr, dr] = blk("wed", "EM", rx).items(rx), [nk, wc] = blk("wed", "NW", rx).items(rx);
    const wasLr = blk("wed", "E", old).items(old)[0], [wasNk, wasDr] = blk("wed", "F", old).items(old), wasWc = blk("wed", "WC", old).items(old)[0];
    [[lr, wasLr], [dr, wasDr], [nk, wasNk], [wc, wasWc]].forEach(([is, was]) => expect([is.id, is.s, is.cue, is.k]).toEqual([was.id, was.s, was.cue, was.k]));
    expect([lr.id, dr.id, nk.id, wc.id]).toEqual(["s_dblat", "s_drops", "s_neckside", "s_chop_lo"]);
    expect([lr.rt, dr.rt, nk.rt, wc.rt]).toEqual([0, 45, 0, 45]);
    /* four sets of the lateral raise to the drops' three: its last stands alone, and the page says so; in the lighter weeks they're two and two */
    expect([lr.s.split(" × ")[0], dr.s.split(" × ")[0], vv(blk("wed", "EM", rx).rxLine, rx)]).toEqual(["4", "3", "back to back · 45 s after each pair · the lateral raise's last set on its own"]);
    const half = sp(4, 5);
    expect(blk("wed", "EM", half).items(half).map((x) => x.s.split(" × ")[0]).concat([vv(blk("wed", "EM", half).rxLine, half)])).toEqual(["2", "2", "back to back · 45 s after each pair"]);
    expect(vv(blk("wed", "NW", rx).rxLine, rx)).toBe("back to back · 45 s after each pair");
  });
  it("Sunday: the face pull back to back with the medicine-ball drops, which move up; three sets to two", () => {
    const n3 = names("sun", sp(5, 3)), n5 = names("sun", sp(5, 5));
    expect([n3.indexOf("Face Pull") >= 0, n3.indexOf("Medicine-Ball Drops") > n3.indexOf("Face Pull") + 1]).toEqual([true, true]);
    expect([n5.indexOf("Face Pull"), n5.indexOf("Medicine-Ball Drops"), n5[n5.indexOf("Cable Lateral Raise") + 1]]).toEqual([-1, -1, "Face Pull + Medicine-Ball Drops"]);
    const rx = sp(5, 5), old = sp(5, 3), [fp, dr] = blk("sun", "CM", rx).items(rx);
    const wasFp = blk("sun", "C", old).items(old)[0], wasDr = blk("sun", "M", old).items(old)[0];
    expect([fp.id, fp.s, fp.cue]).toEqual([wasFp.id, wasFp.s, wasFp.cue]);
    expect([dr.id, dr.cue, dr.s.split(" × ")[0], wasDr.s.split(" × ")[0]]).toEqual([wasDr.id, wasDr.cue, "2", "2"]);
    expect([fp.id, dr.id, fp.rt, dr.rt]).toEqual(["s_face", "s_drops_sun", 0, 60]);
    expect([fp.s.split(" × ")[0], vv(blk("sun", "CM", rx).rxLine, rx)]).toEqual(["3", "back to back · 60 s after each pair · the face pull's last set on its own"]);
    const half = sp(4, 5);
    expect(blk("sun", "CM", half).items(half).map((x) => x.s.split(" × ")[0]).concat([vv(blk("sun", "CM", half).rxLine, half)])).toEqual(["2", "1", "back to back · 60 s after each pair · the face pull's last set on its own"]);
  });
  it("a pair is never a main lift, a jump, a throw, a sprint, a tendon card or the bike: the five new pairs are size work and abs, and none comes off on a red morning", () => {
    const NEW = [["wed", "EM"], ["wed", "NW"], ["thu", "JS"], ["sat", "GL"], ["sun", "CM"]];
    NEW.forEach(([d, L]) => { const b = sppSess(d).b.find((x) => x.L === L);
      expect([d, L, b.pair, b.since, b.hard, b.star, b.mainLift, b.eng, b.timer, b.red]).toEqual([d, L, 1, "2026-12-14", undefined, undefined, undefined, undefined, undefined, undefined]);
      expect([d, L, b.hide(sp(5, 3)), b.hide(sp(5, 4))]).toEqual([d, L, true, false]); });
    /* the only pairs that start that Monday, beside the forearm five's two tendon cards */
    expect(DAYS6.reduce((a, d) => a.concat(sppSess(d).b.filter((x) => x.since === "2026-12-14" && x.pair && !/Wrist|Lever/.test(vv(x.n, {}))).map((x) => d + ":" + x.L)), [])).toEqual(NEW.map((x) => x.join(":")));
  });
  it("no pair shares a working muscle: each half's muscles, written down, never overlap", () => {
    const MUSCLE = { s_dblat: ["side of the shoulder"], s_drops: ["abs"], s_neckside: ["neck"], s_chop_lo: ["sides of the waist", "hips"], s_tbshrug: ["traps", "grip"], s_situp: ["abs", "hip flexors"],
      s_clat_sat: ["side of the shoulder"], hlr: ["abs", "hip flexors", "grip"], s_face: ["back of the shoulder", "cuff"], s_drops_sun: ["abs"] };
    [["wed", "EM"], ["wed", "NW"], ["thu", "JS"], ["sat", "GL"], ["sun", "CM"]].forEach(([d, L]) => {
      const [a, b] = sppSess(d).b.find((x) => x.L === L).items(sp(5, 5));
      expect([d, L, !!MUSCLE[a.id], !!MUSCLE[b.id], MUSCLE[a.id].filter((m) => MUSCLE[b.id].indexOf(m) >= 0)]).toEqual([d, L, true, true, []]);
    });
  });
  it("no two cards on a page share a letter, in any week, before or after: a letter is a card's ticks and logs", () => {
    ALL.forEach((w) => [3, 4, 5, 9].forEach((tw) => DAYS6.forEach((d) => { const L = letters(d, sp(w, tw)); expect([w, tw, d, L.filter((x, i) => L.indexOf(x) !== i)]).toEqual([w, tw, d, []]); })));
  });
  it("the minutes: Wednesday 3 shorter, Thursday 1, Saturday 1 (its block a minute longer, its pair 2 shorter), Sunday 1; in the lighter weeks and test week 6, 2, 1 and 3; Monday and Tuesday the same", () => {
    /* the pairs' minutes against the cards they replace, the same week */
    const was = (d, Ls, rx) => Ls.reduce((a, L) => a + (Number(vv(sppSess(d).b.find((x) => x.L === L).m, rx)) || 0), 0);
    const full = sp(5, 5), half = sp(4, 5);
    expect([was("wed", ["E", "F", "WC"], full) - was("wed", ["EM", "NW"], full), was("thu", ["J", "DS"], full) - was("thu", ["JS"], full), was("sat", ["G", "HL"], full) - was("sat", ["GL"], full), was("sun", ["C", "M"], full) - was("sun", ["CM"], full)]).toEqual([3, 1, 2, 1]);
    expect([was("wed", ["E", "F", "WC"], half) - was("wed", ["EM", "NW"], half), was("thu", ["J", "DS"], half) - was("thu", ["JS"], half), was("sat", ["G", "HL"], half) - was("sat", ["GL"], half), was("sun", ["C", "M"], half) - was("sun", ["CM"], half)]).toEqual([6, 2, 2, 3]);
    /* each morning, in the size block, as the document's table has it */
    expect(DAYS6.map((d) => sppSess(d).m(sp(1, 5, { mw: 6 })))).toEqual([84, 90, 89, 95, 130, 119]);
    expect(DAYS6.map((d) => sppSess(d).m(sp(1, 3, { mw: 6 })) - sppSess(d).m(sp(1, 5, { mw: 6 })))).toEqual([-9, 0, -6, 3, -8, -16]);
    const row = (day, t) => new RegExp("\\| " + day + " \\|[^\\n]*\\| ~" + t + " min");
    [["Monday", 84], ["Tuesday", 90], ["Wednesday", 89], ["Thursday", 95], ["Saturday", 130], ["Sunday", 119]].forEach(([day, t]) => expect([day, row(day, t).test(sppMd.slice(sppMd.indexOf("### Each morning from Monday 14 December")))]).toEqual([day, true]));
  });
  it("each day's title says the order it runs in", () => {
    const t = (d) => sppSess(d).tn;
    expect(t("mon")).toMatch(/Bulgarian split squats, the ankle three, calves and leg raises, the dead bug and woodchop, then the rear delts$/);
    expect(t("tue")).toMatch(/the landmine press and landmine rotations, then the bursts and the pressure rounds, then the ab wheel, rows and dips$/);
    expect(t("wed")).toMatch(/rear delts and cable crunches, lateral raises and medicine-ball drops, the neck and the woodchop, then the nasal run$/);
    expect(t("thu")).toMatch(/the trap bar deadlift, the pause squat, Nordics, shrugs and the decline sit-up, then the hip pair$/);
    expect(t("sat")).toMatch(/then bench and pull-ups for size, landmine rotations, lateral raises and leg raises, then the hip pair$/);
    expect(t("sun")).toMatch(/then shoulders and medicine-ball drops, traps and cable crunches, the neck, arms and calves, and the side bend/);
  });
});

describe("the documents", () => {
  it("Optimal 8 · Move: primal movement's section, the evenings at the app's minutes, the home pushes at the app's minutes, three sessions a week on the tendon map, the field check put right", () => {
    expect(moveMd).toMatch(/^## PRIMAL MOVEMENT · FROM MONDAY 14 DECEMBER$/m);
    expect(moveMd).toMatch(/\| Monday, Tuesday, Thursday, Friday, Saturday \| \*\*PRIMAL PRACTICE\*\*, then \*\*RANGE\*\* \| 10, then 17 \|/);
    expect(moveMd).toMatch(/\| Wednesday \| \*\*PRIMAL FLOW A\*\* · the hips and the floor · in Session A's place \| 34 \|/);
    expect(moveMd).toMatch(/\| Sunday \| \*\*PRIMAL FLOW B\*\* · the shoulders and the spine · in Session B's place \| 30 \|/);
    expect([ROUTINE_MINS.primal, ROUTINE_MINS.primalRange, ROUTINE_MINS.flowA, ROUTINE_MINS.flowB]).toEqual([10, 17, 34, 30]);
    expect(moveMd).toMatch(/^### THE HOME PUSHES · from Monday 14 December · every area's third session of the week$/m);
    expect(moveMd).toMatch(/\*\*The shoulder pushes\*\* — about 9 minutes/);
    expect(moveMd).toMatch(/\*\*The calf and knee pushes\*\* — about 10 minutes/);
    expect(moveMd).toMatch(/\*\*The ankle pushes\*\* — about 10 minutes/);
    expect(moveMd).toMatch(/\*\*The forearm pushes\*\* — about 14 minutes/);
    expect(moveMd).toMatch(/\*\*The hip pair at home\*\* — about 5 minutes/);
    expect(moveMd).toMatch(/About 48 minutes a week\./);
    expect((moveMd.match(/\| 3 times a week/g) || []).length).toBe(14);
    ["Achilles", "Knee", "Outside of the ankle", "Inside of the ankle and the arch", "Shin", "Groin", "Outer hip", "Shoulder, back of the cuff", "Shoulder, front of the cuff", "Shoulder, top of the cuff",
      "Outside of the elbow", "Inside of the elbow", "Both sides of the wrist", "Forearm turners"].forEach((t) => expect([t, new RegExp("\\| \\*\\*" + t + "\\*\\* \\|[^\\n]*\\| 3 times a week").test(moveMd)]).toEqual([t, true]));
    expect(moveMd).toMatch(/I called it the low end of the range when the system was written; it was below the range\./);
    expect(moveMd).toMatch(/\| Ido Portal, GMB, Animal Flow \| Movement practice: crawls, switches and flows on the floor \| Two small trials of this kind of training/);
    expect(moveMd).not.toMatch(/\| Ido Portal, GMB, Animal Flow \| Movement practice, floor work \| No trials \|/);
    ["Buxton J.D. et al.", "Matthews M.J. et al.", "Radovanovic G. et al."].forEach((a) => expect([a, moveMd.includes("- " + a)]).toEqual([a, true]));
  });
  it("Optimal 8 · Move's week for the evenings is the app's: each program's home pushes on the evenings the app runs them", () => {
    const sec = moveMd.slice(moveMd.indexOf("### THE HOME PUSHES · from Monday 14 December"));
    expect(sec).toMatch(/\| Monday \| — \| The hip pair at home \| 5 \|/);
    expect(sec).toMatch(/\| Tuesday \| The shoulder pushes · the hip pair at home \| The shoulder pushes \| 9 · 5 \|/);
    expect(sec).toMatch(/\| Wednesday \| The calf and knee pushes \| — \| 10 \|/);
    expect(sec).toMatch(/\| Thursday \| The ankle pushes \| The calf and knee pushes · the ankle pushes \| 10 · 10 \|/);
    expect(sec).toMatch(/\| Friday \| The forearm pushes \| — \| 14 \|/);
    expect(sec).toMatch(/\| Saturday \| — \| The forearm pushes \| 14 \|/);
  });
  it("Strength, Power and Physique: its own section with the five pairs, the rule for a pair and each morning's running order; Prep's and the camp's pages say what changes for them; the guide says it in a paragraph each", () => {
    expect(sppMd).toMatch(/^## PRIMAL MOVEMENT, THE THIRD TENDON SESSION AND THE PAIRS — FROM MONDAY 14 DECEMBER$/m);
    ["1. **Wednesday · Dumbbell lateral raise + medicine-ball drops**", "2. **Wednesday · Side neck raise + cable woodchop**", "3. **Thursday · Trap bar shrug + weighted decline sit-up**",
      "4. **Saturday · Cable lateral raise + hanging leg raise**", "5. **Sunday · Face pull + medicine-ball drops**"].forEach((x) => expect([x, sppMd.includes(x)]).toEqual([x, true]));
    expect(sppMd).toMatch(/A pair is two exercises that share no working muscle, done back to back, each in the other's rest, with one rest after the two\./);
    expect(sppMd).toMatch(/\*\*Never paired:\*\* the main lifts, the jumps, throws and sprints, where the bar's speed is the point; the tendon cards; the bike and the runs\./);
    expect(sppMd).toMatch(/- Superset Versus Traditional Resistance Training Prescriptions[^\n]*Zhang et al\., Sports Medicine, 2025/);
    [prepMd, campMd].forEach((md) => {
      expect(md).toMatch(/\*\*From Monday 14 December, primal movement, and a third tendon session at home\*\*/);
      expect(md).toMatch(/\| Monday \| Crawl, crab and squat:[^\n]*\| The hip pair at home, then the primal practice and RANGE \|/);
      expect(md).toMatch(/About 48 minutes a week at home: Monday 5, Tuesday 9, Thursday 20, Saturday 14\./);
    });
    expect(guideMd).toMatch(/\*\*Primal movement\*\*, from Monday 14 December:/);
    expect(guideMd).toMatch(/\*\*The home pushes\*\*, from Monday 14 December:/);
    expect(guideMd).toMatch(/\*\*The abs and the pairs in Strength, Power and Physique\*\*, from Monday 14 December:/);
  });
  it("the routines' document: each new routine under its own heading, its minutes in it", () => {
    ["## PRIMAL PRACTICE · five evenings a week · about 10 minutes · Optimal 8 · Move", "## RANGE FROM 14 DECEMBER · five evenings a week · about 17 minutes · Optimal 8 · Move",
      "## PRIMAL FLOW A · Wednesday evening · about 34 minutes · Optimal 8 · Move", "## PRIMAL FLOW B · Sunday evening · about 30 minutes · Optimal 8 · Move",
      "## THE HOME PUSHES — SHOULDER · one evening a week · about 9 minutes · Optimal 8 · Move", "## THE HOME PUSHES — CALF AND KNEE · one evening a week · about 10 minutes · Optimal 8 · Move",
      "## THE HOME PUSHES — ANKLE · one evening a week · about 10 minutes · Optimal 8 · Move", "## THE HOME PUSHES — FOREARM · one evening a week · about 14 minutes · Optimal 8 · Move",
      "## THE HIP PAIR AT HOME · one evening a week · about 5 minutes · Optimal 8 · Move"].forEach((h) => expect([h, homeMd.includes("\n" + h + "\n")]).toEqual([h, true]));
  });
});

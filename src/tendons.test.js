import { describe, it, expect } from "vitest";
import sppMd from "../optimal-8-strength-power-physique.md?raw";
import moveMd from "../optimal-8-move.md?raw";
import libMd from "../exercise-library.md?raw";
import { SYSTEM_SINCE, sysWeek, sysOn, sysStyle, sysNumbers, sysEffort, lowerTendons, ankleThree, shoulderThree, forearmFive, SYSTEM_EXERCISES, SYSTEM_NUMBERS } from "./tendons.js";
import { tendonWeekOf, moveWeekOf, MOVE_SINCE, isMoveTestWeek } from "./move.js";
import { sppRx, sppAudit, sppCards, sppSess, lowerPushes } from "./spp.js";
import { prepRx, prepSess } from "./prep.js";
import { withMove } from "./movex.js";
import { libFor } from "./library.js";
import { sessionCatalog } from "./App.jsx";

/* ================================================================
   THE TENDON SYSTEM · from Monday 14 December 2026 — brief 44.
   Every tendon the main lifts don't already load heavily, with weights
   and cables logged in kg: the lower tendons and the ankle three on
   Monday and Saturday, the forearm five on Wednesday and Sunday, the
   shoulder three on Thursday (in the lower pushes' place) and Sunday;
   in Prep and the camp, Tuesday and Saturday, Monday and Thursday,
   Thursday and Sunday. Slow lifts and holds, four weeks each, in turn.
   The transition and the camp's final week keep their pushes; the
   evenings lose the upper pushes. From the same Monday (brief 47,
   src/primal.test.js) the day's ab exercise moves up on Tuesday,
   Thursday and Saturday and five pairs go in; nothing else on any day
   changes.
   ================================================================ */
const vv = (x, rx) => (typeof x === "function" ? x(rx) : x);
/* the same SPP week before the system (tendon week 3) and in it (tendon week 4 on) */
const sp = (w, tw, o) => sppAudit(Object.assign({}, sppRx(w), { w, kw: w, spp: 1, mon: "2026-12-14", mw: tw + 2, tw, eb: 1, au: 1, fit: 1, sw: 1 }, o));
const names = (d, rx) => sppCards(d, rx).map((b) => vv(b.n, rx));
const letters = (d, rx) => sppCards(d, rx).map((b) => b.L);
const mins = (d, rx) => sppCards(d, rx).reduce((a, b) => a + (Number(vv(b.m, rx)) || 0) + (Number(b.tr) || 0), 0);
const blk = (d, L, rx) => sppCards(d, rx).find((b) => b.L === L);
const items = (d, L, rx) => blk(d, L, rx).items(rx);
const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], DAYS6 = ["mon", "tue", "wed", "thu", "sat", "sun"];
const NEW = ["TT", "TA", "TS", "FW", "FX", "FL", "FF"];

describe("when it runs", () => {
  it("from Monday 14 December, the tendon work's week 4: its week 1 there, none before", () => {
    expect(SYSTEM_SINCE).toBe("2026-12-14");
    expect(tendonWeekOf("2026-12-14")).toBe(4);
    expect([0, 1, 2, 3, 4, 5, 12].map(sysWeek)).toEqual([0, 0, 0, 0, 1, 2, 9]);
    expect([sysOn({ tw: 3 }), sysOn({ tw: 4 }), sysOn({}), sysOn(null)]).toEqual([false, true, false, false]);
  });
  it("slow lifts for four weeks, then holds for four, in turn", () => {
    expect([3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 16, 20].map(sysStyle)).toEqual([null, "lifts", "lifts", "lifts", "lifts", "holds", "holds", "holds", "holds", "lifts", "lifts", "holds", "lifts"]);
  });
  it("the new areas' numbers in MOVE's test weeks from its second, 11 January: never the system's first week", () => {
    expect(moveWeekOf("2026-12-14", MOVE_SINCE)).toBe(5);
    expect(isMoveTestWeek(5)).toBe(true);
    expect(sysNumbers({ mw: 5, tw: 4 })).toBe(false);
    expect(moveWeekOf("2027-01-11", MOVE_SINCE)).toBe(9);
    expect([sysNumbers({ mw: 9, tw: 8 }), sysNumbers({ mw: 10, tw: 9 }), sysNumbers({ mw: 13, tw: 12 })]).toEqual([true, false, true]);
  });
  it("how hard, on every card: eased in for each style's first two weeks, then heavy; a red morning at half weight; the gate at 7 out of 10 or four left", () => {
    expect([4, 5, 6].map((tw) => sysEffort({ tw }))).toEqual(["four left in you, the first two weeks", "four left in you, the first two weeks", "two left in you"]);
    expect([8, 9, 10].map((tw) => sysEffort({ tw }))).toEqual(["8 out of 10, the first two weeks", "8 out of 10, the first two weeks", "the heaviest you can hold steady"]);
    /* the second time round, no easing */
    expect([12, 16].map((tw) => sysEffort({ tw }))).toEqual(["two left in you", "the heaviest you can hold steady"]);
    expect(sysEffort({ tw: 10 }, { red: 1 }, 1)).toBe("half your usual weight, a red morning");
    expect([sysEffort({ tw: 10 }, {}, 1), sysEffort({ tw: 6 }, {}, 1)]).toEqual(["7 out of 10, the tendon gate", "four left in you, the tendon gate"]);
  });
});

describe("Strength, Power and Physique: where it goes", () => {
  it("before 14 December every page is as it was: none of the new cards", () => {
    ALL.forEach((w) => DAYS6.forEach((d) => expect([w, d, letters(d, sp(w, 3)).filter((L) => NEW.indexOf(L) >= 0)]).toEqual([w, d, []])));
  });
  it("Monday: the lower tendons in the lower pushes' place, the ankle three after the split squat", () => {
    const a = letters("mon", sp(5, 3)), b = letters("mon", sp(5, 4));
    expect(a.slice(0, 4)).toEqual(["A", "K", "T", "C"]);
    expect(b.slice(0, 7)).toEqual(["A", "K", "TT", "C", "D", "E", "TA"]);
    expect(b.filter((L) => L !== "TT" && L !== "TA")).toEqual(a.filter((L) => L !== "T"));
  });
  it("Wednesday: the forearm five first, after the movement block; from the same Monday the lateral raise pairs with the drops and the neck raise with the woodchop", () => {
    const a = letters("wed", sp(5, 3)), b = letters("wed", sp(5, 4));
    expect(b.slice(0, 4)).toEqual(["A", "FW", "FL", "FF"]);
    expect(a).toEqual(["A", "B", "C", "D", "E", "F", "WC", "R"]);
    expect(b.filter((L) => ["FW", "FL", "FF"].indexOf(L) < 0)).toEqual(["A", "B", "C", "D", "EM", "NW", "R"]);
  });
  it("Thursday: the shoulder three in the lower pushes' place; the hip pair stays, and from the same Monday closes the session behind the shrug and sit-up pair", () => {
    const a = letters("thu", sp(5, 3)), b = letters("thu", sp(5, 4));
    expect(b.indexOf("TS")).toBe(a.indexOf("T"));
    expect(a).toEqual(["A", "B", "E", "F", "SC", "T", "G", "J", "H", "I", "K", "DS"]);
    expect(b).toEqual(["A", "B", "E", "F", "SC", "TS", "G", "H", "I", "JS", "K"]);
    expect(b).toContain("K");
    expect(names("thu", sp(5, 4))).toContain("The Hip Pair");
  });
  it("Saturday: the lower tendons, the knee bent, then the ankle three, in the lower pushes' place", () => {
    const a = letters("sat", sp(5, 3)), b = letters("sat", sp(5, 4));
    expect(b.slice(b.indexOf("TT"), b.indexOf("TT") + 2)).toEqual(["TT", "TA"]);
    expect(b.indexOf("TT")).toBe(a.indexOf("T"));
    /* from the same Monday: the landmine rotation, the lateral raise and leg raise back to back, then the hip pair */
    expect(a).toEqual(["SW", "FS", "A", "T", "B", "C", "D", "H", "E", "G", "J", "K", "HL"]);
    expect(b).toEqual(["SW", "FS", "A", "TT", "TA", "B", "C", "D", "H", "E", "K", "GL", "J"]);
    expect(items("sat", "TT", sp(5, 4))[0].n).toBe("Single-leg seated calf raise, slow");
  });
  it("Sunday: the shoulder three and the forearm five after the movement block; Tuesday has no tendon cards; from the same Monday Sunday's drops pair with the face pull and Tuesday's ab wheel goes ahead of the rows and dips", () => {
    const a = letters("sun", sp(5, 3)), b = letters("sun", sp(5, 4));
    expect(b.slice(0, 5)).toEqual(["A", "TS", "FW", "FL", "FF"]);
    expect(a).toEqual(["A", "B", "C", "DK", "M", "N", "EP", "F", "G", "J", "HS", "R", "I"]);
    expect(b.filter((L) => ["TS", "FW", "FL", "FF"].indexOf(L) < 0)).toEqual(["A", "B", "CM", "DK", "N", "EP", "F", "G", "J", "HS", "R", "I"]);
    expect(letters("tue", sp(5, 3))).toEqual(["A", "K", "C", "D", "J", "H", "I", "E", "G"]);
    expect(letters("tue", sp(5, 4))).toEqual(["A", "K", "C", "D", "J", "H", "I", "G", "E"]);
    /* Monday: the tendon cards, and nothing else moves */
    expect(letters("mon", sp(5, 3))).toEqual(["A", "K", "T", "C", "D", "E", "G", "AB", "Q"]);
    expect(letters("mon", sp(5, 4))).toEqual(["A", "K", "TT", "C", "D", "E", "TA", "G", "AB", "Q"]);
  });
  it("the minutes, every week of the twelve: the tendon cards make Monday 9 more, Wednesday 9, Thursday 2 less, Saturday 9, Sunday 17, Tuesday the same; the pairs and Saturday's block, from the same Monday, take 3 off Wednesday and 1 each off Thursday, Saturday and Sunday", () => {
    /* the tendon cards' own minutes [9, 0, 9, −2, 9, 17], less the pairs' [0, 0, 3, 1, 1, 1]; in the lighter weeks and test week the pairs take 6, 2, 1 and 3 */
    ALL.forEach((w) => expect([w, DAYS6.map((d) => mins(d, sp(w, 6)) - mins(d, sp(w, 3)))]).toEqual([w, [4, 8, 12].indexOf(w) >= 0 ? [9, 0, 3, -4, 8, 14] : [9, 0, 6, -3, 8, 16]]));
    /* brief 50: in the hold blocks the ankle, shoulder and forearm cards have five sets: 6 more on Monday, Wednesday and Saturday, 5 on Thursday, 11 on Sunday */
    ALL.forEach((w) => expect([w, DAYS6.map((d) => mins(d, sp(w, 10)) - mins(d, sp(w, 6)))]).toEqual([w, [6, 0, 6, 5, 6, 11]]));
    /* a test week's wrist extension number takes 2 more on Wednesday; in a hold block, with five sets on Wednesday's cards, 8 more again */
    expect(mins("wed", sp(5, 6, { mw: 9 })) - mins("wed", sp(5, 3, { mw: 9 }))).toBe(8);
    expect(mins("wed", sp(5, 8, { mw: 9 })) - mins("wed", sp(5, 3, { mw: 9 }))).toBe(14);
  });
  it("every card of every style: a weight and reps to log, a plain cue, its own id per style; the legs five sets, the rest three in the slow lifts and five in the holds", () => {
    [5, 9].forEach((tw) => { const rx = sp(5, tw, { mw: 6 }), st = sysStyle(tw), sfx = st === "holds" ? "_h" : "_l";
      const ids = [];
      ["mon", "wed", "thu", "sat", "sun"].forEach((d) => sppCards(d, rx).filter((b) => NEW.indexOf(b.L) >= 0).forEach((b) => b.items(rx).forEach((it) => {
        expect(it.k).toBe("wr");
        expect(it.id.endsWith(sfx)).toBe(true);
        expect(it.cue.length).toBeGreaterThan(120);
        expect([b.L, st, it.sets]).toEqual([b.L, st, b.L === "TT" || st === "holds" ? 5 : 3]);
        expect(it.s).toMatch(new RegExp("^" + it.sets + " × 4"));
        expect(it.reps).toMatch(/^4(\/(leg|foot|arm|way))?$/);
        expect(it.s).toMatch(st === "holds" ? /· 3-second holds ·/ : /· 3 s up, 3 s down ·/);
        expect(it.cue).toMatch(st === "holds" ? /hold (it|them) (there )?3 seconds|3 seconds, breathing out/ : /for 3 seconds|3 seconds (up|out|in|down)/);
        ids.push(d + ":" + it.id);
      })));
      expect(new Set(ids).size).toBe(ids.length);
    });
  });
  it("Monday's knee straight and Saturday's knee bent, in both styles", () => {
    expect(items("mon", "TT", sp(5, 5)).map((x) => x.n)).toEqual(["Single-leg calf raise, slow", "Single-leg leg extension, slow"]);
    expect(items("mon", "TT", sp(5, 9)).map((x) => x.n)).toEqual(["Single-leg calf hold", "Single-leg knee hold"]);
    expect(items("sat", "TT", sp(5, 9)).map((x) => x.n)).toEqual(["Single-leg seated calf hold", "Single-leg knee hold"]);
    expect(items("thu", "TS", sp(5, 9)).map((x) => x.n)).toEqual(["Cable turn-out hold", "Cable turn-in hold", "Thumbs-up raise hold"]);
    expect(items("mon", "TA", sp(5, 5)).map((x) => x.n)).toEqual(["Ankle turn-out, slow", "Ankle turn-in, slow", "Toe pull, slow"]);
    expect(blk("wed", "FW", sp(5, 9)).pair).toBe(1);
    expect(items("wed", "FW", sp(5, 9)).map((x) => x.n)).toEqual(["Wrist extension hold", "Wrist curl hold"]);
    expect(items("wed", "FL", sp(5, 5)).map((x) => x.n)).toEqual(["Thumb-side lever, slow", "Little-finger-side lever, slow"]);
    expect(items("sun", "FF", sp(5, 5)).map((x) => [x.n, x.reps])).toEqual([["Forearm turns, slow", "4/way"]]);
  });
});

describe("the numbers, the red morning and the gates", () => {
  it("MOVE's test week on 14 December: the leg extension's number in the knee's place, the new areas' not yet", () => {
    const rx = sp(5, 4, { mw: 5 });
    expect(items("mon", "TT", rx).map((x) => x.id)).toEqual(["s_t_calf_l", "s_tn_legext"]);
    expect(items("mon", "TA", rx).map((x) => x.id)).toEqual(["s_t_aout_l", "s_t_ain_l", "s_t_toe_l"]);
    expect(letters("wed", rx).filter((L) => L[0] === "F" && L.length === 2)).toEqual(["FW", "FL", "FF"]);
    expect(items("thu", "TS", rx)[0].id).toBe("s_t_ero_l");
  });
  it("from 11 January's: a number for every area on the first morning of its week, each side logged", () => {
    const rx = sp(5, 8, { mw: 9 });
    const tn = (d, L, i) => items(d, L, rx)[i];
    expect([tn("mon", "TT", 1).id, tn("mon", "TA", 0).id, tn("thu", "TS", 0).id]).toEqual(["s_tn_legext", "s_tn_aout", "s_tn_ero"]);
    expect(letters("wed", rx).filter((L) => L[0] === "F" && L.length === 2)).toEqual(["FX", "FL", "FF"]);
    expect(items("wed", "FX", rx).map((x) => x.id)).toEqual(["s_tn_wext", "s_t_wcurl_h"]);
    [tn("mon", "TT", 1), tn("mon", "TA", 0), tn("thu", "TS", 0), items("wed", "FX", rx)[0]].forEach((x) => {
      expect(x.k).toBe("out"); expect(x.fields).toHaveLength(2);
      expect(x.s).toMatch(/^5 sets each (leg|foot|arm|hand) · 2 warm-ups, then 3 heavy sets of 5 · 3 s up, 3 s down · a tendon number$/);
      expect(x.cue).toMatch(/Set 1, warm-up: 5 reps .* Set 2, warm-up: 3 reps .* Sets 3, 4 and 5, heavy: 5 reps each/);
    });
    /* the second morning of the area's week has no number */
    expect(items("sun", "TS", rx)[0].id).toBe("s_t_ero_h");
    expect(letters("sun", rx)).toContain("FW");
    expect(letters("sun", rx)).not.toContain("FX");
    expect(items("sat", "TA", rx)[0].id).toBe("s_t_aout_h");
  });
  it("a red morning swaps every card for its twin at half weight; the twin has no twin", () => {
    const rx = sp(5, 10);
    ["mon", "wed", "thu", "sat", "sun"].forEach((d) => sppCards(d, rx).filter((b) => NEW.indexOf(b.L) >= 0).forEach((b) => {
      expect(b.red).toBeTruthy(); expect(b.red.red).toBeUndefined();
      expect(vv(b.red.rxLine, rx)).toMatch(/half your usual weight, a red morning$/);
      expect(b.red.items(rx)[0].s).toMatch(/half your usual weight, a red morning$/);
      expect(vv(b.red.m, rx)).toBe(vv(b.m, rx));
    }));
  });
  it("the gates: Achilles or knee for the lower tendons, a shoulder for the shoulder three, an elbow or a wrist for the forearm five; the ankle three has none", () => {
    const g = (o) => sp(5, 10, o);
    expect(vv(blk("mon", "TT", g({ pushGate: 1 })).rxLine, g({ pushGate: 1 }))).toMatch(/7 out of 10, the tendon gate$/);
    expect(vv(blk("thu", "TS", g({ shGate: 1 })).rxLine, g({ shGate: 1 }))).toMatch(/7 out of 10, the tendon gate$/);
    expect(vv(blk("thu", "TS", g({ armGate: 1 })).rxLine, g({ armGate: 1 }))).toMatch(/the heaviest you can hold steady$/);
    ["FW", "FL", "FF"].forEach((L) => expect(vv(blk("sun", L, g({ armGate: 1 })).rxLine, g({ armGate: 1 }))).toMatch(/7 out of 10, the tendon gate$/));
    const all = g({ pushGate: 1, shGate: 1, armGate: 1 });
    expect(vv(blk("mon", "TA", all).rxLine, all)).toMatch(/the heaviest you can hold steady$/);
    expect(items("mon", "TA", all).map((x) => x.s.split(" · ").pop())).toEqual(["the heaviest you can hold steady", "the heaviest you can hold steady", "the heaviest you can hold steady"]);
  });
});

describe("the lower pushes: only the transition and the camp's final week keep them", () => {
  it("hidden from the system's week 1 in Strength, Power and Physique, Prep and the camp; the transition's and the final week's stay", () => {
    const rx = { tw: 10, mw: 12 };
    expect([lowerPushes("T").hide({ tw: 3 }), lowerPushes("T").hide(rx), lowerPushes("T", { mon: 1 }).hide(rx)]).toEqual([false, true, true]);
    expect([lowerPushes("LP", { trans: 1 }).hide(rx), lowerPushes("LP", { fw: 1 }).hide(rx)]).toEqual([false, false]);
    ["mon", "thu", "sat"].forEach((d) => expect(names(d, sp(5, 10))).not.toContain("The Lower Pushes"));
  });
});

describe("Prep and the camp", () => {
  const pr = (tw, o) => Object.assign({}, prepRx(5), { w: 5, kw: 5, prep: 1, mw: tw + 2, tw, au: 1 }, o);
  const page = (d, rx) => withMove("prep", d, prepSess(d)).b.filter((x) => x.L && !(x.hide && x.hide(rx)));
  const Ls = (d, rx) => page(d, rx).map((b) => b.L);
  const pm = (d, rx) => page(d, rx).reduce((a, b) => a + (Number(vv(b.m, rx)) || 0), 0);
  it("the lower tendons and the ankle three on Tuesday and Saturday, the forearm five on Monday and Thursday, the shoulder three on Thursday and Sunday", () => {
    const rx = pr(10);
    expect(Ls("mon", rx).slice(-3)).toEqual(["LFW", "LFL", "LFF"]);
    expect(Ls("tue", rx).slice(Ls("tue", rx).indexOf("C"), Ls("tue", rx).indexOf("C") + 3)).toEqual(["C", "LT", "LA"]);
    expect(Ls("thu", rx).slice(Ls("thu", rx).indexOf("C"), Ls("thu", rx).indexOf("C") + 5)).toEqual(["C", "LS", "LFW", "LFL", "LFF"]);
    expect(Ls("sat", rx).slice(Ls("sat", rx).indexOf("D"), Ls("sat", rx).indexOf("D") + 3)).toEqual(["D", "LT", "LA"]);
    expect(Ls("sun", rx).slice(Ls("sun", rx).indexOf("BX"), Ls("sun", rx).indexOf("BX") + 2)).toEqual(["BX", "LS"]);
    expect(Ls("wed", rx)).toEqual(Ls("wed", pr(3)));
    ["tue", "thu", "sat"].forEach((d) => expect(Ls(d, rx)).not.toContain("LP"));
    expect(page("sat", rx).find((b) => b.L === "LT").items(rx)[0].n).toBe("Single-leg seated calf hold");
  });
  it("before 14 December, as it was; the minutes after: Monday 9 more, Tuesday 9, Wednesday the same, Thursday 7, Saturday 9, Sunday 8", () => {
    DAYS6.forEach((d) => expect(Ls(d, pr(3)).filter((L) => /^L[TASF]/.test(L))).toEqual([]));
    expect(DAYS6.map((d) => pm(d, pr(6)) - pm(d, pr(3)))).toEqual([9, 9, 0, 7, 9, 8]);
    /* brief 50: the hold blocks' five sets, Monday 6, Tuesday 6, Thursday 11, Saturday 6, Sunday 5 */
    expect(DAYS6.map((d) => pm(d, pr(10)) - pm(d, pr(6)))).toEqual([6, 6, 0, 11, 6, 5]);
  });
  it("the numbers on the area's first morning: Tuesday's legs and ankles, Monday's wrists, Thursday's shoulders", () => {
    const rx = pr(8, { mw: 9 });
    expect(page("tue", rx).find((b) => b.L === "LT").items(rx).map((x) => x.id)).toEqual(["s_t_calf_h", "s_tn_legext"]);
    expect(page("tue", rx).find((b) => b.L === "LA").items(rx)[0].id).toBe("s_tn_aout");
    expect(Ls("mon", rx)).toContain("LFX");
    expect(page("thu", rx).find((b) => b.L === "LS").items(rx)[0].id).toBe("s_tn_ero");
    expect(Ls("thu", rx)).toContain("LFW");
    expect(Ls("thu", rx)).not.toContain("LFX");
    expect(page("sun", rx).find((b) => b.L === "LS").items(rx)[0].id).toBe("s_t_ero_h");
  });
  it("the camp the same; the transition untouched", () => {
    expect(withMove("camp", "tue", { b: [{ L: "C", n: "x" }] }).b.map((b) => b.L)).toEqual(["C", "LP", "LT", "LA"]);
    ["mon", "thu", "sat"].forEach((d) => expect(withMove("trans", d, { b: [{ L: "A", n: "x" }] }).b.map((b) => b.L)).toEqual(["A", "LP"]));
  });
});

describe("the library and the documents", () => {
  it("every exercise in both styles, and every number, has its own entry in THE TENDON SYSTEM", () => {
    const sec = libMd.slice(libMd.indexOf("## THE TENDON SYSTEM"));
    SYSTEM_EXERCISES.forEach((x) => [x.hold, x.lift].forEach((n) => {
      const e = libFor(n); expect([n, !!e]).toEqual([n, true]);
      expect(e).toHaveLength(1); expect(sec).toContain("**" + e[0].n + "**");
      expect(e[0].text).toMatch(/The hold:/); expect(e[0].text).toMatch(/The slow lift:/);
    }));
    SYSTEM_NUMBERS.forEach((n) => expect([n, (libFor(n) || []).length]).toEqual([n, 1]));
  });
  it("the catalog's every card names a library entry", () => {
    const CAT = sessionCatalog(["spp"]).filter((c) => c.set === "spp");
    const sys = CAT.filter((c) => /hold|slow|heaviest 5|Lever|Wrist|Forearm/.test(c.n));
    expect(sys.length).toBeGreaterThan(50);
    sys.forEach((c) => expect([c.n, !!c.lib]).toEqual([c.n, true]));
  });
  it("the documents say it", () => {
    expect(sppMd).toMatch(/\*\*The tendon system from Monday 14 December\.\*\*/);
    expect(moveMd).toMatch(/## THE TENDON WORK/);
    expect(moveMd).toMatch(/### THE TENDON SYSTEM · from Monday 14 December/);
    ["The Lower Tendons", "The Ankle Three", "The Shoulder Three", "The Forearm Five"].forEach((n) => expect(moveMd).toContain(n));
  });
});

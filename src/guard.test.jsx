import { describe, it, expect } from "vitest";
import { cardsOn, timerSteps } from "./App.jsx";
import { buildSeason } from "./builder.js";
import { offToday, guardOf, cutWords, GUARD_SINCE } from "./guard.js";
import { easedKg, lastSession } from "./metrics.js";
import { soundPoints, targetFor, profileFault, ballisticFault, ballisticPct, peakPower, compareProfile, verdictFor, BALLISTIC_DEFAULT } from "./velocity.js";

/* THE GUARD: what comes off on a sore tendon, a sore hamstring and a red morning. Every date and number is made up. */
const val = (x, rx) => (typeof x === "function" ? x(rx) : x);
const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const IN = { booked: false, classic: false, spp: true, fight: null, rounds: 6, mins: 2, rest: 60, weighIn: "before", fitness: "low", emphasis: "durability" };
const season = (from, o) => buildSeason({ plans: [{ from, made: from, inputs: Object.assign({}, IN, o) }], today: from });
const SEASONS = {
  spp: season("2027-01-04"),
  camp: season("2027-01-11", { booked: true, fight: "2027-03-20" }),
  prep: season("2027-01-04", { spp: false }),
};
const rowsOf = (s) => SEASONS[s].rows.filter((r) => (s === "camp" ? ["camp", "pre", "transition"] : [s]).includes(r.program));
/* every Sunday of the season scored the same, so every week but the first follows a sore one */
const scored = (s, id, w) => { const log = {}; s.rows.forEach((r) => ["wr_", "cwr_"].forEach((p) => { log["m" + r.mac + "w" + r.kw + "-sun-" + p + id] = { w: String(w) }; })); return log; };
/* every word a card can show or call out */
const words = (cards, rx) => { const out = []; const put = (x) => { const t = val(x, rx); if (t) out.push(typeof t === "string" ? t : JSON.stringify(t)); };
  cards.forEach((c) => { put(c.n); put(c.pres); put(c.rest);
    (c.list || []).forEach((x) => put(x.n + " · " + x.s)); (c.parts || []).forEach((x) => put(x.n)); (c.subs || []).forEach((x) => put(x.n + " · " + x.pres));
    (c.checks || []).concat(c.outs || []).forEach((x) => put(x.n)); if (c.item) { put(c.item.n); put(c.item.also); put(c.item.restT); }
    if (c.timer) { put(c.timer.title); ((c.timer.opt && c.timer.opt.items) || []).forEach(put); } });
  return out; };
const JUMP = /\bjump|\bhop|\bbound|a-skip|drop landing|band-assisted/i, SPRINT = /(?<!bike )sprint|build-up|\d+ ?m @|shuttle|sled/i,
  THROW = /\bthrow|chest pass|slam|landmine punch|bike sprint/i, TEST = /heaviest 5|profile|at (four|five) loads|top triple|jump check|\btest\b|for distance|best of three/i,
  LEG = /(squat|trap bar).*(top triple|loads)|(ankle|calf|leg extension).*heaviest/i, BIG = /(squat|trap bar).*(top triple|loads)/i;
const FINE = /medicine-ball drops|no jumps or sprints|no build-ups/i;
const left = (name, o, res) => { const bad = [];
  rowsOf(name).forEach((r, i) => DAYS.forEach((d) => { const { rx, cards } = cardsOn(SEASONS[name], r, d, o);
    if (o.log && !rx.noImpact && !rx.noSprint) return;
    words(cards, rx).forEach((w) => { if (!FINE.test(w) && res.some((re) => re.test(w))) bad.push(name + " wk" + (i + 1) + " " + d + ": " + w); }); }));
  return bad; };

describe("nothing prohibited is left on any card, in any week", () => {
  ["spp", "camp", "prep"].forEach((name) => {
    it(name + ": a sore Achilles or knee", () => { ["ach", "kn"].forEach((id) => expect(left(name, { log: scored(SEASONS[name], id, 3) }, [JUMP, SPRINT, LEG])).toEqual([])); });
    it(name + ": a sore hamstring", () => { expect(left(name, { log: scored(SEASONS[name], "ham", 3) }, [SPRINT, BIG])).toEqual([]); });
    it(name + ": a red morning, alone and with a sore Achilles", () => {
      expect(left(name, { ready: "R" }, [JUMP, SPRINT, THROW, TEST])).toEqual([]);
      expect(left(name, { ready: "R", log: scored(SEASONS[name], "ach", 5) }, [JUMP, SPRINT, THROW, TEST])).toEqual([]); });
  });
  it("the check itself finds them on an ordinary day, so an empty list means something", () => {
    const all = [JUMP, SPRINT, THROW, TEST].map((re) => ["spp", "camp", "prep"].map((n) => left(n, {}, [re]).length));
    all.forEach((x) => x.forEach((n) => expect(n).toBeGreaterThan(20)));
  });
  it("a score of 2 takes nothing off", () => {
    const log = scored(SEASONS.spp, "ach", 2);
    rowsOf("spp").slice(0, 12).forEach((r) => DAYS.forEach((d) => { const a = cardsOn(SEASONS.spp, r, d, {}), b = cardsOn(SEASONS.spp, r, d, { log });
      expect(words(b.cards, b.rx)).toEqual(words(a.cards, a.rx)); expect(b.note).toBe(""); }));
  });
});

describe("the training that's safe stays", () => {
  const r = (n) => rowsOf("spp")[n - 1], names = (n, d, o) => cardsOn(SEASONS.spp, r(n), d, o).cards.map((c) => c.n);
  const sore = { log: scored(SEASONS.spp, "ach", 4) }, ham = { log: scored(SEASONS.spp, "ham", 4) };
  it("the heavy lifts, the bench's throws and the tendon work run in a sore-Achilles week, and the jumps after the lifts don't", () => {
    expect(names(10, "mon", sore)).toContain("Back Squat"); expect(names(10, "thu", sore)).toContain("Trap Bar Deadlift");
    const squat = cardsOn(SEASONS.spp, r(10), "mon", sore), card = squat.cards.find((c) => c.n === "Back Squat");
    expect([card.item.also, card.rest, val(card.rt, squat.rx)]).toEqual([null, "Rest 3:00", 180]);
    const plain = cardsOn(SEASONS.spp, r(10), "mon", {}).cards.find((c) => c.n === "Back Squat");
    expect([card.item.sets, card.item.reps, card.item.pct]).toEqual([plain.item.sets, plain.item.reps, plain.item.pct]);
    const bench = cardsOn(SEASONS.spp, r(10), "tue", sore).cards, was = cardsOn(SEASONS.spp, r(10), "tue", {}).cards;
    expect(bench.map((c) => c.pres)).toEqual(was.map((c) => c.pres));
  });
  it("the easy runs and the 4 × 4 are ridden, for the same minutes, and a ride isn't filed with the runs", () => {
    const run = (o) => cardsOn(SEASONS.spp, r(6), "wed", o).cards.slice(-1)[0];
    expect([run({}).n, run({}).outs[0].id]).toEqual(["The Nasal Run", "s_run"]);
    expect([run(sore).n, run(sore).outs[0].id, run(sore).timer.opt.min]).toEqual(["The Easy Ride", "s_ride", run({}).timer.opt.min]);
    const hard = cardsOn(SEASONS.spp, r(6), "sat", sore).cards.find((c) => /Intervals/.test(c.n));
    expect(hard.pres).toMatch(/^On the bike/);
    expect(cardsOn(SEASONS.spp, r(6), "sat", {}).cards.find((c) => /Intervals/.test(c.n)).pres).toMatch(/^On the treadmill/);
  });
  it("a hamstring takes the sprints and leaves the jumps; the note says which, and only on a day it changes", () => {
    expect(names(6, "thu", ham)).toContain("Trap Bar Jump"); expect(names(6, "thu", ham)).not.toContain("Heavy Sled Sprint");
    const note = (d, o) => cardsOn(SEASONS.spp, r(6), d, o).note;
    expect(note("thu", ham)).toMatch(/^Hamstring at 3 or more/); expect(note("tue", ham)).toBe("");
    expect(note("mon", sore)).toMatch(/no jumps, no sprints and no leg tests/); expect(note("thu", {})).toBe("");
  });
  it("a red morning in a test week does the usual sets in the heaviest five's place, at half weight", () => {
    const wk = rowsOf("spp").slice(0, 12).find((x) => cardsOn(SEASONS.spp, x, "wed", {}).cards.some((c) => /heaviest 5/i.test(c.n)));
    const red = cardsOn(SEASONS.spp, wk, "wed", { ready: "R" }).cards.find((c) => /^Wrist Extension/.test(c.n));
    expect(red.n).toBe("Wrist Extension + Wrist Curl"); expect(red.pres).toMatch(/half your usual weight/); expect(red.subs.length).toBe(2);
  });
  it("every red day but the rest day still has work on it", () => {
    ["spp", "camp", "prep"].forEach((n) => rowsOf(n).filter((x) => x.program === n).slice(0, 12).forEach((x) => DAYS.forEach((d) => {
      const g = cardsOn(SEASONS[n], x, d, {}), y = cardsOn(SEASONS[n], x, d, { ready: "R" });
      if (g.cards.length > 3) expect([n, d, y.cards.length > 0]).toEqual([n, d, true]); }))); });
  it("no card is left naming a circuit, a pair or a new max it no longer has", () => {
    const log = scored(SEASONS.camp, "kn", 4);
    ["wed", "sat"].forEach((d) => rowsOf("camp").forEach((x) => cardsOn(SEASONS.camp, x, d, { log }).cards.forEach((c) => expect(String(c.n) + String(c.pres)).not.toMatch(/ circuit/i))));
    expect(cutWords("CONTRAST · 2 × 2 · 85% + the jump circuit")).toBe("2 × 2 · 85%"); expect(cutWords("2 × 2 @ 85% of the new working max")).toBe("2 × 2 @ 85% of your working max");
  });
});

describe("the names", () => {
  it("reads the exercise's own name", () => {
    const sore = guardOf({ noImpact: 1 }, false), ham = guardOf({ noSprint: 1 }, false), red = guardOf({}, true);
    [["Box jump", 1, 0, 1], ["A-skips", 1, 0, 1], ["20 m @ 90%", 1, 1, 1], ["Heavy sled sprint 20 m", 1, 1, 1], ["Easy sled run", 1, 1, 1], ["Rotational scoop throw", 0, 0, 1], ["Bench press — top triple", 0, 0, 1],
      ["Back squat — top triple", 1, 1, 1], ["Trap bar at five loads", 1, 1, 1], ["Medicine-ball drops", 0, 0, 0], ["Back squat", 0, 0, 0], ["Bike sprints", 0, 0, 1], ["Nordic curl", 0, 0, 0]]
      .forEach(([n, a, h, r]) => expect([n, offToday(n, sore), offToday(n, ham), offToday(n, red)]).toEqual([n, !!a, !!h, !!r]));
    expect(guardOf({}, false)).toBe(null);
  });
  it("every fast-sounding exercise in every programme is either on a list or known to be fine", () => {
    const red = guardOf({ noImpact: 1, noSprint: 1 }, true), odd = new Set();
    ["spp", "camp", "prep"].forEach((s) => rowsOf(s).forEach((r) => DAYS.forEach((d) => { const { rx, cards } = cardsOn(SEASONS[s], r, d, {});
      cards.forEach((c) => [c.n].concat((c.list || []).map((x) => x.n), (c.parts || []).map((x) => x.n), c.item ? [val(c.item.n, rx)] : [], (c.outs || []).map((x) => val(x.n, rx)))
        .filter((n) => n && /jump|\bhops?\b|skip|bound|sprint|leap|landing|throw|slam|flying|explosive|plyo|swing|clean\b|snatch|sled/i.test(n) && !offToday(n, red)).forEach((n) => odd.add(n))); })));
    expect([...odd].sort()).toEqual(["Heavy Sled", "Leg swings"]);
  });
});

describe("history", () => {
  it("a week before " + GUARD_SINCE + " keeps the page it was trained on", () => {
    const s = season("2026-11-30"), log = scored(s, "ach", 5), past = s.rows.filter((r) => r.mon && r.mon < GUARD_SINCE), after = s.rows.find((r) => r.mon >= GUARD_SINCE);
    expect(past.length).toBeGreaterThan(2);
    past.forEach((r) => DAYS.forEach((d) => { const { rx, note } = cardsOn(s, r, d, { log }); expect([rx.guardOn, rx.noImpact, note]).toEqual([undefined, undefined, ""]); }));
    expect(cardsOn(s, past[1], "thu", {}).cards[0].list.map((x) => x.n || x.head)).toContain("A-skips");
    expect(cardsOn(s, after, "thu", {}).cards[0].list.map((x) => x.n || x.head)).not.toContain("A-skips");
  });
  it("Thursday's warm-up is for the sled: no build-ups since the sprints are Saturday's, whose own warm-up keeps them", () => {
    const r = rowsOf("spp")[5], rows = (d) => cardsOn(SEASONS.spp, r, d, {}).cards.filter((c) => c.kind === "warm").flatMap((c) => c.list.map((x) => x.n || x.head));
    expect(rows("thu").slice(-2)).toEqual(["World's greatest stretch", "Easy sled run"]); expect(rows("sat")).toContain("20 m @ 90%");
  });
});

describe("the weights on a lighter morning", () => {
  it("7% off, on the steps the gym has; a step over 15% of the lift leaves the weight", () => {
    [[60, 2.5, 0, 55], [100, 2.5, 0, 92.5], [17.5, 2.5, 0, 15], [15, 2.5, 0, 15], [24, 1, 0, 22], [10, 1, 0, 9], [5, 1, 0, 5], [10, 2.5, 80, 2.5], [20, 2.5, 80, 12.5]].forEach(([kg, step, body, want]) =>
      expect([kg, step, body, easedKg(kg, 0.93, step, body)]).toEqual([kg, step, body, want]));
    expect([easedKg(40, 0.5, 2.5, 0), easedKg(60, 1, 2.5, 0), easedKg("", 0.93, 1, 0), easedKg(5, 0.93, 2.5, 80)]).toEqual([20, 60, null, 0]);
  });
  it("never goes up, whatever the weight", () => { for (let k = 1; k <= 200; k += 0.5) [1, 2.5].forEach((s) => [0, 80].forEach((b) => expect(easedKg(k, 0.93, s, b)).toBeLessThanOrEqual(k))); });
  it("a lighter morning's sets never become next time's weight", () => {
    const e = (d, w, o) => Object.assign({ d, sets: [{ w: String(w), r: "10", ok: true }] }, o), log = { "mSw1-wed-s_x": e("2027-01-06", 50), "mSw2-wed-s_x": e("2027-01-13", 45, { ez: 1 }) };
    expect(lastSession(log, "s_x", "2027-01-20")).toEqual({ d: "2027-01-06", sets: [{ w: 50, r: "10" }] });
    delete log["mSw1-wed-s_x"]; expect(lastSession(log, "s_x", "2027-01-20").sets[0].w).toBe(45);
  });
});

describe("bar speeds decide only what they can", () => {
  const pts = (o, d) => Object.keys(o).map((k) => ({ load: Number(k), speed: o[k], ...(d ? { d } : {}) }));
  it("a light load slower than a heavier one is left out of the line", () => {
    const p = { points: pts({ 50: "0.62", 60: "0.95", 70: "0.84", 80: "0.66", 85: "0.58" }) };
    expect(soundPoints(p.points).odd.map((x) => x.load)).toEqual([50]); expect(profileFault(p)).toBe("");
    expect(targetFor({ squat: p }, "squat", "accum", 60).v).toBeGreaterThan(0.9);
    expect(soundPoints(pts({ 50: "0.90", 60: "0.80", 70: "0.86" })).odd).toEqual([]);
    expect(profileFault({ points: pts({ 50: "0.30", 60: "0.50" }) })).toMatch(/slower|don't fall/);
  });
  it("a jump or throw picks its load only from a whole, same-day set of speeds fast enough to be one", () => {
    const good = { 10: "1.75", 20: "1.60", 30: "1.40", 40: "1.05" }, P = (o, d) => ({ tbjump: { points: pts(o, d) } });
    expect([ballisticFault(P(good).tbjump, "tbjump"), ballisticPct(P(good), "tbjump")]).toEqual(["", 30]);
    [[{ 10: "1.75", 20: "1.60" }, /needs a speed at every load/], [{ ...good, 10: "0.90", 20: "0.84", 30: "0.80", 40: "0.76" }, /too slow for a jump/], [{ ...good, 10: "1.10" }, /slower than a heavier/]]
      .forEach(([o, why]) => { expect(ballisticFault(P(o).tbjump, "tbjump")).toMatch(why); expect(peakPower(P(o), "tbjump", 100)).toBe(null); expect(ballisticPct(P(o), "tbjump")).toBe(BALLISTIC_DEFAULT.tbjump); });
    const mixed = pts(good, "2027-01-28"); mixed[3].d = "2027-02-04"; expect(ballisticFault({ points: mixed }, "tbjump")).toMatch(/different days/);
    expect([ballisticFault(null, "tbjump"), ballisticPct(null, "bthrow")]).toEqual(["", 30]);
  });
  it("heavier weights moved slower, or lighter ones faster, aren't a change in the athlete", () => {
    const a = pts({ 50: "0.80", 70: "0.60" }), f = pts({ 50: "0.90", 70: "0.70" }), k = (now, was, w, b) => compareProfile(now, was, null, w, b).verdict;
    expect([k(f, a), k(f, a, 100, 100), k(f, a, 90, 100), k(f, a, 110, 100)]).toEqual(["faster", "faster", "unlike", "faster"]);
    expect([k(a, f, 110, 100), k(a, f, 100, 100), k(a, a, 90, 100), k(a, a, 110, 100)]).toEqual(["unlike", "slower", "unlike", "same"]);
  });
  it("the typical numbers never put weight on; your own line can", () => {
    expect([verdictFor("0.70", 0.6, true).kind, verdictFor("0.70", 0.6, false, false).kind, verdictFor("0.50", 0.6, false, false).kind]).toEqual(["up", "fast", "down"]);
    expect(verdictFor("0.70", 0.6, false, false).why).not.toMatch(/2\.5% goes on/); expect(verdictFor("", 0.6, true)).toBe(null);
  });
});

describe("the minutes", () => {
  it("Saturday's intervals say the minutes their clock runs", () => {
    rowsOf("spp").slice(0, 12).forEach((r) => { const c = cardsOn(SEASONS.spp, r, "sat", {}).cards.find((x) => /Intervals/.test(x.n)); if (!c) return;
      const s = timerSteps(c.timer.kind, c.timer.opt || {}).reduce((a, x) => a + (x.s || 0), 0) / 60; expect([c.n, c.mins]).toEqual([c.n, s]); });
  });
});

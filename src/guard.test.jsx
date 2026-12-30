import { describe, it, expect } from "vitest";
import { cardsOn, timerSteps, blockMins } from "./App.jsx";
import { buildSeason } from "./builder.js";
import { offToday, guardOf, cutWords, GUARD_SINCE, SORE_KEY, soreOn, soreSet, soreClear, soreSince, soreEased } from "./guard.js";
import { homePushAreas } from "./tendons.js";
import { TRIM_SINCE } from "./spp.js";
import { easedKg, lastSession } from "./metrics.js";
import { soundPoints, targetFor, profileFault, ballisticFault, ballisticPct, peakPower, compareProfile, verdictFor, profileStatus, prevCounts, asAsked, BALLISTIC_DEFAULT } from "./velocity.js";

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
    expect(profileFault({ points: pts({ 50: "0.30", 60: "0.50", 70: "0.62" }) })).toMatch(/slower|don't fall/);
  });
  it("a jump or throw picks its load only from a whole, same-day set of speeds fast enough to be one", () => {
    const good = { 10: "1.75", 20: "1.60", 30: "1.40", 40: "1.05" }, P = (o, d = "2027-01-28") => ({ tbjump: { points: pts(o, d) } });
    expect([ballisticFault(P(good).tbjump, "tbjump"), ballisticPct(P(good), "tbjump", "bar")]).toEqual(["", 30]);
    /* no date on them: nobody can say they're from one day */
    expect(ballisticFault(P(good, null).tbjump, "tbjump")).toMatch(/no date/);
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
  it("nothing puts weight on unless it's said to count; a slow reading always takes some off", () => {
    expect([verdictFor("0.70", 0.6, true, true).kind, verdictFor("0.70", 0.6, true).kind, verdictFor("0.70", 0.6, true, false).kind, verdictFor("0.50", 0.6, false, false).kind, verdictFor("0.50", 0.6, true, true).kind]).toEqual(["up", "fast", "fast", "down", "down"]);
    expect(verdictFor("0.70", 0.6, false, false).why).not.toMatch(/2\.5% goes on/); expect(verdictFor("", 0.6, true)).toBe(null);
  });
});

describe("the minutes", () => {
  it("Saturday's intervals say the minutes their clock runs", () => {
    rowsOf("spp").slice(0, 12).forEach((r) => { const c = cardsOn(SEASONS.spp, r, "sat", {}).cards.find((x) => /Intervals/.test(x.n)); if (!c) return;
      const s = timerSteps(c.timer.kind, c.timer.opt || {}).reduce((a, x) => a + (x.s || 0), 0) / 60; expect([c.n, c.mins]).toEqual([c.n, s]); });
  });
});

/* ================================================================
   SORE TODAY (30 December 2026): a joint that starts to hurt in the week. Dates and weights made up.
   ================================================================ */
describe("a joint that starts to hurt in the week", () => {
  const S = SEASONS.spp, row = (n) => rowsOf("spp")[n - 1], on = (n, d) => { const t = new Date(row(n).mon + "T12:00:00Z"); t.setUTCDate(t.getUTCDate() + DAYS.indexOf(d)); return t.toISOString().slice(0, 10); };
  const dk = (n, d) => "m" + row(n).mac + "w" + row(n).kw + "-" + d;
  const sore = (a, from, to) => ({ [SORE_KEY]: { s: [Object.assign({ a, from }, to ? { to } : {})] } });
  const day = (n, d, o) => cardsOn(S, row(n), d, o), names = (n, d, o) => day(n, d, o).cards.map((c) => c.n);
  it("Sunday was clear and Wednesday it hurts: no jump, sprint, sled or leg test is left on any card from that day, in any programme", () => {
    ["spp", "camp", "prep"].forEach((name) => ["ach", "kn", "ham"].forEach((a) => { const bad = [];
      rowsOf(name).slice(0, 12).forEach((r, i) => DAYS.forEach((d) => { const t = new Date(r.mon + "T12:00:00Z"); t.setUTCDate(t.getUTCDate() + DAYS.indexOf(d));
        ["", "Y", "R"].forEach((ready) => { const { rx, cards } = cardsOn(SEASONS[name], r, d, { ready, log: sore(a, t.toISOString().slice(0, 10)) });
          if (!rx.guardOn) return;
          words(cards, rx).forEach((w) => { if (!FINE.test(w) && [JUMP, SPRINT, LEG].some((re) => re.test(w))) bad.push([name, a, i + 1, d, ready, w].join(" · ")); }); }); }));
      expect(bad).toEqual([]); })); });
  it("it starts on the day it's said, runs until it's said to be better, and leaves every other day alone", () => {
    const log = sore("kn", on(6, "wed"), on(7, "tue")), plain = (n, d) => names(n, d, {});
    expect(names(6, "tue", { log })).toEqual(plain(6, "tue")); expect(names(6, "mon", { log })).toEqual(plain(6, "mon"));
    expect(names(6, "thu", { log })).not.toContain("Heavy Sled Sprint"); expect(names(6, "thu", { log })).toContain("Trap Bar Deadlift");
    expect(names(6, "sat", { log }).join()).not.toMatch(/Sprints/); expect(names(7, "mon", { log }).join()).not.toMatch(/Jump/);
    expect(names(7, "tue", { log })).toEqual(plain(7, "tue")); expect(names(7, "thu", { log })).toContain("Heavy Sled Sprint");
  });
  it("the warm-up loses its jumps and build-ups too, and a tick stays on the row it was put on", () => {
    const log = sore("ach", on(6, "sat")), was = day(6, "sat", {}).cards.filter((c) => c.kind === "warm"), now = day(6, "sat", { log }).cards.filter((c) => c.kind === "warm");
    const rows = (cs) => [].concat(...cs.map((c) => c.list.filter((r) => !r.head).map((r) => c.key + "|" + r.ti + "|" + r.n)));
    rows(now).forEach((r) => expect(rows(was)).toContain(r));
    expect(rows(was).length).toBeGreaterThan(rows(now).length);
    was.forEach((c) => c.list.forEach((r, i) => expect(r.ti).toBe(i)));
    const thu = day(6, "thu", { log: sore("ach", on(6, "thu")) }).cards[0]; expect(thu.list.map((r) => r.n || "").join()).not.toMatch(/sled|build-up/i); expect(thu.cutRows.map((r) => r.n).join()).toMatch(/sled/i);
  });
  it("what was ticked before it hurt stays on the page as it was ticked, and what's still to do follows the new answer", () => {
    const k = dk(6, "thu"), a0 = day(6, "thu", {}), sled = a0.cards.find((c) => c.n === "Heavy Sled Sprint"), G = "G||";
    const log = Object.assign(sore("ham", on(6, "thu")), { [k + "-cards"]: { m: { A: true, [sled.key]: true }, at: { A: G, [sled.key]: G } } });
    const now = day(6, "thu", { ready: "G", log, done: ["A", sled.L] });
    expect(now.cards.map((c) => c.n)).toContain("Heavy Sled Sprint"); expect(now.cards.map((c) => c.n).join()).not.toMatch(/Jump/);
    const kept = now.cards.find((c) => c.n === "Heavy Sled Sprint"); expect([kept.pres, kept.stopped, kept.was.ready]).toEqual([sled.pres, 0, "G"]);
    expect(now.cards.findIndex((c) => c.n === "Heavy Sled Sprint")).toBe(1);
    expect(now.cards[0].list.length).toBe(a0.cards[0].list.length);
    /* two done; only the cards still on the page are owed */
    expect(now.count[0]).toBe(2); expect(now.count[1]).toBeLessThan(day(6, "thu", { ready: "G" }).count[1]);
  });
  it("a card half done when it comes off stays, stopped, with its sets; one never started just goes", () => {
    const k = dk(6, "thu"), jump = day(6, "thu", {}).cards.find((c) => c.n === "Trap Bar Jump");
    const log = Object.assign(sore("kn", on(6, "thu")), { [k + "-" + jump.item.id]: { sets: [{ ok: true, r: "3", w: "40" }, {}, {}, {}] } });
    const now = day(6, "thu", { ready: "G", log }); const c = now.cards.find((x) => x.n === "Trap Bar Jump");
    expect(c.stopped).toBe(1); expect(now.cards.map((x) => x.n)).not.toContain("Heavy Sled Sprint"); expect(now.cards.filter((x) => x.stopped).length).toBe(1);
  });
  it("a red answer after training has started keeps what's ticked, and takes the rest of the hard work off", () => {
    const k = dk(6, "mon"), sq = day(6, "mon", { ready: "G" }).cards.find((c) => c.n === "Back Squat");
    const log = { [k + "-cards"]: { m: { [sq.key]: true }, at: { [sq.key]: "G||" } } };
    const now = day(6, "mon", { ready: "R", log, done: [sq.L] }).cards;
    expect(now.find((c) => c.n === "Back Squat").was.ready).toBe("G"); expect(now.map((c) => c.n).join()).not.toMatch(/Jump/);
    expect(day(6, "mon", { ready: "R" }).cards.map((c) => c.n)).not.toContain("Back Squat");
  });
  it("said in words: what's sore, what's off, and that it's until it's better", () => {
    expect(day(6, "thu", { log: sore("ach", on(6, "thu")) }).note).toMatch(/^Achilles sore: no jumps.*until you say it's better/);
    expect(day(6, "thu", { log: { [SORE_KEY]: { s: [{ a: "kn", from: on(6, "mon") }, { a: "ham", from: on(6, "tue") }] } } }).note).toMatch(/^Knee and hamstring sore:/);
    expect(val(day(6, "thu", { log: sore("ham", on(6, "thu")) }).cards.find((c) => c.n === "Nordic Curls").b.w, day(6, "thu", { log: sore("ham", on(6, "thu")) }).rx)).toMatch(/^Hamstring sore: the Nordics only if/);
  });
  it("better: the big jumps come back one stage down for seven days", () => {
    const log = sore("ach", on(5, "mon"), on(6, "mon")), rx = day(6, "thu", { log }).rx, plain = day(6, "thu", {}).rx;
    expect(plain.jump).toBeTruthy(); expect([rx.restart, rx.jump === plain.jump]).toEqual(["sore", false]);
    expect(day(7, "thu", { log }).rx.restart).toBeFalsy();
  });
  it("said, taken back the same day, and cleared later", () => {
    const a = soreSet({}, "ach", "2027-02-10"); expect(soreOn({ [SORE_KEY]: a }, "2027-02-10")).toEqual(["ach"]); expect(soreOn({ [SORE_KEY]: a }, "2027-02-09")).toEqual([]);
    expect(soreClear({ [SORE_KEY]: a }, "ach", "2027-02-10")).toEqual({ s: [] });
    const b = { [SORE_KEY]: soreClear({ [SORE_KEY]: a }, "ach", "2027-02-13") }; expect([soreOn(b, "2027-02-12"), soreOn(b, "2027-02-13"), soreSince(b, "2027-02-12")]).toEqual([["ach"], [], "2027-02-10"]);
    expect([soreEased(b, "2027-02-13"), soreEased(b, "2027-02-19"), soreEased(b, "2027-02-20")]).toEqual([true, true, false]);
    expect(soreOn({ [SORE_KEY]: soreSet(b, "ach", "2027-02-13") }, "2027-02-13")).toEqual(["ach"]);
  });
  it("a week before " + GUARD_SINCE + " is never touched", () => {
    const old = season("2026-12-07"), r = old.rows.filter((x) => x.program === "spp")[1], log = sore("ach", "2026-12-01");
    DAYS.forEach((d) => { const a = cardsOn(old, r, d, { log }), b = cardsOn(old, r, d, {}); expect(words(a.cards, a.rx).filter((w) => !/drops/.test(w))).toEqual(words(b.cards, b.rx).filter((w) => !/drops/.test(w))); });
  });
});

describe("a red morning's weights", () => {
  it("every tendon, calf and towel lift on a red morning says half your usual weight", () => {
    const bad = [];
    ["spp", "camp", "prep"].forEach((name) => rowsOf(name).forEach((r, i) => DAYS.forEach((d) => { const { rx, cards } = cardsOn(SEASONS[name], r, d, { ready: "R" }); if (!rx.guardOn) return;
      [].concat(...cards.map((c) => c.subs || [c])).forEach((c) => { if (c.item && c.kind === "lift" && /calf|toe pull|ankle turn|leg extension|tendon/i.test(c.n) && !/half (your usual weight|effort)/.test(String(val(c.item.s, rx)))) bad.push(name + " wk" + (i + 1) + " " + d + " " + c.n + ": " + val(c.item.s, rx)); }); })));
    expect(bad).toEqual([]);
  });
});

describe("what a bar speed may do", () => {
  const D = "2027-02-04", pts = (o, d) => Object.keys(o).map((k) => ({ load: Number(k), speed: String(o[k]), ...(d ? { d } : {}) }));
  const line = { 50: 1.0, 60: 0.89, 70: 0.8, 80: 0.69, 85: 0.65 }, P = (o, d, x) => ({ squat: Object.assign({ points: pts(o, d) }, x) });
  it("five numbers that aren't bar speeds are not a finished profile", () => {
    const p = { squat: { points: [50, 60, 70, 80, 85].map((load) => ({ load, speed: "9", d: D })) } };
    expect(profileStatus(p, [{ id: "squat" }], D)).toMatchObject({ typed: 0, total: 5, done: false });
    expect(profileStatus(P(line, D), [{ id: "squat" }], D)).toMatchObject({ typed: 5, done: true });
  });
  it("two points from two days draw nothing, near or far", () => {
    const p = { squat: { points: [{ load: 50, speed: "0.9", d: "2027-01-07" }, { load: 60, speed: "0.785", d: D }] } };
    [55, 90].forEach((at) => expect(targetFor(p, "squat", "top", at, 100)).toMatchObject({ own: false, adds: false }));
    expect(profileFault(p.squat)).toMatch(/different days/);
  });
  it("a line needs three speeds from one day that sit close to it, and is read no further than five points past them", () => {
    expect(targetFor(P(line, D, { work: 100 }), "squat", "intens", 80, 100)).toMatchObject({ own: true, adds: true });
    expect(targetFor(P(line, D, { work: 100 }), "squat", "top", 90, 100)).toMatchObject({ own: true, adds: false });
    expect(targetFor(P(line, D, { work: 100 }), "squat", "top", 92.5, 100)).toMatchObject({ own: false, adds: false, far: [50, 85] });
    expect(targetFor(P({ 50: 0.9, 60: 0.89, 70: 0.7, 80: 0.72, 85: 0.4 }, D, { work: 100 }), "squat", "intens", 80, 100)).toMatchObject({ own: false });
  });
  it("undated, drawn from another working max, or with no working max: it can hold or ease, never add", () => {
    expect(targetFor(P(line, null, { work: 100 }), "squat", "intens", 80, 100)).toMatchObject({ own: true, adds: false });
    expect(targetFor(P(line, D, { work: 80 }), "squat", "intens", 80, 100).adds).toBe(false);
    expect(targetFor(P(line, D), "squat", "intens", 80, 100).adds).toBe(false);
  });
  it("a profile half redrawn stands on the day before it until there are three new speeds", () => {
    const p = P(line, "2027-01-07"); p.squat.points[0].d = D; p.squat.points[1].d = D;
    expect(targetFor(p, "squat", "intens", 80, 100)).toMatchObject({ own: true, adds: false });
  });
  it("the reading before counts only if it says so: a sensor on the bar, at the weight asked for, on your own line", () => {
    const e = { v1: "0.80", vt: 0.7, vl: "squat", vd: "2027-02-01" };
    expect([prevCounts(e), prevCounts({ ...e, vc: 1 }), prevCounts({ ...e, vc: 1, vs: "app" }), prevCounts({ ...e, vs: "bar" }), prevCounts({ ...e, vc: 1, vs: "bar" }), prevCounts({ ...e, vc: 1, vs: "bar", v1: "0.71" }), prevCounts({ ...e, vc: 1, vs: "bar", v1: "9" }), prevCounts(null)])
      .toEqual([false, false, false, false, true, false, false, false]);
    expect(verdictFor("0.80", 0.6, true, false).kind).toBe("fast"); expect(verdictFor("0.80", 0.6, true).pct).toBe(0);
  });
  it("the set has to be at the weight that was asked for", () => {
    expect([asAsked(100, [100]), asAsked(102.5, [100]), asAsked(105, [100]), asAsked(90, [100]), asAsked(95, [90, 100]), asAsked(null, [100]), asAsked(100, null)]).toEqual([true, true, false, false, true, false, false]);
  });
  it("a jump or throw reads its four loads and no others, and a watch's best never puts the load up", () => {
    const good = { 10: 1.75, 20: 1.6, 30: 1.4, 40: 1.05 }, p = (o, d = D) => ({ tbjump: { points: pts(o, d) } });
    expect([ballisticPct(p(good), "tbjump"), ballisticPct(p(good), "tbjump", "app"), ballisticPct(p(good), "tbjump", "bar")]).toEqual([20, 20, 30]);
    const extra = p(good); extra.tbjump.points.push({ load: 90, speed: "1.2" });
    expect(ballisticFault(extra.tbjump, "tbjump")).toMatch(/isn't one of the four \(90%\)/); expect([peakPower(extra, "tbjump", 100), ballisticPct(extra, "tbjump", "bar")]).toEqual([null, 20]);
    const low = p({ 10: 2.6 > 2.5 ? 2.4 : 2.6, 20: 1.15, 30: 0.7, 40: 0.5 }); expect(ballisticPct(low, "tbjump", "app")).toBe(10);
  });
});

describe("the trims of 30 December", () => {
  const S = SEASONS.spp, r = (n) => rowsOf("spp")[n - 1], day = (n, d, o) => cardsOn(S, r(n), d, o), dk = (n, d) => "m" + r(n).mac + "w" + r(n).kw + "-" + d;
  it("Friday has no forearm pushes at home; Prep, the camp and the transition keep theirs", () => {
    expect(homePushAreas("spp", "fri", { trim: true })).toEqual([]); expect(homePushAreas("spp", "fri", {})).toEqual(["forearm"]);
    expect(homePushAreas("spp", "thu", { trim: true })).toEqual(["ankle"]); expect(homePushAreas("camp", "sat", { trim: true })).toEqual(["forearm"]);
  });
  it("the extras are Saturday's leg raise and hip pair and Sunday's side bend and ball drops; the landmine rotation isn't one", () => {
    const opt = (d) => day(6, d, {}).cards.filter((c) => val(c.b.opt, day(6, d, {}).rx)).map((c) => c.n);
    expect(opt("sat")).toEqual(["Hanging Leg Raise", "Copenhagen lifts", "Star side plank"]); expect(opt("sun")).toEqual(["Medicine-Ball Drops", "Dumbbell Side Bend"]);
    ["mon", "tue", "wed", "thu"].forEach((d) => expect(opt(d)).toEqual([])); expect(day(6, "sat", {}).cards.map((c) => c.n)).toContain("Landmine Rotation");
  });
  it("a day is finished without its extras, and an extra never stands in for a card that's owed", () => {
    const x = day(6, "sat", {}), Ls = x.cards.map((c) => c.L).filter((L, i, a) => a.indexOf(L) === i), opt = x.cards.filter((c) => val(c.b.opt, x.rx)).map((c) => c.L), need = Ls.filter((L) => opt.indexOf(L) < 0);
    const count = (done) => day(6, "sat", { done }).count;
    expect(count(need)).toEqual([need.length, need.length]); expect(count(need.slice(1).concat(opt[0]))).toEqual([need.length - 1, need.length]);
  });
  it("Monday: the squat and the leg lifts, then the lower tendons, then the ankles", () => {
    const n = day(6, "mon", {}).cards.map((c) => c.b && val(c.b.n, day(6, "mon", {}).rx)).filter((x, i, a) => a.indexOf(x) === i);
    expect(n.indexOf("The Lower Tendons")).toBeGreaterThan(n.indexOf("Bulgarian Split Squat")); expect(n.indexOf("The Lower Tendons") + 1).toBe(n.indexOf("The Ankle Three"));
  });
  it("Saturday's intervals, and nothing else, can be put off to later in the day", () => {
    DAYS.forEach((d) => { const x = day(6, d, {}); expect(x.cards.filter((c) => c.b && val(c.b.later, x.rx)).map((c) => c.n)).toEqual(d === "sat" ? ["The 4 × 4 Intervals"] : []); });
  });
  it("the shorter Thursday keeps the warm-up and four lifts, the most important first, and the full one is untouched", () => {
    const k = dk(6, "thu"), full = day(6, "thu", {}), short = day(6, "thu", { log: { [k + "-short"]: { on: 1 } } });
    expect(short.cards.map((c) => c.n)).toEqual(["The movement block", "Heavy Sled Sprint", "Trap Bar Jump", "Trap Bar Deadlift", "Nordic Curls"]);
    expect(short.cards.slice(1).sort((a, b) => val(a.b.keep, short.rx) - val(b.b.keep, short.rx)).map((c) => c.n)).toEqual(["Heavy Sled Sprint", "Trap Bar Deadlift", "Nordic Curls", "Trap Bar Jump"]);
    expect(short.mins).toBeLessThan(full.mins - 20); expect(short.count[1]).toBe(5);
    expect(day(6, "thu", { ready: "R", log: { [k + "-short"]: { on: 1 } } }).cards.map((c) => c.n)).toEqual(day(6, "thu", { ready: "R" }).cards.map((c) => c.n));
    ["mon", "tue", "wed", "sat", "sun"].forEach((d) => expect(day(6, d, { log: { [dk(6, d) + "-short"]: { on: 1 } } }).cards.length).toBe(day(6, d, {}).cards.length));
  });
  it("a set done before the shorter session was picked stays on the page", () => {
    const k = dk(6, "thu"), sh = day(6, "thu", {}).cards.find((c) => /scoop/i.test(c.n));
    const now = day(6, "thu", { ready: "G", done: [sh.L], log: { [k + "-short"]: { on: 1 }, [k + "-cards"]: { m: { [sh.key]: true }, at: { [sh.key]: "G||" } } } });
    expect(now.cards.map((c) => c.n)).toContain(sh.n); expect(now.count).toEqual([1, 6]);
  });
  it("weeks before " + TRIM_SINCE + " are as they were", () => {
    const old = season("2026-12-07"), w = old.rows.filter((x) => x.program === "spp")[1]; const x = cardsOn(old, w, "mon", {}); expect(x.rx.trim).toBe(false);
    const n = x.cards.map((c) => val(c.b.n, x.rx)); expect(n.indexOf("The Lower Tendons")).toBeLessThan(n.indexOf("Back Squat"));
    expect(cardsOn(old, w, "sat", {}).cards.some((c) => val(c.b.opt, x.rx))).toBe(false);
  });
});

describe("the first week back after time off", () => {
  it("has no heaviest-five tests, and half the trap bar jumps", () => {
    const S = SEASONS.spp, bad = [];
    rowsOf("spp").slice(0, 12).forEach((r, i) => DAYS.forEach((d) => { const x = cardsOn(S, r, d, { comeback: [{ from: r.mon, to: "2027-12-31" }] }); expect(x.rx.comeback).toBe(1);
      words(x.cards, x.rx).forEach((w) => { if (/heaviest 5|profile —|top triple/i.test(w)) bad.push("wk" + (i + 1) + " " + d + " " + w); });
      const j = x.cards.find((c) => c.n === "Trap Bar Jump"); if (j) expect([i + 1, j.item.sets, j.pres.slice(0, 5)]).toEqual([i + 1, 2, "2 × 3"]); }));
    expect(bad).toEqual([]);
  });
});

describe("a session's minutes are its clock's", () => {
  it("every interval session and every set of rounds, in every programme, within three minutes of its clock and two to set up", () => {
    const bad = [];
    ["spp", "camp", "prep"].forEach((name) => rowsOf(name).forEach((r, i) => DAYS.forEach((d) => { const { rx, cards } = cardsOn(SEASONS[name], r, d, {}); if (!rx.guardOn) return;
      cards.forEach((c) => { if (!c.b || !(c.b.eng || c.b.sim) || !c.timer) return; const secs = timerSteps(c.timer.kind, c.timer.opt || {}).reduce((n, x) => n + (Number(x.s) || 0), 0);
        if (secs && Math.abs(secs / 60 + 2 - blockMins(c.b, rx)) > 4) bad.push([name, i + 1, d, c.n, blockMins(c.b, rx), secs / 60].join(" ")); }); })));
    expect(bad).toEqual([]);
  });
});

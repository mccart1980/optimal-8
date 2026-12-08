import { describe, it, expect } from "vitest";
import { sessionCatalog, timerSteps, BELL_KINDS } from "./App.jsx";
import { cueFor, beatAt, inRound } from "./sound.js";
import { RANGE_CARDS, FIGHT_WEEK_CARDS, KEEP_CARDS, MOVE_CARDS, MOVE_RANGE_CARDS, SESSION_A_CARDS, SESSION_B_CARDS, UPPER_PUSH_CARDS, SKILL_CARDS } from "./routines.js";

/* ================================================================
   EVERY TIMER IN THE APP (brief 46) — every clock every card of every
   day can start, in every programme and every season the catalog walks
   (App.jsx, cardTimers): the rounds, the intervals, the tests, and the
   rest every logged set starts, each half of a pair its own. Each is
   walked second by second as the app runs it, and each must give:
     - the clapper ten seconds before the end of every round, rest or part
       of 30 seconds or more, once, and never on anything shorter;
     - the 3-2-1 before the end of every part of 10 seconds or more;
     - the bell at the end: a rest one strike, a timer of rounds three,
       anything else the six.
   A clock with no parts would start nothing at all, so no warning and no
   bell: none may have one.
   ================================================================ */
function walk(kind, opt) {
  const S = timerSteps(kind, opt), rounds = BELL_KINDS.indexOf(kind) >= 0, warns = [], ticks = [], given = new Set();
  S.forEach((p, i) => {
    for (let rem = p.s; rem >= 1; rem--) {
      const b = beatAt(S, i, rem, rounds);
      if (b.tick) ticks.push({ i, rem });
      if (b.warn && !given.has(b.seg)) { given.add(b.seg); warns.push({ i, rem, left: b.left, seg: b.seg }); }
    }
  });
  const end = kind === "rest" ? "bell1" : cueFor(S[S.length - 1], null, rounds);
  return { S, rounds, warns, ticks, end };
}
/* the stretches the ten seconds count to: on a timer of rounds, a round (its parts together) or a part outside one; anywhere else, each part */
function stretches(S, rounds) {
  const out = [];
  S.forEach((p, i) => {
    if (rounds && inRound(p) && i > 0 && inRound(S[i - 1])) { out[out.length - 1].s += p.s; return; }
    out.push({ first: i, s: p.s, inR: rounds && inRound(p) });
  });
  return out;
}

const all = sessionCatalog();
const seen = new Map();
all.forEach((c) => (c.timers || []).forEach((tm) => { const k = JSON.stringify([tm.kind, tm.opt || {}]); if (!seen.has(k)) seen.set(k, { tm, at: c.program + " · week " + c.week + " · " + c.day + " · " + c.n, programs: new Set() }); seen.get(k).programs.add(c.program); }));
const timers = [...seen.values()];

describe("every timer in the app", () => {
  it("the catalog finds the clocks of every programme: the rounds, the intervals, the rests", () => {
    const programs = new Set(); timers.forEach((x) => x.programs.forEach((p) => programs.add(p)));
    ["spp", "prep", "camp"].forEach((p) => expect(programs.has(p)).toBe(true));
    const kinds = new Set(timers.map((x) => x.tm.kind));
    ["rest", "pressure", "csim", "vo2", "rz"].forEach((k) => expect(kinds.has(k)).toBe(true));
    expect(timers.length).toBeGreaterThan(40);
  });

  it("Tuesday's bench and weighted chin-ups in Strength, Power and Physique: a 90-second rest after every set of each, in the power block the chest passes in the bench's", () => {
    const pairs = all.filter((c) => c.program === "spp" && c.day === "tue" && c.n === "Bench Press + Weighted Chin-Up");
    expect(pairs.length).toBeGreaterThan(0);
    pairs.forEach((c) => {
      expect(c.timers.length).toBe(2);
      expect(c.timers[1]).toEqual({ kind: "rest", opt: { secs: 90 }, title: "REST" });
      expect([90, undefined]).toContain(c.timers[0].opt.secs);
      if (c.timers[0].opt.then) expect(c.timers[0].opt.then).toMatch(/CHEST PASSES/);
    });
  });

  it("every clock has parts, each a whole number of seconds", () => {
    timers.forEach(({ tm, at }) => {
      const S = timerSteps(tm.kind, tm.opt);
      if (!S.length) throw new Error("a clock with no parts: " + tm.kind + " at " + at);
      S.forEach((p) => { if (!(p.s >= 1 && Number.isInteger(p.s))) throw new Error("a part of " + p.s + " s in " + tm.kind + " at " + at); });
    });
  });

  it("ten seconds before the end of every round, rest or part of 30 seconds or more, the clapper, once; never on anything shorter", () => {
    let n = 0;
    timers.forEach(({ tm, at }) => {
      const w = walk(tm.kind, tm.opt), st = stretches(w.S, w.rounds);
      st.forEach((x) => {
        const mine = w.warns.filter((y) => y.seg === x.first);
        const want = x.s >= 30 ? 1 : 0;
        if (mine.length !== want) throw new Error((want ? "no clapper" : "a clapper") + " on a stretch of " + x.s + " s (" + w.S[x.first].l + ") in " + tm.kind + " at " + at);
        if (want && mine[0].left !== 10) throw new Error("the clapper at " + mine[0].left + " s left in " + tm.kind + " at " + at);
        n += want;
      });
    });
    expect(n).toBeGreaterThan(500);
  });

  it("the 3-2-1 before the end of every part of 10 seconds or more", () => {
    timers.forEach(({ tm, at }) => {
      const w = walk(tm.kind, tm.opt);
      w.S.forEach((p, i) => {
        const got = w.ticks.filter((x) => x.i === i).map((x) => x.rem);
        const want = p.s >= 10 ? [3, 2, 1] : [];
        if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error("the 3-2-1 " + JSON.stringify(got) + " on a part of " + p.s + " s in " + tm.kind + " at " + at);
      });
    });
  });

  it("the bell at the end: a rest one strike, a timer of rounds three, anything else the six", () => {
    timers.forEach(({ tm, at }) => {
      const w = walk(tm.kind, tm.opt), want = tm.kind === "rest" ? "bell1" : w.rounds ? "bell3" : "done";
      if (w.end !== want) throw new Error("ends on " + w.end + " in " + tm.kind + " at " + at);
    });
  });
});

/* the routines' holds run on their own clock (now.jsx, RoutineRunner): the
   same rules, the clapper on a hold of 30 seconds or more, the 3-2-1 on one
   of 10 or more. Every hold in every routine has a clock to run. */
describe("every routine's holds", () => {
  it("every hold has whole seconds to run, so its 3-2-1, and its clapper from 30 seconds, can come", () => {
    const sets = { RANGE_CARDS, FIGHT_WEEK_CARDS, KEEP_CARDS, MOVE_CARDS, MOVE_RANGE_CARDS, SESSION_A_CARDS, SESSION_B_CARDS, UPPER_PUSH_CARDS, SKILL_CARDS };
    let holds = 0, long = 0;
    Object.keys(sets).forEach((k) => sets[k].forEach((c) => {
      if (c.kind !== "hold") return;
      holds++; if (c.secs >= 30) long++;
      if (!(c.secs >= 1 && Number.isInteger(c.secs))) throw new Error("a hold of " + c.secs + " s: " + c.n + " in " + k);
    }));
    expect(holds).toBeGreaterThan(10);
    expect(long).toBeGreaterThan(3);
  });
});

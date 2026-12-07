import { describe, it, expect } from "vitest";
import { timerSteps, BELL_KINDS } from "./App.jsx";
import { cueFor, beatAt, warnCue } from "./sound.js";

/* ================================================================
   EVERY SECOND OF A TIMER — what it sounds and shows, walked second by
   second through the timers the programmes really start, with the
   options they really give them. The rules are sound.js's; this checks
   that the timers' parts let them land where a fighter needs them.
   ================================================================ */
/* ten seconds left is given once for each round (or part), as the timer gives it: the clapper for work, the whistle for a rest */
function walk(kind, opt) {
  const S = timerSteps(kind, opt), rounds = BELL_KINDS.indexOf(kind) >= 0, out = [], given = new Set();
  out.push({ at: 0, i: 0, cue: S.length > 1 ? cueFor(null, S[0], rounds) : "tick" });
  let at = 0;
  S.forEach((p, i) => {
    for (let rem = p.s; rem >= 1; rem--) {
      const b = beatAt(S, i, rem, rounds);
      if (b.tick) out.push({ at, i, cue: "tick", rem });
      if (b.warn && !given.has(b.seg)) { given.add(b.seg); out.push({ at, i, cue: warnCue(b), rem }); }
      at += 1;
    }
    out.push({ at, i: i + 1, cue: kind === "rest" && i === S.length - 1 ? "bell1" : cueFor(p, S[i + 1], rounds) });
  });
  return { S, out, only: (c) => out.filter((x) => x.cue === c), tens: () => out.filter((x) => x.cue === "warn" || x.cue === "whistle") };
}
/* the second a round's work ends: the parts of a round run until a part that isn't */
const roundEnds = (S) => { const ends = []; let at = 0; S.forEach((p, i) => { at += p.s; const inR = p.t === "w" || p.inR, nxt = S[i + 1]; if (inR && !(nxt && (nxt.t === "w" || nxt.inR))) ends.push(at); }); return ends; };

describe("the pressure rounds, as Strength, Power and Physique starts them", () => {
  const opt = { rounds: 3, mins: 3, every: 20, secs: 5, rest: 60, wu: 1, cd: 2, arms: 1 };
  const { S, out, only } = walk("pressure", opt);

  it("the bell only at a round's edges: one as it starts, two as it ends, three at the very end", () => {
    expect(only("bell1").map((x) => x.at)).toEqual([60, 300, 540]);
    expect(only("bell2").map((x) => x.at)).toEqual([240, 480, 720]);
    expect(only("bell3").map((x) => x.at)).toEqual([840]);
    expect(roundEnds(S)).toEqual([240, 480, 720]);
  });
  it("inside a round, every burst starts on the work sound and every steady stretch on the rest sound", () => {
    expect(out[0].cue).toBe("ease");                // the easy minute to warm up starts on the rest sound
    const inside = (c) => only(c).filter((x) => x.at > 0);
    expect(inside("go").length).toBe(3 * 8);        // nine bursts a round; the first starts on the bell
    expect(inside("ease").length).toBe(3 * 9);      // nine steady stretches a round
    inside("go").forEach((x) => expect(S[x.i].t).toBe("w"));
    inside("ease").forEach((x) => expect(S[x.i].inR).toBe(true));
    expect(only("change").length).toBe(0);
  });
  it("ten seconds before every round ends, the clapper, once a round; ten before each minute's rest, the warm-up and the easy finish end, the whistle", () => {
    const warns = only("warn").map((x) => x.at);
    roundEnds(S).forEach((end) => expect(warns).toContain(end - 10));
    expect(warns).toEqual([230, 470, 710]);
    expect(only("whistle").map((x) => x.at)).toEqual([50, 290, 530, 830]);
  });
  it("the 3-2-1 before every burst, before every round and rest ends, and never inside a 5-second burst", () => {
    only("tick").forEach((x) => expect(S[x.i].s).toBeGreaterThanOrEqual(10));
    const before = (at) => [at - 3, at - 2, at - 1].every((s) => only("tick").some((x) => x.at === s));
    only("go").forEach((x) => expect(before(x.at)).toBe(true));
    [60, 240, 300, 480, 540, 720, 840].forEach((at) => expect(before(at)).toBe(true));
  });
  it("the last ten seconds of a round are marked, and only those", () => {
    const iLast = S.findIndex((p, i) => p.inR && !(S[i + 1] && (S[i + 1].t === "w" || S[i + 1].inR)));
    expect(beatAt(S, iLast, 10, true).ten).toBe(true);
    expect(beatAt(S, iLast, 11, true).ten).toBe(false);
    expect(beatAt(S, iLast - 2, 10, true).ten).toBe(false);   // a steady stretch earlier in the round
    expect(beatAt(S, iLast - 1, 3, true).ten).toBe(false);    // the last burst: 18 seconds left in the round
  });
  it("one round in a lighter week: the same edges", () => {
    const one = walk("pressure", { rounds: 1, mins: 3, every: 20, secs: 5, rest: 60, wu: 1, cd: 1, arms: 1 });
    expect([one.only("bell1").length, one.only("bell2").length, one.only("bell3").length]).toEqual([1, 1, 1]);
    expect(one.only("warn").map((x) => x.at)).toEqual([230]);
    expect(one.only("whistle").map((x) => x.at)).toEqual([50, 290]);
  });
});

describe("the rounds in the other programmes", () => {
  it("Fighter's simulation: three minutes a round, a bell at each edge, a double beep at each minute, the clapper ten seconds from each round's end, the whistle ten from each rest's", () => {
    const { S, only } = walk("sim", { rounds: 6, rest: 60 });
    expect(only("bell1").length).toBe(6);
    expect(only("bell2").length).toBe(5);
    expect(only("bell3").length).toBe(1);
    expect(only("change").length).toBe(6 * 2);
    roundEnds(S).forEach((end) => expect(only("warn").map((x) => x.at)).toContain(end - 10));
    expect([only("warn").length, only("whistle").length]).toEqual([6, 5]);       // every round, and every minute's rest
  });
  it("the camp's and Prep's rounds, and the rounds on the erg: the same", () => {
    [["csim", { rounds: 6, rest: 60, mins: 3, R: 6, arms: 1 }], ["csim", { rounds: 3, rest: 60, mins: 3, pace: 1 }], ["ergrounds", { rounds: 7, mins: 3, rest: 60, R: 6 }]].forEach(([k, o]) => {
      const { S, only } = walk(k, o), n = o.rounds;
      expect([k, only("bell1").length, only("bell2").length, only("bell3").length]).toEqual([k, n, n - 1, 1]);
      roundEnds(S).forEach((end) => expect(only("warn").map((x) => x.at)).toContain(end - 10));
      expect(only("whistle").length).toBe(S.filter((p) => !(p.t === "w" || p.inR) && p.s >= 30).length);
    });
  });
});

describe("a rest clock", () => {
  it("ten seconds left: the whistle, seconds out; then the 3-2-1; then one ring of the bell", () => {
    const { out } = walk("rest", { secs: 90 });
    expect(out.map((x) => x.cue + "@" + x.at)).toEqual(["tick@0", "whistle@80", "tick@87", "tick@88", "tick@89", "bell1@90"]);
  });
  it("a rest under 30 seconds gets the 3-2-1 and the bell, no whistle", () => {
    const { tens, only } = walk("rest", { secs: 20 });
    expect([tens().length, only("tick").length]).toEqual([0, 4]);
  });
  it("a rest with the jumps in it: the whistle before each rest ends, the 3-2-1 before the jumps end", () => {
    const { out } = walk("rest", { a: 90, then: "BOX JUMP ×3", w: 15, b: 120 });
    expect(out.filter((x) => x.cue !== "tick").map((x) => x.cue + "@" + x.at)).toEqual(["ease@0", "whistle@80", "go@90", "ease@105", "whistle@215", "bell1@225"]);
  });
  it("the last ten seconds are marked", () => {
    const S = timerSteps("rest", { secs: 90 });
    expect([beatAt(S, 0, 11, false).ten, beatAt(S, 0, 10, false).ten, beatAt(S, 0, 1, false).ten]).toEqual([false, true, true]);
  });
});

describe("the 4 × 4", () => {
  it("every four minutes of work and every three easy: the warning at ten seconds, the 3-2-1, then the next", () => {
    const { only } = walk("vo2", { n: 4 });
    const { tens } = walk("vo2", { n: 4 });
    expect(tens().length).toBe(timerSteps("vo2", { n: 4 }).filter((p) => p.s >= 30).length);
    expect([only("warn").length, only("whistle").length]).toEqual([4, 3]);
    expect(only("go").length + only("ease").length + only("done").length).toBe(timerSteps("vo2", { n: 4 }).length + 1);   // the start, then every change
    expect(only("done").length).toBe(1);
  });
});

/* ================================================================
   A PHONE BUSY FOR A MOMENT — the timer looks at the clock five times a
   second, but a phone drawing the screen, or just woken, can miss a second
   or two. The ten-second warning used to need the tenth second itself; now
   it's given at the first look inside the last ten that's no more than two
   seconds late, and still only once.
   ================================================================ */
describe("ten seconds left, on a phone that missed a second", () => {
  it("seen first at nine or eight seconds left, the warning still comes; at seven it's too late to mean ten, and doesn't", () => {
    const S = timerSteps("rest", { secs: 90 });
    expect([11, 10, 9, 8, 7, 1].map((r) => beatAt(S, 0, r, false).warn)).toEqual([false, true, true, true, false, false]);
  });
  it("once for the round, even when its last ten seconds cross from one part into the next", () => {
    const round = [{ t: "r", s: 60 }, { t: "w", s: 22 }, { t: "w", s: 9 }, { t: "r", s: 60 }];
    const a = beatAt(round, 1, 1, true), b = beatAt(round, 2, 9, true);
    expect([a.warn, a.left, b.warn, b.left]).toEqual([true, 10, true, 9]);
    expect(a.seg).toBe(b.seg);
    expect(warnCue(a)).toBe("warn");
    expect(warnCue(beatAt(round, 0, 10, true))).toBe("whistle");
  });
  it("walked with seconds missed at random, up to two in a row, through every round, every timer still gives each warning exactly once", () => {
    [["pressure", { rounds: 3, mins: 3, every: 20, secs: 5, rest: 60, wu: 1, cd: 2, arms: 1 }], ["sim", { rounds: 6, rest: 60 }], ["csim", { rounds: 6, rest: 60, mins: 3, R: 6, arms: 1 }], ["vo2", { n: 4, wu: 5, cd: 3 }], ["rest", { secs: 90 }]].forEach(([k, o]) => {
      const S = timerSteps(k, o), rounds = BELL_KINDS.indexOf(k) >= 0, want = walk(k, o).tens().length;
      for (let seed = 1; seed <= 20; seed++) {
        let x = seed * 7919, got = 0, busy = 0; const given = new Set();
        S.forEach((p, i) => { for (let rem = p.s; rem >= 1; rem--) {
          x = (x * 16807) % 2147483647; if (x % 2 === 0 && busy < 2) { busy++; continue; }          // this second the phone was busy
          busy = 0;
          const b = beatAt(S, i, rem, rounds); if (b.warn && !given.has(b.seg)) { given.add(b.seg); got++; } } });
        expect([k, seed, got]).toEqual([k, seed, want]);
      }
    });
  });
});

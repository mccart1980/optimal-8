/* ================================================================
   THE GUARD — what comes off a day, in one place, for every programme.

   Three things take work off: a sore Achilles or knee (3 or more on
   Sunday's check), a sore hamstring (the same), and a red morning. Each
   card used to say for itself what it was, and some never did: the box
   jumps, the loaded jumps, the build-ups in a warm-up, the bar-speed
   tests and the heaviest-five tests stayed on the page. Here the name of
   the exercise decides, whatever card it's on: a card of its own, half of
   a pair, the jumps inside a heavy set, or a line of a warm-up.

   Nothing is put in its place. The card goes, or the line does, and the
   rest of the session runs as written. It reads weeks from Monday 28
   December 2026: a day trained before that keeps the page it was
   trained on, so no finished day changes.
   ================================================================ */
export const GUARD_SINCE = "2026-12-28";

/* Named by what the exercise is called. JUMP: anything that leaves the
   ground or lands. SPRINT: anything run or pushed as fast as possible on
   foot. THROW: anything thrown as hard as possible. TEST: anything done
   for a number. guard.test.jsx walks every card of every programme and
   fails on a fast-sounding name that is in none of these lists and not
   in SAFE. */
export const JUMP = /\bjumps?\b|\bhops?\b|\bbounds?\b|\bA-skips\b|drop landing/i;
export const SPRINT = /(?<!bike )sprints?\b|build-ups?\b|\d+ m @|stance start|close and plant|shuttle|sled start|easy sled run/i;
export const THROW = /\bthrows?\b|chest pass|\bslams?\b|landmine punch|bike sprints/i;
export const TEST = /heaviest 5|heaviest five|profiles?\b|at (?:four|five) loads|for distance|top triple|working-weight check|jump check|\btests?\b/i;
/* the leg lifts done for a number: off in a week the Achilles, the knee or the hamstring is sore. The working sets stay. */
export const LEG_TEST = /(?:squat|trap bar)\b.*(?:top triple|at (?:four|five) loads)|profile — (?:squat|trap bar)$/i;
export const SAFE = /medicine-ball drops|the 20-minute sit/i;

const KEPT = /^(?:bodyweight|waist|resting heart rate|bolt)\b/i;
const on = (re, n) => re.test(n) && !SAFE.test(n);
/* is this exercise off today? */
export const offToday = (name, g) => { const n = String(name || "");
  return !!((g.jumps || g.red) && on(JUMP, n) || (g.sprints || g.red) && on(SPRINT, n) || g.red && (on(THROW, n) || on(TEST, n)) || g.legs && on(LEG_TEST, n)); };
/* what's off, from the week's prescription and the morning's colour */
export const guardOf = (rx, red) => { const g = { jumps: !!(rx && rx.noImpact), sprints: !!(rx && (rx.noImpact || rx.noSprint)), legs: !!(rx && (rx.noImpact || rx.noSprint)), red: !!red }; return g.jumps || g.sprints || g.red ? g : null; };

export const WHY_IMPACT = "Achilles or knee at 3 or more on Sunday's check: no jumps, no sprints and no leg tests this week. Easy runs are on the bike.";
export const WHY_HAM = "Hamstring at 3 or more on Sunday's check: no sprints, no sled and no leg tests this week.";

const v = (x, rx) => (typeof x === "function" ? x(rx) : x);
/* a warm-up list without the lines that are off, and without a heading left over nothing */
export const guardList = (rows, g) => { const kept = rows.filter((r) => !offToday(r[0], g));
  return kept.filter((r, i) => r[1] || (kept[i + 1] && kept[i + 1][1])); };
/* what a card says, once its jumps are gone: no circuit, no build-ups, no new max from a test that didn't run */
const CUT = [[/CONTRAST · /g, ""], [/ \+ (?:the )?(?:jump )?circuit/gi, ""], [/, fast, into the jump circuit/gi, ", fast"], [/ of the new working max/gi, " of your working max"], [/^and the build-ups$/i, "easy, no build-ups"]];
export const cutWords = (s) => (typeof s === "string" ? CUT.reduce((t, [a, b]) => t.replace(a, b), s) : s);

/* One block with the day's limits read into it, or null when nothing of it is left. */
export function guardBlock(b, rx, g, proto) {
  if (!g || !b || !b.L) return b;
  const name = String(v(b.n, rx) || "");
  if (/^warm-up/i.test(name) && v(b.p, rx)) {
    const key = v(b.p, rx), P = proto && proto[key], items = v(b.items, rx) || [];
    const i = P && P.i ? guardList(P.i, g) : null, its = items.filter((it) => !offToday(v(it.n, rx), g));
    if ((!i || i.length === P.i.length) && its.length === items.length) return b;
    const out = Object.assign({}, b, { items: its, rxLine: () => "no jumps or sprints today", guarded: 1 });
    if (i && i.length !== P.i.length) { if (!i.length) return null;
      out.p = key + "~" + (g.red ? "r" : "") + (g.jumps ? "j" : "") + (g.sprints ? "s" : "");
      proto[out.p] = Object.assign({}, P, { i }); }
    return out;
  }
  const items = v(b.items, rx) || [];
  if (b.profile && g.red) return null;
  if (!items.length) return offToday(name, g) ? null : b;
  /* a card named for what's off goes whole, but for its lift (the squat with its jump circuit) and the scales and the tape */
  const gone = offToday(name, g), left = items.filter((it) => { const n = v(it.n, rx); return !offToday(n, g) && (!gone || KEPT.test(n) || (it.k === "wr" && b.mainLift)); });
  if (!left.length) return null;
  if (gone && !b.mainLift) return Object.assign({}, b, { items: left, n: left.map((it) => v(it.n, rx)).join(" + "), timer: null, rxLine: null, w: null, why: null, note: null, guarded: 1 });
  /* the jumps a timer calls between heavy sets, though no card names them */
  const t = v(b.timer, rx), calls = t && t.opt && Array.isArray(t.opt.items) ? t.opt.items : null, keep = calls && calls.filter((x) => !offToday(x, g));
  const timed = !!calls && keep.length !== calls.length;
  if (left.length === items.length && !timed) return b;
  /* what's left keeps its own sets and its own rest */
  const out = Object.assign({}, b, { n: name.replace(/ \+ The Jump Circuit$/i, ""), items: left.map((it) => Object.assign({}, it, { s: cutWords(v(it.s, rx)) })), pair: left.length === 2 ? b.pair : 0, guarded: 1,
    rxLine: () => (b.profile ? left.map((it) => v(it.n, rx)).join(" · ") : cutWords(v(b.rxLine, rx))) });
  const pres = v(b.pres, rx); if (pres) out.pres = Object.assign({}, pres, { sc: cutWords(pres.sc) });
  if (timed) out.timer = keep.length > 1 ? Object.assign({}, t, { opt: Object.assign({}, t.opt, { items: keep }) }) : null;
  return out;
}
export const guardDay = (blocks, rx, g, proto) => (g ? blocks.map((b) => guardBlock(b, rx, g, proto)).filter(Boolean) : blocks);

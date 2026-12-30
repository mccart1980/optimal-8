// YOUTH PATHWAY — running, worked out from a run the athlete has already done.
//
// No test, no maximum, no table of what a 16-year-old "should" run. One recent
// run and how it felt gives an easy pace. Everything else is a step from that,
// and how it feels always beats the number. Without a recent run there are no
// paces at all: minutes and a talk test, from walk-and-jog upwards.
//
// The 2021 expert statement on youth running found no research that supports a
// set weekly distance or rate of increase. So distance starts at or under what
// the athlete already runs, moves in small steps and eases off every fourth
// week. Those steps are coaching judgement, not a proven number.
export const MAX_WEEK_KM = 40;
const round = (x, step) => Math.round(x / step) * step;
export const half = (km) => Math.floor(km * 2 + 1e-9) / 2;                      // to the half kilometre, always down

// seconds per kilometre, a slow end and a quick end
export function easyPace(run) {
  if (!run?.known) return null;
  const p = run.minutes * 60 / run.km * { easy: 1, steady: 1.08, hard: 1.2 }[run.felt];
  return { quick: round(p, 5), slow: round(p * 1.08, 5), mid: p * 1.04 };
}
// Repeats are a share quicker than easy pace, always given as a range, always under a stated effort.
export const REPEATS = Object.freeze({
  steady: { quick: 0.88, slow: 0.93, effort: 6 },   // comfortably quick
  strong: { quick: 0.84, slow: 0.89, effort: 7 },   // strong but even
  round: { quick: 0.80, slow: 0.86, effort: 8 },    // a hard round, never all-out
  check: { quick: 0.80, slow: 0.86, effort: 8 },    // the same effort, measured
});
export function repeatPace(run, kind) {
  const e = easyPace(run); if (!e) return null;
  return { quick: round(e.quick * REPEATS[kind].quick, 5), slow: round(e.quick * REPEATS[kind].slow, 5) };
}
export const distanceIn = (seconds, pace) => ({ from: round(seconds / pace.slow * 1000, 10), to: round(seconds / pace.quick * 1000, 10) });
export const clock = (s) => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');
export const paceText = (p) => (p.quick === p.slow ? clock(p.quick) : clock(p.quick) + ' to ' + clock(p.slow)) + ' a kilometre';

// How each of the twelve weeks compares with what the athlete already runs.
export const WEEK_SHARE = Object.freeze([0.85, 0.9, 0.95, 0.7, 0.95, 1, 1.05, 0.75, 1.05, 1.1, 1.1, 0.7]);
export function weekKm(run, week) {
  if (!run?.known) return null;
  const settled = run.weeks >= 6 ? 1 : run.weeks >= 3 ? 0.9 : 0.8;            // a new habit starts lower
  return Math.min(run.weekKm, MAX_WEEK_KM) * settled * WEEK_SHARE[week - 1];
}
export const longestKm = (run, week) => run.longestKm * (week <= 4 ? 1 : week <= 8 ? 1.05 : 1.1) * ([4, 8, 12].includes(week) ? 0.75 : 1);

// Walk and jog, for anyone without a recent run. [jog minutes, walk minutes, times]
export const WALK_JOG = Object.freeze([[1, 1, 8], [1, 1, 9], [2, 1, 6], [1, 1, 7], [3, 1, 5], [4, 1, 4], [5, 1, 4], [3, 1, 4], [7, 1, 3], [10, 1, 2], [12, 1, 2], [8, 1, 2]]);

import { iso, mondayOf, parseISO, addDays } from "./ui.jsx";
import { campMaster, campBenchMaster, campEdge } from "./camp.js";
import { prepRx, prepEdge, prepBench, prepPsq, PSQ_CAP } from "./prep.js";
import { lowerStage } from "./safety.js";
import { sppWeekRx } from "./spp.js";
import { isIll, checkDone } from "./metrics.js";

/* ================================================================
   THE SEASON BUILDER — season-builder.md, as code.

   Settings asks one question, "Fight booked?", and a handful more if
   the answer is yes. Every answer is kept as a PLAN: the inputs and the
   Monday it runs from. The season is the plans laid end to end — each
   one runs from its own Monday until the next one starts — so changing
   an answer re-plans from today forward and every week already lived
   keeps the plan it was lived under.

   A plan is built out of the two master programs and nothing else:
     · no fight      — Prep's 16-week cycle, on repeat; a Prep that's
                       running carries on to its test week first
                     — or Strength, Power and Physique's 12 weeks, on
                       repeat, the same way (a cycle that's running
                       carries on to its test week first)
     · 11+ weeks     — Prep fitted by the N table, then the full camp
     · 6–10 (7–10)   — the camp, shortened from the front
     · under 6 (7)   — the short-notice camp
     · after a fight — the head check, the transition, then Prep
   Each week of the result is a ROW: { program, id, mon, sun, ... }.
   The week's prescription is campWeekRx / prepWeekRx below, read off
   the master week the row names, with only the changes these pages
   write: the format, the pairs, starting fitness, engine-first, the
   emphasis, the tendon ramp, the Edge's window and the standing rules.
   ================================================================ */

const WEEK_MS = 604800000;
export const monOf = (isoDay) => iso(mondayOf(parseISO(isoDay)));
export const weeksBetween = (a, b) => Math.round((parseISO(monOf(b)) - parseISO(monOf(a))) / WEEK_MS);
/* A plan made on a Monday starts that Monday; otherwise the next one. */
export const planStartFor = (today) => { const m = monOf(today); return m === today ? today : addDays(m, 7); };
const containsDate = (mon, md) => { const y = Number(mon.slice(0, 4)); return [y, y + 1].some((yy) => { const d = yy + "-" + md; return d >= mon && d <= addDays(mon, 6); }); };

export const FIGHT_DEFAULTS = { rounds: 6, mins: 3, rest: 60, weighIn: "before", fitness: "good", emphasis: "none" };
export const FITNESS = ["low", "moderate", "good"];
export const EMPHASES = ["none", "power", "strength", "durability"];

/* ---------------- fights in a series ----------------
   Up to three fights in one plan: the first in the plan's own fields
   (fight, rounds, mins, rest), the others in inputs.more as { fight,
   rounds, mins, rest }. In date order, each at least two weeks after the
   one before; a fight closer than that, or a fourth, is left out. The
   weigh-in time is the first fight's, and the weight plan follows the
   first fight only. */
export const SERIES_MAX = 3, SERIES_GAP_DAYS = 14, SERIES_WEEKS = 7;
const dayGap = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 86400000);
export function seriesOf(inp) {
  if (!inp || !inp.booked || !inp.fight) return [];
  const all = [{ fight: inp.fight, rounds: inp.rounds, mins: inp.mins, rest: inp.rest }]
    .concat((inp.more || []).filter((f) => f && f.fight).map((f) => ({ fight: f.fight, rounds: f.rounds, mins: f.mins, rest: f.rest })));
  all.sort((a, b) => (a.fight < b.fight ? -1 : a.fight > b.fight ? 1 : 0));
  const out = [];
  all.forEach((f) => { if (out.length < SERIES_MAX && (!out.length || dayGap(out[out.length - 1].fight, f.fight) >= SERIES_GAP_DAYS)) out.push(f); });
  return out;
}
/* What Settings shows as the fights still to come: a fight that has
   passed drops off and the next takes its place. Its weight limit doesn't
   carry over: the weight plan is the first fight's. */
export function liveSeason(season, today) {
  if (!season || !season.booked || !season.fight || season.fight >= today || !(season.more || []).some((f) => f && f.fight >= today)) return season;
  const ahead = seriesOf(Object.assign({}, season, { more: season.more })).filter((f) => f.fight >= today);
  if (!ahead.length) return season;
  return Object.assign({}, season, ahead[0], { more: ahead.slice(1), limit: "", tol: "", natural: "" });
}
/* The weeks between two fights, after the easy week: m weeks before the
   next fight's week. Two weeks: a hard week if the fight is twelve or
   more days after its Monday, otherwise the sharpen week. */
export function betweenLayout(m, lastWeekToFight) {
  if (m <= 0) return [];
  if (m === 1) return ["T"];
  if (m === 2) return ["T", lastWeekToFight >= 12 ? "E1" : "S"];
  return ["T"].concat({ 3: ["E1"], 4: ["E1", "E2"], 5: ["B3", "E1", "E2"] }[m] || ["B2", "B3", "E1", "E2"]).concat(["S"]);
}
/* A plan with more than one fight runs as one plan a fight: the next
   fight's plan starts the Monday after the last one's fight week, and
   only the fights whose week is still to come count. A later plan
   replaces whatever an earlier one laid out from its own Monday on. */
function expandSeries(plans) {
  const out = [];
  plans.forEach((p, i) => {
    const next = plans[i + 1];
    const list = seriesOf(p.inputs);
    if (list.length < 2) { out.push(p); return; }
    const live = list.filter((f) => monOf(f.fight) >= p.from);
    if (!live.length) { out.push(p); return; }
    const one = (f) => ({ fight: f.fight, rounds: f.rounds, mins: f.mins, rest: f.rest });
    out.push(Object.assign({}, p, { inputs: Object.assign({}, p.inputs, one(live[0])) }));
    for (let k = 1; k < live.length; k++) {
      const from = addDays(monOf(live[k - 1].fight), 7);
      if (next && from >= next.from) break;
      out.push({ from, made: p.made, series: 1, inputs: Object.assign({}, p.inputs, one(live[k]), { restart: undefined, repeat: undefined }) });
    }
  });
  return out;
}

/* ---------------- the camp, and how it shortens ---------------- */
export const MASTER_WEEK = { F1: 1, F: 1, B1: 2, B2: 3, B3: 4, E: 5, P1: 6, P2: 7, P3: 8, S: 9, FW: 10, E1: 6, E2: 8 };
const MASTER_10 = ["F", "B1", "B2", "B3", "E", "P1", "P2", "P3", "S", "FW"];
export const CAMP_MG = {
  10: MASTER_10,
  9: ["F", "B2", "B3", "E", "P1", "P2", "P3", "S", "FW"],
  8: ["F", "B2", "E", "P1", "P2", "P3", "S", "FW"],
  7: ["F", "B2", "P1", "P2", "P3", "S", "FW"],
  6: ["F", "B2", "P1", "P3", "S", "FW"],
};
export const CAMP_LOW = {
  10: ["F1", "F", "B2", "B3", "E", "P1", "P2", "P3", "S", "FW"],
  9: ["F1", "F", "B2", "E", "P1", "P2", "P3", "S", "FW"],
  8: ["F1", "F", "B2", "P1", "P2", "P3", "S", "FW"],
  7: ["F1", "F", "B2", "P1", "P3", "S", "FW"],
};
export const SHORT_MG = { 5: ["F", "E1", "E2", "S", "FW"], 4: ["F", "E1", "S", "FW"], 3: ["E1", "S", "FW"], 2: ["S", "FW"], 1: ["FW"] };
export const SHORT_LOW = { 6: ["F1", "F", "E1", "E2", "S", "FW"], 5: ["F1", "E1", "E2", "S", "FW"], 4: ["F1", "E1", "S", "FW"], 3: ["F1", "S", "FW"], 2: ["S", "FW"], 1: ["FW"] };

/* The camp for M weeks from this fitness, and whether it is the
   short-notice camp. */
export function campLayout(M, fitness) {
  const low = fitness === "low", m = Math.max(1, Math.min(10, M));
  if (low) return m >= 7 ? { ids: CAMP_LOW[m], short: false } : { ids: SHORT_LOW[m], short: true };
  return m >= 6 ? { ids: CAMP_MG[m], short: false } : { ids: SHORT_MG[m], short: true };
}

/* ---------------- Prep, fitted by the N table ---------------- */
export const CYCLE16 = ["P1", "P2", "P3", "P4", "P4b", "P5", "P6", "P7", "P8", "P9", "P10", "P11", "P12", "P12b", "P13", "P14"];
const P = (...a) => a.map((x) => "P" + x);
export const PREP_N = {
  15: P(1, 2, 3, 4, "4b", 5, 6, 7, 8, 9, 10, 11, 12, 13, 14),
  14: P(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14),
  13: P(2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14),
  12: P(3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14),
  11: P(3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 14),
  10: P(3, 4, 5, 6, 7, 8, 9, 10, 13, 14),
  9: P(3, 4, 5, 7, 8, 9, 10, 13, 14),
  8: P(4, 5, 7, 8, 9, 10, 13, 14),
  7: P(4, 5, 7, 8, 9, 10, 14),
  6: P(4, 5, 7, 8, 10, 14),
  5: P(4, 7, 8, 10, 14),
  4: P(4, 7, 8, 14),
};
/* THE COMEBACK — from low fitness, a Prep that doesn't follow a fight's
   transition starts at its own week 1: P1 and P2 always, then the N table's
   weeks, taken out in this order as it shortens — P11, P12, P8, P3, P6,
   P13, P9, P4, P10, P5. Fifteen weeks or more start at week 1 already. */
export const COMEBACK_N = {
  14: P(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14),
  13: P(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 14),
  12: P(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 13, 14),
  11: P(1, 2, 3, 4, 5, 6, 7, 9, 10, 13, 14),
  10: P(1, 2, 4, 5, 6, 7, 9, 10, 13, 14),
  9: P(1, 2, 4, 5, 7, 9, 10, 13, 14),
  8: P(1, 2, 4, 5, 7, 9, 10, 14),
  7: P(1, 2, 4, 5, 7, 10, 14),
  6: P(1, 2, 5, 7, 10, 14),
  5: P(1, 2, 5, 7, 14),
  4: P(1, 2, 7, 14),
};
/* the order each table takes weeks out in as the Prep shortens */
export const DROP_ORDER = { standard: [1, 2, 11, 12, 6, 3, 13, 9, 5, 10], comeback: [11, 12, 8, 3, 6, 13, 9, 4, 10, 5] };
/* The Prep for N weeks, as segments that each end in a test day. */
export function prepLayout(N, comeback) {
  if (N >= 20) return [CYCLE16.slice()].concat(prepLayout(N - 16));
  if (N >= 17) { const c = CYCLE16.slice(); c.splice(5, 0, ...["P4c", "P4d", "P4e"].slice(0, N - 16)); return [c]; }
  if (N === 16) return [CYCLE16.slice()];
  if (comeback && COMEBACK_N[N]) return [COMEBACK_N[N].slice()];
  if (PREP_N[N]) return [PREP_N[N].slice()];
  return [];
}
/* a Prep week's place in the order: P4 · P4b · P4c · P5 … */
const weekKey = (id) => { const m = String(id).match(/^P(\d+)([a-z]?)$/); return m ? Number(m[1]) + (m[2] ? (m[2].charCodeAt(0) - 96) / 10 : 0) : 0; };
/* THE CONTINUATION — a re-plan made while a Prep is running carries it on.
   The weeks done stay done; the weeks left are the whole length's own table
   (weeks done + weeks left) after the week you're on. Too many: the table's
   order takes the extras out, never test week. Too few: the extras run
   straight after the week you're on — P4 again, +2.5% each time, from the
   build; after it, the last heavy week done again (P6–P8), or P12 again at
   88% from the fast block. Never a lighter, top-triple, easy or test week
   twice. Returns the weeks left, as segments. */
export function prepCarryOn(doneIds, left, comeback) {
  const lastId = doneIds[doneIds.length - 1], lastKey = weekKey(lastId), lastDoc = prepIdInfo(lastId).doc;
  const total = doneIds.length + left;
  const segs = prepLayout(Math.max(4, total), comeback);
  let rest = (segs[0] || PREP_N[4]).filter((id) => weekKey(id) > lastKey);
  const later = segs.slice(1);
  let room = left - later.reduce((a, x) => a + x.length, 0);
  if (rest[rest.length - 1] !== "P14") rest.push("P14");
  for (const d of DROP_ORDER[comeback ? "comeback" : "standard"]) {
    if (rest.length <= room) break;
    const i = rest.findIndex((id) => prepIdInfo(id).doc === d);
    if (i >= 0) rest.splice(i, 1);
  }
  if (rest.length > room) rest = rest.slice(rest.length - room);
  const extra = room - rest.length;
  if (extra > 0) {
    const all = doneIds.concat(rest);
    const anchor = doneIds.slice().reverse().find((id) => [5, 9, 10, 13, 14].indexOf(prepIdInfo(id).doc) < 0) || "P4";
    const ad = prepIdInfo(anchor).doc;
    if (ad <= 4) {
      /* P4 again, after any P4 repeat already in the weeks left */
      const used = all.filter((id) => /^P4[a-z]$/.test(id)).map((id) => id.charCodeAt(2));
      const from = used.length ? Math.max(...used) + 1 : 98;
      const at = rest.reduce((a, id, i) => (/^P4[a-z]$/.test(id) ? i + 1 : a), 0);
      rest.splice(at, 0, ...Array.from({ length: extra }, (_, i) => "P4" + String.fromCharCode(from + i)));
    } else rest = Array.from({ length: extra }, () => (ad >= 11 ? "P12b" : anchor)).concat(rest);
  }
  return [rest].concat(later);
}
/* THE FIGHT CALLED OFF — with no fight, a Prep that's running carries on
   in the 16-week cycle's own order, from the week after the one you're on
   to its test week. Returns the weeks left. */
export function prepRunOn(doneIds) {
  const lastKey = weekKey(doneIds[doneIds.length - 1]);
  return CYCLE16.filter((id) => weekKey(id) > lastKey);
}
/* STRENGTH, POWER AND PHYSIQUE: its twelve weeks, S1 to S12, on repeat */
export const CYCLE12 = ["S1", "S2", "S3", "S4", "S5", "S6", "S7", "S8", "S9", "S10", "S11", "S12"];
const sppDocOf = (id) => { const m = String(id).match(/^S(\d+)$/); return m ? Number(m[1]) : 1; };
/* a cycle's rows, from a week on: the week number is the calendar's */
function sppRows(ids, cycle, extra) {
  return ids.map((id) => Object.assign({ program: "spp", id, doc: sppDocOf(id), idx: sppDocOf(id), cycle }, extra || {}));
}

/* "P4b" → document row 4, two and a half percent on; "P12b" → row 12 at 88% */
export function prepIdInfo(id) {
  const m = String(id).match(/^P(\d+)([a-z]?)$/); const doc = m ? Number(m[1]) : 1, s = m ? m[2] : "";
  const plus = doc === 4 && s ? 2.5 * (s.charCodeAt(0) - 97) : 0;
  return { doc, plus, p88: doc === 12 && s === "b" };
}

/* ================================================================
   THE ROWS
   ================================================================ */
const fightMinutes = (inp) => (Number(inp.rounds) || 6) * (Number(inp.mins) || 3);
export const transitionWeeks = (inp) => (fightMinutes(inp) <= 9 ? 1 : 2);

/* o: { comeback, done } — a comeback Prep's rows carry it and their place
   in it (pk), so the ramp runs its first weeks; a carried-on Prep counts on
   from the weeks already done, which drew the profiles */
function prepRows(ids, segIdx, extra, o) {
  o = o || {};
  const done = o.done || [];
  const hasDoc = (d) => ids.concat(done).some((x) => prepIdInfo(x).doc === d);
  /* test day's depth jump is from the box you've trained on */
  const depthTrained = ids.concat(done).some((x) => { const d = prepIdInfo(x).doc; return d >= 11 && d <= 13; });
  return ids.map((id, i) => {
    const inf = prepIdInfo(id);
    const r = Object.assign({ program: "prep", id, doc: inf.doc, plus: inf.plus, p88: inf.p88, seg: segIdx, segLen: ids.length + done.length, depthTrained }, extra || {});
    r.profile = (i === 0 && !done.length) || inf.doc === 10 || (inf.doc === 14 && !hasDoc(10));
    if (o.comeback) { r.comeback = 1; r.pk = done.length + i + 1; }
    return r;
  });
}

/* THE TRANSITION after a fight, week by week from the Monday after fight
   week: { mon, hold } while the head check holds it, then the transition
   — one week after a fight of 9 minutes or less, two after a longer one —
   and on until the strap says you're back, for the weeks that have
   happened. With a fight booked after it, it doesn't run on: the
   fight's own weeks come first (runOn false).
   The head check: the app asks the morning after the fight, and the
   transition doesn't start until it's answered. Yes — stopped, dropped or
   any symptoms — and it doesn't start until a doctor has cleared you: the
   weeks up to the clearance (or, uncleared or unanswered, up to this one)
   are held. No, and it starts. */
function transitionPlan(fight, finp, ctx, runOn) {
  const tw = transitionWeeks(finp);
  const out = [];
  let mon = addDays(monOf(fight), 7);
  const h = ctx.head ? ctx.head(fight) : null;
  const unanswered = !!ctx.head && !h && addDays(fight, 1) <= ctx.today;
  if ((h && h.a === "yes") || unanswered) {
    const clearMon = h && h.cleared ? planStartFor(h.cleared) : null;
    while (clearMon ? mon < clearMon : mon <= ctx.todayMon) { out.push({ mon, hold: 1 }); mon = addDays(mon, 7); if (out.length > 52) break; }
  }
  let k = 0;
  while (k < tw || (runOn !== false && mon <= ctx.todayMon && !ctx.strapBack(addDays(mon, -1)))) {
    out.push({ mon, idx: ++k, tw }); mon = addDays(mon, 7); if (k > 12) break;
  }
  return { weeks: out, end: mon, tw };
}
const transitionRow = (t, fight) => (t.hold
  ? { program: "transition", id: "HOLD", hold: 1, idx: 0, tw: 0, fight }
  : { program: "transition", id: "T", idx: t.idx, tw: t.tw, fight });

/* ---------------- a running camp whose fight moves ----------------
   L weeks are done and M are left, fight week included. A camp of ten
   weeks or fewer in all takes the tail of the camp the app builds at
   that length; a longer one is the master counted back from the fight.
   Where that breaks the camp's own rhythm at the join — more than four
   hard weeks in a row, or the easy week inside two weeks of the last
   easy or sharpen week — the weeks before the sharpen week are laid
   again to keep it. Never the two-thirds week, never week 1's tests. */
const HARD_WK = (x) => /^(B|P|E\d)/.test(x);
export function campRhythm(lived, rest) {
  let run = 0, load = 0, ok = true;
  lived.concat(rest).forEach((x, i) => {
    const mine = i >= lived.length;
    if (HARD_WK(x)) { run++; load++; if (mine && run > 4) ok = false; return; }
    if (x === "E" && mine && load < 2) ok = false;
    run = 0; load = x === "E" || x === "S" ? 0 : load + 1;
  });
  return ok;
}
/* H weeks before the sharpen week: runs of hard weeks with an easy week
   between them — the last run as near the three-week peak as it can be,
   then as few easy weeks as keep the rhythm, then the later runs the
   longer ones. The last run is the peak; a run before an easy week is
   build weeks. */
function campFill(lived, H) {
  const cost = { 0: 0, 3: 0, 4: 1, 2: 2, 1: 3 };
  let best = null;
  for (let mask = 0; mask < (1 << H); mask++) {
    const runs = [0];
    for (let k = 0; k < H; k++) { if (mask & (1 << k)) runs[runs.length - 1]++; else runs.push(0); }
    const last = runs[runs.length - 1];
    if ((H && !last) || runs.some((r) => r > 4)) continue;
    const out = [];
    runs.forEach((r, j) => {
      if (j) out.push("E");
      const final = j === runs.length - 1;
      (final ? ["B3", "P1", "P2", "P3"] : ["F", "B1", "B2", "B3"]).slice(4 - r).forEach((x) => out.push(x));
    });
    if (!campRhythm(lived, out.concat(["S", "FW"]))) continue;
    const key = [cost[last], runs.length - 1].concat(runs.slice().reverse().map((r) => 4 - r));
    if (!best || key.join() < best.key.join()) best = { key, out };
  }
  return best ? best.out : null;
}
export function campMoved(ids, L, M, fitness) {
  const lived = ids.slice(0, L), T = L + M, lay = T <= 10 ? campLayout(T, fitness) : null;
  let rest = (lay ? lay.ids.slice(L) : MASTER_10.slice(10 - M)).map((x) => (x === "F1" ? "F" : x));
  if (M > 2 && !campRhythm(lived, rest)) { const body = campFill(lived, M - 2); if (body) rest = body.concat(["S", "FW"]); }
  /* a fight put back a week or two with the peak under way: the peak
     week again, not a build week; further back than that, the build */
  let b = 0; while (/^B/.test(rest[b] || "")) b++;
  if (b && rest[b] === "E" && M - (ids.length - L) <= 2 && /^(P|E\d)/.test(lived[L - 1] || "")) rest = rest.map((x, k) => (k < b ? "P2" : x));
  return { rest, short: lay ? lay.short : false };
}

/* BETWEEN TWO FIGHTS: [monday, row] from the Monday after the last
   fight's week to the next fight's week. The head check holds what it
   holds; then the easy week, the hard weeks the gap has room for (the
   engine weeks: the four 4-minute efforts and the repeat bursts, the
   lifts at their hold dose), the sharpen week and fight week. Its camp
   rows are a camp of their own for the next fight: no checks, no week-1
   tests, no new baseline. */
function betweenRows(prev, prevInp, inp, ctx) {
  const fightMon = monOf(inp.fight);
  const out = [];
  transitionPlan(prev, prevInp, ctx, false).weeks.filter((t) => t.hold && t.mon < fightMon).forEach((t) => out.push([t.mon, transitionRow(t, prev)]));
  const m0 = out.length ? addDays(out[out.length - 1][0], 7) : addDays(monOf(prev), 7);
  const m = weeksBetween(m0, fightMon);
  const lay = betweenLayout(m, dayGap(addDays(m0, 7 * (m - 1)), inp.fight));
  const ids = lay.filter((x) => x !== "T").concat(["FW"]);
  const n = ids.length;
  const sIdx = ids.indexOf("S");
  const camp = { R: Number(inp.rounds) || 6, mins: Number(inp.mins) || 3, rest: Number(inp.rest) || 60, fitness: "good", entered: inp.fitness,
    emphasis: inp.emphasis || "none", ef: false, short: true, firstEdge: 0, lastBuild: ids.reduce((a, x, i) => (/^B/.test(x) ? i : a), -1),
    lastHard: (sIdx >= 0 ? sIdx : n - 1) - 1, n, ids, fight: inp.fight, weighIn: inp.weighIn || "before", checks: null, afterTest: false,
    weekOneTests: false, continuation: true, preInWeek1: false, between: 1, after: prev };
  let mon = m0, k = 0;
  const campStart = lay[0] === "T" ? addDays(m0, 7) : m0;
  lay.forEach((id) => {
    out.push([mon, id === "T" ? { program: "transition", id: "T", idx: 1, tw: 1, fight: prev, between: 1, next: inp.fight } : { program: "camp", id, idx: ++k, campStart, camp }]);
    mon = addDays(mon, 7);
  });
  out.push([fightMon, { program: "camp", id: "FW", idx: ++k, campStart: k === 1 ? fightMon : campStart, camp }]);
  return out;
}

/* One plan's rows, from its own Monday. ctx carries what came before:
   the last fight and its transition, and the row before. */
function genPlan(plan, ctx, horizon) {
  const inp = Object.assign({}, FIGHT_DEFAULTS, plan.inputs || {});
  const rows = [];
  let cur = plan.from;
  const push = (r) => { rows.push(Object.assign({ mon: cur, sun: addDays(cur, 6), plan: plan.from }, r)); cur = addDays(cur, 7); };
  /* the cycles, numbered on from c0; comeback: the first one eases you in */
  const cycles = (c0, comeback) => {
    let c = c0 || 0;
    const first = c + 1;
    do { c += 1; prepRows(CYCLE16, c, { cycle: c }, { comeback: !!comeback && c === first }).forEach((r) => push(r)); } while (cur <= horizon);
  };
  const sppCycles = (c0) => { let c = c0 || 0; do { c += 1; sppRows(CYCLE12, c).forEach((r) => push(r)); } while (cur <= horizon); };
  /* after a fight's transition: the program you picked — Strength, Power
     and Physique from week 1, or Prep's cycle */
  const afterProgram = () => (inp.spp ? sppCycles(0) : cycles());
  const fightAhead = !!(inp.booked && inp.fight && monOf(inp.fight) >= cur);

  /* FIGHTS CLOSE TOGETHER: a fight whose week is seven weeks or less after
     the last fight's week. No camp of its own and no running-on transition:
     the head check, the easy week, the hard weeks the gap has room for,
     the sharpen week and fight week. */
  if (ctx.prevFight && fightAhead && monOf(inp.fight) > monOf(ctx.prevFight) && weeksBetween(monOf(ctx.prevFight), monOf(inp.fight)) <= SERIES_WEEKS) {
    betweenRows(ctx.prevFight, ctx.prevFightInp, inp, ctx).filter((x) => x[0] >= cur).forEach((x) => { cur = x[0]; push(x[1]); });
    transitionPlan(inp.fight, inp, ctx).weeks.forEach((t) => { cur = t.mon; push(transitionRow(t, inp.fight)); });
    afterProgram();
    return { rows };
  }

  /* a transition carried over from the last plan's fight */
  let afterFight = false;
  if (ctx.prevFight) {
    const tp = transitionPlan(ctx.prevFight, ctx.prevFightInp, ctx, !fightAhead);
    if (tp.end > cur) {
      afterFight = true;
      tp.weeks.filter((t) => t.mon >= cur).forEach((t) => { cur = t.mon; push(transitionRow(t, ctx.prevFight)); });
    } else if (tp.end === cur) afterFight = true;
  }

  const booked = !!(inp.booked && inp.fight && monOf(inp.fight) >= cur);
  /* a Prep already running when this plan starts — its weeks back to its
     first, or to the week after its last test week — carries on, unless
     you start it again. Its weeks stay one stretch with the weeks done. */
  const run = [];
  if (!rows.length && ctx.prepRun && !inp.restart) ctx.prepRun.forEach((r) => run.push(r));
  const keep = run.length ? Object.assign({ plan: run[0].plan }, run[0].cycle ? { cycle: run[0].cycle } : {}) : {};
  /* a Strength, Power and Physique cycle running into this plan's first
     Monday carries on to its test week, unless you start now */
  const srun = !rows.length && ctx.sppRun && !inp.restart ? ctx.sppRun : [];
  /* REPEAT THE WEEK: the week you're on runs again, so the carry starts at
     its number, not the next one; everything after it moves back a week */
  /* THE COMEBACK WEEK (brief 39): the cycle picks up at the week you'd
     reached — inp.resume, its number, never one the cycle hasn't come to —
     and that week runs twice when the plan starts on the day you come
     back (inp.resumeTwice): seven days at the comeback dose, then the
     week in full. */
  const sppIds = () => { const lastRow = srun[srun.length - 1], last = lastRow.doc, res = Number(inp.resume) || 0;
    if (res >= 1 && res <= Math.min(12, last + 1)) { const ids = CYCLE12.slice(res - 1); return inp.resumeTwice ? [CYCLE12[res - 1]].concat(ids) : ids; }
    /* a week run as the comeback week (cbk) hasn't been run in full: a
       later plan carries on at that week, not the one after it */
    return CYCLE12.slice(last - (inp.repeat || lastRow.cbk ? 1 : 0)); };
  /* the first of a week run twice is the comeback week's own */
  const cbkOf = (k) => (k === 0 && inp.resumeTwice && Number(inp.resume) >= 1 && Number(inp.resume) <= Math.min(12, srun[srun.length - 1].doc + 1) ? { cbk: 1 } : {});
  const sppCarry = () => { if (!srun.length) return 0;
    const c = srun[0].cycle || 1;
    sppRows(sppIds(), c, { carried: 1, plan: srun[0].plan }).forEach((r, k) => push(Object.assign(r, cbkOf(k))));
    return c; };
  /* N weeks of Strength, Power and Physique in front of a camp: the cycle
     that's running carries on, then the next one from week 1 */
  const sppFront = (N) => {
    const out = [];
    let c = 0;
    if (srun.length) { c = srun[0].cycle || 1; sppIds().forEach((id, k) => out.push([id, c, Object.assign({ carried: 1, plan: srun[0].plan }, cbkOf(k))])); }
    else if (!rows.length && ctx.sppRun && ctx.sppRun.length) c = ctx.sppRun[0].cycle || 0;
    while (out.length < N) { c += 1; CYCLE12.forEach((id) => out.push([id, c, {}])); }
    out.slice(0, N).forEach((x) => push(sppRows([x[0]], x[1], x[2])[0]));
  };
  if (!booked && inp.spp) {
    /* STRENGTH, POWER AND PHYSIQUE. A Prep that's running carries on to its
       test week first, and a cycle of this one that's running carries on
       in its own order; then the twelve weeks from week 1, on repeat. */
    if (run.length) prepRows(prepRunOn(run.map((r) => r.id)), run[0].seg || 1, Object.assign({ carried: 1 }, keep), { comeback: !!run[0].comeback, done: run.map((r) => r.id) }).forEach((r) => push(r));
    let c0 = sppCarry();
    /* started again: the next cycle's number */
    if (!c0 && !rows.length && ctx.sppRun && ctx.sppRun.length) c0 = ctx.sppRun[0].cycle || 0;
    sppCycles(c0);
    return { rows };
  }
  if (!booked) {
    /* NO FIGHT. A Prep that's running — a fight called off — carries on in
       the cycle's own order to its test week, then the cycle, on repeat.
       Otherwise the cycle starts at week 1; from low fitness, not straight
       after a fight's transition or a Prep test week, it eases you in. A
       Strength, Power and Physique cycle that's running carries on to its
       own test week first. */
    if (run.length) {
      prepRows(prepRunOn(run.map((r) => r.id)), run[0].seg || 1, Object.assign({ carried: 1 }, keep), { comeback: !!run[0].comeback, done: run.map((r) => r.id) }).forEach((r) => push(r));
      cycles(run[0].cycle || 0);
    } else {
      sppCarry();
      const lb = ctx.lastRow;
      const afterTest = !!(lb && lb.program === "prep" && lb.doc === 14 && addDays(lb.mon, 7) === cur);
      /* started again: the next cycle's number */
      const c0 = !rows.length && ctx.prepRun && ctx.prepRun.length ? ctx.prepRun[0].cycle || 0 : 0;
      cycles(c0, inp.fitness === "low" && !afterFight && !afterTest);
    }
    return { rows };
  }

  const fightMon = monOf(inp.fight);
  const M = weeksBetween(cur, fightMon) + 1;
  let fitness = inp.fitness;
  let lastBefore = rows.length ? rows[rows.length - 1] : ctx.lastRow;
  let filler = false;
  /* from low fitness, a Prep that doesn't follow a fight's transition is a comeback */
  const comeback = run.length ? !!run[0].comeback : fitness === "low" && !afterFight;
  if (M >= 11 && inp.spp) {
    /* STRENGTH, POWER AND PHYSIQUE IN FRONT: the cycle you're on carries
       on (or the twelve weeks from week 1, after a fight) until the camp's
       first Monday; the camp's checks are then in its week 1 */
    sppFront(M - 10);
    lastBefore = rows[rows.length - 1];
  } else if (M >= 11) {
    const N = M - 10;
    const segs = run.length ? prepCarryOn(run.map((r) => r.id), N, comeback) : prepLayout(N, comeback);
    if (run.length) segs.forEach((ids, si) => prepRows(ids, si ? si + 1 : run[0].seg || 1, si ? { fitted: 1, carried: 0 } : Object.assign({ fitted: 1, carried: 1 }, keep), si ? {} : { comeback, done: run.map((r) => r.id) }).forEach((r) => push(r)));
    else if (segs.length) segs.forEach((ids, si) => prepRows(ids, si + 1, { fitted: 1 }, { comeback: comeback && si === 0 }).forEach((r) => push(r)));
    else {
      /* 1–3 weeks: straight after a fight, the transition's easy weeks run
         on until the camp; otherwise those weeks run as P1, P2 and P3 */
      filler = true;
      for (let k = 0; k < N; k++) {
        if (afterFight) { const last = rows[rows.length - 1]; push({ program: "transition", id: "T", idx: (last && last.program === "transition" ? last.idx : 0) + 1, tw: transitionWeeks(ctx.prevFightInp || inp), fight: ctx.prevFight, runOn: 1 }); }
        else push(Object.assign(prepRows(["P1", "P2", "P3"].slice(k, k + 1), 1, { filler: 1 }, comeback ? { comeback: 1, done: ["P1", "P2", "P3"].slice(0, k) } : {})[0], { profile: k === 0 }));
      }
    }
    if (rows.length) lastBefore = rows[rows.length - 1];
  }
  /* a re-plan inside a camp that is already running carries it on: no
     week before, no checks, no week-1 tests — those were the camp's */
  const continuation = !rows.length && !!(lastBefore && lastBefore.program === "camp" && lastBefore.id !== "FW" && addDays(lastBefore.mon, 7) === cur);
  /* A CAMP THAT IS RUNNING KEEPS ITS WEEKS (brief 38). A re-plan inside
     it changes what was typed — the rounds, the rest, the emphasis, the
     other fights — and the weeks left are the ones it had. A changed
     fitness answer changes the doses, not the weeks. A fight moved to
     another week has the weeks left counted back from its new date
     (campMoved). It never goes back to the two-thirds week, the checks or
     week 1's tests. The one re-plan that lays a camp out again is the
     correction of the fitness answer after its first week, which the
     first scored rounds make. */
  const prevCamp = continuation && !lastBefore.camp.between ? lastBefore.camp : null;
  const fit2 = !prevCamp ? null : inp.fitness === (prevCamp.entered || prevCamp.fitness) ? prevCamp.fitness : inp.fitness;
  if (prevCamp && M >= 1 && (lastBefore.idx > 1 || fit2 === prevCamp.fitness)) {
    const L = lastBefore.idx, lived = prevCamp.ids.slice(0, L), left = prevCamp.ids.slice(L);
    const to = M === left.length ? { rest: left, short: prevCamp.short } : campMoved(prevCamp.ids, L, M, fit2);
    const ids2 = lived.concat(to.rest), s2 = ids2.lastIndexOf("S"), ef2 = fit2 === "low" || to.short, fe = ids2.findIndex((x) => /^(P|E\d)/.test(x));
    const camp2 = Object.assign({}, prevCamp, { R: Number(inp.rounds) || 6, mins: Number(inp.mins) || 3, rest: Number(inp.rest) || 60, fitness: fit2, entered: inp.fitness,
      emphasis: inp.emphasis || "none", ef: ef2, short: to.short, firstEdge: ef2 ? (fe < 0 ? ids2.length : fe) : 0,
      lastBuild: ids2.reduce((a, x, i) => (/^B/.test(x) ? i : a), -1), lastHard: (s2 >= 0 ? s2 : ids2.lastIndexOf("FW")) - 1, n: ids2.length, ids: ids2,
      fight: inp.fight, weighIn: inp.weighIn || "before", continuation: true, carried: 1, moved: M === left.length ? 0 : 1 });
    to.rest.forEach((id, k) => push({ program: "camp", id, idx: L + k + 1, campStart: lastBefore.campStart, camp: camp2 }));
    transitionPlan(inp.fight, inp, ctx).weeks.forEach((t) => { cur = t.mon; push(transitionRow(t, inp.fight)); });
    afterProgram();
    return { rows };
  }
  /* straight after a Prep test week, the app sets good fitness and uses
     test week's numbers */
  const afterTest = !!(lastBefore && lastBefore.program === "prep" && lastBefore.doc === 14 && addDays(lastBefore.mon, 7) === cur);
  if (afterTest) fitness = "good";
  const lay = campLayout(weeksBetween(cur, fightMon) + 1, fitness);
  const ids = lay.ids, n = ids.length;
  /* the working-weight checks, the broad jump and throw, the 20-minute
     test: before week 1 if there's time, otherwise in week 1 */
  const testDayRecent = ctx.lastTestDay && (parseISO(cur) - parseISO(ctx.lastTestDay)) / 86400000 <= 21;
  const needChecks = !afterTest && !continuation && (fitness === "low" || (fitness === "moderate" && !testDayRecent));
  /* no week before the camp when Strength, Power and Physique is the
     program: it runs to the camp's first Monday, and the checks are in
     the camp's week 1 (brief 38) */
  const preRow = !rows.length && !filler && !continuation && !plan.series && !inp.spp && plan.made && plan.made < plan.from;
  const checks = needChecks ? (preRow ? "pre" : "week1") : null;
  /* the week-1 tests: the burst test opens Tuesday and the nasal test
     opens Thursday, unless the camp follows a Prep test week, which has
     just measured both. Good fitness is test week's numbers: a camp from
     good fitness with nothing before it in the season is the camp Prep's
     test week hands on — Optimal Fighter · Camp itself. */
  const offTestWeek = afterTest || (fitness === "good" && !lastBefore && !rows.length);
  const weekOneTests = !offTestWeek && !continuation;
  const ef = fitness === "low" || lay.short;
  const firstEdge = (fitness === "low" || lay.short) ? ids.findIndex((x) => /^(P|E\d)/.test(x)) : 0;
  const lastBuild = ids.reduce((a, x, i) => (/^B/.test(x) ? i : a), -1);
  const sIdx = ids.indexOf("S");
  const lastHard = (sIdx >= 0 ? sIdx : ids.indexOf("FW")) - 1;
  /* the pre-camp check in the week before the camp's first Monday — or,
     when that week has already gone, in week 1 */
  const preInWeek1 = !continuation && !rows.length && !preRow && !offTestWeek && !(lastBefore && lastBefore.preCamp);
  const camp = { R: Number(inp.rounds) || 6, mins: Number(inp.mins) || 3, rest: Number(inp.rest) || 60, fitness, entered: inp.fitness,
    emphasis: inp.emphasis || "none", ef, short: lay.short, firstEdge: firstEdge < 0 ? n : firstEdge, lastBuild, lastHard, n, ids,
    fight: inp.fight, weighIn: inp.weighIn || "before", checks, afterTest, weekOneTests, continuation, preInWeek1,
    /* the weeks before this camp were Strength, Power and Physique's: its first block's note says so */
    afterSpp: !!(lastBefore && (lastBefore.program === "spp" || (lastBefore.program === "camp" && lastBefore.camp.afterSpp))) };
  if (rows.length) rows[rows.length - 1].preCamp = 1;
  const pre = preRow ? { program: "pre", id: "PRE", mon: addDays(plan.from, -7), sun: addDays(plan.from, -1), plan: plan.from, made: plan.made, preCamp: 1, camp } : null;
  const campStart = cur;
  ids.forEach((id, i) => push({ program: "camp", id, idx: i + 1, campStart, camp }));
  /* after the fight: the head check, the transition, then the program
     you picked */
  transitionPlan(inp.fight, inp, ctx).weeks.forEach((t) => { cur = t.mon; push(transitionRow(t, inp.fight)); });
  afterProgram();
  return { rows: pre ? [pre].concat(rows) : rows };
}

/* The whole season. plans: [{ from, made, inputs }], oldest first.
   strapBack(isoDay): were the morning numbers back by that day?
   head(fightIso): the head check's answer { a: "yes"|"no", cleared }. */
export function buildSeason(o) {
  const plans = expandSeries((o.plans || []).filter((p) => p && p.from).slice().sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0)));
  const today = o.today || iso(new Date());
  const todayMon = monOf(today);
  const strapBack = o.strapBack || (() => true);
  const head = o.head || null;
  const horizon = addDays(todayMon, 7 * 26);
  let rows = [];
  plans.forEach((plan, i) => {
    const next = plans[i + 1];
    /* what came before this plan */
    const before = rows.filter((r) => r.mon < plan.from);
    const lastRow = before[before.length - 1] || null;
    /* the fights that happened: a camp that reached its fight week. A
       camp called off before then keeps the weeks you lived, but its
       fight never came, so no transition follows it — the head check
       counts fights the same way */
    const fights = before.filter((r) => r.program === "camp" && r.id === "FW" && r.camp.fight < plan.from).map((r) => r.camp);
    const pf = fights.length ? fights[fights.length - 1] : null;
    const tests = before.filter((r) => r.program === "prep" && r.doc === 14);
    /* a Prep running into this plan's first Monday: its weeks back to its
       start, or to the week after its last test week */
    const prepRun = [];
    if (lastRow && lastRow.program === "prep" && lastRow.doc !== 14 && addDays(lastRow.mon, 7) === plan.from) {
      for (let k = before.length - 1; k >= 0; k--) { const r = before[k];
        if (r.program !== "prep" || r.doc === 14 || (k < before.length - 1 && addDays(r.mon, 7) !== before[k + 1].mon)) break;
        prepRun.unshift(r); }
    }
    /* the same for a Strength, Power and Physique cycle: its weeks back to
       its first, or to the week after its last test week */
    const sppRun = [];
    if (lastRow && lastRow.program === "spp" && lastRow.doc !== 12 && addDays(lastRow.mon, 7) === plan.from) {
      for (let k = before.length - 1; k >= 0; k--) { const r = before[k];
        if (r.program !== "spp" || r.doc === 12 || (k < before.length - 1 && addDays(r.mon, 7) !== before[k + 1].mon)) break;
        sppRun.unshift(r); }
    }
    const ctx = {
      today, todayMon, strapBack, head, lastRow, prepRun, sppRun,
      prevFight: pf ? pf.fight : null, prevFightInp: pf ? { rounds: pf.R, mins: pf.mins } : null,
      lastTestDay: tests.length ? addDays(tests[tests.length - 1].mon, 5) : null,
    };
    const g = genPlan(plan, ctx, horizon);
    let mine = g.rows;
    const pre = mine.length && mine[0].program === "pre" ? mine[0] : null;
    if (pre) {
      /* the week before the camp lands on a week already under way: the
         days before the plan was made keep the week they were lived under */
      const lived = rows.find((r) => r.mon === pre.mon);
      if (lived && pre.made > pre.mon) {
        if (lived.program === "pre") { if (lived.under) { pre.under = lived.under; pre.made = lived.made; } }
        else pre.under = lived;
      }
    }
    rows = rows.filter((r) => r.mon < (pre ? pre.mon : plan.from));
    if (next) {
      mine = mine.filter((r) => r.mon < next.from);
    }
    rows = rows.concat(mine);
  });
  /* the key week of each row: counted per program across the whole
     season, so a week's log never lands on another week — a week a
     re-plan landed on mid-week is counted where it was lived */
  const mac = { prep: "P", camp: "C", transition: "T", pre: "B", spp: "S" };
  const cnt = {};
  /* the weeks the head check holds are counted on their own, so the
     transition's weeks keep their keys whenever the answer comes */
  const tag = (r, i) => { const m = r.hold ? "H" : mac[r.program]; cnt[m] = (cnt[m] || 0) + 1; r.mac = m; r.kw = cnt[m]; r.seq = i; };
  rows.forEach((r, i) => { if (r.under) { tag(r.under, i); r.under.overlaid = 1; } tag(r, i); });
  return { rows, today, todayMon };
}

/* "4–10 Jan", "26 Oct–1 Nov"; fight week ends on the fight */
const MON3 = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function rowDates(row) {
  const end = row.program === "camp" && row.id === "FW" ? row.camp.fight : row.sun;
  const a = parseISO(row.mon), b = parseISO(end);
  const dm = (d) => d.getDate() + " " + MON3[d.getMonth()];
  return a.getMonth() === b.getMonth() ? a.getDate() + "–" + dm(b) : dm(a) + "–" + dm(b);
}
export const rowOn = (season, isoDay) => { const m = monOf(isoDay); return season.rows.find((r) => r.mon === m) || null; };
/* the row a day was lived under: the week's own, or — before a re-plan
   made mid-week — the one it replaced */
/* THE HEAD CHECK AND THE NEXT FIGHT: on a day in a camp week, the fight
   before this camp's whose head check is still open — unanswered ("ask"),
   or yes with no all-clear ("yes"). head: the answers by fight date. */
export function headOpenOn(season, head, isoDay) {
  const row = rowOn(season, isoDay);
  if (!row || row.program !== "camp") return null;
  const f = season.rows.filter((r) => r.program === "camp" && r.id === "FW" && r.camp.fight < row.camp.fight && addDays(r.camp.fight, 1) <= isoDay)
    .map((r) => r.camp.fight).sort().pop();
  if (!f) return null;
  const a = (head || {})[f];
  return !a || a.a === "ask" ? { fight: f, state: "ask" } : a.a === "yes" && !a.cleared ? { fight: f, state: "yes" } : null;
}
export const rowForDay = (season, isoDay) => { const r = rowOn(season, isoDay); return r && r.under && isoDay < r.made ? r.under : r; };
export const rowByKey = (season, mac, kw) => season.rows.find((r) => r.mac === mac && r.kw === kw)
  || (season.rows.find((r) => r.under && r.under.mac === mac && r.under.kw === kw) || {}).under || null;

/* ================================================================
   THE CAMP WEEK — the master week, changed only as these pages say
   ================================================================ */
const twoThirds = (n) => Math.max(1, Math.floor(n * 2 / 3));
const twoThirdsMin = (m) => Math.max(5, Math.floor(m * 2 / 3 / 5) * 5);
const floor2 = (n) => Math.max(2, n);

export const ceilingRounds = (R) => (R >= 5 ? R + Math.min(Math.ceil(2 * R / 3), 4) : null);
export const fightPaceRounds = (R) => Math.max(3, Math.ceil(2 * R / 3));
export const SHORT_PAIRS = {
  F1: ["vo2", "tempo"], F: ["vo2", "tempo"], B1: ["rz", "lac2"], B2: ["rz", "lac2"], B3: ["rz", "lac2"],
  P1: ["vo2", "rz"], P2: ["rz", "lac2"], P3: ["lac2", "rz"], E1: ["vo2", "rz"], E2: ["lac2", "rz"],
};
const MASTER_PAIRS = { E1: ["rz", "lac2"], E2: ["rz", "rz"] };

const BLOCK_LABEL = { F1: "Foundation, two-thirds", F: "Foundation", B1: "Build", B2: "Build", B3: "Build", E: "EASY + TESTS",
  P1: "Peak", P2: "Peak", P3: "Peak, last hard week", S: "SHARPEN", FW: "FIGHT WEEK", E1: "Engine", E2: "Engine, last hard week" };
const PH_OF = { F1: "c1", F: "c1", B1: "c2", B2: "c2", B3: "c2", E: "c3", P1: "c4", P2: "c4", P3: "c4", S: "c5", FW: "c6", E1: "c4", E2: "c4" };

/* BETWEEN TWO FIGHTS (brief 40) */
export const BACK_LABEL = "First week back";
/* The easy week between two fights. Thursday's one set of Nordic curls
   and Saturday's back-in session each run only with the next fight a
   week or more after that day: closer than that, the day stays easy. */
const betweenEasy = (row) => {
  const far = (d) => !row.next || !row.mon || dayGap(addDays(row.mon, d), row.next) >= 7;
  return { between: 1, nextFight: row.next || null, nor1: far(3) ? 1 : 0, backIn: far(5) ? 1 : 0 };
};
/* The back-in session runs only on a green morning: a yellow or a red
   one keeps that Saturday as the easy week has always had it. */
export const easyDayRx = (rx, day, colour) => (rx && rx.backIn && day === "sat" && (colour === "Y" || colour === "R")
  ? Object.assign({}, rx, { backIn: 0, backInOff: colour }) : rx);

/* The camp week's prescription. edgeOn: the switch, the guardrail and
   the day — false takes the Edge's additions off. */
export function campWeekRx(row, edgeOn) {
  const c = row.camp, id = row.id, i = row.idx - 1;
  const w = MASTER_WEEK[id];
  const rx = campMaster(w);
  const R = c.R, short = c.R * c.mins <= 9;
  const S = id === "S", FW = id === "FW", F1 = id === "F1", E = id === "E", EW = id === "E1" || id === "E2";
  const beforeS = i <= c.lastHard;
  const ef = c.ef && beforeS;
  const low = c.fitness === "low";
  Object.assign(rx, { id, cw: row.idx, n: c.n, R, mins: c.mins, rest: c.rest, split: Math.round(c.mins * 60 / 3),
    block: BLOCK_LABEL[id], ph: PH_OF[id], ef, emphasis: beforeS ? c.emphasis : "none", fitness: c.fitness,
    fightIso: c.fight, weighIn: c.weighIn, campStart: row.campStart, preCamp: !!row.preCamp || (!!c.preInWeek1 && i === 0), afterSpp: !!c.afterSpp });
  if (c.n === 10 && c.ids.join() === MASTER_10.join()) rx.master = 1;
  /* the master week's own reactive jump, for the table */
  rx.mjump = rx.jump;
  /* fight week slides with the fight's weekday */
  rx.fightDay = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"][parseISO(c.fight).getDay()];
  rx.rehearsal = addDays(c.fight, -6);
  rx.activation = addDays(c.fight, -2);

  /* BETWEEN TWO FIGHTS, the first week back (brief 40): the first hard
     week after the easy week */
  const back = !!c.between && row.idx === 1 && !S && !FW;
  if (c.between) rx.between = 1;
  const hold = () => ({ sc: "2 × 3 @ 85% — fast", sets: 2, reps: 3, pct: 85, phase: "fast", hold: 1 });
  /* the engine weeks: P1's or P3's week, with the strength at its hold
     dose and the power as written — low-box depth jumps, drop landings
     from low fitness, never full depth jumps */
  if (EW) {
    Object.assign(rx, { tb: hold(), sq: hold(), cr: null, cpct: null, jump: low ? "land" : "lowbox", js: [4, 4], engine: 1,
      pp: { sc: "2 × 3", sets: 2, reps: 3, pct: 85 } });
    rx.bench = { sc: "2 × 3 @ 85% — fast", sets: 2, reps: 3, pct: 85, phase: "fast" };
  } else if (back) {
    /* a build week as the first week back: its own engine sessions, the
       lifts at the hold dose */
    Object.assign(rx, { tb: hold(), sq: hold(), cr: null, cpct: null, cluster: 0 });
    rx.bench = { sc: "2 × 3 @ 85% — fast", sets: 2, reps: 3, pct: 85, phase: "fast" };
  } else rx.bench = campBenchMaster(w);

  /* ---- the format: the rounds, week by week ---- */
  const scoredFirst = i === 0 && !c.between;
  const peakR = R + (R >= 5 ? 2 : 1) + (ef ? 1 : 0);
  if (rx.sim) {
    const base = { rounds: R, mins: c.mins, rest: c.rest };
    if (F1) rx.sim = Object.assign(base, { rest: 90, scored: "baseline" });
    else if (id === "F") rx.sim = Object.assign(base, { scored: scoredFirst ? "baseline" : 0 });
    else if (/^B/.test(id)) rx.sim = Object.assign(base, { rounds: R + (ef ? 1 : 0), scored: i === c.lastBuild ? (scoredFirst ? "baseline" : 1) : (scoredFirst ? "baseline" : 0) });
    else if (E) rx.sim = Object.assign(base, { scored: 1 });
    else if (id === "P1" || id === "P2") { rx.sim = Object.assign(base, { rounds: R + (ef ? 1 : 0), scored: scoredFirst ? "baseline" : 0 }); rx.edgeRounds = peakR; }
    else if (id === "P3" || id === "E2") {
      rx.sim = Object.assign(base, { scored: "last" });
      if (R >= 5) rx.edgeRounds = ceilingRounds(R); else rx.edgeDouble = { a: R + 1, easy: 5, b: R };
    } else if (id === "E1") { rx.sim = Object.assign(base, { scored: scoredFirst ? "baseline" : 0 }); rx.edgeRounds = R + 1; }
    else if (S) rx.sim = Object.assign(base, { rehearsal: 1 });
  }
  /* rounds on the erg at the round length; the sharpen week's fight pace */
  rx.ergR = { rounds: R + (id === "P2" ? 2 : 1), mins: c.mins, rest: c.rest };
  rx.fpR = { rounds: fightPaceRounds(R), mins: c.mins, rest: c.rest };
  /* the conditioning pairs */
  if (EW) { const pr = short ? SHORT_PAIRS[id] : MASTER_PAIRS[id]; rx.eng1 = pr[0]; rx.eng2 = pr[1]; }
  else if (short && SHORT_PAIRS[id]) { rx.eng1 = SHORT_PAIRS[id][0]; rx.eng2 = SHORT_PAIRS[id][1]; }

  /* ---- the tests: in the camp's first week the burst test opens
     Tuesday's session and the nasal test opens Thursday's, unless the
     camp follows a Prep test week; the easy week and the sharpen week
     run their retests as the master writes them ---- */
  if (i === 0 && c.weekOneTests && !S && !FW && !E) { rx.tests = Object.assign({}, rx.tests, { tue: "burst" }); rx.nasal = 1; }
  if (c.checks === "week1" && i === 0 && !S && !FW) rx.checks = 1;

  /* ---- the sauna: from the camp's second week to the last hard week ---- */
  rx.sauna = i >= 1 && i <= c.lastHard ? (i === 1 ? "starts" : 1) : 0;
  /* ---- repeat sled starts on the camp's even weeks, not the easy and test weeks ---- */
  rx.repeatSled = !!rx.sled && row.idx % 2 === 0 && !E && !S && !FW;
  rx.shuttles = !S && !FW && w >= 3;
  rx.shuttleFirst = rx.shuttles && (i === 0 || MASTER_WEEK[c.ids[i - 1]] < 3 || /^F/.test(c.ids[i - 1]));

  /* ---- engine-first: the lifts at their hold dose, the engine the time ---- */
  rx.wedEasy = 30; rx.easyHour = [30, 40];
  if (ef) {
    const two = (L) => (L ? Object.assign({}, L, { sets: Math.min(L.sets, 2) }) : L);
    rx.tb = two(rx.tb); rx.sq = two(rx.sq); rx.bench = two(rx.bench);
    if (rx.cr) rx.cr = 2;
    if (rx.pp) rx.pp = Object.assign({}, rx.pp, { sets: 2 });
    rx.chins = 2;
    rx.wedEasy = 40;
    rx.base = Math.min(rx.base || 45, 45);
  }
  /* ---- F1: two-thirds dose ---- */
  if (F1) {
    rx.twoThirds = 1; rx.eff = 90;
    const t = (L) => (L ? Object.assign({}, L, { sets: twoThirds(L.sets) }) : L);
    rx.tb = t(rx.tb); rx.sq = t(rx.sq); rx.bench = t(rx.bench);
    if (rx.pp) rx.pp = Object.assign({}, rx.pp, { sets: twoThirds(rx.pp.sets) });
    rx.sled = twoThirds(rx.sled); rx.spr = Object.assign({}, rx.spr, { n: twoThirds(rx.spr.n) });
    rx.js = [twoThirds(rx.js[0]), rx.js[1]]; rx.box = [twoThirds(rx.box[0]), rx.box[1]]; rx.bsets = twoThirds(rx.bsets);
    rx.broad = twoThirds(3); rx.vec = twoThirds(rx.vec); rx.shot = twoThirds(2); rx.lm = twoThirds(2);
    rx.base = twoThirdsMin(rx.base); rx.wedEasy = twoThirdsMin(rx.wedEasy); rx.easyHour = [twoThirdsMin(30), twoThirdsMin(40)];
    rx.dose = { vo2: twoThirds(4), tempo: twoThirds(10) };
    if (ef) { rx.tb.sets = floor2(rx.tb.sets); rx.sq.sets = floor2(rx.sq.sets); rx.bench.sets = floor2(rx.bench.sets); }
  }
  if (ef) { rx.dose = Object.assign({}, rx.dose, { rz: 2, lac: 2 }); }

  /* ---- the emphasis, week 1 to the last hard week ---- */
  rx.broad = rx.broad || 3; rx.shot = rx.shot || 2; rx.lm = rx.lm || 2;
  rx.copen = 2; rx.suit = 2;
  const em = rx.emphasis;
  const contrast = rx.tb && rx.tb.phase === "contrast";
  if (em === "power") {
    if (rx.cr) rx.cr += 1; else rx.js = [rx.js[0] + 1, rx.js[1]];
    rx.shot += 1; rx.lm += 1; rx.box = [4, 3]; rx.boxAll = 1;
    if (rx.tb) rx.tb = Object.assign({}, rx.tb, { sets: floor2(rx.tb.sets - 1) });
    if (rx.sq && !contrast) rx.sq = Object.assign({}, rx.sq, { sets: floor2(rx.sq.sets - 1) });
  } else if (em === "strength") {
    const plus = (L) => (L ? Object.assign({}, L, { extra: { sets: 1, reps: L.reps, pct: L.pct + 2.5 } }) : L);
    rx.tb = plus(rx.tb); rx.sq = plus(rx.sq); rx.bench = plus(rx.bench);
    rx.broad = floor2(rx.broad - 1); rx.js = [floor2(rx.js[0] - 1), rx.js[1]];
    if (rx.cr) rx.cr = floor2(rx.cr - 1);
  } else if (em === "durability") {
    rx.neckSat = 1; rx.holdsPlus = 1; rx.noContacts = 1;
    rx.copen += 1; rx.suit += 1;
    /* low-box depth jumps instead of full depth jumps all camp, at the
       same sets and reps */
    rx.jump = lowerStage(rx.jump, "lowbox");
    rx.bsets = floor2(rx.bsets - 1); rx.broad = floor2(rx.broad - 1);
    if (rx.pp) rx.pp = Object.assign({}, rx.pp, { sets: floor2(rx.pp.sets - 1) });
  }

  /* ---- the tendon ramp, from low fitness: flying sprints at 90% for the
     camp's first two weeks; drop landings in the first two weeks, low-box
     depth jumps from week 3, full depth jumps not before week 4; the
     Nordics 2 × 3, 2 × 4, 3 × 4, then the camp's numbers ---- */
  if (low && !S && !FW) {
    if (row.idx <= 2 && rx.spr) rx.spr = Object.assign({}, rx.spr, { pct: 90 });
    if (row.idx <= 2) rx.jump = "land";
    else if (row.idx === 3) rx.jump = lowerStage(rx.jump, "lowbox");
    const ramp = [[2, 3], [2, 4], [3, 4]][row.idx - 1];
    if (ramp && rx.nor) rx.nor = ramp.slice();
    rx.ramp = 1;
  }
  if (em === "durability" && rx.nor) rx.nor = [rx.nor[0] + 1, rx.nor[1]];

  /* ---- BETWEEN TWO FIGHTS (brief 40). The first week back keeps both
     hard engine sessions in full and the lifts at two sets of three; the
     work that bites after a break is cut back — three sprints at 90%,
     drop landings in place of jumps off a box, the Nordics 2 × 4, three
     sled runs, none of the Edge's extra contacts. When it is also the
     last week before fight week it takes the sharpen week's Saturday:
     the speed microdose and nothing else. The sharpen week between two
     fights has nothing to retest. ---- */
  if (back) {
    rx.back = 1; rx.block = BACK_LABEL; rx.noContacts = 1;
    if (rx.spr) rx.spr = Object.assign({}, rx.spr, { n: Math.min(rx.spr.n, 3), pct: 90 });
    rx.jump = "land"; rx.js = [3, 4];
    if (rx.nor) rx.nor = [2, 4];
    if (rx.sled) rx.sled = Math.min(rx.sled, 3);
    if (c.ids[row.idx] === "FW") {
      rx.satSharp = 1; rx.spr = { n: 3, pct: 90, micro: 1 }; rx.sq = null; rx.pp = null; rx.neckSat = 0;
      /* a Sunday fight puts the rehearsal on fight week's Monday: no rounds
         the day before it, as in the sharpen week */
      if (!(rx.rehearsal >= row.mon && rx.rehearsal <= addDays(row.mon, 6))) { rx.sim = null; rx.edgeRounds = null; rx.edgeDouble = null; }
    }
  }
  if (c.between && S) { rx.tests = undefined; rx.nasal = 0; }

  /* ---- the Edge: from the first peak or engine week in a camp from low
     fitness or at short notice; the durability emphasis keeps the contacts ---- */
  rx.edgeAllowed = i >= c.firstEdge;
  /* a fight off a Saturday can put the rehearsal in fight week itself, and
     a fight close after another can put it in the hard week before: its
     Sunday rounds are the rehearsal */
  if (FW && rx.rehearsal >= row.mon) rx.sim = { rounds: R, mins: c.mins, rest: c.rest, rehearsal: 1 };
  if (!FW && !S && rx.rehearsal >= row.mon && rx.rehearsal <= addDays(row.mon, 6)) { rx.sim = { rounds: R, mins: c.mins, rest: c.rest, rehearsal: 1 }; rx.edgeRounds = null; rx.edgeDouble = null; }
  return campEdge(rx, edgeOn !== false);
}

/* THE COMEBACK WEEK IN A CAMP (brief 39). After seven days or more off,
   the first seven days back run the camp's own week at its two-thirds
   dose — the dose its first week from low fitness runs at: sets and
   intervals down a third, the interval sessions at 90% effort — with
   the sprints at 90%, no reactive jumps (box jumps only), the lower
   pushes at 7 out of 10, the rounds at the fight's own number with 90
   seconds' rest and no score, and nothing of the Edge's. The app takes
   10% off every bar as well. The camp's weeks don't move: the fight
   doesn't. The sharpen week and fight week are already wound down and
   run as written; a week already at two-thirds isn't cut again. */
export function campComeback(rx) {
  if (!rx || rx.comeback) return rx;
  const o = Object.assign({}, rx, { comeback: 1, pushGate: 1 });
  if (rx.id === "S" || rx.id === "FW" || rx.tp || rx.fightWeek) return o;
  o.noJumps = 1;
  if (rx.spr) o.spr = Object.assign({}, rx.spr, { pct: 90 });
  if (rx.twoThirds) return o;
  const t = (L) => (L && L.sets ? Object.assign({}, L, { sets: twoThirds(L.sets) }) : L);
  o.twoThirds = 1; o.eff = 90;
  o.tb = t(rx.tb); o.sq = t(rx.sq); o.bench = t(rx.bench); o.pp = t(rx.pp);
  ["cr", "sled", "bsets", "broad", "vec", "shot", "lm", "chins"].forEach((k) => { if (rx[k]) o[k] = twoThirds(rx[k]); });
  if (o.spr) o.spr.n = twoThirds(o.spr.n);
  ["js", "box", "nor"].forEach((k) => { if (rx[k]) o[k] = [twoThirds(rx[k][0]), rx[k][1]]; });
  if (rx.base) o.base = twoThirdsMin(rx.base);
  if (rx.wedEasy) o.wedEasy = twoThirdsMin(rx.wedEasy);
  if (rx.easyHour) o.easyHour = rx.easyHour.map(twoThirdsMin);
  const d = rx.dose || {};
  o.dose = Object.assign({}, d, { vo2: twoThirds(d.vo2 || 4), tempo: twoThirds(d.tempo || 10), rz: 2, lac: 2 });
  if (rx.sim && !rx.sim.rehearsal) o.sim = { rounds: rx.R, mins: rx.mins, rest: 90, scored: 0 };
  o.edgeRounds = null; o.edgeDouble = null;
  if (rx.ergR) o.ergR = Object.assign({}, rx.ergR, { rounds: rx.R });
  return o;
}

/* THE WAY BACK IN — is there a gap to come back from? The last day a
   session card was ticked, counted back from yesterday; seven days or
   more since it, in weeks that were all training weeks (Strength, Power
   and Physique, or a camp before its fight week), and the app offers the
   comeback week. done: the ticks by day key; log: the card ticks.
   Returns { last, gap, program } or null. */
const DAY7 = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const NOT_TRAINING = { ILL: 1, SLEEP: 1, BLANK: 1 };
export const dayTicked = (row, isoDay, done, log) => { if (!row) return false;
  const k = "m" + row.mac + "w" + row.kw + "-" + DAY7[(parseISO(isoDay).getDay() + 6) % 7];
  if (((done || {})[k] || []).some((L) => !NOT_TRAINING[L])) return true;
  const m = ((log || {})[k + "-cards"] || {}).m || {};
  return Object.keys(m).some((c) => m[c]); };
const trainingWeek = (r) => !!r && (r.program === "spp" || (r.program === "camp" && r.id !== "FW"));
export function comebackOffer(season, done, log, today) {
  const now = rowOn(season, today);
  if (!trainingWeek(now) || dayTicked(now, today, done, log)) return null;
  for (let n = 1; n <= 70; n++) {
    const d = addDays(today, -n), row = rowOn(season, d);
    if (!trainingWeek(row)) return null;
    if (dayTicked(row, d, done, log)) return n >= 7 ? { last: d, gap: n, program: now.program } : null;
  }
  return null;
}
/* BACK FROM ILLNESS — the last day in the past fourteen that was ticked
   ill, and the good mornings since, today's included. A good morning has
   all five answers in, isn't ill, and has the resting heart rate within 5
   of normal (the check's first question). Two of them, and there's
   nothing to say: null. In every programme's training weeks, never in a
   fight's own week. The app only advises: the day's choice is his. */
export const ILL_WINDOW = 14, ILL_MORNINGS = 2;
export function illReturn(season, log, today) {
  const now = rowOn(season, today);
  if (!now || !(trainingWeek(now) || now.program === "prep")) return null;
  const check = (d) => { const r = rowOn(season, d); return r ? ((log || {})["m" + r.mac + "w" + r.kw + "-" + DAY7[(parseISO(d).getDay() + 6) % 7] + "-check"] || {}).a || [] : []; };
  let good = 0;
  for (let n = 0; n <= ILL_WINDOW; n++) {
    const d = addDays(today, -n), a = check(d);
    if (isIll(a)) return n === 0 || good >= ILL_MORNINGS ? null : { last: d, good };
    if (a.length > 4 && checkDone(a) && a[0] === "n") good++;
  }
  return null;
}
/* The week of the cycle to pick up at: the week you'd reached — the one
   after the last week you trained in, if you finished it (a session on
   its Saturday or Sunday), else that week — and, after fourteen days or
   more, the week before it. Never before the running cycle's first week,
   never past the week the calendar is on. Returns { resume, twice } for
   the plan's inputs, or null when no cycle is running. */
export function comebackResume(season, done, log, today, offer) {
  const now = rowOn(season, today);
  if (!now || now.program !== "spp" || !offer) return null;
  const run = [];
  for (let r = now; r && r.program === "spp" && (r.cycle || 1) === (now.cycle || 1); r = rowOn(season, addDays(r.mon, -7))) run.unshift(r);
  const lastRow = rowOn(season, offer.last);
  const inRun = run.indexOf(lastRow) >= 0;
  const wd = (parseISO(offer.last).getDay() + 6) % 7;
  let reached = inRun ? lastRow.doc + (wd >= 5 ? 1 : 0) : run[0].doc;
  if (offer.gap >= 14) reached -= 1;
  const resume = Math.max(run[0].doc, Math.min(now.doc, reached));
  return { resume, twice: monOf(today) === today };
}

/* the week before the camp */
export const preWeekRx = (row) => ({ pre: 1, w: 0, cw: 0, ph: "c1", block: "BEFORE WEEK 1", preCamp: 1, checks: row.camp.checks === "pre" ? 1 : 0,
  campStart: addDays(row.mon, 7), fightIso: row.camp.fight, R: row.camp.R, mins: row.camp.mins, rest: row.camp.rest, weighIn: row.camp.weighIn });

/* any row's prescription */
export function rowRx(row, edgeOn) {
  if (!row) return null;
  if (row.program === "camp") return campWeekRx(row, edgeOn);
  if (row.program === "prep") return prepWeekRx(row, edgeOn);
  if (row.program === "spp") return sppWeekRx(row);
  if (row.program === "pre") return preWeekRx(row);
  if (row.hold) return { w: 0, ph: "trans", trans: 1, hold: 1, doc: 0, tw: 0, fight: row.fight, preCamp: !!row.preCamp };
  return Object.assign({ w: row.idx, ph: "trans", trans: 1, doc: row.idx, tw: row.tw, fight: row.fight, runOn: !!row.runOn || row.idx > row.tw, preCamp: !!row.preCamp }, row.between ? betweenEasy(row) : null);
}

/* ================================================================
   THE PREP WEEK — the document's row, as the N table keeps it
   ================================================================ */
const q34 = (n) => Math.max(1, Math.round(n * 0.75));
const D3 = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayMonth = (isoDay) => { const d = parseISO(isoDay); return d.getDate() + " " + D3[d.getMonth()]; };
export function prepWeekRx(row, edgeOn) {
  const base = prepRx(row.doc);
  let rx = prepEdge(base, edgeOn !== false);
  rx = Object.assign({}, rx, { id: row.id, doc: row.doc, profile: row.profile ? 1 : 0, reset: base.reset && row.doc === 10 ? 1 : 0, preCamp: !!row.preCamp,
    depthTrained: row.depthTrained !== false, bench: prepBench(row.doc), psq: prepPsq(row.doc) });
  if (row.plus) {
    const pct = rx.pct + row.plus, bp = rx.bench, bpct = bp.pct + row.plus, q = rx.psq;
    rx = Object.assign({}, rx, { pct, sc: rx.sc.replace(/@ \d+(\.\d+)?%/, "@ " + pct + "%"),
      bench: Object.assign({}, bp, { pct: bpct, sc: bp.sc.replace(/@ \d+(\.\d+)?%/, "@ " + bpct + "%") }),
      psq: q ? Object.assign({}, q, { pct: Math.min(PSQ_CAP, q.pct + row.plus) }) : q,
      em: base.em.replace(/@ 75%/, "@ " + pct + "%") + " P4 again, +" + row.plus + "%." });
  }
  if (row.p88) rx = Object.assign({}, rx, { pct: 88, sc: rx.sc.replace(/@ 87%/, "@ 88%"), js: [4, 4],
    em: base.em.replace(/@ 87%/, "@ 88%") + " P12 again at 88%, depth jumps 4 × 4." });
  /* test day's depth jumps are from the box you've trained on */
  if (row.doc === 14 && row.depthTrained === false) rx = Object.assign({}, rx, { jump: "lowbox" });
  /* THE COMEBACK'S FIRST WEEKS: everything new a round short and the
     flying sprints at 90% for two weeks; the Nordics 2 × 3, 2 × 4, 3 × 4,
     then the calendar's — never more than the week's own */
  if (row.comeback && row.pk <= 3) {
    const ramp = [[2, 3], [2, 4], [3, 4]][row.pk - 1];
    const nor = ramp[0] * ramp[1] < rx.nor[0] * rx.nor[1] ? ramp.slice() : rx.nor;
    rx = Object.assign({}, rx, { nor, ramp: 1, comeback: row.pk });
    if (row.pk <= 2) rx = Object.assign({}, rx, { circ: Math.min(rx.circ, 2), dr: Math.min(rx.dr, 3), carry: Math.min(rx.carry, 2), spr90: 1,
      psq: rx.psq ? Object.assign({}, rx.psq, { sets: Math.min(rx.psq.sets, 2) }) : rx.psq, rdl: Math.min(rx.rdl, 2),
      em: rx.em + " Easing back in: everything new a round short, the sprints at 90%, the Nordics " + nor[0] + " × " + nor[1] + "." });
    else rx = Object.assign({}, rx, { em: rx.em + " The Nordics " + nor[0] + " × " + nor[1] + ", the last week of the ramp." });
  }
  /* test week names its own Saturday and Sunday */
  if (row.doc === 14) rx = Object.assign({}, rx, { em: rx.em.replace("Sat 2 Jan", "Sat " + dayMonth(addDays(row.mon, 5))).replace("Sun 3 Jan", "Sun " + dayMonth(addDays(row.mon, 6))) });
  /* the bar-speed profiles: the Prep's first week, P10 if kept, else P14 */
  if (row.profile && !base.profile) rx.em = rx.em + " Load-velocity profiles drawn this week.";
  /* the Christmas rule: the week with 25 December in it at three-quarters
     volume, intensity kept — P13 is already written that way */
  const xmas = containsDate(row.mon, "12-25");
  if (xmas && row.doc !== 13) {
    rx = Object.assign({}, rx, { xmas: 1, vol34: 1, sets: rx.sets ? q34(rx.sets) : rx.sets, sled: q34(rx.sled), nor: [q34(rx.nor[0]), rx.nor[1]],
      js: [q34(rx.js[0]), rx.js[1]], box: [q34(rx.box[0]), rx.box[1]], bsets: q34(rx.bsets), split: q34(rx.split),
      spr: rx.spr ? q34(rx.spr) : rx.spr, pp: rx.pp ? Object.assign({}, rx.pp, { sets: q34(rx.pp.sets) }) : rx.pp,
      cr: rx.cr ? q34(rx.cr) : rx.cr, circ: rx.circ ? q34(rx.circ) : rx.circ, dr: q34(rx.dr), carry: rx.carry ? q34(rx.carry) : rx.carry,
      psq: rx.psq ? Object.assign({}, rx.psq, { sets: q34(rx.psq.sets) }) : rx.psq, rdl: rx.rdl ? q34(rx.rdl) : rx.rdl,
      bench: rx.bench && rx.bench.sets ? Object.assign({}, rx.bench, { sets: q34(rx.bench.sets), sc: rx.bench.sc.replace(/(\d+) ×/, (m, n) => q34(Number(n)) + " ×").replace(/(\d+) rounds/, (m, n) => q34(Number(n)) + " rounds") }) : rx.bench,
      sc: rx.sc.replace(/^(\d+)/, (m) => String(q34(Number(m)))),
      em: rx.em + " Christmas week: three-quarters volume, intensity kept." });
  }
  /* P13 is written as Christmas week; anywhere else its numbers stand and
     the block is the convert block's */
  rx.bk = xmas || row.doc !== 13 ? base.bk : "Convert";
  rx.xmasWeek = xmas;
  return rx;
}

/* ================================================================
   WHAT CHANGED — the one line Settings shows after a re-plan
   ================================================================ */
const fmtD = (s) => { try { return parseISO(s).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }); } catch (e) { return s; } };
export function describeSeason(season, from) {
  const rows = season.rows.filter((r) => r.mon >= from);
  const camp = rows.filter((r) => r.program === "camp");
  const prep = rows.filter((r) => r.program === "prep");
  const spp = rows.filter((r) => r.program === "spp");
  if (camp.length) {
    const cfirst = camp[0], c = cfirst.camp, cRows = camp.filter((r) => r.camp.fight === c.fight);
    const pBefore = prep.filter((r) => r.mon < cfirst.mon);
    const sBefore = spp.filter((r) => r.mon < cfirst.mon);
    /* the fights after the first: one line each */
    const later = [];
    camp.forEach((r) => { if (r.camp.fight !== c.fight && !later.some((k) => k.fight === r.camp.fight)) later.push(r.camp); });
    const easyAhead = (k) => rows.some((r) => r.program === "transition" && r.between && r.fight === k.after);
    /* a camp that is running keeps its weeks: it carries on, or is counted
       back from the fight's new date */
    const sayCamp = (k, ks) => (k.between ? (easyAhead(k) ? "the easy week, then " : "") + ks.map((r) => r.id).join(" · ")
      : k.carried ? (k.moved ? "the camp you're on, counted back from the new date: " : "the camp you're on carries on: ") + ks.map((r) => r.id).join(" · ")
      : (k.short ? "the short-notice camp" : "a " + ks.length + "-week camp") + " from " + fmtD(ks[0].mon) + ": " + ks.map((r) => r.id).join(" · "));
    return (pBefore.length ? pBefore.length + " weeks of Prep (" + pBefore.map((r) => r.id).join(" · ") + "), then " : "")
      + (sBefore.length ? sBefore.length + " weeks of Strength, Power and Physique (" + sBefore.map((r) => r.id).join(" · ") + "), then " : "")
      + (c.between ? "between fights: " + sayCamp(c, cRows) : sayCamp(c, cRows))
      + " — " + c.R + " × " + c.mins + ", " + (c.between ? "" : c.fitness + " fitness") + (c.emphasis !== "none" ? (c.between ? "" : ", ") + c.emphasis : "") + (c.ef ? ", engine-first" : "") + "."
      + later.map((k) => " Then the fight on " + fmtD(k.fight) + ", " + k.R + " × " + k.mins + ": " + sayCamp(k, camp.filter((r) => r.camp.fight === k.fight)) + ".").join("");
  }
  if (spp.length) {
    /* Strength, Power and Physique: after a Prep carried on to its test
       week, or the cycle carried on to its own */
    const name = "Strength, Power and Physique";
    const pOn = prep.filter((r) => r.carried && r.mon < spp[0].mon);
    const sOn = []; for (const r of spp) { if (!r.carried) break; sOn.push(r); }
    if (pOn.length) { const t = pOn[pOn.length - 1];
      return "Prep carries on: " + pOn.map((r) => r.id).join(" · ") + ", test day " + fmtD(addDays(t.mon, 5)) + "; then " + name + "'s 12-week cycle from " + fmtD(spp[0].mon) + "."; }
    if (sOn.length) { const t = sOn[sOn.length - 1], after = rows.find((r) => r.mon > t.mon);
      const then = !after ? "" : after.program === "spp" ? "the 12-week cycle again" : after.program === "prep" ? "Prep's 16-week cycle" : "";
      return name + " carries on: " + sOn.map((r) => r.id).join(" · ") + ", test week from " + fmtD(t.mon) + (then ? "; then " + then + " from " + fmtD(after.mon) + (after.comeback ? ", easing you back in" : "") : "") + "."; }
    return name + "'s 12-week cycle from " + fmtD(spp[0].mon) + ".";
  }
  if (prep.length) {
    /* a Prep carried on to its test week, then the cycle */
    const on = [];
    for (const r of prep) { if (!r.carried) break; on.push(r); }
    if (on.length) { const t = on[on.length - 1];
      return "Prep carries on: " + on.map((r) => r.id).join(" · ") + ", test day " + fmtD(addDays(t.mon, 5)) + "; then Prep's 16-week cycle from " + fmtD(addDays(t.mon, 7)) + "."; }
    return "Prep's 16-week cycle from " + fmtD(prep[0].mon) + (prep[0].comeback ? ", easing you back in" : "") + ".";
  }
  return "";
}

/* the fade decides the fitness: under 75% low, 75–84% moderate, 85% or more good */
export const fitnessFromFade = (fade) => (fade == null ? null : fade < 75 ? "low" : fade < 85 ? "moderate" : "good");

/* ================================================================
   AM I GETTING BETTER? (brief 58)

   The top of Progress → Overview: five lines in the order the
   training is ranked (movement, power, strength, engine, weight),
   each a verdict on its own numbers. A number is measured against
   the reading about four weeks before it, or the one just before when
   there is nothing that old. Nothing here is logged anew: it reads the
   same records the charts below it read.
   ================================================================ */
import { num } from "./metrics.js";
import { LEVELS, levelOf } from "./move.js";

const DAY = 86400000;
const minusDays = (isoDay, n) => new Date(Date.parse(isoDay + "T12:00:00Z") - n * DAY).toISOString().slice(0, 10);

/* the reading the latest is measured against: the last one four weeks or
   more before it (by date, or by programme week), else the one just before */
export function against(rows) {
  const r = (rows || []).filter((x) => x && x.v != null);
  const last = r.length ? r[r.length - 1] : null;
  if (r.length < 2) return { last, was: null };
  const old = (x) => (last.d && x.d ? Date.parse(last.d) - Date.parse(x.d) >= 27 * DAY
    : x.macro != null && x.macro === last.macro ? last.week - x.week >= 4 : x.macro != null && last.macro != null);
  for (let i = r.length - 2; i >= 0; i--) if (old(r[i])) return { last, was: r[i] };
  return { last, was: r[r.length - 2] };
}

/* one measure's move: 1 better, -1 worse, 0 the same, null with nothing to measure it against */
export function moveOf(m) {
  const a = against(m.rows);
  if (!a.was) return Object.assign({}, m, a, { move: null });
  const d = a.last.v - a.was.v;
  return Object.assign({}, m, a, { move: Math.abs(d) < 1e-9 ? 0 : (m.dir === "down" ? d < 0 : d > 0) ? 1 : -1 });
}

export const WORDS = { up: "Getting better", down: "Going back", mixed: "Mixed", flat: "Holding", one: "One reading so far", none: "Not enough readings yet", on: "On the limit" };

/* a quality's verdict: better if what moved went the right way, back if it went the wrong way, mixed if both */
export function verdictOf(measures) {
  const ms = (measures || []).map(moveOf), got = ms.filter((m) => m.last), moved = ms.filter((m) => m.move != null);
  const up = moved.filter((m) => m.move > 0).length, down = moved.filter((m) => m.move < 0).length;
  const key = !got.length ? "none" : !moved.length ? "one" : up && down ? "mixed" : up ? "up" : down ? "down" : "flat";
  return { key, word: WORDS[key], ms };
}

/* a working max over time, from its history: a day's last entry stands
   (a number corrected the same day is one reading), ending on the number
   in use. maxHist is newest first. */
export function maxRows(maxes, maxHist, key) {
  const byDay = {};
  (maxHist || []).slice().reverse().forEach((h) => { if (h && h.lift === key && h.d && num(h.kg) != null) byDay[h.d] = num(h.kg); });
  const rows = Object.keys(byDay).sort().map((d) => ({ d, v: byDay[d] }));
  const cur = num((maxes || {})[key]);
  if (cur != null && (!rows.length || rows[rows.length - 1].v !== cur)) rows.push({ d: null, v: cur });
  return rows;
}

/* the ladders: how many levels above the first, across every ladder, now
   and four weeks ago. The steps are kept from brief 58 on; before any is
   kept there is only today's count. */
export function moveRows(rec, today) {
  const lv = (rec && rec.lv) || {}, h = (rec && rec.h) || [];
  const now = Object.keys(LEVELS).reduce((a, id) => a + levelOf(lv, id) - 1, 0);
  if (!h.length) return [{ d: today, v: now }];
  const since = minusDays(today, 28), gained = h.filter((x) => x && x.d > since).reduce((a, x) => a + (Number(x.by) || 0), 0);
  return [{ d: since, v: now - gained }, { d: today, v: now }];
}

/* (brief 58) THE NEXT PROGRAMME'S WORKING MAXES follow yours: a lift's cw_
   number takes your working max when it has none, or when yours was set
   later (by the max history's dates; maxHist is newest first). Worked out
   when the numbers are read, so nothing stored changes; a cw_ number set
   after yours (the next programme's own top triple, or by hand) stands. */
export const LIFTS4 = ["squat", "bench", "tbdl", "pp"];
export function withNext(maxes, maxHist) {
  const m = maxes || {}, out = Object.assign({}, m);
  const day = (k) => { const h = (maxHist || []).find((x) => x && x.lift === k && x.d); return h ? h.d : null; };
  LIFTS4.forEach((k) => { const v = num(m[k]), w = num(m["cw_" + k]); if (v == null || w === v) return;
    if (w == null) { out["cw_" + k] = v; return; }
    const a = day(k), b = day("cw_" + k); if (a && b && a > b) out["cw_" + k] = v; });
  return out;
}

/* body weight against the limit: at or under it (with its tolerance) is on
   it; above it, coming down is getting better */
export function weightVerdict(rows, goal, tol) {
  const m = moveOf({ n: "Body weight", unit: "kg", dir: "down", rows: (rows || []).map((r) => ({ d: r.d, v: r.kg })) });
  const key = !m.last ? "none" : goal != null && m.last.v <= goal + (num(tol) || 0) ? "on" : m.move == null ? "one" : m.move > 0 ? "up" : m.move < 0 ? "down" : "flat";
  return { key, word: WORDS[key], ms: [m] };
}


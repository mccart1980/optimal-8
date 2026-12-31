import React, { useState } from "react";
import { C, soft, dsp, bdy, mno, big, cap, RAD, FS, num, parseISO, Icon, Btn, Fld, Empty, Card } from "./ui.jsx";
import { Trend, Spark, Delta, Stat, ChartCard } from "./charts.jsx";
import { parseKey, inScope, ergTotal, setScore, bestSet } from "./metrics.js";

/* ================================================================
   PROGRESS — the numbers the training moves, drawn.

   Four things, each its own page: the lifts, the sprints, the fitness
   tests, and body weight against its target. Everything here reads
   what is already logged; nothing new is asked for except, if you want
   it, the morning's weight.
   ================================================================ */
const DAY_AT = { mon: 0, tue: 1, wed: 2, thu: 3, fri: 4, sat: 5, sun: 6 };
/* "2 Nov" */
export const shortDate = (d) => { try { return parseISO(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" }); } catch (e) { return String(d); } };
const stamp = (d) => { try { return parseISO(d).getTime() / 86400000; } catch (e) { return null; } };
const one = (v) => String(Math.round(v * 10) / 10);
const two = (v) => String(Math.round(v * 100) / 100);

/* every entry in the log for one exercise or test, oldest first, each
   with the day it was made: the entry's own date, or the date its week
   and day fall on (`isoOf`) */
export function entriesOf(log, match, view, isoOf) {
  const out = [];
  Object.keys(log || {}).forEach((k) => { const p = parseKey(k); if (!p || !inScope(view, p.macro) || !match(p.id)) return;
    const e = log[k] || {}, d = e.d && /^\d{4}-\d\d-\d\d$/.test(e.d) ? e.d : (isoOf ? isoOf(p) : null);
    out.push({ p, e, d, order: (d || "") + "|" + String(p.week).padStart(3, "0") + "|" + (DAY_AT[p.day] == null ? 9 : DAY_AT[p.day]) }); });
  return out.sort((a, b) => (a.order < b.order ? -1 : a.order > b.order ? 1 : 0));
}
const rowOf = (x, v) => [x.d ? shortDate(x.d) : "Week " + x.p.week, v, x.d ? stamp(x.d) : null];
/* a number typed into one box, session by session */
export const boxSeries = (log, id, view, isoOf, field) => entriesOf(log, (i) => i === id, view, isoOf)
  .map((x) => rowOf(x, num(x.e[field || "w"]))).filter((r) => r[1] != null);

/* ---------- body weight ----------
   Every weight on file, one a day, from wherever it was written down:
   the morning scales, the weekly weigh-in, the tape, an imported file. */
export function weightSeries({ morning, tape, body, fuel }) {
  const by = {}, put = (d, v) => { const n = num(v); if (d && /^\d{4}-\d\d-\d\d$/.test(d) && n != null && n > 20 && n < 250) by[d] = n; };
  ((fuel && fuel.entries) || []).forEach((e) => e && put(e.d, e.bw));
  (body || []).forEach((e) => e && put(e.d, e.bw));
  (tape || []).forEach((e) => e && put(e.d, e.kg));
  Object.keys(morning || {}).forEach((d) => put(d, (morning[d] || {}).kg));
  return Object.keys(by).sort().map((d) => ({ d, kg: by[d] }));
}
export const weightData = (rows) => rows.map((r) => [shortDate(r.d), r.kg, stamp(r.d)]);

/* (brief 67) the seven-morning average, as TODAY's scales row works it out (weightTrend in weight.js: the morning and
   the six before it, at least three of them, against the same seven days before): a day's weight moves a kilo or two
   with food and water, so the week's average is the number to watch. → what to show, or null */
export function trendSay(trend) {
  if (!trend || !trend.n) return null;
  if (trend.avg == null) { const k = 3 - Math.min(3, trend.n); return { value: null, words: k + (k === 1 ? " more morning" : " more mornings") + " to go" }; }
  return { value: trend.avg.toFixed(1) + " kg", words: trend.word === "holding" ? "Holding: within 0.3 kg of the week before" : trend.word ? (trend.word === "up" ? "Up " : "Down ") + Math.abs(trend.d).toFixed(1) + " kg in a week" : "" };
}

/* the chart, how far there is to go, the week's average, and a box for today's weight */
export function WeightCard({ rows, goal, today, onAdd, trend }) {
  const [kg, setKg] = useState("");
  const wk = trendSay(trend);
  const n = rows.length, last = n ? rows[n - 1] : null, first = n ? rows[0] : null;
  const gap = last && goal != null ? Math.round((last.kg - goal) * 10) / 10 : null;
  const v = num(String(kg).replace(",", ".")), ok = v != null && v > 20 && v < 250;
  const has = last && last.d === today;
  return (
    <ChartCard testid="weight-card" title={"Body weight" + (goal != null ? " to " + one(goal) + " kg" : "")} data={weightData(rows)} unit="kg" goal={goal} fmt={one} dir={goal != null && last && last.kg < goal ? "up" : "down"} icon="scale"
      empty="No weights yet. Type this morning's below and the line starts with the second one.">
      {last && goal != null ? (
        <div data-testid="weight-gap" style={{ display: "flex", gap: 8, marginTop: 12 }}>
          <div style={{ flex: 1, background: soft(C.ash), borderRadius: RAD.m, padding: "10px 12px" }}>
            <div style={cap()}>{Math.abs(gap) < 0.05 ? "On target" : gap > 0 ? "To go" : "Under target"}</div>
            <div style={Object.assign({}, big, { fontVariantNumeric: "normal", fontSize: FS.lead, fontWeight: 700, color: C.chalk, lineHeight: 1.2, marginTop: 2 })}>{one(Math.abs(gap))}<span style={Object.assign({}, mno, { fontSize: FS.meta, fontWeight: 600, color: C.ash })}> kg</span></div>
          </div>
          {n > 1 ? (
            <div style={{ flex: 1, background: soft(C.ash), borderRadius: RAD.m, padding: "10px 12px" }}>
              <div style={cap()}>Since {shortDate(first.d)}</div>
              <div style={Object.assign({}, big, { fontVariantNumeric: "normal", fontSize: FS.lead, fontWeight: 700, color: C.chalk, lineHeight: 1.2, marginTop: 2 })}>{(last.kg - first.kg > 0 ? "+" : last.kg - first.kg < 0 ? "−" : "") + one(Math.abs(last.kg - first.kg))}<span style={Object.assign({}, mno, { fontSize: FS.meta, fontWeight: 600, color: C.ash })}> kg</span></div>
            </div>) : null}
        </div>) : null}
      {wk ? (
        <div data-testid="weight-week" style={{ background: soft(C.ash), borderRadius: RAD.m, padding: "10px 12px", marginTop: 8 }}>
          <div style={cap()}>Seven-morning average</div>
          {wk.value ? <div style={Object.assign({}, big, { fontVariantNumeric: "normal", fontSize: FS.lead, fontWeight: 700, color: C.chalk, lineHeight: 1.2, marginTop: 2 })}>{wk.value}</div> : null}
          {wk.words ? <div style={Object.assign({}, bdy, { fontSize: FS.meta, color: C.ash, marginTop: 2 })}>{wk.words}</div> : null}
        </div>) : null}
      <div style={{ display: "flex", gap: 8, alignItems: "flex-end", marginTop: 12 }}>
        <label style={{ flex: 1, minWidth: 0 }}>
          <span style={Object.assign(cap(), { display: "block", marginBottom: 6 })}>{has ? "Today's weight (kg) · change it" : "This morning's weight (kg)"}</span>
          <Fld v={kg} on={setKg} ph={has ? one(last.kg) : "kg"} a="left" />
        </label>
        <Btn fill dis={!ok} on={() => { onAdd(String(v)); setKg(""); }} s={{ minWidth: 96 }}>SAVE</Btn>
      </div>
    </ChartCard>);
}

/* ---------- (brief 67) THIS WEEK AGAINST LAST, AND THE LAST FOUR WEEKS' BEST SETS ----------
   Read from the sets already ticked: nothing new is asked for. */
const pad2 = (n) => String(n).padStart(2, "0");
export const isoAdd = (iso, n) => { const [y, m, d] = String(iso).split("-").map(Number), t = new Date(y, m - 1, d + n);
  return t.getFullYear() + "-" + pad2(t.getMonth() + 1) + "-" + pad2(t.getDate()); };
export const mondayOf = (iso) => { const [y, m, d] = String(iso).split("-").map(Number); return isoAdd(iso, -((new Date(y, m - 1, d).getDay() + 6) % 7)); };
/* every ticked set from `from` to `to` (both days in), whichever programme it was logged in: the days with a set,
   the sets, the kilos lifted (the weight on the bar or the weight added, times the reps), and each lift's best set
   (weight and reps together: setScore) */
export function weekNumbers(log, isoOf, from, to, modeOf, bw) {
  const days = {}, lifts = {}; let sets = 0, kg = 0;
  Object.keys(log || {}).forEach((k) => {
    const p = parseKey(k); if (!p) return;
    const e = log[k] || {}, d = e.d && /^\d{4}-\d\d-\d\d$/.test(e.d) ? e.d : (isoOf ? isoOf(p) : null), x = { p, e, d };
    if (!x.d || x.d < from || x.d > to) return;
    const md = modeOf ? modeOf(x.p.id) : "kg";
    ((x.e && x.e.sets) || []).forEach((t) => {
      if (!t || !t.ok) return;
      const r = num(t.r), w = num(t.w); sets++; days[x.d] = 1;
      if (md !== "bw" && w != null && r != null && r > 0) kg += w * r;
      const sc = setScore(t.w, t.r, md, bw); if (sc == null) return;
      const L = lifts[x.p.id] || (lifts[x.p.id] = { id: x.p.id, n: null, md, best: null, sessions: {} });
      L.sessions[x.d] = 1; if (x.e.n) L.n = x.e.n;
      if (!L.best || sc > L.best.score + 1e-9) L.best = { w: md === "bw" ? null : w, r, score: sc, d: x.d };
    });
  });
  return { days: Object.keys(days).length, sets, kg: Math.round(kg), lifts };
}
/* Monday to today, against last week up to the same day; and the lifts whose best set this week beat every set before it */
export function weekAgainstLast({ log, isoOf, today, modeOf, bw }) {
  const mon = mondayOf(today), now = weekNumbers(log, isoOf, mon, today, modeOf, bw);
  const was = weekNumbers(log, isoOf, isoAdd(mon, -7), isoAdd(today, -7), modeOf, bw);
  const bests = Object.keys(now.lifts).map((id) => { const L = now.lifts[id], prior = bestSet(log, id, mon, isoOf, L.md, bw);
    return prior && L.best.score > prior.score + 1e-9 ? Object.assign({ id, n: L.n, md: L.md, was: prior }, L.best) : null; }).filter(Boolean);
  return { mon, now, was, bests };
}
/* the last four weeks (this one so far), each lift's best set in each; a ★ where it beat every set before that week.
   The lifts are the ones done in the most of the four weeks, then the most sessions, weights before bodyweight */
export function bestByWeek({ log, isoOf, today, modeOf, bw, weeks }) {
  const W = weeks || 4, mon = mondayOf(today), cols = [];
  for (let k = W - 1; k >= 0; k--) { const from = isoAdd(mon, -7 * k), to = k === 0 ? today : isoAdd(from, 6); cols.push({ from, to, nums: weekNumbers(log, isoOf, from, to, modeOf, bw) }); }
  const by = {};
  cols.forEach((c, i) => Object.keys(c.nums.lifts).forEach((id) => { const L = c.nums.lifts[id];
    const b = by[id] || (by[id] = { id, n: null, md: L.md, weeks: 0, sessions: 0, cells: new Array(W).fill(null) });
    b.weeks++; b.sessions += Object.keys(L.sessions).length; if (L.n) b.n = L.n;
    const prior = bestSet(log, id, c.from, isoOf, L.md, bw);
    b.cells[i] = Object.assign({}, L.best, { star: !!prior && L.best.score > prior.score + 1e-9 }); }));
  const lifts = Object.keys(by).map((id) => by[id]).sort((a, b) => (a.md === "bw" ? 1 : 0) - (b.md === "bw" ? 1 : 0) || b.weeks - a.weeks || b.sessions - a.sessions || String(a.n || a.id).localeCompare(String(b.n || b.id))).slice(0, 6);
  return { cols: cols.map((c) => ({ from: c.from, to: c.to })), lifts };
}
/* a lift's name as its sets were logged with it, the latest */
const nameIn = (log, id) => { let n = null, at = ""; Object.keys(log || {}).forEach((k) => { const p = parseKey(k), e = log[k];
  if (p && p.id === id && e && e.n && String(e.d || "") >= at) { n = e.n; at = String(e.d || ""); } }); return n; };
const setSay = (c, md) => (md === "bw" ? c.r + " reps" : (md === "add" ? "+" : "") + one(c.w) + " kg × " + c.r);
const thousands = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

export function WeekAgainstCard({ log, isoOf, today, modeOf, nameOf, bw, trend }) {
  const A = weekAgainstLast({ log, isoOf, today, modeOf, bw }), wk = trendSay(trend);
  const nameOfLift = (x) => x.n || nameIn(log, x.id) || (nameOf ? nameOf(x.id) : x.id);
  const rows = [["days", "Days trained", A.now.days, A.was.days, String], ["sets", "Sets done", A.now.sets, A.was.sets, String]]
    .concat(A.now.kg || A.was.kg ? [["kg", "Weight lifted", A.now.kg, A.was.kg, (v) => thousands(v) + " kg"]] : []);
  const line = (id, label, now, was, say, extra) => (
    <div key={id} data-week-row={id} style={{ display: "flex", alignItems: "baseline", gap: 10, padding: "10px 0", borderTop: "1px solid " + C.line }}>
      <span style={Object.assign({}, bdy, { flex: 1, minWidth: 0, fontSize: FS.body, color: C.chalk })}>{label}</span>
      <span style={{ textAlign: "right" }}>
        <span style={Object.assign({}, big, { fontVariantNumeric: "normal", display: "block", fontSize: FS.lead, fontWeight: 700, color: C.chalk, whiteSpace: "nowrap" })}>{say(now)}</span>
        <span style={Object.assign({}, bdy, { display: "block", fontSize: FS.meta, color: C.ash, whiteSpace: "nowrap" })}>{extra || "last week " + say(was)}</span>
      </span>
    </div>);
  const none = !A.now.sets && !A.was.sets;
  return (
    <Card>
      <div data-testid="week-vs-last">
        <div style={Object.assign({}, dsp, { fontSize: FS.body, fontWeight: 700, color: C.chalk })}>This week against last</div>
        <div style={Object.assign({}, bdy, { fontSize: FS.meta, color: C.ash, lineHeight: 1.45, marginTop: 4, marginBottom: 6 })}>Monday to today, against last week up to the same day.</div>
        {none ? <div data-testid="week-none" style={Object.assign({}, bdy, { fontSize: FS.body, color: C.ash, padding: "10px 0", borderTop: "1px solid " + C.line })}>No sets ticked this week or last yet.</div>
          : rows.map((r) => line(r[0], r[1], r[2], r[3], r[4]))}
        {wk && wk.value ? line("weight", "Body weight, seven-morning average", wk.value, null, String, wk.words || " ") : null}
        {A.bests.length ? (
          <div data-testid="week-bests" style={{ borderTop: "1px solid " + C.line, paddingTop: 10 }}>
            <div style={cap(C.warn)}>{A.bests.length === 1 ? "A new best set this week" : A.bests.length + " new best sets this week"}</div>
            {A.bests.map((b) => (
              <div key={b.id} data-week-best={b.id} style={Object.assign({}, bdy, { fontSize: FS.body, color: C.chalk, lineHeight: 1.4, marginTop: 6 })}>
                <span style={{ color: C.warn, fontWeight: 700 }}>★ </span>{nameOfLift(b)} · <b>{setSay(b, b.md)}</b>
                <span style={{ color: C.ash }}> (was {setSay(b.was, b.md)})</span>
              </div>))}
          </div>) : null}
      </div>
    </Card>);
}

export function BestSetsCard({ log, isoOf, today, modeOf, nameOf, bw }) {
  const B = bestByWeek({ log, isoOf, today, modeOf, bw });
  if (!B.lifts.length) return null;
  const head = (c, i) => (i === B.cols.length - 1 ? "This week" : shortDate(c.from));
  const cell = (c, md, i) => (
    <div key={i} data-best-cell={c ? (c.star ? "star" : "set") : "none"} style={{ minWidth: 0, textAlign: "center" }}>
      {c ? (
        <>
          <div style={Object.assign({}, big, { fontVariantNumeric: "normal", fontSize: FS.body, fontWeight: 700, color: c.star ? C.warn : C.chalk, whiteSpace: "nowrap" })}>{(c.star ? "★" : "") + (md === "bw" ? c.r : (md === "add" ? "+" : "") + one(c.w))}</div>
          <div style={Object.assign({}, mno, { fontSize: FS.meta, color: C.ash, whiteSpace: "nowrap" })}>{md === "bw" ? "reps" : "× " + c.r}</div>
        </>) : <div style={Object.assign({}, mno, { fontSize: FS.body, color: C.ash })}>—</div>}
    </div>);
  return (
    <Card>
      <div data-testid="best-sets">
        <div style={Object.assign({}, dsp, { fontSize: FS.body, fontWeight: 700, color: C.chalk })}>Best sets, the last four weeks</div>
        <div style={Object.assign({}, bdy, { fontSize: FS.meta, color: C.ash, lineHeight: 1.45, marginTop: 4 })}>Each lift's best set each week, weight and reps together. A ★ beat every set before it.</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(" + B.cols.length + ", 1fr)", gap: 4, marginTop: 12 }}>
          {B.cols.map((c, i) => <div key={i} style={Object.assign(cap(), { textAlign: "center", whiteSpace: "nowrap" })}>{head(c, i)}</div>)}
        </div>
        {B.lifts.map((L) => (
          <div key={L.id} data-best-lift={L.id} style={{ borderTop: "1px solid " + C.line, padding: "10px 0", marginTop: 8 }}>
            <div style={Object.assign({}, bdy, { fontSize: FS.body, fontWeight: 600, color: C.chalk, marginBottom: 6 })}>{L.n || nameIn(log, L.id) || (nameOf ? nameOf(L.id) : L.id)}</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(" + B.cols.length + ", 1fr)", gap: 4 }}>{L.cells.map((c, i) => cell(c, L.md, i))}</div>
          </div>))}
      </div>
    </Card>);
}

/* ---------- the lifts ---------- */
const doneSets = (e) => ((e && e.sets) || []).filter((x) => x && x.ok && num(x.w) != null);
/* every lift with a weight on it: the heaviest set of each session, oldest first */
export function liftSeries(log, view, isoOf) {
  const by = {};
  entriesOf(log, () => true, view, isoOf).forEach((x) => { const done = doneSets(x.e); if (!done.length) return;
    const L = by[x.p.id] || (by[x.p.id] = { id: x.p.id, n: null, rows: [] });
    L.rows.push(rowOf(x, Math.max.apply(null, done.map((s) => num(s.w))))); if (x.e.n) L.n = x.e.n; });
  return Object.keys(by).map((id) => by[id]);
}
/* `mains`: [[id, name]] drawn in full, first. `nameOf(id)`: a lift's
   name when its sets don't carry one. `added(id)`: the weight is added
   to bodyweight. */
export function LiftsCharts({ log, view, isoOf, mains, nameOf, added }) {
  const [open, setOpen] = useState(null), [every, setEvery] = useState(false);
  const all = liftSeries(log, view, isoOf), by = {}; all.forEach((x) => { by[x.id] = x; });
  const mainIds = (mains || []).map((m) => m[0]);
  const rest = all.filter((x) => mainIds.indexOf(x.id) < 0).sort((a, b) => (b.rows[b.rows.length - 1][2] || 0) - (a.rows[a.rows.length - 1][2] || 0) || String(a.n || a.id).localeCompare(String(b.n || b.id)));
  const say = (id) => (v) => (added && added(id) ? "+" : "") + one(v);
  return (
    <div data-testid="lifts-charts">
      {(mains || []).map((m) => <ChartCard key={m[0]} testid={"lift-" + m[0]} title={m[1]} data={by[m[0]] ? by[m[0]].rows : []} unit="kg" fmt={say(m[0])} dir="up" icon="bar"
        empty="No sets logged yet. The heaviest set of each session is drawn here." note={by[m[0]] && by[m[0]].rows.length > 1 ? "The heaviest set of each session." : null} />)}
      <div style={{ background: C.card, border: "1px solid " + C.edge, borderRadius: RAD.l, padding: "6px 16px", marginBottom: 12 }}>
        <div style={Object.assign({}, dsp, { fontSize: FS.body, fontWeight: 700, color: C.chalk, padding: "10px 0 6px" })}>Every other lift</div>
        {rest.length ? rest.map((x, i) => { if (!every && i >= 8) return null; const n = x.rows.length, last = x.rows[n - 1], prev = n > 1 ? x.rows[n - 2] : null, on = open === x.id, f = say(x.id);
          return (
            <div key={x.id} data-lift-history={x.id} style={{ borderTop: "1px solid " + C.line }}>
              <button onClick={() => setOpen(on ? null : x.id)} aria-expanded={on} style={{ display: "flex", width: "100%", alignItems: "center", gap: 10, textAlign: "left", background: "transparent", border: "none", padding: "10px 0", minHeight: 60, cursor: "pointer" }}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={Object.assign({}, bdy, { display: "block", fontSize: FS.body, fontWeight: 600, color: C.chalk, lineHeight: 1.3 })}>{x.n || (nameOf ? nameOf(x.id) : x.id)}</span>
                  <span style={Object.assign({}, bdy, { display: "block", fontSize: FS.meta, color: C.ash, marginTop: 1 })}>{last[0]}{n > 1 ? " · " + n + " sessions" : ""}</span>
                </span>
                {n > 1 ? <Spark values={x.rows.map((r) => r[1])} w={56} /> : null}
                <span style={{ textAlign: "right", flexShrink: 0, minWidth: 74 }}>
                  <span style={Object.assign({}, big, { fontVariantNumeric: "normal", display: "block", fontSize: FS.body, fontWeight: 700, color: C.chalk, whiteSpace: "nowrap" })}>{f(last[1])}<span style={Object.assign({}, mno, { fontSize: FS.micro, fontWeight: 600, color: C.ash })}> kg</span></span>
                  {prev ? <Delta d={last[1] - prev[1]} good={Math.abs(last[1] - prev[1]) < 1e-9 ? null : last[1] > prev[1]} /> : null}
                </span>
                <span style={{ color: C.ash, flexShrink: 0 }}><Icon n={on ? "up" : "down"} size={18} w={2.4} /></span>
              </button>
              {on ? (n > 1 ? <div className="rise" style={{ paddingBottom: 12 }}><Trend data={x.rows} unit="kg" fmt={f} /></div>
                : <div style={Object.assign({}, bdy, { fontSize: FS.meta, color: C.ash, padding: "0 0 12px" })}>One session so far. The line starts with the second.</div>) : null}
            </div>); })
          : <Empty icon="bar" title="No weights logged yet" testid="lifts-empty">Type the weight in the box above an exercise's sets, then log the sets. Each lift gets its own line here.</Empty>}
        {rest.length > 8 ? <button onClick={() => setEvery(!every)} aria-expanded={every} style={Object.assign({}, dsp, { width: "100%", minHeight: 52, border: "none", borderTop: "1px solid " + C.line, background: "transparent", color: C.accent, fontSize: FS.meta, fontWeight: 700, cursor: "pointer" })}>{every ? "SHOW FEWER" : "SHOW ALL " + rest.length + " LIFTS"}</button> : null}
      </div>
    </div>);
}

/* ---------- the sprints ----------
   The heavy sled: the time of a run at the load on the sled, session by
   session, and the load. The bursts: the session's total. */
export function SprintsPage({ log, view, isoOf, bursts, unit, sledIds }) {
  const ids = sledIds || ["sled"];
  const runs = entriesOf(log, (id) => ids.indexOf(id) >= 0, view, isoOf).filter((x) => num(x.e.t) != null || num(x.e.w) != null);
  const time = runs.filter((x) => num(x.e.t) != null).map((x) => rowOf(x, num(x.e.t)));
  const load = runs.filter((x) => num(x.e.w) != null).map((x) => rowOf(x, num(x.e.w)));
  const lastRun = runs[runs.length - 1];
  return (
    <div data-testid="sprints-page">
      <ChartCard testid="sled-time" title="Heavy sled sprint · time over 20 m" data={time} unit="s" fmt={two} dir="down" icon="bolt"
        empty="Nothing logged yet. The load and the time have their boxes on the sled's card."
        note={lastRun && num(lastRun.e.w) != null && time.length ? "Last run with " + one(num(lastRun.e.w)) + " kg on the sled. Faster at the same load is the number moving." : null} />
      <ChartCard testid="sled-load" title="Heavy sled sprint · load" data={load} unit="kg" fmt={one} dir="up" icon="bolt"
        empty="Nothing logged yet." />
      {(bursts || []).length ? bursts.map((b) => (
        <ChartCard key={b.n} testid="bursts-total" title={b.n + " · the session's total"} data={b.rows} unit={unit} fmt={one} dir="up" icon="bolt" />))
        : <ChartCard testid="bursts-total" title="6-second bursts · the session's total" data={[]} unit={unit} icon="bolt" empty="Nothing logged yet. The total goes in the box on the bursts' card when the timer says done." />}
    </div>);
}

/* an interval session's total, session by session: the one number logged at the end */
export function ergRows(log, id, view, isoOf, kinds) {
  return entriesOf(log, (i) => i === id + "_erg", view, isoOf).filter((x) => !kinds || !x.e.kind || kinds.indexOf(x.e.kind) >= 0)
    .map((x) => rowOf(x, ergTotal(x.e.v || []))).filter((r) => r[1] != null);
}

/* ---------- a row of two number cards ---------- */
export const StatRow = ({ children }) => <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>{children}</div>;
export { Stat, ChartCard, Trend };

/* Fighter: the weekly dashboard starts with an actual adherence measure.
   All detailed charts and their existing data sources remain unchanged. */
export function FighterProgressLead({ week, stats, onLifts, onFitness, onBody }) {
  const complete = stats ? stats.done : 0, planned = stats ? stats.planned : 0;
  const f = planned ? Math.max(0, Math.min(1, complete / planned)) : 0;
  return <Card s={{ padding: 0, overflow: "hidden" }}>
    <div className="o8-fighter-hero o8-performance-hero" data-testid="fighter-progress-hero" style={{ padding: 16 }}>
      <div style={Object.assign(cap(), { marginBottom: 10 })}><span className="o8-fighter-red">WEEK {week}</span> · PERFORMANCE</div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={Object.assign({}, dsp, { fontSize: FS.title, fontWeight: 800, color: C.chalk, lineHeight: 1.08 })}>Training progress</div>
          <div style={Object.assign({}, bdy, { fontSize: FS.meta, color: C.ash, marginTop: 8 })}>{planned ? complete + " of " + planned + " planned days completed" : "No planned days in this week"}</div>
          <div role="progressbar" aria-label="Planned training days completed" aria-valuemin={0} aria-valuemax={planned || 1} aria-valuenow={complete} style={{ display: "flex", gap: 4, marginTop: 14 }}>
            {Array.from({length: planned || 1}, (_,i) => <span key={i} style={{ flex: 1, height: 6, borderRadius: 3, background: i < complete ? C.moss : C.line }} />)}
          </div>
        </div>
        <div style={{ width: 108, height: 108, position: "relative", flexShrink: 0 }}>
          <svg width="108" height="108" viewBox="0 0 108 108" aria-hidden="true">
            <circle cx="54" cy="54" r="45" fill="none" stroke={C.line} strokeWidth="7" />
            <circle cx="54" cy="54" r="45" fill="none" stroke={C.accent} strokeWidth="7" strokeLinecap="round" strokeDasharray={2*Math.PI*45} strokeDashoffset={2*Math.PI*45*(1-f)} transform="rotate(-90 54 54)" />
          </svg>
          <div style={Object.assign({}, big,{ position: "absolute", inset: 0, display:"flex", alignItems:"center", justifyContent:"center", fontSize: FS.title, fontWeight:800, color:C.chalk })}>{planned ? Math.round(f*100)+"%" : "—"}</div>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: 8, marginTop: 16 }}>
        {[["bar","Lifts",onLifts],["heart","Fitness",onFitness],["body","Body",onBody]].map(([ic,label,on]) => <button key={label} onClick={on} aria-label={"View "+label} style={{ display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:5, minHeight: 64, borderRadius:RAD.m, background:C.card2, border:"1px solid "+C.line, color:C.accent, cursor:"pointer" }}><Icon n={ic} size={21}/><span style={Object.assign({},bdy,{fontSize:FS.meta,color:C.chalk,fontWeight:700})}>{label}</span></button>)}
      </div>
    </div>
  </Card>;
}

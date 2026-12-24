import { num, parseKey, setScore, bestSet, readSpeed } from "./metrics.js";

/* ================================================================
   (brief 89) THE WORKOUT SUMMARY — what a session came to, worked out
   from the log the moment END WORKOUT is pressed, and again whenever
   it's opened after: nothing is copied, so a set fixed later is a set
   counted.

   The day's sets, lift by lift: the weight lifted (weight × reps, the
   weight added on a weighted lift), each lift's best set (weight and
   reps together, setScore), that against the best before today (a new
   best) and against last time. The bar speeds typed that day. Each
   weighted lift's heaviest set, session by session, over eight weeks.
   And the achievements — only ones that are real: a new best, every
   set done, the most weight lifted in a session, every session of the
   week done.
   ================================================================ */
const ISO = /^\d{4}-\d\d-\d\d$/;
const dateOf = (e, p, isoOf) => (e && e.d && ISO.test(e.d) ? e.d : isoOf ? isoOf(p) : null);
const okSets = (e) => (e && Array.isArray(e.sets) ? e.sets.filter((t) => t && t.ok) : []);
const TINY = 1e-9;
/* "2 Nov" */
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const dm = (d) => { const p = String(d).split("-").map(Number); return p.length === 3 ? p[2] + " " + MON[p[1] - 1] : String(d); };
const stamp = (d) => { const p = String(d).split("-").map(Number); return Date.UTC(p[0], p[1] - 1, p[2]) / 86400000; };
export const isoPlus = (d, n) => { const p = String(d).split("-").map(Number), t = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n));
  return t.getUTCFullYear() + "-" + String(t.getUTCMonth() + 1).padStart(2, "0") + "-" + String(t.getUTCDate()).padStart(2, "0"); };
export const thousands = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
const one = (v) => String(Math.round(v * 10) / 10);
/* a set as it's said: "140 kg × 5", "+20 kg × 8", "12 reps" */
export const setSay = (s, md) => (!s ? "" : md === "bw" || s.w == null ? s.r + " reps" : (md === "add" ? "+" : "") + one(s.w) + " kg × " + s.r);

/* every ticked set of one day, lift by lift */
export function dayLifts(log, day, isoOf, modeOf, bw) {
  const lifts = {}; let sets = 0, kg = 0;
  Object.keys(log || {}).forEach((k) => {
    const p = parseKey(k); if (!p) return;
    const e = log[k], done = okSets(e); if (!done.length || dateOf(e, p, isoOf) !== day) return;
    const md = modeOf ? modeOf(p.id) : "kg";
    const L = lifts[p.id] || (lifts[p.id] = { id: p.id, n: null, md, sets: 0, weightedSets: 0, kg: 0, best: null, reps: [] });
    if (e.n) L.n = e.n;
    done.forEach((t) => {
      const r = num(t.r), w = num(t.w); sets++; L.sets++; if (r != null) L.reps.push(r);
      if (md !== "bw" && w != null && w >= 0 && r != null && r > 0) { kg += w * r; L.kg += w * r; L.weightedSets++; }
      const sc = setScore(t.w, t.r, md, bw);
      if (sc != null && (!L.best || sc > L.best.score + TINY)) L.best = { w: md === "bw" ? null : w, r, score: sc };
    });
  });
  return { sets, kg: Math.round(kg), lifts };
}

/* one lift's last session before a day, and its best set */
export function lastBest(log, id, before, isoOf, md, bw) {
  let best = null;
  Object.keys(log || {}).forEach((k) => {
    const p = parseKey(k); if (!p || p.id !== id) return;
    const e = log[k], d = dateOf(e, p, isoOf); if (!d || d >= before) return;
    okSets(e).forEach((t) => { const sc = setScore(t.w, t.r, md, bw); if (sc == null) return;
      if (!best || d > best.d || (d === best.d && sc > best.score + TINY)) best = { d, w: md === "bw" ? null : num(t.w), r: num(t.r), score: sc }; });
  });
  return best;
}

/* the weight lifted on every day there was any, before `before` */
export function sessionKgs(log, isoOf, modeOf, before) {
  const by = {};
  Object.keys(log || {}).forEach((k) => {
    const p = parseKey(k); if (!p) return;
    const e = log[k], d = dateOf(e, p, isoOf); if (!d || (before && d >= before)) return;
    const md = modeOf ? modeOf(p.id) : "kg"; if (md === "bw") return;
    okSets(e).forEach((t) => { const r = num(t.r), w = num(t.w); if (w != null && r != null && r > 0) by[d] = (by[d] || 0) + w * r; });
  });
  return by;
}

/* a weighted lift's heaviest set on each day from `from` to `to`, oldest first: [[label, kg, time]] */
export function heaviestBy(log, id, from, to, isoOf) {
  const by = {};
  Object.keys(log || {}).forEach((k) => {
    const p = parseKey(k); if (!p || p.id !== id) return;
    const e = log[k], d = dateOf(e, p, isoOf); if (!d || d < from || d > to) return;
    okSets(e).forEach((t) => { const w = num(t.w); if (w != null && (by[d] == null || w > by[d])) by[d] = w; });
  });
  return Object.keys(by).sort().map((d) => [dm(d), by[d], stamp(d)]);
}

/* the bar speeds typed on a day: a set's mean of its two fastest reps */
export function daySpeeds(log, day, isoOf) {
  const out = [];
  Object.keys(log || {}).forEach((k) => {
    const p = parseKey(k); if (!p) return;
    const e = log[k]; if (!e || dateOf(e, p, isoOf) !== day) return;
    const v = readSpeed(e.v1 != null && String(e.v1).trim() !== "" ? e.v1 : e.bs);
    if (v != null) out.push({ id: p.id, v });
  });
  return out;
}

/* A day's summary.
   plan:  the session's set-by-set exercises, in its order: [{ id, n, planned, done }]
   start, end: minutes after midnight, or null
   week:  { done, total } — the week's sessions, rest days left out
   nums:  numbers typed on the session's cards: [{ label, value, unit }] */
export function workoutSummary({ log, day, isoOf, modeOf, nameOf, bw, plan, start, end, endTs, allowLogTime=false, allExercises, week, nums }) {
  const D = dayLifts(log, day, isoOf, modeOf, bw);
  const P = plan || [];
  const planName = {}; P.forEach((x) => { if (x.n) planName[x.id] = x.n; });
  const name = (id) => planName[id] || (D.lifts[id] && D.lifts[id].n) || (nameOf ? nameOf(id) : id);
  const order = P.map((x) => x.id).filter((id, i, a) => a.indexOf(id) === i && D.lifts[id])
    .concat(Object.keys(D.lifts).filter((id) => !P.some((x) => x.id === id)).sort());
  const lifts = order.map((id) => {
    const L = D.lifts[id], prior = bestSet(log, id, day, isoOf, L.md, bw), last = lastBest(log, id, day, isoOf, L.md, bw);
    const vs = !L.best ? "" : !last ? "first" : L.best.score > last.score + TINY ? "up" : L.best.score < last.score - TINY ? "down" : "same";
    return { id, n: name(id), md: L.md, sets: L.sets, reps: L.reps, kg: Math.round(L.kg), best: L.best, prior, last, vs,
      record: !!prior && !!L.best && L.best.score > prior.score + TINY };
  });
  const planned = P.reduce((a, x) => a + (x.planned || 0), 0);
  const doneSets = P.reduce((a, x) => a + Math.min(x.done || 0, x.planned || 0), 0);
  let mins = start != null && end != null && end - start >= 0 && end - start <= 300 && (allowLogTime || end-start>=5) ? Math.round(end - start) : null;
  let timeSource=mins!=null?"manual":null;
  // A scheduled start is not an actual start. Use the first dated, completed set
  // only if there is a real end timestamp on that same session.
  if(allowLogTime&&mins==null&&Number.isFinite(endTs)){
    let first=null;
    Object.entries(log||{}).forEach(([k,e])=>{const key=parseKey(k);if(!key||dateOf(e,key,isoOf)!==day)return;
      okSets(e).forEach(t=>{const at=Number(t.loggedAt);if(Number.isFinite(at)&&at>0&&at<=endTs&&(first==null||at<first))first=at;});});
    if(first!=null&&endTs-first<=300*60000){const t=new Date(first);start=t.getHours()*60+t.getMinutes();mins=Math.round((endTs-first)/60000);timeSource="first-set";}
  }
  const hist = sessionKgs(log, isoOf, modeOf, day), prev = Object.keys(hist).map((d) => hist[d]).filter((v) => v > 0);
  const prevMax = prev.length ? Math.max.apply(null, prev) : 0;
  const records = lifts.filter((x) => x.record);
  const ach = [];
  if (records.length) ach.push({ k: "best", title: records.length === 1 ? "A new best set" : records.length + " new best sets", line: records.map((x) => x.n).join(" · ") });
  if (planned > 0 && doneSets >= planned) ach.push({ k: "sets", title: "Every set done", line: doneSets + " of " + planned });
  if (D.kg > 0 && prev.length >= 3 && D.kg > prevMax + TINY) ach.push({ k: "kg", title: "Your most weight lifted in a session", line: thousands(D.kg) + " kg, the best before " + thousands(prevMax) + " kg" });
  if (week && week.total > 0 && week.done >= week.total) ach.push({ k: "week", title: "Every session this week done", line: week.done + " of " + week.total });
  const priorDay=isoPlus(day,-7), priorDayLifts=dayLifts(log,priorDay,isoOf,modeOf,bw);
  const weighted=(x)=>Object.values(x.lifts).filter(l=>l.md!=="bw"&&l.weightedSets>0).sort((a,b)=>a.id.localeCompare(b.id));
  const a=weighted(D), b=weighted(priorDayLifts);
  const expected=Object.create(null);for(const x of P)expected[x.id]=(expected[x.id]||0)+(x.planned||0);
  const complete=planned>0&&doneSets===planned&&allExercises!==false;
  // A partial session NEVER gets a delta; a full session must also have the
  // same count of valid, recorded weighted sets for EACH lift in both weeks.
  const comparable=complete&&a.length>0&&a.length===b.length&&a.every((l,i)=>l.id===b[i].id&&l.weightedSets===b[i].weightedSets&&l.weightedSets===l.sets&&b[i].weightedSets===b[i].sets&&expected[l.id]===l.weightedSets)&&priorDayLifts.kg>0;
  const loadComparison=comparable?{d:priorDay,previous:priorDayLifts.kg,delta:D.kg-priorDayLifts.kg}:null;
  const graphs = lifts.filter((x) => x.md !== "bw" && x.best && x.best.w != null).slice(0, 3)
    .map((x) => ({ id: x.id, n: x.n, data: heaviestBy(log, x.id, isoPlus(day, -55), day, isoOf) }));
  const speeds = daySpeeds(log, day, isoOf).map((s) => ({ id: s.id, n: name(s.id), v: s.v }));
  return { day, mins, start, end, timeSource, allExercises, sets: { done: doneSets, planned, all: D.sets }, kg: D.kg, loadComparison, lifts, records, achievements: ach, graphs, speeds,
    week: week || null, nums: (nums || []).filter((x) => x && x.value != null && String(x.value).trim() !== "") };
}

/* a lift with no weight typed: its sets and reps, "3 sets · 8 reps each" */
export const setsSay = (x) => { const r = (x && x.reps) || [], n = (x && x.sets) || 0;
  if (!n) return "";
  const same = r.length === n && r.every((v) => v === r[0]);
  return n + (n === 1 ? " set" : " sets") + (!r.length ? "" : same ? " · " + r[0] + (r[0] === 1 ? " rep" : " reps") + (n > 1 ? " each" : "") : " · " + r.join(", ") + " reps"); };

export function bestSummaryLabel(records){
  const strength=records.filter(x=>x.md!=="bw").length,count=records.length-strength;
  return [strength?strength+" estimated strength "+(strength===1?"best":"bests"):null,count?count+" count "+(count===1?"best":"bests"):null].filter(Boolean).join(" · ");
}
/* the one line at the top */
export function headline(S) {
  if (!S) return "";
  if (S.records.length) return S.records.length === 1 ? "A new best set today." : S.records.length + " new best sets today.";
  if (S.sets.planned > 0 && S.sets.done >= S.sets.planned) return "Every set done.";
  if (S.sets.all) return S.sets.all + (S.sets.all === 1 ? " set" : " sets") + " logged.";
  if (S.nums.length) return "Session logged.";
  return "Nothing was logged in this session.";
}

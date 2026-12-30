// YOUTH PATHWAY — what is kept, and what isn't. One record on the phone: the answers the plan needs, the plan, what was done, how
// each new exercise is going, and any head-knock hold. The health answers are never kept, only the date they were all clear. No
// weight, height or food.
//
// Three things here outlive every plan:
//   · the head-knock hold. It closes training and learning on every day, through a restart, a new plan and a restored backup,
//     until 21 days have passed AND a doctor or physio has cleared the athlete. Nothing else lifts it.
//   · what was done. Each entry carries what the session was, so a new plan never changes or loses it.
//   · each plan's own number. Session names start with it, so two plans can never share one.
import { createYouthPlan, YOUTH_PLAN_VERSION } from './youth-plan.js';
import { checkYouthPlan } from './youth-check.js';
import { cleanIntake, youthStops, validDate, daysBetween, addDays, HEAD_DAYS, HEAD_STOP } from './youth-intake.js';
import { WEEKDAYS } from './youth-kit.js';
import { weekReview } from './youth-day.js';

export const YOUTH_KEY = 'o8s-youth-pathway';
export const emptyYouth = () => ({ schema: 2, answers: null, plan: null, log: {}, practices: {}, screenedOn: null, holds: [], plans: [], planNo: 0 });
const obj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const KEEP = ['age', 'sport', 'coach', 'schedule', 'coachAgrees', 'parentKnows', 'headKnock', 'headClearedOn', 'clearedOn', 'combat', 'fight', 'check', 'ownRuns', 'run', 'extra', 'split', 'supervised', 'space', 'route', 'kit', 'kitConfirmed', 'moves', 'pushups', 'pullups', 'focus'];
export const keptAnswers = (raw) => Object.fromEntries(KEEP.filter((k) => raw?.[k] !== undefined).map((k) => [k, raw[k]]));

/* ---------------- the head-knock hold ---------------- */
const holdValid = (h) => obj(h) && h.kind === 'head' && validDate(h.from) && (h.clearedOn === null || (validDate(h.clearedOn) && h.clearedOn >= h.from));
const lifted = (h, today) => h.clearedOn !== null && h.clearedOn <= today && daysBetween(h.from, today) >= HEAD_DAYS;
// the hold that's on today, or null. A hold dated later than today (a phone with the wrong date) still holds.
export const headHold = (record, today) => (record?.holds || []).find((h) => !lifted(h, today)) || null;
export function holdHead(record, today) {
  const open = headHold(record, today); if (open && open.from >= today && open.clearedOn === null) return record;
  // Another knock starts the days again, and an earlier clearance doesn't cover it.
  return { ...record, holds: [...(record.holds || []).filter((h) => lifted(h, today)), { kind: 'head', from: today, clearedOn: null }] };
}
export const canClear = (hold, today) => !!hold && daysBetween(hold.from, today) >= HEAD_DAYS;
// Cleared by a doctor or physio, on a date from the knock to today, and not before 21 days are up.
export function clearHead(record, clearedOn, today) {
  const h = headHold(record, today); if (!h) return record;
  if (!canClear(h, today)) throw Error(HEAD_STOP);
  if (!validDate(clearedOn) || clearedOn < h.from || clearedOn > today) throw Error('Add the date a doctor or physio cleared you.');
  // Nobody goes back to where they left off: the old plan closes, what was done stays, and training starts again from week 1.
  return { ...record, holds: record.holds.map((x) => (x === h ? { ...x, clearedOn } : x)), plan: null, screenedOn: null, ...(record.answers ? { answers: { ...record.answers, headKnock: h.from, headClearedOn: clearedOn } } : {}) };
}

/* ---------------- reading a saved record ---------------- */
const entryValid = (e) => obj(e) && typeof e.done === 'boolean' && (e.effort === null || (Number.isInteger(e.effort) && e.effort >= 1 && e.effort <= 10)) && typeof e.pain === 'boolean';
const planValid = (p) => obj(p) && Array.isArray(p.weeks) && Array.isArray(p.notes) && validDate(p.start);
// Anything that doesn't make sense is refused rather than guessed at. A record from before holds and history is brought up to date,
// with nothing in it changed or dropped.
export function readYouth(text) {
  if (text == null || text === '' || text === 'null') return emptyYouth();
  let r = JSON.parse(text);
  const bad = () => { throw Error('This training record can’t be read. Nothing has been changed.'); };
  if (!obj(r) || ![1, 2].includes(r.schema) || !obj(r.log) || !obj(r.practices) || !(r.screenedOn === null || validDate(r.screenedOn))) bad();
  if (r.answers) cleanIntake(r.answers);
  if (r.plan && !planValid(r.plan)) throw Error('This plan can’t be read. Nothing has been changed.');
  if (r.schema === 1) {
    const k = r.answers?.headKnock, knock = validDate(k) ? [{ kind: 'head', from: k, clearedOn: validDate(r.answers.headClearedOn) && r.answers.headClearedOn >= k ? r.answers.headClearedOn : null }] : [];
    r = { ...r, schema: 2, holds: knock, plans: r.plan ? [{ id: r.plan.id || 'y' + r.plan.start, start: r.plan.start, madeOn: r.screenedOn }] : [], planNo: r.plan ? 1 : 0 };
  }
  if (!Array.isArray(r.holds) || !r.holds.every(holdValid) || !Array.isArray(r.plans) || !r.plans.every((p) => obj(p) && typeof p.id === 'string' && validDate(p.start)) || !Number.isInteger(r.planNo) || r.planNo < 0) bad();
  if (!Object.values(r.log).every(entryValid) || !Object.values(r.practices).every((l) => Array.isArray(l) && l.every((x) => obj(x) && validDate(x.date) && typeof x.good === 'boolean'))) bad();
  return r;
}

/* ---------------- backups ---------------- */
// The record as it goes into a backup, checked. Null when there's nothing to keep.
export function youthBackup(text) { const r = readYouth(text); return r.answers || r.plan || r.holds.length || Object.keys(r.log).length || Object.keys(r.practices).length ? r : null; }
// What a restored backup leaves on the phone. An older backup, or one with no record in it, can't lift a head-knock hold that's on now.
export function restoredYouth(currentText, incoming, today) {
  let now = emptyYouth(); try { now = readYouth(currentText); } catch { /* the old one can't be read: the backup takes its place */ }
  const next = incoming ? readYouth(JSON.stringify(incoming)) : emptyYouth(), on = headHold(now, today);
  if (on && !next.holds.some((h) => h.from === on.from && h.clearedOn === on.clearedOn)) next.holds = [...next.holds.filter((h) => h.from !== on.from), on];
  return incoming || on ? next : null;
}

/* ---------------- making and keeping a plan ---------------- */
// The only way a plan is made in the app: every stop clear, every rule checked, or no plan. With the saved record, its head-knock
// hold stops a new plan too, whatever the new answers say.
export function makePlan(raw, start, today, record = null) {
  const stops = youthStops(raw, today), hold = headHold(record, today);
  if (hold && !stops.some((s) => s.id === 'head')) stops.unshift({ id: 'head', text: HEAD_STOP });
  if (stops.length) return { plan: null, stops };
  const id = 'yp' + ((record?.planNo || 0) + 1), plan = createYouthPlan(raw, start, { id }), faults = checkYouthPlan(plan, plan.profile);
  if (faults.length) return { plan: null, stops: [{ id: 'check', text: 'The safety check stopped this plan. Change your days or times and try again.' }], faults };
  return { plan: { ...plan, version: YOUTH_PLAN_VERSION }, stops: [] };
}
export function savedYouth(record, raw, plan, today) {
  const next = { ...record, answers: keptAnswers(raw), plan, screenedOn: today, planNo: (record.planNo || 0) + 1, plans: [...(record.plans || []), { id: plan.id, start: plan.start, madeOn: today }] };
  // A knock given in the questions is a hold like any other.
  const k = raw?.headKnock; if (validDate(k) && !(record.holds || []).some((h) => h.from === k)) next.holds = [...(record.holds || []), { kind: 'head', from: k, clearedOn: validDate(raw.headClearedOn) && raw.headClearedOn >= k ? raw.headClearedOn : null }];
  return next;
}
// What was done, with what the session was on the day: a later plan, a later week or a restored backup reads it as it happened.
export function logSession(record, session, entry) {
  const s = typeof session === 'string' ? (record.plan?.weeks || []).flatMap((w) => w.sessions).find((x) => x.id === session) || { id: session } : session;
  if (record.log[s.id]?.done && !entry.replace) return record;                  // a finished session is never written over
  const { replace, ...rest } = entry;
  const was = s.title ? { date: s.date, title: s.title, minutes: s.minutes, stress: s.stress, did: (s.blocks || []).map((b) => ({ name: b.name, target: b.target })) } : {};
  return { ...record, log: { ...record.log, [s.id]: { ...was, ...rest } } };
}
export function logPractice(record, move, entry) {
  if (headHold(record, entry.date)) throw Error(HEAD_STOP);
  const list = (record.practices[move] || []).filter((x) => x.date !== entry.date);     // one a day counts; the last answer stands
  return { ...record, practices: { ...record.practices, [move]: [...list, entry] } };
}
export const historyOf = (record) => Object.entries(record?.log || {}).filter(([, e]) => validDate(e.date)).map(([id, e]) => ({ id, ...e })).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

/* ---------------- a long gap ---------------- */
// Two weeks or more with two or more sessions missed and none done: the plan has moved on and the athlete hasn't. It closes, and a new
// one starts from week 1 with today's answers.
export const GAP_DAYS = 14;
export function longGap(record, today) {
  const plan = record?.plan; if (!plan) return false;
  const past = plan.weeks.flatMap((w) => w.sessions).filter((s) => s.date < today), done = Object.values(record.log).filter((e) => e.done && validDate(e.date)).map((e) => e.date).concat(past.filter((s) => record.log[s.id]?.done).map((s) => s.date));
  const last = done.filter((d) => d < today).sort().at(-1) || '', from = last > plan.start ? last : plan.start, missed = past.filter((s) => s.date > last && !record.log[s.id]?.done);
  return missed.length >= 2 && daysBetween(from, today) >= GAP_DAYS && today <= addDays(plan.start, plan.weeks.length * 7 - 1);
}

/* ---------------- the week that's coming ---------------- */
// A week's own totals, worked out from the sessions really in it.
const totals = (w, sessions) => ({ sessions, addedMinutes: sessions.reduce((n, s) => n + s.minutes, 0), km: w.km == null ? null : Math.round(sessions.flatMap((s) => s.blocks).reduce((k, b) => k + (b.run ? b.km || 0 : 0), 0) * 10) / 10 });
// One week made again, with everything before it left exactly as it was. Null when the check won't pass it.
function remakeFrom(record, weekNo, { held, combat }) {
  const plan = record.plan, whole = createYouthPlan({ ...record.answers }, plan.start, { id: plan.id, held });
  const weeks = plan.weeks.map((w) => { if (w.week < weekNo) return w; const map = w.week === weekNo && combat ? combat : w.combat;
    if (!map) return whole.weeks[w.week - 1];
    const made = createYouthPlan({ ...record.answers, combat: map, oneWeek: true }, plan.start, { id: plan.id, held }).weeks[w.week - 1];   // none when the sport fills the week
    return { ...(made || { ...w, ...totals(w, []) }), combat: map }; });
  const next = { ...plan, held, weeks };
  return checkYouthPlan(next, next.profile).length ? null : next;
}
// A bad week is done again, and everything after it moves back a week. It happens by itself on the first day of the new week, once.
export function settleWeek(record, today) {
  const plan = record?.plan; if (!plan || !record.answers) return record;
  const now = plan.weeks.find((w) => today >= w.monday && today <= addDays(w.monday, 6)); if (!now || now.week < 2 || now.settled || now.sessions.some((s) => record.log[s.id])) return record;
  const last = plan.weeks[now.week - 2], review = weekReview(last, record.log);
  const mark = (p) => ({ ...record, plan: { ...p, weeks: p.weeks.map((w) => (w.week === now.week ? { ...w, settled: true } : w)) } });
  if (!review.repeat || ['fightweek', 'recover'].includes(now.phase)) return mark(plan);
  const next = remakeFrom(record, now.week, { held: [...(plan.held || []), now.week] });
  return mark(next || { ...plan, weeks: plan.weeks.map((w) => (w.week === now.week ? { ...w, ...totals(w, w.sessions.filter((s) => s.stress === 'easy')) } : w)) });
}
// For a sport whose days move: this week's days, given before its first session.
export const weekNeedsDays = (record, week) => record?.answers?.schedule === 'moves' && !!week && !week.combat;
export function setWeekDays(record, weekNo, combat, today) {
  const plan = record.plan, week = plan.weeks[weekNo - 1]; if (!week) return { record, say: 'That week isn’t in your plan.' };
  const map = Object.fromEntries(WEEKDAYS.map((d) => [d, combat[d] || { effort: 'none', minutes: 0 }]));
  cleanIntake({ ...record.answers, combat: map, oneWeek: true });
  const made = remakeFrom(record, weekNo, { held: plan.held || [], combat: map }), kept = week.sessions.filter((s) => record.log[s.id] || s.date < today);
  const use = (sessions, base) => { const w = { ...base, combat: map, settled: week.settled, ...totals(base, sessions), off: WEEKDAYS.filter((d) => map[d].effort === 'none' && !(record.answers.ownRuns?.[d] > 0) && !sessions.some((s) => s.day === d)) };
    const next = { ...(made || plan), weeks: (made || plan).weeks.map((x) => (x.week === weekNo ? w : x)) }; return checkYouthPlan(next, next.profile).filter((f) => f.where.startsWith('week ' + weekNo) && !kept.some((s) => f.where === 'week ' + weekNo + ' ' + s.day)).length ? null : next; };
  // What's already done or gone by stays. The rest of the week is made round the new days, one session fewer at a time until it's safe.
  let fresh = made ? made.weeks[weekNo - 1].sessions.filter((s) => s.date >= today && !kept.some((k) => k.day === s.day)) : [];
  if (!kept.length && made) return { record: { ...record, plan: { ...made, weeks: made.weeks.map((w) => (w.week === weekNo ? { ...w, combat: map, settled: week.settled } : w)) } }, say: 'This week is set.' };
  for (;;) { const all = [...kept, ...fresh].sort((a, b) => (a.date < b.date ? -1 : 1)), next = use(all, made ? made.weeks[weekNo - 1] : week);
    if (next) return { record: { ...record, plan: next }, say: fresh.length ? 'The rest of this week is set round your new days.' : 'Nothing more fits safely this week. That’s fine: your sport is the training.' };
    if (!fresh.length) return { record: { ...record, plan: { ...plan, weeks: plan.weeks.map((w) => (w.week === weekNo ? { ...w, combat: map, ...totals(w, kept) } : w)) } }, say: 'Nothing more fits safely this week. That’s fine: your sport is the training.' };
    const order = { hard: 0, medium: 1, easy: 2 }, drop = [...fresh].sort((a, b) => order[a.stress] - order[b.stress])[0]; fresh = fresh.filter((s) => s !== drop); }
}

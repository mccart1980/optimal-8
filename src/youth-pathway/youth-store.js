// YOUTH PATHWAY — what is kept, and what isn't. One record on the phone: the answers the plan needs, the plan, what was done, how
// each new exercise is going, and any head-knock hold. The health answers are never kept, only the date they were all clear. No
// weight, height or food.
//
// Three things here outlive every plan:
//   · the head-knock hold. It closes training and learning on every day, through a restart, a new plan and a restored backup,
//     until 21 days have passed AND a doctor or physio has cleared the athlete. Then comes a step-by-step return, a day at a time.
//     If the record can't be read, everything stays closed until the athlete has answered for it.
//   · what was done. Each entry carries what the session was, so a new plan never changes or loses it.
//   · each plan's own number. Session names start with it, so two plans can never share one.
import { createYouthPlan, YOUTH_PLAN_VERSION } from './youth-plan.js';
import { checkYouthPlan } from './youth-check.js';
import { cleanIntake, youthStops, validDate, daysBetween, addDays, mondayOf, HEAD_DAYS, HEAD_STOP, HEAD_BACK } from './youth-intake.js';
import { WEEKDAYS } from './youth-kit.js';
import { weekReview, trainedForProgress } from './youth-day.js';

export const YOUTH_KEY = 'o8s-youth-pathway';
export const emptyYouth = () => ({ schema: 2, answers: null, plan: null, log: {}, practices: {}, screenedOn: null, holds: [], plans: [], planNo: 0 });
const obj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const KEEP = ['age', 'sport', 'coach', 'schedule', 'coachAgrees', 'parentKnows', 'headKnock', 'headClearedOn', 'clearedOn', 'combat', 'fight', 'check', 'ownRuns', 'ownRunEffort', 'headBack', 'run', 'extra', 'split', 'supervised', 'space', 'route', 'kit', 'kitConfirmed', 'moves', 'pushups', 'pullups', 'focus'];
export const keptAnswers = (raw) => Object.fromEntries(KEEP.filter((k) => raw?.[k] !== undefined).map((k) => [k, raw[k]]));

/* ---------------- the head-knock hold ---------------- */
// The way back after a clearance: UK Concussion Guidelines for Grassroots Sport (November 2024), stages 3 to 5, with no head impact in
// any of it. One a day at most, and only after a day with no symptoms. Contact and competition are for the doctor and the coach.
export const RETURN_STEPS = Object.freeze([
  { name: 'Light movement', how: 'Walk, or ride an exercise bike, for 15 minutes. You should be able to chat the whole way. No weights and nothing hard.' },
  { name: 'Easy training', how: 'Twenty minutes of easy jogging or riding. Then two easy rounds of ten squats, ten push-ups from the knees and a 20-second plank. Stop with plenty left.' },
  { name: 'Harder, on your own', how: 'Ten easy minutes, then four times one minute brisk with two minutes easy between. Then your normal bodyweight exercises. Nothing that could knock your head.' },
  { name: 'Back with your sport, no contact', how: 'A normal practice of drills and skills. No sparring, tackling, heading or anything that could knock your head. No sport right now? Do step 3 again.' },
]);
// A hold has to add up, or the whole record is refused. No step without a clearance, none before day 21 or before the clearance, never two
// on a day or out of order. "Finished" needs all four steps answered, or the date the athlete said they'd finished it elsewhere.
const HOLD_KEYS = ['kind', 'from', 'since', 'clearedOn', 'returned', 'back', 'elsewhere', 'over'];
function holdValid(h) {
  if (!obj(h) || h.kind !== 'head' || !validDate(h.from) || typeof h.returned !== 'boolean' || !Array.isArray(h.back) || Object.keys(h).some((k) => !HOLD_KEYS.includes(k)) || (h.since !== undefined && !(validDate(h.since) && h.since >= h.from)) || (h.over !== undefined && !(validDate(h.over) && h.over > h.from && !h.returned))) return false;
  if (h.clearedOn === null) return !h.returned && !h.back.length && h.elsewhere === undefined;
  if (!validDate(h.clearedOn) || h.clearedOn < (h.since || h.from)) return false;
  const first = [addDays(h.from, HEAD_DAYS), h.clearedOn].sort().at(-1);           // the first day a step could have been done
  if (h.back.length > RETURN_STEPS.length || !h.back.every((b, i) => obj(b) && b.step === i + 1 && validDate(b.date) && b.date >= first && (i === 0 || b.date > h.back[i - 1].date) && (b.ok === true || (b.ok === null && i === h.back.length - 1)))) return false;
  const steps = h.back.length === RETURN_STEPS.length && h.back.every((b) => b.ok === true), away = h.elsewhere !== undefined;
  if (away && !(validDate(h.elsewhere) && h.elsewhere >= first && !h.back.length)) return false;
  return h.returned === (steps || away);
}
// The day the last of it was answered. A finished return only counts from then on: a phone with its date put back is still closed.
const doneOn = (h) => (h.returned ? h.elsewhere || addDays(h.back.at(-1).date, 1) : null);
const finished = (h, today) => h.returned === true && lifted(h, today) && doneOn(h) <= today;
// `over`: a later knock took its place, by date, and that one's days, clearance and way back cover both. It's kept so the doctor can be told.
const holdsAgree = (list) => new Set(list.map((h) => h.from)).size === list.length && list.every((h) => h.over === undefined || list.some((x) => x.from === h.over));
const live = (record) => (record?.holds || []).filter((h) => h.over === undefined);
const latest = (h) => [h.from, h.since, h.clearedOn, h.elsewhere, ...h.back.map((b) => b.date)].filter(Boolean).sort().at(-1);
const lifted = (h, today) => h.clearedOn !== null && h.clearedOn <= today && daysBetween(h.from, today) >= HEAD_DAYS;
// the hold that's on today, or null. A hold dated later than today (a phone with the wrong date) still holds.
export const headHold = (record, today) => live(record).find((h) => !lifted(h, today)) || null;
// `from`: the day of the knock, when it's reported later. Once it's saved nothing here takes it off but time, a clearance and the way back.
export function holdHead(record, today, from = today) {
  if (!validDate(from) || from > today) throw Error('Check the date of the head knock.');
  const { askHead, ...rest } = record, open = headHold(record, today); if (open && open.from >= from && open.clearedOn === null) return rest;
  // Another knock starts the days again, and an earlier clearance, or a way back half done, doesn't cover it. One reported late, from
  // before a knock that's already over, counts from today.
  const on = (record.holds || []).some((h) => h.from >= from) ? today : from;
  return { ...rest, holds: [...(record.holds || []).map((h) => (h.over !== undefined || finished(h, today) ? h : { ...h, over: on })), { kind: 'head', from: on, clearedOn: null, returned: false, back: [] }] };
}
// Cleared, but not all the way back yet: training and learning are still closed, and the return steps are what's open.
export const headReturn = (record, today) => (headHold(record, today) ? null : live(record).find((h) => !finished(h, today)) || null);
// Everything that closes training, plans and learning, for whatever reason. `ask`: the saved record couldn't be read, so nobody knows.
export const headClosed = (record, today) => (record?.askHead ? { ask: true } : headHold(record, today) || headReturn(record, today));
export const answerHead = (record, knocked, today) => { const { askHead, ...rest } = record; return knocked ? holdHead(rest, today) : rest; };
export function returnNow(hold, today) {
  const back = hold.back || [], last = back.at(-1) || null;
  if (hold.returned) return { step: RETURN_STEPS.length, state: 'date' };              // done, on a day this phone says hasn't come yet
  if (last && last.ok === null) return { step: last.step, state: last.date < today ? 'answer' : 'wait' };
  return { step: back.length + 1, state: last && last.date >= today ? 'wait' : 'do' };
}
const withHold = (record, hold, change) => ({ ...record, holds: record.holds.map((x) => (x === hold ? { ...x, ...change } : x)) });
export function doReturnStep(record, today) {
  const h = headReturn(record, today), now = h && returnNow(h, today); if (!h || now.state !== 'do') throw Error('One step a day, and only after a day with no symptoms.');
  return withHold(record, h, { back: [...(h.back || []), { step: now.step, date: today, ok: null }] });
}
// The next day: no symptoms during it or since moves on. Any symptom closes everything again, today or tomorrow, until they've been seen.
export function answerReturn(record, clear, today) {
  const h = headReturn(record, today), last = h?.back?.at(-1); if (!last || last.ok !== null) return record;
  if (!clear) return { ...withHold(record, h, { clearedOn: null, returned: false, back: [], since: today }), plan: null };
  if (last.date >= today) throw Error('Answer this tomorrow. Symptoms can come on later.');
  const back = [...h.back.slice(0, -1), { ...last, ok: true }], all = back.length >= RETURN_STEPS.length, next = withHold(record, h, { back, returned: all });
  return all && next.answers ? { ...next, answers: { ...next.answers, headBack: true } } : next;
}
export const canClear = (hold, today) => !!hold && daysBetween(hold.from, today) >= HEAD_DAYS;
// Cleared by a doctor or physio, on a date from the knock to today, and not before 21 days are up.
export function clearHead(record, clearedOn, today) {
  const h = headHold(record, today); if (!h) return record;
  if (!canClear(h, today)) throw Error(HEAD_STOP);
  if (!validDate(clearedOn) || clearedOn < (h.since || h.from) || clearedOn > today) throw Error('Add the date a doctor or physio cleared you.');
  // Nobody goes back to where they left off: the old plan closes, what was done stays, and training starts again from week 1.
  return { ...record, holds: record.holds.map((x) => (x === h ? { ...x, clearedOn, returned: false, back: [] } : x)), plan: null, screenedOn: null, ...(record.answers ? { answers: { ...record.answers, headKnock: h.from, headClearedOn: clearedOn, headBack: false } } : {}) };
}

/* ---------------- reading a saved record ---------------- */
const validBlockList = (xs) => Array.isArray(xs) && xs.every(b => obj(b) && typeof b.name === 'string' && typeof b.target === 'string');
const entryValid = (e) => obj(e) && typeof e.done === 'boolean' && (e.effort === null || (Number.isInteger(e.effort) && e.effort >= 1 && e.effort <= 10)) && typeof e.pain === 'boolean' &&
  (e.reported === undefined || (['all','partial','none'].includes(e.reported) && e.done === (e.reported === 'all') && e.minutes === null && Number.isInteger(e.plannedMinutes) && e.plannedMinutes >= 0 && validBlockList(e.planned) && validBlockList(e.did) && (e.reported === 'none' ? !e.did.length : e.reported === 'all' ? e.did.length === e.planned.length && e.did.length > 0 : e.did.length > 0 && e.did.length <= e.planned.length)));
// New weekly run overrides are complete pairs, never partial data that could silently lose a hard run.
const weekRunsValid = (w) => {
  if (w.ownRuns === undefined && w.ownRunEffort === undefined) return true; // existing records use the usual week
  const runs = w.ownRuns, effort = w.ownRunEffort;
  return obj(runs) && obj(effort) && Object.keys(runs).length === WEEKDAYS.length && Object.keys(effort).length === WEEKDAYS.length &&
    WEEKDAYS.every((d) => Number.isInteger(runs[d]) && (runs[d] === 0 || runs[d] >= 10 && runs[d] <= 120) &&
      (runs[d] ? ['easy', 'moderate', 'hard', 'unsure'].includes(effort[d]) : effort[d] === 'none'));
};
const planValid = (p) => obj(p) && Array.isArray(p.weeks) && p.weeks.every((w) => obj(w) && weekRunsValid(w)) && Array.isArray(p.notes) && validDate(p.start) && (p.availableFrom === undefined || (validDate(p.availableFrom) && p.availableFrom >= p.start && p.availableFrom <= addDays(p.start,6) && p.weeks[0]?.sessions.every(s=>s.date>=p.availableFrom)));
// Anything that doesn't make sense is refused rather than guessed at. A record from before holds and history is brought up to date,
// with nothing in it changed or dropped.
export function readYouth(text) {
  if (text == null || text === '' || text === 'null') return emptyYouth();
  let r = JSON.parse(text);
  const bad = () => { throw Error('This training record can’t be read. Nothing has been changed.'); };
  if (!obj(r) || ![1, 2].includes(r.schema) || !obj(r.log) || !obj(r.practices) || !(r.screenedOn === null || validDate(r.screenedOn)) || !(r.askHead === undefined || r.askHead === true) || !(r.dayCheck === undefined || (obj(r.dayCheck) && validDate(r.dayCheck.date) && [null, 'ill', 'pain'].includes(r.dayCheck.stop)))) bad();
  if (r.answers) cleanIntake(r.answers);
  if (r.plan && !planValid(r.plan)) throw Error('This plan can’t be read. Nothing has been changed.');
  if (r.schema === 1) {
    const k = r.answers?.headKnock, knock = validDate(k) ? [{ kind: 'head', from: k, clearedOn: validDate(r.answers.headClearedOn) && r.answers.headClearedOn >= k ? r.answers.headClearedOn : null, returned: false, back: [] }] : [];
    r = { ...r, schema: 2, holds: knock, plans: r.plan ? [{ id: r.plan.id || 'y' + r.plan.start, start: r.plan.start, madeOn: r.screenedOn }] : [], planNo: r.plan ? 1 : 0 };
  }
  if (!Array.isArray(r.holds) || !r.holds.every(holdValid) || !holdsAgree(r.holds) || !Array.isArray(r.plans) || !r.plans.every((p) => obj(p) && typeof p.id === 'string' && validDate(p.start)) || !Number.isInteger(r.planNo) || r.planNo < 0) bad();
  if (!Object.values(r.log).every(entryValid) || !Object.values(r.practices).every((l) => Array.isArray(l) && l.every((x) => obj(x) && validDate(x.date) && typeof x.good === 'boolean'))) bad();
  return r;
}

/* ---------------- backups ---------------- */
// The record as it goes into a backup, checked. Null when there's nothing to keep.
export function youthBackup(text) { const r = readYouth(text); return r.askHead || r.answers || r.plan || r.holds.length || Object.keys(r.log).length || Object.keys(r.practices).length ? r : null; }
// What a restored backup leaves on the phone. An older backup, or one with no record in it, can't lift a head-knock hold that's on now.
export function restoredYouth(currentText, incoming, today) {
  // If the one on the phone can't be read, nobody knows what it was holding: the backup comes in, and the athlete has to answer first.
  let now = emptyYouth(); try { now = readYouth(currentText); } catch { now = { ...emptyYouth(), askHead: true }; }
  const next = incoming ? readYouth(JSON.stringify(incoming)) : emptyYouth(), on = live(now).filter((h) => !finished(h, today));
  // The same knock in both: one that's still on here stays exactly as it is here. One that's finished here stays finished, unless the
  // backup has something later about it.
  const theirs = next.holds.filter((h) => { const mine = now.holds.find((x) => x.from === h.from); return !mine || (finished(mine, today) && h.over === undefined && !finished(h, today) && latest(h) >= latest(mine)); });
  next.holds = [...theirs, ...now.holds.filter((h) => !theirs.some((x) => x.from === h.from) && (incoming || on.length))];
  next.holds = next.holds.map((h) => (h.over !== undefined && !next.holds.some((x) => x.from === h.over) ? (({ over, ...r }) => r)(h) : h));
  if (now.askHead) next.askHead = true;
  // A plan from before the knock never comes back into use behind it.
  const shut = headHold(next, today) || headReturn(next, today);
  if (shut && next.plan) { next.plan = null; next.screenedOn = null; }
  if (shut && next.answers) next.answers = { ...next.answers, headKnock: shut.from, headClearedOn: shut.clearedOn, headBack: false };
  // Finished here, but the backup was made half way back: the answers say so too, so a new plan isn't refused.
  const over = !shut && next.holds.find((h) => finished(h, today) && h.from === next.answers?.headKnock);
  if (over) next.answers = { ...next.answers, headClearedOn: over.clearedOn, headBack: true };
  if (now.dayCheck?.date === today && now.dayCheck.stop) next.dayCheck = now.dayCheck;
  return incoming || on.length || now.askHead ? next : null;
}

/* ---------------- the day's health check ---------------- */
// Illness or pain closes the whole day, learning as well as the session. It's kept, so closing the app doesn't clear it, and the next
// day asks again. Practice needs today's check answered: no answer is not an all-clear.
export const DAY_STOP = 'Not today. Answer today’s health questions first, and if you’re ill or in pain, rest.';
export const dayStopped = (record, today) => (record?.dayCheck?.date === today ? record.dayCheck.stop : null);
export const stopDay = (record, today, why) => (dayStopped(record, today) ? record : { ...record, dayCheck: { date: today, stop: why } });
export const okDay = (record, today) => (record?.dayCheck?.date === today ? record : { ...record, dayCheck: { date: today, stop: null } });
export const learningOpen = (record, today) => !headClosed(record, today) && record?.dayCheck?.date === today && record.dayCheck.stop === null;

/* ---------------- making and keeping a plan ---------------- */
// The only way a plan is made in the app: every stop clear, every rule checked, or no plan. With the saved record, its head-knock
// hold stops a new plan too, whatever the new answers say.
// The current week previews only dates that remain; a fully elapsed first week falls forward.
// The whole weekly plan is created first, so nothing is compressed into fewer days.
export function previewYouthPlan(raw, today, {id} = {}) {
  const monday=mondayOf(today), whole=createYouthPlan(raw,monday,{id});
  const first=whole.weeks[0];
  // An already-full week can legitimately produce no programme at all. Keep the builder’s exact explanation.
  if(!first)return whole;
  const sessions=first.sessions.filter(s=>s.date>=today);
  if(!sessions.length) return createYouthPlan(raw,addDays(monday,7),{id});
  const partial={...whole,availableFrom:today,weeks:[{...first,...totals(first,sessions),off:first.off.filter(d=>addDays(monday,WEEKDAYS.indexOf(d))>=today)},...whole.weeks.slice(1)]};
  // Never use a shortened first week if the verified resulting plan does not pass.
  return checkYouthPlan(partial,partial.profile).length ? createYouthPlan(raw,addDays(monday,7),{id}) : partial;
}
export function makePlan(raw, start, today, record = null, currentWeek = false) {
  const stops = youthStops(raw, today), hold = headClosed(record, today);
  if (hold && !stops.some((s) => s.id === 'head')) stops.unshift({ id: 'head', text: headReturn(record, today) ? HEAD_BACK : HEAD_STOP });
  if (stops.length) return { plan: null, stops };
  const id = 'yp' + ((record?.planNo || 0) + 1), plan = currentWeek ? previewYouthPlan(raw,today,{id}) : createYouthPlan(raw, start, { id }), faults = checkYouthPlan(plan, plan.profile);
  if (faults.length) return { plan: null, stops: [{ id: 'check', text: 'The safety check stopped this plan. Change your days or times and try again.' }], faults };
  return { plan: { ...plan, version: YOUTH_PLAN_VERSION }, stops: [] };
}
export function savedYouth(record, raw, plan, today) {
  const next = { ...record, answers: keptAnswers(raw), plan, screenedOn: today, planNo: (record.planNo || 0) + 1, plans: [...(record.plans || []), { id: plan.id, start: plan.start, madeOn: today }] };
  // A knock given in the questions is a hold like any other.
  const k = raw?.headKnock; if (validDate(k) && !(record.holds || []).some((h) => h.from === k)) next.holds = [...(record.holds || []), { kind: 'head', from: k, clearedOn: validDate(raw.headClearedOn) && raw.headClearedOn >= k ? raw.headClearedOn : null, returned: raw.headBack === true && validDate(raw.headClearedOn) && raw.headClearedOn >= k, back: [], ...(raw.headBack === true && validDate(raw.headClearedOn) && raw.headClearedOn >= k ? { elsewhere: today } : {}) }];
  return next;
}
// What was done, with what the session was on the day: a later plan, a later week or a restored backup reads it as it happened.
export function logSession(record, session, entry) {
  const s = typeof session === 'string' ? (record.plan?.weeks || []).flatMap((w) => w.sessions).find((x) => x.id === session) || { id: session } : session;
  if (record.log[s.id]?.done && !entry.replace) return record;                  // a finished session is never written over
  if (entry.done && validDate(s.date) && headClosed(record, s.date)) throw Error(HEAD_STOP);
  if (entry.done && dayStopped(record, s.date)) throw Error(DAY_STOP);
  if (entry.done && record.plan && validDate(s.date) && youthStops({ ...record.answers, screenedOn: record.screenedOn }, s.date).length) throw Error(DAY_STOP);
  const { replace, reportedBlocks, whole, ...rest } = entry;
  const was = s.title ? { date: s.date, title: s.title, minutes: s.minutes, stress: s.stress, did: (s.blocks || []).map((b) => ({ name: b.name, target: b.target })) } : {};
  if(reportedBlocks !== undefined){
    const blocks=s.blocks||[], seen=new Set();
    if(!Array.isArray(reportedBlocks)||!s.title||typeof whole!=='boolean'||(whole&&reportedBlocks.length))throw Error('Check what you completed.');
    const actual=whole?was.did:reportedBlocks.map(({index,name,target})=>{
      const b=blocks[index];if(!Number.isInteger(index)||!b||seen.has(index)||target!==b.target||![b.name,...(b.swaps||[]).map(x=>x.name)].includes(name))throw Error('Check what you completed.');
      seen.add(index);return {name,target};
    });
    if(entry.done!==((whole||actual.length===blocks.length)&&blocks.length>0&&!entry.pain))throw Error('Check what you completed.');
    Object.assign(was,{plannedMinutes:s.minutes,planned:was.did,minutes:null,did:actual,reported:entry.done?'all':actual.length?'partial':'none'});
    if(rest.check&&!actual.some(b=>blocks.some(x=>x.check&&[x.name,...(x.swaps||[]).map(y=>y.name)].includes(b.name))))delete rest.check;
  }
  const next = { ...record, log: { ...record.log, [s.id]: { ...was, ...rest } } };
  return entry.pain && validDate(s.date) ? stopDay(next, s.date, 'pain') : next;      // pain in a session closes learning for the day too
}
export function logPractice(record, move, entry) {
  if (headClosed(record, entry.date)) throw Error(HEAD_STOP);
  if (!learningOpen(record, entry.date)) throw Error(DAY_STOP);
  if (record.plan && youthStops({ ...record.answers, screenedOn: record.screenedOn }, entry.date).length) throw Error(DAY_STOP);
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
  const past = plan.weeks.flatMap((w) => w.sessions).filter((s) => s.date < today), done = Object.values(record.log).filter((e) => trainedForProgress(e) && validDate(e.date)).map((e) => e.date).concat(past.filter((s) => trainedForProgress(record.log[s.id])).map((s) => s.date));
  const last = done.filter((d) => d < today).sort().at(-1) || '', from = last > (plan.availableFrom||plan.start) ? last : (plan.availableFrom||plan.start), missed = past.filter((s) => s.date > last && !trainedForProgress(record.log[s.id]));
  return missed.length >= 2 && daysBetween(from, today) >= GAP_DAYS && today <= addDays(plan.start, plan.weeks.length * 7 - 1);
}

/* ---------------- the week that's coming ---------------- */
// A week's own totals, worked out from the sessions really in it.
const totals = (w, sessions) => ({ sessions, addedMinutes: sessions.reduce((n, s) => n + s.minutes, 0), km: w.km == null ? null : Math.round(sessions.flatMap((s) => s.blocks).reduce((k, b) => k + (b.run ? b.km || 0 : 0), 0) * 10) / 10 });
// Old saved weeks have no run override. They use the usual schedule, not a blank week.
export function effectiveWeekDays(record, week) {
  const a = record.answers;
  return {
    combat: week?.combat || a.combat,
    ownRuns: Object.fromEntries(WEEKDAYS.map((d) => [d, (week?.ownRuns || a.ownRuns)?.[d] || 0])),
    ownRunEffort: Object.fromEntries(WEEKDAYS.map((d) => {
      const minutes = (week?.ownRuns || a.ownRuns)?.[d] || 0;
      return [d, minutes ? (week?.ownRunEffort || a.ownRunEffort)?.[d] || 'unsure' : 'none'];
    }))
  };
}
const offFor = (days, sessions) => WEEKDAYS.filter((d) => days.combat[d].effort === 'none' && !days.ownRuns[d] && !sessions.some((s) => s.day === d));
function madeWeek(record, week, days, held) {
  const plan = record.plan, made = createYouthPlan({ ...record.answers, ...days, oneWeek: true }, plan.start, { id: plan.id, held }).weeks[week.week - 1];
  return made || { ...week, ...totals(week, []), off: offFor(days, []) }; // no additions when the week is full
}
// A repeated week changes the progression of later weeks, retaining any already-entered weekly schedules.
function remakeFrom(record, weekNo, { held }) {
  const plan = record.plan, whole = createYouthPlan({ ...record.answers }, plan.start, { id: plan.id, held });
  const weeks = plan.weeks.map((w) => {
    if (w.week < weekNo) return w;
    if (!w.combat && !w.ownRuns) return whole.weeks[w.week - 1];
    const days = effectiveWeekDays(record, w);
    return { ...madeWeek(record, w, days, held), ...(w.combat ? { combat: days.combat } : {}), ...(w.ownRuns ? { ownRuns: days.ownRuns, ownRunEffort: days.ownRunEffort } : {}) };
  });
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
export function setWeekDays(record, weekNo, combat, today, runs = {}) {
  if (headClosed(record, today)) throw Error(HEAD_STOP);
  const plan = record.plan, week = plan?.weeks[weekNo - 1]; if (!week) return { record, say: 'That week isn’t in your plan.' };
  if (!validDate(today) || today < week.monday || today > addDays(week.monday, 6)) throw Error('Change only the current week.');
  const current = effectiveWeekDays(record, week), map = Object.fromEntries(WEEKDAYS.map((d) => [d, combat[d] || { effort: 'none', minutes: 0 }]));
  // Use the existing validated intake rules, including uncertain run effort counting as hard.
  const checked = cleanIntake({ ...record.answers, combat: map, ownRuns: runs.ownRuns ?? current.ownRuns, ownRunEffort: runs.ownRunEffort ?? current.ownRunEffort, oneWeek: true });
  const days = { combat: checked.combat, ownRuns: checked.ownRuns, ownRunEffort: checked.ownRunEffort };
  const made = madeWeek(record, week, days, plan.held || []), kept = week.sessions.filter((s) => record.log[s.id] || s.date < today);
  const at = 'week ' + weekNo;
  // Only this week is replaced; all other weeks, previous sessions, logs and holds stay as they were.
  const candidate = (sessions) => {
    const w = { ...made, ...days, settled: week.settled, ...totals(made, sessions), off: offFor(days, sessions).filter(d=>weekNo!==1||!plan.availableFrom||addDays(week.monday,WEEKDAYS.indexOf(d))>=plan.availableFrom) };
    return { ...plan, weeks: plan.weeks.map((x) => (x.week === weekNo ? w : x)) };
  };
  const safe = (next) => !checkYouthPlan(next, next.profile).some((f) =>
    (f.where === at || f.where.startsWith(at + ' ') || f.where === 'plan' || f.where === 'notes') &&
    !kept.some((s) => f.where === at + ' ' + s.day));
  const earliest = weekNo===1 && plan.availableFrom && plan.availableFrom>today ? plan.availableFrom : today;
  let fresh = made.sessions.filter((s) => s.date >= earliest && !kept.some((k) => k.day === s.day));
  // Drop new work until the actual combined schedule passes. Historical work is not erased or rewritten even if it conflicts.
  for (;;) {
    const all = [...kept, ...fresh].sort((a, b) => a.date.localeCompare(b.date)), next = candidate(all);
    if (safe(next) || !fresh.length) return { record: { ...record, plan: next }, say: fresh.length ? 'The rest of this week is set round your new days.' : 'Nothing more fits safely this week. That’s fine: what you already do is the training.' };
    const order = { hard: 0, medium: 1, easy: 2 }, drop = [...fresh].sort((a, b) => order[a.stress] - order[b.stress])[0]; fresh = fresh.filter((s) => s !== drop);
  }
}

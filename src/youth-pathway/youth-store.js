// YOUTH PATHWAY — what is kept, and what isn't. One record on the phone: the answers the plan needs, the plan, what was done, and
// how each new exercise is going. The health answers are never kept, only the date they were all clear. No weight, height or food.
import { createYouthPlan, YOUTH_PLAN_VERSION } from './youth-plan.js';
import { checkYouthPlan } from './youth-check.js';
import { cleanIntake, youthStops, validDate } from './youth-intake.js';

export const YOUTH_KEY = 'o8s-youth-pathway';
export const emptyYouth = () => ({ schema: 1, answers: null, plan: null, log: {}, practices: {}, screenedOn: null });
const obj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const KEEP = ['age', 'coachAgrees', 'parentKnows', 'headKnock', 'headClearedOn', 'clearedOn', 'combat', 'fight', 'run', 'extra', 'split', 'supervised', 'space', 'route', 'kit', 'kitConfirmed', 'moves', 'pushups', 'pullups', 'focus'];
export const keptAnswers = (raw) => Object.fromEntries(KEEP.filter((k) => raw?.[k] !== undefined).map((k) => [k, raw[k]]));

// A saved record, read back. Anything that doesn't make sense is refused rather than guessed at.
export function readYouth(text) {
  if (text == null || text === '' || text === 'null') return emptyYouth();
  const r = JSON.parse(text);
  if (!obj(r) || r.schema !== 1 || !obj(r.log) || !obj(r.practices) || !(r.screenedOn === null || validDate(r.screenedOn))) throw Error('This training record can’t be read. Nothing has been changed.');
  if (r.answers) cleanIntake(r.answers);
  if (r.plan && !(obj(r.plan) && Array.isArray(r.plan.weeks) && Array.isArray(r.plan.notes) && validDate(r.plan.start))) throw Error('This plan can’t be read. Nothing has been changed.');
  return r;
}
// The only way a plan is made in the app: every stop clear, every rule checked, or no plan.
export function makePlan(raw, start, today) {
  const stops = youthStops(raw, today); if (stops.length) return { plan: null, stops };
  const plan = createYouthPlan(raw, start), faults = checkYouthPlan(plan, plan.profile);
  if (faults.length) return { plan: null, stops: [{ id: 'check', text: 'The safety check stopped this plan. Change your days or times and try again.' }], faults };
  return { plan: { ...plan, version: YOUTH_PLAN_VERSION }, stops: [] };
}
export const savedYouth = (record, raw, plan, today) => ({ ...record, answers: keptAnswers(raw), plan, screenedOn: today });
export const logSession = (record, id, entry) => ({ ...record, log: { ...record.log, [id]: entry } });
export function logPractice(record, move, entry) {
  const list = (record.practices[move] || []).filter((x) => x.date !== entry.date);     // one a day counts; the last answer stands
  return { ...record, practices: { ...record.practices, [move]: [...list, entry] } };
}

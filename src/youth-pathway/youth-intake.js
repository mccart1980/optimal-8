// YOUTH PATHWAY — the questions, and what stops a plan being made.
//
// For fighters of 16 and 17 with a combat coach. It never opens the adult
// builder, and the adult builder still refuses anyone under 18. Under 16 stays
// closed until a youth specialist has reviewed a version for them.
//
// It asks for no weight, height, body shape, calories or target weight, and
// has nowhere to put them.
import { WEEKDAYS, KIT, MOVES, COMFORT, movesFor } from './youth-kit.js';

export const YOUTH_AGES = Object.freeze([16, 17]);
export const isYouthAge = (age) => YOUTH_AGES.includes(age);

// A yes to any of these stops the plan. `clear`: a professional's all-clear can reopen it.
export const HEALTH = Object.freeze([
  { id: 'heart', clear: true, ask: 'Has a doctor told you to limit exercise, or have you ever had chest pain, fainted, or felt your heart race or skip during exercise? Has anyone in your family died suddenly under 40?' },
  { id: 'condition', clear: true, ask: 'Do you have asthma, epilepsy, diabetes or another condition, or take medicine, that your coach needs to plan around?' },
  { id: 'pain', clear: false, ask: 'Do you have any pain now that changes how you move, or a bone, joint, heel, shin or knee pain that comes back when you train?' },
  { id: 'bone', clear: true, ask: 'Have you had a stress fracture, or an operation, in the last 12 months?' },
  { id: 'fuel', clear: true, ask: 'Have you been unusually tired for weeks, lost weight without meaning to, been skipping meals to make a weight, or (if it applies to you) had periods stop, become irregular, or not start by 16?' },
]);
export const SCREEN_DAYS = 98;   // a plan is made up to a week before it starts, and runs twelve
export const EFFORTS = Object.freeze({ easy: 'Easy: skills, light pads', moderate: 'Medium: steady hard work, some breathing', hard: 'Hard: sparring, or flat-out rounds' });
export const FOCUS = Object.freeze({ engine: 'Lasting the pace', upper: 'Upper-body strength', all: 'A bit of everything' });
export const EXTRA_MINUTES = Object.freeze([0, 20, 30, 45, 60]);
export const FELT = Object.freeze({ easy: 'Easy: I could chat', steady: 'Steady: short sentences', hard: 'Hard: a few words at most' });

const int = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;
const num = (x, lo, hi) => typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi;
export const validDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + 'T12:00:00Z')) && new Date(s + 'T12:00:00Z').toISOString().slice(0, 10) === s;
export const addDays = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const daysBetween = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000);
export const mondayOf = (d) => addDays(d, -((new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7));

export const EMPTY_INTAKE = Object.freeze({
  age: null, coachAgrees: false, parentKnows: false, health: {}, clearedOn: null, headKnock: null, headClearedOn: null,
  combat: Object.fromEntries(WEEKDAYS.map((d) => [d, { effort: 'none', minutes: 0 }])),
  fight: { rounds: null, roundSeconds: null, restSeconds: null, date: null },
  run: { known: null, km: null, minutes: null, felt: null, perWeek: null, weekKm: null, longestKm: null, weeks: null },
  extra: Object.fromEntries(WEEKDAYS.map((d) => [d, 0])), split: null, supervised: [], space: null, route: null, kit: [], kitConfirmed: false, moves: {}, pushups: null, pullups: null, focus: 'engine',
});

// Everything the builder needs, checked. Throws one plain sentence about the first thing that isn't right.
export function cleanIntake(raw) {
  const need = (ok, say) => { if (!ok) throw Error(say); };
  need(raw && typeof raw === 'object', 'Answer the questions first.');
  need(isYouthAge(raw.age), 'This pathway is for fighters aged 16 and 17.');
  const combat = {};
  for (const d of WEEKDAYS) {
    const c = raw.combat?.[d] || { effort: 'none', minutes: 0 };
    need(c.effort === 'none' || EFFORTS[c.effort], 'Say how hard each combat session is.');
    need(c.effort === 'none' ? !c.minutes : int(c.minutes, 15, 240), 'Say how long each combat session lasts, in minutes.');
    combat[d] = { effort: c.effort, minutes: c.effort === 'none' ? 0 : c.minutes };
  }
  need(WEEKDAYS.some((d) => combat[d].effort !== 'none'), 'Add the days you train with your coach. This pathway is built around that training.');
  const f = raw.fight || {};
  need(int(f.rounds, 1, 5) && int(f.roundSeconds, 60, 180) && int(f.restSeconds, 30, 120), 'Add how many rounds you fight, how long they are, and the rest between them.');
  need(f.date == null || validDate(f.date), 'Check the date of the fight.');
  const extra = {}; for (const d of WEEKDAYS) { extra[d] = raw.extra?.[d] ?? 0; need(EXTRA_MINUTES.includes(extra[d]), 'Choose the time you have on each day.'); }
  need(raw.kitConfirmed === true && Array.isArray(raw.kit) && raw.kit.every((k) => KIT[k]) && new Set(raw.kit).size === raw.kit.length, 'Confirm the kit you can really use. None is a fine answer.');
  need(raw.space === 'small' || raw.space === 'room', 'Say how much space you have.');
  need(typeof raw.route === 'boolean', 'Say whether you have a safe place to run.');
  need(typeof raw.split === 'boolean', 'Say whether you can train in the morning on a day you have combat training later.');
  const moves = {}; for (const m of movesFor(raw.kit)) { moves[m] = raw.moves?.[m]; need(COMFORT[moves[m]], 'Say how you feel about: ' + MOVES[m].name.toLowerCase() + '.'); }
  const supervised = WEEKDAYS.filter((d) => (raw.supervised || []).includes(d));
  need(int(raw.pushups ?? 0, 0, 100) && int(raw.pullups ?? 0, 0, 50), 'Check your push-up and pull-up numbers.');
  const r = raw.run || {}; let run = { known: false };
  if (moves.running === 'yes' && r.known === true) {
    need(num(r.km, 1, 15) && num(r.minutes, 4, 120) && FELT[r.felt], 'Add one recent run: how far, how long, and how it felt.');
    const pace = r.minutes * 60 / r.km; need(pace >= 210 && pace <= 720, 'Check that run: the distance and time don’t fit together.');
    need(int(r.perWeek, 1, 7) && num(r.weekKm, 1, 60) && num(r.longestKm, 1, 20) && int(r.weeks, 0, 52), 'Add how often you run, how far in a week, your longest run, and for how many weeks.');
    need(r.longestKm <= r.weekKm && r.km <= r.weekKm, 'Your weekly distance should be at least as far as your longest run.');
    run = { known: true, km: r.km, minutes: r.minutes, felt: r.felt, perWeek: r.perWeek, weekKm: r.weekKm, longestKm: r.longestKm, weeks: r.weeks };
  }
  need(FOCUS[raw.focus], 'Choose what you want most help with.');
  return { age: raw.age, coachAgrees: raw.coachAgrees === true, parentKnows: raw.parentKnows === true, combat, fight: { rounds: f.rounds, roundSeconds: f.roundSeconds, restSeconds: f.restSeconds, date: f.date || null }, run, extra, split: raw.split, supervised, space: raw.space, route: raw.route, kit: [...raw.kit], moves, pushups: raw.pushups ?? 0, pullups: raw.pullups ?? 0, focus: raw.focus };
}

// Every reason a plan can't open today, in plain words. An empty list means it can.
export function youthStops(raw, today) {
  const out = [], stop = (id, text) => out.push({ id, text });
  if (!isYouthAge(raw?.age)) { stop('age', Number.isInteger(raw?.age) && raw.age >= 18 ? 'You’re 18 or over, so use the adult programmes.' : 'This pathway is for fighters aged 16 and 17. For anyone younger, training stays with your coach for now.'); return out; }
  // Only the date of an all-clear set of answers is kept with the plan, never the answers. Asked again with every new plan.
  const screened = validDate(raw.screenedOn) && daysBetween(raw.screenedOn, today) >= 0 && daysBetween(raw.screenedOn, today) < SCREEN_DAYS;
  if (!screened && HEALTH.some((q) => !['yes', 'no'].includes(raw.health?.[q.id]))) stop('health', 'Answer every health question first.');
  const yes = HEALTH.filter((q) => raw.health?.[q.id] === 'yes');
  if (yes.some((q) => !q.clear)) stop('pain', 'Pain comes first. See a physio or your GP, and start when training is pain-free. Tell your coach and a parent or carer.');
  if (yes.some((q) => q.clear) && !(validDate(raw.clearedOn) && daysBetween(raw.clearedOn, today) >= 0 && daysBetween(raw.clearedOn, today) < 180)) stop('clear', 'One of your answers needs a GP, or the doctor who knows you, to say this training is fine. Ask a parent or carer to help you book it. Your answers aren’t a diagnosis.');
  // Head knocks: UK grassroots guidance. No return to contact or competition before day 21, and 14 days free of symptoms first.
  if (raw.headKnock !== 'none' && !validDate(raw.headKnock)) stop('head', 'Say whether you’ve had a head knock or concussion in the last three months.');
  else if (raw.headKnock !== 'none') {
    const n = daysBetween(raw.headKnock, today), ok = validDate(raw.headClearedOn) && raw.headClearedOn >= raw.headKnock && raw.headClearedOn <= today;
    if (n < 0) stop('head', 'Check the date of the head knock.');
    else if (n < 21 || !ok) stop('head', 'After a head knock, this plan stays closed for at least 21 days and until a doctor or physio has cleared you. Follow the step-by-step return your GP or 111 gives you.');
  }
  if (raw.coachAgrees !== true) stop('coach', 'Show this to your combat coach first. They need to agree the extra training fits their plan.');
  if (raw.parentKnows !== true) stop('parent', 'A parent or carer needs to know about this plan and be happy with it.');
  return out;
}

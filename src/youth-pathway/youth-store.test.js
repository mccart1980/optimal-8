import { describe, it, expect } from 'vitest';
import { checkYouthPlan } from './youth-check.js';
import { createYouthPlan } from './youth-plan.js';
import { HEALTH, CHECK_PRESETS, checkSeconds, addDays, cleanIntake } from './youth-intake.js';
import { WEEKDAYS, movesFor } from './youth-kit.js';
import { todayFor, DAY_QUESTIONS, weekReview, trainedForProgress } from './youth-day.js';
import { readYouth, makePlan, previewYouthPlan, savedYouth, emptyYouth, logPractice, logSession, historyOf, longGap, headReturn, headClosed, returnNow, doReturnStep, answerReturn, answerHead, RETURN_STEPS, okDay, stopDay, learningOpen, headHold, holdHead, canClear, clearHead, settleWeek, weekNeedsDays, setWeekDays, youthBackup, restoredYouth } from './youth-store.js';
import { parseFighterBackup } from '../backup-check.js';

/* Every athlete here is made up. START is a Monday. */
const START = '2027-01-04', TODAY = '2026-12-30', days = (o = {}) => Object.fromEntries(WEEKDAYS.map((d) => [d, o[d] ? { effort: o[d][0], minutes: o[d][1] } : { effort: 'none', minutes: 0 }]));
const mins = (o = {}) => Object.fromEntries(WEEKDAYS.map((d) => [d, o[d] || 0]));
const athlete = (o = {}) => { const kit = o.kit || []; return { age: 16, sport: 'combat', coach: 'yes', schedule: 'fixed', coachAgrees: true, parentKnows: true, health: Object.fromEntries(HEALTH.map((q) => [q.id, 'no'])), headKnock: 'none', check: null, ownRuns: mins(),
  combat: days({ tue: ['hard', 90], thu: ['moderate', 60] }), fight: { rounds: 3, roundSeconds: 180, restSeconds: 60, date: null }, run: { known: true, km: 5, minutes: 30, felt: 'easy', perWeek: 3, weekKm: 14, longestKm: 6, weeks: 10 },
  extra: mins({ mon: 45, wed: 45, fri: 30, sun: 60 }), split: false, supervised: [], space: 'room', route: true, kit, kitConfirmed: true, moves: Object.fromEntries(movesFor(kit).map((m) => [m, 'yes'])), pushups: 12, pullups: 0, focus: 'all', ...o }; };
const noSport = (o = {}) => athlete({ sport: 'none', coach: 'no', coachAgrees: false, combat: days(), fight: { rounds: null, roundSeconds: null, restSeconds: null, date: null }, ...o });
const start = (o = {}, make = athlete) => { const a = make(o), r = makePlan(a, START, TODAY, emptyYouth()); if (!r.plan) throw Error(JSON.stringify(r)); return savedYouth(emptyYouth(), a, r.plan, TODAY); };
const all = (p) => p.weeks.flatMap((w) => w.sessions), blocks = (p) => all(p).flatMap((s) => s.blocks), again = (r) => readYouth(JSON.stringify(r)), good = (r) => expect(checkYouthPlan(r.plan, r.plan.profile)).toEqual([]);
const answered = (o = {}) => ({ ...Object.fromEntries(DAY_QUESTIONS.map((q) => [q.id, q.id === 'adult' ? 'yes' : 'no'])), ...o });

describe('a head knock', () => {
  it('is on tomorrow, after a restart, after a new plan, and for as long as nobody has cleared it', () => {
    const r = holdHead(start(), '2027-01-07');
    for (const d of ['2027-01-07', '2027-01-08', '2027-01-27', '2027-01-28', '2027-06-01']) expect([d, !!headHold(again(r), d)]).toEqual([d, true]);
    const a = athlete(), made = makePlan(a, '2027-01-11', '2027-01-08', again(r)); expect(made.plan).toBe(null); expect(made.stops[0].id).toBe('head');
    expect(makePlan(athlete({ headKnock: 'none' }), '2027-06-07', '2027-06-01', again(r)).plan).toBe(null); });
  it('closes learning as well as training, on any day', () => {
    const r = holdHead(start(), '2027-01-07'), s = all(r.plan)[0]; expect(() => logPractice(r, 'lunge', { date: '2027-01-09', good: true, adult: false })).toThrow(/doctor|physio/i);
    expect(todayFor(s, answered(), headHold(r, '2027-01-09')).state).toBe('hold'); expect(todayFor(s, answered({ head: 'yes' })).head).toBe(true); });
  it('needs 21 days and a clearance date, both; a clearance from before the knock is refused', () => {
    const r = holdHead(start(), '2027-01-07'), h = headHold(r, '2027-01-27'); expect(canClear(h, '2027-01-27')).toBe(false); expect(() => clearHead(r, '2027-01-26', '2027-01-27')).toThrow();
    expect(canClear(h, '2027-01-28')).toBe(true); expect(() => clearHead(r, '', '2027-01-28')).toThrow(/date/); expect(() => clearHead(r, '2027-01-06', '2027-01-28')).toThrow(); expect(() => clearHead(r, '2027-02-01', '2027-01-28')).toThrow();
    const ok = clearHead(r, '2027-01-28', '2027-01-28'); expect(headHold(again(ok), '2027-01-28')).toBe(null); expect(ok.plan).toBe(null); expect(ok.answers).toMatchObject({ headKnock: '2027-01-07', headClearedOn: '2027-01-28' }); expect(makePlan(athlete(), '2027-02-01', '2027-01-29', ok).plan).toBe(null); });
  it('a second knock starts again, and the first clearance doesn’t cover it', () => {
    const ok = clearHead(holdHead(start(), '2027-01-07'), '2027-01-28', '2027-01-28'), two = holdHead(ok, '2027-02-10'); expect(headHold(two, '2027-02-11')).toMatchObject({ from: '2027-02-10', clearedOn: null }); expect(two.holds).toHaveLength(2); expect(canClear(headHold(two, '2027-02-20'), '2027-02-20')).toBe(false); });
  it('given in the questions, it is kept as a hold; a phone with its date put back doesn’t lift it', () => {
    const r = emptyYouth(), held = holdHead(r, '2027-01-07'); expect(headHold(held, '2027-01-01')).not.toBe(null);
    const a = athlete({ headKnock: '2026-11-01', headClearedOn: '2026-12-01', headBack: true }), p = makePlan(a, START, TODAY, r); expect(p.plan).not.toBe(null); expect(savedYouth(r, a, p.plan, TODAY).holds).toEqual([{ kind: 'head', from: '2026-11-01', clearedOn: '2026-12-01', returned: true, back: [], elsewhere: TODAY }]); expect(makePlan({ ...a, headBack: null }, START, TODAY, r).plan).toBe(null); });
  it('after the clearance there are four steps, one a day, and only the last good one opens training and learning', () => {
    let r = clearHead(holdHead(start(), '2027-01-07'), '2027-01-28', '2027-01-28'), day = '2027-01-28'; const closed = (d) => { expect(!!headClosed(again(r), d)).toBe(true); expect(makePlan(athlete(), '2027-02-08', d, again(r)).plan).toBe(null); expect(learningOpen(okDay(r, d), d)).toBe(false); };
    for (let i = 0; i < RETURN_STEPS.length; i++) { closed(day); expect(returnNow(headReturn(r, day), day)).toEqual({ step: i + 1, state: 'do' }); r = again(doReturnStep(r, day)); expect(() => doReturnStep(r, day)).toThrow(); expect(() => answerReturn(r, true, day)).toThrow(/tomorrow/); closed(day); day = addDays(day, 1); expect(() => doReturnStep(r, day)).toThrow(); r = again(answerReturn(r, true, day)); }
    expect(headClosed(r, day)).toBe(null); expect(r.answers.headBack).toBe(true); expect(makePlan({ ...athlete(), headKnock: r.answers.headKnock, headClearedOn: r.answers.headClearedOn, headBack: r.answers.headBack }, '2027-02-08', day, r).plan).not.toBe(null); });
  it('a symptom on the way back closes everything again, and an old clearance won’t do', () => {
    let r = doReturnStep(clearHead(holdHead(start(), '2027-01-07'), '2027-01-28', '2027-01-28'), '2027-01-28'); r = again(answerReturn(r, false, '2027-01-29')); expect(headHold(r, '2027-01-30')).toMatchObject({ clearedOn: null, since: '2027-01-29', back: [] }); expect(() => clearHead(r, '2027-01-28', '2027-01-30')).toThrow(); expect(headReturn(clearHead(r, '2027-01-30', '2027-01-30'), '2027-01-30')).not.toBe(null); });
  it('an existing hold comes through a reset, an older backup, and a backup that says it’s finished; a plan never comes back in behind it', () => {
    const d = '2027-01-08', held = holdHead(start(), '2027-01-07'), text = JSON.stringify(held), done = (o = {}) => ({ kind: 'head', from: '2027-01-07', clearedOn: '2027-01-28', returned: true, back: RETURN_STEPS.map((x, i) => ({ step: i + 1, date: addDays('2027-01-28', i), ok: true })), ...o });
    expect(headHold(again(restoredYouth(text, null, d)), d)).toMatchObject({ from: '2027-01-07', clearedOn: null });
    for (const incoming of [start(), { ...start(), holds: [done()] }, { ...start(), holds: [done({ back: [], elsewhere: '2027-02-01' })] }]) { const r = again(restoredYouth(text, incoming, '2027-02-20')); expect(headHold(r, '2027-02-20')).toMatchObject({ from: '2027-01-07', clearedOn: null }); expect(r.plan).toBe(null); }
    const back = clearHead(held, '2027-01-28', '2027-01-28'), mid = again(restoredYouth(JSON.stringify(doReturnStep(back, '2027-01-28')), start(), '2027-01-29')); expect(headReturn(mid, '2027-01-29')).toMatchObject({ back: [{ step: 1, date: '2027-01-28', ok: null }] }); expect(mid.plan).toBe(null); });
  it('one that’s finished here isn’t started again by an older backup', () => { let r = clearHead(holdHead(start(), '2027-01-07'), '2027-01-28', '2027-01-28'), day = '2027-01-28'; const old = JSON.parse(JSON.stringify(r)); for (let i = 0; i < 4; i++) { r = doReturnStep(r, day); day = addDays(day, 1); r = answerReturn(r, true, day); }
    const got = again(restoredYouth(JSON.stringify(r), old, day)); expect(headClosed(got, day)).toBe(null); expect(makePlan({ ...athlete(), headKnock: got.answers.headKnock, headClearedOn: got.answers.headClearedOn, headBack: got.answers.headBack }, '2027-02-08', day, got).plan).not.toBe(null); expect(headClosed(r, '2027-01-20')).not.toBe(null); expect(headClosed(r, addDays(day, -1))).not.toBe(null); });
  it('a hold that doesn’t add up is refused, whole', () => {
    const step = (i, date, ok = true) => ({ step: i, date, ok }), four = [1, 2, 3, 4].map((i) => step(i, addDays('2027-01-27', i))), h = (o) => ({ kind: 'head', from: '2027-01-07', clearedOn: '2027-01-28', returned: false, back: [], ...o }), ok = (o) => readYouth(JSON.stringify({ ...emptyYouth(), holds: [].concat(o) }));
    for (const good of [h(), h({ back: four, returned: true }), h({ returned: true, elsewhere: '2027-02-01' }), h({ clearedOn: '2027-01-15', back: [step(1, '2027-01-28', null)] }), h({ clearedOn: null })]) expect(() => ok(good)).not.toThrow();
    for (const bad of [h({ returned: true }), h({ returned: true, back: four.slice(0, 3) }), h({ back: four }), h({ back: four.map((x) => ({ ...x, date: '2027-01-28' })), returned: true }), h({ back: [step(1, '2027-01-20')] }), h({ clearedOn: '2027-02-02', back: four, returned: true }), h({ back: [...four.slice(0, 3), step(4, '2027-01-31', null)], returned: true }), h({ back: [step(2, '2027-01-28')] }), h({ clearedOn: null, returned: true }), h({ clearedOn: null, back: [step(1, '2027-01-28')] }), h({ clearedOn: '2027-01-01' }), h({ since: '2027-02-05' }), h({ returned: true, elsewhere: '2027-01-20' }), h({ returned: true, elsewhere: '2027-02-01', back: four }), h({ elsewhere: '2027-02-01' }), h({ returned: 'yes' }), h({ over: '2027-01-20' }), h({ cleared: true }), [h(), h()]]) expect(() => ok(bad)).toThrow(); });
  it('a knock can be saved with the day it happened, and only confirming the way back takes it off', () => { const r = holdHead(emptyYouth(), '2027-01-20', '2027-01-07'); expect(headHold(r, '2027-01-20').from).toBe('2027-01-07'); expect(() => holdHead(r, '2027-01-20', '2027-01-21')).toThrow(); expect(headHold(savedYouth(r, athlete(), start().plan, '2027-01-20'), '2027-01-20')).not.toBe(null); });
  it('a record that can’t be read opens nothing until the question is answered', () => {
    const r = restoredYouth('{broken', start(), '2027-01-08'); expect(r.askHead).toBe(true); expect(headClosed(again(r), '2027-01-08')).toEqual({ ask: true }); expect(makePlan(athlete(), START, TODAY, r).plan).toBe(null); expect(restoredYouth('{broken', null, '2027-01-08').askHead).toBe(true);
    expect(headClosed(answerHead(r, false, '2027-01-08'), '2027-01-08')).toBe(null); expect(headHold(answerHead(r, true, '2027-01-08'), '2027-06-01')).not.toBe(null); });
  it('a finished session can’t be logged while it’s on', () => { const r = holdHead(start(), '2027-01-04'); expect(() => logSession(r, all(r.plan)[1], { done: true, effort: 5, pain: false })).toThrow(); });
  it('an older backup, or one with no youth record, can’t lift it', () => {
    const before = start(), held = holdHead(before, '2027-01-07'); expect(headHold(restoredYouth(JSON.stringify(held), before, '2027-01-08'), '2027-01-08')).not.toBe(null); expect(headHold(restoredYouth(JSON.stringify(held), null, '2027-01-08'), '2027-01-08')).not.toBe(null);
    expect(restoredYouth(JSON.stringify(before), null, '2027-01-08')).toBe(null); expect(headHold(restoredYouth(null, held, '2027-01-08'), '2027-01-08')).not.toBe(null); });
});

describe('ill or in pain', () => {
  const practice = (r, d) => logPractice(r, 'lunge', { date: d, good: true, adult: false });
  it('practice needs today’s questions answered, and a yes closes it for the day, restart or not', () => { const r = start(), d = '2027-01-06'; expect(() => practice(r, d)).toThrow(/health questions/); expect(practice(okDay(r, d), d).practices.lunge).toHaveLength(1);
    for (const why of ['ill', 'pain']) { const off = again(stopDay(okDay(r, d), d, why)); expect(() => practice(off, d)).toThrow(); expect(okDay(off, d)).toBe(off); expect(todayFor(all(r.plan)[0], answered(), null, why).state).toBe('stop'); expect(() => practice(off, addDays(d, 1))).toThrow(); expect(practice(okDay(off, addDays(d, 1)), addDays(d, 1)).practices.lunge).toHaveLength(1); } });
  it('expired general health screening blocks both a completed workout and practice, even with a same-day all-clear',()=>{
    const before=start(),session=all(before.plan)[0],r=okDay({...before,screenedOn:'2026-08-01'},session.date);
    expect(()=>logSession(r,session,{done:true,effort:5,pain:false})).toThrow(/health questions/);
    expect(()=>practice(r,session.date)).toThrow(/health questions/);
  });
  it('pain at the end of a session closes learning too, and a stopped day can’t be logged as done', () => { const r = start(), s = all(r.plan)[0]; expect(learningOpen(logSession(okDay(r, s.date), s, { done: true, effort: 5, pain: true }), s.date)).toBe(false); expect(() => logSession(stopDay(r, s.date, 'ill'), s, { done: true, effort: 5, pain: false })).toThrow(); });
});

describe('what was done is never lost', () => {
  it('two plans never share a session name, and a new plan leaves the first one’s history as it was', () => {
    let r = start(); const s = all(r.plan)[0]; r = logSession(r, s, { done: true, effort: 5, pain: false }); const first = JSON.stringify(r.log[s.id]);
    const p2 = makePlan(athlete(), START, TODAY, r), r2 = savedYouth(r, athlete(), p2.plan, TODAY), names = new Set(all(r.plan).map((x) => x.id));
    expect(all(r2.plan).some((x) => names.has(x.id))).toBe(false); expect(JSON.stringify(r2.log[s.id])).toBe(first); expect(historyOf(r2)[0]).toMatchObject({ date: s.date, title: s.title, minutes: s.minutes, effort: 5 }); expect(r2.plans.map((p) => p.id)).toEqual(['yp1', 'yp2']); });
  it('a finished session isn’t written over', () => { let r = start(); const s = all(r.plan)[0]; r = logSession(r, s, { done: true, effort: 5, pain: false }); expect(logSession(r, s, { done: false, effort: null, pain: false })).toBe(r); });
  it('it goes into a backup, is checked on the way back, and comes back the same', () => {
    let r = start(); r = logSession(r, all(r.plan)[0], { done: true, effort: 5, pain: false }); r = holdHead(logPractice(okDay(r, '2027-01-05'), 'lunge', { date: '2027-01-05', good: true, adult: false }), '2027-01-07');
    const youth = youthBackup(JSON.stringify(r)), file = JSON.stringify({ st: {}, done: {}, log: {}, youth }), back = parseFighterBackup(file); const got = restoredYouth(null, back.youth, '2027-01-08'); for (const k of ['holds', 'log', 'practices', 'plans', 'planNo']) expect(got[k]).toEqual(r[k]);
    expect(youthBackup(null)).toBe(null); expect(() => parseFighterBackup(JSON.stringify({ st: {}, done: {}, log: {}, youth: { ...youth, holds: [{ kind: 'head', from: 'soon' }] } }))).toThrow(); });
  it('a record from before holds is brought up to date with nothing dropped', () => {
    const now = start(), old = { schema: 1, answers: { ...now.answers, headKnock: '2026-12-20', headClearedOn: null }, plan: now.plan, log: { a: { done: true, effort: 4, pain: false } }, practices: {}, screenedOn: TODAY };
    const r = readYouth(JSON.stringify(old)); expect(r.schema).toBe(2); expect(r.log).toEqual(old.log); expect(r.plan).toEqual(old.plan); expect(headHold(r, '2027-01-08')).toMatchObject({ from: '2026-12-20' }); });
  it('nonsense is refused', () => { for (const bad of [{ schema: 3 }, { ...emptyYouth(), holds: [{ kind: 'head', from: '2027-01-07', clearedOn: '2027-01-01' }] }, { ...emptyYouth(), log: { a: { done: 'yes' } } }]) expect(() => readYouth(JSON.stringify(bad))).toThrow(); });
});

describe('a hard week is done again', () => {
  const bad = (r, week) => r.plan.weeks[week - 1].sessions.reduce((x, s) => logSession(x, s, { done: true, effort: 9, pain: true }), r);
  it('by itself, on the first day of the next week, once; and what was done stays', () => {
    const r = bad(start(), 1), monday = r.plan.weeks[1].monday, was = JSON.stringify(r.plan.weeks[0]), next = settleWeek(r, monday);
    expect(next.plan.held).toEqual([2]); expect(next.plan.weeks[1]).toMatchObject({ stage: 1, settled: true }); expect(JSON.stringify(next.plan.weeks[0])).toBe(was); good(next); expect(settleWeek(next, addDays(monday, 1))).toBe(next);
    const lift = (p, w) => p.weeks[w].km || 0; expect(lift(next.plan, 1)).toBeLessThanOrEqual(lift(next.plan, 0) + .01); expect(new Set(all(next.plan).map((s) => s.id)).size).toBe(all(next.plan).length); });
  it('week after week, for twelve weeks, and it still passes every rule', () => { let r = start(); for (let w = 1; w < 12; w++) { r = settleWeek(bad(r, w), r.plan.weeks[w].monday); good(r); } expect(r.plan.weeks[11].stage).toBeLessThan(6); });
  it('two weeks away from it closes the plan; one missed week, or a plan not started, doesn’t', () => { let r = start(); const s = all(r.plan); expect(longGap(r, START)).toBe(false); expect(longGap(r, addDays(START, 9))).toBe(false); expect(longGap(r, addDays(START, 14))).toBe(true);
    r = logSession(r, s[0], { done: true, effort: 5, pain: false }); expect(longGap(r, addDays(START, 13))).toBe(false); expect(longGap(r, addDays(START, 20))).toBe(true); expect(longGap(r, addDays(START, 90))).toBe(false); });
  it('a good week moves on', () => { let r = start(); for (const s of r.plan.weeks[0].sessions) r = logSession(r, s, { done: true, effort: 5, pain: false }); const n = settleWeek(r, r.plan.weeks[1].monday); expect(n.plan.held || []).toEqual([]); expect(n.plan.weeks[1].stage).toBe(2); });
});

describe('a sport whose days move, and late changes', () => {
  it('each week waits for its days, and is made round them', () => {
    const r = start({ schedule: 'moves' }), w = r.plan.weeks[0]; expect(weekNeedsDays(r, w)).toBe(true); const n = setWeekDays(r, 1, days({ mon: ['hard', 90], fri: ['unsure', 90] }), START).record;
    expect(weekNeedsDays(n, n.plan.weeks[0])).toBe(false); good(n); expect(n.plan.weeks[0].sessions.some((s) => ['mon', 'fri'].includes(s.day) && s.stress === 'hard')).toBe(false); expect(JSON.stringify(n.plan.weeks[1])).toBe(JSON.stringify(r.plan.weeks[1])); });
  it('hard sparring put in late: what’s done stays, and nothing hard sits next to it', () => {
    let r = start(); const s = r.plan.weeks[0].sessions[0]; r = logSession(r, s, { done: true, effort: 5, pain: false });
    const n = setWeekDays(r, 1, days({ tue: ['hard', 90], thu: ['moderate', 60], sat: ['hard', 90] }), addDays(START, 2)).record; expect(n.plan.weeks[0].sessions.some((x) => x.id === s.id)).toBe(true); expect(n.log[s.id]).toEqual(r.log[s.id]);
    const i = (d) => WEEKDAYS.indexOf(d); for (const x of n.plan.weeks[0].sessions.filter((x) => x.stress === 'hard' && x.date >= addDays(START, 2))) expect(Math.abs(i(x.day) - i('sat'))).toBeGreaterThan(1); });
  it('300 made-up late changes: every week that comes back passes, or only holds what was already done', () => {
    let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, pick = (a) => a[Math.floor(rnd() * a.length)];
    for (let i = 0; i < 300; i++) { const r = start({ schedule: pick(['fixed', 'moves']) }), day = Math.floor(rnd() * 7), map = Object.fromEntries(WEEKDAYS.map((d) => [d, pick([{ effort: 'none', minutes: 0 }, { effort: 'none', minutes: 0 }, { effort: pick(['easy', 'moderate', 'hard', 'unsure']), minutes: pick([45, 60, 90, 120]) }])]));
      const n = setWeekDays(r, 1, map, addDays(START, day)).record, gone = new Set(r.plan.weeks[0].sessions.filter((s) => s.date < addDays(START, day)).map((s) => s.id)), left = n.plan.weeks[0].sessions.filter((s) => !gone.has(s.id));
      if (left.length) { const where = left.map((s) => 'week 1 ' + s.day), f = checkYouthPlan(n.plan, n.plan.profile).filter((x) => where.includes(x.where)); if (f.length) throw Error(i + JSON.stringify(f[0]) + JSON.stringify(map)); } } }, 60000);
});

describe('not only fighters, and not only gyms', () => {
  it('no sport, no coach, no kit, and two twenty-minute windows is a plan', () => { const r = start({ extra: mins({ tue: 20, sat: 20 }) }, noSport); good(r); expect(r.plan.weeks.every((w) => w.sessions.length > 0)).toBe(true); expect(all(r.plan).every((s) => s.minutes <= 20)).toBe(true); });
  it('a footballer with a coach, and one with no coach', () => { for (const coach of ['yes', 'no']) { const r = start({ sport: 'other', coach, coachAgrees: coach === 'yes', fight: { rounds: null, roundSeconds: null, restSeconds: null, date: null } }); good(r); expect(all(r.plan).length).toBeGreaterThan(11); if (coach === 'no') r.plan.weeks.forEach((w) => expect(w.sessions.filter((s) => s.blocks.some((b) => b.kind === 'hard')).length).toBeLessThanOrEqual(1)); } });
  it('a fighter still needs a coach', () => expect(makePlan(athlete({ coach: 'no' }), START, TODAY).plan).toBe(null));
  it('their own runs count as work and nothing is added to them', () => { const r = start({ ownRuns: mins({ mon: 30, sat: 45 }), ownRunEffort: { mon: 'easy', sat: 'easy' } }, noSport); good(r); expect(blocks(r.plan).some((b) => b.kind === 'easy' && /run/i.test(b.name))).toBe(false); });
  it('a hard run of their own is one of the week’s hard days, and so is one they’re not sure of', () => { const o = { extra: mins({ mon: 45, tue: 45, thu: 45, fri: 45, sun: 45 }) }, hard = (p) => p.weeks[4].sessions.filter((s) => s.stress === 'hard').map((s) => s.day);
    const easy = start({ ...o, ownRuns: mins({ wed: 40 }), ownRunEffort: { wed: 'easy' } }, noSport); expect(hard(easy.plan)).toHaveLength(1);
    for (const e of ['hard', 'unsure', undefined]) { const r = start({ ...o, ownRuns: mins({ wed: 40 }), ownRunEffort: { wed: e } }, noSport); good(r); r.plan.weeks.forEach((w) => w.sessions.filter((s) => s.stress === 'hard').forEach((s) => expect(['tue', 'wed', 'thu']).not.toContain(s.day))); expect(checkYouthPlan(easy.plan, { ...easy.plan.profile, ownRunEffort: { wed: e } }).length > 0 || !hard(easy.plan).some((d) => ['tue', 'thu'].includes(d))).toBe(true); }
    const three = start({ ...o, ownRuns: mins({ mon: 30, wed: 30, fri: 30 }), ownRunEffort: { mon: 'hard', wed: 'hard', fri: 'hard' } }, noSport); expect(three.plan.weeks.flatMap((w) => w.sessions).some((s) => s.stress === 'hard')).toBe(false); });
  it('“not sure” is treated as hard', () => { const p = createYouthPlan(athlete({ combat: days({ wed: ['unsure', 90] }) }), START); expect(p.weeks.every((w) => !w.sessions.some((s) => ['tue', 'wed', 'thu'].includes(s.day) && s.stress === 'hard'))).toBe(true); });
});

describe('the fitness check is a choice', () => {
  it('3 × 3 minutes with 1 minute rest is exactly 11 minutes, and only one of the ones on offer', () => { expect(checkSeconds({ rounds: 3, roundSeconds: 180, restSeconds: 60 })).toBe(660); expect(CHECK_PRESETS.length).toBeGreaterThan(2); });
  it('nobody gets one without asking', () => expect(blocks(start().plan).some((b) => b.check)).toBe(false));
  it('any shape, for any sport, whole or not at all', () => { for (const c of [{ rounds: 3, roundSeconds: 180, restSeconds: 60 }, { rounds: 2, roundSeconds: 120, restSeconds: 60 }, { rounds: 5, roundSeconds: 60, restSeconds: 30 }]) for (const make of [athlete, noSport]) { const r = start({ check: c }, make); good(r);
    const got = blocks(r.plan).filter((b) => b.check); expect(got.length).toBeGreaterThan(0); got.forEach((b) => expect([b.reps, b.work, b.rest]).toEqual([c.rounds, c.roundSeconds, c.restSeconds])); } });
});

describe('the checker works on its own', () => {
  it('stops anything over 85% of the week the stated limit allows', () => { const p = JSON.parse(JSON.stringify(start().plan)); p.weeks[0].sessions[0].minutes += 600; expect(checkYouthPlan(p, cleanIntake(athlete())).map((f) => f.rule)).toContain('weekly-hours'); });
  it('counts a day as hard whatever the plan calls it', () => { const p = JSON.parse(JSON.stringify(start().plan)), s = p.weeks[4].sessions.find((x) => x.blocks.some((b) => b.kind === 'hard')); s.stress = 'easy'; expect(checkYouthPlan(p, cleanIntake(athlete())).map((f) => f.rule)).toContain('hard-day-named'); });
});

describe('a real first week and evidence-only youth logs',()=>{
  it('every start day keeps only remaining sessions, later weeks unchanged, and a complete remaining week advances',()=>{
    for(let i=0;i<7;i++){
      const today=addDays(START,i),a=athlete(),base=createYouthPlan(a,START,{id:'yp1'}),r=makePlan(a,START,today,emptyYouth(),true);expect(r.plan).not.toBeNull();
      const p=r.plan,keep=base.weeks[0].sessions.filter(s=>s.date>=today);
      expect(checkYouthPlan(p,p.profile)).toEqual([]);expect(p.weeks[0].sessions.every(s=>s.date>=today)).toBe(true);
      if(p.start===START){expect(p.weeks[0].sessions).toEqual(keep);expect(p.weeks.slice(1)).toEqual(base.weeks.slice(1));expect(p.weeks[0].addedMinutes).toBe(keep.reduce((n,s)=>n+s.minutes,0));}
      else expect(p.start).toBe(addDays(START,7));
      let record=savedYouth(emptyYouth(),a,p,today);record=p.weeks[0].sessions.reduce((x,s)=>logSession(x,s,{done:true,effort:5,pain:false,reportedBlocks:[],whole:true}),record);
      expect(settleWeek(record,p.weeks[1].monday).plan.weeks[1].stage).toBe(2);expect(again(record)).toEqual(record);
      if(p.availableFrom>p.start){const revised=setWeekDays(record,1,a.combat,p.start);expect(revised.record.plan.weeks[0].sessions.every(s=>s.date>=today)).toBe(true);expect(revised.record.log).toEqual(record.log);expect(revised.record.plan.weeks.slice(1)).toEqual(p.weeks.slice(1));}
    }
  });
  it('if all chosen days elapsed start next Monday, never mark them missed',()=>{
    const a=athlete({extra:mins({mon:45})}),p=previewYouthPlan(a,addDays(START,6),{id:'yp1'});expect(p.start).toBe(addDays(START,7));expect(p.availableFrom).toBeUndefined();
  });
  it('new partial/none/all records preserve plan and unknown time; old backup remains identical',()=>{
    const record=start(),s=all(record.plan).find(x=>x.blocks.length>1),b=s.blocks[0],legacy=logSession(record,s,{done:true,pain:false,effort:5});
    for(const [done,whole,reportedBlocks,reported] of [[false,false,[],'none'],[false,false,[{index:0,name:b.name,target:b.target}],'partial'],[true,true,[],'all']]){
      const next=logSession(record,s,{done,whole,reportedBlocks,effort:done?5:null,pain:false}),e=next.log[s.id];expect(e).toMatchObject({done,reported,minutes:null,plannedMinutes:s.minutes});expect(e.planned).toHaveLength(s.blocks.length);expect(e.did).toHaveLength(whole?s.blocks.length:reportedBlocks.length);
      expect(next.plan).toEqual(record.plan);expect(again(next)).toEqual(next);
      const back=parseFighterBackup(JSON.stringify({st:{},done:{},log:{},youth:youthBackup(JSON.stringify(next))}));expect(restoredYouth(null,back.youth,s.date).log).toEqual(next.log);
    }
    expect(again(legacy).log).toEqual(legacy.log);
    expect(()=>logSession(record,s,{done:true,whole:false,reportedBlocks:[],effort:5,pain:false})).toThrow();
    expect(()=>logSession(record,s,{done:false,whole:false,reportedBlocks:[{index:0,name:'unreported',target:b.target}],effort:null,pain:false})).toThrow();
  });
});

describe('full-week limits and truthful training credit',()=>{
  it.each([
    ['all sport',athlete({combat:days(Object.fromEntries(WEEKDAYS.map(d=>[d,['moderate',90]])))})],
    ['all runs',athlete({sport:'none',coach:'no',combat:days(),ownRuns:mins(Object.fromEntries(WEEKDAYS.map(d=>[d,40]))),ownRunEffort:Object.fromEntries(WEEKDAYS.map(d=>[d,'hard']))})],
    ['six long sport days',athlete({combat:days(Object.fromEntries(WEEKDAYS.slice(0,6).map(d=>[d,['moderate',180]])))})]
  ])('shows the actual limit instead of crashing for %s',(_,a)=>{
    const p=previewYouthPlan(a,'2027-01-06',{id:'yp1'});expect(p.weeks).toEqual([]);expect(p.notes.join(' ')).toMatch(/nothing (can be added safely|has been added)/i);expect(checkYouthPlan(p,p.profile)).toEqual([]);expect(makePlan(a,START,'2027-01-06',emptyYouth(),true).plan.weeks).toEqual([]);
  });
  it('zero, under half, half, almost all, pain and legacy are distinct without changing completion',()=>{
    const planned=Array.from({length:4},(_,i)=>({name:'Exercise '+i,target:'2 × 5'})),entry=(n,pain=false)=>({done:false,reported:n?'partial':'none',planned,did:planned.slice(0,n),pain,effort:5,minutes:null});
    for(const [n,credit] of [[0,false],[1,false],[2,true],[3,true]]){const e=entry(n);expect(trainedForProgress(e)).toBe(credit);expect(e.done).toBe(false);}
    expect(trainedForProgress(entry(3,true))).toBe(false);expect(trainedForProgress({done:true,pain:false})).toBe(true);expect(trainedForProgress({done:false,pain:false})).toBe(false);
    const week={sessions:[{id:'x',stress:'easy'},{id:'y',stress:'medium'}]};
    expect(weekReview(week,{x:entry(2),y:entry(3)}).repeat).toBe(false);
    expect(weekReview(week,{x:{...entry(2),effort:6},y:{...entry(3),effort:9}}).repeat).toBe(true);
    expect(weekReview(week,{x:entry(3,true),y:entry(3)}).pain).toBe(true);expect(weekReview(week,{x:entry(3,true),y:entry(3)}).repeat).toBe(true);
    expect(weekReview(week,{x:entry(1),y:entry(0)}).repeat).toBe(true);
  });
  it('three successive weeks of at least half reported, no pain, progress without a false long gap; below half does not',()=>{
    const a=athlete(),orig=start();let r=orig,under=orig,partials=0;
    for(let i=0;i<3;i++){
      const week=r.plan.weeks[i];
      for(const s of week.sessions){
        const n=Math.ceil(s.blocks.length/2),list=s.blocks.slice(0,n).map((b,index)=>({index,name:b.name,target:b.target}));
        if(n===s.blocks.length){r=logSession(r,s,{done:true,whole:true,reportedBlocks:[],effort:5,pain:false});}
        else {r=logSession(r,s,{done:false,whole:false,reportedBlocks:list,effort:5,pain:false});partials++;expect(r.log[s.id].done).toBe(false);}
        const fewer=list.slice(0,Math.max(0,n-1));under=logSession(under,s,{done:false,whole:false,reportedBlocks:fewer,effort:5,pain:false});
      }
      const next=r.plan.weeks[i+1].monday;expect(longGap(r,next)).toBe(false);r=settleWeek(r,next);expect(r.plan.weeks[i+1].stage).toBe(i+2);expect(again(r).log).toEqual(r.log);
    }
    expect(partials).toBeGreaterThan(0);expect(longGap(under,addDays(START,21))).toBe(true);expect(r.plan.held).toEqual([]);expect(orig.log).toEqual({});
  });
});

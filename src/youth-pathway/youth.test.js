import { describe, it, expect } from 'vitest';
import { createYouthPlan, addedLimit, hardAllowed, hardShape, onlyExplains } from './youth-plan.js';
import { checkYouthPlan, BANNED } from './youth-check.js';
import { cleanIntake, youthStops, HEALTH, addDays } from './youth-intake.js';
import { easyPace, repeatPace, weekKm } from './youth-running.js';
import { WEEKDAYS, KIT, MOVES, movesFor, EXERCISES, canDo, canPractise, SHOWS } from './youth-kit.js';
import { LEARN, LEARN_AT_ONCE, teachingNow, learnState, needsAdult } from './learn.js';
import { todayFor, weekReview, DAY_QUESTIONS } from './youth-day.js';
import { okDay, readYouth, makePlan, savedYouth, logPractice, emptyYouth, keptAnswers } from './youth-store.js';
import { MOVES as FIGURES } from '../moves.js';

/* Every athlete here is made up. START is a Monday. */
const START = '2027-01-04', TODAY = '2026-12-30';
const athlete = (o = {}) => { const kit = o.kit || [], c = o.combat || { tue: ['hard', 90], thu: ['moderate', 90], sat: ['moderate', 60] };
  return { age: o.age || 16, coachAgrees: true, parentKnows: true, health: Object.fromEntries(HEALTH.map((q) => [q.id, 'no'])), headKnock: 'none',
    combat: Object.fromEntries(WEEKDAYS.map((d) => [d, c[d] ? { effort: c[d][0], minutes: c[d][1] } : { effort: 'none', minutes: 0 }])),
    fight: { rounds: 3, roundSeconds: 180, restSeconds: 60, date: null, ...(o.fight || {}) },
    run: o.run === undefined ? { known: true, km: 5, minutes: 30, felt: 'easy', perWeek: 3, weekKm: 14, longestKm: 6, weeks: 10 } : o.run,
    extra: Object.fromEntries(WEEKDAYS.map((d) => [d, (o.extra || { mon: 45, wed: 45, fri: 30, sun: 60 })[d] || 0])), split: o.split ?? false, supervised: o.supervised || [], space: o.space || 'room', route: o.route ?? true,
    kit, kitConfirmed: true, moves: Object.fromEntries(movesFor(kit).map((m) => [m, (o.moves || {})[m] || 'yes'])), pushups: o.pushups ?? 12, pullups: o.pullups ?? 0, focus: o.focus || 'engine' }; };
const make = (o) => createYouthPlan(athlete(o), START), sessions = (p) => p.weeks.flatMap((w) => w.sessions), blocks = (p) => sessions(p).flatMap((s) => s.blocks);
const GYM = ['skierg', 'assaultbike', 'dumbbells', 'kettlebells', 'pullupbar', 'step', 'ropes', 'medball', 'wall', 'barbell'];
/* the same made-up crowd every time */
function crowd(seed, n, each) { const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, pick = (a) => a[Math.floor(rnd() * a.length)];
  for (let i = 0; i < n; i++) { const kit = Object.keys(KIT).filter(() => rnd() < pick([0, .3, .6, 1])), order = [...WEEKDAYS].sort(() => rnd() - .5).slice(0, 1 + Math.floor(rnd() * 7)), longest = 1 + Math.floor(rnd() * 10), week = Math.min(60, Math.max(longest, Math.round(longest * (1 + rnd() * 4)))), km = Math.min(longest, pick([1, 2, 3, 5]));
    each({ ...athlete({ kit }), age: pick([16, 17]), combat: Object.fromEntries(WEEKDAYS.map((d) => [d, order.includes(d) ? { effort: pick(['easy', 'moderate', 'hard']), minutes: pick([45, 60, 90, 120]) } : { effort: 'none', minutes: 0 }])),
      fight: { rounds: pick([1, 2, 3, 5]), roundSeconds: pick([60, 90, 120, 180]), restSeconds: pick([30, 60, 120]), date: rnd() < .35 ? addDays(START, Math.floor(rnd() * 95)) : null },
      run: rnd() < .7 ? { known: true, km, minutes: Math.round(km * pick([4.5, 5.5, 6.5, 8])), felt: pick(['easy', 'steady', 'hard']), perWeek: 1 + Math.floor(rnd() * 5), weekKm: week, longestKm: longest, weeks: Math.floor(rnd() * 20) } : { known: false },
      extra: Object.fromEntries(WEEKDAYS.map((d) => [d, pick([0, 20, 30, 45, 60])])), split: rnd() < .5, supervised: WEEKDAYS.filter(() => rnd() < .3), space: pick(['small', 'room']), route: rnd() < .6,
      moves: Object.fromEntries(movesFor(kit).map((m) => [m, pick(['yes', 'yes', 'learning', 'other', 'no'])])), pushups: Math.floor(rnd() * 30), pullups: Math.floor(rnd() * 8), focus: pick(['engine', 'upper', 'all']) }); } }

describe('every plan, checked by rules the builder never sees', () => {
  it('1,500 made-up fighters: no rule broken, and a plan that is empty says why', () => { let plans = 0, empty = 0;
    crowd(41, 1500, (raw) => { const p = createYouthPlan(raw, START); plans++; const bad = checkYouthPlan(p, cleanIntake(raw)); if (bad.length) throw Error(JSON.stringify(bad[0]) + JSON.stringify(raw)); if (!sessions(p).length) { empty++; expect(p.notes.length).toBeGreaterThan(0); } });
    expect(plans).toBe(1500); expect(empty).toBeLessThan(450); }, 60000);
  it('an ordinary fighter with a few free days gets a full week, a rest day and more than one kind of training', () => {
    const p = make({ kit: ['dumbbells'], supervised: ['wed'] }), w = p.weeks[4];
    expect(w.sessions.length).toBeGreaterThanOrEqual(3); expect(w.off.length).toBeGreaterThanOrEqual(1); expect(new Set(w.sessions.flatMap((s) => s.blocks.map((b) => b.kind))).size).toBeGreaterThanOrEqual(3); });
});

/* Break a good plan on purpose, one way at a time. A checker that passes these is no checker. */
describe('the safety check notices', () => {
  const o = { kit: GYM, supervised: ['wed'], extra: { mon: 45, wed: 45, fri: 30, sun: 60 } }, a = cleanIntake(athlete(o)), fresh = () => JSON.parse(JSON.stringify(make(o)));
  const rules = (p, who = a) => new Set(checkYouthPlan(p, who).map((x) => x.rule)), find = (p, kind) => { for (const w of p.weeks) for (const s of w.sessions) { const b = s.blocks.find((x) => x.kind === kind); if (b) return { w, s, b }; } };
  const cases = {
    'rest-day': (p) => { const s = p.weeks[0].sessions[0]; p.weeks[0].sessions = WEEKDAYS.map((day, i) => ({ ...s, day, date: addDays(START, i) })); },
    'weekly-hours': (p) => { p.weeks[0].sessions[0].minutes = 900; }, 'time-on-the-day': (p) => { p.weeks[0].sessions[0].minutes += 30; },
    'hard-stacked': (p) => { const { s } = find(p, 'hard'); s.day = 'mon'; }, 'hard-dose': (p) => { find(p, 'hard').b.reps = 9; }, 'round-shape': (p) => { for (const w of p.weeks) for (const s of w.sessions) for (const b of s.blocks) if (b.type === 'round') b.rest = 30; },
    'unconfirmed-kit': (p) => { find(p, 'strength').b.id = 'pullup'; }, 'unsupervised-weight': (p) => { const { s } = find(p, 'strength'); s.day = 'mon'; s.date = addDays(START, 0); },
    'strength-dose': (p) => { find(p, 'strength').b.sets = 6; }, 'heavy-lifting': (p) => { for (const w of p.weeks) for (const s of w.sessions) for (const b of s.blocks) if (b.loaded && b.kind === 'strength') b.dose = [2, 3]; },
    'banned-words': (p) => { p.weeks[0].sessions[0].blocks[0].how += ' Go to failure and lose weight.'; }, 'easy-too-quick': (p) => { find(p, 'easy').b.pace.quick = 200; }, 'run-too-long': (p) => { find(p, 'easy').b.km = 15; },
    'weekly-distance': (p) => { p.weeks[1].km = 30; }, 'clear-card': (p) => { p.weeks[0].sessions[0].blocks[0].how = ''; }, 'date': (p) => { p.weeks[0].sessions[0].date = '2027-03-01'; },
  };
  it('a good plan has no faults', () => expect([...rules(fresh())]).toEqual([]));
  Object.entries(cases).forEach(([rule, spoil]) => it('spoiled: ' + rule, () => { const p = fresh(); spoil(p); const got = rules(p, rule === 'unconfirmed-kit' ? { ...a, kit: a.kit.filter((k) => k !== 'pullupbar') } : a); expect([rule, got.has(rule)]).toEqual([rule, true]); }));
  it('a hard session the day before a fight, legs before a hard day, and a movement nobody confirmed', () => {
    const p = fresh(), day = p.weeks[4].sessions.find((s) => s.blocks.some((b) => b.kind === 'hard'));
    expect(rules(p, { ...a, fight: { ...a.fight, date: addDays(day.date, 1) } }).has('too-near-the-fight')).toBe(true);
    const thu = { ...a.combat, thu: { effort: 'hard', minutes: 90 } }; expect(rules(p, { ...a, combat: thu }).has('legs-before-hard-day')).toBe(true);
    expect(rules(p, { ...a, moves: { ...a.moves, row: 'other', loadedsquat: 'no' } }).has('unconfirmed-movement')).toBe(true); });
});

describe('fight training counts first', () => {
  it('three hard days a week, or five that take real effort, and nothing hard is added', () => {
    [{ mon: ['hard', 60], wed: ['hard', 60], fri: ['hard', 60] }, { mon: ['moderate', 60], tue: ['moderate', 60], wed: ['moderate', 60], thu: ['moderate', 60], fri: ['hard', 60] }].forEach((combat) => {
      const p = make({ combat, split: true, extra: { tue: 45, thu: 45, sat: 60, sun: 60 } }); expect(hardAllowed(p.profile)).toBe(0); expect(blocks(p).some((b) => b.kind === 'hard')).toBe(false); expect(p.notes.join(' ')).toMatch(/already gives you all the hard work/); }); });
  it('the more hours of fight training, the fewer are added; at the limit, none', () => {
    const hours = (n) => addedLimit(cleanIntake(athlete({ combat: { mon: ['easy', n], tue: ['easy', n], wed: ['easy', n], thu: ['easy', n] } })));
    expect([hours(60), hours(150), hours(200), hours(240)]).toEqual([300, 216, 16, 0]);
    expect(sessions(make({ combat: { mon: ['easy', 200], tue: ['easy', 200], wed: ['easy', 200], thu: ['easy', 200] }, extra: { sat: 60, sun: 60 } }))).toEqual([]); });
  it('the rounds are the athlete’s own, whatever the sport: length, rest, and one more than they fight', () => {
    [[3, 180, 60], [3, 120, 60], [5, 120, 120], [2, 90, 30]].forEach(([rounds, roundSeconds, restSeconds]) => { const r = blocks(make({ fight: { rounds, roundSeconds, restSeconds }, combat: { tue: ['moderate', 60], thu: ['moderate', 60] } })).filter((b) => b.type === 'round');
      expect(r.length).toBeGreaterThan(0); r.forEach((b) => { expect([b.work, b.rest]).toEqual([roundSeconds, restSeconds]); expect(b.reps * b.work).toBeLessThanOrEqual(900); expect(b.effort).toBeLessThanOrEqual(8); }); }); });
  it('rounds go in once a week at most, and not at all when two hard fight-training days already hold them', () => {
    const one = make({ combat: { tue: ['moderate', 60] }, extra: { thu: 60, sun: 60, mon: 0 } }); one.weeks.forEach((w) => expect(w.sessions.flatMap((s) => s.blocks).filter((b) => b.type === 'round').length).toBeLessThanOrEqual(1));
    const two = make({ combat: { tue: ['hard', 60], sat: ['hard', 60] }, extra: { mon: 30, thu: 60 } }); expect(blocks(two).some((b) => b.kind === 'hard')).toBe(true); expect(blocks(two).some((b) => b.type === 'round')).toBe(false); expect(two.notes.join(' ')).toMatch(/leaves the rounds to your coach/); });
  it('the rest between repeats comes down week by week to the fight’s own', () => { const rest = make({ combat: { tue: ['moderate', 60] }, extra: { mon: 45, thu: 60, sat: 60 } }).weeks.map((w) => w.sessions.flatMap((s) => s.blocks).filter((b) => b.kind === 'hard').map((b) => b.rest)); expect([rest[0][0], Math.max(...rest[5]), Math.min(...rest[8])]).toEqual([120, 90, 60]); });
  it('fight week is short and easy, the last two days are empty, and the week after opens with a head check', () => {
    const p = make({ fight: { date: '2027-02-13' } }), last = sessions(p).filter((s) => s.date >= '2027-02-06' && s.date <= '2027-02-20');
    last.forEach((s) => { expect(s.blocks.every((b) => b.kind === 'easy')).toBe(true); expect(['2027-02-11', '2027-02-12', '2027-02-13', '2027-02-14', '2027-02-15', '2027-02-16']).not.toContain(s.date); });
    expect(p.weeks.find((w) => w.phase === 'recover').note).toMatch(/headache/); });
});

describe('running', () => {
  it('every pace comes from the athlete’s own run, and easy is never quicker than it', () => { const run = { known: true, km: 5, minutes: 30, felt: 'easy' }; expect(easyPace(run).quick).toBe(360); expect(easyPace({ ...run, felt: 'hard' }).quick).toBeGreaterThan(420); ['steady', 'strong', 'round'].forEach((k) => expect(repeatPace(run, k).quick).toBeGreaterThan(360 * 0.78)); expect(easyPace({ known: false })).toBe(null); });
  it('distance starts under what they do now, eases every fourth week and never passes 110% of it or 40 km', () => { const run = { known: true, weekKm: 20, weeks: 10 }, w = Array.from({ length: 12 }, (_, i) => weekKm(run, i + 1)); expect(w[0]).toBeLessThan(20); [4, 8, 12].forEach((n) => expect(w[n - 1]).toBeLessThan(w[n - 2])); expect(Math.max(...w)).toBeLessThanOrEqual(22); expect(Math.max(...Array.from({ length: 12 }, (_, i) => weekKm({ ...run, weekKm: 60 }, i + 1)))).toBeLessThanOrEqual(44.1); });
  it('no recent run: walk and jog by feel, no paces, never two days running; no sprinting for anyone', () => { const p = make({ run: { known: false } }); expect(blocks(p).filter((b) => b.run).length).toBeGreaterThan(0); blocks(p).forEach((b) => { expect(b.pace == null).toBe(true); expect(JSON.stringify(b)).not.toMatch(/flat out sprint|all-out/); }); });
  it('no route and no treadmill, or running left out: no running anywhere, and the work is still there', () => { [{ route: false }, { moves: { running: 'no' } }, { moves: { running: 'other' } }].forEach((o) => { const p = make(o); expect(blocks(p).some((b) => b.run || b.swaps.some((s) => s.run))).toBe(false); expect(blocks(p).some((b) => b.kind === 'easy')).toBe(true); }); });
});

describe('kit, space and what the athlete wants to do', () => {
  it('a barbell never puts a barbell lift in, and says so', () => { const p = make({ kit: ['barbell'], supervised: WEEKDAYS }); expect(p.notes.join(' ')).toMatch(/never uses it/); expect(JSON.stringify(blocks(p))).not.toMatch(/barbell/i); EXERCISES.forEach((e) => expect(e.kit.concat(e.any || [])).not.toContain('barbell')); });
  it('weights only on a day with a qualified adult, and nothing that needs ten clear metres in a small room', () => { const p = make({ kit: GYM, supervised: ['wed'], space: 'small' }); sessions(p).forEach((s) => s.blocks.forEach((b) => { if (b.loaded) expect(s.day).toBe('wed'); expect(['swing', 'carry']).not.toContain(b.id); })); expect(blocks(p).some((b) => b.loaded)).toBe(true); });
  it('left out or swapped for now: it never appears, not even as something else to do', () => { ['no', 'other'].forEach((c) => { const p = make({ kit: GYM, supervised: WEEKDAYS, moves: { loadedsquat: c, swing: c, landing: c, pullup: c } }), ids = new Set(blocks(p).flatMap((b) => [b.id, ...b.swaps.map((s) => s.id)])); ['goblet', 'swing', 'jump-stick', 'pullup', 'slow-lower'].forEach((x) => expect(ids.has(x)).toBe(false)); }); });
  it('every exercise says how to do it, how hard, and what to do instead', () => blocks(make({ kit: GYM, supervised: WEEKDAYS })).forEach((b) => expect([!!b.how, !!b.feel, !!b.target, b.swaps.length > 0]).toEqual([true, true, true, true])));
  it('a demonstration is offered only where one exists', () => Object.values(SHOWS).forEach((id) => expect(!!FIGURES[id]).toBe(true)));
});

describe('teach me', () => {
  it('there are steps for every movement the app asks about, in plain words', () => { expect(Object.keys(LEARN).sort()).toEqual(Object.keys(MOVES).sort()); Object.values(LEARN).forEach((l) => { expect(l.steps.length).toBeGreaterThanOrEqual(3); expect(l.watch.length).toBeGreaterThanOrEqual(2); expect(l.ready.length).toBeGreaterThan(10); expect(JSON.stringify(l)).not.toMatch(BANNED); }); });
  it('two at a time, easier ones first; a swing waits for lifting from the floor', () => { const all = Object.fromEntries(Object.keys(MOVES).map((m) => [m, 'learning'])); expect(teachingNow(all).now).toEqual(['running', 'lunge']); expect(teachingNow(all).now.length).toBe(LEARN_AT_ONCE); expect(teachingNow({ swing: 'learning', loadedhinge: 'learning' })).toEqual({ now: ['loadedhinge'], waiting: ['swing'] }); expect(teachingNow({ swing: 'learning', loadedhinge: 'yes' }).now).toEqual(['swing']); });
  it('two being learnt on one strength day a week take turns', () => { const p = make({ kit: GYM, supervised: ['wed'], extra: { wed: 45, sun: 60 }, moves: { lunge: 'learning', loadedhinge: 'learning' } }), by = p.weeks.map((w) => w.sessions.flatMap((s) => s.blocks.filter((b) => b.kind === 'practice').map((b) => b.move))[0]).filter(Boolean); expect(new Set(by)).toEqual(new Set(['lunge', 'loadedhinge'])); });
  it('what’s being learnt is practised, light, five minutes, one a session, and never trained', () => { const p = make({ kit: GYM, supervised: ['wed'], moves: { lunge: 'learning', loadedhinge: 'learning' } }), pr = blocks(p).filter((b) => b.kind === 'practice');
    expect(new Set(pr.map((b) => b.move))).toEqual(new Set(['lunge', 'loadedhinge'].filter((m) => pr.some((b) => b.move === m)))); expect(pr.length).toBeGreaterThan(0); pr.forEach((b) => expect(b.seconds).toBe(300)); sessions(p).forEach((s) => expect(s.blocks.filter((b) => b.kind === 'practice').length).toBeLessThanOrEqual(1));
    const ids = new Set(blocks(p).flatMap((b) => [b.id, ...b.swaps.map((s) => s.id)])); ['split-squat', 'single-bridge', 'deadlift', 'step-up'].forEach((x) => expect(ids.has(x)).toBe(false)); });
  it('under 18, a weight, a jump or a throw is practised only with a qualified adult there', () => { ['row', 'loadedsquat', 'loadedhinge', 'loadedpush', 'overhead', 'carry', 'swing', 'landing', 'throwing'].forEach((m) => expect([m, needsAdult(m, 16), needsAdult(m, 18)]).toEqual([m, true, false])); ['lunge', 'pushup', 'hang'].forEach((m) => expect(needsAdult(m, 16)).toBe(false));
    const who = cleanIntake(athlete({ kit: GYM, moves: { landing: 'learning', row: 'learning' } })); expect(canPractise(who, { supervised: false })).toEqual([]); expect(canPractise(who, { supervised: true }).sort()).toEqual(['landing', 'row']); expect(canPractise(who, { supervised: true, legs: false })).toEqual(['row']);
    expect(make({ kit: GYM, moves: { landing: 'learning' } }).notes.join(' ')).toMatch(/you need a qualified adult there/); });
  it('a step is passed by two good practices on different days, never by the calendar, and under 18 only with the adult’s word', () => { const good = (date, adult) => ({ date, good: true, adult });
    expect(learnState('lunge', []).step).toBe(1); expect(learnState('lunge', [good('2027-01-04'), good('2027-01-04')]).step).toBe(1); expect(learnState('lunge', [good('2027-01-04'), good('2027-01-06')]).step).toBe(2); expect(learnState('lunge', [good('2027-01-04'), { date: '2027-01-06', good: false }]).step).toBe(1);
    expect(learnState('row', [good('2027-01-04', false), good('2027-01-06', false)], { age: 16 }).step).toBe(1); expect(learnState('row', [good('2027-01-04', true), good('2027-01-06', true)], { age: 16 }).step).toBe(2);
    const six = ['01', '02', '03', '04', '05', '06'].map((d) => good('2027-01-' + d)); expect(learnState('lunge', six)).toMatchObject({ done: true, step: 3, of: 3, now: null }); });
  it('one practice a day counts, and the last answer stands', () => { let r = logPractice(okDay(emptyYouth(), TODAY), 'lunge', { date: TODAY, good: true, adult: false }); r = logPractice(r, 'lunge', { date: TODAY, good: false, adult: false }); expect(r.practices.lunge).toEqual([{ date: TODAY, good: false, adult: false }]); });
});

describe('what stops a plan', () => {
  const stop = (o) => youthStops({ ...athlete(), ...o }, TODAY).map((s) => s.id);
  it('15 and under, and 18 and over, in plain words; the adult programmes stay shut to under-18s', () => { [12, 15].forEach((age) => expect(stop({ age })).toEqual(['age'])); expect(youthStops({ age: 18 }, TODAY)[0].text).toMatch(/adult programmes/); expect(() => createYouthPlan({ ...athlete(), age: 15 }, START)).toThrow(/16 and 17/); });
  it('pain, a health answer without a doctor’s word, a recent head knock, no coach or no parent', () => { expect(stop({})).toEqual([]); expect(stop({ health: { ...athlete().health, pain: 'yes' } })).toEqual(['pain']); expect(stop({ health: { ...athlete().health, fuel: 'yes' } })).toEqual(['clear']); expect(stop({ health: { ...athlete().health, fuel: 'yes' }, clearedOn: '2026-12-20' })).toEqual([]); expect(stop({ health: {} })).toEqual(['health']);
    expect(stop({ headKnock: '2026-12-15', headClearedOn: '2026-12-28' })).toEqual(['head']); expect(stop({ headKnock: '2026-11-15' })).toEqual(['head']); expect(stop({ headKnock: '2026-11-15', headClearedOn: '2026-12-10' })).toEqual(['head']); expect(stop({ headKnock: '2026-11-15', headClearedOn: '2026-12-10', headBack: true })).toEqual([]); expect(stop({ coachAgrees: false, parentKnows: false })).toEqual(['coach', 'parent']); });
  it('no weight, height, calories or food is asked for, kept or shown', () => { const p = make({}); expect(Object.keys(cleanIntake({ ...athlete(), weight: 60, height: 170, targetWeight: 55 })).join()).not.toMatch(/weight|height/i); expect(JSON.stringify(p.weeks)).not.toMatch(BANNED); });
  it('a plan opens only with every stop clear, and the health answers aren’t kept', () => { expect(makePlan({ ...athlete(), coachAgrees: false }, START, TODAY).plan).toBe(null); const { plan } = makePlan(athlete(), START, TODAY), rec = savedYouth(emptyYouth(), athlete(), plan, TODAY); expect(JSON.stringify(rec)).not.toMatch(/"health"/); expect(keptAnswers(athlete()).health).toBe(undefined); expect(readYouth(JSON.stringify(rec)).plan.weeks.length).toBe(12); expect(youthStops({ ...rec.answers, screenedOn: rec.screenedOn }, START)).toEqual([]); });
  it('a damaged record is refused, not guessed at', () => { ['{"schema":2}', '{"schema":1,"log":[],"practices":{},"screenedOn":null}', '{'].forEach((x) => expect(() => readYouth(x)).toThrow()); expect(readYouth(null)).toEqual(emptyYouth()); });
});

describe('today', () => {
  const p = make({ kit: GYM, supervised: ['wed'], moves: { loadedhinge: 'learning' } }), wed = p.weeks[0].sessions.find((s) => s.day === 'wed'), hard = p.weeks[4].sessions.find((s) => s.blocks.some((b) => b.kind === 'hard')), no = Object.fromEntries(DAY_QUESTIONS.map((q) => [q.id, 'no'])), ok = { ...no, adult: 'yes' };
  it('asks first; a head knock, illness or pain stops the day', () => { expect(todayFor(wed, {}).state).toBe('ask'); expect(todayFor(wed, ok).state).toBe('go'); [['head', /111/], ['ill', /Rest until/], ['pain', /Tell your coach/]].forEach(([k, say]) => { const r = todayFor(wed, { ...ok, [k]: 'yes' }); expect([r.state, r.session]).toEqual(['stop', null]); expect(r.say).toMatch(say); }); });
  it('tired: the hard work and anything quick comes off, and it is never made harder', () => { const r = todayFor(hard, { ...ok, tired: 'yes' }); expect((r.session?.blocks || []).some((b) => ['hard', 'quick'].includes(b.kind) || b.fast)).toBe(false); sessions(p).forEach((s) => { const e = todayFor(s, { ...ok, harder: 'yes' }).session; if (e) expect(e.blocks.length).toBeLessThanOrEqual(s.blocks.length); }); });
  it('no adult there: no weights, no practice that needs one', () => { const r = todayFor(wed, { ...ok, adult: 'no' }); (r.session?.blocks || []).forEach((b) => expect([!!b.loaded, !!b.adult]).toEqual([false, false])); });
  it('a week with pain, or two warning signs, is done again', () => { const w = p.weeks[0], log = (e, pain = false) => Object.fromEntries(w.sessions.map((s) => [s.id, { done: true, effort: e, pain }])); expect(weekReview(w, log(4)).repeat).toBe(false); expect(weekReview(w, log(4, true)).repeat).toBe(true); expect(weekReview(w, log(9)).repeat).toBe(true); expect(weekReview(w, {}).repeat).toBe(true); });
});

describe('the plan screen before it is agreed: every rule in full, only marked explanations one tap away', () => {
  /* the only notes the builder may mark as explanation. Marking another one means changing this list on purpose. */
  const MAY_EXPLAIN = [/^No paces yet\. /, /^Next to learn: /, /^Being taught now: /, /^Your hard sessions already give you fight-pace rounds\. /];
  /* words that set a limit or a condition. No marked note may hold one. */
  const RULE_WORDS = /don’t (do|add)|\bnever\b|qualified adult|at most|at or under|treated as a hard|weeks off|eat enough|speak to|\bdoctor\b|\bparent\b|\bneeds?\b|\bfirst\b|either side|\bkm\b|isn’t a hard|hard day|\d+ minutes/i;
  const everyPlan = (each) => { crowd(20261231, 600, (a) => { for (const coach of ['yes', 'no']) for (const check of [null, { rounds: 3, roundSeconds: 120, restSeconds: 60 }]) { let plan = null; try { plan = createYouthPlan({ ...a, coach, check }, START); } catch { continue; } each(plan); } });
    [{}, { run: { known: false } }, { kit: GYM }, { extra: { tue: 20 } }, { moves: { squat: 'learning', pushup: 'learning' } }, { combat: { mon: ['hard', 90], wed: ['hard', 90], fri: ['hard', 90] } }].forEach((o) => each(make(o))); };
  it('only the four named kinds are ever marked, and none of them holds a limit or a condition', () => {
    const marked = new Set(), shown = new Set();
    everyPlan((plan) => { expect(Array.isArray(plan.why)).toBe(true); plan.why.forEach((n) => { expect(plan.notes.includes(n)).toBe(true); marked.add(n); }); plan.notes.filter((n) => !plan.why.includes(n)).forEach((n) => shown.add(n)); });
    expect(marked.size).toBeGreaterThan(3); expect(shown.size).toBeGreaterThan(8);
    [...marked].forEach((n) => { expect(MAY_EXPLAIN.some((r) => r.test(n)), n).toBe(true); expect(RULE_WORDS.test(n), n).toBe(false); });
    [...shown].forEach((n) => expect(MAY_EXPLAIN.some((r) => r.test(n)), n).toBe(false));
  });
  it('the conditions for harder repeats, a fitness check and a strength day are rules, with the ones every plan carries', () => {
    const shown = new Set(); everyPlan((plan) => plan.notes.filter((n) => !plan.why.includes(n)).forEach((n) => shown.add(n)));
    const has = (r) => [...shown].some((n) => r.test(n));
    expect(has(/^The harder repeats aren’t run yet\. Build up to 3 km in one go and 8 km in a week first/)).toBe(true);
    expect(has(/^The fitness check you asked for doesn’t fit\. It needs a free day with no hard day either side/)).toBe(true);
    expect(has(/^Fitness check: /)).toBe(true);
    expect(has(/^No strength session fits yet\. It needs a day that isn’t a hard one/)).toBe(true);
    expect(has(/^One strength session a week, because /)).toBe(true);
    expect(has(/^After week 12, take one to two weeks off/)).toBe(true);
    expect(has(/^Eat enough to train\./)).toBe(true);
  });
  it('a plan saved before the marks existed, or with a note nobody marked, shows it as a rule', () => {
    const plan = make({}), old = { ...plan }; delete old.why;
    expect(plan.notes.every((n) => !onlyExplains(old, n))).toBe(true);
    expect(onlyExplains({ ...plan, notes: [...plan.notes, 'A new note.'] }, 'A new note.')).toBe(false);
    expect(onlyExplains(null, 'x')).toBe(false);
  });
});

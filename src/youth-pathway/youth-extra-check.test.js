import { describe, it, expect } from 'vitest';
import { youthExtraCheck } from './youth-extra-check.js';
import { previewYouthPlan } from './youth-store.js';
import { EMPTY_INTAKE } from './youth-intake.js';
import { WEEKDAYS, movesFor } from './youth-kit.js';
const T = '2027-01-05', all = (f) => Object.fromEntries(WEEKDAYS.map((d) => [d, f(d)]));
const answers = ({ sport = ['tue', 'thu'], effort = 'moderate', runs = [], extra = ['mon'], minutes = 30, split = false, more = {} } = {}) => ({ ...EMPTY_INTAKE, age: 17, sport: sport.length ? 'other' : 'none', coach: sport.length ? 'yes' : 'no', schedule: 'fixed', combat: all((d) => sport.includes(d) ? { effort, minutes: 60 } : { effort: 'none', minutes: 0 }), ownRuns: all((d) => runs.includes(d) ? 20 : 0), extra: all((d) => extra.includes(d) ? minutes : 0), split, focus: 'all', ...more });
const finish = (x) => ({ ...x, kit: [], kitConfirmed: true, space: 'small', route: true, moves: Object.fromEntries(movesFor([]).map((m) => [m, 'yes'])), run: { known: false }, pushups: 10 });
const sessions = (x) => previewYouthPlan(finish(x), T).weeks[0]?.sessions.length || 0;
const random = (seed) => { let a = seed * 2654435761 >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

describe('extra days that cannot hold training are caught on that page', () => {
  it('says nothing when training fits', () => { expect(youthExtraCheck(answers(), T)).toBeNull(); expect(youthExtraCheck(answers({ sport: [] }), T)).toBeNull(); });
  it('asks for a day when none was chosen', () => { const hit = youthExtraCheck(answers({ extra: [] }), T); expect(hit.text).toMatch(/Choose at least one day/); expect(hit.addDays.length).toBeGreaterThan(0); expect(hit.full).toBe(false); });
  it('names the free days when every choice is a sport day', () => { const hit = youthExtraCheck(answers({ sport: ['mon', 'tue', 'wed', 'fri'], extra: ['mon', 'wed'] }), T); expect(hit.addDays.length).toBeGreaterThan(0); expect(hit.addDays.some((d) => ['mon', 'tue', 'wed', 'fri'].includes(d))).toBe(false); });
  it('says plainly when the week is full', () => { const hit = youthExtraCheck(answers({ sport: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'], extra: ['sun'] }), T); expect(hit.full).toBe(true); expect(hit.text).toMatch(/already full/); });
  it('nobody passes this page and then gets an empty week, and every fix offered works', () => {
    let passed = 0, fixed = 0;
    for (let seed = 1; seed <= 500; seed++) {
      const r = random(seed), some = (n) => WEEKDAYS.filter(() => r() < n), x = answers({ sport: some([0, .2, .4, .7][seed % 4]), effort: ['easy', 'moderate', 'hard'][Math.floor(r() * 3)], runs: some(seed % 3 ? 0 : .3), extra: some(.3), minutes: [20, 30, 45, 60][Math.floor(r() * 4)], split: r() < .4 }), hit = youthExtraCheck(x, T);
      if (!hit) { expect(sessions(x)).toBeGreaterThan(0); passed++; continue; }
      expect(sessions(x)).toBe(0);
      const time = Math.max(20, ...WEEKDAYS.map((d) => x.extra[d]));
      for (const d of hit.addDays) { expect(sessions({ ...x, extra: { ...x.extra, [d]: time } })).toBeGreaterThan(0); fixed++; }
      if (hit.mornings) { expect(sessions({ ...x, split: true })).toBeGreaterThan(0); fixed++; }
      expect(hit.full).toBe(!hit.addDays.length && !hit.mornings);
    }
    expect(passed).toBeGreaterThan(200); expect(fixed).toBeGreaterThan(50);
  }, 60000);
});

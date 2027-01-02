import { describe, it, expect } from 'vitest';
import { youthFinishWin } from './youth-finish-win.js';
const s = (id, date) => ({ id, date }), week = { phase: 'learn', sessions: [s('a', '2027-01-05'), s('b', '2027-01-09')] }, whole = (date) => ({ date, done: true, pain: false });
const part = (date, did) => ({ date, done: false, pain: false, reported: 'partial', planned: [1, 2, 3, 4, 5, 6].map((n) => ({ name: 'x' + n })), did: Array.from({ length: did }, (_, n) => ({ name: 'x' + n })) });
const say = (log, at, w = week) => youthFinishWin({ log }, w, w.sessions[at]);
describe('the first line after an under-18 session', () => {
  it('first session ever', () => expect(say({ a: whole('2027-01-05') }, 0)).toEqual({ kind: 'first-workout', text: 'First session done.' }));
  it('the whole week', () => expect(say({ a: whole('2027-01-05'), b: whole('2027-01-09') }, 1)).toEqual({ kind: 'week', text: 'All 2 extra sessions done this week.' }));
  it('an easier week, and an ordinary day', () => {
    const old = { z: whole('2026-12-20'), a: whole('2027-01-05') };
    expect(say(old, 0, { ...week, phase: 'easier' }).text).toBe('Easier session, done as planned.');
    expect(say(old, 0)).toEqual({ kind: 'count', text: 'Extra session 1 of 2 this week.' });
  });
  it('most of a session counts, and is never called done', () => { const w = say({ a: part('2027-01-05', 5) }, 0); expect(w).toEqual({ kind: 'count', text: 'Extra session 1 of 2 this week.' }); });
  it('pain, under half, left out, or nothing saved: no line', () => {
    for (const e of [{ ...whole('2027-01-05'), pain: true }, { ...part('2027-01-05', 5), pain: true }, part('2027-01-05', 2), { date: '2027-01-05', done: false }, undefined]) expect(say({ a: e }, 0)).toBeNull();
    expect(youthFinishWin(null, null, null)).toBeNull();
  });
  it('never a weight or a number lifted', () => { for (const log of [{ a: whole('2027-01-05') }, { a: whole('2027-01-05'), b: whole('2027-01-09') }]) expect(say(log, 0).text).not.toMatch(/kg|weight|lift/i); });
});

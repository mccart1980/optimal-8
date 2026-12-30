// YOUTH PATHWAY — the safety check on a finished plan.
//
// Written separately from the builder and shares none of its decisions: it reads the finished plan and the athlete's answers
// and lists every rule that is broken. The app runs it on every plan before showing it. A plan with one breach isn't shown.
import { WEEKDAYS, exerciseById, MACHINES } from './youth-kit.js';
import { daysBetween, addDays } from './youth-intake.js';

const cyc = (i) => WEEKDAYS[(i + 7) % 7];
export const BANNED = /\b(calori|kcal|body ?weight target|weight cut|lose weight|sweat|sauna|body fat|1 ?rm|max(imum)? test|to failure|all[- ]out sprint)/i;
export function checkYouthPlan(plan, athlete) {
  const bad = [], say = (rule, where, detail) => bad.push({ rule, where, detail });
  const combat = athlete.combat, hardFight = WEEKDAYS.filter((d) => combat[d].effort === 'hard'), fightMinutes = WEEKDAYS.reduce((n, d) => n + combat[d].minutes, 0), fight = athlete.fight.date;
  const kit = new Set(athlete.kit), yes = (m) => athlete.moves[m] === 'yes', learning = (m) => athlete.moves[m] === 'learning', taught = new Set();
  let peak = 0;
  for (const w of plan.weeks) {
    const at = 'week ' + w.week, by = Object.fromEntries(w.sessions.map((s) => [s.day, s]));
    if (Object.keys(by).length !== w.sessions.length) say('one-session-a-day', at);
    if (!WEEKDAYS.some((d) => combat[d].effort === 'none' && !by[d])) say('rest-day', at);
    const added = w.sessions.reduce((n, s) => n + s.minutes, 0);
    if (added > 300 || (fightMinutes + added) > athlete.age * 60) say('weekly-hours', at, added + fightMinutes);
    const hard = w.sessions.filter((s) => s.blocks.some((b) => b.kind === 'hard' && b.effort >= 7)).map((s) => s.day);
    if (hardFight.length <= 3 && hard.length + hardFight.length > 3) say('hard-days', at, hard.length + hardFight.length);
    if (hardFight.length > 3 && hard.length) say('hard-days', at);
    for (const s of w.sessions) {
      const i = WEEKDAYS.indexOf(s.day), where = at + ' ' + s.day, c = combat[s.day], anyHard = s.blocks.some((b) => b.kind === 'hard'), strength = s.blocks.filter((b) => ['strength', 'quick', 'practice'].includes(b.kind)), watched = athlete.supervised.includes(s.day);
      if (s.date !== addDays(w.monday, i)) say('date', where);
      if (s.minutes > athlete.extra[s.day]) say('time-on-the-day', where, s.minutes + '>' + athlete.extra[s.day]);
      if (c.effort !== 'none' && !athlete.split) say('two-sessions-in-a-day', where);
      if (c.effort !== 'none' && !/^Morning/.test(s.when)) say('gap-before-combat', where);
      if (anyHard && (c.effort !== 'none' || hardFight.includes(cyc(i - 1)) || hardFight.includes(cyc(i + 1)) || hard.includes(cyc(i + 1)))) say('hard-stacked', where);
      if (strength.length && (c.effort === 'hard' || by[cyc(i + 1)]?.blocks.some((b) => b.kind === 'strength'))) say('strength-placement', where);
      if (strength.length && combat[cyc(i + 1)].effort === 'hard' && strength.some((b) => (b.kind === 'practice' ? /^(lunge|loadedsquat|loadedhinge|landing|swing)$/.test(b.move) : exerciseById.get(b.id).legs))) say('legs-before-hard-day', where);
      if (fight) { const n = daysBetween(s.date, fight); if ((n >= 0 && n <= 2) || (n < 0 && n >= -3)) say('too-near-the-fight', where); if (n >= -7 && n <= 7 && (anyHard || strength.length)) say('fight-week-easy', where); }
      const names = new Set();
      for (const b of s.blocks) {
        if (names.has(b.id || b.name)) say('repeat-in-session', where, b.name); names.add(b.id || b.name);
        if (!b.how || !b.feel || !b.target || !b.swaps?.length) say('clear-card', where, b.name);
        if (BANNED.test(JSON.stringify(b))) say('banned-words', where, b.name);
        for (const x of [b, ...b.swaps]) {
          if (x.machine && (!kit.has(MACHINES[x.machine].kit) || !yes(x.machine))) say('unconfirmed-machine', where, x.name);
          if (x.run && (!(yes('running') || (learning('running') && !x.pace)) || !(athlete.route || kit.has('treadmill')))) say('unconfirmed-running', where, x.name);
          if (x.id) {
            const e = exerciseById.get(x.id);
            if (!e || !e.kit.every((k) => kit.has(k)) || (e.any && !e.any.some((k) => kit.has(k)))) say('unconfirmed-kit', where, x.name);
            else if (e.space === 'room' && athlete.space !== 'room') say('unconfirmed-space', where, x.name);
            else if (e.move && !yes(e.move)) say('unconfirmed-movement', where, x.name);
            else if (e.loaded && !watched) say('unsupervised-weight', where, x.name);
          }
        }
        if (b.kind === 'strength') { if (b.sets > 3 || b.dose[1] > (b.unit === 'reps' ? 12 : 30)) say('strength-dose', where, b.name); if (b.loaded && b.dose[0] < 6) say('heavy-lifting', where, b.name); if (!/3 more|shape/.test(b.feel)) say('reps-left', where, b.name); }
        if (b.kind === 'practice') { taught.add(b.move); if (!learning(b.move)) say('not-asked-to-learn', where, b.move);
          if (/^(row|loadedsquat|loadedhinge|loadedpush|overhead|carry|swing|landing|throwing)$/.test(b.move) && athlete.age < 18 && !watched) say('unsupervised-practice', where, b.move);
          if (b.seconds > 300 || s.blocks.filter((q) => q.kind === 'practice').length > 1) say('practice-dose', where, b.move); }
        if (b.kind === 'quick' && b.sets * b.dose[1] > 10) say('jump-count', where, b.name);
        if (b.kind === 'hard') { if (b.effort > 8 || b.reps * b.work > 900) say('hard-dose', where, b.reps * b.work); if (b.type === 'round' && (b.work !== athlete.fight.roundSeconds || b.rest !== athlete.fight.restSeconds)) say('round-shape', where); }
        if (b.run && athlete.run.known && b.pace && b.kind === 'easy') { const own = athlete.run.minutes * 60 / athlete.run.km; if (b.pace.quick < own - 3) say('easy-too-quick', where, b.pace.quick); }
        if (b.km && athlete.run.known && b.km > athlete.run.longestKm * 1.1 + 0.5) say('run-too-long', where, b.km);
      }
      if (strength.reduce((n, b) => n + b.sets, 0) > 18) say('strength-volume', where);
    }
    if (w.sessions.filter((s) => s.blocks.some((b) => b.kind === 'strength')).length > 2) say('strength-days', at);
    if (athlete.run.known && w.km != null) {
      if (w.km > Math.min(athlete.run.weekKm, 40) * 1.1 + 0.5) say('weekly-distance', at, w.km);
      // Up to what they already run in a week is no jump. Above that, 15% (and a kilometre for rounding) over the most so far.
      if (w.week > 1 && w.km > Math.max(peak * 1.15 + 1, Math.min(athlete.run.weekKm, 40))) say('distance-jump', at, w.km);
      peak = Math.max(peak, w.km);
    }
    if (!athlete.run.known && ['yes', 'learning'].includes(athlete.moves.running)) for (const d of WEEKDAYS) if (by[d]?.blocks.some((b) => b.run) && by[cyc(WEEKDAYS.indexOf(d) + 1)]?.blocks.some((b) => b.run)) say('new-runner-days', at + ' ' + d);
  }
  if (taught.size > 2) say('too-many-new', 'plan', [...taught].join());
  if (BANNED.test(plan.notes.filter((n) => !/^Eat enough/.test(n)).join(' '))) say('banned-words', 'notes');
  return bad;
}

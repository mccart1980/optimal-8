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
  const fight = athlete.fight.date, alone = athlete.coach === 'no', sportless = athlete.sport === 'none';
  // The day as it really is: the sport on it, a day they aren't sure of read as hard, and a run of their own at its own effort.
  const dayOf = (map, ownRuns, runEffort) => Object.fromEntries(WEEKDAYS.map((d) => { const c = map[d], mine = ownRuns[d] || 0; const as = (e) => (e === 'unsure' || e === undefined ? 'hard' : e), order = ['none', 'easy', 'moderate', 'hard']; let effort = as(c.effort); if (mine > 0) { const run = as(runEffort[d]); if (order.indexOf(run) > order.indexOf(effort)) effort = run; } return [d, { effort, minutes: c.minutes + mine }]; }));
  if (sportless && WEEKDAYS.some((d) => athlete.combat[d].effort !== 'none')) say('sport-that-isnt', 'plan');
  if (!plan.id || new Set(plan.weeks.flatMap((w) => w.sessions.map((s) => s.id))).size !== plan.weeks.reduce((n, w) => n + w.sessions.length, 0)) say('session-names', 'plan');
  const kit = new Set(athlete.kit), yes = (m) => athlete.moves[m] === 'yes', learning = (m) => athlete.moves[m] === 'learning', taught = new Set();
  let peak = 0;
  for (const w of plan.weeks) {
    // A week whose days were given for that week alone is judged by those days.
    const ownRuns = w.ownRuns || athlete.ownRuns || {}, runEffort = w.ownRunEffort || athlete.ownRunEffort || {}, runsAnyway = WEEKDAYS.reduce((n, d) => n + (ownRuns[d] || 0), 0);
    const combat = dayOf(w.combat || athlete.combat, ownRuns, runEffort), hardFight = WEEKDAYS.filter((d) => combat[d].effort === 'hard'), fightMinutes = WEEKDAYS.reduce((n, d) => n + combat[d].minutes, 0);
    const at = 'week ' + w.week, by = Object.fromEntries(w.sessions.map((s) => [s.day, s]));
    if (Object.keys(by).length !== w.sessions.length) say('one-session-a-day', at);
    if (!WEEKDAYS.some((d) => combat[d].effort === 'none' && !by[d])) say('rest-day', at);
    const added = w.sessions.reduce((n, s) => n + s.minutes, 0);
    // 85% of the athlete's age in hours, everything counted. A week with nothing added can't break it: that's the sport's own doing.
    if (added > 300 || (added > 0 && (fightMinutes + added) * 100 > athlete.age * 60 * 85)) say('weekly-hours', at, added + fightMinutes);
    // Any added repeats, rounds or check make a hard day, whatever effort is written on them.
    const hard = w.sessions.filter((s) => s.blocks.some((b) => b.kind === 'hard')).map((s) => s.day);
    if (alone && hard.length > 1) say('hard-days-alone', at, hard.length);
    for (const s of w.sessions) if ((s.stress === 'hard') !== hard.includes(s.day)) say('hard-day-named', at + ' ' + s.day, s.stress);
    if (runsAnyway && w.sessions.some((s) => s.blocks.some((b) => b.run))) say('running-on-top', at);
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
        if (b.kind === 'hard') { if (b.effort > 8 || b.reps * b.work > 900) say('hard-dose', where, b.reps * b.work); if (b.type === 'round' && (alone || b.work !== athlete.fight.roundSeconds || b.rest !== athlete.fight.restSeconds)) say('round-shape', where);
          if (b.type === 'check') { const c = athlete.check, whole = c ? c.rounds * c.roundSeconds + (c.rounds - 1) * c.restSeconds : 0; if (!c || b.reps !== c.rounds || b.work !== c.roundSeconds || b.rest !== c.restSeconds || b.seconds !== whole || s.minutes < Math.ceil(whole / 60) + 8 || w.phase !== 'easier') say('check-shape', where); } }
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

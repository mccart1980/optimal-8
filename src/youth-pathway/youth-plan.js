// YOUTH PATHWAY — twelve weeks of extra training, built round whatever the athlete already does: fight training with a coach,
// another sport, runs of their own, or nothing yet. No gym and no kit is a full plan, and so is twenty minutes.
//
// What they already do counts first. The rules, in order:
//   1. One day a week with nothing on it. If their sport fills all seven days, nothing is added.
//   2. Their sport and their own runs plus this plan stay under 85% of the athlete's age in hours a week, and this plan adds
//      five hours at most.
//   3. Never more than three hard days a week, their sport included. Every added set of repeats, rounds or check makes a hard day,
//      whatever its effort. It only goes on a day with no sport and no hard sport the day before or after. A day they aren't
//      sure about counts as hard.
//   4. Strength twice a week at most, never on a hard sport day, never two days running, nothing for the legs the day before
//      a hard sport day. A weight in the hands only when a qualified adult is there.
//   5. On a day that also has their sport, the extra goes in the morning, and only if the athlete says mornings work.
//   6. The fight or the big match comes first: easy only in the last week, nothing for the last two days, easy only for a week after.
//   7. Runs they already do are part of the work, never a base to add to. The plan's runs take their place, or, if they'd rather
//      keep their own, the plan adds none. With no coach to watch the whole week: one hard session at most, and never fight-length rounds.
//   8. A week that went badly is done again before the plan moves on (held).
import { teachingNow, LEARN, needsAdult } from './learn.js';
import { MOVES, SHOWS, canPractise, WEEKDAYS, DAY_NAME, EXERCISES, exerciseById, canDo, canRunHere, machinesFor, MACHINES, FLOOR_CIRCUIT, FLOOR_CIRCUIT_HOW } from './youth-kit.js';
import { cleanIntake, addDays, daysBetween, validDate, SPORT_WORD, checkSeconds } from './youth-intake.js';
import { easyPace, repeatPace, REPEATS, distanceIn, paceText, weekKm, longestKm, WALK_JOG, half } from './youth-running.js';

export const YOUTH_PLAN_VERSION = 1;
export const WEEKS = 12, MAX_ADDED_MINUTES = 300, AGE_HOURS_SHARE = 0.85, MAX_HARD_DAYS = 3;
export const PHASE = (w) => (w % 4 === 0 ? 'easier' : w < 4 ? 'learn' : w < 8 ? 'build' : 'sharpen');
export const PHASE_NAME = { learn: 'Learn it', build: 'Build it', sharpen: 'Fight pace', easier: 'Easier week', fightweek: 'Fight week', recover: 'After the fight' };
const at = (i) => WEEKDAYS[(i + 7) % 7], idx = (d) => WEEKDAYS.indexOf(d);
const before = (d) => at(idx(d) - 1), after = (d) => at(idx(d) + 1);
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// What each day already holds: the sport, and a run of their own, at whichever of the two is harder. Anything they aren't sure about is
// hard. So a hard run of their own makes a hard day, exactly as hard sport does.
export const HARDNESS = Object.freeze({ none: 0, easy: 1, moderate: 2, hard: 3, unsure: 3 });
const harder = (a, b) => ['none', 'easy', 'moderate', 'hard'][Math.max(HARDNESS[a] ?? 3, HARDNESS[b] ?? 3)];
export function dayLoads(p) {
  return Object.fromEntries(WEEKDAYS.map((d) => { const c = p.combat[d], own = p.ownRuns?.[d] || 0, effort = harder(c.effort, own ? p.ownRunEffort?.[d] || 'unsure' : 'none');
    return [d, { effort, minutes: c.minutes + own, sport: c.effort !== 'none', ownRun: own }]; }));
}
export const ownRunMinutes = (p) => WEEKDAYS.reduce((n, d) => n + (p.ownRuns?.[d] || 0), 0);

export function combatLoad(p) {
  const days = WEEKDAYS.filter((d) => p.combat[d].effort !== 'none'), of = (...e) => days.filter((d) => e.includes(p.combat[d].effort));
  return { days, minutes: days.reduce((n, d) => n + p.combat[d].minutes, 0), hard: of('hard'), demanding: of('moderate', 'hard'), free: WEEKDAYS.filter((d) => !days.includes(d)) };
}
export const addedLimit = (p) => Math.max(0, Math.min(MAX_ADDED_MINUTES, Math.floor(p.age * 60 * AGE_HOURS_SHARE) - combatLoad(p).minutes));
export function hardAllowed(p) {
  const c = combatLoad(p), alone = p.coach === 'no' || ownRunMinutes(p) ? 1 : 2;          // nobody watching the week, or runs of their own the plan can't see into
  if (c.hard.length >= 3 || c.demanding.length >= 5) return 0;                 // the fight training is already the hard work
  if (c.hard.length === 2 || c.demanding.length >= 3) return 1;
  return Math.min(alone, MAX_HARD_DAYS - c.hard.length);
}

/* ---------------- the week: what goes on which day ---------------- */
// E easy · S strength · B easy, then strength · H hard conditioning · L the longer easy run
export const NEEDS = { E: 20, S: 20, B: 45, H: 20, L: 45 };
function choices(p, d) {
  const m = p.extra[d], c = p.combat[d].effort, out = ['-'];
  if (!m || (c !== 'none' && !p.split)) return out;
  if (m >= NEEDS.E) out.push('E');
  if (c === 'hard') return out;
  if (m >= NEEDS.S) out.push('S');
  if (c !== 'none') return out;
  if (m >= NEEDS.B) out.push('B');
  if (m >= NEEDS.L) out.push('L');
  if (m >= NEEDS.H && p.combat[before(d)].effort !== 'hard' && p.combat[after(d)].effort !== 'hard') out.push('H');
  return out;
}
// Easy minutes a day can hold: shorter on a combat day, shortest on a hard one.
export function easyRoom(p, d, type) {
  const m = p.extra[d], c = p.combat[d].effort;
  if (type === 'L') return Math.min(60, m - 4);
  const cap = c === 'hard' ? 20 : c === 'none' ? 40 : 30;
  return Math.min(cap, type === 'B' ? Math.floor(m / 2) - 4 : m - 4);
}
const RUN_WORTH = { engine: 46, all: 28, upper: 16 };
const hasS = (x) => x === 'S' || x === 'B', isRun = (x) => x === 'E' || x === 'L' || x === 'B' || x === 'H';
export function layWeek(p, { hard, long, easyTarget, strength, easyMinutes = 60, like = null }) {
  const free = combatLoad(p).free; if (!free.length) return null;
  const opts = WEEKDAYS.map((d) => choices(p, d)), row = Array(7).fill('-'); let best = null;
  const score = () => {
    if (!free.some((d) => row[idx(d)] === '-')) return -1;                     // rule 1: a day with nothing on it
    let s = 0, h = 0, st = 0, e = 0, l = 0, easy = 0;
    for (let i = 0; i < 7; i++) {
      const x = row[i], next = row[(i + 1) % 7], d = WEEKDAYS[i];
      if (x === '-') continue;
      if (x === 'E' || x === 'B' || x === 'L') easy += easyRoom(p, d, x);
      if (x === 'H') easy += Math.max(0, p.extra[d] - 35);
      if (x === 'H') { if (next === 'H' || ++h > hard) return -1; s += 30; if (hasS(next)) s -= 3; if (hasS(row[(i + 6) % 7])) s -= 4; }
      if (hasS(x)) { if (hasS(next) || ++st > strength) return -1; s += st === 1 ? 28 : 17; if (p.supervised.includes(d)) s += 5; if (p.combat[after(d)].effort === 'hard') s -= 3; s += Math.min(p.extra[d], 45) / 15; }
      if (x === 'L') { if (++l > (long ? 1 : 0)) return -1; s += 10; if (next === 'H') s -= 3; s += Math.min(p.extra[d], 60) / 30; }
      if (x === 'E' || x === 'B') { if (++e > easyTarget) return -1; s += 6; if (x === 'B') s -= 2; if (p.combat[d].effort === 'hard') s -= 6; if (p.combat[d].effort === 'none') s -= 0.5; }
      if (!p.settledRunner && isRun(x) && isRun(next)) return -1;              // new to running: never two days running
    }
    if (like) WEEKDAYS.forEach((d, i) => { if (hasS(like[d]) === hasS(row[i]) && (like[d] === '-') === (row[i] === '-')) s += 4; });  // the same days each week
    return s + RUN_WORTH[p.focus] * Math.min(1, easy / easyMinutes);
  };
  const go = (i) => { if (i === 7) { const s = score(); if (s > (best ? best.s : 0)) best = { s, row: [...row] }; return; } for (const o of opts[i]) { row[i] = o; go(i + 1); } row[i] = '-'; };
  go(0);
  return best ? Object.fromEntries(WEEKDAYS.map((d, i) => [d, best.row[i]])) : Object.fromEntries(WEEKDAYS.map((d) => [d, '-']));
}

/* ---------------- what's in each session ---------------- */
const WARM = { name: 'Warm-up', minutes: 5, how: 'Two minutes of brisk walking or marching. Then ten each of: leg swings, hip circles, arm circles, slow bodyweight squats. Then two minutes of whatever you’re about to do, very gently.' };
const COOL = { name: 'Finish', minutes: 3, how: 'Walk until you can breathe through your nose, then have a drink.' };
const EASY_FEEL = 'You should be able to chat the whole way. If you can’t, slow down or walk.';
const STOP = 'Stop for sharp pain, dizziness, chest pain or a headache, and tell an adult.';
const runPlace = (p) => (p.route ? 'outside' : 'on the treadmill');
export const easySwaps = (p) => [...machinesFor(p, { easy: true }).map((m) => ({ name: 'Same minutes on ' + MACHINES[m].name, how: MACHINES[m].how, machine: m })), ...(p.route || p.kit.includes('treadmill') ? [{ name: 'A brisk walk for the same minutes', how: 'Swing your arms and keep it lively.' }] : [{ name: 'Marching and easy squats for the same minutes', how: 'Two minutes marching, one minute of slow bodyweight squats. Repeat.' }])];
const usesRunning = (p) => canRunHere(p) && !ownRunMinutes(p);
const hasRounds = (p) => !!p.fight.rounds && p.coach !== 'no';

function easyBlock(p, minutes, km, week) {
  if (!usesRunning(p)) {
    const m = machinesFor(p, { easy: true })[0];
    if (m) return { kind: 'easy', name: 'Easy ' + (m === 'skierg' ? 'SkiErg' : 'ride'), minutes, machine: m, target: minutes + ' minutes', feel: EASY_FEEL, how: MACHINES[m].how, swaps: easySwaps(p).filter((x) => x.machine !== m) };
    return p.route || p.kit.includes('treadmill')
      ? { kind: 'easy', name: 'Brisk walk', minutes, walk: true, target: minutes + ' minutes', feel: EASY_FEEL, how: 'Swing your arms and keep it lively. Hills are fine.', swaps: easySwaps(p).filter((x) => !/walk/.test(x.name)).concat({ name: 'Two shorter walks', how: 'Half the minutes, twice in the day.' }) }
      : { kind: 'easy', name: 'Easy floor circuit', minutes, floor: true, target: minutes + ' minutes', feel: EASY_FEEL, how: FLOOR_CIRCUIT_HOW, swaps: [{ name: 'Marching only', how: 'March on the spot for the same minutes, arms swinging.' }] };
  }
  if (!p.run.known) {
    const row = WALK_JOG[week - 1], walk = row[1], jog = Math.max(1, Math.min(row[0], Math.floor((minutes - 2) / 2) - walk)), times = Math.max(2, Math.min(row[2], Math.floor((minutes - 2) / (jog + walk))));
    return { kind: 'easy', name: 'Walk and jog', minutes: times * (jog + walk) + 2, run: true, walkJog: { jog, walk, times }, target: times + ' times: jog ' + jog + ' min, walk ' + walk + ' min', feel: EASY_FEEL, how: 'Start with a two-minute walk. Jog slowly enough to talk, ' + runPlace(p) + '. Walk every break, even if you feel you don’t need it.', swaps: easySwaps(p) };
  }
  const pace = easyPace(p.run), d = half(km);
  return { kind: 'easy', name: 'Easy run', minutes: Math.round(d * pace.mid / 60), run: true, km: d, pace, target: d + ' km', feel: EASY_FEEL, how: 'Run ' + runPlace(p) + ' at about ' + paceText(pace) + '. How it feels beats the number: hills, heat and tired legs all make it slower, and that’s fine.', swaps: easySwaps(p) };
}
// Repeats and rounds. The hard minutes are capped at 15, and the last one should look like the first.
// Two hard combat sessions a week already hold the fight-pace rounds, so the extra session builds the engine under them instead.
export const roundsCovered = (p) => combatLoad(p).hard.length >= 2;
export function hardShape(p, phase, week, second = false, cut = 1) {
  const f = p.fight;
  if (phase === 'check') return { type: 'check', reps: p.check.rounds, work: p.check.roundSeconds, rest: p.check.restSeconds };
  if (phase === 'sharpen' && !second && hasRounds(p) && !roundsCovered(p)) { const cap = Math.floor(900 / f.roundSeconds), n = Math.min(f.rounds + (week % 4 === 1 ? 1 : 2), cap); return { type: 'round', reps: Math.max(2, Math.round(n * cut)), work: f.roundSeconds, rest: f.restSeconds }; }
  if (phase === 'build' || phase === 'sharpen') return { type: 'strong', reps: Math.max(2, Math.round((week % 4 === 1 ? 4 : 5) * cut)), work: 180, rest: week % 4 === 1 ? 120 : Math.min(120, Math.max(90, f.restSeconds || 90)) };   // the rest comes down towards the fight's own
  return { type: 'steady', reps: Math.max(2, Math.round((week === 1 ? 3 : 4) * cut)), work: 180, rest: 120 };
}
// Repeats are run only by someone who already runs a bit: 3 km in one go and 8 km in a week. Before that they're done another way.
const runsRepeats = (p) => p.run.known && p.run.longestKm >= 3 && p.run.weekKm >= 8;
const HARD_NAME = { steady: 'Steady repeats', strong: 'Strong repeats', round: 'Fight-length rounds', check: 'Fitness check' };
const CHECK_HOW = ' Same place, same kit and the same warm-up every time. Write down how far you got in each round. Even rounds beat one big one.';
export const HOW_TO_PROGRESS = 'Hit the top number on every set, two sessions running, with at least 3 good reps left? Next time add one or two reps. With weights, ask your coach before you pick up a heavier one. Never add weight and reps in the same week.';
// Is this note one the builder marked as explanation only? Anything else, and every note of a plan with no marks, is a
// rule: the plan screen shows it in full before the plan is agreed.
export const onlyExplains = (plan, note) => Array.isArray(plan?.why) && plan.why.includes(note);
export const minutesText = (s) => (s % 60 ? (s > 60 ? Math.floor(s / 60) + ' min ' + (s % 60) + ' s' : s + ' s') : s / 60 + ' min');
function hardBlock(p, phase, week, available, second, cut) {
  const s = hardShape(p, phase, week, second, cut); const fit = Math.floor(((available - WARM.minutes - COOL.minutes) * 60 + s.rest) / (s.work + s.rest));
  if (s.type === 'check' && fit < s.reps) return { reps: 0 };                 // a check is done whole or not at all
  s.reps = Math.min(s.reps, fit);
  const machines = machinesFor(p), effort = REPEATS[s.type].effort, running = usesRunning(p) && runsRepeats(p) && !second;
  const pace = running ? repeatPace(p.run, s.type) : null, dist = pace && distanceIn(s.work, pace);
  if (dist && s.type === 'check' && p.run.longestKm * 1000 < s.reps * dist.to) return { reps: 0 };
  if (dist) s.reps = Math.min(s.reps, Math.max(2, Math.floor(p.run.longestKm * 1000 / dist.to)));   // never further than their longest run
  const shape = s.reps + ' × ' + minutesText(s.work) + ', ' + minutesText(s.rest) + ' easy between';
  const feel = 'Effort ' + effort + ' out of 10' + (s.type === 'round' ? ': a hard round, never flat out.' : s.type === 'check' ? ': as far as you can go evenly over every round, never flat out.' : s.type === 'strong' ? ': strong, a few words at a time.' : ': comfortably quick, short sentences.') + ' Your last one should match your first. If it can’t, stop there. That’s the session done right.';
  const minutes = Math.ceil((s.reps * s.work + (s.reps - 1) * s.rest) / 60);
  const machineSwap = machines.map((m) => ({ name: 'Same work and rest on ' + MACHINES[m].name, how: MACHINES[m].how, machine: m })), floor = { name: 'Same work and rest as ' + FLOOR_CIRCUIT, how: FLOOR_CIRCUIT_HOW, floor: true };
  const extra = s.type === 'check' ? CHECK_HOW : '';
  const base = { kind: 'hard', type: s.type, ...(s.type === 'check' ? { check: true, seconds: s.reps * s.work + (s.reps - 1) * s.rest } : {}), minutes, reps: s.reps, work: s.work, rest: s.rest, effort, target: shape, feel, stop: STOP };
  if (running) {
    return { ...base, name: HARD_NAME[s.type] + ', running', run: true, pace, distance: dist, km: Math.round(s.reps * (dist.from + dist.to) / 2) / 1000, how: 'Run ' + runPlace(p) + '. About ' + dist.from + ' to ' + dist.to + ' metres each time (' + paceText(pace) + '), worked out from your own easy run. Walk or jog slowly in between. No sprinting.' + extra, swaps: [...machineSwap, floor] };
  }
  if (machines.length) {
    const mix = s.type === 'round' && machines.length > 1, list = mix ? machines.slice(0, 3) : machines.slice(0, 1);
    const how = mix ? 'Swap over every ' + (s.work >= 120 ? 60 : 30) + ' seconds inside the round: ' + list.map((m) => MACHINES[m].name).join(', then ') + '. Set them up side by side first.' : MACHINES[list[0]].how + extra;
    return { ...base, name: HARD_NAME[s.type] + ', ' + (mix ? 'mixed kit' : 'on ' + MACHINES[list[0]].name), machines: list, how, swaps: [...machineSwap.filter((x) => mix || x.machine !== list[0]), floor] };
  }
  return { ...base, name: HARD_NAME[s.type] + ', floor circuit', floor: true, how: FLOOR_CIRCUIT_HOW + (extra ? ' Same order every time. Write down how many times you got round in each round.' : ''), swaps: [{ name: 'Marching only', how: 'March on the spot, knees high, arms driving, for the same work and rest.' }] };
}

const REPS = { learn: [8, 10], build: [8, 12], sharpen: [6, 8], easier: [6, 8] };
const PATTERNS = { a: ['pull', 'squat', 'push', 'trunk', 'hinge'], b: ['push', 'hinge', 'pull', 'trunk', 'squat'], upper: ['pull', 'push', 'trunk', 'pull', 'trunk'] };
// The hardest one the athlete does well comes first. One still being learned is practised separately, never trained.
const LADDER = { squat: ['goblet', 'step-up', 'split-squat', 'bw-squat'], hinge: ['deadlift', 'single-bridge', 'bridge'], push: ['floor-press', 'one-arm-press', 'pushup', 'knee-pushup'], pull: ['pullup', 'one-arm-row', 'slow-lower', 'hang', 'floor-raises'], trunk: ['carry', 'side-plank', 'shoulder-taps', 'dead-bug'] };
const LADDER_B = { squat: ['split-squat', 'step-up', 'goblet', 'bw-squat'], hinge: ['single-bridge', 'deadlift', 'bridge'], push: ['pushup', 'one-arm-press', 'floor-press', 'knee-pushup'], pull: ['one-arm-row', 'pullup', 'slow-lower', 'hang', 'floor-raises'], trunk: ['dead-bug', 'carry', 'shoulder-taps', 'side-plank'] };
const setSeconds = (e, dose) => (e.unit === 'reps' ? dose[1] * (e.slow ? 6 : 4) : e.unit === 'seconds' ? dose[1] : 40) * (e.each ? 2 : 1);
function doseFor(e, p, phase) {
  if (e.unit === 'metres') return [15, 20];
  if (e.unit === 'seconds') { const x = { learn: 15, build: 25, sharpen: 30, easier: 15 }[phase]; return e.id === 'hang' ? [Math.round(x * 0.6), Math.round(x * 0.8)] : [x - 5, x]; }
  if (e.id === 'slow-lower') return [2, phase === 'learn' ? 3 : 4];
  if (e.id === 'pullup') { const top = Math.max(2, Math.min(8, p.pullups - 1)); return [Math.max(1, top - 2), top]; }
  if (e.id === 'pushup') { if (p.pushups < 5) return null; const top = Math.min(12, Math.max(4, Math.round(p.pushups * 0.6))); return [Math.max(3, top - 2), top]; }
  return REPS[phase];
}
const doseText = (e, dose) => (dose[0] === dose[1] ? dose[0] : dose[0] + ' to ' + dose[1]) + ' ' + ({ reps: 'reps', seconds: 'seconds', metres: 'metres' })[e.unit] + (e.each ? ' each side' : '');
export function strengthBlocks(p, day, phase, letter, minutes, week = 1) {
  const supervised = p.supervised.includes(day), legs = p.combat[after(day)].effort !== 'hard', out = []; let left = (minutes - WARM.minutes - COOL.minutes) * 60;
  const allowed = (e) => canDo(e, p, { supervised, legs });
  const quick = phase !== 'easier' ? EXERCISES.filter((e) => e.pattern === 'quick' && allowed(e)) : [];
  const push = (e, sets, dose, rest) => {
    const cost = 60 + sets * setSeconds(e, dose) + (sets - 1) * rest; if (cost > left) return false; left -= cost;
    const easier = e.easier && allowed(exerciseById.get(e.easier)) ? exerciseById.get(e.easier) : null;
    const others = EXERCISES.filter((x) => x.pattern === e.pattern && x.id !== e.id && x !== easier && e.pattern !== 'quick' && allowed(x) && doseFor(x, p, phase)).slice(0, 1);
    out.push({ kind: e.pattern === 'quick' ? 'quick' : 'strength', id: e.id, name: e.name, pattern: e.pattern, loaded: e.loaded, each: e.each, unit: e.unit, sets, dose, restSeconds: rest, show: SHOWS[e.id] || null, target: sets + ' × ' + doseText(e, dose) + ', ' + rest + ' s rest', how: e.how, seconds: cost,
      feel: e.pattern === 'quick' ? 'Every one crisp. Stop the moment they get slower or louder.' : e.unit === 'reps' ? 'Finish each set knowing you could do at least 3 more good ones.' : 'Stop before you lose the shape.',
      swaps: [...(easier ? [{ name: 'Easier: ' + easier.name, how: easier.how, id: easier.id }] : []), ...others.map((x) => ({ name: 'Instead: ' + x.name, how: x.how, id: x.id }))].concat(!easier && !others.length ? [{ name: 'Easier: fewer reps', how: 'Do half the reps with the same good shape, or leave this one out.' }] : []) });
    return true;
  };
  // One new movement a session, first, while the athlete is fresh: five light minutes.
  const teach = canPractise(p, { supervised, legs }), m = minutes >= 20 && phase !== 'easier' ? teach[(week + (letter === 'a' ? 1 : 0)) % Math.max(1, teach.length)] : null;
  if (m && left >= 900) { const adult = needsAdult(m, p.age); left -= 300; out.push({ kind: 'practice', move: m, name: 'Practise: ' + MOVES[m].name.toLowerCase(), pattern: 'practice', loaded: LEARN[m].weight, fast: LEARN[m].fast, adult, sets: 2, seconds: 300, target: '5 minutes, light and slow', how: 'Do the step you’re on in “Teach me”' + (adult ? ', with a qualified adult watching' : '. Show your coach at your next session') + '. Two or three good sets, then stop.', feel: 'Learning, not training. Every one tidy, nothing tiring.', swaps: [{ name: 'Leave it for today', how: 'It’ll still be here next time. Go straight to the next exercise.' }] }); }
  if (quick.length && minutes >= 30) { const e = quick[(letter === 'a' ? 0 : 1) % quick.length]; push(e, 2, [3, 5], 60); }
  const order = legs ? PATTERNS[letter] : PATTERNS.upper, ladder = letter === 'a' ? LADDER : LADDER_B;
  for (const [i, pattern] of order.entries()) {
    const pick = ladder[pattern].map((id) => exerciseById.get(id)).filter((e) => allowed(e) && !out.some((b) => b.id === e.id)).filter((e) => doseFor(e, p, phase));
    if (!pick.length) continue;
    const e = pick[0], main = i < 2 || (p.focus === 'upper' && (pattern === 'pull' || pattern === 'push'));
    const sets = phase === 'easier' ? 2 : phase === 'learn' ? 2 : main && p.focus !== 'engine' ? 3 : main && phase === 'build' ? 3 : 2;
    const dose = doseFor(e, p, phase), rest = e.pattern === 'trunk' ? 45 : 60;
    push(e, sets, dose, rest) || push(e, 2, dose, rest) || push(e, 1, dose, rest);
  }
  return out;
}

/* ---------------- the twelve weeks ---------------- */
// `id` marks this plan's sessions for good, so a later plan can never write over them. `held`: the weeks that were done again, each
// one putting everything after it back a week.
export function createYouthPlan(raw, start, { id = 'y' + start, held = [] } = {}) {
  const p = cleanIntake(raw), own = ownRunMinutes(p), sport = SPORT_WORD[p.sport], days = p.combat, event = p.sport === 'combat' ? 'fight' : 'match';
  p.combat = dayLoads(p);
  if (!validDate(start) || new Date(start + 'T12:00:00Z').getUTCDay() !== 1) throw Error('Choose the Monday the plan starts.');
  // Every note is a RULE unless the line that writes it says otherwise. `why` names the few that only explain: what is
  // being taught, what comes next, why there are no paces yet, and why the hard session is steady repeats. They set no
  // limit and no condition. The plan screen shows every other note in full before the plan is agreed. A plan saved
  // before this field existed has none, so all of its notes show.
  const why = [], explain = (text) => { notes.push(text); why.push(text); };
  const done = (weeks, notes) => ({ version: YOUTH_PLAN_VERSION, id, start, held: [...held], profile: { ...p, combat: days }, limitMinutes: addedLimit(p), weeks, notes, why: notes.filter((n) => why.includes(n)) });
  const load = combatLoad(p), limit = addedLimit(p), notes = [], running = usesRunning(p);
  p.settledRunner = !running || (p.run.known && p.run.perWeek >= 3 && p.run.weeks >= 6);
  const allowHard = hardAllowed(p), fight = p.fight.date;
  if (!load.free.length) return done([], ['Your ' + sport + (own ? ' and your own runs fill' : ' fills') + ' all seven days. Nothing can be added safely. Ask your coach for one day a week with nothing on it.']);
  if (limit < 20) return done([], ['What you already do takes as many hours as is sensible at your age. Nothing has been added. That isn’t a mark against you: your ' + sport + ' is the training.']);
  const have = running && p.run.known ? p.run.perWeek : 0;
  // As many runs as they do now, never one more on top. Two at least, so a week's distance isn't all in one run.
  const totalRuns = own ? 0 : running ? (p.run.known ? Math.min(4, Math.max(2, have)) : 3) : p.focus === 'engine' ? 3 : 2;
  // The easy minutes a normal week should hold: what the athlete already runs, or a gentle hour.
  const aim = running && p.run.known ? Math.max(45, Math.min(p.run.weekKm, 40) * easyPace(p.run).mid / 60) : 60;
  const layouts = {}, layoutFor = (wantHard, longToo) => { const k = wantHard + '|' + longToo; return layouts[k] || (layouts[k] = layWeek(p, { hard: wantHard, long: longToo, easyTarget: Math.max(0, totalRuns - (wantHard ? 1 : 0) - (longToo ? 1 : 0)), strength: p.focus === 'engine' && load.demanding.length >= 5 ? 1 : 2, easyMinutes: aim, like: Object.values(layouts)[0] || null })); };
  const longRuns = running && p.run.known && p.run.longestKm >= 3, spare = load.free.filter((d) => p.extra[d] >= NEEDS.H).length;
  const weeks = [];
  for (let w = 1; w <= WEEKS; w++) {
    const monday = addDays(start, (w - 1) * 7), sunday = addDays(monday, 6), stage = Math.max(1, w - held.filter((h) => h <= w).length); let phase = PHASE(stage);
    const toFight = fight ? daysBetween(monday, fight) : null, near = fight && fight >= monday && fight <= sunday, justAfter = fight && fight < monday && daysBetween(fight, monday) <= 7, ease = fight && toFight > 6 && toFight <= 13;
    if (near) phase = 'fightweek'; else if (justAfter) phase = 'recover';
    // With one spare free day, the hard session and the longer run take turns: they never crowd out the rest day.
    let wantHard = ['learn', 'build', 'sharpen'].includes(phase) ? Math.min(allowHard, phase === 'learn' || (running && !p.run.known) ? 1 : 2) : 0, wantLong = longRuns && !['fightweek', 'recover'].includes(phase);
    // The fitness check, if they asked for one: in the easier weeks, in place of nothing else, and never beside a fight.
    const checking = phase === 'easier' && !!p.check && allowHard > 0 && !(fight && toFight >= -7 && toFight <= 20);
    if (checking) wantHard = 1;
    if (wantHard && wantLong && spare <= 2) { if (!checking && stage % 2 === 0) wantHard = 0; else wantLong = false; }
    const lay = layoutFor(wantHard, wantLong), sessions = [];
    const base = running && p.run.known ? weekKm(p.run, stage) * (ease ? 0.75 : phase === 'recover' ? 0.5 : 1) : null;
    let letter = 0, hardSeen = 0, minutesLeft = limit;
    const slots = WEEKDAYS.filter((d) => lay[d] !== '-').map((d) => ({ day: d, type: lay[d], date: addDays(monday, idx(d)) }))
      .filter((s) => { if (!fight) return true; const n = daysBetween(s.date, fight); if (n >= 0 && n <= 2) return false; if (n < 0 && n >= -3) return false; return true; })
      // The seven days either side of a fight: runs become short easy ones, strength-only days are simply off.
      .map((s) => { const n = fight ? daysBetween(s.date, fight) : 99; return n >= -7 && n <= 7 ? (s.type === 'S' ? null : { ...s, type: 'E', short: true }) : s; }).filter(Boolean);
    // Hard first, then strength, then the longer run, then easy: if hours run short, easy minutes give way.
    const built = {};
    for (const s of [...slots].sort((a, b) => 'HSLBE'.indexOf(a.type) - 'HSLBE'.indexOf(b.type) || idx(a.day) - idx(b.day))) {
      const avail = Math.min(p.extra[s.day], minutesLeft); if (avail < 20) continue; const blocks = [];
      if (s.type === 'H') { const second = hardSeen++ > 0, b = hardBlock(p, checking ? 'check' : phase, stage, avail, second, ease ? 0.6 : 1); if (b.reps < 2) continue; blocks.push(b); }
      if (hasS(s.type)) s.letter = letter++ % 2 ? 'b' : 'a';
      built[s.day] = { ...s, blocks, avail };
      if (s.type === 'H') minutesLeft -= WARM.minutes + COOL.minutes + blocks[0].minutes; else if (s.type === 'S') minutesLeft -= Math.min(avail, 45); else if (s.type === 'B') minutesLeft -= Math.min(avail, 60);
      else minutesLeft -= Math.min(avail, 20);
    }
    // Letters follow the order of the days, so A comes before B in the week.
    let n = 0; for (const d of WEEKDAYS) if (built[d] && hasS(built[d].type)) built[d].letter = n++ % 2 ? 'b' : 'a';
    // Share the week's distance out: the longer run first, the rest between the easy runs.
    const hardKm = Object.values(built).reduce((k, s) => k + s.blocks.reduce((x, b) => x + (b.km || 0), 0), 0), pace = easyPace(p.run);
    const fits = (min) => Math.floor(min * 60 / pace.mid * 2) / 2;
    let kmLeft = base == null ? null : Math.max(0, base - hardKm);
    const easies = WEEKDAYS.filter((d) => built[d] && ['E', 'B', 'L'].includes(built[d].type)).sort((a, b) => (built[a].type === 'L' ? -1 : 0) - (built[b].type === 'L' ? -1 : 0));
    let runsLeft = easies.length;
    // Easy jogging after the repeats, when the day has time for it: keeps a week with repeats as far as a week without.
    if (base != null && p.settledRunner) for (const s of Object.values(built)) {
      const b = s.blocks[0]; if (!b || !b.run || s.type !== 'H') continue;
      const room = Math.min(16, s.avail - WARM.minutes - COOL.minutes - b.minutes), km = Math.min(fits(room), p.run.longestKm - b.km, kmLeft / (runsLeft + 1));
      if (room >= 8 && km >= 1) { s.easy = { ...easyBlock(p, room, km, stage), name: 'Easy jog to finish' }; kmLeft -= s.easy.km; minutesLeft -= s.easy.minutes; }
    }
    for (const d of easies) {
      const s = built[d], room = Math.min(easyRoom(p, d, s.type), s.type === 'B' ? Math.floor(s.avail / 2) - 4 : s.avail - 4);
      const minutes = Math.min(s.short ? 20 : room, room, Math.max(16, minutesLeft + 20));
      if (!running || !p.run.known) { const m = s.short ? Math.min(16, room) : Math.min(minutes, { learn: 20, build: 26, sharpen: 30, easier: 18 }[phase] ?? 16); s.easy = easyBlock(p, m, null, stage); minutesLeft -= Math.max(0, m - 20); continue; }
      const share = s.type === 'L' ? Math.min(base * 0.4, longestKm(p.run, stage)) : Math.min(kmLeft / Math.max(1, runsLeft), p.run.longestKm * 0.85), km = Math.min(share, fits(minutes));
      runsLeft--; if (km < 1.5) { s.easy = null; continue; }
      s.easy = easyBlock(p, minutes, km, stage); kmLeft -= s.easy.km; minutesLeft -= Math.max(0, s.easy.minutes - 20);
    }
    for (const d of WEEKDAYS) {
      const s = built[d]; if (!s) continue; const blocks = [...s.blocks];
      if (s.easy) blocks.push(s.easy);
      if (hasS(s.type)) { const time = s.type === 'B' ? s.avail - (s.easy ? s.easy.minutes : 0) : Math.min(s.avail, 45); blocks.push(...strengthBlocks(p, d, phase === 'recover' || phase === 'fightweek' ? 'easier' : phase, s.letter, time, stage)); }
      if (!blocks.length) continue;
      const strength = blocks.filter((b) => ['strength', 'quick', 'practice'].includes(b.kind)), work = blocks.reduce((t, b) => t + (b.seconds ? b.seconds / 60 : b.minutes), 0);
      const light = blocks.length === 1 && blocks[0].kind === 'easy', minutes = Math.ceil(Math.round(work * 60) / 60 - 1e-6 + (light ? 4 : WARM.minutes + COOL.minutes));
      const hard = blocks.some((b) => b.kind === 'hard'), combat = p.combat[d];
      sessions.push({ id: id + '-' + s.date, day: d, date: s.date, title: blocks.find((b) => b.kind === 'hard')?.name || (strength.length ? (light ? '' : s.easy ? s.easy.name + ' + strength' : 'Strength') : s.type === 'L' ? 'Longer ' + s.easy.name.toLowerCase() : s.easy.name), minutes, stress: hard ? 'hard' : strength.length ? 'medium' : 'easy', supervised: p.supervised.includes(d) && strength.some((b) => b.loaded || b.adult), when: combat.effort === 'none' ? 'Any time that day' : combat.sport ? 'Morning, at least six hours before ' + sport : 'Morning, at least six hours before your own run',
        warm: light ? { name: 'Start', minutes: 2, how: 'Two minutes of brisk walking.' } : WARM, blocks, cool: light ? { name: 'Finish', minutes: 2, how: 'Two minutes of slow walking.' } : COOL });
    }
    const off = WEEKDAYS.filter((d) => p.combat[d].effort === 'none' && !sessions.some((s) => s.day === d));
    weeks.push({ week: w, stage, again: held.includes(w), monday, phase, name: phase === 'fightweek' && event !== 'fight' ? 'Match week' : phase === 'recover' && event !== 'fight' ? 'After the match' : phase === 'sharpen' && !hasRounds(p) ? 'Sharpen it' : PHASE_NAME[phase], easing: !!ease, note: phase === 'recover' ? 'Before the first session after the ' + event + ': any headache, dizziness, sickness, blurred sight or not feeling right means no training. Tell a parent and your coach, and call 111 or see a doctor.' : phase === 'fightweek' ? 'The work is done. Stay easy, eat normally and follow your coach.' : null, sessions, off, combatMinutes: load.minutes, addedMinutes: sessions.reduce((t, s) => t + s.minutes, 0), km: running && p.run.known ? Math.round(sessions.flatMap((s) => s.blocks).reduce((k, b) => k + (b.run ? b.km || 0 : 0), 0) * 10) / 10 : null });
  }
  const all = weeks.flatMap((x) => x.sessions), any = (f) => all.some((s) => s.blocks.some(f));
  // What this plan doesn't do, said once and plainly.
  if (!all.length) notes.push('No session fits the days and times you’ve given. Free up 20 minutes on a day with nothing on, or on a morning before an easier one.');
  if (allowHard === 0) notes.push('No extra hard sessions. ' + (own ? 'What you already do gives' : 'Your ' + sport + ' already gives') + ' you all the hard work a week should hold.');
  else if (!any((b) => b.kind === 'hard')) notes.push('No extra hard sessions: there’s no day clear of hard ' + sport + ' on both sides. More hard work on tired legs wouldn’t help you.');
  if (!any((b) => b.kind === 'strength')) notes.push('No strength session fits yet. It needs a day that isn’t a hard one, with 20 minutes free.');
  else if (hasWeights(p) && !p.supervised.length) notes.push('No weights are used, because no day has a qualified adult there to watch. Add one and the plan can include the lifts you’ve said yes to.');
  const perWeek = weeks.filter((x) => x.phase === 'build').map((x) => x.sessions.filter((s) => s.blocks.some((b) => b.kind === 'strength')).length);
  if (perWeek.length && Math.max(...perWeek) === 1) notes.push('One strength session a week, because of the days and times you gave. Twenty free minutes on another day that isn’t before or after it would make it two, which works better.');
  if (p.kit.includes('barbell')) notes.push('You have a barbell. This plan never uses it. If your coach wants to teach you a barbell lift, that’s theirs to do in person.');
  if (running && p.run.known && !runsRepeats(p) && any((b) => b.kind === 'hard')) notes.push('The harder repeats aren’t run yet. Build up to 3 km in one go and 8 km in a week first, then update your answers.');
  const most = Math.max(0, ...weeks.map((x) => x.km || 0));
  if (running && p.run.known && most < Math.min(p.run.weekKm, 40) * 0.7) notes.push('This is less running than you do now: ' + most + ' km in the biggest week. It’s what fits the time you gave alongside your ' + sport + '. Don’t add extra runs on top.');
  else if (running && p.run.known) notes.push('The runs in this plan take the place of the runs you do now. Don’t do both.');
  if (own) notes.push('Your own runs, ' + own + ' minutes a week, count as training you already do. So this plan adds no running.');
  if (running && !p.run.known) explain('No paces yet. After a few weeks, add one comfortable run and the plan will work out paces and distances from it.');
  if (!running && !own) notes.push(p.moves.running === 'yes' ? 'No safe place to run was confirmed, so the easy work is done another way.'  : p.moves.running === 'learning' ? 'Running starts once you’ve learnt the two you’re on now, or once a safe place to run is confirmed.' : 'You said running isn’t for you, so none is included.');
  if (p.run.known && p.run.weekKm > 40) notes.push('You run more than 40 km a week. This plan holds you at or under 40 alongside your sport. Speak to a running coach before going back above it.');
  const T = teachingNow(p.moves), practised = [...new Set(all.flatMap((s) => s.blocks.filter((b) => b.kind === 'practice').map((b) => b.move)))], say = (l) => l.map((m) => MOVES[m].name.toLowerCase()).join(', ');
  if (practised.length || (running && p.moves.running === 'learning')) explain('Being taught now: ' + say([...(running && p.moves.running === 'learning' ? ['running'] : []), ...practised]) + '. When you’ve passed the last step, change that answer to “I do this well” and the plan will start using it.');
  const stuck = T.now.filter((m) => m !== 'running' && !practised.includes(m) && needsAdult(m, p.age));
  if (stuck.length && !p.supervised.length) notes.push('To be taught ' + say(stuck) + ', you need a qualified adult there. Add a day when one is.');
  if (T.waiting.length) explain('Next to learn: ' + say(T.waiting) + '. Two at a time works best.');
  if (roundsCovered(p) && any((b) => b.kind === 'hard')) explain('Your hard sessions already give you fight-pace rounds. So the extra hard session builds your engine with steadier repeats, and leaves the rounds to your coach.');
  if (p.check) { const c = all.flatMap((s) => s.blocks).filter((b) => b.check).length; notes.push(c ? 'Fitness check: ' + p.check.rounds + ' × ' + minutesText(p.check.roundSeconds) + ' with ' + minutesText(p.check.restSeconds) + ' between, ' + minutesText(checkSeconds(p.check)) + ' in all, not counting the warm-up and the finish. It’s there to compare you with you.' : 'The fitness check you asked for doesn’t fit. It needs a free day with no hard day either side, and ' + Math.ceil(checkSeconds(p.check) / 60 + WARM.minutes + COOL.minutes) + ' minutes or more.'); }
  if (p.coach === 'no') notes.push('With no coach to see your whole week, this plan stays gentler: one hard session a week at most, and weights only on a day a qualified adult is there. A PE teacher or a gym instructor counts.');
  if (WEEKDAYS.some((d) => days[d].effort === 'unsure')) notes.push('A day you weren’t sure about is treated as a hard one. Tell the app when you know.');
  notes.push('After week 12, take one to two weeks off extra training before starting another block.');
  notes.push('Eat enough to train. This plan has no weight or calorie targets, and never will. Anything about making a weight is for a coach, a parent and a doctor together.');
  return done(weeks, notes);
}
const hasWeights = (p) => p.kit.includes('dumbbells') || p.kit.includes('kettlebells');
export { DAY_NAME };

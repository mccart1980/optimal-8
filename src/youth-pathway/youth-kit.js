// YOUTH PATHWAY — what is there, and what the athlete does well, kept apart.
//
// A dumbbell in the corner says nothing about whether a 16-year-old wants to
// lift it, has been shown how, or has a coach beside them. So every exercise
// asks for three separate things: the kit, the space, and the movement. All
// three have to be confirmed. A barbell can be listed, and it still never puts
// a barbell lift in the plan: that is a decision for a coach in the room.
import { CHOICES, teachingNow, needsAdult } from './learn.js';
export const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
export const DAY_NAME = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };

export const KIT = Object.freeze({
  treadmill: 'Treadmill', skierg: 'SkiErg', assaultbike: 'Assault bike or exercise bike', dumbbells: 'Dumbbells', kettlebells: 'Kettlebells',
  pullupbar: 'Fixed pull-up bar', step: 'Sturdy step or low box', ropes: 'Battle ropes, firmly anchored', medball: 'Medicine ball (light)',
  wall: 'Solid wall that is safe to throw at', barbell: 'Barbell',
});
export const SPACES = Object.freeze({ small: 'Small: about 2 metres by 2 metres', room: 'Room to move: at least 10 clear metres' });

// What the athlete says about each movement (learn.js). "yes": I do it well, it doesn't hurt, and a coach has shown me. "learning":
// teach me. "other": use another for now, ask me next time. "no": leave it out, for any reason, and don't ask again.
export const COMFORT = CHOICES;
export const MOVES = Object.freeze({
  running: { name: 'Running', ask: () => true },
  pushup: { name: 'Push-ups from the toes', ask: () => true },
  lunge: { name: 'Lunges and split squats', ask: () => true },
  landing: { name: 'Small jumps and soft landings', ask: () => true },
  hang: { name: 'Hanging from a bar', ask: (k) => k.includes('pullupbar') },
  pullup: { name: 'Pull-ups', ask: (k) => k.includes('pullupbar') },
  loadedsquat: { name: 'Squatting with a weight held at the chest', ask: (k) => hasWeights(k) },
  loadedhinge: { name: 'Lifting a weight from the floor with a flat back', ask: (k) => hasWeights(k) },
  loadedpush: { name: 'Pressing dumbbells lying on the floor', ask: (k) => k.includes('dumbbells') },
  overhead: { name: 'Pressing one weight overhead', ask: (k) => hasWeights(k) },
  row: { name: 'Rowing a weight with one arm', ask: (k) => hasWeights(k) },
  carry: { name: 'Walking with a weight in one hand', ask: (k) => hasWeights(k) },
  swing: { name: 'Kettlebell swings', ask: (k) => k.includes('kettlebells') },
  throwing: { name: 'Throwing a light medicine ball', ask: (k) => k.includes('medball') },
  skierg: { name: 'Using the SkiErg', ask: (k) => k.includes('skierg') },
  assaultbike: { name: 'Using the bike', ask: (k) => k.includes('assaultbike') },
  ropes: { name: 'Using battle ropes', ask: (k) => k.includes('ropes') },
});
export const hasWeights = (kit) => kit.includes('dumbbells') || kit.includes('kettlebells');
export const movesFor = (kit) => Object.keys(MOVES).filter((m) => MOVES[m].ask(kit));

// kit: every item needed · any: one of these · space: 'small' fits anywhere · move: the movement that must be confirmed
// loaded: a weight in the hands, so only with a qualified adult there · ground: not a leg exercise (fine the day before a hard fight-training day)
const ex = (id, name, pattern, how, o = {}) => Object.freeze({ id, name, pattern, how, kit: [], any: null, space: 'small', move: null, loaded: false, legs: false, unit: 'reps', each: false, ...o });
export const EXERCISES = Object.freeze([
  // legs
  ex('bw-squat', 'BODYWEIGHT SQUAT', 'squat', 'Feet a bit wider than your hips. Sit down between your heels as far as feels good, chest up, knees over your toes. Stand up smoothly.', { legs: true }),
  ex('split-squat', 'SPLIT SQUAT', 'squat', 'One foot in front, one behind. Drop straight down until the back knee is near the floor, then push up through the front foot. Do one side, then the other.', { legs: true, each: true, move: 'lunge', easier: 'bw-squat' }),
  ex('step-up', 'STEP-UP', 'squat', 'Whole foot on the step. Stand up tall on that leg, then lower yourself slowly. Do one side, then the other.', { legs: true, each: true, kit: ['step'], move: 'lunge', easier: 'bw-squat' }),
  ex('goblet', 'SQUAT, WEIGHT AT THE CHEST', 'squat', 'Hold one weight against your chest with both hands. Sit down between your heels, elbows inside your knees, and stand up smoothly.', { legs: true, loaded: true, any: ['dumbbells', 'kettlebells'], move: 'loadedsquat', easier: 'bw-squat' }),
  // hips
  ex('bridge', 'HIP BRIDGE', 'hinge', 'Lie on your back, knees bent, feet flat. Squeeze your backside and lift your hips until your body is straight. Hold for one second, then lower slowly.', { legs: true }),
  ex('single-bridge', 'ONE-LEG HIP BRIDGE', 'hinge', 'As the hip bridge, with one foot off the floor. Keep your hips level. Do one side, then the other.', { legs: true, each: true, move: 'lunge', easier: 'bridge' }),
  ex('deadlift', 'DEADLIFT WITH ONE WEIGHT', 'hinge', 'Weight on the floor between your feet. Push your hips back, flat back, long arms. Push the floor away to stand tall, then put it down the same way.', { legs: true, loaded: true, any: ['dumbbells', 'kettlebells'], move: 'loadedhinge', easier: 'bridge' }),
  // push
  ex('knee-pushup', 'PUSH-UP FROM THE KNEES', 'push', 'Hands under your shoulders, body straight from knees to head. Lower your chest to the floor under control, then push up.'),
  ex('pushup', 'PUSH-UP', 'push', 'Hands under your shoulders, body straight from heels to head. Lower your chest under control, then push up. Drop to your knees the moment your hips sag.', { move: 'pushup', easier: 'knee-pushup' }),
  ex('floor-press', 'DUMBBELL PRESS ON THE FLOOR', 'push', 'Lie on your back, knees bent, a dumbbell in each hand. Lower until your upper arms touch the floor, then press up.', { loaded: true, kit: ['dumbbells'], move: 'loadedpush', easier: 'knee-pushup' }),
  ex('one-arm-press', 'ONE-ARM PRESS, HALF KNEELING', 'push', 'One knee down. Press a light weight from your shoulder to above your head without leaning. Do one side, then the other.', { loaded: true, each: true, any: ['dumbbells', 'kettlebells'], move: 'overhead', easier: 'knee-pushup' }),
  // pull
  ex('floor-raises', 'FACE-DOWN ARM RAISES', 'pull', 'Lie face down, forehead on a towel, arms out like a Y. Lift your arms a little, squeeze between your shoulder blades for two seconds, lower slowly.'),
  ex('hang', 'HANG FROM THE BAR', 'pull', 'Hands just wider than your shoulders. Hang with straight arms, then pull your shoulders down away from your ears. Step down before your grip goes.', { kit: ['pullupbar'], move: 'hang', unit: 'seconds', easier: 'floor-raises' }),
  ex('slow-lower', 'SLOW LOWER FROM THE BAR', 'pull', 'Step up so your chin is over the bar. Take your weight and lower yourself for four slow seconds. Step back up each time; never jump to the bar.', { kit: ['pullupbar', 'step'], move: 'pullup', easier: 'floor-raises', slow: true }),
  ex('pullup', 'PULL-UP', 'pull', 'Start from a hang. Pull until your chin is over the bar without swinging, then lower slowly.', { kit: ['pullupbar'], move: 'pullup', full: true, easier: 'floor-raises' }),
  ex('one-arm-row', 'ONE-ARM ROW', 'pull', 'Lean forward with one hand on your thigh, flat back. Pull the weight to your hip, then lower it slowly. Do one side, then the other.', { loaded: true, each: true, any: ['dumbbells', 'kettlebells'], move: 'row', easier: 'floor-raises' }),
  // middle
  ex('dead-bug', 'DEAD BUG', 'trunk', 'Lie on your back, arms up, knees over hips. Press your lower back into the floor. Reach one arm and the opposite leg away slowly, then swap.', { each: true }),
  ex('side-plank', 'SIDE PLANK', 'trunk', 'Forearm under your shoulder, body in a straight line. Bend your knees and rest on them to make it easier. Breathe. Do one side, then the other.', { unit: 'seconds', each: true }),
  ex('shoulder-taps', 'PLANK SHOULDER TAPS', 'trunk', 'Top of a push-up, feet wide. Touch one shoulder with the opposite hand without letting your hips rock, then swap.', { move: 'pushup', easier: 'dead-bug' }),
  ex('carry', 'ONE-HAND CARRY', 'trunk', 'Weight in one hand, stand tall, walk slowly without leaning. Turn, swap hands, walk back.', { loaded: true, space: 'room', each: true, any: ['dumbbells', 'kettlebells'], move: 'carry', unit: 'metres', easier: 'side-plank' }),
  // quick, never tiring
  ex('jump-stick', 'SMALL JUMP AND STICK', 'quick', 'Small jump on the spot. Land softly on both feet, knees over toes, and hold still for two seconds. Quiet landings.', { legs: true, move: 'landing' }),
  ex('ball-throw', 'MEDICINE-BALL CHEST PASS', 'quick', 'Stand two metres from the wall. Push the ball hard from your chest. Let it drop, pick it up, reset.', { kit: ['medball', 'wall'], move: 'throwing' }),
  ex('swing', 'KETTLEBELL SWING', 'quick', 'Hips back, then snap them forward so the bell floats to chest height. Your arms only guide it. Stop when the snap goes.', { legs: true, loaded: true, space: 'room', kit: ['kettlebells'], move: 'swing', taught: true }),
]);
// The demonstrations that show exactly this exercise (moves.js). An exercise with none says so: a picture of something close is worse than none.
export const SHOWS = Object.freeze({ pullup: 'pull_up', hang: 'dead_hang', 'dead-bug': 'dead_bug', carry: 'suitcase', 'ball-throw': 'chest_pass' });
export const exerciseById = new Map(EXERCISES.map((e) => [e.id, e]));

// Can this athlete be given this exercise on this day? The only place that decides, for the plan and for every swap in it.
export function canDo(e, athlete, { supervised = false, legs = true } = {}) {
  if (!e.kit.every((k) => athlete.kit.includes(k)) || (e.any && !e.any.some((k) => athlete.kit.includes(k)))) return false;
  if (e.space === 'room' && athlete.space !== 'room') return false;
  if (e.legs && !legs) return false;
  if (e.loaded && !supervised) return false;
  if (e.full && !(athlete.pullups >= 3)) return false;
  if (!e.move) return true;
  return athlete.moves[e.move] === 'yes';
}

// What can be practised in this session: two movements at a time, an adult there for a weight, a jump or a throw, no legs the day
// before a hard combat day, and room to do it. Practice is extra and light. The training itself uses only what the athlete does well.
const LEG_MOVES = ['lunge', 'loadedsquat', 'loadedhinge', 'landing', 'swing'], ROOM_MOVES = ['carry', 'swing'];
export const canPractise = (athlete, { supervised = false, legs = true } = {}) => teachingNow(athlete.moves).now.filter((m) => m !== 'running' && (supervised || !needsAdult(m, athlete.age)) && (legs || !LEG_MOVES.includes(m)) && (athlete.space === 'room' || !ROOM_MOVES.includes(m)) && !(m === 'throwing' && !athlete.kit.includes('wall')));
export const legMove = (m) => LEG_MOVES.includes(m);

// Conditioning that isn't running. Each needs its kit and a "yes" for using it. The floor circuit needs neither.
export const MACHINES = Object.freeze({
  assaultbike: { name: 'the bike', kit: 'assaultbike', easy: true, how: 'Sit tall and keep the pedals turning. On an assault bike, push and pull with your arms too.' },
  skierg: { name: 'the SkiErg', kit: 'skierg', easy: true, how: 'Tall start, hands high. Pull down past your hips by folding at the waist, then stand tall again.' },
  ropes: { name: 'the battle ropes', kit: 'ropes', easy: false, how: 'Soft knees, tall chest. Small quick waves, one arm then the other. Keep breathing.' },
});
export const machinesFor = (athlete, { easy = false } = {}) => Object.keys(MACHINES).filter((m) => athlete.kit.includes(MACHINES[m].kit) && athlete.moves[m] === 'yes' && (!easy || MACHINES[m].easy));
export const FLOOR_CIRCUIT = 'the floor circuit';
export const FLOOR_CIRCUIT_HOW = 'Change every 30 seconds: fast marching on the spot, bodyweight squats, push-ups from the knees, marching again. Nothing leaves the ground, so it suits a small room.';
export const canRunHere = (athlete) => (athlete.moves.running === 'yes' || (athlete.moves.running === 'learning' && teachingNow(athlete.moves).now.includes('running'))) && (athlete.route === true || athlete.kit.includes('treadmill'));

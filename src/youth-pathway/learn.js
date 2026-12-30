// LEARNING A NEW EXERCISE — for every athlete, not only the youth pathway.
//
// Not knowing an exercise isn't the same as not having it. For anything new the app gives three choices:
//   Teach me           a few steps, light and slow, with what to look for. It goes into training only as practice.
//   Use another        the plan covers that movement a different way, and asks again when the next plan is made.
//   Leave it out       gone, covered another way, and not asked again.
// Two new movements at a time: more than that and none of them gets enough practice. Nobody is moved on by the calendar. A step
// is passed after two good practices on different days. Under 18, anything with a weight, a jump or a throw is practised only
// with a qualified adult there, and that adult says when it's good.
export const CHOICES = Object.freeze({ yes: 'I do this well', learning: 'Teach me', other: 'Use another for now', no: 'Leave it out' });
export const LEARN_AT_ONCE = 2, GOOD_TO_PASS = 2;
const L = (steps, watch, ready, o = {}) => Object.freeze({ steps: Object.freeze(steps.map(([name, how, dose]) => Object.freeze({ name, how, dose }))), watch: Object.freeze(watch), ready, weight: false, fast: false, ...o });
// In the order they're taught when several are waiting: the ones that make the others easier come first.
export const LEARN = Object.freeze({
  running: L([
    ['Walk tall', 'Walk briskly for ten minutes. Tall chest, arms swinging, quiet feet.', '10 minutes'],
    ['Walk and jog', 'Jog one minute, walk one minute. Short steps, landing under you. Slow enough to talk.', '8 times'],
    ['Easy jog', 'Jog for longer, with the same quiet feet, still able to talk.', '10 minutes'],
  ], ['Feet slapping the ground: take shorter, quicker steps.', 'Out of breath: slow down. Easy is the point.'], 'You can jog ten minutes and chat the whole way.'),
  lunge: L([
    ['Hold on to something', 'Split stance, one hand on a wall. Lower halfway and come up slowly.', '2 × 5 each side'],
    ['No hands', 'The same, both hands on your hips.', '2 × 6 each side'],
    ['All the way', 'Lower until the back knee is just off the floor, then push up through the front foot.', '2 × 8 each side'],
  ], ['Front knee falling inwards: point it over your middle toes.', 'Wobbling: feet wider apart, like train tracks.'], 'Eight each side, no wobble, no knee pain.'),
  pushup: L([
    ['Hands on a table', 'Hands on a sturdy table or wall bar, body straight. Lower your chest to the edge and push away.', '2 × 8'],
    ['From the knees', 'On the floor, knees down, straight from knees to head.', '2 × 8'],
    ['Slow lowers', 'From your toes, lower for four seconds. Knees down to come back up.', '3 × 4'],
    ['Full push-up', 'Down and up from your toes. Knees down the moment your hips sag.', '2 × 4'],
  ], ['Hips sagging: squeeze your backside and brace your stomach.', 'Elbows flared straight out: keep them about halfway to your sides.'], 'Five full push-ups with a straight body.'),
  hang: L([
    ['Feet on the floor', 'Hold the bar with your feet still taking some of your weight. Pull your shoulders down away from your ears.', '3 × 10 seconds'],
    ['Feet off', 'Lift your feet. Step down before your grip goes: never drop.', '3 × 10 seconds'],
    ['Longer', 'The same, shoulders down the whole time.', '3 × 20 seconds'],
  ], ['Shoulders up by your ears: pull them down first.', 'Swinging: cross your ankles and squeeze your legs.'], 'Twenty seconds with your shoulders pulled down and no shoulder pain.'),
  row: L([
    ['The position, no weight', 'One hand on your thigh, flat back. Pull your elbow to your hip and pause.', '2 × 8 each side'],
    ['Very light', 'The same with a weight you could lift 20 times.', '2 × 8 each side'],
    ['Light', 'A little heavier, lowered for two seconds each time.', '2 × 8 each side'],
  ], ['Twisting to lift it: it’s too heavy.', 'Round back: bend your knees more and lift your chest.'], 'Eight smooth ones each side without your body turning.', { weight: true }),
  loadedsquat: L([
    ['Squat to a chair', 'No weight. Sit back until you touch the chair, then stand.', '2 × 8'],
    ['Weight at your chest', 'A very light weight held against your chest, still touching the chair.', '2 × 6'],
    ['Take the chair away', 'The same light weight, as deep as feels good.', '2 × 8'],
  ], ['Heels lifting: feet a bit wider, toes turned out slightly.', 'Chest dropping: hold the weight closer.'], 'Eight smooth ones, heels down, no pain.', { weight: true }),
  loadedhinge: L([
    ['Hips back to the wall', 'No weight. Stand a foot from a wall and push your hips back until they touch it. Flat back.', '2 × 8'],
    ['Broomstick on your back', 'Hold it along your spine: head, upper back and hips stay touching it.', '2 × 8'],
    ['Light weight from a step', 'Weight on a low step between your feet. Hips back, long arms, stand tall.', '2 × 6'],
    ['From the floor', 'The same light weight from the floor.', '2 × 6'],
  ], ['Knees doing all the bending: push your hips back first.', 'Back rounding: lift it from higher up.'], 'Six from the floor with the same flat back every time.', { weight: true }),
  loadedpush: L([
    ['Arms only', 'Lie on your back, knees bent. Press your empty fists up and lower until your upper arms touch the floor.', '2 × 8'],
    ['Very light', 'The same with weights you could press 20 times. An adult passes them to you and takes them back.', '2 × 8'],
    ['Light', 'A little heavier, lowered for two seconds.', '2 × 8'],
  ], ['Wrists bending back: knuckles to the ceiling.', 'Elbows out wide: halfway to your sides.'], 'Eight smooth ones, both arms together.', { weight: true }),
  overhead: L([
    ['No weight', 'One knee down. Press your empty fist up until your arm is by your ear.', '2 × 8 each side'],
    ['Very light', 'The same with a weight you could press 20 times.', '2 × 6 each side'],
    ['Light', 'A little heavier. Ribs down, no leaning.', '2 × 6 each side'],
  ], ['Leaning back: squeeze the backside on the kneeling side.', 'It hurts your shoulder: stop, and leave this one out.'], 'Six each side without leaning.', { weight: true }),
  carry: L([
    ['Stand and hold', 'A light weight in one hand. Stand tall without leaning.', '2 × 15 seconds each side'],
    ['Slow walk', 'Walk ten metres, tall, slow steps.', '2 each side'],
    ['Further', 'Walk 15 to 20 metres.', '2 each side'],
  ], ['Leaning away from the weight: it’s too heavy.', 'Holding your breath: count your steps out loud.'], 'Twenty metres each side, tall the whole way.', { weight: true }),
  landing: L([
    ['Rise and drop', 'Go up on your toes, then drop into a small squat and freeze.', '2 × 4'],
    ['Tiny jump', 'Leave the floor by a few centimetres. Land softly and freeze for two seconds.', '2 × 3'],
    ['Small jump', 'A little higher, still silent, still frozen.', '2 × 3'],
  ], ['Loud landing: bend your knees and hips more.', 'Knees knocking together: smaller jump, knees over toes.'], 'Three in a row that nobody can hear.', { fast: true }),
  throwing: L([
    ['Roll it', 'Two metres from the wall. Push a light ball to the wall gently and let it roll back.', '2 × 5'],
    ['Easy push', 'From your chest at half effort. Let it drop, pick it up.', '2 × 5'],
    ['Quick push', 'Quicker, from your whole body. Let it drop: never catch it coming back.', '2 × 4'],
  ], ['Catching the rebound: don’t. That’s how fingers get hurt.', 'Only using your arms: push from your feet.'], 'Four quick, straight throws in a row.', { fast: true }),
  pullup: L([
    ['Shoulders first', 'Hang, then pull your shoulders down without bending your arms.', '3 × 5'],
    ['Hold at the top', 'Step up so your chin is over the bar. Take your weight and hold.', '3 × 5 seconds'],
    ['Slow lowers', 'From the top, lower for four seconds. Step back up each time.', '3 × 3'],
    ['The first full one', 'From a hang, pull until your chin is over the bar.', '3 × 1'],
  ], ['Jumping up to the bar: use a step.', 'Swinging: stop, hang still, start again.'], 'Three full pull-ups in a row, no swing.'),
  swing: L([
    ['Learn the deadlift first', 'Finish “Lifting a weight from the floor” before this one.', 'when it’s passed'],
    ['Hike and stop', 'A light bell. Swing it back between your legs, then put it down in front of you.', '3 × 4'],
    ['One at a time', 'Hike, snap your hips, let it float, put it down.', '4 × 1'],
    ['Join them up', 'Five in a row. Your arms only guide it.', '3 × 5'],
  ], ['Lifting with your arms: it’s a hip snap, not a raise.', 'Squatting it: hips go back, not down.'], 'Five in a row that look the same, with your coach watching.', { weight: true, fast: true }),
  skierg: L([
    ['Arms and shoulders', 'Tall, hands high, pull to your hips. Slow.', '2 minutes'],
    ['Add the fold', 'Hands come down as your hips go back. Stand tall again before the next pull.', '3 minutes'],
    ['Easy and steady', 'The same rhythm, still able to talk.', '5 minutes'],
  ], ['Arms doing it all: fold at the hips.', 'Rushing back up: take twice as long up as down.'], 'Five steady minutes without your shoulders burning.'),
  assaultbike: L([
    ['Set the seat', 'Knee nearly straight at the bottom of the pedal.', '1 minute'],
    ['Legs only', 'Easy pedalling, hands resting.', '3 minutes'],
    ['Arms and legs', 'Push and pull with your arms as you pedal, still able to talk.', '5 minutes'],
  ], ['Hips rocking: lower the seat.', 'Racing off: the harder you push, the harder it gets.'], 'Five easy minutes, arms and legs together.'),
  ropes: L([
    ['Stand and hold', 'Soft knees, hips back a little, hands low.', '2 × 15 seconds'],
    ['Small waves', 'One arm, then the other. Small and quick.', '4 × 10 seconds'],
    ['Longer', 'The same waves, breathing the whole time.', '4 × 20 seconds'],
  ], ['Big slow waves: make them smaller.', 'Holding your breath: breathe out on every other wave.'], 'Twenty seconds of even waves, still breathing.'),
});
export const LEARN_ORDER = Object.freeze(Object.keys(LEARN));
// Which movements are being taught now, and which are waiting. A swing waits until lifting from the floor is known.
export function teachingNow(moves) {
  const asked = LEARN_ORDER.filter((m) => moves?.[m] === 'learning' && !(m === 'swing' && moves.loadedhinge !== 'yes'));
  return { now: asked.slice(0, LEARN_AT_ONCE), waiting: LEARN_ORDER.filter((m) => moves?.[m] === 'learning' && !asked.slice(0, LEARN_AT_ONCE).includes(m)) };
}
export const needsAdult = (move, age) => age < 18 && !!LEARN[move] && (LEARN[move].weight || LEARN[move].fast);
// Where the athlete is. `practices`: [{ date, good, adult }]. The date counts once; a practice that wasn't good never counts.
export function learnState(move, practices, { age = 18 } = {}) {
  const plan = LEARN[move]; if (!plan) return null;
  const adult = needsAdult(move, age), good = new Set((Array.isArray(practices) ? practices : []).filter((x) => x && x.good === true && /^\d{4}-\d{2}-\d{2}$/.test(x.date) && (!adult || x.adult === true)).map((x) => x.date)).size;
  const passed = Math.min(plan.steps.length, Math.floor(good / GOOD_TO_PASS)), done = passed >= plan.steps.length;
  return { step: done ? plan.steps.length : passed + 1, of: plan.steps.length, now: done ? null : plan.steps[passed], done, left: done ? 0 : GOOD_TO_PASS - (good % GOOD_TO_PASS), watch: plan.watch, ready: plan.ready, adult };
}

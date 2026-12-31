/* THE WORDS ON THE FLEXIBLE PLAN'S EXERCISE CARDS: its everyday name, and how to do it in three or four short lines.
   Display only. The saved plan keeps its own wording, because saved plans are checked against it, and anything the plan
   adds for the day (a recovery week, a paired lift, a faster rep) still shows under these lines (todayCue).
   `ask`: something that has to be true before you do it at all. It's shown first, as a warning. `clip`: the finished clip
   of the same movement, where the catalogue doesn't name one. */
const h = (name, how, more = {}) => Object.freeze({ name, how: Object.freeze(how), ...more });
export const EXERCISE_HOW = Object.freeze({
  goblet: h("Goblet squat", ["Hold one dumbbell upright against your chest, elbows down.", "Feet about shoulder width. Take a breath and brace.", "Sit down between your hips, knees following your toes, as deep as you can control.", "Stand up smoothly."]),
  "back-squat": h("Back squat", ["Bar on your upper back in a rack, safety pins set just below your lowest point.", "Brace, then sit down under control with your knees following your toes.", "Go as deep as you can without losing your back position.", "Drive up without bouncing."]),
  lunge: h("Walking lunges", ["Take a controlled step forward.", "Bend both knees until the back knee is near the floor, body upright.", "Push through the front foot, stand and steady yourself before the next step.", "Do both sides."]),
  "bodyweight-squat": h("Bodyweight squat", ["Feet about shoulder width on level floor.", "Sit back and down, knees following your toes, as deep as is comfortable.", "Stand up smoothly. Stop when your balance or form goes."]),
  "trap-deadlift": h("Trap bar deadlift", ["Stand in the middle of the bar and grip both handles evenly.", "Brace, back flat, arms straight.", "Push the floor away and stand tall.", "Lower under control and reset before every rep."]),
  rdl: h("Romanian deadlift", ["Stand tall holding the bar, knees soft.", "Push your hips back and slide the bar down close to your legs, back flat.", "Stop when you feel a strong stretch in your hamstrings, or before your back rounds.", "Drive your hips forward to stand."]),
  "db-rdl": h("Dumbbell Romanian deadlift", ["Hold a dumbbell in each hand in front of your thighs, knees soft.", "Push your hips back and lower the weights close to your legs, back flat.", "Stop at a strong stretch in your hamstrings, or before your back rounds.", "Drive your hips forward to stand. Don’t copy a barbell weight."]),
  "unloaded-hip-hinge": h("Hip hinge", ["Feet hip width, knees softly bent. No weight.", "Send your hips back, keeping your back long and flat.", "Stand up again. Go less far if you lose control."]),
  bench: h("Bench press", ["Flat bench in a rack, safety pins set just below chest height.", "Feet flat, shoulder blades pulled back and down.", "Lower the bar to your chest under control.", "Press up without bouncing it. Don’t make do with a bench or supports that aren’t secure."]),
  "flat-db": h("Dumbbell bench press", ["Flat, locked bench. Pick the dumbbells up from your thighs as you lie back.", "Feet flat, shoulder blades back, wrists over elbows.", "Lower under control to a comfortable depth, then press smoothly.", "Log the weight of one dumbbell."]),
  "db-floor-press": h("Dumbbell floor press", ["Lie on clear, firm floor with your knees bent.", "Wrists over elbows. Lower until your upper arms gently touch the floor.", "Press up smoothly, without bouncing.", "Log the weight of one dumbbell."], { ask: "Stop if you can’t get in or out of position safely, or your shoulder hurts." }),
  "incline-db": h("Incline dumbbell press", ["Lock the bench at about 30 degrees. Never prop one up with plates or furniture.", "Feet flat, shoulder blades back, wrists over elbows.", "Lower the dumbbells under control to the sides of your upper chest.", "Press up smoothly. Log the weight of one dumbbell."]),
  pushup: h("Push-ups", ["Hands under your shoulders, body in one straight line.", "Lower your chest under control.", "Press up without your hips sagging. Stop when your form goes."]),
  "knee-pushup": h("Kneeling push-ups", ["Hands and knees on a comfortable floor, straight from shoulders to knees.", "Lower only as far as you can control.", "Press back up. Stop when your form goes."]),
  "chest-row": h("Chest-supported dumbbell row", ["Lock the bench at about 30 degrees and lie face down on it.", "Let your arms hang, then pull your elbows back towards your hips.", "Squeeze your shoulder blades, then lower slowly.", "Keep your chest on the bench throughout. Log the weight of one dumbbell."]),
  "one-arm-row": h("One-arm dumbbell row", ["One knee and one hand on a steady flat bench, back flat.", "Pull the dumbbell to your hip.", "Lower slowly. Do both sides.", "Log the weight of the one dumbbell, and the side that did fewer reps."]),
  "thigh-row": h("One-arm row, braced on your thigh", ["Stand with one foot forward and rest that forearm on your front thigh, back flat.", "Pull the dumbbell in your other hand to your hip.", "Lower under control. Do both sides.", "Use a weight you can hold steady."]),
  "barbell-row": h("Bent-over barbell row", ["Take the bar from a safe rack height.", "Knees soft, hips back, back flat.", "Pull the bar to your lower ribs without jerking, then lower it slowly.", "Stop when your back position changes."]),
  pullup: h("Pull-ups", ["Hang from a secure bar, hands just outside shoulder width.", "Pull up smoothly until your chin clears the bar.", "Lower all the way under control. Stop short of failure."], { ask: "Only if you can already do them cleanly without pain. Don’t hang or jump to the bar if your shoulders hurt." }),
  "ring-row": h("Ring rows", ["Check the rings are secure. Lean back with your body in one straight line.", "Pull your chest to the handles.", "Lower under control. Stand more upright to make it easier."]),
  pulldown: h("Lat pulldown", ["Set the thigh pad so you’re held down.", "Pull the bar to your upper chest, elbows down.", "Let it back up slowly. Don’t swing, and don’t pull behind your neck."]),
  "rear-foot-split": h("Rear-foot-raised split squat", ["Back foot on a low, steady bench. Front foot far enough forward to balance.", "Lower straight down as far as you can control.", "Stand up through the front foot. Do both sides.", "Start light."], { clip: "bulgarian", ask: "Leave it out if you can’t balance, or anything hurts." }),
  "db-glute-bridge": h("Dumbbell glute bridge", ["Lie on your back, feet flat, a padded dumbbell held across your hips with both hands.", "Brace and lift your hips without arching your back.", "Pause at the top, then lower slowly."]),
  legcurl: h("Seated leg curl", ["Line your knees up with the machine’s pivot and secure the pads.", "Curl smoothly and pause.", "Return slowly."]),
  "overhead-press": h("Overhead press", ["Take a light bar from the rack at shoulder height.", "Brace, and press straight overhead without leaning back.", "Lower under control to your shoulders."], { ask: "Leave it out if lifting overhead hurts." }),
  "face-pull": h("Face pulls", ["Rope on a cable at about face height. Keep it light.", "Pull towards your face, elbows high and wide.", "Return slowly. No jerking."]),
  triceps: h("Overhead triceps extension", ["Hold one dumbbell in both hands above your head.", "Bend your elbows slowly to lower it behind your head.", "Straighten them again. Stay in a range that’s comfortable for your shoulders."]),
  woodchop: h("Cable woodchop", ["Cable set high, light weight. Stand side-on, feet wide.", "Pull down across your body, turning your hips and trunk together.", "Return under control. Do both sides."]),
  "copenhagen-knee": h("Copenhagen plank, knee on the bench", ["Forearm on the floor under your shoulder, top knee on a steady flat bench.", "Lift your hips until your body is straight. Rest the lower leg if you need to.", "Hold only while you can stay in line. Do both sides."], { clip: "copen_1" }),
  "neck-gentle": h("Gentle neck holds", ["Sit or stand tall, head level.", "Press your hand very gently against your forehead. Your head doesn’t move. Breathe normally.", "Then the back, then each side. All four are one set.", "Log the shortest hold."], { ask: "Only if a professional has said neck work is right for you. Stop for pain, dizziness, a headache or any other symptom." }),
  deadbug: h("Dead bug", ["Lie on your back, arms up, knees over hips, ribs down.", "Reach one arm back and the opposite leg out, slowly.", "Come back and change sides. Keep your lower back still and keep breathing."]),
  "side-plank": h("Side plank on your forearm", ["Elbow under your shoulder, body straight.", "Lift your hips and hold. Drop your knees to the floor to make it easier.", "Breathe normally. Stop before your hips drop. Do both sides."]),
  suitcase: h("Suitcase carry", ["Hold one weight at your side and stand tall.", "Walk steadily without leaning. Keep your route clear.", "Turn carefully and change sides."]),
  "chest-fly": h("Low-to-high cable fly", ["Cables set low, light weight, elbows soft.", "Bring your hands up and together in front of your chest.", "Return slowly. Don’t shrug."]),
  shrug: h("Dumbbell shrugs", ["Stand tall, dumbbells at your sides.", "Lift your shoulders straight up. Don’t roll your neck.", "Lower slowly."]),
  lateral: h("Lateral raise", ["Light dumbbells, elbows soft.", "Raise your arms out, slightly in front of you, to about shoulder height.", "Lower slowly without swinging."]),
  hammer: h("Hammer curls", ["Palms facing each other, elbows close to your sides.", "Curl up smoothly.", "Lower slowly. Don’t swing."]),
  "floor-calf": h("Calf raise on the floor", ["Stand tall on flat floor, a hand on the wall if you need it.", "Rise onto the balls of both feet and pause.", "Lower gently."]),
  "light-push-press": h("Push press", ["Very light bar from a secure rack, clear space overhead.", "Dip a little at the knees, then drive the bar up fast.", "Finish overhead under control. Bring it back to your shoulders and reset every rep.", "Stop at the first slow, unsteady or uncomfortable rep. Don’t work up to a heavy weight."], { ask: "Only if you’ve been taught it and it doesn’t hurt." }),
  "ball-chest": h("Medicine ball chest pass", ["Light ball, clear space, a wall that can take it.", "Ball at your chest. Push it hard at the wall.", "Let it drop, pick it up and reset. Don’t catch the rebound."]),
  "broad-jump": h("Broad jumps", ["Clear, non-slip floor. Swing your arms and jump forward.", "Land softly on both feet and hold still.", "Walk back and reset. Keep it well inside your best."], { ask: "Only if you can already land steadily without pain." }),
  "quick-stand": h("Quick stand, no jump", ["Sit into a shallow squat.", "Stand up as briskly as you can with your feet on the floor.", "Stop fully and reset before each rep. No jumping."], { ask: "Stop if it hurts or you lose your balance." }),
  "ball-rotation": h("Rotational medicine ball throw", ["Light ball, side-on to a wall, throwing area clear.", "Turn through your hips and feet and throw.", "Let it drop, pick it up and reset. Do both sides.", "Practise gently first."], { ask: "Not flat out if you’re unsure of the movement or anything hurts." }),
  "cat-camel": h("Cat-camel", ["On your hands and knees, slowly round your back.", "Then gently arch it the other way.", "Breathe, and stay in a comfortable range."]),
  "hip-switch": h("90/90 hip switches", ["Sit on the floor, knees bent, feet wide.", "Turn both knees slowly to one side, then the other.", "Lean on your hands if you need to."]),
});
/* the everyday name: the plan's own variation when it has one, never in capitals */
export function exerciseTitle(block) {
  const raw = block.variant || block.library || "";
  if (/[a-z]/.test(raw)) return raw;
  const known = EXERCISE_HOW[block.id];
  return known ? known.name : raw.charAt(0) + raw.slice(1).toLowerCase();
}
export const exerciseSteps = (block) => EXERCISE_HOW[block.id]?.how || null;
export const exerciseAsk = (block) => EXERCISE_HOW[block.id]?.ask || null;
export const exerciseClip = (block) => block.clip || EXERCISE_HOW[block.id]?.clip || null;
/* what today's plan adds to the standard cue, and nothing that's already said above */
export function todayCue(block, standard) {
  const cue = String(block.cue || "").trim(), base = String(standard || "").trim();
  if (!cue || !EXERCISE_HOW[block.id]) return cue;
  if (base && cue.startsWith(base)) return cue.slice(base.length).trim();
  return cue === base ? "" : null;
}
/* the plan's own additions, in short plain lines. Anything not listed is shown exactly as the plan wrote it. */
const PLAIN = [
  [/Alternate this with the .*?rest longer\./s, ""],
  [/Build toward the new range only when the earlier range was comfortable; keep the earlier range or use less load if needed\. Never force extra reps\./, "New rep range. Only go up if the last one felt comfortable."],
  [/Keep the load comfortable\. Increase reps only if the earlier range felt easy and the stated reserve remains; otherwise repeat the earlier range\. No automatic load increase\./, "Keep the weight comfortable. Add reps only if the last range felt easy."],
  [/Recovery week: choose a lighter or easier load and leave four to five clean reps in reserve; do not chase your normal weight\./, "Recovery week: go lighter and leave 4 to 5 reps in you."],
  [/Bodyweight only, and only if you can keep the prescribed reserve\. Repeat the earlier comfortable range, do fewer clean reps or stop instead of forcing the later target\. Never add weight\./, "Bodyweight only. Do fewer clean reps rather than force the target."],
  [/Hold one dumbbell in each hand in front of the thighs; hinge at the hips, keep knees soft, and keep both weights close\. Do not copy a barbell load\./, ""],
];
export function dayNote(block, standard) {
  const extra = todayCue(block, standard);
  let text = extra == null ? String(block.cue || "").trim() : extra;
  PLAIN.forEach(([a, b]) => { text = text.replace(a, b); });
  return text.replace(/\s+/g, " ").trim();
}
/* how hard, in a few words */
export function effortShort(block) {
  const e = block.effort;
  if (!e) return "";
  if (e.method === "rir") return "Leave " + e.min + (e.max !== e.min ? "–" + e.max : "") + " reps in you";
  if (e.method === "rpe") return "Effort " + e.target + (e.ceiling !== e.target ? "–" + e.ceiling : "") + " out of 10, the same every round";
  if (e.method === "talk") return "Easy: slow enough to talk in full sentences";
  if (block.unloaded) return "Bodyweight only. Stop with a few reps left in you";
  if (/Controlled landings or crisp throws/.test(e.cue || "")) return "Fast and clean. Stop before you slow down";
  if (/Keep posture steady/.test(e.cue || "")) return "Stop when your form changes";
  return e.cue || "";
}
export const clock = (s) => Math.floor(s / 60) + ":" + String(Math.round(s % 60)).padStart(2, "0");
/* the whole prescription on one line */
export function doseLine(block, { rest = null } = {}) {
  const side = block.side === "four-directions" ? " each way" : block.unilateral || block.side === "each" ? " each side" : "";
  if (block.sets) {
    const what = block.reps ? (block.reps[0] === block.reps[1] ? block.reps[0] : block.reps.join("–")) + " reps" : block.holdSeconds ? block.holdSeconds + " s hold" : block.distanceM + " m";
    const gap = rest ?? (block.alternateWith ? Math.max(120, block.restSeconds) : block.restSeconds);
    return block.sets + " × " + what + side + (gap && block.sets > 1 ? " · rest " + clock(gap) : "");
  }
  if (block.intervals) return block.intervals.count + " × " + clock(block.intervals.workSeconds) + " work · " + clock(block.intervals.restSeconds) + " easy";
  return block.minutes + " min";
}

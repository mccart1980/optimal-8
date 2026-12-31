import { cueApplies } from "./cardwords.js";

/* ================================================================
   THE SHORT STEPS OF THE FIXED PROGRAMME'S EXERCISES

   The library says everything about an exercise. On the card, in the
   gym, the athlete needs the three or four things to do. These are
   those, for every library entry too long to read between sets, said
   in the library's own words. The library's text is unchanged and one
   tap away on the same card ("Full guide").

   A step is a line, or [way, line] for a line that belongs to one way
   of doing the exercise:
     lower  slow lowering      paused  paused        fast  fast
     hold   the hold           lift    the slow lift
     down   high to low        up      low to high
   Today's card says which way it is, as it does for the library's
   own "Paused:" lines. Nothing here changes a prescription.
   ================================================================ */

const WAY = { lower: "Slow lowering:", paused: "Paused:", fast: "Fast:", hold: "The hold:", lift: "The slow lift:", down: "High to low:", up: "Low to high:" };

export const FIXED_HOW = {
  /* ---- the big lifts ---- */
  "BACK SQUAT": ["Bar across your upper back, feet about shoulder width.", "Sit down until your hips are just below your knees, then drive up hard.",
    ["lower", "Take five seconds to sit down."], ["paused", "Stop dead at the bottom for two seconds, three when the card says so. Stay tight, never resting on the pins."], ["fast", "Up as fast as the bar will move."],
    "Safety pins set just below your lowest point, every set."],
  "TRAP BAR DEADLIFT": ["Stand inside the bar, grip the handles, back flat, chest up.", "Drive the floor away and stand tall, then lower with control.",
    ["lower", "Take five seconds to lower."], ["paused", "Stop an inch off the floor for three seconds."], ["fast", "Lift as fast as the bar will move."]],
  "BENCH PRESS": ["Lie on the bench, feet flat, shoulder blades squeezed together.", "Lower the bar to your chest and press it back up.",
    ["paused", "Hold it still on your chest for two seconds."], "Pins at chest height, no collars."],
  "ROMANIAN DEADLIFT": ["Take the bar from the rack at hip height, hands just outside your legs.", "Knees soft, and they stay soft. Push your hips back, the bar close to your legs, your back flat.",
    "Go down until you feel a strong stretch behind your knees, about mid-shin.", "Drive your hips forward to stand tall."],
  "TOP TRIPLE": ["After the warm-up ramp, do sets of three, adding 2.5–5% each time.", "Stop when a set of three is hard but you could have done one or two more.",
    "Safety pins set, always. Never a true max."],
  "PUSH PRESS": ["Bar resting on the front of your shoulders.", "A quick, shallow dip of the knees.", "Drive the bar overhead with your legs and finish by pressing to straight arms.", "Lower it back to your shoulders under control."],
  "ONE-ARM LANDMINE PUSH PRESS": ["One end of a barbell in a landmine or a corner, the other at your shoulder in one hand. Split stance, the opposite foot forward.",
    "A quick dip of the knees, then drive hard with the legs and punch the bar up and forward to a straight arm.", "Lower it under control and reset. All the reps on one side, then the other.",
    "Every rep as fast as you can. A rep clearly slower than the first ends the set."],
  "LANDMINE PUNCH": ["One end of a barbell in a corner or landmine, the other end at your shoulder, in your stance.", "Step in off your back foot and punch the bar up and away in one movement.", "Never a slow press."],
  "LANDMINE ROTATION": ["Face the landmine, feet a bit wider than your shoulders, knees soft. Hold the bar just below the plate, arms straight out in front of your chest.",
    "Turn your hips and shoulders together and bring the bar down to just outside one hip. The far heel lifts and that foot pivots.",
    "Pull it back up through the middle and down to the other hip. About 2 seconds down to each hip.", "Arms stay straight. The turn comes from your hips and feet, never your lower back."],
  "SPLIT SQUAT, REAR FOOT ELEVATED": ["Back foot up on a bench behind you, a dumbbell in each hand.", "Drop straight down until your back knee nearly touches the floor.", "Drive up through your front heel.", "Weaker leg first."],
  "WEIGHTED DIPS": ["Parallel bars, weight on a belt.", "Lower until your shoulders are level with your elbows, chest slightly forward. No deeper.", "Press back up to locked arms.", "Leave two reps in you."],
  "PULL-UPS": ["Palms facing away, hands just outside shoulder width.", "From a dead hang, pull until your chin is over the bar.", "Lower all the way."],
  "RING DIPS": ["Hold yourself up on the rings with straight arms.", "Lower until your shoulders are level with your elbows.", "Press back up, turning your palms forward at the top."],
  "RING ROWS": ["Hang under rings set at hip height, body straight, heels on the floor.", "Pull your chest up to the rings, pause, lower slowly."],
  "NORDIC CURLS": ["Kneel with your heels held under something solid.", "Body straight from knees to head, lower yourself forward as slowly as you can.", "Catch yourself with your hands and push back up."],
  "SPANISH SQUAT HOLD": ["A thick band around the back of both knees, anchored to the rack in front of you.", "Lean back into it so your shins stay upright, and sit into a half squat.", "Hold dead still.", "It burns above the kneecap, never inside the knee."],
  "MUSCLE-UP LINE": ["Chest-to-bar pull-ups: pull fast until the bar touches your chest.", "Then muscle-up negatives: start above the bar and lower slowly through to a hang.", "Build to the full muscle-up: up and over the bar to straight arms."],
  "PISTOL LINE": ["The one-leg squat: stand on one leg, the other straight out in front.", "Sit down to a box and stand up without the free foot touching.", "Then holding a post, then free."],

  /* ---- throws and jumps ---- */
  "BENCH THROW": ["On a Smith machine, safety stops set so the bar rests a couple of centimetres above your chest.", "Light bar: lower it to the stops, then throw it so hard it leaves your hands.",
    "Catch it with soft elbows and lower it back to the stops. A missed catch lands on the stops, never on you.", "No Smith machine with adjustable stops: throw a 4–6 kg medicine ball off your chest at a wall."],
  "MEDICINE-BALL CHEST PASSES": ["Ball at your chest, about two metres from a wall.", "Throw it hard against the wall with both hands.", "Let it drop and pick it up off the floor. Never catch it coming back at you."],
  "MEDICINE-BALL DROPS": ["Lie on your back, knees bent, a 3 kg ball held at arm's length over your stomach.", "Breathe in, let it go, and breathe out hard through your teeth as you brace.",
    "It lands just above your belly button; catch it on the bounce. Never on the ribs.", "Drops 5 to 8 land a hand's width to each side, alternating."],
  "ROTATIONAL SCOOP THROW": ["Side-on to a solid wall, a 4–6 kg medicine ball held low at your back hip.", "Drive off your back foot and turn your hips through.", "Throw the ball into the wall as hard as you can, arms long.", "Let it drop, pick it up and reset. Both sides."],
  "ROTATIONAL SHOT-PUT THROW": ["Medicine ball at your shoulder, side-on to a wall in your stance.", "Drive off your back hip.", "Put the ball into the wall hard and flat, like a straight punch."],
  "KNEELING JUMP INTO BOX JUMP": ["Kneel tall on a mat, toes tucked under, a knee-high box about a metre in front of you.", "Swing your arms back, throw them forward and snap your hips through to land on your feet in a half squat.",
    "Straight away, jump onto the box as high as you can. Land soft and step down.", "Kneel again and start each rep still."],
  "SIDE BOUNDS": ["Stand on one leg and jump sideways as far as you can.", "Land on the other leg and hold it dead still for two seconds.", "On 45° weeks, jump forward and across at an angle.", "In the fast weeks there's no hold: bounce straight back the other way."],
  "FLYING SPRINTS, OUTSIDE": ["On a flat, clear straight of about 50 metres.", "Build up speed over 15 metres, sprint the next 20 flat out, ease down over the next 15.", "Walk back and rest 2½ minutes.",
    "Wet ground, colder than 5°C or hamstrings still sore: every run at 90%. Ice, frost or a hamstring twinge on the build-ups: no sprints that day."],

  /* ---- the trunk, the neck and the arms ---- */
  "AB WHEEL ROLLOUTS": ["On your knees, roll the wheel forward.", "Go only as far as your lower back stays flat.", "Pull it back."],
  "CABLE CRUNCHES": ["Kneel facing a high cable, the rope held either side of your head.", "Curl your ribs down towards your hips: your back rounds, your hips stay still.", "Uncurl slowly."],
  "CABLE WOODCHOP": [["down", "The cable at the top, a single handle. Stand side-on, feet wide, both hands on the handle above your near shoulder."], ["down", "Pull it down and across to the outside of your far knee."],
    ["up", "The cable at the bottom, the handle outside your near knee."], ["up", "Pull it up and across to above your far shoulder."],
    "Turn your hips and shoulders together, your back foot pivoting, then let it back under control.", "All the reps one side, then the other."],
  "DEAD BUG": ["Lie on your back, arms pointing at the ceiling, knees bent above your hips.", "Press your lower back into the floor and keep it there.", "Slowly lower one arm and the opposite leg to just above the floor.", "Bring them back, then the other pair."],
  "DUMBBELL SIDE BEND": ["Stand tall, one heavy dumbbell in one hand, the other hand on your head.", "Bend straight sideways towards the dumbbell as far as you can.", "Pull back up past upright with the side of your waist. No twisting, no leaning forward.", "All the reps one side, then the other."],
  "HANGING LEG RAISES": ["Hang from a bar and lift your legs to hip height or above without swinging.", "At the top, curl your hips up towards your ribs.", "Lower slowly."],
  "REVERSE CRUNCH": ["Lie on a flat bench holding its end behind your head, knees bent to a right angle above your hips.", "Curl your hips up off the bench, bringing your knees towards your chest.", "Lower slowly until your feet nearly touch the floor. No swinging."],
  "WEIGHTED DECLINE SIT-UP": ["On a decline bench, feet hooked under the pads, a plate held on your chest.", "Curl up one bit of your spine at a time until your chest faces your knees.", "Lower slowly all the way back."],
  "BACK EXTENSION": ["On the 45-degree back extension: hips on the pad, ankles under the rollers, arms crossed on your chest.", "Weeks 1–4: hold your body in a straight line from head to heels.",
    "From week 5: curl down slowly one bit of your spine at a time, then rise back to a straight line and no further.", "2 seconds at the top."],
  "LYING NECK CURLS": ["Lie face up on a bench, your head off the end.", "A folded towel and a light plate on your forehead, held with both hands.", "Let your head go back slowly, then curl your chin to your chest.", "Start with 2.5–5 kg; never jerk it."],
  "LYING NECK EXTENSIONS": ["Lie face down on a bench, your head off the end.", "A folded towel and a light plate on the back of your head, held with both hands.", "Lower your chin towards your chest, then lift your head until you're looking straight ahead.", "Start light; never jerk it."],
  "SIDE NECK RAISES": ["Lie on your side on a bench, your head off the end.", "Lower your ear slowly towards the floor, then lift it towards the ceiling as far as it goes.", "All the reps on one side, then the other.", "No weight to start. Never jerk it."],
  "CHEST-SUPPORTED SHRUG": ["Lie chest-down on a bench set at about 45°, a dumbbell in each hand hanging straight down.", "Arms straight, squeeze your shoulder blades together behind you and hold for a second.", "Let them spread apart to a full stretch.", "The elbows never bend: it's a shrug, not a row."],
  "LATERAL RAISE": ["A dumbbell in each hand at your sides.", "Raise them out to shoulder height, elbows leading, hands flat.", "Lower slowly."],
  "OVERHEAD TRICEPS EXTENSION": ["A rope on a high cable with your back to it, or one dumbbell held in both hands.", "Elbows pointing at the ceiling, lower behind your head to a full stretch.", "Straighten your arms. Keep your elbows still."],
  "PREACHER CURL": ["An EZ bar on a preacher bench, the backs of your upper arms flat on the pad, its top snug under your armpits.", "Take two seconds to lower until your arms are nearly straight. Never let the bar drop into the bottom.", "Curl until your forearms are upright."],
  "BEAR-HUG CARRY": ["Hug a heavy sandbag tight to your chest, or a heavy plate, or a dumbbell held upright.", "Elbows in, stand tall, walk 30 metres.", "Breathe short and sharp through your nose behind a braced stomach. Never let the brace go."],
  "FARMER'S CARRY": ["A heavy dumbbell in each hand.", "Stand tall, shoulders down.", "Short, quick steps for 30 metres without putting them down."],
  "COPENHAGEN LIFTS, BY LEVEL": ["Lie on your side, propped on your forearm, elbow under your shoulder. Top leg on a bench, bottom leg underneath it.", "Lift your hips in a second until your body is a straight line. Hold for 3 seconds.",
    "Lower for 3 until your hip touches down.", "Four, then the other side."],
  "STAR SIDE PLANK, BY LEVEL": ["A side plank on your forearm, elbow under your shoulder, body in a straight line.", "Lift your top leg straight up about 30 cm, toes pointing forward.", "Hold for 3 seconds, lower for 3. Your hips stay up the whole set.", "Four, then the other side."],

  /* ---- the tendon work: a hold or a slow lift ---- */
  "ACHILLES PUSHES": ["On the Smith machine, the safety stops set just above the bar so it can't rise.", "One leg: the ball of that foot on the edge of a plate, the heel a little below it, knee straight, the bar across your upper back.",
    "Ease in over a second, then push the ball of your foot down for 3 seconds, breathing out. Relax for 3.", "The bar doesn't move. Four pushes, then the other leg."],
  "KNEE PUSHES": ["On the leg extension, one leg: knee in line with the machine's pivot, the pad on the front of your ankle.", "Start with your knee bent to a right angle and the pin at the bottom of the stack.",
    "Ease in over a second, then push your shin into the pad for 3 seconds, breathing out. Relax for 3.", "Nothing moves. Four pushes, then the other leg."],
  "SINGLE-LEG CALF HOLD / SINGLE-LEG CALF RAISE, SLOW": ["On the Smith machine, the bar across your upper back, one foot on a step: the ball of the foot on the edge, the knee straight.",
    ["hold", "Push up until your heel is level with the edge, hold 3 seconds, then lower your heel below the edge for 3."], ["lift", "Rise for 3 seconds as high as you can, then lower for 3 until the heel is as low as it goes."],
    "Four, then the other leg.", "Log the weight on the bar."],
  "SINGLE-LEG SEATED CALF HOLD / SINGLE-LEG SEATED CALF RAISE, SLOW": ["On the seated calf raise machine, one foot on the platform, the ball of the foot on the edge, the pad on that thigh just above the knee.",
    ["hold", "Push up until your heel is level with the platform, hold 3 seconds, then lower your heel below it for 3."], ["lift", "Rise for 3 seconds as high as you can, then lower for 3 as low as it goes."], "Four, then the other leg."],
  "SINGLE-LEG KNEE HOLD / SINGLE-LEG LEG EXTENSION, SLOW": ["On the leg extension, one leg: your knee in line with the machine's pivot, the pad on the front of your ankle.",
    ["hold", "Lift until your shin is a third of the way up, hold 3 seconds, then lower until the weight just touches and rest 3."], ["lift", "Lift for 3 seconds until the leg is straight, then lower for 3 all the way down."], "Four, then the other leg."],
  "TOWEL CALF RAISE": ["The standing calf raise machine, a rolled towel under your toes.", "3 seconds up, 2 seconds at the top.", "3 seconds down, 2 seconds at the bottom stretch.", "Heavy enough that 10 is the most you could do."],
  "ANKLE TURN-OUT HOLD / ANKLE TURN-OUT, SLOW": ["Sit side-on to a cable set at its lowest, legs straight along the bench, the strap round the middle of the foot further from the cable.",
    "Turn the sole of that foot outward, away from the cable. The knee points at the ceiling, so only the foot turns.",
    ["hold", "As far as it goes, 3 seconds, then let it back for 3."], ["lift", "3 seconds out as far as it goes, 3 seconds back until the toes point towards the cable."], "Four, then turn round on the bench for the other foot."],
  "ANKLE TURN-IN HOLD / ANKLE TURN-IN, SLOW": ["Sit side-on to a cable set at its lowest, legs straight along the bench, the strap round the middle of the foot nearer the cable.",
    "Turn the sole of that foot inward, away from the cable, the knee pointing at the ceiling.",
    ["hold", "As far as it goes, 3 seconds, then let it back for 3."], ["lift", "3 seconds in as far as it goes, 3 seconds back."], "Four, then turn round for the other foot."],
  "TOE PULL HOLD / TOE PULL, SLOW": ["Sit on the floor facing a cable set at its lowest, legs straight, the strap over the top of the working foot near the toes.", "Pull your toes up towards your shin, the heel staying on the floor.",
    ["hold", "As far as they go, 3 seconds, then let them back for 3."], ["lift", "3 seconds up as far as they go, 3 seconds down until the foot points away from you."], "Four, then the other foot."],
  "CABLE TURN-OUT HOLD / CABLE TURN-OUT, SLOW": ["Stand side-on to a cable set at elbow height, the handle in the hand further from the machine.", "Elbow bent to a right angle and tucked in on a rolled towel. Turn your forearm outward: only the forearm turns.",
    ["hold", "Until it points a little past straight ahead, 3 seconds, then let it back across your stomach for 3."], ["lift", "3 seconds out as far as it goes, 3 seconds back."], "Four, then turn round for the other arm."],
  "CABLE TURN-IN HOLD / CABLE TURN-IN, SLOW": ["Stand side-on to a cable set at elbow height, the handle in the hand nearer the machine.", "Elbow bent to a right angle and tucked in on a rolled towel. Turn your forearm inward across your stomach.",
    ["hold", "Until your hand is in front of your stomach, 3 seconds, then let it back out for 3."], ["lift", "3 seconds in until your hand reaches your stomach, 3 seconds back out as far as it goes."], "Four, then turn round for the other arm."],
  "THUMBS-UP RAISE HOLD / THUMBS-UP RAISE, SLOW": ["Stand tall, a dumbbell in each hand by your sides, thumbs forward.", "Raise both straight arms forward and out in a V, thumbs up, to shoulder height and no higher. Shoulders down, no shrug.",
    ["hold", "3 seconds at shoulder height, then lower to your thighs for 3."], ["lift", "3 seconds up, 3 seconds down."]],
  "WRIST EXTENSION HOLD / WRIST EXTENSION, SLOW": ["Sit on the end of a bench, forearms on your thighs, wrists just past your knees, a dumbbell in each hand, palms down.", "Lift the backs of your hands as high as they go, your forearms staying on your thighs.",
    ["hold", "3 seconds up, then lower for 3."], ["lift", "3 seconds up, then 3 seconds down as low as they go."]],
  "WRIST CURL HOLD / WRIST CURL, SLOW": ["Sit on the end of a bench, forearms on your thighs, wrists just past your knees, a dumbbell in each hand, palms up.", "Curl your hands up as high as they go, your forearms staying on your thighs.",
    ["hold", "3 seconds up, then lower for 3."], ["lift", "3 seconds up, then 3 seconds down as low as they go, the dumbbells staying in your fingers."]],
  "THUMB-SIDE LEVER HOLD / THUMB-SIDE LEVER, SLOW": ["Stand tall, arms straight down by your sides. Hold each dumbbell at one end of its handle, so it sticks out in front of your hand.", "Keeping your arms straight, lift the front end by cocking your wrists up towards your thumbs.",
    ["hold", "As far as it goes, 3 seconds, then lower it for 3."], ["lift", "3 seconds up, 3 seconds down until it points at the floor."]],
  "LITTLE-FINGER-SIDE LEVER HOLD / LITTLE-FINGER-SIDE LEVER, SLOW": ["Stand tall, arms straight down by your sides. Hold each dumbbell at one end of its handle, so it sticks out behind your hand.", "Keeping your arms straight, lift the back end by cocking your wrists back towards your little fingers.",
    ["hold", "As far as it goes, 3 seconds, then lower it for 3."], ["lift", "3 seconds up, 3 seconds down until it points at the floor."]],
  "FOREARM TURN HOLD / FOREARM TURNS, SLOW": ["Sit on the end of a bench, forearms on your thighs, thumbs up, each dumbbell held at one end of its handle so it sticks straight up.", "Tip it in towards your other hand and back up, then out and back up: one each way. Elbows and forearms still.",
    ["hold", "Tip it halfway to flat, 3 seconds, then back to upright for 3."], ["lift", "3 seconds down as far as it goes, 3 seconds back."], "Four each way, in turn."],

  /* ---- the test weeks ---- */
  "THE TENDON NUMBERS / SINGLE-LEG LEG EXTENSION, HEAVIEST 5 / TOWEL CALF RAISE, HEAVIEST 5": ["5 sets: 2 warm-ups, then 3 heavy sets of 5. On the leg extension, one leg at a time, the right then the left.", "Warm-ups: 5 reps at about half the weight you'll start the heavy sets with, then 3 at about three-quarters.",
    "Heavy sets: after one where all 5 reps were clean, add the smallest step. After one where a rep wasn't, take one step off.", "2 minutes' rest between heavy sets. Log the heaviest weight you did 5 clean reps with."],
  "THE TENDON SYSTEM'S NUMBERS / ANKLE TURN-OUT, HEAVIEST 5 / CABLE TURN-OUT, HEAVIEST 5 / WRIST EXTENSION, HEAVIEST 5": ["Set up as usual. 5 sets each side, one side at a time, every rep 3 seconds up and 3 down.", "2 warm-ups: 5 reps at about half your starting weight, then 3 at about three-quarters.",
    "3 heavy sets of 5, with 2 minutes' rest once both sides have done each one.", "Add the smallest step after a set where all 5 reps were slow and full; take one off after one where a rep wasn't. Log each side's heaviest 5."],
  "PUSH PRESS SPEED TEST": ["The one-arm landmine push press with 20 kg on the bar, the same weight every time.", "The watch on the wrist that's pressing.", "Three reps as fast as you can, a full reset between each. Then three on the other side.", "Log each side's fastest rep, in metres a second."],
  "ROTATIONAL THROW FOR DISTANCE": ["Open floor, never towards a wall. The 4 kg ball at your shoulder, side-on in your stance.", "Drive off your back hip and throw it flat and as far as you can.", "Measure from your front foot to where it first lands.", "Three throws each side, a full breath between. Log the best of the six."],
  "JUMP CHECK": ["Lay a tape measure along the floor, its end on a line.", "Toes behind the line, swing your arms, jump as far forward as you can and land on both feet, dead still.", "Read the tape at the back of the heel nearer the line. Fall back or step and it doesn't count.", "Three jumps. Log the best, in centimetres."],

  /* ---- the engine ---- */
  "4-MINUTE INTERVALS ON THE TREADMILL": ["The treadmill set to 5%, the same treadmill and slope every week.", "Hard means 90–95% of your peak heart rate: you could say two or three words, no more.", "Easy between: walking or jogging on the same slope.", "Log the distance on the screen and your peak heart rate."],
  "ASSAULT BIKE BURSTS": ["On the assault bike, arms and legs together.", "Every burst absolutely flat out, easy spinning between.", "A burst clearly weaker than the one before: take an extra twenty seconds. Two in a row: stop there."],
  "PRESSURE ROUNDS, ARMS-ONLY THIRD MINUTE": ["Clear the bike's screen first.", "Bursts absolutely all out. Between them, a steady pace you could hold for the round.", "Minute three is arms only: feet on the pegs on the fork, legs still.", "Never stop. The timer says when to change."],
  "THE ARMS-ONLY TEST": ["Straight after the pressure round: clear the bike's screen and put your feet on the pegs.", "Three minutes on your arms alone, legs still, for the biggest total you can make. Start hard and hold on.", "Then two minutes easy, arms and legs.", "Log the total on the screen and your peak heart rate."],
  "ROUNDS ON THE ERG": ["On the bike or SkiErg, at the pace you could hold for the whole fight.", "Log the first and the last round.", "Rounds past your fight stop early if one drops below three-quarters of round one, or your posture goes."],
  "THE ROUNDS (FIGHT SIMULATION)": ["Each round is split into thirds: SkiErg, then assault bike, then medicine-ball slams (or the bag).", "A minute each for 3-minute rounds, forty seconds each for 2-minute rounds.", "Log the first round and the last.",
    "Your fight's rounds are always finished. Rounds past them stop early if one drops below three-quarters of round one, or your posture goes."],
  "THE ROUNDS, ARMS-ONLY FIRST THIRD": ["Each round is split into thirds: the assault bike with your arms only, feet on the pegs; then arms and legs; then medicine-ball slams (or the bag).", "A minute each for 3-minute rounds, forty seconds each for 2-minute rounds.",
    "Log the bike's calories for round one. Clear the screen in the rest before the last round, and log the last round's.", "Your fight's rounds are always finished. Rounds past them stop early if one drops below three-quarters of round one, or your posture goes."],
  "THE FIGHT-DAY REHEARSAL": ["Get up when you'll get up on fight day, and eat what you'll eat when you'll eat it.", "Do the warm-up you'll do.", "Then your fight's rounds at fight pace, at the hour the fight is on, with the corner minute in every rest.", "Anything that goes wrong today, fix before the day."],
  "THE ARMS CIRCUIT": ["The exercises back to back, twenty seconds between them.", "Ninety seconds after each round.", "Leave two reps in you on each.", "When every round reaches the top of the range, go up a dumbbell next time."],
  "THE SHOULDERS CIRCUIT": ["The exercises back to back, twenty seconds between them.", "Ninety seconds after each round.", "Leave two reps in you on each.", "When every round reaches the top of the range, go up next time."],
  "THE BRACE": ["The exercises back to back, twenty seconds between them.", "A minute after each round.", "The plank on your side is in the first two rounds only, 25 seconds a side."],
};

/* a step an athlete who knows the exercise still needs in front of them: a safety line */
export const SAFETY_STEP = /\bnever\b|\bpins?\b|\bcollars?\b|\bspotter\b|safety stops|no deeper|inside the knee/i;

/* The short steps of one library entry on today's card, or nothing: an
   entry without them is short enough to show as it is. `ctx` is what
   today's card says, its name and its prescription. Each step is
   { t, keep }: `keep` marks today's way of doing it and the safety
   lines, the steps that stay on the card once the exercise is known. */
export function fixedSteps(entry, ctx) {
  const all = entry && FIXED_HOW[entry.n];
  if (!all) return null;
  return all.filter((s) => typeof s === "string" || cueApplies(WAY[s[0]], "", ctx))
    .map((s) => (typeof s === "string" ? { t: s, keep: SAFETY_STEP.test(s) } : { t: s[1], keep: true }));
}

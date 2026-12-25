/* ================================================================
   THE UNIFORM STUDIO CLIPS (brief 80): the one look every exercise
   is moving to — the same bald, barefoot athlete in the same dark
   studio, his working muscles in red. Each clip was made from the
   exercise's own words and checked frame by frame against them and
   against the fault list (claude/clip-fault-list.txt in the Project)
   before it was packed. Two views each, 3/4 and side, square loops.
   Show me opens these first, ahead of every older picture of the
   same exercise. The files' SHA256 are in studio-uniform-sha.json and
   the test checks them byte for byte.
   (brief 91) A remade clip goes in a new folder, -u2 and on, never
   over the old files: the phone keeps each clip by its address once
   it has been watched, so only a new address brings the new clip.
   ================================================================ */
const BOTH = Object.freeze(["quarter", "side"]);
const clip = (id, muscles, note, v = 1) => Object.freeze({ folder: "uniform/" + id + "-u" + v, defaultView: "quarter", views: BOTH, muscles, note });

export const STUDIO_UNIFORM = Object.freeze({
  trap_bar: clip("trap_bar", "QUADS / GLUTES / HAMSTRINGS",
    "Push the floor away until hips and knees lock out together; no leaning back"),
  wrist_rocks: clip("wrist_rocks", "FOREARMS / HANDS",
    "Rock your shoulders over your hands and back: fingers forward, then turned back to your knees"),
  bear_walk: clip("bear_walk", "FRONT DELTS / TRICEPS / SERRATUS / ABS / QUADS",
    "On hands and feet, knees bent and off the floor; hips a little higher than your shoulders, back flat; step the opposite hand and foot together, hands landing quietly", 2),
  crab_walk: clip("crab_walk", "TRICEPS / REAR DELTS / GLUTES / HAMSTRINGS",
    "Knees bent, feet flat, hands on the floor behind you; lift your hips a few inches; walk feet first; opposite hand and foot together; then walk back, hands first"),
  low_walk: clip("low_walk", "QUADS / GLUTES",
    "Hands at your chest; sit down until your thighs are level with the floor; walk forward at that height in short steps, chest up; your head never bobs", 2),
  ring_support: clip("ring_support", "TRICEPS / CHEST / FRONT DELTS",
    "Arms locked, the rings still by your hips, shoulders pushed down away from your ears, body straight"),
  wrist_ext: clip("wrist_ext", "FOREARMS",
    "Palms down. Lift the backs of your hands as high as they go; forearms stay on your thighs"),
  wrist_curl: clip("wrist_curl", "FOREARMS / HANDS",
    "Palms up. Curl your hands up as high as they go; forearms stay on your thighs"),
  /* (brief 81) the rest of the wrist and forearm work */
  lever_thumb: clip("lever_thumb", "FOREARMS / HANDS",
    "Arms straight. Lift the front end by cocking your wrists up towards your thumbs"),
  lever_little: clip("lever_little", "FOREARMS / HANDS",
    "Arms straight. Lift the back end by cocking your wrists back towards your little fingers"),
  forearm_turns: clip("forearm_turns", "FOREARMS",
    "Tip it in, palm turning down, and back up; then out, palm turning up, and back up"),
  /* (brief 82) Monday evening: the hip pair and the primal practice */
  wrist_prep: clip("wrist_prep", "FOREARMS / HANDS",
    "On all fours, palms flat; rock forward and back with your fingers forward, then with them turned back towards your knees; then fingers forward again and lift your palms, fingers staying down"),
  copen_1: clip("copen_1", "INNER THIGHS / OBLIQUES",
    "Top knee on the bench or chair: lift your hips until your body is a straight line, hold 3 seconds, lower until your hip touches down"),
  star_1: clip("star_1", "GLUTES / OBLIQUES",
    "From your bottom knee, hips up; lift the top leg straight up about 30 cm, toes forward; hold 3 seconds, lower slowly"),
  dog_cobra: clip("dog_cobra", "CALVES / ABS",
    "Three slow breaths in each, one to the other"),
  high_bear: clip("high_bear", "FRONT DELTS / TRICEPS / ABS / HAMSTRINGS",
    "Hands and feet on the floor, hips high, knees soft; heels reaching down; press the floor away; walk the opposite hand and foot forward in short steps", 2),
  gorilla: clip("gorilla", "FOREARMS / HANDS",
    "A deep squat, feet wide, palms on the floor in front of you; move both hands a step to the side, then shuffle your feet after them; stay low; a few steps one way, then back", 2),
  /* (brief 85) Monday evening: the switches, the flow and the 90/90 */
  bear_crab: clip("bear_crab", "FRONT DELTS / TRICEPS / ABS / GLUTES",
    "From the bear, lift one hand and the opposite foot; turn your hips to the ceiling; step that foot through into the crab; reverse it back to the bear. Then the other side"),
  flow_1: clip("flow_1", "FRONT DELTS / TRICEPS / ABS / QUADS / GLUTES",
    "Four steps of the bear walk, then switch to the crab; four steps of the crab walk, then switch back to the bear; round again, turning the other way at each switch"),
  s9090: clip("s9090", "GLUTES / OUTER HIPS / INNER THIGHS",
    "Fold over the front shin, then sit tall and turn to the back leg"),
  /* (brief 86) Monday evening's range: the hang, the towel stretch and the neck turns */
  hang: clip("hang", "LATS / FOREARMS / HANDS",
    "Shoulders relaxed up by your ears, feet as light as you need"),
  towel: clip("towel", "ROTATOR CUFF / FRONT DELTS / TRICEPS / LATS",
    "The top hand pulls the bottom hand higher up your back"),
  neck_turns: clip("neck_turns", "NECK / UPPER TRAPS",
    "Turn, then ear to shoulder, then chin to chest; never forced"),
  /* (brief 87) Monday evening's range: the couch, hamstring and cross-body stretches, the frog and the lower back rotation */
  couch: clip("couch", "HIP FLEXORS / QUADS / GLUTES",
    "Squeeze the back leg's buttock and lift your chest tall"),
  hamstring: clip("hamstring", "HAMSTRINGS / CALVES",
    "Shuffle closer until the leg is straight up the frame"),
  frog: clip("frog", "INNER THIGHS / GLUTES",
    "Rock back and forward five times, then sit back and stay"),
  low_back: clip("low_back", "LOWER BACK / OBLIQUES / GLUTES",
    "Both shoulders stay down; the head turns the other way"),
  cross_body: clip("cross_body", "REAR DELTS / ROTATOR CUFF / UPPER BACK",
    "Pull the arm across by the elbow, at shoulder height"),
  /* (brief 88) Monday's core pair: the cable crunch */
  cable_crunch: clip("cable_crunch", "ABS / OBLIQUES",
    "The rope either side of your head: curl your ribs down towards your hips so your back rounds; your hips stay still"),
  /* (brief 94) the one-leg balance and reach, and the child's pose */
  balance: clip("balance", "CALVES / SHINS / FEET",
    "Arms folded, standing still on one leg"),
  leg_reach: clip("leg_reach", "CALVES / SHINS / FEET",
    "Touch forward, out behind, then behind and across; the standing heel stays down"),
  child: clip("child", "LATS / LOWER BACK",
    "Forward, then both hands walked to each side"),
  /* (brief 98) the trap bar shrug */
  tb_shrug: clip("tb_shrug", "UPPER TRAPS / FOREARMS / HANDS",
    "Arms straight: shrug your shoulders straight up towards your ears, hold, lower slowly; don't roll them"),
  /* (brief 101) the first home pushes: a push with no movement is shown as a held position */
  wrist_push: clip("wrist_push", "FOREARMS / HANDS",
    "The fist pushes up, the top hand presses down just as hard; nothing moves"),
  knee_push: clip("knee_push", "QUADS",
    "The strap from the chair's back leg to the front of your ankle; push the shin forward and up", 2),
  /* (brief 102) the other first home pushes, also shown as held positions */
  lever_push: clip("lever_push", "FOREARMS / HANDS",
    "Thumbs on top. The bottom fist pushes up, the top fist presses down; wrists straight"),
  turn_push: clip("turn_push", "FOREARMS / BICEPS / HANDS",
    "Try to turn both palms up, each hand stopping the other; then both palms down"),
  raise_push: clip("raise_push", "SIDE DELTS / FRONT DELTS / UPPER TRAPS",
    "Backs of your wrists against the door frame, thumbs forward; push both arms outward"),
  calf_push: clip("calf_push", "CALVES / FEET",
    "The strap under the ball of your foot and over your knee; push the ball of the foot down"),
  /* (brief 103) the toe pull push, shown as its held position */
  toe_pull: clip("toe_pull", "SHINS / FEET",
    "The top heel holds the toes down; the bottom foot pulls its toes up towards the shin"),
  /* (brief 105) the first of A2, the tendon holds: the back hold on the 45-degree bench */
  back_hold: clip("back_hold", "LOWER BACK / GLUTES / HAMSTRINGS",
    "Arms crossed: come up to a straight line from head to heels and hold it there"),
  /* (brief 106) A2: the single-leg knee hold on the leg extension */
  leg_ext_hold: clip("leg_ext_hold", "QUADS",
    "One leg: lift until your shin is a third of the way up and hold it there; then lower until the weight just touches"),
  /* (brief 107) the first main lift made from ChatGPT's five key pictures, the movement between them made here */
  squat: clip("squat", "QUADS / GLUTES",
    "Bar on your upper back; sit down between your heels until your hip crease is below the top of your knee; drive up as fast as the bar will go"),
  /* (brief 108) the Romanian deadlift, made the same way */
  rdl: clip("rdl", "HAMSTRINGS / GLUTES",
    "Knees soft, back flat: push your hips back, the bar close to your legs, to about mid-shin; then drive your hips forward"),
  /* (brief 109) the weighted chin-up and the pull-up, made the same way, seven key pictures each */
  chin_under: clip("chin_under", "LATS / BICEPS / UPPER BACK",
    "Palms toward you, hands shoulder width, weight on a belt: from a dead hang, pull until your chin clears the bar, then lower all the way"),
  pull_up: clip("pull_up", "LATS / BICEPS / UPPER BACK",
    "Palms away, hands just outside shoulder width: from a dead hang until your chin is over the bar, then all the way down"),
  /* (brief 110) the bench press, made the same way, nine key pictures; it takes over from the bench's Studio v4 in Show me */
  bench: clip("bench", "CHEST / TRICEPS / FRONT DELTS",
    "Feet flat, backside on the bench, shoulder blades squeezed together; lower to your lower chest, pause for a one-count, then press"),
  /* (brief 111) the weighted dip, made the same way */
  dip: clip("dip", "CHEST / TRICEPS / FRONT DELTS",
    "Lower until your shoulders are level with your elbows, chest slightly forward, then press back up to locked arms"),
  /* (brief 112) A2 continued: the thumbs-up raise (its in-between pictures lined up and levelled to its start picture here) and the cable toe pull */
  thumbs_raise: clip("thumbs_raise", "SIDE DELTS / FRONT DELTS / UPPER TRAPS",
    "Straight arms up in a V, halfway between ahead and out to the sides, thumbs up, to shoulder height and no higher"),
  toe_cable: clip("toe_cable", "SHINS / FEET",
    "The strap over the top of your foot near the toes: pull your toes up towards your shin, the heel on the floor"),
  /* (brief 113) A3: the single-leg seated calf raise, its eight pictures from Chat A slowed here to the card's 3 seconds up and 3 down */
  seated_calf: clip("seated_calf", "CALVES",
    "The pad on your thigh just above the knee: rise as high as you can, then lower the heel as low as it goes"),
  /* (brief 114) the weighted decline sit-up, from Chat B's six key pictures per view, the movement between them made here */
  decline_situp: clip("decline_situp", "ABS / HIP FLEXORS / OBLIQUES",
    "A plate on your chest: curl up one bit of your spine at a time until your chest faces your knees, then lower slowly"),
  /* (brief 115) from key pictures, the movement between them made here: the frog rocks (Chat B), the back extension and the
     single-leg calf raise (Chat A), the calf raise at the card's 3 seconds up and 3 down */
  frog_rocks: clip("frog_rocks", "INNER THIGHS / GLUTES",
    "Rock back to your heels and forward, slowly; stay back on the last one"),
  back_ext: clip("back_ext", "LOWER BACK / GLUTES / HAMSTRINGS",
    "A straight line from head to heels; from week 5 curl down slowly, then rise back up to the line and no further"),
  calf_smith: clip("calf_smith", "CALVES",
    "The ball of the foot on the edge: rise as high as you can onto your toes, then lower the heel below the edge"),
  /* (brief 115) the dead hang (Chat B), a held position: one picture per view, on the same bar and cameras as the pull-up */
  dead_hang: clip("dead_hang", "FOREARMS / HANDS / LATS",
    "Arms straight, feet off the floor, as few goes as you can"),
  /* (brief 116) from key pictures, the movement between them made here: the three neck lifts (Chat A, eight per view) */
  neck_curl: clip("neck_curl", "NECK",
    "Face up, head off the end, the plate on your forehead: let your head go back slowly, then curl your chin to your chest"),
  neck_ext: clip("neck_ext", "NECK / UPPER TRAPS",
    "Face down, head off the end, the plate on the back of your head: chin towards your chest, then lift until you're looking ahead"),
  side_neck: clip("side_neck", "NECK / UPPER TRAPS",
    "On your side, head off the end: lower your ear slowly towards the floor, then lift it towards the ceiling"),
  /* (brief 116) the loaded knee to wall and the star side plank's levels 2 and 3 (Chat B), which take over from their
     3D athlete pictures in Show me (studio-3d.js keeps them; a uniform clip opens first) */
  knee_wall_w: clip("knee_wall_w", "CALVES / SHINS / FEET",
    "The weight on your thigh just above the knee; drive the knee forward, heel down"),
  star_2: clip("star_2", "GLUTES / OBLIQUES",
    "From your feet, hips up: lift the top leg straight up about 30 cm, toes forward, hold 3 seconds, lower slowly"),
  star_3: clip("star_3", "GLUTES / OBLIQUES",
    "On your straight arm, the top arm to the ceiling: lift the top leg about 30 cm, toes forward, hold 3 seconds"),
  /* (brief 117) the seated reach (Chat A, eight per view) and the knee to wall, level 1 (Chat B, six per view), which opens
     ahead of its Google clip (studio-google.js keeps it) */
  seated_reach: clip("seated_reach", "HAMSTRINGS / LOWER BACK / CALVES",
    "Sit tall, then reach down your legs, chest leading; press your heels down, relax, reach further"),
  knee_wall: clip("knee_wall", "CALVES / SHINS / FEET",
    "Drive the front knee forward over your toes to the wall; the heel stays down"),
  /* (brief 118) the single-leg calf hold (Chat A, five per view): up to level, held, then 3 seconds down as the card says */
  calf_smith_hold: clip("calf_smith_hold", "CALVES",
    "Push up until your heel is level with the edge and hold it there; then lower the heel below the edge"),
  /* (brief 119) the cat-camel (Chat A, eight per view) and the floor hip extension (Chat A, six per view; its first picture
     given the same mat end as the rest here) */
  cat_camel: clip("cat_camel", "LOWER BACK / ABS / OBLIQUES",
    "Round the whole back up, then let it sink and look up; slow, no forcing"),
  floor_hip: clip("floor_hip", "GLUTES / HAMSTRINGS / HIP FLEXORS",
    "Hands behind you; push your hips forward and up until they're straight, knees down on the mat"),
  chin_over: clip("chin_over", "LATS / BICEPS / UPPER BACK",
    "Palms away. From a dead hang, chin over the bar, then lower slowly"),
  cs_row: clip("cs_row", "LATS / UPPER BACK / REAR DELTS",
    "Chest on the bench: row your elbows back towards your hips, squeeze, then lower to a full stretch"),
  landmine_press: clip("landmine_press", "FRONT DELTS / TRICEPS / CHEST",
    "Opposite foot forward: a quick dip of the knees, then drive with the legs and punch the bar up and forward to a straight arm"),
  dip_bw: clip("dip_bw", "CHEST / TRICEPS / FRONT DELTS",
    "Lower until your shoulders are level with your elbows, chest slightly forward, then press back up to locked arms"),
  preacher: clip("preacher", "BICEPS",
    "Upper arms flat on the pad: two seconds down until your arms are nearly straight, then curl until your forearms are upright"),
  hang_raise: clip("hang_raise", "ABS / HIP FLEXORS",
    "No swinging: lift your legs to hip height or above, curl your hips up towards your ribs at the top, lower slowly"),
  cs_shrug: clip("cs_shrug", "MIDDLE TRAPS / UPPER BACK",
    "Arms straight the whole time: squeeze your shoulder blades together behind you, hold, then let them spread apart"),
  lat_raise: clip("lat_raise", "SIDE DELTS / UPPER TRAPS",
    "Out to shoulder height, elbows leading, hands flat with your thumbs level with your little fingers; lower slowly"),
  tb_jump: clip("tb_jump", "QUADS / HAMSTRINGS / CALVES",
    "Dip and jump as high as you can holding the bar, land soft, reset"),
  bulgarian: clip("bulgarian", "QUADS / GLUTES",
    "Back foot up on the bench: drop straight down until the back knee nearly touches the floor, then drive up through the front heel"),
  deep_squat_3: clip("deep_squat_3", "GLUTES / INNER THIGHS / QUADS",
    "Hands free; both arms overhead for the last 30 seconds"),
  side_bend: clip("side_bend", "OBLIQUES",
    "Bend straight sideways towards the dumbbell as far as you can, then pull back up past upright; no twisting"),
  landmine_rot: clip("landmine_rot", "OBLIQUES / ABS / GLUTES",
    "Arms straight: swing the bar down to one hip by turning your hips and pivoting the back foot, then across to the other"),
  oh_tri: clip("oh_tri", "TRICEPS",
    "Back to the cable, elbows pointing at the ceiling and still: lower behind your head to a full stretch, then straighten your arms"),
  mb_drops: clip("mb_drops", "ABS / OBLIQUES",
    "Let the ball go and breathe out hard as you brace; it lands just above your belly button; catch it on the bounce"),
  cossack_1: clip("cossack_1", "INNER THIGHS / QUADS / GLUTES",
    "Holding the upright: sit all the way down over one leg, the other straight, toes up; pause 3 seconds"),
  cossack_2: clip("cossack_2", "INNER THIGHS / QUADS / GLUTES",
    "No support: sit all the way down over one leg, the other straight, toes up; pause 3 seconds"),
  cossack_3: clip("cossack_3", "INNER THIGHS / QUADS / GLUTES",
    "The weight held at your chest: sit all the way down over one leg, the other straight, toes up; pause 3 seconds"),
  /* (brief 128) Copenhagen lifts, level 3 */
  copen_3: clip("copen_3", "INNER THIGHS / OBLIQUES",
    "Top ankle on the bench or chair: lift your hips to a straight line and the bottom leg up to touch it; hold 3 seconds"),
  /* (brief 129) bench throw, high-to-low woodchop, Copenhagen lifts level 2 */
  bench_throw: clip("bench_throw", "CHEST / TRICEPS",
    "Lower the bar to the stops, throw it so hard it leaves your hands, catch it with soft elbows"),
  woodchop_hi: clip("woodchop_hi", "OBLIQUES / ABS",
    "Arms long: pull down and across to outside your far knee by turning hips and shoulders together, the back foot pivoting"),
  copen_2: clip("copen_2", "INNER THIGHS / OBLIQUES",
    "Top ankle on the bench or chair: lift your hips until your body is a straight line, hold 3 seconds, lower until your hip touches down"),
  /* (brief 130) the sled and three medicine-ball throws, joined as held pictures */
  sled: clip("sled", "QUADS / GLUTES / CALVES",
    "Lean into it at about 45 degrees and sprint, driving through your whole foot"),
  shotput_throw: clip("shotput_throw", "OBLIQUES / CHEST / TRICEPS",
    "Side-on, the ball at your rear shoulder: drive off the back hip and put it into the wall hard and flat"),
  scoop_throw: clip("scoop_throw", "OBLIQUES / GLUTES",
    "Side-on, the ball low at your back hip: drive off the back foot, turn your hips through and throw it into the wall, arms long"),
  far_throw: clip("far_throw", "OBLIQUES / GLUTES / CHEST",
    "Open floor, the ball at your rear shoulder: drive off the back hip and throw it flat and as far as you can"),
  /* (brief 131) hook throw, suitcase carry, dead bug, low-to-high woodchop, depth jump, broad jump */
  hook_throw: clip("hook_throw", "OBLIQUES",
    "The ball at chest height in bent arms: pivot hard off your lead leg and sling it sideways into the wall"),
  suitcase: clip("suitcase", "OBLIQUES / FOREARMS / TRAPS",
    "Walk tall with the weight in one hand; don't lean towards it or away from it"),
  dead_bug: clip("dead_bug", "ABS / OBLIQUES",
    "Lower back pressed into the floor: slowly lower one arm and the opposite leg to just above the floor, then the other pair"),
  woodchop_lo: clip("woodchop_lo", "OBLIQUES / ABS",
    "Arms long: pull up and across from outside your near knee to above your far shoulder, hips and shoulders turning together"),
  depth_jump: clip("depth_jump", "QUADS / CALVES",
    "Step off, don't jump off; the instant your feet touch, jump straight up as high as you can"),
  broad_jump: clip("broad_jump", "QUADS / CALVES",
    "Swing your arms and jump forward off both feet as far as you can; land soft and hold the landing still"),
  /* (brief 132) ankle turn-out, ab wheel rollout, Nordic curl */
  ankle_out: clip("ankle_out", "OUTER LOWER LEG",
    "The foot further from the cable: turn the sole outward, away from the cable; only the foot turns"),
  ab_wheel: clip("ab_wheel", "ABS / OBLIQUES / TRICEPS",
    "On your knees: roll the wheel forward only as far as your lower back stays flat, then pull it back"),
  nordic: clip("nordic", "HAMSTRINGS / CALVES / GLUTES",
    "Straight from knees to head: lower as slowly as you can, catch yourself with your hands, push back up"),
  /* (brief 133) ankle turn-in */
  ankle_in: clip("ankle_in", "SHIN / DEEP CALF",
    "The foot nearer the cable: turn the sole inward, away from the cable; only the foot turns"),
  /* (brief 134) cable turn-out */
  cable_out: clip("cable_out", "ROTATOR CUFF / REAR SHOULDER",
    "The hand further from the machine, elbow on the towel at your ribs: turn the forearm outward; only the forearm moves"),
  /* (brief 135) medicine-ball chest pass, kneeling jump into box jump, joined as held pictures */
  chest_pass: clip("chest_pass", "CHEST / TRICEPS",
    "The ball at your chest: throw it hard at the wall with both hands, catch it, repeat"),
  kneel_box: clip("kneel_box", "GLUTES / QUADS",
    "From kneeling, throw your arms forward and snap your hips through onto your feet; straight away, jump onto the box"),
  /* (brief 136) reaching roll (its 3/4 view as held pictures) and box jump, joined with clean switches */
  reach_roll: clip("reach_roll", "SHOULDER / ARM",
    "The red arm leads; head, shoulder, ribs and hips follow in turn"),
  box_jump: clip("box_jump", "QUADS / CALVES",
    "Quick dip, jump onto the box, land softly in a quarter squat, stand up, step down; never jump down"),
  /* (brief 137) the single-leg seated calf hold (Chat A, three per view): up, held 2 seconds at level, then down */
  seated_calf_hold: clip("seated_calf_hold", "DEEP CALF / CALF",
    "Push up until your heel is level with the platform and hold it there; then lower the heel below it"),
  /* (brief 138) Chat A: the towel turn-out push, a switch, then the turn-in push (each held 2 seconds; the clip cuts back to the start);
     and the behind-the-back shoulder stretch */
  shoulder_turn: clip("shoulder_turn", "ROTATOR CUFF / CHEST",
    "Elbows on your ribs. Pull the towel apart; then fists together and squeeze them in. Nothing moves"),
  behind_back: clip("behind_back", "FRONT SHOULDERS / CHEST / BICEPS",
    "Hands on the bench behind you, fingers back; slide your hips forward and let your chest lift"),
  /* (brief 139) Chat A: the seated turn (turn and hold, then a little further with the hands lifted, each held 1.5 seconds)
     and the towel calf raise (3 seconds up, 1 at the top, 3 down) */
  seated_turn: clip("seated_turn", "SIDES OF THE WAIST / LOWER BACK",
    "Turn as far as you can and hold; then a little further with no help from your arms"),
  towel_calf: clip("towel_calf", "CALVES / FEET",
    "A rolled towel under your toes: 3 seconds up, 2 at the top, 3 down, 2 in the bottom stretch"),
  /* (brief 140) Chat A: the cable turn-in, eight 3/4 pictures (three in-betweens added) and five side pictures with the machine behind the camera */
  cable_in: clip("cable_in", "FRONT SHOULDER / CHEST",
    "The hand nearer the machine, elbow on the towel at your ribs: turn the forearm in until your hand reaches your stomach"),
  /* (brief 141) Turkish get-up, both levels (Chat B): level 1 with the shoe on the fist, level 2 with the kettlebell in both views;
     the leg sweep, the rise to kneeling and the stand-up are joined with clean switches */
  getup_1: clip("getup_1", "SHOULDER / ARM / ABS",
    "A shoe balanced on your fist: onto the elbow, the hand, hips up, sweep the leg back to kneel, stand; then back down the same way"),
  getup_2: clip("getup_2", "SHOULDER / ARM / ABS",
    "The weight points at the ceiling all the way: onto the elbow, the hand, hips up, sweep the leg back to kneel, stand; then back down"),
  /* (brief 142) Pigeon (Chat B): tall, then the chest folds down over the front shin and back */
  pigeon: clip("pigeon", "GLUTES / OUTER HIP",
    "Front shin across, back leg straight behind; fold your chest down over the shin"),
  /* (brief 143) Seated hip march level 2 (Chat B): hands beside the knees, the straight right leg lifts the heel about 5 cm, holds 2 seconds, lowers */
  hip_march_2: clip("hip_march_2", "FRONT OF THE HIP / ABS",
    "Lift one heel 5 cm without leaning back, hold 2 seconds; hands beside your knees"),
  /* (brief 144) Seated hip march level 1 (Chat B): hands beside the hips, the same leg lift as level 2 */
  hip_march_1: clip("hip_march_1", "FRONT OF THE HIP / ABS",
    "Lift one heel 5 cm without leaning back, hold 2 seconds; hands beside your hips"),
});

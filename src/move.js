import { C, num, parseISO, mondayOf, iso } from "./ui.jsx";
import { isTestWeek } from "./range.js";

/* ================================================================
   OPTIMAL FIGHTER · MOVE — as data

   optimal-8-move.md, as the app runs it. Twelve weeks beside Strength,
   Power and Physique: a movement block every gym morning in place of
   the warm-up, RANGE five evenings, Session A on Wednesday evening and
   Session B on Sunday evening. Three phases (RESTORE, BUILD, OWN), the
   fifteen standards in weeks 1, 5, 9 and 13 and every eight weeks
   after, and a level on every move that has them. RANGE stays at full
   dose until the range standards are met; then THE KEEP.
   ================================================================ */

export const MOVE_NAME = "Optimal Fighter · Move";
/* week 1: the Monday it went in, unless Settings says otherwise */
export const MOVE_SINCE = "2026-11-16";
export const MOVE_PROGRAM_INTRO = "Twelve weeks to give you the best range of movement you can have in every joint, and to make you strong in every position you can get into: hips, lower back, mid-back, shoulders, knees, ankles and feet, neck and wrists, with balance, landing and getting up and down. Get there, own it, load it.";

/* the MOVE week a Monday falls in: none before it starts */
export const moveWeekOf = (mon, start) => {
  if (!mon || !start) return null;
  const a = iso(mondayOf(parseISO(start))), b = iso(mondayOf(parseISO(mon)));
  if (b < a) return null;
  return Math.round((parseISO(b) - parseISO(a)) / 604800000) + 1;
};
/* weeks 1–4 RESTORE, 5–8 BUILD, 9–12 OWN; OWN carries on after week 12 */
export const movePhase = (mw) => (!mw ? null : mw <= 4 ? "restore" : mw <= 8 ? "build" : "own");
export const MOVE_PH = {
  restore: { n: "RESTORE", c: C.moss, line: "Open every joint's range and own it with bodyweight. The lower back trained still. Tendons start loading." },
  build: { n: "BUILD", c: C.brass, line: "Load the end of every range. The back extension goes full range. Holds get longer." },
  own: { n: "OWN", c: C.oxide, line: "Strong in every position: heavier end-range loads, balance under load, the Jefferson curl once its gate is passed." },
};
/* the standards: weeks 1, 5, 9 and 13, then every eight weeks */
export const isMoveTestWeek = (mw) => !!mw && isTestWeek(mw);

/* ---------------- THE TENDON WORK ----------------
   From Monday 23 November: the lower pushes on three gym mornings with a
   day between, the upper pushes on Tuesday, Thursday and Sunday evenings,
   the hip pair twice a week and the towel calf raise once. Every push is
   eased in over a second, then 3 seconds as hard as you can, breathing
   out, and 3 seconds off; four pushes a set, one side at a time. The
   first two weeks at 8 out of 10; a red morning at half effort; Achilles
   or knee at 3 or more on Sunday's check, the lower pushes at 7 out of 10.
   tw is the week of the tendon work, 0 before it starts. */
export const TENDON_SINCE = "2026-11-23";
export const tendonWeekOf = (mon) => { if (!mon) return 0;
  const a = iso(mondayOf(parseISO(TENDON_SINCE))), b = iso(mondayOf(parseISO(mon)));
  return b < a ? 0 : Math.round((parseISO(b) - parseISO(a)) / 604800000) + 1; };
export const pushEffort = (tw, o) => (o && o.red ? "half effort, a red morning" : o && o.fw ? "half effort, the camp's final week"
  : o && o.trans ? "7 out of 10, the transition" : o && o.gate ? "7 out of 10, the tendon gate"
  : tw && tw <= 2 ? "8 out of 10, the first two weeks" : "as hard as you can");

/* ---------------- THE LEVELS ----------------
   Every move with levels starts at level 1. You own a level when the
   whole prescription is clean, no pain over 2 out of 10, two sessions
   running; then up. The pain rule takes it down. Kept in the log under
   LEVEL_KEY, by move. */
export const LEVEL_KEY = "move-lv";
export const LEVELS = {
  mv_9090: { n: "90/90 hip switches", l: ["Hands on the floor behind you", "Arms folded", "Arms folded, the back foot lifted for 3 seconds at each side"] },
  mv_cossack: { n: "Cossack squats", l: ["Holding a rack upright", "No support", "8–12 kg held at your chest", "16–20 kg", "24 kg or more"] },
  mv_birddog: { n: "Bird dog", l: ["6-second holds", "10-second holds", "10 seconds, drawing small squares with the hand and the foot"] },
  mv_spanish: { n: "Spanish squat hold", l: ["A quarter squat", "A heavier band", "Thighs level with the floor"] },
  mv_pry: { n: "Goblet squat pry", l: ["Holding a post with one hand", "The weight, heels flat", "45 seconds"] },
  mv_airplane: { n: "Hip airplanes", l: ["A hand on the rack", "No hand", "A 5 kg plate held at your chest"] },
  mv_elbow: { n: "Elbow to the ceiling", l: ["On all fours", "Kneeling on one knee, a light plate at your chest"] },
  mv_getup: { n: "Turkish get-up", l: ["No weight: a shoe balanced on your fist", "8 kg", "12 kg", "16 kg", "20 kg"] },
  mv_copen: { n: "Copenhagen", l: ["Knee on the bench", "Ankle on the bench", "Ankle on the bench, the bottom leg lifted to touch it"] },
  mv_star: { n: "Star side plank", l: ["From your bottom knee, the top leg straight", "From your feet", "On your straight arm, the top arm to the ceiling"] },
  mv_curlup: { n: "McGill curl-up", l: ["Elbows on the floor", "Elbows lifted", "Elbows lifted, a deep breath in and out during each hold"] },
  mv_bridge: { n: "Side bridge", l: ["From your knees", "From your feet", "Rolling through a front plank to the other side"] },
  mv_floor: { n: "Floor to standing", l: ["One hand", "No hands"] },
  mv_balance: { n: "One-leg balance", l: ["Eyes open", "Eyes closed", "Eyes closed, on a folded towel"] },
  mv_rnordic: { n: "Reverse Nordic", l: ["A short lean, about a quarter of the way", "Halfway", "As far as you can still pull back up from"] },
  mv_squat: { n: "Deep squat", l: ["Holding a post", "Hands free", "Both arms overhead for the last 30 seconds"] },
  mv_kneel: { n: "90/90 to kneeling", l: ["Hands down", "No hands", "No hands, a 3-second hold kneeling tall"] },
  mv_slr: { n: "Seated hip march", l: ["Hands beside your hips", "Hands beside your knees", "Hands off the floor"] },
  mv_turnout: { n: "Turn-out lifts", l: ["No weight", "A 1 kg weight in the hand"] },
  mv_ktw: { n: "Loaded knee to wall", l: ["No weight", "10 kg", "20 kg"] },
  mv_scalf: { n: "Single-leg calf raise", l: ["Bodyweight", "A 10 kg dumbbell in the same hand"] },
  /* ---- PRIMAL MOVEMENT, from Monday 14 December (primal.js): eight
     ladders. A level is a move: its name, then how to do it. The bear,
     the crab and the squat lines are the mornings' (a long, still back);
     the long line, the ape line, the switches, the rolls and the flow
     bend and twist, and are the evenings'. ---- */
  pm_bear: { n: "The bear line", l: [
    "Bear walk: on hands and feet, knees bent and off the floor, hips a little higher than your shoulders, back flat. Step the opposite hand and foot together in small steps, your hands landing quietly.",
    "Bear walk, every direction: the same walk forward, then backward, then sideways each way.",
    "Low tiger crawl: the bear walk with your knees an inch off the floor and your hips level with your shoulders, back flat as a table. Short steps; nothing sways.",
    "Elbow tiger crawl: the low tiger crawl on your forearms. Elbows under your shoulders, forearms flat on the floor and pointing forward, knees an inch off the floor, hips level with your shoulders. Crawl forward, the opposite elbow and knee moving together, in short steps; nothing sways.",
    "Gator crawl: a push-up held at the bottom, chest a hand's width off the floor, elbows bent and close to your ribs, body in one line. Travel forward like that, the opposite hand and foot moving together.",
    "Lizard crawl: from the gator crawl, reach one hand a long way forward and step the opposite foot up wide, its knee out to the side. Sink your chest low as your weight comes onto the front arm, then reach with the other hand. Long, slow, low steps, your hips turning as you go."] },
  pm_crab: { n: "The crab line", l: [
    "Crab walk: sit with your knees bent and feet flat, hands on the floor behind you, fingers pointing out to the sides. Lift your hips a few inches and walk feet first, the opposite hand and foot together; then walk back, hands first.",
    "Table crab walk: the crab walk with your hips lifted level with your knees and shoulders, like a table top, the whole way.",
    "Crab walk with toe touches: the table crab walk, and every third step stop, lift one hand and the opposite foot, and touch them together above you, hips staying up.",
    "Crab walk, every direction: the table crab walk forward, backward and sideways each way, with a toe touch at every turn."] },
  pm_squat: { n: "The squat line", l: [
    "Low walk: hands at your chest, sit down until your thighs are level with the floor, and walk forward at that height in short steps, chest up, your head never bobbing.",
    "Horse walk: feet wide apart, toes turned out a little, hands at your chest. Sit down between your knees until your thighs are near level with the floor, knees pushed out over your toes, back tall. Walk forward at that height: swing one foot round in a half circle past the other and set it down wide again. Your head never bobs.",
    "Duck walk: the same walk in a deep squat, hips below your knees, heels down as far as they go, chest up.",
    "Duck walk, every direction: forward, backward and sideways each way, staying deep.",
    "Frog jump: from the deep squat, hands on the floor between your feet. Jump forward and a little up, and land softly back in the deep squat, hands down again.",
    "Duck walk with a knee drop: each step, turn your back knee inward and down to touch the floor beside your front heel, then rise over the front foot and step through.",
    "Cossack flow: feet wide, hands up in front of your chest. Sit into a deep side lunge over your right foot, the left leg straight and its toes up. Lower your right knee to the floor beside your right foot, then rise back into the side lunge. Shift through the deep squat, staying low, into the side lunge over your left foot, and do the same that side. Back and forth, never standing up."] },
  pm_long: { n: "The long line", l: [
    "High bear walk: hands and feet on the floor, hips high, knees soft, heels reaching down. Walk the opposite hand and foot forward in short steps, pressing the floor away.",
    "Elephant walk: the same with your legs straight and your heels pressing towards the floor, arms straight. The same-side hand and foot move together, slowly.",
    "Walk-out and through: from standing, fold and walk your hands out until your body is one straight line. Let your hips sink and your chest lift between your arms. Then push your hips back up high and walk your feet to your hands.",
    "Hindu push-up: hands and feet on the floor, hips high, legs straight. Bend your elbows and swoop your chest down and forward between your hands, skimming the floor, then straighten your arms and lift your chest up through them, hips low, looking ahead. Push your hips back up high and go again. Slow, smooth, no sag at the bottom."] },
  pm_ape: { n: "The ape line", l: [
    "Gorilla shuffle: a deep squat, feet wide, knuckles or palms on the floor in front of you. Move both hands a step to the side, then shuffle your feet after them one at a time, staying low. A few steps one way, then back.",
    "Travelling ape: from the deep squat, put both hands on the floor to one side. Lean your weight onto them and hop both feet across to land softly in the squat beside your hands. Three one way, three back.",
    "Gorilla walk: from the deep squat, reach both hands forward to the floor, lean onto them and hop both feet up to land outside your hands. Keep going forward; turn round the same way.",
    "Travelling ape, hips high: the travelling ape with your hips lifting above your shoulders as your feet cross, legs swinging through the air, landing without a sound.",
    "Travelling ape with a pause: the hips-high ape, stopping for one second at the top: your weight on your hands, arms straight, hips above your shoulders, knees tucked, feet off the floor. Then land without a sound.",
    "Low cartwheel: on a mat or grass, with clear floor either side of you. Stand with your left side towards where you're going. Put your left hand on the floor beside your left foot, then your right hand beyond it, and let your legs follow over the top one at a time, bent and low: the right foot lands first, then the left. You finish side-on, a body length along. Then back the other way, right hand first. As it gets easy, lift your hips higher and straighten your legs."] },
  pm_switch: { n: "The switches", l: [
    "Bear to crab: from the bear, lift one hand and the opposite foot. Turn your hips to the ceiling and step that foot through underneath you, so you sit into the crab. Reverse it back to the bear. Then the other side.",
    "Side kick: from the bear, lift one hand and the opposite foot, turn onto the outside of your planted foot and kick the lifted leg straight out to the side, an inch off the floor, your free hand coming to your chest. Pull it back to the bear. Then the other side.",
    "Front kick: from the bear, turn right over as if to the crab, and kick the travelling leg straight out in front of you, heel off the floor, hips low. Reverse it back to the bear. Then the other side.",
    "Scorpion reach: from the bear, lift one foot and reach it up and over behind you towards the opposite side, your hips turning to the ceiling, both hands planted, chest opening. Bring it back under control. Then the other side.",
    "Scorpion switch: start the scorpion reach, and let the foot keep going over until it lands flat on the floor on the far side. Turn your chest up to the ceiling after it, the hand on that foot's side leaving the floor and coming down behind you, and sit into the crab. Go back the way you came: the same foot lifts and reaches back over, and you turn belly down into the bear. Then the other side.",
    "Bear to crab with a hop: the bear to crab switch as one quick movement. Both feet leave the floor for a moment as you turn, and land together, softly, in the crab. Stop there; then hop back to the bear the same way. Then the other side. Quick, light and quiet.",
    "Side kick with a hop: from the bear, hop both feet off the floor and land in the side kick, the kicking leg long and an inch off the floor. Stop there; hop back to the bear; then the other side. Quick, light and quiet."] },
  pm_roll: { n: "The rolls", l: [
    "Reaching roll: lie on your back, arms long above your head, legs long. Reach your right arm across your body to the floor on your left and let it pull your head, shoulder, ribs and hips over, one after the other, until you're face down; your legs stay heavy and do nothing. Reach the same arm back behind you to roll home. Then lead with the left arm. Then lead with a leg, your arms doing nothing.",
    "Rolling switch: sit in a ball, hugging your shins. Roll back onto your shoulder blades, never your neck, and rock forward up onto your feet into the deep squat. Then the same, turning as you rock up to land facing sideways.",
    "Side fall and roll: on a mat. From the deep squat, slide your right foot forward and across in front of you and sit down softly onto the outside of your right hip, close to your left heel. Keep rolling back along the right side of your back, chin tucked, your head never touching the floor, your right arm landing long on the mat beside you. Rock back up the same path into the squat. Then the left side.",
    "Shoulder roll from kneeling: on a mat or grass, never a hard floor. Kneel on your left knee, right foot flat in front. Curve your right arm like a wheel and set its outside edge on the floor between your knees; tuck your chin and turn your head to the left, away from it. Lean forward and roll along the arm, over the back of your right shoulder and diagonally across your back to your left hip, and come up into a crouch. Your head never touches the floor. Then the other side.",
    "Shoulder roll from a crouch: the same roll from a low squat on your feet, the rolling arm curved like a wheel, coming up onto your feet. On a mat or grass. Then the other side.",
    "Shoulder roll from the bear: from the bear, step one foot up beside your hands, curve the arm on that side like a wheel and roll over that shoulder, coming up onto your feet and straight back down into the bear. On a mat or grass. Then the other side."] },
  pm_flow: { n: "The flow", l: [
    "Flow 1, bear and crab: four steps of the bear walk, switch to the crab, four steps of the crab walk, switch back to the bear. Round again, turning the other way at each switch.",
    "Flow 2, add the squat: four steps of the bear walk, switch to the crab, four steps of the crab walk, switch back to the bear; hop both feet up to your hands into the deep squat and stand tall; then squat, hands to the floor, and hop back to the bear.",
    "Flow 3, add the ape: four steps of the bear walk, switch to the crab and back, hop your feet up into the deep squat, travelling ape twice to the right and twice to the left, hands down, and hop back to the bear.",
    "Flow 4, add the side kick: from the bear, side kick right, back to the bear, side kick left, back to the bear; four steps of the bear walk; hop up into the deep squat; travelling ape twice each way; hop back to the bear; switch to the crab and back.",
    "Flow 5, add the front kick and the long line: from the bear, side kick right, then on round into the front kick, so you finish in the crab; four steps of the crab walk; switch back to the bear; push your hips up into the long line and walk it four steps; hop up into the deep squat; travelling ape back to where you started. Then the other side.",
    "Flow 6, add the scorpion and the roll: from the bear, scorpion reach right and back; side kick left; front kick round into the crab; switch back to the bear; hop up into the deep squat; the rolling switch; travelling ape twice each way. Then the other side.",
    "Flow 7, add the lizard step and the crab reach: from the bear, step your right foot up flat outside your right hand, knee wide, and sink your chest low: the lizard step. Lift your right hand, turn over and kick your left leg through to the front, so you finish in the crab. Push your hips up high and reach one arm up and over towards the other side, the crab reach, once each side. Switch back to the bear; hop up into the deep squat; travelling ape back to where you started. Then the other side.",
    "Flow 8, add the shoulder roll and the hops: on a mat or grass. From the bear, bear to crab with a hop, and hop back; side kick right; hop up into the deep squat; shoulder roll forward from the crouch, up onto your feet; turn round; travelling ape, hips high, back to where you started; hands down and hop back to the bear. Then the other side.",
    "Free flow: no script. Any order, every move you own, both sides, without stopping until the bell.",
    "Free flow, changing speed: no script. Twenty seconds as quick and light as you can keep it quiet, then twenty seconds slow, round and round until the bell."] },
};
/* the primal ladders, in the order the documents list them */
export const PRIMAL_LINES = ["pm_bear", "pm_crab", "pm_squat", "pm_long", "pm_ape", "pm_switch", "pm_roll", "pm_flow"];
export const levelOf = (lv, id) => { const L = LEVELS[id]; if (!L) return null;
  const n = Math.round(Number((lv || {})[id]) || 1); return Math.max(1, Math.min(L.l.length, n)); };
export const levelLine = (lv, id) => { const L = LEVELS[id]; if (!L) return "";
  const n = levelOf(lv, id); return "LEVEL " + n + " OF " + L.l.length + " — " + L.l[n - 1]; };
/* one level up or down, kept inside the move's levels */
export const stepLevel = (lv, id, by) => { const L = LEVELS[id]; if (!L) return lv || {};
  return Object.assign({}, lv || {}, { [id]: Math.max(1, Math.min(L.l.length, levelOf(lv, id) + by)) }); };

/* (brief 58) one level up or down, as stepLevel, with the step kept and its
   day ({ d, id, by } in the record's h, the last 200), so Progress can say
   how many levels moved in the last four weeks. A step that changes nothing
   (already at the top or the bottom) is not kept. */
export const stepWith = (rec, id, by, day) => {
  const lv = (rec && rec.lv) || {}, nx = stepLevel(lv, id, by), moved = LEVELS[id] ? levelOf(nx, id) - levelOf(lv, id) : 0, h = (rec && rec.h) || [];
  return Object.assign({}, rec || {}, { lv: nx, h: moved ? h.concat([{ d: day, id, by: moved }]).slice(-200) : h }); };

/* ---------------- THE FIFTEEN STANDARDS ----------------
   fields: k "n" a number, "yn" yes or no. range: one of the range
   standards that let RANGE drop to THE KEEP. gym: entered in Sunday's
   session, not on the sheet. */
const all = (g, ids, ok) => ids.every((id) => { const v = g(id); return v !== "" && v != null && ok(v); });
const atLeast = (x) => (v) => num(v) != null && num(v) >= x;
const yes = (v) => v === "y";
export const MOVE_TESTS = [
  { id: "s1", n: "Floor to standing", area: "Getting up", tgt: "10 out of 10",
    how: "Sit cross-legged on the floor, then stand up. Score 10, and lose a point for each hand, knee or lean you use.",
    fields: [{ id: "mv1", n: "Score out of 10", k: "n" }], met: (g) => all(g, ["mv1"], atLeast(10)) },
  { id: "s2", n: "One leg, eyes closed", area: "Balance", tgt: "20 s each leg",
    how: "Arms folded, eyes closed, stand on one leg. The time until the other foot touches or your arms come out.",
    fields: [{ id: "mv2_r", n: "Right leg (seconds)", k: "n" }, { id: "mv2_l", n: "Left leg (seconds)", k: "n" }], met: (g) => all(g, ["mv2_r", "mv2_l"], atLeast(20)) },
  { id: "s3", n: "Deep squat", area: "Hips, knees, ankles", tgt: "2 min", range: 1,
    how: "No weight, no hands. Sit to the bottom of a squat, heels down and back flat. The time you hold it.",
    fields: [{ id: "mv3", n: "Seconds at the bottom", k: "n" }], met: (g) => all(g, ["mv3"], atLeast(120)) },
  { id: "s4", n: "90/90", area: "Hips", tgt: "Both sides, and the switch", range: 1,
    how: "Sit in the 90/90 with both sitting bones on the floor, each side; then switch sides with no hands.",
    fields: [{ id: "mv4_r", n: "Both sitting bones down — right leg in front", k: "yn" }, { id: "mv4_l", n: "Both sitting bones down — left leg in front", k: "yn" },
      { id: "mv4_sw", n: "Switch sides with no hands", k: "yn" }], met: (g) => all(g, ["mv4_r", "mv4_l", "mv4_sw"], yes) },
  { id: "s5", n: "Toe touch", area: "Hips, lower back", tgt: "Palms flat", range: 1,
    how: "Feet together, knees straight. Fold forward and reach for the floor.",
    fields: [{ id: "mv5", n: "Palms flat on the floor", k: "yn" }, { id: "mv5_cm", n: "If not, fingertips to the floor (cm; 0 = touching)", k: "n" }],
    met: (g) => yes(g("mv5")) },
  { id: "s6", n: "Wall overhead", area: "Shoulders", tgt: "Thumbs touch the wall", range: 1,
    how: "Back, head and bottom against a wall. Straight arms up overhead without your lower back leaving the wall.",
    fields: [{ id: "mv6", n: "Thumbs touch the wall, lower back flat", k: "yn" }, { id: "mv6_cm", n: "If not, the gap (cm)", k: "n" }], met: (g) => yes(g("mv6")) },
  { id: "s7", n: "Hands behind the back", area: "Shoulders", tgt: "Fingertips touch, both ways", range: 1,
    how: "One hand over the shoulder, the other up from below. The gap between the fingertips: 0 when they touch.",
    fields: [{ id: "mv7_r", n: "Gap — right hand over the shoulder (cm)", k: "n" }, { id: "mv7_l", n: "Gap — left hand over the shoulder (cm)", k: "n" }],
    met: (g) => all(g, ["mv7_r", "mv7_l"], (v) => num(v) != null && num(v) <= 0) },
  { id: "s8", n: "Knee to wall", area: "Ankles", tgt: "12 cm each side", range: 1,
    how: "Foot flat, toes at a mark, knee driven forward to touch the wall without the heel lifting. Move the foot back until it can't: that distance.",
    fields: [{ id: "mv8_r", n: "Right foot (cm)", k: "n" }, { id: "mv8_l", n: "Left foot (cm)", k: "n" }], met: (g) => all(g, ["mv8_r", "mv8_l"], atLeast(12)) },
  { id: "s9", n: "Dead hang", area: "Grip, shoulders", tgt: "60 s",
    how: "Hang from the bar, arms straight, feet off the floor, as long as you can.",
    fields: [{ id: "mv9", n: "Seconds", k: "n" }], met: (g) => all(g, ["mv9"], atLeast(60)) },
  { id: "s10", n: "Single-leg calf raise", area: "Achilles", tgt: "25 each leg",
    how: "On the flat, one foot, all the way up each time. As many as you can.",
    fields: [{ id: "mv10_r", n: "Right leg (reps)", k: "n" }, { id: "mv10_l", n: "Left leg (reps)", k: "n" }], met: (g) => all(g, ["mv10_r", "mv10_l"], atLeast(25)) },
  { id: "s11", n: "Back hold", area: "Lower back", tgt: "3 min", gym: 1,
    how: "In Sunday's session, in the back extension's slot: on the 45-degree back extension, body straight, arms crossed, as long as you can.",
    fields: [{ id: "mv11", n: "Seconds", k: "n" }], met: (g) => all(g, ["mv11"], atLeast(180)) },
  { id: "s12", n: "Couch position", area: "Hips", tgt: "60 s each side", range: 1,
    how: "Back knee on a cushion against the sofa, front foot flat, buttock squeezed. Chest fully upright for 60 seconds, lower back not arched.",
    fields: [{ id: "mv12_r", n: "Right knee down", k: "yn" }, { id: "mv12_l", n: "Left knee down", k: "yn" }], met: (g) => all(g, ["mv12_r", "mv12_l"], yes) },
  { id: "s13", n: "Seated turn", area: "Mid-back", tgt: "50° each way", range: 1,
    how: "Sit on the floor, legs straight, a stick across your shoulders. Turn as far as you can each way; film it from above and read the angle.",
    fields: [{ id: "mv13_r", n: "To the right (degrees)", k: "n" }, { id: "mv13_l", n: "To the left (degrees)", k: "n" }], met: (g) => all(g, ["mv13_r", "mv13_l"], atLeast(50)) },
  { id: "s14", n: "Neck turn", area: "Neck", tgt: "70° each way, within 10° of each other",
    how: "Sitting tall, shoulders still, turn your head as far as it goes each way; film it from above, as for the seated turn, and read the angle.",
    fields: [{ id: "mv14_r", n: "To the right (degrees)", k: "n" }, { id: "mv14_l", n: "To the left (degrees)", k: "n" }],
    met: (g) => all(g, ["mv14_r", "mv14_l"], atLeast(70)) && Math.abs(num(g("mv14_r")) - num(g("mv14_l"))) <= 10 },
  { id: "s15", n: "Wrist bend", area: "Wrists", tgt: "A right angle, pain-free", range: 1,
    how: "On all fours, palms flat, fingers forward, arms straight. Move your shoulders forward past your hands until the wrists are bent to a right angle.",
    fields: [{ id: "mv15_r", n: "Right hand", k: "yn" }, { id: "mv15_l", n: "Left hand", k: "yn" }], met: (g) => all(g, ["mv15_r", "mv15_l"], yes) },
];
export const MOVE_TEST_IDS = [].concat(...MOVE_TESTS.map((t) => t.fields.map((f) => f.id)));
/* YOUR END: a range standard your build won't let you reach. Marked on
   the standards' sheet, only once this test and the last both fell short;
   the rest of the rule (no gain, a hard block or a pinch, a physio's look
   at any pinch) is yours to keep. A marked standard counts as met. */
export const END_KEY = "move-end";
export const canMarkEnd = (t, g, prevG) => !!t.range && !t.met(g) && !!prevG && !t.met(prevG);
/* every range standard met, or marked as your end: RANGE can drop to THE KEEP */
export const rangeStandardsMet = (g, ends) => MOVE_TESTS.filter((t) => t.range).every((t) => t.met(g) || !!(ends && ends[t.id]));
/* one standard, as one line: "8 · 12 s", "YES", "—" */
export const testSummary = (t, g) => {
  const vals = t.fields.filter((f) => !/_cm$/.test(f.id) || t.fields.length === 1).map((f) => { const v = g(f.id);
    return f.k === "yn" ? (v === "y" ? "YES" : v === "n" ? "NO" : "—") : (v === "" || v == null ? "—" : String(v)); });
  return vals.join(" · ");
};

/* THE JEFFERSON CURL'S GATE: a back hold of 2 minutes or more, fingertips
   reaching the floor, and four weeks with no back pain at all */
export const jeffersonGate = ({ backHold, palms, toeCm, backScores }) =>
  num(backHold) != null && num(backHold) >= 120
  && (palms === "y" || (num(toeCm) != null && num(toeCm) <= 0))
  && Array.isArray(backScores) && backScores.length >= 4 && backScores.slice(0, 4).every((s) => num(s) === 0);

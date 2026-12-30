import { isMoveTestWeek } from "./move.js";

/* ================================================================
   THE TENDON SYSTEM — from Monday 14 December 2026

   Every tendon the main lifts don't already load heavily, in four
   areas besides the hip pair: the lower leg and knee, the ankle and
   shin, the shoulder, and the elbow, wrist and hand. All of it with a
   weight or a cable, so every set is written down in kg.

   Two styles, four weeks each, in turn, slow lifts first: four 3-second
   holds a set, or four slow lifts a set, 3 seconds up and 3 down
   through the whole range. The legs keep five sets; the new areas have
   three in the slow-lift blocks and five in the hold blocks (brief 50,
   the audit of 10 December: from 11 January, so every tendon gets the
   3 minutes of hard holding a week the trials tested). Every tendon twice a week in the gym and, from its first week,
   once at home (THE HOME PUSHES, below): three sessions a week, never
   two days running.

   Strength, Power and Physique: the lower tendons and the ankle three
   on Monday and Saturday, the forearm five on Wednesday and Sunday, the
   shoulder three on Thursday (in the lower pushes' old place) and
   Sunday. Prep and the camp: the lower tendons and the ankle three on
   Tuesday and Saturday, the forearm five on Monday and Thursday, the
   shoulder three on Thursday and Sunday. The transition and the camp's
   final week keep the pushes they had (spp.js, lowerPushes), and the
   week before a camp, whose sessions have no tendon cards, its evening
   upper pushes (App.jsx); from brief 48 the transition's evenings have
   every area's home pushes in its upper pushes' place (below).

   sysWeek: the system's week, from the tendon work's week (tw): the
   tendon work's week 4 is the system's week 1. 0 before it starts.
   ================================================================ */
export const SYSTEM_SINCE = "2026-12-14";
export const sysWeek = (tw) => (Number(tw) > 3 ? Number(tw) - 3 : 0);
export const sysOn = (rx) => !!rx && sysWeek(rx.tw) > 0;
/* four weeks of slow lifts, then four of holds, in turn */
export const sysStyle = (tw) => { const s = sysWeek(tw); return !s ? null : Math.floor((s - 1) / 4) % 2 ? "holds" : "lifts"; };
const holdsOn = (rx) => sysStyle(rx.tw) === "holds";
/* the first two weeks of each style, the first time it comes round */
const easing = (s) => s === 1 || s === 2 || s === 5 || s === 6;
/* the new areas' numbers: every MOVE test week but the system's first */
export const sysNumbers = (rx) => sysWeek(rx.tw) > 1 && isMoveTestWeek(rx.mw);

/* ---------------- THE HOME PUSHES ----------------
   The third session of every area's week (brief 47), at home in the
   evening, between the gym's two: for four areas nothing but 3-second
   pushes as hard as you can against something that can't move, five sets
   of four, as the trials loaded tendons; for the fifth, the hip pair. A
   strap for the calf, the knee and the ankle's turn-out; a doorway, a
   towel and your own hands for the rest. home-routines.md has the cards;
   these are the evenings.

   Strength, Power and Physique (gym: legs and ankles Monday and Saturday,
   shoulders Thursday and Sunday, forearms Wednesday and Sunday): the
   shoulder on Tuesday evening, the calf and knee on Wednesday's, the
   ankle on Thursday's, the forearm on Friday's. Prep and the camp (gym:
   legs and ankles Tuesday and Saturday, forearms Monday and Thursday,
   shoulders Thursday and Sunday): the shoulder on Tuesday evening, the
   calf and knee and the ankle on Thursday's, the forearm on Saturday's.
   And the hip pair (gym: Thursday and Saturday; in Prep and the camp,
   Wednesday and Saturday), the gym's two cards on a chair or the sofa, by
   level: Tuesday evening, and in Prep and the camp Monday's.
   Never on that area's gym day, or the day either side of it.
   The transition (brief 48), from its fourth day and never in a week the
   head check holds (App.jsx): the shoulder on Monday (from its second
   week) and Thursday evenings, in the upper pushes' old place; the ankle
   and the hip pair on Friday's; the forearm on Saturday's; all at 7 out
   of 10. The Achilles and the knee keep the gym's lower pushes on Monday
   and Thursday, and the back-in Saturday between two fights. So no area
   goes much more than two weeks unloaded, the camp's final week included.
   Not in the camp's final week or the week before a camp, which keep the
   pushes they had (App.jsx). */
export const HOME_PUSH_DAYS = {
  spp: { tue: ["shoulder", "hip"], wed: ["leg"], thu: ["ankle"], fri: ["forearm"] },
  prep: { mon: ["hip"], tue: ["shoulder"], thu: ["leg", "ankle"], sat: ["forearm"] },
  trans: { mon: ["shoulder"], thu: ["shoulder"], fri: ["ankle", "hip"], sat: ["forearm"] },
};
HOME_PUSH_DAYS.camp = HOME_PUSH_DAYS.prep;
export const HOME_PUSH_AREAS = ["shoulder", "leg", "ankle", "forearm", "hip"];
/* the gym mornings each area's cards are on, by program: what the evenings above sit between */
export const GYM_TENDON_DAYS = {
  spp: { leg: ["mon", "sat"], ankle: ["mon", "sat"], shoulder: ["thu", "sun"], forearm: ["wed", "sun"], hip: ["thu", "sat"] },
  prep: { leg: ["tue", "sat"], ankle: ["tue", "sat"], shoulder: ["thu", "sun"], forearm: ["mon", "thu"], hip: ["wed", "sat"] },
  /* the transition's gym: the lower pushes, Monday and Thursday, and the back-in Saturday between two fights */
  trans: { leg: ["mon", "thu", "sat"], ankle: [], shoulder: [], forearm: [], hip: [] },
};
GYM_TENDON_DAYS.camp = GYM_TENDON_DAYS.prep;
/* from Monday 28 December Friday's forearm pushes are out of Strength, Power and Physique (spp.js, TRIM_SINCE) */
export const homePushAreas = (prog, day, rx) => ((HOME_PUSH_DAYS[prog] || {})[day] || []).filter((a) => !(prog === "spp" && day === "fri" && a === "forearm" && rx && rx.trim));
/* how hard, on the card: the first two weeks at 8 out of 10; a red day at
   half effort; the transition at 7 out of 10; that area at 3 or more on
   Sunday's check, 7 out of 10 */
export const homePushEffort = (rx, o) => (o && o.red ? "half effort, a red day" : o && o.trans ? "7 out of 10, the transition" : o && o.gate ? "7 out of 10, the tendon gate"
  : sysWeek(rx.tw) <= 2 ? "8 out of 10, the first two weeks" : "as hard as you can");
/* the Sunday-check gate each area answers to: none for the ankle */
export const homePushGate = (rx, area) => !!(rx && (area === "leg" ? rx.pushGate : area === "shoulder" ? rx.shGate : area === "forearm" ? rx.armGate : false));

/* how hard, on the card: a red morning at half weight; an area at 3 or
   more on Sunday's check at 7 out of 10 (holds) or four left (lifts) */
export const sysEffort = (rx, o, gate) => { const h = holdsOn(rx);
  return o && o.red ? "half your usual weight, a red morning"
    : gate ? (h ? "7 out of 10, the tendon gate" : "four left in you, the tendon gate")
    : easing(sysWeek(rx.tw)) ? (h ? "8 out of 10, the first two weeks" : "four left in you, the first two weeks")
    : h ? "the heaviest you can hold steady" : "two left in you"; };
const tempo = (rx) => (holdsOn(rx) ? "3-second holds" : "3 s up, 3 s down");
const style = (rx) => (holdsOn(rx) ? "holds" : "slow lifts");
/* the ankle, shoulder and forearm cards: five sets in the hold blocks,
   three in the slow-lift blocks; the legs keep five in both */
export const AREA_SETS = { holds: 5, lifts: 3 };
export const areaSets = (rx) => (holdsOn(rx) ? AREA_SETS.holds : AREA_SETS.lifts);
const areaMins = (lift, hold) => (rx) => (holdsOn(rx) ? hold : lift);

const HOLD_HOW = "Every hold: lift the weight into place, hold it there 3 seconds, breathing out, then let it back and rest 3 seconds. Four holds make a set.";
const LIFT_HOW = "Every lift: 3 seconds up and 3 seconds down, all the way through the range, no bounce and no swing. Four lifts make a set.";
const how = (rx) => (holdsOn(rx) ? HOLD_HOW : LIFT_HOW);

/* one exercise: its hold and its slow lift share the set-up, and each
   style logs under its own id, so last time is the same style */
const ex = (rx, o, x) => { const h = holdsOn(rx), sets = x.area ? areaSets(rx) : x.sets;
  return { n: h ? x.hold : x.lift, s: sets + " × 4" + (x.each ? " each " + x.each : "") + " · " + tempo(rx) + " · " + o.eff,
    cue: x.set + " " + (h ? x.h : x.l) + " Only as far as it goes without pain." + (x.after ? " " + x.after : ""), id: x.id + (h ? "_h" : "_l"), k: "wr", sets,
    reps: "4" + (x.each ? "/" + x.each : ""), rest: x.rest, rt: x.rt }; };
/* a test week's number: the heaviest five slow, full reps, each side */
const SIDES = { leg: ["RIGHT LEG (KG)", "LEFT LEG (KG)"], foot: ["RIGHT FOOT (KG)", "LEFT FOOT (KG)"], arm: ["RIGHT ARM (KG)", "LEFT ARM (KG)"], hand: ["RIGHT HAND (KG)", "LEFT HAND (KG)"] };
const fieldsOf = (each) => [{ k: "r", l: SIDES[each][0] }, { k: "l", l: SIDES[each][1] }];
const number = (n, id, each, instead) => ({ n, s: "5 sets each " + each + " · 2 warm-ups, then 3 heavy sets of 5 · 3 s up, 3 s down · a tendon number",
  cue: "In place of today's " + instead + " sets. Set up as usual. Every set is one " + each + " at a time, the right then the left, every rep 3 seconds up and 3 down, all the way through. "
    + "Set 1, warm-up: 5 reps at about half the weight you'll start the heavy sets with. Set 2, warm-up: 3 reps at about three-quarters of it. "
    + "Sets 3, 4 and 5, heavy: 5 reps each, and rest 2 minutes once both sides have done the set. Start the heavy sets at your last test's weight; the first time, a weight you're sure you can lift 5 times. "
    + "If all 5 reps were slow and full, add the smallest step for the next heavy set; if one wasn't, take one step off. Log the heaviest weight you did 5 slow, full reps with, each " + each + ".",
  id, k: "out", u: "kg each " + each, fields: fieldsOf(each), rest: "Rest 2:00 between the heavy sets", rt: 120 });

/* A heaviest-five test is for a good day: never on a red morning, never in a week that area is sore. The usual sets run in
   its place, at the effort that day already sets. (guardOn: weeks from GUARD_SINCE, guard.js.) */
/* and none in the first week back after time off: the usual sets */
export const testOn = (rx, o, sore) => !(rx.guardOn && ((o && o.red) || sore || rx.comeback));
/* a block and its red-morning twin */
const twin = (make, o) => { const B = make(o || {}); if (!(o && o.red)) B.red = make(Object.assign({}, o, { red: 1 })); return B; };
const base = (o, extra) => Object.assign({ since: SYSTEM_SINCE, hide: (rx) => !sysOn(rx) || (o.hide ? !!o.hide(rx) : false) }, extra);

/* ---------------- THE LOWER TENDONS ----------------
   The Achilles and the knee tendon: the first morning of the week with
   the knee straight, the second with it bent. Five sets each leg, the
   legs in turn. On the first in MOVE's test weeks the knee's sets become
   the single-leg leg extension's heaviest five: a tendon number. */
const CALF = { id: "s_t_calf", sets: 5, each: "leg", rest: "Rest while the other leg works", rt: 0, hold: "Single-leg calf hold", lift: "Single-leg calf raise, slow",
  set: "On the Smith machine, the bar across your upper back, one foot on a step or a stack of plates: the ball of the foot on the edge, the heel below it, the knee straight, the other foot off the floor behind you. Hands on the bar.",
  h: "Push up until your heel is level with the edge, hold it there 3 seconds, breathing out, then lower your heel below the edge for 3 seconds.",
  l: "Rise for 3 seconds as high as you can go onto your toes, then lower for 3 seconds until the heel is as low as it goes below the edge.",
  after: "Four, then the other leg. Log the weight on the bar." };
const SEATED = { id: "s_t_scalf", sets: 5, each: "leg", rest: "Rest while the other leg works", rt: 0, hold: "Single-leg seated calf hold", lift: "Single-leg seated calf raise, slow",
  set: "On the seated calf raise machine, one foot on the platform, the ball of the foot on the edge, the pad on that thigh just above the knee, the other foot off.",
  h: "Push up until your heel is level with the platform, hold it there 3 seconds, breathing out, then lower your heel below it for 3 seconds.",
  l: "Rise for 3 seconds as high as you can go, then lower for 3 seconds until the heel is as low as it goes.",
  after: "Four, then the other leg. The bent knee puts the load on the deep calf muscle and the low end of the Achilles." };
const KNEE = { id: "s_t_knee", sets: 5, each: "leg", rest: "Rest while the other leg works", rt: 0, hold: "Single-leg knee hold", lift: "Single-leg leg extension, slow",
  set: "On the leg extension, one leg: your knee in line with the machine's pivot, the pad on the front of your ankle.",
  h: "Lift until your shin is a third of the way up, hold it there 3 seconds, breathing out, then lower until the weight just touches and rest 3 seconds.",
  l: "Lift for 3 seconds until the leg is straight, then lower for 3 seconds all the way down.",
  after: "Four, then the other leg." };
export const lowerTendons = (L, o) => twin((o) => base(o, { L, n: "The Lower Tendons", m: 10, rest: "Rest while the other leg works", rt: 0,
  rxLine: (rx) => "5 × 4 " + style(rx) + " each leg, the legs in turn · " + sysEffort(rx, o, rx.pushGate),
  items: (rx) => { const e = { eff: sysEffort(rx, o, rx.pushGate) };
    return [ex(rx, e, o.bent ? SEATED : CALF), o.first && isMoveTestWeek(rx.mw) && testOn(rx, o, rx.noImpact)
      ? number("Single-leg leg extension, heaviest 5", "s_tn_legext", "leg", holdsOn(rx) ? "knee hold" : "slow leg extension")
      : ex(rx, e, KNEE)]; },
  w: (rx) => how(rx) + " One leg at a time, the legs in turn: each leg rests while the other works.",
  why: (rx) => "The Achilles and the knee tendon, twice a week here and once at home: " + (o.bent ? "the knee bent, for the deep calf and the low end of the Achilles" : "the knee straight, the whole calf and the Achilles") + ". " + (holdsOn(rx) ? "Heavy 3-second holds are the load that made tendons stiffer in the trials." : "Slow, heavy lifts through the whole range load every part of the tendon; a hold loads one angle.") }), o);

/* ---------------- THE ANKLE THREE ----------------
   The sides of the ankle, the arch and the shin: turning the foot out,
   turning it in and pulling the toes up, on a low cable, one foot at a
   time. On the first in the system's test weeks, the turn-out's
   heaviest five. */
const LOW_SEAT = "Sit on a bench side-on to a cable set at its lowest, legs straight out along the bench, heels just off its end, an ankle strap round the middle of the working foot (one on each foot saves time) and the cable clipped to it. The knee points at the ceiling the whole time: only the foot turns.";
const AOUT = { id: "s_t_aout", sets: 3, area: 1, each: "foot", rest: "Rest while the other foot works", rt: 0, hold: "Ankle turn-out hold", lift: "Ankle turn-out, slow",
  set: LOW_SEAT + " The cable on your left: the right foot works. Turn the sole of the foot outward, away from the cable.",
  h: "Turn it out as far as it goes, hold 3 seconds, breathing out, then let it back for 3 seconds.",
  l: "3 seconds out as far as it goes, 3 seconds back until the toes point towards the cable.",
  after: "Four, then turn round on the bench so the cable is on your right, and the left foot." };
const AIN = { id: "s_t_ain", sets: 3, area: 1, each: "foot", rest: "Rest while the other foot works", rt: 0, hold: "Ankle turn-in hold", lift: "Ankle turn-in, slow",
  set: LOW_SEAT + " The cable on your left: the left foot works, the one nearer the cable. Turn the sole of the foot inward, away from the cable.",
  h: "Turn it in as far as it goes, hold 3 seconds, breathing out, then let it back for 3 seconds.",
  l: "3 seconds in as far as it goes, 3 seconds back until the toes point towards the cable.",
  after: "Four, then turn round on the bench so the cable is on your right, and the right foot." };
const TOE = { id: "s_t_toe", sets: 3, area: 1, each: "foot", rest: "Rest while the other foot works", rt: 0, hold: "Toe pull hold", lift: "Toe pull, slow",
  set: "Sit on the floor facing a cable set at its lowest, legs straight, the ankle strap over the top of the working foot near the toes. Pull your toes up towards your shin against the cable, the heel staying on the floor.",
  h: "Pull them up as far as they go, hold 3 seconds, breathing out, then let them back for 3 seconds.",
  l: "3 seconds up as far as they go, 3 seconds down until the foot points away from you.",
  after: "Four, then the other foot." };
export const ankleThree = (L, o) => twin((o) => base(o, { L, n: "The Ankle Three", m: areaMins(9, 15), rest: "Rest while the other foot works", rt: 0,
  rxLine: (rx) => areaSets(rx) + " × 4 " + style(rx) + " each foot, the feet in turn · " + sysEffort(rx, o),
  items: (rx) => { const e = { eff: sysEffort(rx, o) };
    return [o.first && sysNumbers(rx) && testOn(rx, o, rx.noImpact) ? number("Ankle turn-out, heaviest 5", "s_tn_aout", "foot", "ankle turn-out") : ex(rx, e, AOUT), ex(rx, e, AIN), ex(rx, e, TOE)]; },
  w: (rx) => how(rx) + " One foot at a time, the feet in turn: each rests while the other works.",
  why: () => "The tendons down both sides of the ankle, under the arch and down the shin: the ones that hold the ankle when it rolls, hold the arch up, and lift the foot. None of the main lifts loads them hard." }), o);

/* ---------------- THE SHOULDER THREE ----------------
   The rotator cuff: turning the arm out, turning it in, and lifting it.
   The turns on a cable, one arm at a time; the raise with both arms. On
   the first in the system's test weeks, the turn-out's heaviest five. */
const CUFF_SET = "Stand side-on to a cable set at elbow height, a handle in one hand, the elbow bent to a right angle and tucked into your side, a rolled towel squeezed between your elbow and your ribs. The elbow stays on the towel: only the forearm turns.";
const EROUT = { id: "s_t_ero", sets: 3, area: 1, each: "arm", rest: "Rest while the other arm works", rt: 0, hold: "Cable turn-out hold", lift: "Cable turn-out, slow",
  set: CUFF_SET + " The handle in the hand further from the machine, the cable across your stomach. Turn your forearm outward, away from the machine.",
  h: "Turn it until your forearm points a little past straight ahead, hold 3 seconds, breathing out, then let it back across your stomach for 3 seconds.",
  l: "3 seconds out as far as it goes, 3 seconds back across your stomach.",
  after: "Four, then turn round and the other arm." };
const ERIN = { id: "s_t_eri", sets: 3, area: 1, each: "arm", rest: "Rest while the other arm works", rt: 0, hold: "Cable turn-in hold", lift: "Cable turn-in, slow",
  set: CUFF_SET + " The handle in the hand nearer the machine, the forearm pointing out towards it. Turn your forearm inward across your stomach, away from the machine.",
  h: "Turn it until your hand is in front of your stomach, hold 3 seconds, breathing out, then let it back out for 3 seconds.",
  l: "3 seconds in until your hand reaches your stomach, 3 seconds back out as far as it goes.",
  after: "Four, then turn round and the other arm." };
const SCAP = { id: "s_t_scap", sets: 3, area: 1, rest: "Rest 30 s", rt: 30, hold: "Thumbs-up raise hold", lift: "Thumbs-up raise, slow",
  set: "Stand tall, a dumbbell in each hand by your sides, thumbs forward. Raise both straight arms forward and out in a V, halfway between straight ahead and straight out to the sides, thumbs up, to shoulder height and no higher. Shoulders down, no shrug.",
  h: "Hold them at shoulder height 3 seconds, breathing out, then lower them to your thighs for 3 seconds.",
  l: "3 seconds up to shoulder height, 3 seconds down to your thighs." };
export const shoulderThree = (L, o) => twin((o) => base(o, { L, n: "The Shoulder Three", m: areaMins(8, 13), rest: "Rest while the other arm works", rt: 0,
  rxLine: (rx) => areaSets(rx) + " × 4 " + style(rx) + " each arm, the arms in turn, then the raise · " + sysEffort(rx, o, rx.shGate),
  items: (rx) => { const e = { eff: sysEffort(rx, o, rx.shGate) };
    return [o.first && sysNumbers(rx) && testOn(rx, o, rx.shGate) ? number("Cable turn-out, heaviest 5", "s_tn_ero", "arm", "cable turn-out") : ex(rx, e, EROUT), ex(rx, e, ERIN), ex(rx, e, SCAP)]; },
  w: (rx) => how(rx) + " The turns one arm at a time, the arms in turn; the raise with both arms, 30 seconds between sets.",
  why: () => "The rotator cuff, the four small muscles and tendons that hold the ball of the shoulder in its socket and slow the arm down after every punch: turning out, turning in, and lifting the arm. Pressing and pulling load them some of the way; these load each one heavily." }), o);

/* ---------------- THE FOREARM FIVE ----------------
   The elbow, the wrist and the hand: the tendons on the outer and the
   inner elbow, both sides of the wrist, and the ones that turn the
   forearm. Dumbbells, both hands at once, in three cards: the wrist
   pair and the lever pair alternate, each resting while the other
   works; then the turns. On the first in the system's test weeks, the
   wrist extension's heaviest five, one hand at a time. */
const THIGHS = "Sit on the end of a bench, forearms on your thighs, wrists just past your knees, a dumbbell in each hand.";
const WEXT = { id: "s_t_wext", sets: 3, area: 1, rest: "straight into the wrist curl", rt: 0, hold: "Wrist extension hold", lift: "Wrist extension, slow",
  set: THIGHS + " Palms down. Lift the backs of your hands as high as they go, your forearms staying on your thighs.",
  h: "Hold them up 3 seconds, breathing out, then lower them for 3 seconds.",
  l: "3 seconds up, then 3 seconds down as low as they go." };
const WCURL = { id: "s_t_wcurl", sets: 3, area: 1, rest: "straight into the wrist extension", rt: 0, hold: "Wrist curl hold", lift: "Wrist curl, slow",
  set: THIGHS + " Palms up. Curl your hands up as high as they go, your forearms staying on your thighs.",
  h: "Hold them up 3 seconds, breathing out, then lower them for 3 seconds.",
  l: "3 seconds up, then 3 seconds down as low as they go, the dumbbells staying in your fingers." };
const LEVER = "Stand tall, arms straight down by your sides. Hold each dumbbell at one end of its handle, your hand right up against one bell, so the dumbbell sticks out";
const LTHUMB = { id: "s_t_lthumb", sets: 3, area: 1, rest: "straight into the little-finger-side lever", rt: 0, hold: "Thumb-side lever hold", lift: "Thumb-side lever, slow",
  set: LEVER + " in front of your hand. Keeping your arms straight, lift the front end by cocking your wrists up towards your thumbs.",
  h: "Lift it as far as it goes, hold 3 seconds, breathing out, then lower it for 3 seconds.",
  l: "3 seconds up as far as it goes, 3 seconds down until it points at the floor." };
const LLITTLE = { id: "s_t_llittle", sets: 3, area: 1, rest: "straight into the thumb-side lever", rt: 0, hold: "Little-finger-side lever hold", lift: "Little-finger-side lever, slow",
  set: LEVER + " behind your hand. Keeping your arms straight, lift the back end by cocking your wrists back towards your little fingers.",
  h: "Lift it as far as it goes, hold 3 seconds, breathing out, then lower it for 3 seconds.",
  l: "3 seconds up as far as it goes, 3 seconds down until it points at the floor." };
const TURNS = { id: "s_t_turns", sets: 3, area: 1, each: "way", rest: "Rest 20 s", rt: 20, hold: "Forearm turn hold", lift: "Forearm turns, slow",
  set: "Sit on the end of a bench, forearms on your thighs, thumbs up, holding each dumbbell at one end of its handle so it sticks straight up out of your fist. Tip it in towards your other hand, your palm turning down, and back up; then out, away from you, your palm turning up, and back up: one each way. Elbows and forearms still.",
  h: "Tip it halfway to flat and hold 3 seconds, breathing out, then back to upright for 3 seconds.",
  l: "3 seconds down as far as it goes, 3 seconds back to upright.",
  after: "Four each way, in turn." };
const armEff = (rx, o) => sysEffort(rx, o, rx.armGate);
const fore = (o, extra) => base(o, Object.assign({ w: (rx) => how(rx) + " Both hands at once.", why: () => "The elbow, the wrist and the hand: the tendons on the outside and the inside of the elbow, both sides of the wrist, and the ones that turn the forearm. Grip loads some of them; these load every one, through its whole range." }, extra));
/* the wrist pair, alternating; in the system's test weeks, on the first,
   a card of two in turn: the wrist extension's number, then the curls */
const wristPair = (L, o) => twin((o) => fore(o, { L, n: "Wrist Extension + Wrist Curl", m: areaMins(3, 5), pair: 1, hide: (rx) => !sysOn(rx) || (!!o.first && sysNumbers(rx) && testOn(rx, o, rx.armGate)),
  rxLine: (rx) => "alternate · " + areaSets(rx) + " × 4 " + style(rx) + " of each, both hands · " + armEff(rx, o),
  items: (rx) => { const e = { eff: armEff(rx, o) }; return [ex(rx, e, WEXT), ex(rx, e, WCURL)]; } }), o);
const wristNumber = (L, o) => twin((o) => fore(o, { L, n: "Wrist Extension, Heaviest 5 + Wrist Curl", m: areaMins(5, 7), rest: "Rest 2:00 between the heavy sets", rt: 120,
  hide: (rx) => !sysOn(rx) || !o.first || !sysNumbers(rx) || !testOn(rx, o, rx.armGate),
  rxLine: (rx) => "the wrist extension's heaviest 5, then " + areaSets(rx) + " × 4 " + style(rx) + " of wrist curls · " + armEff(rx, o),
  items: (rx) => [number("Wrist extension, heaviest 5", "s_tn_wext", "hand", "wrist extension"),
    Object.assign(ex(rx, { eff: armEff(rx, o) }, WCURL), { rest: "Rest 30 s", rt: 30 })] }), o);
const leverPair = (L, o) => twin((o) => fore(o, { L, n: "Thumb-Side Lever + Little-Finger-Side Lever", m: areaMins(3, 5), pair: 1,
  rxLine: (rx) => "alternate · " + areaSets(rx) + " × 4 " + style(rx) + " of each, both hands · " + armEff(rx, o),
  items: (rx) => { const e = { eff: armEff(rx, o) }; return [ex(rx, e, LTHUMB), ex(rx, e, LLITTLE)]; } }), o);
const turns = (L, o) => twin((o) => fore(o, { L, n: "Forearm Turns", m: areaMins(3, 5), rest: "Rest 20 s", rt: 20,
  rxLine: (rx) => areaSets(rx) + " × 4 " + style(rx) + " each way, both hands · " + armEff(rx, o),
  items: (rx) => [ex(rx, { eff: armEff(rx, o) }, TURNS)] }), o);
/* on a red morning the test's card is the usual wrist pair, at the red day's half effort (guard.js) */
const numberCard = (L, o) => { const B = wristNumber(L, o); if (!o.red) B.redTest = Object.assign(wristPair(L, Object.assign({}, o, { red: 1 })), { hide: (rx) => !sysOn(rx) }); return B; };
/* the five, as the day's cards: letters L + "W", "X" (the test week's),
   "L" and "F" */
export const forearmFive = (L, o) => [wristPair(L + "W", o || {}), numberCard(L + "X", o || {}), leverPair(L + "L", o || {}), turns(L + "F", o || {})];

/* every exercise of the system, for the library check and the docs */
export const SYSTEM_EXERCISES = [CALF, SEATED, KNEE, AOUT, AIN, TOE, EROUT, ERIN, SCAP, WEXT, WCURL, LTHUMB, LLITTLE, TURNS];
export const SYSTEM_NUMBERS = ["Single-leg leg extension, heaviest 5", "Ankle turn-out, heaviest 5", "Cable turn-out, heaviest 5", "Wrist extension, heaviest 5"];

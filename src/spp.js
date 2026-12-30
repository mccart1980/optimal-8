import { C } from "./ui.jsx";
import { jumpOf, jumpGate } from "./safety.js";
import { SLED_FIELDS, LIGHTS_FIELDS, sessionBoxes, engHR, PRE_CAMP_CUE } from "./camp.js";
import { BENCH_THROW_NOTE, topItem } from "./prep.js";
import { movePhase, isMoveTestWeek, TENDON_SINCE, pushEffort } from "./move.js";
import { AUDIT_SINCE, SPLEEFT_FAST, SPLEEFT_ARM } from "./audit.js";
import { CORE_SINCE, coreItem, kneelItem, KNEEL_WHY } from "./core.js";
import { sysOn, SYSTEM_SINCE, lowerTendons, ankleThree, shoulderThree, forearmFive } from "./tendons.js";
import { primalOn } from "./primal.js";
import { restartWhy, pfWhy } from "./guard.js";

/* ================================================================
   OPTIMAL FIGHTER · STRENGTH, POWER AND PHYSIQUE — as data

   optimal-8-strength-power-physique.md, as the app runs it. Twelve
   weeks, six days: three hard weeks of size, a lighter week, three of
   strength, a lighter week, three of power, then the test week. The
   squat, bench and trap bar move through the blocks off the working
   max; everything else keeps going all the way through, block by block.
   Its own programme, picked in Settings when no fight is booked: Prep,
   the camp and Optimal Fighter Classic don't change.
   ================================================================ */

export const SPP_NAME = "Strength, Power and Physique";
export const SPP_INTRO = "Twelve weeks to make you as strong, as explosive and as muscular as you can be, six days a week, with the engine held where it is: size, then strength, then power, and every block keeps all three going.";

/* ---------- the blocks, for the headers and the week map ---------- */
export const SPP_PH = {
  spp_size: { n: "SIZE", long: "BLOCK 1 · SIZE", ac: C.moss, vl: "4 × 6 @ 75–80%",
    note: "Three weeks of size: the squat, bench and trap bar 4 × 6 at 75, 77.5 and 80%, and the most sets of the cycle for chest, back, shoulders and arms. Box jumps; the flying sprints at 90% for the first two weeks.",
    lean: ["4 × 6 at 75, 77.5 and 80%, and the most sets of the cycle for chest, back, shoulders and arms", "3 × 6 at 75, 77.5 and 80%"] },
  spp_lighter: { n: "LIGHTER", long: "THE LIGHTER WEEK", ac: C.moss, vl: "the profiles · half the sets",
    note: "The squat, bench and trap bar become their profiles — five loads, two fast reps each — and the trap bar jumps and bench throws theirs. Everything else is half the sets, rounded up, and the 4 × 4 is 3 × 4. Tape and photos on Sunday." },
  spp_strength: { n: "STRENGTH", long: "BLOCK 2 · STRENGTH", ac: C.oxide, vl: "5 × 3 @ 85–90%",
    note: "Three weeks of strength: 5 × 3 at 85, 87.5 and 90%, three minutes between sets. Low-box depth jumps; four flying sprints, flat out. The size work keeps going.",
    lean: ["5 × 3", "3 × 3"] },
  spp_power: { n: "POWER", long: "BLOCK 3 · POWER", ac: C.brass, vl: "4 × 2 @ 90–95% + jumps",
    note: "Three weeks of power: 4 × 2 at 90, 92.5 and 95%, with three jumps or throws 90 seconds after every double. Depth jumps. The size work keeps going.",
    lean: ["4 × 2", "3 × 2"] },
  spp_test: { n: "TEST WEEK", long: "TEST WEEK", ac: C.cobalt, vl: "top triples · half the sets",
    note: "Monday the broad jump and the squat top triple; Tuesday the bench and the chin-up top triples; Thursday the trap bar top triple; Saturday the 4 × 4 as the engine test. Everything else half the sets. Tape and photos on Sunday." },
};

/* ---------- the engine ---------- */
export const SPPENG = {
  vo2: { n: "4-MINUTE INTERVALS", d: "On the bike: 5 minutes easy, then 4 × 4 minutes at 90–95% of your peak heart rate with 3 easy between, then 3 minutes easy",
    tgt: "The total on the bike's screen, at the same peak heart rate or a lower one." },
  vo2s: { n: "4-MINUTE INTERVALS", d: "On the bike: 5 minutes easy, then 3 × 4 minutes at 90–95% of your peak heart rate with 3 easy between, then 3 minutes easy — the lighter week's 3 × 4",
    tgt: "The total on the bike's screen, against the last 3 × 4." },
  /* Tuesday's bursts on the assault bike: eight, four in the lighter weeks and test week */
  sb: { n: "6-SECOND BURSTS", d: "On the assault bike: 2 minutes easy, then 8 bursts of 6 seconds flat out with 40 seconds easy between, then 2 minutes easy",
    tgt: "The total on the bike's screen, against the last eight." },
  sb4: { n: "6-SECOND BURSTS", d: "On the assault bike: 2 minutes easy, then 4 bursts of 6 seconds flat out with 40 seconds easy between, then 2 minutes easy — four in the lighter weeks and test week",
    tgt: "The total on the bike's screen, against the last four." },
  /* Tuesday's pressure rounds, straight after the bursts: three, two in the lighter weeks and test week */
  pr: { n: "PRESSURE ROUNDS", d: "On the assault bike, straight after the bursts: 1 minute easy, then 3 rounds of 3 minutes with 1 minute's rest between — in each, a 5-second burst all out every 20 seconds, a steady pace between — then 2 minutes easy",
    tgt: "The total on the bike's screen, against the last three." },
  pr2: { n: "PRESSURE ROUNDS", d: "On the assault bike, straight after the bursts: 1 minute easy, then 2 rounds of 3 minutes with 1 minute's rest between — in each, a 5-second burst all out every 20 seconds, a steady pace between — then 2 minutes easy. Two in the lighter weeks and test week",
    tgt: "The total on the bike's screen, against the last two." },
};
/* THE AUDIT'S ENGINE, from Monday 23 November 2026: the 4 × 4 written for
   the treadmill it's run on, uphill at 5%, with the distance logged; the
   pressure rounds with the third minute of every round arms only, feet
   on the assault bike's pegs; and in weeks 4, 8 and 12 one round, then
   the 3-minute arms-only test in the second round's place. */
Object.assign(SPPENG, {
  vt: { n: "4-MINUTE INTERVALS ON THE TREADMILL", d: "On the treadmill at 5%: 5 minutes easy, then 4 × 4 minutes at 90–95% of your peak heart rate with 3 easy between, then 3 minutes easy",
    tgt: "The distance on the treadmill's screen, at the same peak heart rate or a lower one." },
  vts: { n: "4-MINUTE INTERVALS ON THE TREADMILL", d: "On the treadmill at 5%: 5 minutes easy, then 3 × 4 minutes at 90–95% of your peak heart rate with 3 easy between, then 3 minutes easy — the lighter week's 3 × 4",
    tgt: "The distance on the treadmill's screen, against the last 3 × 4." },
  pa: { n: "PRESSURE ROUNDS, ARMS-ONLY THIRD MINUTE", d: "On the assault bike, straight after the bursts: 1 minute easy, then 3 rounds of 3 minutes with 1 minute's rest between — in each, a 5-second burst all out every 20 seconds, a steady pace between, and the third minute arms only, feet on the pegs — then 2 minutes easy",
    tgt: "The total on the bike's screen, against the last three with the arms-only minute." },
  pa1: { n: "PRESSURE ROUNDS, ARMS-ONLY THIRD MINUTE", d: "On the assault bike, straight after the bursts: 1 minute easy, then 1 round of 3 minutes — a 5-second burst all out every 20 seconds, a steady pace between, and the third minute arms only, feet on the pegs — then 1 minute easy, and the arms-only test. One round in the lighter weeks and test week",
    tgt: "The total on the bike's screen, against the last single round." },
  /* the comeback week's two rounds, the third minute arms only */
  pa2: { n: "PRESSURE ROUNDS, ARMS-ONLY THIRD MINUTE", d: "On the assault bike, straight after the bursts: 1 minute easy, then 2 rounds of 3 minutes with 1 minute's rest between — in each, a 5-second burst all out every 20 seconds, a steady pace between, and the third minute arms only, feet on the pegs — then 2 minutes easy. The comeback week's two rounds",
    tgt: "The total on the bike's screen. A comeback week's number isn't one to beat." },
  arm3: { n: "THE ARMS-ONLY TEST", d: "On the assault bike, straight after the pressure round: clear its screen, feet on the pegs, then 3 minutes arms only for the biggest total you can make, then 2 minutes easy",
    tgt: "The total on the bike's screen, against the last test." },
});
export const SPPENG_MENU = ["vo2"];
/* THE AUDIT'S CHANGES (19 November 2026) run from the week of Monday 23
   November: rx.au is that week or a later one. Before it every page reads
   as it did. */
export { AUDIT_SINCE };
export const sppAudit = (rx) => (rx && rx.au ? Object.assign({}, rx, { e: rx.e === "vo2s" ? "vts" : "vt", pr: rx.half ? "pa1" : "pa", at: "arm3" }) : rx);
/* THE TRIM · from Monday 30 November 2026: the week cut and re-ordered to
   fit the mornings, to the list set on 26 November. rx.fit is that week
   or a later one; before it every page reads as it did.
   Out: Monday's seated leg curl and the split squat's third set; Tuesday's
   cable lateral raise, side bend and knuckle hold; Saturday's one-arm row.
   Moved: Monday's neck pair to Sunday; Thursday's flying sprints to
   Saturday, outside, first; Tuesday's bike work to straight after the
   landmine rotation, ahead of the rows and dips; Saturday's 4 × 4 to
   straight after the landmine push press, ahead of the size work.
   Wednesday doesn't change. A card that moves inside its day keeps its
   letter and says the card it now goes before (goesBefore). */
export const FIT_SINCE = "2026-11-30";
/* THE SWAPS · from Monday 7 December 2026, to the research of 4 December:
   Sunday's EZ-bar curl becomes the preacher curl, its dumbbell shrug the
   chest-supported shrug, and its Pallof press the dumbbell side bend. The
   sets, reps, rests and minutes don't change. rx.sw is that week or a
   later one; before it Sunday reads as it did. Sunday 6 December may be
   trained before the change goes in, so the first Sunday is the 13th. */
export const SWAP_SINCE = "2026-12-07";
/* THE CUTS · from Monday 14 December 2026 (brief 51), to the user's
   decision of 10 December: power first, then strength, then the look,
   with the physique work that adds least taken out and every movement
   block as it was. rx.lean is that week or a later one; before it every
   page reads as it did.
   The squat, bench, trap bar and weighted chin-ups: three work sets in
   every block, 3 × 6, 3 × 3 and 3 × 2, at the same weights and with the
   same bar-speed rule; the profiles and the top triples don't change.
   Out: Monday's rear-delt raise; Tuesday's landmine press; Wednesday's
   incline press and pulldown, cable fly and wide-grip row, and reverse
   pec-deck (its cable crunch stays, on its own); Thursday's pause squat;
   Saturday's touch-and-go bench (its pull-ups stay, on their own: the
   week's second day of pulling) and its cable lateral raise (its
   hanging leg raise stays, on its own); Sunday's cable lateral
   raise, face pull (its drops stay, on their own), incline curl and
   skull crusher, hammer curl, and seated calf raise (its side bend
   stays, on its own). Kept: Wednesday's lateral raise and drops,
   Sunday's preacher curl and overhead extension, every ab exercise, both
   shrugs and the neck. And the Saturday easy hour runs only in a week
   with fewer than two boxing evenings (sppEasyHour). */
export const LEAN_SINCE = "2026-12-14";
/* THE TRIMS he approved on 30 December 2026, for weeks from Monday 28 December:
   - Friday has no forearm pushes at home: Wednesday and Sunday have them, and Friday has no strength work left in it;
   - Saturday's hanging leg raise and hip pair, and Sunday's side bend and ball drops, are optional (opt): the day is finished
     without them. The landmine rotation stays;
   - Saturday's 4 × 4 can be put off to later the same day (later);
   - Monday's lower tendons come after the squat and the leg lifts, with the ankle three, not before them;
   - Thursday has a shorter version (keep, 1 the most important), for a day that's short of time or recovery. */
export const TRIM_SINCE = "2026-12-28";
const OPT = (rx) => !!rx.trim;
const KEEP = (n) => (rx) => (rx.trim ? n : 0);
export const LEAN_SETS = 3;
/* a lean week's main lifts: three work sets, and the week's own line says so */
const LEAN_LINE = /\b(4 × 6|5 × 3|4 × 2)\b/g;
export const sppLean = (rx) => (!rx || !rx.lean || !rx.main ? rx : Object.assign({}, rx, {
  main: Object.assign({}, rx.main, { sets: LEAN_SETS }), em: String(rx.em || "").replace(LEAN_LINE, (m) => LEAN_SETS + " × " + m.slice(-1)) }));
/* the lighter week's 3 × 4, on either machine · the 4 × 4 on the treadmill */
export const spp44Short = (rx) => rx.e === "vo2s" || rx.e === "vts";
export const sppTread = (rx) => rx.e === "vt" || rx.e === "vts";
/* the pressure rounds: how many, and whether the third minute is arms only */
export const sppPrRounds = (rx) => (rx.pr === "pr2" || rx.pr === "pa2" ? 2 : rx.pr === "pa1" ? 1 : 3);
export const sppArms = (rx) => rx.pr === "pa" || rx.pr === "pa1" || rx.pr === "pa2";
/* the power tests — the throw for distance, the push press speed and the
   arms-only test — in the half weeks: 4, 8 and 12 */
export const sppPowerTest = (rx) => !!rx.au && !!rx.half && !rx.comeback;
/* the fast block's ball: 3 kg in the power block and test week */
const ball = (rx) => (rx.au && rx.acc === "power" ? "3 kg ball" : "4–6 kg ball");
/* Spleeft on the fast lifts — a speed after every rep, a 10% drop ends the
   set — is audit.js's SPLEEFT_FAST and SPLEEFT_ARM */
const TREAD_FIELDS = [{ k: "w", l: "DISTANCE (KM)" }, { k: "hr", l: "PEAK HEART RATE (BPM)" }];
const Z5_FIELD = [{ k: "z5", l: "MINUTES AT 90% OR ABOVE · THE POLAR'S TOP ZONE" }];
const PP_SPEED_FIELDS = [{ k: "w", l: "RIGHT ARM (M/S)" }, { k: "l", l: "LEFT ARM (M/S)" }];

/* ---------- the twelve weeks, row by row ----------
   blk: the week's block · acc: the block the rest of the week is written
   in (a lighter week keeps the block before it, test week the power
   block's) · main: the squat, bench and trap bar · contrast: three jumps
   after every double · profile: the lighter weeks' profiles · half: half
   the sets, rounded up · jump: the reactive slot — none in the size block
   (box jumps), low-box depth jumps in the strength block, depth jumps in
   the power block · e: the Saturday intervals · bk: Tuesday's bursts, eight
   or, in the half weeks, four · pr: the pressure rounds after them, three
   or, in the half weeks, two · tape: arm and shoulders on Sunday's check,
   and the photos. */
const SR = {};
const swk = (d, o) => { SR[d] = Object.assign({ d, main: null, half: 0, light: 0, testWeek: 0, profile: 0, contrast: 0, jump: null, e: "vo2", spr90: 0, tape: 0 }, o);
  SR[d].bk = SR[d].half ? "sb4" : "sb"; SR[d].pr = SR[d].half ? "pr2" : "pr"; };
swk(1, { blk: "size", acc: "size", ph: "spp_size", main: { sets: 4, reps: 6, pct: 75 }, spr90: 1,
  em: "Size: the squat, bench and trap bar 4 × 6 @ 75%. Box jumps; the flying sprints at 90%. The 4 × 4 on Saturday, the nasal runs on Wednesday and Sunday." });
swk(2, { blk: "size", acc: "size", ph: "spp_size", main: { sets: 4, reps: 6, pct: 77.5 }, spr90: 1,
  em: "Size: 4 × 6 @ 77.5%. The flying sprints at 90% for the last week." });
swk(3, { blk: "size", acc: "size", ph: "spp_size", main: { sets: 4, reps: 6, pct: 80 },
  em: "Size: 4 × 6 @ 80%. The flying sprints flat out from here." });
swk(4, { blk: "lighter", acc: "size", ph: "spp_lighter", light: 1, half: 1, profile: 1, e: "vo2s", tape: 1,
  em: "Lighter: the squat, bench and trap bar are their profiles — five loads, two fast reps each — and the trap bar jumps and bench throws theirs. Everything else half the sets; the 4 × 4 is 3 × 4. Tape and photos on Sunday." });
swk(5, { blk: "strength", acc: "strength", ph: "spp_strength", main: { sets: 5, reps: 3, pct: 85 }, jump: "lowbox",
  em: "Strength: 5 × 3 @ 85%. Low-box depth jumps replace the box jumps; four flying sprints." });
swk(6, { blk: "strength", acc: "strength", ph: "spp_strength", main: { sets: 5, reps: 3, pct: 87.5 }, jump: "lowbox",
  em: "Strength: 5 × 3 @ 87.5%." });
swk(7, { blk: "strength", acc: "strength", ph: "spp_strength", main: { sets: 5, reps: 3, pct: 90 }, jump: "lowbox",
  em: "Strength: 5 × 3 @ 90%." });
swk(8, { blk: "lighter", acc: "strength", ph: "spp_lighter", light: 1, half: 1, profile: 1, e: "vo2s", jump: "lowbox", tape: 1,
  em: "Lighter: the profiles again; everything else half the sets; the 4 × 4 is 3 × 4. Tape and photos on Sunday." });
swk(9, { blk: "power", acc: "power", ph: "spp_power", main: { sets: 4, reps: 2, pct: 90 }, contrast: 1, jump: "depth",
  em: "Power: 4 × 2 @ 90%, three jumps or throws 90 seconds after every double. Depth jumps replace the low-box depth jumps." });
swk(10, { blk: "power", acc: "power", ph: "spp_power", main: { sets: 4, reps: 2, pct: 92.5 }, contrast: 1, jump: "depth",
  em: "Power: 4 × 2 @ 92.5%, three jumps or throws after every double." });
swk(11, { blk: "power", acc: "power", ph: "spp_power", main: { sets: 4, reps: 2, pct: 95 }, contrast: 1, jump: "depth",
  em: "Power: 4 × 2 @ 95%, three jumps or throws after every double." });
swk(12, { blk: "test", acc: "power", ph: "spp_test", half: 1, testWeek: 1, tape: 1,
  em: "Test week: Monday the broad jump and the squat top triple; Tuesday the bench and chin-up top triples; Thursday the trap bar top triple; Saturday the 4 × 4 as the engine test. Everything else half the sets. Tape and photos on Sunday." });

/* what the morning's colour does to the session, as the check says it */
export const SPP_READY_LINE = {
  G: "GREEN — the session as written",
  Y: "YELLOW — every load −7% · the 4 × 4 at 90%",
  R: "RED — the heavy lifts, the sprints, jumps and throws, the 4 × 4, the bursts and the pressure rounds come off; the size work runs, and the pushes at half effort",
};

export const SPP_ROWS = SR;
export const sppRx = (doc) => SR[doc] || SR[1];
/* THE COMEBACK WEEK (brief 39). After seven days or more off, the first
   seven days back run the week you're on at the lighter week's dose:
   half the sets of everything, rounded up; the squat, bench and trap bar
   at half their sets (a lighter or test week borrows the sets of the
   last week that had them — no profiles, no top triples, no power
   tests); the flying sprints at 90%; box jumps only, and none after a
   heavy double; four 6-second bursts, two pressure rounds, three
   4-minute efforts; the lower pushes at 7 out of 10. The app takes 10%
   off every bar as well. Then the week in full. */
export const sppComeback = (rx) => {
  if (!rx || rx.comeback) return rx;
  let src = rx.main ? rx : null;
  for (let d = (rx.doc || 1) - 1; !src && d >= 1; d--) if (SR[d].main) src = SR[d];
  src = src || SR[1];
  return Object.assign({}, rx, { comeback: 1, half: 1, light: 0, testWeek: 0, profile: 0, contrast: 0, jump: null, spr90: 1, restart: 0, pushGate: 1,
    main: Object.assign({}, src.main, { sets: Math.ceil((rx.lean ? Math.min(LEAN_SETS, src.main.sets) : src.main.sets) / 2) }),
    e: sppTread(rx) ? "vts" : "vo2s", bk: "sb4", pr: sppArms(rx) ? "pa2" : "pr2" });
};
/* any SPP row's week: the calendar's, as the season builder hands it on */
export const sppWeekRx = (row) => Object.assign({}, sppRx(row.doc), { id: row.id, doc: row.doc, cycle: row.cycle || 1, preCamp: !!row.preCamp });

/* the tests each row carries, as one line */
export function sppTests(doc, au) {
  const rx = sppRx(doc), out = [];
  if (rx.profile) out.push("the load-velocity profiles");
  if (rx.testWeek) out.push("the broad jump", "the top triples", "the 4 × 4 as the engine test");
  if (au && rx.half) out.push("the rotational throw for distance", "the push press speed", "the arms-only test");
  if (au && rx.testWeek) out.push("the trap bar jump and bench throw profiles");
  if (rx.tape) out.push("tape", "photos");
  return out;
}
/* tape and photos: Sunday of weeks 4, 8 and 12 */
export const sppPhotoDay = (doc, day) => day === "sun" && !!sppRx(doc).tape;

/* the bar-speed phase a set is read at, by its own percentage */
export const sppVelPhase = (pct) => { const p = Number(pct) || 0; return p < 80 ? "accum" : p < 88 ? "intens" : "top"; };

/* ---------- how the numbers are picked ---------- */
const half = (n) => Math.ceil(n / 2);
/* the week's sets: half, rounded up, in the lighter weeks and test week */
const hs = (rx, n) => (rx.half ? half(n) : n);
/* the trap bar jumps: half in the first week back after time off, like everything else in it */
const tbjSets = (rx) => (rx.testWeek ? 3 : rx.comeback && rx.guardOn ? 2 : 4);
/* a number by the block the week is written in */
const by = (rx, o) => (o[rx.acc] != null ? o[rx.acc] : o.size);
export const sppMainLine = (rx) => (rx.main ? rx.main.sets + " × " + rx.main.reps + " @ " + rx.main.pct + "%" : "");
/* THE RAMP, on the card of every main lift: bar × 8, then 40% × 5,
   55% × 3, 65% × 2, 75% × 1 and 85% × 1 — each step only while it's at
   least 5% under the day's working weight. A minute between. */
const RAMP = [[0, 8], [40, 5], [55, 3], [65, 2], [75, 1], [85, 1]];
export const sppRamp = (pct) => RAMP.filter((r) => r[0] <= Number(pct) - 5);
/* a main lift's minutes, the ramp in them; with three work sets (THE
   CUTS) 17 in the size block, 18 in the strength block, 21 with the power
   block's jumps */
const leanMain = (rx) => !!rx.lean && !!rx.main && rx.main.sets <= LEAN_SETS;
const mainM = (rx) => (rx.testWeek ? 25 : leanMain(rx) ? (rx.contrast ? 21 : rx.main.reps >= 6 ? 17 : 18)
  : rx.contrast || (rx.main && rx.main.sets >= 5) ? 25 : 21);
/* the power block's rest: 90 seconds, the three jumps or throws, two minutes */
const thenRest = (what) => ({ kind: "rest", opt: { a: 90, then: what, w: 15, b: 120 }, title: "REST" });

const PSQ = { size: { sets: 3, reps: 5, pct: 65 }, strength: { sets: 3, reps: 3, pct: 72.5 }, power: { sets: 3, reps: 2, pct: 75 } };
/* Saturday's one-arm landmine push press: by weight and reps, every rep fast — no working max, no profile */
const PP = { size: { sets: 4, reps: 5 }, strength: { sets: 5, reps: 3 }, power: { sets: 5, reps: 3 } };
const BTG = { size: { reps: 8, pct: 70 }, strength: { reps: 6, pct: 75 }, power: { reps: 5, pct: 75 } };
const CHIN = { size: [4, 6], strength: [5, 4], power: [4, 3] };
/* the chin-ups' sets: three in every block from THE CUTS, as the bench has */
const chinSets = (rx) => (rx.lean ? LEAN_SETS : by(rx, CHIN)[0]);
/* Tuesday's one-arm landmine press, each side */
const LMP = { size: [3, 8], strength: [4, 5], power: [3, 4] };
const BSS = { size: [3, 8], strength: [3, 6], power: [2, 6] };
/* Monday's Bulgarian split squat: two sets in every block from the trim */
export const sppBss = (rx) => (rx.fit ? Math.min(2, by(rx, BSS)[0]) : by(rx, BSS)[0]);
export const sppPsq = (rx) => (rx.testWeek || rx.lean ? null : Object.assign({}, by(rx, PSQ), { sets: hs(rx, by(rx, PSQ).sets) }));
export const sppPp = (rx) => Object.assign({}, by(rx, PP), { sets: hs(rx, by(rx, PP).sets) });
/* Thursday's flying sprints: three in the size block, four after */
export const sppSprints = (rx) => hs(rx, by(rx, { size: 3, strength: 4, power: 4 }));
/* Thursday's heavy sled: five runs, three in the lighter weeks, two in test week */
export const sppSled = (rx) => (rx.testWeek ? 2 : rx.half ? 3 : 5);
const DROP = "the last set to failure, then 30% lighter and go again";
/* THE CABLE CRUNCH: the abs loaded, so they grow thick enough to show —
   Wednesday's and Sunday's, back to back with the pull before it */
const CRUNCH = (rx) => ({ n: "Cable crunch", s: hs(rx, 3) + " × 10–15 · one or two left", cue: "Kneel facing a high cable, the rope held either side of your head. Curl your ribs down towards your hips, so your back rounds and your hips stay still, then uncurl slowly. Add weight when 15 is easy.", id: "s_crunch", k: "wr", sets: hs(rx, 3), reps: "10–15", rest: "Rest 60 s", rt: 60 });
/* THE SIDE PLANK: Thursday's and Saturday's ab finish, a hold, in seconds */
const SIDE_PLANK = (rx, o) => Object.assign({ n: "Side plank", s: hs(rx, 2) + " × 30–45 s each side", cue: "Lie on your side propped on your forearm, elbow under your shoulder. Lift your hips so you're straight from head to feet, and hold. Then the other side.", id: "s_splank", k: "chk" }, o || {});
/* THE LANDMINE ROTATION: rotation under load, turned from the hips —
   Tuesday's, straight after the landmine press with the bar still in
   the landmine (after the bench and chins from THE CUTS), and Saturday's,
   before the 4 × 4. One exercise, so each day's weight starts from the
   other's */
const LAND_ROT = (L, since) => ({ L, n: "Landmine Rotation", since, m: 4, rest: "Rest 60 s", rt: 60, rxLine: (rx) => hs(rx, 3) + " × 6–8 each side",
  items: (rx) => [{ n: "Landmine rotation", s: hs(rx, 3) + " × 6–8 each side · controlled", cue: "Turn the bar from one hip to the other with your arms straight, the turn coming from your hips and feet, never your lower back. Set up: one end of a barbell in a landmine, or wedged into a corner on a towel. The weight goes on the end you hold. Face the landmine, feet a bit wider than your shoulders, knees soft. Hold the bar just below the plate, both hands wrapped round it, one over the other, arms straight out in front of your chest. The move: turn your hips and shoulders together to the right and let the bar come down in an arc to just outside your right hip, arms straight. Your left heel lifts and that foot pivots on its ball, so your left knee and hip turn in with you; your right foot stays flat. Stop when the end of the bar is level with your hip. Pull it back up the same arc, through the middle in front of your chest, and down to your left hip, the right foot pivoting this time. Each hip is one rep: 6–8 to each side. Breathe out on the way down to the hip, in on the way back up. Speed: about 2 seconds down to each hip, and back up under control: the bar never swings you round. Feel it in your sides and round your hips, not your lower back. Wrong: arms bending, your shoulders turning while your hips stay square, the bar dropping fast at the bottom, or your lower back twisting or arching. Weight: the bar plus 5–10 kg to start; add 2.5 kg when every rep of every set is smooth.", id: "s_landrot", k: "wr", sets: hs(rx, 3), reps: "6–8/side" }],
  why: "Rotation under load, driven from the hips: the force side of the turn the throws train fast." });
const RUN_FIELDS = [{ k: "w", l: "DISTANCE (KM)" }, { k: "hr", l: "AVERAGE HEART RATE (BPM)" }];
/* THE ABS, MOVED UP, AND THE NEW PAIRS — from Monday 14 December (brief 47).
   On the three days the day's ab exercise was the session's last card, it
   now comes after the heavy lifting and in front of the work that needs no
   braced trunk:
   - Tuesday's ab wheel in front of the rows and dips, behind the bike work
     (its totals are compared week to week, so it's never ridden on tired
     arms), on its own: every free partner that morning shares its muscles;
   - Thursday's decline sit-up back to back with the trap bar shrug, after
     the Nordics, in front of the hip pair;
   - Saturday's hanging leg raise back to back with the cable lateral
     raise, behind the landmine rotation, in front of the hip pair.
   The hip pair closes Thursday and Saturday, as it was built to. Monday is
   as it was: its abs were never last, and the only earlier place for them
   is in front of the ankle three, which the calf raise would tire.
   And three more pairs, where two exercises share no working muscle:
   Wednesday's lateral raise with the medicine-ball drops and its side neck
   raise with the woodchop (the woodchop no longer on its own), and
   Sunday's face pull with the medicine-ball drops.
   A pair is two exercises for different parts of the body, each done in
   the other's rest: the same sets, reps, weights and logs, in less time,
   and more rest between an exercise's own sets than it had alone. Pairs
   that share a muscle did less work in the trials, so none do; the main
   lifts, the jumps, throws and sprints, the bike and the runs, and the
   tendon cards are never paired. */
export const ABS_UP_SINCE = SYSTEM_SINCE;
export const absUp = (rx) => sysOn(rx);
const PAIR_WHY = "Back to back with an exercise that shares none of its muscles, each in the other's rest: the same work in less time.";

/* ---------- the warm-ups ---------- */
export const SPPROTO = {
  S_WU_MON: { n: "Warm-up", s: "5 min · Mon", c: C.cobalt,
    note: "The box jumps have their own card, next. The ramp to the working sets is on the squat's own card.",
    i: [["Easy bike", "3 min"], ["Spanish squat hold", "2 × 30 s"]] },
  S_WU_TUE: { n: "Warm-up", s: "6 min · Tue", c: C.cobalt,
    note: "The ramp to the working sets is on the bench's own card.",
    i: [["Band pull-apart", "2 × 15"], ["Band dislocate", "2 × 10"], ["Push-up", "×10"], ["Then two easy throws of each", "at half effort"]] },
  S_WU_WED: { n: "Warm-up", s: "5 min · Wed", c: C.cobalt,
    i: [["Band pull-apart", "2 × 15"], ["Push-up", "×10"], ["Then a light set", "of the incline press and the pulldown"]] },
  S_WU_THU: { n: "Warm-up · legs and build-ups", s: "10 min · Thu", c: C.cobalt,
    note: "Never sprint cold. The build-ups are the sprint warm-up; the ramp to the trap bar is on its own card.",
    i: [["Easy bike", "3 min"], ["Leg swings", "×10 each way, each leg"], ["A-skips", "2 × 15 m"], ["Walking lunges", "×10"],
      ["SPRINT BUILD-UPS", ""], ["20 m @ 60%", "×1"], ["20 m @ 75%", "×1"], ["20 m @ 90%", "×1"]] },
  S_WU_SAT: { n: "Warm-up", s: "6 min · Sat", c: C.cobalt,
    note: "The same as Tuesday's: bands, push-ups, then two easy throws of each at half effort.",
    i: [["Band pull-apart", "2 × 15"], ["Band dislocate", "2 × 10"], ["Push-up", "×10"], ["Then two easy throws of each", "at half effort"]] },
  S_WU_SUN: { n: "Warm-up", s: "4 min · Sun", c: C.cobalt,
    i: [["Band pull-apart", "2 × 15"], ["Band dislocate", "2 × 10"], ["Then a light set", "of the cable lateral raise and the curl"]] },
  /* THE TRIM: Saturday's flying sprints have a warm-up of their own, the
     bike inside and the rest outside, on the straight they're run on */
  S_WU_SPRINT: { n: "Warm-up · the sprints", s: "8 min · Sat", c: C.cobalt,
    note: "Never sprint cold. The bike inside, then everything else outside, on the straight you'll sprint on. The build-ups are the sprint warm-up.",
    i: [["Easy bike", "3 min"], ["OUTSIDE, ON THE STRAIGHT YOU'LL SPRINT ON", ""], ["Leg swings", "×10 each way, each leg"], ["A-skips", "2 × 15 m"],
      ["SPRINT BUILD-UPS", ""], ["20 m @ 60%", "×1"], ["20 m @ 75%", "×1"], ["20 m @ 90%", "×1"]] },
};

/* ---------- THE MOVEMENT BLOCK ----------
   Optimal Fighter · Move's gym mornings, in place of the warm-up from MOVE
   week 1: optimal-8-move.md, day by day. A row's third entry is the move
   whose level the card shows; a fourth, the library entry its words come
   from, where the warm-up's own entry would say otherwise. */
Object.assign(SPPROTO, {
  S_MV_MON: { n: "The movement block", s: "11 min · Mon", c: C.cobalt, mv: 1, area: "Hips, knees and lower back",
    note: "The box jumps have their own card, next. The ramp to the working sets is on the squat's own card.",
    i: [["Easy bike", "2 min", null, "Easy bike, two minutes"], ["90/90 hip switches", "2 × 5 each way", "mv_9090", "90/90 switches, by level"],
      ["Cossack squats", "1 × 5 each side · 3-second pause at the bottom", "mv_cossack", "Cossack squat, by level"],
      ["Bird dog", "5 each side", "mv_birddog"], ["Spanish squat hold", "3 × 45 s · hard, 7 out of 10 · 30 s between", "mv_spanish", "Spanish squat hold, by level"]] },
  S_MV_TUE: { n: "The movement block", s: "8 min · Tue", c: C.cobalt, mv: 1, area: "Lower back and shoulders",
    note: "The ramp to the working sets is on the bench's own card.",
    i: [["Bird dog", "5 each side", "mv_birddog"], ["Cable external rotation at shoulder height", "2 × 10–12 each arm · 2-second hold · add weight when 12 is clean"],
      ["Push-up plus", "×10"], ["Then two easy throws of each", "at half effort"]] },
  S_MV_WED: { n: "The movement block", s: "9 min · Wed", c: C.cobalt, mv: 1, area: "Hips, ankles and overhead",
    i: [["Goblet squat pry", "2 × 30 s", "mv_pry"], ["Prone Y-raise", "2 × 10 · 2-second hold at the top · 1–2 kg to start"],
      ["Side-lying dumbbell external rotation", "2 × 12 each arm"], ["Push-up plus", "×10"], ["Then a light set", "of the incline press and the pulldown"]] },
  S_MV_THU: { n: "The movement block", s: "12 min · Thu", c: C.cobalt, mv: 1, area: "Hips, balance and sprint prep",
    note: "Never sprint cold. The build-ups are the sprint warm-up; the ramp to the trap bar is on its own card.",
    i: [["Easy bike", "2 min", null, "Easy bike, two minutes"], ["Leg swings", "×10 each way, each leg"], ["Hip airplanes", "2 × 4 each side", "mv_airplane", "Hip airplanes, by level"],
      ["World's greatest stretch", "3 each side"],
      ["A-skips", "2 × 15 m"], ["SPRINT BUILD-UPS", ""], ["20 m @ 60%", "×1"], ["20 m @ 75%", "×1"], ["20 m @ 90%", "×1"]] },
  S_MV_SAT: { n: "The movement block", s: "11 min · Sat", c: C.cobalt, mv: 1, area: "Mid-back, shoulders and Achilles",
    i: [["Elbow to the ceiling", "6 each side", "mv_elbow"], ["Cable external rotation at shoulder height", "2 × 10–12 each arm · 2-second hold"],
      ["Push-up plus", "×10"], ["Achilles pushes", "5 × 4 each leg · 3 s on, 3 s off · 8 out of 10"],
      ["Then two easy throws of each", "at half effort"]] },
  S_MV_SUN: { n: "The movement block", s: "10 min · Sun", c: C.cobalt, mv: 1, area: "The whole body",
    i: [["Turkish get-up", "2 each side · slow, 3 s in every position", "mv_getup", "Turkish get-up, slow"], ["Suitcase carry", "2 × 30 m each hand"],
      ["Band pull-apart", "×15"], ["Then a light set", "of the cable lateral raise and the curl"]] },
});
/* from the tendon work's week 1: Monday's block without its Spanish squat
   and Saturday's without its two-footed Achilles pushes — the lower
   pushes take their place, on a card of their own */
Object.assign(SPPROTO, {
  S_MV_MON_T: Object.assign({}, SPPROTO.S_MV_MON, { s: "8 min · Mon", i: SPPROTO.S_MV_MON.i.filter((r) => r[0] !== "Spanish squat hold") }),
  S_MV_SAT_T: Object.assign({}, SPPROTO.S_MV_SAT, { s: "7 min · Sat", area: "Mid-back and shoulders", i: SPPROTO.S_MV_SAT.i.filter((r) => r[0] !== "Achilles pushes") }),
});
/* from the audit's week, Monday 23 November: Monday's block ends with
   three easy box jumps, so the first hard jump isn't a cold one */
Object.assign(SPPROTO, {
  S_MV_MON_A: Object.assign({}, SPPROTO.S_MV_MON_T, { i: SPPROTO.S_MV_MON_T.i.concat([["Then three easy box jumps", "at half effort"]]) }),
});
/* PRIMAL MOVEMENT, from Monday 14 December (primal.js): the same minutes
   (Saturday's block a minute more), crawling and walking low in the
   single-joint drills' place. The bear
   line every morning, the crab line on the upper-body mornings, the squat
   line on the leg mornings and Wednesday; a long, still back in all of
   them, so the first hour up is safe for them. Ten wrist rocks each way
   first, every morning. Two lengths of each line (three on Wednesday, one
   on Thursday, the longest work morning). The day's own prep stays:
   the bike, the Cossacks before the squat, the cable rotation before the
   pressing, the get-up and the carry, the jumps, throws, build-ups and
   light sets. */
const LINE_DOSE = "2 × 10 m · or 30 s each";
/* the wrists carry the body bent back in every crawl: ten rocks each way first */
const WRISTS = ["Wrist rocks", "10 with your fingers forward · 10 with your fingers turned back"];
Object.assign(SPPROTO, {
  S_MV_MON_P: { n: "The movement block", s: "8 min · Mon", c: C.cobalt, mv: 1, area: "Crawl and squat, then the hips",
    note: "The box jumps have their own card, next. The ramp to the working sets is on the squat's own card.",
    i: [["Easy bike", "2 min", null, "Easy bike, two minutes"], WRISTS, ["The bear line", LINE_DOSE, "pm_bear"], ["The squat line", LINE_DOSE, "pm_squat"],
      ["Cossack squats", "1 × 5 each side · 3-second pause at the bottom", "mv_cossack", "Cossack squat, by level"], ["Then three easy box jumps", "at half effort"]] },
  S_MV_TUE_P: { n: "The movement block", s: "8 min · Tue", c: C.cobalt, mv: 1, area: "Crawl and crab, then the shoulders",
    note: "The ramp to the working sets is on the bench's own card.",
    i: [WRISTS, ["The bear line", LINE_DOSE, "pm_bear"], ["The crab line", LINE_DOSE, "pm_crab"],
      ["Cable external rotation at shoulder height", "2 × 10–12 each arm · 2-second hold · add weight when 12 is clean"], ["Then two easy throws of each", "at half effort"]] },
  S_MV_WED_P: { n: "The movement block", s: "9 min · Wed", c: C.cobalt, mv: 1, area: "Crawl, crab and squat",
    i: [WRISTS, ["The bear line", "3 × 10 m · or 30 s each", "pm_bear"], ["The crab line", "3 × 10 m · or 30 s each", "pm_crab"], ["The squat line", "3 × 10 m · or 30 s each", "pm_squat"],
      ["Then a light set", "of the incline press and the pulldown"]] },
  S_MV_THU_P: { n: "The movement block", s: "12 min · Thu", c: C.cobalt, mv: 1, area: "Crawl, squat and sprint prep",
    note: "Never sprint cold. The build-ups are the sprint warm-up; the ramp to the trap bar is on its own card.",
    i: [["Easy bike", "2 min", null, "Easy bike, two minutes"], ["Leg swings", "×10 each way, each leg"], WRISTS, ["The bear line", "1 × 10 m · or 30 s", "pm_bear"], ["The squat line", "1 × 10 m · or 30 s", "pm_squat"],
      ["World's greatest stretch", "3 each side"],
      ["A-skips", "2 × 15 m"], ["SPRINT BUILD-UPS", ""], ["20 m @ 60%", "×1"], ["20 m @ 75%", "×1"], ["20 m @ 90%", "×1"]] },
  S_MV_SAT_P: { n: "The movement block", s: "8 min · Sat", c: C.cobalt, mv: 1, area: "Crawl and crab, then the shoulders",
    i: [WRISTS, ["The bear line", LINE_DOSE, "pm_bear"], ["The crab line", LINE_DOSE, "pm_crab"],
      ["Cable external rotation at shoulder height", "2 × 10–12 each arm · 2-second hold"], ["Then two easy throws of each", "at half effort"]] },
  S_MV_SUN_P: { n: "The movement block", s: "10 min · Sun", c: C.cobalt, mv: 1, area: "Crawl, crab and the whole body",
    i: [WRISTS, ["The bear line", LINE_DOSE, "pm_bear"], ["The crab line", LINE_DOSE, "pm_crab"],
      ["Turkish get-up", "2 each side · slow, 3 s in every position", "mv_getup", "Turkish get-up, slow"], ["Suitcase carry", "2 × 30 m each hand"],
      ["Then a light set", "of the cable lateral raise and the curl"]] },
});
/* a day's first block: the warm-up before MOVE, the movement block from
   its week 1, the primal block from 14 December */
const MOVE_MINS = { mon: 11, tue: 8, wed: 9, thu: 12, sat: 11, sun: 10 };
const MOVE_MINS_T = { mon: 8, sat: 7 };
const mvKey = (d, rx) => (d === "thu" && rx.guardOn && rx.fit && primalOn(rx) ? "S_MV_THU_S" : primalOn(rx) ? "S_MV_" + d.toUpperCase() + "_P" + (rx.lean && LEAN_MV[d] ? "L" : "") : "S_MV_" + d.toUpperCase() + (rx.tw && MOVE_MINS_T[d] ? (d === "mon" && rx.au ? "_A" : "_T") : ""));
/* THE CUTS: Wednesday's and Sunday's primal blocks without their last row,
   the light set of the lifts that are out; the movement itself, and the
   minutes, as they were */
Object.assign(SPPROTO, {
  S_MV_WED_PL: Object.assign({}, SPPROTO.S_MV_WED_P, { i: SPPROTO.S_MV_WED_P.i.filter((r) => r[0] !== "Then a light set") }),
  S_MV_SUN_PL: Object.assign({}, SPPROTO.S_MV_SUN_P, { i: SPPROTO.S_MV_SUN_P.i.filter((r) => r[0] !== "Then a light set") }),
});
const LEAN_MV = { wed: 1, sun: 1 };
/* Thursday's block since the flying sprints went to Saturday: what follows it is the heavy sled, so the build-ups to 90% and the
   skips are out and one easy sled run is in. For weeks from guard.js's date: a day trained before keeps the page it had. */
SPPROTO.S_MV_THU_S = Object.assign({}, SPPROTO.S_MV_THU_P, { area: "Crawl, squat and sled prep", note: "The easy sled run is the warm-up for the heavy ones; the ramp to the trap bar is on its own card.",
  i: SPPROTO.S_MV_THU_P.i.filter((r) => !/^(A-skips|SPRINT BUILD-UPS|20 m @)/.test(r[0])).concat([["Easy sled run", "20 m · about half your working load, then a minute's rest", null, "Heavy sled sprint"]]) });
/* the primal block's minutes, where they differ: Saturday's two lines take a minute more than the drills they replace */
const MOVE_MINS_P = { sat: 8 };
const mvMins = (d, rx) => (primalOn(rx) && MOVE_MINS_P[d] ? MOVE_MINS_P[d] : rx.tw && MOVE_MINS_T[d] ? MOVE_MINS_T[d] : MOVE_MINS[d]);
const moveA = (d, wu, m, line) => ({ L: "A", n: "Warm-up", m: (rx) => (rx.mw ? mvMins(d, rx) : m),
  p: (rx) => (rx.mw ? mvKey(d, rx) : wu),
  rxLine: (rx) => { if (!rx.mw) return line; const a = SPPROTO[mvKey(d, rx)].area; return mvMins(d, rx) + " min · " + a.charAt(0).toLowerCase() + a.slice(1); } });

/* THE LOWER PUSHES: the Achilles and the knee tendon, three gym mornings
   a week from the tendon work's week 1 — Monday's and Thursday's straight
   after the jumps, before the heavy lifting; Saturday's after the
   movement block. From the tendon system's week 1, Monday 14 December
   (tendons.js), only the transition and the camp's final week keep them. One leg at a time, the legs in turn. A red morning
   swaps the card for its half-effort twin. In MOVE's test weeks,
   Monday's knee pushes become the single-leg leg extension, the heaviest
   five: one of the two tendon numbers. */
const LEG_FIELDS = [{ k: "r", l: "RIGHT LEG (KG)" }, { k: "l", l: "LEFT LEG (KG)" }];
const PUSH_WHY = "Heavy enough to change a tendon: about a minute of hard pushing for each, three mornings a week, for good. Ease in over a second, breathe out through every push, and never jerk it.";
export const lowerPushes = (L, o) => { o = o || {};
  const eff = (rx) => pushEffort(rx.tw, { red: o.red, fw: o.fw, trans: o.trans, gate: rx.pushGate });
  const tn = (rx) => !!o.mon && isMoveTestWeek(rx.mw) && !(rx.guardOn && (o.red || rx.noImpact || rx.comeback));
  const B = { L, n: "The Lower Pushes", since: TENDON_SINCE, m: 10, hide: (rx) => !rx.tw || (sysOn(rx) && !o.trans && !o.fw) || (o.hide ? !!o.hide(rx) : false), rest: "Rest while the other leg pushes", rt: 0,
    rxLine: (rx) => "5 × 4 each leg, the legs in turn · " + eff(rx),
    items: (rx) => [{ n: "Achilles pushes", s: "5 × 4 each leg · 3 s on, 3 s off · " + eff(rx), cue: "On the Smith machine, the safety stops just above the bar. One leg, the ball of the foot on a plate, the heel dropped below it, knee straight, the bar across your upper back against the stops. Push the ball of your foot down as if rising onto your toes.", id: "s_achpush", k: "chk" },
      tn(rx) ? { n: "Single-leg leg extension, heaviest 5", s: "5 sets each leg · 2 warm-ups, then 3 heavy sets of 5 · a tendon number", cue: "In place of today's knee pushes. Every set is one leg at a time, the right then the left, every rep the leg all the way straight and lowered under control. Set 1, warm-up: 5 reps at about half the weight you'll start the heavy sets with. Set 2, warm-up: 3 reps at about three-quarters of it. Sets 3, 4 and 5, heavy: 5 reps each, and rest 2 minutes once both legs have done the set. Start the heavy sets at your last test's weight; the first time, a weight you're sure you can lift 5 times. If all 5 reps were clean, add the smallest step for the next heavy set; if one wasn't, take one step off. Log the heaviest weight you did 5 clean reps with, each leg.", id: "s_tn_legext", k: "out", u: "kg each leg", fields: LEG_FIELDS, rest: "Rest 2:00 between the heavy sets", rt: 120 }
        : { n: "Knee pushes", s: "5 × 4 each leg · 3 s on, 3 s off · " + eff(rx), cue: "On the leg extension, one leg: the knee in line with the pivot, the pad on the front of your ankle, the knee bent to a right angle, the pin at the bottom of the stack. Push your shin forward into the pad.", id: "s_kneepush", k: "chk" }],
    why: PUSH_WHY };
  if (!o.red) B.red = lowerPushes(L, Object.assign({}, o, { red: 1 }));
  return B; };

/* THE HIP PAIR: the Copenhagen lifts and the star side plank, from the
   tendon work's week 1, in the Copenhagen plank's place on Thursday and
   Saturday — the groin and the outer hip, each a card of its own */
export const hipPair = (L) => ({ L, n: "The Hip Pair", since: TENDON_SINCE, m: 5, hide: (rx) => !rx.tw, rest: "Rest 20 s", rt: 20,
  rxLine: () => "2 × 4 each side of each · 3-second holds",
  items: () => [{ n: "Copenhagen lifts", s: "2 × 4 each side · up in 1 s, hold 3 s, down in 3 s", cue: "Lie on your side, propped on your forearm, the top leg on a bench, the bottom leg underneath. Lift your hips until your body is a straight line, hold, then lower until your hip touches down.", id: "s_copenlift", k: "chk", lv: "mv_copen" },
    { n: "Star side plank", s: "2 × 4 each side · lift the top leg, hold 3 s, lower in 3 s", cue: "A side plank on your forearm, feet stacked. Lift the top leg straight up about 30 cm, toes forward, hold, lower. Hips up the whole set.", id: "s_star", k: "chk", lv: "mv_star" }],
  why: "The groin and the outer hip, twice a week: a 3-second hold at the top of every lift is the load tendons respond to." });

/* THE BACK EXTENSION: Sunday, straight after the hammer curls, by MOVE's
   phase — held still, then through its range, then the Jefferson curl
   once its gate is passed; the back hold on the test weeks */
export const backExt = (rx) => {
  if (isMoveTestWeek(rx.mw)) return { n: "The back hold", title: "The Back Hold", s: "as long as you can · standard 11", cue: "On the 45-degree back extension, body straight, arms crossed. Hold as long as you can and put the seconds in.", id: "mv11", k: "out", u: "seconds" };
  const ph = movePhase(rx.mw);
  if (ph === "restore") return { n: "Back extension hold", s: "3 × 30 s · body straight", cue: "On the 45-degree back extension, hips on the pad, ankles locked. Body in a straight line from head to heels, arms crossed, and hold.", id: "s_bkext", k: "chk" };
  if (ph === "own" && rx.jeff) return { n: "Jefferson curl", title: "Jefferson Curl", s: "2 × 8 · 5 s down, 5 s up · from 5 kg, +2.5 kg every 2 weeks while it's pain-free, up to 20 kg", cue: "Stand on a box, legs straight, a light dumbbell in both hands. Chin to chest, roll down one vertebra at a time, then roll back up the same way.", id: "s_jeff", k: "wr", sets: 2, reps: 8 };
  return { n: ph === "own" ? "Back extension, full range, a plate at your chest" : "Back extension, full range", s: "2 × 12 · 2-second hold at the top", cue: "Curl down slowly, one bit of your spine at a time, as far as you go. Then rise back up to a straight line, and no further.", id: "s_bkext", k: "chk" };
};

/* the profile rows, two fast reps a load, the watch recording */
const FIVE = "50 · 60 · 70 · 80 · 85% — two reps each";
const PROFILE_WHY = "A percentage is a guess about today from a number measured weeks ago; a velocity is a measurement of today. The lighter weeks redraw every line.";

/* the weekly check — Prep's, with the arm and shoulders on the tape weeks */
const checkItems = (rx) => [{ n: "Bodyweight", s: "kg", id: "wr_bw", k: "out", u: "kg" }, { n: "Waist", s: "cm", id: "pwr_waist", k: "out", u: "cm" }]
  .concat(rx.tape ? [{ n: "Arm", s: "cm · flexed, at the biggest point", id: "s_arm", k: "out", u: "cm" },
    { n: "Shoulders", s: "cm · around the widest point", id: "s_sh", k: "out", u: "cm" }] : [])
  .concat([{ n: "Resting heart rate", s: "bpm", id: "wr_rhr", k: "out", u: "bpm" },
    { n: "Green days", s: "count", id: "pwr_g", k: "out", u: "days" }, { n: "Yellow days", s: "count", id: "pwr_y", k: "out", u: "days" }, { n: "Red days", s: "count", id: "pwr_r", k: "out", u: "days" },
    { n: "Hips", s: "0–10", id: "wr_hip", k: "out", u: "0–10" }, { n: "Lower back", s: "0–10", id: "wr_lb", k: "out", u: "0–10" }, { n: "Shoulders", s: "0–10", id: "wr_sh", k: "out", u: "0–10" },
    { n: "Elbows", s: "0–10", id: "wr_el", k: "out", u: "0–10" }, { n: "Wrists", s: "0–10", id: "wr_wr", k: "out", u: "0–10" },
    { n: "Knees", s: "0–10", id: "wr_kn", k: "out", u: "0–10" }, { n: "Achilles", s: "0–10", id: "wr_ach", k: "out", u: "0–10" },
    { n: "Hamstrings", s: "0–10", id: "wr_ham", k: "out", u: "0–10" },
    { n: "Hours of sleep, averaged", s: "hours a night", id: "wr_sleep", k: "out", u: "hours" },
    { n: "Lights-out time, averaged", s: "what time the light went off", id: "wr_lights", k: "out", u: "e.g. 20:00", fields: LIGHTS_FIELDS },
    { n: "Energy", s: "1–10", id: "wr_en", k: "out", u: "1–10" },
    { n: rx.mw ? "Evenings you did RANGE or a movement session" : "Evenings you did RANGE", s: "0–7", id: "wr_home", k: "out", u: "0–7" }]);

/* THE ENGINE BASE · from Monday 16 November: the Saturday easy hour on the
   bike, and Sunday's nasal run at 40 minutes, 30 in the lighter weeks and
   test week. Before it, the two 30-minute runs held the engine where it was;
   the hard sessions don't change. */
export const ENGINE_SINCE = "2026-11-16";
/* THE CUTS: from 14 December the easy hour runs only in a week with fewer
   than two boxing evenings — Settings' boxing evenings, with any day's
   BOXING TONIGHT switch — since the boxing is the engine work then */
export const LEAN_BOX_NIGHTS = 2;
export const sppEasyHour = (rx, boxNights) => (rx.eb && !(rx.lean && (Number(boxNights) || 0) >= LEAN_BOX_NIGHTS) ? (rx.half ? 30 : 45) : 0);
export const sppSunRun = (rx) => (rx.eb && !rx.half ? 40 : 30);

/* the nasal run, Wednesday and Sunday, after the session. In a week with a sore Achilles or knee it is ridden: the same minutes
   and the same heart rate, logged on its own line so a ride's kilometres never sit in the run's history (guard.js) */
const RIDE_FIELDS = [{ k: "hr", l: "AVERAGE HEART RATE (BPM)" }];
const nasalRun = (L, sun) => { const min = (rx) => (sun ? sppSunRun(rx) : 30); return { L, n: (rx) => (rx.noImpact ? "The Easy Ride" : "The Nasal Run"), libAs: (rx) => (rx.noImpact ? "Easy bike" : null), m: min, eng: 1, engKey: "base",
  timer: (rx) => ({ kind: "z2", opt: { min: min(rx), label: "EASY — NOSE ONLY · 65–75% OF PEAK" }, title: rx.noImpact ? "THE EASY RIDE" : "THE NASAL RUN" }),
  rxLine: (rx) => min(rx) + " min easy, nose only · 65–75% of peak",
  items: (rx) => [rx.noImpact ? { n: "The easy ride", s: "average heart rate", cue: "On the bike in place of the run, while the Achilles or knee is sore. Easy, breathing in and out through your nose the whole way. If you need your mouth, slow down.", id: "s_ride", k: "out", u: "bpm", fields: RIDE_FIELDS }
    : { n: "The nasal run", s: "distance and average heart rate", cue: "Easy, on the road or a treadmill, breathing in and out through your nose the whole way. If you need your mouth, slow down.", id: "s_run", k: "out", u: "km · bpm", fields: RUN_FIELDS }],
  why: "Easy, and on the size days, so they take nothing from the heavy and fast sessions." }; };

/* THE NECK PAIR: front and back, light and slow, once a week — Monday's
   until the trim, Sunday's from it, after the drops. One pair of ids, so
   Sunday's weights start from Monday's */
const neckPair = (L, since, hide) => ({ L, n: "Lying Neck Curl + Lying Neck Extension", since, m: 6, pair: 1, hide, rxLine: () => "back to back · 45 s after each pair",
  items: (rx) => [{ n: "Lying neck curl", s: hs(rx, 3) + " × 15–20 · slow, never jerked", cue: "Lie face up on a bench with your head off the end, a folded towel and a light plate on your forehead, held with both hands. Let your head go back slowly, then curl your chin to your chest. Start with 2.5–5 kg and add a little only when 20 is easy.", id: "s_neckc", k: "wr", sets: hs(rx, 3), reps: "15–20", rest: "straight into the neck extension", rt: 0 },
    { n: "Lying neck extension", s: hs(rx, 3) + " × 15–20 · slow, never jerked", cue: "Lie face down on a bench with your head off the end, a folded towel and a light plate on the back of your head, held with both hands. Lower your chin towards your chest, then lift your head until you're looking straight ahead. Start light, as for the curl.", id: "s_necke", k: "wr", sets: hs(rx, 3), reps: "15–20", rest: "Rest 45 s", rt: 45 }],
  why: "Back to back, 45 seconds after each pair. Light and slow: the neck grows on reps, not heavy plates." });
/* THE FLYING SPRINTS: Thursday's until the trim; from it Saturday's,
   outside, first, after a warm-up of their own */
/* the power block's jumps after the squat and the trap bar: none in a week with a sore Achilles or knee. The bench keeps its throws. */
const legContrast = (rx) => !!rx.contrast && !rx.noImpact;
const SPRINT_OFF = (rx) => !!rx.testWeek || !!rx.noFlying;

/* THE CALVES AND THE LEG RAISE, Monday. In MOVE's test weeks the calf raise is the heaviest five; on a red morning, or in a
   week with a sore Achilles or knee, it is the usual sets: a test is for a good day. */
/* a red morning's calf and tendon sets are at half weight, and say so: the words are what the weight box reads */
export const HALF_RED = " · half your usual weight, a red morning";
const calfPair = (red) => { const B = { L: "G", n: (rx) => (rx.tw ? "Towel Calf Raise + Hanging Leg Raise" : "Standing Calf Raise + Hanging Leg Raise"), m: 6, pair: 1,
      rxLine: () => "back to back · 60 s after each pair",
      /* from MOVE week 1, heavier and slower: more load on the Achilles;
         from the tendon work's week 1, on a towel, for the sole of the foot
         too, and in MOVE's test weeks the heaviest five, a tendon number */
      items: (rx) => [rx.tw && isMoveTestWeek(rx.mw) && !rx.noImpact && !red && !(rx.guardOn && rx.comeback)
        ? { n: "Towel calf raise, heaviest 5", s: "5 sets · 2 warm-ups, then 3 heavy sets of 5 · a tendon number", cue: "In place of today's calf raise sets. On the towel, every rep at the usual tempo: 3 seconds up, 2 at the top, 3 down, 2 at the bottom stretch. Set 1, warm-up: 5 reps at about half the weight you'll start the heavy sets with. Set 2, warm-up: 3 reps at about three-quarters of it. Sets 3, 4 and 5, heavy: 5 reps each, each one straight into a set of the leg raises, as usual. Start the heavy sets at your last test's weight; the first time, a weight you're sure you can lift 5 times. If all 5 reps were full and at the tempo, add the smallest step for the next heavy set; if one wasn't, take one step off. Log the heaviest weight you did 5 full reps with.", id: "s_tn_calf", k: "out", u: "kg", rest: "straight into the leg raise", rt: 0 }
        : rx.tw ? { n: "Towel calf raise", s: hs(rx, 3) + " × 6–10" + (red ? HALF_RED : "") + " · 3 s up, 2 s at the top, 3 s down, 2 s at the bottom", cue: "A rolled towel under your toes, so they're bent up as far as they go at the top. All the way down to a full, pain-free stretch, then all the way up.", id: "s_calf", k: "wr", sets: hs(rx, 3), reps: "6–10", rest: "straight into the leg raise", rt: 0 }
        : { n: "Standing calf raise", s: hs(rx, 3) + (rx.mw ? " × 6–10 · 3 s up, 3 s down, 2 s at the bottom" : " × 10–15 · 2 s at the bottom"), cue: "All the way down to a full, pain-free stretch, hold two seconds, then all the way up.", id: "s_calf", k: "wr", sets: hs(rx, 3), reps: rx.mw ? "6–10" : "10–15", rest: "straight into the leg raise", rt: 0 },
        { n: "Hanging leg raise", s: hs(rx, 3) + " × 8–12", cue: "Hang from the bar, curl your pelvis up and lift your knees to your chest without swinging, then lower slowly. Straight legs once that gets easy.", id: "hlr", k: "wr", sets: hs(rx, 3), reps: "8–12", rest: "Rest 60 s", rt: 60 }],
      why: "Back to back, a minute after each pair." };
  if (!red) B.redTest = calfPair(1);
  return B; };

/* ================================================================
   THE SEVEN PAGES, in running order
   ================================================================ */
/* since: a card added after the programme first ran carries the first date it
   counts from — the day after it went in. Days trained before that are
   measured against the cards they had, so a finished day stays finished.
   A card that's there from a programme's first day needs none. */
export const SS = {
  /* ---------------- MONDAY ---------------- */
  mon: { n: "MONDAY", t: "Lower strength — box jumps, the squat, then Romanian deadlifts, Bulgarian split squats, leg curls, calves and leg raises, then the neck and rear delts", ac: C.oxide, box: 1,
    tt: "Lower strength — box jumps, the lower pushes, the squat, then Romanian deadlifts, Bulgarian split squats, leg curls, calves and leg raises, then the neck and rear delts",
    tf: "Lower strength — box jumps, the lower pushes, the squat, then Romanian deadlifts, Bulgarian split squats, calves and leg raises, the dead bug and woodchop, then the rear delts",
    tn: "Lower strength — box jumps, the lower tendons, the squat, then Romanian deadlifts, Bulgarian split squats, the ankle three, calves and leg raises, the dead bug and woodchop, then the rear delts",
    tl: "Lower strength — box jumps, the lower tendons, the squat, then Romanian deadlifts, Bulgarian split squats, the ankle three, calves and leg raises, then the dead bug and woodchop",
    intro: "Box jumps while you're fresh, the squat heavy, then size for the legs, then the neck and rear delts.", b: [
    /* the week before a camp's first Monday: the pre-camp check, as Prep's
       last week and the camp's own Monday carry it */
    { L: "Y", n: "The Pre-Camp Check", m: 0, hide: (rx) => !rx.preCamp, rxLine: () => "this week — bloods and blood pressure",
      items: [{ n: "Pre-camp check", s: "full blood count, lipids, liver and kidneys · blood pressure", cue: PRE_CAMP_CUE, id: "s_precamp", k: "chk" }],
      why: "Standing rule 5: before every camp, in the week before the camp's first Monday." },
    moveA("mon", "S_WU_MON", 5, "5 min · bike, the Spanish squat hold"),
    /* from 23 November the kneeling jump into a box jump (core.js): the same sets, two reps, each one two jumps */
    { L: "K", n: (rx) => (rx.au ? "Kneeling Jump into Box Jump" : "Box Jumps"), since: "2026-11-13", m: (rx) => (rx.half ? 3 : 5), star: 1, hard: 1, rest: "Rest 60 s", rt: 60,
      rxLine: (rx) => hs(rx, 4) + (rx.au ? " × 2" : " × 3"),
      items: (rx) => [rx.au ? Object.assign(kneelItem(null, hs(rx, 4), "s_kneelbox"), { s: hs(rx, 4) + " × 2 · onto a knee-high box" })
        : { n: "Box jump", s: hs(rx, 4) + " × 3 · onto a knee-high box", cue: "Onto a box about knee height, landing soft, stepping down.", id: "boxjump", k: "chk" }],
      w: (rx) => (rx.au ? "Both jumps of every rep as high as you can make them. A box jump clearly lower than the first ends the set." : "Every jump as high as you can make it. A jump clearly lower than the first ends the set."),
      why: (rx) => "The week's second jump day, before the squat: box jumps land the softest of all the jumps, and they sharpen the heavy sets that follow." + (rx.au ? " " + KNEEL_WHY : "") },
    { L: "B", n: "Load-Velocity Profile — Squat", m: 12, star: 1, profile: "squat", hide: (rx) => !rx.profile,
      rxLine: () => "five loads × 2 reps, fast, the watch recording",
      items: [{ n: "Squat at five loads", s: FIVE, cue: "Two reps at each load, as fast as the bar will move, the watch recording the mean speed.", id: "s_prof_sq", k: "chk" }],
      why: PROFILE_WHY },
    { L: "J", n: "Broad Jump", m: 4, star: 1, hard: 1, prepTest: 1, hide: (rx) => !rx.testWeek, rxLine: () => "best of three",
      items: [{ n: "Broad jump", s: "best of three · from a line to the back of your heels", cue: "Open floor, never towards a wall. Two-foot jump forward from a line, stick the landing, and measure from the line to the back of your heels.", id: "s_bj", k: "out", u: "best distance (cm)" }],
      why: "Test week: the broad jump measures what the power work did." },
    lowerPushes("T", { mon: 1 }),
    /* from the tendon system's week 1 (tendons.js): the lower tendons, the knee straight */
    Object.assign(lowerTendons("TT", { first: 1 }), { goesBefore: (rx) => (rx.trim ? "TA" : null) }),
    { L: "C", n: "Back Squat", m: mainM, star: 1, hard: 1, mainLift: "squat", vel: "squat", hide: (rx) => !!rx.profile,
      rest: (rx) => (legContrast(rx) ? "Rest 90 s · 3 box jumps · rest 2:00" : "Rest 3:00"), rt: (rx) => (legContrast(rx) ? 225 : 180),
      rxLine: (rx) => (rx.testWeek ? "the top triple" : sppMainLine(rx) + (legContrast(rx) ? " · 3 box jumps after each double" : "")),
      items: (rx) => (rx.testWeek ? [topItem("Back squat", "squat", "s_squat_top")]
        : [{ n: "Back squat", s: sppMainLine(rx), cue: "Bar on your upper back, feet about shoulder width, toes slightly out. Brace, sit down between your heels until the crease of your hip is below the top of your knee, then drive up as fast as the bar will go. Pins set just below your lowest point.",
          id: "squat", k: "wr", mk: "squat", pct: rx.main.pct, sets: rx.main.sets, reps: rx.main.reps, ramp: sppRamp(rx.main.pct),
          also: legContrast(rx) ? "Box jumps" : null, restT: legContrast(rx) ? thenRest("3 BOX JUMPS — AS HIGH AS YOU CAN") : null }]),
      w: "The beep is the set's last rep: rack it, and the set counts.",
      /* from THE CUTS the pause squat is out: Thursday's trap bar is the week's other heavy leg lift */
      why: (rx) => "The heaviest leg lift of the week, off your working max; " + (rx.lean ? "Thursday's trap bar deadlift is the other heavy one." : "Thursday's pause squat is the second."), tr: 2 },
    { L: "D", n: "Romanian Deadlift", m: 8, rest: "Rest 2:00", rt: 120,
      rxLine: (rx) => hs(rx, 3) + " × " + by(rx, { size: 8, strength: 6, power: 5 }),
      items: (rx) => [{ n: "Romanian deadlift", s: hs(rx, 3) + " × " + by(rx, { size: 8, strength: 6, power: 5 }) + " · one or two left", cue: "Barbell at arm's length, knees soft. Push your hips back and slide the bar down your thighs, back flat, until your hamstrings are at a deep stretch, then drive your hips forward to stand.", id: "rdl", k: "wr", sets: hs(rx, 3), reps: by(rx, { size: 8, strength: 6, power: 5 }) }],
      why: "The hamstrings and hips at full stretch." },
    /* from the trim, two sets in every block */
    { L: "E", n: "Bulgarian Split Squat", m: (rx) => (rx.fit ? 6 : 9), rest: "Rest 90 s", rt: 90,
      rxLine: (rx) => hs(rx, sppBss(rx)) + " × " + by(rx, BSS)[1] + " each leg",
      items: (rx) => [{ n: "Bulgarian split squat", s: hs(rx, sppBss(rx)) + " × " + by(rx, BSS)[1] + " each leg · one or two left", cue: "Back foot on a bench behind you, a dumbbell in each hand, front foot far enough forward that its shin stays fairly upright. Lower until the back knee nearly touches the floor, then drive up through the front heel.", id: "rfess", k: "wr", sets: hs(rx, sppBss(rx)), reps: by(rx, BSS)[1] + "/leg" }],
      why: "One leg at a time: size for the quads and glutes, and the weak side found." },
    /* out from the trim */
    /* and the ankle three, after the split squat, before the calves */
    ankleThree("TA", { first: 1 }),
    { L: "F", n: "Seated Leg Curl", m: 5, hide: (rx) => !!rx.fit, rest: "Rest 75 s", rt: 75,
      rxLine: (rx) => hs(rx, 3) + " × 10–12",
      items: (rx) => [{ n: "Seated leg curl", s: hs(rx, 3) + " × 10–12 · " + DROP.split(",")[0], cue: "Knees lined up with the machine's pivot, the pad behind your legs just above your heels, the top pad down on your thighs, chest leaning slightly forward. Curl all the way, then lower slowly to a full, pain-free stretch.", id: "s_legcurl", k: "wr", sets: hs(rx, 3), reps: "10–12" }],
      why: "Seated leg curls grew the hamstrings more than lying ones, 14% against 9% (Maeo, 2021)." },
    calfPair(),
    /* THE CORE (core.js), from 23 November: with the leg raises, the day's three */
    { L: "AB", n: "Dead Bug + Cable Woodchop", since: CORE_SINCE, m: (rx) => (rx.half ? 3 : 5), pair: 1, hide: (rx) => !rx.au, rxLine: () => "back to back · 45 s after each pair",
      items: (rx) => [coreItem("deadbug", "Dead bug", hs(rx, 2), "8 each side, slow", "s_deadbug", "straight into the woodchop", 0),
        coreItem("chopHi", "Cable woodchop", hs(rx, 2), "10 each side · high to low", "s_chop_hi", "Rest 45 s", 45)],
      why: "With the hanging leg raise, the day's three for the core: the dead bug keeps the trunk still while the arms and legs move, and the woodchop turns the hips and shoulders together, the way a hook does." },
    /* THE NECK: front and back, light and slow, once a week — Sunday's from the trim */
    neckPair("N", "2026-11-08", (rx) => !!rx.fit),
    /* THE REAR DELTS' third dose: fresh, on the week's shortest session */
    { L: "Q", n: "Chest-Supported Rear-Delt Raise", since: "2026-11-08", m: 4, hide: (rx) => !!rx.lean, rest: "Rest 60 s", rt: 60, rxLine: (rx) => hs(rx, 3) + " × 15–20",
      items: (rx) => [{ n: "Chest-supported rear-delt raise", s: hs(rx, 3) + " × 15–20 · one or two left", cue: "Lie face down on an incline bench with light dumbbells hanging straight down. Raise your arms out to the sides to shoulder height, little fingers leading, squeeze the backs of your shoulders, then lower slowly.", id: "s_rdraise", k: "wr", sets: hs(rx, 3), reps: "15–20" }] }] },

  /* ---------------- TUESDAY ---------------- */
  tue: { n: "TUESDAY", t: "Upper strength — rotational throws, then bench and weighted chin-ups, the landmine press and landmine rotations, rows, dips, lateral raises and the ab wheel, then the bursts and the pressure rounds", ac: C.cobalt, box: 1,
    tf: "Upper strength — rotational throws, then bench and weighted chin-ups, the landmine press and landmine rotations, then the bursts and the pressure rounds, then rows, dips and the ab wheel",
    tn: "Upper strength — rotational throws, then bench and weighted chin-ups, the landmine press and landmine rotations, then the bursts and the pressure rounds, then the ab wheel, rows and dips",
    tl: "Upper strength — rotational throws, then bench and weighted chin-ups and landmine rotations, then the bursts and the pressure rounds, then the ab wheel, rows and dips",
    intro: "Rotational throws while you're fresh, then bench, weighted chin-ups and the landmine press heavy, then landmine rotations, then rows and dips for size, then 6-second bursts and the pressure rounds on the assault bike.", b: [
    moveA("tue", "S_WU_TUE", 6, "6 min · bands, push-ups, two easy throws of each"),
    /* ROTATION: the second throws of the week, three and four days from
       Saturday's, the straight and the hook — first, while you're fresh */
    /* THE POWER TEST for the turn of a punch, weeks 4, 8 and 12: the same
       4 kg ball, in open space, for distance — first, after the block's
       easy throws */
    { L: "X", n: "Rotational Throw for Distance", since: AUDIT_SINCE, m: 3, star: 1, hard: 1, prepTest: 1, hide: (rx) => !sppPowerTest(rx), rxLine: () => "best of three each side",
      items: [{ n: "Rotational throw for distance", s: "best of three each side · the 4 kg ball", cue: "Open floor, never towards a wall. The 4 kg ball at your shoulder, side-on in your stance. Drive off your back hip and throw it flat and as far as you can; measure from your front foot to where it first lands. Three each side, and log the best of the six.", id: "s_rthrow", k: "out", u: "best distance (m)" }],
      why: "The power test for the turn of a punch, in weeks 4, 8 and 12: the same ball and the same floor every time, so the distance is the only thing that changes." },
    { L: "K", n: "Rotational Shot-Put Throw + Hook Throw", since: "2026-11-06", m: 5, star: 1, hard: 1, pair: 1, rxLine: () => "alternate · 45 s after each",
      items: (rx) => [{ n: "Rotational shot-put throw", s: hs(rx, 3) + " × 3 each side · " + ball(rx) + ", into a wall", cue: "Ball at your shoulder, side-on to the wall in your stance. Drive off your back hip and push the ball into the wall hard and flat, like a straight punch.", id: "s_shotput", k: "chk", rest: "Rest 45 s · then the hook throw", rt: 45 },
        { n: "Hook throw", s: hs(rx, 3) + " × 3 each side", cue: "Ball at chest height in bent arms, side-on to the wall. Pivot hard off your lead leg and sling the ball sideways into the wall.", id: "s_hookthrow", k: "chk", rest: "Rest 45 s · then the shot-put", rt: 45 }],
      w: "Every throw as hard as you can make it. A throw clearly weaker than the first ends the set." },
    { L: "B", n: "Load-Velocity Profile — Bench", m: 10, star: 1, profile: "bench", hide: (rx) => !rx.profile,
      rxLine: () => "five loads × 2 reps, fast, the watch recording",
      items: [{ n: "Bench at five loads", s: FIVE, cue: "Two reps at each load, as fast as the bar will move, the watch recording the mean speed.", id: "s_prof_bp", k: "chk" }],
      why: PROFILE_WHY },
    { L: "C", n: "Bench Press + Weighted Chin-Up", m: (rx) => (leanMain(rx) ? (rx.contrast ? 24 : rx.main.reps >= 6 ? 19 : 22) : rx.contrast ? 30 : rx.main && rx.main.sets >= 5 ? 29 : 23), star: 1, hard: 1, pair: 1, mainLift: "bench", vel: "bench",
      hide: (rx) => !!rx.profile || !!rx.testWeek,
      rxLine: (rx) => "alternate · a set of one, 90 s, a set of the other" + (rx.contrast ? " · 3 chest passes 90 s after each double" : ""),
      items: (rx) => [{ n: "Bench press", s: sppMainLine(rx), cue: "Feet flat, backside on the bench, shoulder blades squeezed together. Lower to your lower chest, pause for a one-count, then press. Pins at chest height, no collars.",
          id: "bench", k: "wr", mk: "bench", pct: rx.main.pct, sets: rx.main.sets, reps: rx.main.reps, ramp: sppRamp(rx.main.pct),
          also: rx.contrast ? "Medicine-ball chest passes" : null,
          rest: rx.contrast ? "Rest 90 s · 3 chest passes · then the chin-up" : "Rest 90 s · then the chin-up", rt: rx.contrast ? 225 : 90,
          restT: rx.contrast ? thenRest("3 MEDICINE-BALL CHEST PASSES — AS HARD AS YOU CAN") : null },
        { n: "Weighted chin-up, palms toward you", s: chinSets(rx) + " × " + by(rx, CHIN)[1] + " · the heaviest that leaves two in you", cue: "Palms facing you, hands shoulder width, weight on a belt. From a dead hang, pull until your chin clears the bar, then lower all the way.",
          id: "s_chin", k: "wr", sets: chinSets(rx), reps: by(rx, CHIN)[1], rest: "Rest 90 s · then the bench", rt: 90 }],
      w: "The beep is the bench set's last rep: rack it, and the set counts.",
      why: "Go bench, 90 seconds, chins, 90 seconds, so each lift gets three minutes.", tr: 2 },
    { L: "U", n: "Weighted Chin-Up, Palms Toward You", m: 7, hide: (rx) => !rx.profile, rest: "Rest 2:00", rt: 120,
      rxLine: (rx) => hs(rx, chinSets(rx)) + " × " + by(rx, CHIN)[1],
      items: (rx) => [{ n: "Weighted chin-up, palms toward you", s: hs(rx, chinSets(rx)) + " × " + by(rx, CHIN)[1] + " · the heaviest that leaves two in you", cue: "Palms facing you, hands shoulder width, weight on a belt. From a dead hang, pull until your chin clears the bar, then lower all the way.", id: "s_chin", k: "wr", sets: hs(rx, chinSets(rx)), reps: by(rx, CHIN)[1] }] },
    { L: "T", n: "Bench Press", m: 18, star: 1, hard: 1, mainLift: "bench", hide: (rx) => !rx.testWeek, rest: "Rest 3:00", rt: 180,
      items: [topItem("Bench press", "bench", "s_bench_top")],
      why: "Test week: × 1.08 is the new working max." },
    { L: "V", n: "Chin-Up Top Triple", m: 8, star: 1, hard: 1, prepTest: 1, hide: (rx) => !rx.testWeek,
      items: [{ n: "Weighted chin-up, palms toward you — top triple", s: "sets of three, 2.5–5 kg more each, to one that's hard but leaves one or two in you · log the added weight", cue: "After a light set or two, sets of three adding 2.5–5 kg, three minutes apart. Stop at the set of three that's hard but leaves one or two in you. Log the weight on the belt.", id: "s_chin_top", k: "out", u: "added kg" }],
      why: "Test week: the heaviest added weight for a clean three." },
    /* THE LANDMINE PRESS: the bar goes up and forward, not straight
       overhead, so the lower back never has to arch to finish it; out
       from THE CUTS, the bench and Saturday's push press keep the pressing */
    { L: "D", n: "One-Arm Landmine Press", m: 9, hard: 1, hide: (rx) => !!rx.lean, rest: "Rest 2:00", rt: 120,
      rxLine: (rx) => hs(rx, by(rx, LMP)[0]) + " × " + by(rx, LMP)[1] + " each side",
      items: (rx) => [{ n: "One-arm landmine press", s: hs(rx, by(rx, LMP)[0]) + " × " + by(rx, LMP)[1] + " each side · the heaviest that leaves two in you", cue: "One end of a barbell in a landmine or a corner, the other end at your shoulder in one hand. Split stance, the opposite foot forward, ribs down. Press the bar up and forward until your arm is straight, leaning into it, then lower it under control. Never lean back. Log the weight you add to the bar.", id: "s_lmpress", k: "wr", sets: hs(rx, by(rx, LMP)[0]), reps: by(rx, LMP)[1] + "/side" }],
      why: "Shoulders pressed heavy, one side at a time, with no bar straight overhead." },
    LAND_ROT("J", "2026-11-14"),
    { L: "E", n: (rx) => (rx.upper4 ? "Chest-Supported Row + Push-Ups" : "Chest-Supported Row + Weighted Dip"), m: 9, pair: 1,
      rxLine: () => "alternate · 90 s after each",
      items: (rx) => [{ n: "Chest-supported dumbbell row", s: hs(rx, 3) + " × 8–10 · one or two left", cue: "Chest on a bench set at about 30 degrees, a dumbbell in each hand. Row your elbows back to your hips, squeeze, then lower to a full, pain-free stretch.", id: "s_csrow", k: "wr", sets: hs(rx, 3), reps: "8–10", rest: "Rest 90 s · then the " + (rx.upper4 ? "push-ups" : "dip"), rt: 90 },
        rx.upper4
          ? { n: "Push-ups", s: hs(rx, 3) + " × 12–15 · two seconds down", cue: "An elbow or a shoulder at 4 or more on Sunday's check: push-ups for the dips, this week only.", id: "s_pushup", k: "wr", sets: hs(rx, 3), reps: "12–15", rest: "Rest 90 s · then the row", rt: 90 }
          : { n: "Weighted dip", s: hs(rx, 3) + " × " + by(rx, { size: "8–10", strength: "6–8", power: "5–6" }) + " · one or two left", cue: "Parallel bars, weight on a belt once 10 bodyweight reps are easy. Lower until your shoulders are level with your elbows, chest slightly forward, then press to locked arms.", id: "s_dip", k: "wr", sets: hs(rx, 3), reps: by(rx, { size: "8–10", strength: "6–8", power: "5–6" }), rest: "Rest 90 s · then the row", rt: 90 }],
      why: "Back and chest for size, a minute and a half after each." },
    /* out from the trim */
    { L: "F", n: "Cable Lateral Raise", m: 4, hide: (rx) => !!rx.fit, rest: "Rest 60 s", rt: 60, rxLine: (rx) => hs(rx, 3) + " × 12–15",
      items: (rx) => [{ n: "Cable lateral raise", s: hs(rx, 3) + " × 12–15 · one or two left", cue: "Cable at hand height, stand side-on, the handle in your far hand with the cable running behind your back. Raise your arm out to the side to shoulder height, leading with the elbow, your hand flat, then lower slowly.", id: "s_clat_tue", k: "wr", sets: hs(rx, 3), reps: "12–15" }] },
    /* from 14 December (THE ABS, MOVED UP): in front of the rows and dips,
       behind the bike work, whose totals are compared week to week and so
       are never ridden on tired arms */
    { L: "G", n: "Ab Wheel Rollout", m: 4, goesBefore: (rx) => (absUp(rx) ? "E" : null), late: 1, rest: "Rest 60 s", rt: 60, rxLine: (rx) => hs(rx, 3) + " × 8–10",
      items: (rx) => [{ n: "Ab wheel rollout", s: hs(rx, 3) + " × 8–10", cue: "Kneeling, roll forward as far as you can without your lower back sagging, then pull back with your abs.", id: "abwheel", k: "wr", sets: hs(rx, 3), reps: "8–10" }] },
    /* THE CORE (core.js), from 23 November: with the ab wheel and the landmine rotation, the day's three; out from the trim */
    { L: "SB", n: "Dumbbell Side Bend", since: CORE_SINCE, m: (rx) => (rx.half ? 2 : 3), hide: (rx) => !rx.au || !!rx.fit, rest: "Rest 45 s", rt: 45, rxLine: (rx) => hs(rx, 2) + " × 12 each side",
      items: (rx) => [coreItem("sidebend", "Dumbbell side bend", hs(rx, 2), "12 each side", "s_sidebend", "Rest 45 s", 45)],
      why: "The sides of the waist, bent and loaded: with the ab wheel and the landmine rotation, the day's three." },
    /* THE KNUCKLE HOLD: the hand is the part of a boxer injured most, and
       a wrist that stays straight under load is the gym's share of it;
       out from the trim */
    { L: "Y", n: "Knuckle Hold", since: AUDIT_SINCE, m: 2, hide: (rx) => !rx.au || !!rx.fit, rest: "Rest 30 s", rt: 30, rxLine: (rx) => hs(rx, 3) + " × 20 s",
      items: (rx) => [{ n: "Knuckle hold", s: hs(rx, 3) + " × 20 s · on your fists, wrists dead straight", cue: "Push-up position on your fists on a mat, wrists dead straight, forearm and knuckles in one line. Hold.", id: "s_knuckle", k: "chk" }],
      why: "The hand is the part of a boxer injured most. This is the gym's share of protecting it: a wrist that stays straight under load." },
    /* THE BURSTS: six seconds flat out, forty easy, on the assault bike —
       a little power and repeat-effort fitness for ten minutes on a day
       the legs are fresh, halfway between Saturday's 4 × 4 and Thursday.
       From the trim the bike work, this card and the two after it, comes
       straight after the landmine rotation, before the rows and dips: the
       heavy and fast work first, then the engine, then the size work, so a
       morning that runs short loses the size work and nothing else */
    { L: "H", n: "Assault Bike Bursts", m: 10, hard: 1, eng: 1, engKey: "bk", goesBefore: (rx) => (rx.fit ? "E" : null),
      timer: (rx) => ({ kind: "rz", opt: { sets: 1, n: rx.bk === "sb4" ? 4 : 8, secs: 6, wu: 2, cd: 2 }, title: rx.bk === "sb4" ? "4 BURSTS" : "8 BURSTS" }),
      rxLine: (rx) => (SPPENG[rx.bk] || SPPENG.sb).d,
      items: (rx) => [{ n: "Output", s: "the total on the bike's screen · the peak heart rate", id: "s_burst", k: "out", u: "output / peak HR", erg: sessionBoxes(rx.bk), fields: engHR(rx.bk) }],
      why: "Six seconds flat out, arms and legs, then forty easy. If a burst is clearly weaker than the one before, take an extra 20 seconds; if two in a row are, stop there. Same bike every week, so the totals compare.", tr: 1 },
    /* THE PRESSURE ROUNDS: the fight sim — 3-minute rounds, a 5-second
       burst all out every 20 seconds and a steady pace between, straight
       after the bursts on the same bike. Three, two in the half weeks */
    { L: "I", n: (rx) => (sppArms(rx) ? "Pressure Rounds, Arms-Only Third Minute" : "Pressure Rounds"), since: "2026-11-09", m: (rx) => (rx.pr === "pa1" ? 5 : rx.pr === "pr2" || rx.pr === "pa2" ? 10 : 14), hard: 1, eng: 1, engKey: "pr", goesBefore: (rx) => (rx.fit ? "E" : null),
      timer: (rx) => ({ kind: "pressure", opt: Object.assign({ rounds: sppPrRounds(rx), mins: 3, every: 20, secs: 5, rest: 60, wu: 1, cd: rx.pr === "pa1" ? 1 : 2 }, sppArms(rx) ? { arms: 1 } : {}),
        title: sppPrRounds(rx) === 1 ? "1 PRESSURE ROUND" : sppPrRounds(rx) + " PRESSURE ROUNDS" }),
      rxLine: (rx) => (SPPENG[rx.pr] || SPPENG.pr).d,
      items: (rx) => [{ n: "Output", s: "the total on the bike's screen · the peak heart rate" + (sppArms(rx) ? " · the minutes at 90% or above" : ""), id: "s_press", k: "out", u: "output / peak HR", erg: sessionBoxes(rx.pr),
        fields: sppArms(rx) ? engHR(rx.pr).concat(Z5_FIELD) : engHR(rx.pr) }],
      w: (rx) => (sppArms(rx) ? "Every burst all out; between them a steady pace, and never stop. The third minute of every round: feet on the pegs, arms only." : "Every burst all out; between them a steady pace, and never stop pedalling."),
      why: (rx) => (sppArms(rx) ? "Bursts with seconds to recover, the way you fight, and the third minute on your arms alone, because they're what has to keep working. Clear the bike's screen after the bursts, so its total is the rounds' alone. The minutes at 90% or above are the time in the Polar's top heart-rate zone for the whole session. " : "Bursts with seconds to recover, the way you fight. Clear the bike's screen after the bursts, so its total is the rounds' alone. ")
        + "If Thursday's sled times get slower at the same load, or your jump and throw sets keep ending early, two weeks running, the pressure rounds come out for the rest of the twelve weeks.", tr: 1 },
    /* THE ARMS-ONLY TEST, weeks 4, 8 and 12, in the second round's place:
       three minutes on the arms alone for the biggest total — the arms'
       own engine number */
    { L: "Z", n: "The Arms-Only Test", since: AUDIT_SINCE, m: 5, hard: 1, eng: 1, engKey: "at", hide: (rx) => rx.pr !== "pa1", goesBefore: (rx) => (rx.fit ? "E" : null),
      timer: () => ({ kind: "armtest", opt: { mins: 3, cd: 2 }, title: "THE ARMS-ONLY TEST" }),
      rxLine: () => SPPENG.arm3.d,
      items: () => [{ n: "Output", s: "the total on the bike's screen · the peak heart rate", id: "s_arm3", k: "out", u: "output / peak HR", erg: sessionBoxes("arm3"), fields: engHR("arm3") }],
      w: "Feet on the pegs, legs still. Three minutes on your arms alone for the biggest total you can make: start hard and hold on.",
      why: "The arms' own engine number, in weeks 4, 8 and 12, in the second pressure round's place. Clear the bike's screen first, so the total is the test's alone.", tr: 1 }] },

  /* ---------------- WEDNESDAY ---------------- */
  wed: { n: "WEDNESDAY", t: "Physique A — chest and back for size, rear delts and cable crunches, lateral raises, the neck and medicine-ball drops, then the nasal run", ac: C.moss, box: 1,
    tn: "Physique A — the forearm five, then chest and back for size, rear delts and cable crunches, lateral raises and medicine-ball drops, the neck and the woodchop, then the nasal run",
    tl: "Shoulders and abs — the forearm five, then cable crunches, lateral raises and medicine-ball drops, the neck and the woodchop, then the nasal run",
    intro: "Nothing heavy and nothing fast: Thursday is the power session.", b: [
    moveA("wed", "S_WU_WED", 5, "5 min · bands, push-ups, a light set of the first pair"),
    /* from the tendon system's week 1: the forearm five, first, while the forearms are fresh */
    ...forearmFive("F", { first: 1 }),
    /* out from THE CUTS: the bench, the chins and the rows carry the chest and back */
    { L: "B", n: "Incline Dumbbell Press + Lat Pulldown", m: 11, pair: 1, hide: (rx) => !!rx.lean, rxLine: () => "alternate · 90 s after each",
      items: (rx) => [{ n: "Incline dumbbell press", s: hs(rx, 3) + " × 8–12 · one or two left", cue: "Bench at 30 degrees. Lower the dumbbells to the sides of your upper chest at a deep stretch, then press up and slightly in.", id: "s_incdb", k: "wr", sets: hs(rx, 3), reps: "8–12", rest: "Rest 90 s · then the pulldown", rt: 90 },
        { n: "Lat pulldown", s: hs(rx, 3) + " × 10–12 · one or two left", cue: "Lean back slightly and pull the bar to your upper chest, driving your elbows down, then let it all the way up to a full, pain-free stretch.", id: "s_pulldown", k: "wr", sets: hs(rx, 3), reps: "10–12", rest: "Rest 90 s · then the press", rt: 90 }] },
    { L: "C", n: "Low-to-High Cable Fly + Wide-Grip Seated Row", m: 9, pair: 1, hide: (rx) => !!rx.lean, rxLine: () => "alternate · 75 s after each",
      items: (rx) => [{ n: "Low-to-high cable fly", s: hs(rx, 3) + " × 12–15 · one or two left", cue: "Cables set low, step forward, and sweep your hands up and together to chin height, arms slightly bent. Lower to a full, pain-free stretch.", id: "s_fly", k: "wr", sets: hs(rx, 3), reps: "12–15", rest: "Rest 75 s · then the row", rt: 75 },
        { n: "Wide-grip seated cable row", s: hs(rx, 3) + " × 10–12 · one or two left", cue: "Pull the bar to your upper chest with your elbows out, squeeze your upper back, then reach forward to a full, pain-free stretch.", id: "s_wrow", k: "wr", sets: hs(rx, 3), reps: "10–12", rest: "Rest 75 s · then the fly", rt: 75 }] },
    { L: "D", n: "Reverse Pec-Deck + Cable Crunch", m: 7, pair: 1, hide: (rx) => !!rx.lean, rxLine: () => "back to back · 60 s after each pair",
      items: (rx) => [{ n: "Reverse pec-deck", s: hs(rx, 3) + " × 15–20 · one or two left", cue: "Face the machine, palms facing each other on the upright handles, arms straight out in front, and sweep them back until they're level with your body.", id: "s_rpd", k: "wr", sets: hs(rx, 3), reps: "15–20", rest: "straight into the cable crunch", rt: 0 },
        CRUNCH(rx)],
      why: "Back to back, a minute after each pair." },
    /* THE CUTS, from 14 December: the cable crunch on its own, the reverse pec-deck out */
    { L: "CC", n: "Cable Crunch", since: LEAN_SINCE, m: (rx) => (rx.half ? 2 : 4), hide: (rx) => !rx.lean, rest: "Rest 60 s", rt: 60, rxLine: (rx) => hs(rx, 3) + " × 10–15",
      items: (rx) => [CRUNCH(rx)],
      why: "The abs loaded, so they grow thick enough to show: with the drops and the woodchop, the day's three for the core." },
    { L: "E", n: "Dumbbell Lateral Raise", m: 6, hide: (rx) => absUp(rx), rest: "Rest 60 s", rt: 60, rxLine: (rx) => hs(rx, 4) + " × 12–20",
      items: (rx) => [{ n: "Dumbbell lateral raise", s: hs(rx, 4) + " × 12–20 · " + DROP, cue: "Lean slightly forward, raise the dumbbells out to the sides to shoulder height, elbows soft, hands flat with your thumbs level with your little fingers, and lower slowly.", id: "s_dblat", k: "wr", sets: hs(rx, 4), reps: "12–20" }] },
    /* DURABILITY: the neck side to side, and the brace that takes a body
       shot — back to back, before the run */
    /* from 14 December (THE NEW PAIRS): the lateral raise with the drops, then the side neck raise with the woodchop */
    { L: "EM", n: "Dumbbell Lateral Raise + Medicine-Ball Drops", since: ABS_UP_SINCE, m: (rx) => (rx.half ? 5 : 7), pair: 1, hide: (rx) => !absUp(rx),
      /* the page says which set has no partner: the card's note isn't on it */
      rxLine: (rx) => "back to back · 45 s after each pair" + (hs(rx, 4) !== hs(rx, 3) ? " · the lateral raise's last set on its own" : ""),
      items: (rx) => [{ n: "Dumbbell lateral raise", s: hs(rx, 4) + " × 12–20 · " + DROP, cue: "Lean slightly forward, raise the dumbbells out to the sides to shoulder height, elbows soft, hands flat with your thumbs level with your little fingers, and lower slowly.", id: "s_dblat", k: "wr", sets: hs(rx, 4), reps: "12–20", rest: "straight into the drops", rt: 0 },
        { n: "Medicine-ball drops", s: hs(rx, 3) + " × 8 · a 3 kg ball, up to 6", cue: "Lie on your back, knees bent, the ball held at arm's length over your stomach. Breathe out hard through your teeth and brace as you let it go; it lands just above your belly button, and you catch it on the bounce. Never on the ribs.", id: "s_drops", k: "chk", rest: "Rest 45 s", rt: 45 }],
      w: "The lateral raise has one more set than the drops: its last set, and the lighter set straight after it, stand on their own.",
      why: "The side of the shoulder, and the brace that takes a body shot: the drops train it to fire on time. " + PAIR_WHY },
    { L: "NW", n: "Side Neck Raise + Cable Woodchop", since: ABS_UP_SINCE, m: (rx) => (rx.half ? 4 : 7), pair: 1, hide: (rx) => !absUp(rx), rxLine: () => "back to back · 45 s after each pair",
      items: (rx) => [{ n: "Side neck raise", s: hs(rx, 3) + " × 12–15 each side · no weight to start", cue: "Lie on your side on a bench with your head off the end. Lower your ear slowly towards the floor, then lift it towards the ceiling. No weight to start; when 15 is easy, hold a light plate against the side of your head. Never jerk it.", id: "s_neckside", k: "wr", sets: hs(rx, 3), reps: "12–15/side", rest: "straight into the woodchop", rt: 0 },
        coreItem("chopLo", "Cable woodchop", hs(rx, 3), "10 each side · low to high", "s_chop_lo", "Rest 45 s", 45)],
      why: "The neck side to side, and a turn from low to high under load, the way an uppercut turns: with the cable crunch and the drops, the day's three for the core. " + PAIR_WHY },
    { L: "F", n: "Side Neck Raise + Medicine-Ball Drops", since: "2026-11-13", m: 7, pair: 1, hide: (rx) => absUp(rx), rxLine: () => "back to back · 45 s after each pair",
      items: (rx) => [{ n: "Side neck raise", s: hs(rx, 3) + " × 12–15 each side · no weight to start", cue: "Lie on your side on a bench with your head off the end. Lower your ear slowly towards the floor, then lift it towards the ceiling. No weight to start; when 15 is easy, hold a light plate against the side of your head. Never jerk it.", id: "s_neckside", k: "wr", sets: hs(rx, 3), reps: "12–15/side", rest: "straight into the drops", rt: 0 },
        { n: "Medicine-ball drops", s: hs(rx, 3) + " × 8 · a 3 kg ball, up to 6", cue: "Lie on your back, knees bent, the ball held at arm's length over your stomach. Breathe out hard through your teeth and brace as you let it go; it lands just above your belly button, and you catch it on the bounce. Never on the ribs.", id: "s_drops", k: "chk", rest: "Rest 45 s", rt: 45 }],
      why: (rx) => "Back to back, 45 seconds after each pair. The neck is trained forward and back on " + (rx.fit ? "Sunday" : "Monday") + " and side to side here; the drops train the brace to fire on time." },
    /* THE CORE (core.js), from 23 November: with the cable crunch and the drops, the day's three */
    { L: "WC", n: "Cable Woodchop", since: CORE_SINCE, m: (rx) => (rx.half ? 2 : 4), hide: (rx) => !rx.au || absUp(rx), rest: "Rest 45 s", rt: 45, rxLine: (rx) => hs(rx, 3) + " × 10 each side · low to high",
      items: (rx) => [coreItem("chopLo", "Cable woodchop", hs(rx, 3), "10 each side · low to high", "s_chop_lo", "Rest 45 s", 45)],
      why: "A turn from low to high under load, the way an uppercut turns: with the cable crunch and the drops, the day's three." },
    nasalRun("R")] },

  /* ---------------- THURSDAY ---------------- */
  thu: { n: "THURSDAY", t: "Lower power — the sled, flying sprints and jumps, trap bar jumps, the trap bar deadlift and shrugs, the pause squat, Nordics, then the Copenhagen plank", ac: C.brass, box: 1,
    tt: "Lower power — the sled, flying sprints and jumps, trap bar jumps, the lower pushes, the trap bar deadlift and shrugs, the pause squat, Nordics, then the hip pair",
    tf: "Lower power — the sled and jumps, trap bar jumps and the scoop throw, the lower pushes, the trap bar deadlift and shrugs, the pause squat, Nordics, then the hip pair and the decline sit-up",
    tn: "Lower power — the sled and jumps, trap bar jumps and the scoop throw, the shoulder three, the trap bar deadlift, the pause squat, Nordics, shrugs and the decline sit-up, then the hip pair",
    tl: "Lower power — the sled and jumps, trap bar jumps and the scoop throw, the shoulder three, the trap bar deadlift, Nordics, shrugs and the decline sit-up, then the hip pair",
    intro: "Sled, sprints and jumps while you're fresh, then the trap bar heavy, heavy shrugs on the same bar and a second, lighter squat, then an ab finish. Friday's rest after it.", b: [
    moveA("thu", "S_WU_THU", 10, "10 min · bike, swings, skips, lunges, then the three build-ups"),
    { L: "B", n: "Heavy Sled Sprint", keep: KEEP(1), m: (rx) => (rx.half ? 8 : 12), star: 1, hard: 1, rest: "Rest 2:00", rt: 120,
      rxLine: (rx) => sppSled(rx) + " × 20 m",
      items: (rx) => [{ n: "Heavy sled sprint 20 m", s: sppSled(rx) + " × 20 m @ 40–60% of bodyweight", cue: "Lean in at about 45 degrees and drive the ground backward through the whole foot, 5–7 seconds a run. Faster than that, add weight; slower, take some off.", id: "sled", k: "out", u: "load (kg) · time (s)", fields: SLED_FIELDS, bwp: [40, 60], bwl: "on the sled", runs: 1 }],
      why: "Heavy sled sprints improve the first metres of a sprint and the forward push (Alcaraz, 2018; Morin, 2017)." },
    /* Saturday's from the trim */
    { L: "C", n: "Flying Sprints", m: 10, star: 1, hard: 1, hide: (rx) => !!rx.fit || SPRINT_OFF(rx), rest: "Rest 2:30", rt: 150,
      rxLine: (rx) => sppSprints(rx) + " × 20 m " + (rx.spr90 ? "at 90%" : "flat out"),
      items: (rx) => [{ n: "Flying sprint 20 m", s: sppSprints(rx) + " × 20 m · " + (rx.spr90 ? "at 90%" : "flat out"), cue: "Jog-build for 15 metres, then run 20 metres absolutely flat out, and walk back.", id: "s_sprint", k: "chk" }],
      w: (rx) => (rx.spr90 ? "Weeks 1 and 2 at 90%, flat out from week 3. " : "") + "A hamstring twinge on the build-ups ends the sprints for the day." },
    { L: "D", n: "Box Jumps", m: 6, star: 1, hard: 1, hide: (rx) => !!rx.jump || !!rx.testWeek, rest: "Rest 90 s", rt: 90,
      rxLine: (rx) => hs(rx, 4) + " × 3",
      items: (rx) => [{ n: "Box jump", s: hs(rx, 4) + " × 3 · onto a knee-high box", cue: "Onto a box about knee height, landing soft, stepping down.", id: "boxjump", k: "chk" }],
      w: "Every jump as high as you can make it. A jump clearly lower than the first ends the set." },
    { L: "E", n: (rx) => jumpOf(rx.jump).n, m: 6, star: 1, hard: 1, hide: (rx) => !rx.jump || !!rx.noJumps || !!rx.testWeek, rest: "Rest 90 s", rt: 90,
      rxLine: (rx) => hs(rx, 4) + " × 3 · " + jumpOf(rx.jump).box,
      items: (rx) => [{ n: jumpOf(rx.jump).item, s: hs(rx, 4) + " × 3 · " + jumpOf(rx.jump).box, cue: jumpOf(rx.jump).cue, id: "s_react", k: "chk" }],
      w: (rx) => jumpOf(rx.jump).w,
      why: (rx) => restartWhy(rx) + jumpGate(rx) },
    { L: "P", n: "Load-Velocity Profile — Trap Bar", keep: KEEP(2), m: 12, star: 1, profile: "tbdl", hide: (rx) => !rx.profile,
      rxLine: () => "five loads × 2 reps, then the trap bar jump at four",
      items: [{ n: "Trap bar at five loads", s: FIVE, cue: "Two reps at each load, as fast as the bar will move, the watch recording the mean speed.", id: "s_prof_tb", k: "chk" },
        { n: "Trap bar jump at four loads", s: "10 · 20 · 30 · 40% of the trap bar — two reps each", cue: "Two jumps at each load, the watch recording the mean speed. The load with the highest weight × speed is the one you jump with until the next profile.", id: "s_prof_tj", k: "chk" }],
      why: PROFILE_WHY },
    /* TEST WEEK redraws the jump's line, in its sets' place */
    { L: "Q", n: "Load-Velocity Profile — Trap Bar Jump", since: AUDIT_SINCE, m: 6, star: 1, profile: "tbjump", hide: (rx) => !(rx.au && rx.testWeek),
      rxLine: () => "the trap bar jump at four loads · 2 reps each, the watch recording",
      items: [{ n: "Trap bar jump at four loads", s: "10 · 20 · 30 · 40% of the trap bar — two reps each", cue: "Two jumps at each load, the watch recording the mean speed. The load with the highest weight × speed is the one you jump with until the next profile.", id: "s_prof_tj", k: "chk" }],
      why: "Test week redraws the jump's line in its sets' place: the twelve weeks' power as a number, and the right load for the next cycle." },
    { L: "F", n: "Trap Bar Jump", keep: KEEP(4), m: 6, star: 1, hard: 1, spd: (rx) => !!rx.au, spdLine: SPLEEFT_FAST, hide: (rx) => !!rx.profile || (!!rx.au && !!rx.testWeek), rest: "Rest 90 s", rt: 90,
      rxLine: (rx) => tbjSets(rx) + " × 3 @ your profile load",
      items: (rx) => [{ n: "Trap bar jump", s: tbjSets(rx) + " × 3 @ your profile load", cue: "Stand inside the bar, dip and jump as high as you can, land soft with bent knees, reset, go again.", id: "s_tbjump", k: "wr", mk: "tbdl", pct: rx.tjPct, sets: tbjSets(rx), reps: 3 }],
      w: (rx) => (rx.au ? "Every jump as high as you can make it. " + SPLEEFT_FAST : "Every jump as high as you can make it. A jump clearly lower than the first ends the set.") },
    /* MORE ROTATION (core.js), from 23 November: the throws on a third day */
    { L: "SC", n: "Rotational Scoop Throw", since: CORE_SINCE, m: (rx) => (rx.half ? 2 : 4), star: 1, hard: 1, hide: (rx) => !rx.au, rest: "Rest 45 s", rt: 45, rxLine: (rx) => hs(rx, 3) + " × 3 each side",
      items: (rx) => [{ n: "Rotational scoop throw", s: hs(rx, 3) + " × 3 each side · " + ball(rx) + ", into a wall", cue: "Side-on to a solid wall, the ball held low at your back hip. Drive off your back foot, turn your hips through and throw it into the wall as hard as you can, arms long. Let it drop, pick it up and reset. All the throws one side, then the other.", id: "s_scoop_thu", k: "chk", rest: "Rest 45 s", rt: 45 }],
      w: "Every throw as hard as you can make it. A throw clearly weaker than the first ends the set.",
      why: "The turn trained fast on a third day, while the legs are fresh from the jumps: Tuesday's and Saturday's throws were the only two." },
    lowerPushes("T"),
    /* from the tendon system's week 1: the shoulder three in the lower pushes' place */
    shoulderThree("TS", { first: 1 }),
    { L: "G", n: "Trap Bar Deadlift", keep: KEEP(2), m: mainM, star: 1, hard: 1, mainLift: "tbdl", vel: "tbdl", hide: (rx) => !!rx.profile,
      rest: (rx) => (legContrast(rx) ? "Rest 90 s · 3 broad jumps · rest 2:00" : "Rest 3:00"), rt: (rx) => (legContrast(rx) ? 225 : 180),
      rxLine: (rx) => (rx.testWeek ? "the top triple" : sppMainLine(rx) + (legContrast(rx) ? " · 3 broad jumps after each double" : "")),
      items: (rx) => (rx.testWeek ? [topItem("Trap bar deadlift", "tbdl", "s_tbdl_top")]
        : [{ n: "Trap bar deadlift", s: sppMainLine(rx), cue: "Stand inside the bar, hips back, chest up, grip the handles and push the floor away until hips and knees lock out together. No hitch, no leaning back.",
          id: "tbdl", k: "wr", mk: "tbdl", pct: rx.main.pct, sets: rx.main.sets, reps: rx.main.reps, ramp: sppRamp(rx.main.pct),
          also: legContrast(rx) ? "Broad jumps" : null, restT: legContrast(rx) ? thenRest("3 BROAD JUMPS — FOR DISTANCE, STICK THE LANDING") : null }]),
      w: "The beep is the set's last rep: set it down, and the set counts.",
      why: "The heaviest pull of the week, off your working max.", tr: 2 },
    /* THE TRAPS: the week's second shrug, heavy, on the bar that's already loaded */
    { L: "J", n: "Trap Bar Shrug", since: "2026-11-08", m: 4, hide: (rx) => absUp(rx), rest: "Rest 75 s", rt: 75, rxLine: (rx) => hs(rx, 3) + " × 8–12",
      items: (rx) => [{ n: "Trap bar shrug", s: hs(rx, 3) + " × 8–12 · a second's hold at the top", cue: "Stand inside the trap bar, arms straight. Shrug straight up towards your ears, hold for a second, then lower to a full, pain-free stretch. Never roll the shoulders.", id: "s_tbshrug", k: "wr", sets: hs(rx, 3), reps: "8–12" }] },
    { L: "H", n: "Pause Squat", m: 7, hard: 1, mainLift: "squat", hide: (rx) => !sppPsq(rx), rest: "Rest 2:00", rt: 120,
      rxLine: (rx) => sppPsq(rx).sets + " × " + sppPsq(rx).reps + " @ " + sppPsq(rx).pct + "%",
      items: (rx) => { const q = sppPsq(rx);
        return [{ n: "Pause squat", s: q.sets + " × " + q.reps + " · 2-second pause @ " + q.pct + "%", cue: "Monday's squat with a dead stop at the bottom for two seconds, staying tight, then up as fast as the bar will move. Pins set.", id: "pausesq", k: "wr", mk: "squat", pct: q.pct, sets: q.sets, reps: q.reps }]; },
      why: "The week's second squat, a percentage of your squat working max." },
    { L: "I", n: "Nordic Curls", keep: KEEP(3), m: 6, hard: 1, rest: "Rest 90 s", rt: 90, painIf: (rx) => !!rx.nordicPF,
      rxLine: (rx) => hs(rx, 3) + " × 4–6" + (rx.nordicPF ? " · only if pain-free" : ""),
      items: (rx) => [{ n: "Nordic curl", s: hs(rx, 3) + " × 4–6" + (rx.nordicPF ? " · only if pain-free" : ""), cue: "Kneel with your heels anchored under a pad. Keep your body straight from knees to head and lower yourself forward as slowly as you can, catch yourself with your hands, and push back up.", id: "nordic", k: "wr", sets: hs(rx, 3), reps: "4–6" }],
      w: (rx) => (rx.nordicPF ? pfWhy(rx) + "the Nordics only if they're pain-free." : "Stop the set the moment the lower back rounds.") },
    /* from 14 December (THE ABS, MOVED UP): the trap bar shrug and the
       decline sit-up back to back, after the Nordics, in front of the hip
       pair, which closes the session as it was built to */
    { L: "JS", n: "Trap Bar Shrug + Weighted Decline Sit-Up", since: ABS_UP_SINCE, m: (rx) => (rx.half ? 4 : 6), pair: 1, hide: (rx) => !absUp(rx), rxLine: () => "back to back · 75 s after each pair",
      items: (rx) => [{ n: "Trap bar shrug", s: hs(rx, 3) + " × 8–12 · a second's hold at the top", cue: "Stand inside the trap bar, arms straight. Shrug straight up towards your ears, hold for a second, then lower to a full, pain-free stretch. Never roll the shoulders.", id: "s_tbshrug", k: "wr", sets: hs(rx, 3), reps: "8–12", rest: "straight into the sit-up", rt: 0 },
        coreItem("situp", "Weighted decline sit-up", hs(rx, 3), "10", "s_situp", "Rest 75 s", 75)],
      why: "The traps, on the trap bar the deadlift left loaded, and a sit-up you add weight to: the abs grow on load and hard sets, like any muscle. " + PAIR_WHY },
    /* THE ABS, the easy day's way: the trunk held still, never to failure,
       and last, so nothing heavy comes after it */
    { L: "K", n: "Side Plank + Dead Bug", since: "2026-11-09", m: 5, pair: 1, hide: (rx) => !!rx.mw, rxLine: () => "back to back · 30 s after each pair",
      items: (rx) => [SIDE_PLANK(rx, { rest: "straight into the dead bug", rt: 0 }),
        { n: "Dead bug", s: hs(rx, 2) + " × 10 each side · slow", cue: "Lie on your back, arms pointing at the ceiling, knees bent above your hips. Press your lower back into the floor, slowly lower one arm and the opposite leg to just above the floor, bring them back, then switch.", id: "s_deadbug", k: "chk", rest: "Rest 30 s", rt: 30 }],
      why: "Back to back, 30 seconds after each pair. Easy work that holds the trunk still, never to failure: the hard days do the growing." },
    /* THE COPENHAGEN PLANK, from MOVE week 1, in the side plank and dead
       bug's place: the groin, and the side of the trunk */
    { L: "K", n: "Copenhagen Plank, Knee or Ankle", since: "2026-11-09", m: (rx) => (rx.half ? 2 : 3), hide: (rx) => !rx.mw || !!rx.tw, rest: "Rest 30 s", rt: 30,
      rxLine: (rx) => hs(rx, 2) + " × 20–30 s each side",
      items: (rx) => [{ n: "Copenhagen plank, knee or ankle", s: hs(rx, 2) + " × 20–30 s each side", cue: "Lie on your side, propped on your forearm, your top leg's knee (or ankle) on a bench and the bottom leg underneath. Lift your hips until your body is a straight line, and hold.", id: "s_copen", k: "chk", lv: "mv_copen" }],
      why: "Twice a week, here and on Saturday: in footballers, a Copenhagen programme three times a week in pre-season and once a week after cut the risk of groin problems by 41%. It trains the side of the trunk the side plank did." },
    hipPair("K"),
    /* THE CORE (core.js), from 23 November: with the scoop throw and the star side plank, the day's three */
    { L: "DS", n: "Weighted Decline Sit-Up", since: CORE_SINCE, m: (rx) => (rx.half ? 2 : 3), hide: (rx) => !rx.au || absUp(rx), rest: "Rest 45 s", rt: 45, rxLine: (rx) => hs(rx, 3) + " × 10",
      items: (rx) => [coreItem("situp", "Weighted decline sit-up", hs(rx, 3), "10", "s_situp", "Rest 45 s", 45)],
      why: "A sit-up you add weight to: the abs grow on load and hard sets, like any muscle." }] },

  /* ---------------- FRIDAY ---------------- */
  fri: { n: "FRIDAY", t: "Off — sleep", m: 0, ac: C.moss, sleep: 1, free: 1,
    intro: "No alarm. Saturday is the longest session of the week.", b: [] },

  /* ---------------- SATURDAY ---------------- */
  sat: { n: "SATURDAY", t: "Upper power — throws, bench throws and the landmine push press, then bench and back for size, Copenhagen planks and landmine rotations, then the 4 × 4", ac: C.oxide, free: 1,
    tt: "Upper power — the lower pushes, then throws, bench throws and the landmine push press, then bench and back for size, the hip pair and landmine rotations, then the 4 × 4",
    tf: "Upper power — flying sprints outside, the lower pushes, then throws, bench throws and the landmine push press, then the 4 × 4, then bench and pull-ups for size, the hip pair, landmine rotations and leg raises",
    tn: "Upper power — flying sprints outside, the lower tendons and the ankle three, then throws, bench throws and the landmine push press, then the 4 × 4, then bench and pull-ups for size, landmine rotations, lateral raises and leg raises, then the hip pair",
    tl: "Upper power — flying sprints outside, the lower tendons and the ankle three, then throws, bench throws and the landmine push press, then the 4 × 4, then pull-ups, landmine rotations and leg raises, then the hip pair",
    intro: "Throws, bench throws and the landmine push press while you're fresh from Friday's rest, then bench and back for size, an ab finish, then the 4 × 4.", b: [
    /* THE TRIM: the flying sprints, Thursday's until it — first, outside,
       after Friday's rest, with a warm-up of their own; the movement block
       and the rest of the session follow inside. Off with the sprints: in
       test week, at the tendon gate, and on a red morning */
    { L: "SW", n: "Warm-up", since: FIT_SINCE, m: 8, hard: 1, p: "S_WU_SPRINT", hide: (rx) => !rx.fit || SPRINT_OFF(rx),
      rxLine: () => "8 min · the bike, then outside: leg swings, skips and the three build-ups" },
    /* the card shows its library entry, FLYING SPRINTS, OUTSIDE: the ground
       it needs, and the wet, cold, sore and ice rules */
    { L: "FS", n: "Flying Sprints, Outside", since: FIT_SINCE, m: 10, star: 1, hard: 1, hide: (rx) => !rx.fit || SPRINT_OFF(rx), rest: "Rest 2:30", rt: 150,
      rxLine: (rx) => sppSprints(rx) + " × 20 m " + (rx.spr90 ? "at 90%" : "flat out"),
      items: (rx) => [{ n: "Flying sprints, outside", s: sppSprints(rx) + " × 20 m · " + (rx.spr90 ? "at 90%" : "flat out"), cue: "On a flat, clear straight of about 50 metres. Jog and build up speed over 15 metres, sprint the next 20 metres absolutely flat out, ease down over the next 15, then walk back.", id: "s_sprint", k: "chk" }],
      w: (rx) => (rx.spr90 ? "Weeks 1 and 2 at 90%, flat out from week 3. " : "") + "Wet ground, colder than 5°C, or hamstrings still sore from Thursday: every run at 90%. Ice or frost underfoot, or a hamstring twinge on the build-ups: no sprints that day.",
      why: "Outside, because a flying sprint needs about 50 metres of clear ground to build up, sprint and slow down. First, after Friday's rest, because top speed is only trained fresh." },
    moveA("sat", "S_WU_SAT", 6, "6 min · bands, push-ups, two easy throws of each"),
    lowerPushes("T"),
    /* from the tendon system's week 1: the lower tendons, the knee bent, and the ankle three */
    lowerTendons("TT", { bent: 1 }),
    ankleThree("TA"),
    { L: "B", n: "Medicine-Ball Chest Pass + Rotational Scoop Throw", m: 7, star: 1, hard: 1, pair: 1, rxLine: () => "alternate · 60 s after each",
      items: (rx) => [{ n: "Medicine-ball chest pass", s: hs(rx, 3) + " × 5 · " + ball(rx) + ", into a wall", cue: "Stand about two metres from a solid wall with the ball at your chest and throw it into the wall as hard and fast as you can. Let it drop and pick it up off the floor: never catch it coming back at you.", id: "s_chestpass", k: "chk", rest: "Rest 60 s · then the scoop throw", rt: 60 },
        { n: "Rotational scoop throw", s: hs(rx, 3) + " × 4 each side", cue: "Side-on to the wall, ball at your back hip. Drive off your back foot and turn your hips through to throw it into the wall.", id: "s_scoop", k: "chk", rest: "Rest 60 s · then the chest pass", rt: 60 }],
      w: "Every throw as hard as you can make it. A throw clearly weaker than the first ends the set." },
    { L: "P", n: "Load-Velocity Profile — Bench Throw", m: 6, star: 1, profile: "bthrow", hide: (rx) => !(rx.profile || (rx.au && rx.testWeek)),
      rxLine: () => "the bench throw at four loads · 2 reps each, the watch recording",
      items: [{ n: "Bench throw at four loads", s: "20 · 30 · 40 · 50% of the bench — two reps each", cue: "Two throws at each load, the watch recording the mean speed. The load with the highest weight × speed is the one you throw until the next profile.", id: "s_prof_bt", k: "chk" }],
      why: PROFILE_WHY },
    { L: "C", n: "Bench Throw (Smith)", m: 7, star: 1, hard: 1, spd: (rx) => !!rx.au, spdLine: SPLEEFT_FAST, hide: (rx) => !!rx.profile || (!!rx.au && !!rx.testWeek), rest: "Rest 2:00", rt: 120,
      rxLine: (rx) => hs(rx, 4) + " × 3 @ your profile load",
      items: (rx) => [{ n: "Bench throw", s: hs(rx, 4) + " × 3 @ your profile load", cue: "Smith machine, with its safety stops set so the bar rests a couple of centimetres above your chest. Lower the bar to the stops, throw it so hard it leaves your hands, take it back with soft elbows and lower it to the stops. If you can't take it back under control every time, keep hold of the bar and press it as fast as you can instead.", id: "throw", k: "wr", mk: "bench", pct: rx.btPct, sets: hs(rx, 4), reps: 3 }],
      note: BENCH_THROW_NOTE, w: (rx) => (rx.au ? "Every throw as fast as you can make it. " + SPLEEFT_FAST : "Every throw as fast as you can make it. A throw clearly slower than the first ends the set.") },
    /* THE PUSH PRESS SPEED TEST, weeks 4, 8 and 12: the same weight every
       time, so the speed is the only thing that can change */
    { L: "X", n: "Push Press Speed Test", since: AUDIT_SINCE, m: 2, star: 1, hard: 1, prepTest: 1, hide: (rx) => !sppPowerTest(rx), rxLine: () => "3 reps each side at the bar plus 20 kg",
      items: [{ n: "Push press speed test", s: "3 reps each side · the bar plus 20 kg, every time", cue: "The one-arm landmine push press with 20 kg on the bar, Spleeft on the wrist that's pressing. Three reps as fast as you can, swap the watch to the other wrist, three reps on that side. Log each side's fastest rep.", id: "s_ppspeed", k: "out", u: "fastest rep (m/s)", fields: PP_SPEED_FIELDS }],
      why: "The punch's own power number, in weeks 4, 8 and 12: the same weight every time, so the speed is the only thing that can change." },
    /* THE LANDMINE PUSH PRESS: the legs start the bar and one arm finishes
       it, up and forward — the week's fast press, with no bar overhead */
    { L: "D", n: "One-Arm Landmine Push Press", m: (rx) => (rx.half ? 8 : rx.acc === "size" ? 13 : 15), star: 1, hard: 1, spd: (rx) => !!rx.au, spdLine: SPLEEFT_ARM, rest: "Rest 2:00", rt: 120,
      rxLine: (rx) => sppPp(rx).sets + " × " + sppPp(rx).reps + " each side · every rep fast",
      items: (rx) => [{ n: "One-arm landmine push press", s: sppPp(rx).sets + " × " + sppPp(rx).reps + " each side · every rep fast", cue: "The landmine press with a leg drive: the end of the bar at your shoulder, split stance, the opposite foot forward. A quick dip of the knees, then drive hard with the legs and punch the bar up and forward to a straight arm. Lower it under control and reset. Log the weight you add to the bar.",
        id: "s_lmpush", k: "wr", sets: sppPp(rx).sets, reps: sppPp(rx).reps + "/side" }],
      w: (rx) => (rx.au ? "Every rep as fast as you can make it. " + SPLEEFT_ARM : "Every rep as fast as you can make it. A rep clearly slower than the first ends the set."),
      why: "When every rep of every set is fast, add the smallest step next time.", tr: 1 },
    /* out from THE CUTS: Tuesday's bench is the week's heavy press; the pull-ups stay, on their own (PU, below) */
    { L: "E", n: "Bench Press, Touch and Go + Pull-Up", m: 11, pair: 1, hide: (rx) => !!rx.lean, rxLine: () => "alternate · 90 s after each",
      items: (rx) => [{ n: "Bench press, touch and go", s: hs(rx, 3) + " × " + by(rx, BTG).reps + " @ " + by(rx, BTG).pct + "%", cue: "Tuesday's bench without the pause: lower under control, touch your chest and press." + (rx.acc === "power" ? " Fast." : ""), id: "s_bench_tg", k: "wr", mk: "bench", pct: by(rx, BTG).pct, sets: hs(rx, 3), reps: by(rx, BTG).reps, rest: "Rest 90 s · then the pull-up", rt: 90 },
        { n: "Pull-up", s: hs(rx, 3) + " × 8–10 · one or two left", cue: "Palms facing away, hands just outside shoulder width. From a dead hang, pull until your chin is over the bar. Weight on a belt once 10 is easy.", id: "s_pullup", k: "wr", sets: hs(rx, 3), reps: "8–10", rest: "Rest 90 s · then the bench", rt: 90 }] },
    /* out from the trim */
    { L: "F", n: "One-Arm Dumbbell Row", m: 6, hide: (rx) => !!rx.fit, rest: "Rest 60 s", rt: 60, rxLine: (rx) => hs(rx, 3) + " × 8–12 each side",
      items: (rx) => [{ n: "One-arm dumbbell row", s: hs(rx, 3) + " × 8–12 each side · one or two left", cue: "One knee and one hand on a bench, the dumbbell hanging at full stretch. Row it to your hip, then lower slowly.", id: "s_1arow", k: "wr", sets: hs(rx, 3), reps: "8–12/side" }] },
    { L: "G", n: "Cable Lateral Raise", m: 4, hide: (rx) => absUp(rx), rest: "Rest 60 s", rt: 60, rxLine: (rx) => hs(rx, 3) + " × 15–20",
      items: (rx) => [{ n: "Cable lateral raise", s: hs(rx, 3) + " × 15–20 · " + DROP, cue: "Cable at hand height, the handle in your far hand with the cable behind your back. Raise your arm out to shoulder height, your hand flat, and lower slowly.", id: "s_clat_sat", k: "wr", sets: hs(rx, 3), reps: "15–20" }] },
    /* from 14 December (THE ABS, MOVED UP): the lateral raise and the
       hanging leg raise back to back, behind the landmine rotation, which
       moves in front of them, and in front of the hip pair, which closes
       the session as it was built to */
    { L: "GL", n: "Cable Lateral Raise + Hanging Leg Raise", since: ABS_UP_SINCE, m: (rx) => (rx.half ? 4 : 6), pair: 1, hide: (rx) => !absUp(rx) || !!rx.lean, rxLine: () => "back to back · 60 s after each pair",
      items: (rx) => [{ n: "Cable lateral raise", s: hs(rx, 3) + " × 15–20 · " + DROP, cue: "Cable at hand height, the handle in your far hand with the cable behind your back. Raise your arm out to shoulder height, your hand flat, and lower slowly.", id: "s_clat_sat", k: "wr", sets: hs(rx, 3), reps: "15–20", rest: "straight into the leg raise", rt: 0 },
        coreItem("hlr", "Hanging leg raise", hs(rx, 3), "8–12", "hlr", "Rest 60 s", 60)],
      why: "The side of the shoulder, then the lower abs from a hang. " + PAIR_WHY },
    /* THE CUTS, from 14 December: the pull-ups on their own, the touch-and-go
       bench out. With Tuesday's chin-ups and rows they make pulling a
       two-day lift, as the legs and the pressing are; without them every
       pull of the week was Tuesday's. The 4 × 4 goes in front of them */
    { L: "PU", n: "Pull-Up", since: LEAN_SINCE, m: (rx) => (rx.half ? 3 : 5), hide: (rx) => !rx.lean, rest: "Rest 90 s", rt: 90, rxLine: (rx) => hs(rx, 3) + " × 8–10",
      items: (rx) => [{ n: "Pull-up", s: hs(rx, 3) + " × 8–10 · one or two left", cue: "Palms facing away, hands just outside shoulder width. From a dead hang, pull until your chin is over the bar. Weight on a belt once 10 is easy.", id: "s_pullup", k: "wr", sets: hs(rx, 3), reps: "8–10" }],
      why: "The week's second day of pulling, with Tuesday's chin-ups and rows: palms away here, palms toward you there." },
    /* THE CUTS, from 14 December: the hanging leg raise on its own, the
       lateral raise out; the landmine rotation goes in front of it, the
       hip pair after it */
    { L: "LR", n: "Hanging Leg Raise", opt: OPT, since: LEAN_SINCE, m: (rx) => (rx.half ? 2 : 4), hide: (rx) => !rx.lean, rest: "Rest 60 s", rt: 60, rxLine: (rx) => hs(rx, 3) + " × 8–12",
      items: (rx) => [coreItem("hlr", "Hanging leg raise", hs(rx, 3), "8–12", "hlr", "Rest 60 s", 60)],
      why: "Monday's leg raise again: the abs' second heavy dose of the week, after the landmine rotation, before the hip pair." },
    /* THE ABS: the side plank, then rotation under load, turned from the
       hips — before the 4 × 4, with nothing heavy after it; from the trim
       the 4 × 4 has already been run, and they end the session */
    { L: "J", n: "Side Plank", since: "2026-11-09", m: 3, hide: (rx) => !!rx.mw, rest: "Rest 30 s", rt: 30, rxLine: (rx) => hs(rx, 2) + " × 30–45 s each side",
      items: (rx) => [SIDE_PLANK(rx)] },
    /* THE COPENHAGEN PLANK, from MOVE week 1, in the side plank's place:
       the groin's second dose of the week, and the side of the trunk */
    { L: "J", n: "Copenhagen Plank, Knee or Ankle", since: "2026-11-09", m: 3, hide: (rx) => !rx.mw || !!rx.tw, rest: "Rest 30 s", rt: 30,
      rxLine: (rx) => hs(rx, 2) + " × 20–30 s each side",
      items: (rx) => [{ n: "Copenhagen plank, knee or ankle", s: hs(rx, 2) + " × 20–30 s each side", cue: "Lie on your side, propped on your forearm, your top leg's knee (or ankle) on a bench and the bottom leg underneath. Lift your hips until your body is a straight line, and hold.", id: "s_copen", k: "chk", lv: "mv_copen" }],
      why: "The groin's second dose of the week, with Thursday's, and the side of the trunk the side plank trained." },
    Object.assign(hipPair("J"), { opt: OPT }),
    /* from THE CUTS it goes in front of the hanging leg raise, behind the pull-ups */
    Object.assign(LAND_ROT("K", "2026-11-09"), { goesBefore: (rx) => (rx.lean ? "LR" : absUp(rx) ? "GL" : null) }),
    /* THE CORE (core.js), from 23 November: with the landmine rotation and the star side plank, the day's three */
    { L: "HL", n: "Hanging Leg Raise", since: CORE_SINCE, m: (rx) => (rx.half ? 2 : 4), hide: (rx) => !rx.au || absUp(rx), rest: "Rest 60 s", rt: 60, rxLine: (rx) => hs(rx, 3) + " × 8–12",
      items: (rx) => [coreItem("hlr", "Hanging leg raise", hs(rx, 3), "8–12", "hlr", "Rest 60 s", 60)],
      why: (rx) => "Monday's leg raise again: the abs' second heavy dose of the week, " + (rx.fit ? "and the session's last card." : "before the intervals.") },
    /* from the trim, straight after the landmine push press, before the
       size work: on a morning that runs out of time, it's the size work
       that gets cut, not the 4 × 4 */
    { L: "H", n: (rx) => (spp44Short(rx) ? "The 3 × 4 Intervals" : "The 4 × 4 Intervals"), later: OPT, m: (rx) => (!rx.guardOn ? 30 : spp44Short(rx) ? 26 : 33), star: 1, hard: 1, eng: 1, engKey: "e", goesBefore: (rx) => (rx.lean ? "PU" : rx.fit ? "E" : null),
      timer: (rx) => ({ kind: "vo2", opt: { n: 4, short: spp44Short(rx) ? 1 : 0, wu: 5, cd: 3 }, title: spp44Short(rx) ? "THE 3 × 4" : "THE 4 × 4" }),
      rxLine: (rx) => (SPPENG[rx.e] || SPPENG.vo2).d,
      items: (rx) => [sppTread(rx) ? { n: "Output", s: "the distance on the treadmill's screen · the peak heart rate", id: "s_44", k: "out", u: "distance / peak HR", fields: TREAD_FIELDS, lastKm: 1 }
        : { n: "Output", s: "the total on the bike's screen · the peak heart rate", id: "s_44", k: "out", u: "output / peak HR", erg: sessionBoxes(rx.e), fields: engHR(rx.e) }],
      why: (rx) => (rx.testWeek ? "Test week: the 4 × 4 is the engine test. " : "") + (sppTread(rx) ? "The same treadmill every week, set to 5%. The first minute of each effort climbs into the band and the last three sit in it; walk or jog the easy minutes. Progress is more distance at the same peak heart rate, or the same at a lower one."
        : "Use the same bike every week. Progress is more on the screen at the same peak heart rate, or the same at a lower one."), tr: 1 }] },

  /* ---------------- SUNDAY ---------------- */
  sun: { n: "SUNDAY", t: "Physique B — shoulders, traps and cable crunches, arms and calves, and the Pallof press, then the nasal run and the weekly check", ac: C.brass, free: 1,
    tf: "Physique B — shoulders, traps and cable crunches, the neck, arms and calves, and the Pallof press, then the nasal run and the weekly check",
    ts: "Physique B — shoulders, traps and cable crunches, the neck, arms and calves, and the side bend, then the nasal run and the weekly check",
    tn: "Physique B — the shoulder three and the forearm five, then shoulders and medicine-ball drops, traps and cable crunches, the neck, arms and calves, and the side bend, then the nasal run and the weekly check",
    tl: "Physique B — the shoulder three and the forearm five, then traps and cable crunches, medicine-ball drops, the neck and arms, the back extension and the side bend, then the nasal run and the weekly check",
    intro: "Shoulders, traps, abs, arms and calves for size, then the nasal run.", b: [
    moveA("sun", "S_WU_SUN", 4, "4 min · bands, a light set of the first two"),
    /* from the tendon system's week 1: the shoulder three and the forearm five, before the shoulders and arms work */
    shoulderThree("TS"),
    ...forearmFive("F"),
    /* out from THE CUTS: Wednesday's lateral raise keeps the side of the shoulder */
    { L: "B", n: "Cable Lateral Raise", m: 6, hide: (rx) => !!rx.lean, rest: "Rest 60 s", rt: 60, rxLine: (rx) => hs(rx, 4) + " × 12–20",
      items: (rx) => [{ n: "Cable lateral raise", s: hs(rx, 4) + " × 12–20 · " + DROP, cue: "Cable at hand height, the handle in your far hand with the cable behind your back. Raise your arm out to shoulder height, leading with the elbow, your hand flat, and lower slowly.", id: "s_clat_sun", k: "wr", sets: hs(rx, 4), reps: "12–20" }] },
    /* from 14 December (THE NEW PAIRS): the face pull with the medicine-ball drops, which move up */
    { L: "CM", n: "Face Pull + Medicine-Ball Drops", since: ABS_UP_SINCE, m: (rx) => (rx.half ? 3 : 5), pair: 1, hide: (rx) => !absUp(rx) || !!rx.lean,
      rxLine: (rx) => "back to back · 60 s after each pair" + (hs(rx, 3) !== hs(rx, 2) ? " · the face pull's last set on its own" : ""),
      items: (rx) => [{ n: "Face pull", s: hs(rx, 3) + " × 15–20 · one or two left", cue: "Rope on a cable at forehead height. Pull the rope towards your forehead, hands apart and elbows high, and squeeze the backs of your shoulders.", id: "s_face", k: "wr", sets: hs(rx, 3), reps: "15–20", rest: "straight into the drops", rt: 0 },
        { n: "Medicine-ball drops", s: hs(rx, 2) + " × 8 · Wednesday's ball", cue: "Lie on your back, knees bent, the ball held at arm's length over your stomach. Breathe out hard through your teeth and brace as you let it go; it lands just above your belly button, and you catch it on the bounce. Never on the ribs.", id: "s_drops_sun", k: "chk", rest: "Rest 60 s", rt: 60 }],
      w: "The face pull has one more set than the drops: its last set stands on its own.",
      why: "The backs of the shoulders, and the brace's second dose of the week, with Wednesday's. " + PAIR_WHY },
    { L: "C", n: "Face Pull", m: 4, hide: (rx) => absUp(rx), rest: "Rest 60 s", rt: 60, rxLine: (rx) => hs(rx, 3) + " × 15–20",
      items: (rx) => [{ n: "Face pull", s: hs(rx, 3) + " × 15–20 · one or two left", cue: "Rope on a cable at forehead height. Pull the rope towards your forehead, hands apart and elbows high, and squeeze the backs of your shoulders.", id: "s_face", k: "wr", sets: hs(rx, 3), reps: "15–20" }] },
    { L: "D", n: "Dumbbell Shrug + Cable Crunch", m: 8, pair: 1, hide: (rx) => !!rx.sw, rxLine: () => "back to back · 60 s after each pair",
      items: (rx) => [{ n: "Dumbbell shrug", s: hs(rx, 3) + " × 10–15 · a second's hold at the top", cue: "Heavy dumbbells at your sides. Lift your shoulders straight up towards your ears, hold for a second, then lower to a full, pain-free stretch.", id: "s_shrug", k: "wr", sets: hs(rx, 3), reps: "10–15", rest: "straight into the cable crunch", rt: 0 },
        CRUNCH(rx)],
      why: "Back to back, a minute after each pair." },
    /* THE SWAPS, from Monday 7 December: the middle of the traps, squeezed
       back, in the standing shrug's place; Thursday's trap bar shrug keeps the top */
    { L: "DK", n: "Chest-Supported Shrug + Cable Crunch", since: SWAP_SINCE, m: 8, pair: 1, hide: (rx) => !rx.sw, rxLine: () => "back to back · 60 s after each pair",
      items: (rx) => [{ n: "Chest-supported shrug", s: hs(rx, 3) + " × 10–15 · a second's hold", cue: "Lie chest-down on a bench set at about 45 degrees, a dumbbell in each hand hanging straight down. Keeping your arms straight, squeeze your shoulder blades together behind you, hold for a second, then let them spread apart to a full, pain-free stretch. The elbows never bend: it's a shrug, not a row. Start lighter than the dumbbells you shrugged with standing.", id: "s_csshrug", k: "wr", sets: hs(rx, 3), reps: "10–15", rest: "straight into the cable crunch", rt: 0 },
        CRUNCH(rx)],
      why: "Back to back, a minute after each pair. The standing shrug lifts the shoulders; this one pulls the shoulder blades together, for the middle of the traps, where most of the muscle is. Thursday's trap bar shrug keeps the top." },
    /* THE DROPS' SECOND DOSE, with Wednesday's: the brace that fires on time;
       on their own again from THE CUTS, the face pull out */
    { L: "M", n: "Medicine-Ball Drops", opt: OPT, since: AUDIT_SINCE, m: 2, hide: (rx) => !rx.au || (absUp(rx) && !rx.lean), rest: "Rest 45 s", rt: 45, rxLine: (rx) => hs(rx, 2) + " × 8",
      items: (rx) => [{ n: "Medicine-ball drops", s: hs(rx, 2) + " × 8 · Wednesday's ball", cue: "Lie on your back, knees bent, the ball held at arm's length over your stomach. Breathe out hard through your teeth and brace as you let it go; it lands just above your belly button, and you catch it on the bounce. Never on the ribs.", id: "s_drops_sun", k: "chk" }],
      why: "The brace's second dose of the week, with Wednesday's: a trunk that fires on time when something lands on it." },
    /* THE NECK, from the trim: Monday's pair, after the drops */
    neckPair("N", FIT_SINCE, (rx) => !rx.fit),
    { L: "E", n: "EZ-Bar Curl + Overhead Triceps Extension", m: 7, pair: 1, hide: (rx) => !!rx.upper4 || !!rx.sw, rxLine: () => "alternate · 60 s after each",
      items: (rx) => [{ n: "EZ-bar curl", s: hs(rx, 3) + " × 8–12 · one or two left", cue: "Elbows pinned at your sides. Curl up, then take two seconds to lower to straight arms.", id: "s_ezcurl", k: "wr", sets: hs(rx, 3), reps: "8–12", rest: "Rest 60 s · then the triceps", rt: 60 },
        { n: "Overhead cable triceps extension", s: hs(rx, 3) + " × 10–15 · one or two left", cue: "Elbows pointing at the ceiling, lower your hands behind your head to a deep stretch, then straighten your arms.", id: "s_ohtri", k: "wr", sets: hs(rx, 3), reps: "10–15", rest: "Rest 60 s · then the curl", rt: 60 }],
      why: "Overhead triceps extensions grew the triceps 1.4 times as much as pushdowns (Maeo, 2023)." },
    /* THE SWAPS, from Monday 7 December: the preacher curl, hardest where the
       arm is straight, beside the incline curl, hardest where it's behind you */
    { L: "EP", n: "Preacher Curl + Overhead Triceps Extension", since: SWAP_SINCE, m: 7, pair: 1, hide: (rx) => !!rx.upper4 || !rx.sw, rxLine: () => "alternate · 60 s after each",
      items: (rx) => [{ n: "Preacher curl", s: hs(rx, 3) + " × 8–12 · one or two left", cue: "An EZ bar on a preacher bench, the backs of your upper arms flat on the angled pad, its top snug under your armpits. Take two seconds to lower until your arms are nearly straight, never letting the bar drop into the bottom, then curl until your forearms are upright. Start lighter than your standing curl.", id: "s_preacher", k: "wr", sets: hs(rx, 3), reps: "8–12", rest: "Rest 60 s · then the triceps", rt: 60 },
        { n: "Overhead cable triceps extension", s: hs(rx, 3) + " × 10–15 · one or two left", cue: "Elbows pointing at the ceiling, lower your hands behind your head to a deep stretch, then straighten your arms.", id: "s_ohtri", k: "wr", sets: hs(rx, 3), reps: "10–15", rest: "Rest 60 s · then the curl", rt: 60 }],
      /* from THE CUTS the incline curl is out: the preacher curl is the week's one curl */
      why: (rx) => "The preacher curl is hardest where the arm is nearly straight, where a standing curl is easiest. " + (rx.lean ? "It's the week's one curl, beside Tuesday's chin-ups and rows."
        : "In 63 women over eight weeks, preacher curls grew the elbow flexors more near the elbow and incline curls more near the shoulder (Kassiano, 2025), so Sunday has both.") + " Overhead triceps extensions grew the triceps 1.4 times as much as pushdowns (Maeo, 2023)." },
    /* out from THE CUTS, with the hammer curl: the preacher curl and the overhead extension keep the arms */
    { L: "F", n: "Incline Dumbbell Curl + Dumbbell Skull Crusher", m: 7, pair: 1, hide: (rx) => !!rx.upper4 || !!rx.lean, rxLine: () => "alternate · 60 s after each",
      items: (rx) => [{ n: "Incline dumbbell curl", s: hs(rx, 3) + " × 10–12 · one or two left", cue: "Bench at 45 degrees, arms hanging straight down behind your body: the stretch is the point. Curl without letting your elbows move forward.", id: "s_inccurl", k: "wr", sets: hs(rx, 3), reps: "10–12", rest: "Rest 60 s · then the skull crusher", rt: 60 },
        { n: "Dumbbell skull crusher", s: hs(rx, 3) + " × 10–12 · one or two left", cue: "Lie on a flat bench, dumbbells above your shoulders, palms facing each other, then tilt your upper arms back a little, towards your head, and keep them there. Bend only at the elbows to lower the dumbbells past your ears to behind the top of your head, at a deep stretch, then straighten.", id: "s_skull", k: "wr", sets: hs(rx, 3), reps: "10–12", rest: "Rest 60 s · then the curl", rt: 60 }] },
    { L: "G", n: "Hammer Curl", m: 3, hide: (rx) => !!rx.upper4 || !!rx.lean, rest: "Rest 60 s", rt: 60, rxLine: (rx) => hs(rx, 2) + " × 10–12",
      items: (rx) => [{ n: "Hammer curl", s: hs(rx, 2) + " × 10–12 · one or two left", cue: "Thumbs up, elbows at your sides. Curl, then lower slowly.", id: "s_hammer", k: "wr", sets: hs(rx, 2), reps: "10–12" }] },
    /* THE BACK EXTENSION: MOVE's, straight after the hammer curls */
    { L: "J", n: "Back Extension", since: "2026-11-16", m: 3, hide: (rx) => !rx.mw, rest: "Rest 60 s", rt: 60, rxLine: (rx) => backExt(rx).s,
      items: (rx) => [backExt(rx)],
      why: "The lower back strong in every position, step by step: still, then through its range, then bent under load." },
    /* THE TRUNK: holding against a twist, back to back with the calves */
    { L: "H", n: "Seated Calf Raise + Pallof Press", m: 7, pair: 1, hide: (rx) => !!rx.sw, rxLine: () => "back to back · 60 s after each pair",
      items: (rx) => [{ n: "Seated calf raise", s: hs(rx, 3) + " × 12–15 · 2 s at the bottom", cue: "Pad on your knees. Lower your heels to a full, pain-free stretch and hold for two seconds, then rise all the way up.", id: "s_scalf", k: "wr", sets: hs(rx, 3), reps: "12–15", rest: "straight into the Pallof press", rt: 0 },
        { n: "Pallof press", s: hs(rx, 3) + " × 10 each side", cue: "A band or cable at chest height beside you, standing side-on. Hold the handle at your chest, press your hands straight out and hold two seconds without letting it twist you, then bring them back. When 10 is easy, stand further from the anchor.", id: "s_pallof", k: "chk", rest: "Rest 60 s", rt: 60 }],
      why: "Back to back, a minute after each pair." },
    /* THE SWAPS, from Monday 7 December: the sides of the waist bent and
       loaded, in the Pallof press's place: the week braces the trunk on six
       days and turns it on five, and since the trim nothing bent it sideways */
    { L: "HS", n: "Seated Calf Raise + Dumbbell Side Bend", since: SWAP_SINCE, m: 7, pair: 1, hide: (rx) => !rx.sw || !!rx.lean, rxLine: () => "back to back · 60 s after each pair",
      items: (rx) => [{ n: "Seated calf raise", s: hs(rx, 3) + " × 12–15 · 2 s at the bottom", cue: "Pad on your knees. Lower your heels to a full, pain-free stretch and hold for two seconds, then rise all the way up.", id: "s_scalf", k: "wr", sets: hs(rx, 3), reps: "12–15", rest: "straight into the side bend", rt: 0 },
        coreItem("sidebend", "Dumbbell side bend", hs(rx, 3), "12 each side", "s_sidebend", "Rest 60 s", 60)],
      why: "Back to back, a minute after each pair. The sides of the waist, bent and loaded through a full stretch: the week braces the trunk on six days and turns it on five, and since the trim nothing bent it sideways. It logs on the same exercise as Tuesday's side bend did until the trim, so any weights logged there show as last time's." },
    /* THE CUTS, from 14 December: the side bend on its own, the seated calf raise out */
    { L: "SD", n: "Dumbbell Side Bend", opt: OPT, since: LEAN_SINCE, m: (rx) => (rx.half ? 2 : 4), hide: (rx) => !rx.lean, rest: "Rest 60 s", rt: 60, rxLine: (rx) => hs(rx, 3) + " × 12 each side",
      items: (rx) => [coreItem("sidebend", "Dumbbell side bend", hs(rx, 3), "12 each side", "s_sidebend", "Rest 60 s", 60)],
      why: "The sides of the waist, bent and loaded through a full stretch: the week braces the trunk on six days and turns it on five, and this is the day it bends sideways." },
    nasalRun("R", 1),
    { L: "I", n: "Weekly Check", m: 2, review: 1, rangeTests: 1,
      items: (rx) => checkItems(rx),
      note: "Three red mornings in a week: run the next week as a lighter week. Achilles or knee at 3 or more: no reactive jumps next week, and the lower pushes at 7 out of 10. Hamstring at 3 or more: no flying sprints next week, Nordics only if pain-free. That's the tendon gate, and it runs whatever the strap says. An elbow or a shoulder at 4 or more: next week's dips become push-ups and Sunday's curls and triceps work comes off." }] },
};


/* a session's minutes: its blocks as the week runs them, with the moves between */
const vv = (x, rx) => (typeof x === "function" ? x(rx) : x);
["mon", "tue", "wed", "thu", "sat", "sun"].forEach((d) => { const S = SS[d];
  S.m = (rx) => S.b.filter((b) => b.L && !(b.hide && b.hide(rx)) && !b.review).reduce((a, b) => a + (Number(vv(b.m, rx)) || 0) + (Number(b.tr) || 0), 0); });

export const sppSess = (day) => SS[day] || null;
/* a day's cards in the order they're run. A card the trim moved goes
   straight before the card it names (goesBefore), if that card is on the
   page; it keeps its letter, so its ticks and its logs stay with it */
export const sppOrder = (blocks, rx) => {
  const mv = blocks.filter((x) => x.goesBefore && x.goesBefore(rx) && blocks.some((y) => y.L === x.goesBefore(rx)));
  if (!mv.length) return blocks;
  const out = blocks.filter((x) => mv.indexOf(x) < 0);
  /* of the cards that move in front of the same card, one marked late goes in behind the rest */
  mv.filter((x) => !x.late).concat(mv.filter((x) => x.late)).forEach((x) => { out.splice(out.findIndex((y) => y.L === x.goesBefore(rx)), 0, x); });
  return out; };
/* the cards a week shows on a day, in that order */
export const sppCards = (day, rx) => sppOrder(((SS[day] || {}).b || []).filter((b) => b.L && !(b.hide && b.hide(rx))), rx);

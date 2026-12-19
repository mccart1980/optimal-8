import { C } from "./ui.jsx";
import { clusterTimer } from "./edge.js";
import { jumpOf, jumpGate, TOP_CUE, STOP_RULE } from "./safety.js";
import { SLED_FIELDS, roundFields, SETTLE_FIELDS, PACE_FIELDS, HONEST_FIELDS, LIGHTS_FIELDS, WW_CHECK_CUE, sessionBoxes, engHR } from "./camp.js";
import { MON_WU, dipsAndRows, armsCircuit, shouldersCircuit, theBrace, carryBlock, circuitSecs } from "./circuits.js";
import { lmPush, SPLEEFT_FAST, ARMS_THIRD, BIKE_THIRD, ROUNDS_LIB, ERG_ROUNDS_LIB, T20_LIB } from "./audit.js";
import { primalOn } from "./primal.js";

/* ================================================================
   OPTIMAL FIGHTER · PREP — as data

   Three blocks with one job each: ACCUMULATE (volume, base, tissue,
   size, movement), INTENSIFY (heavy, paused then fast, the top
   triples), CONVERT (contrast, reactive jumps, top speed, rounds at
   fight rest), then the test week. Every prescription below is read
   off the document's fourteen-week calendar by its row number, so a
   truncated PREP and the sixteen-week form both load the same rows.
   ================================================================ */

export const PREP_INTRO =
  "The block between the program and the camp. Its only job: hand the camp a body already at the camp's week-3 level on the camp's first day — stronger, more explosive, aerobically deeper, and moving better than it has in years.";

/* ---------- the phases the two big lifts move through ---------- */
export const PREP_PHASE_NAME = {
  slow: "SLOW LOWERING · 5 s down",
  normal: "NORMAL TEMPO",
  paused: "PAUSED · 3 s hold",
  fast: "FAST",
  cluster: "FAST, IN CLUSTERS · 20 s on the pins",
  top: "TOP TRIPLE · pins set",
  easy: "EASY · fast",
  contrast: "CONTRAST + the jump circuit",
  test: "TEST WEEK · the top triple",
};
export const PREP_PHASE_CUE = {
  slow: "Lower the bar to the floor over a full five seconds, touch, and drive up fast. Count it: five seconds down, every rep.",
  normal: "Down under control, up fast. The volume is at its highest here.",
  paused: "Lower normally, stop dead an inch off the floor for three seconds, then drive. Count the three seconds.",
  fast: "No pause: down under control, up as fast as the bar will move. The set ends the moment the bar slows.",
  cluster: "Two reps, the bar down on the pins or the floor for twenty seconds, two more; three minutes between sets. The watch polices every one, and a rep under the threshold ends the set.",
  top: "The ramp, pins set, up to a set of three that's hard but leaves one or two in you; × 1.08 is the new working max; then 2 × 2 at 85% of it.",
  easy: "Two sets of three at 65%, fast. Nothing heavy, nothing near failure.",
  contrast: "The sets at the calendar's percentage, fast, then straight into the jump circuit. Heavy wakes the system up; fast uses it.",
  test: "The top triple again, no back-off sets.",
};
export const PREP_PHASE_WHY = {
  slow: "Builds tissue and the tendon stiffness sprinting needs; sore in week 1, then not.",
  normal: "The volume block at its peak, with the food to match.",
  paused: "The position force starts from, owned.",
  fast: "The nervous system taught to fire.",
  cluster: "More heavy reps at full speed than straight sets can give.",
  top: "No true maxes, ever. Two heavy exposures in fourteen weeks — week 9 re-aims the heavy block, test week aims the camp — and neither one is a max.",
  easy: "The week the adaptation lands. Nothing is added.",
  contrast: "Where strength becomes speed.",
  test: "Test week aims the camp: the top triples reset every working weight.",
};

/* ---------- the engine sessions ---------- */
export const PENG = {
  mod: { n: "MODERATE INTERVALS", d: "4 × 3 minutes at a pace where you could speak short sentences, 3 easy between",
    tgt: "The session total. This one measures the engine before it is pushed." },
  vo2: { n: "4-MINUTE INTERVALS", d: "4 × 4 minutes HARD — breathing heavily, two or three words at most — 3 easy between",
    tgt: "The session total: beat last time by 1–2%, never by more." },
  lac: { n: "40-SECOND REPEATS", d: "40 seconds absolutely flat out, 80 seconds easy. Six",
    tgt: "The session total. Hold the last repeats near the first and it climbs." },
  lac2: { n: "40-SECOND REPEATS · TWO BLOCKS", d: "Six, then 5 full minutes easy, then six more",
    tgt: "The session total. Hold the last repeats near the first and it climbs." },
  rz: { n: "REPEAT BURSTS", d: "8 bursts of 6–8 seconds at absolute maximum, 40 seconds easy between; 5 full minutes; 8 more",
    tgt: "The session total. The burst test measures the decrement.",
    rule: "A burst visibly weaker than the last buys an extra 20 seconds; two in a row and the set is over." },
  rz1: { n: "REPEAT BURSTS · ONE SET", d: "1 set × 8 bursts of 6–8 seconds at absolute maximum, 40 seconds easy between",
    tgt: "The session total.",
    rule: "A burst visibly weaker than the last buys an extra 20 seconds; two in a row and the set is over." },
  tempo: { n: "TEMPO INTERVALS", d: "10 × 1 minute hard but controlled, about 70% of flat out, 1 minute easy between",
    tgt: "The session total. Aerobic power without the cost." },
  thr: { n: "THRESHOLD", d: "2 × 8 minutes at the hardest pace you could hold for half an hour, 3 easy minutes between",
    tgt: "The session total for the two eights." },
  ergrounds: { n: "ROUNDS ON THE ERG", d: "6 × 3 minutes on the bike or SkiErg at fight pace — the output you can hold across all six — 60 seconds between",
    tgt: "Round one and round six. Round six over round one is the fade." },
  t20: { n: "THE 20-MINUTE TEST", d: "Five easy minutes, then the most distance you can cover in 20 minutes on the machine you always use. Log the distance and the highest heart rate.",
    tgt: "The engine's ceiling, against week 1 and week 5." },
  easy: { n: "EASY", d: "20 minutes conversational", tgt: "Nothing else." },
};
export const PENG_MENU = ["mod", "vo2", "lac", "rz", "tempo", "thr", "ergrounds", "easy"];

/* PREP's own neck page — the Fighter's page stays as it is */
const WU_ROWS = [["Easy bike", "3 min"], ["Band pull-apart", "×20"], ["Goblet squat", "×8"], ["Push-up", "×10"], ["90/90 hip switch", "×5 each way"], ["Pogo hops", "×20"]];
export const PPROTO = {
  P_WU: { n: "Warm-up", s: "7 min · Tue and Thu", c: C.cobalt,
    note: "Thursday's is the same, then three easy throws of each at half effort. Wednesday's is the same, then the trap bar warm-up sets.",
    i: WU_ROWS },
  P_WUW: { n: "Warm-up", s: "6 min · Wed", c: C.cobalt,
    note: "Tuesday's warm-up, then the trap bar warm-up sets.",
    i: WU_ROWS.concat([["TRAP BAR WARM-UP SETS", ""], ["Bar", "×5"], ["50% of working", "×3"], ["70% of working", "×2"]]) },
  P_SUNWU: { n: "Warm-up · power prep + practice throws", s: "11 min · Sun", c: C.cobalt,
    note: "Tuesday's warm-up, then the power prep and three easy throws of each of the four.",
    i: WU_ROWS.concat([["PLUS", ""], ["Broad jumps", "3 × 2"], ["Med-ball chest passes", "3 × 3 as hard as you can"], ["Bike sprints", "3 × 10 seconds with a minute between"], ["Practice throws", "three easy throws of each of the four"]]) },
  P_VEC: { n: "The four punch throws", s: "45 s between exercises · 90 s between rounds", c: C.brass,
    note: "Medicine ball — 5–6 kg for the shot-put in the build and heavy blocks, 3–5 kg for the rest; if it isn't flying, it's too heavy. Straights are forward drive, hooks are rotation; all four get trained.",
    i: [["Rotational shot-put", "×4 per side — ball at the shoulder, stance side-on to the wall, drive off the back hip, flat and hard"],
      ["Downward diagonal throw", "×4 per side — ball high outside the shoulder, driven down and across toward the opposite hip, back foot pivoting"],
      ["Hook throw", "×4 per side — ball at chest height in bent arms, pivot hard off the lead leg and sling it sideways into the wall"],
      ["Landmine punch", "×5 per side — one end of a barbell in a corner, the other at your shoulder in your stance, drive the hips and punch it up and away, never a slow press"]] },
  P_MONWU: Object.assign({ c: C.cobalt }, MON_WU),
  P_NECK: { n: "Neck", s: "8 min · Thu", c: C.violet,
    note: "A stiffer neck lowers how much the head accelerates when hit. Not armour; a cheap bet on a sound mechanism, from day one.",
    i: [["4-direction holds", "3 × 10 s each direction — press your palm hard against your forehead and push your head into it; the head never moves. Then the back of the head, then each side."],
      ["Rapid tense", "4 × 6 per direction — a band resting light pressure on your head; snap from fully relaxed to fully braced in under a second, hold 2 s, relax"],
      ["Perturbation hold", "2 × 20 s — band around the head, anchored to the rack; brace in neutral and tug the band in small random pulses with your own hand; the head does not move"]] },
};

/* ---------- the calendar, row by row ---------- */
/* ph: the lift phase · sc: the line the week is loaded from · base: Monday's
   minutes · e1/e2: Tuesday's and Thursday's engine · rest: the rounds' rest ·
   sled/nor/spr: the three counts the calendar carries · bk and em: the
   calendar's own Block and emphasis cells, word for word · jump: the
   reactive slot — drop landings in weeks 1–5, low-box depth jumps in
   weeks 6–10, depth jumps in weeks 11–13 · circ: the rounds of the three
   circuits · dr: the rounds of Monday's dips and ring rows · dips: the dips'
   reps · carry: the runs of the two carries · rdl: the sets of Saturday's
   Romanian deadlift, six reps each. */
const R = {};
const jumpFor = (d) => (d <= 5 ? "land" : d <= 10 ? "lowbox" : "depth");
const wk = (d, o) => { R[d] = Object.assign({ d, sled: 5, nor: [3, 5], spr: 5, sets: 4, reps: 3, pct: 80, rest: 60,
  sim: 6, split: 3, jump: jumpFor(d), js: [3, 4], bound: "stick", box: [3, 3], bsets: 3, pp: { sets: 3, reps: 3, pct: 75 },
  base: 40, circ: 3, dr: 4, dips: "6–8", carry: 3, rdl: d >= 11 ? 2 : 3 }, o); };

wk(1, { bk: "Accumulate", ph: "slow", sc: "3 × 5 @ 70%", sets: 3, reps: 5, pct: 70, e1: "mod", e2: "tempo", rest: 90, sim: 0, t20: "sun", easyRounds: 3,
  sled: 4, nor: [3, 4], spr: 0, move: 1, carb: 1, profile: 1, nasal: 1, burstTest: 1, satTests: 1,
  em: "Baselines and the load-velocity profiles. Slow lowering 3 × 5 @ 70%. Base 40. Tue 4 × 3 moderate · Thu tempo · Sun 20-minute test." });
wk(2, { bk: "Accumulate", ph: "slow", sc: "4 × 5 @ 72%", sets: 4, reps: 5, pct: 72, e1: "vo2", e2: "lac", rest: 90, scored: 1,
  sled: 4, spr: 4, move: 1, carb: 1,
  em: "Slow lowering 4 × 5 @ 72%. Base 40. Tue 4 × 4 · Thu 40-s repeats × 6 · Sun 6 × 3 scored, 90 s — baseline fade." });
wk(3, { bk: "Accumulate", ph: "slow", sc: "4 × 6 @ 72%", sets: 4, reps: 6, pct: 72, e1: "rz", e2: "thr", rest: 90,
  sled: 4, spr: 5, move: 1, carb: 1,
  em: "Slow lowering 4 × 6 @ 72%. Base 40. Tue bursts · Thu threshold · Sun 6 × 3, 90 s." });
wk(4, { bk: "Accumulate", ph: "normal", sc: "5 × 5 @ 75%", sets: 5, reps: 5, pct: 75, e1: "vo2", e2: "lac2", rest: 90,
  sled: 4, spr: 5, move: 1, carb: 1,
  em: "Normal tempo 5 × 5 @ 75%. Base 40. Tue 4 × 4 · Thu 40-s repeats 2 × 6 · Sun 6 × 3, 90 s." });
wk(5, { bk: "Accumulate — lighter, tests", ph: "normal", sc: "3 × 5 @ 70%", sets: 3, reps: 5, pct: 70, e1: "easy", e2: "easy", rest: 90, sim: 0, t20: "sun",
  sled: 4, nor: [2, 3], spr: 0, sprEasy: 1, move: 1, carb: 1, light: 1, half: 1, split: 2, circ: 2, dr: 3, carry: 2, rdl: 2, wwCheck: 1,
  nasal: 1, burstTest: 1, retests: 1, tests: 1, tape: 1, photos: 1, bolt: 1,
  em: "3 × 5 @ 70%. Base 40. Working weights re-checked Wed and Sat. Tue retests then easy · Thu nasal test then easy · Sun 20-minute test · range and flexibility tests · tape · photos." });
wk(6, { bk: "Intensify", ph: "paused", sc: "4 × 4 @ 80%", sets: 4, reps: 4, pct: 80, e1: "vo2", e2: "rz", rest: 60, sauna: 1, dips: "4–6",
  em: "Paused 4 × 4 @ 80%. Base 40. Tue 4 × 4 · Thu bursts · Sun 6 × 3, 60 s. Sauna starts. Low-box depth jumps replace the drop landings." });
wk(7, { bk: "Intensify", ph: "paused", sc: "4 × 3 @ 84%", sets: 4, reps: 3, pct: 84, e1: "rz", e2: "thr", rest: 60, sauna: 1, dips: "4–6",
  em: "Paused 4 × 3 @ 84%. Tue bursts · Thu threshold · Sun 6 × 3, 60 s." });
/* week 8 runs the clusters; with the edge off, straight sets */
wk(8, { bk: "Intensify", ph: "fast", sc: "4 × 3 @ 87% — straight sets", sets: 4, reps: 3, pct: 87, e1: "vo2", e2: "lac2", rest: 60, sauna: 1, cluster: 1, dips: "4–6",
  em: "Fast in clusters 5 × (2+2) @ 87–90%. Tue 4 × 4 · Thu 40-s repeats 2 × 6 · Sun 6 × 3, 60 s." });
/* week 9: the top triples — Wednesday the trap bar and the bench,
   Saturday the squat — each then 2 × 2 at 85% of the new working max */
wk(9, { bk: "Intensify — TOP TRIPLES", ph: "top", sc: "TOP TRIPLE, then 2 × 2 @ 85% of the new working max", sets: 2, reps: 2, pct: 85, e1: "rz", e2: "rz", rest: 60,
  sauna: 1, top: "backoff", noPP: 1, circ: 2, dr: 3, rdl: 2, dips: "4–6",
  em: "Wed trap bar and bench top triples, Sat squat top triple, each then 2 × 2 @ 85% of the new working max. Push press skipped. Tue bursts · Thu bursts · Sun 6 × 3, 60 s." });
wk(10, { bk: "EASY + TESTS", ph: "easy", sc: "2 × 3 @ 65% — fast", sets: 2, reps: 3, pct: 65, e1: "easy", e2: "easy", rest: 60, scored: 1,
  sled: 3, nor: [2, 3], spr: 0, sprEasy: 1, light: 1, half: 1, split: 2, sauna: 1, circ: 1, dr: 2, dips: "light", carry: 2, rdl: 2,
  profile: 1, reset: 1, nasal: 1, burstTest: 1, retests: 1, tests: 1, tape: 1, photos: 1, bolt: 1,
  em: "2 × 3 @ 65% fast; working weights reset; profiles redrawn. Tue retests then easy · Thu nasal test then easy · Sun 6 × 3 scored · range and flexibility tests · tape · photos." });
wk(11, { bk: "Convert", ph: "contrast", sc: "2 × 2 @ 85% + the circuit", sets: 2, reps: 2, pct: 85, e1: "rz", e2: "lac2", rest: 60,
  js: [4, 4], bound: "cont", cr: 3, sauna: 1, edgeWin: 1, pp: { sets: 3, reps: 3, pct: 85 }, circ: 2, dr: 3, dips: "4–5",
  em: "Contrast 2 × 2 @ 85% + the circuit; depth jumps begin. Tue bursts · Thu 40-s repeats 2 × 6 · Sun 6 × 3, 60 s." });
wk(12, { bk: "Convert", ph: "contrast", sc: "2 × 2 @ 87% + the circuit", sets: 2, reps: 2, pct: 87, e1: "vo2", e2: "ergrounds", rest: 60,
  js: [4, 4], bound: "cont", cr: 3, sauna: 1, edgeWin: 1, pp: { sets: 3, reps: 3, pct: 85 }, circ: 2, dr: 3, dips: "4–5",
  em: "Contrast 2 × 2 @ 87% + circuit. Tue 4 × 4 · Thu rounds on the erg 6 × 3 · Sun 6 × 3, 60 s." });
wk(13, { bk: "Convert — Christmas week, volume down 25%", ph: "contrast", sc: "2 × 2 @ 88% + the circuit", sets: 2, reps: 2, pct: 88, e1: "rz1", e2: "lac", rest: 60,
  js: [4, 4], bound: "cont", cr: 2, sauna: 1, edgeWin: 1, scored: 1, xmas: 1, pp: { sets: 3, reps: 3, pct: 85 }, circ: 2, dr: 3, dips: "4–5",
  em: "Contrast 2 × 2 @ 88% + circuit, 2 rounds. Tue bursts 1 × 8 · Thu 40-s repeats × 6 · Sun 6 × 3 scored — the last read." });
/* week 14: the test week, spread so no single day carries everything —
   Tuesday the burst decrement, Wednesday the trap bar and bench top
   triples, Thursday the nasal threshold and the 20-minute test, Saturday
   test day with the squat top triple, Sunday no session */
wk(14, { bk: "TEST WEEK", ph: "test", sc: "the top triple, no back-off sets", sets: 0, reps: 3, pct: null, e1: "easy", e2: "t20", rest: 60, sim: 0, t20: "thu",
  sled: 3, nor: [2, 3], spr: 0, sprEasy: 1, light: 1, half: 1, split: 2, testWeek: 1, top: "test", noPP: 1, sunOff: 1, circ: 0, dr: 2, dips: "light", carry: 0, rdl: 0,
  nasal: 1, burstTest: 1, tests: 1, tape: 1, photos: 1, pp: null,
  em: "Light. Tue burst decrement then easy · Wed trap bar and bench top triples · Thu nasal test, then the 20-minute test · Sat 2 Jan TEST DAY — speed and power, then the squat top triple · Sun 3 Jan easy hour, range and flexibility tests, tape, photos." });

export const PREP_ROWS = R;

/* THE EDGE, for a PREP week. On, the week runs every addition its row
   carries: the clusters in week 8; Tuesday's speed, more contacts (depth
   jumps held at 4 × 4) and seven rounds in weeks 11–13; the Thursday
   thirty every week. The sauna is twice a week, Edge or not. Off — two yellow mornings, or
   the switch in settings — the base program. */
export function prepEdge(rx, on) {
  const o = Object.assign({}, rx, { edge: !!on, speed: false, thirty: !!on });
  if (!on) return o;
  if (rx.cluster) Object.assign(o, { ph: "cluster", sc: "5 × (2+2) @ 87–90%", sets: 5, reps: "2+2", pct: 87 });
  if (rx.edgeWin) Object.assign(o, { speed: true, box: [4, 3], bsets: 4, sim: rx.sim ? 7 : rx.sim });
  return o;
}

/* THE BENCH, week by week, from week 1: the same phases as the trap bar —
   slow lowering in weeks 1–3, normal tempo in 4–5, paused in 6–7, fast in
   8 — with the throws behind it through week 10 and inside the contrast
   after. Week 9 is the top triple, then 2 × 2 at 85% of the new working
   max; week 14 the top triple again, no back-off sets. */
const BENCH = {
  1: { ph: "slow", sc: "SLOW LOWERING · 3 × 5 @ 70%", sets: 3, reps: 5, pct: 70 },
  2: { ph: "slow", sc: "SLOW LOWERING · 3 × 5 @ 72%", sets: 3, reps: 5, pct: 72 },
  3: { ph: "slow", sc: "SLOW LOWERING · 4 × 5 @ 72%", sets: 4, reps: 5, pct: 72 },
  4: { ph: "normal", sc: "NORMAL TEMPO · 4 × 5 @ 75%", sets: 4, reps: 5, pct: 75 },
  5: { ph: "normal", sc: "NORMAL TEMPO · 3 × 5 @ 70%", sets: 3, reps: 5, pct: 70 },
  6: { ph: "paused", sc: "PAUSED · 3 × 3 @ 80%", sets: 3, reps: 3, pct: 80 },
  7: { ph: "paused", sc: "PAUSED · 3 × 3 @ 84%", sets: 3, reps: 3, pct: 84 },
  8: { ph: "fast", sc: "FAST · 4 × 2 @ 87%", sets: 4, reps: 2, pct: 87 },
  9: { ph: "top", sc: "TOP TRIPLE, then 2 × 2 @ 85% of the new working max", sets: 2, reps: 2, pct: 85, top: "backoff" },
  10: { ph: "fast", sc: "2 × 3 @ 65% — fast", sets: 2, reps: 3, pct: 65 },
  11: { ph: "contrast", sc: "CONTRAST · 3 rounds · 2 @ 85% + 3 bench throws", sets: 3, reps: 2, pct: 85 },
  12: { ph: "contrast", sc: "CONTRAST · 3 rounds · 2 @ 85% + 3 bench throws", sets: 3, reps: 2, pct: 85 },
  13: { ph: "contrast", sc: "CONTRAST · 3 rounds · 2 @ 85% + 3 bench throws", sets: 3, reps: 2, pct: 85 },
  14: { ph: "top", sc: "the top triple, no back-off sets", sets: 0, reps: 3, pct: null, top: "test" },
};
export const prepBench = (d) => BENCH[d] || null;
/* the bench throw: 3 × 3 behind the press in weeks 1–10, inside the
   contrast after */
export const prepThrow = (d) => (d <= 10 ? [3, 3] : null);
/* the week's bench: the week's own row, as the season builder hands it on
   (P4 again at +2.5%, the Christmas rule), or the calendar's */
export const benchOf = (rx) => (rx.bench !== undefined ? rx.bench : prepBench(rx.d));
/* the bench throw's set-up: the Smith machine's safety stops */
export const BENCH_THROW_CUE = "Smith machine, with its safety stops set so the bar rests on them a couple of centimetres above your chest when you lie under it. Light bar, at your peak-power load from the profile. Lower the bar to the stops, throw it so hard it leaves your hands, catch it with soft elbows, lower it back to the stops. A missed catch lands on the stops, never on you.";
export const BENCH_THROW_NOTE = "No Smith machine with adjustable stops: a 4–6 kg medicine ball thrown off the chest at a wall, 4 × 5.";
export const BENCH_CUE = {
  slow: "SLOW LOWERING — five seconds down to the chest, touch, then drive.",
  normal: "NORMAL TEMPO — down under control, touch, up fast.",
  paused: "PAUSED — the bar dead still on the chest for two seconds, then drive.",
  fast: "FAST — down under control, up as fast as the bar will move.",
  top: "TOP TRIPLE — sets of three going up until one is hard but leaves one or two in you, pins set; × 1.08 is the new working max.",
  contrast: "CONTRAST — 2 reps at 85%, rest 20 seconds, 3 bench throws, rest 2½ minutes. Three rounds.",
};
/* THE PAUSE SQUAT, Wednesday, straight after the trap bar: the week's
   second squat, a percentage of the back-squat working max. A two-second
   pause takes 10–15% off what you can lift, so it runs 65–75% and never
   above 75% (P4 again climbs to the cap); 2 × 3 at 60% in the lighter and
   easy weeks; in the fast block a speed squat, no pause, at 70%; none in
   the top-triple week and the test week. */
export const PSQ_CAP = 75;
const psq = (sets, pct, fast) => ({ sets, reps: 3, pct, fast: fast ? 1 : 0 });
const PSQ = { 1: psq(3, 65), 2: psq(3, 68), 3: psq(3, 70), 4: psq(3, 72), 5: psq(2, 60), 6: psq(3, 72), 7: psq(3, 75), 8: psq(3, 75),
  10: psq(2, 60), 11: psq(3, 70, 1), 12: psq(3, 70, 1), 13: psq(2, 70, 1) };
export const prepPsq = (d) => (PSQ[d] ? Object.assign({}, PSQ[d]) : null);
/* the week's pause squat: the week's own row, as the season builder hands
   it on (P4 again, the comeback, the Christmas rule), or the calendar's */
export const psqOf = (rx) => { const q = rx.psq !== undefined ? rx.psq : prepPsq(rx.d);
  /* THE CUTS, from 14 December (brief 51): the pause squat is out; the fast block's speed squat, power work, stays */
  return q && rx.lean && !q.fast ? null : q; };
export const psqLine = (q) => q.sets + " × " + q.reps + " @ " + q.pct + "%";
/* Saturday's Romanian deadlift: the calendar's sets, six reps each */
export const rdlOf = (rx) => Number(rx.rdl) || 0;
/* the lift's phase on its card, in front of the sets, as the bench's is:
   the trap bar and the squat change how every rep is done by block */
export const LIFT_WORD = { slow: "SLOW LOWERING", normal: "NORMAL TEMPO", paused: "3-SECOND PAUSE", fast: "FAST", easy: "FAST" };
const phased = (rx, sc) => (LIFT_WORD[rx.lift] ? LIFT_WORD[rx.lift] + " · " + sc : sc);

/* side bounds: straight sideways on odd weeks, forward-and-across at 45°
   on even weeks */
export const boundAngle = (w) => (w % 2 === 0 ? "45" : "side");

export const prepRx = (doc) => R[doc] || R[1];
export const prepEmphasis = (doc) => (R[doc] || R[1]).em;
/* even-numbered weeks, not the easy and test weeks: the long sled runs
   become repeat sled starts */
export const prepRepeatSled = (rx) => rx.d % 2 === 0 && !rx.light;
/* the shot-put ball by block: build and heavy 5–6 kg, the fast block 3–5 kg */
const shotBall = (rx) => (rx.d <= 10 ? "5–6 kg" : "3–5 kg");
/* THE TOP TRIPLE, on the lift that runs it: weeks 9 and 14. The heaviest
   clean triple is logged; × 1.08 is the new working max, and week 9's
   back-off sets read off it. Never a true max. */
export const topItem = (name, mk, id) => ({ n: name + " — top triple", s: "sets of three, up to one that's hard but leaves one or two in you · pins set",
  cue: TOP_CUE, id, k: "top", mk });
/* week 9's back-off sets, at 85% of the new working max */
const BACKOFF_SC = "2 × 2 @ 85% of the new working max";

/* the tests each row carries, as one line */
export function prepTests(doc) {
  const rx = prepRx(doc), out = [];
  if (rx.profile) out.push("the load-velocity profiles");
  if (rx.wwCheck) out.push("the working-weight checks");
  if (rx.burstTest) out.push("the burst decrement");
  if (rx.retests || rx.satTests) out.push("the broad jump and the throw");
  if (rx.satTests) out.push("push-ups, chins, plank and Copenhagen");
  if (rx.nasal) out.push("the nasal threshold");
  if (rx.t20) out.push("the 20-minute test");
  if (rx.top) out.push("the top triples");
  if (rx.scored) out.push("the rounds, scored");
  if (rx.tests) out.push("the four range tests and the three flexibility tests");
  if (rx.tape) out.push("tape");
  if (rx.photos) out.push("photos");
  if (rx.bolt) out.push("BOLT");
  if (rx.testWeek) out.push("TEST DAY on Saturday");
  return out;
}

/* ---------- the three flexibility tests ---------- */
export const FLEX_TESTS = [
  { id: "f1", n: "Knee to wall", c: C.oxide, u: "cm", tgt: "12 cm by week 10",
    how: "One foot flat, toes at a mark, knee driven forward to touch the wall without the heel lifting; move the foot back in centimetres until it cannot." },
  { id: "f2", n: "Toe touch", c: C.brass, u: "cm", tgt: "palms flat by week 10",
    how: "Stand, knees straight, fold and reach; measure the gap to the floor, or the distance past the toes." },
  { id: "f3", n: "Seated rotation", c: C.cobalt, u: "degrees", tgt: "60° each way by week 10",
    how: "Sit on the floor, legs straight, stick across the shoulders, rotate the trunk as far as it goes each way; film it from above and read the angle." },
];

/* ---------- the movement session ---------- */
export const MOVE_INTRO = "The second dose. RANGE finds the range with long holds and end-range strength; this moves the whole body through it under control, slowly, so the range becomes range you can use.";
/* Wednesday and Saturday evenings in the accumulation block, Saturday after */
export const moveTonight = (rx, day) => (day === "sat" ? true : day === "wed" ? !!rx.move : false);

export const CARB_TOPUP = "Carb top-up at 17:00 — the fuel app has the number. Only in the accumulation block.";
export const SAUNA_PREP = "Fifteen to twenty minutes, twice a week — Sunday straight after the easy hour, and Thursday evening straight after the easy thirty — never more, and never without the hydration schedule's sauna line. Never straight from the sauna into cold.";

/* ---------- the transition after a fight ---------- */
export const TRANSITION_INTRO = "First, the head check. Then one week after a fight of 9 minutes or less, two after a longer one. The first three days: RANGE and walking. Then easy: base rides, the movement session, calisthenics at half sets, nothing above 70%, no sprints, no rounds. It runs on until the strap says you're back.";
export const TRANSITION_RULES = [
  "First, the head check. If you were stopped or dropped, or have any symptoms after the fight — headache, fogginess, feeling slowed down, dizziness, sensitivity to light or noise — see a doctor before any training, and nothing hard until you're cleared and symptom-free. A medical suspension overrides everything here. A severe or worsening headache, repeated vomiting, confusion or drowsiness is A&E, straight away. The app asks the morning after the fight, and the transition doesn't start until you've answered.",
  "The first three days: RANGE and walking. Nothing else.",
  "Then easy: base rides, the movement session, calisthenics at half sets.",
  "Nothing above 70%, no sprints, no rounds.",
  "It runs on until the strap says you're back: resting heart rate within 3 beats of baseline and HRV within 10% of its average, three mornings running. Then the next fight's plan, or Prep.",
];

/* ================================================================
   THE SEVEN PAGES, in running order
   ================================================================ */
const GETUP = "Lie on your back with a kettlebell pressed up in one hand, that knee bent, the other arm and leg out at 45°. Roll onto the elbow, then the hand; lift the hips, sweep the free leg back to kneeling, windmill upright, stand; reverse every step to the floor. The bell never stops pointing at the ceiling.";
const OUTPUT_RULE = "Every explosive set ends the moment the output drops.";
const CORNER = "THE CORNER MINUTE — two sighs the second the round ends, then nose only, in 3 out 6. Stood up, hands off the knees.";

/* the timer a conditioning row runs */
export function prepEngTimer(key) {
  return (rx) => {
    const e = rx[key];
    if (e === "mod") return { kind: "mod", opt: {}, title: "MODERATE INTERVALS" };
    if (e === "vo2") return { kind: "vo2", opt: { short: rx.nasal && key === "e2" ? 1 : 0 }, title: "4-MINUTE INTERVALS" };
    if (e === "lac") return { kind: "lac", opt: { blocks: 1, reps: 6 }, title: "40-SECOND REPEATS" };
    if (e === "lac2") return { kind: "lac", opt: { blocks: 2, reps: 6 }, title: "40-SECOND REPEATS" };
    if (e === "rz") return { kind: "rz", opt: { sets: 2 }, title: "REPEAT BURSTS" };
    if (e === "rz1") return { kind: "rz", opt: { sets: 1 }, title: "REPEAT BURSTS · ONE SET" };
    if (e === "tempo") return { kind: "tempo", opt: { reps: rx.nasal && key === "e2" ? 9 : 10 }, title: "TEMPO INTERVALS" };
    if (e === "thr") return { kind: "thr", opt: {}, title: "THRESHOLD" };
    if (e === "ergrounds") return { kind: "ergrounds", opt: { rounds: 6, rest: 60, R: 6 }, title: "ROUNDS ON THE ERG" };
    if (e === "t20") return { kind: "z2", opt: { min: 20, label: "20-MIN TEST — MAXIMUM DISTANCE" }, title: "20-MIN TEST" };
    return { kind: "z2", opt: { min: 20, label: "EASY — CONVERSATIONAL" }, title: "EASY" };
  };
}
/* a session's line: from the audit's week the rounds on the erg are on the bike */
const ERG_ROUNDS_BIKE = "6 × 3 minutes on the bike at fight pace — the output you can hold across all six — 60 seconds between";
export const pengLine = (key, rx) => (rx.au && rx[key] === "ergrounds" ? ERG_ROUNDS_BIKE : (PENG[rx[key]] || PENG.easy).d);
/* and its words on the card: the entries that no longer name the SkiErg */
const pengLib = (key, rx) => (!rx.au ? null : rx[key] === "ergrounds" ? ERG_ROUNDS_LIB : rx[key] === "t20" ? T20_LIB : null);
const ONE_MACHINE = (rx) => (rx.au ? "The bike, all preparation, so the numbers compare." : "Bike or SkiErg — one of them, all preparation, so the numbers compare.");
const engMin = (key) => (rx) => (rx[key] === "easy" ? 20 : rx[key] === "t20" ? 25 : rx[key] === "ergrounds" || rx[key] === "lac2" ? 28 : 24);
const engName = (key) => (rx) => (PENG[rx[key]] || PENG.easy).n;

/* the week's circuits, dips and carries */
const PREP_MON_PAIR = dipsAndRows({ L: "D", pfx: "p", rounds: (rx) => rx.dr, dips: (rx) => rx.dips,
  why: "Weighted dips are one of the best builders of chest and triceps there is, and the pressing strength carries straight to the bench; the rows balance them, pulling the shoulder back where punching pulls it forward. Strength rises with how often a lift is trained, and size with the hard sets a muscle gets a week: Monday adds both." });
const PREP_MON_ARMS = armsCircuit({ L: "M", pfx: "p", rounds: (rx) => rx.circ, lean: (rx) => !!rx.lean,
  why: "Circuits build the same muscle as straight sets in far less time, and they train shoulders and arms that keep working when they're tired — a non-stop puncher's sixth round." });
const PREP_MON = { pair: PREP_MON_PAIR, arms: PREP_MON_ARMS };
const PREP_BRACE = theBrace({ L: "F", pfx: "p", rounds: (rx) => rx.circ, copen: (rx) => Math.min(rx.circ, 2),
  why: "Body-shot toughness comes down to the brace firing on time, the muscle wall that takes the shot, and the nerves. The drops train the timing and settle the nerves a little at a time; the ab wheel, the Pallof press, the Copenhagen plank and the carries build the wall. Being hit to the body for real is your coach's, when sparring starts." });
const PREP_SHOULDERS = shouldersCircuit({ L: "I", pfx: "p", rounds: (rx) => rx.circ, hide: (rx) => !!rx.lean,
  why: "Your shoulders, traps and arms come first for the look, and a shoulder that keeps working tired is a guard that stays up in round six." });
/* THE CUTS, from 14 December (brief 51): Thursday's circuit is the trap
   bar shrugs alone, the circuit's rounds as sets; the lateral raises are
   Monday's, the arms Monday's and Tuesday's */
const PREP_SHRUGS = { L: "I", n: "Trap Bar Shrug", since: "2026-12-14", m: (rx) => Math.max(1, Math.round(circuitSecs([{ s: 35 }], rx.circ || 0, 0, 90) / 60)),
  hide: (rx) => !rx.lean || !rx.circ, rest: "Rest 90 s", rt: 90, rxLine: (rx) => rx.circ + " × 10–12 · a second's hold at the top",
  items: (rx) => [{ n: "Trap bar shrug", s: rx.circ + " × 10–12 · a second's hold at the top", cue: "Stand inside the trap bar, arms straight. Shrug straight up towards your ears, hold for a second, then lower to a full stretch. Never roll the shoulders.", id: "p_tbshrug", k: "wr", sets: rx.circ, reps: "10–12" }],
  w: "Leave two reps in you. When every set reaches 12, go up next time.",
  why: "The traps, for the look, heavy on the trap bar. The lateral raises are in Monday's arms circuit." };
const PREP_FARMER = carryBlock({ L: "M", pfx: "p", kind: "farmer", runs: (rx) => rx.carry,
  why: "Grip, forearms and traps for the look, and a trunk that stays stiff under load. Last, so the grip is fresh for the chins." });
const PREP_BEARHUG = carryBlock({ L: "H", pfx: "p", kind: "bear", runs: (rx) => (rx.testWeek ? 0 : rx.carry),
  why: "The clinch against a heavier man, and breathing behind a brace when one lands." });
/* the lateral raises in the trap bar's rest: one set after each work set,
   then sit — not when the rest is part of the method (clusters, the top
   triple, contrast, test week) */
export const latsInRest = (rx) => ["slow", "normal", "paused", "fast", "easy"].indexOf(rx.lift || rx.ph) >= 0;
/* PREP's lighter week re-checks the working weights, as the camp's easy week does */
const wwItem = (lift, mk, id) => ({ n: "Working-weight check — " + lift, s: "a set of 3, two in reserve", cue: WW_CHECK_CUE, id, k: "out", u: "kg", max: mk, est: 1.08 });
const WW_WHY = "Coming back, strength climbs faster than the bar-speed steps can follow, so the lighter week checks the working weights the same way as the fresh start: a set of 3 that's hard but leaves two in you, × 1.08. The week's sets read off the new number straight away.";

export const PS = {
  /* ---------------- MONDAY ---------------- */
  mon: { n: "MONDAY", t: "Upper strength — weighted dips and ring rows, the arms circuit, the base, hands, band deceleration catch", ac: C.moss, free: 0, box: 1,
    m: (rx) => 4 + PREP_MON.pair.m(rx) + (PREP_MON.arms.hide(rx) ? 0 : PREP_MON.arms.m(rx)) + rx.base + 6,
    intro: "The low day for your legs and your engine, and the second heavy day for your upper body. The dips and the rows first, while you're fresh; then the arms circuit; then the base, easy, the floor that lets Tuesday and Thursday be as hard as they are.", b: [
    { L: "Y", n: "The Pre-Camp Check", m: 0, hide: (rx) => !rx.preCamp, rxLine: () => "this week — bloods and blood pressure",
      items: [{ n: "Pre-camp check", s: "full blood count, lipids, liver and kidneys · blood pressure", cue: "A blood test — full blood count, lipids, liver and kidneys — and a blood-pressure reading. Book it with your GP or a private clinic and tick it off when it's done. A resting ECG once a year.", id: "p_precamp", k: "chk" }],
      why: "Standing rule 5: before every camp, in the week before the camp's first Monday." },
    { L: "W", n: "Warm-up", m: 4, p: "P_MONWU", rxLine: () => "4 min · bands, the ring support hold, dips at bodyweight" },
    PREP_MON_PAIR,
    PREP_MON_ARMS,
    { L: "A", n: "Base — easy, nose only", m: (rx) => rx.base, star: 1, eng: 1, engKey: "base", baseTrend: "p_base_out",
      timer: (rx) => ({ kind: "z2", opt: { min: rx.base, label: "EASY — NOSE ONLY · 65–75% OF PEAK" }, title: "BASE" }),
      rxLine: (rx) => rx.base + " min at 65–75% of peak",
      items: (rx) => [{ n: "Average heart rate", s: "65–75% of peak, no higher", cue: (rx.au ? "Bike, or a run" : "Bike, SkiErg or a run") + ", once the legs and ankles are used to it. Nose the whole way — a sentence you cannot hold means slow down.", id: "c_base", k: "out", u: "bpm" },
        { n: "Output at that heart rate", s: "the number that should climb", cue: "A higher output at the same heart rate is the base getting deeper. That is the whole point of it.", id: "p_base_out", k: "out", u: "output" }],
      why: "Roughly three-quarters of a 6 × 3 is aerobic. Forty minutes, easy, after the upper-body work. Boring on purpose.", tr: 2 },
    { L: "C", n: "Hands", m: 4, p: "HANDS",
      items: [{ n: "Hands", s: "knuckle hold 3 × 20 s · band wrist extension 2 × 15", cue: "On your fists on a mat, the wrist dead straight; then forearm on the knee, palm down, lifting the knuckles toward you.", id: "hands2", k: "wr", sets: 3, reps: 20 }] },
    { L: "K", n: "Band Deceleration Catch", m: 2, rxLine: () => "2 × 8 per arm",
      items: [{ n: "Band deceleration catch", s: "2 × 8 per arm", cue: "A light band anchored behind you at shoulder height, the end in your hand, in your stance. Punch the arm out fast; the band snatches it back — brake it hard and stop it dead in the last third of the return. Fast out, hard stop.", id: "p_decel", k: "chk" }],
      why: "Every punch you throw has to be braked and brought home by these muscles, and this is the only exercise that trains them to do it." }] },

  /* ---------------- TUESDAY ---------------- */
  tue: { n: "TUESDAY", t: "Power + Engine 1 — the jump check, jumps, pistols, the interval session, the settle, THE BRACE, the Achilles hold", m: 60, ac: C.cobalt, box: 1,
    intro: "Fresh legs, so the power dose goes first. Then the week's first hard conditioning session, then THE BRACE, because the trunk is what turns leg drive into hand speed and takes the shots to the body.", b: [
    { L: "A", n: "Warm-up", m: 7, p: "P_WU", rxLine: () => "7 min · bike, bands, squats, push-ups, hips, pogos" },
    { L: "J", n: "The Jump Check", m: 1, jumpCheck: 1, rxLine: () => "3 broad jumps — the best distance",
      items: [{ n: "Jump check — three broad jumps", s: "3 jumps · log the best distance", cue: "Lay a tape measure along the floor, its end on a line and a plate on each end. Toes behind the line, swing your arms, jump as far forward as you can and land on both feet, dead still. Read the tape at the back of the heel nearer the line — fall back or step and it doesn't count. Walk back, reset, go again. Log the best, in centimetres.", id: "p_jumpbj", k: "out", u: "best distance (cm)" }],
      why: "It reads tired legs and a tired nervous system, which the strap can't." },
    { L: "B", n: "Power dose — jumps", m: 8, star: 1, hard: 1, rest: "Rest 90 s", rt: 90,
      rxLine: (rx) => "broad jumps 3 × 2 · box jumps " + rx.box[0] + " × " + rx.box[1] + (rx.d >= 11 ? " · shuttle bursts × 6" : ""),
      items: (rx) => [{ n: "Broad jump", s: "3 × 2", cue: "Two-foot jump forward for distance, stick the landing dead still.", id: "p_broad", k: "chk" },
        { n: "Box jump", s: rx.box[0] + " × " + rx.box[1], cue: "The box chosen by the landing: you land on it in a quarter squat. Quick dip, jump as high as you can, land soft, step down.", id: "boxjump", k: "chk" }]
        .concat(rx.d >= 11 ? [{ n: "Shuttle bursts", s: "6 × 5 m out and back · 20 s between", cue: "Six times five metres out and back, a hard push-off at each turn, twenty seconds between. Three minutes.", id: "p_shuttle", k: "chk" }] : []),
      w: OUTPUT_RULE,
      why: "Explosiveness responds to how often the nervous system is asked, not how much." },
    { L: "Q", n: "Speed — flying twenties", m: 8, star: 1, hard: 1, edge: 1, rest: "Rest 2:30", rt: 150, hide: (rx) => !rx.speed,
      rxLine: () => "build-ups at 75% and 90%, then 3 × 20 m flat out",
      items: [{ n: "Build-up 20 m", s: "one at 75%, one at 90%", cue: "Never skipped. The build-ups are what make the speed safe.", id: "p_speed_bu", k: "chk" },
        { n: "Flying sprint 20 m", s: "3 × 20 m · rest 2½ min", cue: "After the shuttles: three flying 20-metre sprints, absolutely flat out. Curved treadmill or outdoors.", id: "p_speed_tue", k: "chk" }],
      w: "A hamstring twinge on the build-ups ends the speed for the day. The Nordics never miss.",
      why: "THE EDGE. Twice a week is what sprinters do, and it's the best hamstring insurance there is — provided the build-ups never miss." },
    { L: "C", n: "The Pistol Line", m: 5, cal: "pistol", rest: "Rest 60 s", rt: 60, rxLine: () => "2 × 5 per leg at your level",
      items: (rx) => [{ n: "The pistol line — at your level", s: (rx.half ? 1 : 2) + " × 5 per leg", cue: "Box pistol to start: stand on one leg in front of a box, the other straight out in front, sit to the box under control and stand without the free foot touching.", id: "pistol", k: "wr", sets: rx.half ? 1 : 2, reps: 5 }],
      why: "Two sets, never to failure: control, not load. The pivot foot learning to own the body." },
    { L: "K", n: "Spanish Squat Hold", m: 3, p: "SPAN", rest: "Rest 30 s", rt: 30, rxLine: () => "3 × 30 seconds",
      items: [{ n: "Spanish squat hold", s: "3 × 30 seconds · rest 30 s", cue: "As Thursday: a thick band around the back of both knees, anchored to the rack in front of you at knee height; lean back into it so the shins stay vertical, sit to a half squat, hold dead still.", id: "p_spanish_tue", k: "wr", sets: 3, reps: 30 }],
      why: "The tendon block runs twice a week now, because the jumps do." },
    { L: "X", n: "Burst Decrement Test", m: (rx) => (rx.retests ? 12 : 6), hide: (rx) => !rx.burstTest, star: 1,
      timer: () => ({ kind: "bursttest", title: "BURST DECREMENT" }), rxLine: () => "10 bursts of 6 s — the tenth against the first",
      items: (rx) => [{ n: "First burst", s: "write it down", id: "p_burst1", k: "out", u: "output" },
        { n: "Tenth burst", s: "the tenth against the first", id: "p_burst10", k: "out", u: "output" }]
        /* weeks 5 and 10: the retests — burst decrement, broad jump, throw, BOLT */
        .concat(rx.retests ? [{ n: "Broad jump", s: "best of three", cue: "Two-foot jump forward for distance, stick the landing dead still. Three attempts, best one counts.", id: "p_rt_jump", k: "out", u: "metres" },
          { n: "Rotational throw", s: "best of three per side", cue: "Medicine ball at the shoulder, side-on to the wall, drive off the back hip. Three per side, best distance.", id: "p_rt_throw", k: "out", u: "metres" },
          { n: "BOLT", s: "time to the first clear urge", cue: "Breathe normally, then breathe out normally, pinch your nose, and time how long until you feel the first clear urge to breathe.", id: "p_rt_bolt", k: "out", u: "seconds" }] : []),
      why: "The decrement halving over the preparation is the flurry holding up." },
    { L: "D", n: (rx) => engName("e1")(rx), m: engMin("e1"), star: 1, hard: 1, eng: 1, engKey: "e1",
      timer: prepEngTimer("e1"), rxLine: (rx) => pengLine("e1", rx), engLine: (rx) => pengLine("e1", rx), libAs: (rx) => pengLib("e1", rx),
      items: (rx) => [{ n: "Output", s: "write it down", id: "p_e1", k: "out", u: "output / peak HR", erg: sessionBoxes(rx.e1), fields: engHR(rx.e1) }],
      rules: (rx) => ((PENG[rx.e1] || {}).rule ? [(PENG[rx.e1] || {}).rule] : null),
      why: ONE_MACHINE, tr: 1 },
    { L: "E", n: "The 60-Second Settle", m: 1, settle: 1, timer: () => ({ kind: "settle", title: "THE SETTLE" }),
      rxLine: () => "60 seconds — log the seconds to land",
      items: [{ n: "Seconds to land on the breath", s: "write it down", cue: "Stay on the bike. Eyes closed, heart pounding, find the breath at the nostrils and stay on it.", id: "settle", k: "out", u: "seconds", recov: 1, fields: SETTLE_FIELDS }],
      why: "The corner between rounds, trained, for nothing, twice a week." },
    PREP_BRACE,
    { L: "G", n: "Seated Calf Raise + Achilles Hold", m: 5, p: "CALF", rest: "Rest 60 s", rt: 60,
      items: [{ n: "Seated calf raise", s: "3 × 12", cue: "Up on the balls of the feet, pause, down slow, twelve times. The knee-bent position trains the muscle that keeps you on your toes in round six.", id: "soleus", k: "wr", sets: 3, reps: 12 },
        { n: "Achilles hold — STANDING", s: "one × 45 seconds", cue: "On the edge of a step, a dumbbell in each hand or a bar on your back, as heavy as you can hold dead still. Rise to the top and hold, knees straight.", id: "achilles", k: "wr", sets: 1, reps: 45 }],
      why: "The Achilles takes every sprint and every landing on a straight knee. Forty-five seconds a week is the insurance." }] },

  /* ---------------- WEDNESDAY ---------------- */
  wed: { n: "WEDNESDAY", t: "Strength — sled, drive and punch-position holds, the trap bar in its phase, the pause squat, the bench press and bench throws, chins and the muscle-up line, Nordics, neck holds, the farmer's carry", m: 60, ac: C.oxide, box: 1,
    /* from THE CUTS: the pause squat out, the fast block's speed squat named */
    tl: (rx) => (psqOf(rx) ? "Strength — sled, drive and punch-position holds, the trap bar in its phase, the speed squat, the bench press and bench throws, chins and the muscle-up line, Nordics, neck holds, the farmer's carry"
      : "Strength — sled, drive and punch-position holds, the trap bar in its phase, the bench press and bench throws, chins and the muscle-up line, Nordics, neck holds, the farmer's carry"),
    intro: "The heavy morning, and the lift changes its shape by block. Every rep moves with intent; the watch says how fast, and the set ends at the velocity threshold. Then the week's second squat, lighter, with a pause.", b: [
    { L: "A", n: "Warm-up", m: 6, p: "P_WUW", rxLine: () => "6 min · then trap bar warm-up sets: bar × 5 · 50% × 3 · 70% × 2" },
    { L: "B", n: (rx) => (prepRepeatSled(rx) ? "Repeat Sled Starts" : "Heavy Sled Sprints"), m: 12, star: 1, hard: 1,
      rest: (rx) => (prepRepeatSled(rx) ? "Rest 0:30" : "Rest 2:30"), rt: (rx) => (prepRepeatSled(rx) ? 30 : 150),
      rxLine: (rx) => (prepRepeatSled(rx) ? "6 × 10 m" : rx.sled + " × 20 m"),
      items: (rx) => [prepRepeatSled(rx)
        ? { n: "Repeat sled start 10 m", s: "6 × 10 m @ 40–60% of bodyweight", cue: "Six heavy runs of ten metres with thirty seconds' rest. Same load as the long runs; lean in at about 45° and drive the ground backward through the whole foot.", id: "sled_rep", k: "out", u: "load (kg) · time (s)", fields: SLED_FIELDS, bwp: [40, 60], bwl: "on the sled" }
        : { n: "Heavy sled sprint 20 m", s: rx.sled + " × 20 m @ 40–60% of bodyweight", cue: "Lean in at about 45° and sprint 20 metres driving the ground backward through the whole foot; 5–7 seconds a run. Faster, add weight; slower, take some off.", id: "sled", k: "out", u: "load (kg) · time (s)", fields: SLED_FIELDS, bwp: [40, 60], bwl: "on the sled" }],
      why: "Horizontal force — the push that starts a punch and closes distance — with no soreness and nothing on your spine. First, while the nervous system is freshest." },
    { L: "K", n: "Drive Holds + Punch-Position Holds", m: 4, hard: 1, rest: "Rest 30 s", rt: 30, rxLine: () => "3 rounds",
      timer: () => ({ kind: "drivepunch", opt: { rounds: 3 }, title: "DRIVE + PUNCH HOLDS" }),
      items: [{ n: "Drive hold", s: "3 × 10 seconds", cue: "Load the sled so it won't move — or use a wall — and from your boxing stance drive into it as hard as you can, through the rear leg, the trunk braced, breathing out.", id: "p_drivehold", k: "chk" },
        { n: "Punch-position hold", s: "3 × 4 seconds each hand", cue: "While the legs recover: in your stance, a wrapped fist against a padded wall or a Smith-machine bar locked at shoulder height, the arm just short of straight and the wrist dead straight, and punch into it as hard as you can without anything moving. Thirty seconds, and the next round.", id: "p_punchhold", k: "chk" }],
      why: "The drive hold is the clinch against a heavier man; the punch hold is strength in the exact position your fist is in when it lands — isometric strength builds mainly at the angle you train it, so it's trained at that angle." },
    { L: "P", n: "Load-Velocity Profile — Trap Bar", m: 10, hide: (rx) => !rx.profile, star: 1, profile: "tbdl",
      rxLine: () => "five loads × 2 reps, fast, the watch recording",
      items: [{ n: "Trap bar at five loads", s: "50 · 60 · 70 · 80 · 85% — two reps each", cue: "Two reps at each load, as fast as the bar will move, the watch recording the mean speed. The line it draws replaces the typical numbers for the whole preparation.", id: "p_prof_tb", k: "chk" },
        { n: "Trap bar jump at four loads", s: "10 · 20 · 30 · 40% of the trap bar — two reps each", cue: "Two jumps at each load, the watch recording the mean speed. Power is load times speed: the load with the highest number is the one you jump with until the next profile.", id: "p_prof_tj", k: "chk" }],
      why: "A percentage is a guess about today from a number measured weeks ago; a velocity is a measurement of today." },
    { L: "V", n: "Working-Weight Check — Trap Bar", m: 8, star: 1, hide: (rx) => !rx.wwCheck, rxLine: () => "a set of 3, hard with two in you — then the working sets",
      items: [wwItem("trap bar", "tbdl", "p_ww_tb")], why: WW_WHY },
    { L: "C", n: "Trap Bar Deadlift", m: 12, star: 1, hard: 1, mainLift: "tbdl", vel: "tbdl", phase: 1, alsoLib: (rx) => (latsInRest(rx) ? "Lateral raise" : null),
      pres: (rx) => ({ sc: rx.sc, pct: rx.pct }),
      rest: (rx) => (rx.lift === "contrast" || rx.lift === "cluster" ? "Rest 3:00" : latsInRest(rx) ? "Rest 2:30 · lateral raises × 15 in it, then sit" : "Rest 2:30"), rt: (rx) => (rx.lift === "contrast" || rx.lift === "cluster" ? 180 : 150),
      timer: (rx) => (rx.lift === "cluster" ? clusterTimer(rx.sets, "87–90%", "TRAP BAR") : null),
      rxLine: (rx) => rx.sc,
      items: (rx) => (rx.top ? [topItem("Trap bar deadlift", "tbdl", "tbdl_top")] : [])
        .concat(rx.top === "test" ? [] : [{ n: "Trap bar deadlift", s: rx.top ? BACKOFF_SC : phased(rx, rx.sc), cue: PREP_PHASE_CUE[rx.lift] + " Stand inside the bar, grip the handles, flat back, drive the floor away. Nothing passes over your body and a rep you are not sure of goes down, not up.", id: "tbdl", k: "wr", mk: "tbdl", pct: rx.pct, sets: rx.sets, reps: rx.reps }]),
      w: (rx) => PREP_PHASE_CUE[rx.lift],
      why: (rx) => PREP_PHASE_WHY[rx.lift], tr: 1 },
    { L: "Q", n: (rx) => (psqOf(rx) && psqOf(rx).fast ? "Speed Squat" : "Pause Squat"), m: (rx) => (psqOf(rx) && psqOf(rx).sets >= 3 ? 7 : 5), hard: 1, mainLift: "squat",
      hide: (rx) => !psqOf(rx),
      pres: (rx) => ({ sc: psqLine(psqOf(rx)), pct: psqOf(rx).pct }),
      rest: "Rest 2:00", rt: 120, rxLine: (rx) => psqLine(psqOf(rx)),
      items: (rx) => { const q = psqOf(rx);
        return [{ n: q.fast ? "Speed squat" : "Pause squat", s: (q.fast ? "FAST · " : "2-SECOND PAUSE · ") + psqLine(q),
          cue: (q.fast ? "No pause: down under control, up as fast as you can move it; the set ends the moment the bar slows." : "Sit to just below parallel and stop dead for two full seconds — tight, never resting on the pins — then drive up hard.") + " Warm-up sets first: bar × 5, 50% × 3. Pins set just below your lowest position.",
          id: "pausesq", k: "wr", mk: "squat", pct: q.pct, sets: q.sets, reps: q.reps }]; },
      w: (rx) => (psqOf(rx).fast ? "Pins set. Every rep as fast as you can move it." : "Pins set. A percentage of your back-squat working max — and a two-second pause takes 10–15% off what you can lift, so a paused triple at 75% is a hard triple. It never goes above 75%."),
      why: "The week's second squat. Saturday's comes after the sprints and the jumps; this one is lighter and on its own, so your legs get two squat days a week and keep getting stronger. The pause takes the bounce out: the drive starts from a dead stop.", tr: 1 },
    { L: "U", n: "Working-Weight Check — Bench Press", m: 8, star: 1, hide: (rx) => !rx.wwCheck, rxLine: () => "a set of 3, hard with two in you — then the working sets",
      items: [wwItem("bench press", "bench", "p_ww_bench")], why: WW_WHY },
    { L: "L", n: "Bench Press", m: (rx) => (benchOf(rx) && benchOf(rx).ph === "contrast" ? 10 : 8), star: 1, hard: 1, mainLift: "bench", vel: "bench",
      hide: (rx) => !benchOf(rx),
      pres: (rx) => ({ sc: benchOf(rx).sc, pct: benchOf(rx).pct }),
      rest: "Rest 2:30", rt: 150,
      timer: (rx) => (benchOf(rx).ph === "contrast" ? { kind: "contrast", opt: { rounds: benchOf(rx).sets, rest: 150, items: ["BENCH PRESS — 2 @ " + benchOf(rx).pct + "%", "BENCH THROW ×3"] }, title: "BENCH CONTRAST" } : null),
      rxLine: (rx) => benchOf(rx).sc,
      items: (rx) => { const bp = benchOf(rx);
        return (bp.top ? [topItem("Bench press", "bench", "bench_top")] : [])
          .concat(bp.top === "test" ? [] : [{ n: "Bench press", s: bp.top ? BACKOFF_SC : bp.sc, cue: BENCH_CUE[bp.ph] + " Warm-up sets: bar × 10, 40% × 5, 60% × 3, 75% × 2. Pins at chest height, no collars — you're alone.", id: "bench", k: "wr", mk: "bench", pct: bp.pct, sets: bp.sets, reps: bp.reps }])
          .concat(bp.ph === "contrast" ? [{ n: "Bench throw", s: "3 after each pair · rest 20 s before", cue: BENCH_THROW_CUE, id: "throw", k: "wr", mk: "bench", pct: rx.btPct, sets: bp.sets, reps: 3 }] : []); },
      w: "A grinding rep ends the set.",
      why: "Your main upper-body lift, from week 1, in the same phases as the trap bar: slow lowering, then normal tempo, paused, fast, contrast. You don't test a lift you don't train." },
    { L: "D", n: "Bench Throw (Smith)", m: 4, star: 1, hard: 1, rest: "Rest 90 s", rt: 90, hide: (rx) => !prepThrow(rx.d), spd: (rx) => !!rx.au, spdLine: SPLEEFT_FAST,
      rxLine: (rx) => prepThrow(rx.d).join(" × ") + " @ your peak-power load",
      items: (rx) => [{ n: "Bench throw", s: prepThrow(rx.d).join(" × "), cue: BENCH_THROW_CUE, id: "throw", k: "wr", mk: "bench", pct: rx.btPct, sets: prepThrow(rx.d)[0], reps: 3 }],
      note: BENCH_THROW_NOTE,
      w: (rx) => (rx.au ? OUTPUT_RULE + " " + SPLEEFT_FAST : OUTPUT_RULE), why: "The punch-speed lift, straight after the press." },
    { L: "F", n: "Weighted Chin-Up + The Muscle-Up Line", m: 8, cal: "muscleup", rest: "Rest 90 s", rt: 90,
      rxLine: () => "3 × 5, then 2 sets of the muscle-up line",
      items: (rx) => [{ n: "Weighted chin-up", s: (rx.half ? 2 : 3) + " × 5", cue: "Palms away, weight on a belt or a dumbbell between the feet, from a dead hang, chin over the bar, lower under control.", id: "chin", k: "wr", sets: rx.half ? 2 : 3, reps: 5 },
        { n: "The muscle-up line — at your level", s: (rx.half ? 1 : 2) + " sets", cue: "Chest-to-bar pull-ups at the first level, explosive, the bar touching the chest, climbing through negatives to the strict muscle-up.", id: "muscleup", k: "wr", sets: rx.half ? 1 : 2, reps: "at your level" }],
      why: "Pulling strength protects the shoulders that throw; the muscle-up is pulling power, the quality that snaps a hand back." },
    { L: "G", n: "Nordic Curls", m: 6, hard: 1, rest: "Rest 2:00", rt: 120, painIf: (rx) => !!rx.nordicPF,
      rxLine: (rx) => rx.nor[0] + " × " + rx.nor[1] + (rx.nordicPF ? " · only if pain-free" : ""),
      items: (rx) => [{ n: "Nordic curl", s: rx.nor[0] + " × " + rx.nor[1] + (rx.nordicPF ? " · only if pain-free" : ""), cue: "Heels anchored, body straight from knees to head, lower forward as slowly as you can, catch yourself with your hands, push back up. Stop the set the moment the lower back rounds.", id: "nordic", k: "wr", sets: rx.nor[0], reps: rx.nor[1] }],
      w: (rx) => (rx.nordicPF ? "Hamstring at 3 or more on Sunday's check: the Nordics only if they're pain-free." : "Stop the set the moment the lower back rounds."),
      why: (rx) => (rx.ramp ? "Easing back in, the Nordics ramp 2 × 3, 2 × 4, 3 × 4, then the calendar's. " : "") + "A hamstring on a Saturday sprint is the second-commonest way a preparation ends. Wednesday, so the soreness is gone before Saturday." },
    { L: "H", n: "Neck — holds only", m: 5, p: "P_NECK",
      items: [{ n: "Four-direction holds", s: "3 × 10 s each direction", cue: "Press your palm hard against your forehead and push your head into it; the head never moves. Then the back of the head, then each side.", id: "p_neck_wed", k: "chk" }],
      why: "The first of the week's two neck doses; Thursday has the full block. The cheapest insurance there is." },
    PREP_FARMER] },

  /* ---------------- THURSDAY ---------------- */
  thu: { n: "THURSDAY", t: "Throws + Engine 2 — throws and landmine, split squat, the Spanish hold, the second session, neck, hands, band catch, the shoulders circuit", m: 68, ac: C.brass, box: 1,
    tl: "Throws + Engine 2 — throws and landmine, split squat, the Spanish hold, the second session, neck, hands, band catch, the trap bar shrugs",
    intro: "The third power dose, then the only loaded single-leg lift, the tendon hold, and the second conditioning session — always a different quality from Tuesday's.", b: [
    { L: "A", n: "Warm-up", m: 8, p: "P_WU", rxLine: () => "8 min · Tuesday's warm-up, then three easy throws of each at half effort",
      items: [{ n: "Three easy throws of each", s: "at half effort", cue: "A maximal rotational throw is the one movement in the morning nothing in the warm-up has rehearsed.", id: "p_easythrows", k: "chk" }] },
    { L: "B", n: "Power dose — throws + landmine", m: 8, star: 1, hard: 1, rest: "45 s between sets", rt: 45,
      rxLine: (rx) => "shot-put 2 × 3 per side @ " + shotBall(rx) + " · landmine punch 2 × 5 per side",
      items: (rx) => [{ n: "Rotational shot-put", s: "2 × 3 per side @ " + shotBall(rx), cue: "Medicine ball " + shotBall(rx) + " at the shoulder, side-on to the wall, drive off the back hip; flat and hard, like the punch.", id: "p_shot", k: "chk" },
        { n: "Landmine punch", s: "2 × 5 per side", cue: "One end of a barbell in a corner, the other at your shoulder, in your stance; step in off the rear foot and punch it up and away on the same movement, never a press — the drive that closes distance and the punch that lands, as one.", id: "lmpunch", k: "wr", sets: 2, reps: "5/side" }],
      w: "Bar speed is the metric; add weight only when it still snaps." },
    { L: "C", n: "Split Squat, Rear Foot Elevated", m: 7, p: "SPLIT", rest: "Rest 60 s", rt: 60,
      rxLine: (rx) => rx.split + " × 6–8 each leg",
      items: (rx) => [{ n: "Rear-foot-elevated split squat", s: rx.split + " × 6–8 each leg", cue: "Back foot up on a bench behind you, front shin near vertical, a dumbbell in each hand; sink until the back knee nearly touches, drive up through the front heel. Weak side first, and the same weight on both legs.", id: "rfess", k: "wr", sets: rx.split, reps: "6–8" }],
      why: "The rear-leg drive and the pivot are one foot; this is where the weak side gets found and fixed." },
    { L: "D", n: "Spanish Squat Hold", m: 3, p: "SPAN", rest: "Rest 30 s", rt: 30, rxLine: () => "3 × 30 seconds",
      items: [{ n: "Spanish squat hold", s: "3 × 30 seconds · rest 30 s", cue: "A thick band around the back of both knees, anchored to the rack in front of you at knee height; lean back into it so the shins stay vertical, sit to a half squat, hold dead still.", id: "spanish", k: "wr", sets: 3, reps: 30 }],
      why: "The patellar tendon, which takes every depth jump and box landing in this camp." },
    { L: "J", n: "Achilles Hold", m: 2, p: "CALF", rxLine: () => "one 45-second standing hold",
      items: [{ n: "Achilles hold — STANDING", s: "one × 45 seconds", cue: "As Tuesday's calf block, hold only: on the edge of a step, as heavy as you can hold dead still, rise to the top and hold, knees straight.", id: "p_achilles_thu", k: "wr", sets: 1, reps: 45 }],
      why: "Twice a week, because the contacts are up." },
    { L: "X", n: "Nasal Threshold Test", m: 8, hide: (rx) => !rx.nasal, star: 1,
      timer: () => ({ kind: "nasal", title: "NASAL THRESHOLD" }), rxLine: () => "8 min nose only, the pace up every 2 minutes",
      items: [{ n: "Pace at the moment the mouth opened", s: "write it down", id: "p_nasal", k: "out", u: "pace", fields: PACE_FIELDS },
        { n: "The honest half", s: "did it open because it had to", id: "p_nasal_h", k: "out", u: "had to / caved", fields: HONEST_FIELDS }],
      why: (rx) => (rx.e2 === "t20" ? "Week 14: the nasal threshold test, then the 20-minute test instead of the session." : "Then the session that follows runs one round short.") },
    { L: "E", n: (rx) => engName("e2")(rx), m: engMin("e2"), star: 1, hard: 1, eng: 1, engKey: "e2",
      timer: prepEngTimer("e2"), rxLine: (rx) => pengLine("e2", rx), engLine: (rx) => pengLine("e2", rx), libAs: (rx) => pengLib("e2", rx),
      items: (rx) => (rx.e2 === "t20"
        ? [{ n: "Distance", s: "the engine's ceiling", id: "bike20", k: "out", u: "distance (m)" },
          { n: "Peak heart rate", s: "the highest you saw — it sets your heart-rate zones", id: "bike20hr", k: "out", u: "bpm" }]
        : rx.e2 === "ergrounds"
          ? [{ n: "Round 1 output", s: "write it down", id: "p_erg_rd1", k: "out", u: "output" },
            { n: "Round 6 output", s: "write it down", id: "p_erg_rd6", k: "out", u: "output" }]
          : [{ n: "Output", s: "write it down", id: "p_e2", k: "out", u: "output / peak HR", erg: sessionBoxes(rx.e2), fields: engHR(rx.e2) }]),
      rules: (rx) => ((PENG[rx.e2] || {}).rule ? [(PENG[rx.e2] || {}).rule] : null),
      why: (rx) => (rx.e2 === "t20" ? "Test week: the 20-minute test sets the heart-rate zones every easy session in the camp is paced from." : "Always a different quality from Tuesday's."), tr: 1 },
    { L: "F", n: "The 60-Second Settle", m: 1, settle: 1, timer: () => ({ kind: "settle", title: "THE SETTLE" }),
      rxLine: () => "60 seconds — log the seconds to land",
      items: [{ n: "Seconds to land on the breath", s: "write it down", cue: "Stay on the bike. Eyes closed, heart pounding, find the breath at the nostrils.", id: "settle2", k: "out", u: "seconds", recov: 1, fields: SETTLE_FIELDS }] },
    { L: "G", n: "Neck", m: 8, p: "P_NECK", rxLine: () => "holds · rapid tense 4 × 6 · perturbation",
      items: [{ n: "The full neck block", s: "holds 3 × 10 s · rapid tense 4 × 6 per direction · perturbation 2 × 20 s", id: "p_neck_thu", k: "chk" }] },
    { L: "H", n: "Hands", m: 4, p: "HANDS",
      items: [{ n: "Hands", s: "knuckle hold 3 × 20 s · band wrist extension 2 × 15", cue: "On your fists on a mat, the wrist dead straight; then forearm on the knee, palm down, lifting the knuckles toward you.", id: "hands_thu", k: "wr", sets: 3, reps: 20 }] },
    { L: "K", n: "Band Deceleration Catch", m: 2, rxLine: () => "2 × 8 per arm",
      items: [{ n: "Band deceleration catch", s: "2 × 8 per arm", cue: "As Monday: a light band anchored behind you at shoulder height, the end in your hand, in your stance. Punch the arm out fast; the band snatches it back — brake it hard and stop it dead in the last third of the return.", id: "p_decel_thu", k: "chk" }],
      why: "Twice a week, because the muscles that brake your arm have to keep up with your punching." },
    PREP_SHOULDERS,
    PREP_SHRUGS] },

  /* ---------------- FRIDAY ---------------- */
  fri: { n: "FRIDAY", t: "Sleep", m: 0, ac: C.moss, sleep: 1, free: 1,
    intro: "No alarm. Tomorrow is the long session and Sunday is the rounds, and the best thing you can do for both is not get up at half three.", b: [] },

  /* ---------------- SATURDAY ---------------- */
  sat: { n: "SATURDAY", t: "The long session — get-ups, build-ups, stance starts, close and plant, sprints, reactive jumps, side bounds, the squat in its phase, push press, Romanian deadlifts, the bear-hug carry", m: 80, ac: C.oxide, free: 1,
    ta: "The long session — get-ups, build-ups, stance starts, close and plant, sprints, reactive jumps, side bounds, the squat in its phase, the landmine push press, Romanian deadlifts, the bear-hug carry",
    intro: "Fed and rested, Friday's sleep in front of it. Speed first, then reactive power, then the squat in its phase, then the push press, then the Romanian deadlifts.", b: [
    { L: "A", n: "Warm-up — get-ups first", m: 16, p: "HIP", rxLine: () => "16 min · get-ups 2/side, hips, pogos, then the three build-ups",
      items: [{ n: "Turkish get-up", s: "2 per side, light", cue: GETUP, id: "getup", k: "chk" },
        { n: "Sprint build-ups", s: "20 m at 60%, 75%, 90%", cue: "Never skipped. One run at 60%, one at 75%, one at 90%.", id: "p_buildup", k: "chk" }] },
    /* from the audit's week the push press is the landmine's, with no profile: the squat and the bench alone */
    { L: "P", n: (rx) => (rx.au ? "Load-Velocity Profiles — Squat and Bench" : "Load-Velocity Profiles — Squat, Bench, Push Press"), m: (rx) => (rx.au ? 11 : 14), hide: (rx) => !rx.profile, star: 1, profile: "squat",
      rxLine: (rx) => (rx.au ? "the squat at five loads, the bench at four" : "the squat at five loads, bench and push press at four"),
      items: (rx) => [{ n: "Squat at five loads", s: "50 · 60 · 70 · 80 · 85% — two reps each", cue: "Two reps at each load, as fast as the bar will move, the watch recording the mean speed.", id: "p_prof_sq", k: "chk" },
        rx.au ? { n: "Bench at four loads", s: "50 · 60 · 70 · 80%", cue: "The same again on the bench. The lines replace the typical numbers.", id: "p_prof_bp", k: "chk" }
          : { n: "Bench and push press at four loads", s: "50 · 60 · 70 · 80%", cue: "The same again on the bench and the push press. The lines replace the typical numbers.", id: "p_prof_bp", k: "chk" },
        { n: "Bench throw at four loads", s: "20 · 30 · 40 · 50% of the bench — two reps each", cue: "Two throws at each load, the watch recording the mean speed. Power is load times speed: the load with the highest number is the one you throw until the next profile.", id: "p_prof_bt", k: "chk" }] },
    /* week 1, Saturday 3 Oct: the broad jump and the rotational throw, fresh */
    { L: "W", n: "Broad Jump and Throw Tests", m: 6, star: 1, hide: (rx) => !rx.satTests, prepTest: 1, rxLine: () => "best of three each",
      items: [{ n: "Broad jump", s: "best of three", cue: "Two-foot jump forward for distance, stick the landing dead still. Three attempts, best one counts.", id: "p_jump", k: "out", u: "metres" },
        { n: "Rotational throw", s: "best of three per side", cue: "Medicine ball at the shoulder, side-on to the wall, drive off the back hip. Three per side, best distance.", id: "p_throw", k: "out", u: "metres" }],
      why: "Week 1's baselines. The camp inherits every one of these numbers as its week-1 starting line." },
    { L: "S", n: "Stance Starts", m: 3, star: 1, hard: 1, hide: (rx) => !!rx.testWeek, rest: "Rest 90 s", rt: 90, rxLine: () => "3 × 10 m from your stance",
      items: [{ n: "Stance start 10 m", s: "3 × 10 m", cue: "From your boxing stance, three ten-metre sprints, the first step explosive off the rear foot, 90 seconds between.", id: "p_stance", k: "chk" }],
      why: "Against a taller man the fight is decided in the first two metres, every time he moves; this is that, trained." },
    { L: "Z", n: "Close and Plant", m: 2, star: 1, hard: 1, hide: (rx) => !!rx.testWeek, rest: "Rest 60 s", rt: 60, rxLine: () => "3 × 5 m into your stance",
      items: [{ n: "Close and plant", s: "3 × 5 m · stick 2 s", cue: "From your stance, sprint five metres and stop into your stance in one or two steps, dead still for two seconds, balanced and ready to punch; walk back, 60 seconds between.", id: "p_closeplant", k: "chk" }],
      why: "Closing the distance and braking into position is the movement a pressure fighter repeats most, and this is the braking, trained." },
    { L: "B", n: "Flying Sprints", m: 14, star: 1, hard: 1, hide: (rx) => !!rx.testWeek || !!rx.noFlying, rest: "Rest 2:30–3:00", rt: 165,
      rxLine: (rx) => (rx.spr ? rx.spr + " × 20 m " + (rx.spr90 ? "@ 90%" : "flat out") : "build-ups, then three runs at 90%"),
      items: (rx) => [{ n: "Flying sprint 20 m", s: rx.spr ? rx.spr + " runs" + (rx.spr90 ? " at 90%" : "") : "3 runs at 90%", cue: "Jog-build for 10–15 metres, then 20 metres absolutely flat out. Walk back, full rest — speed, not cardio.", id: "p_sprint", k: "chk" }],
      w: (rx) => (rx.spr90 ? "Easing back in: 90% for the first two weeks, flat out from the third. " : "") + "A hamstring twinge on the build-ups ends the sprints for the day.",
      why: "Top speed is the quality that fades first and costs least to keep." },
    /* the reactive slot: drop landings in weeks 1–5, low-box depth jumps in
       weeks 6–10, depth jumps in weeks 11–13; none the week after an
       Achilles or knee at 3 or more */
    { L: "C", n: (rx) => jumpOf(rx.jump).n, m: 8, star: 1, hard: 1, hide: (rx) => !!rx.testWeek || !!rx.noJumps,
      rest: "Rest 2:00", rt: 120, rxLine: (rx) => rx.js[0] + " × " + rx.js[1] + " · " + jumpOf(rx.jump).box,
      items: (rx) => [{ n: jumpOf(rx.jump).item, s: rx.js[0] + " × " + rx.js[1] + " · " + jumpOf(rx.jump).box, cue: jumpOf(rx.jump).cue, id: "p_react", k: "chk" }],
      w: (rx) => jumpOf(rx.jump).w,
      why: (rx) => (rx.restart ? "Back under 3 on Sunday's check: the jumps restart one stage down for a week. " : "") + jumpGate(rx) },
    { L: "D", n: (rx) => (boundAngle(rx.d) === "45" ? "Side Bounds — 45°" : "Side Bounds — straight sideways"), m: 6, hard: 1, hide: (rx) => !!rx.testWeek, rest: "Rest 90 s", rt: 90, rxLine: (rx) => rx.bsets + " × 4 per side",
      items: (rx) => [{ n: boundAngle(rx.d) === "45" ? "Side bound — forward-and-across at 45°" : "Side bound — straight sideways", s: rx.bsets + " × 4 per side",
        cue: "Stand on one leg, jump " + (boundAngle(rx.d) === "45" ? "forward-and-across at 45 degrees, the angle you cut a ring off at," : "straight sideways") + " as far as you can, land on the other" + (rx.bound === "cont" ? " and bounce straight back the other way — no stick." : " and stick it dead still for two seconds."), id: "p_bound", k: "chk" }],
      why: "The sideways push-off that cuts a ring off." },
    { L: "X", n: "Working-Weight Check — Squat", m: 8, star: 1, hide: (rx) => !rx.wwCheck, rxLine: () => "a set of 3, hard with two in you — then the working sets",
      items: [wwItem("squat", "squat", "p_ww_sq")], why: WW_WHY },
    { L: "E", n: (rx) => (rx.lift === "contrast" ? "Back Squat + The Jump Circuit" : "Back Squat"), m: 16, star: 1, hard: 1,
      mainLift: "squat", vel: "squat", phase: 1, hide: (rx) => !!rx.testWeek,
      pres: (rx) => ({ sc: rx.sc, pct: rx.pct }), rest: "Rest 3:00", rt: 180, rxLine: (rx) => rx.sc,
      timer: (rx) => (rx.lift === "cluster" ? clusterTimer(rx.sets, "87–90%", "BACK SQUAT") : null),
      items: (rx) => (rx.top ? [topItem("Back squat", "squat", "squat_top")] : [])
        .concat([{ n: "Back squat", s: rx.top ? BACKOFF_SC + ", fast" : phased(rx, rx.sc), cue: PREP_PHASE_CUE[rx.lift] + " Warm-up sets first: 40% × 3, 60% × 2, 75% × 1 of working. Bar on the back, break at the hips and knees together, sit to just below parallel, drive up. Pins set just below your lowest position, every set.", id: "squat", k: "wr", mk: "squat", pct: rx.pct, sets: rx.sets, reps: rx.reps }])
        .concat(rx.lift === "contrast" ? [{ n: "The jump circuit", s: rx.cr + " rounds", cue: "After each double: rest 20 s, box jumps × 3, rest 20, trap bar jumps × 3, rest 20, band-assisted jumps × 3, then 3 minutes. The round ends the moment jump height drops.", id: "p_circuit", k: "chk" },
          { n: "Trap bar jump", s: "× 3 a round @ your peak-power load", cue: "A trap bar at your peak-power load from the profile, jump with it, land soft.", id: "p_tbjump", k: "wr", mk: "tbdl", pct: rx.tjPct, sets: rx.cr, reps: 3 }] : []),
      w: (rx) => PREP_PHASE_CUE[rx.lift], why: (rx) => PREP_PHASE_WHY[rx.lift] },
    { L: "Y", n: "Working-Weight Check — Push Press", m: 6, star: 1, hide: (rx) => !rx.wwCheck || !!rx.au, rxLine: () => "a set of 3, hard with two in you — then the working sets",
      items: [wwItem("push press", "pp", "p_ww_pp")], why: WW_WHY },
    { L: "F", n: "Push Press", m: 8, hard: 1, mainLift: "pp", vel: "pp", hide: (rx) => !!rx.noPP || !!rx.testWeek || !!rx.au,
      pres: (rx) => ({ sc: rx.pp.sets + " × " + rx.pp.reps + " @ " + rx.pp.pct + "%", pct: rx.pp.pct }),
      rest: "Rest 2:00", rt: 120, rxLine: (rx) => rx.pp.sets + " × " + rx.pp.reps + " @ " + rx.pp.pct + "%",
      items: (rx) => [{ n: "Push press", s: rx.pp.sets + " × " + rx.pp.reps + " @ " + rx.pp.pct + "%", cue: "Bar on the front of the shoulders, quick shallow knee dip, drive it overhead with the legs and punch it to lockout.", id: "pushpress", k: "wr", mk: "pp", pct: rx.pp.pct, sets: rx.pp.sets, reps: rx.pp.reps }],
      why: "Legs, braced trunk, hands — the route a punch takes." },
    /* from the audit's week: the one-arm landmine push press in its place,
       the week's own sets and reps each side */
    lmPush({ id: "p_lmpush", m: 8, sets: (rx) => (rx.pp && !rx.noPP && !rx.testWeek ? rx.pp.sets : 0), reps: (rx) => (rx.pp ? rx.pp.reps : 0) }),
    /* the Romanian deadlift: after the push press, before the carry; none in
       test week. A hamstring at 3 or more on Sunday's check: only if it's
       pain-free, as the Nordics */
    { L: "R", n: "Romanian Deadlift", m: (rx) => (rdlOf(rx) >= 3 ? 6 : 4), hard: 1, rest: "Rest 75 s", rt: 75, hide: (rx) => !rdlOf(rx) || !!rx.testWeek,
      painIf: (rx) => !!rx.nordicPF,
      rxLine: (rx) => rdlOf(rx) + " × 6" + (rx.nordicPF ? " · only if pain-free" : ""),
      items: (rx) => [{ n: "Romanian deadlift", s: rdlOf(rx) + " × 6" + (rx.nordicPF ? " · only if pain-free" : ""), cue: "Bar out of the rack at hip height, hands just outside your legs. Knees soft and they stay soft; push your hips back, the bar close to your legs and your back flat, until you feel a strong stretch behind the knees — about mid-shin — then drive your hips forward to stand tall. Start around 60% of your trap bar working max; add 2.5–5 kg a week while every rep moves at the same speed and your back stays flat.", id: "rdl", k: "wr", sets: rdlOf(rx), reps: 6 }],
      w: (rx) => (rx.nordicPF ? "Hamstring at 3 or more on Sunday's check: the Romanian deadlifts only if they're pain-free." : "A rep your back rounds on ends the set."),
      why: "The trap bar is half a squat and the Nordics work the hamstrings at the knee; this is the hips and hamstrings at full stretch — the drive in your back leg, and the back of the legs that sprinting leans on. Last, after the speed and the squat, so it takes nothing from them." },
    /* week 1, Saturday 3 Oct: push-ups, chins, plank, Copenhagen — last, so
       nothing explosive comes after them */
    { L: "V", n: "Push-Up, Chin-Up, Plank and Copenhagen Tests", m: 10, hide: (rx) => !rx.satTests, prepTest: 1, rxLine: () => "as many as you can · as long as you can",
      items: [{ n: "Push-up test", s: "as many as you can — chest to a fist, two seconds down", id: "p_t_pushup", k: "out", u: "reps" },
        { n: "Chin-up test", s: "as many as you can — from a dead hang", id: "p_t_chin", k: "out", u: "reps" },
        { n: "Plank test", s: "as long as you can with good form", id: "p_t_plank", k: "out", u: "seconds" },
        { n: "Copenhagen test", s: "as long as you can with good form, per side", id: "p_t_copen", k: "out", u: "seconds" }],
      why: "Week 1's baselines." },
    /* ---- test day, week 14's Saturday: most explosive first, then the
       squat top triple ---- */
    { L: "T", n: "TEST DAY", m: 70, hide: (rx) => !rx.testWeek, star: 1, prepTest: 1,
      rxLine: () => "most explosive first, full recovery between everything",
      items: (rx) => (rx.noFlying ? [] : [{ n: "Flying sprint 20 m", s: "three attempts, timed", id: "p_t_sprint", k: "out", u: "s" }])
        .concat(rx.noJumps ? [] : [{ n: "Depth jump", s: "three attempts from the " + (rx.depthTrained === false ? "20 cm" : "30–40 cm") + " box you've trained on, filmed", id: "p_t_jump", k: "out", u: "cm" }])
        .concat([{ n: "Diagonal throw", s: "three per side, best distance", id: "p_t_diag", k: "out", u: "m" },
          { n: "Shot-put throw", s: "three per side, best distance", id: "p_t_shot", k: "out", u: "m" },
          topItem("Back squat", "squat", "p_t_squat"),
          { n: "Bodyweight", s: "kg", id: "p_t_bw", k: "out", u: "kg" },
          { n: "Waist", s: "cm", id: "p_t_waist", k: "out", u: "cm" }]),
      why: "The camp's working weights come off these numbers on Monday — Wednesday's trap bar and bench top triples and today's squat, each × 1.08." },
    PREP_BEARHUG] },

  /* ---------------- SUNDAY ---------------- */
  sun: { n: "SUNDAY", t: "The rounds — throws, the 6 × 3, the post-max sit, core with suitcase carries, the L-sit, the lever and face pulls, hands, weekly check", m: 71, ac: C.brass, free: 1,
    intro: "The session the camp is for. Fed and rested. Throws first, fresh; then the rounds; then the corner, trained; then the core.", b: [
    { L: "A", n: "Warm-up", m: 11, p: "P_SUNWU", hide: (rx) => !!rx.sunOff, rxLine: () => "11 min · Tuesday's warm-up, the power prep and the practice throws" },
    { L: "B", n: "The Four Punch Throws", m: 12, star: 1, p: "P_VEC", hide: (rx) => !!rx.sunOff, rest: "45 s between exercises · 90 s between rounds", rt: 45,
      timer: () => ({ kind: "vec", opt: { rounds: 2 }, title: "PUNCH THROWS" }), rxLine: () => "2 rounds",
      items: (rx) => [{ n: "Rotational shot-put", s: "2 rounds · 4 per side @ " + shotBall(rx), cue: "A " + shotBall(rx) + " ball at the shoulder, stance side-on to the wall, drive off the back hip, flat and hard.", id: "p_throws_sun", k: "chk" },
        { n: "Downward diagonal throw", s: "4 per side", cue: "Ball high outside the shoulder, driven down and across toward the opposite hip, back foot pivoting.", id: "p_diag_sun", k: "chk" },
        { n: "Hook throw", s: "4 per side", cue: "Ball at chest height in bent arms, pivot hard off the lead leg and sling it sideways into the wall.", id: "p_hook_sun", k: "chk" },
        { n: "Landmine punch", s: "5 per side", cue: "One end of a barbell in a corner, the other at your shoulder in your stance, drive the hips and punch it up and away, never a slow press.", id: "p_lm_sun", k: "chk" }],
      w: OUTPUT_RULE,
      why: "Fresh, first thing — the only throws of the weekend, so every one is at full speed. Straights are forward drive, hooks are rotation; all four get trained." },
    { L: "X", n: "The 20-Minute Test", m: 25, star: 1, hard: 1, hide: (rx) => rx.t20 !== "sun", libAs: (rx) => (rx.au ? T20_LIB : null),
      timer: () => ({ kind: "z2", opt: { min: 20, label: "20-MIN TEST — MAXIMUM DISTANCE" }, title: "20-MIN TEST" }),
      rxLine: () => "5 easy minutes, then 20 minutes for the most distance you can",
      items: [{ n: "Distance", s: "the engine's ceiling", cue: "Five easy minutes, then 20 minutes for the most distance you can on the erg you will use all preparation. No pacing plan — go and find out.", id: "bike20", k: "out", u: "distance (m)" },
        { n: "Peak heart rate", s: "the highest you saw", cue: "Every easy session from here is paced at 65–75% of it.", id: "bike20hr", k: "out", u: "bpm" }],
      why: "The engine's ceiling and your peak heart rate. Every easy session is paced off it.", tr: 2 },
    /* week 1: after the 20-minute test, three easy rounds to learn the stations */
    { L: "R", n: "Three Easy Rounds", m: 14, hide: (rx) => !rx.easyRounds, sim: 1, learn: 1,
      timer: (rx) => ({ kind: "csim", opt: { rounds: rx.easyRounds, rest: rx.rest, mins: 3, pace: 1 }, title: "THREE EASY ROUNDS" }),
      rxLine: (rx) => rx.easyRounds + " × 3 min, easy · rest " + rx.rest + " s · to learn the stations",
      libAs: (rx) => (rx.au ? ROUNDS_LIB : null),
      items: (rx) => [{ n: "Minute 1", s: rx.au ? ARMS_THIRD : "SkiErg", k: "txt" }, { n: "Minute 2", s: rx.au ? BIKE_THIRD : "Assault bike", k: "txt" },
        { n: "Minute 3", s: "Med-ball slams, or bag work", k: "txt" }],
      why: "Week 1: then three easy rounds to learn the stations." },
    { L: "C", n: (rx) => "The " + rx.sim + " × 3 Simulation", m: 28, star: 1, sim: 1, hard: 1, hide: (rx) => !rx.sim,
      timer: (rx) => ({ kind: "csim", opt: Object.assign({ rounds: rx.sim, rest: rx.rest, R: 6 }, rx.au ? { arms: 1 } : {}), title: "THE ROUNDS" }),
      /* from the audit's week the SkiErg's minute is the assault bike with the arms only, and a round logs the bike's calories */
      libAs: (rx) => (rx.au ? ROUNDS_LIB : null),
      rxLine: (rx) => rx.sim + " × 3 min · rest " + rx.rest + " s" + (rx.scored ? " · SCORED" : ""),
      stopRule: (rx) => (rx.sim > 6 ? { R: 6, total: rx.sim } : null),
      items: (rx) => [{ n: "Minute 1", s: rx.au ? ARMS_THIRD : "SkiErg", k: "txt" }, { n: "Minute 2", s: rx.au ? BIKE_THIRD : "Assault bike", k: "txt" },
        { n: "Minute 3", s: "Med-ball slams, or bag work, hard and technically clean", k: "txt" },
        { n: "Round 1 output", s: rx.scored ? "SCORED WEEK — write it down" : "write it down", id: "c_fs_rd1", k: "out", u: rx.au ? "bike cal" : "SkiErg m / bike cal", fields: roundFields("ROUND 1", rx) },
        { n: "Last round output", s: rx.sim > 6 ? "the last round finished divided by round one is the fade" : "round six divided by round one is the fade", id: "c_fs_rd6", k: "out", u: rx.au ? "bike cal" : "SkiErg m / bike cal", fields: roundFields("LAST ROUND", rx) }],
      rules: (rx) => ["Relaxed jaw, shoulders down. Finish a round with your traps by your ears and it does not count.", CORNER,
        "On scored weeks write down round one's output and round six's. Round six divided by round one is the fade."]
        .concat(rx.sim > 6 ? ["Rounds past the fight — the seventh, in weeks 11–13 — are capacity work, not punishment. If one drops below 75% of round one's output, or your posture goes, that round is the last; the fade is scored on the last round you finished."] : []),
      recovery: 1,
      why: "Six rounds of three minutes through week 10; seven in weeks 11–13. The rest shortens by block — 90 seconds in accumulation, 60 from week 6.", tr: 2 },
    { L: "D", n: "The Post-Max Sit", m: 3, hide: (rx) => !rx.sim && rx.t20 !== "sun",
      timer: () => ({ kind: "postmax", title: "POST-MAX SIT" }), rxLine: () => "3 min — straight off the last round",
      items: [{ n: "Seconds to settle onto the breath", s: "write it down", cue: "Straight off the last round: sit, eyes closed, heart at 170-plus, find the breath at the nostrils.", id: "postmax", k: "out", u: "seconds" }],
      why: "The corner, trained." },
    { L: "E", n: "Core, Carries, L-Sit, Lever, Face Pulls, Hands", m: 15, cal: "lsit", rest: "Rest 60 s", rt: 60, hide: (rx) => !!rx.sunOff,
      items: (rx) => [{ n: "Hanging leg raise", s: "3 × 8–12", cue: "Hang from a bar, lift the legs to hip height or above, no swinging.", id: "hlr", k: "wr", sets: 3, reps: "8–12" },
        { n: "The L-sit line — at your level", s: (rx.half ? 2 : 3) + " sets", cue: "The tuck L-sit between two boxes to start; the line climbs one leg at a time to the full L-sit.", id: "lsit", k: "wr", sets: rx.half ? 2 : 3, reps: "at your level" },
        { n: "Suitcase carries", s: "2 × 30 m each side", cue: "One heavy dumbbell or kettlebell in one hand, walk 30 metres tall without leaning or letting the hips shift, switch hands; heavy enough that staying upright is the work.", id: "p_suitcase", k: "wr", sets: 2, reps: "30 m/side" },
        { n: "Tuck front lever", s: "3 holds", cue: "Hang from the bar, pull the shoulder blades down, knees to the chest, body horizontal, face up; ten seconds to start. The three elbow laws apply.", id: "lever", k: "wr", sets: 3, reps: "hold" },
        { n: "Face pulls", s: "3 × 15", cue: "Rope on a high cable or the band on the door anchor, elbows high, squeeze the back of the shoulders.", id: "p_face", k: "wr", sets: 3, reps: 15 },
        { n: "Hands", s: "knuckle hold 3 × 20 s · band wrist extension 2 × 15", cue: "On your fists on a mat, the wrist dead straight.", id: "hands_sun", k: "wr", sets: 3, reps: 20 }],
      why: "The suitcase carry is your trunk learning to stay stiff when something heavy pulls you sideways; the back of the shoulder brakes every punch you throw." },
    { L: "I", n: "Weekly Check", m: 2, review: 1, rangeTests: 1, flexTests: 1,
      items: [{ n: "Bodyweight", s: "kg", id: "wr_bw", k: "out", u: "kg" }, { n: "Waist", s: "cm", id: "pwr_waist", k: "out", u: "cm" },
        { n: "Resting heart rate", s: "bpm", id: "wr_rhr", k: "out", u: "bpm" },
        { n: "Green days", s: "count", id: "pwr_g", k: "out", u: "days" }, { n: "Yellow days", s: "count", id: "pwr_y", k: "out", u: "days" }, { n: "Red days", s: "count", id: "pwr_r", k: "out", u: "days" },
        { n: "Hips", s: "0–10", id: "wr_hip", k: "out", u: "0–10" }, { n: "Shoulders", s: "0–10", id: "wr_sh", k: "out", u: "0–10" },
        { n: "Elbows", s: "0–10", id: "wr_el", k: "out", u: "0–10" }, { n: "Wrists", s: "0–10", id: "wr_wr", k: "out", u: "0–10" },
        { n: "Knees", s: "0–10", id: "wr_kn", k: "out", u: "0–10" }, { n: "Achilles", s: "0–10", id: "wr_ach", k: "out", u: "0–10" },
        { n: "Hamstrings", s: "0–10", id: "wr_ham", k: "out", u: "0–10" },
        { n: "Hours of sleep, averaged", s: "hours a night", id: "wr_sleep", k: "out", u: "hours" },
        { n: "Lights-out time, averaged", s: "what time the light went off", id: "wr_lights", k: "out", u: "e.g. 20:30", fields: LIGHTS_FIELDS },
        { n: "Energy", s: "1–10", id: "wr_en", k: "out", u: "1–10" },
        { n: "Evenings you did RANGE", s: "0–7", id: "wr_home", k: "out", u: "0–7" }],
      note: "Three yellows in a week: next week runs at the table's numbers minus one set on everything and the interval sessions at 90%. Achilles or knee at 3 or more: no reactive jumps next week, the tendon holds carry on. Hamstring at 3 or more: no flying sprints next week, Nordics only if pain-free. That's the tendon gate, and it runs whatever the strap says. An elbow or a shoulder at 4 or more: next week's dips become push-ups and the circuits drop their curls and triceps work." }] },
};

/* a session's minutes, Monday to Saturday: its blocks as the week runs
   them, with the moves between */
const vv = (x, rx) => (typeof x === "function" ? x(rx) : x);
["mon", "tue", "wed", "thu", "sat"].forEach((d) => { const S = PS[d];
  S.m = (rx) => S.b.filter((b) => b.L && !(b.hide && b.hide(rx))).reduce((a, b) => a + (Number(vv(b.m, rx)) || 0) + (Number(b.tr) || 0), 0); });

/* ---------------- THE TRANSITION ---------------- */
const WALK = { n: "THE FIRST THREE DAYS", t: "RANGE and walking", m: 30, ac: C.moss, b: [
    { L: "Y", n: "The Pre-Camp Check", m: 0, hide: (rx) => !rx.preCamp, rxLine: () => "this week — bloods and blood pressure",
      items: [{ n: "Pre-camp check", s: "full blood count, lipids, liver and kidneys · blood pressure", cue: "A blood test — full blood count, lipids, liver and kidneys — and a blood-pressure reading. Book it with your GP or a private clinic and tick it off when it's done. A resting ECG once a year.", id: "t_precamp", k: "chk" }],
      why: "Standing rule 5: before every camp, in the week before the camp's first Monday." },
  { L: "A", n: "Transition week", m: 30, rxLine: () => "a walk — then RANGE tonight",
    items: [{ n: "Walking", s: "as long as it's easy", cue: "Three days of only RANGE and walking. Nothing heavier, nothing faster.", id: "t_walk", k: "chk" }] }] };
const BASE_T = (n) => ({ n, t: "Base, easy", m: 45, ac: C.moss, b: [
    { L: "Y", n: "The Pre-Camp Check", m: 0, hide: (rx) => !rx.preCamp, rxLine: () => "this week — bloods and blood pressure",
      items: [{ n: "Pre-camp check", s: "full blood count, lipids, liver and kidneys · blood pressure", cue: "A blood test — full blood count, lipids, liver and kidneys — and a blood-pressure reading. Book it with your GP or a private clinic and tick it off when it's done. A resting ECG once a year.", id: "t_precamp", k: "chk" }],
      why: "Standing rule 5: before every camp, in the week before the camp's first Monday." },
  { L: "A", n: "Base — easy, nose only", m: 40, eng: 1,
    timer: () => ({ kind: "z2", opt: { min: 40, label: "EASY — NOSE ONLY" }, title: "BASE" }), rxLine: () => "40 min at 65–75% of peak",
    items: [{ n: "Average heart rate", s: "65–75% of peak", id: "c_base", k: "out", u: "bpm" }] }] });
export const TS = {
  mon: BASE_T("MONDAY"),
  tue: { n: "TUESDAY", t: "Sleep", m: 0, ac: C.moss, sleep: 1, free: 1, b: [] },
  wed: { n: "WEDNESDAY", t: "Calisthenics at half sets", m: 20, ac: C.moss, b: [
    { L: "A", n: "Warm-up", m: 6, p: "GEN" },
    { L: "B", n: "Ring Rows", m: 5, cal: "ringrow", rest: "Rest 60 s", rt: 60, rxLine: () => "half the sets, at your level",
      items: [{ n: "Ring rows — at your level", s: "2 sets", id: "ringrow", k: "wr", sets: 2, reps: "at your level" }] },
    { L: "C", n: "Ring Dips", m: 6, cal: "ringdip", rest: "Rest 90 s", rt: 90, rxLine: () => "half the sets, at your level",
      items: [{ n: "Ring dips — at your level", s: "2 sets", id: "ringdip", k: "wr", sets: 2, reps: "at your level" }] }] },
  thu: BASE_T("THURSDAY"),
  fri: { n: "FRIDAY", t: "Sleep", m: 0, ac: C.moss, sleep: 1, free: 1, b: [] },
  sat: { n: "SATURDAY", t: "The movement session and a walk", m: 60, ac: C.violet, free: 1, b: [
    { L: "A", n: "Easy walk or ride", m: 40, eng: 1,
      timer: () => ({ kind: "z2", opt: { min: 40, label: "EASY — NOSE ONLY" }, title: "EASY" }), rxLine: () => "40 min, conversational",
      items: [{ n: "Average heart rate", s: "65–75% of peak", id: "c_base", k: "out", u: "bpm" }] }] },
  sun: { n: "SUNDAY", t: "Easy hour and the weekly check", m: 45, ac: C.moss, free: 1, b: [
    { L: "A", n: "Easy hour", m: 40, eng: 1,
      timer: () => ({ kind: "z2", opt: { min: 40, label: "EASY — NOSE ONLY" }, title: "EASY HOUR" }), rxLine: () => "30–40 min, nose only",
      items: [{ n: "Average heart rate", s: "65–75% of peak", id: "c_base", k: "out", u: "bpm" }] },
    { L: "I", n: "Weekly Check", m: 2, review: 1,
      items: [{ n: "Bodyweight", s: "kg", id: "wr_bw", k: "out", u: "kg" }, { n: "Resting heart rate", s: "bpm", id: "wr_rhr", k: "out", u: "bpm" },
        { n: "Energy", s: "1–10", id: "wr_en", k: "out", u: "1–10" }, { n: "Hours of sleep, averaged", s: "hours a night", id: "wr_sleep", k: "out", u: "hours" }] }] },
};

/* ---------------- BETWEEN TWO FIGHTS (brief 40) ----------------
   The easy week between two fights keeps its first four days as the
   transition writes them. Thursday adds one set of four Nordic curls.
   Saturday is the back-in session, about 45 minutes: the movement
   warm-up with three build-up runs to 80%, box jumps 3 × 3, one round
   of the four punch throws, the squat, the trap bar and the bench at
   2 × 3 with 75% of the camp's working maxes, chin-ups 2 × 5, then the
   lower pushes at 7 out of 10 (movex.js). Each needs the next fight a
   week or more after it (the builder's nor1 and backIn), and the
   back-in session a green morning (the builder's easyDayRx): otherwise
   the day stays as the transition has it. */
export const BETWEEN_INTRO = "The easy week between two fights. First, the head check. Monday to Wednesday: RANGE and walking. Thursday: 40 easy minutes, one set of Nordic curls and the lower pushes at 7 out of 10. Saturday, on a green morning: the back-in session, about 45 minutes. Sunday: an easy hour. It's one week, then the next fight's weeks.";
export const BACK_IN_LINE = "three build-up runs to 80%, box jumps 3 × 3, one round of the four punch throws, the squat, the trap bar and the bench at 2 × 3 with 75%, chin-ups 2 × 5, the lower pushes at 7 out of 10";
export const BACK_IN_EASY = "Not a green morning, so the back-in session doesn't run: Saturday stays at 40 easy minutes. Nothing is lost — the next fight's weeks start on Monday.";
export const BETWEEN_RULES = [
  TRANSITION_RULES[0],
  "Monday to Wednesday: RANGE and walking. Nothing else.",
  "Thursday: 40 easy minutes, then one set of four Nordic curls and the lower pushes at 7 out of 10.",
  "Saturday is the back-in session, about 45 minutes: " + BACK_IN_LINE + ". Only on a green morning — a yellow or a red one keeps Saturday at 40 easy minutes.",
  "The Nordic curls and the back-in session each need the next fight a week or more away. Closer than that, the day stays easy.",
  "No sprints, no rounds, nothing heavy. One week only: the next fight's weeks start on the Monday.",
];
const BACK_IN_WHY = "A week after the fight: the first speed and the first weight since it. Light, fast and finished fresh — it's there so the next week's work isn't a shock, not to build anything.";
const THU_NORDIC = Object.assign({}, BASE_T("THURSDAY"), { t: "Base, easy — then one set of Nordic curls", m: 49,
  b: BASE_T("THURSDAY").b.concat([
    { L: "N", n: "Nordic Curls", m: 4, hard: 1, painIf: () => true, rxLine: () => "1 × 4 · one set, as slow as you can",
      items: [{ n: "Nordic curl", s: "1 × 4", cue: "Kneel with your heels held down. Body straight from knees to head, lower forward as slowly as you can, catch yourself with your hands, push back up. Any pain in the hamstring: stop, and leave it this week.", id: "t_nordic", k: "wr", sets: 1, reps: 4 }],
      w: "One set of four and no more: more than that this week is soreness carried into the next fight's work.",
      why: "What Nordic curls build in the hamstrings fades within two weeks of stopping, and as few as four reps a week hold it. One set today keeps it between the fights." }]) });
const BACK_IN = { n: "SATURDAY", t: "The back-in session — build-up runs, box jumps, the punch throws, the lifts at 75%, chin-ups, the lower pushes", m: 47, ac: C.oxide, free: 1,
  intro: BACK_IN_WHY, b: [
    { L: "A", n: "Warm-up", m: 11, p: (rx) => (primalOn(rx) ? "O_MV_BACK_P" : "O_MV_BACK"), rxLine: (rx) => (primalOn(rx) ? "11 min · crawl, squat and three build-up runs to 80%" : "11 min · hips, balance and three build-up runs to 80%") },
    { L: "B", n: "Box Jumps", m: 3, hard: 1, rest: "Rest 60 s", rt: 60, rxLine: () => "3 × 3",
      items: [{ n: "Box jump", s: "3 × 3", cue: "A box about knee height. Quick dip, jump onto it, land soft and quiet, stand tall, step down — never jump down.", id: "t_boxjump", k: "chk" }],
      w: "Stop the set the moment a landing is loud.",
      why: "Jumping up onto a box is all drive and almost no landing: it wakes the legs up without loading the tendons." },
    { L: "C", n: "The Four Punch Throws", m: 4, hard: 1, p: "P_VEC", rest: "45 s between exercises", rt: 45,
      timer: () => ({ kind: "vec", opt: { rounds: 1 }, title: "PUNCH THROWS" }), rxLine: () => "1 round",
      items: [{ n: "Rotational shot-put", s: "1 round · 4 per side @ 3–5 kg", cue: "A 3–5 kg ball at the shoulder, stance side-on to the wall, drive off the back hip, flat and hard.", id: "t_throws", k: "chk" },
        { n: "Downward diagonal throw", s: "4 per side", cue: "Ball high outside the shoulder, driven down and across toward the opposite hip, back foot pivoting.", id: "t_diag", k: "chk" },
        { n: "Hook throw", s: "4 per side", cue: "Ball at chest height in bent arms, pivot hard off the lead leg and sling it sideways into the wall.", id: "t_hook", k: "chk" },
        { n: "Landmine punch", s: "5 per side", cue: "One end of a barbell in a corner, the other at your shoulder in your stance, drive the hips and punch it up and away, never a slow press.", id: "t_lm", k: "chk" }],
      w: OUTPUT_RULE,
      why: "One round, where the camp has two: enough to remind the hips how to throw, not enough to cost anything." },
    { L: "D", n: "Back Squat", m: 6, hard: 1, rest: "Rest 2:00 · PINS SET", rt: 120, rxLine: () => "2 × 3 @ 75% — fast",
      items: [{ n: "Back squat", s: "2 × 3 @ 75% — fast", cue: "Warm-up sets first: the bar × 5, then half your working max × 3. Then two sets of three with 75% of your working max: down under control, up as fast as the bar will move. Pins set just below your lowest position.", id: "t_squat", k: "wr", mk: "cw_squat", pct: 75, sets: 2, reps: 3, ramp: [[0, 5], [50, 3]] }],
      w: "Nothing today is allowed to feel heavy. If it does, take 10 kg off.",
      why: "Two light, fast sets a week after the fight, so the heavier sets that follow aren't the first bar you've lifted since the sharpen week." },
    { L: "E", n: "Trap Bar Deadlift", m: 5, hard: 1, rest: "Rest 2:00", rt: 120, rxLine: () => "2 × 3 @ 75% — fast",
      items: [{ n: "Trap bar deadlift", s: "2 × 3 @ 75% — fast", cue: "One warm-up set of 3 at half your working max. Then two sets of three with 75% of your working max: down under control, up as fast as the bar will move.", id: "t_tbdl", k: "wr", mk: "cw_tbdl", pct: 75, sets: 2, reps: 3, ramp: [[50, 3]] }],
      why: "The same job as the squat: the lift kept in your hands at a weight that costs nothing." },
    { L: "F", n: "Bench Press", m: 5, hard: 1, rest: "Rest 2:00", rt: 120, rxLine: () => "2 × 3 @ 75% — fast",
      items: [{ n: "Bench press", s: "2 × 3 @ 75% — fast", cue: "Warm-up sets first: the bar × 8, then half your working max × 3. Then two sets of three with 75% of your working max: down under control, up as fast as the bar will move. Pins at chest height, no collars.", id: "t_bench", k: "wr", mk: "cw_bench", pct: 75, sets: 2, reps: 3, ramp: [[0, 8], [50, 3]] }],
      why: "Two fast sets hold the press between the fights." },
    { L: "G", n: "Weighted Chin-Ups", m: 3, hard: 1, rest: "Rest 90 s", rt: 90, rxLine: () => "2 × 5",
      items: [{ n: "Weighted chin-up", s: "2 × 5", cue: "Palms away, weight on a belt or a dumbbell between the feet, from a dead hang, chin over the bar, lower under control. The weight you used in the sharpen week, or less: two clean sets.", id: "t_chinup", k: "wr", sets: 2, reps: 5 }],
      why: "Pulling strength protects the shoulders that throw. Two sets hold it." }] };

/* the back-in Saturday on a yellow or a red morning: the easy week's own Saturday, saying why */
const BACK_IN_OFF = Object.assign({}, TS.sat, { t: "Easy today — the back-in session runs only on a green morning" });

export const prepSess = (day) => PS[day] || null;
/* the first three days after the fight are walking days; a week the head
   check holds has no session at all — nothing until a doctor has cleared
   you. Between two fights (brief 40) the easy week's Thursday carries one
   set of Nordic curls and its Saturday the back-in session */
export const transitionSess = (day, rx) => (rx && rx.hold ? null
  : rx && rx.w === 1 && (day === "mon" || day === "tue" || day === "wed") ? Object.assign({}, WALK, { n: { mon: "MONDAY", tue: "TUESDAY", wed: "WEDNESDAY" }[day] })
  : rx && rx.nor1 && day === "thu" ? THU_NORDIC
  : rx && rx.backIn && day === "sat" ? BACK_IN
  : rx && rx.backInOff && day === "sat" ? BACK_IN_OFF
  : TS[day] || null);

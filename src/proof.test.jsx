import { describe, it, expect } from "vitest";
import campMd from "../optimal-8-camp.md?raw";
import prepMd from "../optimal-8-prep.md?raw";
import builderMd from "../season-builder.md?raw";
import sppMd from "../optimal-8-strength-power-physique.md?raw";
import moveMd from "../optimal-8-move.md?raw";
import { sessionCatalog, seasonWeeks } from "./App.jsx";
import { GRID } from "./proof-grid.js";

/* ================================================================
   THE PROOF, CONTINUED — the session pages the builder generates.
   1 · the master camp's session pages, as Optimal Fighter · Camp writes them
   3 · Worked Example 1's pages: two-thirds, engine-first, durability
   5 · nothing invented: every exercise, load and session type in every
       generated week is written in Prep, the Camp, season-builder.md or
       Strength, Power and Physique
   6 · the safety corrections, on the pages: no released-weight jump, no
       true max, no full depth jumps before the tendon ramp allows them —
       every fitness level, format and emphasis, and the Fighter too
   ================================================================ */
const ALL = sessionCatalog(null);
const CAT = ALL.filter((c) => c.program !== "fighter");
const cards = (set, week, day, edge) => CAT.filter((c) => c.set === set && c.row === "camp" && c.week === week && c.day === day && c.edge === (edge !== false));
const pres = (set, week, day, name) => { const c = cards(set, week, day).find((x) => x.n === name); return c ? c.pres : null; };
const has = (set, week, day, name) => cards(set, week, day).some((x) => x.n === name);

describe("proof 1 — the master camp's session pages", () => {
  const W = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  it("Monday: the dips and rows and a round of the arms circuit through week 8, the base 45 (30 in weeks 5 and 9), the neck, the hands, the catch; week 9 the ring rows alone", () => {
    W.forEach((w) => {
      expect(pres("master", w, "mon", "Easy, nose only")).toMatch(new RegExp("^" + (w === 5 || w === 9 ? 30 : 45) + " min"));
      expect(pres("master", w, "mon", "Neck")).toBe("holds 3 × 10 s · rapid tense 4 × 6 per direction · perturbation 2 × 20 s");
      expect(pres("master", w, "mon", "Hands")).toBe("3 × 20 s · 2 × 15");
      expect(pres("master", w, "mon", "Band Deceleration Catch")).toBe("2 × 8 per arm");
      if (w <= 8) {
        expect(pres("master", w, "mon", "Dips + Ring Rows")).toMatch(new RegExp("^" + (w === 5 ? "2 rounds · weighted dips × 5, light and fast" : "3 rounds · weighted dips × 5, heavy") + " · ring rows at your level"));
        expect(pres("master", w, "mon", "The Arms Circuit")).toMatch(/^1 round · 20 s between exercises · 90 s after each round/);
        expect(has("master", w, "mon", "Ring Rows")).toBe(false);
      } else {
        expect(pres("master", w, "mon", "Ring Rows")).toMatch(/^3 sets/);
        expect(has("master", w, "mon", "Dips + Ring Rows")).toBe(false);
      }
    });
  });
  it("Tuesday: broad jumps 3 × 2, the kneeling jump into box jump 3 × 2 (4 × 2 in weeks 6–8), shuttles from week 3, speed from week 6, the pistol line, the lower pushes, the trunk with the side plank, the towel calf raise", () => {
    W.filter((w) => w !== 9).forEach((w) => {
      expect(pres("master", w, "tue", "Broad jump")).toMatch(/^3 × 2/);
      /* from 23 November the box jumps are the kneeling jump into box jump: the same sets, two reps (core.js) */
      expect(pres("master", w, "tue", "Kneeling jump into box jump")).toMatch(new RegExp("^" + (w >= 6 ? 4 : 3) + " × 2"));
      expect(has("master", w, "tue", "Box jump")).toBe(false);
      expect(has("master", w, "tue", "Shuttle bursts")).toBe(w >= 3);
      /* from the audit's week Tuesday's speed is three starts from the stance; the flat-out running is Saturday's */
      expect(has("master", w, "tue", "Speed — stance starts")).toBe(w >= 6);
      expect(has("master", w, "tue", "Flying sprint 20 m")).toBe(false);
      expect(pres("master", w, "tue", "The Pistol Line")).toMatch(/^2 × 5 per leg/);
      expect(has("master", w, "tue", "Spanish Squat Hold")).toBe(false);
      /* from 14 December the tendon system in the lower pushes' place: the camp's week 1 its slow lifts' fourth week, weeks 2–5 its
         holds (eased in the first two), weeks 6–8 slow lifts again; the ankle three after it, and from 11 January its number in test weeks */
      const holds = w >= 2 && w <= 5;
      expect(has("master", w, "tue", "Achilles pushes")).toBe(false);
      expect(pres("master", w, "tue", holds ? "Single-leg calf hold" : "Single-leg calf raise, slow")).toMatch(new RegExp("^5 × 4 each leg · " + (holds ? "3-second holds" : "3 s up, 3 s down") + " · "
        + (w === 2 || w === 3 ? "8 out of 10, the first two weeks" : holds ? "the heaviest you can hold steady" : "two left in you")));
      expect(has("master", w, "tue", "Ankle turn-out, heaviest 5")).toBe(w === 2 || w === 6);
      expect(pres("master", w, "tue", "THE BRACE")).toMatch(new RegExp("^" + (w === 5 ? 2 : 3) + " rounds · the side plank in " + (w === 5 ? "every round" : "the first 2")));
      expect(pres("master", w, "tue", "Seated calf raise")).toMatch(/^3 × 12/);
      /* the camp's weeks 2 and 6 are Optimal Fighter · Move's weeks 9 and 13, test weeks: the tendon numbers */
      if (w === 2 || w === 6) expect(pres("master", w, "tue", "Towel calf raise, heaviest 5")).toMatch(/^5 sets · 2 warm-ups, then 3 heavy sets of 5 · a tendon number/);
      else expect(pres("master", w, "tue", "Towel calf raise")).toMatch(/^2 × 6–10 · 3 s up, 2 s at the top, 3 s down, 2 s at the bottom/);
    });
    /* the camp test week hands on: the burst decrement was measured there */
    expect(has("master", 1, "tue", "THE BURST TEST")).toBe(false);
    expect(has("master", 5, "tue", "THE RETESTS")).toBe(false);
  });
  it("Wednesday: the sled, the drive holds through week 8, the trap bar and bench in their phases, chins, Nordics, neck holds", () => {
    const tb = { 1: /^3 × 5 · 72%/, 2: /^3 × 3 · 78%/, 3: /^4 × 3 · 82%/, 4: /^FAST, IN CLUSTERS · 5 × \(2\+2\) · 87%/, 5: /^2 × 3 · 65%/, 9: /^2 × 2 · 80%/ };
    W.forEach((w) => {
      const sledName = [2, 4, 6, 8].indexOf(w) >= 0 ? "Repeat Sled Starts" : "Heavy Sled";
      expect(has("master", w, "wed", sledName)).toBe(true);
      if (sledName === "Heavy Sled") expect(pres("master", w, "wed", "Heavy Sled")).toMatch(new RegExp("^" + (w === 5 || w === 9 ? 3 : 5) + " × 20 m"));
      expect(has("master", w, "wed", "Drive Holds + Punch-Position Holds")).toBe(w <= 8);
      if (tb[w]) expect(pres("master", w, "wed", "Trap Bar Deadlift")).toMatch(tb[w]);
      expect(pres("master", w, "wed", w === 9 ? "Weighted Chin-Ups + The Muscle-Up Line" : "Weighted chin-up")).toMatch(new RegExp("^" + (w === 9 ? 2 : 3) + " × 5"));
      expect(pres("master", w, "wed", "Nordic Curls")).toMatch(new RegExp("^" + (w === 5 || w === 9 ? "2 × 3" : "3 × 5")));
      expect(pres("master", w, "wed", "Neck — holds only")).toBe("3 × 10 s each direction");
    });
    [6, 7, 8].forEach((w) => expect(pres("master", w, "wed", "Trap Bar Deadlift")).toMatch(new RegExp("^CONTRAST · 3 × 2 @ " + { 6: 85, 7: 87, 8: 88 }[w] + "%")));
    expect(pres("master", 8, "wed", "Bench contrast")).toMatch(/^CONTRAST · 2 rounds · 2 @ 88%/);
    expect(pres("master", 1, "wed", "Bench Press")).toMatch(/^SLOW LOWERING · 3 × 5 · 72%/);
    expect(pres("master", 4, "wed", "Bench Press")).toMatch(/^FAST · 4 × 2 · 87%/);
  });
  it("Thursday: the throws, the split squat (2 sets in weeks 5 and 9), the holds, the session from the table", () => {
    const eng2 = { 1: "TEMPO INTERVALS", 2: "40-SECOND REPEATS · 2 × 6", 3: "THRESHOLD", 4: "ROUNDS ON THE ERG · 7 × 3", 5: "EASY", 6: "40-SECOND REPEATS · 2 × 6", 7: "ROUNDS ON THE ERG · 8 × 3", 8: "REPEAT BURSTS", 9: "FIGHT-PACE ROUNDS" };
    W.forEach((w) => {
      expect(has("master", w, "thu", eng2[w])).toBe(true);
      expect(pres("master", w, "thu", "Split Squat — rear foot elevated")).toMatch(new RegExp("^" + (w === 5 || w === 9 ? 2 : 3) + " × 6–8"));
      if (w !== 9) expect(pres("master", w, "thu", "Rotational shot-put")).toMatch(new RegExp("^2 × 3 per side · " + (w <= 5 ? "5–6" : "3–5") + " kg"));
    });
    expect(pres("master", 4, "thu", "ROUNDS ON THE ERG · 7 × 3")).toMatch(/^7 × 3 minutes on the bike at fight pace .* 60 seconds between/);
    expect(pres("master", 9, "thu", "FIGHT-PACE ROUNDS")).toBe("4 × 3 minutes at fight pace, 60 seconds between, and stop");
  });
  it("Saturday: stance starts, close and plant, the sprints, the reactive jumps, the side bounds, the squat, the landmine push press", () => {
    W.filter((w) => w !== 9).forEach((w) => {
      expect(pres("master", w, "sat", "Stance Starts")).toMatch(/^3 × 10 m/);
      expect(pres("master", w, "sat", "Close and Plant")).toMatch(/^3 × 5 m/);
      expect(pres("master", w, "sat", "Flying Sprints")).toMatch(new RegExp("^" + (w === 1 ? 4 : w === 5 ? 3 : 5) + " × 20 m"));
      expect(pres("master", w, "sat", w >= 6 ? "Depth Jumps" : "Low-Box Depth Jumps")).toMatch(w >= 6 ? /^4 × 4 · 30–40 cm box/ : /^3 × 4 · 20 cm box/);
      expect(cards("master", w, "sat").find((c) => /^Side Bounds/.test(c.n)).pres).toMatch(new RegExp("^" + (w >= 6 ? 4 : 3) + " × 4 per side"));
      /* from the audit's week the push press is the one-arm landmine push press: the week's sets and reps, each side */
      expect(pres("master", w, "sat", "One-Arm Landmine Push Press")).toMatch(new RegExp("^" + (w === 5 ? 2 : 3) + " × 3 each side · every rep fast · Rest 2:00$"));
      expect(has("master", w, "sat", "Push Press")).toBe(false);
    });
    expect(has("master", 9, "sat", "3 × 20 m @ 90%")).toBe(true);
    expect(has("master", 9, "sat", "Bench throws")).toBe(true);
    expect(pres("master", 6, "sat", "Back Squat")).toMatch(/^CONTRAST · 3 × 2 @ 85% \+ the jump circuit · 3 rounds/);
    expect(pres("master", 8, "sat", "Back Squat")).toMatch(/· 2 rounds/);
  });
  it("Sunday: the throws, the rounds from the table, the sit, the core", () => {
    const sim = { 1: "The 6 × 3 Simulation", 2: "The 6 × 3 Simulation", 5: "The 6 × 3 Simulation", 6: "The 8 × 3 Simulation", 7: "The 8 × 3 Simulation", 8: "The 10 × 3 Simulation", 9: "THE FIGHT-DAY REHEARSAL" };
    Object.keys(sim).forEach((w) => expect(has("master", Number(w), "sun", sim[w])).toBe(true));
    expect(pres("master", 1, "sun", "The 6 × 3 Simulation")).toBe("6 × 3 min · rest 60 s · SCORED");
    expect(pres("master", 8, "sun", "The 10 × 3 Simulation")).toBe("10 × 3 min · rest 60 s · SCORED");
    W.filter((w) => w !== 9).forEach((w) => {
      expect(pres("master", w, "sun", "The Four Punch Throws")).toBe("2 rounds");
      expect(pres("master", w, "sun", "Suitcase carries")).toMatch(/^2 × 30 m each side/);
      expect(pres("master", w, "sun", "Face pulls")).toMatch(/^3 × 15/);
    });
  });
  it("with the Edge off: straight sets in week 4, no Tuesday speed, the rounds back to six", () => {
    expect(cards("master", 4, "wed", false).find((c) => c.n === "Trap Bar Deadlift").pres).toMatch(/^4 × 3 · 87%/);
    expect(cards("master", 6, "tue", false).some((c) => c.n === "Flying sprint 20 m" || c.n === "Speed — stance starts")).toBe(false);
    expect(cards("master", 8, "sun", false).some((c) => c.n === "The 6 × 3 Simulation")).toBe(true);
  });
  it("fight week: twenty easy, the microdose, nothing, the activation, the weigh-in, the morning primer and the fight", () => {
    expect(has("master", 10, "mon", "Easy, nose only")).toBe(true);
    expect(has("master", 10, "tue", "3 × 20 m flying sprints @ 90%")).toBe(true);
    expect(cards("master", 10, "wed").length).toBe(0);
    expect(has("master", 10, "thu", "Shadow boxing")).toBe(true);
    /* from the audit's week: ten minutes of jumps and throws that morning */
    expect(cards("master", 10, "sat").map((c) => c.n)).toEqual(["Easy bike", "Box jumps", "Rotational throws", "The fight"]);
  });
});

describe("proof 3 — Worked Example 1's session pages", () => {
  it("F1 runs at two-thirds: sets down a third, the intervals at 90%, the rounds at 90 seconds", () => {
    expect(pres("example1", 1, "tue", "Broad jump")).toMatch(/^2 × 2/);
    expect(cards("example1", 1, "tue").find((c) => /4-MINUTE/.test(c.n)).pres).toMatch(/^2 × 4 minutes HARD .* at 90% effort/);
    expect(pres("example1", 1, "thu", "TEMPO INTERVALS")).toMatch(/^6 × 1 minute/);
    expect(pres("example1", 1, "sun", "The 3 × 2 Simulation")).toBe("3 × 2 min · rest 90 s · SCORED");
    expect(pres("example1", 1, "wed", "Trap Bar Deadlift")).toMatch(/^2 × 5 · 72%/);
    expect(pres("example1", 1, "wed", "Heavy Sled")).toMatch(/^3 × 20 m/);
    expect(pres("example1", 1, "sat", "Flying Sprints")).toMatch(/^2 × 20 m · 90%/);
    expect(pres("example1", 1, "mon", "Easy, nose only")).toMatch(/^30 min/);
  });
  it("the durability emphasis: Saturday neck holds, Copenhagen and carries a set more, the holds going up", () => {
    [1, 2, 3, 4, 5].forEach((w) => {
      expect(has("example1", w, "sat", "Neck — holds only")).toBe(true);
      expect(pres("example1", w, "sun", "Suitcase carries")).toMatch(w === 1 ? /^2 × 30 m/ : /^3 × 30 m/);
      expect(pres("example1", w, "tue", "Spanish Squat Hold")).toMatch(/\+2\.5 kg if the last hold was solid/);
      expect(has("example1", w, "sat", "Depth Jumps")).toBe(false);
      expect(has("example1", w, "sat", w <= 2 ? "Drop Landings" : "Low-Box Depth Jumps")).toBe(true);
    });
    expect(has("example1", 6, "sat", "Neck — holds only")).toBe(false);
  });
  it("the rounds: 3 × 2, 4 × 2, 5 × 2, the double, the rehearsal, at 40 seconds a station", () => {
    expect(has("example1", 3, "sun", "The 4 × 2 Simulation")).toBe(true);
    expect(has("example1", 4, "sun", "The 5 × 2 Simulation")).toBe(true);
    expect(pres("example1", 5, "sun", "The Double")).toBe("4 × 2 min, 5 min easy, 3 × 2 min · rest 60 s · SCORED");
    expect(has("example1", 6, "sun", "THE FIGHT-DAY REHEARSAL")).toBe(true);
    expect(pres("example1", 6, "thu", "FIGHT-PACE ROUNDS")).toBe("3 × 2 minutes at fight pace, 60 seconds between, and stop");
  });
  it("puts the pre-camp check, the tests and the working-weight checks in the week before", () => {
    const pre = CAT.filter((c) => c.set === "example1" && c.row === "pre" && c.edge);
    expect(pre.some((c) => c.day === "mon" && c.n === "The Pre-Camp Check")).toBe(true);
    expect(pre.filter((c) => c.day === "sat").map((c) => c.n)).toEqual(expect.arrayContaining(["Broad jump", "Rotational throw", "Working-weight check — squat", "Working-weight check — trap bar", "Working-weight check — bench press"]));
    expect(pre.some((c) => c.day === "sun" && c.n === "The 20-Minute Test")).toBe(true);
  });
});

describe("Worked Example 3's pages — the comeback eases you back in", () => {
  const cb = (id, day, name) => CAT.find((c) => c.set === "comeback" && c.edge && c.row === "prep" && c.id === id && c.day === day && c.n === name);
  it("weeks 1 and 2 a round short, the sprints at 90%, the Nordics ramped; week 3 as the calendar writes it", () => {
    ["P1", "P2"].forEach((id) => {
      expect(cb(id, "mon", "Dips + Ring Rows").pres).toMatch(/^3 rounds/);
      ["The Arms Circuit", "The Shoulders Circuit", "THE BRACE"].forEach((n, i) => expect(cb(id, ["mon", "thu", "tue"][i], n).pres).toMatch(/^2 rounds/));
      expect(cb(id, "wed", "Farmer's Carry").pres).toMatch(/^2 × 30 m/);
    });
    expect(cb("P1", "sat", "Flying Sprints").pres).toMatch(/^3 runs at 90%/);
    expect(cb("P2", "sat", "Flying Sprints").pres).toMatch(/^4 runs at 90%/);
    expect(cb("P1", "wed", "Nordic Curls").pres).toMatch(/^2 × 3/);
    expect(cb("P2", "wed", "Nordic Curls").pres).toMatch(/^2 × 4/);
    expect(cb("P4", "wed", "Nordic Curls").pres).toMatch(/^3 × 4/);
    expect(cb("P4", "sat", "Flying Sprints").pres).toMatch(/^5 runs/);
    expect(cb("P4", "mon", "Dips + Ring Rows").pres).toMatch(/^4 rounds/);
  });
});

describe("the standing rules", () => {
  it("puts the pre-camp check in the week before every camp — P14 here, the transition in Worked Example 2", () => {
    const p14 = CAT.filter((c) => c.set === "prep14" && c.row === "prep" && c.id === "P14" && c.day === "mon" && c.edge);
    expect(p14.some((c) => c.n === "The Pre-Camp Check")).toBe(true);
    const p13 = CAT.filter((c) => c.set === "prep14" && c.row === "prep" && c.id === "P13" && c.day === "mon" && c.edge);
    expect(p13.some((c) => c.n === "The Pre-Camp Check")).toBe(false);
    expect(CAT.some((c) => c.set === "example2" && c.id === "P14" && c.n === "The Pre-Camp Check")).toBe(true);
  });
  it("runs the circuits, the dips and the carries in Prep by the week's numbers, and the camp's holding dose through week 8", () => {
    const cyc = (id, day, name) => CAT.find((c) => c.set === "cycle" && c.edge && c.id === id && c.day === day && c.n === name);
    [["P4", 3, 4, 3], ["P5", 2, 3, 2], ["P7", 3, 4, 3], ["P9", 2, 3, 3], ["P10", 1, 2, 2], ["P12", 2, 3, 3]].forEach(([id, circ, dr, carry]) => {
      ["The Arms Circuit", "The Shoulders Circuit", "THE BRACE"].forEach((n, i) => expect(cyc(id, ["mon", "thu", "tue"][i], n).pres).toMatch(new RegExp("^" + circ + " round")));
      expect(cyc(id, "mon", "Dips + Ring Rows").pres).toMatch(new RegExp("^" + dr + " rounds"));
      expect(cyc(id, "wed", "Farmer's Carry").pres).toMatch(new RegExp("^" + carry + " × 30 m"));
      expect(cyc(id, "sat", "Bear-Hug Carry").pres).toMatch(new RegExp("^" + carry + " × 30 m"));
    });
    /* test week: dips and rows twice, no circuits, no carries */
    ["The Arms Circuit", "The Shoulders Circuit", "THE BRACE", "Farmer's Carry", "Bear-Hug Carry"].forEach((n) => expect(CAT.some((c) => c.set === "cycle" && c.id === "P14" && c.n === n)).toBe(false));
    expect(cyc("P14", "mon", "Dips + Ring Rows").pres).toMatch(/^2 rounds · weighted dips × 5/);
    /* the circuit cards carry every exercise's entry */
    expect(cyc("P4", "mon", "The Arms Circuit").lib.map((e) => e.n)).toEqual(["THE ARMS CIRCUIT", "INCLINE DUMBBELL CURL", "OVERHEAD TRICEPS EXTENSION", "LATERAL RAISE", "REAR-DELT FLY"]);
    expect(cyc("P4", "thu", "The Shoulders Circuit").lib.map((e) => e.n)).toEqual(["THE SHOULDERS CIRCUIT", "LATERAL RAISE", "TRAP BAR SHRUGS", "HAMMER CURLS", "ROPE PUSHDOWNS"]);
    expect(cyc("P4", "tue", "THE BRACE").lib.map((e) => e.n)).toEqual(["THE BRACE", "AB WHEEL ROLLOUTS", "PALLOF PRESS", "MEDICINE-BALL DROPS", "COPENHAGEN PLANK"]);
    /* the lateral raises in the trap bar's rest: not in the clusters, the top triple or the contrast */
    expect(cyc("P4", "wed", "Trap Bar Deadlift").lib.map((e) => e.n)).toEqual(["TRAP BAR DEADLIFT", "LATERAL RAISE"]);
    expect(cyc("P4", "wed", "Trap Bar Deadlift").pres).toMatch(/lateral raises × 15 in it, then sit/);
    ["P8", "P12"].forEach((id) => expect(cyc(id, "wed", "Trap Bar Deadlift").lib.map((e) => e.n)).toEqual(["TRAP BAR DEADLIFT"]));
    /* the camp: no shoulders circuit, nothing kept in weeks 9 and 10 */
    expect(CAT.some((c) => c.row === "camp" && /Shoulders Circuit|Hammer|Lean-away/.test(c.n))).toBe(false);
    expect(CAT.some((c) => c.set === "master" && c.row === "camp" && c.week >= 9 && /Dips|Arms Circuit|BRACE|Carry/.test(c.n) && !/Suitcase/.test(c.n))).toBe(false);
  });
});

/* ---------------- 5 · nothing invented ---------------- */
const DOCS = (prepMd + "\n" + campMd + "\n" + builderMd + "\n" + sppMd + "\n" + moveMd);
const norm = (t) => String(t).toLowerCase().replace(/[‘’']/g, "").replace(/[–—-]/g, " ").replace(/[^a-z0-9%.×]+/g, " ").replace(/\s+/g, " ");
const DOCN = norm(DOCS);
/* the library entries whose own name isn't how the pages say it, with
   the words the pages do use — each checked against the documents too */
const SAID_AS = {
  "EASY BIKE (WARM-UP)": "3 easy minutes on the bike", "BAND PULL-APARTS": "band pull aparts", "PUSH-UPS": "push ups",
  "90/90 HIP SWITCHES": "90/90 hip switches", "MEDICINE-BALL CHEST PASSES": "medicine ball chest passes", "BIKE SPRINTS (10 SECONDS)": "10 second bike sprints",
  "SPRINT BUILD-UPS": "build ups", "JUMP CHECK": "the jump check", "HEAVY SLED PUSH": "heavy sled", "PUNCH-POSITION HOLD": "punch position hold",
  "SQUAT CONTRAST CIRCUIT": "jump circuit", "BENCH CONTRAST": "bench throws", "CLUSTER SETS": "clusters", "TOP TRIPLE": "top triple",
  "SPLIT SQUAT, REAR FOOT ELEVATED": "split squat, rear foot elevated", "WEIGHTED CHIN-UPS": "weighted chin ups", "MUSCLE-UP LINE": "muscle up line",
  "HANDSTAND (ON PARALLETTES)": "handstand", "AB WHEEL ROLLOUTS": "ab wheel rollouts", "SUITCASE CARRY": "suitcase carries",
  "NECK FOUR-DIRECTION HOLDS": "four direction holds", "NECK RAPID TENSE": "rapid tense", "NECK PERTURBATION HOLD": "perturbation hold",
  "ROTATIONAL SHOT-PUT THROW": "rotational shot put", "MEDICINE-BALL SLAMS": "medicine ball slams", "EZ-BAR OR DUMBBELL CURLS": "curls", "CURLS": "curls",
  "EASY BASE (RIDE OR RUN)": "easy nasal ride or run", "MODERATE INTERVALS": "moderate intervals", "THE ROUNDS (FIGHT SIMULATION)": "simulation",
  "EASY HOUR / THURSDAY EASY THIRTY": "the easy hour", "SAUNA": "sauna", "THE 20-MINUTE TEST": "20 minute test", "BURST DECREMENT TEST": "burst decrement",
  "BROAD JUMP AND THROW TESTS": "broad jump and the rotational throw", "LOAD-VELOCITY PROFILE": "load velocity profile", "TAPE, WEIGHT AND PHOTOS": "tape",
  "THE FOUR RANGE TESTS": "range tests", "THE THREE FLEXIBILITY TESTS": "flexibility tests", "WORKING-WEIGHT CHECK": "working weight check",
  "PRE-CAMP CHECK": "pre camp check", "TRANSITION WEEK": "the transition", "LEAN-AWAY LATERAL RAISE": "lean away lateral raise", "REAR-DELT FLY": "rear delt fly",
  "PUSH-UP AND CHIN-UP TESTS": "push ups, chins", "PLANK AND COPENHAGEN TESTS": "plank, copenhagen", "THE MOVEMENT SESSION": "the movement session",
  "TRAP BAR JUMPS": "trap bar jumps", "BAND-ASSISTED JUMPS": "band assisted jumps", "DROP LANDINGS": "drop landings", "LOW-BOX DEPTH JUMPS": "low box depth jumps", "SIDE BOUNDS": "side bounds",
  "SHUTTLE BURSTS": "shuttle bursts", "ACTIVATION": "activation", "SPEED MICRODOSE": "speed microdose", "THE DOUBLE": "the double",
  "BAND DISLOCATES": "band dislocate", "DUMBBELL SHRUGS": "dumbbell shrug",
  "LYING NECK CURLS": "lying neck curl", "LYING NECK EXTENSIONS": "lying neck extension", "SIDE NECK RAISES": "side neck raise",
  "CHEST-SUPPORTED REAR-DELT RAISES": "chest supported rear delt raise",
  "FOREARM SIDE PLANK": "side plank",
  "EASY BIKE, TWO MINUTES": "easy bike, 2 minutes", "COPENHAGEN PLANK, KNEE OR ANKLE": "copenhagen plank", "SPANISH SQUAT HOLD, BY LEVEL": "spanish squat hold", "HIP AIRPLANES, BY LEVEL": "hip airplanes", "COSSACK SQUAT, BY LEVEL": "cossack squat", "90/90 SWITCHES, BY LEVEL": "90/90 switches",
  "COPENHAGEN LIFTS, BY LEVEL": "copenhagen lifts", "STAR SIDE PLANK, BY LEVEL": "star side plank",
  /* the audit's changes, as Strength, Power and Physique's document says them */
  "PRESSURE ROUNDS, ARMS-ONLY THIRD MINUTE": "the third minute of every round is arms only", "4-MINUTE INTERVALS ON THE TREADMILL": "the 4 × 4 is written for the treadmill",
  /* and as Prep's and the camp's say them */
  "THE ROUNDS, ARMS-ONLY FIRST THIRD": "the first third of every round is the assault bike with the arms only", "ROUNDS ON THE BIKE": "the rounds on the erg are on the bike",
  "THE 20-MINUTE TEST ON THE BIKE": "the 20-minute test is on the bike",
};
const SESSION_SAID = { vo2: "4 minute intervals", rz: "repeat bursts", rz1: "bursts 1 × 8", lac: "40 second repeats", lac2: "40 s repeats 2 × 6", tempo: "tempo",
  thr: "threshold", erg: "rounds on the erg", erg8: "rounds on the erg", ergrounds: "rounds on the erg", fp: "fight pace", fightpace: "fight pace",
  easy: "20 minutes conversational", mod: "moderate", t20: "20 minute test" };

describe("proof 5 — nothing invented", () => {
  it("every exercise on every generated card is a library entry the documents name", () => {
    const out = new Set(), seen = new Set();
    CAT.forEach((c) => (c.lib || []).concat(...c.rows.map((r) => r.lib || [])).forEach((e) => {
      /* each entry once: the same entry on many cards is the same check */
      if (!e || seen.has(e)) return;
      seen.add(e);
      const said = SAID_AS[e.n] || e.n;
      if (DOCN.indexOf(norm(said)) < 0 && !e.names.some((x) => DOCN.indexOf(norm(x)) >= 0)) out.add(e.n);
    }));
    expect([...out].sort()).toEqual([]);
  });

  it("every session type in every generated week is one the documents write", () => {
    const keys = new Set();
    seasonWeeks().forEach(({ rx }) => ["eng1", "eng2", "e1", "e2"].forEach((k) => { if (rx[k]) keys.add(rx[k]); }));
    [...keys].forEach((k) => {
      expect(SESSION_SAID[k]).toBeTruthy();
      expect(DOCN.indexOf(norm(SESSION_SAID[k]))).toBeGreaterThanOrEqual(0);
    });
  });

  it("every load in every generated week is a percentage the documents write, or one their rules make (+2.5%)", () => {
    const docPct = new Set((DOCS.match(/\d+(\.\d+)?%/g) || []).map((x) => Number(x.replace("%", ""))));
    const allowed = (p) => docPct.has(p) || [2.5, 5, 7.5].some((d) => docPct.has(p - d));
    const bad = new Set();
    seasonWeeks().forEach(({ set, rx }) => {
      const lifts = [rx.tb, rx.sq, rx.bench, rx.pp].filter(Boolean);
      lifts.forEach((L) => { [L.pct, L.extra && L.extra.pct].filter((x) => x != null).forEach((p) => { if (!allowed(p)) bad.add(set + ":" + p); }); });
      if (rx.pct != null && !allowed(rx.pct)) bad.add(set + ":" + rx.pct);
    });
    CAT.forEach((c) => (String(c.pres).match(/\d+(\.\d+)?%/g) || []).forEach((x) => { const p = Number(x.replace("%", "")); if (!allowed(p)) bad.add(c.set + ":" + c.n + ":" + p); }));
    expect([...bad].sort()).toEqual([]);
  });

  it("every week is one of the documents' own weeks", () => {
    const ids = new Set(seasonWeeks().map(({ row }) => row.id));
    [...ids].forEach((id) => {
      if (id === "T" || id === "PRE") return;
      expect(DOCS.indexOf(id)).toBeGreaterThanOrEqual(0);
    });
  });
});

/* ---------------- 6 · the safety corrections, on the pages ---------------- */
const RELEASED = /drop jump|dumbbells go|let (both|the) dumbbells|hex (db|dumbbell)|released weight/i;
const TRUE_MAX = /max single|maximal single|1RM|one-rep max|100–102%|attempt at 100/i;
/* "never a true max", "no true maxes" — the only way a true max is said */
const trueMaxSaid = (t) => (String(t).match(/.{0,12}true max/gi) || []).some((m) => !/(never a|no) true max/i.test(m));
const scanPages = (cat) => {
  const bad = new Set();
  cat.forEach((c) => {
    const t = [c.n, c.pres, c.say].join(" | ");
    const where = (c.set || c.program) + " · " + (c.id || "w" + c.week) + " · " + c.day + " · " + c.n;
    if (RELEASED.test(t)) bad.add(where + " — released weight");
    if (TRUE_MAX.test(t) || trueMaxSaid(t)) bad.add(where + " — true max");
  });
  return [...bad].sort();
};
describe("proof 6 — no released weights, no true maxes, no depth jumps before the ramp allows them", () => {
  it("no page in any program says a released-weight jump or a true max — the Fighter included", () => {
    expect(scanPages(ALL)).toEqual([]);
  }, 300000);

  it("every fitness level, format and emphasis: the pages climb drop landings → low-box depth jumps → depth jumps only as the ramp allows", () => {
    /* one season per fitness × emphasis × short or long format × camp length */
    const grid = GRID.filter((g) => [[3, 2], [6, 3]].some((f) => f[0] === g.rounds && f[1] === g.mins) && [2, 4, 6, 7, 10, 13].indexOf(g.weeks) >= 0)
      .map((g) => ({ set: g.fitness + "/" + g.emphasis + "/" + g.rounds + "x" + g.mins + "/" + g.weeks, plans: g.plans, today: g.today, g }));
    expect(grid.length).toBe(3 * 4 * 2 * 6);
    const cat = sessionCatalog(null, grid);
    expect(scanPages(cat)).toEqual([]);
    const bad = new Set();
    cat.filter((c) => c.row === "camp" && /^Depth Jumps$|^Depth jump$/.test(c.n)).forEach((c) => {
      const g = grid.find((x) => x.set === c.set).g;
      if (g.fitness === "low" && c.week < 4) bad.add(c.set + " · week " + c.week + " · depth jumps before week 4");
      if (/^E\d/.test(c.id)) bad.add(c.set + " · " + c.id + " · depth jumps in an engine week");
      if (g.emphasis === "durability" && !/^(S|FW)$/.test(c.id)) bad.add(c.set + " · " + c.id + " · depth jumps under durability");
    });
    cat.filter((c) => c.row === "camp" && c.set.indexOf("low/") === 0 && c.week <= 2 && c.day === "sat" && /Jump|Landing/.test(c.n) && /^(Drop Landings|Low-Box Depth Jumps|Depth Jumps)$/.test(c.n))
      .forEach((c) => { if (c.n !== "Drop Landings") bad.add(c.set + " · week " + c.week + " · " + c.n + " in the first two weeks from low fitness"); });
    cat.filter((c) => c.row === "prep" && c.n === "Depth Jumps").forEach((c) => { if (!/^P1[1-3]b?$/.test(c.id)) bad.add(c.set + " · " + c.id + " · depth jumps in Prep"); });
    expect([...bad].sort()).toEqual([]);
  }, 300000);

  it("the bench throw shows the safety-stops set-up from its library entry, wherever it is", () => {
    const rows = ALL.filter((c) => /bench throw/i.test(c.n + " " + (c.rows || []).map((r) => r.n).join(" ")));
    expect(rows.length).toBeGreaterThan(0);
    rows.forEach((c) => expect((c.lib || []).some((e) => e.n === "BENCH THROW" && /safety stops/.test(e.text))).toBe(true));
  });

  it("week 9 and test week are top triples: the TOP TRIPLE entry, the back-off at 85% of the new working max in week 9, none in test week", () => {
    const cyc = CAT.filter((c) => c.set === "cycle" && c.edge);
    const p9 = cyc.filter((c) => c.id === "P9"), p14 = cyc.filter((c) => c.id === "P14");
    ["wed", "sat"].forEach((d) => expect(p9.filter((c) => c.day === d && c.kind === "top").length).toBe(d === "wed" ? 2 : 1));
    p9.filter((c) => c.kind === "top").forEach((c) => expect((c.lib || []).some((e) => e.n === "TOP TRIPLE")).toBe(true));
    expect(p9.some((c) => c.day === "wed" && c.n === "Trap bar deadlift" && /^2 × 2 · 85% of the new working max/.test(c.pres))).toBe(true);
    expect(p14.filter((c) => c.day === "wed" && c.kind === "top").length).toBe(2);
    expect(p14.some((c) => c.day === "wed" && c.kind === "lift" && /Trap bar|Bench press/.test(c.n))).toBe(false);
    expect(p14.filter((c) => c.day === "sat" && c.kind === "top").length).toBe(1);
    expect(p14.filter((c) => c.day === "sun" && c.kind !== "review").length).toBe(0);
  });
});

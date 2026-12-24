import { openExerciseRow } from "./revised-test-navigation.jsx";
import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor, fireEvent, within, cleanup } from "@testing-library/react";
import App, { sessionCatalog } from "./App.jsx";
import { MOVES } from "./moves.js";
import { GYM_NAMES, GYM_IDS, GYM_ID_NAMES, GYM_LADDERS } from "./showme.js";
import { cuesOf } from "./cardwords.js";
import { STUDIO_GOOGLE } from "./studio-google.js";
import { STUDIO_UNIFORM } from "./studio-uniform.js";

/* ================================================================
   SHOW ME IN THE GYM (brief 53): `npm test` stops unless
   · the squat, the bench press, the trap bar deadlift and the weighted
     chin-up each have the SHOW ME button on their card, under the
     words, and it opens that lift's own figure
   · a pair card has one under each of its two exercises
   · the forearm five have theirs: both wrist moves, both levers, the
     turns
   · an exercise without a figure has no button
   · every name a figure is matched by is a card the programmes show
   · (brief 55) every exercise card of the week opens its own figure
     and no other card has a button: each day swept row by row; the
     hip pair and the Turkish get-up follow their levels; and every
     id a figure is matched by is an item the programmes show
   · (brief 54) the morning movement block: a SHOW ME under each row
     that has a figure, beside the row's tick and never inside it,
     opening that row's own move; a row without one has no button
   Strength, Power and Physique, the week of Monday 15 February 2027.
   ================================================================ */
const SPP = { booked: false, classic: false, spp: true, fitness: "moderate", rounds: 6, mins: 3, rest: 60, weighIn: "before", emphasis: "none" };
const MAXES = { squat: 140, bench: 100, tbdl: 180, pp: 70, cw_squat: 120, cw_tbdl: 160, cw_bench: 90, cw_pp: 60 };
const base = (extra) => Object.assign({ macroBase: 1, iron: false, sound: false, autoRest: true, medStage: 1, breathStage: 1, hardLevel: 1, sitLen: 30, v12: true,
  start: "2026-10-26", imStart: "2026-10-26", rangeStart: "2026-10-26", levelStart: "2026-10-26", program: "prep", easyPeak: "180" }, extra || {});
const spp = () => base({ plans: [{ from: "2027-02-15", made: "2027-02-14", inputs: SPP }], season: SPP });

async function at(y, m, d) {
  vi.setSystemTime(new Date(y, m - 1, d, 6, 0, 0));
  localStorage.setItem("o8s-settings", JSON.stringify(spp()));
  localStorage.setItem("o8s-maxes", JSON.stringify(MAXES));
  render(<App />);
  await waitFor(() => expect(screen.queryByText("LOADING…")).not.toBeInTheDocument());
}
function wholeDay() {
  if (!screen.queryByTestId("whole-day")) { const wd = screen.queryByRole("button", { name: "WHOLE DAY" }); if (wd) fireEvent.click(wd); }
  for (let k = 0; k < 8; k++) { const b = document.querySelector("[data-chapter] [aria-expanded=false]"); if (!b) break; fireEvent.click(b); }
  return [...document.querySelectorAll("[data-flow-name]")].map((e) => e.getAttribute("data-flow-name"));
}
/* make one row the NOW card */
function pick(name) {
  wholeDay();
  const row = [...document.querySelectorAll("[data-flow-name]")].find((e) => e.getAttribute("data-flow-name") === name);
  if (!row) throw new Error("no row " + name + " in " + wholeDay().join(" | "));
  openExerciseRow(row);
  return screen.getByTestId("now-card");
}
/* the figures a card's buttons open, in order, each opened and shut */
function figures(card) {
  return within(card).queryAllByTestId("showme-open").map((b) => {
    expect(b.textContent).toBe("SHOW ME THE MOVE");
    fireEvent.click(b);
    const s = screen.getByTestId("showme"), id = s.getAttribute("data-figure");
    expect(s.parentNode).toBe(document.body);
    expect(within(s).getByTestId("showme-name").textContent).toBe(MOVES[id].name.toUpperCase());
    /* (brief 75) a move with a Google studio clip shows the clip's own instructions; a left-side card still opens the drawing, with the card's note */
    /* (brief 80) a uniform studio clip comes first and shows its own instructions too */
    const flip = s.getAttribute("data-flip") === "1";
    const note = !flip && Object.hasOwn(STUDIO_UNIFORM, id) ? STUDIO_UNIFORM[id].note : !flip && Object.hasOwn(STUDIO_GOOGLE, id) ? STUDIO_GOOGLE[id].note : MOVES[id].note;
    expect(within(s).getByTestId("showme-note").textContent).toBe(note + ".");
    /* (brief 62) the cues one to a line, in the lead size */
    const cues = [...within(s).getByTestId("showme-note").querySelectorAll("[data-cue]")];
    expect(cues.map((c) => c.textContent)).toEqual(cuesOf(note));
    cues.forEach((c) => expect(c.style.fontSize).toBe("22px"));
    fireEvent.click(within(s).getByTestId("showme-close"));
    expect(screen.queryByTestId("showme")).toBe(null);
    return id;
  });
}

/* (brief 54) the morning block: each row's name and the figure its button opens, in order, each opened and shut */
function rowFigures(card) {
  return within(card).queryAllByTestId("showme-row").map((b) => {
    expect(b.textContent).toBe("SHOW ME");
    const tick = b.parentNode.querySelector("button[aria-label]");
    expect(tick).toBeTruthy(); expect(tick.contains(b)).toBe(false); expect(b.parentNode.closest("button")).toBe(null);
    fireEvent.click(b);
    const s = screen.getByTestId("showme"), id = s.getAttribute("data-figure");
    expect(s.parentNode).toBe(document.body); expect(s.getAttribute("data-flip")).toBe("0");
    expect(within(s).getByTestId("showme-name").textContent).toBe(MOVES[id].name.toUpperCase());
    fireEvent.click(within(s).getByTestId("showme-close"));
    expect(screen.queryByTestId("showme")).toBe(null);
    return tick.getAttribute("aria-label").replace(/^(Tick|Untick) /, "") + " = " + id;
  });
}

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); localStorage.clear(); localStorage.setItem("o8s-migrated", "true"); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

/* (brief 55) the whole day, row by row: every row made the NOW card in turn, and what its buttons open. A row with no
   button isn't listed, so the list says both which cards have a figure and that no other card has one. */
function sweep() {
  const out = [];
  wholeDay().forEach((n) => { const c = pick(n), f = figures(c), r = rowFigures(c); if (f.length || r.length) out.push(n + " => " + f.join(", ") + (r.length ? "rows: " + r.join(" / ") : "")); });
  return out;
}
const HOME = ["Primal practice => wrist_prep", "RANGE => s9090"];

describe("SHOW ME on a gym card", () => {
  it("Monday: the squat has it, under its words; and every exercise of the morning has its own (brief 55)", async () => {
    await at(2027, 2, 15);
    const card = pick("Back Squat");
    const b = within(card).getByTestId("showme-open"), gym = card.querySelector("[data-gym-card]");
    expect(gym.contains(b)).toBe(true);
    within(card).getAllByTestId("card-lib").forEach((w) => expect(w.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy());
    const before = gym.textContent;
    expect(figures(card)).toEqual(["squat"]);
    expect(gym.textContent).toBe(before);
    expect(sweep()).toEqual(["The movement block => rows: Wrist rocks = wrist_rocks / The bear line = bear_walk / The squat line = low_walk / Cossack squats = cossack_1 / Then three easy box jumps = box_jump",
      "Kneeling Jump into Box Jump => kneel_box", "Single-leg calf raise, slow => calf_smith", "Single-leg leg extension, slow => leg_ext", "Back Squat => squat", "Romanian Deadlift => rdl", "Bulgarian Split Squat => bulgarian",
      "Ankle turn-out, slow => ankle_out", "Ankle turn-in, slow => ankle_in", "Toe pull, slow => toe_cable", "Towel Calf Raise + Hanging Leg Raise => towel_calf, hang_raise", "Dead Bug + Cable Woodchop => dead_bug, woodchop_hi"].concat(HOME));
  }, 120000);
  it("Tuesday: a pair card has a button under each half; the throws, the landmine, the wheel, the row and the dip (brief 55)", async () => {
    await at(2027, 2, 16);
    const card = pick("Bench Press + Weighted Chin-Up");
    expect(figures(card)).toEqual(["bench", "chin_under"]);
    const parts = [...card.querySelectorAll("[data-pair-part]")];
    expect(parts.length).toBe(2);
    parts.forEach((p) => expect(within(p).getAllByTestId("showme-open").length).toBe(1));
    expect(sweep()).toEqual(["The movement block => rows: Wrist rocks = wrist_rocks / The bear line = bear_walk / The crab line = crab_walk / Cable external rotation at shoulder height = cable_turn",
      "Rotational Shot-Put Throw + Hook Throw => shotput_throw, hook_throw", "Bench Press + Weighted Chin-Up => bench, chin_under", "Landmine Rotation => landmine_rot", "Ab Wheel Rollout => ab_wheel",
      "Chest-Supported Row + Weighted Dip => cs_row, dip", "The home pushes · shoulders => shoulder_turn", "The hip pair at home => copen_1"].concat(HOME));
  }, 120000);
  it("Wednesday: the forearm five; the crunch, the lateral raise and the ball drops, the side neck raise and the woodchop low to high (brief 55)", async () => {
    await at(2027, 2, 17);
    expect(sweep()).toEqual(["The movement block => rows: Wrist rocks = wrist_rocks / The bear line = bear_walk / The crab line = crab_walk / The squat line = low_walk",
      "Wrist Extension + Wrist Curl => wrist_ext, wrist_curl", "Thumb-Side Lever + Little-Finger-Side Lever => lever_thumb, lever_little", "Forearm Turns => forearm_turns", "Cable Crunch => cable_crunch",
      "Dumbbell Lateral Raise + Medicine-Ball Drops => lat_raise, mb_drops", "Side Neck Raise + Cable Woodchop => side_neck, woodchop_lo", "The home pushes · calves and knees => calf_push", "Primal flow A · the hips and the floor => wrist_prep"]);
  }, 120000);
  it("Thursday: the sled, the jumps, the throw, the shoulder three, the trap bar, the Nordic curl, the shrug and the sit-up; the hip pair follows its level (brief 55)", async () => {
    await at(2027, 2, 18);
    expect(sweep()).toEqual(["The movement block => rows: Leg swings = leg_swings / Wrist rocks = wrist_rocks / The bear line = bear_walk / The squat line = low_walk / World's greatest stretch = worlds / A-skips = a_skips",
      "Heavy Sled Sprint => sled", "Box Jumps => box_jump", "Trap Bar Jump => tb_jump", "Rotational Scoop Throw => scoop_throw", "Cable turn-out, slow => cable_out", "Cable turn-in, slow => cable_in", "Thumbs-up raise, slow => thumbs_raise",
      "Trap Bar Deadlift => trap_bar", "Nordic Curls => nordic", "Trap Bar Shrug + Weighted Decline Sit-Up => tb_shrug, decline_situp", "Copenhagen lifts => copen_1", "Star side plank => star_1", "The home pushes · ankles => ankle_push"].concat(HOME));
    const now = () => screen.getByTestId("now-card"), up = (id) => fireEvent.click(within(now().querySelector("[data-level-id='" + id + "']")).getByRole("button", { name: "UP" }));
    pick("Copenhagen lifts"); up("mv_copen"); expect(figures(now())).toEqual(["copen_2"]); up("mv_copen"); expect(figures(now())).toEqual(["copen_3"]);
    pick("Star side plank"); up("mv_star"); expect(figures(now())).toEqual(["star_2"]); up("mv_star"); expect(figures(now())).toEqual(["star_3"]);
  }, 120000);
  it("Saturday and Sunday: the seated calf, the passes, the bench throw, the push press, the pull-up; the shrug, the neck pair, the curl, the triceps, the back extension and the side bend (brief 55)", async () => {
    await at(2027, 2, 20);
    expect(sweep()).toEqual(["Warm-up => rows: Leg swings = leg_swings / A-skips = a_skips",
      "The movement block => rows: Wrist rocks = wrist_rocks / The bear line = bear_walk / The crab line = crab_walk / Cable external rotation at shoulder height = cable_turn",
      "Single-leg seated calf raise, slow => seated_calf", "Single-leg leg extension, slow => leg_ext", "Ankle turn-out, slow => ankle_out", "Ankle turn-in, slow => ankle_in", "Toe pull, slow => toe_cable",
      "Medicine-Ball Chest Pass + Rotational Scoop Throw => chest_pass, scoop_throw", "Bench Throw (Smith) => bench_throw", "One-Arm Landmine Push Press => landmine_press", "Pull-Up => pull_up", "Landmine Rotation => landmine_rot",
      "Hanging Leg Raise => hang_raise", "Copenhagen lifts => copen_1", "Star side plank => star_1"].concat(HOME));
    cleanup(); localStorage.clear(); localStorage.setItem("o8s-migrated", "true");
    await at(2027, 2, 21);
    expect(sweep()).toEqual(["The movement block => rows: Wrist rocks = wrist_rocks / The bear line = bear_walk / The crab line = crab_walk / Turkish get-up = getup_1 / Suitcase carry = suitcase",
      "Cable turn-out, slow => cable_out", "Cable turn-in, slow => cable_in", "Thumbs-up raise, slow => thumbs_raise", "Wrist Extension + Wrist Curl => wrist_ext, wrist_curl",
      "Thumb-Side Lever + Little-Finger-Side Lever => lever_thumb, lever_little", "Forearm Turns => forearm_turns", "Chest-Supported Shrug + Cable Crunch => cs_shrug, cable_crunch", "Medicine-Ball Drops => mb_drops",
      "Lying Neck Curl + Lying Neck Extension => neck_curl, neck_ext", "Preacher Curl + Overhead Triceps Extension => preacher, oh_tri", "Back Extension => back_ext", "Dumbbell Side Bend => side_bend",
      "Primal flow B · the shoulders and the spine => wrist_prep"]);
  }, 180000);
  it("(brief 54) Monday's movement block: a row's button sits beside its tick; the bike has none; a tick still ticks; the Cossack squat's follows its level", async () => {
    await at(2027, 2, 15);
    const card = pick("The movement block");
    expect(rowFigures(card)).toEqual(["Wrist rocks = wrist_rocks", "The bear line = bear_walk", "The squat line = low_walk", "Cossack squats = cossack_1", "Then three easy box jumps = box_jump"]);
    expect(within(card).queryAllByTestId("showme-open")).toEqual([]);
    expect(within(card).getByRole("button", { name: "Tick Easy bike" }).parentNode.querySelector("[data-testid=showme-row]")).toBe(null);
    fireEvent.click(within(card).getByRole("button", { name: "Tick Wrist rocks" }));
    expect(screen.queryByTestId("showme")).toBe(null);
    const now = () => screen.getByTestId("now-card");
    expect(within(now()).getByRole("button", { name: "Untick Wrist rocks" })).toBeTruthy();
    expect(within(now()).getAllByTestId("showme-row").length).toBe(5);
    /* one level up: no support; another: the weight held at the chest (brief 56) */
    fireEvent.click(within(now().querySelector("[data-level-id='mv_cossack']")).getByRole("button", { name: "UP" }));
    expect(rowFigures(now())).toEqual(["Wrist rocks = wrist_rocks", "The bear line = bear_walk", "The squat line = low_walk", "Cossack squats = cossack_2", "Then three easy box jumps = box_jump"]);
    fireEvent.click(within(now().querySelector("[data-level-id='mv_cossack']")).getByRole("button", { name: "UP" }));
    expect(rowFigures(now())).toEqual(["Wrist rocks = wrist_rocks", "The bear line = bear_walk", "The squat line = low_walk", "Cossack squats = cossack_3", "Then three easy box jumps = box_jump"]);
    /* (brief 56) the lines a level up: the bear walk in every direction, the horse walk */
    fireEvent.click(within(now().querySelector("[data-level-id='pm_bear']")).getByRole("button", { name: "UP" }));
    fireEvent.click(within(now().querySelector("[data-level-id='pm_squat']")).getByRole("button", { name: "UP" }));
    expect(rowFigures(now())).toEqual(["Wrist rocks = wrist_rocks", "The bear line = bear_2", "The squat line = squat_2", "Cossack squats = cossack_3", "Then three easy box jumps = box_jump"]);
  });
  it("(brief 55) Sunday's Turkish get-up: a shoe at level 1, the weight from level 2", async () => {
    await at(2027, 2, 21);
    const now = () => screen.getByTestId("now-card");
    pick("The movement block");
    expect(rowFigures(now())[3]).toBe("Turkish get-up = getup_1");
    fireEvent.click(within(now().querySelector("[data-level-id='mv_getup']")).getByRole("button", { name: "UP" }));
    expect(rowFigures(now())[3]).toBe("Turkish get-up = getup_2");
  });
  it("every name and every id a figure is matched by is a card or half of a pair the programmes show", () => {
    const seen = {}, ids = {}, idNames = {};
    sessionCatalog().forEach((c) => { seen[String(c.n).toLowerCase()] = 1; if (c.itemId) { ids[c.itemId] = 1; (idNames[c.itemId] = idNames[c.itemId] || {})[String(c.n).toLowerCase()] = 1; }
      if (c.kind === "pair") { (c.rows || []).forEach((r) => { seen[String(r.n).toLowerCase()] = 1; }); (c.subs || []).forEach((x) => { if (x.itemId) { ids[x.itemId] = 1; (idNames[x.itemId] = idNames[x.itemId] || {})[String(x.n).toLowerCase()] = 1; } }); } });
    Object.keys(GYM_NAMES).forEach((n) => expect(seen[n], n).toBe(1));
    Object.keys(GYM_IDS).concat(Object.keys(GYM_LADDERS)).forEach((id) => expect(ids[id], id).toBe(1));
    Object.keys(GYM_ID_NAMES).forEach((id) => GYM_ID_NAMES[id].forEach((n) => expect(idNames[id][n], id + " " + n).toBe(1)));
    /* an id with one figure is one exercise wherever it is shown, bar the three kept to a name */
    const many = {}; Object.keys(GYM_IDS).filter((id) => !GYM_ID_NAMES[id]).forEach((id) => { const ns = Object.keys(idNames[id]).sort(); if (ns.length > 1) many[id] = ns; });
    expect(many).toEqual({ s_react: ["depth jumps", "low-box depth jumps"] });
  }, 120000);
});

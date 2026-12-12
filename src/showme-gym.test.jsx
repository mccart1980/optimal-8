import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor, fireEvent, within, cleanup } from "@testing-library/react";
import App, { sessionCatalog } from "./App.jsx";
import { MOVES } from "./moves.js";
import { GYM_NAMES } from "./showme.js";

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
  fireEvent.click(row.querySelectorAll("button")[1]);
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
    expect(within(s).getByTestId("showme-note").textContent).toBe(MOVES[id].note + ".");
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

describe("SHOW ME on a gym card", () => {
  it("Monday: the squat has it, under its words; the Romanian deadlift and the split squat have none", async () => {
    await at(2027, 2, 15);
    const card = pick("Back Squat");
    const b = within(card).getByTestId("showme-open"), gym = card.querySelector("[data-gym-card]");
    expect(gym.contains(b)).toBe(true);
    within(card).getAllByTestId("card-lib").forEach((w) => expect(w.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy());
    const before = gym.textContent;
    expect(figures(card)).toEqual(["squat"]);
    expect(gym.textContent).toBe(before);
    expect(figures(pick("Romanian Deadlift"))).toEqual([]);
    expect(figures(pick("Bulgarian Split Squat"))).toEqual([]);
  });
  it("Tuesday: the pair card has one under the bench press and one under the chin-up, palms toward you", async () => {
    await at(2027, 2, 16);
    const card = pick("Bench Press + Weighted Chin-Up");
    expect(figures(card)).toEqual(["bench", "chin_under"]);
    const parts = [...card.querySelectorAll("[data-pair-part]")];
    expect(parts.length).toBe(2);
    parts.forEach((p) => expect(within(p).getAllByTestId("showme-open").length).toBe(1));
    expect(figures(pick("Landmine Rotation"))).toEqual([]);
    expect(figures(pick("Chest-Supported Row + Weighted Dip"))).toEqual([]);
  });
  it("Wednesday: the forearm five, a figure for each of the five", async () => {
    await at(2027, 2, 17);
    expect(figures(pick("Wrist Extension + Wrist Curl"))).toEqual(["wrist_ext", "wrist_curl"]);
    expect(figures(pick("Thumb-Side Lever + Little-Finger-Side Lever"))).toEqual(["lever_thumb", "lever_little"]);
    expect(figures(pick("Forearm Turns"))).toEqual(["forearm_turns"]);
    expect(figures(pick("Cable Crunch"))).toEqual([]);
  });
  it("Thursday: the trap bar deadlift has it; the trap bar jump, the sled and the Nordic curls have none", async () => {
    await at(2027, 2, 18);
    expect(figures(pick("Trap Bar Deadlift"))).toEqual(["trap_bar"]);
    expect(figures(pick("Trap Bar Jump"))).toEqual([]);
    expect(figures(pick("Heavy Sled Sprint"))).toEqual([]);
    expect(figures(pick("Nordic Curls"))).toEqual([]);
  });
  it("(brief 54) Monday's movement block: wrist rocks, the two lines and the Cossack squat have one each, the bike and the box jumps none; a tick still ticks; the Cossack squat's follows its level", async () => {
    await at(2027, 2, 15);
    const card = pick("The movement block");
    expect(rowFigures(card)).toEqual(["Wrist rocks = wrist_rocks", "The bear line = bear_walk", "The squat line = low_walk", "Cossack squats = cossack_1"]);
    expect(within(card).queryAllByTestId("showme-open")).toEqual([]);
    expect(within(card).getByRole("button", { name: "Tick Easy bike" }).parentNode.querySelector("[data-testid=showme-row]")).toBe(null);
    expect(within(card).getByRole("button", { name: "Tick Then three easy box jumps" }).parentNode.querySelector("[data-testid=showme-row]")).toBe(null);
    fireEvent.click(within(card).getByRole("button", { name: "Tick Wrist rocks" }));
    expect(screen.queryByTestId("showme")).toBe(null);
    const now = () => screen.getByTestId("now-card");
    expect(within(now()).getByRole("button", { name: "Untick Wrist rocks" })).toBeTruthy();
    expect(within(now()).getAllByTestId("showme-row").length).toBe(4);
    /* one level up: no support; another: a weight at the chest, not drawn yet, so no button */
    fireEvent.click(within(now().querySelector("[data-level-id='mv_cossack']")).getByRole("button", { name: "UP" }));
    expect(rowFigures(now())).toEqual(["Wrist rocks = wrist_rocks", "The bear line = bear_walk", "The squat line = low_walk", "Cossack squats = cossack_2"]);
    fireEvent.click(within(now().querySelector("[data-level-id='mv_cossack']")).getByRole("button", { name: "UP" }));
    expect(rowFigures(now())).toEqual(["Wrist rocks = wrist_rocks", "The bear line = bear_walk", "The squat line = low_walk"]);
  });
  it("(brief 54) the other mornings: the cable turn; the leg swings, the stretch and the skips; the carry", async () => {
    const fresh = () => { cleanup(); localStorage.clear(); localStorage.setItem("o8s-migrated", "true"); };
    await at(2027, 2, 16);
    expect(rowFigures(pick("The movement block"))).toEqual(["Wrist rocks = wrist_rocks", "The bear line = bear_walk", "The crab line = crab_walk", "Cable external rotation at shoulder height = cable_turn"]);
    fresh(); await at(2027, 2, 18);
    expect(rowFigures(pick("The movement block"))).toEqual(["Leg swings = leg_swings", "Wrist rocks = wrist_rocks", "The bear line = bear_walk", "The squat line = low_walk",
      "World's greatest stretch = worlds", "A-skips = a_skips"]);
    fresh(); await at(2027, 2, 21);
    expect(rowFigures(pick("The movement block"))).toEqual(["Wrist rocks = wrist_rocks", "The bear line = bear_walk", "The crab line = crab_walk", "Suitcase carry = suitcase"]);
  }, 60000);
  it("every name a lift's figure is matched by is a card or half of a pair the programmes show", () => {
    const seen = {};
    sessionCatalog().forEach((c) => { seen[String(c.n).toLowerCase()] = 1; if (c.kind === "pair") (c.rows || []).forEach((r) => { seen[String(r.n).toLowerCase()] = 1; }); });
    Object.keys(GYM_NAMES).forEach((n) => expect(seen[n], n).toBe(1));
  }, 120000);
});

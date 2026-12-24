import { openExerciseRow } from "./revised-test-navigation.jsx";
import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor, fireEvent, within, cleanup } from "@testing-library/react";
import App from "./App.jsx";

/* THE SWAPS on the screen — brief 41. Made-up numbers throughout.
   A Prep from Monday 26 October, then Strength, Power and Physique from
   Monday 2 November: Sunday 6 December is week 5's, before the swaps;
   Sunday 13 December is week 6's, the first with them. That Sunday is
   also one of THE EARLY START's days (brief 51), so it runs THE CUTS:
   the incline curl and skull crusher, the hammer curl, the cable lateral
   raise, the face pull and the seated calf raise are out, and the side
   bend is on its own. */
const SPP = { booked: false, classic: false, spp: true, fitness: "moderate", rounds: 6, mins: 3, rest: 60, weighIn: "before", emphasis: "none" };
const PREP = Object.assign({}, SPP, { spp: false });
const MAXES = { squat: 140, bench: 100, tbdl: 180, pp: 70, cw_squat: 120, cw_tbdl: 160, cw_bench: 90, cw_pp: 60 };
const live = () => ({ macroBase: 1, iron: false, sound: false, autoRest: true, medStage: 1, breathStage: 1, hardLevel: 1, sitLen: 30, v12: true,
  start: "2026-10-26", imStart: "2026-10-26", rangeStart: "2026-10-26", levelStart: "2026-10-26", program: "prep", easyPeak: "180",
  plans: [{ from: "2026-10-26", made: "2026-10-25", inputs: PREP }, { from: "2026-11-02", made: "2026-11-01", inputs: Object.assign({}, SPP, { restart: true }) }], season: SPP });

async function at(y, m, d, st, store) {
  vi.setSystemTime(new Date(y, m - 1, d, 6, 0, 0));
  localStorage.setItem("o8s-settings", JSON.stringify(st));
  localStorage.setItem("o8s-maxes", JSON.stringify(MAXES));
  Object.keys(store || {}).forEach((k) => localStorage.setItem(k, JSON.stringify(store[k])));
  render(<App />);
  await waitFor(() => expect(screen.queryByText("LOADING…")).not.toBeInTheDocument());
}
function wholeDay() {
  if (!screen.queryByTestId("whole-day")) { const wd = screen.queryByRole("button", { name: "WHOLE DAY" }); if (wd) fireEvent.click(wd); }
  for (let k = 0; k < 8; k++) { const b = document.querySelector("[data-chapter] [aria-expanded=false]"); if (!b) break; fireEvent.click(b); }
  return [...document.querySelectorAll("[data-flow-name]")].map((e) => e.getAttribute("data-flow-name"));
}
function pick(name) {
  wholeDay();
  const row = [...document.querySelectorAll("[data-flow-name]")].find((e) => e.getAttribute("data-flow-name") === name);
  if (!row) throw new Error("no row " + name + " in " + wholeDay().join(" | "));
  openExerciseRow(row);
  return screen.getByTestId("now-card");
}
const modes = (card) => [...card.querySelectorAll("[data-set-mode]")].map((e) => e.getAttribute("data-set-mode") + ":" + e.getAttribute("data-set-id"));
const heroText = () => screen.getByTestId("session-hero").textContent;
const set = (w, r) => ({ ok: true, w, r });

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); localStorage.clear(); localStorage.setItem("o8s-migrated", "true"); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("Sunday's swaps on the screen", () => {
  it("Sunday 6 December, before the swaps: the dumbbell shrug, the EZ-bar curl and the Pallof press, as before", async () => {
    await at(2026, 12, 6, live());
    expect(heroText()).toMatch(/and the Pallof press, then the nasal run/);
    const rows = wholeDay();
    ["Dumbbell Shrug + Cable Crunch", "EZ-Bar Curl + Overhead Triceps Extension", "Seated Calf Raise + Pallof Press"].forEach((n) => expect(rows).toContain(n));
    ["Chest-Supported Shrug + Cable Crunch", "Preacher Curl + Overhead Triceps Extension", "Seated Calf Raise + Dumbbell Side Bend"].forEach((n) => expect(rows).not.toContain(n));
  });

  it("Sunday 13 December: the chest-supported shrug, the preacher curl and the side bend, each where the old card was; the title says the side bend", async () => {
    await at(2026, 12, 13, live());
    expect(heroText()).toMatch(/and the side bend, then the nasal run/);
    const rows = wholeDay();
    ["Dumbbell Shrug + Cable Crunch", "EZ-Bar Curl + Overhead Triceps Extension", "Seated Calf Raise + Pallof Press"].forEach((n) => expect(rows).not.toContain(n));
    const order = ["Forearm Turns", "Chest-Supported Shrug + Cable Crunch", "Medicine-Ball Drops", "Lying Neck Curl + Lying Neck Extension", "Preacher Curl + Overhead Triceps Extension",
      "Back Extension", "Dumbbell Side Bend"];
    order.forEach((n, i) => { expect(rows).toContain(n); if (i) expect(rows.indexOf(n)).toBe(rows.indexOf(order[i - 1]) + 1); });
    ["Face Pull", "Cable Lateral Raise", "Incline Dumbbell Curl + Dumbbell Skull Crusher", "Hammer Curl", "Seated Calf Raise + Dumbbell Side Bend"].forEach((n) => expect(rows).not.toContain(n));
  });

  it("each new card takes a weight on its own exercise: the shrug goes straight into the crunch, the preacher curl rests a minute, and the side bend, on its own, rests a minute", async () => {
    await at(2026, 12, 13, live());
    let card = pick("Chest-Supported Shrug + Cable Crunch");
    expect(modes(card)).toEqual(["kg:s_csshrug", "kg:s_crunch"]);
    fireEvent.click(within(card.querySelectorAll("[data-pair-part]")[0]).getByRole("button", { name: "Set 1" }));
    expect(screen.queryByTestId("timer-title")).toBe(null);
    card = pick("Preacher Curl + Overhead Triceps Extension");
    expect(modes(card)).toEqual(["kg:s_preacher", "kg:s_ohtri"]);
    expect(card.textContent).toMatch(/preacher bench/);
    fireEvent.click(within(card.querySelectorAll("[data-pair-part]")[0]).getByRole("button", { name: "Set 1" }));
    expect(screen.getByTestId("timer-count").textContent).toBe("1:00");
    cleanup(); localStorage.clear(); localStorage.setItem("o8s-migrated", "true");
    await at(2026, 12, 13, live());
    card = pick("Dumbbell Side Bend");
    expect(modes(card)).toEqual(["kg:s_sidebend"]);
    expect(card.querySelectorAll("[data-pair-part]")).toHaveLength(0);
    fireEvent.click(within(card).getByRole("button", { name: "Set 1" }));
    expect(screen.getByTestId("timer-count").textContent).toBe("1:00");
    const e = JSON.parse(localStorage.getItem("o8s-log"))["mSw6-sun-s_sidebend"];
    expect(e).toMatchObject({ d: "2026-12-13" });
  });

  it("the side bend shows Tuesday's last weights, from before the trim", async () => {
    await at(2026, 12, 13, live(), { "o8s-log": { "mSw4-tue-s_sidebend": { sets: [set("16", "12"), set("16", "12")], n: "Dumbbell Side Bend", d: "2026-11-24" } } });
    const card = pick("Dumbbell Side Bend");
    expect(within(card).getByTestId("last-time").textContent).toMatch(/Tue,? 24 Nov · 16 kg × 12 · 12/);
  });

  /* the skull crusher and Sunday's cable raise were to show their new cues on Sunday 13 December; THE CUTS, started early, took
     both cards out that morning (their cues are still in the data: src/swaps.test.js). Wednesday's raise keeps its cue */
  it("the new cues: the skull crusher and Sunday's cable raise are out with the cuts; Wednesday's dumbbell raise keeps the flat hand", async () => {
    await at(2026, 12, 13, live());
    const rows = wholeDay();
    ["Incline Dumbbell Curl + Dumbbell Skull Crusher", "Cable Lateral Raise"].forEach((n) => expect(rows).not.toContain(n));
    cleanup(); localStorage.clear(); localStorage.setItem("o8s-migrated", "true");
    await at(2026, 12, 16, live());
    expect(pick("Dumbbell Lateral Raise + Medicine-Ball Drops").textContent).toMatch(/hands flat with your thumbs level with your little fingers/);
  });

  it("Wednesday: the reverse pec-deck with palms facing each other, and the dumbbell raise with flat hands, on any week", async () => {
    await at(2026, 11, 25, live());
    expect(pick("Reverse Pec-Deck + Cable Crunch").textContent).toMatch(/palms facing each other on the upright handles/);
    expect(pick("Dumbbell Lateral Raise").textContent).toMatch(/hands flat with your thumbs level with your little fingers/);
  });
});

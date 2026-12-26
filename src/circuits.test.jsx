import { openWholeDay } from "./revised-test-navigation.jsx";
import { openExerciseRow } from "./revised-test-navigation.jsx";
import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor, fireEvent, within, cleanup } from "@testing-library/react";
import App from "./App.jsx";

/* THE CIRCUITS. Monday's dips and ring rows, the arms circuit and THE
   BRACE each run a guided timer that calls every exercise by name. */

/* PREP's sixteen-week form from Monday 5 January 2026 */
const prep = (extra) => Object.assign({ start: "2026-01-05", macroBase: 1, iron: false, sound: false, autoRest: true,
  medStage: 1, breathStage: 1, hardLevel: 1, sitLen: 30, imStart: "2026-01-05", rangeStart: "2026-01-05",
  camp: false, lastTen: false, taper: false, levelStart: "2026-01-05", program: "prep", v12: true }, extra || {});

async function at(isoDay, st) {
  vi.setSystemTime(new Date(isoDay + "T06:00:00"));
  localStorage.setItem("o8s-settings", JSON.stringify(st));
  render(<App />);
  await waitFor(() => expect(screen.queryByText("LOADING…")).not.toBeInTheDocument());
}
/* the whole day, every chapter open */
function wholeDay() {
  openWholeDay();
  for (let k = 0; k < 8; k++) { const b = document.querySelector("[data-chapter] [aria-expanded=false]"); if (!b) break; fireEvent.click(b); }
  return [...document.querySelectorAll("[data-flow-name]")];
}
/* make one row the NOW card */
function pick(name) {
  const row = wholeDay().find((e) => e.getAttribute("data-flow-name") === name);
  if (!row) throw new Error("no row " + name + " in " + wholeDay().map((e) => e.getAttribute("data-flow-name")).join(" | "));
  openExerciseRow(row);
  return screen.getByTestId("now-card");
}
const start = (card) => fireEvent.click(within(card).getByRole("button", { name: /START/ }));
const part = () => screen.getByTestId("timer-part").textContent;

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); localStorage.clear(); localStorage.setItem("o8s-migrated", "true"); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("the circuit timer, PREP week 2", () => {
  it("Monday's dips and ring rows start with the weighted dips", async () => {
    await at("2026-01-12", prep());
    start(pick("Dips + Ring Rows"));
    expect(part()).toBe("RD 1 · WEIGHTED DIPS × 6–8");
  });
  it("tells a new athlete how to row, shows the work and rest windows and calls the target instead of 'at your level'", async () => {
    await at("2026-01-12",prep());
    const card=pick("Dips + Ring Rows");
    expect(within(card).getByTestId("ring-row-guide")).toHaveTextContent("8 reps");
    expect(within(card).getByTestId("ring-row-guide")).toHaveTextContent("35-second work window");
    expect(within(card).getByTestId("ring-row-guide")).toHaveTextContent("60 seconds of rest");
    start(card);
    fireEvent.click(screen.getByRole("button",{name:"SKIP"}));
    expect(screen.getByTestId("timer-phase-type")).toHaveTextContent("RECOVERY COUNTDOWN");
    expect(part()).toContain("NEXT · RING ROWS × 8");
    expect(screen.getByTestId("timer-count")).toHaveTextContent("1:00");
    fireEvent.click(screen.getByRole("button",{name:"SKIP"}));
    expect(part()).toMatch(/RING ROWS × 8/);
  });
  it("calls the correct per-side target for advanced rows",async()=>{
    localStorage.setItem("o8s-calis",JSON.stringify({lvl:{ringrow:2},owned:{}}));
    await at("2026-01-12",prep());
    const card=pick("Dips + Ring Rows");
    expect(within(card).getByTestId("ring-row-guide")).toHaveTextContent("5 reps per side");
    start(card);
    fireEvent.click(screen.getByRole("button",{name:"SKIP"}));
    fireEvent.click(screen.getByRole("button",{name:"SKIP"}));
    expect(part()).toMatch(/RING ROWS × 5 PER SIDE/);
  });
  it("the arms circuit starts with the incline curls", async () => {
    await at("2026-01-12", prep());
    start(pick("The Arms Circuit"));
    expect(part()).toBe("RD 1 · INCLINE CURLS × 10–12");
  });
  it("THE BRACE starts with the ab wheel", async () => {
    await at("2026-01-13", prep());
    start(pick("THE BRACE"));
    expect(part()).toBe("RD 1 · AB WHEEL × 8–12");
  });
});

describe("standalone ring rows in the post-fight transition",()=>{
  it("logs the current level's clear target and keeps rest separate from the planned start time",async()=>{
    const ci={booked:true,fight:"2027-03-13",rounds:6,mins:3,rest:60,weighIn:"before",fitness:"moderate",emphasis:"none"};
    await at("2027-03-24",prep({plans:[{from:"2027-01-04",made:"2027-01-01",inputs:ci}],season:ci,fightDate:ci.fight,head:{[ci.fight]:{a:"no",at:"2027-03-14"}}}));
    const card=pick("Ring Rows");
    expect(within(card).getByTestId("ring-row-guide")).toHaveTextContent("8 reps");
    expect(screen.getByTestId("now-label")).toHaveTextContent("PLANNED START");
    expect(within(card).getByTestId("manual-set-rest")).toHaveTextContent("START REST");
    expect(card.querySelector('[data-set-btn="1"] [data-set-label]')).toHaveTextContent("8 reps");
    fireEvent.click(card.querySelector('[data-set-btn="1"] [data-set-log]'));
    expect(screen.getByTestId("timer-count")).toHaveTextContent("1:00");
    const logged=Object.entries(JSON.parse(localStorage.getItem("o8s-log")||"{}")).find(([k])=>k.endsWith("-ringrow"))?.[1];
    expect(logged?.sets[0]).toMatchObject({ok:true,r:"8"});
  });
});

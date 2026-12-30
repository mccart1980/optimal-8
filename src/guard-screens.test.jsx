import { setButton, openWholeDay, openExerciseRow } from "./revised-test-navigation.jsx";
import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor, fireEvent, within, cleanup } from "@testing-library/react";
import App from "./App.jsx";

/* THE GUARD on the screens (guard.js): the note that says what's off, the day without it, and the lighter weight a yellow or a
   red morning starts from. Every score, weight and date is made up: Strength, Power and Physique from Monday 15 February 2027. */
const SPP = { booked: false, classic: false, spp: true, fitness: "moderate", rounds: 6, mins: 3, rest: 60, weighIn: "before", emphasis: "none" };
const base = () => ({ macroBase: 1, iron: false, sound: false, autoRest: false, medStage: 1, breathStage: 1, hardLevel: 1, sitLen: 30, v12: true,
  start: "2026-10-26", imStart: "2026-10-26", rangeStart: "2026-10-26", levelStart: "2026-10-26", program: "prep", easyPeak: "180",
  plans: [{ from: "2027-02-15", made: "2027-02-14", inputs: SPP }], season: SPP });
async function at(d, store) {
  vi.setSystemTime(new Date(2027, 1, d, 6, 0, 0));
  const all = Object.assign({ "o8s-settings": base(), "o8s-maxes": { squat: 140, bench: 100, tbdl: 180, pp: 70 } }, store);
  Object.keys(all).forEach((k) => localStorage.setItem(k, JSON.stringify(all[k])));
  render(<App />);
  await waitFor(() => expect(screen.queryByText("LOADING…")).not.toBeInTheDocument());
}
function wholeDay() { openWholeDay();
  for (let k = 0; k < 8; k++) { const b = document.querySelector("[data-chapter] [aria-expanded=false]"); if (!b) break; fireEvent.click(b); }
  return [...document.querySelectorAll("[data-flow-name]")].map((e) => e.getAttribute("data-flow-name")); }
function pick(name) { wholeDay();
  const row = [...document.querySelectorAll("[data-flow-name]")].find((e) => e.getAttribute("data-flow-name") === name);
  if (!row) throw new Error("no row " + name + " in " + wholeDay().join(" | "));
  openExerciseRow(row); return screen.getByTestId("now-card"); }
const logged = () => JSON.parse(localStorage.getItem("o8s-log") || "{}");
const box = (card) => within(card).getByTestId("weight-box").querySelector("input").value;
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); localStorage.clear(); localStorage.setItem("o8s-migrated", "true"); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("a sore Achilles on Sunday's check", () => {
  const SORE = { "o8s-log": { "mSw1-sun-wr_ach": { w: "4" } } };
  it("Thursday says what's off and why, and runs the rest of the session", async () => {
    await at(25, SORE);
    expect(screen.getByTestId("guard-note").textContent).toBe("Achilles or knee at 3 or more on Sunday's check: no jumps, no sprints and no leg tests this week. Easy runs are on the bike.");
    const rows = wholeDay();
    ["Heavy Sled Sprint", "Box Jumps", "Trap Bar Jump"].forEach((n) => expect(rows).not.toContain(n));
    ["The movement block", "Trap Bar Deadlift", "Nordic Curls"].forEach((n) => expect(rows).toContain(n));
  });
  it("Tuesday, which has none of it, says nothing; nor does a week with a score of 2", async () => {
    await at(23, SORE); expect(screen.queryByTestId("guard-note")).not.toBeInTheDocument();
    cleanup(); localStorage.clear(); localStorage.setItem("o8s-migrated", "true");
    await at(25, { "o8s-log": { "mSw1-sun-wr_ach": { w: "2" } } });
    expect(screen.queryByTestId("guard-note")).not.toBeInTheDocument();
    expect(wholeDay()).toContain("Box Jumps");
  });
});

describe("the weight a lighter morning starts from", () => {
  const last = (id, d, w, r) => ({ ["mSw1-" + d + "-" + id]: { sets: [{ ok: true, w: String(w), r }, { ok: true, w: String(w), r }, { ok: true, w: String(w), r }], n: "x", d: d === "mon" ? "2027-02-15" : "2027-02-16" } });
  it("yellow: 7% under last time, said on the card, with no nudge to add weight; the log keeps the set and marks it as a lighter day's", async () => {
    await at(22, { "o8s-log": last("rdl", "mon", 60, "8"), "o8s-ready": { "mSw2-mon": "Y" } });
    const card = pick("Romanian Deadlift");
    expect(box(card)).toBe("55"); expect(within(card).getByTestId("easier-weight").textContent).toBe("Yellow morning: about 7% under last time");
    fireEvent.click(setButton(card, 1));
    expect(logged()["mSw2-mon-rdl"].ez).toBe(1); expect(logged()["mSw2-mon-rdl"].sets[0]).toMatchObject({ ok: true, w: "55" });
    expect(logged()["mSw1-mon-rdl"].sets[0].w).toBe("60");
  });
  it("the next green morning starts from the full weight again", async () => {
    await at(22, { "o8s-log": Object.assign(last("rdl", "mon", 60, "8"), { "mSw1-thu-rdl": { ez: 1, n: "x", d: "2027-02-18", sets: [{ ok: true, w: "55", r: "8" }] } }) });
    const card = pick("Romanian Deadlift");
    expect(box(card)).toBe("60"); expect(within(card).queryByTestId("easier-weight")).toBe(null);
  });
});

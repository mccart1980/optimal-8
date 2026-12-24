import { openWholeDay } from "./revised-test-navigation.jsx";
import { openExerciseRow } from "./revised-test-navigation.jsx";
import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor, fireEvent, within, cleanup } from "@testing-library/react";
import App from "./App.jsx";

/* ================================================================
   BRIEF 89, ON THE SCREENS — the check's first question answered from
   the morning's number; the HRV said under the numbers, with its one
   question; END WORKOUT on the session's last card and on the GYM
   page, and the summary it opens.
   Strength, Power and Physique's twelve weeks from Monday 4 January
   2027: Tuesday 16 February is week 7's Upper Strength. The dates,
   weights and numbers are made up.
   ================================================================ */
const SPP = { booked: false, classic: false, spp: true, fitness: "moderate", rounds: 6, mins: 3, rest: 60, weighIn: "before", emphasis: "none" };
const MAXES = { squat: 140, bench: 100, tbdl: 180, pp: 70, cw_squat: 120, cw_tbdl: 160, cw_bench: 90, cw_pp: 60 };
const base = () => ({ macroBase: 1, iron: false, sound: false, autoRest: true, medStage: 1, breathStage: 1, hardLevel: 1, sitLen: 30, v12: true,
  start: "2026-10-26", imStart: "2026-10-26", rangeStart: "2026-10-26", levelStart: "2026-10-26", program: "prep", easyPeak: "180",
  plans: [{ from: "2027-01-04", made: "2027-01-01", inputs: SPP }], season: SPP });
async function at(h, mins, store) {
  vi.setSystemTime(new Date(2027, 1, 16, h, mins, 0));
  localStorage.setItem("o8s-settings", JSON.stringify(base()));
  localStorage.setItem("o8s-maxes", JSON.stringify(MAXES));
  Object.keys(store || {}).forEach((k) => localStorage.setItem(k, JSON.stringify(store[k])));
  render(<App />);
  await waitFor(() => expect(screen.queryByText("LOADING…")).not.toBeInTheDocument());
}
const saved = (k) => JSON.parse(localStorage.getItem(k) || "{}");
const bar = () => screen.getByTestId("action-bar");
const nowCard = () => screen.getByTestId("now-card");
const nowName = () => screen.getByTestId("card-name").textContent;
function wholeDay() {
  openWholeDay();
  return [...document.querySelectorAll("[data-flow-name]")].map((e) => e.getAttribute("data-flow-name"));
}
function pick(name) {
  wholeDay();
  const row = [...document.querySelectorAll("[data-flow-name]")].find((e) => e.getAttribute("data-flow-name") === name);
  if (!row) throw new Error("no row " + name + " in " + wholeDay().join(" | "));
  openExerciseRow(row);
  return nowCard();
}
/* weeks 1 to 6 ticked, Monday to Sunday */
const ticks = () => { const o = {}; for (let w = 1; w <= 6; w++) ["mon", "tue", "wed", "thu", "sat", "sun"].forEach((d) => { o["mSw" + w + "-" + d] = ["A", "B"]; }); return o; };
/* the seven mornings before, then this one */
const mornings = (today) => { const m = {}; ["2027-02-09", "2027-02-10", "2027-02-11", "2027-02-12", "2027-02-13", "2027-02-14", "2027-02-15"].forEach((d) => { m[d] = { rhr: "52", hrv: "60" }; });
  m["2027-02-16"] = today; return m; };
const S = (w, r) => [0, 1, 2].map(() => ({ ok: true, w: w == null ? "" : String(w), r: String(r) }));
/* six Tuesdays of bench press before today, then today's sets: 90 × 3 beats 87.5 × 3 */
function benchLog() {
  const log = {};
  ["2027-01-05", "2027-01-12", "2027-01-19", "2027-01-26", "2027-02-02", "2027-02-09"].forEach((d, i) => { log["mSw" + (i + 1) + "-tue-bench"] = { sets: S([80, 82.5, 85, 85, 87.5, 87.5][i], 3), n: "Bench press", d }; });
  log["mSw7-tue-bench"] = { sets: S(90, 3), n: "Bench press", d: "2027-02-16" };
  return log;
}

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); localStorage.clear(); localStorage.setItem("o8s-migrated", "true"); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("the morning's numbers, said and used", () => {
  it("the heart rate typed answers the check's first question: YES at five over, shown with how, and only four to tap", async () => {
    await at(6, 0, { "o8s-done": ticks(), "o8s-morning": mornings({ rhr: "58", hrv: "50" }) });
    const nums = pick("Resting heart rate and HRV");
    expect(within(nums).getByTestId("rhr-said").textContent).toMatch(/^RESTING HEART RATE 58 · YOUR NORMAL 52 · 6 OVER/);
    expect(within(nums).getByTestId("hrv-said").textContent).toMatch(/^HRV 50 · 17% UNDER YOUR SEVEN-DAY AVERAGE OF 60 · LOW/);
    expect(within(nums).getByTestId("hrv-said-why").textContent).toMatch(/^Your resting heart rate is up as well\./);
    expect(within(nums).queryByTestId("hrv-ask")).not.toBeInTheDocument();
    const chk = pick("The check");
    expect(within(chk).getByTestId("check-auto").textContent).toBe("YES");
    expect(within(chk).getByTestId("check-auto-line").textContent).toBe("From this morning's number: 58 against your normal of 52, 6 over.");
    expect(within(chk).getAllByRole("button", { name: "NO" }).length).toBe(4);
    within(chk).getAllByRole("button", { name: "NO" }).forEach((b) => fireEvent.click(b));
    expect(saved("o8s-log")["mSw7-tue-check"].a).toEqual(["y", "n", "n", "n", "n"]);
    expect(saved("o8s-ready")["mSw7-tue"]).toBe("Y");
  });

  it("a number changed after the check was answered: the first answer and the day's colour follow it", async () => {
    await at(6, 0, { "o8s-done": ticks(), "o8s-morning": mornings({ rhr: "53", hrv: "60" }), "o8s-log": { "mSw7-tue-check": { a: ["n", "n", "n", "n", "n"] } }, "o8s-ready": { "mSw7-tue": "G" } });
    const nums = pick("Resting heart rate and HRV");
    fireEvent.change(within(nums).getAllByRole("textbox")[0], { target: { value: "58" } });
    expect(saved("o8s-log")["mSw7-tue-check"].a).toEqual(["y", "n", "n", "n", "n"]);
    expect(saved("o8s-ready")["mSw7-tue"]).toBe("Y");
  });

  it("a low HRV with nothing the app knows of behind it asks the one question, and the answer is kept with the morning", async () => {
    await at(6, 0, { "o8s-done": ticks(), "o8s-morning": mornings({ rhr: "53", hrv: "50" }) });
    const nums = pick("Resting heart rate and HRV");
    expect(within(nums).getByTestId("hrv-said-why").textContent).toBe("No training yesterday to explain it.");
    fireEvent.click(within(within(nums).getByTestId("hrv-ask")).getByRole("button", { name: "NO" }));
    expect(saved("o8s-morning")["2027-02-16"].hrvWhy).toBe("n");
    expect(within(nowCard()).getByTestId("hrv-said-why").textContent).toMatch(/^No reason you know of, so watch for an illness coming/);
  });
});

describe("END WORKOUT and the summary", () => {
  it("the session's last card, once its sets are in, says END WORKOUT; it keeps the time and opens the summary", async () => {
    const log = Object.assign(benchLog(), { "mSw7-tue-actual-start": {at:"03:30",ts:new Date(2027,1,16,3,30).getTime(),d:"2027-02-16"}, "mSw7-tue-s_csrow": { sets: S(32, 8), n: "Chest-supported dumbbell row", d: "2027-02-16" },
      "mSw7-tue-s_dip": { sets: S(10, 6), n: "Weighted dip", d: "2027-02-16" } });
    await at(5, 30, { "o8s-done": Object.assign(ticks(), { "mSw7-tue": ["A", "K", "C", "J", "H", "I", "G"] }), "o8s-ready": { "mSw7-tue": "G" }, "o8s-log": log });
    pick("Chest-Supported Row + Weighted Dip");
    expect(bar().querySelector(".o8-next").textContent).toBe("END WORKOUT");
    vi.setSystemTime(new Date(2027, 1, 16, 5, 32, 0));
    fireEvent.click(bar().querySelector(".o8-next"));
    /* the end time is written just after the tap (after the card's own writes), and the title and the time follow it */
    await waitFor(() => expect(screen.getByTestId("summary-title").textContent).toBe("SESSION ENDED"));
    expect(screen.getByTestId("summary-headline").textContent).toBe("1 estimated strength best today.");
    expect(screen.getByTestId("sum-time").textContent).toMatch(/Time122 minFrom session start · 03:30 to 05:32/);
    expect(screen.getByTestId("sum-bests").textContent).toMatch(/^New bests1/);
    expect(screen.getByTestId("summary-bests").textContent).toMatch(/Bench press/i);
    expect([...document.querySelectorAll("[data-ach]")].map((e) => e.getAttribute("data-ach"))).toContain("best");
    expect(screen.getByTestId("sum-graph-bench").getAttribute("data-chart-points")).toBe("7");
    await waitFor(() => expect(saved("o8s-log")["mSw7-tue-wkend"].at).toBe("05:32"));
    fireEvent.click(screen.getByTestId("summary-close"));
    expect(screen.queryByTestId("workout-summary")).not.toBeInTheDocument();
    /* the session's own button opens it again */
    fireEvent.click(document.querySelector('[data-tile="GYM"]'));
    expect(screen.getByTestId("hero-go").textContent).toBe("WORKOUT SUMMARY");
    fireEvent.click(screen.getByTestId("hero-go"));
    expect(screen.getByTestId("summary-title").textContent).toBe("SESSION ENDED");
  });

  it("END WORKOUT on the GYM page with exercises left asks first; KEEP GOING keeps going; END ANYWAY opens the summary", async () => {
    await at(4, 40, { "o8s-done": Object.assign(ticks(), { "mSw7-tue": ["A", "K", "C"] }), "o8s-ready": { "mSw7-tue": "G" }, "o8s-log": benchLog() });
    wholeDay();
    fireEvent.click(document.querySelector('[data-tile="GYM"]'));
    const end = () => within(screen.getByTestId("end-row")).getByRole("button", { name: "End the workout and see its summary" });
    fireEvent.click(end());
    expect(screen.getByTestId("end-ask").textContent).toMatch(/^5 exercises aren't ticked\. End the workout anyway\?/);
    fireEvent.click(within(screen.getByTestId("end-ask")).getByRole("button", { name: "KEEP GOING" }));
    expect(screen.queryByTestId("end-ask")).not.toBeInTheDocument();
    expect(screen.queryByTestId("workout-summary")).not.toBeInTheDocument();
    fireEvent.click(end());
    fireEvent.click(within(screen.getByTestId("end-ask")).getByRole("button", { name: "END ANYWAY" }));
    expect(screen.getByTestId("workout-summary")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId("summary-title").textContent).toBe("SESSION ENDED"));
    await waitFor(() => expect(saved("o8s-log")["mSw7-tue-wkend"].at).toBe("04:40"));
  });
});

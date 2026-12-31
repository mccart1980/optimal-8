import { openSettingsSection } from "./revised-test-navigation.jsx";
import { openWholeDay } from "./revised-test-navigation.jsx";
import { visibleTabs } from "./revised-test-navigation.jsx";
import { openExerciseRow } from "./revised-test-navigation.jsx";
import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor, fireEvent, within, cleanup } from "@testing-library/react";
import App from "./App.jsx";
import { withNext } from "./better.js";

/* ================================================================
   AM I GETTING BETTER? AND THE NEXT PROGRAMME'S WORKING MAXES
   (brief 58): `npm test` stops unless
   · Progress → Overview opens on "Am I getting better?": movement,
     power, strength, engine and weight, each a verdict and the numbers
     it was made from, or what will fill it
   · the next programme's number for a lift is read as yours when it has
     none or yours was set later; one set after yours stands; and opening
     the app changes nothing stored
   · a level stepped up in the gym is kept with its day
   Made-up numbers throughout. The plan: Strength, Power and Physique
   from Monday 2 November 2026.
   ================================================================ */
const SPP = { booked: false, classic: false, spp: true, fitness: "moderate", rounds: 6, mins: 3, rest: 60, weighIn: "before", emphasis: "none", limit: "76", tol: "1" };
const PREP = Object.assign({}, SPP, { spp: false });
const CI = { booked: true, fight: "2027-03-13", rounds: 6, mins: 3, rest: 60, weighIn: "before", fitness: "good", emphasis: "none" };
const base = (extra) => Object.assign({ macroBase: 1, iron: false, sound: false, autoRest: true, medStage: 1, breathStage: 1, hardLevel: 1, sitLen: 30, v12: true,
  start: "2026-10-26", imStart: "2026-10-26", rangeStart: "2026-10-26", levelStart: "2026-10-26", program: "prep", easyPeak: "180" }, extra || {});
const live = () => base({ plans: [{ from: "2026-10-26", made: "2026-10-25", inputs: PREP }, { from: "2026-11-02", made: "2026-11-01", inputs: Object.assign({}, SPP, { restart: true }) }], season: SPP });
const campNow = () => base({ plans: [{ from: "2027-01-04", made: "2027-01-01", inputs: CI }], season: CI, fightDate: "2027-03-13" });

/* the next programme's numbers older than yours, and two of them missing */
const MAXES = { squat: 140, bench: 100, tbdl: 180, pp: 70, cw_bench: 110, cw_tbdl: 160 };
const HIST = [{ d: "2026-11-01", lift: "squat", kg: 140, src: "entered by hand" }, { d: "2026-11-01", lift: "bench", kg: 100, src: "entered by hand" },
  { d: "2026-11-01", lift: "tbdl", kg: 180, src: "entered by hand" }, { d: "2026-11-01", lift: "pp", kg: 70, src: "entered by hand" },
  { d: "2026-10-20", lift: "cw_bench", kg: 110, src: "by hand" }, { d: "2026-10-20", lift: "cw_tbdl", kg: 160, src: "by hand" },
  { d: "2026-10-01", lift: "squat", kg: 130, src: "entered by hand" }];

async function at(y, m, d, st, store) {
  vi.setSystemTime(new Date(y, m - 1, d, 9, 0, 0));
  localStorage.setItem("o8s-settings", JSON.stringify(st));
  Object.keys(store || {}).forEach((k) => localStorage.setItem(k, JSON.stringify(store[k])));
  render(<App />);
  await waitFor(() => expect(screen.queryByText("LOADING…")).not.toBeInTheDocument());
}
const saved = (k) => JSON.parse(localStorage.getItem(k) || "null");
const progress = () => { fireEvent.click(within(visibleTabs()).getByRole("button", { name: "Progress" }));
  const o = screen.queryByRole("button", { name: "Overview" }); if (o) fireEvent.click(o); return screen.getByTestId("performance-centre"); };
const word = (id) => screen.getByTestId("better-word-" + id).textContent;
const detail = (id) => (screen.queryByTestId("better-detail-" + id) || {}).textContent || "";
const hint = (id) => (screen.queryByTestId("better-hint-" + id) || {}).textContent || "";

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); localStorage.clear(); localStorage.setItem("o8s-migrated", "true"); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("the next programme's working maxes", () => {
  /* the numbers the app reads: the next programme's own card on Progress, where it shows */
  it("the newer number is the one read, and a missing one takes yours; nothing stored changes", async () => {
    await at(2026, 12, 14, live(), { "o8s-maxes": MAXES, "o8s-maxhist": HIST });
    await screen.findAllByRole("navigation", { name: "Tabs" });
    expect(withNext(MAXES, HIST)).toEqual(Object.assign({}, MAXES, { cw_squat: 140, cw_bench: 100, cw_tbdl: 180, cw_pp: 70 }));
    expect(saved("o8s-maxes")).toEqual(MAXES);
    expect(saved("o8s-maxhist")).toEqual(HIST);
    /* and a backup carries what's stored, not what's worked out from it */
    fireEvent.click(within(visibleTabs()).getByRole("button", { name: "More" }));
    fireEvent.click(within(screen.getByTestId("more-menu")).getByRole("button", { name: "Settings" })); openSettingsSection("backup");
    fireEvent.click(screen.getByRole("button", { name: "EXPORT" }));
    await waitFor(() => expect(screen.getByPlaceholderText("Paste a backup here, then tap load").value.length).toBeGreaterThan(50));
    expect(JSON.parse(screen.getByPlaceholderText("Paste a backup here, then tap load").value).maxes).toEqual(MAXES);
  });
  it("a next-programme number set after yours stands", () => {
    const hist = [{ d: "2026-11-20", lift: "cw_squat", kg: 150 }, { d: "2026-11-01", lift: "squat", kg: 140 }];
    expect(withNext({ squat: 140, cw_squat: 150 }, hist).cw_squat).toBe(150);
    /* and without dates to go by, it stands too */
    expect(withNext({ squat: 140, cw_squat: 150 }, []).cw_squat).toBe(150);
  });
  it("inside the camp, the loads come off the newer number: the bench at 100, not the stale 110", async () => {
    await at(2027, 1, 12, campNow(), { "o8s-maxes": MAXES, "o8s-maxhist": HIST });
    fireEvent.click(within(visibleTabs()).getByRole("button", { name: "Progress" }));
    fireEvent.click(screen.getByRole("button", { name: "Camp" }));
    /* each of the camp's four lifts, and the number beside it */
    const shown = ["Back Squat", "Bench Press", "Trap Bar Deadlift", "Push Press"].map((n) => { const el = screen.getAllByText(n).find((e) => e.parentNode && e.parentNode.nextSibling);
      return n + " " + el.parentNode.nextSibling.textContent; });
    expect(shown).toEqual(["Back Squat 140 kg", "Bench Press 100 kg", "Trap Bar Deadlift 180 kg", "Push Press 70 kg"]);
    expect(saved("o8s-maxes")).toEqual(MAXES);
  });
});

describe("Am I getting better?", () => {
  it("Monday 14 December: the five lines, each a verdict and its numbers", async () => {
    await at(2026, 12, 14, live(), {
      "o8s-maxes": MAXES, "o8s-maxhist": HIST,
      "o8s-morning": { "2026-11-01": { kg: "84.0" }, "2026-12-10": { kg: "80.5" } },
      "o8s-log": {
        "move-lv": { lv: { pm_bear: 2, mv_copen: 2 }, h: [{ d: "2026-10-01", id: "mv_copen", by: 1 }, { d: "2026-12-01", id: "pm_bear", by: 1 }] },
        "mSw1-mon-s_bj": { w: "240" }, "mSw6-mon-s_bj": { w: "250" },
        "mSw2-thu-s_tbjump": { bs: "1.9", sets: [{ ok: true, r: "3", w: "40" }] }, "mSw6-thu-s_tbjump": { bs: "1.8", sets: [{ ok: true, r: "3", w: "40" }] },
      } });
    const card = progress();
    expect(within(card).getByText("Are you getting better?")).toBeInTheDocument();
    expect([...card.querySelectorAll("[data-performance]")].map(e=>e.dataset.performance)).toEqual(["strength","power","engine","movement","physique","recovery","consistency"]);
    expect(screen.getByTestId("overview").firstElementChild.contains(card)).toBe(true);
    const tile=id=>card.querySelector('[data-performance="'+id+'"]');
    expect(tile("movement")).toHaveTextContent("2");
    expect(tile("movement")).toHaveTextContent("Levels above the first");
    fireEvent.click(tile("power"));
    expect(card).toHaveTextContent(/Broad jump · 250 cm/);
    expect(card).toHaveTextContent(/240 → 250 cm/);
    expect(card).toHaveTextContent(/Trap bar jump speed \(40 kg\) · 1.80 m\/s/);
    expect(card).toHaveTextContent(/1.9 → 1.8 m\/s/);
    fireEvent.click(tile("strength"));
    [["Squat","140"],["Bench","100"],["Trap bar","180"],["Push press","70"]].forEach(([name,kg])=>expect(card).toHaveTextContent(name+" · "+kg+" kg"));
    expect(card).toHaveTextContent("130 → 140 kg");
    expect(tile("engine")).toHaveTextContent("No readings yet");
    fireEvent.click(tile("engine"));
    for(const n of ["4 × 4 total","4 × 4 distance","Arms-only test","Heart rate drop"])expect(card).toHaveTextContent(n);
    expect(tile("physique")).toHaveTextContent("80.5 kg");
    expect(tile("physique")).toHaveTextContent("84 → 80.5 kg");
    /* the limit, where a number comes from and what's next are in the card's details, not on its face */
    expect(tile("physique")).not.toHaveTextContent("Limit 76 kg");
    fireEvent.click(tile("physique"));expect(card).toHaveTextContent("Limit 76 kg");

  });
  it("with nothing logged: every line says what fills it, and the ladders and maxes say where they stand", async () => {
    await at(2026, 12, 14, live(), { "o8s-maxes": { squat: 140 }, "o8s-maxhist": [{ d: "2026-11-01", lift: "squat", kg: 140 }] });
    const card=progress(), tile=id=>card.querySelector('[data-performance="'+id+'"]');
    expect(tile("movement")).toHaveTextContent("No readings yet");
    expect(tile("power")).toHaveTextContent("No readings yet");
    fireEvent.click(tile("power"));
    for(const name of ["Broad jump","Throw","Push press speed","Trap bar jump speed","Bench throw speed","Landmine push press speed"])expect(card).toHaveTextContent(name);
    expect(tile("strength")).toHaveTextContent("140 kg");
    fireEvent.click(tile("strength"));
    expect(card).toHaveTextContent("Baseline only");
    expect(card).toHaveTextContent("Next: scheduled max test");
    expect(tile("physique")).toHaveTextContent("No readings yet");

  });
  it("a weight at the limit, with its tolerance, is on it", async () => {
    await at(2026, 12, 14, live(), { "o8s-morning": { "2026-11-01": { kg: "80" }, "2026-12-10": { kg: "76.8" } } });
    const card=progress();
    expect(card.querySelector('[data-performance="physique"]')).toHaveTextContent("On the limit ✓");
  });
});

describe("a level stepped in the gym is kept with its day", () => {
  it("Monday 14 December, the movement block: the bear line up a level", async () => {
    await at(2026, 12, 14, live());
    openWholeDay();
    for (let k = 0; k < 8; k++) { const b = document.querySelector("[data-chapter] [aria-expanded=false]"); if (!b) break; fireEvent.click(b); }
    const row = [...document.querySelectorAll("[data-flow-name]")].find((e) => e.getAttribute("data-flow-name") === "The movement block");
    openExerciseRow(row);
    fireEvent.click(within(screen.getByTestId("now-card").querySelector("[data-level-id='pm_bear']")).getByRole("button", { name: "UP" }));
    const rec = saved("o8s-log")["move-lv"];
    expect(rec.lv.pm_bear).toBe(2);
    expect(rec.h).toEqual([{ d: "2026-12-14", id: "pm_bear", by: 1 }]);
  });
});

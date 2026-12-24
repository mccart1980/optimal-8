import { openExerciseRow } from "./revised-test-navigation.jsx";
import { openWholeDay } from "./revised-test-navigation.jsx";
import { visibleTabs } from "./revised-test-navigation.jsx";
import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor, fireEvent, within, cleanup } from "@testing-library/react";
import App from "./App.jsx";
import { BACK_WEEK, BACK_SHARP, BETWEEN_SHARPEN, BETWEEN_TABLE_NOTE } from "./camp.js";
import { BETWEEN_INTRO, BETWEEN_RULES, BACK_IN_EASY } from "./prep.js";
import { planWords } from "./season-ui.jsx";

/* ================================================================
   BRIEF 40, ON THE SCREENS — between two fights. The easy week's
   Thursday and its back-in Saturday, the Saturday on a morning that
   isn't green, the first week back and its sharpen-shaped Saturday,
   and the sharpen week with no retests and its rehearsal on a
   Thursday. The fights, the weights and the answers are made up:
   Saturday 1 May, Saturday 22 May and Wednesday 9 June 2027.
   ================================================================ */
const F = (fight) => ({ fight, rounds: 6, mins: 2, rest: 60 });
const SERIES = Object.assign({ booked: true, classic: false, spp: true, weighIn: "before", fitness: "low", emphasis: "durability" }, F("2027-05-01"), { more: [F("2027-05-22"), F("2027-06-09")] });
const plans = [{ from: "2027-02-22", made: "2027-02-20", inputs: SERIES }];
const HEAD = { "2027-05-01": { a: "no", at: "2027-05-02" }, "2027-05-22": { a: "no", at: "2027-05-23" } };
const settings = (extra) => JSON.stringify(Object.assign({ start: "2026-09-28", macroBase: 1, iron: false, sound: false, autoRest: true, medStage: 1, breathStage: 1, hardLevel: 1, sitLen: 30,
  imStart: "2026-09-28", levelStart: "2026-09-28", v12: true, program: "spp", plans, season: SERIES, fightDate: SERIES.fight, head: HEAD }, extra || {}));
const MAXES = { cw_squat: 140, cw_tbdl: 160, cw_bench: 100 };
async function mount(y, m, d, store, st) {
  vi.setSystemTime(new Date(y, m - 1, d, 6, 0, 0));
  localStorage.setItem("o8s-settings", settings(st));
  localStorage.setItem("o8s-maxes", JSON.stringify(MAXES));
  Object.keys(store || {}).forEach((k) => localStorage.setItem(k, JSON.stringify(store[k])));
  render(<App />);
  await waitFor(() => expect(screen.queryByText("LOADING…")).not.toBeInTheDocument());
}
const saved = (k) => JSON.parse(localStorage.getItem(k) || "{}");
const title = () => screen.getByTestId("app-title").textContent;
const hero = () => screen.getByTestId("hero-title").textContent;
const nowCard = () => screen.getByTestId("now-card");
const nowName = () => screen.getByTestId("card-name").textContent;
const more = (name) => { fireEvent.click(within(visibleTabs()).getByRole("button", { name: "More" })); fireEvent.click(screen.getByRole("button", { name })); };
/* the whole day, every chapter open: the rows' names in order */
function wholeDay() {
  openWholeDay();
  for (let k = 0; k < 8; k++) { const b = document.querySelector("[data-chapter] [aria-expanded=false]"); if (!b) break; fireEvent.click(b); }
  return [...document.querySelectorAll("[data-flow-name]")].map((e) => e.getAttribute("data-flow-name"));
}
const rowText = (name) => { wholeDay(); const r = [...document.querySelectorAll("[data-flow-name]")].find((e) => e.getAttribute("data-flow-name") === name); if (!r) throw new Error("no row " + name + " in " + wholeDay().join(" | ")); return r.textContent; };
function pick(name) {
  wholeDay();
  const row = [...document.querySelectorAll("[data-flow-name]")].find((e) => e.getAttribute("data-flow-name") === name);
  if (!row) throw new Error("no row " + name + " in " + wholeDay().join(" | "));
  openExerciseRow(row);
  return nowCard();
}
/* a day's line on the week page: its heading, minutes, title and count */
const weekRow = label => [...document.querySelectorAll("[data-week-session]")].find(b=>b.getAttribute("aria-label").startsWith(label)).getAttribute("aria-label");
const page = () => document.body.textContent;

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); localStorage.clear(); localStorage.setItem("o8s-migrated", "true"); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("the easy week between two fights", () => {
  it("Thursday: the easy 40 minutes, one set of four Nordic curls, the lower pushes at 7 out of 10", async () => {
    await mount(2027, 5, 6);
    expect(title()).toBe("Between fights · The easy week");
    expect(hero()).toBe("Base, Easy");
    const rows = wholeDay();
    expect(rows.indexOf("Base — easy, nose only")).toBeGreaterThanOrEqual(0);
    expect(rows.indexOf("Nordic Curls")).toBeGreaterThan(rows.indexOf("Base — easy, nose only"));
    expect(rows.indexOf("Achilles pushes")).toBeGreaterThan(rows.indexOf("Nordic Curls"));
    expect(rowText("Nordic Curls")).toMatch(/1 × 4/);
    expect(rowText("Knee pushes")).toMatch(/7 out of 10/);
    /* the card says how to do it, and carries the pain stop */
    const card = pick("Nordic Curls");
    expect(nowName()).toBe("Nordic Curls");
    expect(card.textContent).toMatch(/Kneel/);
    expect(within(card).getByRole("button", { name: /Hurts more than 3 out of 10/ })).toBeInTheDocument();
  });

  it("Saturday is the back-in session: the build-up runs, the jumps, the throws, the lifts at 75% of the working maxes, chin-ups, the lower pushes", async () => {
    await mount(2027, 5, 8);
    expect(title()).toBe("Between fights · The easy week");
    expect(hero()).toBe("The Back-In Session");
    expect(page()).toMatch(/47 min/);
    const rows = wholeDay();
    const want = ["The movement block", "Box Jumps", "The Four Punch Throws", "Back Squat", "Trap Bar Deadlift", "Bench Press", "Weighted Chin-Ups", "Achilles pushes", "Knee pushes"];
    expect(rows.filter((n) => want.indexOf(n) >= 0)).toEqual(want);
    expect(rows.some((n) => /Sprint|Nordic|Easy walk or ride/.test(n))).toBe(false);
    expect(rowText("Box Jumps")).toMatch(/3 × 3/);
    expect(rowText("The Four Punch Throws")).toMatch(/1 round/);
    expect(rowText("Back Squat")).toMatch(/2 × 3 · 105 kg/);            /* 75% of 140 */
    expect(rowText("Trap Bar Deadlift")).toMatch(/2 × 3 · 120 kg/);     /* 75% of 160 */
    expect(rowText("Bench Press")).toMatch(/2 × 3 · 75 kg/);            /* 75% of 100 */
    expect(rowText("Weighted Chin-Ups")).toMatch(/2 × 5/);
    expect(rowText("Knee pushes")).toMatch(/7 out of 10/);
    /* the warm-up names the build-up runs and says what they are */
    const wu = pick("The movement block");
    expect(wu.textContent).toMatch(/Build-up runs to 80%/);
    expect(wu.textContent).toMatch(/Three 20-metre runs getting faster: about 60%, 70% and 80% of top speed/);
    expect(wu.textContent).not.toMatch(/90%/);
    /* a lift's card opens at the 75% weight, with its warm-up sets above it */
    const sq = pick("Back Squat");
    expect(sq.textContent).toMatch(/105/);
    expect(within(sq).getByTestId("lift-ramp").textContent).toBe("Ramp · bar × 5 · 70 kg × 3 · a minute between");
  });

  it("only on a green morning: two yes answers make it yellow, and Saturday stays easy", async () => {
    await mount(2027, 5, 8);
    expect(hero()).toBe("The Back-In Session");
    fireEvent.click(screen.getByRole("button",{name:"Open Gym",exact:true}));
    fireEvent.click(screen.getByTestId("hero-go"));
    const check=screen.getByTestId("gym-inline-check");
    fireEvent.click(within(check).getByTestId("readiness-individual"));
    const yes=within(check).getAllByRole("button",{name:"YES",exact:true}), no=within(check).getAllByRole("button",{name:"NO",exact:true});
    fireEvent.click(yes[0]); fireEvent.click(yes[1]); fireEvent.click(no[2]); fireEvent.click(no[3]); fireEvent.click(no[4]);
    expect(saved("o8s-ready")["mTw1-sat"]).toBe("Y");
    expect(document.body.textContent).toContain("Easy Today");
    const rows = wholeDay();
    expect(hero()).toBe("Easy Today");
    expect(rows).toContain("Easy walk or ride");
    ["Box Jumps", "The Four Punch Throws", "Back Squat", "Trap Bar Deadlift", "Bench Press", "Weighted Chin-Ups", "Achilles pushes", "Knee pushes"].forEach((n) => expect([n, rows.indexOf(n)]).toEqual([n, -1]));
    /* the week page reads the same day the same way */
    more("This week");
    expect(weekRow("SATURDAY · 8 May")).toMatch(/40 MIN/);
    expect(weekRow("SATURDAY · 8 May")).toMatch(/Easy today — the back-in session runs only on a green morning/);
  });

  it("a green morning runs it", async () => {
    await mount(2027, 5, 8);
    fireEvent.click(screen.getByRole("button",{name:"Open Gym",exact:true}));
    fireEvent.click(screen.getByTestId("hero-go"));
    fireEvent.click(screen.getByTestId("readiness-all-no"));
    expect(saved("o8s-ready")["mTw1-sat"]).toBe("G");
    expect(screen.getByRole("button",{name:"CONTINUE TO WORKOUT",exact:true})).toBeInTheDocument();
    expect(wholeDay()).toContain("Back Squat");
    expect(hero()).toBe("The Back-In Session");
  });

  it("the week's page says what the week is, in its own words", async () => {
    await mount(2027, 5, 6);
    more("This week");
    expect(page()).toContain("THE EASY WEEK BETWEEN FIGHTS");
    expect(page()).toContain(BETWEEN_INTRO);
    BETWEEN_RULES.forEach((r) => expect(page()).toContain(r));
    expect(page()).not.toMatch(/until the strap says you're back/);
    expect(page()).not.toMatch(/THE TWO EASY WEEKS/);
    expect(weekRow("THURSDAY · 6 May")).toMatch(/Base, easy — then one set of Nordic curls/);
    expect(weekRow("SATURDAY · 8 May")).toMatch(/47 MIN/);
    expect(weekRow("SATURDAY · 8 May")).toMatch(/The back-in session — /);
  });

  it("the easy weeks after the last fight are the transition as it was", async () => {
    await mount(2027, 6, 19, null, { head: Object.assign({}, HEAD, { "2027-06-09": { a: "no", at: "2027-06-10" } }) });
    expect(title()).not.toMatch(/Between fights/);
    const rows = wholeDay();
    expect(rows).toContain("Easy walk or ride");
    expect(rows).not.toContain("Back Squat");
    more("This week");
    expect(page()).toContain("THE TWO EASY WEEKS");
    expect(page()).toMatch(/until the strap says you're back/);
  });
});

describe("the first week back", () => {
  it("the plan line calls it that", () => {
    expect(planWords("Then the fight on Sat 22 May, 6 × 2: the easy week, then E1 · FW. Then the fight on Wed 9 Jun, 6 × 2: the easy week, then S · FW."))
      .toBe("Then the fight on Sat 22 May, 6 × 2: the easy week, then the first week back · fight week. Then the fight on Wed 9 Jun, 6 × 2: the easy week, then sharpen · fight week.");
    expect(planWords("Then the fight on Sat 12 Jun, 6 × 2: the easy week, then B3 · E1 · E2 · S · FW.")).toBe("Then the fight on Sat 12 Jun, 6 × 2: the easy week, then the first week back · engine · last hard week · sharpen · fight week.");
    /* a camp's own engine week keeps its name, and the easy week with fight week straight after it reads as before */
    expect(planWords("the short-notice camp from Mon 8 Mar: F · E1 · E2 · S · FW.")).toBe("the short-notice camp from Mon 8 Mar: foundation · engine · last hard week · sharpen · fight week.");
    expect(planWords("Then the fight on Sat 5 Jun, 6 × 2: the easy week, then FW.")).toBe("Then the fight on Sat 5 Jun, 6 × 2: the easy week, then fight week.");
  });
  it("is named, and its page says what stays and what's cut", async () => {
    await mount(2027, 5, 11);
    expect(title()).toBe("Between fights · E1 · First Week Back");
    more("This week");
    expect(page()).toContain("BETWEEN FIGHTS · FIRST WEEK BACK");
    expect(page()).toContain(BACK_WEEK + " " + BACK_SHARP + " Sunday is the fight-day rehearsal.");
    expect(page()).toContain("Between fights — every number, every week, with dates");
    expect(page()).toContain("E1 · FW — 6 × 2, 60 s rest, durability.");
    expect(page()).toContain(BETWEEN_TABLE_NOTE);
    expect(page()).not.toMatch(/WEEKS 6–8 · PEAK/);
    /* 52 before the tendon system; its ankle three adds 9, and 15 in a hold block (brief 50): 15 May is in one */
    expect(weekRow("SATURDAY · 15 May")).toMatch(/67 MIN/);
    expect(weekRow("SATURDAY · 15 May")).toMatch(/SPEED MICRODOSE · 25 min — fast, nothing tired, done/);
    expect(weekRow("SATURDAY · 15 May")).not.toMatch(/LONG SESSION/);
    expect(weekRow("SUNDAY · 16 May")).toMatch(/THE ROUNDS/);
  });

  it("Tuesday and Thursday keep their engine sessions; Wednesday has three sled runs and Nordic curls 2 × 4", async () => {
    await mount(2027, 5, 11);
    expect(wholeDay()).toContain("REPEAT BURSTS");
    cleanup();
    await mount(2027, 5, 13);
    expect(wholeDay().some((n) => /^40-SECOND REPEATS/.test(n))).toBe(true);
    cleanup();
    await mount(2027, 5, 12);
    expect(rowText("Heavy Sled")).toMatch(/3 × 20 m/);
    expect(rowText("Nordic Curls")).toMatch(/2 × 4/);
    expect(rowText("Trap Bar Deadlift")).toMatch(/2 × 3 · 135 kg/);      /* 85% of 160, to the nearest 2.5 */
    expect(rowText("Bench Press")).toMatch(/2 × 3 · 85 kg/);
  });

  it("its Saturday is the speed session and the movement work, and nothing else", async () => {
    await mount(2027, 5, 15);
    expect(hero()).toBe("Speed Microdose · 25 Min");
    const rows = wholeDay();
    /* from 14 December the tendon system: the lower tendons (knee bent) and the ankle three in the lower pushes' place, in its holds weeks here */
    const gym = ["The movement block", "3 × 20 m @ 90%", "Box jumps", "Rotational throws", "Bench throws", "Single-leg seated calf hold", "Single-leg knee hold", "Ankle turn-out hold", "Ankle turn-in hold", "Toe pull hold", "Copenhagen lifts", "Star side plank"];
    expect(rows.filter((n) => gym.indexOf(n) >= 0)).toEqual(gym);
    expect(rows.filter((n) => /Squat|Flying|Stance|Close and Plant|Landing|Depth|Bound|Carry|Neck|Leg Raise|Push Press/i.test(n))).toEqual([]);
  });

  it("its Sunday is the rehearsal", async () => {
    await mount(2027, 5, 16);
    expect(wholeDay()).toContain("THE FIGHT-DAY REHEARSAL");
  });
});

describe("the sharpen week between two fights", () => {
  it("has no retests on Tuesday", async () => {
    await mount(2027, 6, 1);
    expect(title()).toBe("Between fights · S · Sharpen");
    const rows = wholeDay();
    expect(rows.filter((n) => /retest/i.test(n))).toEqual([]);
    expect(rows).toContain("REPEAT BURSTS · ONE SET");
    more("This week");
    expect(page()).toContain("BETWEEN FIGHTS · SHARPEN");
    expect(page()).toContain(BETWEEN_SHARPEN);
    expect(page()).not.toMatch(/RETESTS/);
  });

  it("a Thursday rehearsal is Thursday's, at a weekday's start time", async () => {
    await mount(2027, 6, 3);
    expect(wholeDay()).toContain("THE FIGHT-DAY REHEARSAL");
    expect(within(screen.getByTestId("session-hero")).getByText("START",{exact:true}).nextElementSibling.textContent).toBe("03:30");
    more("This week");
    expect(weekRow("THURSDAY · 3 Jun")).toContain("THURSDAY");
    expect([...document.querySelectorAll("[data-week-session]")].some(b=>b.getAttribute("aria-label").startsWith("SUNDAY · 3 Jun"))).toBe(false);
    expect(weekRow("SATURDAY · 5 Jun")).toMatch(/SPEED MICRODOSE · 25 min/);
  });
});

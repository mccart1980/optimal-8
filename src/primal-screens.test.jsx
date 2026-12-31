import { setButton } from "./revised-test-navigation.jsx";
import { openWholeDay } from "./revised-test-navigation.jsx";
import { openExerciseRow } from "./revised-test-navigation.jsx";
import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor, fireEvent, within, cleanup } from "@testing-library/react";
import App from "./App.jsx";

/* BRIEF 47 on the screen, from Monday 14 December 2026: primal movement
   in the movement block and the evenings, every tendon area's third
   session at home, and in Strength, Power and Physique the abs moved up
   and the new pairs. The plan in use: Prep from 26 October, Strength,
   Power and Physique from Monday 2 November, so 14 December is its week
   7, MOVE's week 5 and the tendon work's week 4. */
const SPP = { booked: false, classic: false, spp: true, fitness: "moderate", rounds: 6, mins: 3, rest: 60, weighIn: "before", emphasis: "none" };
const PREP = Object.assign({}, SPP, { spp: false });
const CI = { booked: true, fight: "2027-03-13", rounds: 6, mins: 3, rest: 60, weighIn: "before", fitness: "good", emphasis: "none" };
const MAXES = { squat: 140, bench: 100, tbdl: 180, pp: 70, cw_squat: 120, cw_tbdl: 160, cw_bench: 90, cw_pp: 60 };
const base = (extra) => Object.assign({ macroBase: 1, iron: false, sound: false, autoRest: true, medStage: 1, breathStage: 1, hardLevel: 1, sitLen: 30, v12: true,
  start: "2026-10-26", imStart: "2026-10-26", rangeStart: "2026-10-26", levelStart: "2026-10-26", program: "prep", easyPeak: "180" }, extra || {});
const live = (extra) => base(Object.assign({ plans: [{ from: "2026-10-26", made: "2026-10-25", inputs: PREP }, { from: "2026-11-02", made: "2026-11-01", inputs: Object.assign({}, SPP, { restart: true }) }], season: SPP }, extra || {}));
const prepNow = () => base({ plans: [{ from: "2026-11-30", made: "2026-11-29", inputs: PREP }], season: PREP });
const campNow = (x) => base(Object.assign({ plans: [{ from: "2027-01-04", made: "2027-01-01", inputs: CI }], season: CI, fightDate: "2027-03-13" }, x || {}));

async function at(y, m, d, st, store) {
  vi.setSystemTime(new Date(y, m - 1, d, 6, 0, 0));
  localStorage.setItem("o8s-settings", JSON.stringify(st));
  localStorage.setItem("o8s-maxes", JSON.stringify(MAXES));
  Object.keys(store || {}).forEach((k) => localStorage.setItem(k, JSON.stringify(store[k])));
  render(<App />);
  await waitFor(() => expect(screen.queryByText("LOADING…")).not.toBeInTheDocument());
}
/* the whole day, every chapter open: the rows' names in order */
function wholeDay() {
  openWholeDay();
  for (let k = 0; k < 8; k++) { const b = document.querySelector("[data-chapter] [aria-expanded=false]"); if (!b) break; fireEvent.click(b); }
  /* (brief 60) the rows sit on four pages: the day's own order is their data-flow-seq */
  return [...document.querySelectorAll("[data-flow-name]")].sort((a, b) => a.dataset.flowSeq - b.dataset.flowSeq).map((e) => e.getAttribute("data-flow-name"));
}
/* make one row the NOW card */
function pick(name) {
  wholeDay();
  const row = [...document.querySelectorAll("[data-flow-name]")].find((e) => e.getAttribute("data-flow-name") === name);
  if (!row) throw new Error("no row " + name + " in " + wholeDay().join(" | "));
  openExerciseRow(row);
  return screen.getByTestId("now-card");
}
const again = () => { cleanup(); localStorage.clear(); localStorage.setItem("o8s-migrated", "true"); };
const pres = (card) => within(card).getAllByTestId("card-pres").map((e) => e.textContent);
const sl = (rows, a, n) => rows.slice(rows.indexOf(a), rows.indexOf(a) + n);
const lvl = (card) => within(card).queryAllByTestId("routine-level").map((e) => e.textContent);
const levelIds = (card) => [...card.querySelectorAll("[data-level-id]")].map((e) => e.getAttribute("data-level-id"));
const next = (card, n) => { for (let k = 0; k < n; k++) fireEvent.click(within(card).getByRole("button", { name: "Next card" })); };
const logKeys = () => Object.keys(JSON.parse(localStorage.getItem("o8s-log") || "{}"));
/* the evening's movement and tendon rows, in order */
const EVE = /^(RANGE|THE KEEP|Primal practice|Primal flow [AB] · |Session [AB] · |The home pushes · |The hip pair at home|The upper pushes)/;
const evening = () => wholeDay().filter((r) => EVE.test(r));

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); localStorage.clear(); localStorage.setItem("o8s-migrated", "true"); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("the mornings: the movement block", () => {
  it("Monday 7 December the block as it was; Monday 14 December the primal block at the same 8 minutes: wrist rocks, the bear line and the squat line with their levels, the Cossacks and the box jumps still in it", async () => {
    await at(2026, 12, 7, live());
    let b = pick("The movement block");
    expect(pres(b)[0]).toBe("8 min · hips, knees and lower back");
    expect([/Bird dog/.test(b.textContent), /90\/90 hip switches/.test(b.textContent), /The bear line/.test(b.textContent)]).toEqual([true, true, false]);
    again();
    await at(2026, 12, 14, live());
    b = pick("The movement block");
    expect(pres(b)[0]).toBe("8 min · crawl and squat, then the hips");
    const t = b.textContent;
    expect([/Bird dog/.test(t), /90\/90 hip switches/.test(t)]).toEqual([false, false]);
    ["Easy bike", "Wrist rocks", "The bear line", "The squat line", "Cossack squats", "three easy box jumps"].forEach((n, i, a) => { expect([n, t.indexOf(n) >= 0]).toEqual([n, true]); if (i) expect(t.indexOf(n)).toBeGreaterThan(t.indexOf(a[i - 1])); });
    expect(t).toMatch(/The bear line\s*2 × 10 m · or 30 s each\s*LEVEL 1 OF 6 — Bear walk: on hands and feet, knees bent and off the floor/);
    expect(t).toMatch(/The squat line\s*2 × 10 m · or 30 s each\s*LEVEL 1 OF 7 — Low walk: hands at your chest/);
    const wrist=within(b).getByRole("button",{name:"Tick Wrist rocks",exact:true}).parentElement;
    expect(wrist).toHaveTextContent("10 with your fingers forward · 10 with your fingers turned back");
    /* the instruction is on the row, with nothing to open; a move with a level says how in its level, and more behind a tap */
    expect(within(wrist).getByText(/On all fours, palms flat, arms straight/)).toBeVisible();
    expect(within(wrist).queryByText("How to move")).toBeNull();
    expect(within(b).getAllByText("How to move").length).toBeGreaterThan(1);
  });
  it("a line shows the level it's on: the bear line at level 3 is the low tiger crawl", async () => {
    await at(2026, 12, 15, live(), { "o8s-log": { "move-lv": { lv: { pm_bear: 3, pm_crab: 2 } } } });
    const b = pick("The movement block");
    expect(pres(b)[0]).toBe("8 min · crawl and crab, then the shoulders");
    expect(b.textContent).toMatch(/LEVEL 3 OF 6 — Low tiger crawl: the bear walk with your knees an inch off the floor/);
    expect(b.textContent).toMatch(/LEVEL 2 OF 4 — Table crab walk: /);
  });
  /* Saturday 12 December is one of THE EARLY START's days (brief 51): the last Saturday of the old block is 5 December */
  it("the week's blocks: Wednesday three lengths of three lines, Thursday one of two, Saturday 8 minutes (7 on Saturday 5 December, 8 already on the 12th), Sunday with the get-up and the carry", async () => {
    await at(2026, 12, 16, live());
    let b = pick("The movement block");
    expect(pres(b)[0]).toBe("9 min · crawl, crab and squat");
    expect((b.textContent.match(/3 × 10 m · or 30 s each/g) || []).length).toBe(3);
    again();
    await at(2026, 12, 17, live());
    b = pick("The movement block");
    expect(pres(b)[0]).toBe("12 min · crawl, squat and sprint prep");
    expect((b.textContent.match(/1 × 10 m · or 30 s/g) || []).length).toBe(2);
    expect([/Leg swings/.test(b.textContent), /World's greatest stretch/.test(b.textContent), /A-skips/.test(b.textContent), /Hip airplanes/.test(b.textContent)]).toEqual([true, true, true, false]);
    again();
    await at(2026, 12, 5, live());
    expect(pres(pick("The movement block"))[0]).toBe("7 min · mid-back and shoulders");
    again();
    await at(2026, 12, 12, live());
    expect(pres(pick("The movement block"))[0]).toBe("8 min · crawl and crab, then the shoulders");
    again();
    await at(2026, 12, 19, live());
    expect(pres(pick("The movement block"))[0]).toBe("8 min · crawl and crab, then the shoulders");
    again();
    await at(2026, 12, 20, live());
    b = pick("The movement block");
    expect(pres(b)[0]).toBe("10 min · crawl, crab and the whole body");
    expect([/Turkish get-up/.test(b.textContent), /Suitcase carry/.test(b.textContent), /Band pull-apart/.test(b.textContent)]).toEqual([true, true, false]);
  });
  it("Prep, Monday 14 December: its own block at its own 9 minutes, crawl, crab and squat, the ring hold and the dips its last rows; the Monday before, hips, ankles and overhead", async () => {
    await at(2026, 12, 7, prepNow());
    expect(pres(pick("The movement block"))[0]).toBe("9 min · hips, ankles and overhead");
    again();
    await at(2026, 12, 14, prepNow());
    const b = pick("The movement block");
    expect(pres(b)[0]).toBe("9 min · crawl, crab and squat");
    const t = b.textContent;
    ["Wrist rocks", "The bear line", "The crab line", "The squat line", "Ring support hold", "Bodyweight dips"].forEach((n, i, a) => { expect([n, t.indexOf(n) >= 0]).toEqual([n, true]); if (i) expect(t.indexOf(n)).toBeGreaterThan(t.indexOf(a[i - 1])); });
    expect(/Goblet squat pry/.test(t)).toBe(false);
  });
});

describe("the evenings: primal practice, RANGE and the two flows", () => {
  /* THE EARLY START (brief 51): primal movement ran from Friday 11 December, so the last evenings before it are that week's Thursday and the weekend before */
  it("the last evenings before: Saturday 5 December RANGE with its 26 cards, Sunday 6 December Session B, Thursday 10 December the upper pushes and RANGE; nothing primal and no home pushes", async () => {
    await at(2026, 12, 5, live());
    expect(evening()).toEqual(["RANGE"]);
    expect(pick("RANGE").textContent).toMatch(/CARD 1 OF 26/);
    again();
    await at(2026, 12, 6, live());
    expect(evening()).toEqual(["Session B · shoulders, mid-back, neck, wrists, ankles"]);
    again();
    await at(2026, 12, 10, live());
    expect(wholeDay().filter((r) => /pushes|Primal|RANGE|Session/.test(r))).toEqual(["Achilles pushes", "Knee pushes", "The upper pushes", "RANGE"]);
  });
  it("started early: Friday 11 December the forearm pushes, the practice and RANGE; Saturday 12 the practice and RANGE; Sunday 13 primal flow B", async () => {
    await at(2026, 12, 11, live());
    expect(wholeDay().filter((r) => /home pushes|Primal|RANGE|Session|upper pushes/.test(r))).toEqual(["The home pushes · forearms", "Primal practice", "RANGE"]);
    expect(pres(pick("Primal practice"))[0]).toBe("11 min");
    expect(pres(pick("RANGE"))[0]).toBe("25 min");
    expect(pres(pick("The home pushes · forearms"))[0]).toBe("14 min · 8 out of 10, the first two weeks");
    again();
    await at(2026, 12, 12, live());
    expect(evening()).toEqual(["Primal practice", "RANGE"]);
    again();
    await at(2026, 12, 13, live());
    expect(evening()).toEqual(["Primal flow B · the shoulders and the spine"]);
    expect(pres(pick("Primal flow B · the shoulders and the spine"))[0]).toBe("31 min");
  });
  it("Monday 14 December: primal practice, 10 minutes and six cards, then RANGE, 17 minutes and fourteen cards", async () => {
    await at(2026, 12, 14, live());
    expect(evening()).toEqual(["Primal practice", "RANGE"]);
    const p = pick("Primal practice");
    expect(pres(p)[0]).toBe("11 min");
    expect(p.textContent).toMatch(/CARD 1 OF 7WRIST PREP/);
    next(p, 1);
    expect(p.textContent).toMatch(/CARD 2 OF 7DOWN DOG AND COBRA/);
    next(p, 1);
    expect(p.textContent).toMatch(/CARD 3 OF 7THE LONG LINE/);
    expect(lvl(p)[0]).toMatch(/^LEVEL 1 OF 4 — High bear walk: hands and feet on the floor, hips high/);
    next(p, 3);
    expect(p.textContent).toMatch(/CARD 6 OF 7THE ROLLS/);
    expect(lvl(p)[0]).toMatch(/^LEVEL 1 OF 6 — Reaching roll: lie on your back, arms long above your head/);
    next(p, 1);
    expect(p.textContent).toMatch(/CARD 7 OF 7THE FLOW/);
    expect(lvl(p)[0]).toMatch(/^LEVEL 1 OF 10 — Flow 1, bear and crab: four steps of the bear walk/);
    expect(levelIds(p)).toEqual(["pm_long", "pm_ape", "pm_switch", "pm_roll", "pm_flow"]);
    const r = pick("RANGE");
    expect(pres(r)[0]).toBe("25 min");
    expect(r.textContent).toMatch(/CARD 1 OF 20/);
    expect(r.textContent).toMatch(/90\/90 — RIGHT LEG IN FRONT/);
    next(r, 6);
    expect(r.textContent).toMatch(/CARD 7 OF 20FROG/);
    next(r, 1);
    expect(r.textContent).toMatch(/CARD 8 OF 20LOWER BACK ROTATION — KNEES TO THE RIGHT/);
  });
  it("a level goes up with its button, shows on the card, and stays: the flow to its second level", async () => {
    await at(2026, 12, 14, live());
    let p = pick("Primal practice");
    fireEvent.click(within(p.querySelector("[data-level-id='pm_flow']")).getByRole("button", { name: /UP/ }));
    expect(within(p.querySelector("[data-level-id='pm_flow']")).getByTestId("move-level-line").textContent).toMatch(/^LEVEL 2 OF 10 — Flow 2, add the squat: /);
    expect(JSON.parse(localStorage.getItem("o8s-log"))["move-lv"].lv.pm_flow).toBe(2);
    cleanup();
    /* the next evening, and Wednesday's flow, carry it */
    await at(2026, 12, 15, live());
    p = pick("Primal practice");
    next(p, 6);
    expect(lvl(p)[0]).toMatch(/^LEVEL 2 OF 10 — Flow 2, add the squat: /);
    cleanup();
    await at(2026, 12, 16, live());
    const a = pick("Primal flow A · the hips and the floor");
    expect(within(a.querySelector("[data-level-id='pm_flow']")).getByTestId("move-level-line").textContent).toMatch(/^LEVEL 2 OF 10 — /);
  });
  it("Wednesday 16 December: primal flow A in Session A's place, 37 minutes and twenty-four cards, every line on it with its level; no RANGE that night", async () => {
    await at(2026, 12, 16, live());
    expect(evening()).toEqual(["The home pushes · calves and knees", "Primal flow A · the hips and the floor"]);
    const a = pick("Primal flow A · the hips and the floor");
    expect(pres(a)[0]).toBe("37 min");
    expect(a.textContent).toMatch(/CARD 1 OF 24WRIST PREP/);
    expect(levelIds(a)).toEqual(["mv_squat", "pm_long", "pm_bear", "pm_crab", "pm_squat", "pm_ape", "pm_switch", "pm_roll", "pm_flow", "mv_kneel", "mv_floor", "mv_slr"]);
    next(a, 4);
    expect(a.textContent).toMatch(/CARD 5 OF 24FLOOR HIP EXTENSIONREPS 8No clock: do the reps at your own pace, then tap DONE\.DONEHOW TO DO ITFrom the deep squat/);
    next(a, 7);
    expect(a.textContent).toMatch(/CARD 12 OF 24THE ROLLS/);
    next(a, 1);
    expect(a.textContent).toMatch(/CARD 13 OF 24THE FLOW/);
    next(a, 2);
    expect(a.textContent).toMatch(/CARD 15 OF 24FLOOR TO STANDINGREPS 5No clock: do the reps at your own pace, then tap DONE\.DONEHOW TO DO ITSit cross-legged on the floor, then stand up, slowly/);
    expect(lvl(a)[0]).toBe("LEVEL 1 OF 2 — One hand");
    next(a, 1);
    expect(a.textContent).toMatch(/CARD 16 OF 24SEATED HIP MARCHREPS 2 × 8 EACH LEGNo clock: do the reps at your own pace, then tap DONE\.DONEHOW TO DO ITSit tall on the floor/);
    next(a, 8);
    expect(a.textContent).toMatch(/CARD 24 OF 24CHILD'S POSE, ARMS LONG/);
  }, 90000); // 23 sequential full-card advances under jsdom; keep every assertion.
  it("brief 49: the seated hip march carries the level earned on Session A's lift-offs, and its list says its new name; the new levels show on their lines", async () => {
    await at(2026, 12, 16, live(), { "o8s-log": { "move-lv": { lv: { mv_slr: 3, pm_squat: 7, pm_long: 4, pm_roll: 4, pm_switch: 6 } } } });
    const a = pick("Primal flow A · the hips and the floor");
    const lv = (id) => within(a.querySelector("[data-level-id='" + id + "']")).getByTestId("move-level-line").textContent;
    expect(lv("mv_slr")).toBe("LEVEL 3 OF 3 — Hands off the floor");
    expect(lv("pm_squat")).toMatch(/^LEVEL 7 OF 7 — Cossack flow: feet wide, hands up in front of your chest\./);
    expect(lv("pm_long")).toMatch(/^LEVEL 4 OF 4 — Hindu push-up: hands and feet on the floor, hips high, legs straight\./);
    expect(lv("pm_roll")).toMatch(/^LEVEL 4 OF 6 — Shoulder roll from kneeling: on a mat or grass, never a hard floor\./);
    expect(lv("pm_switch")).toMatch(/^LEVEL 6 OF 7 — Bear to crab with a hop: the bear to crab switch as one quick movement\./);
    expect(a.textContent).toMatch(/Seated hip march/);
  });
  it("brief 50: Monday 14 December's RANGE runs the new holds on the clock in their places, the rolls' level goes up with its button and Sunday's flow carries it", async () => {
    await at(2026, 12, 14, live());
    const r = pick("RANGE");
    expect(r.textContent).toMatch(/CARD 1 OF 2090\/90 — RIGHT LEG IN FRONTHOLD/);
    expect(r.textContent).toMatch(/At halfway: sit up tall and turn your chest round to the left, towards your back leg/);
    next(r, 6);
    expect(r.textContent).toMatch(/CARD 7 OF 20FROGHOLD/);
    expect(r.textContent).toMatch(/On all fours on a mat, forearms on the floor\. Knees as wide apart as they go/);
    next(r, 6);
    expect(r.textContent).toMatch(/CARD 13 OF 20TOWEL STRETCH — RIGHT HAND ON TOPHOLD/);
    next(r, 1);
    expect(r.textContent).toMatch(/CARD 14 OF 20TOWEL STRETCH — LEFT HAND ON TOPHOLD/);
    next(r, 1);
    expect(r.textContent).toMatch(/CARD 15 OF 20NECK TURNSHOLD/);
    next(r, 1);
    expect(r.textContent).toMatch(/CARD 16 OF 20ONE-LEG BALANCE — RIGHT LEGHOLD/);
    expect(lvl(r)[0]).toBe("LEVEL 1 OF 3 — Eyes open");
    next(r, 2);
    expect(r.textContent).toMatch(/CARD 18 OF 20ONE-LEG REACH — STANDING ON THE RIGHT LEGHOLD/);
    expect(lvl(r)).toEqual([]);
    next(r, 2);
    expect(r.textContent).toMatch(/CARD 20 OF 20CHILD'S POSE, ARMS LONGHOLD/);
    expect(r.textContent).toMatch(/Then walk both hands over to the right until your left side stretches, three breaths; then over to the left\./);
    expect(levelIds(r)).toEqual(["mv_balance"]);
    /* the rolls' ladder, from the practice */
    const p = pick("Primal practice");
    fireEvent.click(within(p.querySelector("[data-level-id='pm_roll']")).getByRole("button", { name: /UP/ }));
    expect(within(p.querySelector("[data-level-id='pm_roll']")).getByTestId("move-level-line").textContent).toMatch(/^LEVEL 2 OF 6 — Rolling switch: sit in a ball, hugging your shins\./);
    expect(JSON.parse(localStorage.getItem("o8s-log"))["move-lv"].lv.pm_roll).toBe(2);
    cleanup();
    await at(2026, 12, 20, live());
    const b = pick("Primal flow B · the shoulders and the spine");
    expect(within(b.querySelector("[data-level-id='pm_roll']")).getByTestId("move-level-line").textContent).toMatch(/^LEVEL 2 OF 6 — Rolling switch: /);
  });
  it("Sunday 20 December: primal flow B in Session B's place, 31 minutes and eighteen cards, the crab reach, the rolls and the seated reach in it", async () => {
    await at(2026, 12, 20, live());
    expect(evening()).toEqual(["Primal flow B · the shoulders and the spine"]);
    const b = pick("Primal flow B · the shoulders and the spine");
    expect(pres(b)[0]).toBe("31 min");
    next(b, 6);
    expect(b.textContent).toMatch(/CARD 7 OF 18CRAB REACH/);
    next(b, 3);
    expect(b.textContent).toMatch(/CARD 10 OF 18THE ROLLS/);
    next(b, 3);
    expect(b.textContent).toMatch(/CARD 13 OF 18SEATED REACH/);
  });
  it("the range standards all met at MOVE's last test: the primal practice carries on, and RANGE is THE KEEP; one standard short and it's RANGE", async () => {
    const MET = { mv3: "120", mv4_r: "y", mv4_l: "y", mv4_sw: "y", mv5: "y", mv6: "y", mv7_r: "0", mv7_l: "0", mv8_r: "12", mv8_l: "12", mv12_r: "y", mv12_l: "y", mv13_r: "52", mv13_l: "50", mv15_r: "y", mv15_l: "y" };
    const log = (o) => { const L = {}; Object.keys(o).forEach((k) => { L["mSw7-range-" + k] = { w: o[k] }; }); return L; };
    await at(2026, 12, 21, live(), { "o8s-log": log(MET) });
    expect(evening()).toEqual(["Primal practice", "THE KEEP"]);
    again();
    await at(2026, 12, 21, live(), { "o8s-log": log(Object.assign({}, MET, { mv5: "n", mv5_cm: "4" })) });
    expect(evening()).toEqual(["Primal practice", "RANGE"]);
  });
});

describe("the third tendon session, at home", () => {
  it("Strength, Power and Physique's week from 14 December: Tuesday the shoulder pushes and the hip pair, Wednesday the calf and knee pushes, Thursday the ankle pushes, Friday the forearm pushes, each first in the evening; none on Monday, Saturday or Sunday", async () => {
    const want = { 14: ["Primal practice", "RANGE"], 15: ["The home pushes · shoulders", "The hip pair at home", "Primal practice", "RANGE"], 16: ["The home pushes · calves and knees", "Primal flow A · the hips and the floor"],
      17: ["The home pushes · ankles", "Primal practice", "RANGE"], 18: ["The home pushes · forearms", "Primal practice", "RANGE"], 19: ["Primal practice", "RANGE"], 20: ["Primal flow B · the shoulders and the spine"] };
    for (const d of [14, 15, 16, 17, 18, 19, 20]) { await at(2026, 12, d, live()); expect([d, evening()]).toEqual([d, want[d]]); again(); }
    /* and the Tuesday before had none */
    await at(2026, 12, 8, live());
    expect(evening()).toEqual(["The upper pushes", "RANGE"]);
  });
  it("Tuesday 15 December, the shoulder pushes: 9 minutes, two cards, 8 out of 10 for the first two weeks; from 28 December as hard as you can; a red day at half effort", async () => {
    await at(2026, 12, 15, live());
    let c = pick("The home pushes · shoulders");
    expect(pres(c)[0]).toBe("9 min · 8 out of 10, the first two weeks");
    expect(c.textContent).toMatch(/CARD 1 OF 2TURN-OUT PUSH, THEN TURN-IN PUSH/);
    expect(c.textContent).toMatch(/REPS 5 × 4 OF EACH/);
    expect(lvl(c)).toEqual(["8 OUT OF 10, THE FIRST TWO WEEKS"]);
    next(c, 1);
    expect(c.textContent).toMatch(/CARD 2 OF 2THUMBS-UP RAISE PUSH/);
    again();
    await at(2026, 12, 22, live());
    expect(pres(pick("The home pushes · shoulders"))[0]).toBe("9 min · 8 out of 10, the first two weeks");
    again();
    await at(2026, 12, 29, live());
    c = pick("The home pushes · shoulders");
    expect(pres(c)[0]).toBe("9 min · as hard as you can");
    expect(lvl(c)).toEqual(["AS HARD AS YOU CAN"]);
    again();
    await at(2026, 12, 29, live(), { "o8s-ready": { "mSw9-tue": "R" } });
    c = pick("The home pushes · shoulders");
    expect(pres(c)[0]).toBe("9 min · half effort, a red day");
    expect(lvl(c)).toEqual(["HALF EFFORT, A RED DAY"]);
  });
  it("the hip pair at home: 5 minutes, the gym's two cards by level, on a chair or the sofa; its levels are the gym's own and step from here", async () => {
    await at(2026, 12, 15, live(), { "o8s-log": { "move-lv": { lv: { mv_copen: 2 } } } });
    const c = pick("The hip pair at home");
    expect(pres(c)[0]).toBe("5 min · the groin and the outer hip");
    expect(c.textContent).toMatch(/CARD 1 OF 2COPENHAGEN LIFTS/);
    expect(c.textContent).toMatch(/your top leg on the seat of a chair or the sofa/);
    expect(lvl(c)).toEqual(["LEVEL 2 OF 3 — Ankle on the bench"]);
    expect(levelIds(c)).toEqual(["mv_copen", "mv_star"]);
    next(c, 1);
    expect(c.textContent).toMatch(/CARD 2 OF 2STAR SIDE PLANK/);
    expect(lvl(c)).toEqual(["LEVEL 1 OF 3 — From your bottom knee, the top leg straight"]);
    fireEvent.click(within(c.querySelector("[data-level-id='mv_star']")).getByRole("button", { name: /UP/ }));
    expect(lvl(c)).toEqual(["LEVEL 2 OF 3 — From your feet"]);
  });
  it("the calf and knee pushes, the ankle pushes and the forearm pushes: 10, 10 and 14 minutes, their cards in order", async () => {
    await at(2026, 12, 16, live());
    let c = pick("The home pushes · calves and knees");
    expect(pres(c)[0]).toBe("10 min · 8 out of 10, the first two weeks");
    expect(c.textContent).toMatch(/CARD 1 OF 2CALF PUSH/);
    expect(c.textContent).toMatch(/Loop the strap under the ball of that foot and over the top of the same knee/);
    next(c, 1);
    expect(c.textContent).toMatch(/CARD 2 OF 2KNEE PUSH/);
    again();
    await at(2026, 12, 17, live());
    c = pick("The home pushes · ankles");
    expect(pres(c)[0]).toBe("10 min · 8 out of 10, the first two weeks");
    expect(c.textContent).toMatch(/CARD 1 OF 2ANKLE TURN-OUT PUSH, THEN TURN-IN PUSH/);
    next(c, 1);
    expect(c.textContent).toMatch(/CARD 2 OF 2TOE PULL PUSH/);
    again();
    await at(2026, 12, 18, live());
    c = pick("The home pushes · forearms");
    expect(pres(c)[0]).toBe("14 min · 8 out of 10, the first two weeks");
    expect(c.textContent).toMatch(/CARD 1 OF 3WRIST PUSHES/);
    next(c, 2);
    expect(c.textContent).toMatch(/CARD 3 OF 3TURN PUSHES/);
  });
  it("Prep's week from 14 December: Monday the hip pair, Tuesday the shoulder pushes, Thursday the calf and knee and the ankle pushes after the easy thirty, Saturday the forearm pushes; Sunday primal flow B", async () => {
    const want = { 14: ["The hip pair at home", "Primal practice", "RANGE"], 15: ["The home pushes · shoulders", "Primal practice", "RANGE"], 16: ["Primal flow A · the hips and the floor"],
      17: ["The home pushes · calves and knees", "The home pushes · ankles", "Primal practice", "RANGE"], 18: ["Primal practice", "RANGE"], 19: ["The home pushes · forearms", "Primal practice", "RANGE"], 20: ["Primal flow B · the shoulders and the spine"] };
    for (const d of [14, 15, 16, 17, 18, 19, 20]) { await at(2026, 12, d, prepNow()); expect([d, evening()]).toEqual([d, want[d]]); again(); }
    await at(2026, 12, 17, prepNow());
    const rows = wholeDay();
    expect(rows.indexOf("The home pushes · calves and knees")).toBe(rows.indexOf("The easy thirty") + 1);
  });
  it("the camp: the home pushes in its weeks; none in its final week, which keeps its own pushes and its fight-week RANGE; the transition its own from its fourth day, and the primal practice", async () => {
    await at(2027, 1, 5, campNow());
    expect(evening()).toEqual(["The home pushes · shoulders", "Primal practice", "RANGE"]);
    again();
    await at(2027, 3, 9, campNow());
    expect(wholeDay().filter((r) => /pushes|RANGE|Primal/.test(r))).toEqual(["Achilles pushes", "Knee pushes", "The upper pushes", "RANGE — FIGHT WEEK"]);
    again();
    const H = { head: { "2027-03-13": { a: "no", at: "2027-03-14" } } };
    await at(2027, 3, 15, campNow(H));
    expect(evening()).toEqual(["RANGE"]);
    expect(pick("RANGE").textContent).toMatch(/CARD 1 OF 20/);
    again();
    await at(2027, 3, 18, campNow(H));
    expect(evening()).toEqual(["The home pushes · shoulders", "Primal practice", "RANGE"]);
  });
});

describe("brief 48: the transition's home pushes, and a week the head check holds", () => {
  const H = { head: { "2027-03-13": { a: "no", at: "2027-03-14" } } };
  const HOLD = { head: { "2027-03-13": { a: "yes", at: "2027-03-14" } } };
  const rows = () => wholeDay().filter((r) => EVE.test(r) || /^(The skill block|The easy hour)$/.test(r));
  it("the transition, week by week: the first three days RANGE alone, no skill block; then the shoulder pushes Thursday, the ankle pushes and the hip pair Friday, the forearm pushes Saturday; its second week the shoulder pushes Monday too", async () => {
    const want = { 15: ["RANGE"], 16: ["RANGE"], 17: ["RANGE"],
      18: ["The home pushes · shoulders", "Primal practice", "RANGE", "The skill block"],
      19: ["The home pushes · ankles", "The hip pair at home", "Primal practice", "RANGE"],
      20: ["The easy hour", "The home pushes · forearms", "Primal practice", "RANGE"],
      21: ["The easy hour", "Primal flow B · the shoulders and the spine"],
      22: ["The home pushes · shoulders", "Primal practice", "RANGE", "The skill block"],
      23: ["Primal practice", "RANGE", "The skill block"],
      24: ["Primal flow A · the hips and the floor", "The skill block"],
      25: ["The home pushes · shoulders", "Primal practice", "RANGE", "The skill block"],
      26: ["The home pushes · ankles", "The hip pair at home", "Primal practice", "RANGE"],
      27: ["The easy hour", "The home pushes · forearms", "Primal practice", "RANGE"] };
    for (const d of Object.keys(want).map(Number)) { await at(2027, 3, d, campNow(H)); expect([d, rows()]).toEqual([d, want[d]]); again(); }
  });
  it("every push in the transition at 7 out of 10, the minutes the routines give; a red day at half effort; the hip pair by its level", async () => {
    await at(2027, 3, 19, campNow(H));
    let c = pick("The home pushes · ankles");
    expect(pres(c)[0]).toBe("10 min · 7 out of 10, the transition");
    expect(lvl(c)).toEqual(["7 OUT OF 10, THE TRANSITION"]);
    c = pick("The hip pair at home");
    expect(pres(c)[0]).toBe("5 min · the groin and the outer hip");
    expect(levelIds(c)).toEqual(["mv_copen", "mv_star"]);
    again();
    await at(2027, 3, 20, campNow(H));
    c = pick("The home pushes · forearms");
    expect(pres(c)[0]).toBe("14 min · 7 out of 10, the transition");
    expect(lvl(c)).toEqual(["7 OUT OF 10, THE TRANSITION"]);
    again();
    await at(2027, 3, 18, campNow(H));
    c = pick("The home pushes · shoulders");
    expect(pres(c)[0]).toBe("9 min · 7 out of 10, the transition");
    again();
    await at(2027, 3, 18, campNow(H), { "o8s-ready": { "mTw1-thu": "R" } });
    c = pick("The home pushes · shoulders");
    expect(pres(c)[0]).toBe("9 min · half effort, a red day");
    expect(lvl(c)).toEqual(["HALF EFFORT, A RED DAY"]);
  });
  it("a week the head check holds: every evening RANGE alone — no flow on Wednesday or Sunday, no practice, no pushes, no skill block, no easy hour", async () => {
    for (let d = 15; d <= 21; d++) {
      await at(2027, 3, d, campNow(HOLD));
      /* a held morning opens on the head check's card, by an effect that runs once the page has loaded;
         wait for it, so the whole day is read after that switch and not halfway through it (under jsdom
         the effect lands either side of the first read, a different day each run) */
      await waitFor(() => expect(document.querySelector("[data-testid='now-card'][data-flow-id='m-head']")).not.toBe(null));
      expect([d, rows()]).toEqual([d, ["RANGE"]]);
      expect([d, wholeDay().filter((r) => /pushes|Session [AB]|Primal|skill block|easy hour/i.test(r))]).toEqual([d, []]);
      again();
    }
  });
});

describe("Strength, Power and Physique: the abs moved up, and the pairs", () => {
  it("Tuesday 8 December the ab wheel last; Tuesday 15 December straight after the pressure rounds, ahead of the rows and dips", async () => {
    await at(2026, 12, 8, live());
    expect(sl(wholeDay(), "Landmine Rotation", 5)).toEqual(["Landmine Rotation", "Assault Bike Bursts", "Pressure Rounds, Arms-Only Third Minute", "Chest-Supported Row + Weighted Dip", "Ab Wheel Rollout"]);
    again();
    await at(2026, 12, 15, live());
    expect(sl(wholeDay(), "Landmine Rotation", 5)).toEqual(["Landmine Rotation", "Assault Bike Bursts", "Pressure Rounds, Arms-Only Third Minute", "Ab Wheel Rollout", "Chest-Supported Row + Weighted Dip"]);
    expect(pres(pick("Ab Wheel Rollout"))[0]).toBe("3 × 8–10 · Rest 60 s");
  });
  it("Thursday 10 December the shrug after the deadlift and the sit-up last; Thursday 17 December the Nordics, then the two back to back, then the hip pair, the pause squat out (THE CUTS)", async () => {
    await at(2026, 12, 10, live());
    let rows = wholeDay();
    expect(sl(rows, "Trap Bar Deadlift", 2)).toEqual(["Trap Bar Deadlift", "Trap Bar Shrug"]);
    expect(sl(rows, "Nordic Curls", 4)).toEqual(["Nordic Curls", "Copenhagen lifts", "Star side plank", "Weighted Decline Sit-Up"]);
    again();
    await at(2026, 12, 17, live());
    rows = wholeDay();
    expect(sl(rows, "Trap Bar Deadlift", 5)).toEqual(["Trap Bar Deadlift", "Nordic Curls", "Trap Bar Shrug + Weighted Decline Sit-Up", "Copenhagen lifts", "Star side plank"]);
    expect(rows.filter((r) => r === "Trap Bar Shrug" || r === "Weighted Decline Sit-Up")).toEqual([]);
  });
  it("the pair's card: each half its own line, weight box and three sets; a set of the shrug starts no clock, a set of the sit-up starts the 75 seconds; each logs under the name it always had", async () => {
    await at(2026, 12, 17, live());
    const card = pick("Trap Bar Shrug + Weighted Decline Sit-Up");
    expect(pres(card)).toEqual(["back to back · 75 s after each pair", "3 × 8–12 · a second's hold at the top · straight into the sit-up", "3 × 10 · Rest 75 s"]);
    const parts = card.querySelectorAll("[data-pair-part]");
    expect([...parts].map((p) => p.querySelectorAll("[data-set-btn]").length)).toEqual([3, 3]);
    expect([...parts].map((p) => !!p.querySelector("[data-testid='weight-box']"))).toEqual([true, true]);
    fireEvent.click(setButton(parts[0],1));
    expect(screen.queryByTestId("timer-count")).toBe(null);
    fireEvent.click(setButton(parts[1],1));
    expect(screen.getByTestId("timer-count").textContent).toBe("1:15");
    fireEvent.click(screen.getByRole("button", { name: "Close timer" }));
    expect(logKeys().filter((k) => /-(s_tbshrug|s_situp)$/.test(k)).map((k) => k.replace(/^.*-/, "")).sort()).toEqual(["s_situp", "s_tbshrug"]);
  });
  it("Wednesday 16 December: the cable crunch on its own (THE CUTS), the lateral raise and the drops back to back, four sets to three, then the side neck raise and the woodchop; Wednesday 9 December as it was", async () => {
    await at(2026, 12, 9, live());
    expect(sl(wholeDay(), "Reverse Pec-Deck + Cable Crunch", 5)).toEqual(["Reverse Pec-Deck + Cable Crunch", "Dumbbell Lateral Raise", "Side Neck Raise + Medicine-Ball Drops", "Cable Woodchop", "The Nasal Run"]);
    again();
    await at(2026, 12, 16, live());
    expect(sl(wholeDay(), "Forearm Turns", 5)).toEqual(["Forearm Turns", "Cable Crunch", "Dumbbell Lateral Raise + Medicine-Ball Drops", "Side Neck Raise + Cable Woodchop", "The Nasal Run"]);
    expect(pres(pick("Cable Crunch"))[0]).toBe("3 × 10–15 · one or two left · Rest 60 s");
    let card = pick("Dumbbell Lateral Raise + Medicine-Ball Drops");
    expect(pres(card)).toEqual(["back to back · 45 s after each pair · the lateral raise's last set on its own", "4 × 12–20 · the last set to failure, then 30% lighter and go again · straight into the drops", "3 × 8 · a 3 kg ball, up to 6 · Rest 45 s"]);
    expect([...card.querySelectorAll("[data-pair-part]")].map((p) => p.querySelectorAll("[data-set-btn]").length)).toEqual([4, 3]);
    card = pick("Side Neck Raise + Cable Woodchop");
    expect(pres(card)).toEqual(["back to back · 45 s after each pair", "3 × 12–15 each side · no weight to start · straight into the woodchop", "3 × 10 each side · low to high · Rest 45 s"]);
    expect([...card.querySelectorAll("[data-pair-part]")].map((p) => p.querySelectorAll("[data-set-btn]").length)).toEqual([3, 3]);
  });
  /* THE CUTS (brief 51) take the lateral raise out of Saturday's pair and the face pull out of Sunday's from the
     same Monday: the leg raise and the drops run on their own */
  it("Saturday 19 December: the 4 × 4, the pull-ups, the landmine rotation, the hanging leg raise on its own, the hip pair last; Sunday 20 December the drops on their own after the shrug and crunch", async () => {
    await at(2026, 12, 19, live());
    expect(sl(wholeDay(), "The 4 × 4 Intervals", 6)).toEqual(["The 4 × 4 Intervals", "Pull-Up", "Landmine Rotation", "Hanging Leg Raise", "Copenhagen lifts", "Star side plank"]);
    let card = pick("Hanging Leg Raise");
    expect(pres(card)[0]).toBe("3 × 8–12 · Rest 60 s");
    expect(card.querySelectorAll("[data-set-btn]").length).toBe(3);
    again();
    await at(2026, 12, 20, live());
    expect(sl(wholeDay(), "Forearm Turns", 3)).toEqual(["Forearm Turns", "Chest-Supported Shrug + Cable Crunch", "Medicine-Ball Drops"]);
    card = pick("Medicine-Ball Drops");
    expect(pres(card)[0]).toBe("2 × 8 · Wednesday's ball · Rest 45 s");
  });
  it("Monday 14 December is in the order it had: the ankle three, then the calf raise and leg raises, the dead bug and woodchop; the rear delts out (THE CUTS)", async () => {
    await at(2026, 12, 14, live());
    expect(sl(wholeDay(), "Bulgarian Split Squat", 7)).toEqual(["Bulgarian Split Squat", "Ankle turn-out, slow", "Ankle turn-in, slow", "Toe pull, slow", "Towel Calf Raise + Hanging Leg Raise", "Dead Bug + Cable Woodchop", "300 ml water, the creatine in it"]);
  });
});

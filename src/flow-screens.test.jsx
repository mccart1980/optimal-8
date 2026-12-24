import { openExerciseRow } from "./revised-test-navigation.jsx";
import { openWholeDay } from "./revised-test-navigation.jsx";
import { visibleTabs } from "./revised-test-navigation.jsx";
import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor, fireEvent, within, cleanup } from "@testing-library/react";
import App from "./App.jsx";

/* ================================================================
   THE DAY'S FLOW (brief 57): `npm test` stops unless
   · in the gym, NEXT only looks: a card passed with NEXT is not ticked;
     the button says DONE, and ticks, once the card's sets are logged
     (or its checklist rows ticked), or straight away on a card with
     nothing to log
   · the place holds: a ticked card gone back to stays where Today
     opens, through the whole day, another tab and the app being
     closed and opened again
   · ticking the item you're on in the day's list moves you on, and an
     item ticked another way hands on to the next one after it, not
     back to the start of the day
   · a routine's look-ahead arrow stops at its last card; doing the
     last card ticks the step; a step not ticked never opens on DONE
   · (brief 59) the app opens on the day page, with the tabs, unless the
     step card was left less than half an hour ago; the app kept in memory
     and come back to after longer goes to the day page too; the step
     card's way back reads DAY
   The plan in use: Prep from 26 October, Strength, Power and Physique
   from Monday 2 November; Saturday 12 and Monday 14 December 2026.
   ================================================================ */
const SPP = { booked: false, classic: false, spp: true, fitness: "moderate", rounds: 6, mins: 3, rest: 60, weighIn: "before", emphasis: "none" };
const PREP = Object.assign({}, SPP, { spp: false });
const MAXES = { squat: 140, bench: 100, tbdl: 180, pp: 70, cw_squat: 120, cw_tbdl: 160, cw_bench: 90, cw_pp: 60 };
const base = (extra) => Object.assign({ macroBase: 1, iron: false, sound: false, autoRest: true, medStage: 1, breathStage: 1, hardLevel: 1, sitLen: 30, v12: true,
  start: "2026-10-26", imStart: "2026-10-26", rangeStart: "2026-10-26", levelStart: "2026-10-26", program: "prep", easyPeak: "180" }, extra || {});
const live = () => base({ plans: [{ from: "2026-10-26", made: "2026-10-25", inputs: PREP }, { from: "2026-11-02", made: "2026-11-01", inputs: Object.assign({}, SPP, { restart: true }) }], season: SPP });

async function at(y, m, d, h, store) {
  vi.setSystemTime(new Date(y, m - 1, d, h, 30, 0));
  localStorage.setItem("o8s-settings", JSON.stringify(live()));
  localStorage.setItem("o8s-maxes", JSON.stringify(MAXES));
  Object.keys(store || {}).forEach((k) => localStorage.setItem(k, JSON.stringify(store[k])));
  render(<App />);
  await waitFor(() => expect(screen.queryByText("LOADING…")).not.toBeInTheDocument());
}
const again = () => { cleanup(); localStorage.clear(); localStorage.setItem("o8s-migrated", "true"); };
/* close the app and open it again, keeping what it saved */
async function reopen() { cleanup(); render(<App />); await waitFor(() => expect(screen.queryByText("LOADING…")).not.toBeInTheDocument()); }
const store = (k) => JSON.parse(localStorage.getItem(k) || "{}");
function wholeDay() {
  openWholeDay();
  for (let k = 0; k < 8; k++) { const b = document.querySelector("[data-chapter] [aria-expanded=false]"); if (!b) break; fireEvent.click(b); }
  return [...document.querySelectorAll("[data-flow-name]")];
}
const row = (name) => { const r = wholeDay().find((e) => e.getAttribute("data-flow-name") === name); if (!r) throw new Error("no row " + name); return r; };
const pick = (name) => { openExerciseRow(row(name)); return screen.getByTestId("now-card"); };
/* the rows ticked, leaving out the morning check, answered for every test */
const ticked = () => wholeDay().filter((e) => /^Untick/.test(e.querySelector("button").getAttribute("aria-label"))).map((e) => e.getAttribute("data-flow-name")).filter((n) => n !== "The check");
const nowRow = () => { const r = wholeDay().find((e) => / · NOW/.test(e.textContent)); return r ? r.getAttribute("data-flow-name") : null; };
const bar = () => screen.getByTestId("action-bar");
const barBtn = (name) => within(bar()).getByRole("button", { name });
const nextName = () => bar().querySelector(".o8-next").textContent;
const onCard = () => screen.getByTestId("now-card").getAttribute("data-flow-id");
const logAll = () => { for (let k = 0; k < 12 && within(bar()).queryByTestId("log-set"); k++) fireEvent.click(within(bar()).getByTestId("log-set")); };
const gymRows = () => wholeDay().filter((e) => /^G:/.test(e.getAttribute("data-flow-id"))).map((e) => e.getAttribute("data-flow-name"));
/* the day's key, read off where the app keeps its place, and the morning check answered for it */
async function checked(y, m, d, h, extra) {
  await at(y, m, d, h); pick(gymRows()[0]);
  const dk = Object.keys(store("o8s-flow")).find((k) => k.indexOf(":") < 0);
  again(); await at(y, m, d, h, Object.assign({ "o8s-ready": { [dk]: "G" } }, extra ? extra(dk) : {}));
  return dk;
}

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); localStorage.clear(); localStorage.setItem("o8s-migrated", "true"); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("the gym: NEXT looks, DONE ticks", () => {
  it("Monday 14 December: NEXT past the movement block and the box jumps ticks neither; the box jumps' sets all logged, the button says DONE and ticks it; the movement block's rows all ticked, the same", async () => {
    await checked(2026, 12, 14, 9);
    const g = gymRows();
    expect(g.slice(0, 2)).toEqual(["The movement block", "Kneeling Jump into Box Jump"]);
    pick("The movement block");
    expect(nextName()).toBe("NEXT");
    fireEvent.click(barBtn("NEXT"));
    expect(screen.getByTestId("card-progress").textContent).toMatch(/Exercise 2 of \d+/);
    expect(nextName()).toBe("NEXT");
    fireEvent.click(barBtn("NEXT"));
    expect(screen.getByTestId("card-progress").textContent).toMatch(/Exercise 3 of \d+/);
    expect(ticked()).toEqual([]);
    /* the session list shows nothing done either */
    pick(g[2]); fireEvent.click(screen.getByRole("button", { name: "SESSION LIST" }));
    expect(screen.getByTestId("session-list").querySelectorAll(".pop")).toHaveLength(0);
    fireEvent.click(within(screen.getByTestId("session-list")).getByRole("button", { name: "CLOSE" }));
    /* the box jumps: every set logged, and the button is DONE */
    pick("Kneeling Jump into Box Jump");
    expect(within(bar()).getByTestId("log-set")).toBeInTheDocument();
    /* one set logged of several: still NEXT */
    fireEvent.click(within(bar()).getByTestId("log-set"));
    expect(within(bar()).getByTestId("log-set")).toBeInTheDocument();
    expect(nextName()).toBe("NEXT");
    logAll();
    expect(within(bar()).queryByTestId("log-set")).toBeNull();
    expect(nextName()).toBe("DONE");
    fireEvent.click(barBtn("DONE"));
    expect(screen.getByTestId("card-progress").textContent).toMatch(/Exercise 3 of \d+/);
    expect(ticked()).toEqual(["Kneeling Jump into Box Jump"]);
    /* the movement block: its rows all ticked, and the button is DONE */
    const mb = pick("The movement block");
    const ticks = within(mb).getAllByRole("button", { name: /^Tick / });
    ticks.slice(0, -1).forEach((b) => fireEvent.click(b));
    expect(nextName()).toBe("NEXT");
    fireEvent.click(ticks[ticks.length - 1]);
    expect(nextName()).toBe("DONE");
    fireEvent.click(barBtn("DONE"));
    expect(ticked()).toEqual(["The movement block", "Kneeling Jump into Box Jump"]);
    /* a pair: NEXT until both halves' sets are all logged */
    const pair = g.find((n) => / \+ /.test(n));
    pick(pair);
    expect(screen.getByTestId("now-card").querySelector("[data-pair]")).toBeTruthy();
    fireEvent.click(within(bar()).getByTestId("log-set"));
    expect(nextName()).toBe("NEXT");
    let k = 0; while (k < 20 && within(bar()).queryByTestId("log-set")) { expect(nextName()).toBe("NEXT"); fireEvent.click(within(bar()).getByTestId("log-set")); k++; }
    expect(nextName()).toBe("DONE");
    fireEvent.click(barBtn("DONE"));
    expect(ticked()).toEqual(["The movement block", "Kneeling Jump into Box Jump", pair]);
  });
  it("Saturday 12 December: a card with nothing to log says DONE and ticks; a ticked card gone back to says DONE and stays ticked", async () => {
    await checked(2026, 12, 12, 9);
    pick("The 4 × 4 Intervals");
    expect(within(bar()).queryByTestId("log-set")).toBeNull();
    expect(nextName()).toBe("DONE");
    fireEvent.click(barBtn("DONE"));
    expect(ticked()).toEqual(["The 4 × 4 Intervals"]);
    pick("The 4 × 4 Intervals");
    expect(nextName()).toBe("DONE");
    fireEvent.click(barBtn("DONE"));
    expect(ticked()).toEqual(["The 4 × 4 Intervals"]);
  });
});

describe("the place holds", () => {
  it("a ticked card gone back to from its page stays the place: in the day's list, behind CONTINUE, after another tab, and after the app is closed and opened again", async () => {
    await checked(2026, 12, 14, 9);
    pick("Kneeling Jump into Box Jump"); const jumps = onCard(); logAll(); fireEvent.click(barBtn("DONE"));
    const after = onCard();
    expect(after).not.toBe(jumps);
    /* (brief 62) BACK opens the card's page, and the ticked card is picked again from it */
    fireEvent.click(barBtn("Back to the page"));
    expect(screen.queryByTestId("now-card")).toBeNull();
    pick("Kneeling Jump into Box Jump");
    expect(onCard()).toBe(jumps);
    expect(ticked()).toEqual(["Kneeling Jump into Box Jump"]);
    expect(nowRow()).toBe("Kneeling Jump into Box Jump");
    /* Gym session CONTINUE preserves a card deliberately reopened for review. */
    openWholeDay();
    expect(screen.getByTestId("hero-go").textContent).toBe("CONTINUE");
    fireEvent.click(screen.getByTestId("hero-go"));
    expect(onCard()).toBe(jumps);
    /* another tab and back */
    openWholeDay();
    fireEvent.click(within(visibleTabs()).getByRole("button", { name: "Food" }));
    fireEvent.click(within(visibleTabs()).getByRole("button", { name: "Today" }));
    expect(nowRow()).toBe("Kneeling Jump into Box Jump");
    /* the app closed and opened again */
    await reopen();
    expect(nowRow()).toBe("Kneeling Jump into Box Jump");
    fireEvent.click(screen.getByTestId("hero-go"));
    expect(onCard()).toBe(jumps);
    /* and it moves when you move it */
    fireEvent.click(barBtn("DONE"));
    expect(onCard()).toBe(after);
  });
  it("a ticked item picked from the day's list stays the place after the app is closed and opened again", async () => {
    await checked(2026, 12, 12, 9);
    fireEvent.click(row("500 ml water on waking").querySelector("button"));
    expect(ticked()).toEqual(["500 ml water on waking"]);
    pick("500 ml water on waking");
    await reopen();
    expect(nowRow()).toBe("500 ml water on waking");
  });
});

describe("ticking moves the place on, never back to the start of the day", () => {
  it("ticking the item you're on in the day's list moves you to the next one not ticked after it", async () => {
    await checked(2026, 12, 14, 9);
    pick("Kneeling Jump into Box Jump");
    const g = gymRows();
    fireEvent.click(row("Kneeling Jump into Box Jump").querySelector("button"));
    expect(nowRow()).toBe(g[2]);
    await reopen();
    expect(nowRow()).toBe(g[2]);
    /* unticking the item you're on leaves you on it */
    pick("Kneeling Jump into Box Jump");
    fireEvent.click(row("Kneeling Jump into Box Jump").querySelector("button"));
    expect(ticked()).toEqual([]);
    expect(nowRow()).toBe("Kneeling Jump into Box Jump");
  });
  it("the place ticked some other way: the app opens on the next one not ticked after it, not the scales at the top of the day", async () => {
    /* the box jumps ticked in the list while the place is elsewhere, to learn how the day keeps the tick */
    const dk = await checked(2026, 12, 14, 9);
    const g = gymRows();
    fireEvent.click(row("Kneeling Jump into Box Jump").querySelector("button"));
    const done = store("o8s-done");
    expect(Object.keys(done)).toEqual([dk]);
    const id = row("Kneeling Jump into Box Jump").getAttribute("data-flow-id");
    again();
    /* the place left on the box jumps before they were ticked: they are ticked now */
    await at(2026, 12, 14, 9, { "o8s-ready": { [dk]: "G" }, "o8s-done": done, "o8s-flow": { [dk]: id } });
    expect(ticked()).toEqual(["Kneeling Jump into Box Jump"]);
    expect(ticked().indexOf("Every morning — the scales")).toBe(-1);
    expect(nowRow()).toBe(g[2]);
  });
});

describe("a routine: one DONE", () => {
  const card = () => screen.getByTestId("routine-runner");
  const of = () => { const m = card().querySelector("span").textContent.match(/^CARD (\d+) OF (\d+)$/); return m ? [Number(m[1]), Number(m[2])] : null; };
  it("Saturday 12 December, RANGE: the look-ahead arrow stops at the last card with the step not ticked; doing the last card, its hold run out, is DONE, and ticks the step", async () => {
    await checked(2026, 12, 12, 19);
    pick("RANGE");
    const n = of()[1];
    for (let k = 0; k < n + 3; k++) { const b = within(card()).getByRole("button", { name: "Next card" }); if (b.disabled) break; fireEvent.click(b); }
    expect(of()).toEqual([n, n]);
    expect(within(card()).getByRole("button", { name: "Next card" })).toBeDisabled();
    expect(screen.queryByTestId("routine-done")).toBe(null);
    expect(ticked()).toEqual([]);
    pick("RANGE");
    expect(of()).toEqual([n, n]);
    /* the last card is a hold: START, the GET SET runs out, then the hold runs out */
    expect(card().getAttribute("data-kind")).toBe("hold");
    fireEvent.click(within(card()).getByRole("button", { name: /START/ }));
    vi.setSystemTime(new Date(Date.now() + 3600 * 1000));
    await waitFor(() => expect(screen.getByTestId("routine-dose").textContent).toMatch(/^HOLD/), { timeout: 4000 });
    expect(screen.queryByTestId("routine-done")).toBe(null); expect(ticked()).toEqual([]);
    pick("RANGE"); fireEvent.click(within(card()).getByRole("button", { name: /START/ }));
    vi.setSystemTime(new Date(Date.now() + 3600 * 1000));
    await waitFor(() => expect(screen.getByTestId("routine-dose").textContent).toMatch(/^HOLD/), { timeout: 4000 });
    vi.setSystemTime(new Date(Date.now() + 3600 * 1000));
    await waitFor(() => expect(screen.getByTestId("routine-done").textContent).toBe("DONE"), { timeout: 4000 });
    expect(ticked()).toEqual(["RANGE"]);
    /* ticked, it opens on DONE; the bar's DONE moves on, and it stays ticked */
    pick("RANGE");
    expect(screen.getByTestId("routine-done")).toBeInTheDocument();
    fireEvent.click(barBtn("DONE"));
    expect(ticked()).toEqual(["RANGE"]);
  });
  it("a step left at its end without being ticked (before brief 57) opens on its last card, not on DONE", async () => {
    const dk = await checked(2026, 12, 12, 19);
    pick("RANGE"); const n = of()[1], id = row("RANGE").getAttribute("data-flow-id");
    again();
    await at(2026, 12, 12, 19, { "o8s-ready": { [dk]: "G" }, "o8s-log": { [dk + "-rt-" + id]: { i: n } } });
    pick("RANGE");
    expect(screen.queryByTestId("routine-done")).toBe(null);
    expect(of()).toEqual([n, n]);
    expect(ticked()).toEqual([]);
  });
});

describe("where the app opens (brief 59)", () => {
  const card = () => screen.queryByTestId("today-now");
  const onDayPage = () => !card() && !!screen.queryByTestId("whole-day") && !!screen.queryByRole("navigation", { name: "Tabs" });
  const seen = (mins) => ({ "o8s-view": { d: "2026-12-14", focus: true, at: new Date(2026, 11, 14, 9, 30 - mins, 0).getTime() } });
  const vis = (state) => { Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state }); document.dispatchEvent(new Event("visibilitychange")); };
  afterEach(() => { delete document.visibilityState; });
  it("left on the step card 10 minutes ago: back on the card; 45 minutes ago: the day page, with the tabs", async () => {
    await at(2026, 12, 14, 9, seen(10));
    expect(card()).not.toBe(null);
    again();
    await at(2026, 12, 14, 9, seen(45));
    expect(onDayPage()).toBe(true);
  });
  it("a screen saved before brief 59, with no time on it, opens on the day page; so does another day", async () => {
    await at(2026, 12, 14, 9, { "o8s-view": { d: "2026-12-14", focus: true } });
    expect(onDayPage()).toBe(true);
    again();
    await at(2026, 12, 14, 9, { "o8s-view": { d: "2026-12-13", focus: true, at: new Date(2026, 11, 14, 9, 25, 0).getTime() } });
    expect(onDayPage()).toBe(true);
  });
  it("mid-session, the phone put away: back within half an hour, still on the card; after longer, the day page", async () => {
    await at(2026, 12, 14, 9);
    pick("Kneeling Jump into Box Jump");
    /* going in is timed too */
    expect(store("o8s-view")).toEqual({ d: "2026-12-14", focus: true, page: "GYM", at: Date.now() });
    vi.setSystemTime(new Date(2026, 11, 14, 9, 35, 0));
    vis("hidden");
    expect(store("o8s-view")).toEqual({ d: "2026-12-14", focus: true, page: "GYM", at: Date.now() });
    vi.setSystemTime(new Date(2026, 11, 14, 9, 50, 0));
    vis("visible");
    expect(card()).not.toBe(null);
    vis("hidden");
    vi.setSystemTime(new Date(2026, 11, 14, 10, 40, 0));
    vis("visible");
    await waitFor(() => expect(onDayPage()).toBe(true));
    expect(store("o8s-view").focus).toBe(false);
    /* and opening the app again stays there */
    await reopen();
    expect(onDayPage()).toBe(true);
  });
  it("the Gym step card's back arrow returns to the Gym page with the tabs", async () => {
    await at(2026, 12, 14, 9);
    pick("Kneeling Jump into Box Jump");
    const b=within(screen.getByTestId("action-bar")).getByRole("button",{name:"Back to the page"});
    expect(b).toHaveAttribute("aria-label","Back to the page");
    expect(b.querySelector("svg")).not.toBe(null);
    fireEvent.click(b);
    expect(onDayPage()).toBe(true);
  });
});


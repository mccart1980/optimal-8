import { openExerciseRow, openWholeDay } from "./revised-test-navigation.jsx";
import { openSettingsSection } from "./revised-test-navigation.jsx";
import { visibleTabs } from "./revised-test-navigation.jsx";
import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor, fireEvent, within, cleanup } from "@testing-library/react";
import App from "./App.jsx";

/* BRIEF 63, on the screen: the calisthenics lines each programme trains,
   and only those, on Progress and in Settings; a tab that opens at its
   top; a page that keeps its place while a card is open from it. The plans
   are the ones spp-screens.test.jsx uses; none of the numbers are real. */
const SPP = { booked: false, classic: false, spp: true, fitness: "moderate", rounds: 6, mins: 3, rest: 60, weighIn: "before", emphasis: "none" };
const PREP = Object.assign({}, SPP, { spp: false });
const MAXES = { squat: 140, bench: 100, tbdl: 180, pp: 70, cw_squat: 120, cw_tbdl: 160, cw_bench: 90, cw_pp: 60 };
const base = (extra) => Object.assign({ macroBase: 1, iron: false, sound: false, autoRest: false, medStage: 1, breathStage: 1, hardLevel: 1, sitLen: 30, v12: true,
  start: "2026-10-26", imStart: "2026-10-26", rangeStart: "2026-10-26", levelStart: "2026-10-26", program: "prep", easyPeak: "180" }, extra || {});
const spp = () => base({ plans: [{ from: "2027-02-15", made: "2027-02-14", inputs: SPP }], season: SPP });
const prep = () => base({ plans: [{ from: "2026-10-26", made: "2026-10-25", inputs: PREP }], season: PREP });

async function at(y, m, d, st, store) {
  vi.setSystemTime(new Date(y, m - 1, d, 6, 0, 0));
  localStorage.setItem("o8s-settings", JSON.stringify(st));
  localStorage.setItem("o8s-maxes", JSON.stringify(MAXES));
  Object.keys(store || {}).forEach((k) => localStorage.setItem(k, JSON.stringify(store[k])));
  render(<App />);
  await waitFor(() => expect(screen.queryByText("LOADING…")).not.toBeInTheDocument());
}
const tabBtn = (n) => within(visibleTabs()).getByRole("button", { name: n });
const NAMES = /^(HANDSTAND|RING DIPS|THE MUSCLE-UP LINE|RING ROWS|THE PISTOL LINE|THE L-SIT LINE|THE SLOW LANE|THE FRONT LEVER)$/;
async function lines() {
  fireEvent.click(tabBtn("Progress"));
  fireEvent.click(screen.getByRole("button", { name: "Calisthenics" }));
  await screen.findByText("Calisthenics — where each line stands");
  return [...document.querySelectorAll("span")].filter((e) => NAMES.test(e.textContent))
    .map((e) => { const card = e.parentElement.parentElement; return [e.textContent, card.children[1].textContent, card.children[2].textContent]; });
}
function settingsLines() {
  fireEvent.click(tabBtn("More"));
  fireEvent.click(screen.getByRole("button", { name: "Settings" })); openSettingsSection("calis");
  return [...document.querySelectorAll("button[aria-label$=' level 1']")].map((b) => b.getAttribute("aria-label").replace(/ level 1$/, ""));
}
const y = () => window.scrollY || window.pageYOffset || 0;
const tile = (k) => document.querySelector("[data-tile='" + k + "']");
const shown = () => [...document.querySelectorAll('[data-testid="day-page"]')].filter((p) => !p.hidden).map((p) => p.getAttribute("data-page"));
/* a page tall enough to scroll, whatever the screen. jsdom (npm test)
   doesn't scroll at all: there, a window that keeps its number stands in,
   so the app's own scrolling is what's tested either way. */
const ORIG_SCROLL = window.scrollTo;
let kept = null;
const scrollable = () => {
  const pad = document.createElement("div"); pad.setAttribute("data-pad", "1"); pad.style.height = "3000px"; document.body.appendChild(pad);
  ORIG_SCROLL.call(window, 0, 50);
  const real = (window.scrollY || window.pageYOffset || 0) > 0;
  ORIG_SCROLL.call(window, 0, 0);
  if (real) return;
  let Y = 0;
  kept = ["scrollY", "pageYOffset"].map((k) => [k, Object.getOwnPropertyDescriptor(window, k)]);
  ["scrollY", "pageYOffset"].forEach((k) => Object.defineProperty(window, k, { configurable: true, get: () => Y }));
  window.scrollTo = function (a, b) { Y = a && typeof a === "object" ? a.top || 0 : b || 0; };
};

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); localStorage.clear(); localStorage.setItem("o8s-migrated", "true"); window.scrollTo(0, 0); });
afterEach(() => { cleanup(); document.querySelectorAll("[data-pad]").forEach((e) => e.remove()); window.scrollTo = ORIG_SCROLL;
  if (kept) { kept.forEach(([k, d]) => { if (d) Object.defineProperty(window, k, d); else delete window[k]; }); kept = null; } vi.useRealTimers(); });
/* every call to scroll the window, kept */
const watchScroll = () => { const calls = [], was = window.scrollTo; window.scrollTo = function () { calls.push([].slice.call(arguments)); return was.apply(window, arguments); }; return calls; };

describe("the calisthenics lines each programme trains", () => {
  it("Strength, Power and Physique: the handstand, in the evening skill block, and nothing else", async () => {
    await at(2027, 2, 15, spp());
    const ls = await lines();
    expect(ls.map((l) => l[0])).toEqual(["HANDSTAND"]);
    expect(ls[0][1]).toBe("home, Monday to Thursday evenings, in the skill block");
    expect(settingsLines()).toEqual(["HANDSTAND"]);
  });
  it("Prep: the handstand and the five lines in the gym, on their days; Sunday's slow lane is the front lever alone", async () => {
    await at(2026, 10, 28, prep());
    const ls = await lines();
    expect(ls.map((l) => l[0] + " — " + l[1])).toEqual([
      "HANDSTAND — home, Monday to Thursday evenings, in the skill block",
      "RING ROWS — Monday, back to back with the dips",
      "THE PISTOL LINE — Tuesday, 2 sets per leg",
      "THE MUSCLE-UP LINE — Wednesday, after the weighted chin-ups",
      "THE L-SIT LINE — Sunday",
      "THE FRONT LEVER — Sunday, after the L-sit · the three elbow laws"]);
    /* the lever's level is Sunday's front lever, never the back lever or the leans */
    expect(ls[5][2]).toMatch(/^SUNDAY · /);
    expect(ls[5][2]).not.toMatch(/BACK LEVER|AT HOME/);
    expect(settingsLines()).toEqual(["HANDSTAND", "RING ROWS", "THE PISTOL LINE", "THE MUSCLE-UP LINE", "THE L-SIT LINE", "THE FRONT LEVER"]);
  });
  it("a line's level set in Prep is kept while another programme hides it", async () => {
    await at(2027, 2, 15, spp(), { "o8s-calis": { lvl: { muscleup: 2, handstand: 1 }, owned: {} } });
    await lines();
    expect(JSON.parse(localStorage.getItem("o8s-calis")).lvl.muscleup).toBe(2);
  });
});

describe("a tab opens at its top", () => {
  it("PROGRESS from a page scrolled down opens at the top, and tapping it again goes back to the top", async () => {
    await at(2027, 2, 15, spp(), {"o8s-ready":{"mSw1-mon":"G"}});
    scrollable();
    fireEvent.click(tile("GYM"));
    window.scrollTo(0, 900);
    expect(y()).toBeGreaterThan(500);
    const to = watchScroll();
    fireEvent.click(tabBtn("Progress"));
    expect(to.some((c) => c[0] === 0 && c[1] === 0)).toBe(true);
    expect(y()).toBe(0);
    window.scrollTo(0, 700);
    expect(y()).toBeGreaterThan(500);
    to.length = 0;
    fireEvent.click(tabBtn("Progress"));
    expect(to.some((c) => c[0] === 0 && c[1] === 0)).toBe(true);
    expect(y()).toBe(0);
  });
});

describe("a page keeps its place", () => {
  it("back from a card opened on the GYM page lands where you left it — by the arrow and by DAY", async () => {
    await at(2027, 2, 15, spp(), {"o8s-ready":{"mSw1-mon":"G"}});
    scrollable();
    fireEvent.click(tile("GYM"));
    expect(y()).toBe(0);
    window.scrollTo(0, 640);
    const at0 = y();
    expect(at0).toBeGreaterThan(400);
    const row = document.querySelector('[data-page="GYM"] [data-flow-id]');
    openExerciseRow(row);
    expect(screen.getByTestId("now-card")).toBeInTheDocument();
    window.scrollTo(0, 0);
    fireEvent.click(screen.getByRole("button", { name: "Back to the page" }));
    expect(shown()).toEqual(["GYM"]);
    expect(Math.abs(y() - at0)).toBeLessThan(3);
    /* the same by DAY, from further down */
    window.scrollTo(0, 1100);
    const at1 = y();
    openExerciseRow(document.querySelector('[data-page="GYM"] [data-flow-id]'));
    window.scrollTo(0, 0);
    openWholeDay();
    expect(shown()).toEqual(["GYM"]);
    expect(Math.abs(y() - at1)).toBeLessThan(3);
    /* a page opened afresh from the day starts at its top */
    fireEvent.click(within(document.querySelector('[data-page="GYM"]')).getByTestId("page-back"));
    window.scrollTo(0, 300);
    fireEvent.click(tile("EVENING"));
    expect(y()).toBe(0);
  });
});

/* (brief 64) THE BACKUP: everything the app knows lives on this phone alone */
describe("the weekly backup", () => {
  const blob = () => { if (typeof URL.createObjectURL !== "function") URL.createObjectURL = () => "blob:test"; if (typeof URL.revokeObjectURL !== "function") URL.revokeObjectURL = () => {}; };
  it("never backed up: a line on Today's front; one tap makes the file, keeps the day, and the line goes; Settings says when", async () => {
    blob();
    await at(2027, 2, 15, spp());
    const row = screen.getByTestId("backup-row");
    expect(row.textContent).toBe("Not backed up yetBACK UP");
    /* (brief 100) a small line under the four tiles, not a card above them: it doesn't compete with the next thing to do */
    expect(screen.getByTestId("now-row").compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(tile("FOOD").compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(row);
    await waitFor(() => expect(JSON.parse(localStorage.getItem("o8s-backed-at"))).toBe("2027-02-15"));
    await waitFor(() => expect(screen.queryByTestId("backup-row")).toBe(null));
    fireEvent.click(tabBtn("More"));
    fireEvent.click(screen.getByRole("button", { name: "Settings" })); openSettingsSection("backup");
    expect(screen.getByTestId("backed-at").textContent).toMatch(/^Last backup on this phone: Mon,? 15 Feb/);
  });
  it("backed up 6 days ago: no row; 7 days ago: the row, with the days", async () => {
    await at(2027, 2, 15, spp(), { "o8s-backed-at": "2027-02-09" });
    expect(screen.queryByTestId("backup-row")).toBe(null);
    cleanup();
    await at(2027, 2, 15, spp(), { "o8s-backed-at": "2027-02-08" });
    expect(screen.getByTestId("backup-row").textContent).toBe("Last backup 7 days agoBACK UP");
    fireEvent.click(tabBtn("More"));
    fireEvent.click(screen.getByRole("button", { name: "Settings" })); openSettingsSection("backup");
    expect(screen.getByTestId("backed-at").textContent).toMatch(/^Last backup on this phone: Mon,? 8 Feb/);
  });
  it("the row is today's alone: another day looked at doesn't have it", async () => {
    await at(2027, 2, 15, spp(), { "o8s-backed-at": "2027-02-01" });
    expect(screen.getByTestId("backup-row")).toBeInTheDocument();
    const other = [...document.querySelectorAll("button[data-day]")].find((b) => b.getAttribute("aria-pressed") === "false");
    fireEvent.click(other);
    expect(screen.queryByTestId("backup-row")).toBe(null);
  });
});

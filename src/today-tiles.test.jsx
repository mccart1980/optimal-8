import { openExerciseRow, openWholeDay } from "./revised-test-navigation.jsx";
import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor, fireEvent, within, cleanup } from "@testing-library/react";
import App from "./App.jsx";
import { THEMES } from "./ui.jsx";

/* ================================================================
   BRIEF 60 — TODAY IN FOUR, AND STEEL
   HOME is the week, the morning's colour, what's up next and four
   tiles — MORNING, GYM, EVENING, FOOD — each opening its own page of
   the day's rows. The dark look is Steel: graphite and blue.
   Strength, Power and Physique on Monday 14 December 2026.
   ================================================================ */
const SPP = { booked: false, classic: false, spp: true, fitness: "moderate", rounds: 6, mins: 3, rest: 60, weighIn: "before", emphasis: "none" };
const PREP = Object.assign({}, SPP, { spp: false });
const MAXES = { squat: 140, bench: 100, tbdl: 180, pp: 70, cw_squat: 120, cw_tbdl: 160, cw_bench: 90, cw_pp: 60 };
const base = (extra) => Object.assign({ macroBase: 1, iron: false, sound: false, autoRest: true, medStage: 1, breathStage: 1, hardLevel: 1, sitLen: 30, v12: true,
  start: "2026-10-26", imStart: "2026-10-26", rangeStart: "2026-10-26", levelStart: "2026-10-26", program: "prep", easyPeak: "180" }, extra || {});
const live = () => base({ plans: [{ from: "2026-10-26", made: "2026-10-25", inputs: PREP }, { from: "2026-11-02", made: "2026-11-01", inputs: Object.assign({}, SPP, { restart: true }) }], season: SPP });

async function at(y, m, d, h, mins, store) {
  vi.setSystemTime(new Date(y, m - 1, d, h, mins, 0));
  localStorage.setItem("o8s-settings", JSON.stringify(live()));
  localStorage.setItem("o8s-maxes", JSON.stringify(MAXES));
  Object.keys(store || {}).forEach((k) => localStorage.setItem(k, JSON.stringify(store[k])));
  render(<App />);
  await waitFor(() => expect(screen.queryByText("LOADING…")).not.toBeInTheDocument());
}
const again = () => { cleanup(); localStorage.clear(); localStorage.setItem("o8s-migrated", "true"); };
async function reopen(y, m, d, h, mins) { cleanup(); vi.setSystemTime(new Date(y, m - 1, d, h, mins, 0)); render(<App />); await waitFor(() => expect(screen.queryByText("LOADING…")).not.toBeInTheDocument()); }
const store = (k) => JSON.parse(localStorage.getItem(k) || "{}");
const tile = (k) => document.querySelector('[data-tile="' + k + '"]');
const page = (k) => document.querySelector('[data-page="' + k + '"]');
const home = () => screen.getByTestId("day-home");
const ids = (el) => [...el.querySelectorAll("[data-flow-id]")].map((e) => e.getAttribute("data-flow-id"));
const shown = () => ["MORNING", "GYM", "EVENING", "FOOD"].filter((k) => !page(k).hidden);
const tabs = () => screen.getByRole("navigation", { name: "Tabs" });
/* the day's key, read off where the app keeps its place */
async function dayKey() {
  await at(2026, 12, 14, 9, 30);
  fireEvent.click(tile("GYM"));
  openExerciseRow(page("GYM").querySelector("[data-flow-id]"));
  const dk = Object.keys(store("o8s-flow")).find((k) => k.indexOf(":") < 0);
  again();
  return dk;
}

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); localStorage.clear(); localStorage.setItem("o8s-migrated", "true"); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("TODAY in four (brief 60)", () => {
  it("HOME is the week, one card with the next thing to do, and four tiles, and no rows; every page shut", async () => {
    await at(2026, 12, 14, 9, 30);
    const h = home();
    expect(h.hidden).toBe(false);
    expect(within(h).getByTestId("week-card")).toBeInTheDocument();
    /* (brief 100) the morning's colour only once the check is answered: until then the next thing to do is the one card */
    expect(within(h).queryByTestId("readiness")).toBeNull();
    expect(within(h).getByTestId("now-row").textContent).toMatch(/^Up next · \d\d:\d\d/);
    expect(within(h).getByTestId("now-row")).toBeVisible();
    expect([...within(h).getByTestId("fighter-day-shortcuts").querySelectorAll("[data-day-shortcut]")].map(b=>b.dataset.dayShortcut)).toEqual(["MORNING","GYM","EVENING","FOOD"]);
    expect(ids(h)).toEqual([]);
    expect(shown()).toEqual([]);
  });

  it("every row of the day is on one page and only one: the food and water on FOOD, the session's cards on GYM, the evening's work on EVENING, the rest on MORNING; each tile counts its page", async () => {
    await at(2026, 12, 14, 9, 30);
    const per = { MORNING: ids(page("MORNING")), GYM: ids(page("GYM")), EVENING: ids(page("EVENING")), FOOD: ids(page("FOOD")) };
    const every = [].concat(per.MORNING, per.GYM, per.EVENING, per.FOOD);
    expect(new Set(every).size).toBe(every.length);
    expect(every.length).toBe(document.querySelectorAll("[data-flow-id]").length);
    /* none left out: the day's places run 0, 1, 2 … with no gap, and the in-session drink is on FOOD */
    const seqs = [...document.querySelectorAll("[data-flow-seq]")].map((e) => Number(e.dataset.flowSeq)).sort((x, y) => x - y);
    expect(seqs).toEqual(seqs.map((_, i) => i));
    expect(per.FOOD).toContain("w-sess");
    expect(per.GYM.length).toBeGreaterThan(5);
    expect(per.GYM.every((id) => /^G:/.test(id))).toBe(true);
    expect(every.filter((id) => /^G:/.test(id))).toEqual(per.GYM);
    expect(per.MORNING).toEqual(expect.arrayContaining(["m-scales", "m-numbers", "m-check"]));
    expect(per.FOOD.length).toBeGreaterThan(0);
    expect(per.FOOD.every((id) => /^[wf]-/.test(id))).toBe(true);
    expect(every.filter((id) => /^[wf]-/.test(id))).toEqual(per.FOOD);
    expect(per.EVENING.length).toBeGreaterThan(0);
    expect(per.EVENING.every((id) => !/^(G:|m-|w-|f-)/.test(id))).toBe(true);
    ["MORNING", "EVENING", "FOOD"].forEach((k) => expect([k, Number(tile(k).getAttribute("data-tile-total"))]).toEqual([k, per[k].length]));
    expect(Number(tile("GYM").getAttribute("data-tile-total"))).toBe(per.GYM.length);
    expect(within(tile("GYM")).getByText(screen.getByTestId("hero-title").textContent)).toBeInTheDocument();
    expect(tile("EVENING").getAttribute("aria-description")).toContain(page("EVENING").querySelector("[data-flow-name]").getAttribute("data-flow-name"));
    /* the session, its start and its notes sit on the GYM page; the day's food line on FOOD */
    expect(within(page("GYM")).getByTestId("session-hero")).toBeInTheDocument();
    expect(within(page("GYM")).getByText("SESSION START")).toBeInTheDocument();
    expect(within(page("GYM")).getByText("SESSION NOTES")).toBeInTheDocument();
  });

  it("a tile opens its page in place of HOME; TODAY on the page, or the Today tab, comes back", async () => {
    await at(2026, 12, 14, 9, 30);
    fireEvent.click(tile("MORNING"));
    expect(shown()).toEqual(["MORNING"]);
    expect(home().hidden).toBe(true);
    expect(within(page("MORNING")).getByTestId("day-page-title").textContent).toBe("MORNING");
    fireEvent.click(within(page("MORNING")).getByRole("button", { name: "TODAY" }));
    expect(shown()).toEqual([]);
    expect(home().hidden).toBe(false);
    fireEvent.click(tile("FOOD"));
    expect(shown()).toEqual(["FOOD"]);
    fireEvent.click(within(tabs()).getByText("Today"));
    expect(shown()).toEqual([]);
    expect(home().hidden).toBe(false);
  });

  it("a row picked on a page opens its card, and DAY on the card comes back to that page; the tick on a page ticks", async () => {
    await at(2026, 12, 14, 9, 30);
    fireEvent.click(tile("GYM"));
    const first = page("GYM").querySelector("[data-flow-id]");
    const name = first.getAttribute("data-flow-name");
    openExerciseRow(first);
    expect(screen.getByTestId("now-card").getAttribute("data-flow-id")).toBe(first.getAttribute("data-flow-id"));
    openWholeDay();
    expect(screen.queryByTestId("today-now")).toBe(null);
    expect(shown()).toEqual(["GYM"]);
    expect(page("GYM").querySelector("[data-flow-name]").getAttribute("data-flow-name")).toBe(name);
    fireEvent.click(tile("FOOD"));
    const w = page("FOOD").querySelector("[data-flow-id]");
    fireEvent.click(within(w).getByRole("button", { name: /^Tick / }));
    expect(within(page("FOOD").querySelector('[data-flow-id="' + w.getAttribute("data-flow-id") + '"]')).getByRole("button", { name: /^Untick / })).toBeInTheDocument();
    expect(Number(tile("FOOD").getAttribute("data-tile-done"))).toBe(1);
    /* (brief 63) the FOOD tile is the day's budget; the drinks' ticks still count on it */
    expect(tile("FOOD").querySelector("[data-tile-title]").textContent).toMatch(/^[\d,]+ kcal (left|over)$/);
  });

  it("the morning's colour: the check unanswered asks for it; answered GREEN, it says so in green, with the session as written; the numbers once typed; the card opens the check", async () => {
    const dk = await dayKey();
    await at(2026, 12, 14, 9, 30, { "o8s-ready": { [dk]: "G" }, "o8s-morning": { "2026-12-14": { hrv: "49", rhr: "62", kg: "77.8" } } });
    const r = screen.getByTestId("readiness");
    expect(r.getAttribute("data-level")).toBe("G");
    expect(within(r).getByTestId("readiness-pill").textContent).toBe("GREEN");
    /* the pill's colour as painted. jsdom doesn't resolve var() in getComputedStyle (it reports transparent), so
       there the pill's own colour variable is looked up on the page, as a real browser does */
    const pill = within(r).getByTestId("readiness-pill");
    const painted = (() => { const c = getComputedStyle(pill).backgroundColor; if (c && c !== "rgba(0, 0, 0, 0)") return c;
      const v = (pill.style.background.match(/^var\((--[\w-]+)\)$/) || [])[1];
      const hex = v ? getComputedStyle(document.documentElement).getPropertyValue(v).trim() : "";
      return /^#[0-9a-f]{6}$/i.test(hex) ? "rgb(" + [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ") + ")" : c; })();
    expect(painted).toBe("rgb(61, 214, 140)");
    expect(within(r).getByTestId("readiness-line").textContent).toBe("The session as written");
    expect(within(r).getByTestId("readiness-nums").textContent).toBe("HRV 49 · Resting heart rate 62 · 77.8 kg");
    /* the numbers' row says them too */
    expect(within(page("MORNING").querySelector('[data-flow-id="m-numbers"]')).getByText("Resting heart rate 62 · HRV 49")).toBeInTheDocument();
    /* and says they were typed, not recorded by a sensor */
    expect(within(page("MORNING").querySelector('[data-flow-id="m-numbers"]')).getByTestId("row-state").textContent).toBe("Manual");
    fireEvent.click(r);
    expect(screen.getByTestId("now-card").getAttribute("data-flow-id")).toBe("m-check");
  });

  it("the page is kept as the step card is: back within half an hour, the same page; after longer, HOME", async () => {
    await at(2026, 12, 14, 9, 30);
    fireEvent.click(tile("EVENING"));
    expect(store("o8s-view")).toEqual({ d: "2026-12-14", focus: false, page: "EVENING", at: Date.now() });
    await reopen(2026, 12, 14, 9, 50);
    expect(shown()).toEqual(["EVENING"]);
    await reopen(2026, 12, 14, 10, 30);
    expect(shown()).toEqual([]);
    expect(home().hidden).toBe(false);
  });

  it("put away on a page: back within half an hour of putting it away, the same page; after longer, HOME", async () => {
    const vis = (state) => { Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state }); document.dispatchEvent(new Event("visibilitychange")); };
    try {
      await at(2026, 12, 14, 9, 30);
      fireEvent.click(tile("FOOD"));
      vi.setSystemTime(new Date(2026, 11, 14, 9, 55, 0));
      vis("hidden");
      expect(store("o8s-view")).toEqual({ d: "2026-12-14", focus: false, page: "FOOD", at: Date.now() });
      await reopen(2026, 12, 14, 10, 10);
      expect(shown()).toEqual(["FOOD"]);
      vis("hidden");
      vi.setSystemTime(new Date(2026, 11, 14, 11, 0, 0));
      vis("visible");
      await waitFor(() => expect(shown()).toEqual([]));
      expect(store("o8s-view").page).toBe(null);
    } finally { delete document.visibilityState; }
  });

  it("a rest day: the morning still has the scales, the numbers and the check; GYM says so", async () => {
    await at(2026, 12, 18, 9, 30);
    expect(ids(page("MORNING"))).toEqual(expect.arrayContaining(["m-scales", "m-numbers", "m-check"]));
    expect(within(tile("GYM")).getByText("Rest day")).toBeInTheDocument();
    expect(tile("GYM").getAttribute("data-tile-total")).toBe("0");
    expect(ids(page("GYM")).every((id) => /^S:/.test(id))).toBe(true);
  });

  it("another day, picked off the week, opens on its HOME", async () => {
    await at(2026, 12, 14, 9, 30);
    fireEvent.click(tile("GYM"));
    /* today's Train is a tab: the Today tab is the way back, and the page carries no second one */
    expect(within(page("GYM")).queryByRole("button", { name: "TODAY" })).toBeNull();
    fireEvent.click(within(tabs()).getByText("Today"));
    fireEvent.click(within(screen.getByTestId("day-strip")).getByRole("button", { name: "TUE" }));
    expect(shown()).toEqual([]);
    expect(screen.getByTestId("day-label")).toBeInTheDocument();
    fireEvent.click(tile("GYM"));
    expect(shown()).toEqual(["GYM"]);
    /* another day's session keeps its own way back to that day */
    expect(within(page("GYM")).getByRole("button", { name: "TODAY" })).toBeInTheDocument();
    expect(store("o8s-view").page).toBe(null);
  });
});

describe("Steel (brief 60)", () => {
  const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  it("the dark look is graphite and blue, on the page itself, when BLUE is picked (brief 90: silver and black otherwise)", async () => {
    const d = THEMES.dark;
    expect([d.ink, d.bar, d.card, d.card2, d.line, d.ash, d.chalk, d.on, d.accent, d.good]).toEqual(["#0B0F14", "#0F141B", "#151B24", "#1E2632", "#29323F", "#9AA6B6", "#EEF2F7", "#06121F", "#4F9DFF", "#3DD68C"]);
    await at(2026, 12, 14, 9, 30, { "o8s-settings": Object.assign(live(), { colours: "blue" }) });
    const root = getComputedStyle(document.documentElement);
    expect(document.documentElement.getAttribute("data-colours")).toBe("blue");
    expect([root.getPropertyValue("--o8-ink").trim(), root.getPropertyValue("--o8-accent").trim()]).toEqual(["#0B0F14", "#4F9DFF"]);
  });
  it("(brief 90) with nothing picked, Fighter is the dark look", async () => {
    await at(2026, 12, 14, 9, 30);
    const root = getComputedStyle(document.documentElement);
    expect(document.documentElement.getAttribute("data-colours")).toBe("fighter");
    expect([root.getPropertyValue("--o8-ink").trim(), root.getPropertyValue("--o8-accent").trim()]).toEqual(["#0C0D10", "#9AC6D4"]);
  });
  it("every text colour clears 4.5:1 on the page, the bars and the cards; the button words on blue, green, amber and red too", () => {
    const d = THEMES.dark;
    [d.ink, d.bar, d.card, d.card2].forEach((bg) => [d.chalk, d.ash, d.accent, d.warn, d.bad, d.good].forEach((fg) => expect([bg, fg, ratio(fg, bg) >= 4.5]).toEqual([bg, fg, true])));
    [d.accent, d.good, d.warn, d.bad].forEach((bg) => expect([bg, ratio(d.on, bg) >= 4.5]).toEqual([bg, true]));
    expect(ratio(d.accent, d.softAccent) >= 4.5).toBe(true);
  });
});

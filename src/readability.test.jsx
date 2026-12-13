import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor, fireEvent, within, cleanup } from "@testing-library/react";
import App from "./App.jsx";

/* BRIEF 62 · THE EXERCISE CARD MADE EASY TO READ MID-SET, on the screen:
   the prescription as tiles, where you are in the session and the minutes
   it has left, the working weight big with last time under it, a weight
   that looks wrong asked about once, long words folded behind MORE, the
   session's finish time on the GYM page, and the moves of the movement
   block drawn where their circles were. The plans and maxes are the ones
   spp-screens.test.jsx uses; none of them are real. */
const SPP = { booked: false, classic: false, spp: true, fitness: "moderate", rounds: 6, mins: 3, rest: 60, weighIn: "before", emphasis: "none" };
const PREP = Object.assign({}, SPP, { spp: false });
const MAXES = { squat: 140, bench: 100, tbdl: 180, pp: 70, cw_squat: 120, cw_tbdl: 160, cw_bench: 90, cw_pp: 60 };
const base = (extra) => Object.assign({ macroBase: 1, iron: false, sound: false, autoRest: false, medStage: 1, breathStage: 1, hardLevel: 1, sitLen: 30, v12: true,
  start: "2026-10-26", imStart: "2026-10-26", rangeStart: "2026-10-26", levelStart: "2026-10-26", program: "prep", easyPeak: "180" }, extra || {});
const spp = () => base({ plans: [{ from: "2027-02-15", made: "2027-02-14", inputs: SPP }], season: SPP });
const live = () => base({ plans: [{ from: "2026-10-26", made: "2026-10-25", inputs: PREP }, { from: "2026-11-02", made: "2026-11-01", inputs: Object.assign({}, SPP, { restart: true }) }], season: SPP });
const seed = { "mSw1-mon-rdl": { sets: [{ ok: true, w: "60", r: "8" }, { ok: true, w: "60", r: "8" }, { ok: true, w: "60", r: "8" }], n: "Romanian Deadlift", d: "2026-11-02" } };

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
  return [...document.querySelectorAll("[data-flow-name]")];
}
function pick(name) {
  const row = wholeDay().find((e) => e.getAttribute("data-flow-name") === name);
  if (!row) throw new Error("no row " + name);
  fireEvent.click(row.querySelectorAll("button")[1]);
  return screen.getByTestId("now-card");
}
const tiles = (card) => [...within(card).getByTestId("card-pres").querySelectorAll("[data-pres-tile]")].map((e) => e.getAttribute("data-pres-kind") + ":" + e.querySelector("[data-pres-value]").textContent.trim());
const words = (card, kind) => [...within(card).getByTestId("card-pres").querySelectorAll("[data-pres-kind='" + kind + "']")].map((e) => e.textContent);
const box = (card) => within(card).getByTestId("weight-box").querySelector("input");
const logged = (k) => JSON.parse(localStorage.getItem("o8s-log") || "{}")[k] || {};
const hhmm = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); localStorage.clear(); localStorage.setItem("o8s-migrated", "true"); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("the prescription as tiles", () => {
  it("the squat: its sets, its kilos and its rest as tiles, the line's own words kept", async () => {
    await at(2027, 2, 15, spp());
    const card = pick("Back Squat");
    const pres = within(card).getByTestId("card-pres");
    expect(pres.getAttribute("data-tiles")).toBe("1");
    expect(pres.textContent).toBe("3 × 6 · 105 kg · Rest 3:00");
    expect(tiles(card)).toEqual(["tile:3 × 6", "tile:105 kg", "rest:3:00"]);
    /* the dots between the pieces are kept out of sight */
    const dots = [...pres.children].filter((e) => e.tagName === "SPAN");
    expect(dots.length).toBe(2);
    dots.forEach((e) => { expect(e.textContent).toBe(" · "); expect(e.hidden).toBe(true); });
    /* the rest says so, above its time */
    expect(pres.querySelector("[data-pres-kind='rest']").textContent).toBe("Rest 3:00");
    /* every number in the name's size, the same on every tile; the kilos' unit small beside its number */
    const big = [...pres.querySelectorAll("[data-pres-tile]")].map((t) => [...t.querySelectorAll("span")].filter((e) => e.style.fontSize === "32px").map((e) => e.textContent.trim()));
    expect(big).toEqual([["3 × 6"], ["105"], ["3:00"]]);
    const kg = [...pres.querySelectorAll("[data-pres-tile] span")].find((e) => e.textContent === " kg");
    expect(kg.style.fontSize).toBe("18px");
  });
  it("the power block: the box jumps that go in the rest stay words under the tiles", async () => {
    await at(2027, 4, 12, spp());
    const card = pick("Back Squat");
    expect(within(card).getByTestId("card-pres").textContent).toBe("3 × 2 · 125 kg · Rest 90 s · 3 box jumps · rest 2:00");
    expect(tiles(card)).toEqual(["tile:3 × 2", "tile:125 kg", "rest:90 s"]);
    expect(words(card, "text")).toEqual(["3 box jumps · rest 2:00"]);
    expect([...within(card).getByTestId("card-pres").querySelectorAll("[data-pres-tile] span")].filter((e) => e.style.fontSize === "32px").map((e) => e.textContent.trim())).toEqual(["3 × 2", "125", "90 s"]);
    /* words sit under the tiles, a line to themselves */
    expect(within(card).getByTestId("card-pres").querySelector("[data-pres-kind='text']").style.order).toBe("1");
  });
});

describe("where you are in the session", () => {
  it("the card says which exercise of how many, and the minutes left on the plan, fewer on every card after", async () => {
    await at(2027, 2, 15, spp());
    const first = pick("The movement block");
    const a = within(first).getByTestId("card-progress").textContent;
    expect(a).toMatch(/^Exercise 1 of (\d+) · about (\d+) min left$/);
    const total = Number(a.match(/of (\d+)/)[1]);
    expect(screen.getByTestId("now-label").textContent).toMatch(new RegExp("1 OF " + total + "$"));
    const sq = pick("Back Squat");
    const b = within(sq).getByTestId("card-progress").textContent;
    const n = Number(b.match(/^Exercise (\d+) of/)[1]);
    expect(n).toBeGreaterThan(1);
    expect(screen.getByTestId("now-label").textContent).toMatch(new RegExp(" " + n + " OF " + total + "$"));
    expect(Number(b.match(/about (\d+) min/)[1])).toBeLessThan(Number(a.match(/about (\d+) min/)[1]));
    /* a card that isn't the session's has no such line */
    wholeDay();
    const food = document.querySelector('[data-page="FOOD"] [data-flow-id]');
    fireEvent.click(food.querySelectorAll("button")[1]);
    expect(screen.queryByTestId("card-progress")).toBeNull();
  });
  it("the GYM page: the session's finish time beside its start, its length apart; the GYM tile leaves both out", async () => {
    await at(2027, 2, 15, spp());
    wholeDay();
    const facts = [...screen.getByTestId("session-hero").querySelectorAll("span")].map((e) => e.textContent);
    const start = facts.find((f) => /^Starts \d\d:\d\d$/.test(f)), end = facts.find((f) => /^Done by \d\d:\d\d$/.test(f)), len = facts.find((f) => /^\d+ min$/.test(f));
    expect(start && end && len).toBeTruthy();
    expect(hhmm(end.slice(8)) - hhmm(start.slice(7))).toBe(parseInt(len, 10));
    expect(document.querySelector("[data-tile='GYM']").textContent).not.toMatch(/Done by|Starts/);
  });
});

describe("the food on its own page", () => {
  it("the day's place is never a meal or a drink while anything else is left", async () => {
    await at(2027, 2, 15, spp());
    wholeDay();
    const all = [...document.querySelectorAll("[data-flow-id]")].filter((e) => e.closest("[data-page]")).sort((a, b) => a.dataset.flowSeq - b.dataset.flowSeq);
    const food = all.filter((e) => e.closest("[data-page]").getAttribute("data-page") === "FOOD").map((e) => e.getAttribute("data-flow-name"));
    /* everything before the day's first drink ticked: a drink comes first now */
    const first = all.findIndex((e) => food.indexOf(e.getAttribute("data-flow-name")) >= 0);
    expect(first).toBeGreaterThan(0);
    all.slice(0, first).forEach((e) => { const b = e.querySelector("button"); if (/^Tick /.test(b.getAttribute("aria-label") || "")) fireEvent.click(b); });
    const left = [...document.querySelectorAll("[data-flow-id]")].filter((e) => e.closest("[data-page]")).sort((a, b) => a.dataset.flowSeq - b.dataset.flowSeq)
      .filter((e) => /^Tick /.test(e.querySelector("button").getAttribute("aria-label") || ""));
    expect(food).toContain(left[0].getAttribute("data-flow-name"));
    /* the app opened again with no place kept: the place is found afresh */
    cleanup(); localStorage.removeItem("o8s-flow");
    render(<App />);
    await waitFor(() => expect(screen.queryByText("LOADING…")).not.toBeInTheDocument());
    const up = screen.getByTestId("now-row").textContent;
    expect(up).toMatch(/^Up next/);
    expect(food.some((n) => up.indexOf(n) >= 0)).toBe(false);
  });
});

describe("the working weight", () => {
  it("big, first, with last time straight under it", async () => {
    await at(2026, 11, 9, live(), { "o8s-log": seed });
    const card = pick("Romanian Deadlift");
    const wb = within(card).getByTestId("weight-box");
    expect(within(wb).getByText("WORKING WEIGHT (KG)")).toBeInTheDocument();
    expect(box(card).value).toBe("60");
    expect(box(card).style.fontSize).toBe("32px");
    const last = within(wb).getByTestId("last-time");
    expect(last.textContent).toMatch(/^Last time · Mon,? 2 Nov · 60 kg × 8 · 8 · 8$/);
    /* the box comes before last time */
    expect(box(card).compareDocumentPosition(last) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(last.style.fontSize).toBe("22px");
  });
  it("a weight far from last time's is asked about once; the set logs either way", async () => {
    await at(2026, 11, 9, live(), { "o8s-log": seed });
    let card = pick("Romanian Deadlift");
    expect(within(card).queryByTestId("weight-check")).toBeNull();
    /* a step up: nothing asked */
    fireEvent.change(box(card), { target: { value: "65" } });
    expect(within(card).queryByTestId("weight-check")).toBeNull();
    /* a slip of the thumb */
    fireEvent.change(box(card), { target: { value: "160" } });
    expect(within(card).getByTestId("weight-check").textContent).toMatch(/^160 kg — sure\? Last time was 60 kg\.IT'S RIGHT$/);
    fireEvent.change(box(card), { target: { value: "20" } });
    expect(within(card).getByTestId("weight-check").textContent).toMatch(/^20 kg — sure\? Last time was 60 kg\./);
    /* it doesn't stop the set */
    fireEvent.click(within(card).getByRole("button", { name: "Set 1" }));
    expect(logged("mSw2-mon-rdl").sets[0]).toMatchObject({ ok: true, w: "20" });
    /* IT'S RIGHT puts the question away, for that weight */
    fireEvent.click(within(card).getByTestId("weight-check-ok"));
    expect(within(card).queryByTestId("weight-check")).toBeNull();
    expect(logged("mSw2-mon-rdl").wok).toBe("20");
    fireEvent.change(box(card), { target: { value: "200" } });
    expect(within(card).getByTestId("weight-check")).toBeInTheDocument();
  });
  it("a set's own weight, changed in ADJUST, is asked about under its row: against today's weight on a lift the app loads", async () => {
    await at(2027, 2, 15, spp());
    const card = pick("Back Squat");
    fireEvent.click(within(card).getByRole("button", { name: "ADJUST" }));
    const kg = (i) => within(card).getByLabelText("SET " + i + " KG");
    fireEvent.change(kg(1), { target: { value: "100" } });
    expect(within(card).queryByTestId("weight-check-1")).toBeNull();
    fireEvent.change(kg(2), { target: { value: "1050" } });
    expect(within(card).getByTestId("weight-check-2").textContent).toMatch(/^1050 kg — sure\? Today's weight is 105 kg\./);
    fireEvent.click(within(card).getByTestId("weight-check-2-ok"));
    expect(within(card).queryByTestId("weight-check-2")).toBeNull();
  });
});

describe("long words fold behind MORE", () => {
  it("the first lines stay; the rest is a tap away and never cut", async () => {
    await at(2027, 2, 15, spp());
    const card = pick("Back Squat");
    const more = within(card).getByTestId("card-more");
    expect(more.textContent).toBe("MORE");
    expect(more.getAttribute("aria-expanded")).toBe("false");
    const folded = [...card.querySelectorAll("[data-folded]")];
    expect(folded.length).toBeGreaterThan(0);
    folded.forEach((e) => expect(e.hidden).toBe(true));
    /* what shows ends on a full stop, and every word is still there */
    const libs = within(card).queryAllByTestId("card-lib").concat(within(card).queryAllByTestId("card-desc"));
    const all = libs.map((e) => e.textContent).join(" ");
    const seen = libs[0].firstChild.nodeType === 3 ? libs[0].textContent.slice(0, libs[0].textContent.length - (libs[0].querySelector("[data-folded]") || { textContent: "" }).textContent.length) : "";
    if (seen) expect(seen).toMatch(/[.!?]$/);
    fireEvent.click(more);
    expect(more.textContent).toBe("LESS");
    card.querySelectorAll("[data-folded]").forEach((e) => expect(e.hidden).toBe(false));
    expect(libs.map((e) => e.textContent).join(" ")).toBe(all);
  });
});

describe("the movement block's moves, drawn", () => {
  it("a move with a figure shows it where the circle was; ticked, it carries a tick", async () => {
    await at(2027, 2, 15, spp());
    const card = pick("The movement block");
    const drawn = [...card.querySelectorAll("[data-row-still]")];
    expect(drawn.length).toBeGreaterThan(3);
    drawn.forEach((d) => { expect(d.querySelector("svg[data-still]")).not.toBeNull(); expect(d.getAttribute("data-ticked")).toBe("0"); expect(d.children.length).toBe(1); });
    /* a row with no figure keeps its circle */
    const rows = [...card.querySelectorAll("button[aria-label^='Tick ']")];
    expect(rows.length).toBeGreaterThan(drawn.length);
    const btn = drawn[0].closest("button");
    expect(btn.getAttribute("aria-label")).toMatch(/^Tick /);
    fireEvent.click(btn);
    const now = screen.getByTestId("now-card").querySelector("[data-row-still='" + drawn[0].getAttribute("data-row-still") + "']");
    expect(now.getAttribute("data-ticked")).toBe("1");
    /* the tick on the picture */
    expect(now.children.length).toBe(2);
    expect(now.closest("button").getAttribute("aria-label")).toMatch(/^Untick /);
  });
});

/* BRIEF 65 · the working weight a step at a time, and the best set */
describe("− and + on the working weight", () => {
  it("2.5 kg a tap on the bar, 1 kg on dumbbells; a set logged after a change takes the new weight", async () => {
    await at(2026, 11, 9, live(), { "o8s-log": seed });
    let card = pick("Romanian Deadlift");
    expect(box(card).value).toBe("60");
    const step = (sg) => within(card).getByTestId("weight-steps").querySelector("[data-step='" + sg + "']");
    expect([step(-1).textContent, step(1).textContent]).toEqual(["− 2.5 kg", "+ 2.5 kg"]);
    expect(step(1).getAttribute("aria-label")).toBe("Add 2.5 kg");
    fireEvent.click(step(1));
    expect(box(card).value).toBe("62.5");
    fireEvent.click(within(card).getByRole("button", { name: "Set 1" }));
    expect(logged("mSw2-mon-rdl").sets[0]).toMatchObject({ ok: true, w: "62.5" });
    fireEvent.click(step(-1)); fireEvent.click(step(-1));
    expect(box(card).value).toBe("57.5");
    fireEvent.click(within(card).getByRole("button", { name: "Set 2" }));
    expect(logged("mSw2-mon-rdl").sets.filter((x) => x && x.ok).map((x) => x.w)).toEqual(["62.5", "57.5"]);
    /* the split squat is held with dumbbells */
    card = pick("Bulgarian Split Squat");
    expect(within(card).getByTestId("weight-steps").querySelector("[data-step='1']").textContent).toBe("+ 1 kg");
  });
});

describe("the best set", () => {
  const hist = Object.assign({}, seed, { "mSw1-sat-rdl": { sets: [{ ok: true, w: "70", r: "6" }, { ok: true, w: "65", r: "6" }], n: "Romanian Deadlift", d: "2026-11-07" } });
  it("the best before today under last time; a set that beats it marked NEW BEST, and the next has to beat that", async () => {
    await at(2026, 11, 9, live(), { "o8s-log": hist });
    const card = pick("Romanian Deadlift");
    /* 70 × 6 is worth more than 60 × 8 */
    expect(within(card).getByTestId("best-set").textContent).toMatch(/^★ Best · 70 kg × 6 · Sat,? 7 Nov$/);
    const marked = () => [...card.querySelectorAll("[data-set-btn]")].filter((b) => b.querySelector("[data-set-best]")).map((b) => b.getAttribute("data-set-btn"));
    /* last time was 70 and 65: the box starts at 70. 60 × 8 doesn't beat the best */
    expect(box(card).value).toBe("70");
    fireEvent.change(box(card), { target: { value: "60" } });
    fireEvent.click(within(card).getByRole("button", { name: "Set 1" }));
    expect(logged("mSw2-mon-rdl").sets[0]).toMatchObject({ w: "60", r: "8" });
    expect(marked()).toEqual([]);
    /* 72.5 × 8 beats it; the same again doesn't beat that */
    fireEvent.change(box(card), { target: { value: "72.5" } });
    fireEvent.click(within(card).getByRole("button", { name: "Set 2" }));
    fireEvent.click(within(card).getByRole("button", { name: "Set 3" }));
    expect(marked()).toEqual(["2"]);
    expect(card.querySelector("[data-set-btn='2'] [data-set-best]").textContent).toBe("★ NEW BEST");
    /* the best line is the best before today, whatever today brings */
    expect(within(card).getByTestId("best-set").textContent).toMatch(/70 kg × 6/);
  });
  it("nothing logged before: no best line and no marks", async () => {
    await at(2026, 11, 9, live());
    const card = pick("Romanian Deadlift");
    expect(within(card).queryByTestId("best-set")).toBeNull();
    fireEvent.change(box(card), { target: { value: "100" } });
    fireEvent.click(within(card).getByRole("button", { name: "Set 1" }));
    expect(card.querySelector("[data-set-best]")).toBeNull();
  });
});


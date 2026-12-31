import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor, fireEvent, within, cleanup } from "@testing-library/react";
import App from "./App.jsx";
import { buildSeason, illReturn } from "./builder.js";

/* BACK FROM ILLNESS — after a day ticked ill, the app advises two good
   mornings before hard training and leaves the choice to the athlete.
   Every date, answer and weight here is made up. Strength, Power and
   Physique from Monday 4 January 2027: week 7 from 15 February. */
const SPP = { booked: false, classic: false, spp: true, fitness: "moderate", rounds: 6, mins: 3, rest: 60, weighIn: "before", emphasis: "none" };
const MAXES = { squat: 140, bench: 100, tbdl: 180, pp: 70, cw_squat: 120, cw_tbdl: 160, cw_bench: 90, cw_pp: 60 };
const base = () => ({ macroBase: 1, iron: false, sound: false, autoRest: true, medStage: 1, breathStage: 1, hardLevel: 1, sitLen: 30, v12: true,
  start: "2026-10-26", imStart: "2026-10-26", rangeStart: "2026-10-26", levelStart: "2026-10-26", program: "prep", easyPeak: "180",
  plans: [{ from: "2027-01-04", made: "2027-01-01", inputs: SPP }], season: SPP });
const ILL = { a: ["n", "n", "n", "n", "y"] }, WELL = { a: ["n", "n", "n", "n", "n"] }, RAISED = { a: ["y", "n", "n", "n", "n"] };
const ticks = (n) => { const o = {}; for (let w = 1; w <= n; w++) ["mon", "tue", "wed", "thu", "sat", "sun"].forEach((d) => { o["mSw" + w + "-" + d] = ["A", "B"]; }); return o; };

describe("the rule", () => {
  const s = buildSeason({ plans: [{ from: "2027-01-04", made: "2027-01-01", inputs: SPP }], today: "2027-02-15" });
  const log = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => ["mSw" + k + "-check", v]));
  it("counts the good mornings since the last ill day, today's included, and stops at two", () => {
    expect(illReturn(s, log({ "6-sun": ILL }), "2027-02-15")).toEqual({ last: "2027-02-14", good: 0 });
    expect(illReturn(s, log({ "6-sun": ILL, "7-mon": WELL }), "2027-02-15")).toEqual({ last: "2027-02-14", good: 1 });
    expect(illReturn(s, log({ "6-sun": ILL, "7-mon": WELL, "7-tue": WELL }), "2027-02-16")).toBe(null);
  });
  it("a morning with the resting heart rate up, or a check left unfinished, isn't a good one", () => {
    expect(illReturn(s, log({ "6-sun": ILL, "7-mon": RAISED, "7-tue": WELL }), "2027-02-16")).toEqual({ last: "2027-02-14", good: 1 });
    expect(illReturn(s, log({ "6-sun": ILL, "7-mon": { a: ["n", "n"] }, "7-tue": WELL }), "2027-02-16")).toEqual({ last: "2027-02-14", good: 1 });
  });
  it("ill again starts the count again; ill today, never ill, or more than two weeks ago says nothing", () => {
    expect(illReturn(s, log({ "6-sat": ILL, "6-sun": WELL, "7-mon": ILL, "7-tue": WELL }), "2027-02-16")).toEqual({ last: "2027-02-15", good: 1 });
    expect(illReturn(s, log({ "6-sun": ILL, "7-mon": ILL }), "2027-02-15")).toBe(null);
    expect(illReturn(s, {}, "2027-02-15")).toBe(null);
    expect(illReturn(s, log({ "5-mon": ILL }), "2027-02-15")).toEqual({ last: "2027-02-01", good: 0 });
    expect(illReturn(s, log({ "5-mon": ILL }), "2027-02-16")).toBe(null);
  });
  it("a check answered before the ill question was added never counts, and a fight's own week is left alone", () => {
    expect(illReturn(s, log({ "6-sun": ILL, "7-mon": { a: ["n", "n", "n", "n"] } }), "2027-02-15")).toEqual({ last: "2027-02-14", good: 0 });
    const f = buildSeason({ plans: [{ from: "2027-01-04", made: "2027-01-01", inputs: Object.assign({}, SPP, { booked: true, fight: "2027-03-20" }) }], today: "2027-02-15" });
    const all = {}; f.rows.forEach((r) => { all["m" + r.mac + "w" + r.kw + "-sun-check"] = ILL; });
    expect(illReturn(f, all, "2027-03-16")).toBe(null);
    expect(illReturn(f, all, "2027-02-16")).toEqual({ last: "2027-02-14", good: 0 });
  });
});

describe("on the screens", () => {
  async function at(d, extra) {
    vi.setSystemTime(new Date(2027, 1, d, 6, 0, 0));
    const store = Object.assign({ "o8s-settings": base(), "o8s-maxes": MAXES, "o8s-done": ticks(6) }, extra);
    Object.keys(store).forEach((k) => { if (store[k] != null) localStorage.setItem(k, JSON.stringify(store[k])); });
    render(<App />);
    await waitFor(() => expect(screen.queryByText("LOADING…")).not.toBeInTheDocument());
  }
  const saved = (k) => JSON.parse(localStorage.getItem(k) || "{}");
  const sick = { "o8s-log": { "mSw6-sun-check": ILL, "mSw7-mon-check": WELL }, "o8s-ready": { "mSw6-sun": "R", "mSw7-mon": "G" } };
  const total = () => Number(document.querySelector('[data-day-shortcut="GYM"]').getAttribute("data-tile-total"));
  const level = () => screen.getByTestId("readiness").getAttribute("data-level");
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); localStorage.clear(); localStorage.setItem("o8s-migrated", "true"); });
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  it("the morning after: the notice, and the session stays as written until he chooses", async () => {
    await at(15, sick);
    expect(screen.getByTestId("ill-return").textContent).toMatch(/^You were ill on Sunday 14 February, with one good morning since\. Two is safer before hard training\..*Your choice\./);
    expect(level()).toBe("G");
  });
  it("EASIER DAY takes the heavy work off for that day only, survives reopening and a changed answer, and can be undone", async () => {
    await at(15, sick);
    const full = total();
    fireEvent.click(screen.getByRole("button", { name: "EASIER DAY" }));
    expect(screen.queryByTestId("ill-return")).not.toBeInTheDocument();
    expect(screen.getByTestId("ill-easy")).toBeInTheDocument();
    expect(level()).toBe("R"); expect(total()).toBeLessThan(full);
    expect(saved("o8s-ready")["mSw7-mon"]).toBe("R");
    expect(saved("o8s-settings").illPick).toEqual({ d: "2027-02-15", easy: true });
    cleanup(); await at(15, { "o8s-settings": null, "o8s-log": null, "o8s-ready": null });
    expect(level()).toBe("R");
    fireEvent.click(screen.getByRole("button", { name: "TRAIN AS PLANNED INSTEAD" }));
    expect(level()).toBe("G"); expect(total()).toBe(full);
    expect(saved("o8s-ready")["mSw7-mon"]).toBe("G");
    expect(screen.queryByTestId("ill-easy")).not.toBeInTheDocument(); expect(screen.queryByTestId("ill-return")).not.toBeInTheDocument();
  });
  it("TRAIN AS PLANNED changes nothing in the session and isn't asked again that day", async () => {
    await at(15, sick);
    const full = total();
    fireEvent.click(screen.getByRole("button", { name: "TRAIN AS PLANNED" }));
    expect(level()).toBe("G"); expect(total()).toBe(full);
    cleanup(); await at(15, { "o8s-settings": null, "o8s-log": null, "o8s-ready": null });
    expect(screen.queryByTestId("ill-return")).not.toBeInTheDocument();
  });
  it("an easier day yesterday doesn't carry over, and a second good morning ends the notice", async () => {
    const st = Object.assign(base(), { illPick: { d: "2027-02-15", easy: true } });
    await at(16, { "o8s-settings": st, "o8s-log": { "mSw6-sun-check": ILL, "mSw7-mon-check": WELL, "mSw7-tue-check": WELL }, "o8s-ready": { "mSw7-mon": "R", "mSw7-tue": "G" } });
    expect(level()).toBe("G");
    expect(screen.queryByTestId("ill-return")).not.toBeInTheDocument(); expect(screen.queryByTestId("ill-easy")).not.toBeInTheDocument();
  });
  it("answered inside the Gym page, the notice is beside the check, above CONTINUE", async () => {
    await at(15, { "o8s-log": { "mSw6-sun-check": ILL }, "o8s-ready": { "mSw6-sun": "R" } });
    expect(screen.queryByTestId("ill-return")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Open Gym", exact: true }));
    fireEvent.click(screen.getByTestId("hero-go"));
    fireEvent.click(within(screen.getByTestId("gym-inline-check")).getByTestId("readiness-individual"));
    within(screen.getByTestId("gym-inline-check")).getAllByRole("button", { name: "NO", exact: true }).forEach((b) => fireEvent.click(b));
    const card = screen.getByTestId("gym-readiness");
    expect(within(card).getByTestId("ill-return")).toBeInTheDocument();
    expect(screen.getAllByTestId("ill-return").length).toBe(1);
    fireEvent.click(within(card).getByRole("button", { name: "EASIER DAY" }));
    expect(within(card).getByText("Reduced or recovery session today")).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "CONTINUE TO WORKOUT" })).toBeInTheDocument();
  });
  it("with the comeback week on offer, the offer carries the line and there's one notice, not two", async () => {
    await at(15, { "o8s-done": ticks(5), "o8s-log": { "mSw6-sun-check": ILL, "mSw7-mon-check": WELL }, "o8s-ready": { "mSw6-sun": "R", "mSw7-mon": "G" } });
    expect(screen.getByTestId("comeback-offer").textContent).toMatch(/You were ill on Sunday 14 February, with one good morning since\. Two is the safer start\./);
    expect(screen.queryByTestId("ill-return")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "NOT NOW" }));
    expect(screen.getByTestId("ill-return")).toBeInTheDocument();
  });
  it("never ill: no notice anywhere", async () => {
    await at(15, { "o8s-log": { "mSw7-mon-check": WELL }, "o8s-ready": { "mSw7-mon": "G" } });
    expect(screen.queryByTestId("ill-return")).not.toBeInTheDocument();
  });
});

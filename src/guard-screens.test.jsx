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

/* THE DAY CHANGES UNDER WAY (30 December 2026): what's on the page and what goes in the log, not only which cards there are */
const CHECK = (k) => ({ [k + "-check"]: { a: ["n", "n", "n", "n", "n"] } });
/* the same day opened again, with the morning's colour or the log changed */
async function again(store) { cleanup(); Object.keys(store).forEach((k) => localStorage.setItem(k, JSON.stringify(store[k]))); render(<App />);
  await waitFor(() => expect(screen.queryByText("LOADING…")).not.toBeInTheDocument()); }
const openGym = () => { openWholeDay(); if (document.querySelector('[data-page="GYM"]').hidden) fireEvent.click(screen.getAllByRole("button", { name: /Open Gym/ })[0]); };
const setText = (card, i) => card.querySelector('[data-set-btn="' + i + '"] [data-set-label]').textContent;

describe("a joint reported on the Gym page", () => {
  it("takes the jumps and sprints off at once, says so, and a tap by mistake is taken back", async () => {
    await at(25, { "o8s-log": CHECK("mSw2-thu"), "o8s-ready": { "mSw2-thu": "G" } });
    openGym(); expect(screen.queryByTestId("guard-note")).not.toBeInTheDocument();
    fireEvent.click(document.querySelector("[data-sore-add=ach]"));
    expect(logged()["sore-now"]).toEqual({ s: [{ a: "ach", from: "2027-02-25" }] });
    expect(screen.getAllByTestId("guard-note")[0].textContent).toMatch(/^Achilles sore: no jumps, no sprints/);
    fireEvent.click(screen.getByRole("button", { name: "TAPPED BY MISTAKE" }));
    expect(logged()["sore-now"]).toEqual({ s: [] }); expect(wholeDay()).toContain("Heavy Sled Sprint");
  });
  it("two days later it's still off, warm-up included, until IT'S BETTER", async () => {
    await at(27, { "o8s-log": Object.assign(CHECK("mSw2-sat"), { "sore-now": { s: [{ a: "kn", from: "2027-02-25" }] } }), "o8s-ready": { "mSw2-sat": "G" } });
    openGym(); expect(screen.getByTestId("sore-today").textContent).toMatch(/KNEE · since 25 Feb/);
    fireEvent.click(screen.getByRole("button", { name: "IT'S BETTER" }));
    expect(logged()["sore-now"]).toEqual({ s: [{ a: "kn", from: "2027-02-25", to: "2027-02-27" }] });
  });
  it("stopping a sled run for pain asks where; the hamstring takes the day's jumps too, and the run done is kept", async () => {
    await at(25, { "o8s-log": CHECK("mSw2-thu"), "o8s-ready": { "mSw2-thu": "G" } });
    const card = pick("Heavy Sled Sprint"); fireEvent.click(setButton(card, 1));
    fireEvent.click(within(screen.getByTestId("now-card")).getByRole("button", { name: /Hurts more than 3/ }));
    fireEvent.click(within(screen.getByTestId("pain-where")).getByRole("button", { name: "HAMSTRING" }));
    const l = logged(); expect(l["sore-now"].s[0]).toMatchObject({ a: "ham", from: "2027-02-25" }); expect(l["mSw2-thu-sled"].runs[0]).toBe(true); expect(l["mSw2-thu-cards"].at).toEqual({ B: "G||" });
    const rows = wholeDay(); expect(rows).toContain("Heavy Sled Sprint"); expect(rows).not.toContain("Box Jumps"); expect(rows).not.toContain("Trap Bar Jump"); expect(rows).toContain("Trap Bar Deadlift");
  });
});

describe("the morning's colour changes after training has started", () => {
  const S = [{ ok: true, w: "60", r: "8" }, { ok: true, w: "60", r: "8" }, { ok: true, w: "60", r: "8" }];
  const LOG = () => Object.assign(CHECK("mSw2-mon"), { "mSw1-mon-rdl": { sets: S, n: "x", d: "2027-02-15" } });
  it("a weight typed for the sets still to do comes down with it, the set already logged doesn't move, and going back to green never leaves it higher than typed", async () => {
    await at(22, { "o8s-log": LOG(), "o8s-ready": { "mSw2-mon": "G" } });
    let card = pick("Romanian Deadlift"); fireEvent.click(setButton(card, 1));
    fireEvent.change(within(card).getByTestId("weight-box").querySelector("input"), { target: { value: "70" } });
    expect(setText(card, 1)).toMatch(/60 kg/);
    for (const [c, kg, said] of [["Y", "65", "Yellow morning: about 7% off the weight you typed"], ["R", "65", "Red morning: about 7% off the weight you typed"], ["G", "70", null]]) {
      await again({ "o8s-ready": { "mSw2-mon": c } }); card = pick("Romanian Deadlift");
      expect([c, box(card)]).toEqual([c, kg]); expect(setText(card, 1)).toMatch(/60 kg/); expect(setText(card, 2)).toMatch(new RegExp(kg + " kg"));
      expect(within(card).queryByTestId("easier-weight") ? within(card).getByTestId("easier-weight").textContent : null).toBe(said);
    }
    await again({ "o8s-ready": { "mSw2-mon": "Y" } }); card = pick("Romanian Deadlift"); fireEvent.click(setButton(card, 2));
    expect(logged()["mSw2-mon-rdl"].sets.map((x) => x.w)).toEqual(["60", "65", undefined]);
  });
  it("the calf raise goes to half on red, on the page and in the log", async () => {
    await at(22, { "o8s-log": Object.assign(LOG(), { "mSw2-mon-s_calf": { w0: "40", w0n: 0, n: "x", d: "2027-02-22" } }), "o8s-ready": { "mSw2-mon": "R" } });
    const card = pick("Towel Calf Raise + Hanging Leg Raise"), calf = card.querySelector("[data-set-id=s_calf]");
    expect(box(calf)).toBe("20"); fireEvent.click(setButton(calf, 1)); expect(logged()["mSw2-mon-s_calf"].sets[0]).toMatchObject({ ok: true, w: "20" });
  });
  it("red: no line anywhere asks for more weight, though last time was the top of the range on every set", async () => {
    const top = (id, n) => ({ ["mSw1-tue-" + id]: { sets: [1, 2, 3].map(() => ({ ok: true, w: "30", r: n })), n: "x", d: "2027-02-16" } });
    await at(23, { "o8s-log": Object.assign(CHECK("mSw2-tue"), top("s_row", "10"), top("s_dip", "10")), "o8s-ready": { "mSw2-tue": "G" } });
    const n = wholeDay().filter((x) => /Row \+ Weighted Dip/.test(x))[0]; pick(n); const ids = [...document.querySelectorAll("[data-set-id]")].map((x) => x.getAttribute("data-set-id"));
    const l = {}; ids.forEach((id) => Object.assign(l, top(id, "10")));
    await again({ "o8s-log": Object.assign(CHECK("mSw2-tue"), l), "o8s-ready": { "mSw2-tue": "G" } }); pick(n); expect(screen.getAllByTestId("step-up").length).toBeGreaterThan(0);
    await again({ "o8s-ready": { "mSw2-tue": "R" } }); pick(n); expect(screen.queryAllByTestId("step-up")).toEqual([]); expect(document.body.textContent).not.toMatch(/add the smallest step/i);
  });
  it("a squat with a set in it when the morning turns red stays, stopped, with the set", async () => {
    await at(22, { "o8s-log": Object.assign(LOG(), { "mSw2-mon-squat": { sets: [{ ok: true, r: "6", w: "105" }, {}, {}], n: "Back Squat", d: "2027-02-22" } }), "o8s-ready": { "mSw2-mon": "R" } });
    const card = pick("Back Squat"); expect(within(card).getByTestId("card-stopped").textContent).toMatch(/Back Squat · 105 kg × 6/); expect(card.querySelector("[data-set-id]")).toBe(null);
  });
});

describe("what a bar speed does on the card", () => {
  const pts = [[50, "1.0"], [60, "0.89"], [70, "0.8"], [80, "0.69"], [85, "0.65"]].map(([load, speed]) => ({ load, speed, d: "2027-02-10" }));
  const store = (src) => ({ "o8s-settings": Object.assign(base(), { profiles: { squat: { points: pts, work: 140, drawn: "2027-02-10" } } }, src ? { velSource: src } : {}), "o8s-ready": { "mSw2-mon": "G" },
    "o8s-log": Object.assign(CHECK("mSw2-mon"), { "mSw1-mon-squat": { sets: [{ ok: true, w: "105", r: "6" }], n: "Back Squat", d: "2027-02-15", v1: "0.90", vt: 0.75, vl: "squat", vd: "2027-02-15", vk: 105, vs: src || null, vc: src === "bar" ? 1 : 0 } }) });
  const type = (card, val) => { const s = within(card).getByTestId("bar-speed"); fireEvent.change(s.querySelector("input"), { target: { value: val } }); return within(card).getByTestId("bar-speed").textContent; };
  it("from a watch, fast at two sessions running: the weight stays, and there is no button to add any", async () => {
    await at(22, store("app")); const card = pick("Back Squat"), t = type(card, "0.95");
    expect(t).toMatch(/STAY/); expect(t).not.toMatch(/ADD 2\.5%/); expect(setText(card, 2)).toMatch(/107\.5 kg/);
    expect(type(card, "0.50")).toMatch(/STAY/); expect(setText(card, 2)).toMatch(/107\.5 kg/);
  });
  it("from a reported external sensor, two fast readings cannot change load without validation", async () => {
    await at(22, store("bar")); expect(type(pick("Back Squat"), "0.95")).not.toMatch(/ADD 2\.5%/);
    const s = store("bar"); s["o8s-log"]["mSw2-mon-squat"] = { sets: [{ w: "120" }, {}, {}] };
    await again(s); expect(type(pick("Back Squat"), "0.95")).not.toMatch(/ADD 2\.5%/);
  });
});

describe("an exercise with no video", () => {
  it("says so, and points to its words; one that has a video says nothing", async () => {
    await at(22, { "o8s-log": CHECK("mSw2-mon"), "o8s-ready": { "mSw2-mon": "G" } });
    const n = wholeDay().find((x) => /leg extension, slow|knee hold/i.test(x));
    const card = pick(n); if (/slow/.test(n)) expect(within(card).getByTestId("no-video").textContent).toBe("No video for this one yet, only a drawing. Follow the coaching words."); else expect(within(card).queryByTestId("no-video")).toBe(null);
    expect(within(pick("Back Squat")).queryByTestId("no-video")).toBe(null);
  });
});

describe("the trims on the page", () => {
  it("Saturday's extras say so, and its intervals can go to later in the day", async () => {
    await at(27, { "o8s-log": CHECK("mSw2-sat"), "o8s-ready": { "mSw2-sat": "G" } });
    expect(within(pick("Hanging Leg Raise")).getByTestId("card-optional").textContent).toMatch(/^Optional\./);
    expect(within(pick("Landmine Rotation")).queryByTestId("card-optional")).toBe(null);
    const card = pick("The 4 × 4 Intervals"); fireEvent.click(within(card).getByRole("button", { name: "DO IT LATER TODAY" }));
    expect(logged()["mSw2-sat-later"]).toEqual({ L: { H: 1 } }); expect(wholeDay()).toContain("The 4 × 4 Intervals");
  });
  it("Thursday's shorter session: picked, then put back", async () => {
    await at(25, { "o8s-log": CHECK("mSw2-thu"), "o8s-ready": { "mSw2-thu": "G" } });
    openGym(); fireEvent.click(screen.getByRole("button", { name: "DO THE SHORTER SESSION", hidden: true }));
    expect([...screen.getByTestId("shorter-keep").children].map((x) => x.textContent)).toEqual(["Heavy Sled Sprint", "Trap Bar Deadlift", "Nordic Curls", "Trap Bar Jump"]);
    expect(wholeDay()).not.toContain("Rotational Scoop Throw");
    await again({}); openGym(); fireEvent.click(screen.getByRole("button", { name: "BACK TO THE FULL SESSION" })); expect(logged()["mSw2-thu-short"]).toBeUndefined(); expect(wholeDay()).toContain("Rotational Scoop Throw");
  });
});

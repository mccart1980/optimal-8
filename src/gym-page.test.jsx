import { openExerciseRow, openWholeDay } from "./revised-test-navigation.jsx";
import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor, fireEvent, within, cleanup } from "@testing-library/react";
import App from "./App.jsx";

/* ================================================================
   BRIEF 61 — THE GYM PAGE, AND TODAY'S WEEK ON ONE LINE
   The GYM page: the session and its one button, what today works on
   the body, today's targets, then the exercises in the session's own
   order, a part at a time, a card each with its figure. TODAY's week is
   one line; the plan's note is no longer on TODAY.
   Strength, Power and Physique on Monday 14 December 2026.
   ================================================================ */
const SPP = { booked: false, classic: false, spp: true, fitness: "moderate", rounds: 6, mins: 3, rest: 60, weighIn: "before", emphasis: "none" };
const PREP = Object.assign({}, SPP, { spp: false });
const MAXES = { squat: 140, bench: 100, tbdl: 180, pp: 70, cw_squat: 120, cw_tbdl: 160, cw_bench: 90, cw_pp: 60 };
const base = (extra) => Object.assign({ macroBase: 1, iron: false, sound: false, autoRest: true, medStage: 1, breathStage: 1, hardLevel: 1, sitLen: 30, v12: true,
  start: "2026-10-26", imStart: "2026-10-26", rangeStart: "2026-10-26", levelStart: "2026-10-26", program: "prep", easyPeak: "180" }, extra || {});
const live = (extra) => base(Object.assign({ plans: [{ from: "2026-10-26", made: "2026-10-25", inputs: PREP }, { from: "2026-11-02", made: "2026-11-01", inputs: Object.assign({}, SPP, { restart: true }) }], season: SPP }, extra || {}));
/* last Monday's sets: the squat, the Romanian deadlifts and the split squats */
const sets = (n, r, w) => ({ sets: Array.from({ length: n }, () => ({ ok: true, r, w })) });
const LAST = { "mSw6-mon-squat": sets(4, "6", "85"), "mSw6-mon-rdl": sets(3, "8", "75"), "mSw6-mon-rfess": sets(2, "5", "12"),
  /* the tendon work's weights: no targets of their own */
  "mSw6-mon-s_t_calf_h": sets(5, "4", "20"), "mSw6-mon-s_t_calf_l": sets(5, "4", "20"), "mSw6-mon-s_t_aout_h": sets(5, "4", "5"), "mSw6-mon-s_t_aout_l": sets(5, "4", "5"),
  "mSw6-mon-s_t_knee_h": sets(5, "4", "10"), "mSw6-mon-s_t_toe_h": sets(5, "4", "5"), "mSw6-mon-s_t_toe_l": sets(5, "4", "5"),
  /* today's own first set: not last time */
  "mSw7-mon-rdl": { sets: [{ ok: true, r: "6", w: "80" }] } };

async function at(y, m, d, h, mins, store, extra) {
  vi.setSystemTime(new Date(y, m - 1, d, h, mins, 0));
  localStorage.setItem("o8s-settings", JSON.stringify(live(extra)));
  localStorage.setItem("o8s-maxes", JSON.stringify(MAXES));
  Object.keys(store || {}).forEach((k) => localStorage.setItem(k, JSON.stringify(store[k])));
  render(<App />);
  await waitFor(() => expect(screen.queryByText("LOADING…")).not.toBeInTheDocument());
}
const tile = (k) => document.querySelector('[data-tile="' + k + '"]');
const gym = () => document.querySelector('[data-page="GYM"]');
const parts = () => [...gym().querySelectorAll("[data-part]")];
const again = () => { cleanup(); localStorage.clear(); localStorage.setItem("o8s-migrated", "true"); };

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); localStorage.clear(); localStorage.setItem("o8s-migrated", "true"); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("TODAY's week on one line (brief 61)", () => {
  it("says the week and the programme on one line, no bar; tapped, the programme's dates and this week's, the weeks either side and every week", async () => {
    await at(2026, 12, 14, 9, 30);
    const wk = screen.getByTestId("week-card");
    expect(within(wk).getByTestId("week-title").textContent).toMatch(/^Week 7 of 12/);
    expect(within(wk).getByTestId("week-programme").textContent.length).toBeGreaterThan(0);
    expect(screen.queryByTestId("programme-bar")).toBe(null);
    expect(screen.queryByTestId("week-panel")).toBe(null);
    expect(within(wk).getByTestId("day-strip")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Pick a week" }));
    const dates = screen.getByTestId("week-dates");
    expect(within(dates).getByText("The programme")).toBeInTheDocument();
    expect(within(dates).getByText("2 Nov to 24 Jan")).toBeInTheDocument();
    expect(within(dates).getByText("14–20 Dec")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next week" }));
    expect(screen.getByTestId("week-title").textContent).toMatch(/^Week 8 of 12/);
    expect(screen.getByTestId("week-panel")).toBeInTheDocument();
    fireEvent.click(within(screen.getByTestId("week-picker")).getByRole("button", { name: "Week 7" }));
    expect(screen.queryByTestId("week-panel")).toBe(null);
    expect(screen.getByTestId("week-title").textContent).toMatch(/^Week 7 of 12/);
  });

  it("the plan's note isn't on TODAY, even the day it's written", async () => {
    await at(2026, 12, 14, 9, 30, {}, { planNote: "Fight booked. From 2 Nov: twelve weeks of this, then four of that", planNoteAt: "2026-12-14" });
    expect(screen.queryByTestId("plan-note")).toBe(null);
    expect(document.body.textContent).not.toMatch(/twelve weeks of this/);
  });
});

describe("the GYM page (brief 61)", () => {
  it("the session first, then what today works, then the exercises; nothing lists them twice", async () => {
    await at(2026, 12, 14, 9, 30, { "o8s-log": LAST });
    fireEvent.click(tile("GYM"));
    const order = [...gym().querySelectorAll('[data-testid="session-hero"], [data-testid="body-map"], [data-testid="targets"], [data-testid="running-order"], [data-testid="gym-parts"]')].map((e) => e.getAttribute("data-testid"));
    expect(order).toEqual(["session-hero", "body-map", "gym-parts"]);
    /* ending the workout, and the session's options, once there's a workout to end */
    again(); await at(2026, 12, 14, 9, 30, { "o8s-log": LAST, "o8s-ready": { "mSw7-mon": "G" } }); fireEvent.click(tile("GYM"));
    expect(within(gym()).getByTestId("end-row")).toBeInTheDocument();
    expect(within(gym()).getByTestId("session-options").open).toBe(false);
    again(); await at(2026, 12, 14, 9, 30, { "o8s-log": LAST }); fireEvent.click(tile("GYM"));
    expect(within(gym()).getByTestId("hero-go").textContent).toBe("COMPLETE READINESS CHECK");
  });

  it("what today works: the legs, the trunk and the shins as main work, nothing of the chest; the words say so", async () => {
    await at(2026, 12, 14, 9, 30);
    const map = within(gym()).getByTestId("body-map");
    const lit = (state) => [...new Set([...map.querySelectorAll('[data-lit="' + state + '"]')].map((e) => e.getAttribute("data-muscle")))];
    expect(lit("main")).toEqual(expect.arrayContaining(["quads", "glutes", "hamstrings", "calves", "abs", "obliques", "shins"]));
    expect(lit("main").indexOf("chest")).toBe(-1);
    expect(lit("no")).toEqual(expect.arrayContaining(["chest", "biceps", "neck"]));
    expect(within(map).getByTestId("map-main").textContent).toMatch(/^Main work · .*quads/);
    expect(map.querySelectorAll("svg[role=img]").length).toBe(2);
    /* main work bright, the rest dim, the others off */
    expect(map.querySelector('[data-lit="main"]').getAttribute("fill")).toBe("var(--o8-map-main)");
    expect(map.querySelector('[data-lit="also"]').getAttribute("fill")).toBe("var(--o8-map-also)");
    expect(map.querySelector('[data-lit="no"]').getAttribute("fill")).toBe("var(--o8-map-off)");
    /* (brief 64) the main work pulses, with a glow of its own colour; what only helps stays still */
    /* browsers write the animation back in their own order: read its parts */
    const anim = (e) => { const a = e.style.animation || ""; return [/\bmapBeat\b/.test(a) ? "mapBeat" : /\bmapGlow\b/.test(a) ? "mapGlow" : "", /\b1\.8s\b/.test(a), /\binfinite\b/.test(a)].join(" "); };
    [...map.querySelectorAll('[data-lit="main"]')].forEach((e) => expect(anim(e)).toBe("mapBeat true true"));
    [...map.querySelectorAll('[data-lit="also"], [data-lit="no"]')].forEach((e) => expect(e.style.animation).toBe(""));
    const glows = [...map.querySelectorAll("[data-map-glow]")];
    expect(glows.length).toBe(2);
    glows.forEach((g) => {
      expect(anim(g)).toBe("mapGlow true true");
      const id = g.getAttribute("filter").match(/^url\(#(.+)\)$/)[1];
      expect(g.ownerSVGElement.querySelector("filter").getAttribute("id")).toBe(id);
      expect(g.ownerSVGElement.querySelector("filter feGaussianBlur")).not.toBe(null);
      /* the glow is the main work's own shapes, and only those */
      const mainD = [...g.ownerSVGElement.querySelectorAll('[data-lit="main"]')].map((e) => e.getAttribute("d"));
      expect([...g.querySelectorAll("path")].map((e) => e.getAttribute("d"))).toEqual(mainD);
      g.querySelectorAll("path").forEach((e) => expect(e.getAttribute("fill")).toBe("var(--o8-map-main)"));
    });
    /* the two beats are in the app's own styles */
    expect([...document.querySelectorAll("style")].some((t) => /@keyframes mapBeat \{/.test(t.textContent) && /@keyframes mapGlow \{/.test(t.textContent))).toBe(true);
    /* each side's glow is its own */
    expect(new Set(glows.map((g) => g.getAttribute("filter"))).size).toBe(2);
    /* (brief 100) small, beside its words, so the exercises come sooner */
    expect(map.getAttribute("data-compact")).toBe("1");
    [...map.querySelectorAll("svg[role=img]")].forEach((v) => expect(Number(v.getAttribute("width"))).toBeLessThan(72));
  });

  it("in the Fighter look the map is still small beside its words, and the notes are under the exercises", async () => {
    await at(2026, 12, 14, 9, 30, {}, { colours: "fighter" });
    fireEvent.click(tile("GYM"));
    const g = gym(), map = within(g).getByTestId("body-map");
    expect(map.getAttribute("data-compact")).toBe("1");
    expect(map.querySelectorAll("svg[role=img]").length).toBe(2);
    expect(within(map).getByTestId("map-main").textContent).toMatch(/quads/);
    expect(map.querySelector('[data-muscle="chest"][data-lit="no"]')).not.toBeNull();
    expect(g.querySelector('[data-testid="session-hero"] img.o8-brand')).not.toBeNull();
    const notes = within(g).getByTestId("gym-memo-anchor");
    expect(notes.querySelector("textarea")).toBeTruthy();
    expect(within(g).getByTestId("gym-parts").compareDocumentPosition(notes) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  const weightOn = (n) => { const t = [...gym().querySelectorAll("[data-gym-tile]")].find((c) => c.getAttribute("data-flow-name") === n), kg = t.querySelector("[data-target-kg]");
    return [t.querySelector("[data-row-pres]").textContent, kg && kg.textContent, !!t.querySelector("[data-target-up]")]; };
  it("today's weights are on the exercises: the squat's off the working max; the Romanian deadlift's and the split squats' as last time", async () => {
    await at(2026, 12, 14, 9, 30, { "o8s-log": LAST });
    expect(weightOn("Back Squat")[0]).toMatch(/^3 × 3 .*[\d.]+ kg/);
    expect(weightOn("Back Squat")[1]).toBe(null);
    expect(weightOn("Romanian Deadlift").slice(1)).toEqual(["75 kg", false]);
    expect(weightOn("Bulgarian Split Squat").slice(1)).toEqual(["12 kg", false]);
  });

  it("no lifting with a weight to aim at, no weight shown: a first week has only the squat's", async () => {
    await at(2026, 12, 14, 9, 30);
    expect(weightOn("Back Squat")[0]).toMatch(/[\d.]+ kg/);
    expect([weightOn("Romanian Deadlift")[1], weightOn("Bulgarian Split Squat")[1]]).toEqual([null, null]);
  });

  it("a prescription is never cut short on its card", async () => {
    await at(2026, 12, 14, 9, 30);
    [...gym().querySelectorAll("[data-row-pres]")].forEach((e) => expect(e.style.webkitLineClamp || e.style.overflow || "").toBe(""));
  });

  it("the exercises in the session's own order, a part at a time, numbered 1 to 12, each a card with its figure; a pair across the page with both", async () => {
    await at(2026, 12, 14, 9, 30);
    expect(parts().map((p) => p.querySelector("[data-part-label]").textContent)).toEqual(["WARM-UP", "POWER", "TENDONS · KNEES AND CALVES", "STRENGTH", "TENDONS · FEET AND ANKLES", "BACK TO BACK", "TRUNK"]);
    const cards = [...gym().querySelectorAll("[data-gym-tile]")];
    expect(cards.length).toBe(12);
    expect(cards.map((c) => Number(c.textContent.match(/^(\d+) · /)[1]))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    const seqs = cards.map((c) => Number(c.dataset.flowSeq));
    expect(seqs).toEqual(seqs.slice().sort((a, b) => a - b));
    const squat = cards.find((c) => c.getAttribute("data-flow-name") === "Back Squat");
    expect(squat.querySelector("[data-still]").getAttribute("data-still")).toBe("squat");
    expect(cards[0].querySelector("[data-still]")).not.toBe(null);
    const pair = cards.find((c) => c.getAttribute("data-flow-name") === "Dead Bug + Cable Woodchop");
    expect(pair.getAttribute("data-gym-tile")).toBe("wide");
    expect(pair.querySelectorAll("[data-still]").length).toBe(2);
    expect(within(pair).getByText("Dead Bug + Cable Woodchop")).toBeInTheDocument();
  });

  it("a card opens its step card; its tick ticks it and counts on the GYM tile; the card the day is on says NOW", async () => {
    await at(2026, 12, 14, 9, 30, {"o8s-ready":{"mSw7-mon":"G"}});
    fireEvent.click(tile("GYM"));
    const squat = () => [...gym().querySelectorAll("[data-gym-tile]")].find((c) => c.getAttribute("data-flow-name") === "Back Squat");
    fireEvent.click(within(squat()).getByRole("button", { name: "Tick Back Squat" }));
    expect(within(squat()).getByRole("button", { name: "Untick Back Squat" })).toBeInTheDocument();
    expect(tile("GYM").getAttribute("data-tile-done")).toBe("1");
    const id = squat().getAttribute("data-flow-id");
    fireEvent.click(within(squat()).getAllByRole("button")[1]);
    expect(screen.getByTestId("now-card").getAttribute("data-flow-id")).toBe(id);
    openWholeDay();
    expect(gym().hidden).toBe(false);
    expect(squat().textContent).toMatch(/· NOW/);
  });

  it("every short step shows the first time an exercise comes up; once it has been logged, today's way and the safety line stay and the rest is one tap away", async () => {
    const squat = () => [...gym().querySelectorAll("[data-gym-tile]")].find((c) => c.getAttribute("data-flow-name") === "Back Squat");
    const coach = () => within(screen.getByTestId("now-card")).getByTestId("workout-coaching");
    const how = () => coach().querySelector("details");
    const steps = () => [...within(coach()).getAllByTestId("card-steps")[0].querySelectorAll("li")].map((x) => x.textContent);
    await at(2026, 12, 14, 9, 30, { "o8s-ready": { "mSw7-mon": "G" } });
    fireEvent.click(tile("GYM")); fireEvent.click(within(squat()).getAllByRole("button")[1]);
    expect(steps().length).toBeGreaterThanOrEqual(3); expect(steps().length).toBeLessThanOrEqual(4);
    expect(steps()[0]).toBe("Bar across your upper back, feet about shoulder width.");
    expect(steps().join(" ")).toMatch(/Safety pins set just below your lowest point, every set\./);
    /* the library's own words, every one, are one tap away */
    expect(how().open).toBe(false); expect(how().querySelector("summary").textContent).toBe("Full guide");
    expect(within(how()).getAllByTestId("card-lib")[0].textContent).toMatch(/^Bar across your upper back, feet about shoulder width\. Sit down until your hips are just below your knees/);
    again();
    await at(2026, 12, 14, 9, 30, { "o8s-log": LAST, "o8s-ready": { "mSw7-mon": "G" } });
    fireEvent.click(tile("GYM")); fireEvent.click(within(squat()).getAllByRole("button")[1]);
    expect(steps().join(" ")).toMatch(/Safety pins set just below your lowest point, every set\./);
    expect(steps()).not.toContain("Bar across your upper back, feet about shoulder width.");
    expect(how().open).toBe(false); expect(how().querySelector("summary").textContent).toBe("How to do it");
    expect([...within(how()).getByTestId("card-steps-all").querySelectorAll("li")][0].textContent).toBe("Bar across your upper back, feet about shoulder width.");
  });

  it("a rest day: no map and no targets, the session card says so", async () => {
    await at(2026, 12, 18, 9, 30);
    expect(within(gym()).queryByTestId("body-map")).toBe(null);
    expect(within(gym()).queryByTestId("targets")).toBe(null);
    expect(within(gym()).getByTestId("hero-title").textContent).toBe("Rest day");
  });
});

describe("Fighter session-first dashboard and rest", () => {
  it("keeps four day destinations and starts the same rest clock when a real set is logged", async () => {
    await at(2026,12,14,9,30,{"o8s-ready":{"mSw7-mon":"G"},"o8s-log":LAST}, {colours:"fighter"});
    expect([...screen.getByTestId("day-tiles").querySelectorAll("[data-tile]")].map(el=>el.dataset.tile).sort()).toEqual(["EVENING","FOOD","GYM","MORNING"]);
    fireEvent.click(tile("GYM"));
    expect(within(gym()).queryByTestId("rest-quick")).not.toBeInTheDocument();
    const squat = gym().querySelector('[data-flow-name="Back Squat"]');
    fireEvent.click(within(squat).getAllByRole("button")[1]);
    const card = screen.getByTestId("now-card");
    const first = card.querySelector('[data-set-btn="1"]');
    expect(within(card).getByTestId("workout-previous").textContent).toBe("85 kg");
    expect(within(card).getByTestId("workout-rest")).toBeInTheDocument();
    fireEvent.click(within(card).getByTestId("quick-adjust"));
    const plus=within(card).getByTestId("quick-weight-plus"); fireEvent.click(plus);
    expect(first.querySelector("[data-set-label]").textContent).toMatch(/kg/);
    expect(first.querySelector("[data-set-prev]").textContent).toBe("85 kg × 6");
    expect(first).not.toBeNull();
    fireEvent.click(first.querySelector("[data-set-log]"));
    const dock=screen.getByTestId("timer-dock");
    expect(dock).toHaveAttribute("data-rest-state","recover");
    expect(within(dock).getByRole("button",{name:"Add 15 seconds"})).toBeInTheDocument();
    fireEvent.click(within(card).getByTestId("undo-last-set"));
    expect(first).not.toHaveAttribute("data-set-logged");
    expect(screen.queryByTestId("timer-dock")).not.toBeInTheDocument();
    fireEvent.click(first.querySelector("[data-set-log]"));
    fireEvent.click(within(card).getByTestId("manual-set-rest"));
    fireEvent.click(within(card).getByTestId("undo-last-set"));
    expect(first).not.toHaveAttribute("data-set-logged");
    expect(screen.getByTestId("timer-dock")).toBeInTheDocument();
    fireEvent.click(within(screen.getByTestId("timer-dock")).getByRole("button",{name:"Close timer"}));
  });
  const openFighterSquat=async()=>{
    await at(2026,12,14,9,30,{"o8s-ready":{"mSw7-mon":"G"},"o8s-log":LAST},{colours:"fighter"});
    fireEvent.click(tile("GYM"));
    const squat=gym().querySelector('[data-flow-name="Back Squat"]');
    fireEvent.click(within(squat).getAllByRole("button")[1]);
    return screen.getByTestId("now-card");
  };
  const setRows=card=>Array.from(card.querySelectorAll("[data-set-btn]"));
  const labels=card=>setRows(card).map(row=>row.querySelector("[data-set-label]").textContent);
  it("adjust next set changes only one pending row, even after it is logged",async()=>{
    const card=await openFighterSquat(), initial=labels(card);
    expect(initial.length).toBeGreaterThan(1);
    expect(screen.queryByTestId("timer-dock")).toBeNull();
    fireEvent.click(within(card).getByTestId("quick-adjust"));
    fireEvent.click(within(card).getByTestId("quick-weight-plus"));
    const changed=labels(card);
    expect(setRows(card)[0]).not.toHaveAttribute("data-set-logged");
    expect(screen.queryByTestId("timer-dock")).toBeNull();
    expect(changed[0]).not.toBe(initial[0]);
    expect(changed.slice(1)).toEqual(initial.slice(1));
    fireEvent.click(setRows(card)[0].querySelector("[data-set-log]"));
    expect(labels(card)).toEqual(changed);
    expect(screen.getByTestId("timer-dock").textContent).toContain("Next: Set 2");
    expect(screen.getByTestId("timer-dock").textContent).toContain(initial[1]);
  });
  it("edit all sets applies only to every unlogged row",async()=>{
    const card=await openFighterSquat();
    fireEvent.click(setRows(card)[0].querySelector("[data-set-log]"));
    const logged=labels(card)[0];
    fireEvent.click(within(card).getByTestId("bulk-adjust"));
    fireEvent.change(within(card).getByLabelText("All remaining weights (kg)"),{target:{value:"127.5"}});
    fireEvent.change(within(card).getByLabelText("All remaining reps"),{target:{value:"2"}});
    fireEvent.click(within(card).getByRole("button",{name:"Apply to unlogged sets",exact:false}));
    expect(labels(card)[0]).toBe(logged);
    expect(labels(card).slice(1).every(x=>x==="127.5 kg × 2")).toBe(true);
    expect(setRows(card)[0]).toHaveAttribute("data-set-logged","1");
    expect(screen.getByTestId("timer-dock").textContent).toContain("127.5 kg × 2");
  });
  it("a logged set can only be corrected deliberately, without altering other rows",async()=>{
    const card=await openFighterSquat();
    fireEvent.click(setRows(card)[0].querySelector("[data-set-log]"));
    const initial=labels(card);
    fireEvent.click(within(card).getByRole("button",{name:"Adjust next set"}));
    fireEvent.click(within(card).getByTestId("quick-reps-plus"));
    expect(labels(card)[0]).toBe(initial[0]);
    const changed=labels(card);
    fireEvent.click(within(card).getByRole("button",{name:"Correct logged set 1"}));
    fireEvent.click(within(card).getByTestId("quick-weight-minus"));
    expect(labels(card)[0]).toBe(initial[0]);
    fireEvent.click(within(card).getByRole("button",{name:"Save correction",exact:true}));
    expect(labels(card)[0]).not.toBe(initial[0]);
    expect(labels(card).slice(1)).toEqual(changed.slice(1));
    expect(setRows(card)[0]).toHaveAttribute("data-set-logged","1");
  });
  it("celebrates a genuine personal best only when a set is logged",async()=>{
    const card=await openFighterSquat();
    fireEvent.click(within(card).getByTestId("quick-adjust"));
    fireEvent.click(within(card).getByTestId("quick-weight-plus"));
    expect(document.querySelector('[data-kind="best"]')).toBeNull();
    fireEvent.click(setRows(card)[0].querySelector("[data-set-log]"));
    expect(document.querySelector('[data-kind="best"]')).toHaveTextContent("Estimated strength best");
    expect(screen.getByTestId("log-set")).toBeEnabled();
    expect(setRows(card)[0]).toHaveAttribute("data-set-logged","1");
  });
  it("allows an explicit all-clear only when no answer has been flagged, without guessing readiness",async()=>{
    await at(2026,12,14,9,30,{"o8s-log":LAST},{colours:"fighter"});
    fireEvent.click(screen.getByRole("button",{name:"Open Gym",exact:true}));
    const squat=gym().querySelector('[data-flow-name="Back Squat"]');
    fireEvent.click(within(squat).getAllByRole("button")[1]);
    const check=within(gym()).getByTestId("gym-inline-check");
    expect(within(gym()).queryByRole("button",{name:"CONTINUE TO WORKOUT",exact:true})).toBeNull();
    expect(within(check).getByRole("list").querySelectorAll("li").length).toBe(5);
    fireEvent.click(within(check).getByTestId("readiness-all-no"));
    fireEvent.click(within(gym()).getByRole("button",{name:"CONTINUE TO WORKOUT",exact:true}));
    expect(screen.getByTestId("card-name").textContent).toBe("Back Squat");
  });
  it("keeps the readiness check in Gym and continues to the exact exercise after answering it once", async()=>{
    await at(2026,12,14,9,30,{"o8s-log":LAST},{colours:"fighter"});
    fireEvent.click(screen.getByRole("button",{name:"Open Gym",exact:true}));
    expect(within(gym()).getByTestId("hero-go").textContent).toBe("COMPLETE READINESS CHECK");
    const squat=gym().querySelector('[data-flow-name="Back Squat"]');
    fireEvent.click(within(squat).getAllByRole("button")[1]);
    expect(screen.queryByTestId("today-now")).toBeNull();
    const check=within(gym()).getByTestId("gym-inline-check");
    expect(gym().hidden).toBe(false);
    fireEvent.click(within(check).getByTestId("readiness-individual"));
    for(const row of check.querySelectorAll("[data-check-q]")) if(!row.hasAttribute("data-auto"))fireEvent.click(within(row).getByRole("button",{name:"NO",exact:true}));
    fireEvent.click(within(gym()).getByRole("button",{name:"CONTINUE TO WORKOUT",exact:true}));
    expect(screen.getByTestId("card-name").textContent).toBe("Back Squat");
    expect(screen.getByTestId("workout-previous").textContent).toBe("85 kg");
  });
});

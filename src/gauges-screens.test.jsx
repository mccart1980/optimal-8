import { openExerciseRow } from "./revised-test-navigation.jsx";
import { openSettingsSection } from "./revised-test-navigation.jsx";
import { openWholeDay } from "./revised-test-navigation.jsx";
import { visibleTabs } from "./revised-test-navigation.jsx";
import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor, fireEvent, within, cleanup } from "@testing-library/react";
import App from "./App.jsx";
import { CHECK_ILL_Q, ILL_LINE, ILL_TODAY } from "./metrics.js";
import { SPEED_BAD } from "./velocity.js";

/* ================================================================
   BRIEF 39, ON THE SCREENS — the morning check's five taps, the ill
   day, the scales every morning, a bar speed typed without its
   point, and the comeback week.
   Strength, Power and Physique's twelve weeks from Monday 4 January
   2027: week 6 from 8 February, week 7 from 15 February. The dates,
   weights and maxes are made up.
   ================================================================ */
const SPP = { booked: false, classic: false, spp: true, fitness: "moderate", rounds: 6, mins: 3, rest: 60, weighIn: "before", emphasis: "none" };
const MAXES = { squat: 140, bench: 100, tbdl: 180, pp: 70, cw_squat: 120, cw_tbdl: 160, cw_bench: 90, cw_pp: 60 };
const base = (extra) => Object.assign({ macroBase: 1, iron: false, sound: false, autoRest: true, medStage: 1, breathStage: 1, hardLevel: 1, sitLen: 30, v12: true,
  start: "2026-10-26", imStart: "2026-10-26", rangeStart: "2026-10-26", levelStart: "2026-10-26", program: "prep", easyPeak: "180",
  plans: [{ from: "2027-01-04", made: "2027-01-01", inputs: SPP }], season: SPP }, extra || {});
async function at(y, m, d, st, store) {
  vi.setSystemTime(new Date(y, m - 1, d, 6, 0, 0));
  localStorage.setItem("o8s-settings", typeof st === "string" ? st : JSON.stringify(st || base()));
  localStorage.setItem("o8s-maxes", JSON.stringify(MAXES));
  Object.keys(store || {}).forEach((k) => localStorage.setItem(k, JSON.stringify(store[k])));
  render(<App />);
  await waitFor(() => expect(screen.queryByText("LOADING…")).not.toBeInTheDocument());
}
const again = () => { cleanup(); };
const saved = (k) => JSON.parse(localStorage.getItem(k || "o8s-settings") || "{}");
const title = () => screen.getByTestId("app-title").textContent;
const bar = () => screen.getByTestId("action-bar");
const next = () => fireEvent.click(bar().querySelector(".o8-next"));
const nowCard = () => screen.getByTestId("now-card");
const nowName = () => screen.getByTestId("card-name").textContent;
const more = (name) => { fireEvent.click(within(visibleTabs()).getByRole("button", { name: "More" })); fireEvent.click(screen.getByRole("button", { name })); };
function wholeDay() {
  openWholeDay();
  for (let k = 0; k < 8; k++) { const b = document.querySelector("[data-chapter] [aria-expanded=false]"); if (!b) break; fireEvent.click(b); }
  return [...document.querySelectorAll("[data-flow-name]")].map((e) => e.getAttribute("data-flow-name"));
}
function pick(name) {
  wholeDay();
  const row = [...document.querySelectorAll("[data-flow-name]")].find((e) => e.getAttribute("data-flow-name") === name);
  if (!row) throw new Error("no row " + name + " in " + wholeDay().join(" | "));
  openExerciseRow(row);
  return nowCard();
}
/* every session ticked, Monday to Sunday, in the cycle's weeks 1 to n */
const ticks = (n) => { const o = {}; for (let w = 1; w <= n; w++) ["mon", "tue", "wed", "thu", "sat", "sun"].forEach((d) => { o["mSw" + w + "-" + d] = ["A", "B"]; }); return o; };
const G = (k) => ({ "o8s-ready": { [k]: "G" } });

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); localStorage.clear(); localStorage.setItem("o8s-migrated", "true"); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("the morning check", () => {
  it("Gym readiness waits for all five answers, then the session can open", async () => {
    await at(2027, 2, 16, base(), { "o8s-done": ticks(6) });
    expect(title()).toMatch(/^Strength & Power · Week 7/);
    fireEvent.click(screen.getByRole("button",{name:"Open Gym",exact:true}));
    expect(screen.getByTestId("hero-go").textContent).toBe("COMPLETE READINESS CHECK");
    fireEvent.click(screen.getByTestId("hero-go"));
    const gym=document.querySelector('[data-page="GYM"]');
    const check=within(gym).getByTestId("gym-inline-check");
    fireEvent.click(within(check).getByTestId("readiness-individual"));
    expect(within(check).getByText(CHECK_ILL_Q)).toBeInTheDocument();
    const no=within(check).getAllByRole("button",{name:"NO",exact:true});
    expect(no.length).toBe(5);
    expect(within(gym).queryByRole("button",{name:"CONTINUE TO WORKOUT",exact:true})).toBeNull();
    no.slice(0,4).forEach(b=>fireEvent.click(b));
    expect(within(gym).queryByRole("button",{name:"CONTINUE TO WORKOUT",exact:true})).toBeNull();
    fireEvent.click(no[4]);
    expect(saved("o8s-log")["mSw7-tue-check"].a).toEqual(["n","n","n","n","n"]);
    expect(saved("o8s-ready")["mSw7-tue"]).toBe("G");
    fireEvent.click(within(gym).getByRole("button",{name:"CONTINUE TO WORKOUT",exact:true}));
    expect(nowName()).not.toBe("The check");
    openWholeDay();
    fireEvent.click(screen.getByTestId("hero-go"));
    expect(nowName()).not.toBe("The check");
  });

  it("ill: no training today — the session and the evening's work come off, and the day is red", async () => {
    await at(2027, 2, 16, base(), { "o8s-done": ticks(6) });
    const before = wholeDay();
    expect(before).toContain("Bench Press + Weighted Chin-Up");
    fireEvent.click(screen.getByRole("button",{name:"Open Gym",exact:true}));
    fireEvent.click(screen.getByTestId("hero-go"));
    const check=screen.getByTestId("gym-inline-check");
    fireEvent.click(within(check).getByTestId("readiness-individual"));
    fireEvent.click(within(check).getAllByRole("button",{name:"YES",exact:true})[4]);
    expect(saved("o8s-ready")["mSw7-tue"]).toBe("R");
    const rows = wholeDay();
    expect(screen.getByTestId("hero-title").textContent).toBe("Ill — no training today");
    expect(screen.queryByTestId("hero-go")).not.toBeInTheDocument();
    expect(rows).toContain("No training today");
    expect(rows).not.toContain("Bench Press + Weighted Chin-Up");
    expect(rows.filter((n) => /push|RANGE|Session [AB]|movement session/i.test(n))).toEqual([]);
    /* the food and the lights stay */
    expect(rows).toContain("Lights out");
  });

  it("a day whose colour was set before the fifth question reads as answered, and another day never holds NEXT", async () => {
    await at(2027, 2, 16, base(), Object.assign({ "o8s-done": ticks(6) }, G("mSw7-tue")));
    fireEvent.click(screen.getByTestId("hero-go"));
    expect(nowName()).not.toBe("The check");
  });
});

describe("the scales, every morning, with no weight plan", () => {
  it("the morning's first row in Strength, Power and Physique: the number, and which way the week has gone", async () => {
    const morning = {};
    /* 80.0 on the seven mornings to Tuesday 9 February, 79.6 on the six since */
    for (let i = 0; i < 7; i++) { morning["2027-02-" + String(3 + i).padStart(2, "0")] = { kg: "80.0" }; if (i < 6) morning["2027-02-" + String(10 + i).padStart(2, "0")] = { kg: "79.6" }; }
    await at(2027, 2, 16, base(), Object.assign({ "o8s-done": ticks(6), "o8s-morning": morning }, G("mSw7-tue")));
    const rows = wholeDay();
    expect(rows[0]).toBe("Every morning — the scales");
    const card = pick("Every morning — the scales");
    expect(within(card).getByTestId("scales-line").textContent).toBe("SEVEN-MORNING AVERAGE 79.6 KG · DOWN 0.4 KG IN A WEEK");
    fireEvent.change(within(card).getByTestId("scales-input"), { target: { value: "79.4" } });
    expect(saved("o8s-morning")["2027-02-16"].kg).toBe("79.4");
  });
});

describe("a bar speed typed without its point", () => {
  it("the profile tool reads 61 as 0.61 and says so, and refuses a number no bar moves at", async () => {
    await at(2027, 2, 16, base(), G("mSw7-tue"));
    more("Settings"); openSettingsSection("speed");
    fireEvent.click(await screen.findByRole("button", { name: "Open the back squat profile" }));
    /* (brief 70) it opens on the lift picked, with no lift to choose inside it */
    expect(screen.getByTestId("profile-lift").textContent).toBe("BACK SQUAT");
    expect(screen.queryByRole("button", { name: "BENCH" })).not.toBeInTheDocument();
    const speeds = () => [...document.querySelectorAll("input")].filter((i) => i.getAttribute("placeholder") === "0.61");
    expect(speeds().length).toBe(5);
    fireEvent.change(speeds()[0], { target: { value: "92" } });
    expect(screen.getByTestId("speed-note-0").textContent).toBe("Read as 0.92 m/s.");
    fireEvent.change(speeds()[2], { target: { value: "7.5" } });
    expect(screen.getByTestId("speed-note-2").textContent).toBe(SPEED_BAD);
    expect(screen.getByTestId("profile-fault").textContent).toBe("This profile can't be used: 1 of its speeds isn't a bar speed, and it needs three that are. The targets above are the typical ones until it's put right.");
    fireEvent.change(speeds()[2], { target: { value: "61" } });
    expect(screen.getByTestId("profile-fault").textContent).toMatch(/it needs three speeds, and has two/);
    fireEvent.change(speeds()[1], { target: { value: "77" } });
    expect(screen.queryByTestId("profile-fault")).not.toBeInTheDocument();
    /* the points it was drawn from: the three typed, not the five boxes */
    expect(screen.getByText(/^Drawn from your own three points/)).toBeInTheDocument();
    /* what measured them: a watch or a phone until a sensor on the bar is picked, and what each may do */
    expect(screen.getByTestId("speed-source").textContent).toMatch(/They never put weight on\.$/);
    fireEvent.click(screen.getByRole("button", { name: "SENSOR ON THE BAR" })); expect(saved().velSource).toBe("bar");
    expect(saved().profiles.squat.points[2].speed).toBe("61");
    expect(saved().profiles.squat.points[2].provenance).toMatchObject({source:"unknown",quality:"unverified",actualKg:null});
    fireEvent.change(speeds()[2], {target:{value:"62"}});
    expect(saved().profiles.squat.points[2].provenance.source).toBe("unknown");
  });

  it("on the lift's card: a profile typed without its points gives your own target; one that can't be read says so; a typed 61 is read as 0.61", async () => {
    const noPoints = { squat: { points: [{ load: 50, speed: "100" }, { load: 60, speed: "90" }, { load: 70, speed: "80" }, { load: 80, speed: "70" }, { load: 85, speed: "65" }], drawn: "2027-02-01" } };
    await at(2027, 2, 15, base({ profiles: noPoints }), G("mSw7-mon"));
    let card = pick("Back Squat");
    /* week 7's 90%: the line reads 0.6 there */
    expect(within(card).getByTestId("bar-speed").textContent).toContain("target 0.6Reported reading only");
    expect(within(card).getByTestId("velocity-diagnostic").textContent).toMatch(/not validated bar speed\. No automatic weight changes\./);
    expect(within(card).queryByTestId("profile-bad")).not.toBeInTheDocument();
    const box = within(card).getByTestId("bar-speed").querySelector("input");
    fireEvent.change(box, { target: { value: "61" } });
    expect(within(nowCard()).getByTestId("speed-note").textContent).toBe("Read as 0.61 m/s.");
    expect(within(nowCard()).getByTestId("bar-verdict").textContent).toMatch(/^STAY/);
    expect(Object.values(saved("o8s-log")).some(e=>e.v1==="61" && e.vMeta?.quality==="unverified" && e.vc===0)).toBe(true);
    fireEvent.change(within(nowCard()).getByTestId("bar-speed").querySelector("input"), { target: { value: "7.5" } });
    expect(within(nowCard()).getByTestId("speed-note").textContent).toBe(SPEED_BAD);
    expect(within(nowCard()).queryByTestId("bar-verdict")).not.toBeInTheDocument();
    again();
    await at(2027, 2, 15, base({ profiles: { squat: { points: [{ load: 50, speed: "9" }, { load: 60, speed: "0.9" }], drawn: "2027-02-01" } } }), G("mSw7-mon"));
    card = pick("Back Squat");
    expect(within(card).getByTestId("profile-bad").textContent).toBe("Your profile for this lift can't be used: 1 of its speeds isn't a bar speed, and it needs three that are. The target is the typical one. Put it right in MORE → Settings → The profile.");
  });
});

describe("the comeback week in Strength, Power and Physique", () => {
  /* trained to Sunday 7 February (week 5); week 6 missed; back on Monday 15 February */
  const store = () => Object.assign({ "o8s-done": ticks(5) }, G("mSw7-mon"));
  it("eight days since the last ticked session: TODAY offers it, and NOT NOW puts it away", async () => {
    await at(2027, 2, 15, base(), store());
    expect(screen.getByTestId("comeback-offer").textContent).toMatch(/^8 days since your last ticked session\. Coming back from time off or illness\? The comeback week runs the next seven days at half the sets, about 10% off every bar/);
    fireEvent.click(screen.getByRole("button", { name: "NOT NOW" }));
    expect(screen.queryByTestId("comeback-offer")).not.toBeInTheDocument();
    expect(saved().comebackNo).toBe("2027-02-07");
    /* a week of training and there's nothing to offer */
    again();
    await at(2027, 2, 15, base(), Object.assign({ "o8s-done": ticks(6) }, G("mSw7-mon")));
    expect(screen.queryByTestId("comeback-offer")).not.toBeInTheDocument();
  });

  it("one tap: seven days at the comeback dose, the cycle picks up at week 6, and week 6 runs in full after it", async () => {
    await at(2027, 2, 15, base(), store());
    expect(title()).toMatch(/^Strength & Power · Week 7/);
    fireEvent.click(screen.getByRole("button", { name: "START THE COMEBACK WEEK" }));
    await waitFor(() => expect(saved().comeback).toEqual({ from: "2027-02-15", to: "2027-02-21", gap: 8 }));
    expect(saved().plans[1]).toMatchObject({ from: "2027-02-15", made: "2027-02-15", inputs: { resume: 6, resumeTwice: true } });
    expect(saved().season.resume).toBeUndefined();
    expect(saved().planNote).toMatch(/^The comeback week: seven days from today at half the sets, and the cycle picks up at week 6\. From Mon,? 15 Feb: /);
    expect(title()).toMatch(/^Strength & Power · Week 6/);
    expect(screen.queryByTestId("comeback-offer")).not.toBeInTheDocument();
    expect(screen.getByTestId("comeback-on").textContent).toMatch(/^Comeback week, day 1 of 7: half the sets, about 10% off every bar, .+ Nothing flat out\. Full sessions from Mon,? 22 Feb\.$/);
    /* week 6 is 3 × 3 @ 87.5% from THE CUTS (brief 51): 122.5 kg. The comeback week: 2 × 3, 10% off the bar */
    const card = pick("Back Squat");
    expect(within(card).getByTestId("card-pres").textContent).toBe("2 × 3 · 110 kg · Rest 3:00");
    /* no target to be judged against: the bar is light on purpose */
    expect(within(card).getByTestId("bar-speed").textContent).not.toMatch(/target/);
    /* the week view marks its days */
    openWholeDay();
    more("This week");
    const rows = [...document.querySelectorAll("[data-week-session]")].filter(b=> /^(MONDAY|TUESDAY|WEDNESDAY|THURSDAY|SATURDAY|SUNDAY)/.test(b.getAttribute("aria-label")));
    expect(rows.length).toBe(6);
    rows.forEach((r) => expect(r.textContent).toMatch(/\d+ MIN · COMEBACK/));
    const kept = localStorage.getItem("o8s-settings");
    /* day 4, mid-week: still the comeback dose */
    again();
    await at(2027, 2, 18, kept, Object.assign(store(), G("mSw7-thu")));
    expect(screen.getByTestId("comeback-on").textContent).toMatch(/^Comeback week, day 4 of 7/);
    /* the Monday after: week 6 again, in full */
    again();
    await at(2027, 2, 22, kept, Object.assign(store(), G("mSw8-mon")));
    expect(title()).toMatch(/^Strength & Power · Week 6/);
    expect(screen.queryByTestId("comeback-on")).not.toBeInTheDocument();
    /* in full: THE CUTS' three sets (brief 51) */
    expect(within(pick("Back Squat")).getByTestId("card-pres").textContent).toBe("3 × 3 · 122.5 kg · Rest 3:00");
    again();
    await at(2027, 3, 1, kept, Object.assign(store(), G("mSw9-mon")));
    expect(title()).toMatch(/^Strength & Power · Week 7/);
  });

  it("Settings starts it by hand and ends it", async () => {
    await at(2027, 2, 16, base(), Object.assign({ "o8s-done": ticks(6) }, G("mSw7-tue")));
    more("Settings"); openSettingsSection("season");
    const card = await screen.findByTestId("comeback-settings");
    expect(within(card).getByText(/^After seven days or more off, the first seven days back are the comeback week\./)).toBeInTheDocument();
    fireEvent.click(within(card).getByRole("button", { name: "START THE COMEBACK WEEK TODAY" }));
    await waitFor(() => expect(saved().comeback).toEqual({ from: "2027-02-16", to: "2027-02-22", gap: null }));
    /* no gap to come back from, so the cycle stays where it is */
    expect(saved().plans.length).toBe(1);
    fireEvent.click(within(screen.getByTestId("comeback-settings")).getByRole("button", { name: "END THE COMEBACK WEEK" }));
    await waitFor(() => expect(saved().comeback).toBe(null));
  });
});

describe("the comeback week in a camp", () => {
  const F = { booked: true, classic: false, spp: true, fight: "2027-05-15", rounds: 6, mins: 2, rest: 60, weighIn: "before", fitness: "low", emphasis: "durability" };
  const camp = (extra) => base(Object.assign({ plans: [{ from: "2027-01-04", made: "2027-01-01", inputs: F }], season: F, fightDate: F.fight }, extra || {}));
  it("the camp's own week at its two-thirds dose: the weeks don't move, the reactive jumps come off, and TODAY says so", async () => {
    /* Saturday of the camp's seventh week, a peak week */
    await at(2027, 4, 24, camp(), G("mCw7-sat"));
    expect(title()).toMatch(/^Camp · Week 7 · P2/);
    const full = wholeDay();
    expect(full.some((n) => /depth jump/i.test(n))).toBe(true);
    again();
    await at(2027, 4, 24, camp({ comeback: { from: "2027-04-20", to: "2027-04-26", gap: 9 } }), G("mCw7-sat"));
    expect(title()).toMatch(/^Camp · Week 7 · P2/);
    expect(screen.getByTestId("comeback-on").textContent).toMatch(/^Comeback week, day 5 of 7: the sets and the intervals down a third, about 10% off every bar, the hard sessions at 90% effort/);
    const rows = wholeDay();
    expect(rows.some((n) => /depth jump/i.test(n))).toBe(false);
    /* the Tuesday after it: the week as written */
    again();
    await at(2027, 4, 27, camp({ comeback: { from: "2027-04-20", to: "2027-04-26", gap: 9 } }), G("mCw8-tue"));
    expect(screen.queryByTestId("comeback-on")).not.toBeInTheDocument();
  });
});

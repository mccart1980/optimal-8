import { openSettingsSection } from "./revised-test-navigation.jsx";
import { openWholeDay } from "./revised-test-navigation.jsx";
import { visibleTabs } from "./revised-test-navigation.jsx";
import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor, fireEvent, within, cleanup } from "@testing-library/react";
import App from "./App.jsx";
import { planWords } from "./season-ui.jsx";
import { HEAD_OPEN_YES, HEAD_OPEN_ASK } from "./safety.js";

/* ================================================================
   BRIEF 38, ON THE SCREENS — a running camp keeps its weeks; the
   week before a camp that follows Strength, Power and Physique is
   left alone; the week view's minutes are the home screen's; and
   the head check after a fight speaks up in the next fight's week.
   The dates and answers here are made up.
   ================================================================ */
const F = { booked: true, classic: false, spp: true, fight: "2027-05-15", rounds: 6, mins: 2, rest: 60, weighIn: "before", fitness: "low", emphasis: "durability" };
const plans = [{ from: "2027-01-04", made: "2027-01-01", inputs: F }];
const settings = (extra) => JSON.stringify(Object.assign({ start: "2026-09-28", macroBase: 1, iron: false, sound: false, autoRest: true, medStage: 1, breathStage: 1, hardLevel: 1, sitLen: 30,
  imStart: "2026-09-28", levelStart: "2026-09-28", v12: true, program: "spp", plans, season: F, fightDate: F.fight }, extra || {}));
const saved = () => JSON.parse(localStorage.getItem("o8s-settings"));
const title = () => screen.getByTestId("app-title").textContent;
async function mount(y, m, d, st) {
  vi.setSystemTime(new Date(y, m - 1, d, 6, 0, 0));
  localStorage.setItem("o8s-settings", st || settings());
  render(<App />);
  await waitFor(() => expect(screen.queryByText("LOADING…")).not.toBeInTheDocument());
}
const more = (name) => { fireEvent.click(within(visibleTabs()).getByRole("button", { name: "More" })); fireEvent.click(screen.getByRole("button", { name })); };
const field = (label) => screen.getAllByText(label)[0].parentElement.querySelector("input");
const WEEKS_LEFT = "build · easy week and tests · peak · peak · last hard week · sharpen · fight week";
/* the whole day, every chapter open: the rows' names in order */
function wholeDay() {
  openWholeDay();
  for (let k = 0; k < 8; k++) { const b = document.querySelector("[data-chapter] [aria-expanded=false]"); if (!b) break; fireEvent.click(b); }
  return [...document.querySelectorAll("[data-flow-name]")].map((e) => e.getAttribute("data-flow-name"));
}
const hasPreCamp = () => wholeDay().some((n) => /pre-camp check/i.test(n));

describe("brief 38 on the screens", () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); localStorage.clear(); localStorage.setItem("o8s-migrated", "true"); });
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  it("the plan line names the camp's weeks; Prep's and the cycle's codes read as before", () => {
    expect(planWords("a 10-week camp from Mon 8 Mar: F1 · F · B2 · B3 · E · P1 · P2 · P3 · S · FW — 6 × 2, low fitness."))
      .toBe("a 10-week camp from Mon 8 Mar: foundation at two-thirds · foundation · build · build · easy week and tests · peak · peak · last hard week · sharpen · fight week — 6 × 2, low fitness.");
    expect(planWords("the short-notice camp from Mon 8 Mar: F · E1 · E2 · S · FW.")).toBe("the short-notice camp from Mon 8 Mar: foundation · engine · last hard week · sharpen · fight week.");
    expect(planWords("Then the fight on Sat 5 Jun, 6 × 2: the easy week, then FW.")).toBe("Then the fight on Sat 5 Jun, 6 × 2: the easy week, then fight week.");
    expect(planWords("3 weeks of Strength, Power and Physique (S2 · S3 · S4), then the camp you're on carries on: S · FW."))
      .toBe("3 weeks of Strength, Power and Physique (weeks 2 to 4), then the camp you're on carries on: sharpen · fight week.");
    /* a week run twice, and the cycle starting again: each unbroken run on its own */
    expect(planWords("carries on: S6 · S6 · S7 · S8, test week")).toBe("carries on: week 6, then weeks 6 to 8, test week");
    expect(planWords("(S10 · S11 · S12 · S1 · S2 · S3 · S4), then")).toBe("(weeks 10 to 12, then weeks 1 to 4), then");
    /* Prep's weeks are not the camp's: P1 · P2 · P3 with no fight week after them stay as they are */
    expect(planWords("Prep carries on: P1 · P2 · P3 · P4, test day Sat 30 Jan.")).toBe("Prep carries on: P1 · P2 · P3 · P4, test day Sat 30 Jan.");
  });

  it("a re-plan in the camp's third week: Settings says the camp keeps its weeks, and it does", async () => {
    await mount(2027, 3, 25);                                /* Thursday of the camp's week 3 */
    expect(title()).toMatch(/^Camp · Week 3 · B2/);
    more("Settings"); openSettingsSection("season");
    await screen.findByText("Fight booked?");
    /* with a camp running the form says what it keeps, before and after a change */
    expect(screen.getByText(/7 weeks from Mon,? 29 Mar to the fight week: the camp you're on keeps its weeks — /).textContent).toContain(WEEKS_LEFT + ".");
    fireEvent.change(field("Rounds"), { target: { value: "4" } });
    expect(screen.getByText(/7 weeks from Mon,? 29 Mar to the fight week: the camp you're on keeps its weeks — /).textContent).toContain(WEEKS_LEFT + ".");
    fireEvent.click(screen.getByRole("button", { name: /^RE-PLAN FROM MON,? 29 MAR/ }));
    await waitFor(() => expect(saved().plans.length).toBe(2));
    expect(saved().planNote).toMatch(/^rounds 6 → 4\. From Mon,? 29 Mar: the camp you're on carries on: B3 · E · P1 · P2 · P3 · S · FW — 4 × 2, low fitness, durability, engine-first\.$/);
    /* the line is shown with the weeks named */
    expect(screen.getAllByText(planWords(saved().planNote)).length).toBeGreaterThan(0);
    expect(planWords(saved().planNote)).toContain("the camp you're on carries on: " + WEEKS_LEFT + " — 4 × 2");
    /* the week after: week 4 of the same camp, not week 1 of a new one */
    const kept = localStorage.getItem("o8s-settings");
    for (const [d, t] of [[[2027, 3, 29], /^Camp · Week 4 · B3 · Build$/], [[2027, 4, 6], /^Camp · Week 5 · E · /], [[2027, 5, 11], /^Camp · Week 10 · FW · Fight Week$/]]) {
      cleanup();
      await mount(d[0], d[1], d[2], kept);
      expect(title()).toMatch(t);
    }
  });

  it("a fight moved a week sooner in Settings: the weeks left are counted back from the new date", async () => {
    await mount(2027, 3, 25);
    more("Settings"); openSettingsSection("season");
    fireEvent.change((await screen.findByText("The date")).parentElement.querySelector("input"), { target: { value: "2027-05-08" } });
    expect(screen.getByText(/6 weeks from Mon,? 29 Mar to the fight week: the camp you're on, counted back from the new date — /).textContent)
      .toContain("easy week and tests · peak · peak · last hard week · sharpen · fight week.");
    fireEvent.click(screen.getByRole("button", { name: /^RE-PLAN FROM MON,? 29 MAR/ }));
    await waitFor(() => expect(saved().plans.length).toBe(2));
    expect(saved().planNote).toMatch(/the camp you're on, counted back from the new date: E · P1 · P2 · P3 · S · FW — /);
    const kept = localStorage.getItem("o8s-settings");
    cleanup();
    await mount(2027, 3, 30, kept);
    expect(title()).toMatch(/^Camp · Week 4 · E · /);
    cleanup();
    await mount(2027, 5, 4, kept);
    expect(title()).toMatch(/^Camp · Week 9 · FW · Fight Week$/);
  });

  it("the plan made again in the week before the camp: that week stays Strength, Power and Physique, with the pre-camp check on its Monday", async () => {
    await mount(2027, 3, 1);                                 /* Monday of the last week before the camp */
    expect(title()).toMatch(/^Strength & Power · Week 9/);
    expect(hasPreCamp()).toBe(true);
    /* Wednesday of that week: the rounds change, and the plan is made again from the camp's first Monday */
    cleanup();
    await mount(2027, 3, 3);
    more("Settings"); openSettingsSection("season");
    await screen.findByText("Fight booked?");
    fireEvent.change(field("Rounds"), { target: { value: "4" } });
    fireEvent.click(screen.getByRole("button", { name: /^RE-PLAN FROM MON,? 8 MAR/ }));
    await waitFor(() => expect(saved().plans.length).toBe(2));
    expect(saved().planNote).toMatch(/^rounds 6 → 4\. From Mon,? 8 Mar: a 10-week camp from Mon,? 8 Mar: F1 · F · B2 · B3 · E · P1 · P2 · P3 · S · FW — 4 × 2/);
    const kept = localStorage.getItem("o8s-settings");
    for (const [d, t] of [[[2027, 3, 3], /^Strength & Power · Week 9/], [[2027, 3, 6], /^Strength & Power · Week 9/], [[2027, 3, 7], /^Strength & Power · Week 9/], [[2027, 3, 8], /^Camp · Week 1 · F1 · /]]) {
      cleanup();
      await mount(d[0], d[1], d[2], kept);
      expect(title()).toMatch(t);
    }
    /* the week before, one week earlier, has no pre-camp check */
    cleanup();
    await mount(2027, 2, 22, kept);
    expect(title()).toMatch(/^Strength & Power · Week 8/);
    expect(hasPreCamp()).toBe(false);
  });

  it("the camp's first block says what came before it: Strength, Power and Physique, not Prep", async () => {
    await mount(2027, 3, 9);
    more("This week");
    expect(document.body.textContent).toContain("Strength, Power and Physique did the groundwork. This week is a hand-over, not a build");
    expect(document.body.textContent).not.toContain("Prep did the foundation");
    /* with Prep picked the camp's own words stand */
    cleanup();
    const prep = Object.assign({}, F, { spp: false });
    await mount(2027, 3, 9, settings({ program: "prep", plans: [{ from: "2027-01-04", made: "2027-01-01", inputs: prep }], season: prep }));
    more("This week");
    expect(document.body.textContent).toContain("Prep did the foundation");
  });

  it("the week view shows the minutes the home screen shows", async () => {
    const DAY = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
    /* the camp's first week, a peak week, the sharpen week, and a week of Strength, Power and Physique */
    for (const d of [[2027, 3, 9], [2027, 3, 11], [2027, 4, 13], [2027, 4, 17], [2027, 5, 4], [2027, 2, 2], [2027, 2, 6]]) {
      cleanup();
      await mount(d[0], d[1], d[2]);
      const home = screen.getAllByText(/^\d+ min$/).map((x) => x.textContent).find((x) => /^\d+ min$/.test(x));
      const mins = Number(home.replace(" min", ""));
      expect(mins).toBeGreaterThan(20);
      more("This week");
      const day = DAY[new Date(d[0], d[1] - 1, d[2]).getDay()];
      const row = screen.getAllByRole("button").find((b) => b.textContent.indexOf(day) === 0);
      expect(d.join("-") + " " + (row.textContent.match(/(\d+) MIN/) || [])[1]).toBe(d.join("-") + " " + mins);
    }
  });

  it("the head check after a fight, open in the next fight's week: a red line on every day of it", async () => {
    const two = Object.assign({}, F, { more: [{ fight: "2027-06-05", rounds: 6, mins: 2, rest: 60 }] });
    const st = (head) => settings({ plans: [{ from: "2027-01-04", made: "2027-01-01", inputs: two }], season: two, head });
    /* unanswered: the weeks between are held, and the next fight's week says so */
    await mount(2027, 6, 1, st({}));
    expect(title()).toMatch(/Fight Week$/);
    expect(screen.getByTestId("head-open").textContent).toBe(HEAD_OPEN_ASK);
    expect(screen.getByTestId("head-open").getAttribute("role")).toBe("alert");
    /* yes, and no all-clear marked */
    cleanup();
    await mount(2027, 6, 3, st({ "2027-05-15": { a: "yes", at: "2027-05-16" } }));
    expect(screen.getByTestId("head-open").textContent).toBe(HEAD_OPEN_YES);
    /* cleared by a doctor, or answered no: no line */
    for (const head of [{ "2027-05-15": { a: "yes", at: "2027-05-16", cleared: "2027-05-19" } }, { "2027-05-15": { a: "no", at: "2027-05-16" } }]) {
      cleanup();
      await mount(2027, 6, 1, st(head));
      expect(screen.queryByTestId("head-open")).not.toBeInTheDocument();
    }
    /* the held weeks say it their own way; the first fight's own week has nothing to say yet */
    cleanup();
    await mount(2027, 5, 25, st({}));
    expect(screen.queryByTestId("head-open")).not.toBeInTheDocument();
    cleanup();
    await mount(2027, 5, 13, st({}));
    expect(screen.queryByTestId("head-open")).not.toBeInTheDocument();
  });
});

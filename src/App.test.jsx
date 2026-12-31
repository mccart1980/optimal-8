import { openSettingsSection } from "./revised-test-navigation.jsx";
import { visibleTabs } from "./revised-test-navigation.jsx";
import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor, fireEvent, within, cleanup } from "@testing-library/react";
import App from "./App.jsx";
import { planWords } from "./season-ui.jsx";

/* A fixed Wednesday, so "today" is deterministic: the Iron Mind day, the
   sit's length and which of the five tests is this week's all move with it. */
const WED = new Date(2026, 8, 9, 9, 0, 0);      // Wed 9 Sep 2026
const MONDAY_OF_WED = "2026-09-07";

function settings(extra) {
  return JSON.stringify(Object.assign(
    { start: MONDAY_OF_WED, macroBase: 1, iron: false, sound: false, autoRest: true,
      medStage: 1, breathStage: 1, hardLevel: 1, sitLen: 30, imStart: MONDAY_OF_WED,
      camp: false, lastTen: false, taper: false, levelStart: MONDAY_OF_WED },
    extra || {}));
}

/* A block header is one element whose whole text is the block's name, with a
   leading ★ on the starred ones. */
const headMatch = (name) => (_t, el) => {
  if (!el || el.children.length) return false;
  const txt = (el.textContent || "").trim();
  return txt === name || txt === "\u2605 " + name;
};
const head = (name) => screen.getByText(headMatch(name));
/* the app header's one line: program · week · block */
const title = () => screen.getByTestId("app-title").textContent.toUpperCase();
const findHead = (name) => screen.findByText(headMatch(name));

/* a day of the week: the strip is inside the whole day now */
function pickDay(d) {
  if (!screen.queryByRole("button", { name: d })) { const wd = screen.queryByRole("button", { name: "WHOLE DAY" }); if (wd) fireEvent.click(wd); }
  fireEvent.click(screen.getByRole("button", { name: d }));
}

/* the old tabs, by the path they now live on */
function nav(name) {
  const bar = () => within(visibleTabs());
  const tab = (n) => fireEvent.click(bar().getByRole("button", { name: n }));
  const click = (n) => fireEvent.click(screen.getByRole("button", { name: n }));
  if (name === "TRACK") return tab("Progress");
  if (name === "TODAY") return tab("Today");
  if (name === "COOK" || name === "SHOP") { tab("Food"); return click(name); }
  /* MORE is one list of pages */
  tab("More");
  if (name === "GUIDE") { click("Information & Help"); return click("Full guide"); }
  return click({ WEEK: "This week", PLAN: "The programmes", SETTINGS: "Settings" }[name] || name);
}

async function mount(extra) {
  localStorage.setItem("o8s-settings", settings(extra));
  render(<App />);
  await waitFor(() => expect(screen.queryByText("LOADING…")).not.toBeInTheDocument());
}

describe("Optimal Fighter", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(WED);
    localStorage.clear();
    localStorage.setItem("o8s-migrated", "true");
    localStorage.setItem("o8s-settings", settings());
  });
  afterEach(() => vi.useRealTimers());

  const CAMP_START = "2027-01-04";              // Monday 4 January 2027
  const camp = (extra) => mount(Object.assign({ camp: true, campStart: CAMP_START }, extra || {}));
  const season = async (extra) => {
    await mount(extra);
    nav("The season");
  };

  it("gives the camp a dated week table, and a fight-week table for Saturday 13 March", async () => {
    vi.setSystemTime(new Date(2027, 2, 3, 9, 0, 0));    // camp week 9, sharpen
    await camp();

    nav("WEEK");
    expect(await screen.findByText("The camp — every number, every week, with dates")).toBeInTheDocument();
    expect(screen.getByText("4–10 Jan")).toBeInTheDocument();
    expect(screen.getByText("22–28 Feb")).toBeInTheDocument();
    expect(screen.getAllByText("1–7 Mar").length).toBeGreaterThan(0);
    expect(screen.getByText("8–13 Mar")).toBeInTheDocument();
    expect(screen.queryByText("15–21 Mar")).not.toBeInTheDocument();
    expect(screen.getAllByText("FIGHT-DAY REHEARSAL — Sunday 7 March").length).toBeGreaterThan(0);

    expect(screen.getByText("Fight week — the fight on Saturday 2027-03-13")).toBeInTheDocument();
    expect(screen.getByText(/The last round is a place you've already been/)).toBeInTheDocument();
  });

  it("puts the camp document on the PLAN tab", async () => {
    await camp();
    nav("PLAN");
    expect(await screen.findByRole("button", { name: "Camp" })).toBeInTheDocument();
    expect(screen.getAllByText("THE TEN WEEKS — EVERY NUMBER, EVERY WEEK, WITH DATES").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/THE EDGE — THE REINS OFF/).length).toBeGreaterThan(0);
  });

  /* ---------------- THE EDGE ---------------- */

  /* the season the documents date: PREP from 28 September, test day
     2 January, the camp 4 January to the fight on 13 March */
  const SEASON = { fightDate: "2027-03-13", start: "2026-09-28" };
  const ready = (m) => localStorage.setItem("o8s-ready", JSON.stringify(m));

  it("opens a phone saved on the retired Fighter on Prep's 16-week cycle, from the Monday its clock ran from, with no Hell Week", async () => {
    await mount();
    expect(title()).toBe("PREP · WEEK 1 · P1 · BUILD");
    expect(JSON.parse(localStorage.getItem("o8s-settings")).plans).toEqual([{ from: MONDAY_OF_WED, made: MONDAY_OF_WED, inputs: { booked: false, classic: false } }]);
    nav("WEEK");
    /* sixteen weeks to pick from, by number; each week's own card names the document's week it runs */
    const codes = [];
    for (let i = 0; i < 16; i++) {
      fireEvent.click(screen.getByRole("button", { name: "Pick a week" }));
      const weeks = within(screen.getByTestId("week-picker")).getAllByRole("button");
      expect(weeks.length).toBe(16);
      fireEvent.click(weeks[i]);
      codes.push((screen.getByTestId("week-card").textContent.match(/· (P\d+b?) ·/) || [])[1]);
    }
    expect(codes).toContain("P14");
    expect(codes).toContain("P12b");
    expect(screen.queryByText("HELL WEEK")).not.toBeInTheDocument();
    expect(screen.queryByText("17")).not.toBeInTheDocument();
  });

  it("renders the track and plan pages without falling over, with no Iron Mind anywhere", async () => {
    await mount();

    /* Iron Mind was taken out on 20 November 2026: no IRON page under MORE, no page in TRACK */
    fireEvent.click(within(visibleTabs()).getByRole("button", { name: "More" }));
    expect(screen.queryByRole("button", { name: "IRON" })).toBe(null);
    nav("TRACK");
    expect(screen.queryByRole("button", { name: "IRON MIND" })).toBe(null);

    fireEvent.click(screen.getByRole("button", { name: "Calisthenics" }));
    expect(await screen.findByText("Calisthenics — where each line stands")).toBeInTheDocument();
    /* (brief 63) only the lines the programme being run trains; the handstand is in every one */
    expect(screen.getByText("HANDSTAND")).toBeInTheDocument();
    expect(screen.queryByText("THE SLOW LANE")).toBe(null);
    expect(screen.getAllByText("not yet").length).toBeLessThan(7);

    fireEvent.click(screen.getByRole("button", { name: "Movement" }));
    /* nothing tested yet: each track says when its tests are, and keeps what's measured one tap away */
    expect(await screen.findByText("Range tests")).toBeInTheDocument();
    expect(screen.getByText("Movement standards")).toBeInTheDocument();
    expect(screen.getByText(/^Not tested yet\. You test these on the Sunday weekly check/)).toBeInTheDocument();
    expect(within(screen.getByTestId("range-track-fold")).getByText("90/90 sit — Back knee off the floor — right leg front")).toBeInTheDocument();
    expect(screen.getByTestId("range-track-fold").open).toBe(false);
    expect(screen.getByTestId("move-track").querySelectorAll("[data-track-standard]")).toHaveLength(15);

    nav("PLAN");
    expect(await screen.findByText("Contents")).toBeInTheDocument();
    // both documents are readable offline: once in the contents, once as the heading
    expect(screen.getAllByText("LOADING — THE BAR SPEED IS THE LAW").length).toBe(2);
    expect(screen.queryByRole("button", { name: "IRON MIND v5" })).toBe(null);
  });

  /* ================================================================
     THE MEASUREMENT LAYER
     ================================================================ */

  /* a settled week of mornings behind today, so today has a baseline
     and a seven-day average to be read against */
  const seedMornings = (rhr, hrv) => {
    const m = {};
    for (let i = 7; i >= 1; i--) {
      const d = new Date(2026, 8, 9 - i);
      const iso = d.getFullYear() + "-0" + (d.getMonth() + 1) + "-" + (d.getDate() < 10 ? "0" : "") + d.getDate();
      m[iso] = { rhr: String(rhr), hrv: String(hrv), sleep: "8", lights: "21:30" };
    }
    localStorage.setItem("o8s-morning", JSON.stringify(m));
    return m;
  };

  it("puts the dashboard at the top of TRACK, with the photos beside it", async () => {
    seedMornings(50, 80);
    localStorage.setItem("o8s-log", JSON.stringify({ "mPw1-sun-bike20": { w: "5200" }, "mPw1-sun-bike20hr": { w: "180" } }));
    await mount();
    nav("TRACK");

    expect(await screen.findByText("The dashboard — the seven numbers")).toBeInTheDocument();
    /* a number that has been logged has a row of its own; the ones that haven't are named in one line at the foot */
    const dash = within(screen.getByTestId("dashboard"));
    ["20-minute test — distance", "Resting heart rate", "HRV"].forEach((n) => expect(dash.getByText(n)).toBeInTheDocument());
    expect(dash.getByText("5200")).toBeInTheDocument();
    const waiting = screen.getByTestId("dash-waiting").textContent;
    ["Fade — round six against round one", "Burst decrement — first against last", "Recovery heart rate — the 60-second drop", "Bodyweight", "Waist"].forEach((n) => expect(waiting).toContain(n));
    /* and above it: the tiles, the weight chart, the weeks' sessions and (brief 67) this week against last */
    ["stat-weight", "stat-week", "stat-rhr", "stat-hrv", "weight-card", "session-grid", "week-vs-last"].forEach((t) => expect(screen.getByTestId(t)).toBeInTheDocument());

    fireEvent.click(screen.getByRole("button", { name: "Photos" }));
    expect(await screen.findByText("Photos — the Sunday of weeks 1, 5, 9 and 13")).toBeInTheDocument();
    expect(screen.getByText(/never leave the phone/)).toBeInTheDocument();
    expect(screen.getByLabelText("Add the front photo")).toBeInTheDocument();
    expect(screen.getByLabelText("Add the side photo")).toBeInTheDocument();
    expect(screen.getByLabelText("Add the back photo")).toBeInTheDocument();
  });

  it("shows the camp's targets beside the dashboard's numbers in Camp Mode", async () => {
    await mount({ camp: true, campStart: "2027-01-04" });
    nav("TRACK");

    expect(await screen.findByText("The dashboard — the seven numbers, against the camp's targets")).toBeInTheDocument();
    expect(screen.getByText("Camp target · 5–8 points better than Prep's last read")).toBeInTheDocument();
    expect(screen.getByText("Camp target · the decrement down a further quarter")).toBeInTheDocument();
    expect(screen.getByText("Camp target · down 4–8 beats")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Photos" }));
    expect(await screen.findByText("Photos — the Sunday of camp weeks 1, 5 and 9")).toBeInTheDocument();
  });

  it("recalibrates the baseline and sets the erg unit from settings", async () => {
    seedMornings(50, 80);
    await mount();
    nav("SETTINGS"); openSettingsSection("measure");

    expect(await screen.findByText("The morning numbers — the baseline")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "RECALIBRATE BASELINE" }));
    expect(await screen.findByText(/Baseline set from the last 7 days/)).toBeInTheDocument();
    await waitFor(() => expect(JSON.parse(localStorage.getItem("o8s-settings")).base.rhr).toBe(50));

    fireEvent.click(screen.getByRole("button", { name: "METRES" }));
    await waitFor(() => expect(JSON.parse(localStorage.getItem("o8s-settings")).ergUnit).toBe("m"));
  });

  it("carries the new data through export and import", async () => {
    seedMornings(50, 80);
    localStorage.setItem("o8s-photos", JSON.stringify({ "2026-09-06": { front: "data:image/jpeg;base64,AAA" } }));
    await mount();
    nav("SETTINGS"); openSettingsSection("backup");
    fireEvent.click(await screen.findByRole("button", { name: "EXPORT" }));

    const box = await screen.findByPlaceholderText("Paste a backup here, then tap load");
    await waitFor(() => expect(box.value.length).toBeGreaterThan(10));
    const d = JSON.parse(box.value);
    expect(d.morning["2026-09-02"].rhr).toBe("50");
    expect(d.photos["2026-09-06"].front).toBe("data:image/jpeg;base64,AAA");
    expect("fuel" in d).toBe(true);
  });

  /* ================================================================
     THE PRESENTATION RULES — TODAY and every session page is a running
     order. No rationale, no history, no conditions stated as conditions.
     The documents' full text lives on the PLAN tab and nowhere else.
     ================================================================ */

  /* The strings that betray a paragraph that belongs on PLAN. */
  const BANNED = ["stays", "if you", "your call", "not on the clock", "the thinking", "why"];
  const scan = (where) => {
    const txt = (document.body.textContent || "").toLowerCase();
    const hit = BANNED.filter((s) => txt.indexOf(s) >= 0);
    if (hit.length) throw new Error(where + " still says: " + hit.map((s) => s + " → …" + txt.slice(Math.max(0, txt.indexOf(s) - 70), txt.indexOf(s) + 70) + "…").join(" | "));
  };

  /* The flow, swept: every item is listed once, only the item you are on
     is open, and the lines behind each one are scanned as it opens. */
  const dupesIn = (arr) => { const seen = {}, out = []; arr.forEach((x) => { if (seen[x]) out.push(x); seen[x] = 1; }); return out; };
  const flowRows = () => Array.from(document.querySelectorAll("[data-flow-id]"));
  const runTimers = () => Array.from(document.querySelectorAll("button")).filter((b) => b.textContent.trim() === "START").length;
  const sweepDay = (where) => {
    scan(where);
    const rows = flowRows();
    if (!rows.length) throw new Error(where + " has no flow on it");
    const ids = dupesIn(rows.map((r) => r.getAttribute("data-flow-id")));
    const names = dupesIn(rows.map((r) => r.getAttribute("data-flow-name")));
    if (ids.length) throw new Error(where + " lists an item twice: " + ids.join(", "));
    if (names.length) throw new Error(where + " lists a row twice: " + names.join(", "));
    for (let i = 0; i < rows.length; i++) {
      const row = flowRows()[i];
      if (!row) break;
      fireEvent.click(row.children[1]);
      const open = document.querySelectorAll("[data-flow-open='1']");
      if (open.length !== 1) throw new Error(where + " has " + open.length + " items open at once");
      if (runTimers() > 1) throw new Error(where + " shows two running timers");
      const loaded = Array.from(document.querySelectorAll("[data-set-mode='bw']"))
        .filter((el) => el.querySelectorAll("input[placeholder='kg'], input[placeholder='+kg']").length)
        .map((el) => el.getAttribute("data-set-id"));
      if (loaded.length) throw new Error(where + " asks for a weight on bodyweight work: " + loaded.join(", "));
      scan(where + " · item open");
    }
  };

  /* Monday of the week that makes `w` the current week, counting back
     from the fixed Wednesday the suite runs on. */
  const weekStart = (w) => {
    const d = new Date(2026, 8, 7 - (w - 1) * 7);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  };
  const DAYNAMES = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

  it("asks Fight booked?, re-plans from the next Monday, keeps the plan before, and says what changed in one line", async () => {
    await mount({ program: "prep", start: "2026-08-31" });
    nav("SETTINGS"); openSettingsSection("season");
    expect(await screen.findByText("Fight booked?")).toBeInTheDocument();
    expect(screen.queryByText("Program")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "YES" }));
    fireEvent.change(screen.getByText("The date").parentElement.querySelector("input"), { target: { value: "2026-11-28" } });
    fireEvent.change(screen.getByText("Rounds").parentElement.querySelector("input"), { target: { value: "3" } });
    fireEvent.change(screen.getByText("Minutes a round").parentElement.querySelector("input"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "LOW" }));
    fireEvent.click(screen.getByRole("button", { name: "DURABILITY" }));
    fireEvent.click(screen.getByRole("button", { name: /RE-PLAN FROM/ }));
    await waitFor(() => expect(JSON.parse(localStorage.getItem("o8s-settings")).plans.length).toBe(2));
    const st = JSON.parse(localStorage.getItem("o8s-settings"));
    expect(st.plans[0].from).toBe("2026-08-31");
    expect(st.plans[1].from).toBe("2026-09-14");
    expect(st.plans[1].inputs).toMatchObject({ booked: true, fight: "2026-11-28", rounds: 3, mins: 2, rest: 60, fitness: "low", emphasis: "durability", weighIn: "before" });
    expect(st.planNote).toMatch(/^fight booked no → yes · date .+ · rounds 6 → 3 · minutes 3 → 2 · fitness good → low · emphasis none → durability\. From /);
    /* shown with the camp's weeks named (brief 38); stored with their codes */
    expect(screen.getAllByText(planWords(st.planNote)).length).toBeGreaterThan(0);
    expect(planWords(st.planNote)).toMatch(/then a 10-week camp from Mon,? 21 Sept?: foundation · build · build · build · easy week and tests · peak · peak · last hard week · sharpen · fight week — 3 × 2/);
  });

  it("dates the season from the plan: Prep fitted, test day, the camp, the fight, the transition", async () => {
    await season({ program: "prep", fightDate: "2027-03-13", start: "2026-09-28" });
    expect(await screen.findByText(/FIGHT · SAT,? 13 MAR/i)).toBeInTheDocument();
    expect(screen.getAllByText("P1 · ACCUMULATE").length).toBeGreaterThan(0);
    expect(screen.getAllByText("P14 · TEST WEEK").length).toBeGreaterThan(0);
    expect(screen.getByText(/Test day \w{3},? 2 Jan/)).toBeInTheDocument();
    // the week before the camp carries the pre-camp check
    expect(screen.getAllByText("The pre-camp check — bloods and blood pressure").length).toBeGreaterThan(0);
    expect(screen.getByText("F · FOUNDATION")).toBeInTheDocument();
    expect(screen.getByText("FW · FIGHT WEEK")).toBeInTheDocument();
    expect(screen.getByText(/^FIGHT \w{3},? 13 Mar/)).toBeInTheDocument();
    expect(screen.getByText("T2 · TRANSITION")).toBeInTheDocument();
  });

  it("fits Prep by the N table when there is less room", async () => {
    // ten Prep weeks of room: P3 to P10, P13, P14
    await season({ program: "prep", fightDate: "2027-03-13", start: "2026-10-26" });
    await screen.findAllByText("P3 · ACCUMULATE");
    const labels = Array.from(document.querySelectorAll("[data-season-title]")).map((e) => e.textContent).filter((t) => /^(P\d+b?|F|F1) · /.test(t));
    expect(labels.slice(0, labels.indexOf("F · FOUNDATION"))).toEqual(["P3 · ACCUMULATE", "P4 · ACCUMULATE", "P5 · ACCUMULATE", "P6 · INTENSIFY", "P7 · INTENSIFY",
      "P8 · INTENSIFY", "P9 · INTENSIFY", "P10 · INTENSIFY", "P13 · CONVERT", "P14 · TEST WEEK"]);
  });

  it("runs Prep's 16-week cycle with no fight", async () => {
    await season({ program: "prep" });
    expect(await screen.findByText("NO FIGHT BOOKED")).toBeInTheDocument();
    expect(screen.getAllByText("P4b · ACCUMULATE").length).toBeGreaterThan(0);
    expect(screen.getAllByText("P12b · CONVERT").length).toBeGreaterThan(0);
    ["ACCUMULATE", "INTENSIFY", "CONVERT", "TEST WEEK"].forEach((n) => expect(screen.getAllByText(new RegExp(n)).length).toBeGreaterThan(0));
  });

  it("reads the program off the season, and settings saved on the retired Fighter as Prep from its clock's Monday", async () => {
    vi.setSystemTime(new Date(2026, 8, 30, 9, 0, 0));
    await mount({ program: "camp", camp: true, campStart: "2026-09-28" });
    await waitFor(() => expect(title()).toBe("CAMP · WEEK 1 · F · FOUNDATION"));
    cleanup();
    // settings saved before the season builder: the camp flag alone still means a camp
    await mount({ camp: true, program: "fighter", campStart: "2026-09-07" });
    await waitFor(() => expect(title()).toBe("CAMP · WEEK 4 · B3 · BUILD"));
    cleanup();
    await mount({ start: "2026-09-14" });
    await waitFor(() => expect(title()).toBe("PREP · WEEK 3 · P3 · BUILD"));
  }, 60000);

  /* ================================================================
     PREP — the calendar drives the session
     ================================================================ */

  it("renders the guide on its own tab, with this week at the top", async () => {
    await mount({ program: "prep", start: "2026-08-24" });
    nav("GUIDE");

    expect(await screen.findByText(/This week is ACCUMULATE/)).toBeInTheDocument();
    expect(screen.getByText(/Tests this week: none/)).toBeInTheDocument();
    // and guide.md itself, with its contents
    expect(await screen.findByText("Contents",{},{timeout:15000})).toBeInTheDocument();
    expect(screen.getAllByText("WHAT TO DO TODAY").length).toBeGreaterThan(0);
    expect(screen.getByText(/Open the app\. Today shows the week, this morning's colour, what's up next, and four tiles/)).toBeInTheDocument();
    // "Setting a fight", as the new guide writes it
    expect(screen.getAllByText("SETTING A FIGHT").length).toBeGreaterThan(0);
    expect(screen.getByText(/The app builds everything from that\. The engine always comes first\./)).toBeInTheDocument();
    // and guide-fuel.md after it, in the same document
    expect(screen.getAllByText("THE FOOD GUIDE — PLAIN ENGLISH").length).toBeGreaterThan(0);
    expect(screen.getAllByText("FIGHT DAY").length).toBeGreaterThan(0);
    expect(screen.getByText(/stir 15 g of collagen into the bottle/)).toBeInTheDocument();
  });

  it("names the tests on the weeks that carry them", async () => {
    await mount({ program: "prep", start: "2026-08-03" });    // the lighter week with the tests on it
    nav("GUIDE");
    expect(await screen.findByText(/This week is ACCUMULATE/)).toBeInTheDocument();
    expect(screen.getByText(/the four range tests and the three flexibility tests/)).toBeInTheDocument();
  });

  /* ================================================================
     READABILITY
     ================================================================ */

  it("scales the whole app from the text-size setting", async () => {
    const zoomNow = () => Number(document.querySelector(".o8-root").style.getPropertyValue("--o8-zoom"));
    await mount({ textSize: "n" });
    const base = zoomNow();
    expect(base).toBeGreaterThan(0);
    cleanup();
    await mount({ textSize: "l" });
    const large = zoomNow();
    cleanup();
    await mount({ textSize: "xl" });
    const largest = zoomNow();
    // three steps, each scaling the whole app, on top of whatever the phone asks for
    expect(large / base).toBeCloseTo(1.15, 2);
    expect(largest / base).toBeCloseTo(1.32, 2);
  });

  it("holds every document on PLAN, and one live panel on GUIDE with the phase and the next feed", async () => {
    await mount();
    nav("PLAN");
    ["Prep", "Camp", "Strength & Power", "Fuel · Fighter", "The menu", "Menu B + water", "Fuel · Season"].forEach((n) =>
      expect(screen.getByRole("button", { name: n })).toBeInTheDocument());
    /* Iron Mind was taken out on 20 November 2026: both its documents are off the shelf */
    ["IRON MIND v5", "IRON MIND v4.2"].forEach((n) => expect(screen.queryByRole("button", { name: n })).toBe(null));
    /* Fighter was retired on 23 November 2026: its document is off the shelf */
    expect(screen.queryByRole("button", { name: "FIGHTER v1.5" })).toBe(null);
    fireEvent.click(screen.getByRole("button", { name: "The menu" }));
    expect((await screen.findAllByText(/THE FIVE RULES/)).length).toBeGreaterThan(0);
    nav("GUIDE");
    expect(await screen.findByText("The food this week:", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("Next feed:", { exact: false })).toBeInTheDocument();
    // Wednesday 09:00: the mid-morning feed is due now
    expect(screen.getByText("09:00")).toBeInTheDocument();
    expect(screen.getByText("BATCH")).toBeInTheDocument();
    expect(screen.getAllByText(/^FOOD AND DRINK$/).length).toBeGreaterThan(0);
  });
});

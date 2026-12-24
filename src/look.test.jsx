import { openSettingsSection } from "./revised-test-navigation.jsx";
import { visibleTabs } from "./revised-test-navigation.jsx";
import { openExerciseRow } from "./revised-test-navigation.jsx";
import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor, fireEvent, within, cleanup } from "@testing-library/react";
import App from "./App.jsx";

/* ================================================================
   THE LOOK, THE SOUND AND THE SET-UP — what brief 27 added:
   the welcome on a phone with nothing saved, light and dark, the
   timers' sound on a silent phone, and the jumps down the settings.
   ================================================================ */
const MON = new Date(2026, 10, 23, 6, 0, 0);                 // Monday 23 November 2026
const saved = () => JSON.parse(localStorage.getItem("o8s-settings") || "{}");
const maxes = () => JSON.parse(localStorage.getItem("o8s-maxes") || "{}");
const up = async () => { render(<App />); await waitFor(() => expect(screen.queryByText("LOADING…")).not.toBeInTheDocument()); };
const title = () => screen.getByTestId("app-title").textContent;
const theme = () => document.documentElement.getAttribute("data-theme");
const tabs = () => within(visibleTabs());
const openSettings = () => { fireEvent.click(tabs().getByRole("button", { name: "More" })); fireEvent.click(screen.getByRole("button", { name: "Settings" })); };
/* a phone that has been used: Strength, Power and Physique from 2 November */
const used = (extra) => localStorage.setItem("o8s-settings", JSON.stringify(Object.assign({ start: "2026-11-02", macroBase: 1, sound: false, autoRest: true, v12: true, v16: true,
  season: { booked: false, classic: false, spp: true }, plans: [{ from: "2026-11-02", made: "2026-10-29", inputs: { booked: false, classic: false, spp: true } }] }, extra || {})));

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(MON); localStorage.clear(); localStorage.setItem("o8s-migrated", "true"); document.documentElement.removeAttribute("data-theme"); });
afterEach(() => { cleanup(); vi.useRealTimers(); document.documentElement.removeAttribute("data-theme"); });

describe("the welcome: a phone with nothing saved", () => {
  const welcome = () => within(screen.getByTestId("welcome"));
  const step = () => screen.getByTestId("welcome-dots").getAttribute("aria-label");
  const runs = () => [...screen.getByTestId("welcome").querySelectorAll("[data-run]")].map((b) => [b.getAttribute("data-run"), b.getAttribute("aria-pressed")]);

  it("four steps — what it is, what to run, the working maxes, how it looks and sounds — then TODAY", async () => {
    await up();
    expect(step()).toBe("Step 1 of 4");
    expect(welcome().getByText("OPTIMAL FIGHTER")).toBeInTheDocument();
    fireEvent.click(welcome().getByRole("button", { name: "GET STARTED" }));

    expect(step()).toBe("Step 2 of 4");
    expect(welcome().getByText("What do you want to run?")).toBeInTheDocument();
    /* Optimal Fighter Classic was retired on 23 November 2026: two to choose from */
    expect(runs()).toEqual([["spp", "true"], ["prep", "false"]]);
    fireEvent.click(welcome().getByRole("button", { name: "CONTINUE" }));

    expect(step()).toBe("Step 3 of 4");
    fireEvent.change(welcome().getByLabelText("Back squat (kg)"), { target: { value: "140" } });
    fireEvent.change(welcome().getByLabelText("Bench press (kg)"), { target: { value: "100,5" } });
    fireEvent.click(welcome().getByRole("button", { name: "CONTINUE" }));

    expect(step()).toBe("Step 4 of 4");
    expect(welcome().getByText("Make it yours")).toBeInTheDocument();
    fireEvent.click(welcome().getByRole("button", { name: "DARK" }));
    expect(theme()).toBe("dark");
    fireEvent.click(welcome().getByRole("button", { name: "OFF" }));
    fireEvent.click(welcome().getByRole("button", { name: "OPEN TODAY" }));

    expect(screen.queryByTestId("welcome")).not.toBeInTheDocument();
    expect(title()).toMatch(/^Strength & Power · Week 1/);
    await waitFor(() => expect(saved().welcome).toBe(false));
    expect([saved().theme, saved().sound]).toEqual(["dark", false]);
    expect(saved().season).toMatchObject({ booked: false, classic: false, spp: true });
    expect(saved().plans.map((p) => p.from)).toEqual(["2026-11-23"]);
    await waitFor(() => expect(maxes()).toMatchObject({ squat: 140, bench: 100.5 }));
    expect(maxes().tbdl).toBeUndefined();
  });

  it("the other programme starts the same way, from this Monday", async () => {
    for (const [key, want] of [["prep", /^Prep · Week 1/]]) {
      localStorage.clear(); localStorage.setItem("o8s-migrated", "true");
      await up();
      fireEvent.click(within(screen.getByTestId("welcome")).getByRole("button", { name: "GET STARTED" }));
      fireEvent.click(screen.getByTestId("welcome").querySelector("[data-run=" + key + "]"));
      expect(runs().filter((r) => r[1] === "true").map((r) => r[0])).toEqual([key]);
      fireEvent.click(welcome().getByRole("button", { name: "CONTINUE" }));
      fireEvent.click(welcome().getByRole("button", { name: "CONTINUE" }));
      fireEvent.click(welcome().getByRole("button", { name: "OPEN TODAY" }));
      expect(title()).toMatch(want);
      await waitFor(() => expect(saved().welcome).toBe(false));
      expect([!!saved().season.classic, !!saved().season.spp, saved().season.booked]).toEqual([false, false, false]);
      expect(saved().plans.length).toBe(1);
      expect(maxes()).toEqual({});
      cleanup();
    }
  });

  it("the step before is one tap back, and it comes back until it has been finished", async () => {
    await up();
    fireEvent.click(welcome().getByRole("button", { name: "GET STARTED" }));
    fireEvent.click(welcome().getByRole("button", { name: "Back a step" }));
    expect(step()).toBe("Step 1 of 4");
    expect(welcome().queryByRole("button", { name: "Back a step" })).not.toBeInTheDocument();
    await waitFor(() => expect(saved().welcome).toBe(true));
    /* closed half-way and opened again */
    cleanup();
    await up();
    expect(step()).toBe("Step 1 of 4");
  });

  it("I HAVE A BACKUP: a file that isn't one says so; a real one puts everything back and opens TODAY", async () => {
    await up();
    const file = (text) => new File([text], "fighter-backup-2026-11-22.json", { type: "application/json" });
    const pick = (text) => fireEvent.change(screen.getByTestId("welcome-file"), { target: { files: [file(text)] } });
    expect(welcome().getByRole("button", { name: "I HAVE A BACKUP" })).toBeInTheDocument();
    pick("[1, 2, 3]");
    expect(await screen.findByText("That file isn't a Fighter backup.")).toBeInTheDocument();
    expect(screen.getByTestId("welcome")).toBeInTheDocument();
    pick(JSON.stringify({ st: { start: "2026-11-02", v12: true, v16: true, theme: "light", season: { booked: false, classic: false, spp: true },
      plans: [{ from: "2026-11-02", made: "2026-10-29", inputs: { booked: false, classic: false, spp: true } }] }, maxes: { squat: 150, bench: 105 } }));
    await waitFor(() => expect(screen.queryByTestId("welcome")).not.toBeInTheDocument());
    expect(title()).toMatch(/^Strength & Power · Week 4/);
    /* the theme is put on the page by an effect just after the screen is drawn: a slow machine can look before it runs */
    await waitFor(() => expect(theme()).toBe("light"));
    await waitFor(() => expect(maxes()).toEqual({ squat: 150, bench: 105 }));
    expect(saved().welcome).toBeFalsy();
  });

  it("a phone that has been used never sees it", async () => {
    used();
    await up();
    expect(screen.queryByTestId("welcome")).not.toBeInTheDocument();
    expect(title()).toMatch(/^Strength & Power · Week 4/);
    expect(saved().welcome).toBeFalsy();
  });
});

describe("dark, or light", () => {
  const pick = (name) => fireEvent.click(within(screen.getByTestId("theme-pick")).getByRole("button", { name }));
  let meta;
  beforeEach(() => { meta = document.createElement("meta"); meta.setAttribute("name", "theme-color"); meta.setAttribute("content", "#0B0F14"); document.head.appendChild(meta); });
  afterEach(() => { meta.remove(); });

  it("DARK to begin with, whatever the phone is set to, and the page holds it", async () => {
    used();
    await up();
    expect(theme()).toBe("dark");
    /* (brief 90) the dark look opens in silver and black: the phone's bar is the studio clips' black */
    expect(meta.getAttribute("content")).toBe("#0C0D10");
    openSettings(); openSettingsSection("look");
    const picks = within(screen.getByTestId("theme-pick")).getAllByRole("button");
    expect(picks.map((b) => b.textContent)).toEqual(["DARK", "LIGHT", "AUTO"]);
    expect(picks.map((b) => b.getAttribute("aria-pressed"))).toEqual(["true", "false", "false"]);
  });

  it("LIGHT and DARK hold one, on the page and in the phone's bar; AUTO hands it to the phone", async () => {
    used();
    await up();
    openSettings(); openSettingsSection("look");
    pick("LIGHT");
    expect(theme()).toBe("light");
    expect(meta.getAttribute("content")).toBe("#F3F4F6");
    await waitFor(() => expect(saved().theme).toBe("light"));
    pick("DARK");
    expect(theme()).toBe("dark");
    expect(meta.getAttribute("content")).toBe("#0C0D10");
    /* (brief 90) Dark colours: BLUE brings the blue steel's black back to the page and the bar, SILVER returns it */
    const colours = (name) => fireEvent.click(within(screen.getByTestId("colours-pick")).getByRole("button", { name }));
    colours("BLUE");
    expect(document.documentElement.getAttribute("data-colours")).toBe("blue");
    expect(meta.getAttribute("content")).toBe("#0B0F14");
    await waitFor(() => expect(saved().colours).toBe("blue"));
    colours("FIGHTER");
    expect(document.documentElement.getAttribute("data-colours")).toBe("fighter");
    expect(meta.getAttribute("content")).toBe("#0C0D10");
    await waitFor(() => expect(saved().colours).toBe("fighter"));
    colours("SILVER");
    expect(document.documentElement.getAttribute("data-colours")).toBe("silver");
    expect(meta.getAttribute("content")).toBe("#0B0B0C");
    await waitFor(() => expect(saved().colours).toBe("silver"));
    pick("AUTO");
    expect(theme()).toBe("auto");
    await waitFor(() => expect(saved().theme).toBe("auto"));
  });

  it("the theme a phone was left on is the one it opens in", async () => {
    used({ theme: "light" });
    await up();
    expect(theme()).toBe("light");
    expect(meta.getAttribute("content")).toBe("#F3F4F6");
  });
});

describe("the sound, in one place in the settings", () => {
  it("the bells' own switch, then what they do when the phone is on silent, then a bell to try", async () => {
    used();
    const session = { type: "auto" };
    Object.defineProperty(navigator, "audioSession", { value: session, configurable: true });
    try {
      await up();
      expect(session.type).toBe("ambient");
      openSettings(); openSettingsSection("sound");
      const mode = () => within(screen.getByTestId("sound-mode"));
      expect(mode().getAllByRole("button").map((b) => b.textContent)).toEqual(["STAY SILENT", "PLAY ANYWAY"]);
      fireEvent.click(mode().getByRole("button", { name: "PLAY ANYWAY" }));
      expect(session.type).toBe("playback");
      await waitFor(() => expect(saved().soundMode).toBe("loud"));
      fireEvent.click(mode().getByRole("button", { name: "STAY SILENT" }));
      expect(session.type).toBe("ambient");
      /* the switch for the bells themselves sits with it */
      fireEvent.click(screen.getByText("Bell sounds and the feed chime"));
      await waitFor(() => expect(saved().sound).toBe(true));
      expect(screen.getByRole("button", { name: "TEST CLACKER · 10s" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "TEST STEEL TICKS · 3–2–1" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "TEST FULL SEQUENCE" })).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "TEST THE BELL" }));
    } finally { delete navigator.audioSession; }
  });
});

describe("the settings page", () => {
  it("the category menu opens every named settings card", async () => {
    used();
    await up();
    openSettings();
    expect(screen.getByTestId("fighter-settings-menu")).toBeVisible();
    for (const id of ["day","look","sound","cycle","range","calis","backup","app"]) {
      openSettingsSection(id);
      expect(document.getElementById("set-"+id)).toBeVisible();
      expect(screen.getByTestId("all-settings")).toBeVisible();
    }
    fireEvent.click(screen.getByTestId("all-settings"));
    expect(screen.getByTestId("fighter-settings-menu")).toBeVisible();
  });
});

describe("the pages of PROGRESS", () => {
  it("one row of pages, the open one marked", async () => {
    used();
    await up();
    fireEvent.click(tabs().getByRole("button", { name: "Progress" }));
    const row = screen.getByTestId("track-pages");
    const on = () => [...row.querySelectorAll("button")].filter((b) => b.getAttribute("data-on")).map((b) => b.textContent);
    /* the pages, in plain words: no DASH, no NUMBERS, no REFEREE */
    expect([...row.querySelectorAll("button")].map((b) => b.textContent.replace("›",""))).toEqual(["Overview", "Lifts", "Sprints", "Fitness", "Body", "Photos", "Weigh-in", "Calisthenics", "Movement"]);
    expect(on()).toEqual(["Overview"]);
    fireEvent.click(within(row).getByRole("button", { name: "Lifts" }));
    expect(on()).toEqual(["Lifts"]);
  });
});

/* THE LAST TEN SECONDS — marked on the timer, so they show with the sound
   off: to the end of a round on a timer of rounds, to the end of a rest,
   and never earlier. The clock is moved by hand; the timer reads it. */
describe("the timer's last ten seconds", () => {
  const wholeDay = () => { if (!screen.queryByTestId("whole-day")) { const wd = screen.queryByRole("button", { name: "WHOLE DAY" }); if (wd) fireEvent.click(wd); }
    for (let k = 0; k < 8; k++) { const b = document.querySelector("[data-chapter] [aria-expanded=false]"); if (!b) break; fireEvent.click(b); } };
  const pick = (name) => { wholeDay(); const row = [...document.querySelectorAll("[data-flow-name]")].find((e) => e.getAttribute("data-flow-name") === name);
    if (!row) throw new Error("no row " + name); openExerciseRow(row); return screen.getByTestId("now-card"); };
  const skip = (n) => { for (let k = 0; k < (n || 1); k++) fireEvent.click(screen.getAllByRole("button", { name: "SKIP" }).pop()); };
  const later = (s) => vi.setSystemTime(new Date(Date.now() + s * 1000));
  const part = () => [screen.getByTestId("timer-part").textContent, screen.getByTestId("timer-count").textContent];

  it("the pressure rounds: not with 2:40 of the round to go; at ten seconds from its end; and at ten seconds from the end of the minute's rest", async () => {
    vi.setSystemTime(new Date(2026, 10, 17, 6, 0, 0));     // Tuesday of week 3
    used();
    await up();
    fireEvent.click(within(pick("Pressure Rounds")).getAllByRole("button", { name: /START/ })[0]);
    expect(part()).toEqual(["EASY — 1 MINUTE", "1:00"]);
    skip(2);
    expect(part()).toEqual(["ROUND 1 OF 3 · STEADY — NEVER STOP", "0:15"]);
    later(5);
    await waitFor(() => expect(screen.getByTestId("timer-count").textContent).toBe("0:10"));
    expect(screen.queryByTestId("timer-ten")).not.toBeInTheDocument();
    skip(16);
    expect(part()).toEqual(["ROUND 1 OF 3 · STEADY — NEVER STOP", "0:15"]);
    expect(screen.queryByTestId("timer-ten")).not.toBeInTheDocument();
    later(5);
    await waitFor(() => expect(screen.getByTestId("timer-ten").textContent).toBe("LAST 10 SECONDS"));
    expect(screen.getByTestId("timer-count").textContent).toBe("0:10");
    skip();
    expect(part()).toEqual(["REST — 1 MINUTE", "1:00"]);
    expect(screen.queryByTestId("timer-ten")).not.toBeInTheDocument();
    later(50);
    await waitFor(() => expect(screen.getByTestId("timer-ten")).toBeInTheDocument());
    /* minimised, the strip marks them too */
    fireEvent.click(screen.getByRole("button", { name: "MINIMISE" }));
    expect(screen.getByTestId("dock-ten").textContent).toBe("LAST 10");
  });

  it("the sound test says when the bells are off", async () => {
    used({ sound: false });
    await up();
    openSettings(); openSettingsSection("sound");
    expect(screen.getByText("The bells are OFF for workouts. You can still audition each cue here.")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Bell sounds and the feed chime"));
    expect(screen.getByText("10s clacker · 3–2–1 steel ticks · bell")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "TEST FULL SEQUENCE" })).toBeInTheDocument();
  });
});

describe("Fighter rest clock review", () => {
  it("tests a real rest without logging, minimises it, pauses, extends it and marks the warning and final seconds", async () => {
    used({ colours: "fighter", sound: false });
    await up();
    openSettings();
    const cycle = document.getElementById("set-cycle");
    fireEvent.click(within(cycle).getByRole("button", {name:"TEST 20s"}));
    let full = screen.getByTestId("timer-full");
    expect(full).toHaveAttribute("data-rest-state","recover");
    expect(within(full).getByTestId("timer-count").textContent).toBe("0:20");
    expect(within(full).getByTestId("timer-title").textContent).toBe("REST TIMER TEST");
    fireEvent.click(within(full).getByRole("button",{name:"MINIMISE"}));
    const dock = screen.getByTestId("timer-dock");
    fireEvent.click(within(dock).getByRole("button",{name:"PAUSE"}));
    expect(dock).toHaveAttribute("data-rest-state","paused");
    fireEvent.click(within(dock).getByRole("button",{name:"Add 15 seconds"}));
    expect(within(dock).getByTestId("timer-count").textContent).toBe("0:35");
    fireEvent.click(within(dock).getByRole("button",{name:"Open the timer"}));
    full=screen.getByTestId("timer-full");
    fireEvent.click(within(full).getByRole("button",{name:"START"}));
    vi.setSystemTime(new Date(Date.now()+25000));
    await waitFor(()=>expect(full).toHaveAttribute("data-rest-state","warning"));
    expect(within(full).getByTestId("timer-count").textContent).toBe("0:10");
    vi.setSystemTime(new Date(Date.now()+7000));
    await waitFor(()=>expect(full).toHaveAttribute("data-rest-state","final"));
    expect(within(full).getByTestId("timer-count").textContent).toBe("0:03");
    fireEvent.click(within(full).getByRole("button",{name:"CLOSE TIMER"}));
    expect(screen.queryByTestId("timer-full")).not.toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("o8s-log")||"{}")).toEqual({});
  });
});

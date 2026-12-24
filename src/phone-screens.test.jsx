import { setButton } from "./revised-test-navigation.jsx";
import { openWholeDay } from "./revised-test-navigation.jsx";
import { openExerciseRow } from "./revised-test-navigation.jsx";
import React from "react";
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, waitFor, fireEvent, within, cleanup } from "@testing-library/react";
import App, { MUTE_AFTER } from "./App.jsx";
import { RoutineRunner } from "./now.jsx";
import { RANGE_CARDS } from "./routines.js";
import { samples, audio, CLAPPER_RATE } from "./sound.js";
import { NO_SOUND, SCREEN_LOCKS } from "./timers.jsx";

/* ================================================================
   WHEN THE PHONE GETS IN THE WAY (brief 46). Tuesday 8 December 2026:
   no ten-second warning and no bell on the bench press and weighted
   chin-ups. First the card itself, with the sound on: its rest gives the
   clapper with ten seconds left and the bell at the end, as every rest
   does. Then the phone cutting the sound in the middle of the rest (the
   screen locking, another app coming to the front or taking the sound):
   the timer says NO SOUND on the spot, a touch on it gives the sound back,
   and a rest that ends silent stays on the screen, REST OVER, until it's
   touched. Then the screen: kept on while a rest or a routine's hold runs,
   and a phone that won't keep it on told how to stop it locking.

   The engine is a pretend one that writes down every sound it's asked
   for (as in fightnight-screens.test.jsx); the recordings are the real ones.
   ================================================================ */
const log = [];
class Param { constructor() { this.ev = []; this.value = 0; } setValueAtTime(v, t) { this.ev.push(["set", v, t]); } linearRampToValueAtTime(v, t) { this.ev.push(["lin", v, t]); }
  exponentialRampToValueAtTime(v, t) { this.ev.push(["exp", v, t]); } setTargetAtTime(v, t, k) { this.ev.push(["die", v, t, k]); } }
class Node { constructor(kind, more) { Object.assign(this, { kind, to: [] }, more); log.push(this); } connect(n) { this.to.push(n); return n; } start(t, from) { this.at = t; this.from = from || 0; } stop(t) { this.end = t; } }
class Rec {
  constructor() { Object.assign(this, { currentTime: 0, sampleRate: 48000, state: "running", destination: { kind: "speaker" } }); }
  resume() { return Promise.resolve(); } close() { return Promise.resolve(); }
  createGain() { return new Node("gain", { gain: new Param() }); }
  createDynamicsCompressor() { return new Node("limit", { threshold: new Param(), knee: new Param(), ratio: new Param(), attack: new Param(), release: new Param() }); }
  createOscillator() { return new Node("tone", { type: "sine", frequency: new Param() }); }
  createBufferSource() { return new Node("source"); }
  createBiquadFilter() { return new Node("filter", { frequency: new Param(), Q: new Param() }); }
  createConvolver() { return new Node("hall"); }
  createBuffer(ch, n, rate) { const d = Array.from({ length: ch }, () => new Float32Array(n)); return { length: n, sampleRate: rate, getChannelData: (i) => d[i] }; }
}
/* what was heard since the last look, by what it is */
function heard() {
  const xs = log.splice(0).filter((n) => n.at != null), S = samples(), out = [];
  const hz = (n) => n.frequency && n.frequency.ev[0] && n.frequency.ev[0][1];
  /* the made clapper is three knocks, each with the wood's note (430 Hz, played at CLAPPER_RATE): one clapper per three notes, so a doubled clapper still shows twice */
  let knocks = 0;
  xs.forEach((n) => {
    /* the recorded clapper is played clap by clap (brief 46): one clapper per first clap */
    if (n.kind === "source" && n.buffer && n.buffer === S.clapper) { if (n.from < 0.05) out.push("CLAPPER"); }
    else if (n.kind === "source" && n.buffer && n.buffer === S.bell) out.push(n.from > 0.3 ? "BELL ×1" : "BELL ×3");
    else if (n.kind === "tone" && hz(n) === 1000 && n.type === "square") out.push("TICK");
    else if (n.kind === "tone" && hz(n) === 1319 && n.type === "square") out.push("GO");
    else if (n.kind === "tone" && hz(n) === 523 && n.type === "square") out.push("EASE");
    else if (n.kind === "tone" && Math.abs(hz(n) - 430 * CLAPPER_RATE) < 0.01) { if (knocks++ % 3 === 0) out.push("CLAPPER (made)"); }
    else if (n.kind === "tone" && hz(n) === 650 && !out.includes("BELL (made)")) out.push("BELL (made)");
  });
  return out;
}
const real = (ms) => new Promise((r) => setTimeout(r, ms));
/* what's heard over the next while: until `n` sounds have come (a slow test browser takes its time), or, with n = 0, for 0.6 s */
async function next(n) { const got = []; for (let k = 0; k < (n ? 40 : 6); k++) { await real(100); got.push(...heard()); if (n && got.length >= n) break; } return got; }
const decodes = typeof window !== "undefined" && !!(window.OfflineAudioContext || window.webkitOfflineAudioContext);

/* the pretend engine in, and the recordings decoded, before a test listens. Nothing asks for them: the app decodes them as it loads, so they're ready before its first bell */
async function ready() {
  window.AudioContext = Rec;
  for (let k = 0; decodes && k < 100 && !(samples().bell && samples().clapper); k++) await real(50);
}
afterEach(() => { cleanup(); vi.useRealTimers(); log.length = 0; delete navigator.wakeLock; });

const SPP = { booked: false, classic: false, spp: true, fitness: "moderate", rounds: 6, mins: 3, rest: 60, weighIn: "before", emphasis: "none" };
const PREP = Object.assign({}, SPP, { spp: false });
const live = () => ({ macroBase: 1, iron: false, sound: true, autoRest: true, medStage: 1, breathStage: 1, hardLevel: 1, sitLen: 30, v12: true,
  start: "2026-10-26", imStart: "2026-10-26", rangeStart: "2026-10-26", levelStart: "2026-10-26", program: "prep", easyPeak: "180",
  plans: [{ from: "2026-10-26", made: "2026-10-25", inputs: PREP }, { from: "2026-11-02", made: "2026-11-01", inputs: Object.assign({}, SPP, { restart: true }) }], season: SPP });
const MAXES = { squat: 140, bench: 100, tbdl: 180, pp: 70, cw_squat: 120, cw_tbdl: 160, cw_bench: 90, cw_pp: 60 };
/* a phone that keeps the screen on when asked, and counts who holds it */
function screenLock(grant) {
  const held = { n: 0, asked: 0 };
  Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request: async () => { held.asked++; if (!grant) throw new Error("NotAllowedError"); held.n++;
    let gone = false; return { addEventListener() {}, release: async () => { if (!gone) { gone = true; held.n--; } } }; } } });
  return held;
}
/* Tuesday's bench and chins, 4am on 8 December 2026, the sound on, the rest after the first set of bench running */
async function benchRest(t0) {
  await ready();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(t0);
  localStorage.clear(); localStorage.setItem("o8s-migrated", "true"); localStorage.setItem("o8s-settings", JSON.stringify(live())); localStorage.setItem("o8s-maxes", JSON.stringify(MAXES));
  render(<App />);
  await waitFor(() => expect(screen.queryByText("LOADING…")).not.toBeInTheDocument());
  openWholeDay();
  for (let k = 0; k < 8; k++) { const b = document.querySelector("[data-chapter] [aria-expanded=false]"); if (!b) break; fireEvent.click(b); }
  const row = [...document.querySelectorAll("[data-flow-name]")].find((e) => e.getAttribute("data-flow-name") === "Bench Press + Weighted Chin-Up");
  openExerciseRow(row);
  const card = screen.getByTestId("now-card");
  log.length = 0;
  fireEvent.click(card.querySelector('[data-set-log="1"]')||within(card).getAllByRole("button",{name:"Set 1"})[0]);
  expect(screen.getByTestId("timer-dock")).toBeInTheDocument();
  expect(screen.getByTestId("timer-count").textContent).toBe("1:30");
  return card;
}
const C1 = decodes ? "CLAPPER" : "CLAPPER (made)", B1 = decodes ? "BELL ×1" : "BELL (made)";
/* the phone takes the sound: an iPhone marks the engine interrupted */
const takeSound = () => { const a = audio(); a.state = "interrupted"; a.onstatechange(); };

describe("Tuesday's bench and weighted chin-ups, with the sound on", () => {
  it("logging the first set of bench starts its 90-second rest on the 3-2-1's beep; ten seconds left, the clapper, once; then the 3-2-1; then one strike of the bell, and the rest goes; never NO SOUND", async () => {
    const t0 = new Date(2026, 11, 8, 4, 0, 0).getTime();
    await benchRest(t0);
    expect(heard()).toEqual(["TICK"]);
    vi.setSystemTime(t0 + 79500);
    expect(await next(0)).toEqual([]);
    vi.setSystemTime(t0 + 80300);
    expect(await next(1)).toEqual([C1]);
    vi.setSystemTime(t0 + 81500);
    expect(await next(0)).toEqual([]);
    vi.setSystemTime(t0 + 87200);
    expect(await next(1)).toEqual(["TICK"]);
    vi.setSystemTime(t0 + 90300);
    const end = await next(1);
    expect(end[end.length - 1]).toBe(B1);
    expect(screen.queryByTestId("timer-sound-off")).toBe(null);
    await waitFor(() => expect(screen.queryByTestId("timer-dock")).toBe(null), { timeout: 3000 });
  });
  it("the chin-up's set starts its own 90 seconds, with its own clapper and bell", async () => {
    const t0 = new Date(2026, 11, 8, 4, 0, 0).getTime();
    await benchRest(t0);
    vi.setSystemTime(t0 + 91000);
    await waitFor(() => expect(screen.queryByTestId("timer-dock")).toBe(null), { timeout: 3000 });
    heard();
    const chin = screen.getByTestId("now-card").querySelector("[data-pair-part='1']");
    fireEvent.click(setButton(chin,1));
    expect(screen.getByTestId("timer-count").textContent).toBe("1:30");
    expect(heard()).toEqual(["TICK"]);
    vi.setSystemTime(t0 + 91000 + 80300);
    expect(await next(1)).toEqual([C1]);
    vi.setSystemTime(t0 + 91000 + 90300);
    const end = await next(2);
    expect(end[end.length - 1]).toBe(B1);
  });
});

describe("the phone cuts the sound in the middle of a rest", () => {
  it("within a moment the rest says NO SOUND; the clapper can't come; a touch on it gives the sound back with a beep, and the bell comes at the end", async () => {
    const t0 = new Date(2026, 11, 8, 4, 0, 0).getTime();
    await benchRest(t0);
    heard();
    vi.setSystemTime(t0 + 30000);
    takeSound();
    await waitFor(() => expect(screen.getByTestId("timer-sound-off").textContent).toBe(NO_SOUND), { timeout: 3000 });
    expect(MUTE_AFTER).toBe(3);
    vi.setSystemTime(t0 + 80300);
    expect(await next(0)).toEqual([]);
    fireEvent.click(screen.getByTestId("timer-sound-off"));
    expect(heard()).toEqual(["TICK"]);
    expect(screen.queryByTestId("timer-sound-off")).toBe(null);
    vi.setSystemTime(t0 + 90300);
    const end = await next(2);
    expect(end[end.length - 1]).toBe(B1);
    await waitFor(() => expect(screen.queryByTestId("timer-dock")).toBe(null), { timeout: 3000 });
  });
  it("a rest that runs out with the sound still cut stays on the screen, REST OVER, with NO SOUND; a touch on it gives the sound back and puts it away", async () => {
    const t0 = new Date(2026, 11, 8, 4, 0, 0).getTime();
    await benchRest(t0);
    vi.setSystemTime(t0 + 30000);
    takeSound();
    await waitFor(() => expect(screen.getByTestId("timer-sound-off")).toBeInTheDocument(), { timeout: 3000 });
    vi.setSystemTime(t0 + 95000);
    await waitFor(() => expect(screen.getByTestId("timer-part").textContent).toBe("REST OVER"), { timeout: 3000 });
    await real(2200);
    expect(screen.getByTestId("timer-dock")).toBeInTheDocument();
    expect(screen.getByTestId("timer-count").textContent).toBe("0:00");
    heard();
    fireEvent.click(screen.getByTestId("timer-sound-off"));
    expect(heard()).toEqual(["TICK"]);
    expect(screen.queryByTestId("timer-dock")).toBe(null);
  });
});

describe("the screen kept on", () => {
  it("held during training and released when leaving Gym; a phone that refuses is told how to stop it locking", async () => {
    const t0 = new Date(2026, 11, 8, 4, 0, 0).getTime();
    const held = screenLock(true);
    await benchRest(t0);
    await waitFor(() => expect(held.n).toBe(1));
    expect(screen.queryByTestId("timer-screen-lock")).toBe(null);
    vi.setSystemTime(t0 + 90300);
    await waitFor(() => expect(screen.getByTestId("timer-part").textContent).toBe("COMPLETE"), {timeout:3000});
    expect(held.n).toBe(1);
    openWholeDay();
    fireEvent.click(within(screen.getByRole("navigation",{name:"Tabs"})).getByRole("button",{name:"Today",exact:true}));
    await waitFor(() => expect(held.n).toBe(0), { timeout: 3000 });
    cleanup();
    const no = screenLock(false);
    await benchRest(t0);
    await waitFor(() => expect(screen.getByTestId("timer-screen-lock").textContent).toContain("Keep the screen awake for sound cues"), { timeout: 3000 });
    expect(no.asked).toBeGreaterThan(0);
  });
  it("a Move routine's hold keeps it on from GET SET to the end of the hold, and lets go when it's paused", async () => {
    await ready();
    const held = screenLock(true);
    render(<RoutineRunner cards={RANGE_CARDS} sound={false} />);
    expect(held.n).toBe(0);
    fireEvent.click(screen.getByRole("button", { name: "START" }));
    await waitFor(() => expect(held.n).toBe(1));
    fireEvent.click(screen.getByRole("button", { name: "PAUSE" }));
    await waitFor(() => expect(held.n).toBe(0));
  });
});

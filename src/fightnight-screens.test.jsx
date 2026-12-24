import { openExerciseRow } from "./revised-test-navigation.jsx";
import React from "react";
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, waitFor, fireEvent, within, act, cleanup } from "@testing-library/react";
import App, { SAY_AFTER } from "./App.jsx";
import { RoutineRunner, GET_SET } from "./now.jsx";
import { RANGE_CARDS } from "./routines.js";
import { samples, CLAPPER_RATE } from "./sound.js";

/* ================================================================
   FIGHT NIGHT'S SOUNDS, IN A REAL BROWSER — the recorded bell and clapper
   decoded by the browser itself, then a timer run in the app with the
   sound on: the clapper before the warm-up runs out, one strike of the
   real bell as round 1 starts, the recorded clapper with ten seconds of
   the round left (even when the phone missed the tenth second), once,
   the bell's three strikes as the round ends, and a part's name said
   after its sound, never over it. Then a Move routine's hold, which had
   no warning or 3-2-1 before.

   The engine is a pretend one that writes down every sound it's asked
   for; the recordings are the real ones. A test browser that can't
   decode audio (jsdom) skips the decoding and hears the sounds the app
   makes itself, which the same checks allow.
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
afterEach(() => { cleanup(); vi.useRealTimers(); log.length = 0; });

describe("the recordings, decoded by the browser", () => {
  it("the bell: 4.6 seconds, three strikes, the third at half a second; the clapper: 0.9 seconds, three claps", async () => {
    await ready();
    if (!decodes) return;
    const { bell, clapper, strike } = samples();
    expect(Math.abs(bell.duration - 4.6)).toBeLessThan(0.1);
    expect(Math.abs(clapper.duration - 0.92)).toBeLessThan(0.08);
    expect(strike).toBeGreaterThan(0.47);
    expect(strike).toBeLessThan(0.56);
    /* the strikes and knocks: the moments it jumps from quiet to loud */
    const hits = (b) => { const d = b.getChannelData(0), r = b.sampleRate, w = Math.round(r * 0.01), e = [];
      e.push(0, 0); for (let i = 0; i + w < d.length; i += w) { let s = 0; for (let k = i; k < i + w; k++) s += d[k] * d[k]; e.push(Math.sqrt(s / w)); }
      const out = []; for (let i = 2; i < e.length; i++) if (e[i] > 0.05 && e[i] > e[i - 2] * 2 && (!out.length || i - out[out.length - 1] > 15)) out.push(i); return out.map((i) => (i - 2) / 100); };   // two quiet windows in front, so a hit at the very start counts
    expect(hits(bell).length).toBe(3);
    expect(hits(clapper).length).toBe(3);
    /* the bell's ring: still sounding two seconds after the last strike */
    const d = bell.getChannelData(0), r = bell.sampleRate; let s = 0; for (let i = Math.round(2.5 * r); i < Math.round(2.6 * r); i++) s += d[i] * d[i];
    expect(Math.sqrt(s / (0.1 * r))).toBeGreaterThan(0.003);
  });
});

/* Strength, Power and Physique as it started on Monday 2 November 2026 */
const SPP = { booked: false, classic: false, spp: true, fitness: "moderate", rounds: 6, mins: 3, rest: 60, weighIn: "before", emphasis: "none" };
const PREP = Object.assign({}, SPP, { spp: false });
const live = () => ({ macroBase: 1, iron: false, sound: true, autoRest: true, medStage: 1, breathStage: 1, hardLevel: 1, sitLen: 30, v12: true,
  start: "2026-10-26", imStart: "2026-10-26", rangeStart: "2026-10-26", levelStart: "2026-10-26", program: "prep", easyPeak: "180",
  plans: [{ from: "2026-10-26", made: "2026-10-25", inputs: PREP }, { from: "2026-11-02", made: "2026-11-01", inputs: Object.assign({}, SPP, { restart: true }) }], season: SPP });

describe("a timer of rounds, run with the sound on", () => {
  it("the clapper before the warm-up ends; the real bell once as round 1 starts; the clapper once with ten seconds of the round left, seen first at nine; the bell three times as it ends; the voice after the sound", async () => {
    await ready();
    const said = [];
    Object.defineProperty(window, "speechSynthesis", { value: { cancel() {}, speak(u) { said.push(u.text); } }, configurable: true });
    if (typeof window.SpeechSynthesisUtterance === "undefined") window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    vi.useFakeTimers({ toFake: ["Date"] });
    const t0 = new Date(2026, 10, 3, 6, 0, 0).getTime();
    vi.setSystemTime(t0);
    localStorage.clear(); localStorage.setItem("o8s-migrated", "true"); localStorage.setItem("o8s-settings", JSON.stringify(live()));
    render(<App />);
    await waitFor(() => expect(screen.queryByText("LOADING…")).not.toBeInTheDocument());
    if (!screen.queryByTestId("whole-day")) { const wd = screen.queryByRole("button", { name: "WHOLE DAY" }); if (wd) fireEvent.click(wd); }
    for (let k = 0; k < 8; k++) { const b = document.querySelector("[data-chapter] [aria-expanded=false]"); if (!b) break; fireEvent.click(b); }
    const row = [...document.querySelectorAll("[data-flow-name]")].find((e) => e.getAttribute("data-flow-name") === "Pressure Rounds");
    openExerciseRow(row);
    log.length = 0;
    fireEvent.click(within(screen.getByTestId("now-card")).getAllByRole("button", { name: /START/ })[0]);
    expect(screen.getByTestId("timer-part").textContent).toBe("EASY — 1 MINUTE");
    expect(heard()).toEqual(["EASE"]);
    /* the name is said after the sound, not on it: not yet a second later, then said */
    await real(SAY_AFTER - 400);
    expect(said).toEqual([]);
    for (let k = 0; k < 40 && !said.length; k++) await real(100);
    expect(said).toEqual(["easy, 1 minute"]);
    /* ten seconds before the warm-up runs out (seen first at nine): the clapper, as before a round in a bout */
    vi.setSystemTime(t0 + 51500);
    expect(await next(1)).toEqual([decodes ? "CLAPPER" : "CLAPPER (made)"]);
    /* round 1: one strike of the bell */
    vi.setSystemTime(t0 + 60200);
    expect(await next(1)).toEqual([decodes ? "BELL ×1" : "BELL (made)"]);
    await waitFor(() => expect(screen.getByTestId("timer-part").textContent).toBe("BURST 1 OF 9 — ALL OUT"));
    /* to the round's last steady stretch, then the phone busy through the tenth second: the clapper at nine, and only once */
    for (let i = 0; i < 17; i++) fireEvent.click(screen.getAllByRole("button", { name: "SKIP" }).pop());
    expect(screen.getByTestId("timer-part").textContent).toBe("ROUND 1 OF 3 · STEADY — NEVER STOP");
    heard();
    vi.setSystemTime(t0 + 60200 + 6400);
    expect(await next(1)).toEqual([decodes ? "CLAPPER" : "CLAPPER (made)"]);
    vi.setSystemTime(t0 + 60200 + 7400);
    expect(await next(0)).toEqual([]);
    /* the round ends: the bell's three strikes */
    vi.setSystemTime(t0 + 60200 + 15200);
    expect(await next(1)).toEqual([decodes ? "BELL ×3" : "BELL (made)"]);
    await waitFor(() => expect(screen.getByTestId("timer-part").textContent).toBe("REST — 1 MINUTE"));
    delete window.speechSynthesis;
  });
});

describe("a Move routine's hold, with the sound on", () => {
  const tick = (ms) => act(() => { vi.advanceTimersByTime(ms); });
  it("GET INTO POSITION counts 3-2-1 into the hold, which starts on one strike of the bell; a minute's hold gets the clapper with ten seconds left, the 3-2-1, and three strikes of the bell at the end", async () => {
    await ready();
    vi.useFakeTimers();
    render(<RoutineRunner cards={RANGE_CARDS} sound={true} />);
    expect(screen.getByTestId("routine-name").textContent).toBe("SETTLE");
    expect(RANGE_CARDS[0].secs).toBe(60);
    fireEvent.click(screen.getByRole("button", { name: "START" }));
    heard();
    tick((GET_SET - 3) * 1000 + 100);
    expect(heard()).toEqual(["TICK"]);
    tick(3000);
    expect(heard()).toEqual(["TICK", "TICK", decodes ? "BELL ×1" : "BELL (made)"]);
    tick(49 * 1000);
    expect(heard()).toEqual([]);
    tick(2000);
    expect(heard()).toEqual([decodes ? "CLAPPER" : "CLAPPER (made)"]);
    tick(6000);
    expect(heard()).toEqual(["TICK"]);
    tick(3000);
    expect(heard()).toEqual(["TICK", "TICK", decodes ? "BELL ×3" : "BELL (made)"]);
    expect(screen.getByTestId("routine-name").textContent).toBe("FOAM ROLLER — ARCH OVER IT");
  });
});

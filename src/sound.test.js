import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { cueFor, beatAt, warnCue, inRound, play, beep, cue, audio, wake, rehearse, setMode, MODES, REHEARSAL, LATE, WHISTLE, load, samples, strikeAt } from "./sound.js";
import { BELL_MP3, CLAVES_MP3, SHA256 } from "./samples.js";
import { createHash } from "crypto";

/* ================================================================
   ONE SOUND ENGINE — every timer plays through sound.js.
   ================================================================ */
describe("which sound a timer's next part gets", () => {
  const W = { t: "w" }, R = { t: "r" };
  it("a timer of boxing rounds: one bell to start a round, two to end it, three when it's all done", () => {
    expect(cueFor(null, W, true)).toBe("bell1");
    expect(cueFor(R, W, true)).toBe("bell1");
    expect(cueFor(W, R, true)).toBe("bell2");
    expect(cueFor(W, null, true)).toBe("bell3");
    expect(cueFor(R, null, true)).toBe("bell3");
  });
  it("inside a round, the next part changes on a quieter sound, never a bell", () => {
    expect(cueFor(W, W, true)).toBe("change");
    expect(cueFor(R, R, true)).toBe("ease");
  });
  it("a round made of bursts with a steady pace between: the steady stretch belongs to the round, so the bells stay at its edges", () => {
    const B = { t: "w", s: 5 }, St = { t: "r", s: 15, inR: true }, Rest = { t: "r", s: 60 };
    expect([inRound(B), inRound(St), inRound(Rest), inRound(null)]).toEqual([true, true, false, false]);
    expect(cueFor(Rest, B, true)).toBe("bell1");     // a round starts
    expect(cueFor(B, St, true)).toBe("ease");        // a burst ends
    expect(cueFor(St, B, true)).toBe("go");          // the next burst
    expect(cueFor(St, Rest, true)).toBe("bell2");    // the round ends
    expect(cueFor(St, null, true)).toBe("bell3");
  });
  it("every other timer: work starts on one sound, rest on another, the end on a third", () => {
    expect(cueFor(null, W, false)).toBe("go");
    expect(cueFor(R, W, false)).toBe("go");
    expect(cueFor(W, W, false)).toBe("go");
    expect(cueFor(W, R, false)).toBe("ease");
    expect(cueFor(W, null, false)).toBe("done");
  });
  it("every sound a timer can ask for is one the engine can make", () => {
    const made = Object.keys(cue);
    ["tick", "go", "ease", "change", "half", "warn", "whistle", "bell", "done"].forEach((k) => expect(made).toContain(k));
    [cueFor(null, W, true), cueFor(W, W, true), cueFor(W, R, true), cueFor(W, null, true), cueFor(null, W, false), cueFor(W, R, false), cueFor(W, null, false)]
      .forEach((name) => expect(/^bell[123]$/.test(name) || made.includes(name)).toBe(true));
  });
});

describe("the 3-2-1 and the last ten seconds", () => {
  const B = { t: "w", s: 5 }, St = { t: "r", s: 15, inR: true }, Rest = { t: "r", s: 60 };
  const round = [Rest, B, St, B, St, Rest];            // a minute's rest, a 40-second round, a minute's rest
  it("the 3-2-1 on a part of 10 seconds or more, never inside a short burst", () => {
    expect([1, 2, 3].map((r) => beatAt(round, 2, r, true).tick)).toEqual([true, true, true]);
    expect(beatAt(round, 2, 4, true).tick).toBe(false);
    expect([1, 2, 3].map((r) => beatAt(round, 1, r, true).tick)).toEqual([false, false, false]);
  });
  it("on a timer of rounds the ten seconds count to the round's end, across its parts", () => {
    expect(beatAt(round, 4, 10, true)).toEqual({ tick: false, warn: true, ten: true, left: 10, seg: 1, rest: false });
    expect(beatAt(round, 3, 3, true)).toEqual({ tick: false, warn: false, ten: false, left: 18, seg: 1, rest: false });
    expect(beatAt(round, 2, 10, true).ten).toBe(false);  // 30 seconds of the round still to go
    expect(beatAt(round, 0, 10, true)).toEqual({ tick: false, warn: true, ten: true, left: 10, seg: 0, rest: true });   // the rest's own last ten
  });
  it("ten seconds left is given at the tenth second or up to two seconds after it, never later: the timer gives it once for the round", () => {
    expect([11, 10, 9, 8, 7].map((r) => beatAt(round, 4, r, true).warn)).toEqual([false, true, true, true, false]);
    expect([beatAt(round, 4, 9, true).seg, beatAt(round, 2, 15, true).seg]).toEqual([1, 1]);
  });
  it("the clapper when work is running out, the whistle when a rest is: on any timer", () => {
    expect(warnCue(beatAt(round, 4, 10, true))).toBe("warn");
    expect(warnCue(beatAt(round, 0, 10, true))).toBe("whistle");
    expect(warnCue(beatAt([{ t: "w", s: 240 }, { t: "r", s: 180 }], 0, 10, false))).toBe("warn");
    expect(warnCue(beatAt([{ t: "w", s: 240 }, { t: "r", s: 180 }], 1, 10, false))).toBe("whistle");
  });
  it("anything shorter than 30 seconds isn't marked, and nothing is at zero", () => {
    const short = [{ t: "r", s: 20 }];
    expect(beatAt(short, 0, 10, false)).toEqual({ tick: false, warn: false, ten: false, left: 10, seg: 0, rest: true });
    expect(beatAt([{ t: "r", s: 90 }], 0, 0, false)).toEqual({ tick: false, warn: false, ten: false, left: 0, seg: 0, rest: false });
    expect(beatAt([], 0, 5, false).ten).toBe(false);
  });
});

describe("the phone's silent switch", () => {
  it("two choices: stay silent with the switch, or play anyway", () => {
    expect(MODES).toEqual([["mix", "STAY SILENT"], ["loud", "PLAY ANYWAY"]]);
  });
  it("the choice is passed to the phone where the phone has a place for it, and is harmless where it hasn't", () => {
    expect(() => { setMode("loud"); setMode("mix"); setMode(undefined); }).not.toThrow();
    const session = { type: "auto" };
    Object.defineProperty(navigator, "audioSession", { value: session, configurable: true });
    try {
      setMode("loud"); expect(session.type).toBe("playback");
      setMode("mix"); expect(session.type).toBe("ambient");
      setMode(undefined); expect(session.type).toBe("ambient");
    } finally { delete navigator.audioSession; }
  });
});

describe("a phone that can't make the sound", () => {
  it("gets silence, never an error", () => {
    expect(() => { play("bell1"); play("bell2"); play("bell3"); play("go"); play("done"); play("whistle"); play("no such sound"); beep(880, 120); beep(); cue.tick(); cue.warn(); cue.whistle(); cue.half(); wake(); wake({ type: "touchend" }); rehearse(); load(); }).not.toThrow();
    /* the engine is either whole or absent */
    const a = audio();
    expect(a === null || typeof a.createOscillator === "function").toBe(true);
  });
});

/* THE CLAPPER AND THE BELL, as the engine plays them: a pretend engine that
   writes down every sound it's asked to make. It's last in this file because
   the engine, once built, is kept. Until the recordings are in (the block at
   the end), these are the clapper and the bell the app makes itself. */
describe("the clapper and the bell", () => {
  /* the engine needs a window to live in (the test browser has one; a run without one gets one for this block), with the pretend engine in it */
  let made = false, was;
  beforeAll(() => { if (typeof window === "undefined") { globalThis.window = {}; made = true; } was = window.AudioContext; window.AudioContext = Pretend; });
  afterAll(() => { window.AudioContext = was; if (made) delete globalThis.window; });
  const log = [];
  class Param { constructor() { this.value = 0; this.ev = []; } setValueAtTime(v, t) { this.ev.push(["set", v, t]); } linearRampToValueAtTime(v, t) { this.ev.push(["lin", v, t]); }
    exponentialRampToValueAtTime(v, t) { this.ev.push(["exp", v, t]); } setTargetAtTime(v, t, k) { this.ev.push(["die", v, t, k]); } }
  class Node { constructor(kind, more) { Object.assign(this, { kind, to: [] }, more); log.push(this); } connect(n) { this.to.push(n); return n; } start(t, from) { this.at = t; this.from = from || 0; } stop(t) { this.end = t; } }
  class Pretend {
    constructor() { Object.assign(this, { currentTime: 1, sampleRate: 8000, state: "running", destination: { kind: "speaker" } }); Pretend.made.push(this); }
    resume() { return Promise.resolve(); }
    close() { this.state = "closed"; return Promise.resolve(); }
    createGain() { return new Node("gain", { gain: new Param() }); }
    createDynamicsCompressor() { return new Node("limit", { threshold: new Param(), knee: new Param(), ratio: new Param(), attack: new Param(), release: new Param() }); }
    createOscillator() { return new Node("tone", { type: "sine", frequency: new Param() }); }
    createBufferSource() { return new Node("noise"); }
    createBiquadFilter() { return new Node("filter", { type: "lowpass", frequency: new Param(), Q: new Param() }); }
    createConvolver() { return new Node("hall"); }
    createBuffer(ch, n, rate) { const d = Array.from({ length: ch }, () => new Float32Array(n)); return { length: n, sampleRate: rate, getChannelData: (i) => d[i] }; }
  }
  Pretend.made = [];
  const heard = (fn) => { log.length = 0; fn(); return log.filter((n) => n.at != null); };
  /* when each sound starts, counted from the engine's now */
  const at = (xs) => [...new Set(xs.map((n) => Math.round((n.at - audio().currentTime) * 1000) / 1000))].sort((a, b) => a - b);
  const hz = (n) => n.frequency.ev[0][1];
  const loud = (n) => n.to[0].gain.ev.find((e) => e[0] === "exp")[1];
  const dies = (n) => n.to[0].gain.ev.find((e) => e[0] === "die")[3];

  it("the engine is built once, with the hall: its echo gives back as much as goes in, after a moment's quiet", () => {
    log.length = 0;
    expect(audio()).toBeInstanceOf(Pretend);
    const hall = log.find((n) => n.kind === "hall");
    expect(hall.normalize).toBe(false);
    const energy = [0, 1].map((ch) => hall.buffer.getChannelData(ch).reduce((s, v) => s + v * v, 0));
    expect((energy[0] + energy[1]) / 2).toBeCloseTo(1, 6);
    expect([...hall.buffer.getChannelData(0).slice(0, Math.floor(8000 * 0.012))].every((v) => v === 0)).toBe(true);
    expect(audio()).toBeInstanceOf(Pretend);
  });

  it("the clapper the app makes itself: three knocks a quarter of a second apart, each a crack of wood, no beep in it", () => {
    const ac = audio(); ac.currentTime = 10;
    const s = heard(() => play("warn"));
    const noise = s.filter((n) => n.kind === "noise"), tones = s.filter((n) => n.kind === "tone");
    expect(at(noise)).toEqual([0, 0.25, 0.5]);
    expect(noise[0].at).toBe(10);
    expect(noise.length).toBe(9);
    noise.forEach((n) => expect(n.to[0]).toMatchObject({ kind: "filter", type: "bandpass" }));
    expect(tones.every((n) => n.type === "sine")).toBe(true);
    /* every knock is over in a moment: the wood's note dies within a fifth of a second */
    tones.forEach((n) => expect(n.end - n.at).toBeLessThan(0.3));
    ac.currentTime = 1;
  });

  it("the bell the app makes itself: a metal hammer, then a struck gong's notes, none a whole number of times the lowest, the high ones dying first", () => {
    const s = heard(() => play("bell1"));
    const tones = s.filter((n) => n.kind === "tone"), noise = s.filter((n) => n.kind === "noise");
    expect(at(s)).toEqual([0]);
    expect(noise.length).toBe(2);
    const f = tones.map(hz);
    expect(f[0]).toBe(650);
    expect(f.map((x) => Math.round(x / 650 * 100) / 100)).toEqual([1, 1, 2.76, 2.76, 5.4, 5.41, 8.93, 13.34, 18.64]);
    /* each note has a twin a hair away: the shimmer */
    expect([f[1] - f[0], f[3] - f[2]].map((d) => d > 1 && d < 3)).toEqual([true, true]);
    const main = [0, 2, 4, 6, 7, 8].map((i) => dies(tones[i]));
    main.slice(1).forEach((k, i) => expect(k).toBeLessThan(main[i]));
    /* the lowest rings on for seconds */
    expect(tones[0].end).toBeGreaterThan(5);
  });

  it("three quick strikes as a round ends, a quarter of a second apart as the timekeeper strikes them; six, three and three, when a timer is done, each a little softer; any other timer ends on the six too", () => {
    const one = heard(() => play("bell1")).filter((n) => n.kind === "tone");
    const two = heard(() => play("bell2")).filter((n) => n.kind === "tone");
    const three = heard(() => play("bell3")).filter((n) => n.kind === "tone");
    const done = heard(() => play("done")).filter((n) => n.kind === "tone");
    expect([at(two), at(three), at(done)]).toEqual([[0, 0.25, 0.5], [0, 0.25, 0.5, 0.75, 1, 1.25], [0, 0.25, 0.5, 0.75, 1, 1.25]]);
    expect(loud(three[0])).toBeLessThan(loud(one[0]));
    expect(done.map(hz)).toEqual(three.map(hz));
  });

  it("the test in Settings plays them in the order a round meets them", () => {
    expect(REHEARSAL.map((x) => x[1])).toEqual(["bell1", "warn", "tick", "tick", "tick", "bell2", "whistle"]);
    expect(REHEARSAL.map((x) => x[0])).toEqual([...REHEARSAL.map((x) => x[0])].sort((a, b) => a - b));
  });

  it("a phone that can't shape the noise still gets the notes of the clapper and the bell, and never an error", () => {
    const ac = audio(), keep = ac.createBiquadFilter;
    ac.createBiquadFilter = () => { throw new Error("none"); };
    try {
      const s = heard(() => { play("warn"); play("bell2"); });
      expect(s.filter((n) => n.kind === "tone").length).toBe(3 * 3 + 3 * 9);
    } finally { ac.createBiquadFilter = keep; }
  });
  it("seconds out: the referee's whistle, one blast of four fifths of a second, about 2.9 kHz, rising to it as the breath comes, trilled by the pea 67 times a second", () => {
    const s = heard(() => play("whistle")), tones = s.filter((n) => n.kind === "tone");
    expect(at(s)).toEqual([0]);
    const lfo = tones.find((n) => hz(n) === WHISTLE.trill), main = tones.find((n) => hz(n) === WHISTLE.from);
    expect([WHISTLE.trill, WHISTLE.hz, WHISTLE.dur]).toEqual([67, 2880, 0.8]);
    const rise = main.frequency.ev.find((e) => e[0] === "exp");
    expect([rise[1], Math.round((rise[2] - audio().currentTime) * 1000) / 1000]).toEqual([2880, 0.09]);
    expect(lfo.to.map((g) => g.gain.ev[0][1]).sort((a, b) => a - b)).toEqual([0.46, 130, 260]);     // the trill: on and off, and the pitch shaken with it
    expect(tones.find((n) => hz(n) === 2 * WHISTLE.from)).toBeTruthy();                            // the faint octave
    tones.forEach((n) => expect(n.end - audio().currentTime).toBeCloseTo(0.85, 6));
  });

  it("a sound asked for while the phone has the engine stopped waits for it to start again, a moment and a half at most, and is never played late", () => {
    const ac = audio(), real = Date.now; let now = 1000000; Date.now = () => now;
    try {
      ac.state = "suspended";
      expect(heard(() => play("bell1")).length).toBe(0);                 // nothing queued up inside the stopped engine
      now += LATE - 100; ac.state = "running";
      expect(at(heard(() => ac.onstatechange()))).toEqual([0]);         // started again in time: the bell
      ac.state = "suspended"; heard(() => play("warn"));
      now += LATE + 100; ac.state = "running";
      expect(heard(() => ac.onstatechange()).length).toBe(0);           // too late to mean ten seconds: dropped
      ac.state = "suspended"; expect(heard(() => beep(880, 120)).length).toBe(0); ac.state = "running";
    } finally { Date.now = real; ac.state = "running"; }
  });

  it("a brand-new engine's first sound waits a fifth of a second, until the limiter has opened; a running one's starts now", () => {
    const ac = audio(), keep = ac.currentTime;
    try {
      ac.currentTime = 0; expect(heard(() => play("tick"))[0].at).toBe(0.2);
      ac.currentTime = 0.05; expect(heard(() => play("tick"))[0].at).toBe(0.2);
      ac.currentTime = 3; expect(heard(() => play("tick"))[0].at).toBe(3);
    } finally { ac.currentTime = keep; }
  });

  it("after the phone has taken the sound away, the next tap builds the engine fresh — but not the press of a finger before it", () => {
    const old = audio(), n = Pretend.made.length;
    old.state = "interrupted"; old.onstatechange(); old.state = "running";
    expect(wake({ type: "pointerdown" })).toBe(true);
    expect(audio()).toBe(old);
    expect(wake({ type: "touchend" })).toBe(true);
    const fresh = audio();
    expect(fresh).not.toBe(old);
    expect([old.state, Pretend.made.length]).toEqual(["closed", n + 1]);
    expect(wake({ type: "touchend" })).toBe(true);
    expect(audio()).toBe(fresh);                                         // fresh once, not on every tap
    expect(at(heard(() => play("bell1")))).toEqual([0]);
  });

  /* THE RECORDINGS. Last, because once they're in, the engine plays them in place of the sounds it makes. */
  describe("the real bell and the real clapper", () => {
    const raw = (b64) => Buffer.from(b64, "base64");
    it("the recordings are the files credited in samples.js, byte for byte, and are MP3s", () => {
      [[BELL_MP3, SHA256.bell], [CLAVES_MP3, SHA256.claves]].forEach(([b64, sha]) => {
        const b = raw(b64);
        expect(createHash("sha256").update(b).digest("hex")).toBe(sha);
        expect(b.slice(0, 3).toString()).toBe("ID3");
        expect(b.length).toBeGreaterThan(10000);
      });
      expect([raw(BELL_MP3).length, raw(CLAVES_MP3).length]).toEqual([46804, 11800]);
    });
    /* a pretend decoder: the bell as three strikes at 0.015, 0.254 and 0.504 seconds, each dying away; the claves as three knocks */
    const R = 44100, wave = (len, at) => { const d = new Float32Array(Math.round(len * R)); at.forEach((t0) => { for (let i = Math.round(t0 * R); i < d.length; i++) d[i] += Math.sin(i * 0.37) * Math.exp(-(i - t0 * R) / (R * 0.4)); }); return d; };
    const BELL_D = wave(4.6, [0.015, 0.254, 0.504]), CLAVES_D = wave(1.12, [0.02, 0.369, 0.703]);
    class Offline { decodeAudioData(ab, ok) { const n = ab.byteLength, d = n > 40000 ? BELL_D : CLAVES_D; ok({ sampleRate: R, length: d.length, duration: d.length / R, getChannelData: () => d, k: n > 40000 ? "bell" : "claves" }); } }
    beforeAll(() => { window.OfflineAudioContext = Offline; window.atob = (x) => Buffer.from(x, "base64").toString("binary"); load(); });
    afterAll(() => { delete window.OfflineAudioContext; });

    it("both are decoded once, away from the phone's sound, and the bell's third strike is found where it lands", () => {
      expect([samples().bell.k, samples().claves.k]).toEqual(["bell", "claves"]);
      expect(samples().strike).toBeGreaterThan(0.49);
      expect(samples().strike).toBeLessThan(0.505);
      expect(strikeAt({ sampleRate: R, getChannelData: () => wave(2, [0.1, 0.61]) })).toBeCloseTo(0.606, 2);
    });
    const played = (s) => s.filter((n) => n.kind === "noise" && n.buffer && n.buffer.k);
    it("ten seconds left is the recorded clapper, from its first knock, and nothing made", () => {
      const s = heard(() => play("warn"));
      expect(played(s).map((n) => [n.buffer.k, n.at - audio().currentTime, n.from])).toEqual([["claves", 0, 0]]);
      expect(s.filter((n) => n.kind === "tone").length).toBe(0);
    });
    it("a round starting is one strike of the real bell: the recording from its last strike, ringing out", () => {
      const s = heard(() => play("bell1"));
      expect(played(s).map((n) => [n.buffer.k, n.at - audio().currentTime, n.from])).toEqual([["bell", 0, samples().strike]]);
      expect(s.filter((n) => n.kind === "tone").length).toBe(0);
    });
    it("a round ending is the real bell's three strikes; a timer done, those and three more single strikes straight after", () => {
      const rel = (n) => [Math.round((n.at - audio().currentTime) * 1000) / 1000, n.from === 0 ? 0 : "strike"];
      expect(played(heard(() => play("bell2"))).map(rel)).toEqual([[0, 0]]);
      expect(played(heard(() => play("bell3"))).map(rel)).toEqual([[0, 0], [0.75, "strike"], [1, "strike"], [1.25, "strike"]]);
      expect(played(heard(() => play("done"))).map(rel)).toEqual([[0, 0], [0.75, "strike"], [1, "strike"], [1.25, "strike"]]);
      /* each strike but the last let go under the next, so the copies never ring on top of each other; the last rings out */
      expect(played(heard(() => play("done"))).map((n) => (n.end == null ? null : Math.round((n.end - audio().currentTime) * 1000) / 1000))).toEqual([0.85, 1.1, 1.35, null]);
      expect(played(heard(() => play("bell2"))).map((n) => n.end == null)).toEqual([true]);
      /* let go by fading, in 80 ms, not cut off with a click */
      const fades = played(heard(() => play("done"))).map((n) => n.to[0].gain.ev.filter((e) => e[0] === "exp" && e[1] === 0.0001).map((e) => Math.round((e[2] - audio().currentTime) * 1000) / 1000));
      expect(fades).toEqual([[0.83], [1.08], [1.33], []]);
    });
    it("the whistle and the beeps are still made, not recorded", () => {
      expect(played(heard(() => { play("whistle"); play("tick"); play("go"); })).length).toBe(0);
    });
  });
});

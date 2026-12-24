import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { cueFor, beatAt, inRound, play, beep, cue, audio, wake, rehearse, setMode, MODES, REHEARSAL, COUNTDOWN, LATE, load, samples, strikeAt, soundLive, clapsAt, CLAPS, CLAPPER_RATE, CLAPPER_LINE, BELL_LINE, CLAP_LEAD, CLAP_GATE, CLAP_FADE, CEILING, ceilingCurve } from "./sound.js";
import { BELL_MP3, CLAPPER_MP3, SHA256 } from "./samples.js";
import { APPROVED_CLACKER_MP3, APPROVED_STEEL_MP3 } from "./approved-cues.js";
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
    ["tick", "go", "ease", "change", "half", "warn", "bell", "done"].forEach((k) => expect(made).toContain(k));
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
    expect(beatAt(round, 4, 10, true)).toEqual({ tick: false, warn: true, ten: true, left: 10, seg: 1 });
    expect(beatAt(round, 3, 3, true)).toEqual({ tick: false, warn: false, ten: false, left: 18, seg: 1 });
    expect(beatAt(round, 2, 10, true).ten).toBe(false);  // 30 seconds of the round still to go
    expect(beatAt(round, 0, 10, true)).toEqual({ tick: false, warn: true, ten: true, left: 10, seg: 0 });   // the rest's own last ten
  });
  it("ten seconds left is given at the tenth second or up to two seconds after it, never later: the timer gives it once for the round", () => {
    expect([11, 10, 9, 8, 7].map((r) => beatAt(round, 4, r, true).warn)).toEqual([false, true, true, true, false]);
    expect([beatAt(round, 4, 9, true).seg, beatAt(round, 2, 15, true).seg]).toEqual([1, 1]);
  });
  it("ten seconds before work or a rest runs out, on any timer, the same warning: the clapper", () => {
    expect([beatAt(round, 4, 10, true).warn, beatAt(round, 0, 10, true).warn]).toEqual([true, true]);
    expect([0, 1].map((i) => beatAt([{ t: "w", s: 240 }, { t: "r", s: 180 }], i, 10, false).warn)).toEqual([true, true]);
    expect(beatAt(round, 0, 10, true)).not.toHaveProperty("rest");
  });
  it("anything shorter than 30 seconds isn't marked, and nothing is at zero", () => {
    const short = [{ t: "r", s: 20 }];
    expect(beatAt([{ t:"r", s:20 }], 0, 10, false, true)).toEqual({ tick:false, warn:true, ten:true, left:10, seg:0 });
    expect(beatAt(short, 0, 10, false)).toEqual({ tick: false, warn: false, ten: false, left: 10, seg: 0 });
    expect(beatAt([{ t: "r", s: 90 }], 0, 0, false)).toEqual({ tick: false, warn: false, ten: false, left: 0, seg: 0 });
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

describe("the ceiling after the limiter", () => {
  /* brief 46: a clap squeezed louder can get past the limiter before it clamps down */
  it("anything under 0.85 untouched, nothing over 0.96, louder always louder, the same both ways", () => {
    expect(CEILING).toEqual([0.85, 0.96]);
    const c = ceilingCurve(4097), x = (i) => i / 4096 * 2 - 1;
    for (let i = 0; i < c.length; i++) {
      if (Math.abs(x(i)) <= 0.85) expect(c[i]).toBeCloseTo(x(i), 6);
      expect(Math.abs(c[i])).toBeLessThanOrEqual(0.96);
      if (i) expect(c[i]).toBeGreaterThan(c[i - 1]);
      expect(c[i]).toBeCloseTo(-c[4096 - i], 6);
    }
    expect(c[4096]).toBeGreaterThan(0.94);
  });
});

describe("a phone that can't make the sound", () => {
  it("gets silence, never an error", () => {
    expect(() => { play("bell1"); play("bell2"); play("bell3"); play("go"); play("done"); play("whistle"); play("no such sound"); beep(880, 120); beep(); cue.tick(); cue.warn(); cue.half(); wake(); wake({ type: "touchend" }); rehearse(); load(); }).not.toThrow();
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
    createBufferSource() { return new Node("noise", { playbackRate: new Param() }); }
    createBiquadFilter() { return new Node("filter", { type: "lowpass", frequency: new Param(), Q: new Param(), gain: new Param() }); }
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

  /* brief 46: the clapper deeper and louder, the bell louder, each through its own line */
  const lineHead = (k) => { const o = k === "clapper" ? CLAPPER_LINE : BELL_LINE; return o.eq.length ? { kind: "filter", type: o.eq[0][0] } : { kind: "limit" }; };
  /* from a sound's own gain, down its line to the engine's gain: every node on the way */
  const path = (g) => { const out = []; let n = g.to[0]; for (let k = 0; n && n.to && k < 8; k++) { out.push(n); n = n.to[0]; } return out; };
  it("the clapper's line and the bell's: the clapper's top taken down and its knock brought up, both squeezed, then a gain, into the engine", () => {
    expect(CLAPPER_RATE).toBe(0.6);
    expect(CLAPPER_LINE).toEqual({ eq: [["highshelf", 3200, 0.7, -10], ["peaking", 800, 1, 7]], squeeze: [-18, 0, 20, 0.001, 0.02], gain: 2.5, wet: 0.3 });
    expect(BELL_LINE).toEqual({ eq: [], squeeze: [-10, 0, 6, 0.001, 0.12], gain: 2 });
    expect([CLAP_LEAD, CLAP_GATE, CLAP_FADE]).toEqual([0.003, 0.06, 0.05]);
    const s = heard(() => play("warn")), g = s.find((n) => n.kind === "noise").to[0].to[0];
    const way = path(g);
    expect(way.map((n) => n.kind)).toEqual(["filter", "filter", "limit", "gain", "gain", "limit"]);
    expect([way[0].type, way[0].frequency.value, way[0].gain.value, way[1].type, way[1].frequency.value, way[1].gain.value]).toEqual(["highshelf", 3200, -10, "peaking", 800, 7]);
    expect([way[2].threshold.value, way[2].ratio.value, way[3].gain.value]).toEqual([-18, 20, 2.5]);
    expect(way[5].to[0]).toEqual({ kind: "speaker" });
    /* the clapper's share into the hall; the bell's line has none */
    expect(way[3].to.map((n) => n.kind)).toEqual(["gain", "gain"]);
    expect([way[3].to[1].gain.value, way[3].to[1].to[0].kind]).toEqual([0.3, "hall"]);
    const b = path(heard(() => play("bell1")).find((n) => n.kind === "tone").to[0]);
    expect(b.map((n) => n.kind)).toEqual(["limit", "gain", "gain", "limit"]);
    expect([b[0].threshold.value, b[0].ratio.value, b[1].gain.value]).toEqual([-10, 6, 2]);
    expect(b[1].to.length).toBe(1);
  });

  it("the clapper the app makes itself: three claps half a second apart, as the recording is played, each a crack of wood a little under the recording's pitch, no beep in it", () => {
    const ac = audio(); ac.currentTime = 10;
    const s = heard(() => play("warn"));
    const noise = s.filter((n) => n.kind === "noise"), tones = s.filter((n) => n.kind === "tone");
    expect(at(noise)).toEqual([0, 0.5, 1]);
    expect(noise[0].at).toBe(10);
    expect(noise.length).toBe(9);
    noise.forEach((n) => expect(n.to[0]).toMatchObject({ kind: "filter", type: "bandpass" }));
    /* the cracks centred where the recording's are, played at 0.6 of its speed: 1.14, 2.58 and 0.49 kHz */
    expect(noise.slice(0, 3).map((n) => Math.round(n.to[0].frequency.ev[0][1]))).toEqual([1140, 2580, 492]);
    noise.forEach((n) => expect(n.to[0].to[0].to[0]).toMatchObject(lineHead("clapper")));
    expect(tones.every((n) => n.type === "sine")).toBe(true);
    /* every knock is over in a moment: the wood's note dies within half a second */
    tones.forEach((n) => expect(n.end - n.at).toBeLessThan(0.5));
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
    /* through the bell's line */
    tones.concat(noise.map((n) => n.to[0])).forEach((n) => expect(n.to[0].to[0]).toMatchObject(lineHead("bell")));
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
    expect(REHEARSAL.map((x) => x[1])).toEqual(["bell1", "warn", "tick", "tick", "tick", "bell2"]);
    expect(cue.whistle).toBeUndefined();                    // no whistle: at a fight the ten seconds is the clapper
    expect(REHEARSAL.map((x) => x[0])).toEqual([...REHEARSAL.map((x) => x[0])].sort((a, b) => a - b));
    const warn = REHEARSAL.find((x) => x[1] === "warn")[0], end = REHEARSAL.at(-1)[0];
    expect(end - warn).toBe(10000);
    expect(REHEARSAL.filter((x) => x[1] === "tick").map((x) => end - x[0])).toEqual([3000, 2000, 1000]);
    expect(COUNTDOWN).toEqual([[0, "tick"], [1000, "tick"], [2000, "tick"]]);
  });

  it("a phone that can't shape the noise still gets the notes of the clapper and the bell, and never an error", () => {
    const ac = audio(), keep = ac.createBiquadFilter;
    ac.createBiquadFilter = () => { throw new Error("none"); };
    try {
      const s = heard(() => { play("warn"); play("bell2"); });
      expect(s.filter((n) => n.kind === "tone").length).toBe(3 * 3 + 3 * 9);
    } finally { ac.createBiquadFilter = keep; }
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
    expect(soundLive()).toBe(true);
    old.state = "interrupted"; old.onstatechange(); old.state = "running";
    /* the timers show it: no sound until a touch, even though the engine says it's running again */
    expect(soundLive()).toBe(false);
    expect(wake({ type: "pointerdown" })).toBe(true);
    expect(audio()).toBe(old);
    expect(soundLive()).toBe(false);
    expect(wake({ type: "touchend" })).toBe(true);
    const fresh = audio();
    expect(fresh).not.toBe(old);
    expect(soundLive()).toBe(true);
    fresh.state = "suspended"; expect(soundLive()).toBe(false); fresh.state = "running";
    expect([old.state, Pretend.made.length]).toEqual(["closed", n + 1]);
    expect(wake({ type: "touchend" })).toBe(true);
    expect(audio()).toBe(fresh);                                         // fresh once, not on every tap
    expect(at(heard(() => play("bell1")))).toEqual([0]);
  });

  /* THE RECORDINGS. Last, because once they're in, the engine plays them in place of the sounds it makes. */
  describe("the real bell and the real clapper", () => {
    const raw = (b64) => Buffer.from(b64, "base64");
    it("the recordings are the files credited in samples.js, byte for byte, and are MP3s", () => {
      [[BELL_MP3, SHA256.bell], [CLAPPER_MP3, SHA256.clapper]].forEach(([b64, sha]) => {
        const b = raw(b64);
        expect(createHash("sha256").update(b).digest("hex")).toBe(sha);
        expect(b.slice(0, 3).toString()).toBe("ID3");
        expect(b.length).toBeGreaterThan(9000);
      });
      expect([raw(BELL_MP3).length, raw(CLAPPER_MP3).length]).toEqual([46804, 9972]);
    });
    /* a pretend decoder: the bell as three strikes at 0.015, 0.254 and 0.504 seconds, each dying away; the clapper as three claps */
    const R = 44100, wave = (len, at) => { const d = new Float32Array(Math.round(len * R)); at.forEach((t0) => { for (let i = Math.round(t0 * R); i < d.length; i++) d[i] += Math.sin(i * 0.37) * Math.exp(-(i - t0 * R) / (R * 0.4)); }); return d; };
    const BELL_D = wave(4.6, [0.015, 0.254, 0.504]), CLAPPER_D = wave(0.92, [0.003, 0.303, 0.603]);
    class Offline { decodeAudioData(ab, ok) {
      const n = ab.byteLength, k = n === raw(APPROVED_CLACKER_MP3).length ? "approvedClapper" : n === raw(APPROVED_STEEL_MP3).length ? "steelTick" : n > 40000 ? "bell" : "clapper";
      const d = k === "bell" ? BELL_D : k === "approvedClapper" ? wave(1.48, [0.006, 0.506, 1.006]) : k === "steelTick" ? wave(.36, [.008]) : CLAPPER_D;
      ok({ sampleRate: R, length: d.length, duration: d.length / R, getChannelData: () => d, k });
    } }
    beforeAll(() => { window.OfflineAudioContext = Offline; window.atob = (x) => Buffer.from(x, "base64").toString("binary"); load(); });
    afterAll(() => { delete window.OfflineAudioContext; });

    it("both are decoded once, away from the phone's sound; the bell's third strike and the clapper's three claps are found where they land", () => {
      expect([samples().bell.k, samples().clapper.k]).toEqual(["bell", "clapper"]);
      expect(samples().strike).toBeGreaterThan(0.49);
      expect(samples().strike).toBeLessThan(0.505);
      expect(strikeAt({ sampleRate: R, getChannelData: () => wave(2, [0.1, 0.61]) })).toBeCloseTo(0.606, 2);
      samples().claps.forEach((t, i) => expect(Math.abs(t - [0.003, 0.303, 0.603][i])).toBeLessThan(0.003));
      /* a decoder that puts a few hundredths of silence in front: the claps found where they now are */
      clapsAt({ sampleRate: R, getChannelData: () => wave(0.95, [0.028, 0.328, 0.628]) }).forEach((t, i) => expect(Math.abs(t - [0.028, 0.328, 0.628][i])).toBeLessThan(0.003));
      /* nothing like three claps: the recording's own places */
      expect(clapsAt({ sampleRate: R, getChannelData: () => wave(0.95, [0.1]) })).toEqual(CLAPS);
    });
    const played = (s) => s.filter((n) => n.kind === "noise" && n.buffer && n.buffer.k);
    it("ten seconds left is the recorded clapper, clap by clap from just before each lands, at 0.6 of its speed, so half a second apart; each let go a tenth of a second after it lands, through the clapper's line; nothing made", () => {
      // The existing recording is retained as a tested fallback if the approved clip cannot decode.
      const approved = samples().approvedClapper; delete samples().approvedClapper;
      let s;
      try { s = heard(() => play("warn")); } finally { samples().approvedClapper = approved; }
      const p = played(s), now = audio().currentTime;
      const from = samples().claps.map((x) => Math.max(0, x - CLAP_LEAD));
      expect(p.map((n) => [n.buffer.k, n.playbackRate.value])).toEqual([["clapper", 0.6], ["clapper", 0.6], ["clapper", 0.6]]);
      p.forEach((n, i) => { expect(n.from).toBeCloseTo(from[i], 9); expect(n.at - now).toBeCloseTo((from[i] - from[0]) / 0.6, 9); });
      expect(p.map((n) => Math.round((n.at - now) * 100) / 100)).toEqual([0, 0.5, 1]);
      /* let go 60 ms of the recording after it lands — a tenth of a second as played — over 50 ms, then stopped */
      p.forEach((n) => { const lets = n.to[0].gain.ev.filter((e) => e[0] === "exp" && e[1] === 0.0001); expect(lets.length).toBe(1); expect(lets[0][2] - n.at).toBeCloseTo(0.1 + 0.05, 9); expect(n.end - n.at).toBeCloseTo(0.17, 9); });
      p.forEach((n) => expect(n.to[0].to[0]).toMatchObject(lineHead("clapper")));
      expect(s.filter((n) => n.kind === "tone").length).toBe(0);
    });
    it("a round starting is one strike of the real bell: the recording from its last strike, ringing out, at its own speed, through the bell's line", () => {
      const s = heard(() => play("bell1"));
      expect(played(s).map((n) => [n.buffer.k, n.at - audio().currentTime, n.from])).toEqual([["bell", 0, samples().strike]]);
      expect(played(s)[0].playbackRate.value).toBe(0);                    // never set: its own speed
      expect(played(s)[0].to[0].to[0]).toMatchObject(lineHead("bell"));
      expect(s.filter((n) => n.kind === "tone").length).toBe(0);
    });
    it("a round ending is the real bell's three strikes; a timer done, those three and the three again straight after, through the bell's line", () => {
      const rel = (n) => [Math.round((n.at - audio().currentTime) * 1000) / 1000, n.from === 0 ? 0 : "strike"];
      expect(played(heard(() => play("bell2"))).map(rel)).toEqual([[0, 0]]);
      expect(played(heard(() => play("bell3"))).map(rel)).toEqual([[0, 0], [0.75, 0]]);
      expect(played(heard(() => play("done"))).map(rel)).toEqual([[0, 0], [0.75, 0]]);
      /* the first three let go as the second three start, so the two never ring on top of each other; the second rings out */
      expect(played(heard(() => play("done"))).map((n) => (n.end == null ? null : Math.round((n.end - audio().currentTime) * 1000) / 1000))).toEqual([0.85, null]);
      expect(played(heard(() => play("bell2"))).map((n) => n.end == null)).toEqual([true]);
      /* let go by fading, in 80 ms, not cut off with a click */
      const fades = played(heard(() => play("done"))).map((n) => n.to[0].gain.ev.filter((e) => e[0] === "exp" && e[1] === 0.0001).map((e) => Math.round((e[2] - audio().currentTime) * 1000) / 1000));
      expect(fades).toEqual([[0.83], []]);
      played(heard(() => play("done"))).forEach((n) => expect(n.to[0].to[0]).toMatchObject(lineHead("bell")));
    });
    it("the approved clacker and steel tick are the mastered, offline MP3s and the engine does not alter their pitch", () => {
      expect(createHash("sha256").update(raw(APPROVED_CLACKER_MP3)).digest("hex")).toBe("13fc11dc32623d13349aad7e2b5708822c3d76bc125d4a480d4cdc18a8afc967");
      expect(createHash("sha256").update(raw(APPROVED_STEEL_MP3)).digest("hex")).toBe("1e924a80082ad3a55b09b50b90527ae3d327a9aaedb651202aeca46b912b50bc");
      const warn = played(heard(() => play("warn"))), tick = played(heard(() => play("tick")));
      expect(warn.map((n) => n.buffer.k)).toEqual(["approvedClapper"]);
      expect(tick.map((n) => n.buffer.k)).toEqual(["steelTick"]);
      expect([warn[0].playbackRate.value, tick[0].playbackRate.value]).toEqual([0, 0]);
      expect(heard(() => play("whistle")).length).toBe(0);
      expect(played(heard(() => play("go"))).length).toBe(0);
      const steel = samples().steelTick; delete samples().steelTick;
      try { expect(heard(() => play("tick")).filter((n) => n.kind === "tone").length).toBeGreaterThan(0); } finally { samples().steelTick = steel; }
    });
  });
});

import { describe, it, expect } from "vitest";
import { play, samples, wake, audio } from "./sound.js";

/* ================================================================
   WHAT ACTUALLY COMES OUT — the sound engine rendered for real in the
   browser, each sound on its own (an offline engine that renders seven
   seconds as fast as it can), and the sound measured: when each strike
   and clap lands, what it's made of, how long it rings, and that nothing
   goes over full scale. A browser that can't render audio
   (jsdom) has nothing to measure and passes by doing nothing.
   ================================================================ */
const R = 48000, LEN = 7;
const can = typeof window !== "undefined" && typeof window.OfflineAudioContext === "function";
/* an engine that renders instead of playing, and says it's running */
const Render = can ? class extends window.OfflineAudioContext {
  constructor() { super(1, R * LEN, R); }
  get state() { return "running"; }
  resume() { return Promise.resolve(); }
} : null;
const real = (ms) => new Promise((r) => setTimeout(r, ms));
let fresh = 0;
/* one sound, rendered by a fresh engine: the app put away and the next tap */
async function render(name) {
  window.AudioContext = Render;
  Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
  Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
  wake({ type: "touchend" }); fresh++;
  play(name);
  const buf = await audio().startRendering();
  return buf.getChannelData(0);
}
/* loudness every 10 ms, and the moments it jumps */
const env = (d) => { const w = R / 100, e = []; for (let i = 0; i + w <= d.length; i += w) { let s = 0; for (let k = i; k < i + w; k++) s += d[k] * d[k]; e.push(Math.sqrt(s / w)); } return e; };
/* a hit: a jump to twice the loudness of 20 ms before, to at least a quarter of the sound's loudest (brief 46: the ring squeezed louder shimmers, and its shimmer is not a hit) */
const onsets = (d) => { const e = [0, 0].concat(env(d)), top = Math.max(...e), out = []; for (let i = 2; i < e.length; i++) if (e[i] > Math.max(0.03, top / 4) && e[i] > e[i - 2] * 2 && (!out.length || i - out[out.length - 1] > 15)) out.push(i); return out.map((i) => (i - 2) / 100); };
/* how strong one pitch is in a stretch: a single bin of a DFT */
const at = (d, f, a, b) => { let re = 0, im = 0; for (let i = Math.round(a * R); i < Math.round(b * R); i++) { const p = 2 * Math.PI * f * i / R; re += d[i] * Math.cos(p); im += d[i] * Math.sin(p); } return Math.hypot(re, im) / ((b - a) * R); };
const peak = (d) => d.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
const near = (xs, want, tol) => xs.length === want.length && xs.every((x, i) => Math.abs(x - want[i]) <= tol);

async function ready() { for (let k = 0; k < 100 && !(samples().bell && samples().clapper); k++) await real(50); }

describe("the engine's real output", () => {
  it("one strike of the bell: one hit, still ringing two seconds on; three strikes a quarter of a second apart as a round ends; six when a timer is done, the three twice", async () => {
    if (!can) return;
    await ready();
    const one = await render("bell1"), three = await render("bell2"), six = await render("bell3");
    expect(onsets(one).length).toBe(1);
    expect(Math.abs(onsets(one)[0] - 0.2)).toBeLessThan(0.05);         // a fresh engine waits a fifth of a second for its limiter to open
    expect(peak(one)).toBeGreaterThan(0.7);                             // and the strike comes out at full strength, not clamped
    const e1 = env(one);
    expect(e1[200]).toBeGreaterThan(0.005);                         // two seconds on, still ringing
    const t3 = onsets(three), t6 = onsets(six);
    /* the six don't pile up: after the last strike, one ring dying away, nothing that sounds like another hit */
    expect(t6.filter((t) => t > t6[0] + 1.4).length).toBe(0);
    expect(near(t3.map((t) => t - t3[0]), [0, 0.25, 0.5], 0.03)).toBe(true);
    expect(near(t6.map((t) => t - t6[0]), [0, 0.25, 0.5, 0.75, 1.0, 1.25], 0.03)).toBe(true);
    /* a steel bell's bright ring, not a dull clank: most of it between 2 and 5 kHz */
    expect(at(three, 2571, 0.6, 1.2)).toBeGreaterThan(at(three, 650, 0.6, 1.2) * 3);
    [one, three, six].forEach((d) => expect(peak(d)).toBeLessThanOrEqual(1));
  });

  it("the clapper: three cracks of wood on wood, half a second apart, each down to a quarter of its loudness within a fifth of a second and gone before the next, with no note in them, unlike a beep or a whistle", async () => {
    if (!can) return;
    await ready();
    const d = await render("warn"), t = onsets(d), e = env(d);
    expect(near(t.map((x) => x - t[0]), [0, 0.5, 1.0], 0.03)).toBe(true);
    t.forEach((x) => { const i = Math.round(x * 100), top = Math.max(...e.slice(i, i + 6)); expect(e[i + 20]).toBeLessThan(top / 4); expect(e[i + 45]).toBeLessThan(top / 10); });
    /* a crack, not a note: across 1 to 6 kHz no one pitch stands out (claves, the clapper before, rang one note nine times over the rest) */
    const mags = []; for (let f = 1000; f <= 6000; f += 100) mags.push(at(d, f, t[0], t[0] + 0.08));
    const mid = mags.slice().sort((p, q) => p - q)[Math.floor(mags.length / 2)];
    expect(Math.max(...mags) / mid).toBeLessThan(8);
    expect(peak(d)).toBeLessThanOrEqual(1);
    expect(fresh).toBe(4);
  });

  /* brief 46: louder, and the clapper deeper. Each sound and its recording
     played as it is, both through a phone speaker's range (from 450 Hz up),
     and the loudest 0.4 seconds of each compared */
  const plain = async (buf, from) => { const a = new window.OfflineAudioContext(1, R * LEN, R), s = a.createBufferSource(); s.buffer = buf; s.connect(a.destination); s.start(0.2, from || 0); return (await a.startRendering()).getChannelData(0); };
  const through = async (d, kind, hz) => { const a = new window.OfflineAudioContext(1, d.length, R), b = a.createBuffer(1, d.length, R); b.getChannelData(0).set(d);
    const s = a.createBufferSource(); s.buffer = b; let n = s; [0, 1].forEach(() => { const f = a.createBiquadFilter(); f.type = kind; f.frequency.value = hz; f.Q.value = 0.707; n.connect(f); n = f; }); n.connect(a.destination); s.start(0);
    return (await a.startRendering()).getChannelData(0); };
  const loudest = (d) => { const w = Math.round(R * 0.4), step = Math.round(R * 0.05); let best = 0; for (let i = 0; i + w <= d.length; i += step) { let x = 0; for (let k = i; k < i + w; k++) x += d[k] * d[k]; best = Math.max(best, x / w); } return 10 * Math.log10(best); };
  const energy = (d) => d.reduce((x, v) => x + v * v, 0);
  it("louder than the recordings played as they are, through a phone speaker's range: the clapper by 6 dB or more and deeper, most of it under 2 kHz where the recording's is above; the bell by 6 dB or more", async () => {
    if (!can) return;
    await ready();
    const S = samples();
    const warn = await through(await render("warn"), "highpass", 450), clap = await through(await plain(S.clapper), "highpass", 450);
    const one = await through(await render("bell1"), "highpass", 450), bell = await through(await plain(S.bell, S.strike), "highpass", 450);
    const six = await through(await render("bell3"), "highpass", 450), bells = await through(await plain(S.bell), "highpass", 450);
    expect(loudest(warn) - loudest(clap)).toBeGreaterThan(6);
    expect(loudest(one) - loudest(bell)).toBeGreaterThan(6);
    expect(loudest(six) - loudest(bells)).toBeGreaterThan(5);
    const low = async (d) => energy(await through(d, "lowpass", 2000)) / energy(d);
    expect(await low(warn)).toBeGreaterThan(0.5);
    expect(await low(clap)).toBeLessThan(0.35);
  });

  it("there's no whistle: asked for one, the engine plays nothing", async () => {
    if (!can) return;
    await ready();
    const d = await render("whistle");
    expect(peak(d)).toBe(0);
  });
});

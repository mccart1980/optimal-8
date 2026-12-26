/* ================================================================
   ONE SOUND ENGINE — every timer in the app plays through this, so
   they sound like one app and share one audio line to the phone.

   The sounds a fight is run on are the real ones, recorded (samples.js):
   the ring bell, struck by hand. The approved deeper wooden clacker
   (three strikes at ten seconds) and single steel countdown hit are
   mastered assets in approved-cues.js; original clapper and synthesized
   cues remain as offline/decoder fallbacks. The ring bell is unchanged.
   Other cues are made here from tones and noise.
     tick      the last three seconds of a part of 10 seconds or more
     warn      ten seconds left of a round, of a rest, or of any part of 30
               seconds or more: the clapper, three claps half a second apart
     go        work starts (a burst, an interval)
     ease      rest, or the steady pace between bursts, starts
     change    the next part of the same round (minute 2 of a round)
     bell(n)   the ring bell: one strike for a round starting and for a rest
               clock running out, three quick strikes for a round ending,
               six — the three, twice — when a timer is done
     done      any other timer finished: the six
   beep(f, ms, vol) is the plain, quieter tone the kitchen timer, the feed
   chime and a routine's START use.

   On an iPhone a web app's sound is "ambient": it plays alongside your
   music and goes quiet when the ring switch is on silent. setMode("loud")
   asks the phone to play it anyway; the phone then stops other apps'
   music, which is the only way it allows.

   An iPhone stops a web app's sound whenever the app leaves the screen,
   and doesn't always give it back. So: a sound asked for while the engine
   is stopped is never left waiting to go off later in a heap; it waits a
   moment and a half for the engine to start again, and is dropped if it
   doesn't (a late bell is a wrong bell). And the first touch after the app
   has been away builds the engine fresh, so the sounds after it are heard.
   ================================================================ */
import { BELL_MP3, CLAPPER_MP3 } from "./samples.js";
import { APPROVED_CLACKER_MP3, APPROVED_STEEL_MP3 } from "./approved-cues.js";

let ac = null, out = null, room = null, hiss = null, stale = false, pending = [];
let nativeAudioReady=false, nativeAudioKnown=false, nativeLoud=false;
/* the clapper's and the bell's own lines into the engine (CLAPPER_LINE, BELL_LINE) */
let line = {};
/* how long a sound asked for while the engine is stopped may wait for it */
export const LATE = 1500;

export function audio() {
  if (typeof window === "undefined") return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  load();
  try {
    if (!ac) {
      /* built whole or not at all: a phone that can't make one part gets silence, not half an engine.
         The last stage is a limiter, not a squash: the sounds go out near full volume, and two at once can't crackle. */
      const a = new AC(), gain = a.createGain(), limit = a.createDynamicsCompressor();
      limit.threshold.value = -2; limit.knee.value = 0; limit.ratio.value = 20; limit.attack.value = 0.002; limit.release.value = 0.15;
      gain.gain.value = 1; gain.connect(limit); limit.connect(a.destination);
      ac = a; out = gain;
      /* the extras: the ceiling, the noise the clapper and the hammer are made of, and the
         hall they ring in. A phone that can't make one gets the tones alone. */
      try { ceilingOf(a, limit); } catch (e) {}
      try { hiss = noiseOf(a); } catch (e) { hiss = null; }
      try { room = hallOf(a, gain); } catch (e) { room = null; }
      /* the clapper's line and the bell's: a phone that can't make one sends that sound straight out */
      line = {};
      [["clapper", CLAPPER_LINE], ["bell", BELL_LINE]].forEach(([k, o]) => { try { line[k] = lineOf(a, gain, o, room); } catch (e) { line[k] = null; } });
      /* the recordings decoded again by this engine itself, in case a phone won't share the others between engines */
      decode(a);
      /* the engine starting again plays what's been waiting for it; a call or another app stopping it marks it for building fresh */
      try { a.onstatechange = () => { if (ac !== a) return; if (a.state === "running") flush(); else if (a.state === "interrupted") stale = true; }; } catch (e) {}
    }
    /* a call, a lock or another app can stop the engine: start it again on the next sound */
    if (ac.state === "suspended" || ac.state === "interrupted") { const p = ac.resume(); if (p && p.then) p.then(flush, () => {}); }
  } catch (e) { return null; }
  return ac;
}
/* the sounds that waited for the engine and aren't too late: played now */
function flush() {
  if (!ac || ac.state !== "running") return;
  const now = Date.now(), due = pending.filter((p) => now - p.t <= LATE); pending = [];
  due.forEach((p) => sound(p.name));
}
/* throw the engine away and build a new one: an iPhone sometimes gives an
   app back an engine that says it's running and plays nothing */
function rebuild() {
  const old = ac; ac = null; out = null; room = null; hiss = null; line = {};
  try { if (old && old.close) { const p = old.close(); if (p && p.catch) p.catch(() => {}); } } catch (e) {}
  return audio();
}

/* whether a sound asked for now would be heard: the engine built, running,
   and not one the phone has taken away. An iPhone stops an app's sound when
   the screen locks, when another app comes to the front, and when another
   app takes the phone's sound (a call, an app that speaks or beeps); only a
   touch on the app gives it back. The timers show it (App.jsx). */
export function soundLive() { return import.meta.env.MODE==="native"&&nativeAudioKnown ? nativeAudioReady : !!ac&&!stale&&ac.state==="running"; }

/* An iPhone only lets a stopped engine start again from a touch. So once
   it exists, any touch on the app that finds it stopped wakes it, with a
   sound too short to hear: a timer that runs on after the phone has been
   locked or another app opened still sounds. The first tap after the app
   has been away builds the engine fresh. A running engine is otherwise
   left alone, so a touch never interrupts music. */
export function wake(e) {
  if (!ac) return false;
  try {
    /* the press of a finger isn't yet a tap to an iPhone: the fresh engine waits for the lift */
    if (stale && !(e && e.type === "pointerdown")) { stale = false; if (!rebuild()) return false; }
    if (ac.state === "running") return true;
    const p = ac.resume(); if (p && p.then) p.then(flush, () => {});
    const b = ac.createBuffer(1, 1, 22050), s = ac.createBufferSource();
    s.buffer = b; s.connect(ac.destination); s.start(0);
  } catch (err) { return false; }
  return true;
}
if (typeof window !== "undefined" && window.addEventListener) {
  ["pointerdown", "touchend", "keydown", "click"].forEach((e) => window.addEventListener(e, wake, { capture: true, passive: true }));
  if (typeof document !== "undefined" && document.addEventListener) document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") wake(); else {nativeAudioReady=false;if(ac)stale=true;} });
}

/* THE RECORDINGS (samples.js), decoded once, away from the phone's audio
   line (an offline engine: decoding never stops anyone's music), and kept.
   `strike` is where the bell's third strike starts: one strike alone is the
   recording from there, its ring dying away. */
const SAMPLE = {};
let loading = false;
export const samples = () => SAMPLE;
function bytes(b64) {
  const t = window.atob(b64), u = new Uint8Array(t.length);
  for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i);
  return u.buffer;
}
/* the moment the last of the three strikes lands: the sharpest rise in
   loudness between 0.4 and 0.75 seconds in */
export function strikeAt(buf) {
  try {
    const d = buf.getChannelData(0), r = buf.sampleRate, w = Math.max(1, Math.round(r * 0.002));
    let best = 0, at = 0.5, prev = 0;
    for (let i = Math.round(r * 0.4); i + w < Math.min(d.length, Math.round(r * 0.75)); i += w) {
      let e = 0; for (let k = i; k < i + w; k++) e += d[k] * d[k];
      if (prev && e - prev > best) { best = e - prev; at = i / r; }
      prev = e;
    }
    return Math.max(0, at - 0.004);
  } catch (e) { return 0.5; }
}
/* where each of the clapper's three claps lands: the first three sharp
   rises in loudness, at least 0.15 seconds apart (0.003, 0.303 and 0.603 in
   the recording as decoded here; a phone's decoder may add a few hundredths
   of silence in front, so they're found, not assumed) */
export const CLAPS = [0.003, 0.303, 0.603];
export function clapsAt(buf) {
  try {
    const d = buf.getChannelData(0), r = buf.sampleRate, w = Math.max(1, Math.round(r * 0.002)), e = [];
    for (let i = 0; i + w <= d.length; i += w) { let x = 0; for (let k = i; k < i + w; k++) x += d[k] * d[k]; e.push(x / w); }
    let top = 0; e.forEach((x) => { if (x > top) top = x; });
    const out = [];
    /* a rise: four times the quietest of the 6 ms before it (a clap can land part-way into a stretch, so up to 2 ms before the stretch it is found in: CLAP_LEAD starts it 3 ms early) */
    for (let j = 1; j < e.length && out.length < 3; j++) {
      const before = Math.min(...e.slice(Math.max(0, j - 3), j));
      if (e[j] > top * 0.05 && e[j] > before * 4 && (!out.length || j * w / r - out[out.length - 1] > 0.15)) out.push(j * w / r);
    }
    return out.length === 3 ? out : CLAPS;
  } catch (e) { return CLAPS; }
}
function decode(c) {
  if (!c || !c.decodeAudioData || typeof window === "undefined" || !window.atob) return;
  [["bell", BELL_MP3], ["clapper", CLAPPER_MP3], ["approvedClapper", APPROVED_CLACKER_MP3], ["steelTick", APPROVED_STEEL_MP3]].forEach(([k, b64]) => {
    try {
      let got = false;
      const ok = (buf) => { if (got || !buf) return; got = true; SAMPLE[k] = buf; if (k === "bell") SAMPLE.strike = strikeAt(buf); else if (k === "clapper") SAMPLE.claps = clapsAt(buf); };
      const p = c.decodeAudioData(bytes(b64), ok, () => {});
      if (p && p.then) p.then(ok, () => {});
    } catch (e) {}
  });
}
export function load() {
  if (loading || typeof window === "undefined" || !window.atob) return;
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!OAC) return;
  loading = true;
  try { decode(new OAC(1, 1, 44100)); } catch (e) {}
}
if (typeof window !== "undefined") load();
/* WHEN A SOUND STARTS: now, `at` seconds on — but never in a new engine's
   first fifth of a second. The limiter at the end of the line starts out
   clamped down and takes a few hundredths of a second to open: a bell
   struck the instant an engine is built comes out at well under half its
   strength (measured in a real browser). So a fresh engine's first sound
   waits until it's open. */
export const SETTLE = 0.2;
const when = (c, at) => Math.max(c.currentTime || 0, SETTLE) + (at || 0);
/* a recording played: from `from` seconds into it, `vol` loud, and, with
   `until`, let go that many seconds on, over `fade` seconds (80 ms if not
   said): under the next strike (a copy left ringing under another copy of
   itself sounds hollow, not like a bell), or a clap's end. It goes out
   through its own line, the clapper at CLAPPER_RATE. False if it isn't
   ready, so the made sound plays instead. */
function sample(k, at, from, vol, until, fade) {
  const c = ac, buf = SAMPLE[k];
  if (!c || !buf || !out) return false;
  try {
    const t = when(c, at), src = c.createBufferSource(), g = c.createGain(), v = vol == null ? 1 : vol;
    src.buffer = buf;
    if (k === "clapper" && src.playbackRate) src.playbackRate.value = CLAPPER_RATE;
    g.gain.setValueAtTime(from ? 0.0001 : v, t);
    if (from) g.gain.exponentialRampToValueAtTime(v, t + 0.004);
    const f = fade || 0.08;
    if (until) { g.gain.setValueAtTime(v, t + until); g.gain.exponentialRampToValueAtTime(0.0001, t + until + f); }
    src.connect(g); g.connect(line[k] || out);
    src.start(t, from || 0);
    if (until) src.stop(t + until + f + 0.02);
    return true;
  } catch (e) { return false; }
}

/* THE CLAPPER'S LINE: the recording played at 0.6 of its speed, the same
   three claps on bigger boards, near enough an octave down and half a second
   apart; the hiss above 3.2 kHz taken down 10 dB and the wood's knock around
   800 Hz brought up 7; then squeezed, so the ring after each crack comes up
   to the crack. Measured in a real browser through a phone speaker's range
   (from 450 Hz up): 8 dB louder than the recording played as it is, and the
   middle of its sound at 1.7 kHz, not 4.9. Each clap is cut off a tenth of a
   second after it lands (CLAP_GATE) and a share of it rings on in the hall.
   THE BELL'S LINE: only its strikes squeezed, a little, so its ring comes
   up nearer them: 8 dB louder, measured the same way, every strike of the
   three and the six still standing out of the ring, and the ring still dying
   away, never swelling. Each line: filters as
   [type, Hz, Q, dB], then the squeeze as [threshold dB, knee dB, ratio,
   attack s, release s], then the gain after it, and its share into the hall. */
export const CLAPPER_RATE = 0.6;
/* each clap played on its own, from just before it lands (LEAD), and let go
   60 ms of the recording after it lands, over 50 ms: squeezed louder, a
   clap's last whisper would come up with it, and the recording's second clap
   has a hundredth of a second of silence cut into that whisper, which louder
   is a stutter */
export const CLAP_LEAD = 0.003, CLAP_GATE = 0.06, CLAP_FADE = 0.05;
export const CLAPPER_LINE = { eq: [["highshelf", 3200, 0.7, -10], ["peaking", 800, 1, 7]], squeeze: [-18, 0, 20, 0.001, 0.02], gain: 2.5, wet: 0.3 };
export const BELL_LINE = { eq: [], squeeze: [-10, 0, 6, 0.001, 0.12], gain: 2 };
/* one line, built into the engine: the sound goes in at its first filter */
function lineOf(a, into, o, hall) {
  const g = a.createGain(), k = a.createDynamicsCompressor(), q = o.squeeze;
  g.gain.value = o.gain;
  k.threshold.value = q[0]; k.knee.value = q[1]; k.ratio.value = q[2]; k.attack.value = q[3]; k.release.value = q[4];
  k.connect(g); g.connect(into);
  if (o.wet && hall) { const w = a.createGain(); w.gain.value = o.wet; g.connect(w); w.connect(hall); }
  let head = k;
  o.eq.slice().reverse().forEach(([type, f, Q, db]) => { const b = a.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = Q; b.gain.value = db; b.connect(head); head = b; });
  return head;
}

// Beta 1/2 saved the browser's default "mix" even in the native app.
 // Until a new native sound mode is deliberately chosen, default to playback.
 // Explicitly disabling workout sounds remains respected.
export function timerSoundPreferences(settings,native) {
  if(!native||settings.timerSoundChoice===true)return settings;
  return {...settings,sound:settings.sound??true,soundMode:"loud"};
}
export const MODES = [["mix", "STAY SILENT"], ["loud", "PLAY ANYWAY"]];
export function setMode(mode) {
  nativeLoud=mode==="loud";
  try { if (typeof navigator !== "undefined" && navigator.audioSession) navigator.audioSession.type = mode === "loud" ? "playback" : "ambient"; } catch (e) {}
}

/* a second of noise, the same every time (so the sounds are too): a
   clapper's crack and a hammer's clank are noise, shaped */
function noiseOf(a) {
  const n = Math.floor(a.sampleRate), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
  let s = 22222;
  for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; }
  return b;
}
/* THE CEILING, after the limiter: a limiter takes a couple of thousandths of
   a second to clamp down, and a clap squeezed louder can get past it, over
   full scale, where a phone's speaker crackles. Anything over 0.85 is
   rounded off, gently, and nothing goes over 0.96. A phone that can't make
   it goes straight out from the limiter. */
export const CEILING = [0.85, 0.96];
export function ceilingCurve(n) {
  const c = new Float32Array(n), [k, top] = CEILING, room = top - k;
  for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1, m = Math.abs(x); c[i] = Math.sign(x) * (m <= k ? m : k + room * Math.tanh((m - k) / room)); }
  return c;
}
function ceilingOf(a, limit) {
  const w = a.createWaveShaper();
  w.curve = ceilingCurve(4097);
  limit.disconnect(); limit.connect(w); w.connect(a.destination);
}
/* the hall: a sound's echo off the walls of a big room, dying away in
   about a second, mixed in quietly behind the clapper and the bell */
function hallOf(a, into) {
  const n = Math.floor(a.sampleRate * 1.1), b = a.createBuffer(2, n, a.sampleRate);
  let s = 777, e = 0;
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    for (let i = 0; i < n; i++) {
      s = (s * 16807) % 2147483647;
      const at = i / a.sampleRate;
      d[i] = at < 0.012 ? 0 : (s / 1073741823.5 - 1) * Math.exp(-at / 0.16);
      e += d[i] * d[i];
    }
  }
  /* scaled so the hall gives back as much as goes in, before its share is set */
  const k = 1 / Math.sqrt(e / 2);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] *= k; }
  const cv = a.createConvolver(), g = a.createGain();
  cv.normalize = false; cv.buffer = b; g.gain.value = 0.5;
  cv.connect(g); g.connect(into);
  return cv;
}
/* a sound's way out: straight out, or through the clapper's or the bell's line, and a share of it into the hall */
function send(c, g, wet, via) {
  g.connect((via && line[via]) || out);
  if (wet && room) { const s = c.createGain(); s.gain.value = wet; g.connect(s); s.connect(room); }
}

/* one tone: a pitch, when it starts (seconds from now), how long, and its
   shape. `flat` holds it at full volume and cuts it cleanly, the way a
   timer's beep should be; without it the tone dies away. `tau` makes it
   die away the way a struck thing does: losing the same share of itself
   every moment, to a thousandth of its start in about seven tau. */
function tone(f, at, dur, o) {
  const c = audio(); if (!c) return;
  const p = o || {}, t = when(c, at), vol = p.vol == null ? 0.3 : p.vol, att = p.attack || 0.006;
  try {
    const osc = c.createOscillator(), g = c.createGain();
    osc.type = p.type || "sine"; osc.frequency.setValueAtTime(f, t);
    if (p.to) osc.frequency.exponentialRampToValueAtTime(p.to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + att);
    if (p.tau) g.gain.setTargetAtTime(0.0001, t + att, p.tau);
    else if (p.flat) { g.gain.setValueAtTime(vol, t + Math.max(att, dur - 0.03)); g.gain.linearRampToValueAtTime(0.0001, t + dur); }
    else g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); send(c, g, p.wet, p.via);
    osc.start(t); osc.stop(t + (p.tau ? Math.max(dur, p.tau * 7) : dur) + 0.05);
  } catch (e) {}
}

/* a burst of noise through a filter: `f` the pitch it's centred on, `q`
   how narrow, `tau` how fast it dies (as in tone), `hp` a high-pass in
   place of the band */
function crack(at, o) {
  const c = audio(); if (!c || !hiss) return;
  const p = o || {}, t = when(c, at), vol = p.vol == null ? 0.5 : p.vol, tau = p.tau || 0.01;
  try {
    const src = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    src.buffer = hiss;
    fl.type = p.hp ? "highpass" : "bandpass"; fl.frequency.setValueAtTime(p.f || 2000, t); fl.Q.setValueAtTime(p.q || 1, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.0007);
    g.gain.setTargetAtTime(0.0001, t + 0.0007, tau);
    src.connect(fl); fl.connect(g); send(c, g, p.wet, p.via);
    src.start(t, p.from || 0); src.stop(t + tau * 8 + 0.02);
  } catch (e) {}
}

/* a beep that carries over gym noise: a square wave for its edge, and a
   sine an octave down for body */
function blip(f, at, dur, vol) {
  tone(f, at, dur, { type: "square", vol: vol * 0.45, flat: true });
  tone(f / 2, at, dur, { vol, flat: true });
}

/* THE CLAPPER, as the app makes it when the recording isn't ready: two
   hardwood boards slapped together on the ring apron. One knock is a crack
   of noise, with the short hollow note of the wood inside it and a little of
   the hall after it, gone in a few hundredths of a second. Pitched and spaced
   as the recording is played, at CLAPPER_RATE, through the clapper's line. */
const D = CLAPPER_RATE;
function knock(at, k, n) {
  const from = 0.11 * n, via = "clapper";
  crack(at, { f: 1900 * D, q: 0.8, tau: 0.013 / D, vol: 2.5 * k, wet: 0.5, from, via });
  crack(at, { f: 4300 * D, q: 1.3, tau: 0.006 / D, vol: 1.3 * k, wet: 0.3, from: from + 0.05, via });
  crack(at, { f: 820 * D, q: 1.6, tau: 0.026 / D, vol: 1.7 * k, wet: 0.45, from: from + 0.02, via });
  tone(1180 * D, at, 0.05 / D, { vol: 0.6 * k, attack: 0.0008, tau: 0.035 / D, wet: 0.35, via });
  tone(2140 * D, at, 0.04 / D, { vol: 0.3 * k, attack: 0.0008, tau: 0.018 / D, wet: 0.25, via });
  tone(430 * D, at, 0.05 / D, { vol: 0.5 * k, attack: 0.0008, tau: 0.025 / D, via });
}
/* three claps, 0.3 seconds apart as the recording has them, played at CLAPPER_RATE: half a second apart. Ten seconds left */
const KNOCKS = [[0, 1], [0.3 / D, 0.93], [0.6 / D, 0.97]];

/* THE RING BELL, as the app makes it when the recording isn't ready: a
   gong struck with a metal hammer. A struck bell is a handful of notes that
   don't make a chord (1, 2.76, 5.4, 8.9 and 13.3 times the lowest), each
   dying away at its own speed, the high ones first. Each note is really two
   a hair apart, which is what makes a real bell shimmer as it rings. The
   hammer adds a clank of noise at the start. */
const BELL_HZ = 650;
const BELL = [[1, 0.46, 0.95], [1.0028, 0.17, 0.85], [2.756, 0.46, 0.6], [2.7595, 0.16, 0.52], [5.404, 0.27, 0.3], [5.414, 0.09, 0.27],
  [8.933, 0.15, 0.17], [13.34, 0.08, 0.1], [18.64, 0.04, 0.06]];
function strike(at, k) {
  crack(at, { f: 5200, q: 0.7, tau: 0.004, vol: 0.5 * k, wet: 0.3, via: "bell" });
  crack(at, { f: 2600, q: 3, tau: 0.008, vol: 0.28 * k, wet: 0.3, from: 0.4, via: "bell" });
  BELL.forEach(([m, vol, tau]) => tone(BELL_HZ * m, at, 0.2, { vol: vol * k, attack: 0.0015, tau, wet: 0.35, via: "bell" }));
}
/* the timekeeper's three quick strikes, a quarter of a second apart, as the recording has them */
const TRIPLE = [0, 0.25, 0.5];
/* a timer done: the three, and the three again straight after. The first
   is let go as the second starts, so the two never ring on top of each other.
   (Until brief 46 the three after were single strikes, each the recording's
   last; squeezed louder through the bell's line, single strikes laid over
   each other's ring ran together into one, where the timekeeper's own three
   stay three, measured.) */
const AGAIN = 0.75;

export const cue = {
  /* The approved steel hit is ONE beat. Existing clocks request it separately for 3, 2 and 1. */
  tick: () => { if (!sample("steelTick", 0, 0)) blip(1000, 0, 0.15, 0.55); },
  /* the recorded clapper, clap by clap, as far apart as the recording has them at CLAPPER_RATE; the made one if it isn't ready */
  warn: () => {
    /* Pre-mastered sample: no second EQ, speed change or hall effect. The original recording and synthesized clapper remain fallbacks. */
    if (sample("approvedClapper", 0, 0)) return;
    const t = SAMPLE.claps || CLAPS, from = t.map((x) => Math.max(0, x - CLAP_LEAD));
    if (!SAMPLE.clapper || !from.map((f) => sample("clapper", (f - from[0]) / CLAPPER_RATE, f, 1, CLAP_GATE / CLAPPER_RATE, CLAP_FADE)).every(Boolean)) KNOCKS.forEach(([a, k], n) => knock(a, k, n));
  },
  go: () => { blip(880, 0, 0.14, 0.5); blip(1319, 0.16, 0.34, 0.6); },
  ease: () => { blip(784, 0, 0.16, 0.5); blip(523, 0.18, 0.4, 0.55); },
  change: () => { blip(1175, 0, 0.12, 0.5); blip(1175, 0.18, 0.14, 0.5); },
  half: () => blip(880, 0, 0.25, 0.45),
  /* one strike: the recording's last strike, ringing out. Three: the recording. Six: it, then it again. */
  bell: (n) => {
    if ((n || 1) === 1) { if (!sample("bell", 0, SAMPLE.strike || 0.5)) strike(0, 1); return; }
    if (!sample("bell", 0, 0, 1, n === 3 ? AGAIN : 0)) TRIPLE.forEach((d) => strike(d, 0.8));
    if (n === 3 && !sample("bell", AGAIN, 0, 1)) TRIPLE.forEach((d) => strike(AGAIN + d, 0.8));
  },
  done: () => cue.bell(3),
};

/* the plain tone: a pitch, its length in milliseconds, how loud. Never kept waiting: a stopped engine drops it. */
export function beep(f, ms, vol) { const c = audio(); if (!c || (c.state && c.state !== "running")) return; tone(f, 0, (ms || 120) / 1000, { vol: vol || 0.3 }); }

/* A part of a round: its work, or the steady pace between its bursts (a
   part marked `inR`). A rest that isn't marked is a real rest between rounds. */
export const inRound = (p) => !!p && (p.t === "w" || !!p.inR);

/* which cue a timer's next part gets. `rounds` is a timer of boxing
   rounds: the bell starts and ends each round; inside a round, a burst
   starts on the work sound, the steady pace after it on the rest sound,
   and the next minute of a round on a quieter double beep. */
export function cueFor(prev, next, rounds) {
  if (!next) return rounds ? "bell3" : "done";
  if (rounds) {
    if (inRound(next)) {
      if (!inRound(prev)) return "bell1";
      if (next.t !== "w") return "ease";
      return prev.t === "w" ? "change" : "go";
    }
    return inRound(prev) ? "bell2" : "ease";
  }
  return next.t === "w" ? "go" : "ease";
}

/* What a timer does at a second: `steps` its parts, `i` the one it's on,
   `rem` that part's seconds left. The ten seconds count to the end of the
   round on a timer of rounds, and to the end of the part on anything
   else; they're marked on anything of 30 seconds or more.
     tick   the 3-2-1, on a part of 10 seconds or more
     warn   ten seconds left, or a moment past it: a phone busy for a second
            or two never loses the warning. The timer gives it once for each
            `seg`, the round's (or the part's) first part
     ten    inside the last ten seconds
     left   seconds to the end of the round, or of the part */
export function beatAt(steps, i, rem, rounds, restClock = false) {
  const here = steps && steps[i];
  if (!here || !(rem > 0)) return { tick: false, warn: false, ten: false, left: 0, seg: i };
  let left = rem, len = here.s, seg = i;
  const inR = !!rounds && inRound(here);
  if (inR) {
    for (let k = i + 1; k < steps.length && inRound(steps[k]); k++) { left += steps[k].s; len += steps[k].s; }
    for (let k = i - 1; k >= 0 && inRound(steps[k]); k--) { len += steps[k].s; seg = k; }
  }
  const long = len >= 30 || (restClock && here.t === "r" && len >= 10);
  return { tick: rem <= 3 && here.s >= 10, warn: long && left <= 10 && left >= 8, ten: long && left <= 10, left, seg };
}

function sound(name) {
  if (name === "bell1") cue.bell(1); else if (name === "bell2") cue.bell(2); else if (name === "bell3") cue.bell(3);
  else if (cue[name]) cue[name]();
}
/* a sound now, or, with the engine stopped, as soon as it starts again if that's soon enough */
const MEDIA_CUES={warn:"clacker",tick:"steel",bell1:"bell",done:"bell"};
let mediaFallback=null;
function mediaCue(name) {
  if (typeof window==="undefined"||!window.Audio||!MEDIA_CUES[name]) return false;
  try {
    if (!mediaFallback) mediaFallback=new window.Audio();
    const path=import.meta.env.BASE_URL+"timekeeper/"+MEDIA_CUES[name]+".mp3";
    mediaFallback.pause();mediaFallback.src=path;const p=mediaFallback.play();
    if(p?.catch)p.catch(()=>{});
    return true;
  } catch(e) {return false;}
}
export function play(name) {
  if(import.meta.env.MODE==="native" && ["warn","tick","bell1","bell2","bell3","done"].includes(name)){
    const requested=Date.now();
    return import("./native-timekeeper.js").then(({playNativeCue})=>playNativeCue(name,nativeLoud)).then(result=>{
      if(result?.started===false)throw new Error("Native cue did not start");
      nativeAudioKnown=true;nativeAudioReady=result?.outputVolume!==0;return nativeAudioReady;
    }).catch(()=>{
      nativeAudioKnown=false;nativeAudioReady=false;
      if(Date.now()-requested>LATE)return false;
      playWeb(name);return soundLive();
    });
  }
  playWeb(name);
}
function playWeb(name) {
  const c = audio(); if (!c) { mediaCue(name); return; }
  if (!c.state || c.state === "running") { sound(name); return; }
  const now = Date.now();
  pending = pending.filter((p) => now - p.t <= LATE).concat([{ name, t: now }]);
}

/* the test in the settings: every sound a timer makes, in the order a
   round meets them — the bell to start, the clapper at ten seconds, the
   3-2-1, the bell to end */
export const COUNTDOWN = [[0, "tick"], [1000, "tick"], [2000, "tick"]];
/* The warning-to-bell interval is exactly ten seconds, with ticks at 3, 2, 1. */
export const REHEARSAL = [[0, "bell1"], [2600, "warn"], [9600, "tick"], [10600, "tick"], [11600, "tick"], [12600, "bell2"]];
let auditionTimers = [];
export function stopAudition() {
  auditionTimers.forEach(clearTimeout); auditionTimers = [];
}
function audition(sequence) {
  stopAudition();
  if (import.meta.env.MODE!=="native" && !audio()) return;
  sequence.forEach(([ms, name]) => { if (ms) auditionTimers.push(setTimeout(() => play(name), ms)); else play(name); });
}
export function rehearse() { audition(REHEARSAL); }
export function previewCountdown() { audition(COUNTDOWN); }
export function previewCue(name) { audition([[0, name]]); }

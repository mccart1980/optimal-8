import { num, r25 } from "./ui.jsx";
import { readSpeed, SPEED_MIN, SPEED_MAX, parseKey } from "./metrics.js";

/* ================================================================
   LOADING BY BAR SPEED

   A percentage is a guess about today from a number measured weeks
   ago; a velocity is a measurement of today. Five loads and their
   mean speeds draw a line per lift, and the line gives the phase
   targets that replace the document's typical numbers.
   ================================================================ */

export const VEL_LIFTS = [
  { id: "squat", n: "Back squat", work: "squat" },
  { id: "tbdl", n: "Trap bar deadlift", work: "tbdl" },
  { id: "bench", n: "Bench press", work: "bench" },
  { id: "pp", n: "Push press", work: "pp" },
];

/* The loads the document asks for, as percentages of the working max. */
export const PROFILE_LOADS = [50, 60, 70, 80, 85];

/* (brief 70) The lifts a session's profile card draws, in its order, read
   off its items: the id names the lift (…_prof_sq the squat, _bp the bench,
   _tb the trap bar, _tj the trap bar jump, _bt the bench throw) and the
   item's line gives the loads ("50 · 60 · 70 · 80%"). "Bench and push
   press" is the two, at the same loads. */
const PROF_OF = { sq: "squat", bp: "bench", tb: "tbdl", tj: "tbjump", bt: "bthrow" };
export function profileLifts(items) {
  const out = [];
  (items || []).forEach((it) => {
    const m = String((it && it.id) || "").match(/_prof_([a-z]+)$/), id = m ? PROF_OF[m[1]] : null;
    if (!id || out.some((x) => x.id === id)) return;
    const pcts = (String((it && it.s) || "").split("%")[0].match(/\d+(\.\d+)?/g) || []).map(Number);
    const loads = pcts.length >= 2 ? pcts : null;
    out.push({ id, loads });
    if (id === "bench" && /push press/i.test(String(it.n || ""))) out.push({ id: "pp", loads });
  });
  return out;
}
/* The rest before each load: 1:30 up to 60%, 2:00 up to 80%, 3:00 above
   that (two fast reps cost little, but the heavy end needs its speed back);
   the jumps and throws 2:00 at every load, the power is the reading; and
   3:00 to change from one lift to the next. */
export const profileRest = (pct, ballistic) => (ballistic ? 120 : num(pct) != null && num(pct) <= 60 ? 90 : num(pct) != null && num(pct) <= 80 ? 120 : 180);
export const PROFILE_SWAP = 180;
/* (brief 70) A profile against the one before it: the speed at each load
   both have, and the mean change. Within 0.03 m/s either way is the same
   (the watch's own error); more is faster or slower. `day`: only the
   speeds typed that day count (the drawing under way). `work` and
   `workBefore`: the working maxes the two were drawn from. Heavier weights
   moved slower, or lighter ones moved faster, are not a change in you: the
   verdict is "unlike". */
export const PROFILE_SAME = 0.03;
export function compareProfile(now, before, day, work, workBefore) {
  const rows = (now || []).map((p) => {
    const pct = num(p && p.load), sp = readSpeed(p && p.speed);
    if (pct == null || sp == null || (day && p.d !== day)) return null;
    const b = (before || []).find((q) => num(q && q.load) === pct), bs = b ? readSpeed(b.speed) : null;
    return { pct, now: sp, before: bs, diff: bs != null ? Math.round((sp - bs) * 100) / 100 : null };
  }).filter(Boolean);
  const paired = rows.filter((r) => r.diff != null);
  const mean = paired.length ? Math.round(paired.reduce((a, r) => a + r.diff, 0) / paired.length * 100) / 100 : null;
  const kind = mean == null ? null : mean > PROFILE_SAME ? "faster" : mean < -PROFILE_SAME ? "slower" : "same";
  const w = num(work), b = num(workBefore), up = w && b ? w / b - 1 : 0;
  return { rows, paired: paired.length, mean, verdict: (kind === "slower" && up > 0.02) || ((kind === "faster" || kind === "same") && up < -0.02) ? "unlike" : kind };
}
/* (brief 70) Where a session's profile card stands on a day: how many of
   its loads have a bar speed typed that day, and, once all have, each lift's
   verdict against its last profile (first, faster, same, slower). */
export function profileStatus(profiles, lifts, day) {
  let typed = 0, total = 0;
  const kinds = [];
  (lifts || []).forEach((e) => {
    const bal = ballisticOf(e.id), loads = e.loads && e.loads.length ? e.loads : bal ? bal.loads : PROFILE_LOADS;
    const p = (profiles || {})[e.id] || {}, all = p.points || [];
    const pts = loads.map(pc => {
      const matching = all.filter(q=>num(q?.load)===pc && q?.d===day && readSpeed(q.speed)!=null);
      // One real point for each required load; duplicates do not count.
      return matching.length === 1 ? matching[0] : { load: pc, speed: "" };
    });
    typed += pts.filter(q=>q.d===day && readSpeed(q.speed)!=null).length; total += loads.length;
    kinds.push({ id: e.id, kind: !p.prev ? "first" : compareProfile(pts, p.prev.points, day, p.work, p.prev.work).verdict || "none" });
  });
  return { typed, total, done: total > 0 && typed >= total, kinds };
}

/* The phases a target is read at, and the percentage each one sits at.
   No true maxes: the heaviest phase is the top triple, about 90% on its
   first rep. */
export const VEL_PHASES = [
  { id: "accum", n: "Accumulate", pct: 72, line: "70–75%" },
  { id: "intens", n: "Intensify", pct: 84, line: "80–87%" },
  { id: "top", n: "Top triple", pct: 90, line: "about 90% (first rep)" },
  { id: "convert", n: "Convert · contrast", pct: 86, line: "85–88%" },
];

/* the document's typical numbers, until a profile replaces them — the
   push press has no top triple, so no top-triple target */
export const TYPICAL = {
  squat: { accum: [0.65, 0.75], intens: [0.40, 0.55], top: [0.35, 0.42], convert: [0.40, 0.45] },
  tbdl: { accum: [0.60, 0.70], intens: [0.40, 0.50], top: [0.33, 0.40], convert: [0.40, 0.45] },
  bench: { accum: [0.50, 0.60], intens: [0.30, 0.40], top: [0.22, 0.28], convert: [0.30, 0.35] },
  pp: { accum: [0.90, 1.10], intens: [0.70, 0.85], top: null, convert: [0.70, 0.70] },
};

/* the phase a prep week is in: week 9's back-off sets sit in the
   intensify band; test week has nothing but the top triples */
export const phaseOfWeek = (doc) => (doc <= 5 ? "accum" : doc <= 10 ? "intens" : doc <= 13 ? "convert" : "top");

/* ---------- a speed as it's typed ----------
   A bar's mean speed is a decimal: 0.61 metres a second. Typed half
   asleep it comes out as 61, and one such number threw a whole profile
   away without a word. So: a number between 10 and 250 with no decimal
   point in it is read as hundredths (61 is 0.61, 105 is 1.05); a comma is
   a point; and anything that still isn't between 0.05 and 2.5 is not a
   bar speed, and is never used. */
export { readSpeed, SPEED_MIN, SPEED_MAX };
/* how a typed speed reads: "" nothing typed · "ok" as typed · "fixed"
   read as hundredths · "bad" not a bar speed */
export function speedState(x) {
  const t = x == null ? "" : String(x).trim();
  /* nothing typed, or a first keystroke: a single digit, "0." or "." */
  if (!t || /^(\d|0[.,]|[.,])$/.test(t)) return readSpeed(t) != null ? "ok" : "";
  const v = readSpeed(t);
  if (v == null) return "bad";
  return Math.abs(v - Number(t.replace(",", "."))) < 1e-9 ? "ok" : "fixed";
}
export const SPEED_BAD = "Not a bar speed. Type it like 0.61 — or 61, and the app reads it as 0.61.";
export const speedNote = (x) => { const s = speedState(x); return s === "bad" ? SPEED_BAD : s === "fixed" ? "Read as " + readSpeed(x).toFixed(2) + " m/s." : ""; };

/* ---------- the line ---------- */
/* Least squares through (load %, mean speed). Two points are enough to
   draw one; fewer and there is no line. */
export function fitLine(points) {
  const p = (points || []).filter((x) => num(x.load) != null && readSpeed(x.speed) != null)
    .map((x) => ({ x: num(x.load), y: readSpeed(x.speed) }));
  if (p.length < 2) return null;
  const n = p.length;
  const sx = p.reduce((a, q) => a + q.x, 0), sy = p.reduce((a, q) => a + q.y, 0);
  const sxx = p.reduce((a, q) => a + q.x * q.x, 0), sxy = p.reduce((a, q) => a + q.x * q.y, 0);
  const den = n * sxx - sx * sx;
  if (!den) return null;
  const slope = (n * sxy - sx * sy) / den;
  const intercept = (sy - slope * sx) / n;
  /* how well it fits, so a profile drawn from noise can be seen to be */
  const mean = sy / n;
  const ssTot = p.reduce((a, q) => a + (q.y - mean) * (q.y - mean), 0);
  const ssRes = p.reduce((a, q) => { const f = slope * q.x + intercept; return a + (q.y - f) * (q.y - f); }, 0);
  return { slope, intercept, n, r2: ssTot ? 1 - ssRes / ssTot : 1, at: (pct) => slope * pct + intercept };
}

/* A light load that moved clearly slower than a heavier one wasn't lifted flat out, or was misread: speed falls as the bar gets
   heavier. More than 0.10 m/s, twice the watch's own error, and that speed is left out of the line; the others draw it. */
export const SPEED_ODD = 0.1;
export function soundPoints(points) {
  const p = (points || []).filter((x) => num(x.load) != null && readSpeed(x.speed) != null).sort((a, b) => num(a.load) - num(b.load));
  const odd = p.filter((x, i) => p.slice(i + 1).some((y) => readSpeed(y.speed) - readSpeed(x.speed) > SPEED_ODD));
  return { good: p.filter((x) => odd.indexOf(x) < 0), odd };
}
/* ---------- WHAT A PROFILE IS GOOD FOR (30 December 2026) ----------
   A line is only as good as the day it was drawn on. So it needs three
   speeds or more from the same day, falling as the weight goes up, close
   to a straight line (FIT_MIN), and it's read no further than five points
   past the loads that were lifted (REACH). Anything short of that and the
   target is the typical one, with the reason said.

   And a line may hold a weight or take some off long before it may add any.
   Adding needs all of: a dated line, a set inside the loads it measured,
   the working max it was drawn from still within 5% of today's, the set
   lifted at the weight that was asked for, and a sensor on the bar
   (SPEED_SOURCES). A watch or a phone measures your wrist or a picture of
   the bar. Set against yourself, that's enough to hold or to ease off. It
   has not been shown to be enough to put weight on.

   FIT_MIN, REACH and the 5% are coaching cut-offs, not findings. */
export const LINE_MIN = 3;
export const FIT_MIN = 0.9;
export const REACH = 5;
export const WORK_DRIFT = 0.05;
export const SPEED_SOURCES = [["app", "WATCH OR PHONE"], ["bar", "SENSOR ON THE BAR"]];
// A setting is not validation. No source is physically qualified for
// prescribing load in this build. Keep historic measurements for diagnostics
// and keep the ordinary training programme's progression independent.
export const VELOCITY_LOAD_ADVICE_READY = false;
export const sourceAdds = () => VELOCITY_LOAD_ADVICE_READY;
export const velocitySourceLabel = (source) => source === "bar" ? "reported external bar sensor"
  : source === "app" ? "reported wrist/phone motion — not validated bar speed" : "unknown legacy source";
const actualWeight = (kg) => kg !== "" && kg != null && Number.isFinite(Number(kg)) && Number(kg) > 0 ? Number(kg) : null;
/* A capture remembers the selected source when entered, not a future global
   setting. Corrections to a previously stored reading do not relabel that
   reading. A historical reading without provenance stays unknown.
   The kg is confirmed/entered by the athlete, never imputed from a prescription. */
export function captureVelocity({ previous, existing = false, newCapture = false, source, lift, day, enteredOn, kg, kind }) {
  const old = !newCapture && previous && typeof previous === "object" ? previous : null;
  const s = old ? old.source : existing && !newCapture ? "unknown" : ["app", "bar"].includes(source) ? source : "unknown";
  return { source: ["app","bar"].includes(s) ? s : "unknown", type: "manual-reported", kind: old?.kind || kind || "unknown",
    lift: old?.lift || lift || null, day: old?.day || day || null, enteredOn: old?.enteredOn || enteredOn || day || null,
    actualKg: old?.actualKg != null ? actualWeight(old.actualKg) : actualWeight(kg), quality: "unverified" };
}
export const updateVelocityKg = (capture, kg) => capture ? { ...capture, actualKg: actualWeight(kg), quality: "unverified" } : capture;
export function diagnosticVelocityVerdict(speed, target) {
  const d = diff(speed, target);
  if (d == null) return null;
  return { kind: "diagnostic", pct: 0, d, line: "STAY", why: "Reported speed saved for comparison only. No automatic weight change until the measurement method is physically validated." };
}
/* the speeds of one day: the latest day with enough of them, so a profile half redrawn still stands on the day before it */
export function dayPoints(points) {
  const ok = (points || []).filter((x) => num(x.load) != null && readSpeed(x.speed) != null);
  const days = ok.map((x) => x.d || "").filter((d, i, a) => a.indexOf(d) === i).sort().reverse(), of = (d) => ok.filter((x) => (x.d || "") === d);
  const enough = days.find((d) => of(d).length >= LINE_MIN), last = enough != null ? enough : days[0] || "";
  return { pts: of(last), day: last || null, mixed: days.length > 1 };
}
/* the line a profile gives, or why it gives none */
export function ownLine(p) {
  const typed = ((p && p.points) || []).filter((x) => String(x.speed == null ? "" : x.speed).trim() !== "");
  if (!typed.length) return { line: null, fault: "" };
  const { pts, day, mixed } = dayPoints(p.points), bad = typed.filter((x) => readSpeed(x.speed) == null).length;
  if (pts.length < LINE_MIN) return { line: null, fault: mixed ? "its speeds are from different days, and no day has three"
    : bad ? bad + (bad === 1 ? " of its speeds isn't" : " of its speeds aren't") + " a bar speed, and it needs three that are" : "it needs three speeds, and has " + (["none", "one", "two"][pts.length] || pts.length) };
  const whole = fitLine(pts);
  if (!whole) return { line: null, fault: "its loads are all the same" };
  if (whole.slope >= 0) return { line: null, fault: "its speeds don't fall as the load goes up" };
  const { good, odd } = soundPoints(pts), line = fitLine(good);
  if (!line || good.length < LINE_MIN) return { line: null, fault: "its light loads moved slower than its heavy ones (" + odd.map((x) => num(x.load) + "%").join(", ") + ")" };
  if (line.slope >= 0) return { line: null, fault: "its speeds don't fall as the load goes up" };
  if (line.r2 < FIT_MIN) return { line: null, fault: "its speeds jump about too much to draw a line through" };
  const loads = good.map((x) => num(x.load));
  return { line, fault: "", good, odd, day, mixed, lo: Math.min(...loads), hi: Math.max(...loads) };
}
/* The target for one lift in one phase: from the profile when there is
   one, from the document's typical numbers when there is not. `pct`, when
   it's given, reads the line at the set's own percentage instead of the
   phase's — Strength, Power and Physique's sets sit anywhere from 70% to
   95%. `work`: today's working max. adds: may a reading against this target
   ever put weight on? */
export function targetFor(profiles, lift, phase, pct, work) {
  if ((TYPICAL[lift] || TYPICAL.squat)[phase] === null) return null;
  const p = profiles && profiles[lift], L = ownLine(p);
  const ph = VEL_PHASES.find((x) => x.id === phase) || VEL_PHASES[0];
  const at = num(pct) != null ? num(pct) : ph.pct;
  let far = false;
  if (L.line) { far = at < L.lo - REACH || at > L.hi + REACH; const v = L.line.at(at);
    if (!far && v > SPEED_MIN && v < SPEED_MAX) { const w = num(work), w0 = num(p.work);
      return { v: Math.round(v * 100) / 100, own: true, at, drawn: p.drawn || null, adds: VELOCITY_LOAD_ADVICE_READY && !!L.day && !L.mixed && at >= L.lo && at <= L.hi && w > 0 && w0 > 0 && Math.abs(w / w0 - 1) <= WORK_DRIFT }; } }
  const t = (TYPICAL[lift] || TYPICAL.squat)[phase] || [0.5, 0.6];
  /* a profile with speeds typed in it that still can't give a target says so (bad); one that stops short of this weight says that (far) */
  const fault = L.fault || (L.line && !far ? "its line gives a speed no bar moves at for this load" : "");
  return Object.assign({ v: Math.round((t[0] + t[1]) / 2 * 100) / 100, lo: t[0], hi: t[1], own: false, at, adds: false }, fault ? { bad: fault } : {}, far ? { far: [L.lo, L.hi] } : {});
}
/* Why a profile with speeds in it can't be used, in words — or "" when it
   can, or when nothing has been typed. */
export const profileFault = (p) => ownLine(p).fault;

/* ---------- the first work set decides the day ---------- */
export const VEL_BAND = 0.05;
export const STOP_STRENGTH = 20;   /* % slower than the set's first rep */
export const STOP_FAST = 10;

/* The first work set's reading: the mean of its two fastest reps.
   Within 0.05 m/s of target: stay. More than 0.05 slower: take 5% off
   the remaining sets — one slow reading is enough to come down. More
   than 0.05 faster: stay at today's load; only if the same lift was
   also more than 0.05 fast at its previous session, add 2.5% from then
   on — and only when both readings may add weight at all (adds): a sensor
   on the bar, against your own line. The 0.05 and the 2.5% are coaching
   cut-offs. */
const diff = (speed, target) => { const s = readSpeed(speed), t = num(target); return s == null || t == null ? null : Math.round((s - t) * 100) / 100; };
export const isFast = (speed, target) => { const d = diff(speed, target); return d != null && d > VEL_BAND; };
/* adds: may this reading put weight on? Nothing said means no. Without it the reading can hold a weight or take 5% off the day. `why`: what
   to say when it's fast and can't add. */
export const FAST_ONLY = "fast today. This can hold a weight or take some off. It doesn't put any on";
export function verdictFor(speed, target, prevFast, adds = false, why = FAST_ONLY) {
  const d = diff(speed, target);
  if (d == null) return null;
  if (d < -VEL_BAND) return { kind: "down", pct: -5, d, line: "TAKE 5% OFF", why: "the remaining sets, recalculated" };
  if (d > VEL_BAND && adds === true && prevFast === true) return { kind: "up", pct: 2.5, d, line: "ADD 2.5%", why: "fast at its last session too: 2.5% on, from now on" };
  if (d > VEL_BAND) return { kind: "fast", pct: 0, d, line: "STAY", why: adds === true ? "fast today — fast again next session, and 2.5% goes on" : why };
  return { kind: "stay", pct: 0, d, line: "STAY", why: "the load was right" };
}
/* was the last reading one that could count towards adding weight, and fast? It has to say so itself: what measured it, and that it was
   the weight asked for, against the athlete's own line (kept with it as it was typed). Older readings never say so. */
export const prevCounts = (e) => VELOCITY_LOAD_ADVICE_READY && !!e && e.vc === 1 && sourceAdds(e.vs) && isFast(e.v1, e.vt);
/* is a set's weight the weight that was asked for? Within 3%, or one of the two ends of a range */
export const asAsked = (kg, auto) => { const k = num(kg); return k != null && !!auto && auto.length > 0 && auto.some((a) => a > 0 && Math.abs(k / a - 1) <= 0.03) || (k != null && !!auto && auto.length === 2 && k >= auto[0] && k <= auto[1]); };
/* The same lift's reading at its previous session: the latest logged
   first work set of that lift before this day, with the target it was
   read against. */
export function prevReading(log, lift, beforeIso, exceptKey) {
  let best = null;
  Object.keys(log || {}).forEach((k) => {
    const e = log[k];
    if (!e || k === exceptKey || e.vl !== lift || e.v1 == null || e.v1 === "" || e.vt == null || !e.vd || !(e.vd < beforeIso)) return;
    if (!best || e.vd > best.vd) best = e;
  });
  return best;
}

/* the load the remaining sets are done at */
export const adjustLoad = (kg, verdict) => (kg == null || !verdict || !verdict.pct ? kg : r25(kg * (100 + verdict.pct) / 100));

/* the rep that ends the set */
export const stopLine = (fast) => "Rack it when a rep is " + (fast ? STOP_FAST : STOP_STRENGTH) + "% slower than the first — the rep count is a ceiling.";
export const stopPct = (fast) => (fast ? STOP_FAST : STOP_STRENGTH);

/* the phase a camp week reads its targets at: the hand-over week and the
   easy week at the accumulation speeds, the build block heavy, the peak
   and the sharpen week fast */
export const campPhaseOfWeek = (w) => (w <= 1 || w === 5 ? "accum" : w <= 4 ? "intens" : "convert");

/* ================================================================
   THE BALLISTIC LOADS

   The bench throw and the trap bar jump are loaded for power, not by
   feel. In the week-1 and week-10 profiles (camp week 5) both go at four
   loads, two reps each; power is load times mean speed, and the load
   with the highest number is the one used until the next profile.
   ================================================================ */
export const BALLISTIC = [
  { id: "bthrow", n: "Bench throw", of: "bench", loads: [20, 30, 40, 50] },
  { id: "tbjump", n: "Trap bar jump", of: "tbdl", loads: [10, 20, 30, 40] },
];
export const ballisticOf = (id) => BALLISTIC.find((x) => x.id === id) || null;
/* the loads before a profile has been drawn: about a third of the bench,
   a fifth of the trap bar */
export const BALLISTIC_DEFAULT = { bthrow: 30, tbjump: 20 };

/* Power at each load — load in kg when the lift's weight is known, else the
   percentage, which ranks the loads the same way — and the peak. */
export function powerRows(points, workKg) {
  return (points || []).map((p) => {
    const pct = num(p.load), speed = readSpeed(p.speed);
    const kg = pct != null && workKg ? r25(workKg * pct / 100) : null;
    const power = pct != null && speed != null ? Math.round((kg != null ? kg : pct) * speed * 10) / 10 : null;
    return { pct, kg, speed, power };
  });
}
/* WHY A JUMP OR THROW PROFILE CAN'T PICK THE LOAD, in words, or "" when it can. The number is weight × the bar's mean speed: it ranks
   one day's loads against each other and is not a measured power. So it needs every load, on the same day, falling in speed
   as the weight goes up, and fast enough to be a jump or a throw at all: an ordinary squat or bench at these light loads
   already moves at about 1 m/s. */
export const BALLISTIC_MIN = 1;
export function ballisticFault(p, id) {
  const B = ballisticOf(id), pts = ((p && p.points) || []).filter((x) => String(x.speed == null ? "" : x.speed).trim() !== "");
  if (!B || !pts.length) return "";
  const at = B.loads.map((l) => pts.find((x) => num(x.load) === l)), missing = B.loads.filter((l, i) => !at[i] || readSpeed(at[i].speed) == null);
  if (missing.length) return "it needs a speed at every load, and " + missing.map((l) => l + "%").join(", ") + (missing.length === 1 ? " hasn't one" : " haven't one");
  const extra = pts.filter((x) => at.indexOf(x) < 0); if (extra.length) return "it has a speed at a load that isn't one of the four (" + extra.map((x) => (num(x.load) != null ? num(x.load) + "%" : "no load")).join(", ") + ")";
  if (at.some((x) => !x.d)) return "its speeds have no date, so they can't be shown to be from one day";
  if (at.some((x) => x.d !== at[0].d)) return "its speeds are from different days";
  if (soundPoints(at).odd.length) return "a light load moved slower than a heavier one";
  const line = fitLine(at); if (line && line.slope >= 0) return "its speeds don't fall as the load goes up";
  if (readSpeed(at[0].speed) < BALLISTIC_MIN) return "its lightest " + (id === "bthrow" ? "throw" : "jump") + " moved at " + readSpeed(at[0].speed).toFixed(2) + " m/s, too slow for a " + (id === "bthrow" ? "throw" : "jump");
  return "";
}
export function peakPower(profiles, id, workKg) {
  const p = profiles && profiles[id];
  if (ballisticFault(p, id)) return null;
  /* the four loads, and nothing else that's in the list */
  const B = ballisticOf(id), rows = powerRows(((p && p.points) || []).filter((x) => B && B.loads.indexOf(num(x.load)) >= 0), workKg).filter((r) => r.power != null);
  if (!rows.length) return null;
  const best = rows.reduce((a, r) => (r.power > a.power ? r : a), rows[0]);
  return Object.assign({ drawn: (p && p.drawn) || null }, best);
}
/* the percentage the rows load from: the best load of a sound profile, or the default. Read by a watch or a phone, the best load
   can bring the weight down from the default and never put it up. */
// Report peakPower separately as a comparison-only proxy. The prescribed
// load is static while no physical source validation exists. Switching the
// source preference cannot change it.
export const ballisticPct = (_profiles, id, _src) => BALLISTIC_DEFAULT[id];


// Do not jump from a lower actual logged ballistic load to the standard
// baseline merely because diagnostic load selection has been switched off.
// This is a hold ceiling based on actual completed work, not a velocity reading.
export const isBallisticLoad = id => ["throw","c_benchthrow","s_tbjump","p_tbjump","c_ctbj"].includes(id);
export function latestBallisticHistory(log, id, before, dateOf) {
  if (!isBallisticLoad(id)) return null;
  let latest = null;
  for (const [key, record] of Object.entries(log || {})) {
    const parsed = parseKey(key);
    if (parsed?.id !== id) continue;
    const day = record?.d || dateOf?.(parsed);
    if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day) || day >= before) continue;
    const sets = Array.isArray(record?.sets) ? record.sets.filter(s=>s?.ok && s.w != null && s.w !== "" && Number.isFinite(Number(s.w)) && Number(s.w)>=0)
      .map(s=>({w:Number(s.w),r:s.r})) : [];
    if (!sets.length) continue;
    // Unlike ordinary progression, do not skip a more recent lighter day.
    if (!latest || day > latest.d) latest={d:day,sets};
    else if (day === latest.d) latest={d:day,sets:latest.sets.concat(sets)};
  }
  return latest;
}
export function holdBallisticLoad(id, prescribed, prior) {
  if (!isBallisticLoad(id) || !Array.isArray(prescribed)) return prescribed;
  const actual = (prior?.sets || []).map(s => s?.w).filter(w => w != null && w !== "" && Number.isFinite(Number(w)) && Number(w) >= 0).map(Number);
  if (!actual.length) return prescribed;
  const lowest = Math.min(...actual);
  return [...new Set(prescribed.map(w => Math.min(w, lowest)))];
}

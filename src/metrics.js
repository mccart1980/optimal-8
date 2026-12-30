import {hasSensorMorningField} from './native-morning-observation.js';
/* ================================================================
   THE MEASUREMENT LAYER — the arithmetic, on its own, with no React
   in it, so every number the app shows can be tested in isolation.

   Nothing already built changes. This module only reads what the
   existing log, settings and body records already hold, and adds
   three stores of its own: the mornings, the photos, and whatever
   the fuel app's export brought with it.
   ================================================================ */

export const num = (v) => { if (v === "" || v === null || v === undefined) return null; const n = Number(v); return isNaN(n) ? null : n; };
/* A BAR SPEED AS IT'S TYPED (velocity.js has the rule in words): a number
   from 10 to 250 with no decimal point is hundredths — 61 is 0.61 — a
   comma is a point, and anything not between 0.05 and 2.5 is no bar speed. */
export const SPEED_MIN = 0.05, SPEED_MAX = 2.5;
export function readSpeed(x) {
  if (x == null) return null;
  const t = String(x).trim().replace(",", ".");
  if (!t || !/^\d*\.?\d+$|^\d+\.$/.test(t)) return null;
  let v = Number(t);
  if (!isFinite(v)) return null;
  if (t.indexOf(".") < 0 && v >= 10 && v <= 250) v = v / 100;
  return v > SPEED_MIN && v < SPEED_MAX ? Math.round(v * 1000) / 1000 : null;
}
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
export const r1 = (n) => (n == null ? null : Math.round(n * 10) / 10);

/* ================================================================
   1 · THE MORNING NUMBERS
   { "2026-09-15": { rhr, hrv, sleep, lights } } — one record a day,
   every field optional, all of it typed in ten seconds.
   ================================================================ */
export const MORNING_FIELDS = [
  { id: "rhr", n: "Resting heart rate", u: "bpm", dir: "down" },
  { id: "hrv", n: "HRV", u: "ms", dir: "up" },
];

/* the dates with a number in them, oldest first */
export const morningDates = (morning, field) => Object.keys(morning || {})
  .filter((d) => !hasSensorMorningField(morning[d],field)&&num((morning[d] || {})[field]) != null).sort();

/* The seven-day rolling average of one field: the last seven days
   with a number in them BEFORE the day you are looking at, so today's
   entry is read against the week behind it and never against itself. */
export function rolling7(morning, field, onDate) {
  const ds = morningDates(morning, field).filter((d) => (onDate ? d < onDate : true));
  const last = ds.slice(-7).map((d) => num(morning[d][field]));
  return { avg: avg(last), n: last.length };
}

/* The week-1 baseline. Set by hand from settings ("recalibrate
   baseline" writes the last seven days into it); until then it is the
   first seven days you ever logged, which is week 1 by definition. */
export function baseline(morning, st) {
  const b = (st || {}).base;
  if (b && (num(b.rhr) != null || num(b.hrv) != null)) return { rhr: num(b.rhr), hrv: num(b.hrv), from: b.from || null, set: true };
  const first = (field) => { const ds = morningDates(morning, field).slice(0, 7); return avg(ds.map((d) => num(morning[d][field]))); };
  const ds = morningDates(morning, "rhr").concat(morningDates(morning, "hrv")).sort();
  return { rhr: r1(first("rhr")), hrv: r1(first("hrv")), from: ds[0] || null, set: false };
}

/* What "recalibrate baseline" writes: the last seven days, as they
   stand now, become week 1. */
export function recalibrated(morning, today) {
  const mean = (field) => { const ds = morningDates(morning, field).filter((d) => (today ? d <= today : true)).slice(-7); return { v: r1(avg(ds.map((d) => num(morning[d][field])))), n: ds.length }; };
  const rr = mean("rhr"), hh = mean("hrv");
  return { rhr: rr.v, hrv: hh.v, n: Math.max(rr.n, hh.n), from: today || null };
}

export const RHR_OVER = 5;        /* bpm over the week-1 baseline */
export const HRV_UNDER = 0.12;    /* fraction below the seven-day average */
export const RHR_RED = 8;         /* bpm over baseline that, with the HRV, is a red */
export const HRV_RED = 0.15;      /* fraction below the average that, with the rate, is a red */

/* ================================================================
   READINESS — the four taps and the two numbers, together

   GREEN: 0–1 yes, heart rate within 5 of baseline, HRV within 12% of
   its seven-day average. YELLOW: 2–3 yes, or the rate 5+ over, or the
   HRV 12%+ under. RED: 4 yes, three yellows running, or the rate 8+
   over AND the HRV 15%+ under on the same morning.
   ================================================================ */
export function readiness(answers, flag, recent) {
  const ans = answers || [];
  const answered = ans.filter((x) => x === "y" || x === "n").length;
  /* the first four are the day's questions; the fifth, when it's there, is "ill?" */
  const yes = ans.slice(0, 4).filter((x) => x === "y").length;
  const ill = isIll(ans);
  const f = flag || {};
  const b = f.base || {}, a7 = f.avg7 || {};
  const over = f.rhr != null && b.rhr != null ? f.rhr - b.rhr : null;
  const under = f.hrv != null && a7.hrv ? 1 - f.hrv / a7.hrv : null;
  const numbersIn = over != null || under != null;
  /* ILL: no training today, whatever the other answers say */
  if (ill) return { level: "R", ill: true, from: ["ill"], over: over == null ? null : Math.round(over), under: under == null ? null : Math.round(under * 100) };
  /* nothing is called until every question is answered — unless the morning's numbers are in, which speak for themselves */
  if (!numbersIn && !(ans.length && answered >= ans.length)) return { level: "", from: [] };
  const from = [];
  let level = "G";
  if (over != null && over >= RHR_OVER) { level = "Y"; from.push("resting heart rate " + Math.round(over) + " over baseline"); }
  if (under != null && under >= HRV_UNDER) { level = "Y"; from.push("HRV " + Math.round(under * 100) + "% under its average"); }
  if (answered >= ans.length && ans.length) {
    if (yes >= 4) { level = "R"; from.push("four yes"); }
    else if (yes >= 2) { if (level !== "R") level = "Y"; from.push(yes + " yes"); }
  }
  const yellows = (recent || []).filter((x) => x === "Y").length;
  if (level === "Y" && yellows >= 2) { level = "R"; from.push("three yellows running"); }
  if (over != null && under != null && over >= RHR_RED && under >= HRV_RED) { level = "R"; from.push("the rate and the HRV both out on the same morning"); }
  return { level, from, over: over == null ? null : Math.round(over), under: under == null ? null : Math.round(under * 100) };
}

/* THE FIFTH QUESTION (brief 39). The check is five taps, and the row
   can't be ticked until all five are in. Ill — yes — is no training
   today: the session, the evening's work and the hard days' food come
   off, whatever the other four say. */
export const CHECK_ILL_Q = "Ill — a temperature, a bad chest, or aching all over?";
export const isIll = (answers) => !!answers && answers.length > 4 && answers[4] === "y";
/* every question answered: four on a day checked before the fifth was asked, five from then on */
export const checkDone = (answers) => !!answers && answers.length >= 4 && answers.every((x) => x === "y" || x === "n");
export const ILL_LINE = "ILL — no training today";
export const ILL_TODAY = "No training today: rest, fluids and food. A temperature, a bad chest or aching all over is not a day to train through.";
export const ILL_BACK = "Come back when you feel right and your resting heart rate has been within 5 of your normal for two mornings. After seven days or more off, the first week back is the comeback week. A runny nose or a sore throat on its own, with no temperature, is a NO to this question: train, and keep it easy.";
export const illHint = (over) => (over != null && over >= RHR_RED ? "Your resting heart rate is " + over + " over your normal. With any sign of illness, that's a YES to the last question." : "");

/* The one line the day is shown as. */
export const READY_LINE = {
  G: "GREEN — the session as written",
  Y: "YELLOW — every load −7% · the interval session at 90% · the last block comes off",
  R: "RED — warm-up, neck, hands, RANGE, home",
};

/* Two yellows running on the HRV alone turn the hard session into the
   easy twenty minutes, and leave the base where it is. */
export const hrvOnlyTwice = (recentFlags) => (recentFlags || []).filter((x) => x && x.hrvDown && !x.rhrUp).length >= 2;

/* The flag the daily check carries.
   Resting heart rate 5+ bpm over the week-1 baseline, or HRV 12% or
   more below its own seven-day average, is a YELLOW. Both together
   suggests RED. Neither is an instruction — the check is still yours. */
export function morningFlag(entry, morning, st, onDate) {
  const e = entry || {};
  const rhr = hasSensorMorningField(e,'rhr')?null:num(e.rhr), hrv = hasSensorMorningField(e,'hrv')?null:num(e.hrv);
  const b = baseline(morning, st);
  const avgH = rolling7(morning, "hrv", onDate).avg;
  const avgR = rolling7(morning, "rhr", onDate).avg;
  const rhrUp = rhr != null && b.rhr != null && rhr - b.rhr >= RHR_OVER;
  const hrvDown = hrv != null && avgH != null && hrv <= avgH * (1 - HRV_UNDER);
  return {
    rhr, hrv, base: b, avg7: { rhr: r1(avgR), hrv: r1(avgH) },
    rhrUp, hrvDown,
    level: rhrUp && hrvDown ? "R" : rhrUp || hrvDown ? "Y" : "",
    why: rhrUp && hrvDown
      ? "Resting heart rate " + Math.round(rhr - b.rhr) + " over baseline AND HRV " + Math.round((1 - hrv / avgH) * 100) + "% under its seven-day average. Two at once suggests RED."
      : rhrUp ? "Resting heart rate " + Math.round(rhr - b.rhr) + " bpm over the week-1 baseline. That's a yellow on its own."
      : hrvDown ? "HRV " + Math.round((1 - hrv / avgH) * 100) + "% below its seven-day average. That's a yellow on its own."
      : "",
  };
}

/* (brief 89) THE CHECK'S FIRST QUESTION, ANSWERED FROM THE NUMBER. The
   question asks whether the resting heart rate is five or more over its
   normal: once the morning's number is typed, the app has both, so it
   answers it — the same sum morningFlag does — and says how. Nothing
   typed, or no normal yet: null, and the question is a tap as before. */
const say1 = (n) => { const x = Math.round(n * 10) / 10; return String(Object.is(x, -0) ? 0 : x); };
export function rhrCheck(flag) {
  const f = flag || {}, b = f.base || {};
  if (f.rhr == null || b.rhr == null) return null;
  const d = f.rhr - b.rhr;
  const by = Math.abs(d) < 0.05 ? "level with it" : say1(Math.abs(d)) + (d > 0 ? " over" : " under");
  return { a: d >= RHR_OVER ? "y" : "n", rhr: f.rhr, base: b.rhr, over: d, by,
    said: "Resting heart rate " + say1(f.rhr) + " · your normal " + say1(b.rhr) + " · " + by,
    line: "From this morning's number: " + say1(f.rhr) + " against your normal of " + say1(b.rhr) + ", " + by + "." };
}
/* the answers with the first one the number's, when there is one */
export const withRhr = (answers, q) => { const a = (answers || []).slice(); if (!q) return a; if (!a.length) a.push(""); a[0] = q.a; return a; };

/* (brief 89) THE MORNING'S HRV, SAID. The check already reads the HRV
   against its seven-day average (12% or more under is a yellow on its
   own); this says so every morning. When it's low it says what the app
   knows that explains it — the heart rate up as well, or yesterday's
   training — and only when it knows of nothing does it ask. `ctx`:
   { trained: something was trained or logged yesterday, why: "y" | "n"
   | "" the answer to the question }. Nothing typed: null. */
export const HRV_ASK = "Anything you know of behind it: a drink last night, a late heavy meal, or a stressful day?";
export function hrvNote(flag, ctx) {
  const f = flag || {}, c = ctx || {};
  if (f.hrv == null) return null;
  const avg = f.avg7 && f.avg7.hrv;
  if (avg == null || !(avg > 0)) return { level: "", line: "HRV " + say1(f.hrv) + " · your seven-day average starts tomorrow", why: "", ask: false };
  if (!f.hrvDown) return { level: "ok", line: "HRV " + say1(f.hrv) + " · your seven-day average " + say1(avg) + " · normal", why: "", ask: false };
  const line = "HRV " + say1(f.hrv) + " · " + Math.round((1 - f.hrv / avg) * 100) + "% under your seven-day average of " + say1(avg) + " · LOW";
  if (f.rhrUp) return { level: "low", line, ask: false,
    why: "Your resting heart rate is up as well. The two together are often the first sign of an illness coming: answer the ill question honestly." };
  if (c.trained) return { level: "low", line, ask: false,
    why: "You trained yesterday, and a low reading the morning after is normal. On its own it makes today yellow: train to the colour." };
  if (c.why === "y") return { level: "low", line, ask: true,
    why: "That explains it: one low morning after that is normal. On its own it makes today yellow: train to the colour." };
  if (c.why === "n") return { level: "low", line, ask: true,
    why: "No reason you know of, so watch for an illness coming: answer the ill question honestly. If it's still low tomorrow, keep that day easy." };
  return { level: "low", line, ask: true, why: "No training yesterday to explain it." };
}

/* ================================================================
   2 · THE RECOVERY HEART RATE
   The 60-second settle already sits at the end of every conditioning
   session. Two numbers beside it — the heart rate at the end of the
   last interval, and the heart rate 60 seconds later — and the drop
   is the number that matters.
   ================================================================ */
export const recoveryDrop = (endHR, hr60) => { const a = num(endHR), b = num(hr60); return a == null || b == null ? null : a - b; };
export const recoveryBand = (d) => (d == null ? null : d >= 30 ? "excellent" : d >= 20 ? "good — the standard" : d >= 12 ? "fair" : "low — the base is the fix");

/* ================================================================
   3 · THE EASY ZONE
   65–75% of the peak heart rate the 20-minute test found. Monday's
   base and the easy hour are paced off it, and an average heart rate
   outside it gets a quiet note, never an alarm.
   ================================================================ */
export const easyZone = (peak) => { const p = num(peak); return p == null ? null : [Math.round(p * 0.65), Math.round(p * 0.75)]; };
/* the one peak: the highest of the number typed into the easy-zone panel
   and every 20-minute test's peak heart rate on file — any program, any
   week, any day, the week before camp included. Under 120 or over 230 is
   a typo and counts for nothing. */
export const PEAK_LO = 120, PEAK_HI = 230;
export const peakOk = (v) => { const n = num(v); return n != null && n >= PEAK_LO && n <= PEAK_HI ? n : null; };
export function peakHeartRate(log, typed) {
  let best = peakOk(typed);
  Object.keys(log || {}).forEach((k) => {
    if (!/^m[^-]+-[a-z0-9]+-(c_)?bike20hr$/.test(k)) return;
    const n = peakOk((log[k] || {}).w); if (n != null && (best == null || n > best)) best = n;
  });
  return best;
}
/* an easy session's timer: the z2 timer, never the 20-minute test's */
export const isEasyTimer = (tm) => !!tm && tm.kind === "z2" && tm.title !== "20-MIN TEST" && !/^20-MIN TEST/.test((tm.opt && tm.opt.label) || "");
/* the label an easy timer runs under, with the zone in it */
export function easyTimer(tm, zone) {
  if (!zone || !isEasyTimer(tm)) return tm;
  const range = zone[0] + "–" + zone[1] + " BPM", lab = (tm.opt && tm.opt.label) || "ZONE 2 — CONVERSATIONAL";
  const label = / · 65–75% OF PEAK$/.test(lab) ? lab.replace(/65–75% OF PEAK$/, range) : lab + " · " + range;
  return Object.assign({}, tm, { opt: Object.assign({}, tm.opt, { label }) });
}
export function zoneNote(avgHR, zone) {
  const a = num(avgHR); if (a == null || !zone) return null;
  if (a < zone[0]) return { in: false, low: true, s: "Under the zone — fine, but a touch more would build more base." };
  if (a > zone[1]) return { in: false, low: false, s: "Over the zone. Easy means easy: this one was stealing from the hard days." };
  return { in: true, s: "In the zone." };
}

/* ================================================================
   4 · ERG OUTPUT
   Per interval, per rep, per burst, per round — in whatever unit you
   chose in settings. The slots come from the session's own shape, so
   the same session compares across weeks.
   ================================================================ */
export const ERG_UNITS = [["w", "WATTS", "W"], ["m", "METRES", "m"], ["cal", "CALORIES", "cal"]];
export const ergUnitLabel = (u) => (ERG_UNITS.find((x) => x[0] === (u || "w")) || ERG_UNITS[0])[2];
export const ergUnitName = (u) => (ERG_UNITS.find((x) => x[0] === (u || "w")) || ERG_UNITS[0])[1];

const rep = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1));

/* the labels for one conditioning session's output fields */
export function ergSlots(kind, opt) {
  const o = opt || {};
  switch (kind) {
    case "vo2": return rep(o.short ? 3 : 4, (i) => "INT " + i);
    case "mod": return rep(4, (i) => "INT " + i);
    case "lac": return [].concat.apply([], rep(o.blocks || 2, (b) => rep(o.reps || 3, (i) => "B" + b + " R" + i)));
    case "lac2": return [].concat.apply([], rep(2, (b) => rep(6, (i) => "B" + b + " R" + i)));
    case "tempo": return rep(o.short ? 9 : 10, (i) => "MIN " + i);
    case "thr": return rep(2, (i) => "THR " + i);
    case "rz": return [].concat.apply([], rep(o.sets == null ? 2 : o.sets, (s) => rep(8, (i) => "S" + s + " B" + i)));
    case "rz1": case "rz3": return rep(8, (i) => "BURST " + i);
    case "erg": case "fp": case "sim": return rep(o.rounds || 6, (i) => "RD " + i);
    case "t20": return rep(4, (i) => "MIN " + (i * 5 - 4) + "–" + i * 5);
    case "easy": case "easy15": return ["TOTAL"];
    default: return ["TOTAL"];
  }
}

/* the shape of a conditioning session, from the week's prescription.
   The Fighter's 40-second repeats run two blocks of three; the camp's
   run one block of six. Same six fields, honestly labelled either way. */
export function ergShapeFor(engKey, camp) {
  const k = String(engKey || "");
  if (k === "lac") return { kind: "lac", opt: camp ? { blocks: 1, reps: 6 } : { blocks: 2, reps: 3 } };
  if (k === "rz") return { kind: "rz", opt: { sets: 2 } };
  if (k === "rz3" || k === "rz1") return { kind: "rz1", opt: {} };
  if (k === "erg") return { kind: "erg", opt: { rounds: 7 } };
  if (k === "fp") return { kind: "fp", opt: { rounds: 4 } };
  return { kind: k, opt: {} };
}

export const ergTotal = (vals) => { const ns = (vals || []).map(num).filter((x) => x != null); return ns.length ? ns.reduce((a, b) => a + b, 0) : null; };
export const ergMean = (vals) => { const ns = (vals || []).map(num).filter((x) => x != null); return ns.length ? r1(ergTotal(ns) / ns.length) : null; };

/* The fade, computed for you: round six against round one.
   Six rounds or more reads rounds 1 and 6; a shorter session reads
   round 1 against its last round. */
export function simFade(vals) {
  const v = vals || [];
  const first = num(v[0]); if (first == null || !first) return null;
  const lastIdx = v.length >= 6 ? 5 : (() => { for (let i = v.length - 1; i > 0; i--) if (num(v[i]) != null) return i; return -1; })();
  const last = num(v[lastIdx]); if (last == null) return null;
  return { rd1: first, rdLast: last, idx: lastIdx + 1, held: r1(last / first * 100), drop: r1((first - last) / first * 100) };
}

/* ================================================================
   5 · SLEEP, DAILY
   Hours slept and lights-out, every morning. The weekly check's two
   sleep averages are filled from them.
   ================================================================ */
const hhmm = (s) => { const m = String(s || "").trim().match(/^(\d{1,2})[:.]?(\d{2})$/); if (!m) return null;
  const h = Number(m[1]), mi = Number(m[2]); if (h > 23 || mi > 59) return null; return h * 60 + mi; };
const fromMins = (t) => { const h = Math.floor(t / 60) % 24, m = Math.round(t % 60); return (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m; };

/* Lights-out averages around the evening, so 23:40 and 00:20 average
   to midnight and not to noon. */
export function sleepWeek(morning, days) {
  const ds = days || [];
  const hrs = ds.map((d) => num((morning[d] || {}).sleep)).filter((x) => x != null);
  const lights = ds.map((d) => hhmm((morning[d] || {}).lights)).filter((x) => x != null)
    .map((t) => (t < 12 * 60 ? t + 24 * 60 : t));
  return {
    hours: hrs.length ? r1(avg(hrs)) : null, nights: hrs.length,
    lights: lights.length ? fromMins(avg(lights)) : null, lightsNights: lights.length,
  };
}

/* ================================================================
   6 · BAR SPEED
   The top set of the four bars, optional, in metres a second. The
   chart only compares speeds at the same load, because a speed at a
   different weight isn't the same measurement.
   ================================================================ */
export const BAR_SPEED_ITEMS = { squat: "squat", bench: "bench", tbdl: "tbdl", pushpress: "pp", c_squat: "cw_squat", c_tbdl: "cw_tbdl", c_bench: "cw_bench", c_pushpress: "cw_pp",
  /* Strength, Power and Physique's fast lifts, from the audit's week */
  s_tbjump: "tbjump", throw: "bthrow", s_lmpush: "lmpush",
  /* and the other programs': the camp's bench throw, and the landmine push
     press in Prep, the camp and Fighter */
  c_benchthrow: "bthrow", p_lmpush: "lmpush", c_lmpush: "lmpush", lmpush: "lmpush" };
export const BAR_SPEED_FAST = [["tbjump", "Trap Bar Jump"], ["bthrow", "Bench Throw"], ["lmpush", "Landmine Push Press"]];
export const BAR_SPEED_LIFTS = [["squat", "Back Squat"], ["bench", "Flat Bench"], ["tbdl", "Trap Bar Deadlift"], ["pp", "Push Press"]];
const WORK_OF = { cw_squat: "squat", cw_tbdl: "tbdl", cw_bench: "bench", cw_pp: "pp" };

/* a log key: m{macro}w{week}-{day}-{id}. The macro is the classic's
   macrocycle number, or a season's program: C the camp, P Prep, T and H
   the transition, B the week before a camp, S Strength, Power and
   Physique */
export const parseKey = (k) => { const m = String(k).match(/^m(C|P|T|H|B|S|\d+)w(\d+)-([a-z0-9]+)-(.+)$/); return m ? { macro: m[1], week: Number(m[2]), day: m[3], id: m[4] } : null; };
/* which weeks a PROGRESS view reads. `view` is the camp flag as it always
   was — true for the camp, false for the classic — or "prep" or "spp":
   the camp reads its own weeks (C), Prep its own (P), Strength, Power and
   Physique its own (S), the classic its numbered macrocycles */
export const scopeOf = (view) => (view === true || view === "camp" ? "camp" : view === "prep" ? "prep" : view === "spp" ? "spp" : "fighter");
export const inScope = (view, macro) => { const s = scopeOf(view); return s === "camp" ? macro === "C" : s === "prep" ? macro === "P" : s === "spp" ? macro === "S" : /^\d+$/.test(String(macro)); };
/* a week's label on a chart: w{week} in a camp, Prep or Strength, Power
   and Physique, m{macro}w{week} in the classic */
export const weekLabel = (macro, week) => (macro === "C" || macro === "P" || macro === "S" ? "w" : "m" + macro + "w") + week;

/* every bar speed on file, per lift, newest last: the top set's (bs), or
   — in Prep and the camp — the first work set's, the mean of its two
   fastest reps (v1), at that set's own load */
export function barSpeeds(log, camp) {
  const out = {};
  Object.keys(log || {}).forEach((k) => {
    const e = log[k]; if (!e) return;
    /* read as the bar-speed box reads it: 61 is 0.61, and a number no bar moves at isn't charted */
    const first = readSpeed(e.bs) == null && readSpeed(e.v1) != null;
    const speed = first ? readSpeed(e.v1) : readSpeed(e.bs); if (speed == null) return;
    const p = parseKey(k); if (!p) return;
    if (!inScope(camp, p.macro)) return;
    const lift0 = BAR_SPEED_ITEMS[p.id]; if (!lift0) return;
    const lift = WORK_OF[lift0] || lift0;
    let load = null;
    if (first) { const s0 = (e.sets || [])[0]; load = s0 && num(s0.w) != null ? num(s0.w) : null; }
    else (e.sets || []).forEach((s) => { if (s.ok && num(s.w) != null) load = load == null ? num(s.w) : Math.max(load, num(s.w)); });
    (out[lift] = out[lift] || []).push({ macro: p.macro, week: p.week, label: weekLabel(p.macro, p.week), load, speed });
  });
  Object.keys(out).forEach((l) => out[l].sort((a, b) => (a.macro === b.macro ? a.week - b.week : String(a.macro) < String(b.macro) ? -1 : 1)));
  return out;
}

/* the same-load series: the load with the most speeds on it wins */
export function sameLoadSeries(rows) {
  const by = {};
  (rows || []).forEach((r) => { if (r.load == null) return; (by[r.load] = by[r.load] || []).push(r); });
  const loads = Object.keys(by).sort((a, b) => by[b].length - by[a].length || Number(b) - Number(a));
  if (!loads.length) return null;
  return { load: Number(loads[0]), rows: by[loads[0]] };
}

/* ================================================================
   7 · PHOTOS
   Stored on the phone, in the app, as base64 — and carried in the
   backup with everything else.
   ================================================================ */
export const PHOTO_VIEWS = [["front", "FRONT"], ["side", "SIDE"], ["back", "BACK"]];
export const PHOTO_WEEKS = [1, 5, 9, 13];
export const CAMP_PHOTO_WEEKS = [1, 5, 9];
export const photoWeeks = (camp) => (camp ? CAMP_PHOTO_WEEKS : PHOTO_WEEKS);
export const isPhotoDay = (camp, week, day) => day === "sun" && photoWeeks(camp).indexOf(week) >= 0;
export const PHOTO_NOTE = "The photos never leave the phone: they are stored inside the app, not in your camera roll and not on anything of anyone else's. They travel in the backup with everything else, written into it as base64 — which is why a backup with photos in it is a large file.";

/* ================================================================
   8 · THE FUEL APP'S EXPORT
   Bodyweight and waist come from the fuel app if its export has been
   imported; otherwise they are typed here. The parser is deliberately
   forgiving about the shape it is handed.
   ================================================================ */
const pick = (o, names) => { for (let i = 0; i < names.length; i++) { const v = num(o[names[i]]); if (v != null) return v; } return null; };
const pickDate = (o) => { const k = ["d", "date", "day", "when", "logged", "timestamp"].find((x) => o[x]); if (!k) return null;
  const s = String(o[k]); const m = s.match(/\d{4}-\d{2}-\d{2}/); if (m) return m[0];
  const t = Date.parse(s); return isNaN(t) ? null : new Date(t).toISOString().slice(0, 10); };

export function parseFuelExport(text) {
  let d; try { d = typeof text === "string" ? JSON.parse(text) : text; } catch (e) { return null; }
  if (!d || typeof d !== "object") return null;
  const pools = [];
  const walk = (x, depth) => { if (!x || depth > 4) return;
    if (Array.isArray(x)) { if (x.length && typeof x[0] === "object") pools.push(x); return; }
    if (typeof x === "object") Object.keys(x).forEach((k) => walk(x[k], depth + 1)); };
  walk(d, 0);
  const rows = [];
  pools.forEach((arr) => arr.forEach((o) => {
    if (!o || typeof o !== "object") return;
    const bw = pick(o, ["bw", "weight", "bodyweight", "bodyWeight", "kg", "weightKg"]);
    const waist = pick(o, ["waist", "waistCm", "wa"]);
    if (bw == null && waist == null) return;
    const date = pickDate(o); if (!date) return;
    rows.push({ d: date, bw, waist });
  }));
  if (!rows.length) return null;
  const by = {};
  rows.forEach((r) => { const cur = by[r.d] || { d: r.d }; if (r.bw != null) cur.bw = r.bw; if (r.waist != null) cur.waist = r.waist; by[r.d] = cur; });
  const entries = Object.keys(by).sort().map((k) => by[k]);
  return { importedAt: new Date().toISOString().slice(0, 10), entries };
}

/* bodyweight and waist: the fuel app first, then whatever was typed here */
export function bodyNow(fuel, body) {
  const fe = ((fuel || {}).entries || []).slice();
  const rows = fe.map((e) => ({ d: e.d, bw: num(e.bw), waist: num(e.waist), src: "fuel" }))
    .concat((body || []).map((e) => ({ d: e.d, bw: num(e.bw), waist: num(e.wa), src: "here" })))
    .filter((r) => r.bw != null || r.waist != null)
    .sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  const last = (f) => { for (let i = rows.length - 1; i >= 0; i--) if (rows[i][f] != null) return rows[i]; return null; };
  const prev = (f, notD) => { for (let i = rows.length - 1; i >= 0; i--) if (rows[i][f] != null && rows[i].d !== notD) return rows[i]; return null; };
  const bwL = last("bw"), waL = last("waist");
  return {
    rows,
    bw: bwL ? { v: bwL.bw, d: bwL.d, src: bwL.src, prev: (prev("bw", bwL.d) || {}).bw } : null,
    waist: waL ? { v: waL.waist, d: waL.d, src: waL.src, prev: (prev("waist", waL.d) || {}).waist } : null,
    fromFuel: !!fe.length,
  };
}

/* ================================================================
   9 · THE DASHBOARD
   Seven numbers, each with the way it is moving and the day it was
   last written down. In camp, the camp's target sits beside it.
   ================================================================ */
export const CAMP_TARGET = {
  fade: "5–8 points better than Prep's last read",
  t20: "held from Prep's last test",
  burst: "the decrement down a further quarter",
  recovery: "up 5 beats on week 1",
  rhr: "down 4–8 beats",
  hrv: "up on week 1",
  body: "weight held, waist down",
};

/* the dashboard's ids, by view — each program logs its own — and the
   settles the recovery heart rate is read off */
export const DASH_IDS = {
  camp: { rd1: "c_fs_rd1", rd6: "c_fs_rd6", t20: "c_bike20", t20Day: "sun", b1: "c_burst1", b10: "c_burst10" },
  prep: { rd1: "c_fs_rd1", rd6: "c_fs_rd6", t20: "bike20", t20Day: null, b1: "p_burst1", b10: "p_burst10" },
  fighter: { rd1: "fs_rd1", rd6: "fs_rd6", t20: "bike20", t20Day: "sun", b1: "c_burst1", b10: "c_burst10" },
  /* Strength, Power and Physique runs no rounds, no 20-minute test and no
     bursts: its own numbers are the 4 × 4, the broad jump and the tape */
  spp: { rd1: null, rd6: null, t20: null, t20Day: null, b1: null, b10: null, e44: "s_44", bj: "s_bj", arm: "s_arm", sh: "s_sh",
    /* the audit's numbers: the throw for distance, the push press speed and the arms-only test */
    rt: "s_rthrow", pps: "s_ppspeed", arm3: "s_arm3" },
};
export const SETTLE_IDS = ["settle", "settle2", "c_settle1", "c_settle2"];

/* ================================================================
   THE WEIGHTS YOU LIFT — Strength, Power and Physique keeps every
   lift's sets, so a card can show last time's and NUMBERS can chart
   them. A set counts once it's done with a weight on it.
   ================================================================ */
const DAY_ORDER = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const setsDone = (e) => ((e && e.sets) || []).filter((x) => x && x.ok && num(x.w) != null);
/* one lift's last session before a day: the latest entry with a weight
   on a done set. `dateOf(p)` gives a parsed key's date, for an entry
   that doesn't carry its own. */
export function lastSession(log, id, before, dateOf) {
  let best = null, light = null;
  Object.keys(log || {}).forEach((k) => {
    const p = parseKey(k); if (!p || p.id !== id) return;
    const e = log[k], done = setsDone(e); if (!done.length) return;
    const d = e.d || (dateOf ? dateOf(p) : null); if (!d || d >= before) return;
    const s = { d, sets: done.map((x) => ({ w: num(x.w), r: x.r })) };
    /* a comeback week's sets (cb) and a yellow or red morning's (ez) are light on purpose: they stand in only when there's nothing else */
    if (e.cb || e.ez) { if (!light || d > light.d) light = Object.assign(s, { cb: 1 }); return; }
    if (!best || d > best.d) best = s;
  });
  return best || light;
}
/* (brief 65) THE BEST SET. A set's worth is the weight it would carry for
   one rep, by Epley's sum: weight × (1 + reps ÷ 30). A set with added
   weight (weighted chin-ups, dips) counts the body's weight with it; a set
   with no weight counts its reps, or its seconds. bestSet is the best of
   every set logged before a day, the first to reach it kept on a tie. */
export const setScore = (w, r, md, bw) => { const R = num(r); if (!(R > 0)) return null;
  if (md === "bw") return R;
  const W = num(w); if (W == null) return null;
  const load = md === "add" ? W + (num(bw) || 0) : W;
  return load * (1 + R / 30); };
export function bestSet(log, id, before, dateOf, md, bw) {
  let best = null;
  Object.keys(log || {}).forEach((k) => {
    const p = parseKey(k); if (!p || p.id !== id) return;
    const e = log[k]; const d = e && (e.d || (dateOf ? dateOf(p) : null)); if (!d || d >= before) return;
    ((e && e.sets) || []).forEach((x) => { if (!x || !x.ok) return; const s = setScore(x.w, x.r, md, bw); if (s == null) return;
      if (!best || s > best.score + 1e-9 || (Math.abs(s - best.score) <= 1e-9 && d < best.d)) best = { d, w: md === "bw" ? null : num(x.w), r: num(x.r), score: s }; });
  });
  return best;
}
/* A LIGHTER MORNING'S WEIGHT, for a lift the app doesn't work out from a working max: last time's, at the share the morning
   allows, on the steps the gym has (step), counting the body's weight when the weight hangs off it (body). When the nearest step
   is last time's own weight, one step comes off — unless that step is more than 15% of the lift, when the weight stays and the
   card asks for one more rep left instead. */
export function easedKg(kg, share, step, body) {
  const W = num(kg), B = num(body) || 0, s = num(step) || 2.5; if (W == null || !(share < 1)) return W;
  const want = (W + B) * share - B; if (want <= 0) return 0;
  let x = Math.round(want / s) * s; if (x >= W) x = s / (W + B) <= 0.15 ? W - s : W;
  return Math.max(0, Math.round(x * 100) / 100);
}
/* the top of a rep range: "10–12" → 12; a fixed count has none */
export const rangeTop = (reps) => { const m = String(reps == null ? "" : reps).match(/^\s*\d+\s*[–-]\s*(\d+)/); return m ? Number(m[1]) : null; };
/* every set at the top of its range last time, and at least as many
   sets as today's: the smallest step goes on */
export const topOfRange = (sess, reps, n) => { const t = rangeTop(reps); if (!t || !sess || sess.sets.length < (n || 1)) return false;
  return sess.sets.every((x) => num(x.r) != null && num(x.r) >= t); };
/* SET BY SET (brief 45). On the size work that asks for one or two reps
   left — "one or two left", or "the heaviest that leaves two in you" — the
   set just logged decides the next one's weight, so every set lands in
   the same place:
   - under the bottom of its reps: too heavy — the smallest step off;
   - at the top of a range: if more than two were left, too light — the
     smallest step on (a fixed count has no top: nothing).
   Nothing once the weight's been changed since that set (w0n: the sets
   logged when the box last changed), nothing after the last set, and the
   main lifts, the tendon work and the drop sets never: they keep their
   own rules. */
export const SET_BY_SET = /one or two left|leaves two in you/;
export const repFloor = (reps) => { const m = String(reps == null ? "" : reps).match(/^\s*(\d+)/); return m ? Number(m[1]) : null; };
export function setNudge(rows, reps, n, w0n) {
  const ok = (rows || []).map((r) => !!(r && r.ok));
  const done = ok.filter(Boolean).length;
  let open = false; for (let i = 0; i < (n || 0); i++) if (!ok[i]) open = true;
  if (!done || !open || (w0n != null && Number(w0n) >= done)) return null;
  const i = ok.lastIndexOf(true), r = num(rows[i].r), lo = repFloor(reps), hi = rangeTop(reps);
  if (r == null || lo == null) return null;
  if (r < lo) return { kind: "down", set: i + 1 };
  if (hi != null && r >= hi) return { kind: "up", set: i + 1 };
  return null;
}
/* every lift with a weight on it, in a view's weeks: its heaviest set,
   session by session, oldest first */
export function liftHistory(log, view) {
  const by = {};
  Object.keys(log || {}).forEach((k) => {
    const p = parseKey(k); if (!p || !inScope(view, p.macro)) return;
    const e = log[k], done = setsDone(e); if (!done.length) return;
    const top = Math.max(...done.map((x) => num(x.w)));
    const L = by[p.id] || (by[p.id] = { id: p.id, n: null, rows: [] });
    L.rows.push({ week: p.week, day: p.day, v: top, label: weekLabel(p.macro, p.week) + " " + p.day });
    if (e.n) L.n = e.n;
  });
  return Object.keys(by).map((id) => Object.assign(by[id], { rows: by[id].rows.sort((a, b) => a.week - b.week || DAY_ORDER.indexOf(a.day) - DAY_ORDER.indexOf(b.day)) }));
}

/* the log entries for one id, oldest first */
export function series(log, id, camp, day) {
  const out = [];
  Object.keys(log || {}).forEach((k) => {
    const p = parseKey(k); if (!p || p.id !== id) return;
    if (!inScope(camp, p.macro)) return;
    if (day && p.day !== day) return;
    const v = num((log[k] || {}).w); if (v == null) return;
    out.push({ macro: p.macro, week: p.week, day: p.day, label: weekLabel(p.macro, p.week), v });
  });
  return out.sort((a, b) => (String(a.macro) === String(b.macro) ? a.week - b.week : String(a.macro) < String(b.macro) ? -1 : 1));
}

/* the same, for a number logged in more than one box: the mean of the
   boxes filled in — the push press speed's two arms */
export function seriesMean(log, id, camp, keys) {
  const out = [];
  Object.keys(log || {}).forEach((k) => {
    const p = parseKey(k); if (!p || p.id !== id) return;
    if (!inScope(camp, p.macro)) return;
    const xs = keys.map((f) => num((log[k] || {})[f])).filter((x) => x != null); if (!xs.length) return;
    out.push({ macro: p.macro, week: p.week, day: p.day, label: weekLabel(p.macro, p.week), v: Math.round(xs.reduce((a, b) => a + b, 0) / xs.length * 100) / 100 });
  });
  return out.sort((a, b) => (String(a.macro) === String(b.macro) ? a.week - b.week : String(a.macro) < String(b.macro) ? -1 : 1));
}

/* an interval session's totals, oldest first: the one number logged at
   the end, by the session's own kind, so a 3 × 4 is only read against
   another 3 × 4 */
export function ergSeries(log, id, view, kind) {
  const out = [];
  Object.keys(log || {}).forEach((k) => {
    const p = parseKey(k); if (!p || p.id !== id + "_erg" || !inScope(view, p.macro)) return;
    const e = log[k] || {}; if (kind && e.kind && e.kind !== kind) return;
    const v = ergTotal(e.v || []); if (v == null) return;
    const hr = num((log["m" + p.macro + "w" + p.week + "-" + p.day + "-" + id] || {}).hr);
    out.push({ macro: p.macro, week: p.week, day: p.day, label: weekLabel(p.macro, p.week), v, hr });
  });
  return out.sort((a, b) => a.week - b.week);
}

/* the same, for a value the app computes rather than one you type */
export function pairSeries(log, idA, idB, camp, day, f) {
  const a = {}, b = {};
  series(log, idA, camp, day).forEach((r) => { a[r.label] = r; });
  series(log, idB, camp, day).forEach((r) => { b[r.label] = r; });
  return Object.keys(a).filter((k) => b[k]).map((k) => Object.assign({}, a[k], { v: f(a[k].v, b[k].v) }))
    .filter((r) => r.v != null)
    .sort((x, y) => x.week - y.week);
}

/* the same, off the two whole entries: for a value logged in more than
   one box, as the Sunday rounds' SkiErg and bike */
export function pairEntries(log, idA, idB, camp, day, f) {
  const a = {}, b = {};
  Object.keys(log || {}).forEach((k) => {
    const p = parseKey(k); if (!p || (p.id !== idA && p.id !== idB)) return;
    if (!inScope(camp, p.macro)) return;
    if (day && p.day !== day) return;
    (p.id === idA ? a : b)[weekLabel(p.macro, p.week)] = { macro: p.macro, week: p.week, day: p.day, e: log[k] };
  });
  return Object.keys(a).filter((k) => b[k]).map((k) => ({ macro: a[k].macro, week: a[k].week, day: a[k].day, label: k, v: f(a[k].e, b[k].e) }))
    .filter((r) => r.v != null)
    .sort((x, y) => x.week - y.week);
}

/* the direction of travel: the last number against the one before it */
export function trend(rows, dir) {
  const r = (rows || []).filter((x) => x && x.v != null);
  if (!r.length) return { v: null, arrow: "", good: null, last: null, prev: null, delta: null };
  const last = r[r.length - 1], prev = r.length > 1 ? r[r.length - 2] : null;
  const delta = prev ? last.v - prev.v : null;
  const flat = delta == null || Math.abs(delta) < 1e-9;
  return {
    v: last.v, last, prev, delta,
    arrow: flat ? "→" : delta > 0 ? "↑" : "↓",
    good: flat || delta == null ? null : dir === "down" ? delta < 0 : delta > 0,
  };
}

/* ================================================================
   THE STRAP EXIT — the transition runs on until the strap says you're
   back: resting heart rate within 3 beats of baseline and HRV within 10%
   of its average, three mornings running. A week with no numbers in it
   can't hold the transition open.
   ================================================================ */
export function strapBackBy(morning, st, isoDay) {
  const m = morning || {};
  const ds = Object.keys(m).filter((d) => d <= isoDay && d > addDaysIso(isoDay, -7) && ((!hasSensorMorningField(m[d],'rhr')&&num(m[d].rhr)!=null)||(!hasSensorMorningField(m[d],'hrv')&&num(m[d].hrv)!=null))).sort();
  if (!ds.length) return true;
  const b = baseline(m, st);
  const ok = (d) => { const rhr = hasSensorMorningField(m[d],'rhr')?null:num(m[d].rhr), hrv = hasSensorMorningField(m[d],'hrv')?null:num(m[d].hrv), avgH = rolling7(m, "hrv", d).avg;
    return rhr != null && b.rhr != null && Math.abs(rhr - b.rhr) <= 3 && hrv != null && avgH != null && Math.abs(hrv - avgH) <= avgH * 0.1; };
  let run = 0;
  for (let i = 0; i < ds.length; i++) {
    if (!ok(ds[i])) { run = 0; continue; }
    run = run > 0 && addDaysIso(ds[i - 1], 1) === ds[i] ? run + 1 : 1;
    if (run >= 3) return true;
  }
  return false;
}
function addDaysIso(s, n) { const p = String(s).split("-").map(Number); const d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)); return d.toISOString().slice(0, 10); }

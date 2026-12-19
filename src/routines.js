import homeMd from "../home-routines.md?raw";
import { levelLine, movePhase, pushEffort } from "./move.js";

/* ================================================================
   THE HOME ROUTINES — home-routines.md, card by card

   Every card the morning and the evening routines show is read here
   from the document itself: the name, HOLD or REPS, the amount and the
   card's own words. Nothing is written in the app. A card is
   { no, n, kind: "hold" | "reps", secs, amt, words, halfway }:
   a HOLD card has `secs` and a clock; a REPS card has `amt` ("8 EACH
   SIDE") and none.
   ================================================================ */

const SEC = (t) => { const m = String(t).match(/^(\d+):(\d\d)/); if (m) return Number(m[1]) * 60 + Number(m[2]);
  const s = String(t).match(/^(\d+)\s*s\b/); return s ? Number(s[1]) : null; };

/* "HOLD 70 s", "HOLD 3:00 (practice time)", "REPS 8 EACH SIDE" */
function dose(t) {
  const h = String(t).match(/^HOLD\s+(.+)$/);
  if (h) return { kind: "hold", secs: SEC(h[1].trim()), amt: h[1].trim() };
  const r = String(t).match(/^REPS\s+(.+)$/);
  if (r) return { kind: "reps", secs: null, amt: r[1].trim() };
  return null;
}

/* the document split at its "## " headings */
function sections(md) {
  const out = {}; let cur = null;
  String(md || "").split(/\r?\n/).forEach((line) => {
    const h = line.match(/^##\s+(.+)$/);
    if (h) { cur = h[1].trim(); out[cur] = []; return; }
    if (cur) out[cur].push(line);
  });
  return out;
}
const sectionOf = (S, start) => { const k = Object.keys(S).find((x) => x.indexOf(start) === 0); return k ? S[k] : []; };

/* "**4 · OPEN BOOK — RIGHT ARM** · HOLD 70 s", then the words on the next line */
function numberedCards(lines) {
  const out = []; let part = "";
  lines.forEach((line, i) => {
    const p = line.match(/^###\s+(.+)$/); if (p) { part = p[1].trim(); return; }
    const m = line.match(/^\*\*(\d+)\s*·\s*(.+?)\*\*\s*·\s*(.+)$/); if (!m) return;
    let words = ""; for (let j = i + 1; j < lines.length; j++) { if (lines[j].trim()) { words = lines[j].trim(); break; } }
    out.push(Object.assign({ no: Number(m[1]), n: m[2].trim(), part, words }, dose(m[3].trim())));
  });
  return out;
}

const halfwayIn = (w) => /\bat halfway\b/i.test(w);
const card = (c) => Object.assign({}, c, { halfway: c.kind === "hold" && halfwayIn(c.words) });
/* "without the press": the card's words up to its "At halfway" */
const noPress = (w) => w.replace(/\s*At halfway\b[\s\S]*$/, "").trim();

const S = sections(homeMd);

/* ---------------- THE MORNING ---------------- */
const morningLines = sectionOf(S, "THE MORNING");
function morning() {
  let sighs = null, five = null;
  morningLines.forEach((line, i) => {
    const m = line.match(/^\*\*(.+?)\*\*\s*·\s*(.+)$/); if (!m) return;
    let words = ""; for (let j = i + 1; j < morningLines.length; j++) { if (morningLines[j].trim()) { words = morningLines[j].trim(); break; } }
    if (/SIGHS/.test(m[1])) sighs = { n: m[1].trim(), amt: m[2].trim(), words };
    if (/MORNING FIVE/.test(m[1])) five = { n: m[1].trim(), amt: m[2].trim(), words, rows: [] };
  });
  morningLines.forEach((line) => {
    const r = line.match(/^\d+\.\s+\*\*(.+?)\*\*\s*[—-]\s*(.+)$/);
    if (r && five) five.rows.push({ id: "m5_" + r[1].trim().toLowerCase().replace(/[^a-z]+/g, ""), n: r[1].trim(), text: r[2].trim() });
  });
  return { sighs, five };
}
const MORNING = morning();
export const SIGHS = MORNING.sighs;
export const MORNING_FIVE = MORNING.five;

/* ---------------- RANGE ---------------- */
export const RANGE_CARDS = numberedCards(sectionOf(S, "RANGE · ")).map(card);
const rangeCard = (no) => RANGE_CARDS.find((c) => c.no === no);

/* the fight week and the Keep: "1. **NAME** · HOLD 45 s (card 3)" or
   "· HOLD 35 s — as card 4, without the press." */
function listed(lines) {
  const out = [];
  lines.forEach((line) => {
    const m = line.match(/^(\d+)\.\s+\*\*(.+?)\*\*\s*·\s*((?:HOLD|REPS)\s+[^(—]+?)\s*(?:\(card\s+(\d+)\)|—\s*as card\s+(\d+)(,\s*without the press)?\.?)\s*$/);
    if (!m) return;
    const src = rangeCard(Number(m[4] || m[5]));
    const words = src ? (m[6] ? noPress(src.words) : src.words) : "";
    out.push(card(Object.assign({ no: Number(m[1]), n: m[2].trim(), from: src ? src.no : null, words }, dose(m[3].trim()))));
  });
  return out;
}
export const FIGHT_WEEK_CARDS = listed(sectionOf(S, "RANGE — FIGHT WEEK"));
export const KEEP_CARDS = listed(sectionOf(S, "THE KEEP"));

/* ---------------- THE MOVEMENT SESSION ---------------- */
/* "As RANGE card 24." is that card's words */
export const MOVE_CARDS = numberedCards(sectionOf(S, "THE MOVEMENT SESSION")).map((c) => {
  const as = c.words.match(/^As RANGE card (\d+)\.?$/);
  const src = as ? rangeCard(Number(as[1])) : null;
  return card(src ? Object.assign({}, c, { words: src.words, from: src.no }) : c);
});

/* ---------------- OPTIMAL FIGHTER · MOVE ----------------
   RANGE FOR MOVE: RANGE re-aimed, the five evenings Sessions A and B
   don't take. Session A on Wednesday evening, Session B on Sunday's. A
   card whose move has levels shows the level you're on; in OWN (week 9
   on) the pigeon is two minutes with a push-and-relax at halfway. */
const asRange = (c) => { const as = c.words.match(/^As RANGE card (\d+)\.?$/);
  const src = as ? rangeCard(Number(as[1])) : null; return card(src ? Object.assign({}, c, { words: src.words, from: src.no }) : c); };
export const MOVE_RANGE_CARDS = numberedCards(sectionOf(S, "RANGE FOR MOVE")).map(card);
export const SESSION_A_CARDS = numberedCards(sectionOf(S, "SESSION A")).map(asRange);
export const SESSION_B_CARDS = numberedCards(sectionOf(S, "SESSION B")).map(asRange);
/* the cards whose moves have levels, by name */
const LV_BY_NAME = [[/CURL-UP/, "mv_curlup"], [/^SIDE BRIDGE/, "mv_bridge"], [/^FLOOR TO STANDING/, "mv_floor"], [/^ONE-LEG BALANCE/, "mv_balance"],
  [/^REVERSE NORDIC/, "mv_rnordic"], [/^DEEP SQUAT$/, "mv_squat"], [/^90\/90 TO KNEELING/, "mv_kneel"], [/^STRAIGHT-LEG LIFT-OFFS/, "mv_slr"], [/^SEATED HIP MARCH$/, "mv_slr"],
  [/^TURN-OUT LIFTS/, "mv_turnout"], [/^LOADED KNEE TO WALL/, "mv_ktw"], [/^SINGLE-LEG CALF RAISE/, "mv_scalf"],
  /* the primal ladders (primal.js): the level is the move */
  [/^THE BEAR LINE$/, "pm_bear"], [/^THE CRAB LINE$/, "pm_crab"], [/^THE SQUAT LINE$/, "pm_squat"], [/^THE LONG LINE$/, "pm_long"],
  [/^THE APE LINE$/, "pm_ape"], [/^THE SWITCHES$/, "pm_switch"], [/^THE ROLLS$/, "pm_roll"], [/^THE FLOW$/, "pm_flow"],
  /* the hip pair at home (tendons.js): the gym cards' levels */
  [/^COPENHAGEN LIFTS$/, "mv_copen"], [/^STAR SIDE PLANK$/, "mv_star"]];
export const levelIdOf = (name) => { const hit = LV_BY_NAME.find((x) => x[0].test(name)); return hit ? hit[1] : null; };
/* THE UPPER PUSHES: the shoulder and the wrist, Tuesday and Thursday
   evenings before RANGE, and in Session B in the turn-out lifts' place,
   from the tendon work's week 1. Each card says how hard: 8 out of 10 in
   the first two weeks, half effort on a red day, then as hard as you can. */
export const UPPER_PUSH_CARDS = numberedCards(sectionOf(S, "THE UPPER PUSHES")).map(card);
export const upperPushCards = (tw, red, o) => UPPER_PUSH_CARDS.map((c) => Object.assign({}, c, { level: pushEffort(tw, Object.assign({ red }, o || {})).replace("a red morning", "a red day").toUpperCase() }));
const OWN_PIGEON = " At halfway: press your front shin into the floor for 5 seconds, relax, and fold further.";
/* RANGE FOR MOVE: its one-leg balance cards show your balance level */
export const moveRangeCards = (lv) => MOVE_RANGE_CARDS.map((c) => (/^ONE-LEG BALANCE/.test(c.n) ? Object.assign({}, c, { level: levelLine(lv, "mv_balance"), lv: "mv_balance" }) : c));
export const sessionCards = (which, mw, lv, tw, red) => [].concat(...(which === "A" ? SESSION_A_CARDS : SESSION_B_CARDS).map((c) => {
  if (tw && /^TURN-OUT LIFTS/.test(c.n)) return upperPushCards(tw, red);
  const id = levelIdOf(c.n);
  let x = id ? Object.assign({}, c, { level: levelLine(lv, id), lv: id }) : c;
  if (/^PIGEON/.test(c.n) && movePhase(mw) === "own") x = Object.assign({}, x, { secs: 120, amt: "2:00", words: c.words + OWN_PIGEON, halfway: true });
  return [x]; }));

/* ---------------- PRIMAL MOVEMENT · from Monday 14 December ----------------
   (primal.js) PRIMAL PRACTICE and the re-aimed RANGE on the five evenings
   RANGE FOR MOVE had; PRIMAL FLOW A on Wednesday evening in Session A's
   place, PRIMAL FLOW B on Sunday's in Session B's. A card that is one of
   the primal ladders, or a move with levels, shows the level you're on;
   in OWN (week 9 on) the pigeon is two minutes with a push-and-relax at
   halfway, as it was in Session A. */
export const PRIMAL_PRACTICE_CARDS = numberedCards(sectionOf(S, "PRIMAL PRACTICE")).map(card);
export const PRIMAL_RANGE_CARDS = numberedCards(sectionOf(S, "RANGE FROM 14 DECEMBER")).map(card);
export const PRIMAL_A_CARDS = numberedCards(sectionOf(S, "PRIMAL FLOW A")).map(card);
export const PRIMAL_B_CARDS = numberedCards(sectionOf(S, "PRIMAL FLOW B")).map(card);
const withLevel = (lv) => (c) => { const id = levelIdOf(c.n); return id ? Object.assign({}, c, { level: levelLine(lv, id), lv: id }) : c; };
/* which: "practice", "range", "A" or "B" */
export const primalCards = (which, mw, lv) => (which === "practice" ? PRIMAL_PRACTICE_CARDS : which === "range" ? PRIMAL_RANGE_CARDS : which === "A" ? PRIMAL_A_CARDS : PRIMAL_B_CARDS)
  .map(withLevel(lv)).map((c) => (/^PIGEON/.test(c.n) && movePhase(mw) === "own" ? Object.assign({}, c, { secs: 120, amt: "2:00", words: c.words + OWN_PIGEON, halfway: true }) : c));

/* ---------------- THE HOME PUSHES · from Monday 14 December ----------------
   (tendons.js) every area's third tendon session of the week, at home:
   the shoulder, the calf and knee, the ankle, the forearm — each card says
   how hard, as the upper pushes' did — and the hip pair, the gym's two
   cards on a chair or the sofa, each showing the level you're on. */
export const HOME_PUSH_CARDS = {
  shoulder: numberedCards(sectionOf(S, "THE HOME PUSHES — SHOULDER")).map(card),
  leg: numberedCards(sectionOf(S, "THE HOME PUSHES — CALF AND KNEE")).map(card),
  ankle: numberedCards(sectionOf(S, "THE HOME PUSHES — ANKLE")).map(card),
  forearm: numberedCards(sectionOf(S, "THE HOME PUSHES — FOREARM")).map(card),
  hip: numberedCards(sectionOf(S, "THE HIP PAIR AT HOME")).map(card),
};
export const HOME_PUSH_NAMES = { shoulder: "The home pushes · shoulders", leg: "The home pushes · calves and knees", ankle: "The home pushes · ankles", forearm: "The home pushes · forearms",
  hip: "The hip pair at home" };
export const homePushCards = (area, effort) => (HOME_PUSH_CARDS[area] || []).map((c) => Object.assign({}, c, { level: String(effort || "").toUpperCase() }));
/* the hip pair at home goes by level, not by effort */
export const homeHipCards = (lv) => HOME_PUSH_CARDS.hip.map(withLevel(lv));

/* ---------------- THE SKILL BLOCK ---------------- */
export const SKILL_CARDS = numberedCards(sectionOf(S, "THE SKILL BLOCK")).map(card);
/* the handstand card carries the level's instruction under its words */
export const skillCards = (hs) => SKILL_CARDS.map((c) => (/HANDSTAND/.test(c.n) && hs
  ? Object.assign({}, c, { level: "LEVEL " + hs.l + (hs.what ? " — " + hs.what : "") }) : c));

/* the amounts in the section headings: "about 20 minutes", "5 minutes" */
const minsOf = (start) => { const k = Object.keys(S).find((x) => x.indexOf(start) === 0); const m = k ? k.match(/(\d+)\s*minutes/) : null; return m ? Number(m[1]) : null; };
export const ROUTINE_MINS = { range: minsOf("RANGE · "), fight: minsOf("RANGE — FIGHT WEEK"), keep: minsOf("THE KEEP"), move: minsOf("THE MOVEMENT SESSION"), skill: minsOf("THE SKILL BLOCK"),
  moveRange: minsOf("RANGE FOR MOVE"), sessA: minsOf("SESSION A"), sessB: minsOf("SESSION B"), upper: minsOf("THE UPPER PUSHES"),
  /* primal movement and the home pushes, from 14 December */
  primal: minsOf("PRIMAL PRACTICE"), primalRange: minsOf("RANGE FROM 14 DECEMBER"), flowA: minsOf("PRIMAL FLOW A"), flowB: minsOf("PRIMAL FLOW B"),
  push: { shoulder: minsOf("THE HOME PUSHES — SHOULDER"), leg: minsOf("THE HOME PUSHES — CALF AND KNEE"), ankle: minsOf("THE HOME PUSHES — ANKLE"), forearm: minsOf("THE HOME PUSHES — FOREARM"), hip: minsOf("THE HIP PAIR AT HOME") },
  /* Session B with the upper pushes in the turn-out lifts' place: "35 minutes with the upper pushes" */
  sessBPush: (() => { const k = Object.keys(S).find((x) => x.indexOf("SESSION B") === 0); const m = k ? k.match(/(\d+)\s*minutes with the upper pushes/) : null; return m ? Number(m[1]) : null; })() };

/* the line under a card's words: HOLD with a clock, or the reps */
export const doseLine = (c) => (c.kind === "hold" ? "HOLD" : "REPS " + c.amt);

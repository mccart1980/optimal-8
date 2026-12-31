/* THE EXERCISE CARD'S WORDS, MADE EASY TO READ MID-SET (brief 62)

   presParts — the prescription line ("4 × 6 · 105 kg · Rest 3:00") cut
   into its pieces, so the card can show the numbers as big tiles. Joined
   back with " · ", the pieces are the line, word for word.
   cuesOf — Show me's line cut into up to three cues, one per line.
   foldAt — where a long instruction used to fold behind MORE (brief 62;
   the card shows every word since brief 71).
   wordParts — (brief 71) a long instruction in short paragraphs: a new
   one at each "Label:" sentence (Set up:, The move:, Weight:…) or once a
   paragraph runs long. Joined back, the parts are the text, word for word.
   weightOff / weightAsk — a typed weight far from last time's, or from
   today's, is asked about once; it never stops the set being logged. */

export const PRES_SEP = " · ";

/* a piece in capitals is how to lift it: SLOW LOWERING, FAST, PINS SET */
const HOW = (s) => s.length <= 24 && /[A-Z]{2}/.test(s) && s === s.toUpperCase();
/* the rest, as a time: "Rest 3:00", "Rest 90 s", "Rest 2 min" */
const REST = /^Rest (\d+:\d\d|\d+ s|\d+ min)$/;
/* a number to read at a glance: "4 × 6", "105 kg", "3 × 30 m", "2 sets" */
const TILE = (s) => s.length <= 18 && /^\+?\d/.test(s);

export function presParts(pres) {
  const segs = String(pres == null ? "" : pres).split(PRES_SEP);
  let restSeen = false;
  return segs.map((t) => {
    const s = t.trim();
    if (HOW(s)) return { t, kind: "how" };
    /* after the rest, the pieces are what goes with it: words, not tiles */
    if (restSeen) return { t, kind: "text" };
    if (REST.test(s)) { restSeen = true; return { t, kind: "rest" }; }
    if (TILE(s)) return { t, kind: "tile" };
    return { t, kind: "text" };
  });
}

/* the pieces grouped for the screen: words next to each other stay one line */
export function presGroups(pres) {
  const out = [];
  presParts(pres).forEach((p) => {
    const last = out[out.length - 1];
    if (p.kind === "text" && last && last.kind === "text") last.t += PRES_SEP + p.t;
    else out.push({ t: p.t, kind: p.kind });
  });
  return out;
}

/* tiles only when there are two numbers or more to show */
export const presTiles = (pres) => presParts(pres).filter((p) => p.kind === "tile" || p.kind === "rest").length >= 2;

/* Show me's line, as cues: split after a full stop, a colon or a
   semicolon; no more than three, the rest staying with the third. Joined,
   they're the line and its full stop, word for word. */
export function cuesOf(note) {
  const text = String(note || "") + ".";
  const bits = text.split(/(?<=[.:;])(?=\s)/).filter((b) => b.trim());
  if (bits.length <= 3) return bits;
  return bits.slice(0, 2).concat([bits.slice(2).join("")]);
}

/* where a long instruction folds: after the last full stop before `max`,
   or the first one after it; -1 keeps it whole */
export function foldAt(text, max = 150) {
  const s = String(text || "");
  const ends = [];
  const re = /[.!?](?=\s)/g;
  let m;
  while ((m = re.exec(s))) ends.push(m.index + 1);
  if (!ends.length) return -1;
  const before = ends.filter((i) => i <= max);
  const at = before.length ? before[before.length - 1] : ends[0];
  return at < s.length ? at : -1;
}

/* (brief 71) The instruction in paragraphs: [{ label, body }], label the
   "Set up:" that opens a sentence, if it has one. Every character of the
   text is in exactly one part, in order, so the card's words read the same
   to a test or a screen reader as one paragraph would. */
export const PARA_OVER = 170;
const LABEL = /^([A-Z][^.:!?]{0,28}:)(\s+)/;
/* an instruction a sentence at a time, every character kept: the pieces joined are the text */
export function sentencesOf(text) {
  const s = String(text == null ? "" : text), starts = [0], re = /[.!?]["”’)]?\s+(?=[A-Z0-9"“(])/g;
  let m;
  while ((m = re.exec(s))) starts.push(m.index + m[0].length);
  return starts.map((a, i) => s.slice(a, i + 1 < starts.length ? starts[i + 1] : s.length)).filter(Boolean);
}

export function wordParts(text) {
  const s = String(text == null ? "" : text);
  if (!s) return [];
  const starts = [0], re = /[.!?]["”’)]?\s+(?=[A-Z0-9"“(])/g;
  let m;
  while ((m = re.exec(s))) starts.push(m.index + m[0].length);
  const sentences = starts.map((a, i) => s.slice(a, i + 1 < starts.length ? starts[i + 1] : s.length));
  const paras = [];
  sentences.forEach((t) => {
    const lab = t.match(LABEL), cur = paras[paras.length - 1];
    if (!cur || lab || cur.text.length >= PARA_OVER) paras.push({ text: t, lab: lab ? lab[1] + lab[2] : "" });
    else cur.text += t;
  });
  return paras.map((p) => ({ label: p.lab, body: p.text.slice(p.lab.length) }));
}

/* the words fold once there's more of them than this */
export const FOLD_OVER = 240;

const kgOf = (x) => { const n = Number(String(x == null ? "" : x).replace(",", ".").trim()); return isFinite(n) ? n : NaN; };

/* far off: 5 kg or more away, and half as much again or under 60% of it;
   over 400 kg is always asked about */
export function weightOff(w, ref) {
  const a = kgOf(w), b = kgOf(ref);
  if (!(a > 0)) return false;
  if (a > 400) return true;
  if (!(b > 0)) return false;
  return Math.abs(a - b) >= 5 && (a > b * 1.5 || a < b * 0.6);
}

const kgText = (n) => String(Math.round(n * 100) / 100);
/* "46 kg — sure? Last time was 6 kg." · "46 kg — sure? Today's weight is 105 kg." */
export function weightAsk(w, ref, from) {
  const a = kgOf(w), b = kgOf(ref);
  const head = kgText(a) + " kg — sure?";
  if (!(b > 0)) return head;
  return head + (from === "today" ? " Today's weight is " : " Last time was ") + kgText(b) + " kg.";
}

/* A few exercises are written with every way of doing them: slow, paused, as a hold. Today's card is one of those ways, so the
   others aren't cues for today. `ctx` is what today's card says: its name and its prescription. A line with a safety word in it
   always stays. */
export function cueApplies(label, body, ctx) {
  const l = String(label || "").trim().toLowerCase(), c = String(ctx || "").toLowerCase();
  if (!l || !c || /collar|spotter/i.test(String(body || ""))) return true;
  const slow = /slow lower|s down|slow down/.test(c), paused = /paus/.test(c);
  if (l === "slow lowering:") return slow;
  if (l === "paused:") return paused;
  if (l === "fast:") return !slow && !paused;
  if (l === "the hold:" || l === "the slow lift:") { const hold = /\bholds?\b/.test(c), lift = /, slow\b|s up|slow lift/.test(c); return hold === lift ? true : l === "the hold:" ? hold : lift; }
  if (l === "high to low:" || l === "low to high:") { const down = c.includes("high to low"), up = c.includes("low to high"); return down === up ? true : l === "high to low:" ? down : up; }
  return true;
}

/* ================================================================
   THE GYM PAGE'S READING OF A SESSION (brief 61)

   partOf(card): which part of the session a card is — the warm-up, the
   power, the strength, the tendons and where, the trunk, the physique,
   the neck, the engine, the rounds, the settle, the checks — read off
   its name and kind. A pair whose two halves are different parts is
   BACK TO BACK.
   sectionsOf(items): the session's cards in its own order, the ones
   next to each other that are the same part together.
   musclesOf(card): the muscles a card works, { main, also }, read off
   its name — a pair off its two halves, a circuit off its exercises.
   dayMuscles(cards): the day's, with a muscle any card works as main
   work on the main list only.
   The engine, the rounds, the warm-up, the settle and the checks work
   no muscle on the map.
   ================================================================ */

export const MUSCLES = ["neck", "traps", "shoulders", "chest", "biceps", "triceps", "forearms", "abs", "obliques", "back", "lowback",
  "glutes", "quads", "adductors", "hamstrings", "calves", "shins"];
export const MUSCLE_WORDS = { neck: "neck", traps: "traps", shoulders: "shoulders", chest: "chest", biceps: "biceps", triceps: "triceps", forearms: "forearms",
  abs: "abs", obliques: "obliques", back: "upper back", lowback: "lower back", glutes: "glutes", quads: "quads", adductors: "inner thighs",
  hamstrings: "hamstrings", calves: "calves", shins: "shins" };

const low = (s) => String(s || "").toLowerCase();

/* ---------- the parts of a session ---------- */
export const PARTS = {
  warm: "WARM-UP", power: "POWER", strength: "STRENGTH", knees: "TENDONS · KNEES AND CALVES", ankles: "TENDONS · FEET AND ANKLES",
  shoulders: "TENDONS · SHOULDERS", elbows: "TENDONS · ELBOWS AND WRISTS", trunk: "TRUNK", physique: "PHYSIQUE", neck: "NECK",
  engine: "ENGINE", rounds: "ROUNDS", settle: "SETTLE", checks: "CHECKS", pair: "BACK TO BACK", more: "MORE",
};
const PART_RULES = [
  ["warm", /warm-up|easy bike|shadow boxing|activation/],
  ["checks", /^(?!.*working-weight)(?!.*jump check).*(check\b|weigh-in|^bodyweight$|^waist$|tape and|^bolt$|transition week)/],
  ["settle", /settle|post-max sit|sighs/],
  ["ankles", /ankle turn|toe pull/],
  ["shoulders", /cable turn|thumbs-up raise/],
  ["elbows", /wrist|forearm turn|thumb-side|little-finger|^hands$/],
  ["knees", /calf hold|calf raise, slow|seated calf raise, slow|knee hold|leg extension|achilles|knee push|spanish squat/],
  ["neck", /neck/],
  ["trunk", /crunch|dead bug|woodchop|leg raise|sit-up|side bend|\brotation\b|ab wheel|\bbrace\b|plank|copenhagen|back extension|back hold|l-sit|front lever|ball drops|pallof|core,/],
  ["power", /jump|bound|throw|sprint|\b20 m\b|sled|shot-put|scoop|chest pass|depth|drop landing|stance start|build-up|shuttle|speed|landmine punch|deceleration|close and plant|burst|primer|microdose|power dose|load-velocity/],
  ["strength", /nordic/],
  ["physique", /curl|triceps|lateral raise|shrug|face pull|pull-apart|calf raise|arms circuit|shoulders circuit|farmer|carr(y|ies)|bear-hug/],
  ["strength", /squat|deadlift|bench|press|push-up|chin|pull-up|\brows?\b|dip|pistol|muscle-up|top triple|working-weight|contrast|drive hold/],
];
const partOfName = (n, kind) => {
  if (kind === "warm") return "warm";
  if (kind === "review") return "checks";
  const s = low(n);
  if (kind === "eng" && !/load-velocity/.test(s)) return /settle|post-max sit/.test(s) ? "settle" : /jump check/.test(s) ? "checks" : "engine";
  if (kind === "round" && /simulation|rounds|the fight|the double|rehearsal/.test(s)) return "rounds";
  const r = PART_RULES.find((x) => x[1].test(s));
  return r ? r[0] : "more";
};
/* a card: { n, kind, subs } — its part's key */
export function partOf(card) {
  if (!card) return "more";
  if (card.kind === "pair" && card.subs && card.subs.length) {
    const ks = card.subs.map((s) => partOfName(s.n, s.kind));
    return ks.every((k) => k === ks[0]) ? ks[0] : "pair";
  }
  return partOfName(card.n, card.kind);
}
/* the day's items, in order, as [{ key, label, items }] — neighbours of one part together */
export function sectionsOf(items, cardOf) {
  const out = [];
  items.forEach((it) => { const k = partOf(cardOf ? cardOf(it) : it);
    const last = out[out.length - 1];
    if (last && last.key === k) last.items.push(it); else out.push({ key: k, label: PARTS[k], items: [it] }); });
  return out;
}

/* ---------- the muscles ---------- */
const M = (main, also) => ({ main, also: also || [] });
const MUSCLE_RULES = [
  [/neck/, M(["neck"], ["traps"])],
  [/shrug/, M(["traps"], ["forearms"])],
  [/face pull|pull-apart|external rotation|cable turn|rear-delt|deceleration catch/, M(["shoulders"], ["back"])],
  [/thumbs-up raise|lateral raise/, M(["shoulders"], ["traps"])],
  [/landmine punch|punch-position/, M(["shoulders", "chest"], ["triceps", "obliques"])],
  [/drive hold/, M(["quads", "glutes"], ["calves", "shoulders"])],
  [/push press/, M(["shoulders", "triceps"], ["quads", "glutes", "abs"])],
  [/bench|chest pass|push-up|\bdips?\b/, M(["chest", "triceps"], ["shoulders"])],
  [/muscle-up/, M(["back", "chest", "triceps"], ["biceps", "abs"])],
  [/chin|pull-up/, M(["back", "biceps"], ["forearms", "shoulders"])],
  [/\brows?\b/, M(["back"], ["biceps", "shoulders", "traps"])],
  [/front lever/, M(["back", "abs"], ["shoulders"])],
  [/l-sit/, M(["abs"], ["triceps", "quads"])],
  [/nordic/, M(["hamstrings"], ["glutes", "calves"])],
  [/wrist|forearm|lever|^hands$|knuckle/, M(["forearms"])],
  [/curl/, M(["biceps"], ["forearms"])],
  [/triceps|pushdown/, M(["triceps"])],
  [/romanian/, M(["hamstrings", "glutes"], ["lowback", "forearms"])],
  [/trap bar jump/, M(["quads", "glutes"], ["hamstrings", "calves"])],
  [/trap bar/, M(["glutes", "quads", "hamstrings"], ["lowback", "traps", "forearms"])],
  [/spanish squat/, M(["quads"])],
  [/split squat|bulgarian|pistol/, M(["quads", "glutes"], ["adductors", "hamstrings"])],
  [/squat/, M(["quads", "glutes"], ["adductors", "lowback"])],
  [/leg extension|knee hold|knee push/, M(["quads"])],
  [/calf|achilles/, M(["calves"])],
  [/ankle|toe pull/, M(["shins"], ["calves"])],
  [/copenhagen/, M(["adductors"], ["obliques"])],
  [/side plank|side bend|pallof/, M(["obliques"], ["abs"])],
  [/suitcase/, M(["obliques", "forearms"], ["traps"])],
  [/farmer/, M(["forearms", "traps"], ["abs", "obliques"])],
  [/bear-hug/, M(["back", "abs"], ["biceps", "quads"])],
  [/woodchop|\brotation\b/, M(["obliques"], ["abs", "shoulders"])],
  [/rotational|shot-put|scoop|hook throw|diagonal throw|throws?\b/, M(["obliques", "glutes"], ["shoulders", "abs"])],
  [/ball drops?/, M(["abs"])],
  [/crunch|dead bug|leg raise|sit-up|ab wheel|plank|\bbrace\b/, M(["abs"], ["obliques"])],
  [/back extension|back hold/, M(["lowback", "glutes"], ["hamstrings"])],
  [/box jump|depth jump|drop landing|broad jump|bound|jumps?\b/, M(["quads", "glutes", "calves"], ["hamstrings"])],
  [/sled/, M(["quads", "glutes"], ["calves", "hamstrings"])],
  [/close and plant/, M(["quads", "glutes"], ["calves", "adductors"])],
  [/sprint|\b20 m\b|stance start|build-up|shuttle|flying/, M(["glutes", "hamstrings", "quads"], ["calves"])],
];
const NONE = M([]);
const ofName = (n) => { const s = low(n); const r = MUSCLE_RULES.find((x) => x[0].test(s)); return r ? r[1] : NONE; };
const join = (list) => { const main = [], also = [];
  list.forEach((m) => { m.main.forEach((x) => { if (main.indexOf(x) < 0) main.push(x); }); });
  list.forEach((m) => { m.also.forEach((x) => { if (main.indexOf(x) < 0 && also.indexOf(x) < 0) also.push(x); }); });
  return { main, also }; };
/* a card: { n, kind, subs, parts } — what it works */
export function musclesOf(card) {
  if (!card) return NONE;
  const k = partOf(card);
  if (k === "warm" || k === "engine" || k === "rounds" || k === "settle" || k === "checks") return NONE;
  if (card.kind === "pair" && card.subs && card.subs.length) return join(card.subs.map((s) => ofName(s.n)));
  if (card.parts && card.parts.length) { const j = join(card.parts.map((p) => ofName(p.n))); if (j.main.length) return j; }
  /* a profile or a check of several lifts: each of them */
  const many = /^(load-velocity|working-weight)[^—]*— (.+)$/.exec(low(card.n));
  if (many) return join(many[2].split(/, | and /).map(ofName));
  return ofName(card.n);
}
/* the day's cards: { main, also }, each in the map's own order */
export function dayMuscles(cards) {
  const j = join((cards || []).map(musclesOf));
  const ord = (a) => MUSCLES.filter((m) => a.indexOf(m) >= 0);
  return { main: ord(j.main), also: ord(j.also) };
}

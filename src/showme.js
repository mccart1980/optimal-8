/* ================================================================
   SHOW ME: which moving figure goes with which movement card

   A card with a figure gets a SHOW ME button; a card without one gets
   nothing, so the figures can arrive a batch at a time. The figures
   themselves are in moves.js, all drawn on the right side: the card
   for the left side shows the same figure mirrored.

   A card is matched by its whole name, never by part of it: other
   routines have cards that share a move's name and do less of it or
   something else ("90/90 — LIFT YOUR LEFT FOOT").
   ================================================================ */

/* done once, no sides */
export const ONE = {
  "WRIST PREP": "wrist_prep", "DOWN DOG AND COBRA": "dog_cobra", "CAT-CAMEL": "cat_camel", "FROG": "frog", "FROG ROCKS": "frog_rocks",
  "HANG": "hang", "DEAD HANG": "dead_hang", "NECK TURNS": "neck_turns", "CHILD'S POSE, ARMS LONG": "child",
  /* the home pushes for the forearms (brief 53): each figure does one side, then the other */
  "WRIST PUSHES": "wrist_push", "LEVER PUSHES": "lever_push", "TURN PUSHES": "turn_push",
};
/* done a side at a time: # is RIGHT on one card and LEFT on the next */
export const TWO = {
  "90/90 — # LEG IN FRONT": "s9090", "COUCH STRETCH — # KNEE DOWN": "couch", "HAMSTRING STRETCH — # LEG UP": "hamstring",
  "LOWER BACK ROTATION — KNEES TO THE #": "low_back", "CROSS-BODY STRETCH — # ARM": "cross_body", "TOWEL STRETCH — # HAND ON TOP": "towel",
  "ONE-LEG REACH — STANDING ON THE # LEG": "leg_reach", "ONE-LEG BALANCE — # LEG": "balance",
};
/* words a card must carry for the figure to be its own: the same name is a shorter stretch in other routines */
export const NEEDS = { s9090: "turn your chest round", wrist_push: "in front of your stomach" };
/* the ladders: the figure for each level from level 1 on; a level with no figure yet is left off the end */
export const BY_LEVEL = {
  pm_long: ["high_bear"], pm_bear: ["bear_walk"], pm_crab: ["crab_walk"], pm_ape: ["gorilla"],
  pm_switch: ["bear_crab"], pm_roll: ["reach_roll"], pm_flow: ["flow_1"],
  mv_balance: ["balance", "balance", "balance"],
};

/* THE GYM (brief 53). A tendon exercise is matched by its own id (tendons.js), whether the block is holds or slow lifts;
   a main lift by its card's whole name, in small letters. Only a card of one exercise gets a figure: never a round or a circuit. */
export const GYM_IDS = {
  s_t_wext_h: "wrist_ext", s_t_wext_l: "wrist_ext", s_t_wcurl_h: "wrist_curl", s_t_wcurl_l: "wrist_curl",
  s_t_lthumb_h: "lever_thumb", s_t_lthumb_l: "lever_thumb", s_t_llittle_h: "lever_little", s_t_llittle_l: "lever_little",
  s_t_turns_h: "forearm_turns", s_t_turns_l: "forearm_turns",
};
export const GYM_NAMES = {
  "back squat": "squat", "back squat — the strength set": "squat", "back squat — top triple": "squat", "working-weight check — squat": "squat",
  "bench press": "bench", "bench press — the strength set": "bench", "bench press — top triple": "bench", "working-weight check — bench press": "bench",
  "trap bar deadlift": "trap_bar", "trap bar deadlift — the strength set": "trap_bar", "trap bar deadlift — top triple": "trap_bar",
  "weighted chin-up, palms toward you": "chin_under", "weighted chin-up, palms toward you — top triple": "chin_under",
  "weighted chin-up": "chin_over", "weighted chin-ups": "chin_over",
};
export const GYM_KINDS = { lift: 1, top: 1, out: 1 };
/* { id, flip } for a gym card, or nothing */
export function figureOfGym(card) {
  if (!card || !GYM_KINDS[card.kind]) return null;
  const id = (card.item && GYM_IDS[card.item.id]) || GYM_NAMES[String(card.n || "").toLowerCase()];
  return id ? { id, flip: false } : null;
}

const NAMES = {};
Object.keys(ONE).forEach((n) => { NAMES[n] = { id: ONE[n], flip: false }; });
Object.keys(TWO).forEach((n) => { NAMES[n.replace("#", "RIGHT")] = { id: TWO[n], flip: false }; NAMES[n.replace("#", "LEFT")] = { id: TWO[n], flip: true }; });

/* the level a ladder card is showing, from its own line: "LEVEL 2 OF 6 — ..." */
export const levelOn = (card) => { const m = /^LEVEL (\d+) OF /.exec((card && card.level) || ""); return m ? Number(m[1]) : 0; };

/* { id, flip } for a card, or nothing; flip is the left-side card of a move done a side at a time */
export function figureOf(card) {
  if (!card || !card.n) return null;
  const named = NAMES[card.n] || null;
  if (card.lv) { const id = (BY_LEVEL[card.lv] || [])[levelOn(card) - 1]; return id ? { id, flip: !!(named && named.flip) } : null; }
  if (!named) return null;
  if (NEEDS[named.id] && String(card.words || "").indexOf(NEEDS[named.id]) < 0) return null;
  return named;
}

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
};
/* done a side at a time: # is RIGHT on one card and LEFT on the next */
export const TWO = {
  "90/90 — # LEG IN FRONT": "s9090", "COUCH STRETCH — # KNEE DOWN": "couch", "HAMSTRING STRETCH — # LEG UP": "hamstring",
  "LOWER BACK ROTATION — KNEES TO THE #": "low_back", "CROSS-BODY STRETCH — # ARM": "cross_body", "TOWEL STRETCH — # HAND ON TOP": "towel",
  "ONE-LEG REACH — STANDING ON THE # LEG": "leg_reach", "ONE-LEG BALANCE — # LEG": "balance",
};
/* words a card must carry for the figure to be its own: the same name is a shorter stretch in other routines */
export const NEEDS = { s9090: "turn your chest round" };
/* the ladders: the figure for each level from level 1 on; a level with no figure yet is left off the end */
export const BY_LEVEL = {
  pm_long: ["high_bear"], pm_bear: ["bear_walk"], pm_crab: ["crab_walk"], pm_ape: ["gorilla"],
  pm_switch: ["bear_crab"], pm_roll: ["reach_roll"], pm_flow: ["flow_1"],
  mv_balance: ["balance", "balance", "balance"],
};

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

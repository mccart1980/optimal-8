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
  /* the flow evenings' own cards (brief 54) */
  "FLOOR HIP EXTENSION": "floor_hip", "NECK RANGE WITH PUSHES": "neck_push", "CRAB REACH": "crab_reach", "SEATED TURN": "seated_turn",
  "SEATED REACH": "seated_reach", "BEHIND-THE-BACK SHOULDER STRETCH": "behind_back",
  /* the home pushes for the shoulders, the calf, the knee and the ankles (brief 54) */
  "TURN-OUT PUSH, THEN TURN-IN PUSH": "shoulder_turn", "THUMBS-UP RAISE PUSH": "raise_push", "CALF PUSH": "calf_push", "KNEE PUSH": "knee_push",
  "ANKLE TURN-OUT PUSH, THEN TURN-IN PUSH": "ankle_push", "TOE PULL PUSH": "toe_pull",
};
/* done a side at a time: # is RIGHT on one card and LEFT on the next */
export const TWO = {
  "90/90 — # LEG IN FRONT": "s9090", "COUCH STRETCH — # KNEE DOWN": "couch", "HAMSTRING STRETCH — # LEG UP": "hamstring",
  "LOWER BACK ROTATION — KNEES TO THE #": "low_back", "CROSS-BODY STRETCH — # ARM": "cross_body", "TOWEL STRETCH — # HAND ON TOP": "towel",
  "ONE-LEG REACH — STANDING ON THE # LEG": "leg_reach", "ONE-LEG BALANCE — # LEG": "balance",
  "HIP FLEXOR AND HAMSTRING — # FOOT FORWARD": "hip_ham", "PIGEON — # LEG IN FRONT": "pigeon", "LOADED KNEE TO WALL — # FOOT FORWARD": "knee_wall",
};
/* words a card must carry for the figure to be its own: the same name is a shorter stretch in other routines */
export const NEEDS = { s9090: "turn your chest round", wrist_push: "in front of your stomach" };
/* the ladders: the figure for each level from level 1 on; a level with no figure yet is left off the end */
export const BY_LEVEL = {
  /* brief 56: levels 2 and 3 of the eight primal lines */
  pm_long: ["high_bear", "long_2", "long_3"], pm_bear: ["bear_walk", "bear_2", "bear_3"], pm_crab: ["crab_walk", "crab_2", "crab_3"], pm_ape: ["gorilla", "ape_2", "ape_3"],
  pm_switch: ["bear_crab", "switch_2", "switch_3"], pm_roll: ["reach_roll", "roll_2", "roll_3"], pm_flow: ["flow_1", "flow_2", "flow_3"],
  mv_balance: ["balance", "balance", "balance"],
  /* brief 54: the flow evenings' ladders and the morning block's */
  pm_squat: ["low_walk", "squat_2", "squat_3"], mv_squat: ["deep_squat_1", "deep_squat_2", "deep_squat_3"], mv_kneel: ["kneel_1", "kneel_2", "kneel_3"],
  mv_floor: ["floor_stand_1", "floor_stand_2"], mv_slr: ["hip_march_1", "hip_march_2", "hip_march_3"],
  mv_ktw: ["knee_wall", "knee_wall_w", "knee_wall_w"], mv_cossack: ["cossack_1", "cossack_2", "cossack_3", "cossack_3", "cossack_3"],
  /* brief 55: the hip pair, at home and in the gym, and the Turkish get-up (a shoe at level 1, the weight from level 2) */
  mv_copen: ["copen_1", "copen_2", "copen_3"], mv_star: ["star_1", "star_2", "star_3"], mv_getup: ["getup_1", "getup_2", "getup_2", "getup_2", "getup_2"],
};

/* a ladder two cards share, whose figure is drawn for one of them by name */
export const LADDER_CARD = { mv_slr: "SEATED HIP MARCH" };

/* THE MORNING MOVEMENT BLOCK (brief 54): a row of the gym's warm-up card. A row is matched by its whole name, in small
   letters; a ladder's row by its name and its ladder together, and it shows the figure for the level on its own line. */
export const ROWS = {
  "wrist rocks": "wrist_rocks", "leg swings": "leg_swings", "world's greatest stretch": "worlds", "a-skips": "a_skips",
  "suitcase carry": "suitcase", "cable external rotation at shoulder height": "cable_turn",
  /* brief 55 */
  "ring support hold": "ring_support", "bodyweight dips": "dip_bw", "broad jumps": "broad_jump", "then three easy box jumps": "box_jump", "easy sled run": "sled", "med-ball chest passes": "chest_pass",
};
export const ROW_LADDERS = { "the bear line": "pm_bear", "the crab line": "pm_crab", "the squat line": "pm_squat", "cossack squats": "mv_cossack", "turkish get-up": "mv_getup" };

/* THE GYM (brief 53). A tendon exercise is matched by its own id (tendons.js), whether the block is holds or slow lifts;
   a main lift by its card's whole name, in small letters. Only a card of one exercise gets a figure: never a round or a circuit. */
export const GYM_IDS = {
  s_t_wext_h: "wrist_ext", s_t_wext_l: "wrist_ext", s_t_wcurl_h: "wrist_curl", s_t_wcurl_l: "wrist_curl",
  s_t_lthumb_h: "lever_thumb", s_t_lthumb_l: "lever_thumb", s_t_llittle_h: "lever_little", s_t_llittle_l: "lever_little",
  s_t_turns_h: "forearm_turns", s_t_turns_l: "forearm_turns",
  /* brief 55, the rest of the tendon cards: the hold and the slow lift of the calf and the knee stop at different places, so each has its own */
  s_t_calf_l: "calf_smith", s_t_calf_h: "calf_smith_hold", s_t_knee_l: "leg_ext", s_t_knee_h: "leg_ext_hold", s_tn_legext: "leg_ext",
  s_t_scalf_l: "seated_calf", s_t_scalf_h: "seated_calf_hold", s_calf: "towel_calf", s_tn_calf: "towel_calf",
  s_t_aout_l: "ankle_out", s_t_aout_h: "ankle_out", s_tn_aout: "ankle_out", s_t_ain_l: "ankle_in", s_t_ain_h: "ankle_in", s_t_toe_l: "toe_cable", s_t_toe_h: "toe_cable",
  s_t_ero_l: "cable_out", s_t_ero_h: "cable_out", s_tn_ero: "cable_out", s_t_eri_l: "cable_in", s_t_eri_h: "cable_in", s_t_scap_l: "thumbs_raise", s_t_scap_h: "thumbs_raise",
  /* brief 55, the lifts */
  nordic: "nordic", rdl: "rdl", rfess: "bulgarian", s_lmpush: "landmine_press", s_ppspeed: "landmine_press", s_landrot: "landmine_rot",
  s_csrow: "cs_row", s_csshrug: "cs_shrug", s_dip: "dip", s_dblat: "lat_raise", s_tbshrug: "tb_shrug", s_preacher: "preacher", s_ohtri: "oh_tri",
  s_sidebend: "side_bend", s_bkext: "back_ext", mv11: "back_hold", throw: "bench_throw", s_pullup: "pull_up",
  /* brief 55, the trunk and the neck */
  s_crunch: "cable_crunch", s_deadbug: "dead_bug", s_situp: "decline_situp", hlr: "hang_raise", abwheel: "ab_wheel", s_chop_hi: "woodchop_hi", s_chop_lo: "woodchop_lo",
  s_drops: "mb_drops", s_drops_sun: "mb_drops", s_neckside: "side_neck", s_neckc: "neck_curl", s_necke: "neck_ext",
  /* brief 55, the jumps, the throws and the sled */
  boxjump: "box_jump", s_kneelbox: "kneel_box", s_react: "depth_jump", s_bj: "broad_jump", s_tbjump: "tb_jump",
  s_scoop: "scoop_throw", s_scoop_thu: "scoop_throw", s_shotput: "shotput_throw", s_hookthrow: "hook_throw", s_chestpass: "chest_pass", s_rthrow: "far_throw", sled: "sled",
};
/* an id two programmes use under different names: its figure only under the names it was drawn for, in small letters */
export const GYM_ID_NAMES = { rfess: ["bulgarian split squat"], boxjump: ["box jumps"], sled: ["heavy sled sprint"] };
/* a gym card on a ladder (brief 55): the figure for the level its own line shows */
export const GYM_LADDERS = { s_copenlift: "mv_copen", s_star: "mv_star" };
export const GYM_NAMES = {
  "back squat": "squat", "back squat — the strength set": "squat", "back squat — top triple": "squat", "working-weight check — squat": "squat",
  "bench press": "bench", "bench press — the strength set": "bench", "bench press — top triple": "bench", "working-weight check — bench press": "bench",
  "trap bar deadlift": "trap_bar", "trap bar deadlift — the strength set": "trap_bar", "trap bar deadlift — top triple": "trap_bar",
  "weighted chin-up, palms toward you": "chin_under", "weighted chin-up, palms toward you — top triple": "chin_under",
  "weighted chin-up": "chin_over", "weighted chin-ups": "chin_over",
};
export const GYM_KINDS = { lift: 1, top: 1, out: 1 };
/* { id, flip } for a gym card, or nothing. `line` is its ladder's level line, where it has one. A card that is only ticked
   (kind chk: a jump, a throw, the hip pair) gets a figure by its own item's id and never by its name. */
/* exercises with no video that's been passed: the card says so and points to its words, and nothing is shown as if it were one */
export const NO_VIDEO = { s_t_knee_l: 1, s_tn_legext: 1, s_goal_dumbbell_shrug: 1, s_goal_incline_curl: 1 };
export const NO_VIDEO_LINE = "No video for this one yet. Follow the coaching words.";
export const NO_VIDEO_DRAWN = "No video for this one yet, only a drawing. Follow the coaching words.";
export function figureOfGym(card, line) {
  if (!card || (!GYM_KINDS[card.kind] && card.kind !== "chk")) return null;
  const iid = card.item && card.item.id, n = String(card.n || "").toLowerCase();
  if (iid && GYM_LADDERS[iid]) {
    if (card.item.lv !== GYM_LADDERS[iid]) return null;
    const lid = (BY_LEVEL[GYM_LADDERS[iid]] || [])[levelOn({ level: line }) - 1];
    return lid ? { id: lid, flip: false } : null;
  }
  let id = iid ? GYM_IDS[iid] : null;
  if (id && GYM_ID_NAMES[iid] && GYM_ID_NAMES[iid].indexOf(n) < 0) id = null;
  if (!id && card.kind !== "chk") id = GYM_NAMES[n];
  return id ? { id, flip: false } : null;
}

const NAMES = {};
Object.keys(ONE).forEach((n) => { NAMES[n] = { id: ONE[n], flip: false }; });
Object.keys(TWO).forEach((n) => { NAMES[n.replace("#", "RIGHT")] = { id: TWO[n], flip: false }; NAMES[n.replace("#", "LEFT")] = { id: TWO[n], flip: true }; });

/* the level a ladder card is showing, from its own line: "LEVEL 2 OF 6 — ..." */
export const levelOn = (card) => { const m = /^LEVEL (\d+) OF /.exec((card && card.level) || ""); return m ? Number(m[1]) : 0; };

/* { id, flip } for a row of the warm-up card ({ n, lv }) and its level line, or nothing */
export function figureOfRow(row, line) {
  if (!row || !row.n) return null;
  const n = String(row.n).toLowerCase();
  if (row.lv) { if (ROW_LADDERS[n] !== row.lv) return null; const id = (BY_LEVEL[row.lv] || [])[levelOn({ level: line }) - 1]; return id ? { id, flip: false } : null; }
  return ROWS[n] ? { id: ROWS[n], flip: false } : null;
}

/* { id, flip } for a card, or nothing; flip is the left-side card of a move done a side at a time */
export function figureOf(card) {
  if (!card || !card.n) return null;
  const named = NAMES[card.n] || null;
  if (card.lv) { if (LADDER_CARD[card.lv] && LADDER_CARD[card.lv] !== card.n) return null;
    const id = (BY_LEVEL[card.lv] || [])[levelOn(card) - 1]; return id ? { id, flip: !!(named && named.flip) } : null; }
  if (!named) return null;
  if (NEEDS[named.id] && String(card.words || "").indexOf(NEEDS[named.id]) < 0) return null;
  return named;
}

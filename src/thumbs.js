/* ================================================================
   THE NEW FIGURES' SMALL PICTURES (brief 79)

   The small picture on a gym card and a movement row, for every move
   Show me now opens on a new figure: the studio clip's athlete, the
   Google clip's athlete, or the 3D athlete. Each is a square picture,
   256 × 256, made in the lab from the same thing Show me plays:
   - a studio or Google clip: its opening picture, cut square round him;
   - the 3D athlete: him at the move's own still moment, as Show me
     opens it (its camera, its gym).
   A move without one keeps its drawing (still.js). Kept on the phone
   with the app, so they show with no connection.
   ================================================================ */
export const THUMBS_DIR = "thumbs-1";
export const THUMB_IDS = Object.freeze([
  /* the studio clips (studio-repair-v1.js, the bench, studio-library.js); (brief 107-111) the squat's, the RDL's, the pull-up's, the weighted chin-up's, the bench's and the weighted dip's are now their uniform clips' 3/4 opening pictures; (brief 120) so are chin_over's, cs_row's and dip_bw's; (brief 121) and preacher's; (brief 123) and lat_raise's */
  "lat_raise", "cs_row", "preacher", "bench", "dip_bw", "dip", "squat", "pull_up", "chin_under", "chin_over", "rdl",
  /* (brief 80) the uniform studio clips (studio-uniform.js): their 3/4 view's opening picture */
  "trap_bar", "wrist_rocks", "bear_walk", "crab_walk", "low_walk", "ring_support", "wrist_ext", "wrist_curl",
  "lever_thumb", "lever_little", "forearm_turns", "star_1", "dog_cobra", "high_bear", "gorilla", "wrist_prep", "copen_1",
  "bear_crab", "flow_1", "s9090",
  "hang", "towel", "neck_turns",
  "couch", "hamstring", "frog", "low_back", "cross_body",
  "cable_crunch",
  "balance", "leg_reach", "child", "tb_shrug",
  "wrist_push", "knee_push", "lever_push", "turn_push", "raise_push", "calf_push", "toe_pull", "back_hold", "leg_ext_hold",
  "thumbs_raise", "toe_cable", "seated_calf", "decline_situp",
  "frog_rocks", "back_ext", "calf_smith", "dead_hang",
  "neck_curl", "neck_ext", "side_neck", "seated_reach", "calf_smith_hold",
  "cat_camel", "floor_hip",
  "landmine_press", "hang_raise", "cs_shrug", "tb_jump", "bulgarian", "side_bend", "landmine_rot", "oh_tri", "mb_drops", "bench_throw", "woodchop_hi", "sled", "shotput_throw", "scoop_throw", "far_throw", "hook_throw", "suitcase", "dead_bug", "woodchop_lo", "depth_jump", "broad_jump", "ankle_out", "ab_wheel", "nordic", "ankle_in", "cable_out", "chest_pass", "kneel_box", "box_jump", "seated_calf_hold", "shoulder_turn", "behind_back", "seated_turn", "towel_calf", "cable_in", "pigeon",
  /* the Google clips, level 1 (studio-google.js); (brief 117) knee_wall's is now its uniform clip's 3/4 opening picture; (brief 127) and cossack_1's; (brief 136) and reach_roll's; (brief 141) and getup_1's; (brief 144) and hip_march_1's */
  "getup_1", "deep_squat_1", "cossack_1",
  "kneel_1", "hip_march_1", "reach_roll", "floor_stand_1", "knee_wall",
  /* the 3D athlete, levels 2 and 3 (studio-3d.js); (brief 116) knee_wall_w's, star_2's and star_3's are now their uniform clips' 3/4 opening pictures; (brief 124) and deep_squat_3's; (brief 127) and cossack_2's and cossack_3's; (brief 128) and copen_3's; (brief 143) and hip_march_2's; (brief 129) and copen_2's; (brief 141) and getup_2's */
  "long_2", "bear_2", "crab_2", "switch_2", "flow_2", "squat_2", "deep_squat_2", "kneel_2", "floor_stand_2", "hip_march_2",
  "knee_wall_w", "cossack_2", "copen_2", "star_2", "getup_2", "hip_march_3", "deep_squat_3", "kneel_3", "copen_3", "star_3",
  "bear_3", "squat_3", "cossack_3", "crab_3", "long_3", "ape_3", "switch_3",
]);
const HAS = new Set(THUMB_IDS);
export const hasThumb = (id) => HAS.has(id);
export const thumbUrl = (id) => `${import.meta.env.BASE_URL}${THUMBS_DIR}/${id}.jpg`;

/* ================================================================
   THE ROTATABLE 3D EXERCISES

   public/studio3d holds the studio render lab's checked 3D page:
   the same athlete as the films, moving, to turn with a finger.
   It is a page of its own (its 3D library is inside its folder;
   nothing is fetched from outside), shown in Show me in a frame:

     studio3d/index.html?ex=<exercise id>&embed=1&v=<version>

   STUDIO_3D lists the exercises that have one. Only exercises that
   have passed the lab's checks are listed; every other exercise
   keeps the app's own drawing, and so does a left-side card (the
   drawing can be mirrored, the 3D page can't).

   STUDIO_3D_VERSION goes on every file the page asks for. Raise it
   whenever the files in public/studio3d change, so a phone that has
   kept the old ones for offline use takes the new.
   ================================================================ */
export const STUDIO_3D_VERSION = "2026-12-18a";

export const STUDIO_3D = Object.freeze([
  /* level 1 (17 December 2026; floor to standing follows) */
  "high_bear", "bear_walk", "crab_walk", "gorilla", "bear_crab", "reach_roll", "flow_1", "balance", "low_walk",
  "deep_squat_1", "kneel_1", "hip_march_1", "knee_wall", "cossack_1", "copen_1", "star_1", "getup_1",
  /* level 2 (17 December 2026; the rolling switch and the travelling ape follow) */
  "long_2", "bear_2", "crab_2", "switch_2", "flow_2", "squat_2", "deep_squat_2",
  "kneel_2", "floor_stand_2", "hip_march_2", "knee_wall_w", "cossack_2", "copen_2", "star_2", "getup_2",
  /* level 3 (17 December 2026; the side fall and roll and flow 3 follow) */
  "hip_march_3", "deep_squat_3", "kneel_3", "copen_3", "star_3", "bear_3", "squat_3", "cossack_3", "crab_3",
  "long_3", "ape_3", "switch_3",
]);

export const hasStudio3d = (id) => STUDIO_3D.includes(id);
export const studio3dUrl = (id) => `${import.meta.env.BASE_URL}studio3d/index.html?ex=${encodeURIComponent(id)}&embed=1&v=${STUDIO_3D_VERSION}`;

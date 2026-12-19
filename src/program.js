/* ================================================================
   THE PROGRAM

   The season decides which program a week runs — Prep, the camp, the
   transition, or Strength, Power and Physique when it's picked — and
   Optimal Fighter Classic, retired on 23 November 2026, was picked in Settings
   when no fight was booked. These are their names.
   ================================================================ */

export const PROGRAM_NAME = {
  prep: "OPTIMAL FIGHTER · PREP",
  camp: "CAMP",
  fighter: "OPTIMAL FIGHTER CLASSIC",
  transition: "TRANSITION",
  spp: "OPTIMAL FIGHTER · STRENGTH, POWER AND PHYSIQUE",
};

/* "[PROGRAM NAME] · WEEK n · [BLOCK]". The Fighter's weeks run inside a
   macrocycle, so its line is the name and the week. */
export function programTitle(program, week, block) {
  const parts = [PROGRAM_NAME[program] || PROGRAM_NAME.fighter, "WEEK " + week];
  if (block && program !== "fighter") parts.push(block);
  return parts.join(" · ");
}

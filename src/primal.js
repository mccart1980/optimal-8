import { sysOn, SYSTEM_SINCE } from "./tendons.js";

/* ================================================================
   PRIMAL MOVEMENT — from Monday 14 December 2026 (brief 47)

   Optimal Fighter · Move rebuilt around moving: crawling, walking low,
   switching from one position to the next and linking them into a flow,
   with the long stretches that open those positions. It starts the day
   the tendon system does, in every program MOVE runs in.

   The mornings (the movement block, the same minutes but Saturday's, a
   minute more): ten wrist rocks each way, then the bear line, the crab
   line and the squat line, crawls and walks with a long, still back, in
   the place of the block's single-joint drills; the day's own prep (the
   bike, the box jumps, the throws, the build-ups, the light sets) stays.
   spp.js and movex.js hold the blocks.

   The evenings (home-routines.md, routines.js): PRIMAL PRACTICE and RANGE
   on the five evenings RANGE FOR MOVE had; PRIMAL FLOW A on Wednesday in
   Session A's place and PRIMAL FLOW B on Sunday in Session B's. The moves
   that bend and twist, the long line, the ape line, the switches, the
   rolls and the flow, are the evenings' only.

   Eight ladders (move.js, LEVELS, pm_*): a level is a named move and how
   to do it. Up when it's smooth, quiet and unbroken, both ways, two
   sessions running. The rolls got their own ladder, and RANGE its dose
   for every area, in brief 50 (the audit of 10 December).

   From the same Monday: every tendon area's third session of the week,
   at home (tendons.js, HOME_PUSH_DAYS), and in Strength, Power and
   Physique the abs moved up and the new pairs (spp.js, absUp).
   ================================================================ */
export const PRIMAL_SINCE = SYSTEM_SINCE;
export const primalOn = (rx) => !!rx && !!rx.mw && sysOn(rx);

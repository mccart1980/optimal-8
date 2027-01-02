import React, { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from "react";
import { actualValue, validWeight, validCount, fixedActualError } from "./fixed-set-logging.js";
import { createPortal } from "react-dom";
import { play, cueFor, beatAt, rehearse, previewCue, previewCountdown, stopAudition, soundLive, timerSoundPreferences, setMode as setSoundMode, MODES as SOUND_MODES } from "./sound.js";
import { holdScreen, screenRefused } from "./screen.js";
import { Welcome, QuickStartGuide } from "./welcome.jsx";
import {AthleteIdentityEditor} from "./athlete-identity-ui.jsx";
import {TrainingReminderPanel} from "./training-reminders-ui.jsx";
import {reminderAdult,cancelTrainingReminder} from "./training-reminders.js";
import {profileWeight,adultForGoal,competitionLimit,leanDeficitAllowed} from "./athlete-identity.js";
import {PhysiqueAccessoryChoices} from "./physique-accessories-ui.jsx";
import {applyPhysiqueAccessories} from "./physique-accessories.js";
import {PhysiqueGoalEditor,PhysiqueGymFocus} from "./physique-goal-ui.jsx";
import {NutritionGuidanceEditor,NutritionGuidanceCard} from './nutrition-guidance-ui.jsx';
import {NUTRITION_GUIDANCE_KEY} from './nutrition-guidance.js';
import {adaptivePersonalFuel} from './adaptive-fuel-target.js';
import {FoodTargetSection} from './today-target-ui.jsx';
import {PHYSIQUE_REFERENCE_KEY,physiqueCalorieTargets,physiqueExercisePicks} from "./physique-goal.js";
import "./storage.js"; // installs window.storage (localStorage-backed)
import { NATIVE_TIMER_KEY, recoverNativeTimer, nativeTimerSnapshot, nativeTimerAlerts, nativeActivityState, timerEndAt } from "./native-timer-state.js";
import {
  C, soft, FONTS, RAD, Icon, CheckDot, dsp, bdy, mno, buzz, r25, num, DAYS, DSH, iso, mondayOf, parseISO, todayKey, addDays, weeksApart, addWeeks, fmtDate,
  load, save, Card, Eye, Lab, Fld, Btn, Chip, Note, Seg, TEXT_STEPS, stepScale, THEME_STEPS, applyTheme, COLOUR_STEPS, coloursNow,
  FS, big, cap, mmss, longDate, toast, Toasts, SaveWarning, Guard, Skeleton, Banner, NavRow, Meter, Knob,
} from "./ui.jsx";
import { TimerDock, TimerFull, RestQuick } from "./timers.jsx";
import WorkoutContext, {WorkoutHistoryDetails} from "./workout-context.jsx";
import { workoutHistory, setDisplay } from "./workout-history.js";
import { StudioInline } from "./studio-preview.jsx";
import { TimekeeperCheck } from "./timekeeper-check.jsx";
import { dayType, targets as foodTargets, sundayChecks, bodyKg } from "./food.js";
import { FoodToday, FoodRow, mealsFrom, foodSum } from "./food-ui.jsx";
import { ownMeals, ownRecent } from "./food-own-meals.js";
import { dayTrainingMinutes } from "./adaptive-fuel-guidance.js";
import { WeekCard, WeekLine, Hero, NowRow, UpNext, GetSet, BackupRow, Section, Focus, LogSet, ACT_H, ACT_CSS, Readiness, Tiles, DayPage } from "./home.jsx";
import { BodyMap, GymParts, Still, hasStill } from "./gym.jsx";
import { partOf, sectionsOf, dayMuscles } from "./gymday.js";
import { Trend, ChartCard, Stat } from "./charts.jsx";
import { shortDate, weightSeries, WeightCard, LiftsCharts, SprintsPage, boxSeries, StatRow, WeekAgainstCard, BestSetsCard, FighterProgressLead } from "./progress.jsx";
import { DocView } from "./mdview.jsx";
import { whileBusy, checkNow, CHECK_SAID, BUILD, buildSay } from "./update.js";
import { libFor, LIBRARY } from "./library.js";
import {
  LINES, lineById, curLevel, ownedDate, levelText, levelPres, calMode, DEF_CALIS, linesFor, ringRowTarget,
  CALIS_INTRO, CALIS_RULES, SLOW_LAWS, SLOW_WHY, SKILL_BLOCK, MODE_LINE,
  FRONT_LEVER_LINE, BACK_LEVER_LINE, PLANCHE_LINE, SUNDAY_LEVER, fighterSkillCards,
} from "./calis.js";
import { Lines, CheckTaps } from "./today.jsx";
import { workoutSummary, isoPlus } from "./summary.js";
import { observedFixedStart, correctFixedDisplayStart } from "./fixed-session-clock.js";
import { parseFighterBackup } from "./backup-check.js";
import {getNativeAccountRuntime} from "./native-account-runtime.js";
import { NativeAccountPanel } from "./native-account-ui.jsx";
import {useAdaptiveAthlete,AdaptiveAthleteSetup,AdaptiveAthleteToday,AdaptiveProgressPanel} from "./adaptive-athlete-ui.jsx";
import {PLAN_CSS} from "./adaptive-look.js";
import {openHeadHold,HeadHoldPanel} from "./adaptive-head-hold.jsx";
import {betaName,faultReport,isTestApp} from "./beta-report.js";
import {TestAppMark} from "./test-app-mark.jsx";
import {CoachDemo,coachDemoAllowed} from "./coach-demo.jsx";
import {adaptiveClockSteps,adaptiveTimerPreset} from "./adaptive-timing.js";
import {verifyLocalCoachLedger} from "./coach-local-activation.js";
import {adaptiveCalendarDay} from "./adaptive-calendar.js";
import { AdaptivePreviewPanel } from "./adaptive-preview-ui.jsx";
import {currentAdaptiveDevStore} from "./adaptive-storage.js";
import {ADAPTIVE_ATHLETE_KEY,validateAdaptiveBackup} from "./adaptive-backup-schema.js";
import {youthPathwayOn} from "./youth-pathway/youth-ui.jsx";
import {isYouthAge} from "./youth-pathway/youth-intake.js";
import {YOUTH_KEY,youthBackup,restoredYouth} from "./youth-pathway/youth-store.js";
import {HEAD_CARRY_KEY,openHeads,carryHeads} from "./head-carry.js";
import {AgeGate,YouthShell,keptHold as keptHoldOf,readKept,KeptHold} from "./youth-pathway/youth-shell.jsx";
import { NativeHealthPanel } from "./native-health.jsx";
import { WatchSpeed } from "./watch-speed-ui.jsx";
import { watchLiftOf } from "./bar-speed-store.js";
import {NativeMorningCheck,NativeSensorSettings,NativeSensorProgress,NativeWorkoutSensors,stopNativeSensorsForWorkout,nativeSensorsAvailable,replaceNativeProfileSensorRecords} from "./native-sensor-runtime.jsx";
import {manualMorningField,hasSensorMorningField,clearMorningSensorFields} from './native-morning-observation.js';
import { morningRowState, morningRowValues } from "./morning-row.js";
import {SavedMorningMeasurement,MorningSensorTrends} from './native-morning-check.jsx';
import {useAutoWorkoutHR,useAutoWorkoutPreference,useMonitoredWorkoutHR,WorkoutHeartRateSummary} from "./native-workout-heart-rate-ui.jsx";
import {openHRBlock,finishHRBlock,returnHRBlock,markActualHRWorkoutStart,actualHRWorkoutStart} from "./native-workout-heart-rate.js";
import {deferredHRId,deferredHRPhase,canStartDeferredHR} from "./fixed-deferred-hr.js";
import { measurementMode, noWearable, appleMeasurements, recoveryFields, measurementQuestions, measurementTimer, isHeartField, isHeartOutput, outputMeasurementName, isRecoveryReview, previousEffort, SUBJECTIVE_RECOVERY, TALK_TEST } from "./measurement-options.js";
import { MeasurementChoices, ConversationalPace, SessionEffort } from "./measurement-options-ui.jsx";
import {NativeVoiceSettings} from "./native-voice-settings.jsx";
import {NativeDistancePanel} from "./native-distance-panel.jsx";
import {distanceTrialBusy,cancelActiveDistanceTrial} from "./native-distance-trial.js";
import {LiftTempoContext,LiftTempoControls} from "./lift-tempo-ui.jsx";
import {cancelActiveLiftTempo,liftTempoActive} from "./lift-tempo.js";
import {workoutSpeechAllowed} from "./sprint-voice-preview.js";
import { NativePrivacyPanel } from "./native-privacy.jsx";
import { HelpLink, InformationHelp, TermsPage } from "./help-ui.jsx";
import { WorkoutMonitorLine } from "./workout-monitor-line.jsx";
import { exerciseDisplayName } from "./exercise-names.js";
import { WorkoutSummary } from "./summary-ui.jsx";
import { CardHead, CardHow, BigBtn, SetButtons, Input, WeightAsk, Checklist, RoutineRunner, DayRows, T1, T2, T3 } from "./now.jsx";
import { weightOff, weightAsk } from "./cardwords.js";
import { Sheet } from "./sheet.jsx";
import { figureOfGym, NO_VIDEO, NO_VIDEO_LINE, NO_VIDEO_DRAWN, figureOfRow } from "./showme.js";
import { ShowMe, ShowMeBtn } from "./showme.jsx";
import { withMove, withFinalWeek, OPROTO } from "./movex.js";
import { sysOn, homePushAreas, homePushEffort, homePushGate } from "./tendons.js";
import { primalOn } from "./primal.js";
import { withCore } from "./core.js";
import { auditOn, SPLEEFT_FAST, ARMS_THIRD, BIKE_THIRD, ROUNDS_LIB, T20_LIB, lmPush } from "./audit.js";
import { SIGHS, MORNING_FIVE, RANGE_CARDS, FIGHT_WEEK_CARDS, KEEP_CARDS, MOVE_CARDS, moveRangeCards, sessionCards, upperPushCards, skillCards, ROUTINE_MINS, primalCards, homePushCards, homeHipCards, HOME_PUSH_NAMES } from "./routines.js";
import { MOVE_SINCE, MOVE_PROGRAM_INTRO, MOVE_PH, moveWeekOf, movePhase, isMoveTestWeek, LEVEL_KEY, levelLine, stepLevel, stepWith, MOVE_TEST_IDS, rangeStandardsMet, jeffersonGate, END_KEY, tendonWeekOf } from "./move.js";
import { MoveLevels, MoveTests, MoveTrack } from "./move-ui.jsx";
import { SeasonView, GuideView, ProfileTool, planWords, liftName as profileLiftName, VERDICT_HEAD } from "./season-ui.jsx";
import { programTitle, PROGRAM_NAME } from "./program.js";
import {
  isTestWeek, isKeepWeek, rangeTitle, RANGE_INTRO,
} from "./range.js";
import { RangeTests, RangeTrack } from "./range-ui.jsx";
import {
  CAMP_L, CAMP_START_DEFAULT, CPH, CENG, CENG_MENU, CS, CPROTO,
  campSess, campBlank, daysOut, inRunIn,
  CAMP_DAILY_CHECK, WORKING_WEIGHT_RULE, SCORED_WEEKS_LINE,
  CAMP_EASY_HOUR, PHASE_NAME, campBench, betweenNote,
} from "./camp.js";
import { GUARD_SINCE, guardDay, guardOf, guardWhy, restartWhy, LEG_WORK, SORE_AREAS, SORE_KEY, soreOn, soreEased, soreSince, soreSet, soreClear, soreNames } from "./guard.js";
import { EDGE_OFF_LINE, EDGE_INTRO, EDGE_GUARDRAIL, EDGE_ITEMS, TENDON_GATE, edgeCutIndex, tendonGate, jumpYellow, EASY_THIRTY, SAUNA_BASE, saunaDays } from "./edge.js";
import {
  jumpOf, stageDown, jumpGate, TOP_RAMP, topMax, TOP_NOT_MAX, STOP_PCT, stopRounds, stopState, stopStateShares, roundFilled, fadePct, PAIN_LINE, painRow,
  HEAD_Q, HEAD_SYMPTOMS, HEAD_DOCTOR, HEAD_AE, HEAD_WHY, HEAD_CLEARED, HEAD_OPEN_YES, HEAD_OPEN_ASK,
  comebackOfferLine, comebackOnLine, COMEBACK_RULE, COMEBACK_ILL, illReturnLine, illOfferLine, ILL_EASY_ON,
} from "./safety.js";
import { CampWeekTable, FightWeekTable, CampWorkPanel, CampNumbers, CampWeekCard } from "./camp-ui.jsx";
import {
  PREP_INTRO, PREP_PHASE_NAME, PREP_PHASE_CUE, PENG, PENG_MENU, prepRx, prepEdge, prepEmphasis, prepTests,
  FLEX_TESTS, MOVE_INTRO, moveTonight, CARB_TOPUP,
  TRANSITION_INTRO, TRANSITION_RULES, prepSess, transitionSess, PPROTO, prepBench, topItem, psqOf, psqLine, rdlOf,
  BETWEEN_INTRO, BETWEEN_RULES, BACK_IN_EASY,
} from "./prep.js";
import {
  SPP_PH, SPPENG, SPPENG_MENU, SPPROTO, SPP_READY_LINE, sppSess, sppRx, sppTests, sppVelPhase, sppPhotoDay, sppMainLine, sppPsq, sppPp, sppSprints,
  ENGINE_SINCE, sppEasyHour, sppSunRun, AUDIT_SINCE, sppAudit, spp44Short, sppTread, sppPrRounds, sppArms, FIT_SINCE, SWAP_SINCE, TRIM_SINCE, sppOrder, sppComeback,
  LEAN_SINCE, sppLean,
} from "./spp.js";
import {
  buildSeason, rowOn, rowForDay, rowByKey, rowRx, rowDates, monOf as mondayIso, planStartFor, describeSeason, fitnessFromFade, headOpenOn,
  campComeback, comebackOffer, comebackResume, illReturn, easyDayRx,
  FIGHT_DEFAULTS, FITNESS, EMPHASES, campLayout, weeksBetween, SERIES_MAX, SERIES_GAP_DAYS, liveSeason,
} from "./builder.js";
import {
  VEL_LIFTS, PROFILE_LOADS, VEL_PHASES, fitLine, targetFor, diagnosticVelocityVerdict, captureVelocity, velocitySourceLabel, holdBallisticLoad, latestBallisticHistory, isBallisticLoad, asAsked,
  phaseOfWeek, stopPct, VEL_BAND, campPhaseOfWeek, ballisticPct,
  speedNote, speedState, profileLifts, profileStatus, BALLISTIC as BALLISTIC_LIFTS,
} from "./velocity.js";
import {
  morningFlag, recoveryDrop, easyZone, peakHeartRate, isEasyTimer, easyTimer, ergSlots, ergShapeFor, ergTotal, simFade, sleepWeek,
  readiness, READY_LINE, recalibrated, CHECK_ILL_Q, isIll, checkDone, ILL_LINE, ILL_TODAY, ILL_BACK, illHint,
  BAR_SPEED_ITEMS, isPhotoDay, parseFuelExport, parseKey, ergUnitLabel, r1, MORNING_FIELDS, strapBackBy, scopeOf, inScope, SETTLE_IDS,
  lastSession, topOfRange, SET_BY_SET, setNudge, setScore, bestSet, rhrCheck, withRhr, hrvNote, HRV_ASK, easedKg,
} from "./metrics.js";
import {
  MorningCard, RecoveryHR, EasyZonePanel, ErgPanel, BarSpeedField,
  BarSpeedTrack, PhotosView, PhotoPrompt, Dashboard, BetterCard, MeasureSettings, SleepFields,
} from "./metrics-ui.jsx";
import { withNext } from "./better.js";
import {
  fuelPlan, DEFAULT_BREAKS, LEN_DAYS, tMin, hhmm, HYDRA_RULES, MIDBANANA, SACHET, EASY_WATER, mlOf, PHASES as FUEL_PHASES, WEIGH_DEFAULT, B as MEAL_BLOCKS, slotOf as mealSlot0, SLOTS as MEAL_SLOTS, BASE_OF as MEAL_BASE,
  collagenDaysFor,
} from "./fuel.js";
import {
  weightCfg, sameCfg, runPlan, weightDay, averageOn, fightWeekAverage, topUpLitres, WEIGH_INS, WEIGHT_FIELDS, SCALES_TEXT, AFTER_FIGHT_TEXT, REWEIGH_TEXT, SCALES_EVERY_TEXT, weightTrend,
  lineStart, startDraws,
} from "./weight.js";
import { LineCard, WeightResult, ScalesLine, WeightBanner, lightDaysNotes } from "./weight-ui.jsx";
import { FeedBody, WaterBody, DayFuel, Cook, Shop, Referee, useBeep, useKTimer, KDock } from "./fuel-ui.jsx";

/* ================================================================
   OPTIMAL FIGHTER — THE FIGHTER BUILD v1.5 · companion app
   The phase colour drives the screen: BUILD moss, FORCE oxide,
   VELOCITY brass, TAPER/TEST cobalt. Durability work is violet.
   ================================================================ */

/* The stored records Iron Mind kept. It was taken out on 20 November
   2026; the day record still holds every tick on TODAY, and the others
   stay in the backup file. */
const IM_KEYS = { day: "o8s-imday", sit: "o8s-imsit", hard: "o8s-imhard", wk: "o8s-imwk" };

/* tonight's lights-out target, by the day it is */
function lightsTarget(day) {
  if (day === "thu" || day === "fri") return { t: "21:00", s: "BY 21:00", line: "Thursday and Friday can slip to nine." };
  if (day === "sat") return { t: null, s: "8½ HOURS", line: "Saturday and Sunday nights aim for eight and a half hours." };
  return { t: "20:30", s: "BY 20:30", line: "Lights out by half past eight, Sunday to Wednesday." };
}

/* ---------- file backup (Web Share where available, download otherwise) ---------- */
const backupName = () => "fighter-backup-" + new Date().toISOString().slice(0, 10) + ".json";
async function shareOrDownload(text) {
  const name = backupName();
  try {
    if (typeof navigator !== "undefined" && navigator.canShare && typeof File === "function") {
      const file = new File([text], name, { type: "application/json" });
      if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: "Fighter backup" }); return "shared"; }
    }
  } catch (e) { if (e && e.name === "AbortError") return "cancelled"; }
  // Inside the iPhone app a web download can finish without leaving a file anywhere. Never call that a saved backup.
  if (import.meta.env.MODE === "native") return "failed";
  try {
    const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const a = document.createElement("a"); a.href = url; a.download = name; a.rel = "noopener";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) {} }, 5000);
    return "downloaded";
  } catch (e) { return "failed"; }
}
const readTextFile = (file) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result || "")); r.onerror = () => rej(r.error); r.readAsText(file); });

/* v1.2 threaded the calisthenics in, and that moved some block letters on
   Monday (ring dips) and Tuesday (the pistol line). This remaps the ticks of
   anything saved before then, so nothing already done lands on the wrong block. */
const MAP_MON = { E: "F", F: "G", G: "H" }, MAP_TUE = { C: "D", D: "E", E: "F", F: "G", G: "H" };
function migrateDone(done) {
  const out = {};
  Object.keys(done || {}).forEach((k) => { const m = /-mon$/.test(k) ? MAP_MON : /-tue$/.test(k) ? MAP_TUE : null;
    out[k] = m ? (done[k] || []).map((x) => m[x] || x) : done[k]; });
  return out;
}
/* Strength, Power and Physique's Monday box jumps were part of the warm-up
   (block A) until they got a card of their own (block K). A Monday whose
   warm-up was ticked before then has its box jumps ticked with it, so a day
   already finished still reads as finished. Runs once, and on a backup made
   before the change. */
export function boxJumpsDone(done) {
  const out = {};
  Object.keys(done || {}).forEach((k) => { const l = done[k] || [];
    out[k] = /^mSw\d+-mon$/.test(k) && l.indexOf("A") >= 0 && l.indexOf("K") < 0 ? l.concat(["K"]) : done[k]; });
  return out;
}

const defaultStart = () => { const t = new Date(); const dow = (t.getDay() + 6) % 7; const m = mondayOf(t); if (dow >= 5) m.setDate(m.getDate() + 7); return iso(m); };

/* ================================================================
   THE MACROCYCLE — every prescription in the app derives from here
   ================================================================ */
/* a block's note, as its week reads: from the audit's week a note that
   names what the audit replaced says what the week holds now (`au`: the
   words that went, and the words in their place) */
/* BETWEEN TWO FIGHTS (brief 40): the easy week and the weeks after it say what they are, not which of the camp's phases they borrow */
/* a day's line under its name: the newest the week has — from THE CUTS
   (brief 51) its lean line, which may read the week (tl) */
const dayLineOf = (src, rx) => { const tl = rx && rx.lean && src.tl ? (typeof src.tl === "function" ? src.tl(rx) : src.tl) : null;
  return String(tl || (sysOn(rx) && src.tn) || (rx.sw && src.ts) || (rx.fit && src.tf) || (rx.au && src.ta) || (rx.tw && src.tt) || src.t || ""); };
const betweenUnder = (rx) => (!rx || !rx.between ? null : rx.trans ? "THE EASY WEEK BETWEEN FIGHTS" : "BETWEEN FIGHTS · " + String(rx.block || "").toUpperCase());
const phNote = (P, rx) => (rx && rx.between && rx.trans ? BETWEEN_INTRO : betweenNote(rx) ? betweenNote(rx) : P && P.spp && rx && rx.afterSpp ? P.spp : P && P.note && rx && rx.lean && P.lean ? P.note.replace(P.lean[0], P.lean[1]) : P && P.note && rx && rx.au && P.au ? P.note.replace(P.au[0], P.au[1]) : (P || {}).note);
const PH = {
  b1: { n: "BUILD", long: "BLOCK 1 · BUILD", ac: C.moss, vl: "25–30%",
    note: "The most volume in the cycle — four sets of rows, three of split squats. Drop landings. Jump circuit at 2 rounds, punch throws at 3, Nordics ramping up. Week 1 finds your trap bar and push press numbers.",
    au: ["Week 1 finds your trap bar and push press numbers.", "Week 1 finds your trap bar number."] },
  b2: { n: "FORCE", long: "BLOCK 2 · FORCE", ac: C.oxide, vl: "15–20%",
    note: "Accessories drop to 3 sets and the bar gets heavier: the rests on the main lifts go to 2½ minutes for the heavy triples. Low-box depth jumps replace the drop landings. Week 9's top triple is a direction check, not your real number — you're carrying fatigue." },
  b3: { n: "VELOCITY", long: "BLOCK 3 · VELOCITY", ac: C.brass, vl: "10–15%",
    note: "Everything gets faster. The jump circuit leads Saturday at 4 rounds with the band-assisted jump; the squat drops to 2×2 @ 88% behind it. Monday's bench and bench throws merge into one circuit. Depth jumps replace the low-box depth jumps, side bounds go continuous, punch throws to 4 rounds, trap bar and push press to fast 3×3s at 80%, and Wednesday's pause squat becomes a speed squat. Speed fades fastest once you stop — so it's trained hardest right before the test.",
    au: ["trap bar and push press to fast 3×3s at 80%", "the trap bar to fast 3×3s at 80%, the landmine push press to fast 3×3s each side"] },
  taper: { n: "TAPER", long: "TAPER & TEST", ac: C.cobalt, vl: "≤10%",
    note: "Volume −40% then −60%. Intensity held. A deload drops intensity to restore you; a taper drops volume and keeps intensity, because fatigue sheds faster than fitness. Sprints and jumps stay in both weeks — reduce their volume, never their intent. Saturday of week 16 is test day." },
  hell: { n: "HELL WEEK", long: "HELL WEEK", ac: C.oxide, vl: "—",
    note: "You've just tapered for two weeks — the freshest you'll be all cycle, the only sensible place for a maximal test battery. No Optimal Fighter volume. One flagship test per day, drawn from the cards each morning. Run it from the IRON tab." },
  reload: { n: "RELOAD", long: "RELOAD", ac: C.moss, vl: "—",
    note: "Sets −40%, intensity ~70%. Light movement, full food. The adaptation happens now, not during the testing. Sprints and jumps stay in at reduced volume. Then straight into week 1 of the next macrocycle." },
};
Object.assign(PH, CPH);
/* PREP's three blocks, and the two easy weeks after a fight */
Object.assign(PH, {
  accumulate: { n: "ACCUMULATE", long: "BLOCK 1 · ACCUMULATE", ac: C.moss, vl: "volume, base, tissue, size, movement",
    note: "Five weeks of volume, base, tissue and size. Slow lowering on the big lifts and the bench, the upper-body Monday, the three circuits and the three carries, and the movement session twice a week. It feels easy. It is not." },
  intensify: { n: "INTENSIFY", long: "BLOCK 2 · INTENSIFY", ac: C.oxide, vl: "heavy, paused then fast",
    note: "Five weeks of heavy work: paused reps, then fast reps, then the top triples in week 9 and the reset that follows it. The dips go heavier and the sauna goes in." },
  convert: { n: "CONVERT", long: "BLOCK 3 · CONVERT", ac: C.brass, vl: "contrast, reactive, top speed",
    note: "Contrast doubles straight into the jump circuit, depth jumps, top speed, repeat bursts and the rounds at fight rest. Where strength becomes speed." },
  prepTest: { n: "TEST WEEK", long: "TEST WEEK", ac: C.cobalt, vl: "light, then test day",
    note: "Light all week, then test day on Saturday and the 20-minute test on Sunday. Every number gets measured and every working weight resets off them." },
  trans: { n: "TRANSITION", long: "THE TWO EASY WEEKS", ac: C.moss, vl: "nothing above 70%",
    note: "Two easy weeks after the fight. Base rides, the movement session, calisthenics at half sets, nothing above 70%, no sprints, no rounds." },
});
/* Strength, Power and Physique's blocks */
Object.assign(PH, SPP_PH);
const prepPhaseOf = (doc) => (doc <= 5 ? "accumulate" : doc <= 10 ? "intensify" : doc <= 13 ? "convert" : "prepTest");
const phaseOf = (w) => (w <= 5 ? "b1" : w <= 10 ? "b2" : w <= 14 ? "b3" : w <= 16 ? "taper" : w === 17 ? "hell" : "reload");
const bwk = (w) => (w <= 5 ? w : w <= 10 ? w - 5 : w <= 14 ? w - 10 : null);

const BURST_RULE = "Rule: if a burst is visibly weaker than the last, take an extra 20 seconds; if two in a row are, the set is over.";
const ENG = {
  vo2: { n: "4-MINUTE INTERVALS", d: "4 rounds of 4 minutes HARD (breathing heavily, could speak 2–3 words at most) with 3 easy minutes between", why: "The single best session there is for building your engine. Boxing is ~75–80% aerobic." },
  lac: { n: "40-SECOND REPEATS", d: "40 seconds absolutely flat out, 80 seconds easy. Do 3, rest 5 full minutes, do 3 more", why: "Rounds 1–2 feel fine, round 3 burns, the last three are horrible. That burning is the point — it's what the late rounds of a fight feel like, and this is the only session that goes there. Don't hold back early to survive the end." },
  rz: { n: "REPEAT BURSTS", d: "2 sets × 8 bursts of 6–8s at absolute maximum / 40s easy between · 5 full minutes between sets",
    why: "Eight bursts of 6–8 seconds at absolute maximum, with 40 seconds easy spinning between them; then 5 full minutes easy; then 8 more. Two sets, sixteen bursts. The first three feel like nothing. By the sixth the burst is still there but it costs; by the eighth of the second set the question is whether the burst is still a burst. That's the point — this is a flurry, twenty or thirty seconds apart, for a round, and what decides whether the fourth flurry has anything in it is how fast the muscle refills between them, which is an aerobic job done at flat-out intensity. The one session in the week shaped exactly like the thing you do in a ring.",
    rule: BURST_RULE },
  rz3: { n: "REPEAT BURSTS · ONE SET", d: "1 set × 8 bursts of 6–8s at absolute maximum / 40s easy between",
    why: "Week 15: one set, eight bursts. The shape of a round held, the volume halved. Intent stays; the cost comes off.",
    rule: BURST_RULE },
  easy: { n: "EASY", d: "20 minutes at a pace where you could chat. That's it", why: "Deload. Nothing else." },
  easy15: { n: "EASY FLUSH", d: "15 minutes at a pace where you could chat", why: "Test week. Nothing else." },
};
/* The Tuesday page writes out all four session types; Thursday refers back to
   it. This is that menu, in the document's order. */
const ENG_MENU = ["vo2", "lac", "rz", "easy"];
const SIMB = { 1: { rest: 45 }, 2: { rest: 90, max3: 1 }, 3: { rest: 60 }, 4: { rest: 60, tested: 1 }, 5: { skip: 1 } };

const R = {};
const cal = { sc: "CALIBRATE — ramp to a 3RM @ RPE 8", cal: 1 };
const tbB = (sc, s, r, p) => ({ sc, sets: s, reps: r, pct: p });
/* No released weights: the reactive slot climbs from drop landings
   (weeks 1–5) to low-box depth jumps (6–10) to depth jumps (11–16) — the
   stages Prep and the Camp climb — and the reload starts again at the
   bottom. No true maxes: weeks 4 and 9 are top triples. */
const fighterJump = (w) => (w <= 5 || w >= 17 ? "land" : w <= 10 ? "lowbox" : "depth");
const wk = (w, o) => { R[w] = Object.assign({ w, ph: phaseOf(w), bw: bwk(w), cpct: 85, vec: 3, jump: fighterJump(w), js: [4, 4], bound: "stick", z2wed: 30, z2sun: 40, sled: 5, sprPct: 100, throw: [5, 3] }, o); };
wk(1, { sc: "4 × 6 @ 75%", sets: 4, reps: 6, pct: 75, cr: 2, spr: 3, acc: 4, nor: [2, 3], tb: cal, pp: cal, eng: "vo2", sim: SIMB[1], cal: 1 });
wk(2, { sc: "4 × 5 @ 78%", sets: 4, reps: 5, pct: 78, cr: 2, spr: 4, acc: 4, nor: [2, 4], tb: tbB("4 × 3 @ 80%", 4, 3, 80), pp: tbB("4 × 3 @ 82%", 4, 3, 82), eng: "lac", sim: SIMB[2] });
wk(3, { sc: "4 × 5 @ 80%", sets: 4, reps: 5, pct: 80, cr: 2, spr: 5, acc: 4, nor: [3, 4], tb: tbB("4 × 3 @ 80%", 4, 3, 80), pp: tbB("4 × 3 @ 82%", 4, 3, 82), eng: "rz", sim: SIMB[3] });
wk(4, { sc: "TOP TRIPLE → 2 × 3 @ 85%", sets: 2, reps: 3, pct: 85, topSq: 1, topBe: 1, cr: 2, spr: 5, acc: 4, nor: [3, 5], tb: tbB("4 × 3 @ 80%", 4, 3, 80), pp: { bench: 1 }, eng: "vo2", sim: SIMB[4] });
wk(5, { sc: "2 × 5 @ 65% — deload", sets: 2, reps: 5, pct: 65, cr: 1, spr: 3, sprPct: 90, acc: 2, nor: [2, 3], tb: tbB("2 × 3 @ 65%", 2, 3, 65), pp: tbB("2 × 3 @ 65%", 2, 3, 65), vec: 2, js: [2, 4], eng: "easy", sim: SIMB[5], dl: 1, sled: 3 });
wk(6, { sc: "4 × 4 @ 82%", sets: 4, reps: 4, pct: 82, cr: 3, spr: 3, acc: 3, nor: [3, 5], tb: tbB("4 × 3 @ 85%", 4, 3, 85), pp: tbB("4 × 3 @ 85%", 4, 3, 85), iso: 1, z2wed: 20, eng: "vo2", sim: SIMB[1] });
wk(7, { sc: "4 × 3 @ 85%", sets: 4, reps: 3, pct: 85, cr: 3, spr: 4, acc: 3, nor: [3, 5], tb: tbB("4 × 3 @ 85%", 4, 3, 85), pp: tbB("4 × 3 @ 85%", 4, 3, 85), iso: 1, z2wed: 20, eng: "lac", sim: SIMB[2] });
wk(8, { sc: "4 × 3 @ 87%", sets: 4, reps: 3, pct: 87, cr: 3, spr: 5, acc: 3, nor: [3, 5], tb: tbB("4 × 3 @ 85%", 4, 3, 85), pp: tbB("4 × 3 @ 85%", 4, 3, 85), iso: 1, z2wed: 20, eng: "rz", sim: SIMB[3] });
wk(9, { sc: "TOP TRIPLE → 2 × 2 @ 88%", sets: 2, reps: 2, pct: 88, topSq: 1, topBe: 1, mid: 1, cr: 2, spr: 5, acc: 3, nor: [3, 5], tb: tbB("3 × 2 @ 88%", 3, 2, 88), pp: { bench: 1 }, z2wed: 20, eng: "vo2", sim: SIMB[4] });
wk(10, { sc: "2 × 4 @ 65% — deload", sets: 2, reps: 4, pct: 65, cr: 1, spr: 3, sprPct: 90, acc: 2, nor: [2, 3], tb: tbB("2 × 3 @ 65%", 2, 3, 65), pp: tbB("2 × 3 @ 65%", 2, 3, 65), vec: 2, js: [2, 4], z2wed: 20, eng: "easy", sim: SIMB[5], dl: 1, sled: 3 });
[11, 12, 13, 14].forEach((w, i) => wk(w, { sc: "JUMP CIRCUIT LEADS · 2 × 2 @ 88% after", sets: 2, reps: 2, pct: 88, cpct: 88, cr: 4, spr: [3, 4, 5, 5][i], acc: 3, nor: [3, 5],
  tb: tbB("3 × 3 @ 80% — bar speed", 3, 3, 80), pp: tbB("3 × 3 @ 80% — bar speed", 3, 3, 80), vec: 4, jump: "depth", js: [4, 5], bound: "cont",
  eng: ["vo2", "lac", "rz", "vo2"][i], sim: [{ rest: 60 }, { rest: 45 }, { rest: 60 }, { rest: 60, tested: 1 }][i], upperC: 1, lowerLead: 1, bw: i + 1 }));
wk(15, { sc: "2 × 2 @ 85%", sets: 2, reps: 2, pct: 85, cr: 2, spr: 3, acc: 2, nor: [2, 4], tb: tbB("2 × 2 @ 85%", 2, 2, 85), pp: tbB("2 × 2 @ 85%", 2, 2, 85), vec: 2, jump: "depth", js: [2, 5], bound: "cont", eng: "rz3", sim: { rounds: 3, rest: 60 }, tp: 1 });
wk(16, { sc: "1 × 2 @ 85%", sets: 1, reps: 2, pct: 85, bsc: "2 × 2 @ 85%", bsets: 2, cr: 1, spr: 3, acc: 1, nor: null, tb: tbB("1 × 2 @ 80%", 1, 2, 80), pp: null, vec: 2, jump: "depth", js: [2, 3], bound: "cont", z2wed: 20, z2sun: 30, eng: "easy15", sim: SIMB[5], throw: [3, 3], tp: 1, test: 1 });
wk(17, { sc: "NO OPTIMAL FIGHTER VOLUME", hell: 1, eng: null, sim: SIMB[5] });
wk(18, { sc: "2 × 5 @ 70% — reload", sets: 2, reps: 5, pct: 70, cr: 1, spr: 3, sprPct: 90, acc: 2, nor: [2, 3], tb: tbB("2 × 3 @ 65%", 2, 3, 65), pp: tbB("2 × 3 @ 65%", 2, 3, 65), vec: 2, js: [2, 4], eng: "easy", sim: SIMB[5], dl: 1, sled: 3, reload: 1 });
const ENG2 = { 1: "lac", 2: "rz", 3: "vo2", 4: "lac", 5: "easy", 6: "lac", 7: "rz", 8: "vo2", 9: "lac", 10: "easy", 11: "lac", 12: "rz", 13: "vo2", 14: "lac", 15: "easy", 16: null, 17: null, 18: "easy" };
const pqB = (sc, pct, sets, reps, fast) => ({ sc, pct, sets: sets || 3, reps: reps || 3, fast: !!fast });
/* v1.5: the pause squat is a percentage of the BACK-SQUAT max, and a two-second
   pause takes 10–15% off what you can lift — so this column runs 65–75%, easy
   weeks 60%, and never goes above 75%. The speed squat is unchanged at 70%. */
const PQ = { 1: pqB("3 × 3 @ 65%", 65), 2: pqB("3 × 3 @ 68%", 68), 3: pqB("3 × 3 @ 70%", 70), 4: null, 5: pqB("2 × 3 @ 60% — easy week", 60, 2), 6: pqB("3 × 3 @ 70%", 70), 7: pqB("3 × 3 @ 72%", 72), 8: pqB("3 × 3 @ 75%", 75), 9: null, 10: pqB("2 × 3 @ 60% — easy week", 60, 2),
  11: pqB("SPEED 3 × 3 @ 70%", 70, 3, 3, 1), 12: pqB("SPEED 3 × 3 @ 70%", 70, 3, 3, 1), 13: pqB("SPEED 3 × 3 @ 70%", 70, 3, 3, 1), 14: pqB("SPEED 3 × 3 @ 70%", 70, 3, 3, 1), 15: pqB("2 × 2 @ 70%", 70, 2, 2), 16: null, 17: null, 18: pqB("2 × 3 @ 60% — reload", 60, 2) };
Object.keys(R).forEach((w) => { R[w].eng2 = ENG2[w] === undefined ? null : ENG2[w]; R[w].pq = PQ[w] || null; });

/* ---------------- CAMP MODE ----------------
   ON, the ten-week camp runs in place of Optimal Fighter Classic: its own
   dated week table, its own session pages, its own tests, counting from
   its own start date. OFF, the Fighter is exactly as it was.
   THE EDGE rides on PREP and CAMP: on unless the switch in settings is
   off, and off for the rest of any week the check records a second
   yellow morning in.                                                   */
const PHYSIQUE_VARIANTS={history:[]};
const MODE = { program: "fighter", camp: false, lastTen: false, prep: false, trans: false, pre: false, spp: false, mac: null };
const EDGE = { manual: true, ready: {} };
/* What last week's log says about this week: Sunday's joint scores for
   the tendon gate, Tuesday's jump checks for the guardrail, and the
   profiles for the ballistic loads. Set from the app's state before
   anything reads a prescription. */
const GATE = { log: {}, profiles: null, source: null };
/* The season the builder made, rebuilt whenever a plan changes. Every
   prescription and every date reads it from here. */
const SEASON = { s: null };
/* OPTIMAL FIGHTER · MOVE: the Monday its week 1 began, set from the settings */
const MOVE = { start: MOVE_SINCE };
const seasonRow = (mac, kw) => (SEASON.s ? rowByKey(SEASON.s, mac, kw) : null);
const prevRow = (row) => (row && SEASON.s && row.seq > 0 ? SEASON.s.rows[row.seq - 1] : null);
/* MOVE's standards, as the log keeps them: the test week's sheet, and the
   back hold from Sunday's session */
const moveVal = (lg, wkKey, id) => { const e = id === "mv11" ? lg[wkKey + "-sun-mv11"] : lg[wkKey + "-range-" + id]; return e ? e.w : ""; };
/* the last MOVE test before a row (the row's own week not counted) */
const lastMoveTest = (row) => { let r = prevRow(row);
  for (let i = 0; r && i < 40; i++, r = prevRow(r)) { const mw = r.mon ? moveWeekOf(r.mon, MOVE.start) : null; if (!mw) return null;
    if (isMoveTestWeek(mw)) return "m" + r.mac + "w" + r.kw; }
  return null; };
/* THE JEFFERSON CURL'S GATE, from the log: the last back hold and toe
   touch, and the four Sundays before this week with no back pain */
const jeffOn = (row) => { const k = lastMoveTest(row); if (!k) return false;
  const scores = []; let r = prevRow(row);
  for (let i = 0; r && i < 4; i++, r = prevRow(r)) { const e = GATE.log["m" + r.mac + "w" + r.kw + "-sun-wr_lb"]; scores.push(e ? e.w : ""); }
  return jeffersonGate({ backHold: moveVal(GATE.log, k, "mv11"), palms: moveVal(GATE.log, k, "mv5"), toeCm: moveVal(GATE.log, k, "mv5_cm"), backScores: scores }); };
/* OPTIMAL FIGHTER · MOVE in every program: a row's MOVE week, its tendon week
   and the Jefferson curl's gate, by the row's Monday. Not under `mon`,
   which a row's ticks are dated by. */
const JEFF = new WeakMap();
const jeffMemo = (row) => { const h = JEFF.get(row); if (h && h.log === GATE.log && h.start === MOVE.start) return h.v;
  const v = jeffOn(row); JEFF.set(row, { log: GATE.log, start: MOVE.start, v }); return v; };
/* THE EARLY START (brief 51). The changes of Monday 14 December 2026 —
   the tendon system, primal movement, the third tendon session at home,
   the abs moved up and the pairs, and THE CUTS — were started three days
   early, at the user's word on Friday 11 December. Friday 11, Saturday 12
   and Sunday 13 December keep their own week: its number, its
   percentages, its MOVE week. They read those changes as the week of 14
   December does: the tendon work's week is that Monday's (so the system's
   week 1, eased in), and the cuts are on. Every day does its own sum, as
   a comeback week's days do (rxFor); the week views read the week as
   written; Monday 7 to Thursday 10 December stay as they were trained. */
export const EARLY = { from: "2026-12-11", to: "2026-12-13", as: "2026-12-14" };
export const earlyIso = (d) => !!d && d >= EARLY.from && d <= EARLY.to;
/* the Monday a row's dated changes are read by: its own, but on an early day */
const gateMon = (row, early) => (early ? EARLY.as : row && row.mon);
const moveOf = (row, early) => { const mw = row && row.mon ? moveWeekOf(row.mon, MOVE.start) : null;
  return Object.assign({ mw, tw: mw ? tendonWeekOf(gateMon(row, early)) : 0, jeff: mw && movePhase(mw) === "own" ? jeffMemo(row) : false, au: auditOn(row && row.mon) }, early ? { early: 1 } : null); };
/* the classic's weeks have no rows: its Monday is counted from its start.
   The audit's changes run by the same Monday, with or without MOVE. */
const classicMove = (rx, mac, w) => { const c = SEASON.cstart; if (!c || !c.start) return rx;
  const mon = iso(addWeeks(mondayOf(parseISO(c.start)), ((mac - c.base) * c.L) + (w - 1)));
  const mw = moveWeekOf(mon, MOVE.start), au = auditOn(mon);
  return mw || au ? Object.assign({}, rx, mw ? { mw, tw: tendonWeekOf(mon), jeff: false } : {}, au ? { au } : {}) : rx; };
/* which program a row runs */
const MAC_PROGRAM = { P: "prep", C: "camp", T: "transition", H: "transition", B: "camp", S: "spp" };
/* Point MODE at a row's program before anything reads a prescription.
   The weeks the head check holds (H) are the transition's. The Fighter
   keeps its macrocycle number, for the Sunday check it reads. */
/* (brief 63) the programme the app is running, as the calisthenics lines know it */
const progNow = () => (MODE.trans ? "trans" : MODE.prep ? "prep" : MODE.camp ? "camp" : MODE.spp ? "spp" : "fighter");
function setModeFor(mac) {
  if (MAC_PROGRAM[mac]) {
    Object.assign(MODE, { program: MAC_PROGRAM[mac], prep: mac === "P", camp: mac === "C" || mac === "B", trans: mac === "T" || mac === "H", pre: mac === "B", spp: mac === "S", mac, fmac: null, lastTen: false });
  } else Object.assign(MODE, { program: "fighter", prep: false, camp: false, trans: false, pre: false, spp: false, mac: null, fmac: typeof mac === "number" ? mac : null });
}
const LASTTEN_INTRO = "Week table numbers stop; every lift goes to 2 sets at 70%, fast; no sprints, no depth jumps, no Nordics inside the last seven days; the jump circuit becomes box jumps only. The two power doses stay because they keep the nervous system sharp without costing anything. The last heavy thing you do is nine days out. The fuel plan's \"making weight\" section runs the food.";

const lastTenRx = (rx) => {
  const two = "2 sets @ 70% — fast";
  return Object.assign({}, rx, {
    sc: two, pct: 70, sets: 2, bsc: two, bsets: 2, topSq: 0, topBe: 0, upperC: 0,
    tb: { sc: two, sets: 2, reps: rx.tb && rx.tb.reps ? rx.tb.reps : 2, pct: 70 },
    pp: rx.pp && rx.pp.sc ? { sc: two, sets: 2, reps: rx.pp.reps || 2, pct: 70 } : rx.pp,
    pq: rx.pq ? { sc: two, sets: 2, reps: rx.pq.reps || 2, pct: 70, fast: 1 } : rx.pq,
    cr: 1, cpct: 70, boxOnly: 1, lastTen: 1,
  });
};
const baseRxFor = (w) => R[w] || R[1];
/* Fighter's one-arm landmine push press, from the audit's week: the week's
   push press sets and reps, each side; week 1, with no ramp to find a
   number, runs week 2's 4 × 3 */
const fLm = (rx) => (rx.pp && rx.pp.sc ? { sets: rx.pp.sets || 4, reps: rx.pp.reps || 3 } : { sets: 0, reps: 0 });
/* A week of the season, as the builder writes it. The block phase names
   the week; the lift phase names what the bar does inside it. */
const seasonRxFor = (mac, w, edge, early, sore, iso0) => {
  const row = seasonRow(mac, w);
  if (!row) return mac === "P" ? Object.assign({}, prepRx(1), { w, lift: "slow", ph: "accumulate", doc: 1, prep: 1 }) : mac === "S" ? Object.assign({}, sppRx(1), { w, kw: w, doc: 1, spp: 1 }) : mac === "T" || mac === "H" ? transRx(w) : { w, ph: "c1", pre: 1 };
  const rx = rowRx(row, edge);
  /* a sore joint reads weeks from GUARD_SINCE, like the rest of the guard */
  if (row.mon < GUARD_SINCE) sore = null;
  /* THE CUTS, from Monday 14 December (brief 51): rx.lean, in Strength, Power and Physique and in Prep (spp.js, prep.js) */
  const gm = gateMon(row, early), lean = !!gm && gm >= LEAN_SINCE;
  if (row.program === "prep") return gated(Object.assign({}, rx, { w, kw: w, lift: rx.ph, ph: prepPhaseOf(rx.doc), bw: null, prep: 1, lean }, moveOf(row, early)), "P", w, sore, iso0);
  if (row.program === "spp") { const mw = moveWeekOf(row.mon, MOVE.start);
    return gated(sppLean(sppAudit(Object.assign({}, rx, { w, kw: w, bw: null, spp: 1, mon: row.mon, mw, jeff: mw && movePhase(mw) === "own" ? jeffOn(row) : false, lean,
      eb: !!row.mon && row.mon >= ENGINE_SINCE, tw: mw ? tendonWeekOf(gm) : 0, au: !!row.mon && row.mon >= AUDIT_SINCE,
      /* the trim, from Monday 30 November, and Sunday's swaps, from Monday 7 December (spp.js) */
      fit: !!row.mon && row.mon >= FIT_SINCE, sw: !!row.mon && row.mon >= SWAP_SINCE, trim: !!row.mon && row.mon >= TRIM_SINCE }, early ? { early: 1 } : null))), "S", w, sore, iso0); }
  if (row.program === "camp" || row.program === "pre") return gated(Object.assign({}, rx, { kw: w }, moveOf(row, early)), "C", w, sore, iso0);
  /* the weeks between fights: the guard alone */
  return guardFlags(Object.assign({}, rx, { kw: w }, moveOf(row, early)), gateOf(sundayScores(mac, w), sore), row, sore);
};
/* Sunday's gate, with what the athlete has said is sore today on top: a pain that starts in the week takes off everything
   either gate would, until it's better (SORE TODAY, guard.js) */
const gateOf = (sc, sore) => { const g = tendonGate(sc); return sore && sore.length ? { noJumps: true, noFlying: true, nordicPF: g.nordicPF || sore.indexOf("ham") >= 0 } : g; };
/* THE TENDON GATE, from the Sunday check, separately from the colours:
   Achilles or knee at 3 or more — no reactive jumps next week, the tendon
   holds carried on; back under 3, the jumps restart one stage down for a
   week. Hamstring at 3 or more — no flying sprints, and the Nordics only
   if they're pain-free. And the ballistic rows load at the peak-power
   load the last profile found. */
const sundayScores = (mac, week, back) => {
  /* the week `back` weeks before (one, unless asked), whichever program it was */
  const n = back || 1;
  let pm, pw;
  const row = MAC_PROGRAM[MODE.mac || mac] ? seasonRow(MODE.mac || mac, week) : null;
  if (row) { let pr = row; for (let i = 0; i < n && pr; i++) pr = prevRow(pr); if (!pr) return {}; pm = pr.mac; pw = pr.kw; }
  else { if (week - n < 1) return {}; pm = mac; pw = week - n; }
  const pre = pm === "C" || pm === "B" ? "cwr_" : "wr_", at = (id) => (GATE.log["m" + pm + "w" + pw + "-sun-" + pre + id] || {}).w;
  return { ach: at("ach"), kn: at("kn"), ham: at("ham"), el: at("el"), sh: at("sh"), wr: at("wr") };
};
function guardFlags(o, g, row, sore) {
  if (!row || !row.mon || row.mon < GUARD_SINCE) return o;
  o.guardOn = 1;
  if (sore && sore.length) o.soreToday = sore;
  /* the week's running goes on the bike: the 4 × 4 has a bike version already, and the easy runs say so */
  if (g.noJumps) Object.assign(o, { noImpact: 1, noFlying: 1, speed: false }, sppTread(o) ? { e: spp44Short(o) ? "vo2s" : "vo2" } : {});
  if (g.noFlying) o.noSprint = 1;
  return o;
}
function gated(rx, mac, week, sore, iso0) {
  const sc = sundayScores(mac, week), g = gateOf(sc, sore);
  const o = Object.assign({}, rx, { btPct: ballisticPct(GATE.profiles, "bthrow", GATE.source), tjPct: ballisticPct(GATE.profiles, "tbjump", GATE.source) });
  if (rx.jump) {
    if (g.noJumps) Object.assign(o, { noJumps: 1 });
    else if (tendonGate(sundayScores(mac, week, 2)).noJumps) Object.assign(o, { jump: stageDown(rx.jump), restart: 1 });
    else if (soreEased(GATE.log, iso0)) Object.assign(o, { jump: stageDown(rx.jump), restart: "sore" });
  }
  if (g.noFlying) Object.assign(o, { noFlying: 1, speed: false });
  if (g.nordicPF) o.nordicPF = 1;
  /* THE GUARD (guard.js), for weeks from GUARD_SINCE: a sore Achilles or knee takes off every jump and sprint, not the
     reactive jumps alone, and the heaviest-five tests of that leg; a sore hamstring takes off the build-ups and the sled too */
  guardFlags(o, g, seasonRow(MODE.mac || mac, week), sore);
  /* Achilles or knee at 3 or more: the lower pushes carry on at 7 out of 10 */
  if (g.noJumps) o.pushGate = 1;
  /* an elbow or a shoulder at 4 or more: next week's dips become push-ups and
     the circuits drop their curls and triceps work */
  /* the tendon system's gates (tendons.js): a shoulder at 3 or more, the
     shoulder three at 7 out of 10 or four left; an elbow or a wrist, the
     forearm five */
  if (Number(sc.sh) >= 3) o.shGate = 1;
  if (Number(sc.el) >= 3 || Number(sc.wr) >= 3) o.armGate = 1;
  if (Number(sc.el) >= 4) o.elbow4 = 1;
  if (Number(sc.sh) >= 4) o.sh4 = 1;
  if (o.elbow4 || o.sh4) o.upper4 = 1;
  return o;
}
/* Tuesday's jump check: the best height against the four Tuesdays before */
const JUMP_ID = { P: "p_jumpbj", C: "c_jumpbj" };
const jumpNum = (mac, w) => { const e = GATE.log["m" + mac + "w" + w + "-tue-" + JUMP_ID[mac]]; const n = e ? Number(String(e.w || "").replace(",", ".")) : NaN; return n > 0 ? n : null; };
const jumpAvg = (mac, week) => { const p = []; for (let w = Math.max(1, week - 4); w < week; w++) { const n = jumpNum(mac, w); if (n != null) p.push(n); } return p; };
const jumpFlag = (mac, week) => jumpYellow(jumpNum(mac, week), jumpAvg(mac, week));
const transRx = (w) => ({ w, ph: "trans", trans: 1, doc: w });
/* THE EDGE's guardrail: the day of the week (Monday 0) the second yellow
   morning fell on, or -1. The count is the week's own, so it starts again
   every Monday. */
const edgeCutFor = (week) => {
  const mac = MODE.mac || (MODE.prep ? "P" : "C");
  const jy = jumpFlag(mac, week);
  return edgeCutIndex(DAYS.map((d) => { const l = EDGE.ready[dayKey(mac, week, d)] || "";
    return d === "tue" && jy && l !== "R" ? "Y" : l; }));
};
/* Is the edge on for this day? With no day — the plan views — it is
   whatever the switch in settings says. */
const edgeOnFor = (week, day) => {
  if (!EDGE.manual) return false;
  if (!day) return true;
  const cut = edgeCutFor(week);
  return cut < 0 || DAYS.indexOf(day) < cut;
};
/* THE COMEBACK WEEK (brief 39): seven days from the day it's started. A
   day inside them reads its week at the comeback dose — spp.js's in
   Strength, Power and Physique, builder.js's in a camp, with nothing of
   the Edge's. The week views read the week as written; every day does
   its own sum. */
const COMEBACK = { spans: [] };
const comebackRow = (w, day) => { if (!COMEBACK.spans.length || !day || !MODE.mac) return null;
  const row = seasonRow(MODE.mac, w); if (!row || !row.mon || (row.program !== "spp" && row.program !== "camp")) return null;
  const d = addDays(row.mon, DAYS.indexOf(day));
  return COMEBACK.spans.some((x) => d >= x.from && d <= x.to) ? row : null; };
/* is this day of the season's week one of THE EARLY START's? */
const earlyOn = (w, day) => { if (!day || !MODE.mac) return false; const row = seasonRow(MODE.mac, w);
  return !!row && !!row.mon && earlyIso(addDays(row.mon, DAYS.indexOf(day))); };
/* the date a day of the running programme falls on, and what the athlete has said about it: what's sore, and whether it's the
   shorter session. `at` asks for the day as it was under another answer: a card done before something was sore keeps its page. */
const isoOfDay = (w, day) => { if (!day || !MODE.mac) return null; const row = seasonRow(MODE.mac, w); return row && row.mon ? addDays(row.mon, DAYS.indexOf(day)) : null; };
const dayState = (w, day) => { const d = isoOfDay(w, day); return { sore: soreOn(GATE.log, d), short: d && ((GATE.log || {})[dayKey(MODE.mac, w, day) + "-short"] || {}).on ? 1 : 0 }; };
const rxFor = (w, day, at) => {
  if (MODE.mac) { const cb = comebackRow(w, day), is = at || dayState(w, day);
    const rx = seasonRxFor(MODE.mac, w, MODE.trans || MODE.pre ? true : cb ? false : edgeOnFor(w, day), earlyOn(w, day), is.sore, isoOfDay(w, day));
    if (is.short) rx.short = 1;
    /* between two fights the back-in Saturday runs only on a green morning */
    if (MODE.trans) return easyDayRx(rx, day, day ? (EDGE.ready || {})[dayKey(MODE.mac, w, day)] : null);
    return cb ? (cb.program === "spp" ? sppComeback(rx) : campComeback(rx)) : rx; }
  let rx = baseRxFor(w); if (MODE.lastTen) rx = lastTenRx(rx);
  /* the Fighter's Sunday check gates its reactive jumps the same way */
  return MODE.fmac != null ? gated(classicMove(rx, MODE.fmac, w), MODE.fmac, w) : rx;
};
/* the running program's line for a week — the header, the day and the
   week map all read this one */
const titleFor = (week) => { const row = MODE.mac ? seasonRow(MODE.mac, week) : null;
  return programTitle(MODE.program, row ? row.idx || week : week, (PH[rxFor(week).ph] || {}).n); };

/* ---------- timer step builders ---------- */
const STOP_STEP = "Past the fight: log this round on the card. Under " + STOP_PCT + "% of round one, or your posture gone, and it was the last.";
function steps(kind, o) {
  const S = [], W = (l, s, c) => S.push({ l, s, t: "w", c }), Rs = (l, s, c) => S.push({ l, s, t: "r", c });
  /* the steady pace between a round's bursts: shown as a rest, timed and sounded as part of the round */
  const Rin = (l, s, c) => S.push({ l, s, t: "r", c, inR: true });
  o = o || {};
  if (kind === "adaptive-work" || kind === "adaptive-interval") return adaptiveClockSteps(kind,o);
  if (kind === "sim") { const r = o.rounds || 6, rest = o.rest == null ? 60 : o.rest;
    for (let i = 1; i <= r; i++) { if (o.arms) { W("RD " + i + " · MIN 1 — ASSAULT BIKE, ARMS ONLY", 60, "Feet on the pegs."); W("RD " + i + " · MIN 2 — ASSAULT BIKE, ARMS AND LEGS", 60, "Feet back on the pedals."); }
      else { W("RD " + i + " · MIN 1 — SKIERG", 60); W("RD " + i + " · MIN 2 — ASSAULT BIKE", 60); }
      W("RD " + i + " · MIN 3 — " + (i % 2 ? "LANDMINE PUNCHES" : "MED-BALL SLAMS") + (o.max3 ? " · MAXIMAL" : ""), 60); if (i < r && rest > 0) Rs("REST — ROUND-RECOVERY BREATHING · 2 SIGHS, THEN IN 3 OUT 6", rest); } }
  else if (kind === "vo2") { const r = (o.n || 4) - (o.short ? 1 : 0);
    /* Strength, Power and Physique's 4 × 4 runs its own easy minutes either side */
    if (o.wu) Rs("EASY — " + o.wu + " MINUTES", o.wu * 60);
    for (let i = 1; i <= r; i++) { W("INTERVAL " + i + " — 90–95% HRMAX", 240); if (i < r) Rs("EASY", 180); }
    if (o.cd) Rs("EASY — " + o.cd + " MINUTES TO FINISH", o.cd * 60); }
  else if (kind === "lac") { const blocks = o.blocks || 2, base = o.reps || 3;
    for (let b = 1; b <= blocks; b++) { const reps = o.short && b === blocks ? base - 1 : base;
      for (let i = 1; i <= reps; i++) { W("BLOCK " + b + " · REP " + i + " — MAX", 40); if (i < reps) Rs("REST", 80); }
      if (b < blocks) Rs("BETWEEN BLOCKS", 300); } }
  else if (kind === "mod") { for (let i = 1; i <= 4; i++) { W("INTERVAL " + i + " — SHORT SENTENCES POSSIBLE", 180); if (i < 4) Rs("EASY", 180); } }
  else if (kind === "tempo") { const n = o.reps || 10; for (let i = 1; i <= n; i++) { W("MINUTE " + i + " OF " + n + " — HARD BUT CONTROLLED, ~70%", 60); if (i < n) Rs("EASY", 60); } }
  else if (kind === "thr") { for (let i = 1; i <= 2; i++) { W("THRESHOLD " + i + " — SHORT PHRASES ONLY", 480); if (i < 2) Rs("EASY", 180); } }
  else if (kind === "bursttest") { for (let i = 1; i <= 10; i++) { W("BURST " + i + " OF 10 — FLAT OUT", 6, i === 1 ? "Write this one down." : i === 10 ? "Write this one down — the last against the first." : ""); if (i < 10) Rs("EASY · " + i + " OF 10 DONE", 30); } }
  else if (kind === "ergrounds") { const r = o.rounds || 7, rest = o.rest == null ? 60 : o.rest, len = (o.mins || 3) * 60;
    for (let i = 1; i <= r; i++) { W("ROUND " + i + " OF " + r + " — FIGHT PACE", len, i === 1 || i === r ? "Write this round's output down." : "");
      if (i < r) Rs("THE CORNER MINUTE — 2 SIGHS, THEN NOSE ONLY, IN 3 OUT 6", rest, o.R && i > o.R ? STOP_STEP : "Stood up, hands off the knees."); } }
  else if (kind === "csim") { const rest = o.rest == null ? 60 : o.rest, third = Math.round((o.mins || 3) * 20);
    /* the double: one past the fight, five minutes easy, then the fight again */
    const parts = o.double ? [o.double.a, o.double.b] : [o.rounds || 6];
    /* past the fight's own rounds — and the whole second set of the double — the stop rule watches every round */
    const watched = (pi, i) => !!o.R && !o.pace && (pi > 0 || i > o.R);
    parts.forEach((r, pi) => {
      if (pi > 0) Rs("FIVE MINUTES EASY — THEN THE FIGHT AGAIN", (o.double.easy || 5) * 60, (watched(0, o.double.a) ? STOP_STEP + " " : "") + "Easy, nose only. The second half is your fight's rounds.");
      for (let i = 1; i <= r; i++) {
        const tag = (o.double ? (pi ? "SECOND · " : "FIRST · ") : "") + "RD " + i;
        if (o.pace) W((o.double ? tag : "ROUND " + i + " OF " + r) + " — FIGHT PACE", third * 3);
        else if (o.arms) { W(tag + " · FIRST THIRD — ASSAULT BIKE, ARMS ONLY", third, "Feet on the pegs."); W(tag + " · SECOND THIRD — ASSAULT BIKE, ARMS AND LEGS", third, "Feet back on the pedals."); W(tag + " · LAST THIRD — MED-BALL SLAMS OR THE BAG", third); }
        else { W(tag + " · FIRST THIRD — SKIERG", third); W(tag + " · SECOND THIRD — ASSAULT BIKE", third); W(tag + " · LAST THIRD — MED-BALL SLAMS OR THE BAG", third); }
        if (i < r) Rs("THE CORNER MINUTE — 2 SIGHS, THEN NOSE ONLY, IN 3 OUT 6", rest, watched(pi, i) ? STOP_STEP : "Stood up, hands off the knees. Relaxed jaw, shoulders down."); } }); }
  else if (kind === "rz") { /* repeat bursts — the flurry, trained. Strength, Power and Physique's
       Tuesday bursts give their own count and seconds, and easy minutes either side */
    const sets = o.sets == null ? 2 : o.sets, n = (o.n || 8) - (o.short ? 1 : 0);
    if (o.wu) Rs("EASY — " + o.wu + " MINUTES", o.wu * 60);
    for (let st = 1; st <= sets; st++) {
      for (let i = 1; i <= n; i++) {
        if (o.secs) W("BURST " + i + " OF " + n + " — FLAT OUT", o.secs, o.secs + " seconds, everything you have.");
        else W("SET " + st + " · BURST " + i + " OF " + n + " — ABSOLUTE MAXIMUM", 7, "6–8 seconds, everything you have.");
        if (i < n) Rs("EASY SPINNING · " + i + " OF " + n + " DONE", 40, BURST_RULE);
      }
      if (st < sets) Rs("5 FULL MINUTES EASY — BETWEEN SETS", 300, "Set " + st + " done. Sit up, nose breathe, let it refill.");
    }
    if (o.cd) Rs("EASY — " + o.cd + " MINUTES TO FINISH", o.cd * 60); }
  else if (kind === "pressure") { /* Strength, Power and Physique's pressure rounds: through each
       round a burst all out every `every` seconds, a steady pace between, then a minute's rest */
    const r = o.rounds || 3, every = o.every || 20, secs = o.secs || 5, n = Math.floor((o.mins || 3) * 60 / every), rest = o.rest == null ? 60 : o.rest;
    if (o.wu) Rs("EASY — " + o.wu + (o.wu === 1 ? " MINUTE" : " MINUTES"), o.wu * 60, "Then round 1: a burst every " + every + " seconds, a steady pace between.");
    /* from Monday 23 November the last third of every round is arms only,
       feet on the assault bike's pegs */
    const arm0 = o.arms ? Math.floor(n * 2 / 3) : n;
    for (let i = 1; i <= r; i++) {
      for (let j = 1; j <= n; j++) {
        const arms = j > arm0;
        W("BURST " + j + " OF " + n + (arms ? " — ARMS ONLY, ALL OUT" : " — ALL OUT"), secs, secs + " seconds, everything you have.");
        Rin("ROUND " + i + " OF " + r + (arms ? " · ARMS ONLY, STEADY — NEVER STOP" : " · STEADY — NEVER STOP"), every - secs,
          o.arms && j === arm0 ? "Next burst: feet on the pegs, arms only, to the end of the round." : arms ? "Feet on the pegs. The arms keep working." : "A pace you could hold for the round.");
      }
      if (i < r) Rs("REST — " + (rest === 60 ? "1 MINUTE" : rest + " SECONDS"), rest, "Round " + i + " done. Next, round " + (i + 1) + ".");
    }
    if (o.cd) Rs("EASY — " + o.cd + (o.cd === 1 ? " MINUTE" : " MINUTES TO FINISH"), o.cd * 60, o.arms && o.cd === 1 ? "Clear the bike's screen. Next: the arms-only test." : undefined); }
  else if (kind === "armtest") { /* three minutes on the arms alone for the biggest total, then easy */
    W("ARMS ONLY — " + (o.mins || 3) + " MINUTES, THE BIGGEST TOTAL YOU CAN MAKE", (o.mins || 3) * 60, "Feet on the pegs, legs still. Start hard and hold on.");
    if (o.cd) Rs("EASY — " + o.cd + " MINUTES TO FINISH", o.cd * 60, "Log the total on the screen and your peak heart rate."); }
  else if (kind === "nasal") { for (let i = 1; i <= 4; i++) W("NOSE ONLY · MIN " + (i * 2 - 1) + "–" + i * 2 + " — RAISE THE PACE", 120); }
  else if (kind === "settle") { W("EYES CLOSED — FIND THE BREATH AT THE NOSTRILS", 60); }
  else if (kind === "postmax") { W("SIT · EYES CLOSED · FIND THE BREATH AT THE NOSTRILS", 180); }
  else if (kind === "recovery") { W("STAND UP · HANDS OFF THE KNEES", 4);
    for (let i = 0; i < 2; i++) { W("SIGH " + (i + 1) + " — FULL BREATH IN, SHORT SIP, LONG EXHALE", 10); }
    for (let i = 0; i < 4; i++) { W("NOSE ONLY — IN 3, OUT 6", 9); } }
  else if (kind === "z2") { W(o.label || "ZONE 2 — CONVERSATIONAL", (o.min || 30) * 60); }
  else if (kind === "contrast") { const r = o.rounds || 3, items = o.items || ["BACK SQUAT — 2 REPS", "BOX JUMP ×3", "TRAP BAR JUMP ×3"];
    for (let i = 1; i <= r; i++) { items.forEach((it, j) => { W("RD " + i + " · " + it, j === 0 ? 40 : 20); if (j < items.length - 1) Rs("20s", 20); }); if (i < r) Rs("BETWEEN ROUNDS", o.rest || 165); } }
  else if (kind === "vec") { const r = o.rounds || 3, ex = ["SHOT-PUT 4/SIDE", "DIAGONAL 4/SIDE", "HOOK THROW 4/SIDE", "LANDMINE PUNCH 5/SIDE"];
    for (let i = 1; i <= r; i++) { ex.forEach((e, j) => { W("RD " + i + " · " + e, 40); if (j < ex.length - 1) Rs("45s", 45); }); if (i < r) Rs("BETWEEN ROUNDS", 90); } }
  else if (kind === "iso") { for (let s = 1; s <= 3; s++) { for (let i = 1; i <= 3; i++) { W("SET " + s + " · REP " + i + " — MAX INTENT", 3); if (i < 3) Rs("15s", 15); } if (s < 3) Rs("BETWEEN SETS", 120); } }
  else if (kind === "cluster") { const n = o.sets || 5, lab = (o.lift || "THE BAR") + (o.pct ? " @ " + o.pct : "");
    for (let i = 1; i <= n; i++) {
      W("SET " + i + " OF " + n + " · 2 REPS — " + lab + ", FAST", 12);
      Rs("ON THE PINS — 20 SECONDS", o.pin || 20, "The bar down. Breathe. Two more.");
      W("SET " + i + " OF " + n + " · 2 MORE — FAST", 12, "A rep under the threshold ends the set.");
      if (i < n) Rs("BETWEEN SETS", o.rest || 180); } }
  else if (kind === "drivepunch") { const r = o.rounds || 3;
    for (let i = 1; i <= r; i++) { W("ROUND " + i + " · DRIVE HOLD — FROM YOUR STANCE", 10, "Through the rear leg, the trunk braced, breathing out.");
      W("ROUND " + i + " · PUNCH HOLD — LEAD HAND", 4, "Wrist dead straight, the arm just short of straight.");
      W("ROUND " + i + " · PUNCH HOLD — REAR HAND", 4);
      if (i < r) Rs("REST", 30); } }
  else if (kind === "hold") { const r = o.sets || 3; for (let i = 1; i <= r; i++) { W((o.label || "HOLD") + " " + i, o.secs || 20); if (i < r) Rs("REST", o.rest || 30); } }
  /* a circuit, or Monday's pair: every exercise said as it starts, the next
     one named in the gap, the round's rest after it. An exercise with an
     upto runs in that many rounds only. */
  else if (kind === "circuit") { const r = o.rounds || 3, its = o.items || [], btw = o.between == null ? 20 : o.between;
    for (let i = 1; i <= r; i++) {
      const here = its.filter((it) => !it.upto || i <= it.upto);
      here.forEach((it, j) => { W("RD " + i + " · " + it.l, it.s || 40); if (j < here.length - 1) Rs("NEXT · " + here[j + 1].l, btw); });
      if (i < r) Rs("ROUND " + i + " DONE — REST", o.rest || 90, "Next: " + its.filter((it) => !it.upto || i + 1 <= it.upto).map((it) => it.l.toLowerCase()).join(", ") + ".");
    } }
  /* a rest with the power block's jumps or throws in it: 90 seconds, the
     three, then two minutes */
  else if (kind === "rest") { if (o.then) { Rs("REST — THEN " + String(o.then).split(" — ")[0], o.a || 90); W(o.then, o.w || 15); Rs("REST", o.b || 120); } else Rs("REST", o.secs || 90); }
  return S;
}

/* ---------- v1.4's functional layer, written once ---------- */
const GETUP_N = "Turkish get-up";
const GETUP_S = "2 per side, light — lie on your back with a kettlebell pressed up in the right hand, right knee bent, left arm and leg out at 45°. Roll up onto the left elbow, then the left hand; lift the hips high, sweep the left leg back under you to a kneeling position, windmill the trunk upright, stand up — the bell never stops pointing at the ceiling and your eyes never leave it. Then reverse every step to the floor. That's one.";
const GETUP_LOAD_N = "Loading";
const GETUP_LOAD = "start with 8–12 kg; 16 is the working weight; 24 is the test";
const GETUP_WHY = "Slow, and nothing about it is a strength move on a Saturday morning — it's the whole body agreeing on how to get off the floor, and the best shoulder-and-hip integration lift there is.";
const CRAWL_N = "Bear crawls · 2 min";
const CRAWL_S = "on hands and feet, knees an inch off the floor and staying there, back flat as a table, opposite hand and foot moving together, small steps. 10 metres forward, 10 metres backward, four times.";
const CRAWL_WHY = "Loads the shoulder and trunk in a pattern the body hasn't done since you were two, and it's the bridge between the handstand and the get-up.";

/* ---------- protocols (written once, referenced by name) ---------- */
const PROTO = {
  SH: { n: "Warm-up · shoulders", s: "8 min · Mon", c: C.cobalt, note: "The bench ramp is part of the warm-up — rest about a minute between those sets, so the first working set is already warm.",
    i: [["Back on the floor, feet on a bench", "5 breaths — in 4s, out 8s"], ["Band pull-apart", "×20 — arms straight, pull until it touches your chest"], ["Band external rotation", "×15/arm — elbow pinned to the ribs"], ["Wall slide", "×10 — forearms never leave the wall"], ["BENCH RAMP", ""], ["Bar", "×10"], ["40%", "×5"], ["60%", "×3"], ["75%", "×2"]] },
  HIP: { n: "Warm-up · get-ups, hips + build-ups", s: "16 min · Sat", c: C.cobalt, note: "Never sprint cold. The get-up opens it; the three build-ups are the sprint warm-up. The squat warm-up sets are not here — they sit inside the squat step, forty minutes later, because forty minutes of sprinting and jumping keeps you warm but it doesn't keep the squat pattern rehearsed.",
    i: [["TURKISH GET-UP · 2 PER SIDE, LIGHT · 4 MIN", ""], [GETUP_N, GETUP_S], [GETUP_LOAD_N, GETUP_LOAD], ["THEN THE HIPS", ""],
      ["90/90 switches", "×5 each way"], ["Hip airplane", "×5/side"], ["Cossack squat", "×6/side"], ["Leg swings", "×10 each — forward-back, then side-to-side"], ["Pogo hops", "2 × 20"], ["SPRINT BUILD-UPS", ""], ["20m @ 60%", "×1"], ["20m @ 75%", "×1"], ["20m @ 90%", "×1"]] },
  GEN: { n: "Warm-up", s: "6 min · Wed", c: C.cobalt, note: "Wednesday adds the trap bar and squat warm-up sets (bar × 5 · 50% × 3 · 65% × 2, then 40% × 3 · 60% × 2).",
    i: [["Easy bike", "3 min"], ["Band pull-apart", "×20"], ["Goblet squat", "×8"], ["Push-up", "×10"], ["90/90 hip switch", "×5 each way"], ["Pogo hops", "×20"]] },
  GEN8: { n: "Warm-up · crawls", s: "8 min · Tue and Thu", c: C.cobalt, note: "Thursday's warm-up is the same as Tuesday's, bear crawls included.",
    i: [["Easy bike", "3 min"], ["Band pull-apart", "×20"], ["Goblet squat", "×8"], ["Push-up", "×10"], ["90/90 hip switch", "×5 each way"], ["Pogo hops", "×20"],
      ["THEN BEAR CRAWLS · 2 MIN", ""], [CRAWL_N, CRAWL_S], ["Slow beats fast", "if the hips rock or the knees lift, you've gone too quick"]] },
  SUNWU: { n: "Warm-up · get-ups + practice throws", s: "14 min · Sun", c: C.cobalt, note: "Turkish get-ups, then Tuesday's warm-up without the crawls, then the power prep and three easy practice throws of each of the four throws.",
    i: [["TURKISH GET-UP · 2 PER SIDE, LIGHT · 4 MIN", ""], [GETUP_N, GETUP_S], [GETUP_LOAD_N, GETUP_LOAD],
      ["THEN TUESDAY'S WARM-UP, WITHOUT THE CRAWLS", ""],
      ["Easy bike", "3 min"], ["Band pull-apart", "×20"], ["Goblet squat", "×8"], ["Push-up", "×10"], ["90/90 hip switch", "×5 each way"], ["Pogo hops", "×20"],
      ["PLUS", ""], ["Broad jumps", "3 × 2"], ["Med-ball chest passes", "3 × 3 as hard as you can"], ["Bike sprints", "3 × 10 seconds with a minute between"], ["Practice throws", "three EASY throws of each of the four throws"]] },
  CUFF: { n: "Shoulder circuit + band catch", s: "8 min · Mon · 2 rounds, rest 45s", c: C.violet, note: "Every right hand you throw, this muscle group has to brake your arm. This is the only place it gets trained to.",
    i: [["Side-lying external rotation", "12/side — top elbow glued to the ribs"], ["Prone T raise", "×10 — face down on an incline bench, thumbs up"], ["Face pull", "×15 — elbows high, squeeze the back of the shoulders"], ["Wall slide", "×10"], ["BAND DECELERATION CATCH", ""], ["Punch out fast, brake the return", "2 × 8/arm — stop it dead in the last third"]] },
  NECK: { n: "Neck", s: "10 min · Wed and Thu", c: C.violet,
    note: "A stronger, stiffer neck measurably reduces how much your head accelerates when hit. Whether that prevents concussion is not proven. Cheap bet, sound mechanism — and it is not armour: it changes nothing about what you take in sparring.",
    i: [["4-direction holds", "3 × 10s each — palm hard against the forehead and push, the head never moves. Then the back of the head, then each side."], ["Rapid tense", "3 × 6/direction — band resting light pressure on your head, snap from fully relaxed to fully braced in under a second, hold 2s, relax"], ["Perturbation hold", "3 × 20s — band anchored to the rack, brace neutral, tug it in small random pulses from different angles. The head does not move."], ["Catch", "2 × 6/direction — let the band start to pull your head toward the anchor, then stop it dead in the last third"]] },
  HANDS: { n: "Hands", s: "5 min · Tue and Sun", c: C.violet,
    note: "The most common boxing injury is a wrist folding under impact. Five minutes of insurance. Your job covers your grip — no grip work in here.",
    i: [["Knuckle hold", "3 × 20s — push-up position on your fists on a mat, wrist dead straight so forearm and knuckles make one line. Firmer surface over the weeks, the wrist dead straight throughout."], ["Band wrist extension", "2 × 15 — forearm on your knee, palm down, lift the knuckles toward you"]] },
  CALF: { n: "Seated calf raise + Achilles hold", s: "5 min · Tue", c: C.violet,
    note: "The hold is the tendon block, part one. Muscle gets strong in weeks; tendon gets stiff in months, and a heavy still hold is the best-proven way to hurry it. Your Achilles takes every sprint and every depth jump on Saturday. Forty-five seconds a week is the insurance.",
    i: [["Seated calf raise", "3 × 12 · rest 60s — up on the balls of the feet, pause, down slow"],
      ["Achilles hold — STANDING", "one × 45s — on the edge of a step, both feet, a dumbbell in each hand or a bar on your back, as heavy as you can hold dead still. Rise to the top and hold. Knees straight, no bouncing, no sinking."],
      ["Straight knee", "that is the position the Achilles takes every sprint and every landing; a seated hold loads a different muscle into the same tendon and does less for it"]] },
  SPAN: { n: "Spanish squat hold", s: "3 min · Thu", c: C.violet,
    note: "The tendon block, part two: the patellar tendon, which takes every depth jump and every box landing. Same logic as the Achilles hold — a heavy, still, painless load is what makes tendon stiff, and stiff tendon is what turns strength into speed without tearing.",
    i: [["Spanish squat hold", "3 × 30s · rest 30s"],
      ["Set-up", "a thick band around the back of both knees, anchored to the rack in front of you at knee height"],
      ["The hold", "lean back into the band so your shins stay vertical, sit into a half squat — thighs around 45° — and hold, dead still, for 30 seconds"],
      ["It should burn above the kneecap", "it should never hurt inside the knee"]] },
  SPLIT: { n: "Split squat, rear foot elevated", s: "7 min · Thu", c: C.violet,
    note: "Moved here from Saturday: 24 hours after the heavy lower morning, 48 before Saturday's sprints, and before the bike so the reps are clean.",
    i: [["Rear-foot-elevated split squat", "3 × 6–8 each leg · rest 60s (easy weeks and weeks 15–16: 2 sets)"], ["Weak side first", "same weight on both legs — the weaker leg sets the load"], ["Loading", "start at a weight you could do 10 with; add when 8 is clean"]] },
  VEC: { n: "The four punch throws", s: "rest 45s between exercises · 90s between rounds", c: C.brass,
    note: "Straight punches are built on forward drive; hooks on rotation. They're different physical problems, so all four get trained. Ball 3–5 kg: if it isn't flying, it's too heavy. Both sides equally.",
    i: [["Rotational shot-put", "4/side — YOUR STRAIGHT RIGHT. Ball at the shoulder, side-on to a wall. Drive off the back hip, flat and hard. A few from a lower crouch for the body shot."], ["Downward diagonal throw", "4/side — YOUR OVERHAND RIGHT. Ball high outside the shoulder, drive it down and across toward the opposite hip. Back foot pivots, trunk turns AND side-bends."], ["Hook throw", "4/side — YOUR LEAD HOOK. Ball at chest height in bent arms, pivot hard off the lead leg and sling it sideways into the wall."], ["Landmine punch", "5/side — YOUR LOADED STRAIGHT. Drive the hips and PUNCH it up and away — never a slow press. Catch it, go again."]] },
  HOME: { n: "The home block", s: "the morning five · RANGE · the skill block", c: C.violet,
    note: "Two joints you named as your limiting factor: hips and shoulders. Both are limited first by the mid-back, so it goes first. Eight minutes a night was maintenance; this is change. Twenty minutes every evening for twelve weeks, five on waking, four tests every four weeks so the range is a number, then a ten-minute keep for life. Kit: a foam roller, a light band, a kettlebell or dumbbell (8–16 kg), a doorframe pull-up bar if you can fit one, a sofa and a chair. Balance skills are built by frequency: five minutes of handstand four evenings a week beats an hour of it on one. Tap the RANGE line on TODAY for the guided timer, move by move.",
    i: [["THE MORNING FIVE · ON WAKING · 5 MIN", ""],
      ["Controlled joint circles", "the slowest, biggest circle each joint can make under its own power, three each way — ten seconds a circle"],
      ["Neck · shoulders · mid-back · hips · ankles", "in that order, guided on TODAY"],
      ["RANGE · EVERY EVENING · 20 MIN · TWELVE WEEKS, THEN THE KEEP", ""],
      ["0 · Down-regulate", "1 min — on your back, feet on a chair, five slow breaths: in 4, out 8"],
      ["1 · Mid-back — first, always", "5 min — roller extensions, open book 90s/side, thread the needle, loaded rotation"],
      ["2 · Hips", "8 min — 90/90 2 min/side with the internal-rotation lift, couch stretch, cossacks, deep squat hold, hip airplanes"],
      ["3 · Shoulders", "6 min — hang, prayer stretch, sleeper, kettlebell arm bar, wall slides, band external rotations"],
      ["Three things move range", "long holds with a long exhale · contract-relax, five seconds at a third of your strength, three times · strength at the end of the range"],
      ["After twelve weeks — THE KEEP", "10 min — roller extensions, open book, the 90/90 with the lift, the couch stretch, the deep squat hold, the hang and the arm bar. Every evening, for good."],
      ["THE FOUR TESTS · WEEKS 1, 5, 9 AND 13", ""],
      ["90/90 sit · deep squat · wall flexion · hands behind the back", "on the Sunday weekly check — write the eight numbers down"],
      ["THE SKILL BLOCK · MONDAY TO THURSDAY · 6 MIN — after RANGE, before the sit", ""],
      ["Wrists first, always", "circles × 10 each way, then palms flat on the floor and rock forward and back × 10"],
      ["Handstand", "4 min at your level (the Calisthenics section in settings) — the body is one straight line, ribs in, glutes tight, pushing the floor away through the shoulders the whole time"],
      ["Hollow hold", "2 × 20s — on your back, lower back pressed into the floor, arms overhead, legs straight and lifted, one shallow banana"],
      ["Arch hold", "2 × 20s — face down, arms and legs lifted. The two shapes every calisthenics skill is made of."],
      ["Planche leans", "Tuesday and Thursday only, 3 × 15s — a push-up position, then shift the shoulders forward past the wrists as far as they'll go, arms locked, body rigid. Five seconds added per fortnight, never with an elbow that aches."],
      ["FRIDAY EVENING", ""],
      ["RANGE only", "no skill block"],
      ["If you skip it", "nothing shows this week. By week 6 the hips tighten back to where they were, the internal-rotation lift stops moving, and the tests say so in numbers."]] },
};
Object.assign(PROTO, CPROTO, PPROTO, SPPROTO, OPROTO);

/* v1.5 — thirty to forty easy nasal minutes on a weekend afternoon: the
   aerobic base that left with the Friday alarm, put back where it costs no
   sleep. Once a weekend, either day — so ticking it on one day clears both. */
const EASY_HOUR = {
  n: "THE EASY HOUR",
  s: "Thirty to forty minutes easy, nose only, at a pace you could hold a conversation at — a bike, a walk, a swim, whatever's there. Four-plus hours after the session.",
  why: "It's active recovery for legs that just sprinted, and it's the aerobic base that left with the Friday alarm, put back where it costs no sleep. Once a weekend, either day.",
  tag: "30–40 MIN · NOSE ONLY · ONCE A WEEKEND",
};

/* ================================================================
   SESSIONS — the seven pages, in running order, exactly as written.
   item: { n, s, cue, id, k: "wr" (sets) | "out" (one output) | "chk" (tick) | "txt", u, mk, pct, sets, reps, bwp }
   ================================================================ */
const v = (x, rx) => (typeof x === "function" ? x(rx) : x);
const heavy79 = (rx) => rx.w >= 7 && rx.w <= 9;
/* Weeks 4, 9 and 14: Thursday's bike opens with the nasal threshold test, and
   the interval session that follows runs one round short. */
const nasalWk = (rx) => rx.w === 4 || rx.w === 9 || rx.w === 14;
const engTimer = (key) => (rx) => { const e = rx[key]; const sh = key === "eng2" && nasalWk(rx) ? 1 : 0;
  return e === "vo2" ? { kind: "vo2", opt: { short: sh }, title: sh ? "VO2MAX · ONE SHORT" : "VO2MAX" } : e === "lac" ? { kind: "lac", opt: { short: sh }, title: sh ? "LACTATE · ONE SHORT" : "LACTATE" } : e === "rz" ? { kind: "rz", opt: { sets: 2, short: sh }, title: sh ? "REPEAT BURSTS · ONE SHORT" : "REPEAT BURSTS" }
    : e === "rz3" ? { kind: "rz", opt: { sets: 1 }, title: "REPEAT BURSTS · ONE SET" } : e === "easy" ? { kind: "z2", opt: { min: 20, label: "EASY ZONE 2" }, title: "EASY" } : { kind: "z2", opt: { min: 15, label: "EASY FLUSH" }, title: "EASY" }; };
const engMin = (key) => (rx) => (rx[key] === "easy" || rx[key] === "easy15" ? 20 : 24);

/* OPTIMAL FIGHTER CLASSIC's own pages. Fighter was retired as a program on 23
   November 2026 and nothing runs these weeks any more; the table stays
   because the light session after head contact and a blank day's start
   time still read it. */
const S = {
  /* ---------------- MONDAY ---------------- */
  mon: { n: "MONDAY", t: "Upper Strength + Power Dose + Rings", m: 65, ac: C.oxide, box: 1,
    intro: "Upper strength and the first of the week's three power doses. Nothing is taken to failure.", b: [
    { L: "A", n: "Warm-up", m: 8, p: "SH" },
    { L: "B", n: "Bench Throw (Smith)", m: 11, star: 1, hard: 1, hide: (rx) => !!rx.upperC, rest: "Rest 2:00", rt: 120, spd: (rx) => !!rx.au, spdLine: SPLEEFT_FAST,
      items: [{ n: "Bench throw", s: (rx) => rx.throw[0] + " × " + rx.throw[1] + " @ ~⅓ of bench max", cue: "On a Smith machine with its safety stops set so the bar rests on them a couple of centimetres above your chest. Light bar: lower it to the stops, throw it so hard it leaves your hands, catch it with soft elbows, and lower it back to the stops. A missed catch lands on the stops, never on you.", id: "throw", k: "wr", mk: "bench", pct: [30, 45], sets: (rx) => rx.throw[0], reps: (rx) => rx.throw[1] }],
      w: (rx) => (rx.au ? SPLEEFT_FAST : "Stop the set the instant a throw is visibly lower than the last."),
      why: "This is your punch-speed lift. A normal bench decelerates through its last third to protect the elbows; throwing the bar removes the brake, and the safety stops catch a missed one. In weeks 11–14 it merges into the circuit below.",
      note: "No Smith machine with adjustable stops: throw a 4–6 kg medicine ball off your chest at a wall, 5 × 5, as hard as you can.", tr: 2 },
    { L: "C", n: "Power dose — box jumps", m: 6, star: 1, hard: 1, hide: (rx) => !!rx.test, rest: "Rest 60–90s", rt: 75,
      rxLine: () => "one minute of legs, then 3 × 3",
      items: [{ n: "First, one minute of legs", s: "pogo hops × 20 · bodyweight squats × 6 · two easy jumps onto a low step",
          cue: "The warm-up so far was all shoulders. Pogo hops × 20 — bounce on the balls of the feet, legs almost straight. Bodyweight squats × 6. Then two easy jumps onto a low step.", id: "legprep", k: "chk" },
        { n: "Box jump", s: "3 × 3", cue: "Choose the box by the landing, not the height — you should land on it in a quarter squat, knees soft, not folded to your chest. The training is the take-off; a higher box only makes you lift your knees faster. Quick dip, jump as high as you can, land soft on top, step down. Three perfect jumps, never three tired ones.", id: "boxjump", k: "chk" }],
      why: "Explosiveness responds to how often the nervous system is asked, not how much. Five minutes, three mornings a week." },
    { L: "D", n: (rx) => (rx.upperC ? "Upper Circuit — Bench + Throws" : "Bench Press"), m: 10, star: (rx) => !!rx.upperC, hard: 1, mainLift: "bench", fb: "bench",
      pres: (rx) => ({ sc: rx.upperC ? "4 rounds · 2 @ 85%" : rx.topBe ? rx.sets + " × " + rx.reps + " @ " + rx.pct + "%" : (rx.bsc || rx.sc), pct: rx.upperC ? 85 : rx.pct }),
      rest: (rx) => (rx.upperC ? "20s between elements · rest 2:30 between rounds" : heavy79(rx) ? "Rest 2:30" : "Rest 2:00"),
      rt: (rx) => (rx.upperC || heavy79(rx) ? 150 : 120),
      timer: (rx) => (rx.upperC ? { kind: "contrast", opt: { rounds: 4, rest: 150, items: ["BENCH — 2 @ 85%", "BENCH THROW ×3", "CLAP PUSH-UP ×3"] }, title: "UPPER CIRCUIT" } : null),
      items: (rx) => (rx.upperC
        ? [{ n: "Bench", s: "2 @ 85% · 4 rounds", cue: "Heavy wakes the system up.", id: "bench", k: "wr", mk: "bench", pct: 85, sets: 4, reps: 2 }, { n: "Bench throw", s: "×3", cue: "Fast uses it.", id: "uc_throw", k: "chk" }, { n: "Clap push-up", s: "×3", cue: "Overspeed.", id: "uc_plyo", k: "chk" }]
        : [{ n: "Bench press", s: rx.topBe ? rx.sets + " × " + rx.reps + " @ " + rx.pct + "%" : (rx.bsc || rx.sc), cue: "Pins at chest height, no collars. Controlled down, drive up hard. If a rep grinds, that set is over.", id: "bench", k: "wr", mk: "bench", pct: rx.pct, sets: rx.bsets || rx.sets, reps: rx.reps }]),
      w: "Pins at chest height. No collars, ever. The bench top triple happens on Sunday, fresh, first thing — never here.",
      note: (rx) => (rx.upperC ? "Weeks 11–14: steps 2 and 4 merge into one circuit, 4 rounds — 2 bench reps @ 85% → rest 20s → 3 bench throws → rest 20s → 3 clap push-ups → rest 2½ min."
        : rx.topBe ? "Top-triple week: the bench top triple is Sunday morning, first thing. Today is the back-off work." : ""),
      why: "Upper-body maximal force, which tracks punch impact in elite amateurs.", tr: 2 },
    { L: "E", n: "Ring Dips", m: 6, cal: "ringdip", rest: "Rest 90s", rt: 90, rxLine: () => "3 sets at your level",
      items: [{ n: "Ring dips — at your level", s: "3 sets", cue: "At the level most men start: support yourself at the top of a pair of rings, arms locked, rings still, then lower until your shoulders are level with your elbows and press back up, turning the rings so your palms face forward at the top.", id: "ringdip", k: "wr", sets: 3, reps: "at your level" }],
      w: "Elbow pain of any kind is a stop sign, not a challenge.",
      why: "Pressing is grouped on this morning on purpose — bench throw, bench, dips — so that the rest of the week's shoulders stay fresh for throws and push press. The rings are what make the shoulder bulletproof: every rep is the joint stabilising itself in three directions at once.", tr: 1 },
    { L: "F", n: "Weighted Chin-Up + The Muscle-Up Line", m: 9, cal: "muscleup", rest: "Rest 90s", rt: 90,
      rxLine: () => "3 × 5, then 2 sets of the muscle-up line",
      items: [{ n: "Weighted chin-up", s: "3 × 5", cue: "Wide grip, palms away (switch to a neutral grip if wide ever bothers your shoulders), weight on a belt or a dumbbell between your feet. Dead hang, chin over the bar, lower under control, no swinging. Add weight when all three sets are clean.", id: "chin", k: "wr", sets: 3, reps: 5 },
        { n: "The muscle-up line — at your level", s: "2 sets, bodyweight", cue: "At the first level that's chest-to-bar pull-ups — explosive, the bar touches the chest, elbows driving down and back — and it climbs through muscle-up negatives to the strict bar muscle-up and the ring muscle-up. It's a skill, not a grind: two crisp sets, never a third.", id: "muscleup", k: "wr", sets: 2, reps: "at your level" }],
      why: "Pulling strength protects the shoulders that throw a thousand punches a week; the muscle-up is pulling power, the same quality that snaps a hand back.", tr: 1 },
    { L: "G", n: "Chest-Supported Row", m: 7, rest: "Rest 75s", rt: 75,
      items: (rx) => [{ n: "Chest-supported row", s: (rx.acc <= 2 ? 3 : 4) + " × 8", cue: "Lie chest-down on an incline bench with dumbbells. Row until your elbows pass your body, pause one second at the top, lower slow.", id: "csrow", k: "wr", sets: rx.acc <= 2 ? 3 : 4, reps: 8 }],
      why: "Four sets so your pulling matches your pressing. A boxer's shoulders live or die on that balance.", tr: 1 },
    { L: "H", n: "Shoulder Circuit + Band Catch", m: 8, p: "CUFF",
      items: [{ n: "Circuit + band deceleration catch", s: "2 rounds · then 2 × 8/arm", id: "catch", k: "chk" }],
      why: "Every right hand you throw, this muscle group has to brake your arm. This is the only place it gets trained to." }] },

  /* ---------------- TUESDAY ---------------- */
  tue: { n: "TUESDAY", t: "Crawls · Jumps · Pistols · Engine 1 · Hands · Trunk · Achilles", m: (rx) => (rx.test ? 34 : rx.eng === "easy" ? 61 : 65), ac: C.cobalt, box: 1,
    intro: "Power dose first, fresh, then the first of the week's two engine sessions. Your legs had yesterday off.", b: [
    { L: "A", n: "Warm-up + bear crawls", m: 8, p: "GEN8", rxLine: () => "8 min · bike, bands, hips, pogos — then bear crawls, 2 min",
      items: [{ n: CRAWL_N, s: "10m forward, 10m backward, × 4", cue: CRAWL_S + " Slow beats fast: if the hips rock or the knees lift, you've gone too quick.", id: "crawl", k: "wr", sets: 4, reps: 20 }],
      why: CRAWL_WHY },
    { L: "B", n: "Power dose — jumps", m: 8, star: 1, hard: 1, hide: (rx) => !!rx.test, rest: "Rest 90s", rt: 90,
      items: [{ n: "Broad jump", s: "3 × 2", cue: "Two-foot jump forward for distance, stick the landing dead still.", id: "broad", k: "chk" },
        { n: "Trap bar jump", s: (rx) => (rx.cal ? "3 × 3 — empty bar (week 1)" : "3 × 3 @ 20% of trap bar max"), cue: "Stand inside the bar, jump with it, land soft.", id: "tbjump2", k: "chk" }],
      why: "The second of three weekly power doses. Fresh legs, before the bike — never after." },
    { L: "C", n: "The Pistol Line", m: 5, cal: "pistol", hide: (rx) => !!rx.test, rest: "Rest 60s", rt: 60, rxLine: () => "2 sets of 5 per leg at your level",
      items: [{ n: "The pistol line — at your level", s: "2 × 5 per leg", cue: "At the level most men start: stand on one leg in front of a box or bench, the other leg held straight out in front, sit down to the box under control and stand back up without touching the floor with the free foot. The line climbs through the assisted pistol (fingertips on a post) to the full pistol, then the weighted pistol, with the shrimp squat as a rotation.", id: "pistol", k: "wr", sets: 2, reps: "5/leg" }],
      w: "Two sets, never to failure, never sore: Saturday's sprints are four days away, Wednesday's heavy lower is tomorrow, and this block is control, not load.",
      why: "The split squat on Thursday is the loaded single-leg strength. This is the unloaded single-leg skill — balance, ankle, knee tracking, the pivot foot learning to own the whole body." },
    { L: "D", n: (rx) => (ENG[rx.eng] ? ENG[rx.eng].n : "Bike session"), m: engMin("eng"), star: 1, hard: 1, eng: 1, menu: 1, hide: (rx) => !rx.eng, timer: engTimer("eng"),
      items: [{ n: "Output", s: "write it down", id: "cond", k: "out", u: "output / peak HR" }],
      note: (rx) => (rx.au ? "The bike, all 16 weeks, so your numbers compare. Write down your output." : "Bike or SkiErg — pick one and keep it all 16 weeks so your numbers compare. Write down your output.") },
    { L: "E", n: "The 60-Second Settle", m: 1, settle: 1, hide: (rx) => !rx.eng || !!rx.test, timer: () => ({ kind: "settle", title: "THE SETTLE" }), rxLine: () => "60 seconds — log the seconds to land",
      items: [{ n: "Seconds to land on the breath", s: "write it down", id: "settle", k: "out", u: "seconds" }],
      why: "This is the corner between rounds, trained, for nothing, every Tuesday and Thursday." },
    { L: "F", n: "Hands", m: 5, p: "HANDS", timer: () => ({ kind: "hold", opt: { sets: 3, secs: 20, rest: 30, label: "KNUCKLE HOLD" }, title: "HANDS" }),
      items: [{ n: "Knuckle hold + wrist extension", s: "3 × 20s · 2 × 15", id: "hands", k: "chk" }] },
    { L: "G", n: "Trunk", m: 9, hide: (rx) => !!rx.test, rest: "Rest 45s between exercises", rt: 45,
      items: [{ n: "Pallof press", s: "3 × 10/side · 2s hold", cue: "Band at chest height, anchored beside you. Press your hands straight out and hold two seconds without letting it twist you. Your trunk is what turns leg drive into hand speed, and it has to be stiff to transmit it.", id: "pallof", k: "wr", sets: 3, reps: "10/side" },
        { n: "Ab wheel rollout", s: "3 × 8–12", cue: "Knees down, roll out only as far as your lower back remains flat, pull back.", id: "abwheel", k: "wr", sets: 3, reps: "8–12" },
        { n: "Copenhagen plank", s: "2 × 30s/side", cue: "Side plank with your top foot up on a bench, bottom leg lifted off the floor. Groin strength — the muscles you pivot off.", id: "copen", k: "wr", sets: 2, reps: 30 }] },
    { L: "H", n: "Seated Calf Raise + Achilles Hold", m: 5, p: "CALF", hide: (rx) => !!rx.test, rest: "Rest 60s", rt: 60,
      rxLine: () => "3 × 12, then one 45-second hold",
      timer: () => ({ kind: "hold", opt: { sets: 1, secs: 45, label: "ACHILLES HOLD — STANDING, STRAIGHT KNEE" }, title: "ACHILLES HOLD" }),
      items: [{ n: "Seated calf raise", s: "3 × 12", cue: "Seated machine, or a barbell padded across your knees. Up on the balls of the feet, pause, down slow, twelve times — seated, because the knee-bent position trains the muscle that keeps you on your toes in round six.", id: "soleus", k: "wr", sets: 3, reps: 12 },
        { n: "Achilles hold — STANDING", s: "one × 45 seconds", cue: "The hold is STANDING: on the edge of a step, both feet, a dumbbell in each hand or a bar on your back, as heavy as you can hold dead still — rise to the top and hold 45 seconds, knees straight, no bouncing, no sinking. Straight knee, because that is the position the Achilles takes every sprint and every landing; a seated hold loads a different muscle into the same tendon and does less for it.", id: "achilles", k: "wr", sets: 1, reps: 45 }],
      why: "The hold is the tendon block, part one. Muscle gets strong in weeks; tendon gets stiff in months, and a heavy still hold is the best-proven way to hurry it. Your Achilles takes every sprint and every depth jump on Saturday. Forty-five seconds a week is the insurance." }] },

  /* ---------------- WEDNESDAY ---------------- */
  wed: { n: "WEDNESDAY", t: "Sled · Trap Bar · Pause Squat · RDL · Neck · Ring Rows", m: (rx) => (rx.pq ? 60 : 50), ac: C.oxide, box: 1,
    intro: "The heavy lower morning. Sled first while the nervous system is freshest, then the pulls, then the second squat exposure. Nothing to failure. The hamstring work that leaves you sore is on Sunday, not here.", b: [
    { L: "A", n: "Warm-up", m: 6, p: "GEN", note: "Then trap bar warm-up sets (bar × 5 · 50% × 3 · 65% × 2) and squat warm-up sets (40% × 3 · 60% × 2)." },
    { L: "B", n: "Heavy Sled Sprints", m: 16, star: 1, hard: 1, rest: "Rest 2:30–3:00", rt: 165,
      items: [{ n: "Heavy sled sprint 20m", s: (rx) => rx.sled + " × 20m @ 40–60% of bodyweight", cue: "Lean into it at about 45°, and sprint 20 metres driving the ground backwards through your whole foot.", id: "sled", k: "out", u: "load (kg) · time (s)", bwp: [40, 60], bwl: "on the sled" }],
      silent: { n: "THE SILENT SLED — when it's the week's test",
        s: "No music. Count your exhales through every run.",
        mind: { id: "sled_mind", n: "Exhale attention broke on" }, body: { id: "sled_body", n: "Run the legs broke on" } },
      rxLine: (rx) => rx.sled + " × 20m", w: "Get the load right by the clock: each 20m run should take 5–7 seconds. Faster — add weight. Slower — take some off.",
      why: "This is forward pressure — your fighting style with resistance on it. First in the session, before the lifts, while the nervous system is freshest.", tr: 3 },
    { L: "C", n: "Trap Bar Deadlift", m: 12, hard: 1, mainLift: "tbdl", calib: "tbdl", fb: "tbdl",
      rest: (rx) => (heavy79(rx) ? "Rest 2:30" : "Rest 2:00"), rt: (rx) => (heavy79(rx) ? 150 : 120),
      ramp: { n: "Trap bar warm-up sets", pcts: [[50, 3], [65, 2]] },
      items: [{ n: "Trap bar deadlift", s: (rx) => rx.tb.sc, cue: "Stand inside the bar, grip the handles, flat back, drive the floor away FAST. No grinding, no slow reps — set the bar down and end the set if speed drops.", id: "tbdl", k: "wr", mk: "tbdl", pct: (rx) => rx.tb.pct, sets: (rx) => rx.tb.sets, reps: (rx) => rx.tb.reps }],
      why: "At 3am this is the one heavy lift allowed: nothing passes over your body, and a rep that isn't there gets set down, not fought.", tr: 2 },
    { L: "D", n: (rx) => (rx.pq && rx.pq.fast ? "Speed Squat" : "Pause Squat"), m: 10, hard: 1, mainLift: "squat", pres: (rx) => ({ sc: rx.pq.sc, pct: rx.pq.pct }), hide: (rx) => !rx.pq, rest: "Rest 2:00", rt: 120,
      ramp: { n: "Squat warm-up sets", pcts: [[40, 3], [60, 2]] },
      items: (rx) => [{ n: rx.pq.fast ? "Speed squat" : "Pause squat", s: rx.pq.sc, cue: rx.pq.fast ? "No pause. Every rep as fast as you can move it. Pins set." : "Bar on your back, sit to just below parallel and hold there, dead still, for a full two seconds — then drive up hard. Pins set.", id: "pausesq", k: "wr", mk: "squat", pct: rx.pq.pct, sets: rx.pq.sets, reps: rx.pq.reps }],
      rxLine: (rx) => rx.pq.sc, w: (rx) => (rx.pq.fast ? "Pins set. Skipped on top-triple weeks (4, 9) and in week 16."
        : "Pins set. Skipped on top-triple weeks (4, 9) and in week 16. This is a percentage of your back-squat max — and a paused triple at 75% is a hard triple, because a two-second pause takes 10–15% off what you can lift. That column never goes above 75%."),
      why: "The second squat exposure — submaximal, paused, from the position rear-leg drive starts in. Saturday owns the heavy squat; this is at a weight you own.", tr: 2 },
    { L: "E", n: "Romanian Deadlift", m: 6, rest: "Rest 75s", rt: 75, rxLine: () => "3 × 6",
      items: [{ n: "Romanian deadlift", s: "3 × 6", cue: "Bar at your hips, soft knees, push your hips back until the bar reaches mid-shin with a flat back, stand back up by driving the hips through. Start around 60% of your trap bar max and add 2.5–5 kg a week while every rep still moves at the same speed.", id: "rdl", k: "wr", sets: 3, reps: 6 }],
      why: "Hamstring strength without the soreness. The eccentric work that does leave you sore — the Nordics — is last on Sunday." },
    { L: "F", n: "Neck — holds only", m: 5, p: "NECK",
      items: [{ n: "4-direction holds", s: "3 × 10s each direction", id: "neck2", k: "chk" }],
      why: "Second dose of the week, holds only. Thursday carries the full block." },
    { L: "G", n: "Ring Rows", m: 5, cal: "ringrow", rest: "Rest 60s", rt: 60, rxLine: () => "3 sets at your level",
      items: [{ n: "Ring rows — at your level", s: "3 sets", cue: "At the level most men start: rings hung at hip height, hang beneath them with your body straight and your heels on the floor, pull the rings to your chest, pause a second, lower slow. The lower the rings, the harder. The line climbs to feet-elevated rows and then archer rows.", id: "ringrow", k: "wr", sets: 3, reps: "at your level" }],
      why: "Horizontal pulling on the heavy lower morning: light, quick, and it keeps the shoulder honest without adding a gram to the elbow load that Monday already carries." }] },

  /* ---------------- THURSDAY ---------------- */
  thu: { n: "THURSDAY", t: "Crawls · Throws + Landmine · Split Squat + Tendon Hold · Engine 2 · Neck", m: (rx) => (rx.test ? 18 : rx.eng2 === "easy" ? 57 : 61), ac: C.cobalt, box: 1,
    intro: "The third power dose, the only single-leg lift, the second engine session and the full neck block. (Week 16: warm-up and neck only.)", b: [
    { L: "A", n: "Warm-up + bear crawls", m: 8, p: "GEN8", note: "Same as Tuesday, bear crawls included.", rxLine: () => "8 min · same as Tuesday, bear crawls included",
      items: [{ n: CRAWL_N, s: "10m forward, 10m backward, × 4", cue: CRAWL_S + " Slow beats fast: if the hips rock or the knees lift, you've gone too quick.", id: "crawl", k: "wr", sets: 4, reps: 20 }],
      why: CRAWL_WHY },
    { L: "B", n: "Power dose — throws + landmine", m: 8, star: 1, hard: 1, hide: (rx) => !!rx.test, rest: "45s between sets", rt: 45,
      rxLine: () => "three easy throws first, then 2 × 3/side and 2 × 5/side",
      items: [{ n: "Three easy throws of each first", s: "at half effort", cue: "Three easy throws of each first, at half effort — a maximal rotational throw is the one movement in the morning nothing in the warm-up has rehearsed.", id: "easythrows", k: "chk" },
        { n: "Rotational shot-put", s: "2 × 3/side", cue: "Medicine ball, 3–5 kg, at the shoulder, side-on to the wall, drive off the back hip. Flat and hard, like the punch.", id: "shot2", k: "chk" },
        { n: "Landmine punch", s: "2 × 5/side", cue: "One end of a barbell in a corner or landmine sleeve, the other end at your shoulder, in your stance. Drive the hips and punch it up and away — never press it. Bar speed is the metric; add weight only when it still snaps.", id: "lm2", k: "wr", sets: 2, reps: "5/side" }],
      why: "The third weekly power dose: the unloaded ballistic and the loaded punch pattern, three days before Sunday's full session." },
    { L: "C", n: "Split Squat — rear foot elevated", m: 7, p: "SPLIT", hide: (rx) => !!rx.test, rest: "Rest 60s", rt: 60,
      rxLine: (rx) => (rx.acc <= 2 ? 2 : 3) + " × 6–8 each leg",
      items: (rx) => [{ n: "Rear-foot-elevated split squat", s: (rx.acc <= 2 ? 2 : 3) + " × 6–8 each leg", cue: "Back foot up on a bench behind you, front foot far enough forward to keep your shin near vertical, a dumbbell in each hand. Sink straight down until the back knee nearly touches the floor, drive up through the front heel. Weak side first, same weight on both legs.", id: "rfess", k: "wr", sets: rx.acc <= 2 ? 2 : 3, reps: "6–8/leg" }],
      why: "Every other loaded leg lift in the week is on two legs. Boxing isn't — the rear-leg drive and the pivot are one foot, and two-legged lifting lets your strong side hide the weak one. This is where the weak side gets found and fixed.", tr: 1 },
    { L: "D", n: "Spanish Squat Hold", m: 3, p: "SPAN", hide: (rx) => !!rx.test, rest: "Rest 30s", rt: 30,
      rxLine: () => "3 × 30 seconds",
      timer: () => ({ kind: "hold", opt: { sets: 3, secs: 30, rest: 30, label: "SPANISH SQUAT — DEAD STILL" }, title: "SPANISH SQUAT" }),
      items: [{ n: "Spanish squat hold", s: "3 × 30 seconds · rest 30s", cue: "A thick band around the back of both knees, anchored to the rack in front of you at knee height. Lean back into the band so your shins stay vertical, and sit into a half squat — thighs around 45° — and hold, dead still, for 30 seconds. Rest 30. Three times. It should burn above the kneecap; it should never hurt inside the knee.", id: "spanish", k: "wr", sets: 3, reps: 30 }],
      why: "The tendon block, part two: the patellar tendon, which takes every depth jump and every box landing. Same logic as the Achilles hold — a heavy, still, painless load is what makes tendon stiff, and stiff tendon is what turns strength into speed without tearing." },
    { L: "E", n: (rx) => (ENG[rx.eng2] ? ENG[rx.eng2].n : "Bike session"), m: (rx) => engMin("eng2")(rx) + (nasalWk(rx) ? 8 : 0), star: 1, hard: 1, eng: 1, engKey: "eng2", hide: (rx) => !rx.eng2, timer: engTimer("eng2"),
      nasal: (rx) => nasalWk(rx),
      items: [{ n: "Output", s: "write it down", id: "cond2", k: "out", u: "output / peak HR" }],
      note: "The same four session types as Tuesday (written on the Tuesday page). Thursday always runs a different quality from Tuesday, so each quality is trained twice every three weeks. Same bike, same rules, write down your output." },
    { L: "F", n: "The 60-Second Settle", m: 1, settle: 1, hide: (rx) => !rx.eng2 || !!rx.test, timer: () => ({ kind: "settle", title: "THE SETTLE" }), rxLine: () => "60 seconds — log the seconds to land",
      items: [{ n: "Seconds to land on the breath", s: "write it down", id: "settle2", k: "out", u: "seconds" }],
      why: "As Tuesday. Stay on the bike, eyes closed, find the breath, log the seconds." },
    { L: "X", n: "Achilles Hold", m: 2, campOnly: 1, p: "CALF",
      rxLine: () => "one × 45 seconds",
      timer: () => ({ kind: "hold", opt: { sets: 1, secs: 45, label: "ACHILLES HOLD — STANDING, STRAIGHT KNEE" }, title: "ACHILLES HOLD" }),
      items: [{ n: "Achilles hold — STANDING", s: "one × 45 seconds", cue: "Standing on the edge of a step, both feet, knees straight. Load it as heavy as you can hold dead still and hold the top position for 45 seconds — no bouncing, no sinking.", id: "achilles_c", k: "wr", sets: 1, reps: 45 }],
      why: "In camp the Achilles hold moves here, off the Tuesday that is now a sleep day. The tendon block does not come out — it is the cheapest insurance in sport." },
    { L: "G", n: "Neck", m: 10, p: "NECK", items: [{ n: "The full neck block", s: "4 movements", id: "neck", k: "chk" }] }] },

  /* ---------------- FRIDAY ---------------- */
  fri: { n: "FRIDAY", t: "SLEEP. No alarm. RANGE at home in the evening.", m: 0, ac: C.moss, sleep: 1, box: 1,
    intro: "No alarm. Tomorrow is the biggest session of the week, and the best thing you can do for it is not get up at half three.",
    sleepWhy: "The Singles version put a 55-minute easy ride here. Straight truth about that ride: fifty-five minutes of easy spinning a week is a token dose of aerobic base — it's either two hours or it's not worth the alarm — and the job you do all day is already hours of low-intensity movement. The two interval sessions, the fight rounds and the sprint warm-ups are what build your engine, and they're untouched. What the Friday alarm actually cost was about seventy-five minutes of sleep on the night before Saturday, every week, for sixteen weeks, and sleep is the one recovery variable in this program that nothing else replaces. So it's gone. Four mornings a week, then a lie-in.",
    safeguard: "The safeguard, written down. The engine rests on the two interval sessions, the rounds, the weekend easy hour, and a physical job. Two numbers arbitrate: the 20-minute bike test and the fight-sim fade. If either has stalled by week 9, twenty easy minutes on the bike straight after Tuesday's intervals is the first thing that comes back — not the Friday alarm.",
    sleepFood: "Food: Friday's 5pm carb feed still loads Saturday — that's the most important feed of the week and it doesn't move. There's no fasted ride, so breakfast is the porridge on waking. Everything else as the fuel app says.",
    b: [] },

  /* ---------------- SATURDAY ---------------- */
  sat: { n: "SATURDAY", t: "★ The Leg & Power Session — get-ups open it", m: (rx) => (rx.lowerLead ? 98 : rx.pp && rx.pp.sc ? 94 : 91), ac: C.oxide, free: 1, box: 1,
    intro: "No shift, fed and fresh. This is the session that matters most all week, on the one day nothing can compromise it. Fuel it like the fuel plan's big day: porridge 6:30, shake 7:45, start 8:15.", b: [
    { L: "A", n: "Warm-up — get-ups first", m: 16, p: "HIP", note: "Build-ups included. Never sprint cold. The squat warm-up sets happen inside the squat step, not here.", rxLine: () => "16 min · get-ups 2/side, hips, build-ups",
      items: [{ n: GETUP_N, s: "2 per side, light · 4 min", cue: GETUP_S + " Start with 8–12 kg; 16 is the working weight; 24 is the test.", id: "getup", k: "chk" }],
      why: GETUP_WHY },
    { L: "B", n: "Flying Sprints", m: 14, star: 1, hard: 1, noTaper: 1, rest: "Rest 2:30–3:00 — full recovery", rt: 165,
      items: [{ n: "Flying sprint 20m", s: (rx) => rx.spr + " × 20m" + (rx.sprPct < 100 ? " @ 90%" : ""), cue: "Jog-build for 10–15m, then 20 metres absolutely flat out. Walk back, full rest — this is a speed session, not cardio.", id: "sprint", k: "out", u: "best time (s)" }],
      rxLine: (rx) => rx.spr + " × 20m" + (rx.sprPct < 100 ? " @ 90%" : " · flat out"),
      w: "On a yellow day: 3 runs at 90%, never max.",
      why: "Sprinting flat-out is the single most explosive thing you can do, and regular top-speed running is also the best protection your hamstrings can get.",
      note: "Treadmill options, best first: curved self-powered → outdoors → treadmill on an 8–12% incline at 12–15 km/h for 8–10 seconds, safety clip on.", tr: 2 },
    { L: "C", n: (rx) => jumpOf(rx.jump).n, m: 12, hard: 1, noTaper: 1, rest: "Rest 2:00", rt: 120, hide: (rx) => !!rx.noJumps,
      items: [{ n: (rx) => jumpOf(rx.jump).item, s: (rx) => rx.js[0] + " × " + rx.js[1] + " · " + jumpOf(rx.jump).box,
        cue: (rx) => jumpOf(rx.jump).cue, id: "jump", k: "out", u: "height / quality" }],
      rxLine: (rx) => rx.js[0] + " × " + rx.js[1], w: (rx) => jumpOf(rx.jump).w,
      why: (rx) => restartWhy(rx)
        + (rx.jump === "depth" ? "Weeks 11–16: reactive strength, concentrated before the peak." : rx.jump === "lowbox" ? "Weeks 6–10: the step between drop landings and full depth jumps." : "Weeks 1–5: no jump — this teaches your knees and tendons to absorb.")
        + " " + jumpGate(rx), tr: 2 },
    { L: "D", n: "Side Bounds", m: 7, rest: "Rest 90s", rt: 90,
      items: [{ n: (rx) => (rx.bound === "stick" ? "Side bound — stick the landing" : "Side bound — continuous"), s: "3 × 4/side",
        cue: (rx) => (rx.bound === "stick" ? "Stand on one leg, jump sideways as far as you can, land on the other leg and stick the landing dead still for 2 seconds." : "Weeks 11–14: no stick — bounce straight back the other way."), id: "latbound", k: "chk" }],
      why: "The sideways push-off is how you cut the ring off. Nothing else in the week trains it.", tr: 2 },
    { L: "E", n: "Back Squat", m: 17, star: 1, hard: 1, mainLift: "squat", fb: "squat",
      rest: (rx) => (heavy79(rx) ? "Rest 3:00" : "Rest 2:30"), rt: (rx) => (heavy79(rx) ? 180 : 150),
      ramp: { n: "Squat warm-up sets — here, not at the start of the session", pcts: [[40, 3], [60, 2], [75, 1]],
        why: "Forty minutes of sprinting and jumping keeps you warm; it doesn't keep the squat pattern rehearsed." },
      items: (rx) => (rx.topSq ? [topItem("Back squat", "squat", "squat_top")] : []).concat([{ n: "Back squat", s: rx.topSq ? rx.sets + " × " + rx.reps + " @ " + rx.pct + "% of the new working max" : rx.sc, cue: "Bar on your back, break at the hips and knees together, sit to just below parallel, drive up hard. Every rep fast on the way up; a grinding rep ends the set.", id: "squat", k: "wr", mk: "squat", pct: rx.pct, sets: rx.sets, reps: rx.reps }]),
      w: "Pins set — just below your lowest position on every set over 80%.",
      why: "Lower-body maximal strength is the strongest single predictor of punch force in trained boxers.", tr: 3 },
    { L: "F", n: "The Jump Circuit", m: (rx) => (rx.lowerLead ? 22 : 18), star: 1, hard: 1, rt: 165, rest: "20s between elements · rest 2:30–3:00 between rounds",
      timer: (rx) => (rx.boxOnly ? { kind: "contrast", opt: { rounds: 1, rest: 165, items: ["BOX JUMP ×3"] }, title: "BOX JUMPS" }
        : { kind: "contrast", opt: { rounds: rx.cr, rest: 165, items: ["BACK SQUAT — 2 @ " + rx.cpct + "%", "BOX JUMP ×3", "TRAP BAR JUMP ×3"].concat(rx.ph === "b3" ? ["ASSISTED JUMP ×3"] : []) }, title: "JUMP CIRCUIT" }),
      items: (rx) => (rx.boxOnly
        ? [{ n: "Box jump", s: "×3", cue: "Inside the last ten days the jump circuit becomes box jumps only. Knee-to-hip-height box, land soft, step down.", id: "cbox", k: "chk" }]
        : [{ n: "Back squat", s: rx.cr + " × 2 @ " + rx.cpct + "%", cue: "Wakes the nervous system up.", id: "csq", k: "wr", mk: "squat", pct: rx.cpct, sets: rx.cr, reps: 2 },
        { n: "Box jump", s: "×3", cue: "Knee-to-hip-height box, land soft, step down.", id: "cbox", k: "chk" },
        { n: "Trap bar jump", s: rx.cal ? "×3 — empty bar (week 1)" : "3 @ 20% of trap bar max", cue: "Stand inside the bar, jump with it, land soft.", id: "ctbj", k: "wr", mk: rx.cal ? null : "tbdl", pct: 20, sets: rx.cr, reps: 3 }]
        .concat(rx.ph === "b3" ? [{ n: "Band-assisted jump", s: "×3", cue: "Loop a heavy band over the top of the rack, tuck it under your armpits so it pulls you upward, and jump — it makes you faster than you are.", id: "cassist", k: "chk" }] : [])),
      rxLine: (rx) => (rx.boxOnly ? "Box jumps only — the last ten days" : rx.cr + " round" + (rx.cr > 1 ? "s" : "") + " · squat 2 @ " + rx.cpct + "%"),
      w: "End the round the moment jump height drops.",
      why: "If round 2 jumps as high as round 1, the rest can be a bit shorter; if it doesn't, it was too short.",
      note: (rx) => (rx.lowerLead ? "Weeks 11–14: this circuit moves to the FRONT — before the squat, while you're freshest." : ""), tr: 2 },
    { L: "G", n: "Push Press", m: 10, hard: 1, mainLift: "pp", calib: "pp", fb: "pp", hide: (rx) => !rx.pp || !rx.pp.sc || !!rx.au, rest: "Rest 2:00", rt: 120,
      items: (rx) => [{ n: "Push press", s: rx.pp.sc, cue: "Bar on the front of your shoulders. Quick shallow knee dip, then drive the bar overhead with your LEGS and punch it to lockout. Down under control.", id: "pushpress", k: "wr", mk: "pp", pct: rx.pp.pct, sets: rx.pp.sets, reps: rx.pp.reps }],
      why: "Legs → braced trunk → hands. The same route a punch takes, and the heaviest thing your shoulders and traps see all week — which is why the traps and shoulders don't need a size block.",
      note: "Weeks 4 and 9: skipped. The squat top triple is enough heavy work for one day." },
    /* from the audit's week: one arm, up and forward, in the barbell's place */
    lmPush({ id: "lmpush", m: 10, sets: (rx) => fLm(rx).sets, reps: (rx) => fLm(rx).reps })] },

  /* ---------------- SUNDAY ---------------- */
  sun: { n: "SUNDAY", t: "★ Get-ups · Punch Throws · Nordics · Fight Rounds · Post-Max Sit · Core + L-Sit · Lever", m: (rx) => (rx.test ? 44 : rx.topBe ? 92 : rx.sim.skip ? 56 : 80), ac: C.brass, free: 1, box: 1,
    intro: "Second free morning. Punches, then the week's hamstring work while the legs are fresh, then rounds, core and hands. No pressing today on purpose so Monday's bench gets 42 hours. Same fuelling as Saturday. (Week 16: the warm-up, the 20-minute test and the weekly check. Nothing else. Stretch at home.)", b: [
    { L: "A", n: "Warm-up — get-ups first", m: 14, p: "SUNWU", rxLine: () => "14 min · get-ups 2/side, then Tuesday's warm-up and the practice throws", note: "Turkish get-ups, then Tuesday's warm-up without the crawls, plus: broad jumps 3 × 2 · med-ball chest passes 3 × 3 as hard as you can · 3 × 10-second bike sprints with a minute between · then three EASY practice throws of each of the four throws.",
      items: [{ n: GETUP_N, s: "2 per side, light", cue: GETUP_S + " Start with 8–12 kg; 16 is the working weight; 24 is the test.", id: "getup", k: "chk" }],
      why: GETUP_WHY },
    { L: "B", n: "Bench Top Triple", m: 12, star: 1, hard: 1, hide: (rx) => !rx.topBe, mainLift: "bench", rest: "Rest 2:30–3:00", rt: 165,
      ramp: { n: "Bench warm-up sets", pcts: [[40, 5], [60, 3]] },
      items: [topItem("Bench press", "bench", "benchtop")],
      why: "Weeks 4 and 9 only, and it happens here — Sunday, first thing, fresh, with pins and no collars. Bench warm-up sets (bar × 10, 40% × 5, 60% × 3) before the ramp. The heaviest clean triple × 1.08 is the new working max. " + TOP_NOT_MAX, tr: 2 },
    { L: "C", n: "The Four Punch Throws", m: 16, star: 1, p: "VEC", hide: (rx) => !!rx.test, rest: "45s between exercises · 90s between rounds", rt: 45,
      timer: (rx) => ({ kind: "vec", opt: { rounds: rx.vec }, title: "PUNCH THROWS" }),
      items: [{ n: "Med-ball rotational shot-put", s: "4/side — your straight right", cue: "Ball at your shoulder, boxing stance side-on to a wall. Drive off the back hip and put the ball into the wall as hard as you can, flat and hard like a punch. A few from a lower crouch for the body-shot version.", id: "mbshot", k: "out", u: "best distance (m)" },
        { n: "Med-ball downward diagonal", s: "4/side — your overhand right", cue: "Ball high outside your shoulder. Drive it down and across your body, letting go toward the opposite hip. Back foot pivots, trunk turns AND side-bends, exactly like the punch.", id: "mbdiag", k: "out", u: "best distance (m)" },
        { n: "Med-ball hook throw", s: "4/side — your lead hook", cue: "Ball held at chest height in bent arms. Pivot hard off the lead leg and sling it sideways into the wall.", id: "mbhook", k: "chk" },
        { n: "Landmine punch", s: "5/side — your loaded straight", cue: "Bar end at your shoulder, in your stance. Drive the hips and PUNCH it up and away — never a slow press. Catch it, go again.", id: "lmpunch", k: "wr", sets: (rx) => rx.vec, reps: "5/side" }],
      rxLine: (rx) => rx.vec + " rounds",
      why: "Straight punches are built on forward drive; hooks on rotation. They're different physical problems, so all four get trained. Medicine ball 3–5 kg — if it isn't flying, it's too heavy.", tr: 2 },
    { L: "H", n: "Nordic Curls", m: 8, noTaper: 1, hide: (rx) => !rx.nor || !!rx.test, rest: "Rest 2:00", rt: 120,
      rxLine: (rx) => rx.nor[0] + " × " + rx.nor[1] + " — ramped",
      items: [{ n: "Nordic curl", s: (rx) => rx.nor[0] + " × " + rx.nor[1] + " — ramped", cue: "Kneel with your heels anchored under something solid. Keeping your body straight from knees to head, lower yourself forward as SLOWLY as you can, catch yourself with your hands, push back up. Stop the set the moment your lower back rounds — not at the rep count.", id: "nordic", k: "wr", sets: (rx) => rx.nor[0], reps: (rx) => rx.nor[1] }],
      why: (rx) => "Before the rounds, on purpose: the hardest eccentric work of the week goes on fresh hamstrings, not on ones that have just done twenty-four minutes of rounds — a maximal eccentric on a tired muscle is how the protective exercise becomes the injury. The rounds after it are bike" + (rx.au ? "" : ", ski") + " and landmine, which don't need a fresh hamstring. And it's still the last day, so the soreness has two leg-easy days to leave before Wednesday. Strong hamstrings on the way down is the best-proven injury protection in all of sport; the reps ramp up over the first month — follow the table. (Week 16: skip.)" },
    { L: "D", n: "Fight Simulation", m: 24, star: 1, sim: 1, hard: 1, hide: (rx) => !!rx.sim.skip || rx.w === 1 || !!rx.test,
      timer: (rx) => ({ kind: "sim", opt: Object.assign({ rounds: rx.sim.rounds || 6, rest: rx.sim.rest, max3: rx.sim.max3 }, rx.au ? { arms: 1 } : {}), title: "FIGHT SIM" }),
      /* from the audit's week the SkiErg's minute is the assault bike with the arms only, and a round logs the bike's calories */
      libAs: (rx) => (rx.au ? ROUNDS_LIB : null),
      items: (rx) => { const u = rx.au ? "bike cal" : "SkiErg m / bike cal";
        return [{ n: "Minute 1", s: rx.au ? ARMS_THIRD : "SkiErg", k: "txt" }, { n: "Minute 2", s: rx.au ? BIKE_THIRD : "Assault bike", k: "txt" }, { n: "Minute 3", s: "Landmine punches (odd rounds) or med-ball slams (even)", k: "txt" },
          { n: "Round 1 output", s: u, id: "fs_rd1", k: "out", u }, { n: "Round 6 output", s: u, id: "fs_rd6", k: "out", u }]; },
      rxLine: (rx) => (rx.sim.rounds || 6) + " × 3 min · rest " + rx.sim.rest + "s" + (rx.sim.tested ? " · SCORED" : rx.sim.max3 ? " · minute 3 flat out" : ""),
      rules: ["Relaxed jaw, shoulders down. Finish a round with your traps by your ears and that round doesn't count, whatever the number says.", "Nose-breathe through rounds 1–3 as a pacing tool, not a test. Mouth open whenever you need it; the round still counts.", "Every rest is ROUND-RECOVERY BREATHING: two physiological sighs the second the round ends (a full breath in through the nose, a short second sip on top, one long slow exhale through the mouth — twice), then nose only, in for 3 and out for 6, for the rest of the break. Stand up, hands off the knees. Hands-on-knees gasping through an open mouth keeps you revved and starts the next round behind; this is the one purely mental minute a fight gives you, and this is where it's practised."],
      recovery: 1,
      why: "Three-minute rounds, never enough rest, holding output across six — nothing else you own trains the actual shape of a fight. The whole game is getting the fade toward 100%.", tr: 3 },
    { L: "E", n: "20-Minute Bike Test", m: 25, star: 1, hard: 1, hide: (rx) => !(rx.w === 1 || rx.w === 16), timer: () => ({ kind: "z2", opt: { min: 20, label: "20-MIN TEST" }, title: "20-MIN TEST" }),
      libAs: (rx) => (rx.au ? T20_LIB : null),
      items: [{ n: "20 minutes, maximum distance", s: (rx) => (rx.au ? "the same bike every time" : "same bike or SkiErg every time"), cue: "5 easy minutes, then 20 minutes for the most distance you can. No pacing plan — go and find out. Write down two numbers: the distance, and the highest heart rate you saw. That peak is your practical maximum; from now on every easy ride sits around 65–75% of it.", id: "bike20", k: "out", u: "distance (m)" },
        { n: "Peak heart rate", s: "highest you saw", id: "bike20hr", k: "out", u: "bpm" }],
      rxLine: () => "20 min max distance — the engine test",
      why: "Replaces the fight rounds in weeks 1 and 16. Week 1 is the baseline; week 16 is the verdict.", tr: 2 },
    { L: "F", n: "The Post-Max Sit", m: 3, hide: (rx) => !!rx.test, timer: () => ({ kind: "postmax", title: "POST-MAX SIT" }),
      rxLine: () => "3 min — straight off the last round",
      items: [{ n: "Seconds to settle onto the anchor", s: "write it down", cue: "Straight off the last round: sit down, eyes closed, heart at 170-plus, chest heaving — and find the breath at the nostrils. Write down the seconds it took to genuinely settle onto it.", id: "postmax", k: "out", u: "seconds" }],
      why: "This is the corner between rounds, trained; nobody practises it and everybody needs it." },
    { L: "G", n: "Core + L-Sit + Hands", m: 10, cal: "lsit", hide: (rx) => !!rx.test, rest: "Rest 60s", rt: 60,
      items: [{ n: "Hanging leg raise", s: "3 × 8–12", cue: "Hang from a bar, dumbbell between your feet if needed, lift the legs to hip height or above, no swinging.", id: "hlr", k: "wr", sets: 3, reps: "8–12" },
        { n: "The L-sit line — at your level", s: "3 sets", cue: "At the first level it's the tuck L-sit: sitting between two boxes or on parallettes, press the floor away until your backside lifts and hold with the knees pulled to the chest; the line climbs one leg at a time to the full L-sit and then the floor L-sit. Straight-arm pushing strength and the stiffest trunk position there is.", id: "lsit", k: "wr", sets: 3, reps: "at your level" },
        { n: "Side plank reach-through", s: "2 × 10/side", cue: "In a side plank, thread your top arm under your body, then rotate open to the ceiling.", id: "sprt", k: "chk" },
        { n: "Hands", s: "knuckle hold 3 × 20s · band wrist extension 2 × 15", cue: "On your fists on a mat, the wrist dead straight; then forearm on the knee, palm down, lifting the knuckles toward you.", id: "hands2", k: "wr", sets: 3, reps: 20 }] },
    { L: "J", n: "The Slow Lane — one lever hold", m: 3, cal: "slowlane", hide: (rx) => !!rx.test || !!rx.dl, rest: "Rest 60s", rt: 60,
      rxLine: () => "one lever · 3 sets · ten seconds a hold to start",
      items: [{ n: "The lever hold — at your level", s: "3 sets", cue: SUNDAY_LEVER, id: "lever", k: "wr", sets: 3, reps: "hold" }],
      w: "The three laws govern this block absolutely: five seconds added per fortnight at most, twelve weeks a level minimum, and any inside-elbow ache buys the lane two weeks off.",
      why: SLOW_WHY },
    { L: "T", n: "Trunk", m: 9, campOnly: 1, rest: "Rest 45s between exercises", rt: 45,
      items: [{ n: "Pallof press", s: "3 × 10/side · 2s hold", cue: "Band at chest height, anchored beside you. Press your hands straight out and hold two seconds without letting it twist you.", id: "c_pallof", k: "wr", sets: 3, reps: "10/side" },
        { n: "Ab wheel rollout", s: "3 × 8–12", cue: "Knees down, roll out only as far as your lower back remains flat, pull back.", id: "c_abwheel", k: "wr", sets: 3, reps: "8–12" },
        { n: "Copenhagen plank", s: "2 × 30s/side", cue: "Side plank with your top foot up on a bench, bottom leg lifted off the floor. Groin strength — the muscles you pivot off.", id: "c_copen", k: "wr", sets: 2, reps: 30 }],
      why: "Camp moves the trunk block to Sunday: Tuesday is a sleep day now, and maximal strength, the power doses, the tendon block, the neck, the Nordics and the trunk are what boxing never covers." },
    { L: "I", n: "Weekly Check", m: 2, review: 1,
      items: [{ n: "Bodyweight", s: "kg", id: "wr_bw", k: "out", u: "kg" }, { n: "Resting heart rate", s: "bpm", id: "wr_rhr", k: "out", u: "bpm" }, { n: "HRV average", s: "ms", id: "wr_hrv", k: "out", u: "ms" },
        { n: "Hips", s: "0–10", id: "wr_hip", k: "out", u: "0–10" }, { n: "Shoulders", s: "0–10", id: "wr_sh", k: "out", u: "0–10" }, { n: "Elbows", s: "0–10", id: "wr_el", k: "out", u: "0–10" }, { n: "Wrists", s: "0–10", id: "wr_wr", k: "out", u: "0–10" },
        { n: "Knees", s: "0–10", id: "wr_kn", k: "out", u: "0–10" }, { n: "Achilles", s: "0–10", id: "wr_ach", k: "out", u: "0–10" },
        { n: "Boxing nights your hands felt slow", s: "count", id: "wr_slow", k: "out", u: "nights" }, { n: "Energy", s: "1–10", id: "wr_en", k: "out", u: "1–10" },
        { n: "Evenings you did RANGE", s: "0–7", id: "wr_home", k: "out", u: "0–7" },
        { n: "Hours of sleep, averaged", s: "hours a night", id: "wr_sleep", k: "out", u: "hours" },
        { n: "Lights-out time, averaged", s: "what time the light went off", id: "wr_lights", k: "out", u: "e.g. 21:30" }],
      rangeTests: 1,
      note: "Two slow-hands nights, or three yellows in one week = next week is an easy week, whatever the plan says. Shoulders, elbows or wrists at 4 or above out of 10 here, and next week every calisthenics line is holds only. Every 4–6 weeks: tape — arms, shoulders, waist." }] },

  /* ---------------- THE LIGHT SESSION ---------------- */
  light: { n: "LIGHT SESSION", t: "After head contact", m: 30, ac: C.violet,
    intro: "The morning after any sparring: Tuesday's warm-up, Thursday's neck block, Monday's shoulder circuit — about 30 minutes, or nothing. No heavy lifting, no sprinting, no jumping for 24 hours after head contact. Any headache, fogginess or light sensitivity: do nothing, and tell your coach.", b: [
    { L: "A", n: "Warm-up", m: 6, p: "GEN" },
    { L: "B", n: "Neck", m: 10, p: "NECK", items: [{ n: "The full neck block", s: "4 movements", id: "neck", k: "chk" }] },
    { L: "C", n: "Shoulder Circuit + Band Catch", m: 8, p: "CUFF", items: [{ n: "Circuit + band deceleration catch", s: "2 rounds · then 2 × 8/arm", id: "catch", k: "chk" }] }] },
};

/* The day's page: the camp's when Camp Mode is on, the Fighter's when it
   isn't. Camp days with no page of their own (week 1's Monday, fight week
   after the bell, the hand-back) return null and get a card instead. */
const sessFor = (day, rx) => {
  if (MODE.spp) return sppSess(day);
  const S0 = MODE.trans ? transitionSess(day, rx) : MODE.prep ? prepSess(day) : MODE.camp ? campSess(day, rx || rxFor(1)) : S[day];
  /* OPTIMAL FIGHTER · MOVE, laid over the day: the camp's final week has only
     its speed session's lower pushes — wherever the fight's weekday puts
     it — and the week before a camp has none */
  if (MODE.camp && rx && rx.pre) return S0;
  if (MODE.camp && rx && (rx.fightWeek || inRunIn(day, rx))) return S0 && S0.fwKey === "tue" ? withFinalWeek(S0) : S0;
  const prog = MODE.trans ? "trans" : MODE.prep ? "prep" : MODE.camp ? "camp" : "fighter";
  /* then THE CORE from 23 November: three for the abs and the core every training day, and the kneeling jump into a box jump (core.js).
     A page that runs on another day's lines (the rehearsal off a Sunday) takes that day's movement work */
  const od = (S0 && S0.ovDay) || day;
  return withCore(prog, od, withMove(prog, od, S0));
};

/* Is this day a sleep day? Friday, in both programs. */
const sleepDay = (day, rx) => {
  const sx = sessFor(day, rx);
  return !!(sx && sx.sleep);
};

/* blocks visible for a day in a given week, in the order they are performed */
function blocksFor(day, rx, bare) {
  const sess = sessFor(day, rx); if (!sess) return [];
  if (sess.sleep) return [];
  let b = sess.b.filter((x) => x.sp || !(x.hide && x.hide(rx)));
  if (!MODE.camp) {
    b = b.filter((x) => !x.campOnly);
    if (MODE.lastTen) b = b.filter((x) => !x.noTaper);
    if (day === "sat" && rx.lowerLead) { const e = b.findIndex((x) => x.L === "E"), f = b.findIndex((x) => x.L === "F"); if (e >= 0 && f >= 0 && e < f) { const arr = b.slice(); const tmp = arr[e]; arr[e] = arr[f]; arr[f] = tmp; b = arr; } }
  }
  /* Strength, Power and Physique's trim: a card it moved inside its day
     goes before the card it names */
  if (MODE.spp) {b = sppOrder(b, rx);b=applyPhysiqueAccessories(b,{day,rx,history:PHYSIQUE_VARIANTS.history});}
  /* THE SHORTER SESSION: the warm-up and the exercises that matter most that day (keep, on the card), in the order they were in */
  if (rx.short && b.some((x) => v(x.keep, rx))) b = b.filter((x) => !x.L || /^warm-up/i.test(String(v(x.n, rx))) || v(x.keep, rx));
  /* a sore tendon or hamstring takes the jumps and the sprints off every card they are on (guard.js) */
  return bare ? b : guardDay(b, rx, guardOf(rx, false), PROTO);
}
/* the line that says so, on a day it changes: "" on every other */
const guardNote = (day, rx) => { const g = guardOf(rx, false); if (!g) return "";
  const all = blocksFor(day, rx, 1), left = guardDay(all, rx, g, PROTO);
  return left.length !== all.length || left.some((b) => b.guarded) || (rx.noImpact && all.some((b) => b.engKey === "base")) ? guardWhy(rx) : ""; };
/* a red morning: the hard cards come off, the pushes run at half effort on their card's red twin, and no jump, sprint, throw or test is left anywhere */
const redDay = (blocks, rx) => { const kept = blocks.filter((x) => !x.hard).map((x) => (rx && rx.guardOn && x.redTest) || x.red || x);
  return rx && rx.guardOn ? guardDay(kept, rx, guardOf(rx, true), PROTO) : kept; };
const realBlocks = (day, rx) => blocksFor(day, rx).filter((x) => x.L);
/* A day's minutes, the way TODAY adds them: every card the day has, and
   the walk between two of them. The week view shows this number, not the
   session's own, which leaves out the cards added on top of it. */
/* A card's own minutes. A session run on a clock is as long as its clock, and two minutes to get on the machine: from
   GUARD_SINCE the page says that wherever the written minutes were more than three out. */
const CLOCK_SETUP = 2;
export const blockMins = (b, rx) => { const m = Number(v(b.m, rx)) || 0; if (!rx || !rx.guardOn || !(b.eng || b.sim)) return m;
  const t = v(b.timer, rx); if (!t) return m;
  let list = null; try { list = steps(t.kind, t.opt || {}); } catch (e) { return m; }
  const secs = Array.isArray(list) ? list.reduce((a, x) => a + (Number(x.s) || 0), 0) : 0, own = Math.ceil(secs / 60) + CLOCK_SETUP;
  return secs > 0 && Math.abs(own - m) > 3 ? own : m; };
export const dayMinutes = (day, rx) => realBlocks(day, rx).filter((b) => !(b.review && day === "sun")).reduce((a, b) => a + blockMins(b, rx) + (Number(b.tr) || 0), 0);
/* The cards a day's ticks are measured against. A card added to a programme
   after it began carries the first date it counts from (since). A day before
   that date was trained without the card, so the card doesn't count against
   it: the day is measured against the cards it had. The week's prescription
   carries its Monday (mon) where the season knows it. */
export const countsOn = (block, isoDay) => !(isoDay && block.since && isoDay < block.since);
const countedBlocks = (day, rx) => { const iso = rx && rx.mon ? addDays(rx.mon, DAYS.indexOf(day)) : null;
  /* an early day (THE EARLY START) counts the cards Monday 14 December does */
  const at = rx && rx.early && iso && iso < EARLY.as ? EARLY.as : iso;
  return realBlocks(day, rx).filter((x) => countsOn(x, at)); };
/* HOW MUCH OF A DAY IS DONE: [ticked, to do]. An optional extra counts for neither. On a day a sore joint or the shorter session
   took cards off, what was ticked before that still counts as done, and nothing that came off is owed. */
const dayCount = (w, day, rx, ticks) => {
  const list = countedBlocks(day, rx), t = ticks || [], off = !!rx && ((rx.soreToday && rx.soreToday.length > 0) || !!rx.short);
  if (!off && !list.some((b) => v(b.opt, rx))) return [t.length, list.length];
  const need = {}; list.forEach((b) => { if (!v(b.opt, rx)) need[b.L] = 1; });
  if (off) { const rx0 = rxFor(w, day, { sore: [], short: 0 }); countedBlocks(day, rx0).forEach((b) => { if (t.indexOf(b.L) >= 0 && !v(b.opt, rx0)) need[b.L] = 1; }); }
  return [t.filter((L) => need[L]).length, Object.keys(need).length]; };
/* the same for the lists of days: `rx` is what the list reads its week with, `rxd` the day's own when it has it. A day with a sore
   joint or a shorter session is always read by its own. */
const daysWork = (w, day, rx, rxd, ticks) => { if (!MODE.camp && day === "sat" && rx.test) return [(ticks || []).length, 1];
  const own = rxd || rxFor(w, day), off = (own.soreToday && own.soreToday.length > 0) || !!own.short;
  return dayCount(w, day, off || rxd ? own : rx, ticks); };
/* The running order for today, with the day's readiness already resolved
   into it: on a red day the hard steps are not shown as struck-through
   conditions, they are simply not in the order. */
const orderFor = (day, rx, ready) => {
  let b = blocksFor(day, rx); if (ready === "R") b = redDay(b, rx);
  /* PREP's yellow takes 7% off the bar, runs the interval session at 90%
     and drops the last block. The first two are applied where the load and
     the session are built; this is the third. */
  if (MODE.prep && ready === "Y") { const last = b.filter((x) => x.L); if (last.length > 1) b = b.filter((x) => x !== last[last.length - 1]); }
  return b;
};

/* ================================================================
   THE CARDS — the session as one card per exercise.

   A block of the running order becomes cards: the warm-up is one card
   with a checklist; paired and round-based work (the drive and punch
   holds, the contrast circuits, the bench contrast, the rounds, the
   punch throws) is one card that runs a guided round timer; an
   interval session or a test with a timer is one card with its fields;
   everything else is a card per exercise. Every card carries the
   library entry it is.
   ================================================================ */
const ROUND_KINDS = { contrast: 1, csim: 1, sim: 1, drivepunch: 1, vec: 1, circuit: 1 };
const ENGINE_KINDS = { z2: 1, vo2: 1, lac: 1, mod: 1, tempo: 1, thr: 1, rz: 1, ergrounds: 1, nasal: 1, bursttest: 1, settle: 1, postmax: 1, recovery: 1 };
/* the lines of a warm-up checklist that are loads and notes, not moves */
const NOT_A_MOVE = /^(bar|\d+%|\d+\s*m\s*@|loading|set-up|the hold|it should|weak side|straight knee|slow beats fast|plus|then|three things|if you skip)/i;
const cleanName = (s) => String(s || "").replace(/\s+[—–]\s+at your level\s*$/i, "").trim();
const firstLib = (...names) => { for (const n of names) { const l = n ? libFor(n) : null; if (l) return l; } return null; };
/* a top triple's card carries the TOP TRIPLE entry and the lift's own */
const topLib = (...names) => [].concat(libFor("top triple") || [], firstLib(...names) || []);
/* every row with a bench throw in it carries the BENCH THROW entry: the
   safety stops it's set up on */
const BENCH_THROW_LIB = LIBRARY.find((e) => e.n === "BENCH THROW") || null;
const withBenchThrow = (c, rx) => {
  const has = (l) => (l || []).some((e) => e === BENCH_THROW_LIB);
  const names = [c.n, c.item ? v(c.item.n, rx) : ""].concat((c.parts || []).map((p) => p.n));
  if (!BENCH_THROW_LIB || has(c.lib)) return c;
  if (names.some((n) => /bench throw/i.test(String(n || ""))) || (c.parts || []).some((p) => has(p.lib))) c.lib = (c.lib || []).concat([BENCH_THROW_LIB]);
  return c;
};

function gymCards(blocks, rx, o) {
  o = o || {};
  const calc = o.calc || (() => null);
  const out = [];
  blocks.forEach((b) => {
    if (!b.L) return;
    const name = String(v(b.n, rx) || "");
    const items = (v(b.items, rx) || []);
    const its = items.filter((x) => x.k !== "txt");
    const timer = b.timer ? b.timer(rx) : null;
    const rest = restCol(v(b.rest, rx)), rt = v(b.rt, rx);
    const base = { L: b.L, b, rest, rt, timer, mins: blockMins(b, rx), tr: Number(b.tr) || 0, block: name };
    const row = rowFor(b, rx, calc, o.calis, b.cal ? calMode(rx, o.taper, o.jointFlag) : null);
    const blockPres = [row.work, row.load, row.rest].filter(Boolean).join(" · ");
    const proto = v(b.p, rx) && PROTO[v(b.p, rx)] ? PROTO[v(b.p, rx)] : null;
    /* the warm-up: one card, a checklist */
    if (/^warm-up/i.test(name) && proto) {
      const list = [];
      /* ti: the row's place in the full list, which its tick is kept under, so rows that come off never move another row's tick */
      const rowOf = (r, ti) => ({ n: r[0], s: NOT_A_MOVE.test(r[0]) ? r[1] : r[1].split(" — ")[0], move: !NOT_A_MOVE.test(r[0]), lib: NOT_A_MOVE.test(r[0]) ? null : libFor(r[3] || r[0]), lv: r[2] || null, ti });
      proto.i.forEach((r, k) => { const ti = proto.ix ? proto.ix[k] : k; list.push(r[1] ? rowOf(r, ti) : { head: r[0], ti }); });
      const n0 = proto.n0 || proto.i.length; let add = 0;
      its.forEach((it) => { const lib = libFor(v(it.n, rx));
        if (lib && list.some((r) => r.lib && r.lib[0] === lib[0])) return;
        list.push({ n: v(it.n, rx), s: v(it.s, rx), move: true, lib, ti: n0 + (it.tq != null ? it.tq : add) }); add++; });
      out.push(Object.assign({}, base, { key: b.L, kind: "warm", n: proto.mv ? "The movement block" : "Warm-up", pres: v(b.rxLine, rx) || proto.s, list, cutRows: (proto.cut || []).map((x) => rowOf(x.r, x.ti)), lib: null }));
      return;
    }
    /* a test block that is several tests: a card for each */
    if (timer && timer.kind === "bursttest" && its.some((x) => !/burst/.test(x.id || ""))) {
      [["Burst decrement test", /burst/], [its.some((x) => /_jump$/.test(x.id || "")) ? "Broad jump and throw tests" : "Throw tests", /_jump$|_throw$/], ["BOLT", /bolt/], ["Tape and weight", /_bw$|_waist$|_rhr$/]].forEach((g, gi) => {
        const outs = its.filter((x) => g[1].test(x.id || "")); if (!outs.length) return;
        out.push(Object.assign({}, base, { key: b.L + ":" + gi, kind: gi === 0 ? "eng" : "out", n: g[0], timer: gi === 0 ? timer : null,
          pres: gi === 0 ? String(v(b.rxLine, rx) || "") : outs.map((x) => v(x.n, rx)).join(" · "), lib: libFor(gi === 1 ? "Broad jump and throw tests" : g[0]), outs }));
      });
      return;
    }
    /* the rounds and the pairs: one card, a guided round timer */
    const squatContrast = b.mainLift === "squat" && rx.lift === "contrast" && its.some((x) => x.id === "p_circuit");
    if ((timer && ROUND_KINDS[timer.kind]) || b.sim || squatContrast) {
      let tm = squatContrast ? { kind: "contrast", opt: { rounds: rx.cr || 3, rest: 180, items: ["BACK SQUAT — 2 REPS", "BOX JUMP ×3", "TRAP BAR JUMP ×3", "BAND-ASSISTED JUMP ×3"] }, title: "SQUAT CONTRAST CIRCUIT" }  : timer;
      // The circuit's work clock must say what the athlete actually does.
      // Keep the safety replacement hold and its original duration untouched.
      const rowTarget=tm?.kind==="circuit"&&b.cal==="ringrow"&&o.calis?ringRowTarget(o.calis):null;
      if(rowTarget)tm={...tm,opt:{...tm.opt,items:tm.opt.items.map(item=>/^RING ROWS — AT YOUR LEVEL$/i.test(item.l)?{...item,l:"RING ROWS × "+rowTarget.reps+(rowTarget.perSide?" PER SIDE":"")}:item)}};
      const parts = squatContrast ? ["Back squat", "Box jumps", "Trap bar jumps", "Band-assisted jumps"].map((n) => ({ n, lib: libFor(n) }))
        : b.sim ? [v(b.libAs, rx) || "The rounds", "The corner minute"].map((n) => ({ n, lib: libFor(n) }))
        : its.filter((x) => x.k !== "out").map((x) => ({ n: cleanName(v(x.n, rx)), lib: libFor(v(x.n, rx)) }));
      /* a circuit shows its own entry first, if it has one, then every exercise in it */
      const lib = tm && tm.kind === "circuit"
        ? [].concat(libFor(tm.title) || [], ...parts.map((p) => p.lib || [])).filter((e, i, a) => a.indexOf(e) === i)
        : firstLib(v(b.libAs, rx), tm && tm.title, name) || [].concat(...parts.map((p) => p.lib || []));
      out.push(Object.assign({}, base, { key: b.L, kind: "round", n: squatContrast ? "Squat contrast circuit" : tm && tm.title === "BENCH CONTRAST" ? "Bench contrast" : name,
        pres: v(b.rxLine, rx) ? String(v(b.rxLine, rx)) + (row.load ? " · " + row.load : "") : blockPres, timer: tm, parts, rowTarget, lib: lib && lib.length ? lib : null,
        outs: its.filter((x) => x.k === "out"), lifts: its.filter((x) => x.k === "wr" && x.mk) }));
      return;
    }
    /* an interval session, a timed test, the settle: one card with its fields */
    if (b.eng || b.settle || (timer && ENGINE_KINDS[timer.kind]) || b.profile || b.jumpCheck) {
      const E = b.eng ? engMap()[rx[b.engKey || "eng"]] : null;
      out.push(Object.assign({}, base, { key: b.L, kind: "eng", n: name,
        pres: b.engKey === "base" ? v(b.rxLine, rx) : b.engLine ? b.engLine(rx) : E ? E.d : (v(b.rxLine, rx) || blockPres), lib: firstLib(v(b.libAs, rx), name, E && E.n, its[0] && v(its[0].n, rx)),
        outs: its.filter((x) => x.k === "out"), checks: its.filter((x) => x.k === "chk") }));
      return;
    }
    /* the weekly check: one card, its numbers */
    if (b.review) {
      out.push(Object.assign({}, base, { key: b.L, kind: "review", n: name, pres: "", lib: libFor(name), outs: its.filter((x) => x.k === "out") }));
      return;
    }
    /* a block of tests, each its own card */
    if (b.prepTest) {
      its.forEach((it, j) => out.push(Object.assign({}, base, { key: it.k0 || b.L + ":" + j, kind: it.k === "top" ? "top" : "out", n: v(it.n, rx), pres: v(it.s, rx), item: it,
        lib: it.k === "top" ? topLib(v(it.n, rx)) : libFor(v(it.n, rx)), outs: it.k === "top" ? [] : [it] })));
      return;
    }
    /* nothing but the block itself */
    if (!its.length) {
      out.push(Object.assign({}, base, { key: b.L, kind: "chk", n: name, pres: blockPres || v(b.rxLine, rx) || "", lib: libFor(name) }));
      return;
    }
    /* a card per exercise; a block of one is named as the block is. An
       exercise with its own rest — one half of a pair — says its own. */
    const exCard = (it, j, single) => {
      const itn = v(it.n, rx);
      /* a block of one is named as the block is, unless its exercise
         names its own card: Sunday's back hold and Jefferson curl */
      const nm = single ? (it.title || name) : cleanName(itn);
      const p = splitPres(v(it.s, rx));
      const kg = it.mk && it.pct != null ? holdBallisticLoad(it.id, calc(it.mk, v(it.pct, rx)), isBallisticLoad(it.id) ? o.ballisticHistory?.(it.id) : null) : null;
      const bwp = v(it.bwp, rx);
      const rest1 = it.rest != null ? String(v(it.rest, rx) || "") : rest;
      let pres;
      /* a calisthenics line's own row reads its level; the block's other exercises read their own */
      if (b.cal && (single || LINE_OF[it.id] === b.cal || it.id === b.cal)) pres = [row.work, row.load, row.rest].filter(Boolean).join(" · ");
      else pres = [p[0] || v(it.s, rx), kg ? kg.join("–") + " kg" : p[1], bwp && o.bw ? Math.round(o.bw * bwp[0] / 100) + "–" + Math.round(o.bw * bwp[1] / 100) + " kg " + (it.bwl || "") : "", rest1].filter(Boolean).join(" · ");
      /* the three sighs are home-routines.md's THREE BIG SIGHS, not a library entry */
      const sighs = /physiological sighs/i.test(nm);
      /* a block that runs another exercise in its rests carries that one's entry too */
      const also = it.also !== undefined ? v(it.also, rx) : b.alsoLib ? v(b.alsoLib, rx) : null;
      const lib0 = sighs ? null : it.k === "top" ? topLib(nm, itn) : firstLib(nm, itn);
      const rowTarget=it.id==="ringrow"&&o.calis?ringRowTarget(o.calis):null;
      const resolvedItem=rowTarget?{...it,reps:rowTarget.reps}:it;
      if(rowTarget)pres=[Math.max(1,Number(v(it.sets,rx))||1)+" sets × "+rowTarget.repLabel,"Level "+rowTarget.level,rest1].filter(Boolean).join(" · ");
      return Object.assign({}, base, it.rest != null ? { rest: rest1 } : {}, it.rt != null ? { rt: v(it.rt, rx) } : {}, it.restT ? { restT: it.restT } : {},
        { key: it.k0 || (single ? b.L : b.L + ":" + j), kind: it.k === "wr" ? "lift" : it.k === "out" ? "out" : it.k === "top" ? "top" : "chk",
        n: nm, pres, item: resolvedItem, rowTarget, kg, lib: also && lib0 && it.k === "wr" ? lib0.concat(libFor(also) || []) : lib0, desc: sighs ? SIGHS.words : null, outs: it.k === "out" ? [it] : [],
        /* the first work set is the first after a top triple */
        first: j === Math.max(0, its.findIndex((x) => x.k !== "top")), lastOfBlock: j === its.length - 1 });
    };
    /* a pair: two exercises on one card, a set of one, its rest, a set of
       the other — every set logged on its own exercise */
    if (b.pair && its.length === 2) {
      const subs = its.map((it, j) => withBenchThrow(exCard(it, j, false), rx));
      out.push(Object.assign({}, base, { key: b.L, kind: "pair", n: name, pres: String(v(b.rxLine, rx) || ""), subs,
        lib: [].concat(...subs.map((c) => c.lib || [])).filter((e, i, a) => a.indexOf(e) === i), parts: subs.map((c) => ({ n: c.n, lib: c.lib })) }));
      return;
    }
    its.forEach((it, j) => out.push(exCard(it, j, its.length === 1)));
  });
  return out.map((c) => withBenchThrow(c, rx));
}

/* THE CARDS A DAY SHOWS, WITH WHAT'S BEEN DONE LEFT AS IT WAS DONE. The morning's colour can change after training has started,
   something can start to hurt, or the athlete can take the shorter session. Whatever is still to do follows the new answer. A
   card already ticked keeps the page it was ticked on (at, kept beside its tick). A card with sets in it that has just come off
   stays on the page, stopped, with those sets. Weeks from GUARD_SINCE. */
const stateSay = (r, is) => [r || "", (is.sore || []).join("+"), is.short ? "s" : ""].join("|");
const stateOf = (t) => { const [r, sore, sh] = String(t || "").split("|"); return { r: r || "", sore: sore ? sore.split("+") : [], short: sh ? 1 : 0 }; };
/* has anything been put in this card today? */
export const cardStarted = (c, log, dk) => { const any = (e) => !!e && ((Array.isArray(e.sets) && e.sets.some((x) => x && x.ok)) || (Array.isArray(e.runs) && e.runs.some(Boolean)) || (e.w != null && String(e.w).trim() !== "" && !Array.isArray(e.sets)));
  if (c.kind === "warm") return Object.values((log[dk + "-wu_" + c.key] || {}).t || {}).some(Boolean);
  return [c].concat(c.subs || []).some((x) => (x.item && any(log[dk + "-" + x.item.id])) || (x.outs || []).some((o) => any(log[dk + "-" + o.id]))); };
export function cardsForDay({ week, day, src, ready, log, dk, dl, opts }) {
  const now = dayState(week, day), from = src || day;
  /* a red day is short already: the shorter session has nothing to add to it */
  const make = (r, is0) => { const is = r === "R" ? Object.assign({}, is0, { short: 0 }) : is0, rx = easyDayRx(rxFor(week, day, is), day, r), all = realBlocks(from, rx), bl = r === "R" ? redDay(all, rx) : all;
    const cs = gymCards(bl, rx, typeof opts === "function" ? opts(r, rx) : opts);
    /* a block's minutes shared out across its cards, the walk to the next on its last */
    bl.forEach((b) => { const its = cs.filter((c) => c.b === b && !(c.kind === "review" && day === "sun")), m = blockMins(b, rx) / Math.max(1, its.length); its.forEach((c, i) => { c.min1 = m; c.tr1 = i === its.length - 1 ? Number(b.tr) || 0 : 0; }); });
    return { rx, cards: cs }; };
  const here = make(ready, now), rx = here.rx, state = stateSay(ready, now);
  if (!rx.guardOn) return { rx, cards: here.cards, state };
  const map = (log || {})[dk + "-cards"] || {}, m = map.m || {}, at = map.at || {}, ticked = dl || [];
  const out = here.cards.slice(), made = {};
  const known = (L) => Object.keys(m).some((k) => k === L || k.indexOf(L + ":") === 0);
  const isDone = (c) => (m[c.key] !== undefined ? !!m[c.key] : !known(c.L) && ticked.indexOf(c.L) >= 0);
  const put = (c, list, was, stopped) => { const k = Object.assign({}, c, { was, stopped }), i = out.findIndex((x) => x.key === c.key);
    if (i >= 0) { out[i] = k; return; }
    let j = -1; for (let q = list.findIndex((x) => x.key === c.key) - 1; q >= 0 && j < 0; q--) j = out.findIndex((x) => x.key === list[q].key);
    out.splice(j + 1, 0, k); };
  Object.keys(at).forEach((key) => { if (at[key] === state) return; const is = stateOf(at[key]), x = made[at[key]] || (made[at[key]] = make(is.r, is));
    const c = x.cards.find((y) => y.key === key); if (c && isDone(c)) put(c, x.cards, { rx: x.rx, ready: is.r }, 0); });
  /* what a card's jumps had logged before they came off it, on the block's first card */
  out.forEach((c, i) => { if (!c.was && c.b && c.b.cut && c.b.cut.length && out.findIndex((y) => y.b === c.b) === i) c.cutShow = c.b.cut; });
  const itemsIn = (c) => [c].concat(c.subs || []).filter((y) => y.item && y.item.id).map((y) => ({ id: y.item.id, n: y.n }));
  const lookBack = (r0) => { const x = make(r0, { sore: [], short: 0 }), ids = {};
    out.forEach((c) => { itemsIn(c).concat(c.cutShow || []).forEach((y) => { ids[y.id] = 1; }); (c.outs || []).forEach((o) => { ids[o.id] = 1; }); });
    x.cards.forEach((c) => { const o = out.find((y) => y.key === c.key), its = itemsIn(c);
      /* the card is still there with another exercise in it (a test day's usual sets): what went into the first is shown on it */
      if (o) { const lost = its.filter((y) => !ids[y.id] && cardStarted({ item: y }, log || {}, dk)); if (lost.length) o.cutShow = (o.cutShow || []).concat(lost); return; }
      if (its.some((y) => ids[y.id])) return;
      const d = isDone(c); if (d || cardStarted(c, log || {}, dk)) put(c, x.cards, { rx: x.rx, ready: r0 }, d ? 0 : 1); }); };
  if (now.sore.length || now.short || ready === "R") lookBack(ready === "R" ? "G" : ready);
  /* a red answer put right: the sets done on the red page */
  if (ready !== "R" && Object.keys(log || {}).some((k) => k.indexOf(dk + "-") === 0 && log[k] && Array.isArray(log[k].sets) && log[k].sets.some((y) => y && y.ok))) lookBack("R");
  return { rx, cards: out, state };
}
/* THE SHORTER SESSION a day has, if it has one: what it keeps, the most important first, and the minutes of each version. Null on
   a day without one, or where it would take nothing off. */
export function shorterDay(week, day, rx) {
  const is = { sore: rx.soreToday || [], short: 0 }, rx0 = rx.short ? rxFor(week, day, is) : rx, all = realBlocks(day, rx0), kept = realBlocks(day, rxFor(week, day, Object.assign({}, is, { short: 1 })));
  if (!all.some((b) => v(b.keep, rx0)) || kept.length >= all.length) return null;
  const mins = (bs) => Math.round(bs.reduce((a, b) => a + blockMins(b, rx0) + (Number(b.tr) || 0), 0));
  const name = (b) => String(v(b.n, rx0)), warm = (b) => /^warm-up/i.test(name(b)), L = {}; kept.forEach((b) => { L[b.L] = 1; });
  return { keep: kept.filter((b) => !warm(b)).sort((a, b) => v(a.keep, rx0) - v(b.keep, rx0)).map(name), out: all.filter((b) => !L[b.L]).map(name), full: mins(all), mins: mins(kept) };
}
/* minutes between the session and the card put off to later in the day */
const LATER_GAP = 240;
/* the week's prescription a card reads by: its own, when it was done under another answer */
const rxOfCard = (c, rx) => (c && c.was ? c.was.rx : rx);

/* A SEASON DAY'S CARDS for the tests and the checks (guard.test.jsx): the cards one day shows, with the given Sunday scores in
   the log and the morning's colour, and the day's minutes. It puts back everything it borrows. */
export function cardsOn(season, row, day, o) {
  const keep = [SEASON.s, GATE.log, GATE.profiles, MODE.mac, EDGE.ready, GATE.source, COMEBACK.spans], q = o || {};
  SEASON.s = season; GATE.log = q.log || {}; GATE.profiles = q.profiles || null; GATE.source = q.source || null; EDGE.ready = {}; COMEBACK.spans = q.comeback || [];
  try { setModeFor(row.mac); const dk = dayKey(row.mac, row.kw, day);
    const { rx, cards } = cardsForDay({ week: row.kw, day, ready: q.ready || "", log: GATE.log, dk, dl: q.done || [], opts: { bw: q.bw || null } });
    return { rx, cards, dk, mins: dayMinutes(day, rx), note: guardNote(day, rx), count: dayCount(row.kw, day, rx, q.done || []) };
  } finally { SEASON.s = keep[0]; GATE.log = keep[1]; GATE.profiles = keep[2]; GATE.source = keep[5]; COMEBACK.spans = keep[6]; EDGE.ready = keep[4]; setModeFor(keep[3]); }
}

/* EVERY CLOCK A CARD CAN START (brief 46): its own (the rounds, an interval,
   a test), and the rest a logged set starts — each half of a pair its own —
   as GymCardOne starts them. The check of every timer reads them. */
export function cardTimers(c, rx) {
  const out = [];
  [c].concat(c.subs || []).forEach((x) => {
    if (x.timer) out.push(x.timer);
    if (x.kind === "warm" || x.kind === "round" || x.kind === "eng" || x.kind === "top") return;
    const runs = x.kind === "out" && x.item && x.item.runs && SETS_LEAD.test(String(v(x.item.s, rx) || ""));
    if ((x.kind === "lift" || setsOf(x, rx) || runs) && x.rt !== 0) out.push(x.restT ? v(x.restT, rx) : { kind: "rest", opt: { secs: Number(x.rt) || 60 }, title: "REST" });
  });
  return out;
}

/* Every card of every day of the four programs, for the library check:
   { program, week, day, n, lib, rows }. `rows` are the moves inside a
   warm-up or a round card, each with its own entry. */
/* The seasons the catalog walks: the master camp and Prep's cycle (the
   "main" ones the program tests read), then the camps the builder makes
   from other answers — every fitness, every emphasis, short formats,
   short notice, a fight off a Saturday, a fitted Prep — so the library
   check and the proof's scan see every week the app can generate. */
export const CATALOG_SEASONS = (() => {
  const P = (from, made, inputs) => ({ from, made, inputs: Object.assign({ booked: true, rounds: 6, mins: 3, rest: 60, weighIn: "before", fitness: "good", emphasis: "none" }, inputs) });
  const out = [
    { set: "master", main: true, plans: [P("2027-01-04", "2026-12-31", { fight: "2027-03-13" })], today: "2026-12-31" },
    { set: "cycle", main: true, plans: [P("2026-01-05", "2026-01-05", { booked: false })], today: "2026-01-05" },
    { set: "example1", plans: [P("2026-10-12", "2026-10-08", { fight: "2026-11-28", rounds: 3, mins: 2, fitness: "low", emphasis: "durability" })], today: "2026-10-08" },
    { set: "example2", plans: [P("2026-10-12", "2026-10-08", { fight: "2026-11-28", rounds: 3, mins: 2, fitness: "low", emphasis: "durability" }), P("2026-12-07", "2026-12-02", { fight: "2027-03-13", fitness: "low" })], today: "2026-12-02" },
    { set: "prep14", plans: [P("2026-09-28", "2026-09-28", { fight: "2027-03-13" })], today: "2026-09-28" },
  ];
  ["power", "strength", "durability"].forEach((em) => ["low", "moderate", "good"].forEach((fit) =>
    out.push({ set: em + "-" + fit, plans: [P("2027-01-04", "2027-01-01", { fight: "2027-03-13", emphasis: em, fitness: fit })], today: "2027-01-01" })));
  [[9, "moderate"], [8, "low"], [7, "good"], [6, "moderate"], [5, "good"], [4, "low"], [3, "moderate"], [2, "low"], [1, "good"]].forEach(([n, fit]) => {
    const mon = "2027-01-04", fight = addDays(mon, 7 * (n - 1) + 5);
    out.push({ set: "weeks" + n + "-" + fit, plans: [P(mon, "2027-01-01", { fight, fitness: fit, rounds: n % 2 ? 4 : 10, mins: n % 2 ? 2 : 3 })], today: "2027-01-01" });
  });
  out.push({ set: "wednesday-fight", plans: [P("2027-01-04", "2027-01-04", { fight: "2027-03-10", rounds: 5, mins: 3, rest: 90, weighIn: "day" })], today: "2027-01-04" });
  out.push({ set: "fitted-9", plans: [P("2026-11-02", "2026-11-02", { fight: "2027-03-13", fitness: "moderate" })], today: "2026-11-02" });
  /* Worked Example 3: the comeback, and the same Prep carried on when the date moves */
  out.push({ set: "comeback", plans: [P("2026-10-26", "2026-10-25", { fight: "2027-03-13", fitness: "low", emphasis: "power" })], today: "2026-10-25" });
  out.push({ set: "carried", plans: [P("2026-10-26", "2026-10-25", { fight: "2027-03-13", fitness: "low", emphasis: "power" }), P("2026-11-16", "2026-11-12", { fight: "2027-04-10", fitness: "low", emphasis: "power" })], today: "2026-11-12" });
  /* the same fight called off on Thursday 3 December: Prep carried on to its test week, then the cycle */
  out.push({ set: "called-off", plans: [P("2026-10-26", "2026-10-25", { fight: "2027-03-13", fitness: "low", emphasis: "power" }), P("2026-12-07", "2026-12-03", { booked: false, fight: null, fitness: "low", emphasis: "power" })], today: "2026-12-03" });
  /* no fight, from low fitness: the cycle's first weeks ease you in */
  out.push({ set: "cycle-low", plans: [P("2026-10-26", "2026-10-25", { booked: false, fitness: "low" })], today: "2026-10-25" });
  /* Strength, Power and Physique: its twelve weeks from the start, and
     picked inside a Prep — the Prep carried on to its test day, then the
     twelve weeks */
  out.push({ set: "spp", plans: [P("2027-02-15", "2027-02-14", { booked: false, spp: true })], today: "2027-02-14" });
  out.push({ set: "prep-then-spp", plans: [P("2026-10-26", "2026-10-25", { booked: false }), P("2026-11-02", "2026-10-29", { booked: false, spp: true })], today: "2026-10-29" });
  /* fights in a series (brief 40). Three weeks, then eighteen days to a
     Wednesday: the easy week with its back-in Saturday, the first week
     back in the sharpen week's shape, a sharpen week with no retests.
     Six weeks, then two: a build week as the first week back, and an easy
     week with fight week straight after it */
  const F2 = (fight) => ({ fight, rounds: 6, mins: 2, rest: 60 });
  out.push({ set: "series", plans: [P("2027-02-22", "2027-02-20", Object.assign(F2("2027-05-01"), { fitness: "low", emphasis: "durability", more: [F2("2027-05-22"), F2("2027-06-09")] }))], today: "2027-02-20" });
  out.push({ set: "series-far", plans: [P("2027-02-22", "2027-02-20", Object.assign(F2("2027-05-01"), { emphasis: "power", more: [F2("2027-06-12"), F2("2027-06-26")] }))], today: "2027-02-20" });
  return out;
})();

/* Everything a block says on its page, for the proof's scans: its name,
   its lines, every item's name, prescription and cue, its rules and notes */
const sayOf = (c, rx) => {
  const b = c.b || {}, out = [c.n, c.pres];
  [b.n, b.rxLine, b.w, b.why, b.note].forEach((x) => out.push(v(x, rx)));
  (v(b.items, rx) || []).forEach((it) => out.push(v(it.n, rx), v(it.s, rx), v(it.cue, rx)));
  (v(b.rules, rx) || []).forEach((r) => out.push(r));
  return out.filter((x) => x != null && x !== "").map(String).join(" | ");
};
/* Every card of every day of every program, for the library check:
   { program, week, day, n, lib, rows, say }. `rows` are the moves inside
   a warm-up or a round card, each with its own entry. `seasons` walks
   other seasons in place of the catalog's own. */
export function sessionCatalog(only, seasons) {
  const keepM = Object.assign({}, MODE), keepS = SEASON.s, keepE = Object.assign({}, EDGE);
  const out = [];
  const push = (program, w, day, rx, extra) => {
    gymCards(realBlocks(day, rx), rx).forEach((c, i) => out.push(Object.assign({ program, week: w, day, edge: program === "prep" || program === "camp" ? EDGE.manual : null, lastTen: !!MODE.lastTen, i, n: c.n, kind: c.kind, block: c.block, L: c.L, itemId: c.item && c.item.id ? c.item.id : null, lv: c.item && c.item.lv ? c.item.lv : null, subs: (c.subs || []).map((s) => ({ n: s.n, kind: s.kind, itemId: s.item && s.item.id ? s.item.id : null })), lib: c.lib, desc: c.desc || null, pres: c.pres,
      rows: (c.list || []).filter((r) => r.move).concat(c.parts || []), say: sayOf(c, rx), timers: cardTimers(c, rx) }, extra)));
  };
  try {
    EDGE.ready = {};
    (seasons || CATALOG_SEASONS.filter((x) => !only || only.indexOf(x.set) >= 0)).forEach((cs) => [true, false].forEach((edge) => {
      EDGE.manual = edge;
      SEASON.s = buildSeason({ plans: cs.plans, today: cs.today });
      const rows = SEASON.s.rows.filter((r) => (r.program !== "prep" && r.program !== "spp") || (r.cycle || 1) === 1);
      rows.forEach((r) => {
        setModeFor(r.mac);
        const week = r.program === "prep" ? rows.filter((x) => x.program === "prep" && x.seq <= r.seq && x.plan === r.plan).length : r.idx || 1;
        DAYS.forEach((day) => {
          const rx = rxFor(r.kw, day);
          push(MAC_PROGRAM[r.mac] === "camp" && r.mac === "B" ? "camp" : MAC_PROGRAM[r.mac], week, day, rx, { set: cs.set, main: !!cs.main, id: r.id, row: r.program });
        });
      });
    }));
    setModeFor(null);
  } finally {
    Object.assign(MODE, keepM); SEASON.s = keepS; Object.assign(EDGE, keepE);
  }
  return out;
}

/* One generated week's prescriptions, for the proof's scan: every row
   of every season the catalog walks, with its rx. */
export function seasonWeeks(seasons) {
  const out = [];
  (seasons || CATALOG_SEASONS).forEach((cs) => [true, false].forEach((edge) => {
    const s = buildSeason({ plans: cs.plans, today: cs.today });
    s.rows.filter((r) => (r.program !== "prep" && r.program !== "spp") || (r.cycle || 1) === 1).forEach((r) => out.push({ set: cs.set, row: r, rx: rowRx(r, edge) }));
  }));
  return out;
}

const MAXES = [["squat", "Back Squat"], ["bench", "Flat Bench"], ["tbdl", "Trap Bar Deadlift"], ["pp", "Push Press"]];
/* Fighter's numbers are working maxes too: its heaviest lifts are top
   triples, and the landmine push press has no number */
export const FIGHTER_MAXES_RULE = "Squat and bench: working maxes — your heaviest clean set of 3, with one or two reps left in you, × 1.08. Never a best single. Trap bar: week 1 finds it (hard triple × 1.08), or enter one here. The push press's number is the barbell's, kept for the weeks before 23 November 2026; the landmine push press has none.";
/* PREP and CAMP load from working maxes, never a best single */
export const SEASON_MAXES_RULE = "Every number here is a working max: your heaviest clean set of 3, with one or two reps left in you, × 1.08, rounded to 2.5 kg. A set of 3 at 120 kg is 130. Never a best single — that's the ego number, and every weight in the plan would come out too heavy.";
/* The camp loads every lift from a WORKING WEIGHT, never a max. They live
   beside the maxes so export, import and the backup file cover them, and
   the maxes themselves are never touched by a camp. */
const CAMP_WORK = [["cw_squat", "Back Squat"], ["cw_tbdl", "Trap Bar Deadlift"], ["cw_bench", "Bench Press"], ["cw_pp", "Push Press"]];
const LIFT_NAME = {}; MAXES.concat(CAMP_WORK).forEach((x) => { LIFT_NAME[x[0]] = x[1]; });
const liftName = (id) => LIFT_NAME[id] || id;
const isWork = (id) => String(id || "").indexOf("cw_") === 0;
/* which engine map and menu the pages read from */
const engMap = () => (MODE.prep ? PENG : MODE.spp ? SPPENG : MODE.camp ? CENG : ENG);
const engMenu = () => (MODE.prep ? PENG_MENU : MODE.spp ? SPPENG_MENU : MODE.camp ? CENG_MENU : ENG_MENU);
const TESTS = [
  { id: "sprint", n: "Flying sprint 20m", u: "s", dir: "down", d: "3 attempts, best time", tgt: "−1–3%" },
  { id: "jump", n: "Depth jump rebound", u: "cm", dir: "up", d: "3 attempts, best height — phone slow-motion or jump mat", tgt: "+3–5%" },
  { id: "mbdiag", n: "Diagonal throw (overhand)", u: "m", dir: "up", d: "3/side, best distance", tgt: "+3–5%" },
  { id: "mbshot", n: "Shot-put (straight)", u: "m", dir: "up", d: "3/side, best distance", tgt: "+3–5%" },
  { id: "squat", n: "Back squat — top triple", u: "kg", dir: "up", d: "pins · the heaviest clean triple, one or two left in you — × 1.08 is the new working max", max: "squat", est: 1.08, tgt: "+3–6%" },
  { id: "bench", n: "Flat bench — top triple", u: "kg", dir: "up", d: "pins, no collars · the heaviest clean triple, one or two left in you — × 1.08 is the new working max", max: "bench", est: 1.08, tgt: "+3–6%" },
  { id: "imtp", n: "Mid-thigh pull peak force", u: "N", dir: "up", d: "only if your gym has a force plate — otherwise leave blank", tgt: "+3–6%", opt: 1 },
  { id: "tb3rm", n: "Trap bar 3RM", u: "kg", dir: "up", d: "hard triple × 1.08 sets the trap bar max", max: "tbdl", est: 1.08, tgt: "+3–6%" },
  { id: "bike20", n: "20-min bike test (distance)", u: "m", dir: "up", d: "Sunday of week 1 and week 16", tgt: "+3–5%", sun: 1 },
];


/* ================================================================
   TIMER — one engine, docked at the bottom, expands to a round clock
   ================================================================ */

/* Timed boxing rounds and guided circuits get the recorded bell at each work/recovery boundary. */
export const BELL_KINDS = ["sim", "csim", "ergrounds", "pressure", "circuit", "adaptive-interval"];
/* a timer's parts, for the tests that walk every second of one */
export const timerSteps = (kind, o) => steps(kind, o);
/* a part's name is said this long after its sound: after the bell, never over it. An iPhone turns
   every other sound down while it speaks and for a second after, so a voice on the bell buries the bell. */
export const SAY_AFTER = 1300;
/* the sound found off this many looks running (a fifth of a second each) before the timer says so: never a flicker as the phone starts it */
export const MUTE_AFTER = 3;
function useTimer(sound,liveClock,spokenCues,spokenVoice,speechLoud,spokenStyle,spokenStartFinish=true,spokenPhaseCalls=true) {
  const [t, setT] = useState(null);
  const [open, setOpen] = useState(false);
  const cueEnabled=sound||!!t?.soundTest;
  const [nativeTimerReady,setNativeTimerReady] = useState(import.meta.env.MODE !== "native");
  const tRef = useRef(null), endRef = useRef(0), beepRef = useRef(""), warnRef = useRef(""), runRef = useRef(0), sayRef = useRef(0), muteRef = useRef(0);
  const hrBlockRef=useRef(null);
  const wipeRef=useRef(false), syncGeneration=useRef(0), speechGeneration=useRef(0);
  const [syncEpoch,setSyncEpoch]=useState(0);
  useEffect(() => { tRef.current = t; }, [t]);
  const recover = useCallback((snapshot) => {
    const result=recoverNativeTimer(snapshot,Date.now());
    if(!result){hrBlockRef.current=null;return false;}
    const next=result.timer;
    hrBlockRef.current=returnHRBlock(hrBlockRef.current,next,timerEndAt(snapshot.timer,snapshot.endAt));
    endRef.current=result.endAt; tRef.current=next;
    // A backgrounded phone cannot reliably report whether its older cues were heard.
    // Do not play the missed boundary; suppress a warning already due on this phase.
    if(next.run){
      const beat=beatAt(next.steps,next.i,next.left,BELL_KINDS.includes(next.kind),next.kind==="rest");
      if(beat.warn)warnRef.current=runRef.current+":"+beat.seg;
      if(beat.tick)beepRef.current=next.i+":"+next.left;
    }
    setT(next);return true;
  },[]);
  useEffect(()=>{
    if(import.meta.env.MODE!=="native")return;
    let active=true;
    (async()=>{
      const snapshot=await load(NATIVE_TIMER_KEY,null);
      if(!active)return;
      if(!wipeRef.current && !tRef.current && recover(snapshot))setOpen(snapshot.timer.kind!=="rest");
      setNativeTimerReady(true);
    })();
    const resume=()=>{if(!wipeRef.current && document.visibilityState==="visible" && tRef.current?.run)recover(nativeTimerSnapshot(tRef.current,endRef.current));};
    document.addEventListener("visibilitychange",resume);
    return()=>{active=false;document.removeEventListener("visibilitychange",resume);};
  },[recover]);
  useEffect(()=>{
    const generation=++syncGeneration.current;
    if(import.meta.env.MODE!=="native"||!nativeTimerReady||wipeRef.current)return;
    if(!t)save(NATIVE_TIMER_KEY,null);
    else save(NATIVE_TIMER_KEY,nativeTimerSnapshot(t,endRef.current));
    import("./native-timekeeper.js").then(({queueTimerAlerts,queueLiveActivity})=>{
      if(generation!==syncGeneration.current||wipeRef.current)return;
      const alerts=sound&&!t?.soundTest?nativeTimerAlerts(t,endRef.current,BELL_KINDS.includes(t?.kind)):[];
      const state=nativeActivityState(t,endRef.current,liveClock===true);
      return Promise.all([queueTimerAlerts(alerts),queueLiveActivity(state)]);
    }).catch(()=>{});
    // Running clocks only write on a phase/control change, not each visual second.
  },[nativeTimerReady,t?.i,t?.run,t?.done,t?.steps,t?.run?null:t?.left,t?.title,sound,liveClock,syncEpoch]);

  /* the parts of a timer are said out loud as they start: on a timer of rounds, as each round starts and ends and at its minutes; on any other, each part of 10 seconds or more */
  const say = useCallback((text,kind="phase") => { if (!workoutSpeechAllowed({native:import.meta.env.MODE==="native",bellsOn:!!sound,spokenCues:!!spokenCues,startFinish:spokenStartFinish,phaseCalls:spokenPhaseCalls,kind})) return; clearTimeout(sayRef.current);
    const generation=++speechGeneration.current;
    sayRef.current = setTimeout(() => { sayRef.current = 0; try {
      const words=String(text || "").replace(/\bRD\b/g,"ROUND").replace(/\bMIN\b/g,"MINUTE").replace(/·/g,", ").replace(/ — /g,", ").toLowerCase().slice(0,240);
      if(import.meta.env.MODE==="native"){
        import("./native-timekeeper.js").then(({speakNativeInstruction})=>{if(generation===speechGeneration.current&&!wipeRef.current)return speakNativeInstruction(words,spokenVoice||"",speechLoud,spokenStyle||"motivational");}).catch(()=>{});return;
      }
      const sy=window.speechSynthesis;if(!sy||typeof SpeechSynthesisUtterance==="undefined")return;
      sy.cancel();const u=new SpeechSynthesisUtterance(words);u.rate=1.05;sy.speak(u);
    } catch(e){} }, SAY_AFTER); },[sound,spokenCues,spokenVoice,speechLoud,spokenStyle,spokenStartFinish,spokenPhaseCalls]);
  /* a pause, a skip, a reset or a close stops a name waiting to be said, and one being said */
  const hush = useCallback(() => { speechGeneration.current+=1;clearTimeout(sayRef.current);sayRef.current=0;if(import.meta.env.MODE==="native")import("./native-timekeeper.js").then(({stopNativeSpeech})=>stopNativeSpeech()).catch(()=>{});try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) {} }, []);
  useEffect(()=>{hush();},[sound,spokenCues,spokenStartFinish,spokenPhaseCalls,hush]);
  /* the sounds: one engine for every timer (sound.js). Every timer gets the
     timekeeper's wooden clapper with ten seconds left, of a round, a rest or
     any part of 30 seconds or more, and the ring bell when it runs out; a
     timer of boxing rounds rings the bell at each round's edges too. */
  const cueNow = useCallback((name) => cueEnabled ? play(name) : null, [cueEnabled]);
  /* the screen kept on while a timer runs (screen.js) */
  const lock = useCallback((on) => { holdScreen("timer", on); }, []);
  useEffect(() => () => holdScreen("timer", false), []);
  useEffect(() => {
    if (!t || !t.run) { lock(false); return; }
    lock(true);
    muteRef.current = 0;
    const id = setInterval(() => {
      let cur = tRef.current; if (wipeRef.current || !cur || !cur.run) return;
      /* NO SOUND: the phone has cut the app's sound (the screen locked, another
         app came to the front or took the sound) and only a touch gives it
         back; and a phone that won't keep the screen on. The timer says both
         on the spot (timers.jsx). */
      const mute = cueEnabled && !soundLive() ? (muteRef.current += 1) >= MUTE_AFTER : ((muteRef.current = 0), false);
      const scr = screenRefused();
      let flag = false;
      if (mute !== !!cur.mute || scr !== !!cur.scr) { cur = Object.assign({}, cur, { mute, scr }); flag = true; }
      const rem = Math.ceil((endRef.current - Date.now()) / 1000);
      if(import.meta.env.MODE==="native" && Date.now()-endRef.current>=1500){
        recover(nativeTimerSnapshot(cur,endRef.current));return;
      }
      const rounds = BELL_KINDS.indexOf(cur.kind) >= 0, here = cur.steps[cur.i];
      /* the 3-2-1, and ten seconds left: of the round, the rest, or the part (sound.js says which), once
         for each round or part, even if the phone was busy at the tenth second: the clapper */
      const b = beatAt(cur.steps, cur.i, rem, rounds, cur.kind === "rest");
      if (b.tick && beepRef.current !== cur.i + ":" + rem) { beepRef.current = cur.i + ":" + rem; cueNow("tick"); buzz(35); }
      if (b.warn && warnRef.current !== runRef.current + ":" + b.seg) { warnRef.current = runRef.current + ":" + b.seg; cueNow("warn"); buzz([60, 60, 60]); }
      if (rem <= 0) {
        const n = cur.i + 1;
        if (n < cur.steps.length) { const nx = cur.steps[n], name = cueFor(here, nx, rounds), now = Date.now();
          /* the next part is timed from the end of this one, so a long timer never runs slow; after the phone has slept, from now */
          endRef.current = (now - endRef.current < 1500 ? endRef.current : now) + nx.s * 1000;
          cueNow(name); buzz(nx.t === "w" ? [120, 60, 120] : 200);
          if (cur.steps.length > 1 && (rounds ? /^bell|^change/.test(name) : nx.s >= 10)) say(nx.l,"phase");
          setT(Object.assign({}, cur, { i: n, left: Math.max(1, Math.ceil((endRef.current - now) / 1000)) })); }
        /* the end: a rest clock running out rings the bell once (back to work, the way a round starts); any other timer, sound.js says.
           A rest goes a moment after its bell — unless the bell couldn't be heard: then it stays, REST OVER, until you touch it */
        else { const readyBefore = !cueEnabled || soundLive(), run=runRef.current;
          const delivery=cueNow(cur.kind === "rest" ? "bell1" : cueFor(here, null, rounds)); buzz([150, 80, 150, 80, 320]); if (cur.steps.length > 1) say("done","start-end");else if(cur.kind==="rest"&&!cur.soundTest&&import.meta.env.MODE==="native")say("rest over","start-end");
          finishHRBlock(hrBlockRef.current,endRef.current);hrBlockRef.current=null;
          const complete=Object.assign({}, cur, { i: n, left: 0, run: false, done: true, missed: !readyBefore });
          setT(complete);
          const dismiss=()=>{if(cur.kind==="rest"&&!cur.soundTest)setTimeout(()=>{const c2=tRef.current;if(runRef.current===run&&c2?.done&&c2.kind==="rest"&&!c2.missed){setT(null);setOpen(false);}},1500);};
          if(delivery?.then)delivery.then(ok=>{
            if(runRef.current!==run)return;
            setT(current=>current?.done&&current.steps===complete.steps?{...current,missed:!ok,mute:!ok}:current);
            if(ok)dismiss();
          });
          else if(readyBefore)dismiss(); }
      } else if (rem !== cur.left) setT(Object.assign({}, cur, { left: rem }));
      else if (flag) setT(cur);
    }, 200);
    return () => clearInterval(id);
  }, [t && t.run, t && t.i, t && t.steps, recover, cueNow, say, cueEnabled, lock]);
  const start = useCallback((preset) => { if(wipeRef.current)return; cancelActiveDistanceTrial(); cancelActiveLiftTempo(); const st = steps(preset.kind, preset.opt); if (!st.length) return; hrBlockRef.current=nativeSensorsAvailable()?openHRBlock(preset.hrBlock):null; endRef.current = Date.now() + st[0].s * 1000; beepRef.current = ""; runRef.current += 1;
    setT({ steps: st, i: 0, left: st[0].s, run: true, title: preset.title || "TIMER", next: preset.next || null, restOwner: preset.restOwner || null, restGroup: preset.restGroup || null, kind: preset.kind, done: false, soundTest:!!preset.soundTest }); setOpen(preset.kind !== "rest"); if(sound||preset.soundTest)play(st.length > 1 ? cueFor(null, st[0], BELL_KINDS.indexOf(preset.kind) >= 0) : "tick");
    if (st.length > 1) say(st[0].l,"start-end");else if(preset.kind==="rest"&&!preset.soundTest&&import.meta.env.MODE==="native")say("rest","start-end"); }, [sound, say]);
  const toggle = useCallback(() => { hrBlockRef.current=null; const cur = tRef.current; if (!cur || cur.done) return; if (cur.run) { hush(); setT(Object.assign({}, cur, { run: false })); } else { endRef.current = Date.now() + cur.left * 1000; setT(Object.assign({}, cur, { run: true })); } }, [hush]);
  const skip = useCallback(() => { hrBlockRef.current=null; const cur = tRef.current; if (!cur) return; hush(); const n = cur.i + 1; if (n < cur.steps.length) { endRef.current = Date.now() + cur.steps[n].s * 1000; setT(Object.assign({}, cur, { i: n, left: cur.steps[n].s })); } else setT(Object.assign({}, cur, { i: n, left: 0, run: false, done: true })); }, [hush]);
  const reset = useCallback(() => { hrBlockRef.current=null; const cur = tRef.current; if (!cur) return; hush(); endRef.current = Date.now() + cur.steps[0].s * 1000; runRef.current += 1; beepRef.current = ""; setT(Object.assign({}, cur, { i: 0, left: cur.steps[0].s, run: false, done: false })); }, [hush]);
  const extendRest = useCallback(() => {
    const cur = tRef.current;
    if (!cur || cur.done || cur.kind !== "rest" || cur.steps.length !== 1) return;
    const left = cur.run ? Math.max(0, Math.ceil((endRef.current - Date.now()) / 1000)) : cur.left;
    if (cur.run && left <= 0) return;
    const add = 15;
    if (cur.run) endRef.current += add * 1000;
    if (left <= 10) { runRef.current += 1; beepRef.current = ""; }
    const next = Object.assign({}, cur, { steps: [Object.assign({}, cur.steps[0], { s: cur.steps[0].s + add })], left: left + add });
    tRef.current = next;
    setT(next);
  }, []);
  const close = useCallback(() => { hrBlockRef.current=null; hush(); runRef.current+=1; tRef.current=null; setT(null); setOpen(false); lock(false); }, [hush,lock]);
  // A full data wipe owns the timer snapshot transaction. Stop new writes/cues
  // while it is pending, and cancel the previous clock only after success.
  const beginWipe=useCallback(()=>{if(wipeRef.current)return false;wipeRef.current=true;syncGeneration.current+=1;return true;},[]);
  const finishWipe=useCallback((ok)=>{if(ok)close();wipeRef.current=false;setSyncEpoch(n=>n+1);},[close]);
  const cancelRestFor = useCallback((owner) => { const cur=tRef.current; if(owner && cur?.kind==="rest" && cur.restOwner===owner)close(); }, [close]);
  const updateRestNext=useCallback((group,next)=>{
    const cur=tRef.current;
    if(!group||!cur||cur.kind!=="rest"||cur.done||cur.restGroup!==group||cur.next===next)return;
    const updated={...cur,next};tRef.current=updated;setT(updated);
  },[]);
  /* the NO SOUND strip touched: the touch has given the sound back (sound.js, wake), so a tick says it's back; a rest already over goes */
  const unmute = useCallback(() => { const cur = tRef.current; muteRef.current = 0; cueNow("tick");
    if (!cur) return; if (cur.done && cur.kind === "rest") { setT(null); setOpen(false); } else setT(Object.assign({}, cur, { mute: false, missed: false })); }, [cueNow]);
  return { t, open, setOpen, start, toggle, skip, reset, close, cancelRestFor, updateRestNext, unmute, extendRest, beginWipe, finishWipe, nativeTimerReady };
}

/* ================================================================
   PLATES
   ================================================================ */
function Plates({ kg, bar, onClose }) {
  const [b, setB] = useState(bar || 20);
  const P = [25, 20, 15, 10, 5, 2.5, 1.25];
  const perSide = (kg - b) / 2; const out = []; let rem = perSide;
  if (perSide > 0) P.forEach((p) => { const n = Math.floor(rem / p + 1e-9); if (n > 0) { out.push([p, n]); rem = +(rem - n * p).toFixed(3); } });
  return (
    <div style={{ position: "fixed", inset: 0, background: C.scrim, zIndex: 110, display: "flex", alignItems: "center", justifyContent: "center", padding: 20, paddingTop: "calc(20px + env(safe-area-inset-top))", paddingBottom: "calc(20px + env(safe-area-inset-bottom))" }} onClick={onClose}>
      <div style={{ background: C.card, border: "1px solid " + C.brass, borderRadius: 14, padding: 20, maxWidth: 340, width: "100%" }} onClick={(e) => e.stopPropagation()}>
        <Eye c={C.brass}>Plates per side</Eye>
        <div style={Object.assign({}, mno, { fontSize: 42, fontWeight: 700, color: C.chalk, margin: "2px 0 10px" })}>{kg}<span style={{ fontSize: 18, color: C.ash }}> kg</span></div>
        <Seg opts={[[20, "20 KG BAR"], [25, "25 KG TRAP BAR"]]} val={b} on={setB} c={C.brass} />
        <div style={{ marginTop: 12 }}>
          {perSide <= 0 ? <Note>Bar only, or lighter than the bar.</Note>
            : out.map((o) => <div key={o[0]} style={{ display: "flex", justifyContent: "space-between", padding: "9px 0", borderBottom: "1px solid " + C.line }}>
              <span style={Object.assign({}, bdy, { fontSize: 18, fontWeight: 600, color: C.chalk })}>{o[0]} kg</span>
              <span style={Object.assign({}, mno, { fontSize: 18, color: C.brass })}>× {o[1]}</span></div>)}
          {rem > 0.01 ? <Note c={C.oxide}>{rem} kg per side unmatched — load {r25(kg)} kg.</Note> : null}
        </div>
        <Btn on={onClose} c={C.brass} fill s={{ width: "100%", marginTop: 16 }}>CLOSE</Btn>
      </div>
    </div>);
}

/* ================================================================
   HOW A SET IS LOGGED

   Bodyweight work has no weight to write down: it logs reps — seconds when
   the prescription is a hold — and the level the line is on, and nothing
   else. Two exercises are bodyweight plus a load, so they log that load as
   +kg beside the bodyweight. Everything else — barbell, trap bar, dumbbell,
   sled — keeps the weight field. The same map governs both programs, camp
   mode's calisthenics rows included, because they share these item ids.
   ================================================================ */
const BW_ITEMS = ["ringrow", "ringdip", "muscleup", "pistol", "lsit", "lever", "nordic", "c_nordic", "t_nordic",
  "crawl", "c_crawl", "spanish", "c_spanish", "copen", "c_copen", "c_copenplank",
  "hands2", "c_hands_mon", "c_hands_thu", "c_hands_sun", "s_pushup"];
/* Strength, Power and Physique's weighted chin-ups, dips and pull-ups log
   the weight on the belt */
const ADD_ITEMS = ["chin", "c_chinup", "t_chinup", "achilles", "achilles_c", "s_chin", "s_dip", "s_pullup", "s_landrot", "s_lmpress", "s_lmpush", "p_lmpush", "c_lmpush", "lmpush"];
/* the ones prescribed as a hold, so the number is seconds and not reps */
const SECS_ITEMS = ["lsit", "lever", "spanish", "c_spanish", "copen", "c_copen", "c_copenplank",
  "hands2", "c_hands_mon", "c_hands_thu", "c_hands_sun", "achilles", "achilles_c"];
const SET_MODE = {}; BW_ITEMS.forEach((id) => { SET_MODE[id] = "bw"; }); ADD_ITEMS.forEach((id) => { SET_MODE[id] = "add"; });
/* Strength, Power and Physique's bodyweight core: no weight box */
const NO_LOAD = { hlr: 1, abwheel: 1 };
/* a log key's date, off the season's rows */
/* the morning scales' weights, day by day (a comma read as a point): what the seven-morning average reads, on TODAY and (brief 67) on PROGRESS */
const morningKgs = (morning) => { const ws = {}; Object.keys(morning || {}).forEach((d) => { const x = num(String((morning[d] || {}).kg == null ? "" : (morning[d] || {}).kg).replace(",", ".")); if (x > 0) ws[d] = x; }); return ws; };
const keyDate = (p) => { const row = seasonRow(p.macro, p.week); return row ? addDays(row.mon, DAYS.indexOf(p.day)) : null; };
/* last time's sets as one line: "60 KG × 10 · 10 · 9", or each set's own weight when they differ */
const lastLine = (last, md) => { const pre = md === "add" ? "+" : ""; const same = last.sets.every((x) => x.w === last.sets[0].w);
  const reps = last.sets.map((x) => x.r || "—").join(" · ");
  return "Last time · " + fmtDate(last.d) + " · " + (last.sets[0].w == null ? reps : same ? pre + last.sets[0].w + " kg × " + reps
    : last.sets.map((x) => pre + x.w + " × " + (x.r || "—")).join(" · ") + " kg"); };
const SET_SECS = {}; SECS_ITEMS.forEach((id) => { SET_SECS[id] = 1; });
/* last time's sets for any exercise, to put beside today's: with their
   weights where it has them, the reps alone where it has none */
/* the smallest step the gym has for a card's weight: 1 kg on dumbbells and kettlebells, 2.5 on everything else */
const stepOf = (card) => (/dumbbell|kettlebell/i.test([card.n, card.pres, [].concat(card.desc || []).join(" ")].concat((card.lib || []).map((e) => (e.n || "") + " " + (e.text || ""))).join(" ")) ? 1 : 2.5);
const lastSets = (log, id, before, md) => { if (md !== "bw") return lastSession(log, id, before, keyDate);
  let best = null;
  Object.keys(log || {}).forEach((k) => { const p = parseKey(k); if (!p || p.id !== id) return;
    const e = log[k], done = ((e && e.sets) || []).filter((x) => x && x.ok && x.r != null && x.r !== ""); if (!done.length) return;
    const d = e.d || keyDate(p); if (!d || d >= before) return;
    if (!best || d > best.d) best = { d, sets: done.map((x) => ({ w: null, r: x.r })) }; });
  return best; };
/* how many of a card's sets are done, of how many: a pair's LOG SET goes to whichever is behind */
const setsLeft = (card, rx, log, dkey) => { const so = card && card.item ? setsOf(card, rx) : null; if (!so) return null;
  const rows = (log[dkey + "-" + card.item.id] || {}).sets || []; let d = 0;
  for (let i = 0; i < so.n; i++) if (rows[i] && rows[i].ok) d++;
  return { n: so.n, d }; };
/* (brief 57) whether a gym card's own record is complete: every set logged
   (both halves of a pair), or every row of a checklist ticked. A card that
   keeps no such record (a run, a clock, a card ticked whole) has nothing to
   wait for. Until it's complete the bar's button says NEXT and only moves
   on; once it is, it says DONE and ticks the card. */
const cardLogged = (card, rx, log, dkey) => {
  if (!card) return true;
  if (card.kind === "pair") return (card.subs || []).every((sc) => cardLogged(sc, rx, log, dkey));
  if (card.kind === "warm") { const t = (log[dkey + "-wu_" + card.key] || {}).t || {}; return (card.list || []).every((r, i) => r.head || !!t[r.ti != null ? r.ti : i]); }
  const s = setsLeft(card, rx, log, dkey); return !s || s.d >= s.n; };
/* the tendon work's pushes and lifts: their 3-second holds are in the line,
   but a set is counted in pushes or lifts, not seconds */
const SET_REPS = { s_achpush: 1, s_kneepush: 1, s_copenlift: 1, s_star: 1 };
const setMode = (id) => SET_MODE[id] || "kg";
/* the calisthenics line an item is logged against, for the level on the row */
const LINE_OF = { ringdip: "ringdip", muscleup: "muscleup", pistol: "pistol", ringrow: "ringrow", lsit: "lsit", lever: "slowlane" };
/* a taper or a sore joint turns a line into a hold, so the unit follows the
   prescription rather than the exercise */
const holdish = (t) => /\bhold\b|second|\b\d+\s*s\b/i.test(String(t || ""));


/* the first number in a field typed as "12.4 km / 138" */
const firstNum = (t) => { const m = String(t == null ? "" : t).replace(",", ".").match(/-?\d+(\.\d+)?/); return m ? Number(m[0]) : null; };
/* fast and contrast sets end at a 10% slowdown, strength sets at 20% */
const FASTPH = { contrast: 1, fast: 1, cluster: 1 };
const velFast = (b, rx) => {
  if (b.vel === "bench") { const bp = rx.camp ? campBench(rx.w) : prepBench(rx.d); return !!(bp && FASTPH[bp.phase || bp.ph]); }
  return !!FASTPH[rx.lift];
};

/* The how line: one or two sentences on how to perform the exercise, and
   nothing else. Everything the documents say beyond that — the why, the
   history, the conditions — lives on the PLAN tab. */
export function howLine(t) {
  const s = String(t || "").trim(); if (!s) return "";
  const parts = s.match(/[^.!?]+[.!?]+(\s|$)/g);
  if (!parts || parts.length <= 2) return s;
  return parts.slice(0, 2).join("").trim();
}

/* What last week reads back as. Bodyweight work has only the reps or the
   seconds to show; added-load work shows the load with a plus in front. */
/* ================================================================
   THE ENGINE — every conditioning row carries last time's number for
   that session type, and the target the document sets for it.
   ================================================================ */
export function lastOfKind(log, kind, exceptKey) {
  if (!kind) return null;
  let best = null;
  Object.keys(log || {}).forEach((k) => {
    const e = log[k];
    if (!e || e.kind !== kind || e.w == null || e.w === "" || k === exceptKey) return;
    if (!best || String(e.d || "") > String(best.d || "")) best = { k, w: e.w, d: e.d || null };
  });
  return best;
}

const setsSummary = (e, mode, secs) => {
  if (!e) return "";
  const u = secs ? " s" : "";
  if (e.sets && e.sets.some((s) => s.ok)) {
    const ok = e.sets.filter((s) => s.ok);
    if (mode === "bw") return ok.map((s) => s.r).join(",") + u;
    const pre = mode === "add" ? "+" : "";
    const ws = ok.map((s) => s.w);
    if (ws.every((x) => x == null || x === "")) return ok.map((s) => s.r).join(",") + u;
    const same = ws.every((x) => x === ws[0]);
    return same ? pre + ws[0] + " kg × " + ok.map((s) => s.r).join(",") + u : ok.map((s) => pre + s.w + "×" + s.r).join(" · ");
  }
  if (e.w) return e.w + (e.r ? " × " + e.r : "");
  return "";
};

/* Shoulders, elbows or wrists at 4 or above on last Sunday's check take
   every calisthenics line to holds this week. The row and the panel read
   it from the same place, so they never disagree. */
const jointFlagFor = (log, macro, week) => { if (week < 2) return false;
  return ["wr_sh", "wr_el", "wr_wr"].some((id) => { const e = log["m" + macro + "w" + (week - 1) + "-sun-" + id]; const n = e ? num(e.w) : null; return n != null && n >= 4; }); };

/* ================================================================
   PROTOCOL SHEET
   ================================================================ */
function ProtoSheet({ id, close }) {
  const p = PROTO[id]; if (!p) return null;
  return (
    <div style={{ position: "fixed", inset: 0, background: C.scrim, zIndex: 90, display: "flex", alignItems: "flex-end" }} onClick={close}>
      <div className="rise" onClick={(e) => e.stopPropagation()} style={{ background: C.card, borderTop: "3px solid " + p.c, borderRadius: "12px 12px 0 0", width: "100%", maxWidth: 640, margin: "0 auto", maxHeight: "86vh", overflowY: "auto", padding: 16, paddingBottom: "calc(16px + env(safe-area-inset-bottom))" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <div><Eye c={p.c} s={{ marginBottom: 2 }}>Protocol</Eye><div style={Object.assign({}, dsp, { fontSize: 22, fontWeight: 800, letterSpacing: .4, color: C.chalk })}>{p.n}</div><div style={Object.assign({}, mno, { fontSize: 14, color: C.ash, marginTop: 3 })}>{p.s.toUpperCase()}</div></div>
          <Btn on={close} c={C.ash} small s={{ minWidth: 44, minHeight: 44 }}>CLOSE</Btn>
        </div>
        <div style={{ marginTop: 12 }}>
          {p.i.map((it, i) => it[1] ? (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "9px 0", borderBottom: "1px solid " + C.line }}>
              <span style={Object.assign({}, bdy, { fontSize: 15, color: C.chalk, fontWeight: 600 })}>{it[0]}</span>
              <span style={Object.assign({}, mno, { fontSize: 14, color: C.brass, textAlign: "right", flexShrink: 0, maxWidth: "58%" })}>{it[1]}</span>
            </div>) : <Eye key={i} c={C.brass} s={{ margin: i ? "14px 0 6px" : "0 0 6px" }}>{it[0]}</Eye>)}
          {p.note ? <Note s={{ fontStyle: "italic", marginTop: 14 }}>{p.note}</Note> : null}
        </div>
      </div>
    </div>);
}

/* ---------------- THE RUNNING ORDER ----------------
   Every step is a row: number · clock time · exercise · sets × reps ·
   load · rest. The three columns below are built from the prescription
   the week resolves to, never from a sentence about it. */
const START_MIN = (sess) => (sess && sess.fight ? 19 * 60 : sess && sess.free ? (MODE.camp ? 8 * 60 + 30 : 8 * 60 + 15) : 3 * 60 + 30);
/* fight day: the session start is the bell, and the food runs back from it */
const fightDayOf = (rx, day) => MODE.camp && !!rx.fightWeek && daysOut(day, rx) === 0;
/* "4 × 3 @ 80% — bar speed" → ["4 × 3", "80%"] */
const splitPres = (s) => {
  const t = String(s || "").trim(); if (!t) return ["", ""];
  const i = t.indexOf("@");
  if (i < 0) return [t.split(" — ")[0].split(/\s·\s*rest\b/i)[0].trim(), ""];
  const tail = t.slice(i + 1).trim();
  /* only a percentage or a weight is a load; "@ RPE 8" is the work itself */
  if (!/^[\d~]/.test(tail) && tail.indexOf("%") < 0) return [t, ""];
  return [t.slice(0, i).replace(/[\s·—-]+$/, "").trim(), tail.split(" — ")[0].split(" · ")[0].trim()];
};
/* A calisthenics level is written as a sentence; the row wants the
   prescription out of the front of it. */
const presOf = (s) => { const m = String(s || "").match(/^(.*?\d+\s*×\s*[^,;.(·]*)/); return m ? m[1].trim() : String(s || ""); };
const restCol = (r) => { const t = String(r || "").trim(); if (!t) return ""; return /^rest/i.test(t) ? t : "rest " + t; };

/* The row for one step, in one week: { work, load, rest }. */
function rowFor(b, rx, calc, calis, mode) {
  const its = (v(b.items, rx) || []).filter((x) => x.k !== "txt");
  /* the prescription the step is loaded from: the logged lift if there is
     one, else the first item written as sets × reps, else the first item */
  const first = its.find((x) => x.k === "wr")
    || its.find((x) => /^\s*\d+\s*×/.test(String(v(x.s, rx) || "")))
    || (v(b.p, rx) && PROTO[v(b.p, rx)] ? null : its[0]) || null;
  let work = "", load = "";
  if (b.settle) {
    work = "60 s";
  } else if (b.cal && calis) {
    const lev = curLevel(calis, b.cal);
    work = presOf(levelPres(b.cal, lev, rx.w, mode));
    load = "level " + lev.l;
  } else if (b.eng && engMap()[rx[b.engKey || "eng"]]) {
    work = engMap()[rx[b.engKey || "eng"]].d;
  } else if (b.review) {
    work = String(its.length) + " numbers";
  } else if (first) {
    const p = splitPres(v(first.s, rx));
    work = p[0]; load = p[1];
    const kg = first.mk && first.pct != null ? calc(first.mk, v(first.pct, rx)) : null;
    if (kg) load = (load ? load + " · " : "") + kg.join("–") + " kg";
  } else if (v(b.p, rx) && PROTO[v(b.p, rx)]) {
    work = PROTO[v(b.p, rx)].s.split(" · ")[0];
  }
  /* a step whose items carry no sets × reps takes the week's own line,
     as long as that line is a prescription and not a sentence */
  if (work.indexOf("×") < 0 && b.rxLine) {
    const line = String(b.rxLine(rx) || "").split(" — ")[0].trim();
    if (/\d/.test(line) && line.length <= 40 && line.indexOf(",") < 0) work = line;
  }
  return { work, load, rest: restCol(v(b.rest, rx)) };
}
const dayKey = (macro, week, day) => "m" + macro + "w" + week + "-" + day;
const prevDayKey = (macro, week, day, L) => { const i = DAYS.indexOf(day); if (i > 0) return dayKey(macro, week, DAYS[i - 1]);
  if (typeof macro === "string") { const pr = prevRow(seasonRow(macro, week)); return pr ? dayKey(pr.mac, pr.kw, "sun") : dayKey(macro, week, "mon"); }
  if (week > 1) return dayKey(macro, week - 1, "sun"); return dayKey(macro - 1, L, "sun"); };

/* ================================================================
   THE CHECK — four yes/no taps. The app counts them and resolves the
   day: nothing on the screen states the rule, and the loads below are
   already the answer.
   ================================================================ */
const CHECK_Q = CAMP_DAILY_CHECK.q;
/* the four, and the fifth: ill? (metrics.js) */
const CHECK_ALL = CHECK_Q.concat([CHECK_ILL_Q]);
export const checkReady = (a) => {
  const ans = a || [];
  if (isIll(ans)) return "R";
  if (ans.filter((x) => x === "y" || x === "n").length < CHECK_Q.length) return "";
  const yes = ans.slice(0, 4).filter((x) => x === "y").length;
  return yes >= 4 ? "R" : yes >= 2 ? "Y" : "G";
};

/* ================================================================
   TODAY — ONE GUIDED FLOW

   The whole day, top to bottom, as one ordered list: the morning, the
   session, the site, lunch, the evening. Every item appears once. The
   current item is open with its timer or its fields; everything above
   it is collapsed with a tick, everything below is collapsed. One NEXT
   button moves down the list. The clock times come from the session
   start time entered at the top.
   ================================================================ */

const CASEIN_LINE = "Thirty to forty grams of slow protein, the last thing before the light goes off.";
/* The evening's RANGE: twelve weeks of RANGE, then THE KEEP; camp's
   fight week runs it at half dose. Each is home-routines.md's cards. */
export const rangeRoutine = (rw, fightWeek) => (fightWeek
  ? { n: "RANGE — FIGHT WEEK", cards: FIGHT_WEEK_CARDS, mins: ROUTINE_MINS.fight }
  : isKeepWeek(rw) ? { n: rangeTitle(rw), cards: KEEP_CARDS, mins: ROUTINE_MINS.keep }
  : { n: rangeTitle(rw), cards: RANGE_CARDS, mins: ROUTINE_MINS.range });
const parseHHMM = (s, fallback) => { const m = String(s || "").match(/^\s*(\d{1,2})\s*[:.]?\s*(\d{2})\s*$/); if (!m) return fallback;
  const h = Number(m[1]), x = Number(m[2]); if (h > 23 || x > 59) return fallback; return h * 60 + x; };

/* The day's clock, shared by TODAY and the GUIDE's next feed: the session
   start (or the wake, on a day with no session), and the light going off. */
function dayClock(week, day, log, dk, st={}) {
  const rx = rxFor(week, day);
  const own = sessFor(day, rx) || S[day] || S.mon;
  /* ill, on the morning check: no session today, so the day's clock and its food are a rest day's */
  const noSess = !!rx.hold || (MODE.camp && !sessFor(day, rx)) || sleepDay(day, rx) || isIll((log[dk + "-check"] || {}).a);
  const native=import.meta.env.MODE==="native", perDay=(log[dk+"-start"]||{}).w;
  const isFlexible=native&&!noSess&&!own.fight&&(perDay===""||(parseHHMM(perDay,null)==null&&parseHHMM(st.gymStartTime,null)==null));
  // An unspecified native session has no appointed hour. Noon is only an
  // internal example anchor for the relative timeline and meal suggestions.
  const def = noSess ? 5*60 : native&&!own.fight ? isFlexible?12*60:parseHHMM(st.gymStartTime,12*60) : START_MIN(own);
  const startStr = !native||noSess?perDay||hhmm(def):isFlexible?"":parseHHMM(perDay,null)!=null?hhmm(parseHHMM(perDay,def)):hhmm(def);
  const lt = lightsTarget(day);
  /* Saturday night aims for eight and a half hours before Sunday's wake */
  const lights = lt.t ? tMin(lt.t) : START_MIN({ free: 1 }) - 120 - 510 + 1440;
  return { rx, own, noSess, def, startStr, isFlexible, S: parseHHMM(startStr, def), lights };
}

/* The fuel phase: read off the app's one season; the fortnight after a
   fight is the transition. Making weight isn't a phase but a step on top
   of it (weight-making.md). */
function fuelPhaseOf(st, week, isoDay) {
  /* the season's own week on that day */
  const row = SEASON.s ? rowOn(SEASON.s, isoDay) : null;
  if (row) {
    if (row.program === "transition") return "trans";
    /* Strength, Power and Physique: the food is yours — the day as printed */
    if (row.program === "spp") return null;
    if (row.program === "camp") return row.id === "E" ? "easy" : row.id === "S" ? "sharpen" : row.id === "FW" ? "fight" : "camp";
    if (row.program === "pre") return "camp";
    return row.doc <= 5 ? "build" : row.doc <= 10 ? "heavy" : row.doc <= 13 ? "fast" : "test";
  }
  if (week === 5 || week === 10) return "easy";
  if (week === 15 || week === 16) return "test";
  return "camp";
}

/* The movement session, guided, as a full screen. */
function MoveTool({ sound, onClose }) {
  return (
    <Sheet title="THE MOVEMENT SESSION" sub={ROUTINE_MINS.move + " MIN · NOTHING HERE IS RUSHED"} colour={C.violet} onClose={onClose}>
      <RoutineRunner cards={MOVE_CARDS} sound={sound} colour={C.violet} />
    </Sheet>);
}

/* ================================================================
   THE GYM CARD — one exercise, with only what it needs

   The name, the library entry, the prescription in one line, and then
   the one thing to do: the set buttons, the round timer, the fields.
   Tapping a set starts the rest timer.
   ================================================================ */
const SETS_LEAD = /^\s*(\d+)\s*×\s*([^·,@]*)/;
function setsOf(card, rx) {
  const it = card.item; if (!it) return null;
  if (it.k === "wr") return { n: Math.max(1, Number(v(it.sets, rx)) || 1), reps: v(it.reps, rx) };
  if (it.k === "chk") { const m = String(v(it.s, rx) || "").match(SETS_LEAD); if (m) return { n: Math.max(1, Number(m[1])), reps: m[2].trim(), tick: 1 }; }
  return null;
}

// Retain the actual session prescription alongside its end record. Older sessions
// reconstruct their prescription from the dated season; never infer it from sets alone.
function workloadPlan(cards,rx,log,dk) {
  const plan=[];
  cards.forEach(c=>(c.kind==="pair"?(c.subs||[]):[c]).forEach(sc=>{
    const rx1=rxOfCard(c,rx),so=setsOf(sc,rx1);if(!so)return;
    const id=sc.item.id,md=so.tick?"bw":setMode(id);
    const sec=!!SET_SECS[id]||(!SET_REPS[id]&&md!=="kg"&&(holdish(so.reps)||holdish(v(sc.item.s,rx1))));
    const metres=/^\d+(\.\d+)?\s*m\b/.test(String(so.reps||""));
    const d=setsLeft(sc,rx1,log,dk)?.d||0;if(c.stopped&&!d)return;
    plan.push({id,n:sc.n?titleCase(sc.n):null,planned:c.stopped?d:so.n,done:d,weighted:md!=="bw"&&!NO_LOAD[id]&&!sec&&!metres});
  }));
  return plan;
}
/* the working maxes the day's top triples set: the back-off sets read
   them the moment the triple is logged */
const topsOn = (log, dk) => { const o = {}; Object.keys(log || {}).forEach((k) => { if (k.indexOf(dk + "-") !== 0) return; const e = log[k];
  if (e && e.top && e.mk && num(e.est)) o[e.mk] = num(e.est); }); return o; };

/* the weekly check's bodyweight lines */
const BW_OUTS = { wr_bw: 1, cwr_bw: 1 };

/* One result box from its spec on the item (camp.js, prep.js): a number
   opens the number pad, a word the keyboard, a time the time picker, and
   a choice is big buttons — tap again to clear. */
function OutField({ f, v, on }) {
  if (f.ch) {
    const cur = String(v == null ? "" : v).toLowerCase();
    return (
      <div role="group" aria-label={f.l} data-out-field={f.k} style={{ marginTop: 12 }}>
        <div style={Object.assign({}, mno, { fontSize: T3, color: C.ash, marginBottom: 4 })}>{f.l}</div>
        <div style={{ display: "flex", gap: 8 }}>
          {f.ch.map((c) => { const on1 = cur === c.toLowerCase();
            return <BigBtn key={c} on={() => { on(on1 ? "" : c.toLowerCase()); buzz(20); }} c={C.brass} fill={on1} pressed={on1} s={{ minHeight: 56, padding: "10px 6px" }}>{c}</BigBtn>; })}
        </div>
      </div>);
  }
  return <div data-out-field={f.k}><Input label={f.l} v={v} on={on} type={f.kb === "text" || f.kb === "time" ? f.kb : undefined} /></div>;
}
/* the total of the last session of the same type, before this one */
function lastErgTotal(log, macro, kind, day, self) {
  let best = null;
  Object.keys(log || {}).forEach((k) => {
    if (k === self || !/_erg$/.test(k) || k.indexOf("m" + macro + "w") !== 0) return;
    const e = log[k] || {}; if (!kind || e.kind !== kind || !e.d || (day && e.d >= day)) return;
    const t = ergTotal(e.v || []); if (t == null) return;
    if (!best || e.d > best.d) best = { d: e.d, t };
  });
  return best ? best.t : null;
}
/* A PAIR: two exercises on one card — each its own name, entry, line and
   sets, a set of one, its rest, then a set of the other. A pain stop
   stops the one exercise. */
function PairCard(props) {
  const { card, rx, log, macro, week, day, slot } = props;
  /* a set of one, its rest, then a set of the other: the button in the bar logs whichever has fewer sets done, the first when they're level */
  const left = card.subs.map((sc) => setsLeft(sc, rx, log, "m" + macro + "w" + week + "-" + day));
  let turn = -1;
  left.forEach((x, i) => { if (x && x.d < x.n && (turn < 0 || x.d < left[turn].d)) turn = i; });
  /* One exercise in front of the athlete at a time. The one whose turn it is is open; the other is a single line, its name
     and how many sets are done, and a tap opens it with its steps, Show me and sets. A folded half stays mounted, so a
     typed weight, a running timer and every logged set are where they were. When the turn moves on, a half opened by
     hand folds again and the new one is brought to the top. A half with no sets of its own to count is never folded. */
  const [peek, setPeek] = useState(null);
  const was = useRef(turn), parts = useRef([]);
  useEffect(() => { if (was.current === turn) return; was.current = turn; setPeek(null);
    const el = parts.current[turn]; if (el && typeof el.scrollIntoView === "function") el.scrollIntoView({ block: "start", behavior: "smooth" }); }, [turn]);
  const counted = left.filter(Boolean).length > 1;
  const folded = (i) => counted && !!left[i] && i !== turn && peek !== i;
  const tally = (x) => (x.d >= x.n ? "All " + x.n + " sets done" : x.d + " of " + x.n + " sets done");
  return (
    <div data-gym-card={card.key} data-pair="1">
      <CardHead name={card.n} pres={card.pres} />
      {card.subs.map((sc, i) => { const shut = folded(i), byHand = counted && !!left[i] && i !== turn && peek === i, id = "pair-" + card.key + "-" + i;
        return (
          <div key={sc.key} ref={(el) => { parts.current[i] = el; }} data-pair-part={i} data-pair-folded={shut ? "1" : undefined} style={{ marginTop: shut ? 12 : 22, paddingTop: shut ? 12 : 18, borderTop: "1px solid " + C.line }}>
            {shut ? (
              <button type="button" data-testid="pair-open" aria-expanded="false" aria-controls={id} onClick={() => { setPeek(i); buzz(10); }}
                style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 60, padding: "10px 14px", textAlign: "left", background: C.raise, border: "1px solid " + C.line, borderRadius: RAD.m, cursor: "pointer", boxSizing: "border-box", color: C.chalk }}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={Object.assign({}, dsp, { display: "block", fontSize: T3 + 2, fontWeight: 800, color: C.chalk, lineHeight: 1.25, overflowWrap: "anywhere" })}>{cleanName(sc.n)}</span>
                  <span data-testid="pair-tally" style={Object.assign({}, bdy, { display: "block", fontSize: T3, color: left[i].d >= left[i].n ? C.moss : C.ash, marginTop: 2 })}>{tally(left[i])}</span>
                </span>
                {left[i].d >= left[i].n ? <CheckDot ok size={24} /> : null}
                <span aria-hidden="true" style={{ display: "flex", color: C.accent, flexShrink: 0 }}><Icon n="down" size={20} w={2.2} /></span>
              </button>) : null}
            {byHand ? (
              <button type="button" data-testid="pair-close" aria-expanded="true" aria-controls={id} onClick={() => setPeek(null)}
                style={Object.assign({}, bdy, { display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 6, width: "100%", minHeight: 44, padding: "0 2px", background: "none", border: "none", cursor: "pointer", fontSize: T3, fontWeight: 700, color: C.accent })}>
                Fold this exercise<span aria-hidden="true" style={{ display: "flex" }}><Icon n="up" size={18} w={2.2} /></span>
              </button>) : null}
            <div id={id} hidden={shut || undefined}>
              <GymCardOne {...props} card={sc} zone={null} onPainStop={null} slot={i === turn ? slot : null} sub />
            </div>
          </div>); })}
    </div>);
}
/* the sets a card has in it, a line an exercise: "Box jump · 3, 3" */
const keptSets = (items, log, dkey) => (items || []).map((x) => { const e = log[dkey + "-" + x.id], md = setMode(x.id);
  const t = e && Array.isArray(e.sets) && e.sets.some((r) => r && r.ok) ? setsSummary(e, md, !!SET_SECS[x.id]) : e && Array.isArray(e.runs) && e.runs.some(Boolean) ? e.runs.filter(Boolean).length + (e.runs.filter(Boolean).length === 1 ? " run" : " runs") : e && e.w != null && !Array.isArray(e.w) && String(e.w).trim() !== "" ? String(e.w) : "";
  return t ? cleanName(x.n) + " · " + t : null; }).filter(Boolean);
const itemsOf = (c) => (c.subs || [c]).filter((x) => x.item && x.item.id).map((x) => ({ id: x.item.id, n: x.n }));
function KeptSets({ lines, over }) {
  if (!lines.length) return null;
  return (
    <div data-testid="kept-sets" style={Object.assign({}, mno, { fontSize: T3, color: C.chalk, lineHeight: 1.5, marginTop: 10 })}>
      <div style={{ color: C.ash }}>{over}</div>
      {lines.map((t) => <div key={t}>{t}</div>)}
    </div>);
}
/* SORE TODAY, on the Gym page: the three that take the jumps and the sprints off, one tap each, and what's sore already with its way back */
function SoreToday({ now, log, day, on, off }) {
  const names = { ach: "ACHILLES", kn: "KNEE", ham: "HAMSTRING" }, rest = SORE_AREAS.filter((a) => now.indexOf(a[0]) < 0);
  return (
    <Card mark={now.length ? "warn" : undefined}>
      <div data-testid="sore-today">
        <div style={cap(C.ash)}>{now.length ? "SORE" : "ANYTHING SORE?"}</div>
        {now.map((a) => { const from = soreSince({ [SORE_KEY]: { s: ((log[SORE_KEY] || {}).s || []).filter((x) => x.a === a) } }, day), first = from === day;
          return (
            <div key={a} data-sore={a} style={{ marginTop: 8 }}>
              <div style={Object.assign({}, dsp, { fontSize: FS.body, fontWeight: 800, color: C.chalk })}>{names[a]} · {first ? "since today" : "since " + shortDate(from)}</div>
              <BigBtn on={() => off(a)} c={first ? C.ash : C.moss} s={{ marginTop: 8, width: "100%" }}>{first ? "TAPPED BY MISTAKE" : "IT'S BETTER"}</BigBtn>
            </div>); })}
        <div style={Object.assign({}, bdy, { fontSize: T3, color: C.chalk, lineHeight: 1.45, marginTop: 8 })}>{now.length
          ? "No jumps, sprints, sled sprints or leg tests until it's better. That's under 3 out of 10 all day, first steps in the morning included. Still there after two weeks: see a physio."
          : "More than 3 out of 10? Tap it, and the jumps and sprints come off."}</div>
        {rest.length ? <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
          {rest.map((a) => <button key={a[0]} data-sore-add={a[0]} onClick={() => on(a[0])} aria-label={"My " + (a[0] === "ach" ? "Achilles" : a[1].toLowerCase()) + " is sore today"}
            style={Object.assign({}, dsp, { flex: "1 1 auto", minHeight: 48, padding: "0 8px", borderRadius: RAD.m, border: "1px solid " + C.line, background: C.card2, color: C.chalk, fontSize: FS.meta, fontWeight: 800, cursor: "pointer" })}>{names[a[0]]}</button>)}
        </div> : null}
      </div>
    </Card>);
}
/* THE SHORTER SESSION, on the Gym page of a day that has one */
function ShorterDay({ plan, on, set }) {
  const inside = (
    <div>
      <div style={Object.assign({}, bdy, { fontSize: T3, color: C.chalk, lineHeight: 1.45, marginTop: 8 })}>{on ? "The ones that matter most, in this order. If you run out of time, leave out the last one first." : "About " + plan.mins + " minutes in place of " + plan.full + ". It keeps the warm-up and these, the most important first."}</div>
      <ol data-testid="shorter-keep" style={Object.assign({}, bdy, { fontSize: T3, color: C.chalk, lineHeight: 1.6, margin: "8px 0 0", paddingLeft: 24 })}>{plan.keep.map((n) => <li key={n}>{n}</li>)}</ol>
      <div data-testid="shorter-out" style={Object.assign({}, bdy, { fontSize: T3, color: C.ash, lineHeight: 1.45, marginTop: 8 })}>{(on ? "Left out: " : "It leaves out: ") + plan.out.join(", ") + "."}</div>
      <BigBtn on={() => set(!on)} c={on ? C.ash : C.accent} s={{ marginTop: 12, width: "100%" }}>{on ? "BACK TO THE FULL SESSION" : "DO THE SHORTER SESSION"}</BigBtn>
    </div>);
  return (
    <Card>
      <div data-testid="shorter-day">
        {on ? <div><div style={cap(C.ash)}>THE SHORTER SESSION</div>{inside}</div>
          : <details><summary style={Object.assign({}, dsp, { fontSize: FS.meta, fontWeight: 800, color: C.chalk, minHeight: 44, padding: "10px 0", cursor: "pointer" })}>Short of time, or still tired?</summary>{inside}</details>}
      </div>
    </Card>);
}
/* The prescription's own line under a lift's tiles. The sets, the weight and the rest are on the tiles already, so only what
   they leave out is seen here: "each side", "the heaviest that leaves two in you". The whole line stays for a screen reader's order. */
function PresRest({ pres }) {
  const DOSE = /^(\d+ × [\d–-]+(?: each (?:side|arm|leg|way)|\/side)?(?: s| m| reps)?(?: @ your profile load)?)(, )?/;
  /* each part: what the tiles show (hidden), then what they don't */
  const parts = String(pres || "").split(" · ").map((t) => { const m = DOSE.exec(t);
    if (/^\+?[\d.–]+ kg$/.test(t) || /^rest [\d:.]+( s| min)?$/i.test(t)) return [t, ""];
    return m && (m[0].length === t.length || m[2]) ? [m[0], t.slice(m[0].length)] : ["", t]; });
  return <div data-testid="card-pres" hidden={!parts.some((x) => x[1]) || undefined} style={{ ...mno, fontSize: T3, fontWeight: 700, color: C.accent, lineHeight: 1.45, marginTop: 4 }}>{parts.map(([tile, own], i) => [
    i ? <span key={"s" + i} hidden={!own || !parts.slice(0, i).some((x) => x[1]) || undefined}> · </span> : null,
    tile ? <span key={"t" + i} hidden>{tile}</span> : null, own ? <span key={i}>{own}</span> : null])}</div>;
}
/* A card, and what the day says about it: that it's an extra, that it can wait until later, or that it has come off part-way. */
function GymCard(props) {
  const { card, rx, log, macro, week, day, later } = props, b = card.b || {}, dkey = dayKey(macro, week, day);
  if (card.stopped) return (
    <div data-gym-card={card.key}>
      <CardHead name={card.n} />
      <div data-testid="card-stopped" style={{ marginTop: 16, background: soft(C.warn), borderRadius: RAD.m, padding: 14 }}>
        <div style={Object.assign({}, dsp, { fontSize: T2, fontWeight: 800, letterSpacing: .4, color: C.warn })}>OFF FOR THE REST OF TODAY</div>
        <div style={Object.assign({}, bdy, { fontSize: T3, color: C.chalk, marginTop: 6, lineHeight: 1.5 })}>You'd started this when today changed. Don't do any more of it. What you did is kept.</div>
        <KeptSets lines={keptSets(itemsOf(card), log, dkey)} over="Done before it stopped" />
      </div>
    </div>);
  const main = card.kind === "pair" ? <PairCard {...props} /> : <GymCardOne {...props} />;
  const cut = card.cutShow ? keptSets(card.cutShow, log, dkey) : [], opt = !!v(b.opt, rx), done = props.done;
  if (!cut.length && !opt && !later) return main;
  return (
    <div>
      {opt ? <div data-testid="card-optional" style={Object.assign({}, mno, { fontSize: T3, fontWeight: 700, color: C.ash, lineHeight: 1.45, marginBottom: 10 })}>Optional. The day counts as finished without it.</div> : null}
      {main}
      <KeptSets lines={cut} over="Done before it came off" />
      {later && !done ? (
        <div data-testid="card-later" style={{ marginTop: 18, background: C.card, border: "1px solid " + C.line, borderRadius: RAD.m, padding: 14 }}>
          <div style={Object.assign({}, bdy, { fontSize: T3, color: C.chalk, lineHeight: 1.5 })}>{later.on ? "This is on your Evening page for later today. Leave about four hours after the gym, and eat in between." : "You can do this now, or later today if you aren't boxing. Later is fine if your legs are heavy: leave about four hours, and eat in between."}</div>
          <BigBtn on={() => later.set(!later.on)} c={C.ash} s={{ marginTop: 12, width: "100%" }}>{later.on ? "PUT IT BACK IN THE SESSION" : "DO IT LATER TODAY"}</BigBtn>
        </div>) : null}
    </div>);
}
function DeferredHRControl({phase,canStart,workoutId,startMs,endMs,onStart,onStop}) {
  const [confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[msg,setMsg]=useState("");
  if(phase==="completed")return <WorkoutHeartRateSummary workoutId={workoutId} startMs={startMs} endMs={endMs}/>;
  if(phase==="started"||phase==="expired")return <Card s={{marginBottom:12,padding:12}}><WorkoutMonitorLine active={phase==="started"} workoutId={workoutId}/><Btn s={{width:"100%"}} dis={busy} on={async()=>{setBusy(true);try{await onStop();}finally{setBusy(false);}}}>FINISH LATER SESSION</Btn></Card>;
  return <Card s={{marginBottom:12,padding:12}}><Lab>Later session · heart rate</Lab>{canStart?<><label style={{display:"flex",alignItems:"center",gap:8,minHeight:44}}><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>I feel well, have no new pain or head symptoms, and I'm not boxing today.</label><Btn fill s={{width:"100%"}} dis={!confirmed||busy} on={async()=>{setBusy(true);try{if(!await onStart(confirmed))setMsg("Couldn’t start the separate recording. Try again.");}finally{setBusy(false);}}}>START LATER SESSION</Btn></>:<Note>Finish the gym workout first. This session has its own recording.</Note>}{msg?<p role="alert">{msg}</p>:null}</Card>;
}
/* the clocks started since the app opened, by day and card */
const RAN = {};
function GymCardOne({ card, rx, week, macro, day, log, setLog, maxes, bw, ready, startTimer, stopTimer, cancelRestFor, updateRestNext, autoRest, calis, st, openTool, onSetMax, weekDates, onPainStop, wt, zone, slot, sub, live, sensorWorkoutId, sensorWorkoutPhase, deferredSensor = false }) {
  const b = card.b, it = card.item;
  const dkey = "m" + macro + "w" + week + "-" + day;
  const key = (id) => dkey + "-" + id;
  const setE = (id, e) => { const n = Object.assign({}, log); n[key(id)] = e; setLog(n); };
  const yellow = ready === "Y", red = ready === "R";
  const tops = topsOn(log, dkey);
  const workMax = (mk) => tops[mk] || num(maxes[mk]);
  const calc = (mk, pct) => { const m = workMax(mk); if (!m || pct == null) return null; const adj = (yellow ? 0.93 : 1) * (rx.comeback ? 0.9 : 1);
    const lo = Array.isArray(pct) ? pct[0] : pct, hi = Array.isArray(pct) ? pct[1] : pct; const a = r25(m * lo / 100 * adj), z = r25(m * hi / 100 * adj); return a === z ? [a] : [a, z]; };
  const engKind = b.eng ? (b.engKey === "base" ? "base" : rx[b.engKey || "eng"]) : null;
  const engDay = (weekDates && weekDates[DAYS.indexOf(day)]) || null;
  const hrOutput=(card.outs||[]).some(o=>isHeartOutput(o,rx)||(v(o.fields,rx)||[]).some(isHeartField)||o.recov);
  const hrEligible=!!engDay&&(hrOutput||card.kind==="eng"||card.kind==="round")&&(!deferredSensor||["started","completed"].includes(sensorWorkoutPhase));
  const autoHR=useMonitoredWorkoutHR(sensorWorkoutId||(engDay?"fixed:"+engDay+":"+dkey:null),hrEligible,!!live);
  const patchOut = (id, val) => setE(id, Object.assign({}, log[key(id)], { w: val }, engKind ? { kind: engKind, d: engDay } : {}));
  const restSecs = Number(card.rt) || 60;
  const restGroup=dkey+"|"+card.key;
  let restNext=null;
  /* the power block's rest carries its three jumps or throws */
  const startRest = (next, restOwner) => { const preset=card.restT ? v(card.restT, rx) : { kind:"rest",opt:{secs:restSecs},title:"REST" };
    startTimer(fighterCard && typeof next==="string" ? {...preset,next,restGroup,...(restOwner?{restOwner}:{})} : preset); };
  const needsCal = b.calib && card.first !== false && !(red && rx.guardOn) && ((rx.cal && rx[b.calib === "tbdl" ? "tb" : "pp"] && rx[b.calib === "tbdl" ? "tb" : "pp"].cal) || !num(maxes[b.calib]));
  const [calIn, setCalIn] = useState("");
  /* SHOW ME (brief 53): the moving figure for this exercise, if it has one, open or shut */
  const [see, setSee] = useState(false);
  /* a leg exercise stopped for pain: asking where */
  const [where, setWhere] = useState(false);
  const celebrated=useRef(new Set());
  const [correction,setCorrection]=useState(null), [setLogError,setSetLogError]=useState(null);
  const fighterCard = true;
  let workoutContext = null, knownExercise = false;
  /* a card with a clock of its own: START is the button to press until it
     has been pressed, then NEXT is */
  const [ran, setRan] = useState(!!RAN[dkey + "|" + card.key]);
  const run = (tm) => { RAN[dkey + "|" + card.key] = true; setRan(true); startTimer(live&&autoHR&&engDay&&(!deferredSensor||sensorWorkoutPhase==="started")&&tm.kind!=="rest"&&((card.outs||[]).some(o=>isHeartOutput(o,rx)||(v(o.fields,rx)||[]).some(isHeartField)||o.recov)||card.kind==="eng"||card.kind==="round")?{...tm,hrBlock:{workoutId:sensorWorkoutId||"fixed:"+engDay+":"+dkey,blockId:card.key,label:v(card.n,rx)||card.key}}:tm); };
  const ticks = (log[key("wu_" + card.key)] || {}).t || {};
  /* OPTIMAL FIGHTER · MOVE: the level each move is on, kept for good, not by day */
  const lv = (log[LEVEL_KEY] || {}).lv || {};
  const stepLv = (id, by) => { const n = Object.assign({}, log); n[LEVEL_KEY] = stepWith(log[LEVEL_KEY], id, by, iso(new Date())); setLog(n); buzz(20); };
  const fig = figureOfGym(card, card.item && card.item.lv ? levelLine(lv, card.item.lv) : "");
  /* a jump, sprint or hold that hurts more than 3 out of 10 stops for the day */
  const painable = painRow(card.lib) || (card.parts || []).some((p) => painRow(p.lib)) || !!(b.painIf && b.painIf(rx));
  const painKey = "pain_" + card.key;
  const painStopped = painable && !!(log[key(painKey)] || {}).stop;

  /* MAKING WEIGHT: on a Sunday the plan checks, the bodyweight line is
     the weight result */
  const sunIso = card.kind === "review" && day === "sun" && weekDates ? weekDates[6] : null;
  const wCheck = sunIso && wt && wt.day(sunIso) ? wt.plan.checks[sunIso] : null;
  const putF = (id, p) => setE(id, Object.assign({}, log[key(id)], p, engKind ? { kind: engKind, d: engDay } : {}));
  /* PREP and CAMP: a box per value, from the item's own spec */
  const specBoxes = (o) => {
    const fs = v(o.fields, rx) || [], e = log[key(o.id)] || {};
    const noHR = noWearable(st), trackedHR = fs.some(isHeartField) || o.recov;
    const shownFields = noHR||autoHR ? fs.filter(f=>!isHeartField(f)||(!noHR&&e[f.k]!=null&&e[f.k]!=="")) : fs;
    const ergK = o.id + "_erg", ergE = log[key(ergK)] || {}, ergV = ergE.v || [];
    const dropK = o.id + "_drop", dropE = log[key(dropK)] || {};
    const putDrop = (p) => { const n = Object.assign({}, dropE, p), d = recoveryDrop(n.end, n.h60); n.w = d == null ? "" : String(d); setE(dropK, n); };
    return (
      <div key={o.id} data-out-id={o.id}>
        {o.erg ? <ErgPanel slots={o.erg} vals={ergV} unit={(st && st.ergUnit) || "w"} prevTotal={lastErgTotal(log, macro, engKind, engDay, key(ergK))}
          onVal={(i, val) => { const nv = ergV.slice(); while (nv.length < o.erg.length) nv.push(""); nv[i] = val; setE(ergK, Object.assign({}, ergE, { v: nv }, engKind ? { kind: engKind, d: engDay } : {})); }} /> : null}
        {o.lastKm && engKind ? (() => { const p = lastOfKind(log, engKind, key(o.id));
          return p ? <div data-testid="last-run" style={Object.assign({}, mno, { fontSize: T3, color: C.chalk, lineHeight: 1.5, marginTop: 10 })}>{"Last time · " + p.w + " km" + (num((log[p.k] || {}).hr) != null ? " · peak " + log[p.k].hr + " bpm" : "")}</div> : null; })() : null}
        {shownFields.map((f) => autoHR&&isHeartField(f)?<Note key={f.k}>{f.l}: {e[f.k]} · earlier manual entry</Note>:<OutField key={f.k} f={f} v={e[f.k]} on={(val) => putF(o.id, { [f.k]: val })} />)}
        {noHR && trackedHR ? <SessionEffort value={e.effort} onChange={effort=>putF(o.id,{effort})} previous={previousEffort(log,key(o.id),o.id,engDay)}/> : null}
        {noHR && o.recov ? <Note>{SUBJECTIVE_RECOVERY}</Note> : null}
        {o.recov && autoHR ? <Note>The 60-second drop is not measured automatically. Block mean and peak are something else. Type it in if you took it.</Note>:null}
        {o.recov && !noHR ? <RecoveryHR endHR={dropE.end} hr60={dropE.h60} onEnd={(val) => putDrop({ end: val })} on60={(val) => putDrop({ h60: val })} /> : null}
      </div>);
  };
  const outs = (card.outs || []).map((o) => (wCheck && BW_OUTS[o.id]
    ? <WeightResult key={o.id} check={wCheck} asked={(wt.morning[sunIso] || {}).kgAsk} onAsk={(val) => wt.put(sunIso, { kgAsk: val })} /> :
    o.fields || o.erg || o.recov ? specBoxes(o) :
    autoHR && isHeartOutput(o,rx) ? <Note key={o.id}>{(log[key(o.id)]||{}).w?String((log[key(o.id)]||{}).w)+' · earlier manual entry':"Comes from your sensor if this card's timer runs to the end. No typing needed."}</Note> :
    noWearable(st) && isHeartOutput(o,rx) && isRecoveryReview(o.id) ? null :
    noWearable(st) && isHeartOutput(o,rx) ? <SessionEffort key={o.id} value={(log[key(o.id)]||{}).effort} onChange={effort=>putF(o.id,{effort})} previous={previousEffort(log,key(o.id),o.id,engDay)}/> :
    <Input key={o.id} label={((card.outs.length > 1 || !o.u ? outputMeasurementName(v(o.n, rx),st) + (o.u ? " (" + o.u + ")" : "") : o.u) || "output").toUpperCase()} v={(log[key(o.id)] || {}).w} on={(val) => patchOut(o.id, val)} />));
  /* the Sunday rounds on two machines: the fade is the last round's share
     of round one */
  const autoBlockSummary=autoHR&&engDay&&hrOutput?<WorkoutHeartRateSummary workoutId={sensorWorkoutId||"fixed:"+engDay+":"+dkey} blockId={card.key} monitored/>:null;
  const twoM = (o) => !!o && (v(o.fields, rx) || []).some((f) => f.k === "cal");
  const rdOuts = (card.outs || []).filter(twoM);
  const fadeNow = rdOuts.length === 2 ? fadePct(log[key(rdOuts[0].id)], log[key(rdOuts[1].id)]) : null;
  const fadeUI = fadeNow != null ? (
    <div data-testid="round-fade" style={Object.assign({}, mno, { fontSize: T2, fontWeight: 700, color: fadeNow >= STOP_PCT ? C.brass : C.oxide, marginTop: 14 })}>THE FADE · {Math.round(fadeNow * 10) / 10}%</div>) : null;

  /* THE STOP RULE: past the fight's own rounds — and the whole second set
     of the double — a round under 75% of round one, or the posture gone,
     is the last; the rest come off, and the fade is scored on it */
  const sr = (card.kind === "round" || card.kind === "eng") && b.stopRule ? b.stopRule(rx) : null;
  let stopUI = null;
  if (sr) {
    const rounds = stopRounds(sr.R, sr.total, sr.double);
    const ol = card.outs || [];
    const firstId = ol[0] ? ol[0].id : null, lastId = ol.length > 1 ? ol[ol.length - 1].id : null;
    const pk = "past_" + card.key, pe = log[key(pk)] || {}, past = pe.p || [];
    /* two machines a round: the stop rule reads each round's share. Its
       boxes are the machines the round's own boxes name — the SkiErg and
       the bike, or from the audit's week the bike alone */
    const two = twoM(ol[0]), first = firstId ? log[key(firstId)] || {} : {};
    const machines = two ? (v(ol[0].fields, rx) || []).map((f) => [f.k, String(f.l).slice(String(f.l).indexOf(" · "))]) : [];
    const r1 = two ? (roundFilled(first) ? 1 : null) : firstId ? num(first.w) : null;
    const state = (p, form) => (two ? stopStateShares(first, p, form, rounds) : stopState(r1, p, form, rounds));
    const stt = state(past, pe.form);
    const write = (p, form) => {
      const n = Object.assign({}, log);
      n[key(pk)] = form == null ? { p } : { p, form };
      const s2 = state(p, form);
      if (s2.done && lastId && s2.last != null) n[key(lastId)] = Object.assign({}, log[key(lastId)],
        two ? Object.assign({}, ...machines.map(([k]) => ({ [k]: s2.last[k] == null ? "" : String(s2.last[k]) }))) : { w: String(s2.last) }, engKind ? { kind: engKind, d: engDay } : {});
      setLog(n);
      if (s2.done && s2.why !== "all" && stopTimer) stopTimer();
    };
    const upto = stt.done ? (stt.stopAt >= 0 ? stt.stopAt + 1 : rounds.length) : stt.next + 1;
    stopUI = (
      <div data-testid="stop-rule" style={{ marginTop: 16, background: C.ink, border: "1px solid " + (stt.done && stt.why !== "all" ? C.oxide : C.line), borderRadius: 14, padding: 12 }}>
        <div style={Object.assign({}, mno, { fontSize: T3, color: C.brass, letterSpacing: .4, lineHeight: 1.4 })}>PAST THE FIGHT · UNDER {STOP_PCT}% OF ROUND ONE, OR THE POSTURE GONE, AND THAT ROUND IS THE LAST</div>
        {r1 ? null : <div style={Object.assign({}, mno, { fontSize: T3, color: C.ash, marginTop: 8 })}>ROUND ONE'S OUTPUT FIRST</div>}
        {rounds.slice(0, upto).map((rd, i) => (
          <div key={rd.k} style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
            {two ? machines.map(([k, l]) => { const cur = past[i] && typeof past[i] === "object" ? past[i] : past[i] ? { w: past[i] } : {};
              return <div key={k} style={{ flex: 2 }}><Input label={rd.label + l} v={cur[k]} on={(val) => { const p = past.slice(); p[i] = Object.assign({}, cur, { [k]: val }); write(p, pe.form); }} /></div>; })
              : <div style={{ flex: 2 }}><Input label={rd.label + " OUTPUT"} v={past[i]} on={(val) => { const p = past.slice(); p[i] = val; write(p, pe.form); }} /></div>}
            <div style={{ flex: 1 }}><BigBtn on={() => write(past.slice(), pe.form === i ? null : i)} c={C.oxide} fill={pe.form === i} label={"Form gone in " + rd.label.toLowerCase()} s={{ minHeight: 56, padding: "8px 6px", fontSize: T3 }}>FORM GONE</BigBtn></div>
          </div>))}
        {stt.done && stt.why !== "all" ? (
          <div data-testid="stop-verdict" style={Object.assign({}, dsp, { fontSize: T2, fontWeight: 800, letterSpacing: .4, color: C.oxide, marginTop: 12, lineHeight: 1.25 })}>
            {rounds[stt.stopAt].label} WAS THE LAST — THE REST ARE OFF. THE POST-MAX SIT NEXT; THE FADE IS SCORED ON THIS ROUND.
          </div>) : null}
      </div>);
  }

  let body = null, after = null;
  if (card.kind === "warm") {
    const lvIds = card.list.filter((r) => r.lv).map((r) => r.lv);
    body = (
      <div>
        <Checklist compact={fighterCard} rows={card.list.map((r) => r.head ? r : { n: r.n, s: r.s, level: r.lv ? levelLine(lv, r.lv) : null, text: r.lib ? r.lib.map((e) => e.text).join(" ") : "",
          fig: figureOfRow(r, r.lv ? levelLine(lv, r.lv) : "") })} ticks={ticks} onShow={(f) => setSee(f)}
          onTick={(i) => { setE("wu_" + card.key, { t: Object.assign({}, ticks, { [i]: !ticks[i] }) }); buzz(20); }} />
        {lvIds.length ? <MoveLevels ids={lvIds} lv={lv} onStep={stepLv} brief /> : null}
      </div>);
  } else if (card.kind === "round" || card.kind === "eng") {
    const tm = card.timer;
    body = (
      <div>
        {card.rowTarget ? <div data-testid="ring-row-guide" style={{marginTop:10}}><Lab>Ring rows · Level {card.rowTarget.level}</Lab><Note c={C.chalk}>{rx.upper4?"Hold at the top for 20 seconds as prescribed, or stop if painful.":card.rowTarget.repLabel+". "+card.rowTarget.how}</Note><Note>You have 35 seconds for the work, then 60 seconds of rest. Finished early? Rest until the bell. Don't rush.</Note></div>:null}
        {tm && !(red && b.hard) ? <BigBtn on={() => run(tm)} c={C.accent} fill={!ran} main={!ran} s={{ marginTop: 16 }}>▶ START{card.kind === "round" ? " THE ROUNDS" : ""}</BigBtn> : null}
        {b.profile ? (() => {
          /* (brief 70) straight onto this card's lifts, in order: no choosing; once drawn, the card says how it went */
          const ls0 = profileLifts((card.checks || []).map((x) => ({ id: x.id, n: v(x.n, rx), s: v(x.s, rx) }))), ls = ls0.length ? ls0 : [{ id: b.profile }];
          /* read on today's date, the day the profile tool stamps each speed with, whichever day's card it was drawn from */
          const ps = profileStatus(st.profiles, ls, iso(new Date()));
          return (<div>
            {ps.done ? <div data-testid="profile-card-result" style={Object.assign({}, mno, { fontSize: FS.body, fontWeight: 700, lineHeight: 1.45, color: ps.kinds.every((k) => k.kind === "faster") ? C.good : C.chalk, marginTop: 14 })}>
                {"DRAWN TODAY · " + ps.kinds.map((k) => (ls.length > 1 ? profileLiftName(k.id).toUpperCase() + ": " : "") + VERDICT_HEAD[k.kind]).join(" · ")}</div>
              : ps.typed ? <div data-testid="profile-card-result" style={Object.assign({}, mno, { fontSize: FS.body, fontWeight: 700, color: C.ash, marginTop: 14 })}>{"STARTED · " + ps.typed + " OF " + ps.total + " LOADS IN"}</div> : null}
            <BigBtn on={() => openTool({ kind: "profile", draw: true, lifts: ls })} c={C.brass} fill={!ps.done} s={{ marginTop: 12 }}>{ps.done ? "SEE HOW YOU DID" : ps.typed ? "CARRY ON DRAWING" : "DRAW THE PROFILE"}</BigBtn>
          </div>); })() : null}
      </div>);
    /* what you write down comes after what you do. A session with a stop rule is written down round by round */
    after = outs.length || autoBlockSummary || fadeUI || stopUI ? (
      <div data-testid="card-after" style={{ marginTop: 20 }}>
        <div style={Object.assign({}, dsp, { fontSize: T3, fontWeight: 800, color: C.chalk })}>{stopUI ? "Log as you go" : "When you’ve finished"}</div>
        {outs}{autoBlockSummary}{fadeUI}{stopUI}
      </div>) : null;
  } else if (card.kind === "top") {
    /* THE TOP TRIPLE: the ramp off the working max, then sets of three up
       to one that's hard with one or two left; that weight × 1.08 is the
       working max, and the back-off sets read it straight away. Never a
       true max. In Prep's test week it is the camp's working weight too. */
    const mk = it.mk, wm = num(maxes[mk]), cur = log[key(it.id)] || {};
    const triple = num(cur.w), est = triple ? topMax(triple) : null;
    const also = (MODE.prep || MODE.spp) && rx.testWeek ? ["cw_" + mk] : [];
    const saved = est != null && num(maxes[mk]) === est;
    body = (
      <div data-testid="top-triple">
        <div data-testid="top-ramp" style={Object.assign({}, mno, { fontSize: T3, color: C.chalk, lineHeight: 1.5, marginTop: 14 })}>
          {"Ramp · " + TOP_RAMP.map((r) => (wm ? r25(wm * r[0] / 100) + " kg" : r[0] + "%") + " × " + r[1]).join(" · ")}
        </div>
        <div style={Object.assign({}, mno, { fontSize: T3, color: C.chalk, lineHeight: 1.5, marginTop: 8 })}>Then sets of three, +2.5–5% each, to one that's hard with one or two left · pins set</div>
        <Input label="HEAVIEST CLEAN TRIPLE (KG)" v={cur.w} on={(val) => setE(it.id, Object.assign({}, cur, { w: val, top: 1, mk, est: topMax(num(val)) }))} />
        {est ? <BigBtn on={() => onSetMax(mk, est, "top triple × 1.08 · "+triple+" kg × 3 · " + macro + week, also)} c={C.accent} fill={!saved} s={{ marginTop: 10 }}>
          {saved ? "SAVED · WORKING MAX " + est + " KG" : "WORKING MAX · " + triple + " × 1.08 = " + est + " KG"}</BigBtn> : null}
      </div>);
  } else if (card.kind === "lift" || setsOf(card, rx)) {
    const so = setsOf(card, rx);
    const id = it.id, cur = log[key(id)] || {}, rows = cur.sets || [];
    const md = so.tick ? "bw" : setMode(id);
    const sec = !!SET_SECS[id] || (!SET_REPS[id] && md !== "kg" && (holdish(so.reps) || holdish(v(it.s, rx))));
    /* a set counted in metres says so on its row: "20 m" */
    const unit = sec ? " s" : /^\d+(\.\d+)?\s*m\b/.test(String(so.reps || "")) ? " m" : "";
    const ln = LINE_OF[id] && calis ? curLevel(calis, LINE_OF[id]) : null;
    const baseAuto = it.mk && it.pct != null ? calc(it.mk, v(it.pct, rx)) : null;
    const ballisticPrior = live && isBallisticLoad(id) ? latestBallisticHistory(log, id, engDay || "9999-12-31", keyDate) : null;
    const auto = holdBallisticLoad(id, baseAuto, ballisticPrior);
    /* THE WEIGHT BOX — Strength, Power and Physique: every exercise the
       app doesn't load for you has the weight in one box above its sets,
       last time's sets over it, and the nudge when every set hit the top
       of the range. Today's weight starts as last time's. */
    const boxOn = !!MODE.spp && md !== "bw" && !it.mk && !NO_LOAD[id];
    const last = boxOn ? lastSession(log, id, engDay || "9999-12-31", keyDate) : null;
    /* a comeback week starts every weight 10% under last time's */
    const lastTop = last ? Math.max(...last.sets.map((x) => x.w)) : null;
    /* (brief 65) the working weight a step at a time: 1 kg on dumbbells and kettlebells, 2.5 on everything else */
    const stepKg = stepOf(card);
    /* a yellow morning takes 7% off these weights too, as it does off the bar; a red one halves the calf and tendon sets, as their card says */
    /* and what a red morning leaves on the page is never heavier than a yellow one's */
    const share = !rx.guardOn ? 1 : red && /half your usual weight/.test(String(v(it.s, rx) || "")) ? 0.5 : yellow || red ? 0.93 : 1;
    const lightOn = share < 1 && md !== "bw" && !it.mk && !NO_LOAD[id];
    const was0 = boxOn || !lightOn ? null : lastSession(log, id, engDay || "9999-12-31", keyDate);
    const base0 = last ? (rx.comeback && !last.cb ? r25(lastTop * 0.9) : lastTop) : null;
    const eased = base0 != null && share < 1 && !last.cb ? easedKg(base0, share, stepKg, md === "add" ? bw : 0) : base0;
    /* a camp's or Prep's card has no weight box: the lighter weight is said in words, over the sets */
    const was0Kg = was0 ? Math.max(...was0.sets.map((x) => x.w)) : null, was0Eased = was0 ? (was0.cb ? was0Kg : easedKg(was0Kg, share, stepKg, md === "add" ? bw : 0)) : null;
    const lightLine = !lightOn || !(last || was0) ? null : share === 0.5 ? "Red morning: half your usual weight" : (last ? eased < base0 || last.cb : was0Eased < was0Kg || was0.cb) ? (red ? "Red" : "Yellow") + " morning: about 7% under last time" : (red ? "Red" : "Yellow") + " morning: the same weight, one more rep left in you on every set. The next weight down is too big a drop.";
    /* A WEIGHT TYPED BEFORE THE DAY CHANGED. It's kept with what the day took off when it was typed (ws; nothing means a full
       day). A lighter day since then brings it down by the difference, on this lift's own steps; it never goes up by itself, a
       set already logged never changes, and neither does a day gone by. */
    const dayLoad = share * (rx.comeback ? 0.9 : 1);
    const typedAt = dayLoad < 1 ? { ws: Math.round(dayLoad * 1000) / 1000 } : { ws: undefined };
    const brought = (w, ws) => { const W = num(w), was1 = Number(ws) > 0 ? Number(ws) : 1;
      return !live || !rx.guardOn || md === "bw" || W == null || !(dayLoad < was1 - 0.005) ? w : String(easedKg(W, dayLoad / was1, stepKg, md === "add" ? bw : 0)); };
    const rowW = (r) => (!r || r.w == null || r.w === "" || r.ok ? (r || {}).w : brought(r.w, r.ws));
    const w0 = boxOn ? (cur.w0 != null ? String(brought(cur.w0, cur.ws)) : last ? String(eased) : "") : "";
    const dropped = lightOn && boxOn && cur.w0 != null && cur.w0 !== "" && String(w0) !== String(cur.w0);
    const lightNote = lightLine ? <div data-testid="easier-weight" style={Object.assign({}, mno, { fontSize: T3, fontWeight: 700, color: C.brass, lineHeight: 1.5, marginTop: 6 })}>{(dropped ? (red ? "Red" : "Yellow") + " morning: " + (share === 0.5 ? "half" : "about 7% off") + " the weight you typed" : lightLine) + (was0 && was0Eased > 0 ? " · " + (md === "add" ? "+" : "") + was0Eased + " kg" : "")}</div> : null;
    /* no weight goes up on a red morning, whoever types it */
    const noUp = red && !!rx.guardOn;
    const stepUp = boxOn && !rx.comeback && share === 1 && !noUp && topOfRange(last, so.reps, so.n);
    /* (brief 62) today's weight, typed far from last time's, is asked about once */
    const boxAsk = boxOn && cur.w0 != null && cur.w0 !== "" && String(cur.w0) !== String(cur.wok) && weightOff(w0, lastTop) ? weightAsk(w0, lastTop, "last") : null;
    /* SET BY SET: on the size work's one or two left, the set just logged
       decides the next one's weight (metrics.js) — and a weight changed in
       the box after a set is the weight for the sets still to do */
    const nudge0 = boxOn && !rx.comeback && SET_BY_SET.test(String(v(it.s, rx) || "")) ? setNudge(rows, so.reps, so.n, cur.w0n) : null;
    const nudge = nudge0 && nudge0.kind === "up" && (share < 1 || noUp) ? null : nudge0;
    const boxLater = boxOn && cur.w0 != null && Number(cur.w0n) > 0;
    const repNum = typeof so.reps === "number" ? String(so.reps) : (String(so.reps || "").match(/^\d+(?:\.\d+)?(?:\+\d+)*/) || [""])[0];
    const velLift0 = b.vel && (it.mk === b.vel || it.mk === "cw_" + b.vel) && it.id !== "throw" && it.id !== "c_benchthrow" ? b.vel : null;
    /* a comeback week's bar is 10% light and a yellow morning's 7%: the speed is kept, and not judged against a target */
    const velLift = rx.comeback || ((yellow || red) && rx.guardOn) ? null : velLift0;
    /* the target is read off the line at the set's own percentage; a camp's bar, a percentage of the camp's own weight, at its phase's */
    /* the weight set 1 is done at, and whether it's the weight that was asked for: a speed is only read against the load it was lifted at */
    const kg1 = auto ? (rows[0] && num(rows[0].w) != null ? num(rowW(rows[0])) : auto[0]) : null, wmLift = velLift && it.mk === velLift ? workMax(velLift) : null;
    const asked = asAsked(kg1, auto);
    const pctSaid = num(v(it.pct, rx)), velPct = kg1 && wmLift && (!asked || pctSaid == null) ? Math.round(kg1 / wmLift * 1000) / 10 : pctSaid;
    const velT0 = velLift ? (rx.spp ? targetFor(st && st.profiles, velLift, sppVelPhase(velPct), velPct, wmLift)
      : targetFor(st && st.profiles, velLift, rx.camp ? campPhaseOfWeek(rx.w) : phaseOfWeek(rx.doc || rx.w), wmLift ? velPct : null, wmLift)) : null;
    /* off the asked weight, only a line of your own read at that weight can judge it: the typical numbers can't */
    const velT = velT0 && !asked && !(wmLift && velT0.own) ? Object.assign({}, velT0, { off: 1 }) : velT0;
    /* Speed is a diagnostic only until independent physical validation.
       Never let a global preference reclassify a stored observation. */
    const source = (st && st.velSource) || null;
    const verdict = velT && !velT.off ? diagnosticVelocityVerdict(cur.v1, velT.v) : null;
    const loggedKg = rows[0]?.ok && num(rows[0].w) != null ? num(rows[0].w) : null;
    const capture = (old, oldValue, kind) => captureVelocity({ previous: old, existing: oldValue != null && String(oldValue).trim() !== "",
      source, lift: velLift || id, day: engDay, enteredOn: engDay, kg: loggedKg, kind });
    const defW = (i) => { if (md === "bw") return ""; if (boxLater && i >= Number(cur.w0n)) return w0;
      if (!fighterCard) for (let k = i - 1; k >= 0; k--) if (rows[k] && rows[k].w) return rows[k].w;
      return md === "add" || !auto ? w0 : String(auto[0]); };
    /* Strength, Power and Physique's sets carry the exercise's name and the day, for NUMBERS */
    const tag = Object.assign((MODE.spp || fighterCard) ? { n: card.n, d: engDay } : {}, rx.comeback ? { cb: 1 } : {}, lightOn ? { ez: 1 } : {});
    const put = (i, p) => { const next = rows.slice(); while (next.length < so.n) next.push({}); next[i] = Object.assign({}, next[i], p); setE(id, Object.assign({}, cur, { sets: next }, tag)); };
    // An explicit bulk edit touches pending rows only. Never write to a logged row.
    const putPending = (patch) => { const next=rows.slice(); while(next.length<so.n)next.push({});
      for(let i=0;i<so.n;i++)if(!next[i]?.ok)next[i]=Object.assign({},next[i],patch,patch.w!=null?typedAt:{});
      setE(id,Object.assign({},cur,{sets:next},tag)); };
    const restLabelFor=i=>i==null||i<0?"Exercise complete":"Next: Set "+(i+1)+" of "+so.n+" · "+label(i);
    const restOwnerFor = i => dkey + "|" + card.key + "|" + id + "|" + i;
    const countKind=sec?"seconds":unit===" m"?"metres":"reps";
    const errorFor=(r,i,patch={})=>fixedActualError({weight:actualValue(patch,"w",actualValue(r,"w",defW(i))),reps:actualValue(patch,"r",actualValue(r,"r",repNum)),weightEdited:"w" in patch||!r.ok&&r.w!=null,repsEdited:"r" in patch||!r.ok&&r.r!=null,loaded:md!=="bw",kind:countKind});
    const tap = (i) => { const r = rows[i] || {};
      if (r.ok) { cancelActiveLiftTempo();setCorrection(null);setSetLogError(null);put(i, { ok: false }); if(fighterCard)cancelRestFor?.(restOwnerFor(i)); return; }
      const err=errorFor(r,i,{...(r.w!=null?{w:rowW(r)}:{})});if(err){setSetLogError({id,i,err});return false;}cancelActiveLiftTempo();setSetLogError(null);
      const d = { ok: true, r: actualValue(r,"r",repNum), ...(fighterCard ? { loggedAt: Date.now() } : {}) };
      if (md !== "bw") { d.w = r.w != null ? rowW(r) : defW(i); if (dayLoad < 1 || r.ws != null) d.ws = typedAt.ws; }
      put(i, d);
      const score=setScore(d.w,d.r,md,bw);
      const currentBest=prior?rows.reduce((top,row)=>row?.ok?Math.max(top,setScore(row.w,row.r,md,bw)??top):top,prior.score):null;
      const prKey=dkey+"|"+id+"|"+i+"|"+score;
      if(fighterCard&&score!=null&&currentBest!=null&&score>currentBest+1e-9&&!celebrated.current.has(prKey)){
        celebrated.current.add(prKey);buzz([45,45,90]);toast((md==="bw"?(sec?"Hold best":"Repetition best"):"Estimated strength best")+" · "+card.n+" · "+label(i),"best");
      }else buzz(30);
      if (autoRest !== false && card.rt !== 0) {
      const j=Array.from({length:so.n},(_,k)=>k).find(k=>k!==i && !rows[k]?.ok);
      startRest(restLabelFor(j), fighterCard?restOwnerFor(i):null);
    } };
    const label = (i) => { const r = rows[i] || {}; const reps = actualValue(r,"r",repNum); const w = md === "bw" ? "" : (r.w != null ? rowW(r) : defW(i));
      if(!r.ok&&errorFor(r,i,{...(r.w!=null?{w:rowW(r)}:{})}))return "Enter actual numbers";
      const rs = reps ? reps + (card.rowTarget?(" reps"+(card.rowTarget.perSide?" per side":"")):unit) : (sec ? "hold" : "go");
      return md === "bw" ? rs : w!=null&&w!=="" ? (md === "add" ? "+" : "") + w + " kg × " + rs : rs; };
    /* WHAT TO BEAT: last time's numbers for the same set, on its row */
    const was = last || lastSets(log, id, engDay || "9999-12-31", md);
    const wasRow = was ? (i) => { const p = was.sets[i]; if (!p) return null;
      const r0 = p.r != null && p.r !== "" ? p.r + unit : "";
      return "Last time " + (p.w != null ? (md === "add" ? "+" : "") + p.w + " kg" + (r0 ? " × " : "") : "") + r0; } : null;
    /* (brief 65) THE BEST SET: the best set before today, under last time;
       and today's sets that beat it, each marked as it's logged, so a
       second one has to beat the first */
    const prior = bestSet(log, id, engDay || "9999-12-31", keyDate, md, bw);
    const bests = [];
    if (prior) { let top = prior.score; rows.forEach((r, i) => { if (!r || !r.ok) return; const s = setScore(r.w, r.r, md, bw); if (s != null && s > top + 1e-9) { bests.push(i); top = s; } }); }
    const bestLine = prior ? (fighterCard?"Best logged set · ":"Best · ") + (md === "bw" ? prior.r + (unit || " reps") : (md === "add" ? "+" : "") + prior.w + " kg × " + prior.r + unit) + " · " + (fighterCard?shortDate(prior.d):fmtDate(prior.d)) : null;
    const bump = (sg) => { const b = num(w0); const nv = Math.max(0, Math.round(((b != null ? b : 0) + sg * stepKg) * 100) / 100);
      setE(id, Object.assign({}, cur, { w0: String(nv), w0n: rows.filter((r) => r && r.ok).length }, typedAt, tag)); };
    /* the next set that isn't done: the one the LOG SET button logs */
    let nextI = -1; for (let i = 0; i < so.n; i++) if (!(rows[i] && rows[i].ok)) { nextI = i; break; }
    restNext=fighterCard?restLabelFor(nextI):null;
    const history = fighterCard ? workoutHistory(log,id,engDay,md,keyDate) : null;
    const fighterPrev = history ? i=>setDisplay(history.comparison?.sets[i],md,unit) : null;
    /* taught once: every step shows the first time an exercise comes up, and one tap away once you've logged it before */
    knownExercise = !!(history && history.recent.length);
    if (history) workoutContext = <WorkoutContext history={history} mode={md} unit={unit} target={auto}
      next={nextI<0?null:label(nextI)} planned={nextI<0?"All sets logged":card.rowTarget?so.n+" sets × "+card.rowTarget.repLabel:so.n+" × "+String(so.reps).split(/ · |, /)[0].replace(/\/(side|arm|leg|way|foot|hand)\b/," each $1")+(/[a-z]/i.test(String(so.reps))?"":unit||" reps")} rest={card.rt!==0?mmss(restSecs):null} formatDate={shortDate}/>;
    const undoIndex = rows.reduce((got,r,i)=>!r?.ok?got:got<0?i:((r.loggedAt||0)>=(rows[got].loggedAt||0)?i:got),-1);
    /* the bar speed: the main lifts' first work set, and nowhere else —
       the mean of its two fastest reps */
    /* and, from the audit's week, the fast lifts': the trap bar jump, the
       bench throw and the landmine push press */
    const speedOn = card.first !== false && (velT || (md === "kg" && BAR_SPEED_ITEMS[id] && (v(b.mainLift, rx) || b.vel)) || (!!v(b.spd, rx) && !!BAR_SPEED_ITEMS[id]));
    const watchSpeed=speedOn&&nativeSensorsAvailable()&&watchLiftOf(BAR_SPEED_ITEMS[id])?<WatchSpeed lift={watchLiftOf(BAR_SPEED_ITEMS[id])}
          workoutId={sensorWorkoutId} workoutPhase={live?sensorWorkoutPhase:null} exerciseId={id} setIndex={0}
          loadKg={num(rows[0]?.w != null && rows[0]?.w !== "" ? rowW(rows[0]) : defW(0))}
          logged={!!rows[0]?.ok} loggedReps={rows[0]?.ok?rows[0]?.r:null}/>:null;
    const vcol = verdict ? (verdict.kind === "down" ? C.bad : C.accent) : C.line;
    const speed = speedOn ? (
      <div data-testid="bar-speed" style={{ background: C.raise, border: "1.5px solid " + (verdict ? vcol : "transparent"), borderRadius: RAD.m, padding: "14px 14px 16px" }}>
        {/* Spleeft tells one rep from the next by the stop between them: the
           bar held still at the top, not racked */}
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}><div style={Object.assign({}, bdy, { flex: 1, fontSize: FS.meta, color: C.ash, lineHeight: 1.4 })}>A test reading. It never changes your weights.</div><HelpLink topic="bar-speed" /></div>
        <details><summary style={{ ...dsp, fontSize: FS.meta, color: C.ash, minHeight: 44, padding: "11px 0", cursor: "pointer" }}>About this reading</summary>
        {velT ? <div data-testid="lockout-line" style={Object.assign({}, bdy, { fontSize: T3, color: C.ash, lineHeight: 1.45 })}>If your external reference device asks you to hold lockout, follow its instructions while safe. Wrist motion is diagnostic only.</div> : null}
        {/* the fast lifts' rule, where the number is read: a speed after every rep, a 10% drop ends the set */}
        {!velT && v(b.spd, rx) && b.spdLine ? <div data-testid="speed-rule" style={Object.assign({}, bdy, { fontSize: T3, color: C.ash, lineHeight: 1.45 })}>Reported motion is diagnostic only. Follow the prescribed rep ceiling and stop if technique or speed quality deteriorates; do not rely on an unvalidated wrist threshold.</div> : null}
        <div data-testid="velocity-diagnostic" style={{color:C.ash,fontSize:T3,marginTop:6}}>Reported reading only · not validated bar speed. No automatic weight changes. Recorded source: {velocitySourceLabel((velT ? cur.vMeta : cur.bsMeta)?.source)}.</div>
        </details>
        <Input label={"Set 1 · mean of its two fastest reps (m/s)" + (velT ? " · target " + velT.v : "")} v={velT ? cur.v1 : cur.bs}
          on={(val) => {
            const meta = capture(velT ? cur.vMeta : cur.bsMeta, velT ? cur.v1 : cur.bs, "mean-of-two-fastest-reps");
            setE(id, Object.assign({}, cur, velT ? { v1: val, vt: velT.v, vl: velLift, vd: engDay, vk: meta.actualKg, vs: meta.source, vc: 0, vMeta: meta } : { bs: val, bsMeta: meta }));
          }} ph="m/s" />
        {/* The linked wrist diagnostic never fills the legacy fastest-two benchmark. */}

        {/* a speed typed without its point is read as hundredths; one that can't be a bar speed is refused, here, as it's typed */}
        {speedNote(velT ? cur.v1 : cur.bs) ? <div data-testid="speed-note" style={Object.assign({}, mno, { fontSize: T3, lineHeight: 1.4, marginTop: 6, color: speedState(velT ? cur.v1 : cur.bs) === "bad" ? C.bad : C.ash })}>{speedNote(velT ? cur.v1 : cur.bs)}</div> : null}
        {/* set 1 at another weight than the one asked for, with nothing to read it against */}
        {velT && velT.off ? <div data-testid="speed-off" style={Object.assign({}, bdy, { fontSize: T3, lineHeight: 1.45, marginTop: 8, color: C.chalk })}>Set 1 wasn't at today's weight, so its speed isn't judged. Keep your weights as they are.</div> : null}
        {velT && velT.far ? <div data-testid="profile-far" style={Object.assign({}, bdy, { fontSize: T3, lineHeight: 1.45, marginTop: 8, color: C.ash })}>Your profile was measured from {velT.far[0]}% to {velT.far[1]}%, too far from this weight to use. The target is the typical one.</div> : null}
        {/* a profile that can't be used says so: the target above is the typical one */}
        {velT && velT.bad ? <div data-testid="profile-bad" style={Object.assign({}, bdy, { fontSize: T3, lineHeight: 1.45, marginTop: 8, color: C.bad })}>Your profile for this lift can't be used: {velT.bad}. The target is the typical one. Put it right in MORE → Settings → The profile.</div> : null}
        {verdict ? <div data-testid="bar-verdict" style={Object.assign({}, dsp, { fontSize: T2, fontWeight: 800, letterSpacing: .4, marginTop: 12, color: vcol })}>{verdict.line}</div> : null}
        {verdict ? <div style={Object.assign({}, mno, { fontSize: T3, color: C.ash, marginTop: 4, lineHeight: 1.4 })}>{verdict.why}</div> : null}

      </div>) : null;
    /* (brief 62) a set's weight typed far from today's — or, with nothing
       set for today, from last time's — is asked about under its row */
    const rowRef = auto ? auto[0] : (boxOn && num(w0)) || lastTop;
    const rowFrom = auto || (boxOn && cur.w0 != null) ? "today" : "last";
    const adjust = (
      <div>
        {Array.from({ length: so.n }).map((_, i) => { const r = rows[i] || {};
          const ask = md !== "bw" && r.w != null && r.w !== "" && String(r.w) !== String(r.wok) && weightOff(rowW(r), rowRef) ? weightAsk(rowW(r), rowRef, rowFrom) : null;
          return (
            <div key={i}>
              <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
                {md === "bw" ? null : <div style={{ flex: 1 }}><Input label={"SET " + (i + 1) + (md === "add" ? " +KG" : " KG")} v={r.w != null ? rowW(r) : defW(i)} on={(val) => put(i, Object.assign({ w: val }, typedAt))} /></div>}
                <div style={{ flex: 1 }}><Input label={"SET " + (i + 1) + (sec ? " SECONDS" : " REPS")} v={r.r != null ? r.r : repNum} on={(val) => put(i, { r: val })} /></div>
              </div>
              {ask ? <WeightAsk testid={"weight-check-" + (i + 1)} text={ask} on={() => put(i, { wok: String(r.w) })} /> : null}
            </div>); })}
      </div>);
    /* THE RAMP, on a main lift that carries one: bar × 8, then the steps
       under the day's working weight */
    const rampLine = it.ramp && it.ramp.length && card.first !== false ? "Ramp · " + it.ramp.map((r) => {
      const kg = r[0] ? calc(it.mk, r[0]) : null; return (r[0] ? (kg ? kg[0] + " kg" : r[0] + "%") : "bar") + " × " + r[1]; }).join(" · ") : null;
    const editRow = quickI => {
    if(quickI<0)return null;
    const quickRow=rows[quickI]||{}, draftKey=dkey+"|"+id+"|"+quickI, draft=quickRow.ok&&correction?.key===draftKey?correction.patch:{}, quickW=actualValue(draft,"w",quickRow.w!=null?rowW(quickRow):defW(quickI)), quickR=actualValue(draft,"r",actualValue(quickRow,"r",repNum));
    const edit=patch=>{setSetLogError(null);if(quickRow.ok)setCorrection({key:draftKey,patch:{...draft,...patch}});else put(quickI,patch);};
    const err=errorFor(quickRow,quickI,draft);
    const stepVal=(field,value,delta)=>{const k=Number(value);if(value==null||String(value).trim()===""||!Number.isFinite(k))return;
      edit({[field]:String(Math.max(field==="w"?0:1,Math.round((k+delta)*100)/100)),...(field==="w"?typedAt:{})});};
    return <div data-testid="quick-set-edit" style={{display:"grid",gap:8,padding:8,borderRadius:RAD.s,background:C.ink}}>
      <div style={{...dsp,fontSize:FS.body,fontWeight:800}}>{quickRow.ok?"Correct logged set ":"Edit set "}{quickI+1}</div>
      {md!=="bw"?<div><Input label={md==="add"?"Added weight (kg)":"Weight (kg)"} v={quickW} on={val=>edit({w:val,...typedAt})}/>
      <div style={{display:"flex",gap:8}}>{[-1,1].map(sg=><button key={sg} data-testid={"quick-weight-"+(sg<0?"minus":"plus")} aria-label={(sg<0?"Decrease":"Increase")+" weight by "+stepKg+" kg"} disabled={quickW==null||String(quickW).trim()===""||!Number.isFinite(Number(quickW))} onClick={()=>stepVal("w",quickW,sg*stepKg)} style={{flex:1,minHeight:48,border:"1px solid "+C.line,borderRadius:RAD.s,background:C.card2,color:C.chalk,fontSize:FS.lead,fontWeight:800}}>{sg<0?"−":"+"}{stepKg} kg</button>)}</div>
      {quickRow.w!=null&&quickRow.w!==""&&String(quickRow.w)!==String(quickRow.wok)&&weightOff(rowW(quickRow),rowRef)?<WeightAsk testid="quick-weight-check" text={weightAsk(rowW(quickRow),rowRef,rowFrom)} on={()=>edit({wok:String(quickRow.w)})}/>:null}</div>:null}
      <div><Input label={sec?"Seconds":unit===" m"?"Metres":"Reps"} v={quickR} on={val=>edit({r:val})}/>
      {String(quickR).trim()!==""&&Number.isFinite(Number(quickR))?<div style={{display:"flex",gap:8}}>{[-1,1].map(sg=><button key={sg} data-testid={"quick-reps-"+(sg<0?"minus":"plus")} aria-label={(sg<0?"Decrease":"Increase")+" "+(sec?"seconds":unit===" m"?"metres":"reps")+" by 1"} onClick={()=>stepVal("r",quickR,sg)} style={{flex:1,minHeight:48,border:"1px solid "+C.line,borderRadius:RAD.s,background:C.card2,color:C.chalk,fontSize:FS.lead,fontWeight:800}}>{sg<0?"−":"+"}1</button>)}</div>:null}</div>
      {quickRow.ok?<><button type="button" disabled={!Object.keys(draft).length||!!err} onClick={()=>{put(quickI,draft);setCorrection(null);setSetLogError(null);}} style={{minHeight:48}}>Save correction</button><button type="button" onClick={()=>setCorrection(null)} style={{minHeight:44}}>Cancel correction</button></>:null}
      {err?<div role="status" style={{color:C.brass}}>{err}</div>:null}
      </div>;};
    body = (
      <div data-set-mode={md} data-set-unit={sec ? "s" : "reps"} data-set-id={id}>
        {fighterCard && rampLine && !rows.some((x) => x && x.ok) ? <div style={{ marginTop: 12, background: C.raise, borderRadius: RAD.m, padding: "10px 12px" }}>
          <div style={cap()}>Warm up to it first</div><div data-testid="lift-ramp" style={Object.assign({}, mno, { fontSize: T3, fontWeight: 700, color: C.chalk, lineHeight: 1.45, marginTop: 2 })}><span hidden>Ramp · </span>{rampLine.slice(7)} · a minute between</div></div> : null}
        {rampLine && !fighterCard ? <div data-testid="lift-ramp" style={Object.assign({}, mno, { fontSize: T3, color: C.chalk, lineHeight: 1.5, marginTop: 14 })}>{rampLine} · a minute between</div> : null}
        {card.rowTarget ? <div data-testid="ring-row-guide" style={{marginTop:10}}><Lab>Level {card.rowTarget.level} · {card.rowTarget.repLabel}</Lab><Note c={C.chalk}>{card.rowTarget.how}</Note></div> : ln ? <div style={Object.assign({}, mno, { fontSize: T3, fontWeight: 700, color: C.accent, marginTop: 10 })}>Level {ln.l}</div> : null}
        {boxOn ? (
          <details open={!fighterCard||!w0||!!boxAsk||!!nudge||stepUp||undefined} className={fighterCard?"o8-workout-disclosure":""}><summary style={fighterCard?{...dsp,color:C.chalk,minHeight:44,padding:"10px 0",fontWeight:700,fontSize:FS.meta,cursor:"pointer"}:{display:"none"}}>{w0?"Change today's weight":"Set today's weight"}</summary><div data-testid="weight-box" style={{ marginTop: 14 }}>
            {/* (brief 62) today's weight big, last time straight under it */}
            <Input big label={md === "add" ? "ADDED WEIGHT (KG)" : "WORKING WEIGHT (KG)"} v={w0} on={(val) => setE(id, Object.assign({}, cur, { w0: val, w0n: rows.filter((r) => r && r.ok).length }, typedAt, tag))} ph="kg" />
            {/* (brief 65) − and +: the weight changed with a thumb, mid-set */}
            <div data-testid="weight-steps" style={{ display: "flex", gap: 8, marginTop: 8 }}>
              {[-1, 1].map((sg) => (
                <button key={sg} data-step={sg} onClick={() => bump(sg)} aria-label={(sg < 0 ? "Take off " : "Add ") + stepKg + " kg"}
                  style={Object.assign({}, mno, { flex: 1, minHeight: 56, fontSize: T2, fontWeight: 800, color: C.chalk, background: C.raise, border: "1px solid " + C.line, borderRadius: RAD.m, cursor: "pointer" })}>{(sg < 0 ? "− " : "+ ") + stepKg + " kg"}</button>))}
            </div>
            {boxAsk ? <WeightAsk testid="weight-check" text={boxAsk} on={() => setE(id, Object.assign({}, cur, { wok: String(cur.w0) }, tag))} /> : null}
            {last && !fighterCard ? <div data-testid="last-time" style={Object.assign({}, mno, { fontSize: T2, fontWeight: 600, color: C.chalk, lineHeight: 1.4, marginTop: 10 })}>{lastLine(last, md)}</div> : null}
            {stepUp ? <div data-testid="step-up" style={Object.assign({}, mno, { fontSize: T3, fontWeight: 700, color: C.accent, lineHeight: 1.5, marginTop: 6 })}>Top of the range on every set last time — add the smallest step today</div> : null}
            {rx.comeback ? <div data-testid="comeback-weight" style={Object.assign({}, mno, { fontSize: T3, fontWeight: 700, color: C.brass, lineHeight: 1.5, marginTop: 6 })}>Comeback week — about 10% under last time</div> : null}
            {lightNote}
            {nudge ? <div data-testid="set-nudge" style={Object.assign({}, mno, { fontSize: T3, fontWeight: 700, color: C.accent, lineHeight: 1.5, marginTop: 8 })}>
              {nudge.kind === "down" ? "Set " + nudge.set + " fell short of the reps: take the smallest step off. Change the weight above, and the sets still to do take it."
                : "Set " + nudge.set + " hit the top of the range. More than two left in you? Add the smallest step. Change the weight above, and the sets still to do take it."}</div> : null}
          </div></details>) : null}
        {boxOn ? null : lightNote}
        {live && isBallisticLoad(id) ? <div data-testid="ballistic-load-ceiling" style={{color:C.chalk,fontSize:T3,marginTop:8}}>{ballisticPrior && auto?.length ? "No heavier than " + auto.join("–") + " kg today. Lighter is fine: speed is what counts." : "Use last time's weight or lighter. Speed is what counts, so don't add weight."}</div> : null}
        {bestLine && !fighterCard ? <div data-testid="best-set" style={Object.assign({}, mno, { marginTop: 12, fontSize: T3, fontWeight: 700, color: C.warn, lineHeight: 1.4 })}>★ {bestLine}</div> : null}
        {it.k==="wr"&&!sec&&unit!==" m"&&nextI>=0&&slot&&live&&["G","Y"].includes(ready)&&!card.stopped?<LiftTempoControls key={dkey+"|"+id+"|"+nextI} allowed reps={so.reps} prescription={v(it.s,rx)} cue={v(it.cue,rx)} unilateral={/each (?:side|leg|arm)|\/side/i.test(String(v(it.s,rx)||"")+" "+String(so.reps||""))}/>:null}
        <SetButtons n={so.n} sets={rows} label={label} onTap={tap} adjust={fighterCard?null:adjust} editRow={fighterCard?editRow:null} onEditChange={()=>setCorrection(null)} bulkWeightValid={validWeight} bulkCountValid={v=>validCount(v,countKind)} bulkEdit={fighterCard&&nextI>=0?putPending:null} bulkWeight={md!=="bw"} bulkUnit={sec?"Seconds":unit===" m"?"Metres":"Reps"} nextPending={nextI} speed={speed} watchSpeed={watchSpeed} prev={fighterCard ? fighterPrev : wasRow} branded={fighterCard} next={slot ? nextI : -1} bests={bests} />
        {setLogError?.id===id?<p role="alert" style={{color:C.brass}}>{setLogError.err}</p>:null}
        {fighterCard ? <div style={{display:"flex",flexWrap:"wrap",gap:8,marginTop:8}}>
          {slot && card.rt!==0?<button data-testid="manual-set-rest" onClick={()=>startRest(restLabelFor(nextI))} style={Object.assign({},dsp,{display:"flex",alignItems:"center",justifyContent:"center",gap:6,flex:"1 1 118px",minHeight:52,borderRadius:RAD.m,border:"1px solid "+C.line,background:C.card,color:C.chalk,cursor:"pointer",fontSize:FS.meta,fontWeight:800})}><Icon n="timer" size={20}/> START REST · {mmss(restSecs)}</button>:null}
          {undoIndex>=0?<button data-testid="undo-last-set" onClick={()=>tap(undoIndex)} style={Object.assign({},dsp,{display:"flex",alignItems:"center",justifyContent:"center",gap:6,flex:"1 1 135px",minHeight:52,borderRadius:RAD.m,border:"1px solid "+C.line,background:C.card,color:C.chalk,cursor:"pointer",fontSize:FS.meta,fontWeight:800})}>UNDO SET {undoIndex+1}</button>:null}
        </div>:null}
        {fighterCard&&rampLine&&rows.some((x)=>x&&x.ok)?<details className="o8-workout-disclosure" style={{marginTop:8}}><summary style={{...dsp,fontSize:FS.meta,color:C.chalk,fontWeight:700,minHeight:44,padding:"10px 0",cursor:"pointer"}}>Warm-up sets</summary><div data-testid="lift-ramp" style={{...mno,fontSize:T3,color:C.chalk,lineHeight:1.5}}>{rampLine} · a minute between</div></details>:null}
        {nextI >= 0 ? <LogSet slot={slot} what="set" n={nextI + 1} text={label(nextI) + (sub ? " · " + String(card.n).split(",")[0] : "")} on={() => tap(nextI)} /> : null}
      </div>);
    after = history ? <WorkoutHistoryDetails history={history} mode={md} unit={unit} formatDate={shortDate} best={bestLine}/> : null;
  } else if (card.kind === "out" || card.kind === "review") {
    /* a test that sets a working max: the working-weight checks and test
       day's triples — the set of 3 × 1.08 is the working max */
    const saves = (card.outs || []).filter((o) => o.max && num((log[key(o.id)] || {}).w)).map((o) => {
      const kg = o.est ? r25(num(log[key(o.id)].w) * o.est) : num(log[key(o.id)].w);
      return <BigBtn key={"sv" + o.id} on={() => onSetMax(o.max, kg, (o.est ? "working-weight check" : "test day") + " · " + macro + week)} c={C.accent} fill={num(maxes[o.max]) !== kg} s={{ marginTop: 10 }}>{num(maxes[o.max]) === kg ? "SAVED · " + kg + " KG" : "SAVE AS WORKING MAX · " + kg + " KG"}</BigBtn>; });
    /* A BUTTON A RUN — Strength, Power and Physique's sled: one for each run
       on its line, ticked as a set is, and the tick starts the rest. The
       load and the time keep their boxes; the ticks sit beside them on the
       same entry (runs), never as sets. */
    const rm = it && it.runs ? String(v(it.s, rx) || "").match(SETS_LEAD) : null;
    let runs = null;
    if (rm) {
      const n = Math.max(1, Number(rm[1])), cur = log[key(it.id)] || {}, done = cur.runs || [];
      const tap = (i) => { const next = done.slice(); while (next.length < n) next.push(false); next[i] = !next[i];
        setE(it.id, Object.assign({}, cur, { runs: next }));
        if (next[i]) { buzz(30); if (autoRest !== false && card.rt !== 0) startRest(); } };
      const nextR = Array.from({ length: n }).findIndex((_, i) => !done[i]);
      runs = <div data-runs={it.id}><SetButtons n={n} sets={done.map((x) => ({ ok: !!x }))} label={() => rm[2].trim()} onTap={tap} next={slot ? nextR : -1} />
        {nextR >= 0 ? <LogSet slot={slot} what="set" n={nextR + 1} text={rm[2].trim()} on={() => tap(nextR)} /> : null}</div>;
    }
    body = <div>{runs}{outs}{autoBlockSummary}{saves}</div>;
  }

  /* the calibration and the working weight, on the lift that needs them */
  const extra = (
    <div>
      {needsCal ? (
        <div style={{ marginTop: 14 }}>
          <Input label="3RM TODAY (KG)" v={calIn} on={setCalIn} />
          <BigBtn on={() => { const k = num(calIn); if (!k) return; onSetMax(b.calib, r25(k * 1.08), "3RM × 1.08 · wk " + week); setCalIn(""); }} c={C.brass} fill dis={!num(calIn)} s={{ marginTop: 10 }}>SAVE · {num(calIn) ? r25(num(calIn) * 1.08) + " KG" : "—"}</BigBtn>
        </div>) : null}
      {b.work && card.first !== false && (!num(maxes[b.work]) || rx.reset) ? <CampWorkPanel id={b.work} name={liftName(b.work)} kg={num(maxes[b.work])} onSet={(kg, src) => onSetMax(b.work, kg, src)} reset={!!rx.reset} week={week} /> : null}
    </div>);
  /* where it hurts, asked of leg work: the Achilles, the knee or the hamstring takes every jump and sprint off until it's better */
  const askWhere = !!rx.guardOn && !!live && [card.n].concat((card.parts || []).map((p) => p.n)).some((n) => LEG_WORK.test(String(n || "")));
  const stopFor = (area) => { setWhere(false); if (onPainStop) { onPainStop(area); return; }
    const n = Object.assign({}, log); n[key(painKey)] = { stop: 1 }; if (area) n[SORE_KEY] = soreSet(log, area, engDay); setLog(n); };
  const pain = painable ? (painStopped ? (
    <div data-testid="pain-stopped" style={{ marginTop: 16, background: soft(C.bad), borderRadius: RAD.m, padding: 14 }}>
      <div style={Object.assign({}, dsp, { fontSize: T2, fontWeight: 800, letterSpacing: .4, color: C.bad })}>STOPPED FOR TODAY</div>
      <div style={Object.assign({}, bdy, { fontSize: T3, color: C.chalk, marginTop: 6, lineHeight: 1.5 })}>{PAIN_LINE}</div>
      <KeptSets lines={keptSets(itemsOf(card), log, dkey)} over="Done before it stopped" />
    </div>) : where ? (
    <div data-testid="pain-where" style={{ marginTop: 22, background: soft(C.bad), borderRadius: RAD.m, padding: 14 }}>
      <div style={Object.assign({}, dsp, { fontSize: T2, fontWeight: 800, letterSpacing: .4, color: C.chalk })}>WHERE DOES IT HURT?</div>
      <div style={Object.assign({}, bdy, { fontSize: T3, color: C.chalk, marginTop: 6, lineHeight: 1.5 })}>One of these three takes every jump and sprint off until you say it's better.</div>
      <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
        {SORE_AREAS.map((a) => <BigBtn key={a[0]} on={() => stopFor(a[0])} c={C.oxide} s={{ width: "100%" }}>{a[1].toUpperCase()}</BigBtn>)}
        <BigBtn on={() => stopFor(null)} c={C.ash} s={{ width: "100%" }}>SOMEWHERE ELSE · STOP THIS ONE</BigBtn>
        <BigBtn on={() => setWhere(false)} c={C.ash} s={{ width: "100%" }}>GO BACK</BigBtn>
      </div>
    </div>) : (
    <BigBtn on={() => (askWhere ? setWhere(true) : stopFor(null))} c={C.oxide} label="Hurts more than 3 out of 10: stop it for today" s={{ marginTop: 22 }}>HURTS MORE THAN 3/10 · STOP IT</BigBtn>)) : null;
  // A rest from this exercise continues to display the current pending load.
  useEffect(()=>{if(fighterCard&&restNext)updateRestNext?.(restGroup,restNext);},[fighterCard,restGroup,restNext,updateRestNext]);
  const how = <CardHow lib={card.lib} desc={card.desc} ctx={card.n + " · " + (card.pres || "")} known={knownExercise} />;
  return (
    <div data-gym-card={card.key}>
      <CardHead name={card.n} pres={workoutContext?undefined:card.pres} part="top" sub={sub} tiles={!workoutContext} compact={!!workoutContext} lead={fighterCard && !painStopped ? <>{workoutContext}{fig ? <div className="o8-exercise-preview" data-testid="fighter-exercise-preview" style={{display:"flex",alignItems:"center",gap:8,border:"1px solid "+C.edge,borderRadius:RAD.m,padding:6,marginTop:8,background:C.card}}>
        {<StudioInline key={fig.id} fig={fig} size={workoutContext?56:72} fallback={hasStill(fig)?<Still fig={fig} size={workoutContext?56:72}/>:<div style={{width:64,flexShrink:0,color:C.ash,textAlign:"center"}}><Icon n="play" size={32}/></div>}/>}
        <div style={{flex:1,minWidth:0,paddingRight:4}}><ShowMeBtn on={()=>setSee(true)}/></div>
      </div>:null}</>:null} />
      {it && NO_VIDEO[it.id] && !painStopped ? <div data-testid="no-video" style={Object.assign({}, bdy, { fontSize: T3, color: C.ash, lineHeight: 1.45, marginTop: 8 })}>{fig ? NO_VIDEO_DRAWN : NO_VIDEO_LINE}</div> : null}
      {zone || null}
      {noWearable(st) && (b.eng || (card.outs||[]).some(o=>isHeartOutput(o,rx)||(v(o.fields,rx)||[]).some(isHeartField)||o.recov)) ? <div data-testid="measurement-coaching"><Note>No heart-rate monitor: go by the times, the machine's numbers and your own effort. Easy means you can speak in full sentences. Skip any heart-rate target; don't estimate one.</Note></div> : null}
      {/* what to do comes before where it's logged: today's line, then the short steps, the full guide one tap away */}
      {workoutContext ? <section data-testid="workout-coaching" aria-label="How to do it" style={{ marginTop: 14 }}><PresRest pres={card.pres} />{how}</section> : how}
      {!painStopped && it && it.lv ? <MoveLevels ids={[it.lv]} lv={lv} onStep={stepLv} /> : null}
      {painStopped ? null : extra}
      {painStopped ? null : body}
      {painStopped ? null : after}
      {fig && !painStopped && !fighterCard ? <ShowMeBtn on={() => setSee(true)} /> : null}
      {see && (see.id || fig) ? <ShowMe fig={see.id ? see : fig} onClose={() => setSee(false)} /> : null}
      {pain}
    </div>);
}

/* the fold on the week page: the sessions come first, the week's numbers are one tap away */
const WEEK_FOLD = Object.assign({}, bdy, { fontSize: FS.body, fontWeight: 700, color: C.accent, minHeight: 44, padding: "11px 0", cursor: "pointer", boxSizing: "border-box" });
/* The day's top line: "Prep · Week 1 · Build" */
const PREP_PLAIN = { ACCUMULATE: "Build", INTENSIFY: "Heavy", CONVERT: "Fast", "TEST WEEK": "Test" };
const titleCase = (s) => String(s || "").toLowerCase().replace(/(^|[\s+-])([a-z])/g, (m, a, c) => a + c.toUpperCase());
const shortTitle = (week) => {
  const prog = { prep: "Prep", camp: "Camp", fighter: "Fighter", transition: "Transition", spp: "Strength & Power" }[MODE.program] || "Fighter";
  const ph = PH[rxFor(week).ph] || {};
  const row = MODE.mac ? seasonRow(MODE.mac, week) : null;
  if (row && row.program === "pre") return "Camp · Before Week 1";
  if (row && row.hold) return "Transition · On hold · The head check";
  /* fights in a series: the weeks between two fights say so */
  if (row && row.program === "transition" && row.between) return "Between fights · The easy week";
  if (row && row.program === "camp" && row.camp && row.camp.between) return ["Between fights", row.id, titleCase(rxFor(week).block || "")].join(" · ");
  const block = MODE.prep ? PREP_PLAIN[ph.n] || titleCase(ph.n) : MODE.camp ? titleCase(rxFor(week).block || "") : MODE.trans ? "Easy" : titleCase(ph.n);
  /* Strength, Power and Physique's week number is the calendar's own, so the row's id would say it twice */
  return [prog, "Week " + (row ? row.idx || weekIn(row) : week), row && row.id && row.program !== "transition" && row.program !== "spp" ? row.id : null, block].filter(Boolean).join(" · ");
};

/* ---------------- THE FLOW ---------------- */
function Today(props) {
  const {
    macro, week, day, isToday, shownIso, done, setDone, log, setLog, maxes, bw,
    ready, readyStored, sparPrev, swapped, note, setNote,
    startTimer, onSetMax, autoRest, addBody, openRestClock,
    calis, taper, rangeWeek, campLabel, peakHR, setEasyPeak,
    morning, setMorning, weekDates, st, imRec, setTick,
    checkA, setCheckA, readNow, checkStored, q1, mFlag, trainedPrev, openTool, sound, soundMode, setSound, flowAt, setFlowAt, photoPrompt,
    fday, setFday, menu, cook, fuelPhase, stopTimer, cancelRestFor, updateRestNext, setHead, wt, focus, setFocus, nav, dockUp, boxNights, page, setPage, toPage,
  } = props;

  const fighterLook = true;

  /* the log as it is now, for writes from inside a running timer */
  const logRef = useRef(log); logRef.current = log;
  /* (brief 62) the morning check opened by START SESSION hands on to the session, not back to its page */
  const toSession = useRef(false);
  const pendingGym = useRef(null);
  const [gymCheckOpen,setGymCheckOpen] = useState(false);
  // Leaving Gym dismisses the readiness view. A later explicit Start is a fresh intention.
  // Dismiss on the committed non-Gym page, before a new click can open the check.
  // A delayed passive effect from the previous page must not erase a newly opened check.
  useLayoutEffect(()=>{if(page!=="GYM"){pendingGym.current=null;setGymCheckOpen(false)}},[page]);
  /* (brief 63) each page's place, kept when a card is opened from it and
     given back when you come back to it: you land where you left it */
  const pageY = useRef({}), restoreY = useRef(null);
  const scrollY = () => (typeof window !== "undefined" ? window.scrollY || window.pageYOffset || 0 : 0);
  useLayoutEffect(() => {
    if (!focus && restoreY.current != null && typeof window !== "undefined" && window.scrollTo) { const y = restoreY.current; restoreY.current = null; window.scrollTo(0, y); }
  });
  /* THE EASY ZONE: in PREP, CAMP, the week before camp and the
     transition, every easy session carries the zone, and its timer runs
     under it. The classic Fighter has none of it. */
  const o8Zone = MODE.prep || MODE.camp || MODE.trans || MODE.spp;
  const zone = o8Zone && !noWearable(st) ? easyZone(peakHR) : null;
  const startZ = (tm) => startTimer(measurementTimer(easyTimer(tm, zone),st));
  /* the feed chime: a feed or a drink due now, while the app is open */
  const chimeRows = useRef([]), chimed = useRef({});
  const beep = useBeep(sound);
  useEffect(() => {
    if (!isToday || !sound) return undefined;
    const id = setInterval(() => { const d0 = new Date(), nm = d0.getHours() * 60 + d0.getMinutes();
      chimeRows.current.forEach((x) => { if (x.done || Math.round(x.t) !== nm || chimed.current[shownIso + x.id]) return;
        chimed.current[shownIso + x.id] = 1; beep(660, 200); setTimeout(() => beep(880, 350), 220); buzz([120, 60, 120]); }); }, 20000);
    return () => clearInterval(id);
  }, [isToday, sound, beep, shownIso]);
  /* Every day opens on HOME: the week, the morning's colour, what's up
     next and the day in four tiles (brief 60). One tap opens the session
     screen, one thing at a time; the app keeps which of the two today was
     left on. */
  const whole = !focus, setWhole = (v) => {
    if (!v && whole) pageY.current[page || ""] = scrollY();
    if (v && !whole) restoreY.current = pageY.current[page || ""] || 0;
    setFocus(!v); };
  /* where a card puts its LOG SET button: the bar under the thumb */
  const [slot, setSlot] = useState(null);
  /* a row's own button (START, THE STANDARDS) is the one to press until it has been */
  const [toolRan, setToolRan] = useState({});
  /* a row picked from the whole day: shown as the card even when ticked */
  const [pick, setPick] = useState(null);
  /* (brief 89) the workout summary open, and END WORKOUT asking first when exercises are left */
  const [sumOpen, setSumOpen] = useState(false);
  const [endAsk, setEndAsk] = useState(false);

  const effReady = sparPrev && !swapped ? "R" : ready;
  const rx = easyDayRx(rxFor(week, day), day, effReady);
  const own = sessFor(day, rx) || S[day] || S.mon;
  const srcDay = MODE.camp ? day : swapped ? "light" : day;
  const dk = dayKey(macro, week, day), dl = done[dk] || [];
  const yellow = effReady === "Y";
  const tops = topsOn(log, dk);
  const calcFor = (r, rx1) => (mk, pctv) => { const m = tops[mk] || num(maxes[mk]); if (!m || pctv == null) return null; const adj = (r === "Y" ? 0.93 : 1) * (rx1.comeback ? 0.9 : 1);
    const lo = Array.isArray(pctv) ? pctv[0] : pctv, hi = Array.isArray(pctv) ? pctv[1] : pctv;
    const a = r25(m * lo / 100 * adj), z = r25(m * hi / 100 * adj); return a === z ? [a] : [a, z]; };
  const calc = calcFor(effReady, rx);
  const markL = (L, val) => { const cur = done[dk] || []; const has = cur.indexOf(L) >= 0; if (!!val === has) return;
    const n = Object.assign({}, done); n[dk] = val ? cur.concat([L]) : cur.filter((x) => x !== L); setDone(n); };
  const ok = (k) => !!(imRec.ticks && imRec.ticks[k]);

  const rw = rangeWeek;

  /* every row: { id, n, s, lib | desc, input, tool, runner, gym } */
  const im = (id, colour, n, s, mins, tick, extra) =>
    Object.assign({ id, colour, n, s, mins, done: ok(tick), mark: (val) => setTick(tick, val) }, extra || {});
  const fromLib = (name) => ({ lib: libFor(name) });

  const clock = dayClock(week, day, log, dk, st);
  const { noSess, startStr, isFlexible, S: startMin, lights } = clock;
  const startKey = dk + "-start";
  const fd = fday || {};
  const fticks = fd.f || {}, fchecks = fd.c || {};
  /* the sauna, twice a week at most, everywhere: a week the program puts
     it in twice has no room for a weekend one of your own */
  const weekProgSauna = (MODE.prep || MODE.camp) && saunaDays(rx).length > 0;
  const progSauna = weekProgSauna && saunaDays(rx).indexOf(day) >= 0;
  const weekendDay = day === "sat" || day === "sun";
  const sauna = progSauna || (weekendDay && !!fd.sauna && !weekProgSauna);
  const ftick = (id, val) => setFday({ f: Object.assign({}, fticks, { [id]: !!val }) });
  /* a routine remembers its card for the day: leaving and coming back
     returns to it */
  const rtKey = (id) => dk + "-rt-" + id;
  const routine = (cards) => ({ runner: cards });

  /* ---------------- MORNING ---------------- */
  /* (brief 60) the row says the numbers once they're in */
  /* (brief 89) the morning's two numbers, said: the heart rate against its
     normal, and the HRV against its seven-day average — with what explains
     a low one, and the one question when nothing does */
  const hrvSaid = hrvNote(mFlag, { trained: !!trainedPrev, why: (morning[shownIso] || {}).hrvWhy || "" });
  const morningFields=recoveryFields(MORNING_FIELDS,st);
  /* the row reads the values saved for this exact date and says where they came from: Recorded (a reviewed sensor
     reading), Manual (typed) or Skipped (ticked with nothing saved). A saved value marks the row done. The label is
     on the to-do row only: it is never read by the readiness check. */
  const mRowState = morningRowState(morning[shownIso] || {}, morningFields, ok("mnum"), shownIso);
  const mNumbers = im("m-numbers", C.cobalt, noWearable(st) ? "Resting pulse (optional)" : "Resting heart rate and HRV",
    morningRowValues(morning[shownIso] || {}, morningFields, shownIso), 1, "mnum",
    { input: () => { const rec = morning[shownIso] || {};
        /* a number changed after the check was answered: the check, and the day's colour, follow it */
        const put = (f, val) => { const nr = manualMorningField(rec,f,val), nm = Object.assign({}, morning, { [shownIso]: nr });
          setMorning(nm);
          if ((checkStored || []).some((x) => x === "y" || x === "n")) setCheckA(checkStored, morningFlag(nr, nm, st, shownIso)); };
        const said = (testid, c, line, why) => (
          <div data-testid={testid} style={{ background: C.ink, border: "1px solid " + c, borderRadius: 10, padding: "10px 12px", marginTop: 12 }}>
            <div style={Object.assign({}, mno, { fontSize: T3, fontWeight: 700, color: c, lineHeight: 1.45 })}>{line}</div>
            {why ? <div data-testid={testid + "-why"} style={Object.assign({}, bdy, { fontSize: T3, color: C.chalk, lineHeight: 1.45, marginTop: 6 })}>{why}</div> : null}
          </div>);
        const hrOver = q1 ? q1.a === "y" : false;
        return (
          <div>
            {measurementMode(st) && !(isToday&&!noWearable(st)&&nativeSensorsAvailable()) ? <Note>{noWearable(st) ? "Optional: when rested, count your pulse for a full minute and enter the actual count in bpm. Leave blank if you did not measure it; the daily questions still work." : "Only enter readings you actually measured. If no numbers are available, leave them blank and answer the daily check."}</Note> : null}
            {morningFields.map((f) => <fieldset key={f.id} disabled={hasSensorMorningField(rec,f.id)} style={{border:0,padding:0,margin:0,minWidth:0}}><Input label={f.n.toUpperCase() + " (" + f.u.toUpperCase() + ")"} v={rec[f.id]} on={(val) => put(f.id, val)} /></fieldset>)}
            <SavedMorningMeasurement record={rec} day={shownIso} onClear={()=>setMorning({...morning,[shownIso]:clearMorningSensorFields(rec)})}/>
            {isToday&&!noWearable(st)?<NativeMorningCheck key={shownIso} day={shownIso} record={rec} equipmentMode={measurementMode(st)} onConfirm={next=>setMorning({...morning,[shownIso]:next})}/>:null}
            {q1 ? said("rhr-said", hrOver ? C.warn : C.ash, q1.said.toUpperCase(),
              hrOver ? "Five or more over: a yellow on its own, and a YES to the check's first question." : "") : null}
            {hrvSaid ? said("hrv-said", hrvSaid.level === "low" ? C.warn : C.ash, hrvSaid.line.toUpperCase(), hrvSaid.why) : null}
            {hrvSaid && hrvSaid.ask ? (
              <div data-testid="hrv-ask" style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 0 2px" }}>
                <span style={Object.assign({}, bdy, { flex: 1, minWidth: 0, fontSize: T3, fontWeight: 600, color: C.chalk, lineHeight: 1.35 })}>{HRV_ASK}</span>
                <span style={{ width: 150, flexShrink: 0 }}>
                  <Seg opts={[["y", "YES", C.oxide], ["n", "NO", C.moss]]} val={rec.hrvWhy || ""} on={(val) => { setMorning(Object.assign({}, morning, { [shownIso]: Object.assign({}, rec, { hrvWhy: rec.hrvWhy === val ? "" : val }) })); buzz(15); }} />
                </span>
              </div>) : null}
          </div>); } });
  mNumbers.done = mNumbers.done || mRowState.saved; mNumbers.state = mRowState.line;
  /* the morning five: one card, five rows to tick, no clocks */
  const m5Key = dk + "-m5", m5Ticks = (log[m5Key] || {}).t || {};
  const mFive = im("m-five", C.moss, "The morning five", "5 rows · tick each as you finish it", 5, "morning5",
    { desc: MORNING_FIVE.words,
      input: () => <Checklist rows={MORNING_FIVE.rows.map((r) => ({ n: r.n, text: r.text }))} ticks={m5Ticks}
        onTick={(i) => { const n = Object.assign({}, log); n[m5Key] = { t: Object.assign({}, m5Ticks, { [i]: !m5Ticks[i] }) }; setLog(n); buzz(20); }} /> });
  /* THE CHECK: five taps, and it can't be ticked without them — the row is
     done when every question is answered, and NEXT waits for that. Ill is
     no training today. */
  const ill = isIll(checkA);
  const checkIsDone = checkDone(checkA);
  /* today's check still to answer — a day's colour set without the taps (an older day's) counts as answered */
  const checkLegacy = !!readyStored && !(checkStored || []).some((x) => x === "y" || x === "n");
  const checkOpen = isToday && !checkIsDone && !checkLegacy;
  const mCheck = Object.assign(im("m-check", C.cobalt, "The check", "5 yes / no", 1, "check",
    { input: (compact=false) => (
        <div>
          {measurementMode(st) && !q1 ? <Note>Question-based readiness today. No resting heart-rate comparison is available; this is not a measurement.</Note> : null}
          <CheckTaps compact={compact} qs={measurementQuestions(CHECK_ALL,st,q1)} answers={checkA} setAnswers={(a) => setCheckA(a)} result={compact && !checkIsDone && !ill ? "" : readNow.level} auto={q1 ? { 0: q1 } : null}
            line={ill ? ILL_LINE : (MODE.spp ? SPP_READY_LINE : READY_LINE)[readNow.level]} notes={ill ? [ILL_TODAY, ILL_BACK] : rx.backInOff ? [BACK_IN_EASY] : null} />
          {illHint(readNow.over) && !ill ? <div data-testid="ill-hint" style={Object.assign({}, bdy, { fontSize: T3, color: C.warn, lineHeight: 1.45, marginTop: 10 })}>{illHint(readNow.over)}</div> : null}
          {!checkIsDone ? <div data-testid="check-need" style={Object.assign({}, mno, { fontSize: T3, color: C.ash, lineHeight: 1.45, marginTop: 10 })}>{compact?"":"Answer all five. The session's loads come off these answers."}</div> : null}
        </div>) }), { done: checkIsDone || checkLegacy, mark: () => {}, need: isToday });
  /* MAKING WEIGHT: the scales start the morning, while the plan is on —
     and from the day the limit goes in, so the line's start has its
     seven-morning average */
  const wd = wt ? wt.day(shownIso) : null;
  const wPre = !wd && !!wt && !!wt.start && !!wt.setAt && shownIso >= wt.setAt && shownIso < wt.start;
  /* THE SCALES, EVERY MORNING, IN EVERY PROGRAMME (brief 39): with no
     weight plan running the row is still the morning's first — the
     food's Sunday check reads these numbers, and the line says which way
     the week has gone */
  const plainScales = () => im("m-scales", C.brass, "Every morning — the scales", "kg to 0.1 · before you eat or drink", 1, "scales",
    { desc: SCALES_EVERY_TEXT,
      input: () => { const kg = (morning[shownIso] || {}).kg;
        const ws = morningKgs(morning);
        return (
          <div style={{ marginTop: 14 }}>
            <label style={{ display: "block" }}>
              <span style={Object.assign({}, mno, { display: "block", fontSize: T3, color: C.ash, marginBottom: 4 })}>THIS MORNING (KG)</span>
              <input data-testid="scales-input" aria-label="This morning's weight in kg" value={kg == null ? "" : kg} inputMode="decimal" placeholder="—"
                onChange={(e) => setMorning(Object.assign({}, morning, { [shownIso]: Object.assign({}, morning[shownIso] || {}, { kg: e.target.value }) }))}
                style={Object.assign({}, mno, { width: "100%", background: C.ink, border: "1.5px solid " + C.brass, borderRadius: 14, color: C.chalk, fontSize: 44, fontWeight: 700, textAlign: "center", padding: "10px 8px", minHeight: 84 })} />
            </label>
            <div data-testid="scales-line" style={Object.assign({}, mno, { fontSize: T3, color: C.ash, marginTop: 10, lineHeight: 1.45 })}>{weightTrend(ws, shownIso).line}</div>
          </div>); } });
  const mScales = !(wd || wPre) ? plainScales() : im("m-scales", C.brass, "Every morning — the scales", "kg to 0.1 · before you eat or drink", 1, "scales",
    { desc: (wd && wd.kind === "fight" && wd.cfg.weighIn === "day" ? ["Fight morning: nothing before the scales. Nothing to eat until you've weighed in; sip water."] : [])
        .concat(wd && wd.kind === "weighin" ? ["Weigh-in day: wake, toilet, scales. The app checks the number against your weigh-in morning aim."] : [])
        .concat(wPre ? ["The weight plan starts with the camp, on " + fmtDate(addDays(wt.start, 1)) + ". Until then the food runs as printed; the scales are here so the line has your average on the day it's drawn."] : []).concat(SCALES_TEXT),
      input: () => { const kg = (morning[shownIso] || {}).kg;
        return (
          <div style={{ marginTop: 14 }}>
            <label style={{ display: "block" }}>
              <span style={Object.assign({}, mno, { display: "block", fontSize: T3, color: C.ash, marginBottom: 4 })}>THIS MORNING (KG)</span>
              <input data-testid="scales-input" aria-label="This morning's weight in kg" value={kg == null ? "" : kg} inputMode="decimal" placeholder="—"
                onChange={(e) => wt.put(shownIso, { kg: e.target.value })}
                style={Object.assign({}, mno, { width: "100%", background: C.ink, border: "1.5px solid " + C.brass, borderRadius: 14, color: C.chalk, fontSize: 44, fontWeight: 700, textAlign: "center", padding: "10px 8px", minHeight: 84 })} />
            </label>
            {wd ? <ScalesLine avg={wt.avg(shownIso)} aim={wd.aim} wd={wd} kg={kg} />
              : <div data-testid="scales-line" style={Object.assign({}, mno, { fontSize: T3, color: C.ash, marginTop: 10, lineHeight: 1.45 })}>
                  SEVEN-MORNING AVERAGE <span style={{ color: C.chalk, fontWeight: 700 }}>{wt.avg(shownIso) == null ? "— (3 mornings)" : (Math.round(wt.avg(shownIso) * 10) / 10).toFixed(1)}</span> · THE PLAN STARTS <span style={{ color: C.brass, fontWeight: 700 }}>{fmtDate(addDays(wt.start, 1)).toUpperCase()}</span>
                </div>}
          </div>); } });

  /* ---------------- THE HEAD CHECK ----------------
     The morning after a fight, the first row of the day. Asked every
     morning until it's answered; YES holds the transition until a doctor
     has cleared you, NO starts it. */
  const headItem = (() => {
    if (!SEASON.s || !setHead) return null;
    const fights = SEASON.s.rows.filter((r) => r.program === "camp" && r.id === "FW").map((r) => r.camp.fight)
      .filter((f, i, a) => a.indexOf(f) === i && addDays(f, 1) <= shownIso).sort();
    const f = fights[fights.length - 1]; if (!f) return null;
    const a = (st.head || {})[f] || null;
    const open = !a || (a.a === "yes" && !a.cleared);
    if (shownIso !== addDays(f, 1) && !open) return null;
    const ans = (rec) => { setHead(f, rec); buzz(30); };
    return { id: "m-head", colour: C.oxide, n: "The head check", s: HEAD_Q, mins: 1, done: !open, mark: () => {},
      desc: [HEAD_SYMPTOMS, HEAD_WHY],
      input: () => (
        <div data-testid="head-check">
          {a && a.a === "yes" ? (
            <div style={{ marginTop: 14 }}>
              <div data-testid="head-doctor" style={Object.assign({}, bdy, { fontSize: T3, fontWeight: 700, color: C.chalk, lineHeight: 1.5 })}>{HEAD_DOCTOR}</div>
              <div data-testid="head-ae" style={Object.assign({}, bdy, { fontSize: T3, fontWeight: 700, color: C.oxide, lineHeight: 1.5, marginTop: 10 })}>{HEAD_AE}</div>
              {a.cleared ? <div style={Object.assign({}, mno, { fontSize: T3, color: C.moss, marginTop: 12 })}>CLEARED {fmtDate(a.cleared).toUpperCase()} · THE TRANSITION STARTS</div>
                : <BigBtn on={() => ans(Object.assign({}, a, { cleared: shownIso }))} c={C.moss} s={{ marginTop: 14 }}>{HEAD_CLEARED.toUpperCase()}</BigBtn>}
            </div>) : (
            <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
              <BigBtn on={() => ans({ a: "yes", at: shownIso })} c={C.oxide} fill={false} s={{ flex: 1 }}>YES</BigBtn>
              <BigBtn on={() => ans({ a: "no", at: shownIso })} c={C.moss} fill={!!a && a.a === "no"} s={{ flex: 1 }}>NO</BigBtn>
            </div>)}
          {a && a.a === "no" ? <div style={Object.assign({}, mno, { fontSize: T3, color: C.moss, marginTop: 10 })}>NO · THE TRANSITION STARTS</div> : null}
        </div>) };
  })();

  /* ---------------- THE GYM ----------------
     The session as cards, one per exercise. A card is done when ticked;
     a block is done when its cards are. */
  /* a red morning: the hard steps come off, and the pushes run at half
     effort, on their card's red twin */
  const cardsKey = dk + "-cards";
  const cardMap = (log[cardsKey] || {}).m || {};
  const sessItems = [];
  const weekly = [];
  let cards = [], cardState = "";
  const cardDone = (c) => (cardMap[c.key] === undefined ? dl.indexOf(c.L) >= 0 : !!cardMap[c.key]);
  /* a card put off to later in the day (the 4 × 4, on a Saturday) */
  const laterOn = (log[dk + "-later"] || {}).L || {};

  if (ill) {
    /* ILL on the morning check: no training today — one row that says so */
    sessItems.push({ id: "S:ill", colour: C.bad, n: "No training today", s: "Ill · rest, fluids and food", mins: 0,
      done: dl.indexOf("ILL") >= 0, mark: (val) => markL("ILL", val), desc: [ILL_TODAY, ILL_BACK] });
  } else if (MODE.camp && !sessFor(day, rx)) {
    const bl = campBlank(day, rx);
    sessItems.push({ id: "S:blank", colour: bl.c, n: bl.h, s: DSH[day] + (campLabel ? " " + campLabel(day) : ""), mins: 0,
      done: dl.indexOf("BLANK") >= 0, mark: (val) => markL("BLANK", val), desc: bl.l.map((x) => (typeof x === "string" ? x : x.n + (x.s ? " — " + x.s : ""))) });
  } else if (sleepDay(day, rx)) {
    sessItems.push({ id: "S:sleep", colour: C.moss, n: "Sleep", s: "No alarm", mins: 0,
      done: dl.indexOf("SLEEP") >= 0, mark: (val) => markL("SLEEP", val) });
  } else if (!MODE.camp && day === "sat" && rx.test) {
    /* the Fighter's test day: each test its own card */
    const tkey = (id) => "m" + macro + "w16-test-" + id;
    const tg = (id) => (log[tkey(id)] || {}).w || "";
    const tput = (id, val) => { const n = Object.assign({}, log); n[tkey(id)] = Object.assign({}, n[tkey(id)], { w: val }); setLog(n); };
    const tmap = (log[cardsKey] || {}).m || {};
    const tmark = (k, val) => { const n = Object.assign({}, log); n[cardsKey] = { m: Object.assign({}, tmap, { [k]: !!val }) }; setLog(n); };
    TESTS.filter((x) => !x.sun).forEach((t) => {
      sessItems.push({ id: "T:" + t.id, colour: C.cobalt, n: t.n, s: t.d, mins: 8, lib: /top triple/i.test(t.n) ? topLib(t.n) : libFor(t.n), done: !!tmap[t.id], mark: (val) => tmark(t.id, val),
        input: () => (
          <div>
            <Input label={"RESULT (" + t.u.toUpperCase() + ")"} v={tg(t.id)} on={(val) => tput(t.id, val)} />
            {t.max && num(tg(t.id)) ? <BigBtn on={() => onSetMax(t.max, t.est ? r25(num(tg(t.id)) * t.est) : num(tg(t.id)), "test day · M" + macro)} c={C.accent} fill s={{ marginTop: 10 }}>{t.est ? "SAVE AS WORKING MAX" : "SAVE AS MAX"} · {t.est ? r25(num(tg(t.id)) * t.est) : num(tg(t.id))} KG</BigBtn> : null}
          </div>) });
    });
    const tape0 = (log[tkey("tape")] || {}).v || {};
    sessItems.push({ id: "T:tape", colour: C.cobalt, n: "Tape and bodyweight", s: "bodyweight · arm · shoulders · waist", mins: 5, lib: libFor("tape"), done: !!tmap.tape,
      mark: (val) => { tmark("tape", val); if (val && num(tape0.bw)) addBody(Object.assign({}, tape0)); },
      input: () => (
        <div>
          {[["bw", "BODYWEIGHT (KG)"], ["arm", "ARM (CM)"], ["sh", "SHOULDERS (CM)"], ["wa", "WAIST (CM)"]].map((k) => (
            <Input key={k[0]} label={k[1]} v={tape0[k[0]]} on={(val) => { const n = Object.assign({}, log); n[tkey("tape")] = { v: Object.assign({}, tape0, { [k[0]]: val }) }; setLog(n); }} />))}
        </div>) });
  } else {
    /* the day's cards, with what's already been done left as it was done */
    const made = cardsForDay({ week, day, src: srcDay, ready: effReady, log, dk, dl, opts: (r, rx1) => ({ calc: calcFor(r, rx1), calis, taper, jointFlag: jointFlagFor(log, macro, week), bw, ballisticHistory: isToday ? (id) => latestBallisticHistory(log, id, shownIso, keyDate) : null }) });
    cards = made.cards; cardState = made.state;
    /* the answer a card was ticked under is kept beside its tick, so a colour that changes later never rewrites it */
    const tickAt = (c, val) => { const at = Object.assign({}, (log[cardsKey] || {}).at); if (val) at[c.key] = made.state; else delete at[c.key]; return rx.guardOn && Object.keys(at).length ? { at } : {}; };
    const markCard = (c, val) => {
      const sibs = cards.filter((x) => x.L === c.L);
      const m = Object.assign({}, cardMap);
      sibs.forEach((x) => { m[x.key] = x.key === c.key ? !!val : cardDone(x); });
      const n = Object.assign({}, log); n[cardsKey] = Object.assign({ m }, tickAt(c, val)); setLog(n);
      markL(c.L, sibs.every((x) => m[x.key]));
    };
    /* hurts more than 3 out of 10: the exercise stops for today — and, when it's the Achilles, the knee or the hamstring, so does
       every jump and sprint still to come, until it's better */
    const painStop = (c, area) => {
      const sibs = cards.filter((x) => x.L === c.L);
      const m = Object.assign({}, cardMap);
      sibs.forEach((x) => { m[x.key] = x.key === c.key ? true : cardDone(x); });
      const n = Object.assign({}, log); n[cardsKey] = Object.assign({ m }, tickAt(c, true)); n[dk + "-pain_" + c.key] = { stop: 1 };
      if (area) n[SORE_KEY] = soreSet(log, area, shownIso);
      setLog(n);
      markL(c.L, sibs.every((x) => m[x.key]));
    };
    cards.forEach((c) => {
      const opt = !!v(c.b && c.b.opt, rxOfCard(c, rx)), later = !!(laterOn[c.L] && c.b && v(c.b.later, rxOfCard(c, rx)));
      const it = { id: "G:" + c.key, colour: own.ac, n: c.n, s: c.stopped ? "Off for the rest of today" : (opt ? "Optional · " : "") + c.pres, mins: c.stopped ? 0 : c.min1 || 0, tr: c.stopped ? 0 : c.tr1 || 0, gym: c, opt, later, done: cardDone(c) || !!c.stopped, mark: (val) => markCard(c, val), L: c.L, painStop: (area) => painStop(c, area) };
      if (c.kind === "review" && day === "sun") { it.lib = null; it.mins = 0; weekly.push(it); return; }
      sessItems.push(it);
    });
  }
  /* every card of a block ticked, and the block not: the ones that were left have come off. The block is done */
  const settled = isToday && rx.guardOn ? cards.map((c) => c.L).filter((L, i, a) => a.indexOf(L) === i && dl.indexOf(L) < 0 && cards.filter((c) => c.L === L).every(cardDone)).join(",") : "";
  useEffect(() => { if (settled) { const n = Object.assign({}, done); n[dk] = (done[dk] || []).concat(settled.split(",").filter((L) => (done[dk] || []).indexOf(L) < 0)); setDone(n); } }, [settled, dk]);

  /* Sunday's week: the tests */
  if (day === "sun") {
    /* OPTIMAL FIGHTER · MOVE: its fifteen standards take the range tests' place */
    if (rx.mw && isMoveTestWeek(rx.mw)) {
      weekly.push(im("S:movetests", C.violet, "The fifteen standards", "measured · about 12 min", 12, "movetests",
        { lib: libFor("the fifteen standards"), tool: { label: "▶ THE STANDARDS", run: () => openTool({ kind: "movetests" }) } }));
    }
    const rangeTestDay = rx.mw ? false : MODE.camp ? !!(rx.dl || (rx.tests && rx.tests.tue === "retest9")) : MODE.prep ? !!prepRx(rx.doc || week).tests : isTestWeek(rw);
    if (rangeTestDay) {
      const k = "rangetests";
      weekly.push(im("S:rangetests", C.oxide, MODE.prep ? "The range and flexibility tests" : "The four range tests", "measured", 10, k,
        { lib: [].concat(libFor("the four range tests") || [], MODE.prep ? (libFor("the three flexibility tests") || []) : []),
          tool: { label: "▶ THE TESTS", run: () => openTool({ kind: "rangetests" }) } }));
    }
  }
  if (photoPrompt) {
    const pd = photoPrompt.done || !!fticks["x-photos"];
    weekly.push({ id: "wk-photos", colour: C.cobalt, n: "The photos", s: "front · side · back", mins: 0, lib: libFor("photos"),
      done: pd, mark: (val) => ftick("x-photos", val), tool: { label: "▶ TAKE THE PHOTOS", run: photoPrompt.open } });
  }

  const planLen = sessItems.reduce((a, x) => a + (x.later ? 0 : (x.mins || 0) + (x.tr || 0)), 0);
  const setLen = num((st.len || {})[day]);
  const len = noSess ? 0 : (setLen != null && setLen > 0 ? setLen : planLen);
  const squeeze = len && planLen > len ? len / planLen : 1;

  /* ---------------- THE FOOD AND THE WATER ---------------- */
  const plan = fuelPlan({ day, phase: fuelPhase, start: startMin, len, session: !noSess, collagenDays: collagenDaysFor(MODE.spp, sysOn(rx)),
    breaks: st.breaks || DEFAULT_BREAKS(), lights, sauna, boxing: boxingTonight(fd, st, day), menu: menu || {},
    fight: fightDayOf(rx, day), weighIn: rx.weighIn || "before", march: parseISO(shownIso).getMonth() === 2, w: wt ? wt.fuel(shownIso) : null });
  const wake = plan.wake;
  mNumbers.t = wake; mFive.t = wake + 4; mCheck.t = wake + 9;
  /* brief 34: the food is a budget on FOOD · TODAY, not rows at set times.
     The set plan's rows stay only on making weight's light days, the
     weigh-in day and fight day, where the timing is the point. On every
     other day a meal row's drink keeps its own row at the same time. */
  const wfd = wt ? wt.fuel(shownIso) : null;
  const setPlanDay = !!fightDayOf(rx, day) || !!(wfd && wfd.kind !== "step");
  const fuelItems = [];
  const sayMl = (ml) => (ml >= 1000 ? (ml / 1000).toFixed(ml % 1000 ? 2 : 0).replace(/0$/, "") + " litre" : ml + " ml");
  plan.rows.forEach((r) => {
    const on = !!fticks[r.id];
    if (r.kind === "feed" && !setPlanDay) {
      if (!r.ml && !r.cre) return;
      fuelItems.push({ id: r.id, colour: C.cobalt, n: r.ml ? sayMl(r.ml) + " water" + (r.cre ? ", the creatine in it" : "") : "Creatine 5 g, in water", t: r.t, fuel: r,
        s: r.cre ? "creatine 5 g" : "", desc: r.cre ? ["The day's creatine goes in this one."] : undefined,
        done: on, mark: (val) => ftick(r.id, val) });
      return;
    }
    if (r.kind === "feed") {
      const b = r.blk;
      const lead = r.slot === "lunch" ? (r.id === "f-lunch" ? (plan.work ? "Mid-morning — " : "First feed — ") : (plan.work ? "Lunch — " : "Second feed — ")) : "";
      fuelItems.push({ id: r.id, colour: r.crit ? C.warn : C.brass, n: lead + b.n, t: r.t, fuel: r,
        s: b.kcal + " kcal" + (r.ml ? " · + " + sayMl(r.ml) + " water" : "") + (r.cre ? " · creatine 5 g" : ""),
        desc: b.i.map((x) => x[0] + " — " + x[1]),
        done: on, mark: (val) => ftick(r.id, val) });
    } else {
      const cur = fchecks[r.check];
      const wrec = (morning[shownIso] || {});
      fuelItems.push({ id: r.id, colour: r.weighin ? C.oxide : C.cobalt, n: r.n, t: r.t, fuel: r, anchor: r.anchor,
        s: [r.ml ? sayMl(r.ml) : "", r.sachet ? SACHET + " " + r.sachet : "", r.cre ? "creatine 5 g" : ""].filter(Boolean).join(" · "),
        desc: r.weighin ? [r.note, REWEIGH_TEXT] : r.note ? [r.note] : undefined,
        done: on, mark: (val) => ftick(r.id, val),
        input: r.weighin && wt ? () => (
          <div>
            <Input label="WEIGH-IN TIME" v={wrec.weighAt} on={(val) => wt.put(shownIso, { weighAt: val })} ph={hhmm(r.t)} type="text" />
            <Input label="THE OFFICIAL SCALES (KG)" v={wrec.official} on={(val) => wt.put(shownIso, { official: val })} />
          </div>) : r.check ? () => (
          <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
            {["pale", "dark"].map((k) => <BigBtn key={k} on={() => setFday({ c: Object.assign({}, fchecks, { [r.check]: cur === k ? null : k }) })} c={k === "dark" ? C.oxide : C.moss} fill={cur === k} s={{ flex: 1 }}>{k === "pale" ? "PALE STRAW" : "DARK"}</BigBtn>)}
          </div>) : null });
    }
  });
  const feedAt = (pred) => fuelItems.find((x) => x.fuel.kind === "feed" && pred(x.fuel));
  chimeRows.current = fuelItems;

  let tt = startMin;
  /* a block with its own clock time — the camp's morning primer, hours
     before the fight — keeps it; the rest run on from the session's start */
  const ownT = {};
  sessItems.forEach((x) => {
    if (x.later) return;
    const at = x.gym && x.gym.b && x.gym.b.at != null ? x.gym.b.at : null;
    if (at != null && !noSess) { x.t = ownT[x.L] == null ? at : ownT[x.L]; ownT[x.L] = x.t + (x.mins || 0); return; }
    x.t = noSess ? startMin + 10 : tt; tt += ((x.mins || 0) + (x.tr || 0)) * squeeze; });
  const sessEnd = tt;
  /* put off to later today: about four hours after the session */
  sessItems.forEach((x) => { if (x.later) x.t = sessEnd + LATER_GAP; });

  /* ---------------- EVENING ----------------
     RANGE, the skill block and the movement session run one move per
     card, each hold timed, each move coming up by itself. */
  const ev = [];
  /* Strength, Power and Physique's easy hour is Saturday evening's, from
     the engine base's first week; before it, its easy work was the two
     nasal runs */
  const sppEH = MODE.spp ? sppEasyHour(rx, boxNights) : 0;
  const weekend = MODE.spp ? (day === "sat" && sppEH > 0) : MODE.camp ? (day === "sun" && !!rx.sim) : (day === "sat" || day === "sun");
  const saunaWater = (a) => fuelItems.find((x) => x.anchor === a);
  /* the sauna and its two water rows: in PREP and CAMP straight after the
     easy session or the easy hour, never before them; the classic
     Fighter's own weekend sauna keeps its place at the top of the evening */
  const saunaRows = () => {
    const out = [];
    if (progSauna) {
      if (saunaWater("sauna-before")) out.push(saunaWater("sauna-before"));
      out.push(im("ev-sauna", C.oxide, "Sauna", "15–20 min · twice this week, never more", 20, "sauna", fromLib("sauna")));
      if (saunaWater("sauna-after")) out.push(saunaWater("sauna-after"));
    } else if (sauna) {
      const a = saunaWater("sauna-before"), b = saunaWater("sauna-after");
      if (a) { a.mins = 20; out.push(a); } if (b) out.push(b);
    }
    return out;
  };
  const o8Evening = MODE.prep || MODE.camp || MODE.spp;
  if (!o8Evening) saunaRows().forEach((x) => ev.push(x));
  if (o8Evening && rx.thirty && day === "thu") {
    const em = rx.wedEasy || 30;
    ev.push(im("ev-thirty", C.moss, em === 30 ? "The easy thirty" : "The Thursday easy session", em + " min · nose only" + (em === 40 ? " · engine-first" : ""), em, "thirty",
      Object.assign(fromLib("thursday easy thirty"), { easy: 1, tool: { label: "▶ START · " + em + " MIN", run: () => startZ({ kind: "z2", opt: { min: em, label: "EASY — NOSE ONLY" }, title: em === 30 ? "THE EASY THIRTY" : "THE EASY " + em }) } })));
  }
  /* a week the head check holds: nothing before a doctor clears you (brief 48) */
  if (weekend && !rx.hold) {
    const EH = MODE.camp ? CAMP_EASY_HOUR : EASY_HOUR;
    const ek = "m" + macro + "w" + week + "-easyhour", evl = log[ek] || {};
    const ehDone = { done: !!evl.ok, mark: (val) => { const n = Object.assign({}, log); n[ek] = Object.assign({}, evl, { ok: !!val, d: val ? day : null }); setLog(n); ftick("w-easy", val); },
      input: () => noWearable(st) ? <SessionEffort value={evl.effort} onChange={(effort)=>{const n=Object.assign({},log);n[ek]=Object.assign({},log[ek],{effort});setLog(n);}}/> : <Input label="AVERAGE HEART RATE" v={evl.hr} on={(val) => { const n = Object.assign({}, log); n[ek] = Object.assign({}, log[ek], { hr: val }); setLog(n); }} /> };
    if (MODE.spp) ev.push(Object.assign({ id: "ev-easy", colour: C.moss, n: "The easy hour", s: sppEH + " min on the bike · nose only · + " + EASY_WATER + " ml water", mins: sppEH,
      lib: libFor("the saturday easy hour"), easy: o8Zone,
      tool: { label: "▶ START · " + sppEH + " MIN", run: () => startZ({ kind: "z2", opt: { min: sppEH, label: "EASY — NOSE ONLY · 65–75% OF PEAK" }, title: "THE EASY HOUR" }) } }, ehDone));
    else ev.push(Object.assign({ id: "ev-easy", colour: C.moss, n: "The easy hour", s: titleCase(EH.tag.split(" · ")[0]) + (rx.twoThirds && rx.easyHour ? " · " + rx.easyHour.join("–") + " min" : "") + " · + " + EASY_WATER + " ml water", mins: rx.twoThirds && rx.easyHour ? rx.easyHour[1] : 40, lib: libFor("easy hour"), easy: o8Zone }, ehDone));
  }
  if (o8Evening) saunaRows().forEach((x) => ev.push(x));
  if (!rx.mw && ((MODE.prep && moveTonight(rx, day)) || (MODE.camp && !rx.fightWeek && (day === "sat" || (day === "wed" && rx.move))))) {
    ev.push(im("ev-move", C.violet, "The movement session", ROUTINE_MINS.move + " min", ROUTINE_MINS.move, "move", routine(MOVE_CARDS)));
  }
  /* OPTIMAL FIGHTER · MOVE: Session A on Wednesday evening, Session B on
     Sunday's, RANGE FOR MOVE the other five — THE KEEP once the last
     standards met every range target */
  /* in every program and every week but the camp's final week, the week
     before a camp too; the transition's first three days, and every evening
     of a week the head check holds, are RANGE alone (brief 48): the
     stretches and walking, nothing else, until a doctor clears you */
  const fwk = MODE.camp && !!rx.fightWeek, trans3 = MODE.trans && rx.w === 1 && (day === "mon" || day === "tue" || day === "wed");
  const mvOn = !!rx.mw && !fwk;
  /* THE UPPER PUSHES: Tuesday and Thursday evenings before RANGE, and in
     Session B on Sunday, from the tendon work's week 1 until the tendon
     system's week 1, Monday 14 December, when the shoulder and forearm
     work moves to the gym with weights (tendons.js) — but for the week
     before a camp, whose own sessions run without it. The transition's
     were Monday's and Thursday's, at 7 out of 10, from its fourth day,
     until 13 December; from 14 December it has the home pushes, below
     (brief 48). The camp's final week has one, on its Tuesday, at half
     effort. */
  const upRed = effReady === "R";
  /* the week before a camp, from 14 December: Sunday's too, on their own
     card, because primal flow B has none inside it as Session B had */
  const prOn = mvOn && primalOn(rx);
  const upOn = !!rx.tw && (fwk ? day === "tue" : !mvOn ? false : MODE.trans ? !rx.hold && !sysOn(rx) && (day === "thu" || (day === "mon" && rx.w > 1)) : (!sysOn(rx) || !!rx.pre) && (day === "tue" || day === "thu" || (day === "sun" && prOn)));
  if (upOn) {
    ev.push(im("ev-upper", C.violet, "The upper pushes", ROUTINE_MINS.upper + " min · shoulders and wrists", ROUTINE_MINS.upper, "upper", routine(upperPushCards(rx.tw, upRed, { fw: fwk, trans: MODE.trans }))));
  }
  /* THE HOME PUSHES (tendons.js), from the tendon system's week 1: every
     area's third tendon session of the week, at home, on the evening
     between its two gym days — four of pushes, and the hip pair. In the
     transition (brief 48), from its fourth day, every area's pushes at
     home at 7 out of 10, the shoulder's in the upper pushes' old place;
     never in a week the head check holds. Not in the camp's final week
     or the week before a camp, which keep the pushes above. A red day at
     half effort; an area at 3 or more on Sunday's check at 7 out of 10;
     the hip pair by level. */
  const hpOn = mvOn && sysOn(rx) && !rx.pre && !rx.hold && !trans3;
  const mvLv = (log[LEVEL_KEY] || {}).lv || {};
  const mvStep = (id, by) => { const n = Object.assign({}, log); n[LEVEL_KEY] = stepWith(log[LEVEL_KEY], id, by, iso(new Date())); setLog(n); buzz(20); };
  const withLevels = (cards) => Object.assign(routine(cards), { input: () => <MoveLevels ids={cards.filter((c) => c.lv).map((c) => c.lv)} lv={mvLv} onStep={mvStep} /> });
  if (hpOn) homePushAreas(MODE.spp ? "spp" : MODE.camp ? "camp" : MODE.prep ? "prep" : MODE.trans ? "trans" : "", day, rx).forEach((area) => {
    const pm = ROUTINE_MINS.push[area];
    /* the hip pair at home goes by level, as the gym's cards do */
    if (area === "hip") { ev.push(im("ev-push-hip", C.violet, HOME_PUSH_NAMES.hip, pm + " min · the groin and the outer hip", pm, "push-hip", withLevels(homeHipCards(mvLv)))); return; }
    const eff = homePushEffort(rx, { red: upRed, trans: MODE.trans, gate: homePushGate(rx, area) });
    ev.push(im("ev-push-" + area, C.violet, HOME_PUSH_NAMES[area], pm + " min · " + eff, pm, "push-" + area, routine(homePushCards(area, eff))));
  });
  /* PRIMAL MOVEMENT (primal.js), from Monday 14 December: primal flow A
     in Session A's place and primal flow B in Session B's; on the other
     five evenings the primal practice, then RANGE re-aimed at the
     positions the primal moves use. The transition's first three days
     are RANGE alone, and so is every evening of a week the head check
     holds: no flow, no session, no practice (brief 48). */
  if (mvOn && !rx.hold && (day === "sun" || (day === "wed" && !trans3))) {
    const isA = day === "wed";
    if (prOn) {
      const mins = isA ? ROUTINE_MINS.flowA : ROUTINE_MINS.flowB;
      ev.push(im(isA ? "ev-flowa" : "ev-flowb", C.violet, isA ? "Primal flow A · the hips and the floor" : "Primal flow B · the shoulders and the spine", mins + " min", mins, isA ? "flowA" : "flowB",
        withLevels(primalCards(isA ? "A" : "B", rx.mw, mvLv))));
    } else {
      const cards = sessionCards(isA ? "A" : "B", rx.mw, mvLv, MODE.trans || (sysOn(rx) && !rx.pre) ? 0 : rx.tw, upRed);
      const mins = isA ? ROUTINE_MINS.sessA : rx.tw && !MODE.trans && (!sysOn(rx) || !!rx.pre) ? ROUTINE_MINS.sessBPush : ROUTINE_MINS.sessB;
      ev.push(im(isA ? "ev-sessa" : "ev-sessb", C.violet, isA ? "Session A · hips, lower back, balance" : "Session B · shoulders, mid-back, neck, wrists, ankles", mins + " min", mins, isA ? "moveA" : "moveB", withLevels(cards)));
    }
  } else {
    const mvKeep = mvOn && (() => { const k = lastMoveTest(seasonRow(macro, week)); return !!k && rangeStandardsMet((id) => moveVal(log, k, id), (log[END_KEY] || {}).ends); })();
    if (prOn && !trans3 && !rx.hold) ev.push(im("ev-primal", C.violet, "Primal practice", ROUTINE_MINS.primal + " min", ROUTINE_MINS.primal, "primal", withLevels(primalCards("practice", rx.mw, mvLv))));
    const RG = mvOn ? (mvKeep ? { n: "THE KEEP", cards: KEEP_CARDS, mins: ROUTINE_MINS.keep }
        : prOn ? { n: "RANGE", cards: primalCards("range", rx.mw, mvLv), mins: ROUTINE_MINS.primalRange, lv: 1 }
        : { n: "RANGE", cards: moveRangeCards(mvLv), mins: ROUTINE_MINS.moveRange })
      : rangeRoutine(rw, MODE.camp && !!rx.fightWeek);
    ev.push(im("ev-range", C.violet, RG.n, RG.mins + " min", RG.mins, "mobility", RG.lv ? withLevels(RG.cards) : routine(RG.cards)));
  }
  /* the skill block, Monday to Thursday: not on the transition's first
     three days or in a week the head check holds, which are RANGE alone —
     the handstand is upside down (brief 48) */
  if (DAYS.indexOf(day) <= 3 && !trans3 && !rx.hold) {
    const hs = curLevel(calis, "handstand");
    const o8 = MODE.prep || MODE.camp || MODE.spp;
    const sk = o8 ? skillCards(hs) : fighterSkillCards(hs, day === "tue" || day === "thu");
    const skMins = o8 ? ROUTINE_MINS.skill : SKILL_BLOCK.mins;
    ev.push(im("ev-skill", C.brass, "The skill block", skMins + " min", skMins, "skill", routine(sk)));
  }
  const dinner = feedAt((r) => r.slot === "dinner");
  const evEnd = Math.min(dinner ? dinner.t : tMin("18:30"), tMin("20:00"));
  /* ill: the evening's work comes off with the session */
  if (ill) ev.splice(0, ev.length);
  const evTotal = ev.reduce((a, x) => a + (x.mins || 0), 0);
  const floor = feedAt((r) => r.t === tMin("17:00")) || fuelItems.find((x) => x.t === tMin("17:00")) ? tMin("17:05") : tMin("16:05");
  let et = Math.max(floor, evEnd - evTotal);
  const evStart = et;
  ev.forEach((x) => { x.t = et; et += x.mins || 0; });

  const lightsItem = im("nt-lights", C.cobalt, "Lights out", lightsTarget(day).s, 0, "lights",
    { input: () => { const nextIso = addDays(shownIso, 1), rec = morning[shownIso] || {}, nx = morning[nextIso] || {};
        const put = (d, f, val) => setMorning(Object.assign({}, morning, { [d]: Object.assign({}, morning[d] || {}, { [f]: val }) }));
        return (
          <div>
            <Input label="LIGHTS OUT TONIGHT" v={nx.lights} on={(val) => put(nextIso, "lights", val)} ph="21:30" type="text" />
            <Input label="HOURS SLEPT LAST NIGHT" v={rec.sleep} on={(val) => put(shownIso, "sleep", val)} />
          </div>); } });
  lightsItem.t = lights;
  weekly.forEach((x) => { x.t = lights; });

  if (headItem) headItem.t = wake - 1;
  if (mScales) mScales.t = wake;
  /* OPTIMAL FIGHTER · MOVE: no morning five — the movement block does its job,
     and nothing bends the back to its end in the first hour up */
  const all = (headItem ? [headItem] : []).concat(mScales ? [mScales] : [], [mNumbers], fuelItems.filter((x) => x.id === "w-wake"), rx.mw ? [mCheck] : [mFive, mCheck],
    fuelItems.filter((x) => x.id !== "w-wake" && !x.anchor && x.id !== "w-sess" && x.t <= startMin),
    fuelItems.filter((x) => x.id === "w-sess"), sessItems,
    fuelItems.filter((x) => x.id !== "w-wake" && !x.anchor && x.id !== "w-sess" && x.t > startMin),
    ev, [lightsItem], weekly);
  all.forEach((x, i) => { x.k = i; });
  all.sort((a, b) => (a.t - b.t) || (a.k - b.k));
  const gymIds = {}; sessItems.forEach((x) => { gymIds[x.id] = 1; });
  const evIds = {}; ev.concat([lightsItem], weekly).forEach((x) => { evIds[x.id] = 1; });
  all.forEach((x, i) => { x.seq = i; x.clock = isFlexible&&gymIds[x.id]&&!(x.gym?.b?.at!=null)?"+"+Math.max(0,Math.round(x.t-startMin))+"m":hhmm(x.t);
    /* a gym block with its own clock time ahead of the session — the morning primer — sits in the morning */
    const early = !!(x.gym && x.gym.b && x.gym.b.at != null && x.t < startMin);
    x.chapter = x.later ? "EVENING" : fighterLook && (x.id.startsWith("m-") || early) ? "MORNING" : (gymIds[x.id] && !early) || x.id === "w-sess" ? "GYM" : evIds[x.id] || x.t >= evStart ? "EVENING"
      : x.t < startMin ? "MORNING" : !noSess && x.t <= sessEnd ? "GYM" : "THE DAY"; });

  /* ---------------- NOW ---------------- */
  /* only today remembers where it was; looking at another day never moves it */
  const curStored = isToday ? flowAt[dk] : null;
  /* (brief 62) THE PAGE A ROW IS ON — the food and the water on FOOD, the
     session on GYM, the evening's work on EVENING, the rest on MORNING —
     and the day's two runs: the food on its own, and everything else */
  const pageOf = (x) => (!x ? null : x.fuel ? "FOOD" : x.chapter === "GYM" ? "GYM" : x.chapter === "EVENING" ? "EVENING" : "MORNING");
  const food = (x) => !!(x && x.fuel);
  /* the place moves on through its own run: the food to the next food,
     anything else to the next thing that isn't food */
  const nextAfter = (i) => { const f = food(all[i]); const on = (x, j) => j !== i && !x.done && food(x) === f;
    return all.find((x, j) => j > i && on(x, j)) || all.find(on) || all.find((x, j) => j !== i && !x.done && !food(x)) || all.find((x, j) => j !== i && !x.done) || null; };
  /* NEXT and DONE keep to the page: the next row on it, after this one, not yet ticked */
  const nextOnPage = (i) => { const pg = pageOf(all[i]); return all.find((x, j) => j > i && !x.done && pageOf(x) === pg) || null; };
  /* (brief 57) the place holds: an item you went to that was already ticked
     (BACK, or picked from a list) stays the place through the whole day,
     another tab, and the app being closed. An item ticked while it was the
     place, by any other way, hands on to the next one not yet ticked after
     it, not back to the start of the day. */
  const curIdx = (() => {
    if (pick) { const i = all.findIndex((x) => x.id === pick); if (i >= 0) return i; }
    if (curStored) { const i = all.findIndex((x) => x.id === curStored); if (i >= 0) {
      if (!all[i].done || flowAt[dk + ":held"]) return i;
      const n = nextAfter(i); return n ? all.indexOf(n) : -1; } }
    /* (brief 62) the food is on its own page: the day's place is never a meal or a drink while there's anything else left */
    const first = all.findIndex((x) => !x.done && !food(x));
    return first >= 0 ? first : all.findIndex((x) => !x.done); })();
  const cur = curIdx >= 0 ? all[curIdx] : null;
  /* the morning after a fight, the head check is not left for HOME to offer: the day opens on its card */
  const headFirst = isToday && !!cur && cur.id === "m-head";
  useEffect(() => { if (headFirst && !focus) setFocus(true); }, [headFirst]);
  const go = (id) => { setPick(id); if (isToday) { const to = id ? all.find((x) => x.id === id) : null; setFlowAt(Object.assign({}, flowAt, { [dk]: id, [dk + ":held"]: !!(to && to.done) }, fighterLook && pageOf(to)==="GYM" ? {[dk+":gym"]:id,[dk+":gym-held"]:!!to.done} : {})); } };
  const nxt = cur ? nextOnPage(curIdx) : null;
  /* (brief 62) the page the card is on, opened at its top */
  const toPageOf = (x) => { toSession.current = false; if (toPage) { restoreY.current = pageY.current[pageOf(x)] || 0; toPage(pageOf(x)); } else setWhole(true); };
  /* onward from a card: the next row on its page — and after the page's
     last, the page itself, the day's place moving on to what's next */
  const onward = () => {
    if (toSession.current && cur && mCheck && cur.id === mCheck.id) { toSession.current = false; const s = sessList.find((x) => !x.done); if (s) { go(s.id); return; } }
    const n = nextOnPage(curIdx); if (n) { go(n.id); return; }
    const d = nextAfter(curIdx); go(d ? d.id : null); toPageOf(cur); };
  /* (brief 57) a gym card whose sets or rows aren't all logged is only looked past */
  const lookOnly = !!(cur && cur.gym && !cur.done && !cardLogged(cur.gym, rxOfCard(cur.gym, rx), log, dk));
  const finish = () => { if (!cur) return;
    /* the check can't be passed without its answers */
    if (cur.need && !cur.done) { buzz([40, 60, 40]); return; }
    if (lookOnly) { onward(); buzz(30); return; }
    /* the app sets the working max off a logged top triple */
    if (cur.gym && cur.gym.kind === "top") { const e = log[dk + "-" + cur.gym.item.id] || {}, mk = cur.gym.item.mk, est = num(e.est);
      if (est && num(maxes[mk]) !== est) onSetMax(mk, est, "top triple × 1.08 · " + macro + week, (MODE.prep || MODE.spp) && rx.testWeek ? ["cw_" + mk] : []); }
    cur.mark(true); onward();
    /* (brief 89) the session's last card: its button says END WORKOUT, and the summary opens */
    if (endHere) endWorkout(true); else buzz(30); };
  /* (brief 62) BACK: to the page you're working through — the movement,
     the gym — not the card before; the card before is on the page */
  const back = () => { if (cur) { toPageOf(cur); buzz(20); } };
  const doneN = all.filter((x) => x.done).length;
  const pct = all.length ? Math.round(doneN / all.length * 100) : 0;
  const gymAll = sessItems.filter((x) => x.gym && (!fighterLook || pageOf(x)==="GYM"));
  const gymAt = cur && cur.gym ? gymAll.indexOf(cur) : -1;
  /* (brief 62) where you are in the session, and the minutes it has left on the plan */
  const gymLeft = gymAt >= 0 ? gymAll.slice(gymAt).reduce((a, x) => a + ((x.mins || 0) + (x.tr || 0)) * squeeze, 0) : 0;
  const progLine = gymAt >= 0 ? "Exercise " + (gymAt + 1) + " of " + gymAll.length + (gymLeft >= 1 ? " · about " + Math.round(gymLeft) + " min left" : "") : null;
  const zonePanel = o8Zone && cur && (cur.easy || (cur.gym && isEasyTimer(cur.gym.timer))) ? (noWearable(st)?<ConversationalPace/>:<EasyZonePanel peak={peakHR} onSave={setEasyPeak} st={st} />) : null;
  const gp = { rx, week, macro, day, log, setLog, maxes, bw, ready: effReady, startTimer: startZ, stopTimer, cancelRestFor, updateRestNext, autoRest, calis, st, openTool, onSetMax, weekDates, wt, slot };

  /* ---------------- HOME: the day at a glance ---------------- */
  const sessList = sessItems.filter((x) => x.id !== "S:sleep" && x.id !== "S:blank" && x.id !== "S:ill" && (!fighterLook || pageOf(x)==="GYM"));
  /* what the day needs: an optional extra, and a card stopped part-way, hold nothing up */
  const sessNeed = sessList.filter((x) => !x.opt && !(x.gym && x.gym.stopped));
  const sessDone = sessNeed.filter((x) => x.done).length;
  const sessNext = sessNeed.find((x) => !x.done) || sessList.find((x) => !x.done && !(x.gym && x.gym.stopped)) || sessList[0] || null;
  const sessPlan = sessList.filter((x) => x.gym && (!x.opt || x.done || cardStarted(x.gym, log, dk)));
  const openAt = (it) => { if (it) go(it.id); setWhole(false); };
  const actualStartKey=dk+"-actual-start";
  const [fixedStartVersion,setFixedStartVersion]=useState(0);
  const markSessionStart=()=>{
    if(!fighterLook||!isToday||!sessList.length||sessDone===sessNeed.length||logRef.current[dk+"-wkend"]||logRef.current[actualStartKey])return;
    const t=new Date();
    const n={...logRef.current,[actualStartKey]:{at:hhmm(t.getHours()*60+t.getMinutes()),ts:t.getTime(),d:shownIso}};
    logRef.current=n;
    // A persisted clock is evidence for the summary, not permission to start a new sensor.
    const stamp=n[actualStartKey], workoutId="fixed:"+shownIso+":"+dk;
    Promise.resolve(setLog(n)).then(saved=>{
      if(saved===true&&logRef.current[actualStartKey]===stamp&&!logRef.current[dk+"-wkend"]){
        markActualHRWorkoutStart(workoutId,stamp.ts);setFixedStartVersion(v=>v+1);
      }
    }).catch(()=>{});
  };
  const showGymReadiness=(it)=>{
    if(it)markSessionStart();
    pendingGym.current=it?.id||null;
    setGymCheckOpen(true);
    if(toPage)toPage("GYM"); else {setPage("GYM");setWhole(true);}
    // When the card is mounted, bring the check into view without a page change.
    requestAnimationFrame(()=>document.querySelector('[data-testid="gym-readiness"]')?.scrollIntoView?.({block:"center"}));
  };
  const gymRemembered=sessList.find(x=>x.id===flowAt[dk+":gym"]&&(!x.done||flowAt[dk+":gym-held"]===true||(flowAt[dk]===x.id&&flowAt[dk+":held"])));
  const gymNext= (isToday&&gymRemembered)|| (isToday&&cur&&sessList.includes(cur)&&!cur.done?cur:null) || sessNext;
  const openGymAt=(it)=>{
    if(!it)return;
    if(!it.done)markSessionStart();
    if(fighterLook && isToday && checkOpen && !it.done){showGymReadiness(it);return;}
    pendingGym.current=null;setGymCheckOpen(false);
    if(fighterLook&&page!=="GYM")setPage("GYM");
    openAt(it);
  };
  /* (brief 89) END WORKOUT: the time it was pressed kept in the log, and the summary opened. It's
     pressed on the GYM page, or on the session's last card, whose button it is once that card is done */
  const endKey = dk + "-wkend", ended = log[endKey] || null;
  const fixedSensorWorkoutId="fixed:"+shownIso+":"+dk;
  const fixedStart=log[actualStartKey],fixedObservedStart=observedFixedStart(fixedStart,shownIso);
  const fixedSensorStarted=!!(fixedObservedStart!=null && fixedStart?.manual!==true && Date.now()>=fixedObservedStart && Date.now()-fixedObservedStart<14_400_000 && !checkOpen && !ill && !rx.hold);
  // Historical days, imported records and readiness holds can never start or export a capture.
  const fixedFreshStart=actualHRWorkoutStart(fixedSensorWorkoutId)===fixedObservedStart&&fixedObservedStart!=null;
  useAutoWorkoutHR(fixedSensorWorkoutId,isToday&&fixedSensorStarted&&fixedFreshStart&&!ended);
  const fixedSensorPhase=ended?"completed":fixedSensorStarted?"started":"unstarted";
  // Saturday's deferred conditioning is not part of the completed gym recording.
  const lateKey=dk+"-later-hr", lateRecord=log[lateKey], lateItem=sessItems.find(x=>x.later&&x.gym), lateId=deferredHRId(shownIso,dk,lateRecord?.blockId||lateItem?.gym?.key);
  const latePhase=deferredHRPhase(lateRecord,{day:shownIso,blockId:lateRecord?.blockId});
  const lateForCard=cur?.later&&cur?.gym?deferredHRId(shownIso,dk,cur.gym.key):null;
  const lateMatches=!!lateForCard&&lateForCard===lateId;
  const lateAllowed=isToday&&!ill&&!rx.hold&&!checkOpen&&effReady!=="R";
  const latePref=useAutoWorkoutPreference(), lateLive=latePhase==="started"&&lateAllowed;
  const [lateVersion,setLateVersion]=useState(0), lateBusy=useRef(false);
  // Only a start confirmed and saved on this run can initiate a new native capture. An imported
  // or restored start can never silently create one; an existing native capture can be stopped/saved.
  const lateLocal=lateId&&actualHRWorkoutStart(lateId)===lateRecord?.startMs;
  useAutoWorkoutHR(lateId,!!lateLive&&lateLocal,false);
  const startLate=async(confirmed)=>{
    if(lateBusy.current||!lateMatches||!latePref||!canStartDeferredHR({record:logRef.current[lateKey],day:shownIso,blockId:cur.gym.key,mainEndMs:ended?.ts,today:isToday,allowed:lateAllowed&&!cur.done,confirmed}))return false;
    lateBusy.current=true;
    const startMs=Date.now(),n={...logRef.current,[lateKey]:{day:shownIso,blockId:cur.gym.key,startMs}};
    try{
      logRef.current=n;
      if(await setLog(n)!==true){const rollback={...logRef.current};if(rollback[lateKey]?.startMs===startMs)delete rollback[lateKey];logRef.current=rollback;setLog.applyState?.(rollback);return false;}
      markActualHRWorkoutStart(lateId,startMs);setLateVersion(v=>v+1);return true;
    }catch{const rollback={...logRef.current};if(rollback[lateKey]?.startMs===startMs)delete rollback[lateKey];logRef.current=rollback;setLog.applyState?.(rollback);return false;}
    finally{lateBusy.current=false;}
  };
  const stopLate=async()=>{
    if(lateBusy.current||!lateId||!lateRecord||!["started","expired"].includes(latePhase))return;
    lateBusy.current=true;
    if(stopTimer)stopTimer();
    const endMs=Date.now(),n={...logRef.current,[lateKey]:{...lateRecord,endMs}};
    try{logRef.current=n;await setLog(n);const r=await stopNativeSensorsForWorkout(lateId,{completed:false,startMs:lateRecord.startMs,endMs});if(!r.stopped)toast("Check the pending sensor capture in Settings.","bad");}
    catch{toast("Check the pending sensor capture in Settings.","bad");}
    finally{lateBusy.current=false;}
  };
  useEffect(()=>{if(isToday&&lateRecord?.day===shownIso&&["started","expired"].includes(latePhase)&&(!lateAllowed||!lateItem||lateItem.done||latePhase==="expired"))stopLate();},[isToday,lateAllowed,lateItem?.done,lateItem?.gym?.key,latePhase,lateId,lateVersion]);

  useEffect(()=>{if(isToday&&(ill||rx.hold)&&log[actualStartKey]?.ts)stopNativeSensorsForWorkout(fixedSensorWorkoutId).catch(()=>{});},[isToday,ill,rx.hold,fixedSensorStarted,fixedSensorWorkoutId]);
  const sessionAwake=!!(fighterLook&&isToday&&page==="GYM"&&!ended&&sessList.length>0&&sessDone<sessNeed.length&&(focus||sessDone>0||gymCheckOpen));
  useEffect(()=>{holdScreen("gym-session",sessionAwake);return()=>holdScreen("gym-session",false)},[sessionAwake]);
  const endSaving=useRef(false);
  const endWorkout = (completed=false) => { if(endSaving.current)return;endSaving.current=true;const t = new Date(), at = hhmm(t.getHours() * 60 + t.getMinutes());
    /* after this tap's own writes are in: the card just ticked may have written the log too */
    setTimeout(async () => { const n = Object.assign({}, logRef.current),previousEnd=n[endKey]; n[endKey] = { at, ts: Date.now(), ...(fighterLook?{workload:{plan:workloadPlan(sessPlan.map(x=>x.gym),rx,n,dk).map(({done,...x})=>x),cards:sessNeed.filter(x=>x.gym).map(x=>({key:x.gym.key,L:x.gym.L}))}}:{}) };
      let saved=false;try{saved=await setLog(n);}catch{}
      if(saved===true){setSumOpen(true);buzz([30,40,60]);}else{const rollback={...logRef.current};if(rollback[endKey]?.ts===n[endKey].ts||rollback[endKey]===previousEnd){if(previousEnd===undefined)delete rollback[endKey];else rollback[endKey]=previousEnd;logRef.current=rollback;setLog.applyState?.(rollback);}toast('Workout end was not saved. Try again.','bad');}
      endSaving.current=false;
      if(isToday&&nativeSensorsAvailable()) {
        // The completion command follows a successful local workout-record save.
        // An early END ANYWAY, failed write, illness or hold can only discard.
        try {
          const result=await stopNativeSensorsForWorkout(fixedSensorWorkoutId,{completed:completed===true&&saved===true&&fixedSensorStarted,startMs:fixedObservedStart,endMs:n[endKey].ts});
          if(!result.stopped)toast("Check the pending sensor capture in Settings.","bad");
        } catch {toast("Check the pending sensor capture in Settings.","bad");}
      }
    }, 0);
    if (stopTimer) stopTimer(); setEndAsk(false); };
  const endHere = isToday && !ended && !noSess && !!cur && !cur.done && !lookOnly && sessList.indexOf(cur) >= 0 && sessNeed.every((x) => x === cur || x.done);
  const sessLeft = sessNeed.filter((x) => !x.done).length;
  const nextFixed=(fighterLook&&(ended||sumOpen||!sessList.length))?props.nextFixedVisit?.(shownIso):null;
  const nextFixedText=nextFixed?' Next planned gym visit: '+fmtDate(nextFixed.date)+', '+nextFixed.minutes+' min.':'';
  const hero = (() => {
    const over = isToday ? "Today's session" : fmtDate(shownIso);
    if (!sessList.length) { const it = sessItems[0], blank = !!it && it.id === "S:blank";
      if (it && it.id === "S:ill") return { state: "rest", over, title: "Ill — no training today", text: ILL_TODAY + " " + ILL_BACK };
      return { state: "rest", over, title: blank ? titleCase(it.n) : "Rest day", text: (blank ? (it.desc || []).join(" ") : "Sleep. No alarm.")+nextFixedText }; }
    const src = sessFor(srcDay, rx) || own, line = dayLineOf(src, rx), cut = line.indexOf(" — ");
    const state = sessDone >= sessNeed.length ? "done" : sessDone ? "going" : "todo";
    return { state, over, title: cut > 0 ? titleCase(line.slice(0, cut)) : (line || titleCase(src.n)), text: cut > 0 ? line.charAt(cut + 3).toUpperCase() + line.slice(cut + 4) : "",
      facts: [len ? Math.round(len) + " min" : null, sessNeed.length + (sessNeed.length === 1 ? " exercise" : " exercises") + (sessList.length > sessNeed.length && sessList.some((x) => x.opt) ? " + " + sessList.filter((x) => x.opt).length + " optional" : ""), noSess || isFlexible ? null : "Starts " + hhmm(startMin), noSess || !len || isFlexible ? null : "Done by " + hhmm(startMin + Math.round(len))].filter(Boolean),
      /* today's session opens on the morning check until it's answered */
      /* (brief 57) and once you're in it, on the card you were on, ticked or not */
      done: sessDone, total: sessNeed.length, go: () => {
        if(fighterLook){
          const pending=sessList.find(x=>x.id===pendingGym.current&&!x.done);
          openGymAt(pending||gymNext);
        }else{
          const chk = checkOpen && state !== "done"; toSession.current = !!chk; openAt(chk ? mCheck : isToday && cur && sessList.indexOf(cur) >= 0 ? cur : sessNext);
        }
      },
      label: !isToday ? "OPEN THE SESSION" : state === "done" ? "LOOK BACK AT IT" : fighterLook&&checkOpen ? "COMPLETE READINESS CHECK" : state === "going" ? "CONTINUE" : "START SESSION" }; })();
  /* (brief 89) a workout ended: the session's own button opens its summary */
  if (ended && hero.state !== "rest") { hero.text=(hero.text||'')+nextFixedText;hero.label = "WORKOUT SUMMARY"; hero.go = () => { setSumOpen(true); buzz(20); }; }

  /* (brief 89) THE WORKOUT SUMMARY: worked out from the log each time it opens */
  const summaryEl = (() => {
    if (!sumOpen) return null;
    const plan = workloadPlan(sessPlan.map(x=>x.gym),rx,log,dk), nums = [];
    const say = (t) => { const x = String(t || "").trim().toLowerCase(); return x.charAt(0).toUpperCase() + x.slice(1); };
    sessList.forEach((it) => { const c = it.gym; if (!c) return;
      (c.kind === "pair" ? (c.subs || []) : [c]).forEach((sc) => {
        (sc.outs || []).forEach((o) => { const e = log[dk + "-" + o.id] || {}, fs = v(o.fields, rx);
          if (Array.isArray(fs) && fs.length) fs.forEach((f) => { if (!f.ch) nums.push({ label: say(f.l), value: e[f.k], unit: "" }); });
          else if (!o.erg) nums.push({ label: say(v(o.n, rx)), value: e.w, unit: o.u && String(o.u).length <= 4 ? o.u : "" });
          if (o.recov) nums.push({ label: "Heart rate drop over a minute", value: (log[dk + "-" + o.id + "_drop"] || {}).w, unit: "bpm" }); }); }); });
    const days = nav && nav.days ? nav.days : null;
    const S = workoutSummary({ log, day: shownIso, isoOf: keyDate, modeOf: setMode, nameOf: liftName, bw, plan,
      start: fighterLook?parseHHMM(log[actualStartKey]?.manual?log[actualStartKey].at:null, null):startMin, actualStart:fixedStart?{...fixedStart,ts:fixedObservedStart??undefined}:null, priorEvidence:props.sessionEvidence?.(isoPlus(shownIso,-7)), end: ended ? parseHHMM(ended.at, null) : null, endTs:ended?.ts, allowLogTime:fighterLook, allExercises:fighterLook?sessLeft===0:undefined, incompleteExercises:fighterLook?sessLeft:undefined, nums,
      week: days ? { done: days.filter((d) => d.state === "done").length, total: days.filter((d) => d.state !== "rest").length } : null });
    const el = <WorkoutSummary heartRate={ended?<><WorkoutHeartRateSummary workoutId={fixedSensorWorkoutId} startMs={fixedObservedStart} endMs={ended?.ts}/>{latePhase==="completed"&&lateId?<section><Lab>Later session</Lab><WorkoutHeartRateSummary workoutId={lateId} startMs={lateRecord.startMs} endMs={lateRecord.endMs}/></section>:null}</>:null} S={S} title={hero.state === "rest" ? "" : hero.title} sub={fmtDate(shownIso).toUpperCase() + (ended ? " · ENDED " + ended.at : "")} ended={!!ended} nextVisit={nextFixed} days={days} onClose={() => setSumOpen(false)} onStartTime={fighterLook?(value)=>{const s=parseHHMM(value,null),e=ended?parseHHMM(ended.at,null):null;if(s==null||e==null||s>e||e-s>300){toast("Enter a start within five hours before the end.","bad");return false;} const n=Object.assign({},logRef.current,{[actualStartKey]:correctFixedDisplayStart(logRef.current[actualStartKey],value,shownIso)});logRef.current=n;setLog(n);return true;}:null} onToday={fighterLook?()=>{setSumOpen(false);if(toPage)toPage(null);else{setWhole(true);setPage(null)}window.scrollTo(0,0)}:null} onFood={fighterLook?()=>{setSumOpen(false);if(toPage)toPage("FOOD");else{setWhole(true);setPage("FOOD")}window.scrollTo(0,0)}:null} />;
    const to = typeof document !== "undefined" ? document.querySelector(".o8-root") || document.body : null;
    return to ? createPortal(el, to) : el; })();
  /* the GYM page's foot: END WORKOUT, asking first when exercises are left; once it's ended, or on a day gone by, the summary */
  const endRow = !sessList.length || noSess ? null : isToday && !ended ? (
    <div data-testid="end-row" style={{ margin: "4px 0 16px" }}>
      {endAsk ? (
        <div data-testid="end-ask" style={{ background: C.card, border: "1px solid " + C.warn, borderRadius: RAD.l, padding: 16 }}>
          <div style={Object.assign({}, bdy, { fontSize: T3, fontWeight: 700, color: C.chalk, lineHeight: 1.45 })}>{sessLeft + (sessLeft === 1 ? " exercise isn't" : " exercises aren't") + " ticked. End the workout anyway?"}</div>
          <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
            <BigBtn on={() => { setEndAsk(false); buzz(20); }} c={C.ash} s={{ flex: 1 }}>KEEP GOING</BigBtn>
            <BigBtn on={()=>endWorkout(false)} c={C.warn} fill main s={{ flex: 1 }}>END ANYWAY</BigBtn>
          </div>
        </div>)
        : <BigBtn on={() => { if (sessLeft) { setEndAsk(true); buzz(20); } else endWorkout(true); }} c={C.accent} fill main label="End the workout and see its summary">END WORKOUT</BigBtn>}
    </div>)
    : ended || sessDone ? (
      <div data-testid="end-row" style={{ margin: "4px 0 16px" }}>
        <BigBtn on={() => { setSumOpen(true); buzz(20); }} c={C.accent} label="Open the workout summary">{ended ? "WORKOUT SUMMARY · ENDED " + ended.at : "WORKOUT SUMMARY"}</BigBtn>
      </div>) : null;

  if (whole) {
    /* (brief 60) THE DAY IN FOUR. Each row of the day goes to one tile:
       the food and the water to FOOD; the session's cards to GYM; the
       evening's work to EVENING; the rest — the scales, the numbers, the
       check — to MORNING. Up next still follows the day's own order. */
    const groups = {
      MORNING: all.filter((x) => pageOf(x) === "MORNING"),
      GYM: all.filter((x) => pageOf(x) === "GYM"),
      EVENING: all.filter((x) => pageOf(x) === "EVENING"),
      FOOD: all.filter((x) => pageOf(x) === "FOOD"),
    };
    const count = (its) => ({ done: its.filter((x) => x.done).length, total: its.length });
    const left = (its) => its.find((x) => !x.done) || null;
    const mLeft = left(groups.MORNING), fLeft = left(groups.FOOD);
    const evMins = Math.round(groups.EVENING.reduce((a, x) => a + (x.mins || 0), 0));
    const tiles = [
      Object.assign({ k: "MORNING", label: "Morning", icon: "sun", title: count(groups.MORNING).done + " of " + groups.MORNING.length + " done",
        line: mLeft ? "Next · " + mLeft.n : "All done" }, count(groups.MORNING)),
      { k: "GYM", label: "Gym", icon: "bar", title: hero.title, line: hero.state === "rest" ? "" : (hero.facts || []).filter((f) => !/^(Starts|Done by) /.test(f)).join(" · "),
        done: sessList.length ? sessDone : 0, total: sessNeed.length },
      Object.assign({ k: "EVENING", label: "Evening", icon: "moon", title: groups.EVENING.length ? groups.EVENING[0].n : "Nothing tonight",
        line: groups.EVENING.length ? (evMins ? evMins + " min" : "") + (groups.EVENING.length > 1 ? (evMins ? " · " : "") + (groups.EVENING.length - 1) + " more" : "") : "" }, count(groups.EVENING)),
      /* (brief 63) the FOOD tile is the day's budget: what's left and when to eat next */
      Object.assign({ k: "FOOD", label: "Food", icon: "food", title: props.foodTile ? props.foodTile.title : groups.FOOD.length ? count(groups.FOOD).done + " of " + groups.FOOD.length + " ticked" : "The day's food",
        line: props.foodTile ? props.foodTile.line : fLeft ? "Next · " + fLeft.clock + " · " + fLeft.n : groups.FOOD.length ? "All ticked" : "" }, count(groups.FOOD)),
    ];
    /* the morning's colour: the check's answer and the numbers behind it; the card opens the check */
    const rLine = ill ? "" : effReady ? (MODE.spp ? SPP_READY_LINE : READY_LINE)[effReady] || "" : "";
    const rWords = rLine.indexOf(" — ") > 0 ? rLine.slice(rLine.indexOf(" — ") + 3) : rLine;
    const mrec = morning[shownIso] || {};
    const has = (val) => val != null && String(val).trim() !== "";
    const ready = { level: fighterLook && checkOpen && !ill ? "" : effReady, ill, on: () => fighterLook && checkOpen && !ill ? showGymReadiness(null) : openAt(mCheck),
      pending: fighterLook && checkOpen && !ill,
      line: ill ? "No training today" : fighterLook && checkOpen ? "Readiness not completed" : rWords ? rWords.charAt(0).toUpperCase() + rWords.slice(1) : checkOpen ? "Answer the morning check" : "The morning check",
      nums: [has(mrec.hrv) ? "HRV " + String(mrec.hrv).trim() : null, has(mrec.rhr) ? "Resting heart rate " + String(mrec.rhr).trim() : null, has(mrec.kg) ? String(mrec.kg).trim() + " kg" : null].filter(Boolean) };
    const openPage = (k) => { setPage(k); if (typeof window !== "undefined" && window.scrollTo) window.scrollTo(0, 0); };
    const rows = (k) => <DayRows items={groups[k]} curId={isToday && cur ? cur.id : null}
      onPick={(it) => { go(it.id); setWhole(false); }}
      onTick={(it) => { const was = it.done; it.mark(!was);
        /* (brief 57) ticking the item you're on moves you on, as DONE does */
        if (!was && isToday && cur && it.id === cur.id) { const n = nextOnPage(curIdx) || nextAfter(curIdx); go(n ? n.id : null); } }} />;
    /* (brief 61) THE GYM PAGE: the session, what it works on the body, today's
       targets, then its exercises in its own order, a part at a time, a card each */
    const gymItems = groups.GYM.filter((x) => x.gym), gymOther = groups.GYM.filter((x) => !x.gym);
    const cardOf = (it) => it.gym;
    const worked = dayMuscles(gymItems.map(cardOf));
    const lvNow = (log[LEVEL_KEY] || {}).lv || {};
    const figOfCard = (c) => figureOfGym(c, c.item && c.item.lv ? levelLine(lvNow, c.item.lv) : "");
    const figsOf = (it) => { const c = it.gym;
      if (c.kind === "pair") return (c.subs || []).map(figOfCard).filter(Boolean);
      if (c.kind === "warm") { const f = (c.list || []).map((r) => (r.move ? figureOfRow(r, r.lv ? levelLine(lvNow, r.lv) : "") : null)).find(Boolean); return f ? [f] : []; }
      const f = figOfCard(c); return f ? [f] : []; };
    /* today's targets: each strength or power lift with a weight to aim at — the
       day's own weight off the working max, or last time's — and last time's sets */
    const targets = [];
    gymItems.forEach((it) => { const c = it.gym, pk = partOf(c);
      if (pk !== "strength" && pk !== "power" && !(pk === "pair" && (c.subs || []).some((x) => ["strength", "power"].indexOf(partOf(x)) >= 0))) return;
      /* a card done under another answer, or stopped, is nothing to aim at now */
      if (c.was || c.stopped) return;
      const one = (sc, j) => { const item = sc.item; if (!item || item.k !== "wr") return null;
        const id = item.id, md = setMode(id), so = setsOf(sc, rx); if (!so) return null;
        const last = lastSets(log, id, shownIso, md);
        const auto = item.mk && item.pct != null ? holdBallisticLoad(id, calc(item.mk, v(item.pct, rx)), isToday ? latestBallisticHistory(log, id, shownIso, keyDate) : null) : null;
        if (!auto && !last) return null;
        const top = last && last.sets.length ? Math.max(...last.sets.map((x) => Number(x.w) || 0)) : 0;
        const kg = auto ? auto.join("–") + " kg" : md === "bw" || !top ? "" : (md === "add" ? "+" : "") + (rx.comeback && !last.cb ? r25(top * 0.9) : (yellow || effReady === "R") && rx.guardOn && !last.cb ? easedKg(top, 0.93, stepOf(sc), md === "add" ? bw : 0) : top) + " kg";
        return { id: it.id + (j == null ? "" : ":" + j), kg, aim: sc.n + " · " + so.n + " × " + so.reps + (kg ? " at " + kg : ""), note: last ? lastLine(last, md) : "",
          up: !auto && last && !rx.comeback && !((yellow || effReady === "R") && rx.guardOn) && md !== "bw" && topOfRange(last, so.reps, so.n) ? "Add the smallest step today" : "" }; };
      (c.kind === "pair" ? (c.subs || []).map((sc, j) => (["strength", "power"].indexOf(partOf(sc)) >= 0 ? one(sc, j) : null)) : [one(c)])
        .filter(Boolean).forEach((t) => { if (targets.length < 5) targets.push(t); }); });
    const gymSections = sectionsOf(gymItems, cardOf);
    /* what's sore today, and the day's shorter session if it has one */
    const soreNow = rx.soreToday || [], shorter = shorterDay(week, day, rx);
    /* (brief 100) TODAY's one card: the session under way, or the next thing on the list */
    const going = isToday && hero.state === "going" && !ended;
    const sessNow = isToday && cur && sessList.indexOf(cur) >= 0 ? cur : sessNext;
    const nowFig = going && sessNow && sessNow.gym ? (figsOf(sessNow)[0] || null) : null;
    const leftMin = going && len && hero.total ? Math.round(len * (1 - hero.done / hero.total)) : 0;
    const thenIt = isToday && cur && !going ? nextAfter(curIdx) : null;
    const thenLine = !thenIt ? "" : "Then " + (thenIt.clock ? thenIt.clock + " · " : "") + (thenIt.gym && hero.state !== "rest" ? "Gym · " + hero.title : thenIt.n);
    const none = (text) => <div data-testid="page-none" style={Object.assign({}, bdy, { fontSize: T3, color: C.ash, lineHeight: 1.5, padding: "8px 4px 16px" })}>{text}</div>;
    return (
      <div data-testid="whole-day">
        {summaryEl}
        <div hidden={!!page} data-testid="day-home">
          {nav ? <WeekLine nav={nav} /> : null}
          {props.setup && !fighterLook ? <GetSet setup={props.setup} /> : null}
          {isToday ? null : (
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
              <div data-testid="day-label" style={Object.assign({}, dsp, { flex: 1, fontSize: T2, fontWeight: 800, letterSpacing: .4, color: C.chalk })}>{(nav && nav.preHome ? "FIRST DAY · " : "") + fmtDate(shownIso).toUpperCase()}</div>
              {nav && !nav.preHome ? <Btn small on={nav.toToday}>◀ BACK TO TODAY</Btn> : null}
            </div>)}
          {/* (brief 100) the morning's colour once the check is answered; until then the check is on the list like the rest */}
          {(effReady || ill) && !ready.pending ? <Readiness ready={ready} /> : null}
          {fighterLook ? <Tiles tiles={tiles} onOpen={openPage} branded hero={hero} nextGym={going?sessNow?.n:null} nextAction={cur&&pageOf(cur)!=="GYM" ? <NowRow over={(isToday?"Up next · ":"First · ")+cur.clock} name={cur.n} sub={cur.s} on={()=>openAt(cur)}/> : null} setup={props.setup?<GetSet setup={props.setup}/>:null}/> : <>
          {going ? <UpNext branded={fighterLook} kind="going" over="In progress" title={hero.title} sub={hero.done + " of " + hero.total + " done" + (leftMin > 0 ? " · about " + leftMin + " min left" : "")}
              done={hero.done} total={hero.total} nextName={sessNow ? sessNow.n : ""} nextLine={sessNow ? sessNow.s : ""} pic={nowFig ? <Still fig={nowFig} size={56} /> : null} label="RESUME" on={() => openAt(sessNow)} />
            : isToday && cur ? <UpNext branded={fighterLook} kind="next" over={"Up next · " + cur.clock} title={cur.n} sub={cur.s} then={thenLine} label="START" on={() => openAt(cur)} />
            : cur ? <NowRow over={"First · " + cur.clock} name={cur.n} sub={cur.s} on={() => openAt(cur)} />
            : all.length ? <NowRow over={isToday ? "Today" : fmtDate(shownIso)} name="Everything is ticked" done on={() => setWhole(false)} /> : null}
          <Tiles tiles={tiles} onOpen={openPage} />
          </>}
          {props.backup ? <BackupRow days={props.backup.days} on={props.backup.on} /> : null}
        </div>
        <DayPage k="MORNING" hidden={page !== "MORNING"} onBack={() => openPage(null)}>{rows("MORNING")}</DayPage>
        <DayPage k="GYM" bare={isToday} hidden={page !== "GYM"} onBack={() => openPage(null)}>
          <Hero hero={fighterLook&&gymCheckOpen?{...hero,go:null}:hero} branded={fighterLook} />
          {fighterLook && page==="GYM" && isToday && hero.state!=="rest" && (gymCheckOpen||effReady==="R"||effReady==="Y"||props.illNote||props.offNote) ? <Card s={{padding:14,marginBottom:10}}>
            <div data-testid="gym-readiness" style={{scrollMarginTop:96}}>
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8}}><div style={{...dsp,color:!checkOpen&&effReady==="R"?C.bad:C.chalk,fontWeight:800,fontSize:FS.body}}>{checkOpen?"Before you train":effReady==="R"?"Reduced or recovery session today":effReady==="Y"?"Adjusted session today":"Ready"}</div><HelpLink topic="readiness"/></div>
              {checkOpen&&gymCheckOpen?<div data-testid="gym-inline-check" style={{marginTop:12}}>{mCheck.input(true)}</div>:null}
              {!checkOpen&&props.illNote?<div style={{marginTop:12}}>{props.illNote}</div>:null}
              {props.offNote?<div style={{marginTop:12}}>{props.offNote}</div>:null}
              {!checkOpen&&gymCheckOpen?<BigBtn on={()=>openGymAt(sessList.find(x=>x.id===pendingGym.current&&!x.done)||gymNext)} c={C.accent} fill s={{marginTop:12}}>CONTINUE TO WORKOUT</BigBtn>:null}
            </div>
          </Card>:null}

          {isToday && rx.guardOn && page === "GYM" && !gymCheckOpen && (hero.state !== "rest" || soreNow.length) && !ill ? <SoreToday now={soreNow} log={log} day={shownIso}
            on={(a) => { const n = Object.assign({}, log); n[SORE_KEY] = soreSet(log, a, shownIso); setLog(n); buzz(30); }}
            off={(a) => { const n = Object.assign({}, log); n[SORE_KEY] = soreClear(log, a, shownIso); setLog(n); buzz(20); }} /> : null}
          {worked.main.length ? <div data-testid="gym-muscles-anchor" tabIndex={-1} style={{scrollMarginTop:96,outlineOffset:3}}><BodyMap main={worked.main} also={worked.also} title="What today works" compact /></div> : null}
          {gymOther.length ? <DayRows items={gymOther} curId={isToday && cur ? cur.id : null} onPick={(it) => fighterLook?openGymAt(it):openAt(it)}
            onTick={(it) => { if(fighterLook&&checkOpen&&!it.done){showGymReadiness(it);return;} const was = it.done; it.mark(!was); if (!was && isToday && cur && it.id === cur.id) { const n = nextOnPage(curIdx) || nextAfter(curIdx); go(n ? n.id : null); } }} /> : null}
          {isToday && page === "GYM" && !gymCheckOpen && !ended && !ill && effReady !== "R" && shorter && rx.short ? <ShorterDay plan={shorter} on={!!rx.short}
            set={(v1) => { const n = Object.assign({}, log); if (v1) n[dk + "-short"] = { on: 1 }; else delete n[dk + "-short"]; setLog(n); buzz(20); }} /> : null}
          {isToday&&page==="GYM"&&!gymCheckOpen?<WorkoutMonitorLine active={fixedSensorStarted&&!ended} workoutId={fixedSensorWorkoutId}/>:null}
          <GymParts targets={targets} sections={gymSections} curId={isToday && cur ? cur.id : null} numberOf={(it) => sessList.indexOf(it) + 1} figsOf={figsOf}
            onPick={(it) => fighterLook?openGymAt(it):openAt(it)}
            onTick={(it) => { if(fighterLook&&checkOpen&&!it.done){showGymReadiness(it);return;} const was = it.done; it.mark(!was); if (!was && isToday && cur && it.id === cur.id) { const n = nextOnPage(curIdx) || nextAfter(curIdx); go(n ? n.id : null); } }} />
          {sessDone||ended||!checkOpen||!isToday?endRow:null}
          {/* everything that isn't the session itself, in one place under it */}
          {props.openPhysique && isToday && !noSess && !ill && !gymCheckOpen ? <PhysiqueGymFocus goal={st.physiqueGoal} exercises={physiqueExercisePicks(st.physiqueGoal,gymItems.map(cardOf))} ready={effReady}/> : null}
          {fighterLook&&!gymCheckOpen&&!noSess?<details data-testid="session-options" className="o8-workout-disclosure" style={{marginBottom:12}}><summary style={{...dsp,color:C.chalk,minHeight:48,padding:"12px 2px",fontSize:FS.body,fontWeight:700,cursor:"pointer"}}>Session options</summary>
          {import.meta.env.MODE==="native"&&!noSess?<Card s={{marginBottom:12,padding:14}}><label style={{display:"block"}}><Lab>{fightDayOf(rx,day)?"The bell":"Planned session start"}</Lab><input aria-label="Planned session start" type="time" value={startStr} onChange={e=>setLog({...log,[startKey]:{w:e.target.value}})} style={{width:"100%",minHeight:48,fontSize:18,color:C.chalk,background:C.raise,border:"1px solid "+C.line,borderRadius:RAD.s,padding:8,boxSizing:"border-box"}}/></label>{!fightDayOf(rx,day)&&!isFlexible?<Btn small s={{width:"100%",marginTop:8}} on={()=>setLog({...log,[startKey]:{w:""}})}>TRAIN WHEN IT SUITS ME</Btn>:null}</Card>:null}
          {isToday && page === "GYM" && !gymCheckOpen && !ended && !ill && effReady !== "R" && shorter && !rx.short ? <ShorterDay plan={shorter} on={!!rx.short}
            set={(v1) => { const n = Object.assign({}, log); if (v1) n[dk + "-short"] = { on: 1 }; else delete n[dk + "-short"]; setLog(n); buzz(20); }} /> : null}

          {nativeSensorsAvailable()&&isToday&&page==="GYM"&&!noSess&&!ill&&!rx.hold&&!gymCheckOpen&&!checkOpen?<Card s={{marginBottom:12,padding:14}}>
            {!fixedSensorStarted&&!ended?<Btn s={{width:"100%",marginBottom:8}} on={markSessionStart}>START WORKOUT MONITORING</Btn>:null}
            <NativeWorkoutSensors workoutId={fixedSensorWorkoutId} workoutPhase={fixedSensorPhase}/>
          </Card>:null}
          </details>:null}
          <div data-testid="gym-memo-anchor" style={{scrollMarginTop:96}}><Card>
            {import.meta.env.MODE!=="native"||noSess?<Input label={noSess ? "WAKE" : fightDayOf(rx, day) ? "THE BELL" : "SESSION START"} v={startStr} on={(val) => { const n = Object.assign({}, log); n[startKey] = { w: val }; setLog(n); }} ph={hhmm(clock.def)} type="text" />:null}
            <label style={{ display: "block", marginTop: 12 }}>
              <span style={Object.assign({}, mno, { display: "block", fontSize: T3, fontWeight: 600, color: C.ash, marginBottom: 6 })}>SESSION NOTES</span>
              <textarea value={note || ""} onChange={(e) => setNote(e.target.value)}
                style={Object.assign({}, bdy, { width: "100%", minHeight: 96, background: C.ink, border: "1px solid " + C.line, borderRadius: RAD.m, color: C.chalk, fontSize: T3, padding: 12, resize: "vertical" })} />
            </label>
          </Card></div>
        </DayPage>
        <DayPage k="EVENING" hidden={page !== "EVENING"} onBack={() => openPage(null)}>{groups.EVENING.length ? rows("EVENING") : none("Nothing on tonight.")}</DayPage>
        <DayPage k="FOOD" hidden={page !== "FOOD"} onBack={() => openPage(null)}>
          {/* (brief 63) today's FOOD page is the day's budget — what's left, the box to add what you ate, what's been eaten — with the drinks under it */}
          {props.foodPage ? props.foodPage(groups.FOOD.length ? (
            <div data-testid="food-drinks">
              <div style={Object.assign({}, mno, { fontSize: T3, fontWeight: 800, letterSpacing: .8, color: C.ash, margin: "18px 0 8px" })}>DRINKS</div>
              {rows("FOOD")}
            </div>) : null) : [
            <React.Fragment key="r">{props.foodRow || null}</React.Fragment>,
            <React.Fragment key="d">{groups.FOOD.length ? rows("FOOD") : props.foodRow ? null : none("Nothing to tick today.")}</React.Fragment>]}
        </DayPage>
      </div>);
  }

  /* ---------------- THE SESSION SCREEN: one thing at a time ---------------- */
  if (!cur) return (
    <>{summaryEl}<Focus id="done" label="DONE" pct={100} onHome={() => setWhole(true)} canBack={false} onBack={back} onNext={() => setWhole(true)} nextLabel="THE WHOLE DAY" setSlot={setSlot} dockUp={dockUp}>
      <div data-testid="now-card" className="rise" style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", padding: "48px 12px" }}>
        <CheckDot ok size={72} />
        <div style={Object.assign({}, dsp, { fontSize: T1, fontWeight: 800, letterSpacing: .4, color: C.accent, marginTop: 18 })}>DONE</div>
        <div style={Object.assign({}, bdy, { fontSize: T3, color: C.ash, lineHeight: 1.5, marginTop: 8 })}>Everything on the day's list is ticked.</div>
      </div>
    </Focus></>);
  return (
    <>{summaryEl}<Focus id={cur.id} label={fighterLook&&gymAt>=0?cur.clock:(isToday ? "NOW" : DSH[day]) + " · " + cur.clock + (gymAt >= 0 ? " · " + (gymAt + 1) + " OF " + gymAll.length : "")} pct={fighterLook&&gymAt>=0&&gymAll.length?Math.round(gymAll.filter(x=>x.done).length/gymAll.length*100):pct}
      onHome={() => { toSession.current = false; if(fighterLook&&pageOf(cur)==="GYM")toPageOf(cur);else setWhole(true); }} homeLabel={fighterLook&&pageOf(cur)==="GYM"?"GYM":"DAY"} list={gymAt >= 0 ? gymAll.map((g) => ({ id: g.id, n: g.n, done: g.done, cur: g === cur })) : null} onPick={go}
      canBack={!!cur} onBack={back} onNext={finish} nextLabel={lookOnly ? "NEXT" : endHere ? "END WORKOUT" : "DONE"} setSlot={setSlot} dockUp={dockUp}
      footer={nxt ? (
        <div data-testid="next-line" style={Object.assign({}, mno, { fontSize: FS.meta, color: C.ash, padding: "22px 0 0", marginTop: 22, borderTop: "1px solid " + C.line, lineHeight: 1.4 })}>
          NEXT · <span style={{ color: C.chalk }}>{nxt.clock}</span> · <span style={{ color: C.chalk }}>{nxt.n}</span>
        </div>) : null}>
      <div data-testid="now-card" data-flow-id={cur.id} key={cur.id} className="rise">
        {cur.gym && progLine ? <div data-testid="card-progress" style={Object.assign({}, mno, { fontSize: T3, fontWeight: 700, color: C.ash, lineHeight: 1.4, marginBottom: 10 })}>{progLine}</div> : null}
        {lateMatches&&latePref&&nativeSensorsAvailable()&&isToday?<DeferredHRControl key={lateForCard} phase={latePhase} canStart={!!ended?.ts&&lateAllowed&&!cur.done} workoutId={lateForCard} startMs={lateRecord?.startMs} endMs={lateRecord?.endMs} onStart={startLate} onStop={stopLate}/>:null}
        {cur.gym ? <GymCard key={cur.id} card={cur.gym} {...gp} {...(cur.gym.was || {})} zone={zonePanel} live={isToday} deferredSensor={!!cur.later} sensorWorkoutId={cur.later?lateForCard:fixedSensorWorkoutId} sensorWorkoutPhase={cur.later&&lateMatches?latePhase:cur.later?"unstarted":fixedSensorPhase} done={cur.done}
            later={isToday && !(cur.later&&lateRecord) && v(cur.gym.b && cur.gym.b.later, rx) ? { on: !!cur.later, set: (on) => { const n = Object.assign({}, log), L = Object.assign({}, laterOn); if (on) L[cur.L] = 1; else delete L[cur.L]; n[dk + "-later"] = { L }; setLog(n); setPick(null); if (on) onward(); buzz(20); } } : null}
            onPainStop={cur.painStop ? (area) => { cur.painStop(area); buzz(30); if (area) { setPick(null); toPageOf(cur); } else onward(); } : null} />
          : cur.runner ? (
            <div>
              <CardHead name={cur.n} desc={cur.desc} pres={cur.s} colour={cur.colour} />
              {/* (brief 57) finishing the last card ticks the step; a step not ticked opens on a card, never on the end */}
              <RoutineRunner key={dk + cur.id} cards={cur.runner} sound={sound} soundMode={soundMode} onSound={setSound} colour={cur.colour}
                at={cur.done ? (log[rtKey(cur.id)] || {}).i : Math.min(Number((log[rtKey(cur.id)] || {}).i) || 0, cur.runner.length - 1)}
                onAt={(i) => { const n = Object.assign({}, logRef.current); n[rtKey(cur.id)] = { i }; setLog(n); }}
                onEnd={() => { if (!cur.done) cur.mark(true); }} />
            </div>)
          : <CardHead name={cur.n} lib={cur.lib} desc={cur.desc} pres={cur.s} colour={cur.colour} part={cur.input || cur.tool ? "top" : undefined} />}
        {cur.gym ? null : zonePanel}
        {cur.input ? cur.input() : null}
        {cur.tool ? <BigBtn on={() => { setToolRan(Object.assign({}, toolRan, { [cur.id]: true })); cur.tool.run(); }} c={C.accent} fill={!toolRan[cur.id]} main={!toolRan[cur.id]} s={{ marginTop: 16 }}>{cur.tool.label}</BigBtn> : null}
        {!cur.gym && !cur.runner && (cur.input || cur.tool) ? <CardHead lib={cur.lib} desc={cur.desc} part="words" /> : null}
      </div>
    </Focus></>);
}

/* ================================================================
   WEEK — the map, and where you are on it
   ================================================================ */
/* PREP and the easy weeks are dated by the season, so the week map says when */
const weekEyebrow = (week) => {
  const r = MODE.mac ? seasonRow(MODE.mac, week) : null;
  return (PROGRAM_NAME[MODE.program] || "") + (r ? " · " + r.id + " · " + rowDates(r) : "");
};
/* the rows of the stretch a week belongs to: its camp, its Prep cycle,
   its transition */
const segKey = (r) => r.mac + "|" + (r.campStart || (r.program === "pre" ? "" : r.plan) || "") + "|" + (r.cycle || r.seg || "");
const segmentOf = (row) => (SEASON.s && row ? SEASON.s.rows.filter((r) => segKey(r) === segKey(row)) : []);
/* what kind of week one is, for the week picker: a lighter week, a test week, or neither */
const weekKind = (r) => (MODE.spp ? (r.light ? "light" : r.testWeek ? "test" : "") : MODE.camp ? "" : (r.dl || r.reload ? "light" : r.test || r.tp ? "test" : ""));
/* a week's place in its stretch: week 1–16 of a cycle, not every Prep week since the start */
const weekIn = (row) => SEASON.s.rows.filter((r) => r.seq < row.seq && segKey(r) === segKey(row)).length + 1;
function WeekView({ view, setView, current, setCurrent, done, L, openDay, weekDoneMap, lens, fighter, dayIso }) {
  const { macro, week } = view; const rx = rxFor(week), P = PH[rx.ph] || PH.c1;
  const row = MODE.mac ? seasonRow(MODE.mac, week) : null;
  const seg = row ? segmentOf(row) : null;
  const move = (d) => { let w = week + d, m = macro;
    if (row) { const nx = SEASON.s.rows[row.seq + d]; if (nx) setView({ macro: nx.mac, week: nx.kw }); return; }
    if (w < 1) { if (m <= 1) return; m -= 1; w = L; } if (w > L) { m += 1; w = 1; } setView({ macro: m, week: w }); };
  const isCur = current.macro === macro && current.week === week;
  const wks = seg ? seg.map((r) => r.kw) : Array.from({ length: L }, (_, i) => i + 1);
  const [pick, setPick] = useState(false);
  const Row = ({ k, val }) => <div style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "10px 0", borderTop: "1px solid " + C.line }}>
    <span style={Object.assign({}, bdy, { fontSize: FS.meta, fontWeight: 600, color: C.chalk, flex: "0 0 42%" })}>{k}</span>
    <span style={Object.assign({}, bdy, { fontSize: FS.meta, color: C.ash, textAlign: "right", lineHeight: 1.4 })}>{val}</span></div>;
  const Head = ({ children }) => <div style={Object.assign({}, dsp, { fontSize: FS.body, fontWeight: 700, color: C.chalk, lineHeight: 1.3 })}>{children}</div>;
  /* the week's place in its programme, the weeks to pick from, and what kind of week each is */
  const no = (r, i) => (r && r.idx) || i + 1;
  const list = seg || wks.map((w) => ({ kw: w }));
  const at = list.findIndex((r) => r.kw === week);
  const pos = { n: no(row, at), m: list.reduce((m, r, i) => Math.max(m, no(r, i)), 1) };
  const nav = {
    /* Prep and the camp name the document's own week, to find it on the page; Strength, Power and Physique's weeks are just numbered */
    sub: (row ? (MODE.spp ? rowDates(row) : weekEyebrow(week)) : PROGRAM_NAME.fighter + " · macrocycle " + macro),
    title: row && row.program === "pre" ? "Before week 1" : "Week " + pos.n + (row && row.program === "camp" ? " / " + row.camp.n : pos.m > 1 ? " of " + pos.m : ""),
    under: betweenUnder(rx) || P.long, pos: row && row.program === "pre" ? null : pos, prevLabel: "The week before", nextLabel: "The week after",
    atFirst: row ? !SEASON.s.rows[row.seq - 1] : macro <= 1 && week <= 1, atLast: row ? !SEASON.s.rows[row.seq + 1] : false,
    step: move, pickOpen: pick, setPickOpen: setPick, goWeek: (w) => { setView({ macro, week: w }); setPick(false); },
    weeks: list.map((r, i) => ({ w: r.kw, label: r.hold ? "H" : no(r, i), name: "Week " + no(r, i), on: r.kw === week, now: r.kw === current.week && macro === current.macro, tag: weekKind(rxFor(r.kw)),
      dot: weekDoneMap && weekDoneMap[r.kw] != null ? (weekDoneMap[r.kw] >= 1 ? "done" : weekDoneMap[r.kw] > 0 ? "part" : "") : "" })),
  };
  const dayRows = DAYS.map((d, di) => { const dk = dayKey(macro, week, d);
        /* the day's own prescription: a comeback week's days read at its dose */
        const rxd = rxFor(week, d);
        const sess = sessFor(d, rxd);
        const [n, tot] = daysWork(week, d, rx, rxd, done[dk]); const full = tot > 0 && n >= tot;
        const sl = sleepDay(d, rxd);
        const blank = (MODE.camp || MODE.trans) && !sess;
        const date = row ? addDays(row.mon, di) : null;
        const description = sl ? "SLEEP. No alarm." + (d === "fri" ? " RANGE at home in the evening." : "") : blank ? (MODE.camp ? campBlank(d, rx).h : "The head check holds the transition — nothing until a doctor has cleared you") : !MODE.camp && d === "sat" && rx.test ? "Sprint · jump · throws · squat · bench · pull · tape" : dayLineOf(sess, rxd);
        const pieces = String(description||"").split(" — ");
        const focus = sl ? "Recovery" : blank ? "Rest / transition" : !MODE.camp && d==="sat" && rx.test ? "Test day" : (pieces.length>1?pieces[0]:sess?.n||DSH[d]);
        const detail = !sl&&!blank&&pieces.length>1?pieces.slice(1).join(" — "):description;
        return {d,di,n,tot,full,sl,blank,sess,rxd,date,description,focus,detail,now: !!date && !current.pre && date===dayIso};
      });
  const dayCards = dayRows.map(({d,di,n,tot,full,sl,blank,sess,rxd,date,now,description,focus,detail}) => {
    const minutes = sl || blank ? "" : !MODE.camp && d === "sat" && rx.test ? "TEST DAY" : Math.round(num((lens || {})[d]) > 0 ? num(lens[d]) : dayMinutes(d, rxd)) + (rxd.comeback ? " MIN · COMEBACK" : " MIN");
    const dayHeading = (sess ? sess.n : DSH[d]) + (date ? " · " + shortDate(date) : "") + (sess && sess.pm ? " · PM" : "");
    return (
          <Card key={d} s={{ padding: 0, opacity: blank ? .6 : 1, ...(fighter ? {marginBottom:8,border:"1px solid "+(now?C.accent:C.line)} : {}) }}>
            <button onClick={() => openDay(d)} data-week-session={d} aria-label={dayHeading + (minutes ? ", " + minutes : "") + ", " + description} style={{ display: "flex", width: "100%", alignItems: "center", gap: 12, textAlign: "left", background: "transparent", border: "none", padding: "14px 12px 14px 16px", cursor: "pointer", minHeight: 64 }}>
              {fighter ? <span style={{width:46,flexShrink:0,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:3,alignSelf:"stretch",minHeight:56,borderRadius:RAD.m,background:now?soft(C.accent):C.card2,color:now?C.accent:C.ash}}>
                <span style={Object.assign({},mno,{fontSize:FS.micro,fontWeight:700})}>{d.toUpperCase()}</span>
                <span style={Object.assign({},big,{fontSize:FS.lead,fontWeight:800,color:now?C.accent:C.chalk})}>{date?parseISO(date).getDate():di+1}</span>
              </span> : null}
              <span style={{ flex: 1, minWidth: 0 }}>
                <div style={fighter ? {display:"flex",flexDirection:"column",gap:3} : { display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                  <span style={Object.assign({}, dsp, { fontSize: FS.body, fontWeight: 800, letterSpacing: .4, color: C.chalk })}>{fighter?focus:(sess ? sess.n : DSH[d])}{row && !fighter ? " · " + shortDate(addDays(row.mon, di)) : ""}{sess && sess.pm ? " · PM" : ""}</span>
                  <span style={Object.assign({}, mno, { fontSize: FS.micro, fontWeight: 700, color: C.ash, whiteSpace: fighter ? "normal" : "nowrap" })}>{minutes}</span>
                </div>
                <div style={Object.assign({}, bdy, { fontSize: FS.meta, color: C.ash, marginTop: 4, lineHeight: 1.4 },fighter?{display:"-webkit-box",WebkitBoxOrient:"vertical",WebkitLineClamp:3,overflow:"hidden"}:{})}>{fighter?detail:description}</div>
              </span>
              <span style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, flexShrink: 0, minWidth: 36 }}>
                {full ? <CheckDot ok size={24} /> : null}
                <span data-day-count={d} style={Object.assign({}, mno, { fontSize: FS.micro, fontWeight: 700, color: full ? C.accent : n ? C.warn : C.ash })}>{tot ? (MODE.spp ? Math.min(n, tot) : n) + "/" + tot : ""}</span>
              </span>
              <span aria-hidden="true" style={{ color: C.ring, flexShrink: 0 }}><Icon n="right" size={18} w={2.2} /></span>
            </button>
          </Card>); });
  const planned = dayRows.filter(x=>x.tot>0), finished=planned.filter(x=>x.full).length;
  const visualWeek = <div data-testid="fighter-week-calendar">
    <Card s={{padding:0,overflow:"hidden"}}>
      <div className="o8-fighter-hero o8-performance-hero" style={{padding:14}}>
        <div style={cap()}><span className="o8-fighter-red">WEEK {pos.n}</span> · {isCur?"CURRENT PROGRAMME":"PROGRAMME"}</div>
        <div className="o8-side" style={{display:"flex",alignItems:"baseline",justifyContent:"space-between",gap:8,marginTop:8}}>
          <div style={Object.assign({},dsp,{fontSize:FS.title,fontWeight:800,color:C.chalk})}>Training week</div>
          <div style={{textAlign:"right",flexShrink:0}}><div style={Object.assign({},big,{fontSize:FS.lead,fontWeight:800,color:C.accent,whiteSpace:"nowrap"})}>{finished}/{planned.length}</div><div style={Object.assign({},bdy,{fontSize:FS.micro,color:C.ash})}>days complete</div></div>
        </div>
        <div style={Object.assign({},bdy,{fontSize:FS.meta,color:C.ash,marginTop:3})}>{row?rowDates(row):nav.sub}</div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(7,minmax(0,1fr))",gap:4,marginTop:14}}>
          {dayRows.map(x=><button key={x.d} data-week-day={x.d} onClick={()=>openDay(x.d)} aria-label={"Open "+x.d.toUpperCase()+": "+(x.focus||"Rest or recovery")+(x.now?" — today":"")} style={{minWidth:0,minHeight:82,display:"flex",flexDirection:"column",justifyContent:"center",alignItems:"center",gap:4,padding:"8px 0",borderRadius:RAD.m,background:x.now?soft(C.accent):C.card2,border:"1px solid "+(x.now?C.accent:C.line),color:x.now?C.accent:C.chalk,cursor:"pointer"}}>
            <span style={Object.assign({},mno,{fontSize:FS.micro,fontWeight:700,color:x.now?C.accent:C.ash})}>{x.d.slice(0,2).toUpperCase()}</span>
            <span style={Object.assign({},big,{fontSize:FS.body,fontWeight:800})}>{x.date?parseISO(x.date).getDate():x.di+1}</span>
            <span style={{color:x.full?C.accent:x.n?C.warn:x.sl||x.blank||!x.tot?C.ash:C.chalk,display:"flex"}}><Icon n={x.full?"check":x.sl||x.blank||!x.tot?"moon":x.n?"timer":"bar"} size={17}/></span>
          </button>)}
        </div>
      </div>
    </Card>
    <div style={Object.assign({},dsp,{fontSize:FS.body,fontWeight:800,color:C.chalk,margin:"16px 0 10px"})}>Daily sessions</div>
    {dayCards}
  </div>;
  return (
    <div className="fade">
      <WeekCard nav={nav} />
      {fighter ? visualWeek : null}
      <Card>
        {isCur ? <Chip c={C.accent}>This is the current week</Chip>
          : !setCurrent ? null : <Btn on={() => setCurrent(macro, week)} small>MAKE THIS THE CURRENT WEEK</Btn>}
        <Note s={isCur || setCurrent ? undefined : { marginTop: 0 }}>{phNote(P, rx)}</Note>
      </Card>

      {MODE.camp && !MODE.pre && seg ? <CampWeekTable rows={seg.map((r) => ({ row: r, rx: rxFor(r.kw) }))} week={week} setWeek={(w) => setView({ macro, week: w })} /> : null}
      {MODE.camp && !MODE.pre ? <CampWeekCard rx={rx} dates={rowDates(row)} /> : null}
      {MODE.camp && (rx.tp || rx.fightWeek) ? <FightWeekTable rx={rx} /> : null}
      {MODE.prep ? (
        <Card>
          <Head>What this week actually is</Head>
          <Note s={{ marginTop: 4, marginBottom: 4 }}>{rx.em}</Note>
          <details data-testid="week-numbers"><summary style={WEEK_FOLD}>The week in numbers</summary>
          <Row k="Trap bar and squat" val={PREP_PHASE_NAME[rx.lift] + " · " + rx.sc} />
          {rx.lean && !psqOf(rx) ? null : <Row k={psqOf(rx) && psqOf(rx).fast ? "Speed squat (Wed)" : "Pause squat (Wed)"} val={psqOf(rx) ? (psqOf(rx).fast ? "fast · " : "2-second pause · ") + psqLine(psqOf(rx)) : "none this week"} />}
          <Row k="Romanian deadlift (Sat)" val={rdlOf(rx) ? rdlOf(rx) + " × 6" : "none this week"} />
          <Row k="Monday base" val={rx.base + " min"} />
          <Row k="Tuesday" val={(PENG[rx.e1] || PENG.easy).n} />
          <Row k="Thursday" val={(PENG[rx.e2] || PENG.easy).n} />
          <Row k="Sunday" val={rx.sim ? rx.sim + " × 3 · rest " + rx.rest + "s" + (rx.scored ? " · SCORED" : "") : "The 20-minute test"} />
          <Row k="Sled · Nordics · sprints" val={rx.sled + " × 20 m · " + rx.nor[0] + " × " + rx.nor[1] + " · " + (rx.spr || "90% only")} />
          <Row k="Size block" val={rx.size === "full" ? "Thursday and Sunday — three sets" : rx.size === "half" ? "Thursday and Sunday — two sets" : "none this week"} />
          <Row k="Movement session" val={rx.move ? "Wednesday and Saturday evenings" : "Saturday evenings"} />
          <Row k="Sauna" val={rx.sauna ? "twice — Thursday after the easy thirty, Sunday after the easy hour" : "—"} />
          <Row k="Tests" val={prepTests(rx.doc).join(" · ") || "none"} />
          </details>
        </Card>) : null}
      {MODE.spp ? (
        <Card>
          <Head>What this week actually is</Head>
          <Note s={{ marginTop: 4, marginBottom: 4 }}>{rx.em}</Note>
          <details data-testid="week-numbers"><summary style={WEEK_FOLD}>The week in numbers</summary>
          <Row k="Squat · bench · trap bar" val={rx.profile ? "the profiles — five loads, two fast reps each" : rx.testWeek ? "the top triples — × 1.08 is the new working max" : sppMainLine(rx) + (rx.contrast ? " · three jumps or throws after each double" : "")} />
          <Row k="Landmine push press (Sat)" val={sppPp(rx).sets + " × " + sppPp(rx).reps + " each side, every rep fast"} />
          {rx.lean ? null : <Row k="Pause squat (Thu)" val={sppPsq(rx) ? sppPsq(rx).sets + " × " + sppPsq(rx).reps + " @ " + sppPsq(rx).pct + "%" : "none this week"} />}
          <Row k={rx.fit ? "Flying sprints (Sat, outside)" : "Flying sprints (Thu)"} val={rx.testWeek ? "none this week" : rx.noFlying ? "none — the tendon gate" : sppSprints(rx) + " × 20 m " + (rx.spr90 ? "at 90%" : "flat out")} />
          <Row k="Jumps (Thu)" val={rx.testWeek ? "none this week" : !rx.jump ? "box jumps" : rx.noJumps ? "none — the tendon gate" : jumpOf(rx.jump).n + (rx.restart ? " · one stage down" : "")} />
          <Row k="The intervals (Sat)" val={(spp44Short(rx) ? "3 × 4" : "4 × 4") + (sppTread(rx) ? " on the treadmill at 5%" : "") + (rx.testWeek ? " — the engine test" : "")} />
          <Row k="Bursts (Tue)" val={(rx.bk === "sb4" ? "4" : "8") + " × 6 seconds on the assault bike"} />
          <Row k="Pressure rounds (Tue)" val={sppPrRounds(rx) + " × 3 minutes, straight after the bursts" + (sppArms(rx) ? ", the third minute arms only" + (rx.pr === "pa1" ? "; then the arms-only test" : "") : "")} />
          <Row k="Nasal runs" val={rx.eb ? "Wednesday 30 min · Sunday " + sppSunRun(rx) + " min" : "Wednesday and Sunday · 30 min"} />
          {rx.eb ? <Row k="The easy hour (Sat evening)" val={sppEasyHour(rx) + " min on the bike, nose only" + (rx.lean ? " · not in a week you box on two evenings or more" : "")} /> : null}
          <Row k="Everything else" val={rx.half ? "half the sets, rounded up" : "as written"} />
          <Row k="Tests" val={sppTests(rx.doc, rx.au).join(" · ") || "none"} />
          </details>
        </Card>) : null}
      {MODE.trans ? (
        <Card>
          <Head>{rx.between ? "The easy week between fights" : "The transition"}</Head>
          {rx.between ? null : <Note s={{ marginTop: 4, marginBottom: 10 }}>{TRANSITION_INTRO}</Note>}
          {(rx.between ? BETWEEN_RULES : TRANSITION_RULES).map((r, i) => <Row key={i} k={"Rule " + (i + 1)} val={r} />)}
        </Card>) : null}

      {!fighter ? dayCards : null}
    </div>);
}

/* ================================================================
   TRACK — numbers, progress, body
   ================================================================ */
const LIFT_LOC = { squat: ["sat", "squat"], bench: ["mon", "bench"], tbdl: ["wed", "tbdl"], pp: ["sat", "pushpress"] };
function topSet(e) { if (!e || !e.sets) return null; let m = null; e.sets.forEach((s) => { if (s.ok && num(s.w) != null) m = m == null ? num(s.w) : Math.max(m, num(s.w)); }); return m; }

/* a chart's label in plain words: "w3" is week 3 */
const plainLabel = (l) => String(l).replace(/^m(\d+)w(\d+)$/i, "Cycle $1 week $2").replace(/^M(\d+)·w(\d+)$/, "Cycle $1 week $2").replace(/^M(\d+)$/, "Cycle $1").replace(/^r?w(\d+)$/i, "Week $1");
function Bars({ data, unit }) {
  const rows = (data || []).map((d) => [plainLabel(d[0]), d[1]]);
  if (!rows.length) return <Note s={{ fontStyle: "italic" }}>Nothing logged yet.</Note>;
  if (rows.length === 1) return <Note>{rows[0][0]} · <span style={{ color: C.chalk, fontWeight: 700 }}>{rows[0][1]}{unit ? " " + unit : ""}</span> · the line starts with the second reading.</Note>;
  return <Trend data={rows} unit={unit} h={120} />;
}

/* The erg outputs, gathered by session type, so the same session is only
   ever read against another one of its own kind. */
const ERG_TYPE_NAME = { vo2: "4-minute intervals", vo2s: "4-minute intervals · 3 × 4", sb: "6-second bursts", sb4: "6-second bursts · four", pr: "Pressure rounds", pr2: "Pressure rounds · two", pa: "Pressure rounds · arms-only third minute", pa1: "Pressure rounds · one round", pa2: "Pressure rounds · two, arms-only third minute", arm3: "The arms-only test", mod: "Moderate intervals", lac: "40-second repeats", lac2: "40-second repeats · 2 × 6",
  rz: "Repeat bursts", rz1: "Repeat bursts · one set", rz3: "Repeat bursts · one set", tempo: "Tempo intervals", thr: "Threshold",
  erg: "Rounds on the erg", fp: "Fight-pace rounds", easy: "Easy", easy15: "Easy flush", sim: "The simulation", t20: "The 20-minute test" };
/* `camp` is the view: true for the camp, "prep" for Prep, false for the
   classic, which reads its current macrocycle only. A session's type is
   the one saved with it when it was logged, else the week's own. */
function ergByType(log, camp, L, macro) {
  const out = {};
  const push = (type, label, week, total, d) => { if (total == null) return;
    const r = (out[type] = out[type] || { n: ERG_TYPE_NAME[type] || type, rows: [] }); r.rows.push({ label, week, v: r1(total), d: d || null }); };
  Object.keys(log || {}).forEach((k) => {
    if (k.indexOf("_erg") < 0) return;
    const p = parseKey(k); if (!p) return;
    if (!inScope(camp, p.macro)) return;
    if (scopeOf(camp) === "fighter" && String(p.macro) !== String(macro)) return;
    const base = p.id.replace(/_erg$/, ""), e = log[k] || {};
    const wk = () => (MAC_PROGRAM[p.macro] && String(p.macro) !== String(MODE.mac) ? seasonRxFor(p.macro, p.week, true) : rxFor(p.week));
    const type = /fs$/.test(base) ? "sim" : /bike20$/.test(base) ? "t20"
      : base === "cond" || base === "c_eng1" || base === "p_e1" ? e.kind || wk().eng || wk().eng1 || wk().e1
      : base === "cond2" || base === "c_eng2" || base === "p_e2" ? e.kind || wk().eng2 || wk().e2
      : base === "s_44" ? e.kind || wk().e
      : base === "s_burst" ? e.kind || wk().bk
      : base === "s_press" ? e.kind || wk().pr
      : base === "s_arm3" ? "arm3" : null;
    if (!type) return;
    push(type, "w" + p.week, p.week, ergTotal(e.v || []), e.d || keyDate(p));
  });
  Object.keys(out).forEach((t) => out[t].rows.sort((a, b) => a.week - b.week));
  return out;
}
/* one session type's totals as a chart's rows: the day it was done, the number, and where the day sits in time */
const ergChart = (t) => t.rows.map((r) => [r.d ? shortDate(r.d) : "Week " + r.week, r.v, r.d ? parseISO(r.d).getTime() / 86400000 : null]);
const BURST_TYPES = ["sb", "sb4"];
/* THE WEEKS, A ROW EACH: a square a day, filled when the day's session was done */
function SessionGrid({ macro, week, L, done }) {
  const seg = MODE.mac ? segmentOf(seasonRow(macro, week)) : null;
  const weeks = seg && seg.length ? seg.map((r, i) => ({ w: r.kw, n: r.idx || i + 1 })) : Array.from({ length: L }, (_, i) => ({ w: i + 1, n: i + 1 }));
  return (
    <div data-testid="session-grid">
      <div style={{ display: "flex", alignItems: "center", gap: 4, marginBottom: 6 }}>
        <span style={{ width: 26 }} />
        {DAYS.map((d) => <span key={d} style={Object.assign({}, mno, { flex: 1, textAlign: "center", fontSize: FS.micro, fontWeight: 700, color: C.ash })}>{DSH[d][0]}</span>)}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {weeks.map((x) => { const rx = rxFor(x.w), here = x.w === week;
          return (
            <div key={x.w} style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <span style={Object.assign({}, mno, { width: 26, fontSize: FS.micro, fontWeight: here ? 700 : 500, color: here ? C.chalk : C.ash })}>{x.n}</span>
              {DAYS.map((d) => { const [n, tot] = daysWork(x.w, d, rx, null, done[dayKey(macro, x.w, d)]), f = tot ? n / tot : 0;
                return <span key={d} data-grid-cell={f >= 1 ? "done" : f > 0 ? "part" : tot ? "todo" : "rest"} style={{ flex: 1, height: 16, borderRadius: 3, background: tot === 0 ? "transparent" : f >= 1 ? C.accent : f > 0 ? soft(C.warn) : soft(C.chalk) }} />; })}
            </div>); })}
      </div>
      <div style={{ display: "flex", gap: 14, marginTop: 10, flexWrap: "wrap" }}>
        {[["Done", C.accent], ["Part done", soft(C.warn)], ["To do", soft(C.chalk)]].map((k) => <span key={k[0]} style={Object.assign({}, bdy, { display: "flex", alignItems: "center", gap: 6, fontSize: FS.micro, color: C.ash })}><span style={{ width: 12, height: 12, borderRadius: 3, background: k[1] }} />{k[0]}</span>)}
      </div>
    </div>);
}

function Track({ current, maxes, onSetMax, maxHist, log, body, addBody, done, L, calis, camp, prog, view: viewIn, title, rangeWeeks, rangeGet, moveWeeks, moveGet, moveEnds, campRows, fight, sub: subIn, setSub: setSubIn, st, morning, photos, setPhotos, fuel, dateOf, dayIso, photoDay, ergUnit, tape, setTape, fuelPhase, weightOn, weekStats, onWeigh, todayIso, sessionEvidence, sensorTrends = null }) {
  const [subOwn, setSubOwn] = useState("dash");
  const sub = subIn || subOwn;
  const setSub = (x) => { setSubOwn(x); if (setSubIn) setSubIn(x); };
  const [edit, setEdit] = useState({});
  const [guidedMax,setGuidedMax]=useState({});
  const [tp, setTp] = useState({});
  /* the row of pages scrolls sideways: bring the chosen one into the middle of it */
  const pagesRef = useRef(null);
  useEffect(() => { const row = pagesRef.current, el = row && row.querySelector("[data-on]");
    if (row && el) row.scrollLeft = el.offsetLeft - (row.clientWidth - el.offsetWidth) / 2; }, [sub]);
  const fighterProgress = true;
  const macro = current.macro;
  /* whose weeks the charts read: the camp's, Prep's or the classic's */
  const view = viewIn !== undefined ? viewIn : camp;
  const testVal = (m, id) => { const e = log["m" + m + "w16-test-" + id]; return e ? num(e.w) : null; };
  const fade = (m, w) => { const a = log["m" + m + "w" + w + "-sun-fs_rd1"], b = log["m" + m + "w" + w + "-sun-fs_rd6"];
    return a && b && num(a.w) && num(b.w) ? (num(a.w) - num(b.w)) / num(a.w) * 100 : null; };
  /* the pages, in plain words */
  const scope = scopeOf(view);
  const PAGES = [["dash", "Overview"], ["numbers", "Lifts"], ["sprints", "Sprints"], ["measure", "Fitness"], ["body", "Body"], ["photos", "Photos"], ["ref", "Weigh-in"], ["calis", "Calisthenics"], ["range", "Movement"]]
    .concat(camp ? [["camp", "Camp"]] : []).concat(scope === "fighter" ? [["progress", "Test days"]] : []);
  /* body weight: every weight on file, and the target it is heading for */
  const wRows = weightSeries({ morning, tape, body, fuel });
  const wGoal = num(((st || {}).season || {}).limit) || 76;
  const wLast = wRows[wRows.length - 1], wPrev = wRows[wRows.length - 2];
  const mLast = (f) => { const ds = Object.keys(morning || {}).filter((d) => !hasSensorMorningField(morning[d],f)&&num((morning[d] || {})[f]) != null).sort(); return ds.map((d) => num(morning[d][f])); };
  const rhr = mLast("rhr"), hrv = mLast("hrv");
  const dOf = (xs) => (xs.length > 1 ? xs[xs.length - 1] - xs[xs.length - 2] : null);
  const erg = ergByType(log, view, L, current.macro);
  const bursts = BURST_TYPES.filter((t) => erg[t]).map((t) => ({ n: erg[t].n, rows: ergChart(erg[t]) }));
  /* (brief 67) the seven-morning average, worked out as TODAY's scales row does */
  const wTrend = weightTrend(morningKgs(morning), todayIso);
  const weightCard = <WeightCard rows={wRows} goal={wGoal} today={todayIso} onAdd={onWeigh} trend={wTrend} />;
  /* a box's number, session by session; and the cards for the ones that have any */
  const box = (id, field) => boxSeries(log, id, view, keyDate, field);
  const charts = (list) => { const got = list.filter((x) => x.data.length), none = list.filter((x) => !x.data.length);
    return (
      <div>
        {got.map((x) => <ChartCard key={x.title} title={x.title} data={x.data} unit={x.unit} dir={x.dir} note={x.note} fmt={x.fmt} icon={x.icon} />)}
        {none.length ? (
          <Card>
            <Eye>{got.length ? "Still to come" : "Nothing logged yet"}</Eye>
            <Note c={C.chalk} s={{ marginTop: 0 }}>{none.map((x) => x.title).join(" · ")}</Note>
            <Note>Each one draws its own line here once it has been logged on its card.</Note>
          </Card>) : null}
      </div>); };
  const overviewReports=(<div>
          {!fighterProgress ? <BetterCard log={log} st={st || {}} camp={view} weights={wRows} maxes={maxes} maxHist={maxHist} today={todayIso} /> : null}
          {/* (brief 67) this week against last, and each lift's best set in each of the last four weeks */}
          <WeekAgainstCard log={log} isoOf={keyDate} today={todayIso} modeOf={setMode} nameOf={liftName} bw={num(body && body[0] && body[0].bw) || 80} trend={wTrend} />
          <BestSetsCard log={log} isoOf={keyDate} today={todayIso} modeOf={setMode} nameOf={liftName} bw={num(body && body[0] && body[0].bw) || 80} />
  </div>);
  const overviewStats=(<div>
          <StatRow>
            <Stat testid="stat-weight" label="Body weight" value={wLast ? String(Math.round(wLast.kg * 10) / 10) : null} unit="kg" values={wRows.slice(-12).map((r) => r.kg)}
              d={wLast && wPrev ? wLast.kg - wPrev.kg : null} good={wLast && wPrev && Math.abs(wLast.kg - wPrev.kg) > 1e-9 ? (wLast.kg > wGoal ? wLast.kg < wPrev.kg : wLast.kg > wPrev.kg) : null} sub="No weight yet" on={() => setSub("body")} />
            <Stat testid="stat-week" label="This week" value={weekStats ? weekStats.done + " / " + weekStats.planned : null} sub="sessions done" />
          </StatRow>
          <StatRow>
            <Stat testid="stat-rhr" label="Resting pulse" value={rhr.length ? String(rhr[rhr.length - 1]) : null} unit="bpm" values={rhr.slice(-12)} d={dOf(rhr)} good={dOf(rhr) == null || Math.abs(dOf(rhr)) < 1e-9 ? null : dOf(rhr) < 0} sub="Not logged yet" />
            <Stat testid="stat-hrv" label="HRV" value={hrv.length ? String(hrv[hrv.length - 1]) : null} unit="ms" values={hrv.slice(-12)} d={dOf(hrv)} good={dOf(hrv) == null || Math.abs(dOf(hrv)) < 1e-9 ? null : dOf(hrv) > 0} sub="Not logged yet" />
          </StatRow>
  </div>);
  return (
    <div>
      <div ref={pagesRef} data-testid="track-pages" className={fighterProgress?"":"o8-row"} style={fighterProgress?{display:"flex",flexDirection:"column",gap:7,margin:"0 0 14px"}:{display:"flex",gap:8,margin:"0 -16px 14px",padding:"2px 16px"}}>
        {fighterProgress?<>
          <div data-testid="primary-progress-tabs" role="group" aria-label="Primary progress sections" style={{display:"grid",gridTemplateColumns:"1.18fr .83fr 1fr 1fr .82fr",gap:4}}>
            {PAGES.slice(0,5).map(x=><button key={x[0]} onClick={()=>setSub(x[0])} aria-pressed={sub===x[0]} data-on={sub===x[0]?"1":undefined} style={{...dsp,minWidth:0,whiteSpace:"nowrap",fontSize:FS.meta,fontWeight:700,minHeight:48,padding:"8px 2px",borderRadius:RAD.s,background:sub===x[0]?C.accent:soft(C.ash),color:sub===x[0]?C.on:C.chalk,border:"1px solid "+C.line,cursor:"pointer"}}>{x[1]}</button>)}
          </div>
          <details data-testid="more-progress-measures" key={PAGES.slice(5).some(x=>x[0]===sub)?"on":"off"} open={PAGES.slice(5).some(x=>x[0]===sub)||undefined} aria-label="More progress measures">
            <summary style={{...bdy,fontSize:FS.meta,color:C.ash,fontWeight:700,minHeight:44,padding:"12px 4px",cursor:"pointer",boxSizing:"border-box"}}>{PAGES.slice(5).map(x=>x[1]).join(" · ")}</summary>
            <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:"0 10px"}}>{PAGES.slice(5).map(x=><button key={x[0]} onClick={()=>setSub(x[0])} aria-current={sub===x[0]?"page":undefined} style={{...bdy,display:"flex",alignItems:"center",justifyContent:"space-between",textAlign:"left",fontSize:FS.meta,fontWeight:sub===x[0]?800:600,minHeight:44,padding:"4px 4px",border:"none",borderBottom:"1px solid "+C.line,background:"transparent",color:sub===x[0]?C.accent:C.chalk,cursor:"pointer"}}>{x[1]}<span aria-hidden="true" style={{color:C.ash}}>›</span></button>)}</div>
          </details>
        </>:PAGES.map(x => <button key={x[0]} onClick={()=>setSub(x[0])} data-on={sub===x[0]?"1":undefined} aria-pressed={sub===x[0]} style={{...dsp,flex:"0 0 auto",fontSize:FS.meta,fontWeight:700,letterSpacing:.2,padding:"10px 16px",borderRadius:999,cursor:"pointer",minHeight:48,whiteSpace:"nowrap",background:sub===x[0]?C.accent:soft(C.ash),color:sub===x[0]?C.on:C.chalk,border:"none"}}>{x[1]}</button>)}
      </div>

      {sub === "dash" ? (
        <div data-testid="overview">
          {fighterProgress ? <BetterCard log={log} st={st || {}} camp={view} weights={wRows} maxes={maxes} maxHist={maxHist} today={todayIso} fighter body={body} morning={morning} weekStats={weekStats} isoOf={keyDate} modeOf={setMode} bw={num(body && body[0] && body[0].bw) || 80} onOpen={setSub} sessionEvidence={sessionEvidence} /> : null}
          {sensorTrends}
          {/* the cards above answer the question. Everything else that's kept is here, a tap away */}
          <details data-testid="overview-more" className="o8-workout-disclosure"><summary style={{...dsp,color:C.chalk,minHeight:48,padding:"13px 2px",fontSize:FS.body,fontWeight:700,cursor:"pointer",boxSizing:"border-box"}}>More detail</summary>
          {fighterProgress ? <>{overviewStats}{weightCard}{overviewReports}</> : <>{overviewReports}{overviewStats}{weightCard}</>}
          <Card>
            <div style={Object.assign({}, dsp, { fontSize: FS.body, fontWeight: 700, color: C.chalk, marginBottom: 12 })}>Sessions done, week by week</div>
            <SessionGrid macro={macro} week={current.week} L={L} done={done} />
          </Card>
          <Dashboard log={log} morning={morning || {}} st={st || {}} camp={view} body={body} fuel={fuel} dateOf={dateOf} weights={wRows} />
          </details>
        </div>) : null}

      {sub === "sprints" ? <SprintsPage log={log} view={view} isoOf={keyDate} bursts={bursts} unit={ergUnitLabel(ergUnit)} /> : null}

      {sub === "ref" ? <Referee tape={tape || []} setTape={setTape} phase={fuelPhase} weightOn={weightOn} /> : null}

      {sub === "photos" ? <PhotosView photos={photos || {}} setPhotos={setPhotos} camp={camp} week={current.week} dayIso={dayIso} isPhotoDay={photoDay} /> : null}

      {sub === "measure" ? (
        <div data-testid="fitness-page">
          {charts(Object.keys(erg).filter((t) => BURST_TYPES.indexOf(t) < 0).map((t) => ({ title: erg[t].n + " · the session's total", data: ergChart(erg[t]), unit: ergUnitLabel(ergUnit), dir: "up", icon: "heart" }))
            .concat(scope === "spp" ? [
              { title: "The 4 × 4 on the treadmill · distance", data: box("s_44", "w"), unit: "km", dir: "up", icon: "heart" },
              { title: "Nasal run · distance", data: box("s_run", "w"), unit: "km", dir: "up", icon: "heart" },
              { title: "Nasal run · average heart rate", data: box("s_run", "hr"), unit: "bpm", dir: "down", icon: "heart", note: "The same distance at a lower heart rate is the base growing." },
              { title: "Broad jump · best distance", data: box("s_bj", "w"), unit: "cm", dir: "up", icon: "bolt" },
              { title: "Rotational throw · best distance", data: box("s_rthrow", "w"), unit: "m", dir: "up", icon: "bolt" },
            ] : [])
            .concat([{ title: "Recovery heart rate · the drop over a minute", data: SETTLE_IDS.reduce((a, id) => a.concat(box(id + "_drop", "w")), []).sort((x, y) => (x[2] || 0) - (y[2] || 0)), unit: "bpm", dir: "up", icon: "heart",
              note: "The heart rate at the end of the last interval against the heart rate sixty seconds later. Bigger is better, and it moves with the base." }]))}
        </div>) : null}

      {sub === "camp" ? <CampNumbers rows={campRows} log={log} maxes={maxes} onSetMax={onSetMax} /> : null}

      {sub === "numbers" ? (
        <div>
          <Card ac={C.brass}>
            <div style={{display:"flex",alignItems:"center",gap:4}}><div style={{flex:1}}><Eye c={C.brass} s={{marginBottom:0}}>Your working maxes</Eye></div><HelpLink topic="targets"/></div>
            {import.meta.env.MODE==="native"&&!MAXES.some(m=>num(maxes[m[0]]))?<Note>New to lifting? Leave these blank and log what you lift.</Note>:null}
            {MAXES.map((m) => { const cur = num(maxes[m[0]]); const h = maxHist.filter((x) => x.lift === m[0]);
              return (
                <div key={m[0]} style={{ padding: "10px 0", borderBottom: "1px solid " + C.line }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ flex: 1 }}>
                      <div style={Object.assign({}, bdy, { fontSize: 18, fontWeight: 600, color: C.chalk })}>{m[1]}</div>
                      <div data-testid="max-when" style={Object.assign({}, bdy, { fontSize: 15, color: C.ash, marginTop: 2 })}>{h.length ? "Last set " + shortDate(h[0].d) + (h[0].src ? " · " + h[0].src : "") : cur ? "Entered by hand" : MODE.mac ? "Not set — enter the working max" : "Not set — week 1 finds it, or enter a number"}</div>
                    </span>
                    <span style={Object.assign({}, big, { fontSize: 22, fontWeight: 700, color: cur ? C.chalk : C.ash, whiteSpace: "nowrap" })}>{cur ? cur : "—"}{cur ? <span style={Object.assign({}, mno, { fontSize: 15, fontWeight: 600, color: C.ash })}> kg</span> : null}</span>
                  </div>
                  <details open={!cur||undefined}><summary style={{...dsp,fontSize:FS.meta,fontWeight:700,color:C.accent,minHeight:44,padding:"12px 0",cursor:"pointer",boxSizing:"border-box"}}>{cur?"Change":"Enter it"}</summary>
                  <div style={{ display: "flex", gap: 6, marginTop: 2 }}>
                    <div style={{ flex: 1 }}><Fld v={edit[m[0]]} on={(val) => setEdit(Object.assign({}, edit, { [m[0]]: val }))} ph={guidedMax[m[0]]?"Known 3-rep weight (kg)":MODE.mac ? "set of 3 × 1.08 (kg)" : "new max (kg)"} /></div>
                    <Btn small c={C.brass} dis={!num(edit[m[0]])} on={() => { onSetMax(m[0], guidedMax[m[0]]?topMax(num(edit[m[0]])):num(edit[m[0]]), guidedMax[m[0]]?"clean triple × 1.08":"entered by hand"); setEdit(Object.assign({}, edit, { [m[0]]: "" })); }}>SAVE</Btn>
                  </div>
                  {import.meta.env.MODE==="native"?<><Btn small c={C.ash} s={{marginTop:7}} on={()=>{setGuidedMax(x=>({...x,[m[0]]:!x[m[0]]}));setEdit(x=>({...x,[m[0]]:""}));}}>{guidedMax[m[0]]?"ENTER WORKING MAX DIRECTLY":"HELP CALCULATE"}</Btn>
                  {guidedMax[m[0]]?<Note>Use a weight you already lifted for 3 clean reps with 1–2 left. No new heavy test needed.{num(edit[m[0]])?" Working max: "+topMax(num(edit[m[0]]))+" kg.":""}</Note>:null}</>:null}
                  </details>
                  {h.length > 1 ? <div data-testid="max-history" style={Object.assign({}, mno, { fontSize: 14, color: C.ash, marginTop: 8 })}>{h.slice(0, 4).map((x) => x.kg + " kg").join(" ← ")}</div> : null}
                </div>);
            })}
            {/* the rule in one line where the numbers are; how it's worked out is one tap away */}
            <Note>Your heaviest clean set of 3, times 1.08. Never a best single.</Note>
            <details data-testid="max-rule"><summary style={WEEK_FOLD}>How to work it out</summary>
              {MODE.mac ? <Note s={{ marginTop: 0 }}>{SEASON_MAXES_RULE}</Note>
                : <Note s={{ marginTop: 0 }}>{FIGHTER_MAXES_RULE}</Note>}
            </details>
          </Card>
          {camp ? <Note c={C.ash} s={{ fontStyle: "italic" }}>Camp Mode is on: the camp loads from working weights, not these. Your maxes wait here, untouched, until the switch goes off.</Note> : null}
          <LiftsCharts log={log} view={view} isoOf={keyDate} nameOf={(id) => LIFT_NAME[id] || exerciseDisplayName(id)} added={(id) => ADD_ITEMS.indexOf(id) >= 0}
            mains={camp ? [["c_squat", "Back squat"], ["c_bench", "Bench press"], ["c_tbdl", "Trap bar deadlift"]] : [["squat", "Back squat"], ["bench", "Bench press"], ["tbdl", "Trap bar deadlift"]]} />
          <BarSpeedTrack log={log} camp={view} />
          {scopeOf(view) !== "fighter" ? null : (
          <Card ac={C.cobalt}>
            <Eye c={C.cobalt}>Fight-sim fade — scored weeks 4, 9 and 14</Eye>
            {[4, 9, 14].map((w) => { const f = fade(macro, w);
              return <div key={w} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid " + C.line }}>
                <span style={Object.assign({}, bdy, { fontSize: 14, color: C.chalk })}>Week {w}</span>
                <span style={Object.assign({}, mno, { fontSize: 14, fontWeight: 700, color: f == null ? C.ash : f <= 5 ? C.accent : f <= 10 ? C.warn : C.bad })}>{f == null ? "—" : f.toFixed(1) + "% drop"}</span></div>; })}
            <Note>Round 6 against round 1. Under 5% is excellent, under 10% is the standard. The whole game is pushing it toward zero.</Note>
          </Card>)}
        </div>) : null}

      {sub === "progress" ? (
        <div>
          <Card ac={C.moss}>
            <Eye c={C.moss}>Test day, macrocycle by macrocycle</Eye>
            <Note s={{ marginTop: 0 }}>Every week-16 test, charted. Target +3–6% on the lifts, +3–5% on throws and jump, 1–3% off the sprint — fresh, three times a year.</Note>
          </Card>
          {TESTS.filter((t) => !t.opt).map((t) => {
            const h = []; for (let m = 1; m <= macro; m++) { if (t.sun) { const b0 = log["m" + m + "w1-sun-bike20"]; if (b0 && num(b0.w) != null) h.push(["M" + m + "·w1", num(b0.w)]); const b1 = log["m" + m + "w16-sun-bike20"]; if (b1 && num(b1.w) != null) h.push(["M" + m + "·w16", num(b1.w)]); continue; } const val = testVal(m, t.id); if (val != null) h.push(["M" + m, val]); }
            const d = h.length > 1 ? (h[h.length - 1][1] - h[h.length - 2][1]) / h[h.length - 2][1] * 100 : null;
            const good = d == null ? null : t.dir === "down" ? d < 0 : d > 0;
            return (
              <Card key={t.id}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                  <span style={Object.assign({}, bdy, { fontSize: 15, fontWeight: 600, color: C.chalk })}>{t.n}</span>
                  <span style={Object.assign({}, mno, { fontSize: 14, color: d == null ? C.ash : good ? C.moss : C.oxide })}>{d == null ? "" : (d > 0 ? "+" : "") + d.toFixed(1) + "%"}</span>
                </div>
                <Bars data={h} color={C.brass} />
              </Card>);
          })}
          <Card ac={C.brass}>
            <Eye c={C.brass}>Top sets this macrocycle</Eye>
            {MAXES.map((m) => { const loc = LIFT_LOC[m[0]]; const h = [];
              for (let w = 1; w <= L; w++) { const ts = topSet(log["m" + macro + "w" + w + "-" + loc[0] + "-" + loc[1]]); if (ts != null) h.push(["w" + w, ts]); }
              return <div key={m[0]} style={{ marginBottom: 6 }}><div style={Object.assign({}, bdy, { fontSize: 14, fontWeight: 600, color: C.chalk })}>{m[1]}</div>{h.length ? <Bars data={h.slice(-8)} /> : <Note s={{ fontStyle: "italic", marginTop: 2 }}>No sets confirmed yet.</Note>}</div>; })}
          </Card>
          <Card ac={C.cobalt}>
            <Eye c={C.cobalt}>Sessions completed — macrocycle {macro}</Eye>
            <div style={{ display: "flex", flexDirection: "column", gap: 3, marginTop: 4 }}>
              {Array.from({ length: L }, (_, i) => i + 1).map((w) => { const rx = rxFor(w);
                return (
                  <div key={w} style={{ display: "flex", alignItems: "center", gap: 4 }}>
                    <span style={Object.assign({}, mno, { fontSize: 14, color: C.ash, width: 20 })}>{w}</span>
                    {DAYS.map((d) => { const [n, tot] = daysWork(w, d, rx, null, done[dayKey(macro, w, d)]);
                      const f = tot ? n / tot : 0;
                      return <div key={d} style={{ flex: 1, height: 12, borderRadius: 2, background: tot === 0 ? "transparent" : f >= 1 ? C.accent : f > 0 ? soft(C.warn) : C.card, border: "1px solid " + C.line }} />; })}
                  </div>);
              })}
            </div>
            <div style={Object.assign({}, mno, { fontSize: 14, color: C.ash, marginTop: 5, display: "flex", justifyContent: "space-between" })}>{DAYS.map((d) => <span key={d} style={{ flex: 1, textAlign: "center" }}>{DSH[d][0]}</span>)}</div>
          </Card>
          <Card ac={C.oxide}>
            <Eye c={C.oxide}>If a test stalls — two macrocycles flat, not one</Eye>
            {[["Max strength", "Block 2 wasn't heavy enough, or Block 1 didn't build enough. Add a set to the main lifts in weeks 1–4."],
              ["Speed / jump", "Block 3 carried fatigue in. Make week 10's easy week genuinely easy."],
              ["Size", "Not programming. Volume or food."],
              ["Fight-sim fade", "Aerobic base eroded. Guard both bike sessions and the fight rounds — they are the engine now that Friday is a sleep day."],
              ["Everything", "Recovery, not programming. Take a full week off."]].map((r) => (
              <div key={r[0]} style={{ padding: "8px 0", borderBottom: "1px solid " + C.line }}>
                <div style={Object.assign({}, bdy, { fontSize: 14, fontWeight: 600, color: C.chalk })}>{r[0]}</div>
                <div style={Object.assign({}, bdy, { fontSize: 14, color: C.ash, marginTop: 2, lineHeight: 1.45 })}>{r[1]}</div>
              </div>))}
          </Card>
        </div>) : null}

      {sub === "body" ? (
        <div data-testid="body-page">
          {weightCard}
          {charts([["arm", "Arm"], ["sh", "Shoulders"], ["wa", "Waist"]].map((k) => ({ title: k[1], unit: "cm", icon: "body",
            data: (body || []).filter((e) => e && e.d && num(e[k[0]]) != null).slice().sort((a, b) => (a.d < b.d ? -1 : 1)).map((e) => [shortDate(e.d), num(e[k[0]]), parseISO(e.d).getTime() / 86400000]) })))}
          <Card ac={C.violet}>
            <Eye c={C.violet}>Tape — every 4–6 weeks</Eye>
            <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
              {[["bw", "WEIGHT"], ["arm", "ARM"], ["sh", "SHOULDERS"]].map((k) => <div key={k[0]} style={{ flex: 1 }}><Lab>{k[1]}</Lab><Fld v={tp[k[0]]} on={(val) => setTp(Object.assign({}, tp, { [k[0]]: val }))} ph="—" /></div>)}
            </div>
            <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
              {[["ch", "CHEST"], ["nk", "NECK"], ["wa", "WAIST"]].map((k) => <div key={k[0]} style={{ flex: 1 }}><Lab>{k[1]}</Lab><Fld v={tp[k[0]]} on={(val) => setTp(Object.assign({}, tp, { [k[0]]: val }))} ph="—" /></div>)}
            </div>
            <Btn c={C.violet} fill s={{ width: "100%" }} dis={!num(tp.bw)} on={() => { addBody(tp); setTp({}); }}>SAVE MEASUREMENTS</Btn>
            <Note>If the waist climbs faster than shoulders and arms, cut 100–150 kcal. If bodyweight drifts down with training unchanged, eat more.</Note>
          </Card>
          {body.slice(0, 8).map((e, i) => (
            <Card key={i} s={{ padding: "10px 14px" }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={Object.assign({}, mno, { fontSize: 14, color: C.ash })}>{e.d}</span>
                <span style={Object.assign({}, mno, { fontSize: 14, color: C.chalk })}>{e.bw} kg{e.arm ? " · arm " + e.arm : ""}{e.wa ? " · waist " + e.wa : ""}</span>
              </div>
            </Card>))}
        </div>) : null}

      {sub === "calis" ? (
        <div>
          <Card ac={C.brass}>
            <Eye c={C.brass}>Calisthenics — where each line stands</Eye>
            <Note c={C.chalk} s={{ marginTop: 0 }}>{CALIS_INTRO}</Note>
            {camp ? <Note c={C.oxide} bold>CAMP MODE — the lines run at your current levels on the days below. Half the sets in week 5, holds only from week 9. The handstand is in your home block, not on the camp's clock.</Note> : null}
          </Card>
          {/* (brief 63) only the lines this programme trains, on its own days */}
          {linesFor(prog).map((ln) => { const lev = curLevel(calis, ln.id); const own = ownedDate(calis, ln.id, lev.i);
            const hist = (calis && calis.owned && calis.owned[ln.id]) || {};
            return (
              <Card key={ln.id} ac={ln.c}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
                  <span style={Object.assign({}, dsp, { fontSize: 18, fontWeight: 800, letterSpacing: .4, color: C.chalk })}>{ln.n}</span>
                  <Chip>LEVEL {lev.l} / {ln.levels.length}</Chip>
                </div>
                <div style={Object.assign({}, bdy, { fontSize: 15, color: C.ash, marginTop: 3 })}>{ln.where}</div>
                <Note c={C.chalk}>{levelText(ln.id, lev, current.week, ln.frontOnly)}</Note>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, marginTop: 9, paddingTop: 8, borderTop: "1px solid " + C.line }}>
                  <span style={cap()}>OWNED</span>
                  <span style={Object.assign({}, mno, { fontSize: 15, fontWeight: own ? 700 : 400, color: own ? C.accent : C.ash })}>{own ? fmtDate(own) : "not yet"}</span>
                </div>
                {Object.keys(hist).length ? <div style={Object.assign({}, mno, { fontSize: 14, color: C.ash, marginTop: 6 })}>
                  {Object.keys(hist).sort((a, b) => Number(a) - Number(b)).map((k) => "L" + ln.levels[Number(k)].l + " " + hist[k]).join(" · ")}
                </div> : null}
              </Card>); })}
        </div>) : null}

      {sub === "range" ? <div><MoveTrack weeks={moveWeeks || []} get={moveGet} ends={moveEnds} /><RangeTrack weeks={rangeWeeks || []} get={rangeGet} /></div> : null}
    </div>);
}

/* ================================================================
   PLAN — both documents, read offline, with a table of contents
   ================================================================ */
import CAMP_DOC_TEXT from "../optimal-8-camp.md?raw";
const PLAN_DOCS = [
  ["prep", "Prep", C.moss, () => import("../optimal-8-prep.md?raw").then(m => m.default)], ["camp", "Camp", C.brass, () => Promise.resolve(CAMP_DOC_TEXT)], ["spp", "Strength & Power", C.oxide, () => import("../optimal-8-strength-power-physique.md?raw").then(m => m.default)], ["move", "Move", C.violet, () => import("../optimal-8-move.md?raw").then(m => m.default)],
  ["fuel", "Fuel · Fighter", C.brass, () => import("../fuel-optimal-8-fighter.md?raw").then(m => m.default)], ["menu", "The menu", C.brass, () => import("../fuel-the-menu.md?raw").then(m => m.default)],
  ["menub", "Menu B + water", C.cobalt, () => import("../fuel-menu-b.md?raw").then(m => m.default)], ["fseason", "Fuel · Season", C.moss, () => import("../fuel-season.md?raw").then(m => m.default)],
];
const DOCUMENT_CACHE = new Map([["camp", CAMP_DOC_TEXT]]);
const loadGuideText = () => Promise.all([import("../guide.md?raw"),import("../guide-fuel.md?raw")]).then(([a,b])=>a.default+"\n\n"+b.default);
function useDocument(key, loader) {
  const [attempt,setAttempt] = useState(0);
  const [state,setState] = useState(()=>({key,text:DOCUMENT_CACHE.get(key)??null,error:false}));
  useEffect(()=>{
    let live=true;
    const cached=DOCUMENT_CACHE.get(key);
    if(cached!=null){setState({key,text:cached,error:false});return ()=>{live=false;};}
    setState({key,text:null,error:false});
    loader().then(text=>{
      if(typeof text!=="string")throw new Error("Document did not load");
      DOCUMENT_CACHE.set(key,text);if(live)setState({key,text,error:false});
    }).catch(()=>{if(live)setState({key,text:null,error:true});});
    return ()=>{live=false;};
  },[key,attempt]);
  const actual=state.key===key?state:{key,text:DOCUMENT_CACHE.get(key)??null,error:false};
  return {...actual,retry:()=>setAttempt(n=>n+1)};
}
function DocumentStatus({state}) {
  return <Card>
    {state.error ? <><Note c={C.chalk} s={{marginTop:0}}>This document could not be loaded. Your programme and records are safe.</Note><Btn fill s={{marginTop:10,width:"100%"}} on={state.retry}>TRY AGAIN</Btn></> :
      <div data-testid="doc-loading" role="status" aria-busy="true"><Eye>Loading document…</Eye><div className="o8-skel" style={{height:96,borderRadius:RAD.m}}/></div>}
  </Card>;
}
function LiveGuide(props) {
  const state=useDocument("guide",loadGuideText);
  return <GuideView {...props} md={state.text} after={state.text==null?<DocumentStatus state={state}/>:null}/>;
}
function PlanView({ program, title }) {
  const [doc, setDoc] = useState(program === "camp" ? "camp" : program === "spp" ? "spp" : "prep");
  const D0 = PLAN_DOCS.find((x) => x[0] === doc) || PLAN_DOCS[0];
  const documentState=useDocument(D0[0],D0[3]);
  /* the programme being run leads the row, so its pages need no scroll */
  const mine = program === "camp" ? "camp" : program === "spp" ? "spp" : "prep";
  const docs = PLAN_DOCS.filter((x) => x[0] === mine).concat(PLAN_DOCS.filter((x) => x[0] !== mine));
  return (
    <div>
      <div data-testid="plan-docs" className="o8-row" style={{ display: "flex", gap: 8, margin: "0 -16px 12px", padding: "2px 16px" }}>
        {docs.map((x) => (
          <button key={x[0]} onClick={() => setDoc(x[0])} aria-pressed={doc === x[0]}
            style={Object.assign({}, dsp, { flex: "0 0 auto", fontSize: FS.meta, fontWeight: 700, letterSpacing: .2, padding: "10px 16px", borderRadius: 999, cursor: "pointer", minHeight: 48, whiteSpace: "nowrap", background: doc === x[0] ? C.accent : soft(C.ash), color: doc === x[0] ? C.on : C.chalk, border: "none" })}>{x[1]}</button>))}
      </div>
      <Note s={{ marginTop: 0, marginBottom: 12, fontSize: FS.meta }}>Every document in full, on the phone, with no signal. Everything the app runs comes off these pages.</Note>
      {documentState.text!=null?<div data-testid="programme-document"><DocView key={D0[0]} md={documentState.text}/></div>:<DocumentStatus state={documentState}/>} 
    </div>);
}

/* ================================================================
   SETTINGS
   ================================================================ */
/* the settings page is long: a row of jumps at its top, and the line each lands on */
const SET_JUMPS = [["day", "The day"], ["look", "Look"], ["sound", "Sound"], ["cycle", "Rest clock"], ["range", "Range and Move"], ["calis", "Calisthenics"], ["backup", "Backup"]];
const jumpTo = (k) => { const e = document.getElementById("set-" + k); if (e && e.scrollIntoView) e.scrollIntoView({ block: "start" }); };
/* one group of settings: its name, then its card */
const SetCard = ({ id, title, children, hidden }) => (
  <section hidden={hidden} id={"set-" + id} style={{ scrollMarginTop: "calc(64px + env(safe-area-inset-top))" }}>
    <Section>{title}</Section>
    <Card>{children}</Card>
  </section>);
const Toggle = ({ on, set, n, s, c, last }) => (
  <div onClick={set} role="switch" aria-checked={!!on} style={{ display: "flex", gap: 12, alignItems: "center", padding: last ? "2px 0" : "12px 0", borderBottom: last ? "none" : "1px solid " + C.line, cursor: "pointer", minHeight: 56 }}>
    <Knob on={on} c={c} />
    <span style={{ flex: 1, minWidth: 0 }}>
      <div style={Object.assign({}, bdy, { fontSize: FS.body, fontWeight: 600, color: C.chalk, lineHeight: 1.3 })}>{n}</div>
      <div style={Object.assign({}, bdy, { fontSize: FS.meta, color: C.ash, marginTop: 2, lineHeight: 1.45 })}>{s}</div>
    </span>
  </div>);

/* THE SEASON BUILDER'S QUESTIONS — "Fight booked?", and the rest if yes.
   Every change re-plans from today and says in one line what changed. */
function FightSettings({ st, replan, season, dayIso }) {
  const from = planStartFor(dayIso);
  /* START AGAIN is never kept: it belongs to the plan from this Monday */
  const pending = (st.plans || []).find((p) => p.from === from);
  const restartNow = !!(pending && pending.inputs && pending.inputs.restart);
  const repeatNow = !!(pending && pending.inputs && pending.inputs.repeat);
  /* a fight that has passed drops off the list; the next takes its place */
  /* and the comeback week's: the week the cycle picks up at */
  const resumeNow = pending && pending.inputs && pending.inputs.resume ? { resume: pending.inputs.resume, resumeTwice: pending.inputs.resumeTwice } : {};
  const cur = Object.assign({ booked: false, classic: false, spp: false }, FIGHT_DEFAULTS, liveSeason(st.season || {}, dayIso), restartNow ? { restart: true } : {}, repeatNow ? { repeat: true } : {}, resumeNow);
  const [draft, setDraft] = useState(cur);
  useEffect(() => { setDraft(cur); }, [JSON.stringify(st.season || {}), restartNow, repeatNow]);
  const d = draft;
  const set = (patch) => setDraft(Object.assign({}, d, patch));
  const changed = JSON.stringify(Object.assign({}, cur)) !== JSON.stringify(Object.assign({}, d));
  const okKg = (x, blankOk, zeroOk) => (x == null || String(x).trim() === "" ? blankOk : num(String(x).replace(",", ".")) != null && (zeroOk ? num(String(x).replace(",", ".")) >= 0 : num(String(x).replace(",", ".")) > 0));
  /* MORE FIGHTS: up to two after the first, each with its own date,
     rounds, round length and rest, at least two weeks after the one before */
  const more = d.booked ? (d.more || []) : [];
  const gapDays = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 86400000);
  const prevOf = (i) => (i === 0 ? d.fight : more[i - 1].fight);
  const tooClose = more.some((f, i) => f.fight && prevOf(i) && gapDays(prevOf(i), f.fight) < SERIES_GAP_DAYS);
  const moreOk = more.every((f, i) => f.fight && prevOf(i) && gapDays(prevOf(i), f.fight) >= SERIES_GAP_DAYS && num(f.rounds) > 0 && num(f.mins) > 0 && num(f.rest) >= 0);
  const setMore = (i, patch) => set({ more: more.map((f, k) => (k === i ? Object.assign({}, f, patch) : f)) });
  const addMore = () => set({ more: more.concat([{ fight: "", rounds: d.rounds, mins: d.mins, rest: d.rest }]) });
  const dropMore = (i) => set({ more: more.filter((f, k) => k !== i) });
  const validFight = !d.booked || (d.fight && d.fight >= dayIso && num(d.rounds) > 0 && num(d.mins) > 0 && num(d.rest) >= 0
    && okKg(d.limit, true) && okKg(d.tol, true, true) && okKg(d.natural, true) && moreOk);
  const onlyWeight = changed && !trainingChanged(cur, d);
  const M = d.booked && d.fight ? weeksBetween(from, d.fight) + 1 : 0;
  /* a Prep running into this Monday carries on, unless you start it again */
  const prevRow = season && season.rows ? season.rows.find((r) => r.mon === addDays(from, -7)) : null;
  const running = !!prevRow && prevRow.program === "prep" && prevRow.doc !== 14;
  /* a Strength, Power and Physique cycle running into this Monday carries on too */
  const sppRunning = !!prevRow && prevRow.program === "spp" && prevRow.doc !== 12;
  const isSpp = !d.booked && !!d.spp;
  /* carrying on: the Monday the other program takes over */
  const handOver = (() => {
    if (d.booked || d.restart || !(running ? isSpp : sppRunning && !isSpp)) return null;
    const s2 = buildSeason({ plans: (st.plans || []).filter((p) => p.from < from).concat([{ from, made: dayIso, inputs: Object.assign({}, d, { fight: null }) }]), today: dayIso });
    const r = s2.rows.find((x) => x.mon >= from && x.program === (isSpp ? "spp" : "prep") && !x.carried);
    return r ? r.mon : null; })();
  const lay = M > 0 ? campLayout(Math.min(M, 10), d.fitness) : null;
  /* a camp running into this Monday keeps its weeks: what this plan leaves of it */
  const campOn = (() => {
    if (!d.booked || !validFight || M < 1 || M > 10 || !prevRow || prevRow.program !== "camp" || prevRow.id === "FW") return null;
    const s2 = buildSeason({ plans: (st.plans || []).filter((p) => p.from < from).concat([{ from, made: dayIso, inputs: Object.assign({}, d) }]), today: dayIso });
    const rows = s2.rows.filter((r) => r.mon >= from && r.program === "camp" && r.campStart === prevRow.campStart);
    return rows.length && rows[0].camp.carried ? rows : null; })();
  const opt = (arr) => arr.map((x) => [x, x.toUpperCase()]);
  return (
    <div>
      <Lab>Fight booked?</Lab>
      <Seg opts={[["no", "NO"], ["yes", "YES"]]} val={d.booked ? "yes" : "no"} on={(v) => set({ booked: v === "yes" })} c={C.brass} />
      {!d.booked ? (
        <div style={{ marginTop: 12 }}>
          <Lab>What runs</Lab>
          <Seg col opts={[["prep", "PREP · 16-WEEK CYCLE"], ["spp", "STRENGTH, POWER, PHYSIQUE · 12 WEEKS"]]} val={d.spp ? "spp" : "prep"} on={(v) => set({ classic: false, spp: v === "spp" })} c={C.brass} />
          <Note>{isSpp ? "Strength, Power and Physique's twelve weeks, on repeat: size, then strength, then power, with the engine held. Prep doesn't change."
            : "Prep's 16-week cycle, on repeat: the training aimed at fighting, ready to go straight into a camp."}</Note>
          {!d.spp ? (<div style={{ marginTop: 10 }}><Lab>How fit you are right now</Lab>
            <Seg opts={opt(FITNESS)} val={d.fitness} on={(v) => set({ fitness: v })} c={C.brass} />
            <Note>Coming back from time off is low: a new cycle eases you back in.</Note></div>) : null}
        </div>) : (
        <div style={{ marginTop: 12 }}>
          <Lab>The date</Lab>
          <Fld type="date" v={d.fight || ""} a="left" on={(val) => set({ fight: val || "" })} />
          <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
            <div style={{ flex: 1 }}><Lab>Rounds</Lab><Fld v={d.rounds} on={(val) => set({ rounds: num(val) || val })} ph="6" /></div>
            <div style={{ flex: 1 }}><Lab>Minutes a round</Lab><Fld v={d.mins} on={(val) => set({ mins: num(val) || val })} ph="3" /></div>
            <div style={{ flex: 1 }}><Lab>Rest (seconds)</Lab><Fld v={d.rest} on={(val) => set({ rest: num(val) == null ? val : num(val) })} ph="60" /></div>
          </div>
          {more.map((f, i) => (
            <div key={"more" + i} data-testid={"fight-" + (i + 2)} style={{ marginTop: 14, paddingTop: 10, borderTop: "1px solid " + C.line }}>
              <Lab>{"Fight " + (i + 2) + " — the date"}</Lab>
              <Fld type="date" v={f.fight || ""} a="left" on={(val) => setMore(i, { fight: val || "" })} />
              <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                <div style={{ flex: 1 }}><Lab>Rounds</Lab><Fld v={f.rounds} on={(val) => setMore(i, { rounds: num(val) || val })} ph="6" /></div>
                <div style={{ flex: 1 }}><Lab>Minutes a round</Lab><Fld v={f.mins} on={(val) => setMore(i, { mins: num(val) || val })} ph="3" /></div>
                <div style={{ flex: 1 }}><Lab>Rest (seconds)</Lab><Fld v={f.rest} on={(val) => setMore(i, { rest: num(val) == null ? val : num(val) })} ph="60" /></div>
              </div>
              <Btn small c={C.ash} s={{ marginTop: 8 }} on={() => dropMore(i)}>{"REMOVE FIGHT " + (i + 2)}</Btn>
            </div>))}
          {more.length < SERIES_MAX - 1 ? <Btn small c={C.brass} s={{ marginTop: 10 }} on={addMore}>ADD ANOTHER FIGHT</Btn> : null}
          {more.length ? <Note>Up to three fights, each at least two weeks after the one before. Fights up to seven weeks apart: an easy week after each fight, then the hard weeks the gap has room for, the sharpen week and fight week. Further apart: the easy weeks, your program, then a camp for the next fight. The weigh-in time and the weight plan are the first fight's.</Note> : null}
          {tooClose ? <Note c={C.oxide}>Each fight must be at least two weeks after the one before.</Note> : null}
          <div style={{ marginTop: 10 }}><Lab>Weigh-in</Lab>
            <Seg opts={WEIGH_INS} val={d.weighIn === "am" || d.weighIn === "day" ? d.weighIn : "before"} on={(v) => set({ weighIn: v })} c={C.brass} />
            <Note>Not confirmed yet? Afternoon or evening: it's the safer plan. Change it when you know.</Note></div>
          <div style={{ marginTop: 10 }}><Lab>Weight limit — blank and the weight plan is off</Lab>
            {import.meta.env.MODE==="native"&&competitionLimit(st.athleteProfile)!=null?<Btn small s={{margin:"8px 0"}} on={()=>set({limit:competitionLimit(st.athleteProfile)})}>USE PROFILE LIMIT · {competitionLimit(st.athleteProfile)} KG</Btn>:null}
            <div style={{ display: "flex", gap: 8 }}>
              <div style={{ flex: 1 }}><Lab>Limit (kg)</Lab><Fld v={d.limit} on={(val) => set({ limit: val })} ph="—" /></div>
              <div style={{ flex: 1 }}><Lab>Tolerance (kg)</Lab><Fld v={d.tol} on={(val) => set({ tol: val })} ph="0" /></div>
              <div style={{ flex: 1 }}><Lab>Natural weight (kg)</Lab><Fld v={d.natural} on={(val) => set({ natural: val })} ph="optional" /></div>
            </div>
            <Note>Natural weight is what you weigh after a normal week of eating and training. The plan starts with the camp, on its first Monday. The weight comes off through food only — never water, never extra training. The sessions don't change.</Note></div>
          <div style={{ marginTop: 10 }}><Lab>How fit you are right now</Lab>
            <Seg opts={opt(FITNESS)} val={d.fitness} on={(v) => set({ fitness: v })} c={C.brass} /></div>
          <div style={{ marginTop: 10 }}><Lab>Emphasis — one, or none</Lab>
            <Seg opts={opt(EMPHASES)} val={d.emphasis} on={(v) => set({ emphasis: v })} c={C.brass} /></div>
          <div style={{ marginTop: 10 }}><Lab>Before the camp and after the fights</Lab>
            <Seg opts={[["spp", "STRENGTH, POWER, PHYSIQUE"], ["prep", "PREP"]]} val={d.spp ? "spp" : "prep"} on={(v) => set({ classic: false, spp: v === "spp" })} c={C.brass} /></div>
          {M > 0 ? <Note c={C.chalk}>{M} {M === 1 ? "week" : "weeks"} from {fmtDate(from)} to the fight week{campOn ? (campOn[0].camp.moved ? ": the camp you're on, counted back from the new date — " : ": the camp you're on keeps its weeks — ") + planWords(campOn.map((r) => r.id).join(" · ")) + "." : M >= 11 ? (d.spp ? ": Strength, Power and Physique for the " + (M - 10) + " before the camp, then the full ten-week camp." : ": Prep fitted to the " + (M - 10) + " before the camp, then the full ten-week camp.") : lay && lay.short ? ": the short-notice camp, " + planWords(lay.ids.join(" · ")) + "." : lay ? ": the camp, shortened from the front — " + planWords(lay.ids.join(" · ")) + "." : "."}</Note> : null}
          {d.emphasis === "strength" && M > 0 && M < 8 ? <Note c={C.oxide} bold>Strength takes longer than this camp has — power is the better pick.</Note> : null}
          {d.fight && d.fight < dayIso ? <Note c={C.oxide}>That date has passed.</Note> : null}
        </div>)}
      {running && (!d.booked || M >= 11) ? (
        <div data-testid="prep-running" style={{ marginTop: 10 }}><Lab>The Prep you're on</Lab>
          <Seg opts={[["on", "CARRY ON"], ["again", isSpp ? "START NOW" : "START AGAIN"]]} val={d.restart ? "again" : "on"} on={(v) => set({ restart: v === "again" || undefined })} c={C.brass} />
          <Note>{isSpp ? (d.restart ? "Strength, Power and Physique from " + fmtDate(from) + ". The Prep stops here."
              : "The Prep carries on to its test day" + (handOver ? ", then Strength, Power and Physique from " + fmtDate(handOver) : "") + ".")
            : d.restart ? "Week 1 again from " + fmtDate(from) + (d.fitness === "low" ? ", eased in" : "") + ". For coming back from time off."
            : "The weeks you've done stay done, and it carries on from the week you're on."}</Note></div>) : null}
      {sppRunning && !d.booked ? (
        <div data-testid="spp-running" style={{ marginTop: 10 }}><Lab>The cycle you're on</Lab>
          <Seg opts={isSpp ? [["on", "CARRY ON"], ["repeat", "REPEAT WEEK " + prevRow.doc], ["again", "START AGAIN"]] : [["on", "CARRY ON"], ["again", "START NOW"]]}
            val={d.restart ? "again" : d.repeat ? "repeat" : "on"} on={(v) => set({ restart: v === "again" || undefined, repeat: v === "repeat" || undefined })} c={C.brass} />
          <Note>{isSpp ? (d.restart ? "Week 1 again from " + fmtDate(from) + "." : d.repeat ? "Week " + prevRow.doc + " again from " + fmtDate(from) + ". Everything after it moves back a week; what you've ticked and logged stays."
              : "The weeks you've done stay done, and it carries on from the week you're on.")
            : d.restart ? "Prep from " + fmtDate(from) + ". Strength, Power and Physique stops here."
            : "Strength, Power and Physique carries on to its test week" + (handOver ? ", then Prep from " + fmtDate(handOver) : "") + "."}</Note></div>) : null}
      <Btn c={C.brass} fill dis={!changed || !validFight} s={{ width: "100%", marginTop: 12 }} on={() => { replan(d); toast(onlyWeight ? "Weight plan set" : "Plan set from " + fmtDate(from)); }}>{onlyWeight ? "SET THE WEIGHT PLAN" : changed ? "RE-PLAN FROM " + fmtDate(from).toUpperCase() : "THIS IS THE PLAN"}</Btn>
      {st.planNote ? <Note c={C.chalk}>{planWords(st.planNote)}</Note> : null}
    </div>);
}

/* BOXING TONIGHT on FOOD: the day's own switch, on from the weekday's tick
   in Settings */
function BoxingSwitch({ on, set }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <button data-testid="boxing-tonight" onClick={() => { set(!on); buzz(20); }}
        aria-pressed={on} style={Object.assign({}, mno, { width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, textAlign: "left", fontSize: 18, fontWeight: 700, letterSpacing: .6, padding: "10px 14px", borderRadius: RAD.m, cursor: "pointer", minHeight: 54,
          background: on ? soft(C.accent) : C.card, color: C.chalk, border: "1px solid " + (on ? C.accent : C.edge), boxShadow: C.shadow })}><span>{on ? "✓ BOXING TONIGHT" : "BOXING TONIGHT"}</span>
        <Knob on={on} /></button>
      {on ? <Note c={C.chalk}>{BOXING_SAY}</Note> : null}
    </div>);
}
export const BOXING_SAY = "The 5pm load goes in if the day hasn't one. Dinner moves to 20:15, after the boxing, so the casein comes off. 500 ml of water through the boxing.";

/* MAKING WEIGHT in Settings: the line, or the first weight it waits for */
function WeightSettings({ wt, dayIso }) {
  const p = wt.plan;
  /* the line waits for the camp */
  if (p.waiting && wt.start && wt.start > dayIso) return (
    <div data-testid="weight-ahead" style={{ marginTop: 12 }}>
      <Eye c={C.oxide}>Making weight</Eye>
      <Note c={C.chalk} s={{ marginTop: 0 }}>The weight plan starts with the camp, on {fmtDate(addDays(wt.start, 1))}. Until then the food runs as printed. The line is drawn from your seven-morning average on {fmtDate(wt.start)}.</Note>
      <Note>Keep weighing in every morning. If a Sunday average climbs so far over that the camp couldn't take it off inside the speed limit, the plan starts the next day instead, and says so here.</Note>
    </div>);
  if (p.waiting) return (
    <div data-testid="weight-waiting" style={{ marginTop: 12 }}>
      <Eye c={C.oxide}>Making weight</Eye>
      <Note c={C.chalk} s={{ marginTop: 0 }}>The line is drawn from your weight. Toilet first, then the scales before you eat or drink, with nothing on — type it here, or in tomorrow's morning.</Note>
      <Input label="TODAY (KG)" v={(wt.morning[dayIso] || {}).kg} on={(val) => wt.put(dayIso, { kg: val })} />
    </div>);
  const last = p.timeline[p.timeline.length - 1];
  /* started before the camp: say why */
  const early = wt.campMon && wt.start && wt.start < addDays(wt.campMon, -1);
  return (
    <div style={{ marginTop: 12 }}>
      {early ? <Note c={C.oxide} bold s={{ marginTop: 0, marginBottom: 8 }}>The plan started on {fmtDate(addDays(wt.start, 1))}, before the camp: your average on {fmtDate(wt.start)} was more than the camp could take off inside the speed limit.</Note> : null}
      <LineCard line={p.line} step={p.step} from={last && last.from > dayIso ? last.from : null} />
    </div>);
}


function NativeTimerAlertSettings(){
  const [status,setStatus]=useState("");
  const refresh=()=>import("./native-timekeeper.js").then(({timerAlertPermission})=>timerAlertPermission()).then(r=>setStatus(r.enabled?(r.sounds?"Timer alerts allowed.":"Alerts allowed; iPhone notification sounds are off."):"Timer alerts not enabled.")).catch(()=>setStatus("Timer alerts unavailable."));
  useEffect(()=>{refresh();},[]);
  return <div style={{marginTop:12}}><Lab>Locked-screen timer alerts</Lab><div style={{display:"flex",alignItems:"center",gap:4}}><div style={{flex:1}}><Note>Hear the bell when your phone is locked.</Note></div><HelpLink topic="fix-timer"/></div><Btn small s={{width:"100%"}} on={async()=>{try{const {requestTimerAlerts}=await import("./native-timekeeper.js");await requestTimerAlerts();await refresh();}catch{setStatus("Open iPhone Settings to check notification permission.");}}}>ALLOW TIMER ALERTS</Btn><Note>{status}</Note></div>;
}

function Settings({ st, setSt, current, L, exportData, importData, rangeWeek, calis, setCalis, replan, morning, dayIso, fuel, setFuel, importFuelText, season, openProfile, fuelPhase, wt, comeback, backUp, backedAt, openRestClock, canReplace, voicePreviewBlocked=false, newPlanOn=false }) {
  useEffect(() => () => stopAudition(), []);
  const [io, setIo] = useState(""); const [showIo, setShowIo] = useState(false); const [confirm, setConfirm] = useState(false);
  const [msg, setMsg] = useState(""); const fileRef = useRef(null);
  const [newer, setNewer] = useState(""), [fault, setFault] = useState("");
  const upd = (patch) => { setSt(Object.assign({}, st, patch)); };
  const isCamp = MODE.camp;
  const fighterSettings = true;
  const [category,setCategory] = useState(null);
  const adaptiveDevStore=useMemo(()=>import.meta.env.DEV && import.meta.env.VITE_FIGHTER_ADAPTIVE_DEV==="true"?currentAdaptiveDevStore():null,[]);
  const choose = (id) => { stopAudition();setCategory(id);if(typeof window!=="undefined"&&window.scrollTo)window.scrollTo(0,0); };
  const groups = [
    ["Essentials",[["look","Appearance","Colours, text size, light or dark","gear"],["sound","Sound","Boxing cues and sound tests","sound"],["cycle","Rest clock","Automatic rest and timer test","timer"],["backup","Backup","Save or restore your records","inbox"]].concat(import.meta.env.MODE==="native"?[["voice","Coaching voice","Choose a voice and test sprint calls","sound"]]:[]) ],
    ["Training",[["season","Season","Fight and programme settings","flag"],["day","Daily schedule","Session times, work breaks","calendar"],...(import.meta.env.MODE==="native"&&reminderAdult(st)?[["reminders","Training reminders","Optional weekly reminder and saved-record milestones","calendar"]]:[]),["speed","Bar speed","Velocity and loading","bolt"],["measure","Measurements","Heart rate and measurement options","heart"],["range","Range and Move","Movement and mobility","move"],["calis","Calisthenics","Progressions and levels","body"]].concat(current?.row?.program==="spp"?[]:[["edge","The edge","Prep and camp options","bar"]])],
    ["Data and app",[["app","App version","Check for updates","help"],["reset","Reset","Manage app data","gear"]]]
  ];
  const soundTrials = (<div style={fighterSettings?{marginBottom:16}:undefined}>
        <div style={{ marginTop: 14 }}><Eye>Try the boxing timekeeper</Eye></div>
        <div style={{ display: "grid", gap: 8 }}>
          <Btn s={{ width: "100%" }} on={() => previewCue("warn")}>TEST CLACKER · 10s</Btn>
          <Btn s={{ width: "100%" }} on={previewCountdown}>TEST STEEL TICKS · 3–2–1</Btn>
          <Btn s={{ width: "100%" }} on={() => previewCue("bell1")}>TEST THE BELL</Btn>
          <Btn fill s={{ width: "100%" }} on={rehearse}>TEST FULL SEQUENCE</Btn>
        </div>
  </div>);
  const settingsMenu = <div data-testid="fighter-settings-menu">
    {import.meta.env.DEV && import.meta.env.VITE_FIGHTER_ADAPTIVE_DEV==="true" ? <Btn s={{width:"100%",marginBottom:12}} on={()=>choose("adaptive-preview")}>ADAPTIVE TRAINING PREVIEW (DEV)</Btn>:null}
    <section id="set-cycle" aria-label="Rest clock"><RestQuick onStart={openRestClock}/>{import.meta.env.MODE==="native"?<NativeTimerAlertSettings/>:null}</section>
    {groups.map(([title,items])=><div key={title} style={{marginBottom:14}}>
      <div style={Object.assign({},dsp,{fontSize:FS.body,fontWeight:800,color:C.chalk,margin:"2px 0 9px"})}>{title}</div>
      <div className="o8-two" style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>
      {items.map(([id,label,desc,ic])=><button key={id} data-settings-category={id} aria-label={label} onClick={()=>choose(id)} style={{minWidth:0,minHeight:102,display:"flex",flexDirection:"column",alignItems:"flex-start",justifyContent:"flex-start",gap:6,background:C.card,border:"1px solid "+C.edge,borderRadius:RAD.m,padding:12,textAlign:"left",cursor:"pointer",color:C.chalk}}>
        <span style={{display:"flex",justifyContent:"space-between",width:"100%",alignItems:"center",color:C.accent}}><Icon n={ic} size={22}/><Icon n="right" size={16} c={C.ash}/></span>
        <span style={Object.assign({},dsp,{fontSize:FS.body,fontWeight:800,lineHeight:1.15})}>{label}</span>
        <span style={Object.assign({},bdy,{fontSize:FS.meta,color:C.ash,lineHeight:1.3})}>{desc}</span>
      </button>)}
      </div>
    </div>)}
  </div>;
  return (
    <div>
      <div data-testid="settings">
        {fighterSettings ? (category ? <button data-testid="all-settings" onClick={()=>choose(null)} style={Object.assign({},dsp,{display:"flex",alignItems:"center",gap:8,width:"100%",minHeight:48,padding:"10px 12px",marginBottom:10,background:soft(C.accent),border:"1px solid "+C.line,borderRadius:RAD.m,color:C.accent,fontSize:FS.meta,fontWeight:800,cursor:"pointer"})}><Icon n="left" size={20}/> ALL SETTINGS</button> : settingsMenu) : (
          <div data-testid="settings-jumps" className="o8-row" style={{ display: "flex", gap: 8, margin: "0 -16px", padding: "2px 16px" }}>
          {SET_JUMPS.map((x) => <button key={x[0]} onClick={() => jumpTo(x[0])}
            style={Object.assign({}, dsp, { flex: "0 0 auto", fontSize: FS.meta, fontWeight: 700, letterSpacing: .2, padding: "10px 16px", borderRadius: 999, cursor: "pointer", minHeight: 48, whiteSpace: "nowrap", background: soft(C.ash), color: C.chalk, border: "none" })}>{x[1]}</button>)}
        </div>
        )}
        {import.meta.env.DEV && import.meta.env.VITE_FIGHTER_ADAPTIVE_DEV==="true" && category==="adaptive-preview" ? <AdaptivePreviewPanel store={adaptiveDevStore} onRest={seconds=>openRestClock(seconds,true)}/>:null}
        <SetCard hidden={fighterSettings && category!=="season"} id="season" title="The season">
        <FightSettings st={st} replan={replan} season={season} dayIso={dayIso} />
        {comeback ? (
          <div data-testid="comeback-settings" style={{ marginTop: 16, paddingTop: 12, borderTop: "1px solid " + C.line }}>
            <Lab>Coming back from time off</Lab>
            <Note c={C.chalk} s={{ marginTop: 4 }}>{COMEBACK_RULE}</Note>
            <Note>{COMEBACK_ILL}</Note>
            {comeback.on ? <Note c={C.brass} bold>The comeback week is running, to {fmtDate(st.comeback.to)}.</Note> : null}
            {comeback.on ? <Btn c={C.ash} s={{ width: "100%", marginTop: 8 }} on={comeback.end}>END THE COMEBACK WEEK</Btn>
              : comeback.can ? <Btn c={C.brass} s={{ width: "100%", marginTop: 8 }} on={comeback.start}>START THE COMEBACK WEEK TODAY</Btn>
              : <Note>It runs in Strength, Power and Physique and in a camp before its fight week. Prep has START AGAIN.</Note>}
          </div>) : null}
        {wt ? <WeightSettings wt={wt} dayIso={dayIso} /> : null}
        <Note>{fuelPhase ? <span>The food reads today as <span style={{ color: C.chalk, fontWeight: 600 }}>{FUEL_PHASES[fuelPhase].n}</span> — {FUEL_PHASES[fuelPhase].chg || "the day as printed"}.</span> : "The food runs the day as printed."}</Note>
        </SetCard>

        {import.meta.env.MODE==="native"&&category==="reminders"&&reminderAdult(st)?<SetCard id="reminders" title="Training reminders"><TrainingReminderPanel adult={true} today={dayIso}/></SetCard>:null}

        <SetCard hidden={fighterSettings && category!=="day"} id="day" title="The day's clock">
        <Note c={C.chalk} s={{ marginTop: 0 }}>Set your usual session start, or change it on individual workouts.</Note>
        {import.meta.env.MODE==="native"?<label style={{display:"block",marginTop:12}}><Lab>Usual gym start time (optional)</Lab><input aria-label="Usual gym start time" type="time" value={st.gymStartTime||""} onChange={e=>upd({gymStartTime:e.target.value})} style={{minHeight:48,width:"100%",fontSize:18,color:C.chalk,background:C.raise,border:"1px solid "+C.line,borderRadius:RAD.s,padding:8,boxSizing:"border-box"}}/><Note>Leave blank for flexible sessions.</Note></label>:null}
        <div style={{ marginTop: 10 }}>
          <Lab>Break times at work — where the two mid-shift feeds land</Lab>
          <div style={{ display: "flex", gap: 6 }}>
            {[0, 1].map((i) => { const br = st.breaks || DEFAULT_BREAKS();
              return <div key={i} style={{ flex: 1, minWidth: 0 }}><Fld v={br[i] || ""} ph={DEFAULT_BREAKS()[i]} type="text"
                on={(val) => { const n = (st.breaks || DEFAULT_BREAKS()).slice(); n[i] = val; upd({ breaks: n }); }} /></div>; })}
          </div>
        </div>
        <div style={{ marginTop: 12 }}>
          <Lab>Session length in minutes — blank takes the plan's own</Lab>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {LEN_DAYS.map((x) => (
              <div key={x[0]} style={{ flex: "1 1 30%", minWidth: 0 }}>
                <div style={Object.assign({}, mno, { fontSize: 14, color: C.ash, letterSpacing: 1, textAlign: "center", marginBottom: 3 })}>{x[1]}</div>
                <Fld v={(st.len || {})[x[0]] == null ? "" : st.len[x[0]]} ph="plan"
                  on={(val) => { const n = Object.assign({}, st.len); if (val === "" || num(val) == null) delete n[x[0]]; else n[x[0]] = num(val); upd({ len: n }); }} />
              </div>))}
          </div>
          <Note>The other half of the bottle lands a session-length after the start, breakfast a quarter of an hour after that, and the session's steps are fitted inside it.</Note>
        </div>
        <div style={{ marginTop: 12 }}>
          <Lab>Boxing evenings — the nights you box after work</Lab>
          <div data-testid="boxing-days" style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {DAYS.map((d) => { const on = !!(st.boxDays || {})[d];
              return <button key={d} onClick={() => { const n = Object.assign({}, st.boxDays); if (on) delete n[d]; else n[d] = 1; upd({ boxDays: n }); }}
                style={Object.assign({}, mno, { flex: "1 1 21%", fontSize: 15, fontWeight: 700, letterSpacing: 1, padding: "10px 2px", borderRadius: 10, cursor: "pointer", minHeight: 44,
                  background: on ? soft(C.oxide) : "transparent", color: on ? C.chalk : C.ash, border: "1px solid " + (on ? C.oxide : C.line) })}>{DSH[d]}</button>; })}
          </div>
          <Note>On a boxing evening the 5pm load goes in if the day hasn't one, dinner moves to 20:15, after the boxing, and the casein comes off. The BOXING TONIGHT switch on Food changes any one day.</Note>
        </div>
        </SetCard>

        <SetCard hidden={fighterSettings && category!=="speed"} id="speed" title="Loading by bar speed">
        <Note c={C.chalk} s={{ marginTop: 0 }}>Five loads and their mean speeds draw a line per lift, and the line gives every phase target. Each lift's profile opens on its own.</Note>
        {/* (brief 70) one button a lift: the profile opens on that lift, with nothing to choose inside it */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 12 }}>
          {VEL_LIFTS.concat(BALLISTIC_LIFTS).map((x) => <Btn key={x.id} s={{ width: "100%" }} label={"Open the " + x.n.toLowerCase() + " profile"} on={() => openProfile(x.id)}>{x.n.toUpperCase()}</Btn>)}
        </div>
        </SetCard>

        <SetCard hidden={fighterSettings && category!=="look"} id="look" title="Look">
        <Eye>Text size</Eye>
        <Seg opts={TEXT_STEPS.map((x) => [x[0], x[1]])} val={st.textSize || "n"} on={(v) => upd({ textSize: v })} c={C.cobalt} />
        <Note>The phone's own text-size setting is read as well, and the two multiply.</Note>

        <div style={{ height: 1, background: C.line, margin: "14px 0" }} />
        <Eye>Light or dark</Eye>
        <div data-testid="theme-pick"><Seg opts={THEME_STEPS} val={st.theme === "light" || st.theme === "auto" ? st.theme : "dark"} on={(v) => upd({ theme: v })} /></div>
        <Note>AUTO follows the phone: light when the phone is light, dark when it goes dark.</Note>

        <div style={{ height: 1, background: C.line, margin: "14px 0" }} />
        <Eye>Dark colours</Eye>
        <div data-testid="colours-pick"><Seg opts={COLOUR_STEPS} val={coloursNow(st.colours)} on={(v) => upd({ colours: v })} /></div>
        <Note>FIGHTER is the standard colour scheme. SILVER and BLUE change the colours only; the same layout, training tools and progress features work in all programmes.</Note>

        </SetCard>

        <SetCard hidden={fighterSettings && category!=="sound"} id="sound" title="Sound">
        {fighterSettings ? soundTrials : null}
        <Toggle on={!!st.sound} set={() => upd({ sound: !st.sound })} n="Bell sounds and the feed chime"
          s={fighterSettings?"Boxing cues and food/drink reminders.":"Round bells, the clapper with 10 seconds left and the 3-2-1 on the timers, and a chime when a feed or a drink is due while the app is open. Off, the full-screen timer still flashes at every change and marks the last 10 seconds."} />
        <div style={{ marginTop: 12 }}><Lab>When the phone is on silent</Lab></div>
        <div data-testid="sound-mode"><Seg opts={SOUND_MODES} val={st.soundMode === "loud" ? "loud" : "mix"} on={(v) => upd({ soundMode: v, timerSoundChoice:true })} c={C.brass} /></div>
        {fighterSettings?<details style={{marginTop:8}}><summary style={{...dsp,fontSize:FS.meta,color:C.chalk,minHeight:44,cursor:"pointer"}}>Sound modes: more information</summary><Note>Stay silent: cues play alongside music and go quiet with the ring switch. Play anyway: cues sound even on silent.{import.meta.env.MODE==="native"?" Native cues mix alongside music; iPhone volume and audio routing still apply.":" Other apps' music may be interrupted."}</Note></details>:<Note>STAY SILENT: the bells and pips play alongside your music, and go quiet when the phone's ring switch is on silent. PLAY ANYWAY: they sound even on silent, and the phone stops other apps' music while they do.</Note>}
        {import.meta.env.MODE==="native" ? <><Btn s={{width:"100%",marginTop:12}} on={()=>choose("voice")}>COACHING VOICE TEST</Btn><NativeTimerAlertSettings/></> : null}
        {!fighterSettings ? soundTrials : null}
        {fighterSettings && category==="sound" ? <TimekeeperCheck/> : null}
        <Note c={st.sound ? C.ash : C.oxide}>{st.sound ? (fighterSettings?"10s clacker · 3–2–1 steel ticks · bell":"Three wooden clacks at 10 seconds, one steel tick at 3, 2 and 1, and the original ringside bell. The full test includes the actual ten-second warning interval and round-end bell. Nothing? Check the phone's silent switch and volume.") : "The bells are OFF for workouts. You can still audition each cue here."}</Note>
        {fighterSettings?<details style={{marginTop:8}}><summary style={{...dsp,fontSize:FS.meta,color:C.chalk,minHeight:44,cursor:"pointer"}}>Sound troubleshooting</summary><Note>Check media volume, Bluetooth audio routing and sound mode. If sound is lost, tap the timer's sound warning. {import.meta.env.MODE==="native"?"Use PLAY ANYWAY to hear cues on silent; keep the app open for the complete countdown. Locked-screen alerts are subject to notification permission, silent mode and Focus.":"A browser cannot guarantee cues when iOS locks or suspends it."}</Note></details>:null}

        </SetCard>

        {import.meta.env.MODE==="native" && category==="voice"?<SetCard id="voice" title="Coaching voice">
          <Toggle on={st.spokenCues===true} set={()=>upd({spokenCues:st.spokenCues!==true})} n="Spoken instructions" s="Turn all workout speech on or off independently of the boxing sounds."/><Toggle on={st.spokenStartFinish!==false} set={()=>upd({spokenStartFinish:st.spokenStartFinish===false})} n="Start and finish prompts" s="Say workout clock starts, rests and finishes when spoken instructions are on."/><Toggle on={st.spokenPhaseCalls!==false} set={()=>upd({spokenPhaseCalls:st.spokenPhaseCalls===false})} n="Round and phase calls" s="Say transitions in multi-part timers when spoken instructions are on. Distance previews do not measure live movement."/>
          <Toggle on={st.spokenLiftTempo===true} set={()=>upd({spokenLiftTempo:st.spokenLiftTempo!==true})} n="Live lift tempo coaching" s="Optional foreground-only voice guide on prescribed timed lifts. Spoken instructions must also be on. Untimed phases wait for your safe confirmation. Never detects reps or logs training."/>
          <NativeVoiceSettings st={st} upd={upd} blocked={voicePreviewBlocked}/>
        </SetCard>:null}

        <SetCard hidden={fighterSettings && category!=="cycle"} id={fighterSettings && !category ? "cycle-detail" : "cycle"} title="Rest clock">
        {import.meta.env.MODE==="native" ? <NativeTimerAlertSettings/>:null}
        {import.meta.env.MODE==="native" ? <Toggle on={st.nativeLiveClock!==false} set={()=>upd({nativeLiveClock:st.nativeLiveClock===false})} n="Lock Screen timer" s="Show the total time left in a Live Activity on compatible iPhones (iOS 16.2 or later). No personal workout detail is shown."/> : null}
        <Toggle last on={!!st.autoRest} set={() => upd({ autoRest: !st.autoRest })} n="Auto rest clock" s="Logging a set starts that exercise's rest countdown by itself." />
        <RestQuick onStart={openRestClock} settings />
        </SetCard>

        {/* THE EDGE rides on Prep and the camp; Strength, Power and Physique has none */}
        {!(current && current.row && current.row.program === "spp") ? (
          <SetCard hidden={fighterSettings && category!=="edge"} id="edge" title="The edge">
            <Toggle on={st.edge !== false} set={() => upd({ edge: st.edge === false })}
              n="THE EDGE" s={EDGE_INTRO + " Off, PREP and CAMP run the base program: no Tuesday speed, no Thursday thirty, straight sets for the clusters, the contacts back, the rounds back to the fight's. The sauna is twice a week either way."} />
            {EDGE_ITEMS[current && current.row && (current.row.program === "camp" || current.row.program === "pre") ? "camp" : "prep"].map((x, i) =>
              <Note key={i} c={C.chalk}>{i + 1}. {x}</Note>)}
            <Note c={C.oxide}>{EDGE_GUARDRAIL} It comes back on the Monday.</Note>
            <Note>{TENDON_GATE}</Note>
          </SetCard>) : null}

        <SetCard hidden={fighterSettings && category!=="measure"} id="measure" title="Measuring">
        <MeasurementChoices value={measurementMode(st)} onChange={measurementMode=>upd({measurementMode})}/>
        {/* the strap and Watch come straight after the choice: someone who opens this page to connect one
            should not have to scroll past the baseline, the machine units and the old fuel import to find it */}
        {import.meta.env.MODE==="native" && category==="measure" ? nativeSensorsAvailable()?<NativeSensorSettings testingExtra={<NativeDistancePanel st={st} blocked={voicePreviewBlocked}/>}/>:appleMeasurements(st)?<NativeHealthPanel/>:null : null}
        <div style={{ height: 1, background: C.line, margin: "14px 0" }} />
        <MeasureSettings st={st} upd={upd} morning={morning || {}} dayIso={dayIso} fuel={fuel} setFuel={setFuel} importFuelText={importFuelText} />
        </SetCard>

        <SetCard hidden={fighterSettings && category!=="range"} id="range" title="Range and Move">
        <Eye>RANGE — the home block</Eye>
        <Note c={C.chalk} s={{ marginTop: 0 }}>{RANGE_INTRO}</Note>
        <div style={{ padding: "12px 0", borderBottom: "1px solid " + C.line }}>
          <Lab>RANGE week 1 began</Lab>
          <Fld type="date" v={st.rangeStart || st.start} on={(val) => { if (val) upd({ rangeStart: iso(mondayOf(parseISO(val))) }); }} a="left" />
          <Note>Tonight reads as <span style={{ color: C.violet }}>range week {rangeWeek}</span> — {isKeepWeek(rangeWeek) ? "THE KEEP, ten minutes, every evening for good" : "RANGE, twenty minutes, every evening"}. Twelve weeks of RANGE, then the keep; the four tests on weeks 1, 5, 9 and 13, and every eight weeks after that. This clock keeps counting when the training program restarts at week 1.</Note>
        </div>

        <div style={{ height: 1, background: C.line, margin: "14px 0" }} />
        <Eye c={C.violet}>Optimal Fighter · Move</Eye>
        <Note c={C.chalk} s={{ marginTop: 0 }}>{MOVE_PROGRAM_INTRO}</Note>
        <div style={{ padding: "12px 0", borderBottom: "1px solid " + C.line }}>
          <Lab>MOVE week 1 began</Lab>
          <Fld type="date" v={st.moveStart || MOVE_SINCE} on={(val) => { if (val) upd({ moveStart: iso(mondayOf(parseISO(val))) }); }} a="left" />
          <Note>It runs in every program: the movement block every gym morning, Session A on Wednesday evening, Session B on Sunday's, RANGE the other five, and the fifteen standards in weeks 1, 5, 9 and 13. Its tendon work starts on Monday 23 November. From Monday 14 December it's built round primal movement: crawls and low walks in every morning block, the primal practice before RANGE on five evenings, primal flow A on Wednesday evening and primal flow B on Sunday's; and every tendon has two sessions a week in the gym and one at home.</Note>
        </div>

        </SetCard>

        <SetCard hidden={fighterSettings && category!=="calis"} id="calis" title="Calisthenics">
        <Eye>The lines and the levels</Eye>
        <Note c={C.chalk} s={{ marginTop: 0 }}>{CALIS_INTRO}</Note>
        {isCamp ? <Note c={C.brass} bold>CAMP MODE — the lines run at your current levels on the days below. Half the sets in week 5, holds only from week 9. The handstand is in your home block, not on the camp's clock.</Note> : null}
        {/* (brief 63) only the lines this programme trains; the others' levels stay saved */}
        {linesFor(progNow()).map((ln) => { const lev = curLevel(calis, ln.id); const own = ownedDate(calis, ln.id, lev.i);
          return (
            <div key={ln.id} style={{ padding: "12px 0", borderBottom: "1px solid " + C.line }}>
              <Lab>{ln.n} — {ln.where}</Lab>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                {ln.levels.map((x, i) => (
                  <button key={i} onClick={() => setCalis(Object.assign({}, calis, { lvl: Object.assign({}, calis.lvl, { [ln.id]: i }) }))}
                    aria-label={ln.n + " level " + x.l}
                    style={Object.assign({}, dsp, { minWidth: 44, minHeight: 44, flex: "0 0 auto", padding: "0 12px", fontSize: 15, fontWeight: 700, letterSpacing: 1, borderRadius: 10, cursor: "pointer",
                      background: lev.i === i ? soft(ln.c) : "transparent", color: lev.i === i ? C.chalk : C.ash, border: "1px solid " + (lev.i === i ? ln.c : C.line) })}>{x.l}</button>))}
              </div>
              <div style={{ background: C.ink, border: "1px solid " + C.line, borderRadius: 10, padding: "10px 11px", marginTop: 9 }}>
                <div style={Object.assign({}, mno, { fontSize: 14, color: ln.c, letterSpacing: 1, marginBottom: 5 })}>LEVEL {lev.l} · WHAT YOU DO</div>
                <div style={Object.assign({}, bdy, { fontSize: 14, color: C.chalk, lineHeight: 1.45 })}>{levelText(ln.id, lev, current.week, ln.frontOnly)}</div>
                <div style={Object.assign({}, mno, { fontSize: 14, color: C.ash, letterSpacing: 1, margin: "9px 0 5px" })}>OWN IT WHEN</div>
                <div style={Object.assign({}, bdy, { fontSize: 14, color: C.brass, lineHeight: 1.45 })}>{ln.slow ? ln.own : lev.own}</div>
                {own ? <div style={Object.assign({}, mno, { fontSize: 14, color: C.moss, marginTop: 8, letterSpacing: 1 })}>OWNED {fmtDate(own)}</div> : null}
              </div>
            </div>); })}
        <div style={{ background: C.ink, border: "1px solid " + C.line, borderRadius: 10, padding: "10px 11px", marginTop: 12 }}>
          <div style={Object.assign({}, mno, { fontSize: 14, color: C.brass, letterSpacing: 1, marginBottom: 6 })}>THE RULES THAT SIT OVER ALL OF IT</div>
          {CALIS_RULES.map((r, i) => <div key={i} style={Object.assign({}, bdy, { fontSize: 14, color: C.chalk, lineHeight: 1.45, padding: "4px 0" })}>{r}</div>)}
          <div style={Object.assign({}, mno, { fontSize: 14, color: C.violet, letterSpacing: 1, margin: "10px 0 6px" })}>THE SLOW LANE'S THREE LAWS</div>
          {SLOW_LAWS.map((r, i) => <div key={i} style={Object.assign({}, bdy, { fontSize: 14, color: C.chalk, lineHeight: 1.45, padding: "4px 0" })}>{r}</div>)}
          <Note>{SLOW_WHY}</Note>
          <Note s={{ fontStyle: "italic" }}>{FRONT_LEVER_LINE}</Note>
          <Note s={{ fontStyle: "italic" }}>{BACK_LEVER_LINE}</Note>
          <Note s={{ fontStyle: "italic" }}>{PLANCHE_LINE}</Note>
        </div>

        <Toggle on={!!st.taper} set={() => upd({ taper: !st.taper })}
          n="Taper week" s="Every calisthenics line goes to holds only — handstand and ring support, nothing to failure, nothing new. On for a taper week, off after it." />

        </SetCard>

        <SetCard hidden={fighterSettings && category!=="backup"} id="backup" title="Backup">
          {import.meta.env.MODE==="native" && category==="backup" ? <NativeAccountPanel canReplace={canReplace} onExportSafety={shareOrDownload}/> : null}
          {/* (brief 64) when the last backup was made on this phone */}
          <div data-testid="backed-at" style={Object.assign({}, bdy, { fontSize: 14, fontWeight: 600, color: backedAt ? C.chalk : C.warn, marginBottom: 8 })}>{backedAt ? "Last backup on this phone: " + fmtDate(backedAt) : "No backup made on this phone yet."}</div>
        <div style={{ display: "flex", gap: 6 }}>
          <Btn small c={C.cobalt} s={{ flex: 1 }} on={async () => { setMsg(""); try{setIo(await exportData());setShowIo(true);}catch{setMsg("Backup could not be read. Previous records are unchanged.");} }}>EXPORT</Btn>
          <Btn small c={C.cobalt} s={{ flex: 1 }} on={() => { setMsg(""); setShowIo(true); }}>IMPORT</Btn>
        </div>
        <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
          <Btn small c={C.cobalt} s={{ flex: 1 }} on={async () => { setMsg("");
            const r = await backUp();
            const said = r === "shared" ? "Backup sent." : r === "downloaded" ? "Backup file saved." : r === "cancelled" ? "Cancelled." : "Couldn't make the file — use EXPORT and paste the text somewhere safe.";
            setMsg(said); if (r === "shared" || r === "downloaded") toast(said); else if (r !== "cancelled") toast(said, "bad"); }}>EXPORT TO FILE</Btn>
          <Btn small c={C.cobalt} s={{ flex: 1 }} on={() => { setMsg(""); if (fileRef.current) fileRef.current.click(); }}>IMPORT FROM FILE</Btn>
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json" style={{ display: "none" }} aria-hidden="true" tabIndex={-1}
          onChange={async (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return;
            try { const txt = await readTextFile(f); JSON.parse(txt); importData(txt); } catch (err) { setMsg("That file isn't a Fighter backup."); } }} />
        {import.meta.env.MODE==="native"?<Note>Manual restore or reset pauses automatic account backup. Review your records before enabling it again.</Note>:null}
        <Note>Save a .json backup in Files or send it to yourself. Keep it somewhere separate from this app. Restoring replaces the records on this device; export the current records first. The backup includes sets, readiness, memos, food, measurements, settings and photos.</Note>
        {nativeSensorsAvailable()?<Note>Private sensor diagnostics use a separate export in Settings → Measurements. Export those readings first if you want to keep them. A restore or wipe clears the old profile’s private sensor readings and sensor choices.</Note>:null}
        {msg ? <Note c={C.chalk}>{msg}</Note> : null}
        {showIo ? <div style={{ marginTop: 8 }}>
          <textarea value={io} onChange={(e) => setIo(e.target.value)} placeholder="Paste a backup here, then tap load"
            style={Object.assign({}, mno, { width: "100%", minHeight: 120, background: C.ink, border: "1px solid " + C.line, borderRadius: 14, color: C.chalk, fontSize: 18, lineHeight: 1.3, padding: 12 })} />
          <Btn c={C.cobalt} fill s={{ width: "100%", marginTop: 8 }} on={() => importData(io)}>LOAD THIS BACKUP</Btn>
        </div> : null}
        </SetCard>

        <SetCard hidden={fighterSettings && category!=="app"} id="app" title="This copy of the app">
        <div data-testid="app-version" style={Object.assign({}, mno, { fontSize: FS.body, fontWeight: 700, color: C.chalk, lineHeight: 1.4 })}>{import.meta.env.MODE==="native" ? betaName() : buildSay(BUILD)}</div>
        {import.meta.env.MODE === "native" ? <><Note>This is a test version. Updates come through TestFlight. Found a fault? Copy these details and send them with a screenshot. They hold nothing from your records.</Note>
        <Btn small s={{ width: "100%", marginTop: 12 }} on={async () => { const text = faultReport({ st, plan: newPlanOn }); setFault(text); try { await navigator.clipboard.writeText(text); setNewer("Copied."); } catch { setNewer("Press and hold the text below to copy it."); } }}>COPY DETAILS FOR A FAULT REPORT</Btn>
        {fault ? <pre data-testid="fault-report" style={Object.assign({}, mno, { whiteSpace: "pre-wrap", userSelect: "text", WebkitUserSelect: "text", fontSize: FS.meta, color: C.chalk, background: C.raise, borderRadius: RAD.s, padding: 12, margin: "12px 0 0" })}>{fault}</pre> : null}</> : <>
        <Note>Once the offline copy has finished saving, the app can reopen without signal. New exercise clips may need a connection the first time. It looks for a newer one every time it comes onto the screen, and refreshes itself once it has it — never while a clock is running.</Note>
        <Btn small s={{ width: "100%", marginTop: 12 }} on={async () => { setNewer("Looking…"); setNewer(CHECK_SAID[await checkNow()]); }}>CHECK FOR AN UPDATE NOW</Btn></>}
        {newer ? <Note c={C.chalk} s={{ fontSize: FS.meta }}><span data-testid="update-said">{newer}</span></Note> : null}
        </SetCard>


        <SetCard hidden={fighterSettings && category!=="reset"} id="reset" title="Reset">
        {isTestApp()?<Note>Before starting real adult training, reset this Test App if it contains made-up records. Do not reset your separate personal app. New testers with no old records do not need to reset.</Note>:null}
        <Note c={C.chalk} s={{ marginTop: 0, marginBottom: 12 }}>{confirm ? "This wipes every tick, weight, number and photo on this phone, and it can't be undone." : "Wipes everything on this phone and starts the app from new. Export a backup first."}</Note>
        {!confirm ? <Btn c={C.oxide} s={{ width: "100%" }} on={() => setConfirm(true)}>RESET ALL DATA…</Btn>
          : <div data-testid="reset-confirm" style={{ display: "flex", gap: 8 }}>
            <Btn c={C.ash} s={{ flex: 1 }} on={() => setConfirm(false)}>KEEP MY DATA</Btn>
            <Btn c={C.oxide} fill s={{ flex: 1 }} on={() => importData("{}",true)}>WIPE EVERYTHING</Btn>
          </div>}
        </SetCard>
      </div>
    </div>);
}

/* ================================================================
   APP SHELL
   ================================================================ */
const KEYS = { st: "o8s-settings", done: "o8s-done", log: "o8s-log", maxes: "o8s-maxes", maxHist: "o8s-maxhist", body: "o8s-body", ready: "o8s-ready", spar: "o8s-spar", swap: "o8s-swap", box: "o8s-box", notes: "o8s-notes", forge: "o8s-forge", fweek: "o8s-fweek", hw: "o8s-hw", calis: "o8s-calis", morning: "o8s-morning", photos: "o8s-photos", fuel: "o8s-fuel", flow: "o8s-flow",
  /* the fuel app, merged in */
  fday: "o8s-fday", menu: "o8s-menu", cook: "o8s-cook", foods: "o8s-foods", shop: "o8s-shop", tape: "o8s-tape",
  /* the day's budget (brief 34): { from, days: { iso: [entries] }, foods: [from packets], surplus: [{ at, on }] } */
  eat: "o8s-eat" };
/* the old menu's meals, offered one tap each on FOOD · TODAY */
/* a meal's slot in the old plan: which ones are breakfasts and dinners */
const mealSlot = (k) => { const b = MEAL_BASE[k] || k; const s = Object.keys(MEAL_SLOTS).find((x) => (MEAL_SLOTS[x].opts || []).indexOf(b) >= 0); return s || mealSlot0(b); };
const MEAL_KEYS = ["half", "halfban", "porridge", "porridgeb", "appleraisin", "eggbagelbf", "tunabagelbf", "batch", "batchbig", "jacketbt", "jacketbe", "prawnrice", "wraps", "tunabagel",
  "chickpouch", "rctuna", "twoban", "onebagel", "appleraisins", "rchoney", "topup", "bageltop", "pastatop", "rcload", "potatotop", "steak", "steakbig", "chicken"];
/* the tab bar */
const TAB_H = 66;
/* MORE's list: the page, its name, what's on it, its icon */
const MORE_ROWS = [["week", "This week", "The week's sessions, day by day", "calendar"], ["season", "The season", "Every week of the plan, with its date", "flag"],
  ["docs", "The programmes", "Every document in full", "book"], ["help", "Information & Help", "How everything works, and fixing problems", "help"], ["settings", "Settings", "Fight, look, sound, rest clock, backup", "gear"],
  ["terms", "Terms & Conditions", null, "list"], ["privacy", "Privacy", null, "list"]];
/* pages reached from inside another page of More: the title they carry */
const moreRows = (rows) => rows.filter((r) => import.meta.env.MODE === "native" || (r[0] !== "terms" && r[0] !== "privacy"));
const MORE_INSIDE = { guide: "Full guide", quickstart: "Quick start" };
/* which of TODAY's two screens the day was left on, and which of HOME's four pages (brief 60): kept beside the data, never in a backup */
const VIEW_KEY = "o8s-view";
/* (brief 64) the day of the last backup made on this phone: kept beside the data, never in a backup */
const BACKED_KEY = "o8s-backed-at";
/* whole days from one ISO date to another */
const daysBetween = (a, b) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 864e5);
/* (brief 59) how long away before the app opens on the day page instead of the session screen */
const AWAY_MS = 30 * 60 * 1000;
/* (brief 60) HOME's four pages */
const DAY_PAGES = ["MORNING", "GYM", "EVENING", "FOOD"];
const DEF_ST = () => ({ start: defaultStart(), macroBase: 1, iron: false, sound: true, autoRest: true,
  medStage: 1, breathStage: 1, hardLevel: 1, sitLen: 30, imStart: null, rangeStart: null,
  camp: false, campStart: CAMP_START_DEFAULT, lastTen: false, taper: false, edge: true,
  levelStart: null, v12: true, v16: true,
  /* the measurement layer */
  ergUnit: "w", base: null,
  /* the season */
  program: "fighter", fightDate: null, profiles: null, textSize: "n", theme: "dark", colours: "fighter", soundMode: import.meta.env.MODE==="native"?"loud":"mix",
  /* the season builder: the answers, and every plan they have made */
  season: null, plans: null, planNote: "", planNoteAt: null, fadeDone: {},
  /* the day's clock, from the fuel app */
  breaks: DEFAULT_BREAKS(), len: {},
  /* MAKING WEIGHT: the day the line was set, then every redraw */
  wdraws: [] });

/* Settings saved before the season builder: the program switch and the
   fight date become the first plan, from the Monday the old clock ran
   from, so every week already logged keeps its place. A fresh install
   starts Prep's cycle. Optimal Fighter Classic was retired on 23
   November 2026: settings saved on it start Prep's cycle from the Monday
   its clock ran from, and so do settings saved with no plans at all. */
function migratePlans(st, fresh) {
  const d = FIGHT_DEFAULTS;
  if (fresh) { const from = defaultStart(); const season = { booked: false, classic: false };
    return { season, plans: [{ from, made: from, inputs: season }] }; }
  const camp = st.program === "camp" || (!!st.camp && st.program !== "prep" && st.program !== "transition");
  const prep = st.program === "prep" || st.program === "transition";
  if (!camp && !prep) { const from = mondayIso(st.start || defaultStart()); const season = { booked: false, classic: false };
    return { season, plans: [{ from, made: from, inputs: season }] }; }
  if (camp) {
    const from = mondayIso(st.fightDate ? addDays(mondayIso(st.fightDate), -63) : (st.campStart || CAMP_START_DEFAULT));
    const fight = st.fightDate || addDays(from, 63 + 5);
    const season = Object.assign({ booked: true, fight, classic: false }, d);
    return { season, plans: [{ from, made: from, inputs: season }], fightDate: fight };
  }
  const from = mondayIso(st.start || defaultStart());
  const season = st.fightDate ? Object.assign({ booked: true, fight: st.fightDate, classic: false }, d) : { booked: false, classic: false };
  return { season, plans: [{ from, made: from, inputs: season }] };
}
const FIELD_NAMES = { booked: "fight booked", fight: "date", rounds: "rounds", mins: "minutes", rest: "rest", weighIn: "weigh-in", fitness: "fitness", emphasis: "emphasis", classic: "program", program: "program",
  limit: "weight limit", tol: "tolerance", natural: "natural weight" };
const WEIGH_NAME = { am: "day before, morning", before: "day before, afternoon or evening", day: "on the day" };
const blankKg = (x) => (x == null || String(x).trim() === "" ? "—" : String(x).replace(",", ".") + " kg");
/* what runs with no fight booked */
const PROG_SAY = { prep: "Prep", spp: "Strength, Power and Physique", classic: "Optimal Fighter Classic" };
const progOf = (x) => (x.classic ? "classic" : x.spp ? "spp" : "prep");
const showVal = (k, x) => (k === "booked" ? (x ? "yes" : "no") : k === "classic" ? (x ? "Optimal Fighter Classic" : "Prep") : k === "program" ? PROG_SAY[x] || String(x) : k === "fight" ? (x ? fmtDate(x) : "—") : k === "rest" ? x + " s"
  : k === "weighIn" ? WEIGH_NAME[x] || WEIGH_NAME.before : WEIGHT_FIELDS.indexOf(k) >= 0 ? blankKg(x) : String(x));
/* The weight plan never changes the training: a change to the limit, the
   tolerance, the natural weight, or the weigh-in's time of day re-draws
   the line and leaves the plans alone. */
const kgStr = (x) => (x == null || String(x).trim() === "" ? "" : String(Number(String(x).replace(",", "."))));
function trainingChanged(was, now) {
  const a = Object.assign({ booked: false, classic: false, spp: false }, FIGHT_DEFAULTS, was || {}), b = Object.assign({ booked: false, classic: false, spp: false }, FIGHT_DEFAULTS, now || {});
  const keys = ["booked", "fight", "rounds", "mins", "rest", "fitness", "emphasis", "classic", "spp"];
  return keys.some((k) => String(a[k]) !== String(b[k])) || ((a.weighIn === "day") !== (b.weighIn === "day")) || !!a.restart !== !!b.restart || !!a.repeat !== !!b.repeat
    || JSON.stringify(a.booked ? a.more || [] : []) !== JSON.stringify(b.booked ? b.more || [] : []);
}
/* BOXING TONIGHT: the day's own switch on FOOD, or else the weekday ticked
   in Settings */
const boxingTonight = (fd, st, day) => (fd && fd.box != null ? !!fd.box : !!((st && st.boxDays) || {})[day]);
/* the first Monday of the camp for this fight, off the built season */
const campMonOf = (season, fight) => { const r = season && (season.rows || []).find((x) => x.program === "camp" && x.camp && x.camp.fight === fight);
  return r ? r.campStart : null; };
/* the line's draws after a change: off without a limit; a new fight once
   the last one is behind you starts afresh; any change redraws */
function nextDraws(prev, cfg, today) {
  if (!cfg) return [];
  const ds = prev || [], last = ds[ds.length - 1];
  if (!last || (last.cfg.fight < today && last.cfg.fight !== cfg.fight)) return [{ at: today, cfg }];
  return sameCfg(last.cfg, cfg) ? ds : ds.concat([{ at: today, cfg }]);
}
/* "fitness low → moderate · emphasis none → power". `running`: the program
   running into the plan's Monday, for what START AGAIN or START NOW does */
function changeLine(was, now, running, weekDoc) {
  const a = Object.assign({ booked: false, classic: false, spp: false }, FIGHT_DEFAULTS, was || {}), b = Object.assign({ booked: false, classic: false, spp: false }, FIGHT_DEFAULTS, now || {});
  a.program = progOf(a); b.program = progOf(b);
  const keys = b.booked ? ["booked", "fight", "rounds", "mins", "rest", "weighIn", "fitness", "emphasis", "limit", "tol", "natural"] : b.program === "prep" ? ["booked", "program", "fitness"] : ["booked", "program"];
  const same = (k) => (WEIGHT_FIELDS.indexOf(k) >= 0 ? kgStr(a[k]) === kgStr(b[k]) : String(a[k]) === String(b[k]));
  const line = keys.filter((k) => !same(k)).map((k) => FIELD_NAMES[k] + " " + showVal(k, a[k]) + " → " + showVal(k, b[k])).join(" · ");
  if (b.repeat && !b.restart && !b.booked && b.program === "spp" && running === "spp") return (line ? line + " · " : "") + "Strength, Power and Physique repeats week " + weekDoc;
  if (!b.restart) return line;
  const again = !b.booked && b.program === "spp" ? (running === "spp" ? "Strength, Power and Physique starts again at week 1" : "Strength, Power and Physique starts now")
    : !b.booked && running === "spp" ? "Prep starts now" : "Prep starts again at week 1";
  return (line ? line + " · " : "") + again;
}

export default function App() {
  const [st, setStRaw] = useState(DEF_ST());
  const [loaded, setLoaded] = useState(false), [youthRaw, setYouthRaw] = useState(null);
  const [tab, setTab] = useState("today");
  /* (brief 63) a tab opens at its top */
  useEffect(() => { if (typeof window !== "undefined" && window.scrollTo) window.scrollTo(0, 0); }, [tab]);
  /* TODAY shows HOME, or the session screen over it (focus) */
  const [inFocus, setFocusRaw] = useState(false);
  /* (brief 60) the page of the day HOME shows: null for HOME itself, or MORNING, GYM, EVENING or FOOD */
  const [dayPage, setDayPageRaw] = useState(null);
  const [selDay, setSelDay] = useState(null);
  const [weekPick, setWeekPick] = useState(false);
  const [view, setViewRaw] = useState(null);
  const [proto, setProto] = useState(null);
  const [plates, setPlates] = useState(null);
  const [trackSub, setTrackSub] = useState(null);
  const [photoDate, setPhotoDate] = useState(null);
  const [done, setDoneRaw] = useState({});
  const [log, setLogRaw] = useState({});
  const [maxesKept, setMaxesRaw] = useState({});
  const [maxHist, setMaxHistRaw] = useState([]);
  /* (brief 58) the maxes as the app reads them: the next programme's numbers
     follow yours (withNext, better.js), worked out here so nothing stored
     changes. What's stored, and what a backup carries, is maxesKept. */
  const maxes = useMemo(() => withNext(maxesKept, maxHist), [maxesKept, maxHist]);
  const [body, setBodyRaw] = useState([]);
  const [readyMap, setReadyRaw] = useState({});
  const [sparMap, setSparRaw] = useState({});
  const [swapMap, setSwapRaw] = useState({});
  const [boxMap, setBoxRaw] = useState({});
  const [notes, setNotesRaw] = useState({});
  const [forge, setForgeRaw] = useState([]);
  const [fweek, setFweekRaw] = useState(1);
  const [hwLog, setHwRaw] = useState([]);
  const [calis, setCalisRaw] = useState(DEF_CALIS());
  const [morning, setMorningRaw] = useState({});
  const [photos, setPhotosRaw] = useState({});
  const [fuel, setFuelRaw] = useState(null);
  const [flowAt, setFlowAtRaw] = useState({});
  const [fdays, setFdaysRaw] = useState({});
  const [menuAll, setMenuAllRaw] = useState({});
  const [cook, setCookRaw] = useState(null);
  const [foods, setFoodsRaw] = useState([]);
  const [shop, setShopRaw] = useState({});
  const [tape, setTapeRaw] = useState([]);
  const [eat, setEatRaw] = useState({});
  const [backedAt, setBackedAt] = useState(null);
  const [imDay, setImDayRaw] = useState({});
  const [imSit, setImSitRaw] = useState([]);
  const [imHard, setImHardRaw] = useState([]);
  const [imWk, setImWkRaw] = useState({});
  const [tool, setTool] = useState(null);
  const [weekSub, setWeekSub] = useState("docs");
  const [foodSub, setFoodSub] = useState(null);
  /* MORE opens on its list; each row is a page of its own */
  const [moreSub, setMoreSub] = useState("menu");
  const [devScale, setDevScale] = useState(1);
  const probeRef = useRef(null);
  const T = useTimer(st.sound,import.meta.env.MODE==="native"?st.nativeLiveClock!==false:st.nativeLiveClock,import.meta.env.MODE==="native"?st.spokenCues===true:st.spokenCues!==false,st.spokenVoice,st.soundMode==="loud",st.spokenStyle,st.spokenStartFinish!==false,st.spokenPhaseCalls!==false);

  /* The phone's own text size, measured once off a probe styled with the
     system body font, multiplied by the app's own three steps. */
  useEffect(() => {
    try {
      const el = probeRef.current; if (!el) return;
      const px = parseFloat(window.getComputedStyle(el).fontSize);
      if (px > 0) setDevScale(Math.max(0.9, Math.min(1.6, px / 17)));
    } catch (e) {}
  }, []);

  const mk = (setter, key) => Object.assign((val) => { setter(val); return save(key, val); }, { storeKey: key, applyState: setter });
  const setSt = mk(setStRaw, KEYS.st), setDone = mk(setDoneRaw, KEYS.done), setLog = mk(setLogRaw, KEYS.log);
  const setMaxes = mk(setMaxesRaw, KEYS.maxes), setMaxHist = mk(setMaxHistRaw, KEYS.maxHist), setBody = mk(setBodyRaw, KEYS.body);
  const setReadyMap = mk(setReadyRaw, KEYS.ready), setSparMap = mk(setSparRaw, KEYS.spar), setSwapMap = mk(setSwapRaw, KEYS.swap);
  const setBoxMap = mk(setBoxRaw, KEYS.box), setNotes = mk(setNotesRaw, KEYS.notes);
  const setForge = mk(setForgeRaw, KEYS.forge), setFweek = mk(setFweekRaw, KEYS.fweek), setHwLog = mk(setHwRaw, KEYS.hw);
  const setCalis = mk(setCalisRaw, KEYS.calis);
  const setMorning = mk(setMorningRaw, KEYS.morning), setPhotos = mk(setPhotosRaw, KEYS.photos), setFuel = mk(setFuelRaw, KEYS.fuel);
  const setFlowAt = mk(setFlowAtRaw, KEYS.flow);
  const setFdays = mk(setFdaysRaw, KEYS.fday), setMenuAll = mk(setMenuAllRaw, KEYS.menu), setCook = mk(setCookRaw, KEYS.cook);
  const setFoods = mk(setFoodsRaw, KEYS.foods), setShop = mk(setShopRaw, KEYS.shop), setTape = mk(setTapeRaw, KEYS.tape), setEat = mk(setEatRaw, KEYS.eat);
  const kbeep = useBeep(st.sound);
  const K = useKTimer(kbeep);
  /* a newer copy of the app waits while a clock is running: a reload would lose it */
  const busyRef = useRef(false);
  busyRef.current = !!((T.t && !T.t.done) || (K.t && !K.t.done));
  useEffect(() => { whileBusy(() => busyRef.current||liftTempoActive()); return () => whileBusy(null); }, []);
  const setImDay = mk(setImDayRaw, IM_KEYS.day), setImSit = mk(setImSitRaw, IM_KEYS.sit);
  const setImHard = mk(setImHardRaw, IM_KEYS.hard), setImWk = mk(setImWkRaw, IM_KEYS.wk);

  useEffect(() => { (async () => {
    const s0 = await load(KEYS.st, null);
    let migrated = await load("o8s-migrated", false);
    let mig = {};
    if (!migrated) {
      const m8 = await load("o8-maxes", null); if (m8) mig.maxes = m8;
      const s8 = await load("o8-settings", null); if (s8) mig.settings = s8;
      const m7 = await load("o7-maxes", null); if (m7 && !mig.maxes) mig.maxes = m7;
      const s7 = await load("o7-settings", null); if (s7 && !mig.settings) mig.settings = s7;
      const m6 = await load("o6-maxes", null); if (m6 && !mig.maxes) mig.maxes = m6;
      const s6 = await load("o6-settings", null); if (s6 && !mig.settings) mig.settings = s6;
      const b6 = await load("o6-body", null); if (b6 && b6.length) mig.body = b6;
      const f6 = await load("o6-forge", null); if (f6 && f6.length) mig.forge = f6;
      const h6 = await load("o6-hw", null); if (h6 && h6.length) mig.hw = h6;
      const m5 = await load("o5-maxes", null);
      if (m5 && !mig.maxes) mig.maxes = { squat: m5.squat, bench: m5.bench, tbdl: m5.tbdl, pp: m5.pp };
      const b5 = await load("o5-body", null); if (b5 && b5.length && !mig.body) mig.body = b5;
      const f5 = await load("o5-forge", null); if (f5 && f5.length && !mig.forge) mig.forge = f5;
      const fw5 = await load("o5-forgeweek", null); if (fw5) mig.fweek = fw5;
      const h5 = await load("o5-hw", null); if (h5 && h5.length && !mig.hw) mig.hw = h5;
      const l5 = await load("o5-log", null);
      if (l5) { const t = {}; let mm = 0; Object.keys(l5).forEach((k) => { const m = k.match(/^m(\d+)w16-test-/); if (m && l5[k] && l5[k].w) { t[k] = { w: l5[k].w }; mm = Math.max(mm, Number(m[1])); } });
        if (Object.keys(t).length) { mig.testLog = t; mig.macroBase = mm + 1; } }
      await save("o8s-migrated", true);
    }
    let st1 = s0 || Object.assign(DEF_ST(), mig.settings || {}, mig.macroBase ? { macroBase: mig.macroBase } : {});
    // Native beta defaults previously respected silent mode, even for gym timers.
    // Make audible mixed playback the native default; keep the explicit master mute.
    st1=timerSoundPreferences(st1,import.meta.env.MODE==="native");
    // Keep a saved palette choice; older records without one use the new default.
    if (st1.colours !== coloursNow(st1.colours)) st1 = Object.assign({}, st1, { colours: coloursNow(st1.colours) });
    let done0 = await load(KEYS.done, {});
    if (!st1.v12) { done0 = migrateDone(done0); st1 = Object.assign({}, st1, { v12: true }); save(KEYS.done, done0); }
    if (!st1.v16) { done0 = boxJumpsDone(done0); st1 = Object.assign({}, st1, { v16: true }); save(KEYS.done, done0); }
    if (!st1.plans || !st1.plans.length) st1 = Object.assign({}, st1, migratePlans(st1, !s0 && !mig.settings));
    /* a phone with nothing saved gets the welcome, once */
    if (!s0 && !mig.settings) st1 = Object.assign({}, st1, { welcome: true });
    /* an open head check carried over an erase of this phone's records (native-backup-device.js) */
    const heads=import.meta.env.MODE==="native"?await load(HEAD_CARRY_KEY,null):null;
    if(heads)st1=Object.assign({},st1,{head:carryHeads(heads,st1.head)});
    setStRaw(st1); const headsKept=save(KEYS.st, st1); if(heads){await headsKept;await save(HEAD_CARRY_KEY,null);}
    const mx = await load(KEYS.maxes, null); setMaxesRaw(mx || mig.maxes || {}); if (!mx && mig.maxes) save(KEYS.maxes, mig.maxes);
    const bd = await load(KEYS.body, null); setBodyRaw(bd || mig.body || []); if (!bd && mig.body) save(KEYS.body, mig.body);
    const fg = await load(KEYS.forge, null); setForgeRaw(fg || mig.forge || []); if (!fg && mig.forge) save(KEYS.forge, mig.forge);
    const fw = await load(KEYS.fweek, null); setFweekRaw(fw || mig.fweek || 1);
    const hw = await load(KEYS.hw, null); setHwRaw(hw || mig.hw || []); if (!hw && mig.hw) save(KEYS.hw, mig.hw);
    const lg = await load(KEYS.log, null); const lg1 = lg || mig.testLog || {}; setLogRaw(lg1); if (!lg && mig.testLog) save(KEYS.log, lg1);
    setDoneRaw(done0); setMaxHistRaw(await load(KEYS.maxHist, []));
    setReadyRaw(await load(KEYS.ready, {})); setSparRaw(await load(KEYS.spar, {})); setSwapRaw(await load(KEYS.swap, {}));
    setBoxRaw(await load(KEYS.box, {})); setNotesRaw(await load(KEYS.notes, {}));
    setCalisRaw(Object.assign(DEF_CALIS(), await load(KEYS.calis, null) || {}));
    setMorningRaw(await load(KEYS.morning, {})); setPhotosRaw(await load(KEYS.photos, {})); setFuelRaw(await load(KEYS.fuel, null));
    setFlowAtRaw(await load(KEYS.flow, {}));
    /* left on the session screen today, less than half an hour ago: it opens there again; otherwise on the day page,
       with the tabs (brief 59) — and on the page of the day it was left on, under the same half hour (brief 60) */
    setBackedAt(await load(BACKED_KEY, null));
    /* (brief 64) ask the phone to keep the app's data, not clear it when space runs short */
    try { if (typeof navigator !== "undefined" && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* not on this browser */ }
    const seen = await load(VIEW_KEY, null);
    if (seen && seen.d === iso(new Date()) && seen.at && Date.now() - seen.at < AWAY_MS) {
      if (seen.focus) setFocusRaw(true);
      if (DAY_PAGES.indexOf(seen.page) >= 0) setDayPageRaw(seen.page); }
    setFdaysRaw(await load(KEYS.fday, {})); setMenuAllRaw(await load(KEYS.menu, {})); setCookRaw(await load(KEYS.cook, null));
    setFoodsRaw(await load(KEYS.foods, [])); setShopRaw(await load(KEYS.shop, {})); setTapeRaw(await load(KEYS.tape, [])); setEatRaw(await load(KEYS.eat, {}));
    setImDayRaw(await load(IM_KEYS.day, {})); setImSitRaw(await load(IM_KEYS.sit, []));
    setImHardRaw(await load(IM_KEYS.hard, [])); setImWkRaw(await load(IM_KEYS.wk, {}));
    if(import.meta.env.DEV&&import.meta.env.MODE==="native"&&import.meta.env.VITE_FIGHTER_ADAPTIVE_CANDIDATE==="true"&&import.meta.env.VITE_FIGHTER_COACH_DEV==="true"&&st1.entryRole==="coach"&&!st1.welcome){setTab("more");setMoreSub("coach");setFocusRaw(false);setDayPageRaw(null);}
    if (import.meta.env.MODE === "native") setYouthRaw(await readKept(window.storage));
    setLoaded(true);
  })(); }, []);

  /* ---------------- THE SEASON ----------------
     The plans in settings, laid end to end by the season builder. The
     week on screen decides which program MODE points at, before anything
     reads a prescription. */
  const dayIso = iso(new Date());
  // The new programmes are on in two places only: a development build that asks for them, and the iPhone build, where
  // .env.native sets the second switch. The live web build has neither, so it stays exactly as it is.
  const adaptiveFlag=(import.meta.env.DEV && import.meta.env.VITE_FIGHTER_ADAPTIVE_CANDIDATE==="true")||(import.meta.env.MODE==="native" && import.meta.env.VITE_FIGHTER_NATIVE_PROGRAMMES==="true");
  const adaptiveState=useAdaptiveAthlete(adaptiveFlag,loaded);
  const adaptiveLedger=adaptiveState.snapshot?.ledger;
  // An athlete with an earlier programme can go back to it, and forward again, at any time. Nothing is deleted either
  // way: the choice is one setting, and both sets of records stay where they are.
  const adaptiveSaved=adaptiveFlag&&!!adaptiveLedger?.plans.length;
  const hasEarlierProgramme=Object.keys(log).length>0||Object.keys(done).length>0||!!st.season?.booked;
  const onPreviousProgramme=adaptiveSaved&&hasEarlierProgramme&&st.programmeView==="previous";
  const adaptiveActive=adaptiveSaved&&!onPreviousProgramme;
  // Under 18 in the iPhone app: the adult programmes never open, the fixed one included. 16 and 17 have their own pathway, in a
  // build that switches it on. The live web app has no athlete age, so nothing changes there.
  /* AGE FIRST. A new athlete is asked before the welcome, the adult programmes, the photos, the body targets or any other page, and
     under 18 none of those pages is ever drawn. The profile's age, once there is one, is the one that counts. */
  const knownAge=Number.isInteger(st.athleteProfile?.age)?st.athleteProfile.age:Number.isInteger(st.ageGiven)?st.ageGiven:null;
  const under18=import.meta.env.MODE==="native"&&knownAge!==null&&knownAge<18;
  const askAge=import.meta.env.MODE==="native"&&loaded&&(!!st.askAge||knownAge===null&&(!!st.welcome||youthPathwayOn()));
  const youthOpen=under18&&youthPathwayOn()&&isYouthAge(knownAge);
  const coachDemoOpen=loaded&&!askAge&&coachDemoAllowed(knownAge,import.meta.env);
  // Notification opt-in is device-local. A missing or under-18 profile must not retain an adult reminder.
  const reminderAdultProfile=reminderAdult(st);
  useEffect(()=>{if(loaded&&!reminderAdultProfile)cancelTrainingReminder().catch(()=>{});},[loaded,reminderAdultProfile]);
  /* A head knock reported on the under-18 pages stays closed after a birthday or a corrected age. It is read before the first page is
     drawn (below, with the other records) and again whenever it changes. If it can't be read, training stays shut. */
  const keptHold=useMemo(()=>import.meta.env.MODE==="native"&&loaded&&!under18&&!askAge?keptHoldOf(youthRaw,dayIso):null,[loaded,under18,askAge,youthRaw,dayIso]);
  useEffect(()=>import.meta.env.MODE==="native"?window.storage?.subscribe?.(keys=>{if(keys.includes(YOUTH_KEY))readKept(window.storage).then(setYouthRaw);}):undefined,[]);
  const chooseProgramme=view=>{setSt({...st,programmeView:view});setTab("today");setDayPageRaw(null);setFocusRaw(false);setSelDay(null);setMoreSub("menu");};
  const adaptiveDayNow=adaptiveActive?adaptiveCalendarDay(adaptiveLedger,dayIso):null;
  // Coach Mode needs an online service that does not exist yet: development builds only, whatever else is switched on.
  const coachEntryFlag=import.meta.env.DEV&&adaptiveFlag&&import.meta.env.MODE==="native"&&import.meta.env.VITE_FIGHTER_COACH_DEV==="true";
  const coachController=coachEntryFlag?getNativeAccountRuntime()?.controller:null;
  const coachRoleOnly=coachEntryFlag&&st.entryRole==="coach"&&!st.athleteProfile;
  const enterCoachMode=()=>{setSt({...st,entryRole:"coach",welcome:false});setTab("more");setMoreSub("coach");setFocusRaw(false);setDayPageRaw(null);};
  const enterAthleteMode=()=>{setSt({...st,entryRole:"athlete",welcome:!st.athleteProfile});setTab("today");setMoreSub("menu");setDayPageRaw(null);setFocusRaw(false);};
  const coachAssignmentFingerprint=adaptiveLedger?.plans.map(p=>p.coachSource?.assignment||"").join(":")||"";
  useEffect(()=>{const p=adaptiveDayNow?.plan;if(adaptiveDayNow?.status==="coach-ended"&&p&&T.t?.restGroup?.startsWith("adaptive:"+p.id+"-v"+p.version+"-"))T.close();},[adaptiveDayNow?.status,adaptiveDayNow?.plan?.id,adaptiveDayNow?.plan?.version,T.t?.restGroup]);
  useEffect(()=>{
    if(!coachController?.coachLocalAvailable||!coachAssignmentFingerprint.replace(/:/g,""))return;
    const refresh=()=>{coachController.coachRefreshLocalAssignments().catch(()=>{});};
    refresh();const visible=()=>{if(document.visibilityState==="visible")refresh();};
    document.addEventListener("visibilitychange",visible);return()=>document.removeEventListener("visibilitychange",visible);
  },[coachController,coachAssignmentFingerprint]);

  const [legacyProgress,setLegacyProgress]=useState(false);
  const openAdaptiveSetup=()=>{setTab("more");setMoreSub("adaptive-athlete");setFocusRaw(false);};
  PHYSIQUE_VARIANTS.history=import.meta.env.MODE==="native"?st.physiqueAccessoryHistory||[]:[];
  const plans = st.plans || [];
  /* the head check's answers hold or start each transition */
  const heads = st.head || {};
  const season = useMemo(() => buildSeason({ plans, today: dayIso, strapBack: (d) => strapBackBy(morning, st, d), head: (f) => heads[f] || null }),
    [JSON.stringify(plans), dayIso, morning, st.base, JSON.stringify(heads)]);
  SEASON.s = season;
  /* THE EDGE: the switch, and the mornings the check has recorded */
  EDGE.manual = st.edge !== false;
  EDGE.ready = readyMap;
  /* the comeback week that's running, and the ones before it: a day lived at that dose still reads at it */
  COMEBACK.spans = (st.comeback && st.comeback.from ? [st.comeback] : []).concat(st.comebackOld || []).filter((x) => x && x.from && x.to);
  GATE.log = log; GATE.profiles = st.profiles || null; GATE.source = st.velSource || null;
  MOVE.start = st.moveStart || MOVE_SINCE;

  const curRow = rowOn(season, dayIso) || (season.rows.length && season.rows[0].mon > dayIso ? season.rows[0] : season.rows[season.rows.length - 1]) || null;
  const current = useMemo(() => {
    if (curRow) return { macro: curRow.mac, week: curRow.kw, pre: curRow.mon > dayIso, row: curRow };
    return { macro: "P", week: 1, pre: true }; },
    [curRow, dayIso]);
  const today = todayKey();
  /* (brief 99) Before week 1 begins (a new install at the weekend starts on
     the next Monday) no day of the programme is today: TODAY opens on week
     1's Monday as a preview, under today's real date, and no day in the
     strip is marked as today. */
  const homeDay = current.pre ? "mon" : today;
  const shown = selDay || { macro: current.macro, week: current.week, day: homeDay };
  const isToday = !current.pre && shown.macro === current.macro && shown.week === current.week && shown.day === today;
  const preHome = current.pre && !selDay;
  const vw = view || { macro: current.macro, week: current.week };
  const setView = (x) => setViewRaw(x);
  /* the week on screen points MODE at its program */
  const focus = tab === "more" && moreSub === "plan" && weekSub === "week" ? vw : shown;
  setModeFor(focus.macro);
  const program = MODE.program;
  const shownRow = MODE.mac ? seasonRow(shown.macro, shown.week) : null;
  const L = MODE.mac ? Math.max(1, segmentOf(seasonRow(focus.macro, focus.week)).length) : 16;
  /* the date a season day falls on, for the header, the pages and the tables */
  const campLabel = shownRow ? (day) => fmtDate(addDays(shownRow.mon, DAYS.indexOf(day))) : null;

  /* The Monday a week falls on, whichever program is running. */
  const monOf = useCallback((mac, wk) => {
    if (MAC_PROGRAM[mac]) {
      const r = rowByKey(season, mac, wk);
      return r ? r.mon : mondayIso(dayIso);
    }
    /* a week logged on Optimal Fighter Classic, before it was retired: dated off its old clock */
    return iso(addWeeks(mondayOf(parseISO(st.start)), ((mac - st.macroBase) * (st.iron ? 18 : 16)) + (wk - 1)));
  }, [season, st.start, st.macroBase, st.iron, dayIso]);

  const bw = num(body[0] && body[0].bw) || (import.meta.env.MODE==="native"?profileWeight(st.athleteProfile):null) || 80;
  /* `also`: the other lifts the same number sets — test week's top
     triples are the camp's working weights too */
  const onSetMax = (lift, kg, src, also) => { const ks = [lift].concat(also || []); const nx = Object.assign({}, maxesKept); ks.forEach((k) => { nx[k] = kg; }); setMaxes(nx);
    setMaxHist(ks.map((k) => ({ d: new Date().toISOString().slice(0, 10), lift: k, kg, src, macro: current.macro, week: current.week })).concat(maxHist)); buzz([50, 30, 50]);
    toast("Working max saved · " + kg + " kg"); };
  const addBody = (t) => { setBody([Object.assign({ d: new Date().toISOString().slice(0, 10), m: current.macro }, t)].concat(body)); toast("Measurements saved"); };

  const dk = dayKey(shown.macro, shown.week, shown.day);
  const pdk = prevDayKey(shown.macro, shown.week, shown.day, L);
  /* what takes cards off a day in the week: a sore joint, or the shorter session */
  const offSig = JSON.stringify([log[SORE_KEY], Object.keys(log).filter((k) => /-short$/.test(k) && (log[k] || {}).on)]);
  const weekStats = useMemo(() => { let g = 0, y = 0, r = 0, slow = 0, spr = 0, dn = 0, planned = 0, due=0, doneDue=0, pastDue=0, donePast=0, todayPlanned=false, todayDone=false;
    const fighter=true;
    const statWeek=fighter?current:shown;
    const monday=monOf(statWeek.macro,statWeek.week);
    if(fighter)setModeFor(statWeek.macro);
    try {
    DAYS.forEach((d,i) => { const rx = rxFor(statWeek.week, d); const k = dayKey(statWeek.macro, statWeek.week, d); const rv = readyMap[k]; if (rv === "G") g++; if (rv === "Y") y++; if (rv === "R") r++;
      if (boxMap[k] === "slow") slow++; if (sparMap[k]) spr++;
      const [n, tot] = daysWork(statWeek.week, d, rx, rx, done[k]); if (tot) { planned++; const completed=n>=tot; if (completed) dn++;
        const date=addDays(monday,i); if(date<=dayIso){due++;if(completed)doneDue++;} if(date<dayIso){pastDue++;if(completed)donePast++;}
        if(date===dayIso){todayPlanned=true;todayDone=completed;}
      } });
    } finally { if(fighter)setModeFor(focus.macro); }
    return {g,y,r,slow,spar:spr,done:dn,planned,due,doneDue,pastDue,donePast,todayPlanned,todayDone}; }, [readyMap,boxMap,sparMap,done,shown.macro,shown.week,program,season,st.edge,st.lastTen,st.comeback,offSig,dayIso,monOf,st.colours,current.macro,current.week,focus.macro]);
  const weekDoneMap = useMemo(() => { const out = {};
    const wks = MODE.mac ? segmentOf(seasonRow(vw.macro, vw.week)).map((r) => r.kw) : Array.from({ length: L }, (_, i) => i + 1);
    for (const w of wks) { let dn = 0, tot = 0;
    DAYS.forEach((d) => { const rx = rxFor(w, d); const [n, t] = daysWork(w, d, rx, rx, done[dayKey(vw.macro, w, d)]); if (t) { tot++; if (n >= t) dn++; } });
    out[w] = tot ? dn / tot : null; } return out; }, [done, vw.macro, vw.week, L, program, season, st.edge, st.lastTen, st.comeback, offSig]);

  /* ---------------- THE DAY'S TICKS AND RANGE'S CLOCK ----------------
     Iron Mind was taken out on 20 November 2026; its day record still holds
     every tick on TODAY. */
  /* RANGE runs on its own twelve-week clock, so it keeps counting when the
     training program restarts at week 1 and THE KEEP really is for good. */
  const rangeStart = st.rangeStart || st.start;
  const rangeWeekOf = useCallback((macro, week) => {
    const mon = parseISO(monOf(macro, week));
    return Math.max(1, weeksApart(parseISO(rangeStart), mon) + 1);
  }, [monOf, rangeStart]);
  const rangeWeek = rangeWeekOf(current.macro, current.week);
  const shownRangeWeek = rangeWeekOf(shown.macro, shown.week);
  /* the test weeks so far, oldest first — what TRACK charts */
  const rangeTestWeeks = useMemo(() => { const out = [];
    season.rows.filter((r) => r.mon <= dayIso).forEach((r) => { const rw = rangeWeekOf(r.mac, r.kw); if (!isTestWeek(rw)) return;
      out.push({ key: "m" + r.mac + "w" + r.kw, label: "rw" + rw, rangeWeek: rw }); });
    return out.slice(-8); }, [rangeWeekOf, season, dayIso]);
  /* OPTIMAL FIGHTER · MOVE's test weeks, for TRACK */
  const moveTestWeeks = useMemo(() => season.rows.filter((r) => r.mon <= dayIso).map((r) => ({ r, mw: moveWeekOf(r.mon, st.moveStart || MOVE_SINCE) }))
    .filter((x) => isMoveTestWeek(x.mw)).map((x) => ({ key: "m" + x.r.mac + "w" + x.r.kw, label: "Week " + x.mw })).slice(-8), [season, dayIso, st.moveStart]);
  const taperNow = !!st.taper;

  /* The four range tests live on the existing log key, one entry per field,
     so export/import and the "o8s-…" keys are untouched. */
  const rangeKey = (macro, week) => "m" + macro + "w" + week;
  const rangeGet = (key, id) => { const e = log[key + "-range-" + id]; return e ? e.w : ""; };
  const rangePut = (key, id, val) => { const n = Object.assign({}, log); n[key + "-range-" + id] = { w: val }; setLog(n); };

  /* The flow ticks the day it is showing, not the day it happens to be, so a
     day filled in after the fact lands on its own date. */
  const tickOn = (isoDay) => (k, val) => { const cur = imDay[isoDay] || {}; const ticks = Object.assign({}, cur.ticks);
    if (!!ticks[k] === !!val) return; ticks[k] = !!val;
    setImDay(Object.assign({}, imDay, { [isoDay]: Object.assign({}, cur, { ticks }) })); buzz(20); };
  /* ---------------- THE MEASUREMENT LAYER ----------------
     The peak heart rate — the highest 20-minute test on file, or the
     number typed into the easy-zone panel — paces the easy zone;
     the week's seven dates fill the weekly check's sleep averages from
     the mornings; the morning flag rides on the daily check. */
  const peakHR = useMemo(() => peakHeartRate(log, st.easyPeak), [log, st.easyPeak]);
  const weekDates = useMemo(() => {
    const mon = monOf(shown.macro, shown.week);
    return Array.from({ length: 7 }, (_, i) => addDays(mon, i));
  }, [monOf, shown.macro, shown.week]);
  /* The morning numbers belong to the day you are looking at, not to the
     day it happens to be: tapping MON on the day strip shows Monday's
     morning, so a morning missed on the day can be filled in after it.
     Only a day that hasn't happened yet has nothing to show. */
  const shownIso = weekDates[DAYS.indexOf(shown.day)] || dayIso;
  const shownFuture = shownIso > dayIso;
  const mFlag = useMemo(() => morningFlag(morning[shownIso], morning, st, shownIso), [morning, st, shownIso]);
  /* Strength, Power and Physique's photos: the Sunday of weeks 4, 8 and 12 */
  const photoDay = curRow && curRow.program === "spp" ? sppPhotoDay(curRow.doc, today) : isPhotoDay(MODE.camp, current.week, today);
  const shownPhotoDay = shownRow && shownRow.program === "spp" ? sppPhotoDay(shownRow.doc, shown.day) : isPhotoDay(MODE.camp, shown.week, shown.day);
  const photosShown = photos[shownIso] || {};
  const dateOf = useCallback((mac, wk, dy) => {
    const di = Math.max(0, DAYS.indexOf(dy || "sun"));
    return fmtDate(addDays(monOf(mac, wk), di));
  }, [monOf]);
  /* The fuel app's backup: its fu8- keys come across — the chosen options,
     the cooked-batch weights and saved ratios, the shopping list, the
     referee's weigh-ins, and the break times and session lengths. An older
     export with only bodyweight and waist in it still reads as before. */
  const applyFuelBackup = (txt) => {
    let obj; try { obj = JSON.parse(String(txt).trim()); } catch (e) { return "That isn't a fuel app backup."; }
    const data = obj && typeof obj === "object" && obj.data && typeof obj.data === "object" ? obj.data : obj;
    const got = [];
    if (data && typeof data === "object" && Object.keys(data).some((k) => /^fu8-/.test(k))) {
      const m = data["fu8-menu"];
      if (m && typeof m === "object") { setMenuAll(Object.assign({}, menuAll, m, { picks: Object.assign({}, menuAll.picks, m.picks), used: Object.assign({}, menuAll.used, m.used) }));
        got.push(Object.keys(m.picks || {}).length + " chosen options"); }
      if (data["fu8-cook"]) { setCook(Object.assign({}, cook, data["fu8-cook"])); got.push("the cooked-batch weights"); }
      if (Array.isArray(data["fu8-foods"]) && data["fu8-foods"].length) { const names = {}; const merged = data["fu8-foods"].concat(foods).filter((x) => x && !names[x.n] && (names[x.n] = 1)); setFoods(merged); got.push(data["fu8-foods"].length + " saved ratios"); }
      if (data["fu8-shop"] && typeof data["fu8-shop"] === "object") { setShop(data["fu8-shop"]); got.push("the shopping list"); }
      if (Array.isArray(data["fu8-tape"]) && data["fu8-tape"].length) {
        const by = {}; tape.forEach((r) => { by[r.d] = r; }); data["fu8-tape"].forEach((r) => { if (r && r.d) by[r.d] = Object.assign({}, by[r.d], r); });
        setTape(Object.keys(by).sort().map((k) => by[k])); got.push(data["fu8-tape"].length + " referee readings"); }
      const fs = data["fu8-settings"];
      if (fs && typeof fs === "object") { const patch = {};
        if (Array.isArray(fs.breaks) && fs.breaks.length) patch.breaks = fs.breaks.slice(0, 2);
        if (fs.len && typeof fs.len === "object") { const own = {}; const d0 = { mon: 65, tue: 65, wed: 62, thu: 65, sat: 90, sun: 80 };
          Object.keys(fs.len).forEach((k) => { const n = num(fs.len[k]); if (n != null && n !== d0[k]) own[k] = n; });
          if (Object.keys(own).length) patch.len = Object.assign({}, st.len, own); }
        if (Object.keys(patch).length) { setSt(Object.assign({}, st, patch)); got.push("the break times and session lengths"); } }
      return got.length ? "From the fuel app: " + got.join(", ") + "." : "That fuel backup had nothing in it to bring across.";
    }
    const parsed = parseFuelExport(txt);
    if (!parsed) return "That file has no fuel app data the app could read.";
    setFuel(parsed); return parsed.entries.length + " day" + (parsed.entries.length === 1 ? "" : "s") + " imported from the fuel app.";
  };
  const importFuelText = async (file) => {
    try { return applyFuelBackup(await readTextFile(file)); } catch (e) { return "Couldn't read that file."; }
  };
  /* The dashboard's bodyweight and waist: the referee's weigh-ins, then an
     older fuel export if one was imported. */
  const fuelForDash = useMemo(() => {
    const entries = (tape || []).filter((r) => r && (r.kg != null || r.waist != null)).map((r) => ({ d: r.d, bw: r.kg, waist: r.waist }));
    const old = (fuel && fuel.entries) || [];
    const all = old.filter((e) => !entries.some((x) => x.d === e.d)).concat(entries).sort((a, b) => (a.d < b.d ? -1 : 1));
    return all.length ? { entries: all, importedAt: fuel && fuel.importedAt } : null;
  }, [tape, fuel]);

  /* The four yes/no taps live in the log beside everything else, and they
     resolve the day's readiness — so nothing downstream asks again. */
  const checkStored = (log[dk + "-check"] || {}).a || [];
  /* (brief 89) the first question is the morning's number against its
     normal: once the number is typed, the app answers it */
  const q1 = useMemo(() => rhrCheck(mFlag), [mFlag]);
  const checkA = withRhr(checkStored, q1);
  /* the two days before this one, for the three-yellows rule */
  const recentLevels = useMemo(() => {
    const i = DAYS.indexOf(shown.day); const out = [];
    for (let k = 1; k <= 2; k++) { const j = i - k; if (j < 0) break; out.push(readyMap[dayKey(shown.macro, shown.week, DAYS[j])] || ""); }
    return out;
  }, [readyMap, shown.macro, shown.week, shown.day]);
  /* back from illness, and he chose the easier day: that one day reads as red — the heavy and flat-out work off — whatever the numbers say */
  const illEasy = !!st.illPick && st.illPick.d === shownIso && !!st.illPick.easy;
  const readFor = (a, f, easy) => { const x = readiness(a, f, recentLevels); return easy && x.level && !x.ill ? Object.assign({}, x, { level: "R", illEasy: true }) : x; };
  const readNow = useMemo(() => readFor(checkA, mFlag, illEasy), [checkA, mFlag, recentLevels, illEasy]);
  /* `flag`: the morning's numbers as they are about to be, when they're what changed */
  const setCheckA = (a, flag) => { const f = flag || mFlag, eff = withRhr(a, rhrCheck(f)); const n = Object.assign({}, log); n[dk + "-check"] = { a: eff }; setLog(n);
    setReadyMap(Object.assign({}, readyMap, { [dk]: readFor(eff, f, illEasy).level })); };
  /* (brief 89) yesterday trained: a session block ticked, or a set logged */
  const trainedPrev = useMemo(() => (done[pdk] || []).length > 0 || Object.keys(log).some((k) => { if (k.indexOf(pdk + "-") !== 0) return false; const e = log[k];
    return !!e && Array.isArray(e.sets) && e.sets.some((x) => x && x.ok); }), [done, log, pdk]);
  const readyNow = readyMap[dk] || readNow.level || "";
  const sessionEvidence=(date)=>{
    const row=rowOn(season,date);if(!row)return null;
    const d=DAYS[(new Date(date+"T12:00:00Z").getUTCDay()+6)%7],m=row.mac,w=row.kw,k=dayKey(m,w,d);
    const snapshot=log[k+"-wkend"]?.workload, cm=log[k+"-cards"]?.m||{}, dl=done[k]||[];
    const cardComplete=c=>cm[c.key]===undefined?dl.includes(c.L):!!cm[c.key];
    if(snapshot?.plan?.length&&Array.isArray(snapshot.cards)&&snapshot.cards.length){
      return {scheduled:true,plan:snapshot.plan,allExercises:snapshot.cards.every(cardComplete),ended:true};
    }
    setModeFor(m);
    try {
      const swap=!!swapMap[k],p=prevDayKey(m,w,d,L);
      const rv=sparMap[p]&&!swap?"R":readyMap[k]||"";
      const rx=easyDayRx(rxFor(w,d),d,rv);
      const clock=dayClock(w,d,log,k,st);
      if(clock.noSess||isIll(log[k+"-check"]?.a))return {scheduled:false,plan:[],allExercises:false};
      const cards=cardsForDay({week:w,day:d,src:MODE.camp?d:swap?"light":d,ready:rv,log,dk:k,dl,opts:{calis,taper:taperNow,jointFlag:jointFlagFor(log,m,w),bw}}).cards.filter(c=>!(d==="sun"&&c.kind==="review")&&!(c.b?.at!=null&&c.b.at<clock.S)&&!c.stopped&&!(v(c.b?.opt,rxOfCard(c,rx))&&!cardComplete(c)&&!cardStarted(c,log,k)));
      const need=cards.filter(c=>!v(c.b?.opt,rxOfCard(c,rx)));
      return {scheduled:cards.length>0,plan:workloadPlan(cards,rx,log,k),allExercises:need.length>0&&need.every(cardComplete),ended:!!log[k+'-wkend'],minutes:Math.round(num((st.len||{})[d])>0?num((st.len||{})[d]):dayMinutes(d,rx))};
    } finally {setModeFor(focus.macro);}
  };


  // Future fixed visits use the already dated season and the same visible WeekView duration.
  const nextFixedVisit=(after)=>{
    const dates=[...new Set(season.rows.filter(r=>r.mon).flatMap(r=>DAYS.map((_,i)=>addDays(r.mon,i))))].filter(d=>d>after).sort();
    for(const date of dates){const evidence=sessionEvidence(date);if(evidence?.scheduled&&!evidence.ended&&!evidence.allExercises&&Number.isFinite(evidence.minutes)&&evidence.minutes>0)return {date,minutes:evidence.minutes};}
    return null;
  };

  /* ---------------- MAKING WEIGHT ----------------
     weight-making.md: the morning scales live in the morning record,
     the line's draws in settings, and the plan is replayed from them —
     every Sunday's check, the step on every day. Off without a limit. */
  const wcfg = weightCfg(st.season);
  const weights = useMemo(() => { const o = {}; Object.keys(morning || {}).forEach((d) => { const v = num((morning[d] || {}).kg); if (v > 0) o[d] = v; }); return o; }, [morning]);
  const wAsked = useMemo(() => { const o = {}; Object.keys(morning || {}).forEach((d) => { const v = num((morning[d] || {}).kgAsk); if (v > 0) o[d] = v; }); return o; }, [morning]);
  /* yellow or red mornings, Monday to Sunday */
  const badWeek = useCallback((sun) => { let n = 0;
    for (let i = 0; i < 7; i++) { const d = addDays(sun, i - 6), r = rowForDay(season, d); if (!r) continue;
      const lv = readyMap[dayKey(r.mac, r.kw, DAYS[i])]; if (lv === "Y" || lv === "R") n++; }
    return n; }, [season, readyMap]);
  /* the line waits for the camp: drawn on the Sunday before its first
     Monday, unless a Sunday in Prep shows the camp couldn't take the
     weight off inside the speed limit */
  const wCampMon = wcfg ? campMonOf(season, wcfg.fight) : null;
  const wSetAt = (st.wdraws || []).reduce((a, d) => (d && d.at && (!a || d.at < a) ? d.at : a), null);
  const wStart = wcfg && wSetAt ? lineStart({ cfg: wcfg, campMon: wCampMon, setAt: wSetAt, weights, today: dayIso }) : null;
  const wplan = useMemo(() => (wcfg ? runPlan({ draws: startDraws(st.wdraws || [], wStart), weights, asked: wAsked, bad: badWeek, today: dayIso }) : null),
    [JSON.stringify(wcfg), JSON.stringify(st.wdraws || []), wStart, weights, wAsked, badWeek, dayIso]);
  const wDay = (d) => (wcfg && wplan ? weightDay(wplan, wcfg, d) : null);
  const planHeadHold=adaptiveFlag?openHeadHold(season,st.head,dayIso):headOpenOn(season,st.head,dayIso);
  const headPanel=adaptiveFlag&&planHeadHold?<HeadHoldPanel hold={planHeadHold} today={dayIso} answer={(st.head||{})[planHeadHold.fight]} setAnswer={(f,rec)=>setSt({...st,head:{...st.head,[f]:rec}})}/>:null;
  // The reasons a new programme is locked, kept apart so the screen can say which one applies.
  const planHolds=adaptiveFlag?{camp:!!st.season?.booked||!!wDay(dayIso),head:!!planHeadHold}:null;
  const putMorning = (d, patch) => setMorning(Object.assign({}, morning, { [d]: Object.assign({}, morning[d] || {}, patch) }));
  const adaptiveMorningPanel=()=>{const rec=morning[dayIso]||{};
    return <div aria-label="Optional morning measurements">{recoveryFields(MORNING_FIELDS,st).map(f=><fieldset key={f.id} disabled={hasSensorMorningField(rec,f.id)} style={{border:0,padding:0,margin:0,minWidth:0}}><Input label={f.n.toUpperCase()+" ("+f.u.toUpperCase()+")"} v={rec[f.id]} on={val=>setMorning({...morning,[dayIso]:manualMorningField(rec,f.id,val)})}/></fieldset>)}
      <SavedMorningMeasurement record={rec} day={dayIso} onClear={()=>setMorning({...morning,[dayIso]:clearMorningSensorFields(rec)})}/>{!noWearable(st)?<NativeMorningCheck key={dayIso} day={dayIso} record={rec} equipmentMode={measurementMode(st)} onConfirm={next=>setMorning({...morning,[dayIso]:next})}/>:null}</div>;
  };
  /* what fuelPlan needs for a day: the step, or the fight-week day it is */
  const wFuel = (d) => {
    const wd = wDay(d); if (!wd) return null;
    const rec = morning[d] || {}, wiDay = wd.dates.weighDay;
    const wi = morning[wiDay] || {};
    const weighAt = parseHHMM(rec.weighAt, tMin(WEIGH_DEFAULT[wcfg.weighIn]));
    const fw = fightWeekAverage(wplan, wcfg, weights);
    const weighed = num(wi.official) != null ? num(wi.official) : num(wi.kg);
    const L = topUpLitres(fw, weighed);
    return { kind: wd.kind, step: wd.step, weighIn: wcfg.weighIn, weighAt, overAim: num(rec.kg) != null && num(rec.kg) > wd.nums.M + 1e-9,
      litres: L ? Object.assign({ fw }, L) : null };
  };
  const wt = wcfg && wplan ? { cfg: wcfg, plan: wplan, day: wDay, weights, asked: wAsked, put: putMorning, morning,
    avg: (d) => averageOn(weights, d).avg, fuel: wFuel, start: wStart, campMon: wCampMon, setAt: wSetAt } : null;

  /* A slot's pick is remembered per slot per weekday, as the fuel app did;
     `used` dates each option for the shop's "as you use them" list. */
  const setMenu = (id, k, chosen) => {
    if (!id) return;
    const sel = Object.assign({}, menuAll.picks);
    if (k) sel[id] = k; else delete sel[id];
    const used = Object.assign({}, menuAll.used, chosen ? { [chosen]: dayIso } : {});
    setMenuAll(Object.assign({}, menuAll, { picks: sel, used }));
  };
  /* THE DAY'S BUDGET (brief 34): what today holds, the weight plan's step
     when a cut is running, the Sunday checks with no fight, and the days
     that keep the set plan. */
  const nowM = (() => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); })();
  const budgetOf = () => {
    const dk0 = dayKey(current.macro, current.week, today);
    const ck = dayClock(current.week, today, log, dk0, st);
    const fd = fdays[dayIso] || {};
    const type = dayType({ session: !ck.noSess, boxing: boxingTonight(fd, st, today), day: today });
    const wd = wDay(dayIso);
    const planDay = fightDayOf(ck.rx, today) ? "Fight day runs on the set plan in MEALS: the timing is the point today."
      : wd && wd.kind === "light" ? "Making weight's light days run on the set plan in MEALS: low fibre and fewer carbs, at set times."
      : wd && wd.kind === "lowfibre" ? "A low-fibre day: eat from the set plan in MEALS."
      : wd && wd.kind === "weighin" ? "Weigh-in day runs on the set plan in MEALS."
      : null;
    const step = wd && wd.kind === "step" && wd.step != null ? wd.step : null;
    const sur = eat.surplus || [];
    const surplusOn = (s) => { let on = false; sur.forEach((x) => { if (x.at <= s) on = !!x.on; }); return on; };
    const sc = sundayChecks({ weights, from: eat.from || dayIso, today: dayIso, surplusOn, cutOn: (s) => !!wDay(s) });
    const surplus = surplusOn(dayIso);
    const kg=bodyKg(weights,dayIso);
    const goal=import.meta.env.MODE==="native" ? physiqueCalorieTargets(st.physiqueGoal,{type,kg,blocked:!adultForGoal(st.athleteProfile)||!!wd||!!planDay||!!st.season?.booked||MODE.camp||MODE.trans||MODE.pre,readiness:readNow.level,allowLeanDeficit:leanDeficitAllowed(st.athleteProfile,kg??st.physiqueGoal?.kg)}) : null;
    // Native athlete budgets must never silently fall back to the original
    // personal programme's calorie targets. A missing/cleared/minor profile,
    // turned-off or incompatible target is a logging-only path.
    const native=import.meta.env.MODE==="native";
    const referenceAllowed=!native||(adultForGoal(st.athleteProfile)&&!!(wd||planDay||st.season?.booked));
    const t=goal|| (referenceAllowed?foodTargets({type,adj:sc.adj,surplus,step,kg}):null);
    return {type,t,step:t?step:null,adj:goal||!t?0:sc.adj,mode:goal?"physique":!t?"logging":step!=null?"cut":surplus?"surplus":"keep",planDay:t?planDay:null,check:!goal&&t&&sc.checks.length?sc.checks[sc.checks.length-1]:null,surplus:t?surplus:false,physique:goal?st.physiqueGoal:null,template:false};
  };
  const bud = budgetOf();
  const adaptiveFuel=adaptivePersonalFuel({day:adaptiveDayNow,goal:st.physiqueGoal,kg:bodyKg(weights,dayIso),age:st.athleteProfile?.age,blocked:!!st.season?.booked||!!wDay(dayIso)||!!planHeadHold,check:adaptiveLedger?.checks?.[dayIso]});
  const adaptiveFoodType=adaptiveFuel.type,adaptiveFoodTarget=adaptiveFuel.target;
  const eatToday = ((eat.days || {})[dayIso]) || [];
  /* `more`: anything else kept with the same save, so nothing races it (brief 64: how each food was weighed) */
  const setEatToday = (list, more) => setEat(Object.assign({}, eat, { from: eat.from || dayIso, days: Object.assign({}, eat.days || {}, { [dayIso]: list }) }, more || {}));
  const mealList = useMemo(() => mealsFrom(MEAL_BLOCKS, MEAL_KEYS, mealSlot), []);
  const recentEats = (() => { const seen = {}, out = []; const ds = Object.keys(eat.days || {}).filter((d) => d <= dayIso && d >= addDays(dayIso, -14)).sort().reverse();
    ds.forEach((d) => (eat.days[d] || []).slice().reverse().forEach((x) => { const k = String(x.text || "").toLowerCase(); if (k && !seen[k] && !mealList.some((m) => m.n === x.text)) { seen[k] = 1; out.push(x.text); } }));
    return out; })();
  const openFood = () => { setTab("food"); setFoodSub("today"); };
  /* the day's budget, as FOOD · TODAY has it — and, from brief 63, Today's FOOD page, with the drinks in `mid` */
  const foodTodayEl = (mid) => (
    <FoodToday fighter boxSw={(() => { const F = todayFuel(); return F.plan.boxable ? <BoxingSwitch on={F.boxing} set={(val) => setTodayFday({ box: !!val })} /> : null; })()} bud={bud} entries={eatToday} setEntries={setEatToday} mine={eat.foods || []} setMine={(xs) => setEat(Object.assign({}, eat, { foods: xs }))}
      cook={cook} meals={mealList} now={nowM} recent={recentEats} surplus={bud.surplus} mid={bud.t?mid:null} usual={eat.usual || {}}
      setSurplus={(on) => setEat(Object.assign({}, eat, { from: eat.from || dayIso, surplus: (eat.surplus || []).filter((x) => x.at !== dayIso).concat([{ at: dayIso, on: !!on }]) }))} />);
  /* FOOD opens on TODAY, or on MEALS on a day that keeps the set plan */
  const foodPage = !bud.t ? "today" : foodSub || (bud.planDay ? "menu" : "today");
  const openRestClock = (secs, test) => {
    if (T.t && !T.t.done) { T.setOpen(true); return; }
    stopAudition();
    T.start({ kind: "rest", opt: { secs }, title: test ? "REST TIMER TEST" : "REST BETWEEN SETS",soundTest:!!test&&import.meta.env.MODE==="native" });
    if (test) T.setOpen(true);
  };
  const openAdaptiveClock=(block,sessionId)=>{
    if(T.t&&!T.t.done){T.setOpen(true);return false;}
    const preset=adaptiveTimerPreset(block,sessionId);if(!preset)return false;
    stopAudition();T.start((block.intervals||block.kind==="conditioning"||block.kind==="aerobic")?{...preset,hrBlock:{workoutId:sessionId,blockId:block.id,label:block.variant||block.library}}:preset);return true;
  };
  const openAdaptiveRest=(seconds,sessionId)=>{
    if(T.t&&!T.t.done){T.setOpen(true);return false;}
    stopAudition();T.start({kind:"rest",opt:{secs:seconds},title:"REST BETWEEN SETS",restGroup:"adaptive:"+sessionId});return true;
  };
  const cancelAdaptiveClock=sessionId=>{if(T.t?.restGroup==="adaptive:"+sessionId)T.close();};
  const todayProps = { openRestClock, openPhysique:import.meta.env.MODE==="native"?()=>{setTab("more");setMoreSub("physique")}:null, macro: shown.macro, week: shown.week, day: shown.day, isToday, shownIso, shownFuture,
    foodRow: isToday ? <FoodRow bud={bud} entries={eatToday} now={nowM} on={openFood} /> : null,
    /* (brief 63) today's budget on Today's FOOD tile and page, but on a day that keeps the set plan */
    foodTile: isToday && !bud.planDay ? foodSum(bud, eatToday, nowM) : null,
    /* (brief 64) a week since the last backup, or none yet: the row on Today's front */
    backup: isToday && (!backedAt || daysBetween(backedAt, dayIso) >= 7) ? { days: backedAt ? daysBetween(backedAt, dayIso) : null,
      on: async () => { const r = await backUp(); if (r === "shared" || r === "downloaded") toast(r === "shared" ? "Backup sent." : "Backup file saved."); else if (r !== "cancelled") toast("Couldn't make the file — try Settings › Backup.", "bad"); } } : null,
    foodPage: isToday && !bud.planDay ? (mid) => foodTodayEl(mid) : null,
    done, setDone, log, setLog, maxes, bw,
    ergUnit: st.ergUnit || "w", peakHR, setEasyPeak: (val) => setSt(Object.assign({}, st, { easyPeak: val })), morning, setMorning, weekDates, st,
    imRec: imDay[shownIso] || {},
    setTick: tickOn(shownIso),
    ready: readyNow, readyStored: readyMap[dk] || "",
    sparPrev: !!sparMap[pdk], sparThis: !!sparMap[dk], setSparThis: (val) => setSparMap(Object.assign({}, sparMap, { [dk]: val })),
    swapped: !!swapMap[dk], setSwapped: (val) => setSwapMap(Object.assign({}, swapMap, { [dk]: val })),
    box: boxMap[dk] || "", setBox: (val) => setBoxMap(Object.assign({}, boxMap, { [dk]: val })),
    note: notes[dk] || "", setNote: (val) => setNotes(Object.assign({}, notes, { [dk]: val })),
    openProto: setProto, startTimer: T.start, stopTimer: T.close, cancelRestFor: T.cancelRestFor, updateRestNext:T.updateRestNext, openPlates: setPlates, onSetMax, autoRest: st.autoRest,
    setHead: (f, rec) => setSt(Object.assign({}, st, { head: Object.assign({}, st.head, { [f]: rec }) })),
    weekStats, addBody, sessionEvidence, nextFixedVisit,
    calis, setCalis, taper: taperNow, checkA, setCheckA, readNow, checkStored, q1, mFlag, trainedPrev,
    openTool: (t) => setTool(t.kind === "rangetests" || t.kind === "movetests" ? { kind: t.kind, macro: shown.macro, week: shown.week } : t),
    sound: st.sound, soundMode: st.soundMode, setSound: (patch) => setSt(Object.assign({}, st, patch, patch.soundMode?{timerSoundChoice:true}:{})), flowAt, setFlowAt,
    rangeWeek: shownRangeWeek, campLabel,
    openRangeTests: () => setTool({ kind: "rangetests", macro: shown.macro, week: shown.week }),
    /* the food and the water */
    fday: fdays[shownIso] || {}, setFday: (patch) => setFdays(Object.assign({}, fdays, { [shownIso]: Object.assign({}, fdays[shownIso], patch) })),
    /* the week's boxing evenings: Settings' days, with any day's BOXING TONIGHT switch (the easy hour, spp.js) */
    boxNights: weekDates.filter((iso, i) => boxingTonight(fdays[iso], st, DAYS[i])).length,
    menu: menuAll.picks || {}, setMenu, cook, fuelPhase: fuelPhaseOf(st, shown.week, shownIso), wt };

  /* (brief 64) a backup to a file, and the day it was made kept */
  const backUp = async () => {
    let r;try{r=await shareOrDownload(await exportData());}catch{return "failed";}
    if (r === "shared" || r === "downloaded") { const d = iso(new Date()); setBackedAt(d); save(BACKED_KEY, d); }
    return r;
  };
  const exportData = async () => {const rawAdaptive=(await window.storage?.get(ADAPTIVE_ATHLETE_KEY))?.value;const adaptive=rawAdaptive==null?null:JSON.parse(rawAdaptive);if(adaptive!==null)await verifyLocalCoachLedger(validateAdaptiveBackup(adaptive).ledger);const youth=youthBackup((await window.storage?.get(YOUTH_KEY))?.value??null);return JSON.stringify({ ...(adaptive===null?{}:{adaptiveLedger:validateAdaptiveBackup(adaptive)}),...(youth?{youth}:{}),st, done, log, maxes: maxesKept, maxHist, body, readyMap, sparMap, swapMap, boxMap, notes, forge, fweek, hwLog, imDay, imSit, imHard, imWk, calis, morning, photos, fuel, flowAt,
    fdays, menuAll, cook, foods, shop, tape, eat });};
  const importData = (s, wipe=false) => { try { const d = wipe ? {} : parseFighterBackup(s);
    if(d.adaptiveLedger&&typeof window.storage?.setMany!=="function")throw Error("Adaptive backup needs atomic native restore");
    if(wipe&&!T.beginWipe())return;
    const writes=[];const write=(setter,value)=>writes.push([setter,value]);
    /* The age already given isn't asked for twice when the backup has none. A backup from the other side of 18 asks again before
       anything opens. */
    const theirs=[(d.st||{}).athleteProfile?.age,(d.st||{}).ageGiven].find(Number.isInteger)??null;
    const ages=import.meta.env.MODE!=="native"||wipe||knownAge===null?{}:theirs===null?{ageGiven:knownAge}:(theirs<18)!==(knownAge<18)?{ageGiven:knownAge,askAge:true}:{};
    /* a head check still open on this phone stays open, whatever is wiped or loaded over it */
    const heads=import.meta.env.MODE==="native"?openHeads(st,dayIso,planHeadHold):{};
    write(setSt, timerSoundPreferences(Object.assign(DEF_ST(), d.st || {}, { v12: true, v16: true },wipe?{welcome:true}:{},Object.keys(heads).length?{head:carryHeads(heads,(d.st||{}).head)}:{},ages),import.meta.env.MODE==="native"));
    const done12 = d.st && d.st.v12 ? (d.done || {}) : migrateDone(d.done || {});
    write(setDone, d.st && d.st.v16 ? done12 : boxJumpsDone(done12)); write(setLog, d.log || {}); write(setMaxes, d.maxes || {}); write(setMaxHist, d.maxHist || []); write(setBody, d.body || []);
    write(setReadyMap, d.readyMap || {}); write(setSparMap, d.sparMap || {}); write(setSwapMap, d.swapMap || {}); write(setBoxMap, d.boxMap || {}); write(setNotes, d.notes || {});
    write(setForge, d.forge || []); write(setFweek, d.fweek || 1); write(setHwLog, d.hwLog || []);
    write(setImDay, d.imDay || {}); write(setImSit, d.imSit || []); write(setImHard, d.imHard || []); write(setImWk, d.imWk || {});
    write(setCalis, Object.assign(DEF_CALIS(), d.calis || {}));
    write(setMorning, d.morning || {}); write(setPhotos, d.photos || {}); write(setFuel, d.fuel || null);
    write(setFlowAt, d.flowAt || {});
    write(setFdays, d.fdays || {}); write(setMenuAll, d.menuAll || {}); write(setCook, d.cook || null); write(setFoods, d.foods || []); write(setShop, d.shop || {}); write(setTape, d.tape || []); write(setEat, d.eat || {});
    const success = (cleanupFailed=false) => {if(wipe)T.finishWipe(true);toast(cleanupFailed?(wipe?"Records wiped. Reset sensor connections in Measurements.":"Backup loaded. Reset sensor connections in Measurements."):wipe?(Object.keys(heads).length?"Everything wiped except your open head injury check.":"Everything wiped. The app starts from new."):"Backup loaded");};
    if (typeof window.storage?.setMany === "function") {
      // Native storage commits the whole restore atomically before replacing visible state.
      const values=Object.fromEntries(writes.map(([setter,value])=>[setter.storeKey,JSON.stringify(value)]));
      values[ADAPTIVE_ATHLETE_KEY]=JSON.stringify(d.adaptiveLedger||null);
      if(import.meta.env.MODE==="native"){
        values[NUTRITION_GUIDANCE_KEY]=""; // local guidance is never restored across profiles
        values[PHYSIQUE_REFERENCE_KEY]=""; // private reference is not restored or carried between profiles
        if(wipe)values[NATIVE_TIMER_KEY]=JSON.stringify(null);
      }
      const checked=Promise.all([d.adaptiveLedger?verifyLocalCoachLedger(d.adaptiveLedger.ledger):null,window.storage.get(YOUTH_KEY)]).then(([,kept])=>{values[YOUTH_KEY]=JSON.stringify(restoredYouth(kept?.value??null,d.youth||null,iso(new Date())));});
      const commit = async next => {if(import.meta.env.MODE==="native"){const {getNativeAccountRuntime}=await import("./native-account-runtime.js");await getNativeAccountRuntime()?.controller.disableBackup();}await window.storage.setMany(next);};
      checked.then(()=>replaceNativeProfileSensorRecords(values,commit)).then(result=>{writes.forEach(([setter,value])=>setter.applyState(value));success(result.cleanupFailed);if(import.meta.env.MODE==="native")cancelTrainingReminder().catch(()=>toast("Check your training reminder in iPhone Settings.","bad"));},error=>{if(wipe)T.finishWipe(false);const detail=error?.message||"";toast(/Finish and save or discard|Reset the previous sensor|record replacement is already/i.test(detail)?detail:"Restore failed. Your previous records are unchanged.","bad");});
    } else Promise.all(writes.map(([setter,value])=>setter(value))).then(results=>{if(results.every(x=>x===true))success();else {if(wipe)T.finishWipe(false);toast("Some restored records could not be saved. Keep the app open and export a backup.","bad");}});
  } catch (e) { if(wipe)T.finishWipe(false);toast("That isn't a Fighter backup. Nothing was changed.", "bad"); } };

  /* The GUIDE's next feed: today's timeline, the same rule TODAY uses. */
  const nextFeed = (() => {
    if (!loaded) return null;
    const dk0 = dayKey(current.macro, current.week, today);
    const ck = dayClock(current.week, today, log, dk0, st);
    const planLen = ck.noSess ? 0 : realBlocks(today, ck.rx).filter((b) => !(b.review && today === "sun")).reduce((a, b) => a + blockMins(b, ck.rx) + (Number(b.tr) || 0), 0);
    const setL = num((st.len || {})[today]);
    const pl = fuelPlan({ day: today, phase: fuelPhaseOf(st, current.week, dayIso), start: ck.S, len: ck.noSess ? 0 : (setL > 0 ? setL : planLen), session: !ck.noSess, collagenDays: collagenDaysFor(MODE.spp, sysOn(ck.rx)),
      breaks: st.breaks || DEFAULT_BREAKS(), lights: ck.lights, boxing: boxingTonight(fdays[dayIso], st, today), menu: menuAll.picks || {},
      fight: fightDayOf(ck.rx, today), weighIn: ck.rx.weighIn || "before", march: parseISO(dayIso).getMonth() === 2, w: wt ? wt.fuel(dayIso) : null });
    const ticks = (fdays[dayIso] || {}).f || {};
    const d0 = new Date(), nm = d0.getHours() * 60 + d0.getMinutes();
    const r = pl.rows.filter((x) => x.kind === "feed" && !ticks[x.id] && x.t >= nm - 5).sort((a, b) => a.t - b.t)[0];
    return r ? { n: r.blk.n, t: hhmm(r.t) } : null;
  })();
  /* four tabs: TODAY · PROGRESS · FOOD · MORE */
  const TABS = [["today", "Today", "today"], ["track", "Progress", "progress"], ["food", "Food", "food"], ["more", "More", "more"]];
  const fighterTabs = true;
  const navTabs = fighterTabs?[TABS[0],["train","Train","bar"],...TABS.slice(1)]:TABS;
  const openMore = (sub) => { setMoreSub(sub); setTab("more"); };
  /* a row of MORE's list, opened */
  const openMorePage = (k) => { if (k === "week" || k === "season" || k === "docs") { setWeekSub(k); setMoreSub("plan"); } else setMoreSub(k); };
  const morePage = moreSub === "plan" ? weekSub : moreSub;
  const moreTitle = morePage==="coach-demo"?"Coach Demo · fictional":morePage==="coach"?"Coach Mode":morePage==="adaptive-athlete"?"Flexible training":MORE_INSIDE[morePage]?MORE_INSIDE[morePage]:morePage==="profile"?"Athlete profile":morePage==="physique"?"Your physique":(MORE_ROWS.find((r) => r[0] === morePage) || [null, "More"])[1];
  /* today's food and water, for the FOOD tab */
  const setTodayFday = (patch) => setFdays(Object.assign({}, fdays, { [dayIso]: Object.assign({}, fdays[dayIso], patch) }));
  const todayFuel = () => {
    const dk0 = dayKey(current.macro, current.week, today);
    const ck = dayClock(current.week, today, log, dk0, st);
    const planLen = ck.noSess ? 0 : realBlocks(today, ck.rx).filter((b) => !(b.review && today === "sun")).reduce((a, b) => a + blockMins(b, ck.rx) + (Number(b.tr) || 0), 0);
    const setL = num((st.len || {})[today]);
    const fd = fdays[dayIso] || {}, ticks = fd.f || {}, checks = fd.c || {};
    const weekProgSauna = (MODE.prep || MODE.camp) && saunaDays(ck.rx).length > 0;
    const progSauna = weekProgSauna && saunaDays(ck.rx).indexOf(today) >= 0;
    const weekendDay = today === "sat" || today === "sun";
    const sauna = progSauna || (weekendDay && !!fd.sauna && !weekProgSauna);
    const phase = fuelPhaseOf(st, current.week, dayIso);
    const boxing = boxingTonight(fd, st, today);
    const plan = fuelPlan({ day: today, phase, start: ck.S, len: ck.noSess ? 0 : (setL > 0 ? setL : planLen), session: !ck.noSess, collagenDays: collagenDaysFor(MODE.spp, sysOn(ck.rx)),
      breaks: st.breaks || DEFAULT_BREAKS(), lights: ck.lights, sauna, boxing, menu: menuAll.picks || {},
      fight: fightDayOf(ck.rx, today), weighIn: ck.rx.weighIn || "before", march: parseISO(dayIso).getMonth() === 2, w: wt ? wt.fuel(dayIso) : null });
    const feeds = plan.rows.filter((r) => r.kind === "feed");
    const sum = (xs) => xs.reduce((a, r) => ({ k: a.k + r.blk.kcal, p: a.p + r.blk.p, c: a.c + r.blk.c, f: a.f + r.blk.f }), { k: 0, p: 0, c: 0, f: 0 });
    const drunk = plan.rows.reduce((a, r) => a + (ticks[r.id] ? mlOf(r, checks) : 0), 0) + (ticks["w-easy"] ? EASY_WATER : 0);
    return { plan, phase, checks, sauna, boxing, progSauna, weekProgSauna, weekendDay, total: sum(feeds), eaten: sum(feeds.filter((r) => ticks[r.id])), drunk };
  };
  const zoom = Math.round(Math.max(1,devScale) * stepScale(st.textSize) * 1000) / 1000;
  /* a small phone on large text has room for about 25 letters across: things sit under each other instead of side by side */
  const narrow = typeof window !== "undefined" && window.innerWidth > 0 && window.innerWidth / zoom < 300;
  /* dark, or light: the setting's own choice, or the phone's when it is on auto. Set as the screen is drawn, not after it,
     so a phone set to light never shows a dark frame first (and a test reading the theme as LOADING… goes always finds it set) */
  useLayoutEffect(() => { applyTheme(st.theme, st.colours);
    if (st.theme !== "auto" || typeof window === "undefined" || !window.matchMedia) return undefined;
    const mq = window.matchMedia("(prefers-color-scheme: dark)"), on = () => applyTheme(st.theme, st.colours);
    if (mq.addEventListener) mq.addEventListener("change", on); else if (mq.addListener) mq.addListener(on);
    return () => { if (mq.removeEventListener) mq.removeEventListener("change", on); else if (mq.removeListener) mq.removeListener(on); }; }, [st.theme, st.colours]);
  /* the timers' sound when the phone is on silent */
  useEffect(() => { setSoundMode(st.soundMode); }, [st.soundMode]);
  /* The two easy weeks are offered the moment the fight is behind you, and
     the baselines ask to be redrawn on the weeks the document names. */
  /* Prep asks for the baselines to be recalibrated at the start of
     weeks 6 and 11 of the document's calendar */
  const recalPrompt = loaded && curRow && curRow.program === "prep" && (curRow.doc === 6 || curRow.doc === 11) && curRow.id !== "P12b" && st.recalAt !== curRow.mac + curRow.kw;
  const P = PH[rxFor(current.week).ph] || PH.b1;
  // The new programme names itself; the earlier programme's phase and week would be wrong above it.
  const planTitle = (() => { if (!adaptiveActive) return null; const from = adaptiveDayNow?.plan?.effective; if (!from) return "My plan";
    const w = Math.floor((Date.parse(dayIso + "T12:00:00Z") - Date.parse(from + "T12:00:00Z")) / 604800000) + 1; return w >= 1 && w <= 12 ? "My plan · Week " + w + " of 12" : "My plan"; })();
  const headerTitle = planTitle || shortTitle(current.week);
  const headerParts=headerTitle.split(" · ");
  const headerWeek=headerParts.find(p=>/^Week \d+$/i.test(p));
  const compactHeader=headerWeek?headerWeek+" · "+headerParts[headerParts.length-1]:headerTitle;

  /* What the GUIDE's live panel says, and what the season screen reports
     when the fight date moves. */
  const thisBlock = useMemo(() => {
    if (!curRow) { const ph = PH[baseRxFor(current.week).ph] || PH.b1; return { name: ph.n, emphasis: phNote(ph, rxFor(current.week)), tests: [] }; }
    const rx = rowRx(curRow, true);
    if (curRow.program === "prep") return { name: (PH[prepPhaseOf(curRow.doc)] || {}).n + " · " + curRow.id, emphasis: rx.em, tests: prepTests(curRow.doc) };
    if (curRow.program === "spp") return { name: (PH[rx.ph] || {}).n + " · WEEK " + curRow.doc + " OF 12", emphasis: rx.em, tests: sppTests(curRow.doc, !!curRow.mon && curRow.mon >= AUDIT_SINCE) };
    if (curRow.program === "transition") return curRow.between ? { name: "BETWEEN FIGHTS · THE EASY WEEK", emphasis: BETWEEN_INTRO, tests: [] } : { name: "TRANSITION", emphasis: TRANSITION_INTRO, tests: [] };
    if (curRow.program === "pre") return { name: "THE WEEK BEFORE THE CAMP", emphasis: "The pre-camp check" + (rx.checks ? "; Saturday the broad jump, the throw and the working-weight checks; Sunday the 20-minute test." : "."), tests: rx.checks ? ["broad jump", "rotational throw", "working-weight checks", "the 20-minute test"] : [] };
    const ph = CPH[rx.ph] || {};
    return { name: String(rx.block || ph.n).toUpperCase() + " · " + curRow.id, emphasis: phNote(ph, Object.assign({}, rx, { au: auditOn(curRow.mon) })), tests: [] };
  }, [curRow, season, current.macro, current.week]);
  /* the camp today belongs to, or the last one, or the next one */
  const campRowsNow = useMemo(() => {
    const camps = season.rows.filter((r) => r.program === "camp");
    if (!camps.length) return [];
    const now = camps.filter((r) => r.mon <= dayIso).slice(-1)[0] || camps[0];
    return camps.filter((r) => r.campStart === now.campStart).map((row) => ({ row, rx: rowRx(row, true) }));
  }, [season, dayIso]);
  /* RE-PLAN: from today forward — the plans before stay as they were */
  const replan = (inp, fromIn, why, extra) => {
    const from = fromIn || planStartFor(dayIso);
    const inputs = Object.assign({}, inp, { fight: inp.booked ? inp.fight : null });
    WEIGHT_FIELDS.forEach((k) => { if (inputs[k] != null && String(inputs[k]).trim() !== "") inputs[k] = String(inputs[k]).replace(",", "."); });
    const wdraws = nextDraws(st.wdraws, weightCfg(inputs), dayIso);
    if (!fromIn && !trainingChanged(st.season, inputs)) {
      /* the weight plan alone: the training doesn't change */
      const what = why || changeLine(st.season, inputs) || "The weight plan";
      /* the line waits for the camp: say when it starts */
      const cm = campMonOf(season, inputs.fight), ahead = !!cm && addDays(cm, -1) > dayIso && !(wplan && wplan.line);
      setSt(Object.assign({}, st, { season: inputs, wdraws, planNote: what + ". " + (!weightCfg(inputs) ? "The weight plan is off; the training doesn't change."
        : ahead ? "The weight plan starts with the camp, on " + fmtDate(cm) + "; until then the food runs as printed. The training doesn't change."
        : "The weight plan's line is redrawn; the training doesn't change."), planNoteAt: dayIso }));
      return;
    }
    const plans2 = (st.plans || []).filter((p) => p.from < from).concat([{ from, made: dayIso, inputs }]);
    const s2 = buildSeason({ plans: plans2, today: dayIso });
    /* the program running into the plan's Monday */
    const was = season.rows.find((r) => r.mon === addDays(from, -7));
    const runningNow = was && was.program === "spp" && was.doc !== 12 ? "spp" : was && was.program === "prep" && was.doc !== 14 ? "prep" : null;
    const what = why || changeLine(st.season, inputs, runningNow, was && was.doc) || "Re-planned";
    const line = what + ". From " + fmtDate(from) + ": " + describeSeason(s2, from);
    /* START AGAIN goes in the plan, never in the answers */
    const kept = Object.assign({}, inputs); delete kept.restart; delete kept.repeat; delete kept.resume; delete kept.resumeTwice;
    setSt(Object.assign({}, st, { season: kept, plans: plans2, fightDate: inputs.booked ? inputs.fight : null, planNote: line, planNoteAt: dayIso, wdraws }, extra || {}));
    setSelDay(null); setViewRaw(null);
  };
  /* THE TESTS CORRECT THE ANSWER: the first scored simulation's fade —
     under 75% low, 75–84% moderate, 85% or more good. If it disagrees
     with what was entered, one line, and the plan adjusts from the next
     Monday. */
  useEffect(() => {
    if (!loaded || !st.season || !st.season.booked || !st.season.fight || st.season.fight <= dayIso) return;
    const camp = campRowsNow;
    const first = camp.find((x) => x.rx.sim && x.rx.sim.scored && x.row.mon <= dayIso);
    if (!first || (st.fadeDone || {})[st.season.fight]) return;
    const k = "mCw" + first.row.kw + "-sun-";
    const fade = fadePct(log[k + "c_fs_rd1"], log[k + "c_fs_rd6"]);
    if (!fade) return;
    const fit = fitnessFromFade(fade);
    const done1 = Object.assign({}, st.fadeDone, { [st.season.fight]: 1 });
    if (fit === first.row.camp.fitness) { setSt(Object.assign({}, st, { fadeDone: done1 })); return; }
    const next = addDays(mondayIso(dayIso), 7);
    const inputs = Object.assign({}, st.season, { fitness: fit });
    const plans2 = (st.plans || []).filter((p) => p.from < next).concat([{ from: next, made: dayIso, inputs }]);
    const s2 = buildSeason({ plans: plans2, today: dayIso });
    setSt(Object.assign({}, st, { season: inputs, plans: plans2, fadeDone: done1, planNoteAt: dayIso,
      planNote: "Your first scored rounds held " + Math.round(fade) + "% — that reads as " + fit + " fitness, not " + first.row.camp.fitness + ". From " + fmtDate(next) + ": " + describeSeason(s2, next) }));
  }, [loaded, log, campRowsNow]);
  /* THE WAY BACK IN (brief 39): seven days or more with no session ticked,
     in training weeks, and TODAY offers the comeback week. One tap starts
     it: seven days from today at the comeback dose; in Strength, Power and
     Physique the cycle picks up at the week you'd reached. */
  const cbOn = !!st.comeback && !!st.comeback.from && dayIso >= st.comeback.from && dayIso <= st.comeback.to;
  const cbOffer = useMemo(() => (loaded && !cbOn ? comebackOffer(season, done, log, dayIso) : null), [loaded, cbOn, season, done, log, dayIso]);
  const cbShow = cbOffer && st.comebackNo !== cbOffer.last ? cbOffer : null;
  /* BACK FROM ILLNESS: advice with two buttons, once today's check is in; the comeback offer carries it when it's up */
  const illSince = useMemo(() => (loaded ? illReturn(season, log, dayIso) : null), [loaded, season, log, dayIso]);
  const illPicked = !!st.illPick && st.illPick.d === dayIso;
  const illAsk = illSince && !cbShow && !illPicked && isToday && checkDone(checkA) && !dayClock(current.week, today, log, dk).noSess ? illSince : null;
  const illDay = (d) => parseISO(d).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }).replace(",", "");
  const pickIll = (easy) => { setSt(Object.assign({}, st, { illPick: { d: dayIso, easy } }));
    setReadyMap(Object.assign({}, readyMap, { [dk]: readFor(checkA, mFlag, easy).level })); };
  /* one notice: on Today, and on the Gym page beside the check, where the check is often answered */
  /* WHAT'S OFF TODAY for a sore tendon or hamstring, said once, on the days it changes (guard.js) */
  const guardLine = isToday && !cbShow ? guardNote(today, rxFor(current.week, today)) : "";
  const offNote = guardLine ? <Banner kind="warn" testid="guard-note">{guardLine}</Banner> : null;
  const illNote = illAsk ? <Banner kind="warn" testid="ill-return" action={
      <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
        <Btn c={C.brass} fill on={() => pickIll(true)}>EASIER DAY</Btn>
        <Btn c={C.ash} on={() => pickIll(false)}>TRAIN AS PLANNED</Btn>
      </div>}>{illReturnLine(illDay(illAsk.last), illAsk.good)}</Banner>
    : illEasy && isToday ? <Banner kind="ok" testid="ill-easy" action={
      <div style={{ marginTop: 10 }}><Btn small c={C.ash} on={() => pickIll(false)}>TRAIN AS PLANNED INSTEAD</Btn></div>}>{ILL_EASY_ON}</Banner> : null;
  const startComeback = () => {
    const offer = comebackOffer(season, done, log, dayIso);
    const cb = { from: dayIso, to: addDays(dayIso, 6), gap: offer ? offer.gap : null };
    /* an earlier comeback week keeps its days */
    const old = (st.comeback && st.comeback.from && st.comeback.to < dayIso ? [st.comeback] : []).concat(st.comebackOld || []).slice(0, 8);
    const res = offer && st.season ? comebackResume(season, done, log, dayIso, offer) : null;
    if (res) replan(Object.assign({}, st.season, { resume: res.resume, resumeTwice: res.twice || undefined }), planStartFor(dayIso),
      "The comeback week: seven days from today at half the sets, and the cycle picks up at week " + res.resume, { comeback: cb, comebackOld: old });
    else setSt(Object.assign({}, st, { comeback: cb, comebackOld: old }));
  };
  /* ended early: the days already lived at its dose keep it; today is back to the week as written */
  const endComeback = () => { const c = st.comeback, y = addDays(dayIso, -1);
    setSt(Object.assign({}, st, { comeback: null, comebackOld: (c && c.from <= y ? [{ from: c.from, to: y < c.to ? y : c.to }] : []).concat(st.comebackOld || []).slice(0, 8) })); };
  const cbProgram = curRow && curRow.program === "camp" ? "camp" : "spp";
  /* the head check after the last fight, still open in a week that works towards the next one */
  const headOpen = loaded ? headOpenOn(season, st.head, shownIso) : null;
  const noMaxes = loaded && !MODE.camp && !num(maxes.squat) && !num(maxes.bench);
  const noCampWork = loaded && MODE.camp && !num(maxes.cw_squat) && !num(maxes.cw_tbdl);
  /* (brief 100) GET SET: what a new phone still needs, one card under the week, one button */
  const setup = noMaxes || noCampWork ? { over: (current.pre ? "Before Monday · " : "") + "1 of 2 done", title: current.pre ? "Get set for week 1" : "Get set",
    items: [{ label: "Programme chosen", done: true }, { label: noCampWork ? "Your working weights · squat, trap bar" : "Your maxes · squat, bench", done: false }],
    label: noCampWork ? "SET THE WORKING WEIGHTS" : "ENTER YOUR MAXES", on: () => setTab("track"), then: current.pre ? "Then Monday · your first morning check" : "" } : null;
  const dayAc = (k) => { const sx = sessFor(k, rxFor(shown.week)); return sx ? sx.ac : C.ash; };
  /* Looking at another day or another week from the top of TODAY. The
     day you are on comes back as plain today, so its NOW is the one that
     remembers where you were. */
  const atDay = (w, k, mac) => { const m = mac == null ? shown.macro : mac; return w === current.week && m === current.macro && k === homeDay ? null : { macro: m, week: w, day: k }; };
  /* the season's weeks run on from one program into the next */
  const shownSeg = shownRow ? segmentOf(shownRow) : null;
  /* a re-plan made mid-week takes that week from the day it was made: the
     days before it open under the week they were lived in */
  const dayRow = (r, k) => { if (!r) return r; const top = r.overlaid ? season.rows.find((x) => x.under === r) || r : r;
    return top.under && addDays(top.mon, DAYS.indexOf(k)) < top.made ? top.under : top; };
  const goRow = (r) => { if (!r) return; const x = dayRow(r, shown.day); setSelDay(atDay(x.kw, shown.day, x.mac)); setWeekPick(false); };
  const goWeek = (w) => { if (shownRow) { goRow(seasonRow(shown.macro, w)); return; } setSelDay(atDay(Math.max(1, Math.min(L, w)), shown.day)); setWeekPick(false); };
  const stepWeek = (d) => { if (shownRow) { goRow(season.rows[shownRow.seq + d]); return; } goWeek(shown.week + d); };
  const atFirst = shownRow ? shownRow.seq <= 0 : shown.week <= 1;
  const atLast = shownRow ? shownRow.seq >= season.rows.length - 1 : shown.week >= L;
  const goDay = (k) => { const x = dayRow(shownRow, k); setSelDay(x ? atDay(x.kw, k, x.mac) : atDay(shown.week, k)); setWeekPick(false); };
  const setFocus = (val) => { setFocusRaw(!!val); save(VIEW_KEY, { d: dayIso, focus: !!val && isToday, page: isToday ? dayPage : null, at: Date.now() }); };
  /* the Today tab pressed on Today: the day page itself, today's, with nothing open */
  const toHome = () => { setFocusRaw(false); setDayPageRaw(null); save(VIEW_KEY, { d: dayIso, focus: false, page: null, at: Date.now() }); };
  /* (brief 62) out of a card, straight onto a page of the day */
  const toPage = (k) => { const pg = DAY_PAGES.indexOf(k) >= 0 ? k : null; setFocusRaw(false); setDayPageRaw(pg); save(VIEW_KEY, { d: dayIso, focus: false, page: isToday ? pg : null, at: Date.now() }); };
  const setDayPage = (k) => { const pg = DAY_PAGES.indexOf(k) >= 0 ? k : null; setDayPageRaw(pg); save(VIEW_KEY, { d: dayIso, focus: inFocus && isToday, page: isToday ? pg : null, at: Date.now() }); };
  /* (brief 59) the moment you leave the session screen (the app put away, the
     phone locked) is kept, so it opens there again only within half an hour;
     and the app still in memory, back after longer, goes to the day page too */
  const focusNow = useRef(false); focusNow.current = inFocus;
  const pageNow = useRef(null); pageNow.current = isToday ? dayPage : null;
  const awaySince = useRef(null);
  useEffect(() => {
    const hide = () => { awaySince.current = Date.now(); if (focusNow.current || pageNow.current) save(VIEW_KEY, { d: iso(new Date()), focus: focusNow.current, page: pageNow.current, at: Date.now() }); };
    const onVis = () => {
      if (document.visibilityState === "hidden") { hide(); return; }
      const t = awaySince.current; awaySince.current = null;
      if (t != null && (focusNow.current || pageNow.current) && Date.now() - t >= AWAY_MS) { setFocusRaw(false); setDayPageRaw(null); save(VIEW_KEY, { d: iso(new Date()), focus: false, page: null, at: Date.now() }); } };
    document.addEventListener("visibilitychange", onVis); window.addEventListener("pagehide", hide);
    return () => { document.removeEventListener("visibilitychange", onVis); window.removeEventListener("pagehide", hide); };
  }, []);
  /* HOME's week card: the programme line, where the week sits in it, the weeks to pick from and the seven days of the one on screen */
  const titleParts = shortTitle(shown.week).split(" · ");
  const stretch = shownSeg || Array.from({ length: L }, (_, i) => ({ kw: i + 1 }));
  const weekNo = (r, i) => (r && r.idx) || i + 1;
  const pos = { n: weekNo(shownRow, stretch.findIndex((r) => r.kw === shown.week)), m: stretch.reduce((a, r, i) => Math.max(a, weekNo(r, i)), 1) };
  /* (brief 61) the programme's dates and this week's, for the week line */
  const dm = (isoD) => { const d = parseISO(isoD); return d.getDate() + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getMonth()]; };
  const segRows = shownSeg ? shownSeg.filter((r) => r && r.mon) : [];
  const nav = {
    sub: titleParts[0], title: titleParts.slice(1).join(" · ").replace(/^Week (\d+)/, (m0, n) => (pos.m > 1 && Number(n) === pos.n ? "Week " + n + " of " + pos.m : m0)), pos,
    dates: shownRow ? { prog: segRows.length ? dm(segRows[0].mon) + " to " + dm(addDays(segRows[segRows.length - 1].mon, 6)) : "", week: rowDates(shownRow) } : null,
    preHome, atFirst, atLast, step: (d) => { stepWeek(d); setWeekPick(true); }, pickOpen: weekPick, setPickOpen: setWeekPick, goWeek, goDay, toToday: () => { setSelDay(null); setWeekPick(false); },
    weeks: stretch.map((r, i) => ({ w: r.kw, label: r.hold ? "H" : weekNo(r, i), name: "Week " + weekNo(r, i), on: r.kw === shown.week, now: r.kw === current.week && shown.macro === current.macro, tag: weekKind(rxFor(r.kw)) })),
    days: DAYS.map((k, i) => { const rxk = rxFor(shown.week, k), [n, tot] = daysWork(shown.week, k, rxk, rxk, done[dayKey(shown.macro, shown.week, k)]);
      return { k, letter: DSH[k], date: Number(String(weekDates[i] || "").slice(8)) || "", name: DSH[k], on: shown.day === k, now: !current.pre && k === today && shown.week === current.week && shown.macro === current.macro,
        state: !tot || sleepDay(k, rxk) ? "rest" : n >= tot ? "done" : n ? "part" : "todo" }; }),
  };
  const isRounds = (kind) => BELL_KINDS.indexOf(kind) >= 0;
  const dockUp = !!T.t && !T.open;
  /* Five tabs always fit: with large text on a narrow phone the bottom labels stop growing before MORE leaves the
     screen, and never drop under 14 on the glass. At ordinary sizes this is the size asked for. */
  const tabFont = (size) => { const w = typeof window === "undefined" ? 0 : window.innerWidth; return w ? Math.max(14 / zoom, Math.min(size, (w / zoom / 5 - 4) / 4.4)) : size; };

  if (askAge || (loaded && under18) || keptHold) return (
    <div className="o8-root" data-narrow={narrow ? "1" : undefined} style={Object.assign({}, bdy, { background: C.ink, minHeight: "100vh", color: C.chalk, "--o8-zoom": zoom })}>
      <style>{FONTS + ACT_CSS + PLAN_CSS}</style>
      {T.t ? <TimerFull T={T} rounds={isRounds} fighter /> : null}
      {keptHold ? <KeptHold age={knownAge} kept={keptHold} today={dayIso} onRead={async()=>setYouthRaw(await readKept(window.storage))} onRestore={async(file)=>importData(await readTextFile(file))} /> : askAge ? <AgeGate onAge={(age)=>setSt(Object.assign({}, st, { ageGiven: age, askAge: false }, st.athleteProfile ? { athleteProfile: Object.assign({}, st.athleteProfile, { age }) } : {}))} />
        : <YouthShell age={knownAge} open={youthOpen} today={dayIso} onClock={openAdaptiveClock} onBackup={backUp} onRestore={async (file)=>importData(await readTextFile(file))}
            onWrongAge={()=>setSt(Object.assign({}, st, { askAge: true }))} />}
      <TimerDock T={T} rounds={isRounds} fighter bottom="env(safe-area-inset-bottom)" />
    </div>);

  return (
    <LiftTempoContext.Provider value={{enabled:import.meta.env.MODE==="native"&&st.spokenCues===true&&st.spokenLiftTempo===true,blocked:!T.nativeTimerReady||!!(T.t&&!T.t.done)||!!(K.t&&!K.t.done)||distanceTrialBusy(),voice:st.spokenVoice,style:st.spokenStyle,loud:st.soundMode==="loud"}}>
    <div className="o8-root" data-narrow={narrow ? "1" : undefined} style={Object.assign({}, bdy, { background: C.ink, minHeight: "100vh", color: C.chalk, "--o8-zoom": zoom })}>
      <style>{FONTS + ACT_CSS + (adaptiveFlag ? PLAN_CSS : "")}</style>
      <span ref={probeRef} className="o8-probe" aria-hidden="true">A</span>
      {loaded && st.welcome ? <Welcome age={knownAge} st={st} upd={(p) => setSt(Object.assign({}, st, p))} maxes={maxesKept} onMaxes={setMaxes} onRestore={importData}
          onRun={(k,profile) => { const from = profile?.start || defaultStart(), inputs = Object.assign({ booked: false }, FIGHT_DEFAULTS, { classic: false, spp: k === "spp" });
            setSt(Object.assign({}, st, profile ? {start:from,breaks:profile.breaks,boxDays:profile.boxDays,...(profile.gymStartTime!==undefined?{gymStartTime:profile.gymStartTime}:{}),...(profile.measurementMode?{measurementMode:profile.measurementMode}:{})} : {}, { season: inputs, plans: [{ from, made: from, inputs }] })); }}
          alertsControl={import.meta.env.MODE==="native"?<NativeTimerAlertSettings/>:null}
          onAdaptiveStart={adaptiveFlag?()=>{setSt(Object.assign({},st,{welcome:false,...(coachEntryFlag?{entryRole:"athlete"}:{})}));openAdaptiveSetup();}:null}
          adaptiveSetup={adaptiveFlag&&import.meta.env.MODE==="native"?({onStageChange,onCancel,finalOptions})=><div className="o8-plan">{adaptiveLedger?<AdaptiveAthleteSetup ledger={adaptiveLedger} athlete={st.athleteProfile} physiqueGoal={st.physiqueGoal} today={dayIso} blocked={!!st.season?.booked||!!wDay(dayIso)||!!planHeadHold} holds={planHolds} busy={adaptiveState.busy} guided finalOptions={finalOptions} onStageChange={onStageChange} onCancel={onCancel} onCommit={async next=>{await adaptiveState.commit(next);setSt({...st,welcome:false,programmeView:"new",...(coachEntryFlag?{entryRole:"athlete"}:{})});setTab("today");setDayPageRaw(null);setSelDay(null);}}/>:<Note>{adaptiveState.error||"Loading your records…"}</Note>}</div>:null}
          onCoachStart={coachEntryFlag?enterCoachMode:null}
          onDone={() => setSt(Object.assign({}, st, { welcome: false },coachEntryFlag?{entryRole:"athlete"}:{}))} /> : null}
      {T.t ? <TimerFull T={T} rounds={isRounds} fighter /> : null}
      {plates !== null && plates !== undefined ? <Plates kg={plates} onClose={() => setPlates(null)} /> : null}
      {proto ? <ProtoSheet id={proto} close={() => setProto(null)} /> : null}
      {tool ? (
        tool.kind === "profile" ? <ProfileTool lifts={tool.lifts} draw={!!tool.draw} sound={st.sound} source={st.velSource} setSource={(x) => setSt(Object.assign({}, st, { velSource: x }))} profiles={st.profiles} setProfiles={(pr) => setSt(Object.assign({}, st, { profiles: pr }))} maxes={maxes} dayIso={dayIso} onClose={() => setTool(null)} />
        : tool.kind === "move" ? <MoveTool sound={st.sound} onClose={() => setTool(null)} />
        : tool.kind === "rangetests" ? (() => { const k = rangeKey(tool.macro || current.macro, tool.week || current.week);
            return <RangeTests week={tool.week || current.week} rangeWeek={rangeWeekOf(tool.macro || current.macro, tool.week || current.week)}
              get={(id) => rangeGet(k, id)} put={(id, v) => rangePut(k, id, v)} onClose={() => setTool(null)} flex={MODE.prep} />; })()
        : tool.kind === "movetests" ? (() => { const k = rangeKey(tool.macro || current.macro, tool.week || current.week), row = seasonRow(tool.macro || current.macro, tool.week || current.week);
            const pk = row ? lastMoveTest(row) : null, ends = (log[END_KEY] || {}).ends || {};
            /* YOUR END: marked or undone, with the day it was marked */
            const onEnd = (id) => { const n = Object.assign({}, log), e = Object.assign({}, ends); if (e[id]) delete e[id]; else e[id] = dayIso; n[END_KEY] = { ends: e }; setLog(n); buzz(20); };
            return <MoveTests mw={row ? moveWeekOf(row.mon, MOVE.start) : 1} get={(id) => rangeGet(k, id)} put={(id, v) => rangePut(k, id, v)}
              gymGet={(id) => moveVal(log, k, id)} prevGet={pk ? (id) => moveVal(log, pk, id) : null} ends={ends} onEnd={onEnd} onClose={() => setTool(null)} />; })()
        : null) : null}

      <header className="o8-glass" style={{ borderBottom: "1px solid " + C.line, background: C.slab, position: "sticky", top: 0, zIndex: 30, paddingTop: "env(safe-area-inset-top)" }}>
        <div style={{ maxWidth: 640, margin: "0 auto", padding: "10px 20px 12px", paddingLeft: "max(20px, env(safe-area-inset-left))", paddingRight: "max(20px, env(safe-area-inset-right))", display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
          {/* TODAY's line is the date; the programme and the week are in the week card under it, and said here for a screen reader */}
          <TestAppMark age={loaded&&!askAge?knownAge:null}/>
          <div style={Object.assign(cap(), { lineHeight: 1.35, overflowWrap: "anywhere" })}>{tab === "today" ? (isToday || preHome ? longDate(dayIso) : "Looking at another day · " + longDate(shownIso)) : <span data-testid="app-title" aria-label={headerTitle}>{compactHeader}</span>}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 2 }}>
            {tab === "more" && moreSub !== "menu" ? (
              <button onClick={() => setMoreSub("menu")} aria-label="Back to More" style={{ width: 44, height: 44, marginLeft: -10, flexShrink: 0, borderRadius: 999, border: "none", background: "transparent", color: C.chalk, cursor: "pointer", padding: 0, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon n="left" size={24} w={2.6} /></button>) : null}
            <h1 data-testid="page-title" style={Object.assign({}, dsp, { margin: 0, fontSize: FS.title, fontWeight: 800, letterSpacing: -.6, lineHeight: 1.15, color: C.chalk, overflowWrap: "anywhere" })}>
              {coachRoleOnly&&["today","track","food"].includes(tab)?"Athlete setup":tab === "today" ? (fighterTabs && dayPage==="GYM" ? "Train" : isToday ? "Today" : preHome ? "Starts " + fmtDate(weekDates[0]) : longDate(shownIso)) : tab === "more" ? moreTitle : (TABS.find((x) => x[0] === tab) || TABS[0])[1]}
              {tab === "today"&&!coachRoleOnly ? <span className="o8-sr" data-testid="app-title">{planTitle || shortTitle(shown.week)}</span> : null}
            </h1>
          </div>
          </div>
        </div>
      </header>

      <div style={{ padding: "16px 16px 190px", paddingLeft: "max(16px, env(safe-area-inset-left))", paddingRight: "max(16px, env(safe-area-inset-right))", maxWidth: 640, margin: "0 auto" }}>
        {!loaded ? <Skeleton /> : (
          <Guard at={tab}>
            {coachRoleOnly&&["today","track","food"].includes(tab)?<Card><Lab>Your coach account</Lab><Note>You can manage your fighters without setting up your own training. If you also train, build your separate athlete profile here.</Note><Btn fill s={{width:"100%",marginBottom:8}} on={enterAthleteMode}>SET UP MY ATHLETE PROFILE</Btn><Btn s={{width:"100%"}} on={enterCoachMode}>OPEN COACH MODE</Btn></Card>:null}
            {!coachRoleOnly&&adaptiveFlag&&tab==="today"&&!adaptiveState.snapshot?<Note c={C.warn}>{adaptiveState.error||"Loading your flexible training records…"}</Note>:null}
            {!coachRoleOnly&&tab==="today"&&adaptiveActive&&!under18?<div className="o8-plan">{headPanel}<AdaptiveAthleteToday key={dayIso+":"+(dayPage||"today")} ledger={adaptiveLedger} today={dayIso} athlete={st.athleteProfile} headHold={!!planHeadHold} onHeadKnock={()=>setSt({...st,head:{...st.head,[dayIso]:{a:"yes",at:dayIso}}})} campHold={!!st.season?.booked||!!wDay(dayIso)} flag={morningFlag(morning[dayIso],morning,st,dayIso)} morningPanel={nativeSensorsAvailable()?adaptiveMorningPanel():null} busy={adaptiveState.busy} onCommit={adaptiveState.commit} onRest={openAdaptiveRest} onClock={openAdaptiveClock} onCancelClock={cancelAdaptiveClock} openSetup={openAdaptiveSetup} onTrain={()=>{toPage("GYM");if(typeof window!=="undefined"&&window.scrollTo)window.scrollTo(0,0);}} morningFirst={["monitor","apple","both"].includes(measurementMode(st))} onPreviousProgramme={hasEarlierProgramme?()=>chooseProgramme("previous"):null} view={dayPage==="GYM"?"train":"today"}/></div>:null}
            {tab === "today" && !coachRoleOnly && !under18 && !adaptiveActive && (!adaptiveFlag||adaptiveState.snapshot) ? (
              <div>
                {current.pre && !preHome ? <Card ac={C.brass}><Note c={C.brass} s={{ marginTop: 0 }}>Week 1 begins {fmtDate(current.row ? current.row.mon : monOf(current.macro, 1))}</Note></Card> : null}
                {current.done ? <Card ac={C.moss}><Note c={C.moss} s={{ marginTop: 0 }}>{MODE.prep ? "PREP is over" : MODE.spp ? "The cycle is over" : MODE.trans ? "The two easy weeks are over" : "The camp is over"}</Note><Btn c={C.moss} fill s={{ marginTop: 8, width: "100%" }} on={() => openMore("settings")}>OPEN SETTINGS</Btn></Card> : null}
                {headOpen ? <Banner kind="bad" testid="head-open">{headOpen.state === "yes" ? HEAD_OPEN_YES : HEAD_OPEN_ASK}</Banner> : null}
                {cbShow && isToday ? <Banner kind="warn" testid="comeback-offer" action={
                  <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                    <Btn c={C.brass} fill s={{ fontSize: FS.meta, padding: "0 14px", flex: "1 1 220px" }} on={startComeback}>START THE COMEBACK WEEK</Btn>
                    <Btn small c={C.ash} on={() => setSt(Object.assign({}, st, { comebackNo: cbShow.last }))}>NOT NOW</Btn>
                  </div>}>{cbShow.gap} days since your last session. Start with a lighter week?{illSince ? illOfferLine(illDay(illSince.last), illSince.good) : ""}
                  <details><summary style={{ ...bdy, minHeight: 44, padding: "11px 0 0", cursor: "pointer", fontSize: FS.meta, fontWeight: 700 }}>What changes</summary><div style={{ fontSize: FS.meta, marginTop: 6 }}>{comebackOfferLine(cbShow.gap, cbShow.program).split("? ").slice(1).join("? ")}</div></details></Banner> : null}
                {dayPage !== "GYM" ? illNote : null}
                {dayPage !== "GYM" ? offNote : null}
                {cbOn && curRow && (curRow.program === "spp" || curRow.program === "camp") ? <Banner kind="ok" testid="comeback-on">
                  {comebackOnLine(Math.round((parseISO(dayIso) - parseISO(st.comeback.from)) / 86400000) + 1, cbProgram, fmtDate(addDays(st.comeback.to, 1)))}</Banner> : null}
                {wt && isToday && wt.plan.line && wt.plan.lines[wt.plan.lines.length - 1].at === dayIso ? (() => { const ln = wt.plan.lines[wt.plan.lines.length - 1], last = wt.plan.timeline[wt.plan.timeline.length - 1];
                  return <LineCard line={ln} step={ln.step} from={last && last.from > dayIso ? last.from : null} />; })() : null}
                {wcfg && dayIso === addDays(wcfg.fight, 1) ? <Card ac={C.moss}><Note c={C.chalk} s={{ marginTop: 0 }}>{AFTER_FIGHT_TEXT}</Note></Card> : null}
                {recalPrompt ? <Btn c={C.cobalt} fill s={{ width: "100%", marginBottom: 12 }}
                  on={() => { const r = recalibrated(morning, dayIso); setSt(Object.assign({}, st, { base: r, recalAt: curRow.mac + curRow.kw })); }}>{curRow ? curRow.id : ""} — RECALIBRATE BASELINE</Btn> : null}
                <Today key={dk} {...todayProps} illNote={illNote} offNote={offNote} setup={setup} focus={inFocus} setFocus={setFocus} page={dayPage} setPage={setDayPage} toPage={toPage} nav={nav} dockUp={dockUp} photoPrompt={shownPhotoDay
                  ? { done: !!(photosShown.front || photosShown.side || photosShown.back),
                      open: () => { setPhotoDate(shownIso); setTab("track"); setTrackSub("photos"); } }
                  : null} />
              </div>) : null}
            {!coachRoleOnly&&tab==="track"&&adaptiveActive?<><div className="o8-plan"><AdaptiveProgressPanel ledger={adaptiveLedger} today={dayIso} adult={Number.isInteger(st.athleteProfile?.age)&&st.athleteProfile.age>=18} coachController={coachController} onCommit={adaptiveState.commit}/></div>{nativeSensorsAvailable()?<MorningSensorTrends morning={morning}/>:null}{hasEarlierProgramme||maxHist.length||body.length?<Btn s={{width:"100%",marginTop:12}} on={()=>setLegacyProgress(x=>!x)}>{legacyProgress?"HIDE PREVIOUS PROGRAMME RECORDS":"VIEW PREVIOUS PROGRAMME RECORDS"}</Btn>:null}</>:null}
            {tab === "track" && !coachRoleOnly && (!adaptiveFlag||adaptiveState.snapshot) && (!adaptiveActive||legacyProgress) ? <Track current={current} maxes={maxes} onSetMax={onSetMax} maxHist={maxHist} log={log} body={body} addBody={addBody} done={done} L={L} calis={calis} camp={MODE.camp} prog={progNow()}
              view={MODE.camp ? true : MODE.prep || MODE.trans ? "prep" : MODE.spp ? "spp" : false} title={headerTitle}
              rangeWeeks={rangeTestWeeks} rangeGet={rangeGet} moveWeeks={moveTestWeeks} moveGet={(k, id) => moveVal(log, k, id)} moveEnds={(log[END_KEY] || {}).ends} campRows={campRowsNow}
              sub={trackSub} setSub={(x) => { setTrackSub(x); setPhotoDate(null); }} st={st} morning={morning} photos={photos} setPhotos={setPhotos} fuel={fuelForDash} dateOf={dateOf}
              tape={tape} setTape={setTape} fuelPhase={fuelPhaseOf(st, current.week, dayIso)} weightOn={!!wDay(dayIso)}
              dayIso={photoDate || dayIso} photoDay={photoDay} ergUnit={st.ergUnit || "w"}
              sensorTrends={nativeSensorsAvailable()&&!adaptiveActive?<MorningSensorTrends morning={morning}/>:null}
              weekStats={weekStats} sessionEvidence={sessionEvidence} todayIso={dayIso} onWeigh={(kg) => { putMorning(dayIso, { kg }); toast("Weight saved · " + kg + " kg"); }} /> : null}
            {!coachRoleOnly&&tab==="food"&&adaptiveActive?<section aria-label="Flexible training nutrition"><FoodTargetSection trainingType={adaptiveDayNow.trainingType} type={adaptiveFoodType} target={adaptiveFoodTarget} training={dayTrainingMinutes(adaptiveLedger,dayIso)} goal={st.physiqueGoal} kg={bodyKg(weights,dayIso)} blockedBy={[...(!Number.isInteger(st.athleteProfile?.age)||st.athleteProfile.age<18?["age"]:[]),...(st.season?.booked?["fight-camp"]:[]),...(wDay(dayIso)?["weight-making"]:[]),...(planHeadHold?["head"]:[]),...(adaptiveLedger?.checks?.[dayIso]?.cleared===false?["check"]:[])]} age={st.athleteProfile?.age} today={dayIso} guidanceBlocked={!!st.season?.booked||!!wDay(dayIso)||!!planHeadHold||adaptiveLedger?.checks?.[dayIso]?.cleared===false} coachController={coachController} onSetup={()=>{setTab("more");setMoreSub("physique");}}>{log=><><NutritionGuidanceCard age={st.athleteProfile?.age} today={dayIso} type={adaptiveFoodType} blocked={!!st.season?.booked||!!wDay(dayIso)||!!planHeadHold||adaptiveLedger?.checks?.[dayIso]?.cleared===false} activeBudget={!!adaptiveFoodTarget}/><FoodToday fighter bud={{type:adaptiveFoodType,t:log.target,mode:log.source==="coach"?"coach":"physique",adj:0,step:null,planDay:null,surplus:false,physique:st.physiqueGoal}} entries={eatToday} setEntries={setEatToday} mine={eat.foods||[]} setMine={xs=>setEat({...eat,foods:xs})} cook={cook} {...(Number.isInteger(st.athleteProfile?.age)&&st.athleteProfile.age>=18?{own:true,meals:ownMeals(eat.days,dayIso),recent:ownRecent(eat.days,dayIso)}:{meals:mealList,recent:recentEats})} now={nowM} usual={eat.usual||{}}/></>}</FoodTargetSection></section>:null}
            {tab === "food" && !coachRoleOnly && (!adaptiveFlag||adaptiveState.snapshot) && !adaptiveActive ? (
              <div>

                {wt && bud.t ? (() => { const wdx = wDay(dayIso); return wdx ? (
                  <div>
                    <WeightBanner wd={wdx} waiting={wt.plan.waiting} />
                    {wdx.kind === "light" ? <Card ac={C.oxide}>{lightDaysNotes().map((x, i) => <Note key={i} c={C.chalk} s={{ marginTop: i ? 6 : 0 }}>{x}</Note>)}</Card> : null}
                  </div>) : null; })() : null}
                <div hidden={!bud.t||undefined} style={{ marginBottom: 14 }}>
                  <Seg opts={bud.t?[["today","TODAY"],["menu","MEALS"],["cook","COOK"],["shop","SHOP"],["water","WATER"]]:[["today","TODAY"]]} val={foodPage} on={setFoodSub} />
                </div>
                {foodPage === "today" ? foodTodayEl(null) : null}
                {foodPage === "menu" || foodPage === "water" ? (() => { const F = todayFuel();
                  const boxSw = F.plan.boxable ? <BoxingSwitch on={F.boxing} set={(val) => setTodayFday({ box: !!val })} /> : null;
                  return foodPage === "menu" ? (
                    <div data-testid="food-menu">
                      {boxSw}
                      {bud.planDay ? null : <Note s={{ marginTop: 0, marginBottom: 12 }}>The old plan's meals, as ideas. Eat them whenever suits you and log them on TODAY: every one is there, one tap each.</Note>}
                      {F.plan.rows.filter((r) => r.kind === "feed").map((r) => (
                        <Card key={r.id} mark={r.crit ? "warn" : undefined}>
                          <div style={Object.assign({}, mno, { fontSize: 15, fontWeight: 600, color: C.ash })}>{hhmm(r.t)}</div>
                          <div style={Object.assign({}, dsp, { fontSize: 22, fontWeight: 800, letterSpacing: .2, lineHeight: 1.2, color: C.chalk, margin: "2px 0 10px" })}>{r.blk.n}</div>
                          <FeedBody row={r} cook={cook} checks={F.checks} onPick={setMenu} />
                        </Card>))}
                    </div>)
                    : <div>{boxSw}<DayFuel waterOnly={!bud.planDay} phase={F.phase} plan={F.plan} eaten={F.eaten} total={F.total} drunk={F.drunk} target={F.plan.target} notes={[]}
                        sauna={F.sauna} setSauna={(val) => setTodayFday({ sauna: !!val })} showSauna={F.weekendDay && !F.weekProgSauna}
                        rules={HYDRA_RULES} midBanana={!!MIDBANANA[F.phase] && today === "sun"} /></div>; })() : null}
                {foodPage === "cook" ? (
                  <div>
                    <Cook cook={cook} setCook={setCook} foods={foods} setFoods={setFoods} K={K} prep={menuAll.prep || {}} setPrep={(v) => setMenuAll(Object.assign({}, menuAll, { prep: v }))} />
                    {K.t ? <div style={{ position: "sticky", bottom: "calc(" + TAB_H + "px + env(safe-area-inset-bottom))", zIndex: 25 }}><KDock K={K} /></div> : null}
                  </div>) : null}
                {foodPage === "shop" ? <Shop shop={shop} setShop={setShop} used={menuAll.used || {}} today={dayIso} /> : null}
              </div>) : null}
            {tab === "more" ? (
              <div>
                {moreSub === "menu" ? (
                  <div data-testid="more-menu" className="fade">
                    {fighterTabs ? <>
                      {!coachRoleOnly?<Card s={{padding:0,overflow:"hidden"}}>
                        <div className="o8-fighter-hero o8-performance-hero" style={{padding:16}}>
                          <div className="o8-fighter-red" style={cap()}>YOUR PROGRAMME</div>
                          <div style={Object.assign({},dsp,{fontSize:FS.lead,fontWeight:800,color:C.chalk,margin:adaptiveActive?"5px 0 0":"5px 0 14px"})}>{adaptiveActive?"Flexible training":headerTitle}</div>
                          <div className="o8-two" style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>
                            {(adaptiveActive||coachRoleOnly?[]:MORE_ROWS.slice(0,2)).map(r=><button key={r[0]} onClick={()=>openMorePage(r[0])} aria-label={r[1]} style={{display:"flex",flexDirection:"column",alignItems:"flex-start",gap:7,minHeight:94,padding:12,background:C.card2,border:"1px solid "+C.line,borderRadius:RAD.m,cursor:"pointer",color:C.accent,textAlign:"left"}}><span style={{display:"flex",width:"100%",justifyContent:"space-between"}}><Icon n={r[3]} size={25}/><Icon n="right" size={18}/></span><span style={Object.assign({},dsp,{fontSize:FS.body,color:C.chalk,fontWeight:800})}>{r[1]}</span><span style={Object.assign({},bdy,{fontSize:FS.meta,color:C.ash})}>{r[0]==="week"?"Day by day":"Every week, dated"}</span></button>)}
                          </div>
                        </div>
                      </Card>:null}
                      <Card s={{padding:"4px 16px"}}>
                        {coachEntryFlag?<NavRow icon="body" title="Coach Mode" sub="Your athletes and their plans" on={enterCoachMode}/>:null}
                        {coachDemoOpen?<NavRow icon="body" title="Coach Demo" sub="Read-only fictional team, no client records" on={()=>openMorePage("coach-demo")}/>:null}
                        {adaptiveFlag&&!coachRoleOnly?<NavRow icon="calendar" title="Flexible training" sub="A plan built around your days, time and kit" on={openAdaptiveSetup}/>:null}
                        {import.meta.env.MODE==="native"&&!coachRoleOnly?<NavRow icon="body" title="Athlete profile" sub="Age, size, sport and experience" on={()=>openMorePage("profile")}/>:null}
                        {import.meta.env.MODE==="native"&&!coachRoleOnly?<NavRow icon="body" title="Your physique" sub="Your goal, focus areas and nutrition" on={()=>openMorePage("physique")}/>:null}
                        {moreRows(MORE_ROWS.slice(2)).map((r,i,a)=><NavRow key={r[0]} icon={r[3]} title={r[1]} sub={r[2]} last={i===a.length-1} on={()=>openMorePage(r[0])}/>)}
                      </Card>
                    </> : <Card s={{ padding: "4px 16px" }}>
                      {moreRows(MORE_ROWS).map((r, i, a) => <NavRow key={r[0]} icon={r[3]} title={r[1]} sub={r[2]} last={i === a.length - 1} on={() => openMorePage(r[0])} />)}
                    </Card>}

                    {!fighterTabs ? <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, padding: "22px 0 8px" }}>
                      <svg aria-hidden="true" width="44" height="33" viewBox="-32 0 576 432" fill="none">
                        <path style={{ fill: C.markLit }} d="M512 16L396 44L290 46L256 142L364 186L409 316L441 330L493 388L497 398L489 414L449 416L395 400L344 315L338 238L256 174Z" />
                        <path style={{ fill: C.markShade }} d="M0 16L116 44L222 46L256 142L148 186L103 316L71 330L19 388L15 398L23 414L63 416L117 400L168 315L174 238L256 174Z" />
                      </svg>
                      <div style={Object.assign(cap(), { letterSpacing: 1 })}>Optimal Fighter</div>
                    </div> : null}
                  </div>) : null}
                {moreSub === "plan" ? (
                  <div className="fade">
                    {weekSub === "season"
                      ? <SeasonView fighter={fighterTabs} season={season} st={st} current={current} dayIso={dayIso}
                          openWeek={(r) => { setViewRaw({ macro: r.mac, week: r.kw }); setWeekSub("week"); }} />
                      : weekSub === "week"
                      ? <WeekView fighter={fighterTabs} dayIso={dayIso} view={vw} setView={setView} current={current} setCurrent={null} done={done} L={L} weekDoneMap={weekDoneMap} lens={st.len}
                          openDay={(d) => { setSelDay({ macro: vw.macro, week: vw.week, day: d }); setFocusRaw(false); setDayPageRaw(null); setTab("today"); }} />
                      : <PlanView program={program} title={headerTitle} />}
                  </div>) : null}
                {moreSub === "help" ? <InformationHelp onQuickStart={import.meta.env.MODE==="native"?()=>openMorePage("quickstart"):null} onGuide={()=>openMorePage("guide")} panels={{recordings:()=>nativeSensorsAvailable()&&!coachRoleOnly?<NativeSensorProgress/>:<Note>There are no sensor recordings on this device.</Note>}}/> : null}
                {moreSub === "terms" ? <TermsPage/> : null}
                {moreSub === "privacy" ? <Card><NativePrivacyPanel/></Card> : null}
                {MORE_INSIDE[moreSub] ? <Btn small c={C.ash} s={{marginBottom:12}} on={()=>openMorePage("help")}>‹ INFORMATION &amp; HELP</Btn> : null}
                {moreSub === "guide" ? <LiveGuide blockName={thisBlock.name} emphasis={thisBlock.emphasis} tests={thisBlock.tests}
                    phase={FUEL_PHASES[fuelPhaseOf(st, current.week, dayIso)] || null} next={nextFeed} /> : null}
                {moreSub === "quickstart" && import.meta.env.MODE==="native" ? <QuickStartGuide adaptive={adaptiveActive} onNavigate={title=>{
                  if(title==="Your physique"){openMorePage("physique");return}
                  if(title==="Progress"){setTrackSub("dash");setTab("track");return}
                  if(title==="Food"){setFoodSub("today");setTab("food");return}
                  setSelDay(null);setWeekPick(false);setTab("today");
                  if(title==="Train")toPage("GYM");else toHome();
                }}/> : null}
                {moreSub==="coach-demo"&&coachDemoOpen?<CoachDemo/>:null}
                {moreSub==="coach"&&coachEntryFlag?<><Btn s={{width:"100%",marginBottom:14}} on={enterAthleteMode}>MY ATHLETE TRAINING</Btn><NativeAccountPanel coachInitialMode="coach" canReplace={()=>!busyRef.current} onExportSafety={shareOrDownload}/></>:null}
                {moreSub==="adaptive-athlete"&&adaptiveFlag?<div className="o8-plan">
                  {adaptiveSaved&&hasEarlierProgramme?<Card><div style={cap()}>YOUR PROGRAMME NOW</div>
                    <div style={Object.assign({},dsp,{fontSize:FS.lead,fontWeight:800,color:C.chalk,margin:"4px 0 6px"})}>{adaptiveActive?"My new plan":"My earlier programme"}</div>
                    <Note>{adaptiveActive?"You can go back to your earlier programme at any time. Both sets of records are kept.":"Your new plan and its records are kept. Switch back whenever you like."}</Note>
                    <Btn c={C.accent} s={{width:"100%",marginTop:10}} on={()=>chooseProgramme(adaptiveActive?"previous":"new")}>{adaptiveActive?"GO BACK TO MY EARLIER PROGRAMME":"USE MY NEW PLAN"}</Btn></Card>:null}
                  {headPanel}
                  {adaptiveLedger?<AdaptiveAthleteSetup ledger={adaptiveLedger} athlete={st.athleteProfile} physiqueGoal={st.physiqueGoal} today={dayIso} blocked={!!st.season?.booked||!!wDay(dayIso)||!!planHeadHold} holds={planHolds} onProfile={()=>openMorePage("profile")} busy={adaptiveState.busy} onCommit={async next=>{await adaptiveState.commit(next);if(st.programmeView==="previous")setSt({...st,programmeView:"new"});setTab("today");setDayPageRaw(null);setSelDay(null);}}/>:<Note>{adaptiveState.error||"Loading your records…"}</Note>}</div>:null}
                {moreSub === "profile" && import.meta.env.MODE==="native" ? <AthleteIdentityEditor value={st.athleteProfile} onSave={athleteProfile=>setSt({...st,athleteProfile})}/> : null}
                {moreSub === "physique" && import.meta.env.MODE==="native" ? <><PhysiqueGoalEditor athlete={st.athleteProfile} value={st.physiqueGoal} onSave={goal=>setSt({...st,physiqueGoal:goal})}/>{adaptiveFlag?<NutritionGuidanceEditor age={st.athleteProfile?.age} today={dayIso} blocked={!!st.season?.booked||!!wDay(dayIso)||!!planHeadHold}/>:null}<PhysiqueAccessoryChoices key={JSON.stringify(st.physiqueGoal?.focus||[])} history={st.physiqueAccessoryHistory} goal={st.physiqueGoal} today={dayIso} adult={adultForGoal(st.athleteProfile)} onSave={physiqueAccessoryHistory=>setSt({...st,physiqueAccessoryHistory})}/></> : null}
                {moreSub === "settings" ? <Settings newPlanOn={adaptiveActive} canReplace={()=>!busyRef.current} voicePreviewBlocked={!!(T.t&&!T.t.done)||!!(K.t&&!K.t.done)||liftTempoActive()} openRestClock={openRestClock} st={st} setSt={setSt} current={current} L={L} exportData={exportData} importData={importData} backUp={backUp} backedAt={backedAt} rangeWeek={rangeWeek} calis={calis} setCalis={setCalis} replan={replan}
                    morning={morning} dayIso={dayIso} fuel={fuel} setFuel={setFuel} importFuelText={importFuelText}
                    season={season} openProfile={(id) => setTool({ kind: "profile", lifts: [{ id }] })} fuelPhase={fuelPhaseOf(st, current.week, dayIso)} wt={wt}
                    comeback={{ on: cbOn, can: !!curRow && (curRow.program === "spp" || (curRow.program === "camp" && curRow.id !== "FW")), start: startComeback, end: endComeback }} /> : null}
              </div>) : null}
          </Guard>)}
      </div>

      <TimerDock T={T} rounds={isRounds} fighter bottom={"calc(" + (tab === "today" && inFocus ? ACT_H : TAB_H) + "px + env(safe-area-inset-bottom))"} />
      <nav hidden={fighterTabs && tab==="today" && inFocus} aria-label="Tabs" className="o8-glass" style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 50, background: C.slab, borderTop: "1px solid " + C.line, paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div style={{ display: "flex", maxWidth: 640, margin: "0 auto" }}>
          {navTabs.map((x) => { const gymTab=fighterTabs && tab==="today" && dayPage==="GYM"; const on=x[0]==="train"?gymTab:x[0]==="today"?tab==="today"&&!gymTab:tab===x[0]; return <button key={x[0]} onClick={() => { if(x[0]==="train"){setSelDay(null);setWeekPick(false);toPage("GYM");setTab("today");setProto(null);if(typeof window!=="undefined"&&window.scrollTo)window.scrollTo(0,0);return;} if (x[0] === tab && typeof window !== "undefined" && window.scrollTo) window.scrollTo(0, 0); if (x[0] === "today" && (tab === "today" || fighterTabs)) { setSelDay(null); setWeekPick(false); toHome(); } if (x[0] === "more") setMoreSub("menu"); setTab(x[0]); setProto(null); }} aria-current={on ? "page" : undefined}
            style={Object.assign({}, dsp, { flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2, minWidth: 0, fontSize: tabFont(fighterTabs?FS.meta:FS.micro), fontWeight: on ? 700 : 600, letterSpacing: .2, background: "transparent", border: "none", color: on ? C.chalk : C.ash, padding: "7px 2px 8px", cursor: "pointer", minHeight: TAB_H - 2 })}>
            <span aria-hidden="true" style={{ width: 60, maxWidth: "100%", height: 32, borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center", background: on ? soft(C.accent) : "transparent", color: on ? C.accent : C.ash, transition: "background-color .2s ease, color .2s ease" }}><Icon n={x[2]} size={24} w={on ? 2.4 : 2} /></span>{x[1]}</button>; })}
        </div>
      </nav>
      <Toasts /><SaveWarning />
    </div></LiftTempoContext.Provider>);
}
